# Handoff: Skaldenfeld — Spielwelt (Espenhain · Grauklamm · Mooswehr)

## Überblick

Isometrische, **nahtlos abgehbare Spielwelt** im Espenhain-Stil. Drei handgebaute Außengebiete
liegen auf einem gemeinsamen Kachelgitter und stoßen aneinander — wer über die Grenze läuft,
wechselt nichts, das Nachbargebiet ist längst gezeichnet, nur ein Gebietsbanner blendet auf.
Höhlen/Dungeons sind eigene kleine Karten (Mine); Schmiede und Schmelzofen öffnen **Menüs**
statt Innenräume. Die Weltkarte ist ein Overlay (Taste M) mit Reisen, Questmarken und
schwarzen, unerforschten Feldern (RuneScape-Manier).

Ziel der Umsetzung: dieses Gebiets-/Render-/Interaktionsmodell in der echten Codebasis nachbauen.

## Zu den Design-Dateien

Die beigelegten Dateien sind **Design-Referenzen in HTML** — lauffähige Prototypen, die Aussehen
und Verhalten zeigen, **kein Produktionscode zum Kopieren**. In der Zielumgebung (React / Vue /
Godot / Unity / native) mit deren etablierten Mustern nachbauen.

Zwei Teile sollten **inhaltlich** übernommen werden, nicht nur optisch:
1. **Sprite-Geometrie und Farben** — sie stammen 1:1 aus `Espenhain Karte.dc.html` (SVG) und sind
   in `Spielwelt.dc.html` nach Canvas portiert. Werte exakt übernehmen, sonst bricht der Stil.
2. **Gebietsmodell + Renderpipeline** — Kachelmathematik, Chunk-Backen, bewegliche Ebene,
   Platzierungsvalidierung, Zonen, Zaunverbindung.

## Fidelity

**High-fidelity.** Farben, Sprites, Abstände und Interaktionen sind final.

---

## Koordinaten & Renderpipeline

| Größe | Wert |
|---|---|
| Kachel | 64 × 32 px (2:1 isometrisch), `HW = 32`, `HH = 16` |
| Chunk | 8 × 8 Kacheln, Bildgröße `(512 + 2·44) × (256 + 118 + 34)` = 600 × 408 px |
| Chunk-Padding | `PADX 44`, `PADO 118` (Baum-/Dachüberhang), `PADU 34` (Schatten) |

Kachel → Weltpixel: `X = (wx - wy) · 32`, `Y = (wx + wy) · 16`
Weltpixel → Kachel: `x = (px/32 + py/16)/2`, `y = (py/16 - px/32)/2`

