# Handoff: Skaldenfeld — Spielwelt (Ressourcen-Kontingente, Reiter-Panel, Gebäude-Menüs)

## Overview
Isometrische, nahtlos begehbare 2D-Spielwelt (Espenhain, Grauklamm, Mooswehr + Innenräume Schmiede/Mine).
Held läuft per Klick/WASD, kämpft, sammelt Ressourcen. HUD: Minikarte + Statuswerte oben rechts,
Reiter-Panel (Rucksack / Fähigkeiten) unten rechts, Gebietsbanner oben, Weltkarte als Overlay (Taste `m`).

Dieses Handoff dokumentiert vor allem die **letzten Änderungen** (Abschnitt „Neu in dieser Runde"),
enthält aber genug Kontext, um das Ganze nachzubauen.

## About the Design Files
Die Dateien in diesem Bündel sind **Design-Referenzen in HTML** — lauffähige Prototypen, die Aussehen
und Verhalten zeigen, kein Produktionscode zum Kopieren. Aufgabe ist es, diese Designs in der
Zielumgebung des Codebases nachzubauen (React/Vue/Unity/native, was auch immer vorhanden ist) und dabei
die etablierten Muster und Bibliotheken zu nutzen. Existiert noch keine Umgebung, das passendste
Framework wählen (für dieses Spiel: Canvas-2D- oder Engine-basiert, HUD als DOM/UI-Layer).

Technisch sind die Prototypen „Design Components": `*.dc.html` mit HTML-Template + Logikklasse,
`support.js` ist die Laufzeit, `grafik.js` die kanonische Sprite-Bibliothek (Canvas-Zeichenfunktionen).
Das Rendering der Welt läuft in einem `<canvas>`; das HUD ist DOM mit Inline-Styles.

## Fidelity
**High-fidelity.** Farben, Größen, Typografie, Timings sind final und exakt so übernehmbar.
Die Weltgrafik ist prozedural in Canvas gezeichnet (`grafik.js` + `e*`-Funktionen in `Spielwelt.dc.html`),
keine Bitmaps.

---

## Neu in dieser Runde (bitte hier zuerst umsetzen)

### 1. Ressourcen-Kontingente (Bäume, Erzadern)
Jeder Ressourcenknoten hat eine endliche Menge; ist sie erschöpft, bleibt nur Stumpf bzw. nackter Stein,
nach einer Wartezeit wächst der Knoten wieder nach.

- Kontingente (`KONTINGENT`): `baum: 4`, `tanne: 6`, Erz je Art: `kupfer: 5`, `zinn: 4`, `eisen: 4`, `silber: 2`.
  Fallback für Unbekanntes: 3.
- `NACHWUCHS = 40000` ms bis ein erschöpfter Knoten wieder voll ist.
- Zustand: `vorrat: Map<"x,y", restMenge>`, `leer: Map<"x,y", zeitpunktErschöpft>`.
  Schlüssel sind **Weltkoordinaten** (`gx + "," + gy`), nicht gebietslokale.
- Erschöpft → Sprite wechselt: Baum/Tanne → `eStumpf(g, X, Y, 1.15)`, Ader → `eErzLeer(g, X, Y)`
  (Felskörper der Ader ohne Kristalle/Glow, mit dunklen Kerben an den Stellen der Kristalle,
  Farben: Körper `#6b736d` / `#565e59` / `#7c847d`, Kerben `#4c534e` bei 55 % Deckkraft, Splitter `#9aa29b` bei 30 %).
- Da Objekte in gecachte Chunk-Canvases gebacken werden, muss beim Zustandswechsel der betroffene
  Chunk verworfen werden: `frischeKachel(gx, gy)` löscht `gebiet.chunks[cx + "," + cy]`
  (mit `cx = floor((gx - geb.ox) / CH)`).
- Nachwuchs läuft im `scanKnoten()`-Takt: Einträge in `leer` älter als `NACHWUCHS` löschen und Chunk auffrischen.
- **Keine** „x von y"-Anzeige im HUD (bewusst entfernt); Knotenlabels zeigen nur den Namen.

### 2. Automatischer Abbau mit Fortschrittskreis
Klick auf Baum/Ader startet einen laufenden Abbau, der sich selbst wiederholt, bis der Knoten leer ist.

- Zustand `abbau = { key, o, gx, gy, ab, bis, dauer }`; `dauer`: **Ader 1600 ms**, **Baum 1300 ms**.
- Takt `abbauTakt(t)` jeden Frame nach `kampfTakt(t)`:
  - Knoten inzwischen leer → Abbau beenden.
  - Held weiter als **1,9 Kacheln** entfernt → Zyklus zurücksetzen (`ab = t; bis = t + dauer`), nicht abbrechen.
  - `t >= bis` → 1 Einheit einsammeln (Erz 18 EP, Holz 15 EP), Fähigkeits-EP buchen,
    `vorrat` dekrementieren; bei 0 → `leer` setzen, Chunk auffrischen, Meldung
    „Ader erschöpft — der Stein bleibt." / „Baum gefällt — nur der Stumpf bleibt."; sonst nächster Zyklus.
  - Rucksack voll → Abbau endet (Meldung aus `einsammeln`).
- Kampfstart (`benutze` auf Gegner) setzt `abbau = null`.
- Fortschrittsanzeige in der Welt (Canvas, vor den Ressourcenmarken gezeichnet):
  isometrischer Ring um die Knotenkachel, Radien `rx = 22`, `ry = 11`
  (gezeichnet als Kreis mit `scale(1, ry/rx)`), Linienbreite `3.5 / zoom`, runde Kappen.
  Spur `rgba(12,10,7,.55)`, Füllbogen ab −90° im Uhrzeigersinn,
  Farbe **Ader `#7fb4d4`**, **Baum `#68c258`**; am Bogenende ein Punkt `#fff6dd`, Radius `3 / zoom`.
  Fortschritt `p = min(1, (t - ab) / dauer)`, `p = 0` solange der Held zu weit weg ist.

### 3. HUD: Reiter-Panel unten rechts (Rucksack / Fähigkeiten)
- Rechte Spalte: `position:absolute; right:10px; top:10px; bottom:10px; display:flex; flex-direction:column;
  align-items:flex-end; justify-content:space-between; gap:8px; overflow:hidden`
  → Minikarte/Status oben, Reiter-Panel **unten**.
- Panel: Breite 100 px (Handy) / 138 px (Tablet+Desktop), Höhe **164 px (Handy) / 190 px (sonst)**,
  `flex:0 1 auto; min-height:0; max-height:<gleicher Wert>; overflow:hidden; display:flex; flex-direction:column`,
  Padding `8px 9px 9px`, Radius 10, Rahmen `1px solid #4a3a26`, Hintergrund `rgba(12,11,8,.88)`.
  **Höhe ist beim Reiterwechsel identisch** und es gibt **keine Scrollbalken** in keinem Format.
- Reiterzeile **unten im Panel**, `flex:none; margin-top:8px; padding-top:7px; border-top:1px solid #2c2418`,
  zwei Buttons `flex:1; height:26px`, Radius 6.
  Aktiv: Hintergrund `linear-gradient(180deg,#4a3a26,#33281a)`, Rahmen `#6a5638`, Icon-Stroke `#efc04a`.
  Inaktiv: `rgba(18,16,11,.6)`, Rahmen `#33291c`, Stroke `#8a7d68`. Hover: Rahmen `#6a5638`.
  **Nur Icons, keine Textlabels** (Tooltip = `title`): Rucksack-Icon (Tasche mit Griff),
  Fähigkeiten-Icon (Stern), 15×15 px SVG, `stroke-width:1.9`, runde Kappen/Ecken.
- Reiter „Rucksack": Kopfzeile „RUCKSACK" (8,5 px, 800, `#7d7263`, uppercase, letter-spacing .06em) +
  Zähler `belegt / 24` rechts (9,5 px, 900; `#a99a82`, ab 20 Stück `#efc04a`, voll `#e0574a`).
  Gitter **4 Spalten × 6 Zeilen**, `grid-template-rows:repeat(6,1fr)`, `flex:1; min-height:0`,
  Gap 3 px (Handy) / 4 px — füllt die Panelhöhe exakt aus, kein Scrollen.
  Belegter Platz: Rahmen `#5a482e`, Hintergrund `linear-gradient(180deg,#2a2016,#1b1410)`,
  Punkt 9×9 px, Radius 2, Farbe je Ware (Kupfererz `#c8702f`, usw.), `inset 0 1px 0 <Hellton>`.
  Leerer Platz: Rahmen `#2c2418`, Hintergrund `rgba(255,255,255,.015)`.
- Reiter „Fähigkeiten": Kopfzeile „FÄHIGKEITEN" + `Σ <Summe der Stufen>`.
  Vier Zeilen, Container `flex:1; min-height:0; justify-content:space-between; gap:2px`:
  **Bergbau `#c8702f`**, **Holzfällen `#68c258`**, **Kampf `#e0574a`**, **Sammeln `#7fb4d4`**.
  Zeile = Name (8,5 px, 800, `#a99a82`, line-height 1.1) + Stufe (9,5 px, 900, Fähigkeitsfarbe)
  über einem Fortschrittsbalken 3 px hoch, Radius 2, Spur `#100b07` mit Rahmen `#0a0705`.
- Fähigkeits-EP: `koennen = { bergbau, holzfaellen, kampf, sammeln }`.
  Buchung: Abbau Ader +18 → bergbau, Baum +15 → holzfaellen; erlegtes Wesen `stufe*6` →
  `kampf` (wild) bzw. `sammeln` (zahm/Vieh).
  Stufe: `1 + floor(sqrt(ep / 35))`; Balkenanteil zwischen `35*(st-1)²` und `35*st²`, min. 2 %.

### 4. Gebietsbanner oben statt mittig
Beim Gebietswechsel: Schriftgröße `max(26, min(46, bühnenHöhe * 0.085))` px („Jersey 15"),
Baseline `y = max(72, min(bühnenHöhe * 0.16, 130))`, horizontal zentriert.
Name `#e6bc52` mit Schatten `rgba(0,0,0,.5)` (+2/+2), darunter die Gebietsart in Versalien
(12 px, 800, `#a99a82`, +20 px). Einblenden 400 ms, Ausblenden 600 ms, Standzeit 2800 ms.

### 5. Klick auf Schmiede / Schmelzofen öffnet direkt das Untermenü
- Objekte tragen `menu: "schmiede"` bzw. `menu: "schmelze"`; Menü = Vollflächen-Overlay
  (`z-index:9`, Hintergrund `#14100c`) mit der jeweiligen Unter-Komponente und
  Button „Zurück zur Welt · Esc" oben rechts.
- Klick auf den **Gebäudesprite** (nicht nur die Ankerkachel) leitet auf das Gebäude um:
  Der Sprite ragt nach oben, überdeckt in der Isometrie also Kacheln mit kleinerem `x+y`.
  Treffertest `bauNah(px, py)` über isometrische Achsen:
  `tief = (gx+gy) - (px+py)` muss in `[-0.4, 3.6]` liegen,
  `quer = (gx-gy) - (px-py)` in `[-1.4, 1.4]`; nächster Kandidat nach `hypot(quer, tief)`.
  Nur Objekte mit `menu` oder `tuer` sind Kandidaten, und nur wenn die geklickte Kachel selbst
  kein nutzbares Objekt trägt — damit Laufklicks daneben nicht versehentlich Menüs öffnen oder Innenräume betreten.
- Der Held läuft hin; beim Ankommen wird `benutze(ziel)` automatisch ausgeführt.
  Reichweite für `menu`/`tuer` **3,6 Kacheln**, sonst 2,6.
  Menü öffnen leert die Tastenmenge und den Pfad (`tasten.clear()`, `pfad = []`).

---

## Bestehender Rahmen (Kurzreferenz)

### Screens / Views
1. **Weltansicht** — Canvas-Welt + HUD. Oben links Titel/Gebiets-Chips + Questzeile, unten links Zoom −/+
   und Hinweiszeile „klicken = gehen · wasd · e = benutzen · m = karte", Meldungs-Pille zentriert
   (`bottom:52px`, Radius 999, `rgba(12,11,8,.92)`, Rahmen `#4a3a26`, Text 11,5 px 900 `#e6bc52`),
   rechts die Spalte aus Minikarte/Status und Reiter-Panel.
2. **Weltkarte-Overlay** (`m`) — entdeckte Gebiete als Miniaturbilder, Klick = reisen, Shift-Klick = Wegmarke.
3. **Schmiede** / **Schmelzofen** — eigene Komponenten als Vollflächen-Untermenü.
4. **Innenräume** (Mine, Schmiede-Karte) — eigene kleine Gebietskarten, Betreten über Türobjekte,
   Verlassen über `tuerInnen`.

### Interaktionen
- Klick auf Boden = Pfad (A* mit Kostenunterschieden je Boden), Klick auf Wesen/Objekt = hinlaufen + benutzen,
  `e` = nächstes Objekt im Umkreis 2,4 benutzen, WASD/Pfeiltasten = direkt gehen, `Esc` schließt Overlays.
- Kampf: Schlag alle 780 ms bei Abstand ≤ 2,6; Gegenschlag wilder Gegner alle 1100 ms (2–4 Schaden);
  Held 40 LP; erlegte Gegner verschwinden und respawnen mit vollem Leben.
- Rucksack: 24 Plätze, ein Stück je Platz; voller Rucksack verhindert weiteres Einsammeln.

### Design Tokens
- Gold/Akzent `#e6bc52`, hell `#efc04a`, Text `#f0e7d6`, Sekundärtext `#a99a82`, Tertiär `#7d7263`,
  Rahmen `#4a3a26` / `#33291c` / `#2c2418`, Flächen `rgba(12,11,8,.88)` / `rgba(18,16,11,.72)`, Tiefe `#100b07`.
- Semantik: Leben/Erfolg `#68c258`, Gefahr `#e0574a`, Kühl/Info `#7fb4d4`, Erz/Kupfer `#c8702f`, Feuer `#ff9d3c`.
- Erze: Kupfer `#c8702f` (Kristall `#3f9e78`), Zinn `#b9c6cc`/`#8d9aa1`, Eisen `#a5583c`/`#6f3c2a`, Silber `#dfe9ec`/`#a9b4bb`.
- Typografie: „Jersey 15" für Überschriften/Zahlenlabels, „Nunito" (800/900) für UI-Text; HUD-Größen 8–12 px,
  Titel 22 px (Handy) / 25 (Tablet) / 29 (Desktop).
- Radien: 5 (Slot), 6 (Reiter), 7 (Minikarte), 8 (Buttons), 10 (Panels), 999 (Pillen).
- Formate: Handy 390 (Zoom 0.8), Tablet 834 (0.92), Desktop 1520 (1.0); Bühnenhöhe
  `min(56vh,420px)` / `min(58vh,520px)` / `min(70vh,660px)`.

### Assets
Keine Bitmaps — alle Sprites sind Canvas-Zeichenroutinen in `grafik.js` (kanonisch) und den
`e*`-Funktionen in `Spielwelt.dc.html`. Icons im HUD sind Inline-SVG-Pfade. Fonts: Google Fonts
„Jersey 15" und „Nunito".

## Files
- `Spielwelt.dc.html` — Hauptdesign: Welt, HUD, Kampf, Abbau, Reiter-Panel, Weltkarte.
- `grafik.js` — Sprite-Bibliothek (Canvas).
- `support.js` — Laufzeit der Design Components (nur zum Öffnen der Prototypen nötig).
- `Schmiede.dc.html`, `Schmelzofen.dc.html` — Untermenüs.
- `Espenhain Karte.dc.html`, `Weltkarte Chunks.dc.html`, `Anmeldung.dc.html` — begleitende Designs.

Prototyp öffnen: `Spielwelt.dc.html` direkt im Browser (die anderen Dateien müssen daneben liegen).
