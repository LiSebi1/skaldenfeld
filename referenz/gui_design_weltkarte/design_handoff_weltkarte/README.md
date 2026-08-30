# Handoff: Skaldenfeld — Weltkarte mit Regionen-Streaming

## Überblick

Isometrische Weltkarte im RuneScape-Maßstab: **2048 × 2048 Kacheln** (≈ 4,2 Mio.), aufgeteilt
in **32 × 32 Regionen à 64 × 64 Kacheln**. Nur der Nahbereich der Kamera liegt im Speicher;
das Terrain wird als vorgebackene **Chunk-Bitmaps (8 × 8 Kacheln)** auf ein Canvas kopiert.
Der Speicherbedarf hängt an der Fenstergröße, nicht an der Weltgröße.

Ziel der Umsetzung: dieses Renderer-/Streaming-Konzept in der echten Codebasis nachbauen und
den prozeduralen Generator durch **echte Regionsdateien** (`regionen/r_<rx>_<ry>.json`) ersetzen.

## Zu den Design-Dateien

Die beigelegten Dateien sind **Design-Referenzen in HTML** — lauffähige Prototypen, die Aussehen
und Verhalten zeigen, **kein Produktionscode zum Kopieren**. Aufgabe ist, die Designs in der
Zielumgebung (React / Vue / Godot / Unity / native …) mit deren etablierten Mustern und
Bibliotheken nachzubauen. Existiert noch keine Umgebung, das passendste Framework wählen.

Die Canvas-Renderlogik ist der eine Teil, der **inhaltlich** übernommen werden sollte
(Koordinatenmathematik, Chunk-Backen, Culling, Cache-Eviction) — nicht 1:1 als Code, aber
algorithmisch identisch. Das UI drumherum (Panel, Buttons, HUD) ist reine Optik-Referenz.

## Fidelity

**High-fidelity.** Farben, Typografie, Abstände und Interaktionen sind final. Das UI soll
pixelgenau mit den Mitteln der Zielcodebasis nachgebaut werden.

---

## Architektur

### Koordinatensystem

| Größe | Wert | Bedeutung |
|---|---|---|
| `TW` / `TH` | 64 / 32 px | Kachelbreite / -höhe (2:1 isometrisch) |
| `HW` / `HH` | 32 / 16 px | Halbwerte |
| `REG` | 64 | Kacheln je Region (Kante) |
| `CH` | 8 | Kacheln je Chunk (Kante) |
| `CHR` | 8 | Chunks je Region (Kante) = `REG / CH` |

Kachel → Weltpixel (Bildschirmmitte-relativ):
```
X = (wx - wy) * HW
Y = (wx + wy) * HH
```
Weltpixel → Kachel (Umkehrung, Fließkomma):
```
x = (px / HW + py / HH) / 2
y = (py / HH - px / HW) / 2
```
Region einer Kachel: `rx = wx >> 6`, `ry = wy >> 6`.
Chunk einer Kachel: `cx = wx >> 3` (global), lokal `cx - rx * CHR`.

### Datenmodell

**Region** (Map-Eintrag, Key `"rx,ry"`):
```
{
  rx, ry,                  // Regionskoordinaten
  t: Uint8Array(64*64),    // Terraintyp je Kachel, 1 Byte  → 4 KB
  mm: Canvas(64×64),       // Minikarten-Thumbnail, 1 px je Kachel
  chunks: Map<"ccx,ccy", Chunk>,
  zeit: number             // performance.now() beim letzten Zugriff (LRU)
}
```

**Terraintypen** (Werte im `Uint8Array`):
`0` Gras · `1` Wald · `2` Fels · `3` Wasser · `4` Weg

**Chunk** (gebackenes Offscreen-Bild):
```
{ cv: Canvas, ox: number, oy: number }   // cv wird bei (ox, oy) im Weltraum gezeichnet
```
Canvasgröße: `CW + PADX*2` × `CHH + PADO + PADU` = `512 + 32` × `256 + 64 + 20` = **544 × 340 px**
→ 544 × 340 × 4 Byte ≈ **0,7 MB** je Chunk. Padding: `PADX = 16`, `PADO = 64` (oben, für Baum-
und Dachüberhang), `PADU = 20` (unten, für Schatten).

