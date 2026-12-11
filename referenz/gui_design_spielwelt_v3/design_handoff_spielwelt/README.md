# Handoff: Skaldenfeld — Spielwelt (Eier & Beute, Zielerfassung, eigener Zeiger, Rechtsklickmenü)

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

### A. Eier, Hühnerbeute und Rucksack-Symbole
- **Eier legen:** Hühner mit `zone` (Gehege) legen im Takt ein Ei auf ihre Kachel.
  Ein Huhn kann **höchstens ein Ei gleichzeitig** liegen haben (`n.hatEi`); erst nach dem Aufheben
  startet der nächste Timer (`16000 + random*14000` ms; erster Timer `6000 + random*14000` ms).
  Weltweit höchstens **8** Eier gleichzeitig; nie zwei auf derselben Kachel.
  Ei-Datensatz: `{x, y, ab, gebiet, huhn}`.
- **Ei-Sprite** (`eEi`): weißliches Oval (rx 5.2 / ry 6.8) in `#f3ead6` mit Glanzfleck `#fffaf0`,
  Kontur `rgba(140,124,96,.6)`, Bodenschatten und ein sanft pulsierender heller Schimmer
  (Alpha 0.18–0.34, Periode ~500 ms).
- **Aufheben:** Klick auf das Ei, `e` in 1,9 Kacheln Nähe, oder Rechtsklickmenü → „Aufheben Ei".
  Gibt 1 Ei, +8 EP auf **Sammeln**.
- **Huhn erlegt:** gibt jetzt **Federn und Fleisch** (Federn aus `GEGNER.huhn.beute`,
  zusätzlich `einsammeln("fleisch", "Hühnerfleisch", …, 4 EP)`).
- **Rucksack-Symbole:** jeder belegte Platz zeigt ein gezeichnetes 17×17-SVG statt eines Farbpunkts —
  Füllpfad in der Warenfarbe mit Kontur `rgba(10,9,7,.55)` (1.4) plus heller Strichpfad
  (Warenhellton, 1.3, Alpha .85). Warensymbole: Erzbrocken, Holzscheit, Fleischstück, Feder,
  Ei (schmal oben, breit gerundet unten), Frostsplitter.