**Zwei Ebenen:**
- **Gebacken** (statisch): Boden, Deko, Bäume, Gebäude, Zäune, Adern — je 8 × 8 Kacheln einmal in
  ein Offscreen-Canvas, danach nur noch `drawImage`. Zeichenreihenfolge im Chunk ist die
  Diagonale `d = lx + ly` (Painter's Algorithm).
- **Pro Bild** (bewegt): Held, NPCs, Tiere, Gegner, Pfad, Ressourcenringe, schwebende Wappen,
  Lebensbalken, Trefferblitz, Kompass, Banner, Vignette.
  Danach werden **hohe Objekte vor dem Helden** (`HOCH`-Liste, Tiefe `x+y` größer als der Held,
  Abstand ≤ 6 Kacheln) nochmals darüber gezeichnet, damit die Figur hinter Bäumen/Dächern
  verschwindet.

Sichtbarkeit: alle Chunks aller aktiven Gebiete werden nach globaler Tiefe `(ox + cx·8) + (oy + cy·8)`
sortiert; Culling per Bildschirmabstand (`> hw + 420` bzw. `> hh + 300` verwerfen).

---

## Gebietsmodell (`GEBIETE`)

Ein Gebiet ist **ein Datensatz**, kein Code:

```js
{
  id, name, art, farbe,
  ox, oy,            // Ursprung im globalen Kachelgitter
  w, h,              // Größe in Kacheln (je Gebiet frei)
  grund,             // Grundbodenart
  start: {x, y},     // Startkachel (lokal)
  innen: true,       // nur Höhlen/Dungeons: kein Nachbargebiet sichtbar
  ausgang: {gebiet, x, y},
  mal: [ … ],        // Bodenoperationen, in Reihenfolge angewandt
  objekte: [ … ]     // gesetzte Objekte, NPCs, Tiere, Gegner, Gehege
}
```

### Bodenoperationen (`mal`)

| Op | Felder | Wirkung |
|---|---|---|
| `rect` | `t, x, y, w, h` | Rechteck füllen |
| `blob` | `t, x, y, rx, ry` | Ellipse mit Hash-Rand (`0.82 + hash·0.34`) — organische Flächen |
| `weg` | `t, b, p:[[x,y]…]` | Polylinie der Breite `b`, Rand per Hash aufgebrochen |
| `streu` | `t, x, y, w, h, d, s` | Streuung mit Dichte `d`, Seed `s` — für **Verzahnung an Gebietsgrenzen** |

**Nahtlose Übergänge** entstehen ausschließlich über `streu`-Bänder mit abnehmender Dichte
(z. B. Espenhain Nord: `FE` mit `d 0.72 / 0.34 / 0.14` über drei Bänder) plus einen
durchgehenden Weg über die Grenze. Es gibt keinen Blend-Shader.

### Bodenarten

`0` Gras · `1` Waldboden · `2` Fels · `3` Wasser · `4` Weg · `5` Holzboden · `6` Steinboden ·
`7` Moor · `8` Schnee · `9` Acker

Jede Art hat **drei Tonwerte**, gewählt per Kachel-Hash (`palTon(typ, hash)`) — genau wie Espenhain:

| Art | Töne |
|---|---|
| Gras | `#6d7a44` `#66723f` `#74814b` |
| Waldboden | `#4f5c33` `#556138` `#485430` |
| Fels/steinig | `#5c6349` `#646b4f` `#555c45` |
| Steinboden | `#737b74` `#6a726b` `#7c847d` |
| Weg | `#7e7053` `#877957` `#75684d` |
| Wasser | `#2c5a74` `#2a5670` `#2e5f79`, Grund `#24485d`, Randtiefe `#1a3444`, Gradient `#3a748f → #1e3d51` |
| Holzboden | `#5c4630` `#654e36` `#54402b` |
| Moor | `#5a6340` `#525b3a` `#616a48` |
| Schnee | `#c6d4db` `#bccbd3` `#d0dbe1` |
| Acker | `#6b5738` `#736040` `#655132` |

Wasser: Südkante wird um 4 px abgesenkt, Welle `#bfe4f2` (Alpha `0.18 + hash·0.3`), Ufersaum
`#9fd0e2` @ 0.33, Schilf bei `hash(210) > 0.55`.

### Deko-Schwellen (1:1 Espenhain)

| Boden | Regel |
|---|---|
| Gras/Moor/Acker/Wald | Schilf, wenn Nachbar Wasser und `hash(213) > 0.4` |
| Gras/Moor/Acker | Büschel bei `hash(1) > 0.52` (`#9aa860` / `#8a9a57`) |
| alle grasigen | Blume bei `hash(80) > 0.93` (`#e8e2d0` / `#e6bc52` / `#c98fb4`), Kiesel bei `hash(83) > 0.9` |
| Waldboden | Busch `> 0.87`, Pilz `> 0.81`, Stumpf `> 0.76`; **1–2 Bäume** wenn `hash(3) < 0.78` (`hash(4) > 0.62` → zwei) |
| Fels | 1–3 Brocken (`hash > 0.7` → 3, `> 0.34` → 2), nur wenn `hash(1) > 0.3` |
| Weg/Steinboden | 1–2 Pflastersteine `#94866a` / `#6d6047` @ 0.55 |
| Schnee | Verwehung bei `hash > 0.7` |

Alle Deko-Positionen werden innerhalb der Kachel per Hash versetzt (±34 px / ±15 px) und
skaliert — sonst zeichnet sich das Kachelraster als Gitter ab.

### Objekte

`objekte`-Einträge: `{t, x, y, …}`. Wichtige Typen:

| Gruppe | Typen |
|---|---|
| Gebäude | `huette` (`dach: gras\|stroh\|schindel`, `kamin`), `schmiede` (`menu`), `schmelze` (`menu`), `taverne`, `speicher`, `stall`, `huehnerstall`, `muehle`, `markt`, `hoehle` (`tuer`), `wehr` |
| Dorfdetail | `brunnen`, `backofen`, `feuerstelle`, `holzstapel`, `heuhaufen`, `karren`, `kisten`, `beet`, `laterne`, `bank`, `trog`, `steg`, `bruecke` |
| Natur | `baum` (Espe), `tanne`, `fels`, `ader` (`erz: kupfer\|zinn\|eisen\|silber`) |
| Zäune | `zaun {x,y,len,dir}` → `zaunteil` (Palisade), `weide {x0,y0,x1,y1,tore}` → `latte` (Lattenzaun), `ring {…}` → Palisadenring |
| Lebendig | `npc {name, rede}`, `tier {art: kuh\|huhn}`, `gegner {art: frostkriecher}` |

Drei Verhaltenslisten steuern die Logik:
`BLOCKER` (blockiert Pfad) · `HOCH` (wird vor dem Helden nachgezeichnet) · `NUTZBAR` (anklickbar).

### Platzierungsvalidierung (wichtig!)

`baueGebiet()` korrigiert fehlerhafte Daten selbst, statt sie still zu verschlucken:

1. Objekt auf Wasser (außer `steg`/`wehr`/`bruecke`) oder auf einer **schon belegten Kachel**
   → Spiralsuche bis Radius 4 auf die nächste passende freie Kachel, sonst `console.warn` + verwerfen.
2. Zaun-/Palisadenteile werden in solchen Fällen **ausgelassen** (nicht verschoben), damit die
   Zaunlinie nicht ausbeult.
3. Anschließend werden **Zaunverbindungen** aus den Nachbarkacheln abgeleitet:
   `verb = {ox, mx, oy, my}`. Jede Zaunkachel zeichnet einen Pfosten in der Kachelmitte und
   Riegel nur zu vorhandenen Nachbarn — dadurch schließen Ecken und Tor-Enden sauber.
   Richtungsoffsets Mitte → Kantenmitte: `ox (+16,+8)`, `mx (−16,−8)`, `oy (−16,+8)`, `my (+16,−8)`.

Ohne diese Stufe war jede neue Objektzeile Glückssache (unsichtbare Doppelbelegungen,
schwimmende Felsen).

---

## Bewegung, Kampf, Gehege

**Held:** Klick auf Kachel → A* (8 Richtungen, kein Eckenschneiden, Kosten: Weg/Bohlen/Stein 0.78,
Moor 1.4, Waldboden 1.15, sonst 1.0, Budget 9000 Knoten, bester Teilweg wenn kein Ziel erreichbar).
WASD/Pfeiltasten steuern direkt, `E` benutzt das nächste Objekt (≤ 2.4 Kacheln), `M` Weltkarte,
`Esc` schließt Overlays, rechte Maustaste schiebt die Kamera, Rad zoomt (0.6 … 3.0).

**Figuren:** `eFigurDetail()` zeichnet Beine/Arme im Gegentakt, Rumpf, Gürtel, Schulterstück,
Kopf mit Blickrichtung (Gesicht nur, wenn zum Betrachter gedreht), Umhang, Waffe/Werkzeug.
Blickrichtung kommt aus der Laufrichtung im Bildschirmraum (`sx = dx − dy`, `sy = dx + dy`) und
wird nachgezogen (Lerp `dt·6`), damit nichts springt. Tiere haben eigene Zyklen: Kuh im
Diagonalgang mit Körperfederung, wedelndem Schwanz und Grasen im Stand; Huhn mit Trippelschritt
und Picken.

**Kampf:** Klick oder `E` auf ein Wesen setzt `kampfZiel`. Solange der Held ≤ 2.6 Kacheln daneben
steht, fällt alle **780 ms** ein Schlag (3–7 Schaden); Ziel blitzt 150 ms auf, Lebensbalken über
dem Kopf. Bei 0 → Beute, Meldung, **Respawn nach 26 s** an der Heimatkachel.

| Wesen | Stufe | Leben | Tempo | Revier | Beute |
|---|---|---|---|---|---|
| Frostkriecher | 12 | 26 | 0.9 | 5 | Frostsplitter |
| Kuh | 3 | 16 | 0.7 | 3 | Rindfleisch |
| Huhn | 1 | 6 | 1.4 | 2 | Federn |

**Wanderlogik:** Ziel und **jeder Kachelschritt** laufen durch `begehbarFuer(wesen, x, y)`:
- Tiere mit `zone` (aus dem umgebenden `weide`-Rechteck, innen um 1 Kachel eingerückt) bleiben
  hinter dem Zaun, obwohl das Tor für den Helden offen ist.
- Gegner ohne Zone meiden Fels und Steinboden und bleiben in `revier + 1` um die Heimatkachel —
  darum gleitet nichts über die Berge.

**Ressourcen:** Adern und Bäume werden per Klick abgebaut (`+1 Erz` / `+1 Holz`), sind 25 s
erschöpft und markieren sich mit pulsierendem Goldring; die Leiste „In der Nähe“ listet die
sechs nächsten Ziele.

---

## Weltkarte (Overlay, Taste M)

- Backing Store aus `clientWidth/Height × devicePixelRatio` — sonst verzerren Beschriftungen.
- Entdeckte Gebiete zeigen ihr 1-px-pro-Kachel-Thumbnail + goldenen Rahmen + Namensplakette,
  alles andere bleibt `#0a0c10` mit „unerforscht“. Sechs geplante Gebiete stehen als schwarze
  Platzhalter im Raster.
- Klick auf ein entdecktes Gebiet reist dorthin, Shift-Klick setzt eine Wegmarke, Questmarken
  sitzen als blaue Rauten auf der Karte. Ein Kompasspfeil am Bühnenrand (auf das Sichtrechteck
  geklemmt, nicht auf einen Kreis) zeigt Richtung und Entfernung.

## Formate

Umschalter über der Bühne: **Handy 390 · Tablet 834 · Desktop voll**. Abhängig davon:
Bühnenhöhe (`min(56vh,420px)` / `min(58vh,520px)` / `min(70vh,660px)`), HUD-Panelbreite
(132/162/184), Minikarte (112×84 / 140×104 / 162×120), Titelgröße (22/25/29 px), Start-Zoom
(0.8/0.92/1.0), Steuerungshinweis auf Handy ausgeblendet, Weltkarten-Overlay einspaltig auf Handy.

## Design-Tokens

Rahmen/HUD wie im restlichen Skaldenfeld: Gold `#e6bc52`, Rahmenbraun `#4a3a26` / `#33291c`,
Panelbraun `#31261f` / `#241d18` / `#161311`, Kopfzeile `#2b3a42 → #1a1512`, Kontur `#0b0908`,
Text `#f0e7d6` / `#a99a82` / Label `#7d7263`, Blau `#7fb4d4`, Kupfer `#c8702f`, Glut `#f0872c` /
`#ffb95c`, Rot `#a8483c`. Typografie: **Jersey 15** (Titel 29/25/22 px, Overlay 19 px) und
**Nunito** 400–900 (Body 11.5 px, Chip 10.5 px, Label 9.5 px).

## Bekannte Lücken / nächste Schritte

1. **Kampf ist einseitig** — Gegner schlagen nicht zurück, der Held hat keine Lebensanzeige.
2. **Menüs sind eingebettete Screens** (`Schmiede`, `Schmelzofen`) ohne gemeinsamen Inventarzustand
   mit der Welt; Beute (Erz/Holz/Fleisch/Federn) liegt nur in der Weltlogik.
3. **Quests** sind Marken plus Text, ohne Fortschritt und Abgabe.
4. **Streaming**: alle Außengebiete liegen gleichzeitig im Speicher (drei Gebiete). Für viele
   Gebiete das Chunk-Streaming aus `Weltkarte Chunks.dc.html` (Ladering + Eviction) darüberlegen.
5. **Gebiete kommen aus Code-Literalen** — für echte Weltarbeit ein Editor/JSON-Format
   (`gebiete/<id>.json`) plus Import.

## Dateien

| Datei | Inhalt |
|---|---|
| `Spielwelt.dc.html` | Die Spielwelt: Gebiete, Renderer, Bewegung, Kampf, Weltkarte, Formate |
| `Espenhain Karte.dc.html` | **Stilquelle** — alle Sprites als SVG mit Originalfarben |
| `Schmiede.dc.html` | Schmiedemenü, geöffnet aus der Welt |
| `Schmelzofen.dc.html` | Schmelzmenü, geöffnet aus der Welt |
| `support.js` | Laufzeit der Prototyp-Umgebung. **Nicht übernehmen**, nur damit die Dateien lokal öffnen |

Alle `.dc.html`-Dateien lassen sich direkt im Browser öffnen.