Offset-Berechnung beim Backen (`bx0`/`by0` = Weltkachel der Chunk-Ecke):
```
ox = (bx0 - by0 - (CH - 1)) * HW - HW - PADX
oy = (bx0 + by0) * HH - HH - PADO
```

### Renderschleife (pro Frame)

1. **Canvasgröße** an `clientWidth/Height × devicePixelRatio` (max. 2) angleichen.
2. **Kamera klemmen**: `x ∈ [-welt*HW, welt*HW]`, `y ∈ [0, welt*2*HH]`.
3. Transform: `setTransform(z*dpr, 0, 0, z*dpr, bw/2*dpr, bh/2*dpr)`, dann `translate(-kam.x, -kam.y)`.
4. **Culling**: die vier Bildschirmecken nach `kachelBei()` zurückrechnen → Bounding-Box der
   sichtbaren Kacheln, mit Rand (`-4 / +3`) erweitert → Chunk-Bereich.
5. Chunkliste nach Tiefe `x + y` sortieren (Painter's Algorithm für korrekte Überlappung).
6. Je Chunk: Region holen → Chunk holen → `drawImage(c.cv, c.ox, c.oy)`.
7. **Budget pro Frame**: max. **2 neue Regionen**, max. **8 neue Chunk-Backvorgänge**. Was nicht
   ins Budget passt, wird übersprungen und im nächsten Frame nachgeholt (zählt als „fehlt").
8. Optionale Rasterüberlagerungen, dann Held, dann Vignette im Bildschirmraum.
9. `aufraeumen()` (Eviction) und `zeichneMini()`.

### Eviction

Eine Region wird verworfen, wenn sie **weder** im erweiterten Sichtbereich (`±1` Region) liegt
**noch** innerhalb `Chebyshev-Distanz ≤ ladeRadius + 1` von der Kameraregion. Beim Verwerfen
fallen alle gebackenen Chunks mit weg.

### Der eine Austauschpunkt

`regionHolen(rx, ry, budget)` ist die **einzige** Stelle, die Weltdaten erzeugt. In der echten
Implementierung wird der prozedurale Block (`terrainAt`-Schleife) durch einen Fetch ersetzt:

```
GET regionen/r_<rx>_<ry>.json  →  { terrain: <4096 Byte, base64 oder Array>, objekte: [...] }
```
Muss **asynchron** werden: Region als `{ status: "lädt" }` einsetzen, Chunks erst nach Eintreffen
backen; solange die Fläche als Platzhalter (`#0b0f11`) zeichnen. Der Minimap-Thumbnail (`mm`)
sollte dann serverseitig vorgerendert und als PNG mitgeliefert werden.

### Terrain-Generator (nur Prototyp)

Hash-Rauschen (`h2`) → bilinear geglättetes Value-Noise (`vn`) → 3-oktaviges fBm
(Gewichte 0.58 / 0.28 / 0.14 bei Frequenzen 0.018 / 0.052 / 0.13). Schwellen: `< 0.325` Wasser,
`> 0.685` Fels, Wege auf dem Regionskreuz (`|wx % 64 - 32| < 1.5`), sonst Wald bei
zweitem fBm `> 0.545`. **In der echten Version ersetzbar / entfernbar.**

---

## Screens / Views

### Screen: Weltkarte (Hauptansicht)

**Zweck:** Der Spieler orientiert sich in der Welt, springt zu Orten, sieht Ladezustände.

**Layout:** Vollflächige Seite, `min-height: 100vh`, Padding `18px 20px 46px`, Flex-Spalte,
zentriert, `gap: 16px`. Innerer Container `max-width: 1520px`.

Hintergrund der Seite:
`radial-gradient(130% 95% at 50% -12%, #2f4553 0%, #1d1a16 44%, #0d0b09 100%)`

#### Komponente: Rahmenpanel

- `background: linear-gradient(180deg, #31261f, #221b17 8%, #161311)`
- `border: 3px solid #0b0908`, `border-radius: 16px`, `overflow: hidden`
- `box-shadow: 0 0 0 2px #3a4d57, 0 20px 50px rgba(0,0,0,.65), inset 0 2px 0 rgba(180,210,230,.12)`

#### Komponente: Kopfzeile

- Padding `14px 18px`, `background: linear-gradient(180deg,#2b3a42,#1a1512)`,
  `border-bottom: 2px solid #0b0908`, Flex, `gap: 13px`
- **Wappen-Icon**: 38 × 38, `radial-gradient(circle at 50% 32%, #3d4f58, #1c1611)`,
  `border: 2px solid #100d0b`, `radius: 9px`; darin 21 × 21 SVG-Raute
  (`#6d7a44`, Kontur `#0b0908` 1.4, Highlight-Raute `#e6bc52` bei 55 % Deckkraft, y −6)
- **Titel** „Weltkarte · Regionen-Streaming": Jersey 15, 29 px, 400, `#e6bc52`,
  `text-shadow: 0 2px 0 #12100b`, `line-height: 1`
- **Unterzeile**: 11,5 px, `#a99a82`, Text:
  `"2048 × 2048 Kacheln · 32 × 32 Regionen à 64² · nur der Nahbereich liegt im Speicher"`
- **Badges** (rechts, Pill `border-radius: 999px`, Padding `6px 11px`, 11 px / 800):
  - Kacheln: `background: rgba(230,188,82,.10)`, `border: 1px solid #4a3a26`, `color: #e6bc52`
  - Regionen: `background: rgba(127,180,212,.10)`, `border: 1px solid #2c4a5e`, `color: #7fb4d4`
  - Zahlen mit `toLocaleString("de-DE")` (Punkt als Tausendertrenner)

#### Komponente: Kartenfläche

- Wrapper Padding `10px`, `background: #0a0908`
- Bühne: `height: min(64vh, 600px)`, `border-radius: 12px`, `overflow: hidden`,
  `background: #0b0f11`, `box-shadow: inset 0 0 0 1px #232a2e`
- `<canvas>` füllt 100 %, `cursor: grab` → `grabbing` beim Ziehen, `touch-action: none`

**Overlay oben links** (`pointer-events: none`, `gap: 6px`):
- Regionsname `r_16_16`: Jersey 15, 18 px, `#e6bc52`, Padding `6px 11px`, `radius: 9px`,
  `border: 1px solid #4a3a26`, `background: rgba(12,11,8,.82)`
- Kachelkoordinate `Kachel 1024 · 1024`: Höhe 30, 10,5 px / 800, `letter-spacing: .05em`,
  `#a99a82`, `border: 1px solid #33291c`, `background: rgba(12,11,8,.72)`

**Overlay oben rechts** — 3 Umschalter (`z-index: 5`, Pills, 10,5 px / 900, `letter-spacing: .04em`,
Padding `6px 11px`): „Regionsraster", „Chunkraster", „Minikarte".
- aktiv: `background: rgba(230,188,82,.9)`, `border-color: #7a3d10`, `color: #2a1607`
- inaktiv: `background: rgba(12,11,8,.78)`, `border-color: #33291c`, `color: #9a8a70`

**Overlay unten links** — Zoom −/+ (30 × 30, `radius: 8px`, Jersey 15 20 px, `#e6bc52`,
`border: 1px solid #4a3a26`, `background: rgba(18,16,11,.82)`, Hover
`background: rgba(230,188,82,.18)`), Button „Zum Helden" (Höhe 30, Padding `0 12px`, 10,5 px / 900),
Hinweischip „ziehen · scrollen zum zoomen" (`text-transform: uppercase`, `#a99a82`,
`border: 1px solid #33291c`).

**Overlay unten rechts — Statuspanel:**
- Breite **196 px**, Padding `9px 10px 10px`, `radius: 10px`, `border: 1px solid #4a3a26`,
  `background: rgba(12,11,8,.88)`, `box-shadow: 0 8px 24px rgba(0,0,0,.55)`,
  `max-height: calc(100% - 62px)`, `z-index: 2`
- **Minikarte**: 132 × 132 CSS-px (intern 220 × 220 = 5 × 44), `radius: 7px`,
  `background: #0c1310`, `border: 1px solid #232a2e`, `cursor: crosshair`,
  `image-smoothing: false`. Zeigt ein **5 × 5-Regionsraster** um die Kameraregion:
  geladene Region = Thumbnail + `rgba(230,188,82,.35)`-Rahmen; ungeladen =
  `rgba(255,255,255,.03)`-Fläche + `rgba(255,255,255,.07)`-Rahmen.
  Held = 3 px Punkt `#e6bc52`; Kameraausschnitt = 14 × 10 Rechteck `#7fb4d4`, 1,5 px.
  Klick springt zur getroffenen Region.
- **Statszeilen** (4, `gap: 3px`): Label 9,5 px / 800 uppercase `#7d7263`,
  Wert 11 px / 900:
  | Label | Wert | Farbe |
  |---|---|---|
  | Regionen im RAM | `n · KB` | `#e6bc52` |
  | Chunk-Bilder | `n · MB` | `#7fb4d4` |
  | Sichtbare Chunks | `n (+fehlend)` | `#f0e7d6` |
  | Bilder/s | fps | `#68c258` > 45 · `#efc04a` > 25 · `#e0574a` sonst |

#### Komponente: Ortsleiste

Flex-Row unter der Karte, `gap: 6px`, Padding `0 12px 14px`. Buttons: Padding `8px 13px`,
`radius: 10px`, `border: 1px solid #3a2c1e`, `background: rgba(255,255,255,.02)`,
Hover `border-color: #6b5636` + `background: rgba(230,188,82,.08)`.
Inhalt: 9 px Farbpunkt · Name (11,5 px / 900, `#f0e7d6`) · Regions-ID (10 px / 800, `#7d7263`).

| Ort | Region (bei n = 32) | Punktfarbe |
|---|---|---|
| Espenhain | `r_16_16` | `#e6bc52` |
| Frosttal | `r_14_4` | `#7fb4d4` |
| Nordküste | `r_19_1` | `#bfe4f2` |
| Ödland-Süd | `r_17_30` | `#c8702f` |

#### Komponente: Erklärkarten (4)

Grid `repeat(auto-fit, minmax(250px, 1fr))`, `gap: 12px`. Karte: Padding `14px 15px 15px`,
`radius: 13px`, `border: 2px solid #0b0908`,
`background: linear-gradient(180deg,#241d18,#171310)`,
`box-shadow: inset 0 1px 0 rgba(255,255,255,.05)`.
Nummernquadrat 24 × 24, `radius: 7px`, `background: rgba(230,188,82,.12)`,
`border: 1px solid #4a3a26`, Jersey 15 15 px `#e6bc52`.
Titel Jersey 15 19 px `#f0e7d6`; Text 11,5 px / `line-height: 1.5` `#a99a82`, `text-wrap: pretty`;
Fußzahl 10,5 px / 800 `#e6bc52` über `border-top: 1px solid #2c2418`, Abstand `8px`.

Titel: **1 Weltkoordinaten · 2 Streaming · 3 Chunk-Cache · 4 Culling**
(Volltexte siehe `renderVals().bausteine` im Prototyp.)

---

## Interaktionen & Verhalten

| Eingabe | Verhalten |
|---|---|
| Pointerdown + Move auf Canvas | Kamera verschieben: `kam = start - delta / zoom`; Cursor `grabbing` |
| Wheel | Zoom `×1.12` (hoch) / `×0.89` (runter), `preventDefault()` |
| Buttons −/+ | Zoom `×0.8` / `×1.25` |
| Zoomgrenzen | `0.32 … 2.4` |
| „Zum Helden" | Kamera auf Heldenposition setzen (kein Easing im Prototyp) |
| Ortsbutton | Kamera auf Regionsmitte `rx*64+32, ry*64+32` |
| Minikartenklick | Zielregion aus 5 × 5-Raster ableiten, dorthin springen |
| Umschalter | Overlays / Minikarte ein-aus |

Pointer-Listener: `pointerdown` auf dem Canvas, `pointermove` / `pointerup` auf `window`
(damit das Ziehen außerhalb des Canvas nicht abbricht). Beim Unmount alle entfernen.

**HUD-Drosselung:** FPS-Mittel über 500 ms; State-Update für Kopfzeile/Stats nur alle **400 ms** —
kein React-Render pro Frame.

Keine Animationen außer der Renderschleife. Kein Easing, keine Transitions. Ein `@keyframes wk-glut`
(Opazität .55 → 1 → .55) ist definiert, aber ungenutzt.

## State

| Feld | Typ | Zweck |
|---|---|---|
| `state.raster` | `bool \| null` | Regionsraster-Override (null = Prop-Wert) |
| `state.chunkRaster` | `bool \| null` | Chunkraster-Override |
| `state.miniAn` | `bool` | Minikarte sichtbar |
| `state.hud` | Objekt | region, kachel, regionen, chunks, sicht, fps, kb, mb |
| `regionen` | `Map` | **außerhalb** von State — Renderdaten, kein Re-Render |
| `chunkZahl` | `number` | Zähler gebackener Chunks |
| `kam` | `{x, y, zoom}` | Kamera, außerhalb von State (Mutation pro Frame) |
| `held` | `{x, y}` | Heldenkachel, Start = Weltmitte |
| `sicht` | `{x0,x1,y0,y1}` | Sichtbarer Regionsbereich (für Eviction) |

**Wichtig:** Kamera, Regionen und Chunks dürfen **nicht** in reaktivem State liegen — sonst
rendert das UI 60-mal je Sekunde neu.

## Props / Tweaks

| Prop | Editor | Bereich | Default | Wirkung |
|---|---|---|---|---|
| `weltRegionen` | range | 8–64, Schritt 8 | 32 | Weltkante in Regionen (32 → 2048 Kacheln) |
| `ladeRadius` | int | 1–3 | 1 | Ring geladener Regionen um die Kamera |
| `regionsRaster` | boolean | — | true | Goldenes 64er-Raster + `r_x_y`-Labels |
| `chunkRaster` | boolean | — | false | Blaues 8er-Raster |

## Design-Tokens

**Farben**

| Rolle | Hex |
|---|---|
| Gold (Akzent, Titel) | `#e6bc52` |
| Gold gedämpft / Rahmen | `#4a3a26`, `#33291c`, `#3a2c1e`, `#6b5636`, `#2c2418` |
| Blau (Sekundärakzent) | `#7fb4d4` · hell `#bfe4f2` · Rahmen `#2c4a5e` |
| Text hell | `#f0e7d6` |
| Text gedämpft | `#a99a82` · Label `#7d7263` · inaktiv `#9a8a70` |
| Panelbraun | `#31261f`, `#241d18`, `#221b17`, `#171310`, `#161311` |
| Kopfzeile blaugrau | `#2b3a42`, `#1a1512`, `#3d4f58`, `#1c1611` |
| Kontur / Schwarz | `#0b0908`, `#100d0b`, `#0a0908`, `#0d0b09` |
| Canvas-Grund | `#0b0f11` · Minikarte `#0c1310` · Rahmen `#232a2e` |
| Status grün / gelb / rot | `#68c258` / `#efc04a` / `#e0574a` |
| Kupfer | `#c8702f` · aktive Pill-Kontur `#7a3d10` · aktiver Pill-Text `#2a1607` |

**Terrain-Paletten** (RGB-Tripel, über die Nord-Süd-Achse interpoliert:
0–0,28 Frost → Wald, 0,28–0,6 Wald, 0,6–1,0 Wald → Öde)

| Palette | Gras | Gras 2 | Wald | Fels | Weg |
|---|---|---|---|---|---|
| frost | 124,141,146 | 104,122,130 | 62,88,90 | 126,136,142 | 150,156,152 |
| wald | 109,122,68 | 92,106,58 | 63,92,52 | 107,115,109 | 126,112,83 |
| oede | 128,113,74 | 110,96,62 | 96,96,56 | 120,110,94 | 140,126,92 |

Wasser `46,84,106`, Wassertiefe `30,61,81`.
Kachelhelligkeit variiert um `±6` per Hash-Jitter; Gras wechselt bei Jitter < 0,5 zwischen `g`/`g2`.

**Objekt-Sprites** (Canvas-Zeichnungen, alle mit Schattenellipse `rgba(10,14,9,.34….38)`):
- **Baum (Laub)**: Stamm `#6a4f2e` 4 px, drei Kronenellipsen `#3f6a35 / #4a7a3d / #5c8f49`,
  goldene Variante bei Hash > 0,6 → `#b8801f / #c8922f / #f0c463`
- **Baum (Frost)**: Stamm `#3b2a1c`, Dreieckskrone `#2c4034` / `#38503f`, Schneespitze `rgba(223,233,236,.7)`
- **Fels**: Polygon `#655f56`, Lichtseite `#8b8377`, Skalierung `0.8 + hash*0.5`
- **Erzader**: Fels + Kristall `#3f9e78` (Frost: `#b9c6cc`) + Kupfersplitter `#c8702f`
- **Hütte**: Wand `#4a3a2a` / `#3a2c20`, Dach `#6b3f26` / `#82502f`, Fensterlicht `rgba(255,200,120,.9)`
- **Gras**: 3 Halme, `lineWidth 1.5`, Grasfarbe + 26 Helligkeit
- **Held**: Ellipse `rgba(230,188,82,.16)` + gestrichelter Ring `#e6bc52` (`[3,6]`),
  Körper `#8a6a3a` 10 × 20, Kopf `#e0b487` r = 6,5

**Vignette** (Bildschirmraum, nach allem gezeichnet):
`createRadialGradient(bw*.46, bh*.36, 0, bw*.5, bh*.5, max(bw,bh)*.72)`
→ `rgba(255,217,160,.10)` @0 · `rgba(0,0,0,.10)` @0.62 · `rgba(0,0,0,.62)` @1

**Typografie**
- Display: **Jersey 15** 400 — Titel 29 px, Overlay-Region 18 px, Kartentitel 19 px, Zoom 20 px, Nummer 15 px
- Text: **Nunito** 400/700/800/900 — Body 11,5 px, Badge/Stat 11 px, Chip 10,5 px, Label 9,5 px
- Uppercase-Labels: `letter-spacing: .05em`–`.06em`

**Radien**: 999 (Pill) · 16 (Panel) · 13 (Karte) · 12 (Bühne) · 10 · 9 · 8 · 7
**Abstände**: 3 · 5 · 6 · 8 · 9 · 10 · 12 · 13 · 14 · 16 · 18 px

## Assets

Keine Bilddateien — alle Grafik ist Canvas-/SVG-Code. Fonts: Google Fonts
`Jersey 15` + `Nunito` (400, 700, 800, 900). Für die Produktion lokal hosten.

## Bekannte Lücken / nächste Schritte

1. **Echte Regionsdaten**: `regionHolen()` asynchron gegen `regionen/r_<rx>_<ry>.json` austauschen;
   Ladezustand pro Region (`lädt` / `fertig` / `fehler`) rendern.
2. **Objektebene**: derzeit sind Bäume/Häuser aus dem Terraintyp abgeleitet. Echte Welten brauchen
   eine separate Objektliste je Region (`{ x, y, typ, rotation }`) und eine bewegliche Ebene
   (NPCs, Spieler), die **pro Frame über** den Chunk-Bitmaps gezeichnet wird — nicht mitgebacken.
3. **Pfadfindung** (zweistufig): lokales A* auf dem `Uint8Array` der geladenen Regionen für kurze
   Wege; Regionsgraph (Kantenübergänge je Region) für lange Routen.
4. **Editor-Pipeline**: Regionen mit Tiled o. ä. bauen und nach dem JSON-Format exportieren.
5. **Espenhain** ist im zweiten Prototyp handgebaut (SVG) und noch **nicht** ins Chunk-System
   überführt — er dient als Zielbild für die Detailqualität einer echten Region.

## Dateien

| Datei | Inhalt |
|---|---|
| `Weltkarte Chunks.dc.html` | Referenz-Implementierung: Streaming, Chunk-Cache, Culling, HUD, Minikarte |
| `Espenhain Karte.dc.html` | Handgebaute Einzelregion (SVG) — Zielbild für Detailtiefe |
| `support.js` | Laufzeit der Prototyp-Umgebung. **Nicht übernehmen**, nur damit die HTML-Dateien lokal öffnen |

Beide HTML-Dateien lassen sich direkt im Browser öffnen.