- **Stapelbarkeit:** **Federn stapeln** (ein Platz, Zähler unten rechts im Slot:
  8 px, 900, `#f0e7d6`, Textschatten `0 1px 0 #0a0907, 0 0 3px #0a0907`; Tooltip „Federn × n").
  Erz, Holz, **Fleisch**, **Eier** und Splitter belegen je einen eigenen Platz.
  `plaetzeBelegt()` zählt Federn daher als `min(1, anzahl)`.

### B. Zielerfassung, eigener Zeiger, Rechtsklickmenü
- **Wesen werden am Körper getroffen**, nicht über die Bodenkachel (`wesenAmSchirm(p)`):
  Rechteck um den gezeichneten Sprite in Bildschirmkoordinaten
  (Huhn ±24 breit / 34 hoch, Gegner/Kuh ±28 / 52, NPC ±24 / 58; unten +16), plus 7 px Toleranzrand.
  Analog `eiAmSchirm(p)`: Radius 18 um den Ei-Mittelpunkt, y-Achse mit Faktor 1.8 gestaucht.
- **Markierung klebt am Ziel:** über einem Wesen/Ei wird kein Kachelrhombus gezeichnet, sondern ein
  Ring an der **fließenden** Position (Ellipse rx 20 / ry 10; `rgba(224,87,74,.8)` bei Gegnern,
  sonst `rgba(240,231,214,.7)`) — Wesen bewegen sich, die Kachel wäre versetzt.
  Das **Kampfziel** trägt zusätzlich dauerhaft einen pulsierenden roten Ring (rx 21 / ry 10.5).
- **Eigener Mauszeiger** statt Systemcursor: SVG-Data-URIs, goldene Linie `#f0d68a` (2.2) auf dunklem
  Umriss `#0a0907` (4.6), 34×34. Varianten: Pfeil (Boden), Spitzhacke (Ader), Axt (Baum),
  Schwert (Gegner), Sprechblase (NPC), Tür (Schmiede/Schmelzofen/Eingänge), Hand (Ei, zahme Tiere,
  sonstige nutzbare Objekte). Wichtig: **kein `;utf8`** in der Data-URI (das Semikolon zerlegt die
  Style-Deklaration) und der Cursor wird direkt am Canvas gesetzt
  (`leinwand.current.style.cursor = …`), nicht über den Template-Stil.
- **Rechtsklickmenü** („Was tun?"): sammelt alle Ziele unter dem Zeiger und listet sie —
  „Angreifen · <Name> (Stufe n)", „Reden · <Name>", „Aufheben · Ei", „Abbauen/Holz schlagen/Öffnen/
  Betreten · <Objekt>", zuletzt immer „Hierher gehen". Erscheint nur bei ≥ 2 Einträgen.
  Panel: min-width 150, Radius 9, Rahmen `#4a3a26`, Grund `rgba(12,11,8,.96)`,
  Schatten `0 12px 30px rgba(0,0,0,.6)`; Kopfzeile „WAS TUN?" (8,5 px, 900, `#7d7263`),
  Zeilen mit Aktion (11 px, 900, `#f0e7d6`) + Zielname (10,5 px, 800, typfarbig:
  Gegner `#e8968c`, NPC `#7fb4d4`, Ei `#f3ead6`, Objekt `#e6bc52`, Boden `#a99a82`),
  Hover `rgba(230,188,82,.14)`. Klick daneben oder Esc schließt; **Rechtsklick auf ein anderes Ziel
  schaltet das Menü um** (das Overlay reicht `contextmenu` an dieselbe Behandlung weiter).

### C. Runde Minikarte, Leben/Kraft-Leiste, Weltkarten-Zoom
- **Minikarte rund:** Kreis-Panel (Durchmesser = `L().mini`), `border-radius:50%`, Padding 4,
  Rahmen `2px solid #4a3a26`, innen `inset 0 0 0 1px rgba(230,188,82,.16)`; Canvas 300×300,
  ebenfalls rund beschnitten. Die frühere Statuswertliste darunter entfällt.
- **Leben/Kraft-Leiste unten:** eigenes Panel (Desktop 300 px breit, mittig; Handy `left:10px;right:118px`),
  zwei Balken nebeneinander, je 7 px hoch, Radius 4, Spur `#100b07`/Rahmen `#0a0705`.
  Leben `linear-gradient(90deg,#3f8a34,#68c258)`, Kraft (`Þrek`) `linear-gradient(90deg,#2c6f8e,#7fb4d4)`.
  Labels 8,5 px/900/`#7d7263` uppercase, Werte 9,5 px/900 in Balkenfarbe;
  am Handy Kurzform („Þrek", nur Zahl ohne „/ 100").
- **Kraft (Þrek):** 0–100, sinkt mit 5,5/s beim Laufen, Abbauen oder Kämpfen, regeneriert mit 9/s im Stehen.
- Am Handy rutschen Steuerzeile (Zoom) auf `bottom:54px` und die Meldungspille auf `bottom:96px`;
  die Hinweiszeile („klick = gehen · wasd · e · m") wird am Handy ausgeblendet.
- **Weltkarte:** Zoomknöpfe **+ / – / ALL** unten rechts in der Karte (30×30, Radius 8,
  Rahmen `#4a3a26`, Grund `rgba(18,16,11,.9)`, Gold `#e6bc52`, ALL in `#a99a82`);
  Faktor 1.35 pro Schritt, Bereich 1–5, Ausschnitt zentriert auf den Helden.
  **Auf macOS ist der Mausrad-Zoom in der Weltansicht abgeschaltet** (Magic Mouse/Trackpad
  löst sonst permanent Zoom aus) — Zoom dort nur über die Knöpfe.

### D. Held-Hervorhebung
Der Held trägt einen warmen Bodenschein (Radialverlauf `rgba(230,188,82,.30)` → transparent, rx 34/ry 17),
einen festen goldenen Ring (rx 20 / ry 10, `#e6bc52`, 2.2) und einen pulsierenden gestrichelten
Außenring (rx 30 / ry 15, Dash 3/6). **Kein Wimpel oder Marker über dem Kopf.**

### E. Namen nur bei Bedarf
Über Tieren, Gegnern und NPCs stehen **keine dauerhaften Namensschilder** mehr — der Name erscheint
im Hover-Label über dem Ziel bzw. im Rechtsklickmenü.

---

## Frühere Runde (bereits umgesetzt, hier nur als Kontext)

- **Ressourcen-Kontingente:** `KONTINGENT` (baum 4, tanne 6, kupfer 5, zinn 4, eisen 4, silber 2; Fallback 3),
  `NACHWUCHS = 40000` ms; erschöpft → `eStumpf` bzw. `eErzLeer`; Chunk-Cache per `frischeKachel(gx, gy)` verwerfen.
- **Automatischer Abbau** mit Fortschrittsring am Knoten (Ader 1600 ms / Baum 1300 ms; rx 22 / ry 11;
  Ader `#7fb4d4`, Baum `#68c258`; Punkt `#fff6dd` am Bogenende), läuft weiter bis der Knoten leer ist.
- **Reiter-Panel unten rechts** (Rucksack / Fähigkeiten) mit Icon-Reitern am **unteren** Panelrand,
  fixer Höhe (Handy 164 / sonst 190 px) und **ohne Scrollbalken**; Gitter 4 × 6.
- **Fähigkeiten:** Bergbau `#c8702f`, Holzfällen `#68c258`, Kampf `#e0574a`, Sammeln `#7fb4d4`;
  Stufe `1 + floor(sqrt(ep / 35))`.
- **Gebietsbanner oben** statt mittig; **Klick auf Gebäudesprite** öffnet Schmiede/Schmelzofen direkt
  (isometrischer Treffertest `bauNah`, Reichweite 3,6 Kacheln für `menu`/`tuer`).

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
