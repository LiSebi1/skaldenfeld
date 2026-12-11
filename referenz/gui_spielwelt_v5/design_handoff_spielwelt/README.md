# Handoff: Skaldenfeld — Spielwelt (Isometrisches Browser-RPG)

## Überblick

Skaldenfeld ist ein isometrisches 2D-Rollenspiel im Browser (Vorbild: RuneScape-Klassiker, nordische Anmutung). Diese Übergabe beschreibt die **komplette Spielwelt-Ansicht**: nahtlose Außenwelt mit drei Gebieten, betretbare Innenräume, Ressourcenabbau, Kampf, Fischen, Rucksack, Fähigkeiten, runde Minikarte und Weltkarte — inklusive aller Zahlen, Farben und Regeln, die für eine 1:1-Umsetzung nötig sind.

## Zu den Design-Dateien

Die HTML-Dateien in diesem Paket sind **Design-Referenzen**, keine Produktionsvorlage. Sie zeigen exakt, wie das Spiel aussehen und sich verhalten soll. Aufgabe ist es, diese Designs **in der Zielumgebung nachzubauen** (React/Vue/TypeScript-Canvas-Engine, Svelte, native App …) und dort die etablierten Muster des Projekts zu verwenden. Existiert noch keine Umgebung: eine schlanke TypeScript-Canvas-Anwendung (Vite) ist die naheliegende Wahl — das Spiel rendert ohnehin fast vollständig in ein einziges `<canvas>`, das UI-Drumherum ist DOM.

`support.js` ist die Laufzeit des Design-Werkzeugs (Template-Streaming). Sie wird **nicht** portiert; nur `Spielwelt.dc.html` (Logikklasse + Template) und `grafik.js` (Sprite-Bibliothek) sind inhaltlich relevant.

## Fidelity

**High-Fidelity.** Farben, Größen, Zeiten und Spielregeln sind final und sollen pixelgenau übernommen werden. Wo unten eine Zahl steht, ist sie die Vorgabe.

---

# 1. Weltmodell

## 1.1 Kachelgitter und Projektion

- Ein einziges globales Kachelgitter für alle Gebiete. Weltkoordinaten sind ganzzahlige Kachelpositionen `(wx, wy)`.
- Isometrische Projektion, halbe Kachelmaße: `HW = 32`, `HH = 16`.
  ```
  X = (wx - wy) * HW
  Y = (wx + wy) * HH
  ```
- Eine Bodenkachel ist die Raute `(X, Y-HH) → (X+HW, Y) → (X, Y+HH) → (X-HW, Y)`.
- Kamera: `kam = {x, y, zoom}`, Zoom-Grenzen `0.6 … 3.0`, Schrittfaktor `×1.22` / `×0.82`. Mausrad-Zoom ist **deaktiviert** (macOS-Trackpads), Zoom nur über die Knöpfe.

## 1.2 Bodenarten (`typ`)

| Konstante | Wert | Bedeutung | Grundfarbe (Mittelton) |
|---|---|---|---|
| `G`  | 0 | Gras       | `#66723f` |
| `WB` | 1 | Wald/Busch | `#556138` |
| `FE` | 2 | Fels       | `#646b4f` |
| `WA` | 3 | Wasser     | `#3a748f` |
| `WG` | 4 | Weg        | `#877957` |
| `HO` | 5 | Holzsteg   | `#61472c` |
| `ST` | 6 | Steinboden | `#6b6b64` |
| `MO` | 7 | Moor       | `#4e5a3c` |
| `SN` | 8 | Schnee     | `#cfd8de` |
| `AC` | 9 | Acker      | `#736040` |
| `VOID` | 255 | außerhalb | — |

Jede Bodenart hat drei Tonwerte (hell/mittel/dunkel), ausgewählt per Rauschen `h2(x,y,1)`.

**Deterministisches Rauschen** (muss 1:1 übernommen werden, sonst ändert sich die ganze Welt):
```js
function h2(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695040) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}
```

## 1.3 Gebiete (handgebaut, datengetrieben)

Ein Gebiet ist ein Datensatz mit `id, name, art, farbe, ox, oy, w, h, grund, start, mal[], objekte[]`, optional `innen: true` plus `ausgang`.

Außengebiete liegen so auf dem gemeinsamen Gitter, dass sie **aneinanderstoßen** — beim Überschreiten der Grenze wird nichts geladen, es blendet nur das Gebietsbanner auf.

| Gebiet | Art | Farbe | Größe |
|---|---|---|---|
| Espenhain | Dorf · Schmiede | `#e6bc52` | Kerngebiet, Start |
| Grauklamm | Bergland · Mine | `#9aa3ab` | nördlich/östlich |
| Mooswehr | Moor · Wehr | `#7f9a6a` | westlich, Steg + Wasser |
| Grauklamm-Mine | Innenraum · Stollen | `#9aa3ab` | eigene Karte |

**Malbefehle** (`mal[]`), in Reihenfolge angewendet:
- `rect {x,y,w,h,t}` — Rechteckfläche. **Draußen ausgefranst**: Randkacheln fallen bei `h2(x,y,5) < 0.44` weg, und außen herum wächst die Fläche bei `h2(x,y,6) > 0.7` eine Kachel über (nur auf `grund`-Kacheln). Innenräume (`def.innen`) und `hart: true` bleiben exakt rechteckig.
- `blob {x,y,rx,ry,t}` — Ellipse mit Rauschrand `0.82 + h2*0.34`.
- `weg {p:[[x,y],…], b, t}` — Polylinie der Breite `b`, Rand verrauscht.
- `streu {x,y,w,h,d,s,t}` — Streuung mit Dichte `d`, Rauschsaat `s`.

**Selbstkorrektur bei Objekten:** Objekte auf Wasser sind nur für `steg`, `wehr`, `bruecke`, `fischplatz` erlaubt; doppelt belegte Kacheln werden auf die nächste freie Kachel verschoben. Diese Regel muss erhalten bleiben — sie fängt Datenfehler ab, die sonst unsichtbar wären.

---

# 2. Rendering

## 2.1 Chunks

- Chunkgröße `CH = 16` Kacheln. Jeder Chunk wird **einmal** in ein Offscreen-Canvas gebacken und danach nur noch geblittet.
- Chunk-Canvas hat Polster (`PADX`, `PADO`, `PADU`), weil Sprites über die Chunkfläche hinausragen.
- Zeichenreihenfolge: alle sichtbaren Chunks aller aktiven Gebiete global nach Tiefe (`wx + wy`) sortiert.
- Bei Weltänderung (Baum gefällt, Ader leer) wird nur der betroffene Chunk verworfen (`frischeKachel`).

## 2.2 Weicher Bodenverlauf (zentral für den Look)

Der Boden wird **nicht** als einzelne Rauten gefüllt — sonst sieht man ein Raster. Stattdessen pro Chunk:

1. Kleines Farbfeld anlegen: `S = 2` Abtastungen je Kachel, Rand von 2 Kacheln ringsum → `n = (CH + 4) * S` Pixel Kantenlänge.
2. Pro Abtastpunkt Farbe als **Gauß über 3×3 Kacheln**:
   ```js
   w = Math.exp(-(dx*dx + dy*dy) / 0.4)   // dx,dy = Kachelmitte − Abtastpunkt
   ```
   Kachelfarbe = Grundfarbe der Bodenart + Tonschwankung
   `d = (h2(wx,wy,1)-0.5)*13 + (h2(wx,wy,2)-0.5)*7`.
   Für Wasser stattdessen Tiefe: `d = -8 - (Anzahl Wassernachbarn)*7 + (h2(wx,wy,9)-0.5)*6`.
   Außerhalb des Gebiets: Farbe der nächstgelegenen Kachel im Gebiet (Clamp).
3. Zwischenskalierung `M = 4` (bilinear), dann mit `imageSmoothingQuality: "high"` in Isoraum transformieren:
   ```js
   k = 1 / (M * S);
   ctx.transform(HW*k, HH*k, -HW*k, HH*k, (bx0-by0)*HW, (bx0+by0-5)*HH);
   ctx.drawImage(grossesFeld, 0, 0);
   ```
4. Zwei Masken vor dem Zeichnen: **Chunk-Viereck** (um 4 % gedehnt, sonst Haarlinien zwischen Chunks) und **Gebietsgrenze** (um 0,08 Kacheln gedehnt, sonst Haarlinie zum Nachbargebiet). Beide als `clip()`.

Ergebnis: Wiese, Wald, Weg, Fels, Moor und Wasser laufen weich ineinander, es bleibt keine Rautenkante stehen.

## 2.3 Kachelbeiwerk (nach dem Farbfeld, pro Kachel)

- **Weg/Steinboden**: 1–2 Kopfsteine (Ellipsen, `alpha 0.55`, `#94866a` / `#6d6047`).
- **Acker**: Furchenlinien `#463622` (`alpha .45`) plus Keimlinge `#7e8e54`.
- **Schnee**: weiße Flecken bei `r > 0.7`.
- **Gras/Moor/Acker/Wald**: Büschel bei `r > 0.52`, Blume bei `h2(...,80) > 0.93`, Kiesel bei `> 0.9`; Schilf, wenn ein Nachbar Wasser ist.
- **Wald**: Busch / Pilz / Stumpf gestaffelt, dazu 0–2 Nadelbäume (in Mooswehr teils Espen).
- **Moor** (Verteilung über `m = h2(wx,wy,120)`, Position gejittert um ±24/±12 px):
  | Schwelle | Element |
  |---|---|
  | `> 0.94` | Moorbaum (kahl, krumm, bemooster Fuß) |
  | `> 0.88` | halb umgefallener Baum mit ausgehebeltem Wurzelteller |
  | `> 0.83` | liegender, bemooster Stamm mit Wurzelteller und Astbrüchen |
  | `> 0.78` | morscher Bruchstumpf (gezackte Bruchkante, Moospolster) |
  | `> 0.70` | Moorloch (dunkles Wasser mit Rand) |
  | `> 0.58` | Torfmoospolster |
  | `> 0.46` | Wollgras (weiße Fruchtstände) |
  | `> 0.36` | Moorbeerenbusch |
  Zusätzlich ein zweites Wollgras bei `m < 0.7 && h2(...,127) > 0.72`.
- **Wasser**: nur Glanz — Wellenkamm bei `r > 0.5` (`alpha 0.13 + h2*0.2`, `#bfe4f2`), Uferbogen an Kanten (`alpha 0.2`, `#9fd0e2`), gelegentlich Schilf. Die Fläche selbst kommt aus dem Farbfeld.

## 2.4 Holzsteg

- Bohlen **quer zur Laufrichtung**: drei Parallelogramme je Kachel, Töne `#6d5133 / #61472c / #755839`, Auswahl `(wx+wy+k) mod 3`, dunkle Fuge `#3d2a18` (`alpha .5`), gelegentlich Astloch.
- Randbalken `#4a341e` (`alpha .55`, 2,4 px) an jeder Kante, die nicht Steg ist.
- **Geländer** (Pfosten 3,2 px breit, Handlauf auf 15 px Höhe, Zwischenlatte auf 8 px, Farben `#5b4126` / `#4d3721` / Glanz `#7a5c38`):
  Regel aus der Steg-Topologie — eine Kachel mit **mindestens zwei Steg-Nachbarn** bekommt an **jeder** offenen Kante Geländer (funktioniert auch bei diagonalem Verlauf). End- und Abzweigkacheln (< 2 Steg-Nachbarn) bleiben frei, dort steigt man ins Moor.

## 2.5 Tag/Nacht

Nachtabdunklung als Vollflächenfarbe über die Szene, danach Lichtscheine der Gebäude mit `globalCompositeOperation = "screen"` (Haus, Schmiede, Schmelze, Brunnen — Radien und Farben in `grafik.js`, `LICHT`).

---

# 3. Spielsysteme

## 3.1 Bewegung

- Klick = Gehen. A*-Wegsuche über begehbare Kacheln, Diagonalkosten `1.414`, Geländekosten: Weg/Holz/Stein `0.78`, Moor `1.4`, Wald `1.15`, sonst `1.0`.
- WASD als Direktsteuerung, `E` = Nächstes benutzen, `M` = Weltkarte, `Esc` schließt Overlays.
- Blockierende Objekte (`BLOCKER`): Zäune, Ställe, Fels, Ader, Hütten, Gebäude, Bäume, Amboss, Esse, Truhe …
- Kraft (Þrek): 0–100, sinkt beim Laufen/Abbauen/Kämpfen mit `5.5/s`, füllt sich im Stehen mit `9/s`.

## 3.2 Ressourcen mit Kontingent

```js
KONTINGENT = { baum: 4, tanne: 6, kupfer: 5, zinn: 4, eisen: 4, silber: 2 };
NACHWUCHS  = 40000;  // ms bis zum Nachwachsen
```
- Abbau läuft im Takt weiter, solange der Held ≤ 1,9 Kacheln entfernt steht. Dauer: Ader 1600 ms, Baum 1300 ms.
- Fortschritt als **rotierender Ring** um den Knoten.
- Ist das Kontingent erschöpft: Baum → Stumpf, Ader → nackter Stein; Kachel wird neu gebacken, Meldung „Ader erschöpft — der Stein bleibt." bzw. „Baum gefällt — nur der Stumpf bleibt."
- Erz: Kupfer `#c8702f`, Zinn, Eisen, Silber `#dfe9ec` (Ertragsnamen in `ERZE`).
- **Erz kommt nur im Gebirge und im Stollen vor.** Espenhain hat Adern ausschließlich an der Felsenkante im Nordosten (x 41–48 / y 2–10, dort auch drei `fels`-Kacheln als Begründung), Grauklamm und die Grauklamm-Mine tragen den Rest. Mooswehr (Moor) hat **keine** Adern — die Moorgängerin sagt das im Dialog. Kupfer insgesamt 9 Adern: Espenhain 2, Grauklamm 4, Mine 3.
- **Kupferader-Sprite** (`eErzKupfer`): derselbe graue Felskörper wie bei den anderen Adern (`#6b736d / #565e59 / #7c847d`), darin zwei schmale Bänder in den drei Kupfer-Barrentönen (Kern `#5e2f0e` 2,6 px, Band `#8a4718` 1,8 px, Deckung `#c8702f` 1 px, Grat `#e89a52` 0,7 px versetzt) plus eine 0,6-fach skalierte Barren-Miniatur als Knolle. Alle Adern werden am Felsumriss **geclippt** — kein Kupfer außerhalb des Steins. Warmer Glanzhof mit `alpha 0.12`.

## 3.2b Köhlerei — Holz zu Holzkohle

```js
KOEHLER = { holz: 2, kohle: 1, dauer: 9000, ep: 20 };
```
- Objekt `t: "koehlerei"` mit `label: "Köhlerei"`; blockiert die Kachel, zählt als hohes Objekt, ist nutzbar. Zwei Stück: **Espenhain 38 / 11** (Waldrand) und **Grauklamm 19 / 31** (Wiese vor dem Tannenhang).
- **Sprite** `eKoehler(g, X, Y, brennt)`: Erdmeiler als Kegelstumpf (`#4a3b2c / #3b2f23 / #57452f`) mit Rasenflecken (`#5f7a3f`, `#4c6534`, `alpha .55`), vier Luftlöchern (kalt `#2a221a`, brennend `#f0872c`) und einem Scheitstapel am Fuß. Brennt er, steigen drei Rauchellipsen (`#b3a898`, `alpha .32/.22/.14`) und die Krone glüht (`#ffb95c`); kalt bleibt das Erdloch offen.
- **Schwebendes Wappen** wie über Schmiede und Schmelze (`eWappen`, `art: "koehlerei"`, Höhe −76, Radius 14): goldener Meilerkegel mit pulsierendem Glutloch und Rauchfähnchen.
- **Bedienung**: Klick öffnet eine Mengenabfrage (Overlay, `z-index 8`) — Stepper **−  Anzahl  +**, Vorgabe 1, Obergrenze `floor(Holz / 2)`; unter dem Knopf „Schwelen" liegt eine Zeile „Alles · N Stapel". Esc oder „Abbrechen" schließt.
- **Ablauf wie beim Baumschlagen**: pro Stapel werden 2 Holz sofort abgebucht, der Abbau-Ring läuft 9 s in Orange (`#f0872c`), danach kommt 1 Holzkohle direkt in den Rucksack (+20 EP im Skill „Köhlern"). Reicht das Holz und sind Stapel übrig, läuft der nächste automatisch weiter — Meldung „Holzkohle geholt — nächster Stapel schwelt (N übrig)".
- Entfernt sich der Held über 1,9 Kacheln, pausiert der Brand (Timer setzt zurück). Wird stattdessen ein anderes Ziel benutzt, räumt `meilerAbbrechen()` den Meiler aus und gibt die 2 Holz zurück. Voller Rucksack: „Rucksack voll — der Meiler bleibt zu".
- Hover-Text am Meiler: „Köhlerei · 2 Holz zu 1 Holzkohle" bzw. „Köhlerei · schwelt". Eigenes Hover-Symbol `meiler` (Kegel mit Glutpunkt), Zeiger `hand`.

## 3.3 Fischen (eigener Skill)

- **Fischgründe** (`t: "fischplatz"`) liegen auf Wasserkacheln in Mooswehr (6 Stück). Darstellung: auslaufende Ringe, aufsteigende Blasen, gelegentlicher Flossenschlag.
- Zeiger: Angel. Beschriftung: „Angeln".
- Wurf alle **2400 ms**, solange der Held ≤ 1,9 Kacheln entfernt steht.
- Trefferchance: `glueck = Math.random() + min(0.2, Fischenstufe * 0.015)`; `< 0.38` → „Nichts angebissen …".
- Fang: `> 0.93` Schwarzaal (34 EP), `> 0.72` Sumpfhecht (22 EP), sonst Moorschleie (14 EP). EP fließen in den Skill „Fischen".

## 3.4 Tiere

- **Hühner** legen **höchstens ein Ei gleichzeitig**; nach dem Aufheben neuer Timer (16–30 s). Erstes Ei nach 6–20 s. Ei liegt auf der Kachel des Huhns, auch an Gehegeecken korrekt.
- Erlegtes Huhn gibt **Fleisch + Federn**. Kühe geben Rindfleisch.
- Trefferflächen der Tiere entsprechen dem gezeichneten Körper (nicht der Ankerkachel).

## 3.5 Gegner

```js
frostkriecher { stufe 12, leben 26, tempo 0.9, revier 5, Beute Frostsplitter }
moorunke      { stufe 18, leben 40, tempo 1.05, revier 4, Beute Unkenhaut }
irrlicht      { stufe 24, leben 32, tempo 1.3, revier 7, Beute Sumpffunke }
kuh  { stufe 3 }   huhn { stufe 1 }   // zahm
```
- Feindlich ist, was `feind: true` trägt.
- **Reviergrenzen nach Bodenart:** Frostkriecher betreten **kein Moor**; Moorunke und Irrlicht bleiben auf Moor, Steg und Wasser. Fels und Steinboden sind für alle Wesen gesperrt.
- Kampf: Schlag alle 780 ms, Schaden 3–7 vom Helden, 2–4 vom Gegner (alle 1100 ms). Tod → Respawn nach 26 s am Heimatpunkt. Held stirbt → zurück zum Startpunkt des Gebiets, volles Leben.
- Moorunke: gedrungene Riesenkröte, hüpft beim Verfolgen. Irrlicht: schwebende Sumpfflamme mit Halo und Funkenschweif (Höhe −30 px, Schwebeamplitude 6 px).

## 3.6 Rucksack und Fähigkeiten

- **24 Plätze**, ein Stück je Platz — Ausnahme **Federn**, die stapeln (Zahl unten rechts im Platz).
- Warenarten mit Symbol und Farbe: Kupfererz `#c8702f`, Holz `#6b4a2c`, Holzkohle `#2f2a26` (hell `#6f645a`), Fleisch `#a8483c`, Federn `#d5cdb8` (Stapel), Ei `#f3ead6`, Frostsplitter `#5f93b3`, Unkenhaut `#6f9a52`, Sumpffunke `#b8cf5e`, Moorschleie `#6f8a52`, Sumpfhecht `#5f8f9b`, Schwarzaal `#3b3a44`.
- Volle Tasche: Meldung „Rucksack voll — X liegen geblieben".
- **Symbole (`WARENBILD`)**: Erz ist ein **Häufchen aus vier kleinen Brocken** (nicht ein großer Klumpen), Holz ein **liegender Stamm** (Mantel x 4–17 / y 8–16 mit gerundetem linken Ende, abgesetzte Stirnellipse rechts `rx 2.5 / ry 4`, zwei Rindenkerben innen), Holzkohle drei kleine kantige Stücke. Umrisslinie `rgba(10,9,7,.55)`, `stroke-width 1.1`.
- **Fähigkeiten**: Bergbau `#c8702f`, Holzfällen `#68c258`, Kampf `#e0574a`, Sammeln `#7fb4d4`, Fischen `#5f93b3`, **Köhlern `#8a7d6c`**.
  Stufe: `1 + floor(sqrt(EP / 35))`, Fortschrittsbalken zwischen `35*(st-1)²` und `35*st²`.

---

# 4. Bedienoberfläche

## 4.1 Aufbau (über dem Canvas, `z-index: 3`)

- **Oben links** (Spalte, `top/left 10px`): Gebietsbanner (Jersey 15, 19 px, `#e6bc52`, Rahmen `#4a3a26`, Hintergrund `rgba(12,11,8,.82)`), darunter Kachelanzeige und Quest-Chip.
- **Oben** (Chipzeile über der Bühne): Erz / Holz / Fleisch · Federn.
- **Unten links**: Leben und Þrek · Kraft, kompakt (auf dem Handy nur Zahlen).
- **Rechts oben**: runde Minikarte, Durchmesser `mini` = 120 (Desktop) / 104 (Tablet) / 86 (Handy), Rahmen 2 px `#4a3a26`, Innenschein `rgba(230,188,82,.16)`.
  **Weltkarten-Knopf als Icon in der Karte**: 32 × 32, rund, unten rechts überlappend (`right/-2px, bottom/-2px`), Kartensymbol in `#e6bc52`, Hover-Rahmen `#e6bc52`. Es gibt **keinen** separaten „Weltkarte"-Chip mehr.
- **Rechts unten**: Rucksack-/Fähigkeiten-Panel mit Icon-Reitern, ohne Scrollbalken.

## 4.2 Rucksack-Panel: quadratische Plätze, nie abgeschnitten

Die Panelgröße wird **aus der freien Höhe der rechten Spalte berechnet**, nicht fix gesetzt:

```js
frei = Bühnenhöhe − 20 − Minikartendurchmesser − 8
fest = 90            // Kopfzeile 20 + Reiterzeile 41 + Polster 21 + Rahmen 2 + Abstand 6
lücke = 5
Kandidaten: [4 Spalten × 40px], [4 × 36], [6 × 32], [6 × 28], [8 × 26], [8 × 22]
→ erste Variante nehmen, für die  fest + reihen*slot + (reihen−1)*lücke + 6 ≤ frei
Panelbreite = spalten*slot + (spalten−1)*lücke + 22
```
Handy behält das feste Layout (100 × 164 px, 4 × 6, `1fr`-Raster, Lücke 3 px).
Warensymbole skalieren mit: `width/height: 66%`, maximal 26 px. Stapelzahl 9 px, unten rechts.

## 4.3 Zeiger (eigene SVG-Cursor, goldene Linie mit dunklem Umriss)

| Situation | Zeiger |
|---|---|
| nichts | Pfeil |
| Erzader | Spitzhacke |
| Baum | Axt |
| feindliches Wesen | Schwert |
| NPC | Sprechblase |
| Gebäude/Tür/Menü | Tür |
| Tier, Ei | Hand |
| Fischgrund | Angel |

Unter dem Zeiger erscheint eine Beschriftung („Angeln", „Ei aufheben", „Kupferader abbauen", „<Name> · Stufe N angreifen" …).

## 4.4 Kontextmenü

Rechtsklick öffnet ein Menü mit den sinnvollen Aktionen des Ziels **inklusive Gegnerstufe**. Rechtsklick auf ein anderes Ziel schaltet das Menü um (es wird nicht erst geschlossen).

## 4.5 Minikarte

Rund, 300 × 300 Backing, Maßstab `3.2 px/Kachel`, geglättet, **ohne Gebietsrahmen** — die Gebiete laufen ineinander. Darauf: Knotenpunkte, Held, Wegmarke.

## 4.6 Weltkarte (Overlay)

**Ein einziges zusammenhängendes Kartenbild der ganzen Welt** — keine Kacheln, keine Rahmen, keine Kästen:

1. Auflösung `K = 6` px je Kachel. Für jedes Außengebiet werden zwei Ebenen gezeichnet:
   - die 1 px/Kachel-Minikarte des Gebiets, weich auf `K` hochskaliert (weicher Bodenverlauf),
   - darüber **scharfe Merkmale** (einmalig gebacken, `kartenMerkmale`): Espe `#c9a24a`, Tanne `#3f6a35`, Erzader in Erzfarbe, Fischgrund `#7fb4d4`, Fels `#7b7d78`, Höhle `#2b2b31`, Schmiede `#d8863a`, Schmelze `#c96a3a`, Mühle/Markt/Taverne/Speicher `#b9905a`, Haus/Hütte `#a07c4c`, Brunnen `#8fb6bd`, Wehr `#6b5a3a`. **Keine Tiere, keine NPCs, kein Held-Umfeld.**
2. Unerforschte Gebiete gehören zur selben Landmasse, sind nur mit `rgba(11,14,20,.84)` abgedunkelt und tragen mittig „unerforscht".
3. Maske: **volle** Gebietsrechtecke vereinigen, dann `blur(K * 2.2)` → nur die **Außenkante** franst aus, gemeinsame Kanten bleiben deckend (kein schwarzer Graben zwischen Gebieten).
4. Gebietsname **im Gebiet**, auf 30 % der Gebietshöhe, Jersey 15, Größe `clamp(14, 34, Gebietsbreite*0.13)`, in Gebietsfarbe mit dunklem Schlagschatten; darunter die Gattung („DORF · SCHMIEDE") in 34 % der Namensgröße, `rgba(240,231,214,.55)`.
5. Kartenrahmen umfasst nur die echte Landmasse (+4 Kacheln Rand) — die Welt füllt das Fenster.
6. Bedienung: Klick = reisen (nur entdeckte Orte), Shift-Klick = Wegmarke, Knöpfe `+` / `−` / `ALL`. Questmarken als blaue Rauten mit „!". Held als goldener Punkt.

## 4.7 Innenraum

Die Grauklamm-Mine ist eine eigene kleine Karte mit eigenem Licht. Betreten über die Tür, Verlassen über das leuchtende Feld; die Außenposition bleibt erhalten (`rueck`), Ausgänge können explizit gesetzt sein.

## 4.8 Ansichten

Handy 390 / Tablet 834 / Desktop voll. Kenngrößen je Ansicht:

| | Handy | Tablet | Desktop |
|---|---|---|---|
| Bühnenhöhe | `min(56vh,420px)` | `min(58vh,520px)` | `min(70vh,660px)` |
| Minikarte | 86 | 104 | 120 |
| Zoom | 0.8 | 0.92 | 1.0 |
| Statistikzeilen | 2 | 2 | 3 |

---

# 5. Design-Token

**Farben (UI)**

| Zweck | Wert |
|---|---|
| Gold / Akzent | `#e6bc52` |
| Gold gedämpft | `#c9a24a`, `#efc04a` |
| Panelgrund | `rgba(12,11,8,.9)` |
| Rahmen | `#4a3a26`, `#3a2c1e`, `#33291c`, `#2c2418` |
| Text hell | `#f0e7d6` |
| Text gedämpft | `#a99a82`, `#7d7263`, `#5c5347` |
| Leben / Gefahr | `#e0574a`, `#a8483c` |
| Wasser / Kühl | `#7fb4d4`, `#bfe4f2` |
| Erfolg / Natur | `#68c258` |

**Typografie**
- Überschriften und Gebietsnamen: **Jersey 15** (Pixel-Antiqua), 19–29 px.
- Fließtext und UI: **Nunito**, 8,5–12 px, Gewicht 800–900 für Etiketten.
- Etiketten in Versalien, `letter-spacing: .06em`.

**Radien** 5 px (Rucksackplatz), 8–10 px (Panels, Knöpfe), 999 px (Chips), 50 % (Minikarte, Kartenknopf).
**Schatten** `0 8px 24px rgba(0,0,0,.45–.55)`.
**Abstände** 3 / 5 / 6 / 8 / 10 / 11 px.

---

# 6. Zustand

Neu gegenüber der Erstfassung: `state.koehlerFrage = { gx, gy, moeglich, anzahl } | null` (Mengenabfrage der Köhlerei), `beute.kohle`, `koennen.koehlern`, und `abbau` kann `{ koehler: true, rest: N }` tragen (laufender Meiler samt Restmenge).

```
kam {x,y,zoom}            held {x,y}            pfad[]   ziel   marke
gebiete: Map<id, Gebiet>  drinnen: id|null      entdeckt: Set<id>
npcs[]  (Tiere, Gegner, NPCs — Position, Leben, Revier, Zone, Blick)
eier[]  leer: Map(key→t)  vorrat: Map(key→Rest)
beute {erz,holz,fleisch,federn,splitter,eier,haut,funke,schleie,hecht,aal}
koennen {bergbau,holzfaellen,kampf,sammeln,fischen}
abbau {key,o,gx,gy,ab,bis,dauer,fisch?}   kampfZiel   heldLeben   kraft
UI: karteAn, menu, reiter, kontextMenu, meldung, hud
```

Takte je Frame: Bewegung → NPC-Bewegung → Kampf → Abbau/Angeln → Eier → Kamera → Zeichnen. Knotenscan alle 500 ms, HUD-Aktualisierung alle 350 ms.

---

# 7. Dateien in diesem Paket

| Datei | Inhalt |
|---|---|
| `Spielwelt.dc.html` | **Hauptreferenz** — Weltdaten, Rendering, alle Systeme, UI |
| `grafik.js` | Sprite-Bibliothek (Boden, Fels, Bäume, Erz, Held, Gegner, Gebäude, Licht) |
| `support.js` | Laufzeit des Design-Werkzeugs — **nicht portieren**, nur damit `Spielwelt.dc.html` im Browser läuft |

Dieses Paket enthält **ausschließlich die Spielwelt-Ansicht**. Anmeldung, Schmiede, Schmelzofen, Weltkarte-Studie und die frühere Espenhain-Einzelkarte sind absichtlich nicht enthalten und nicht Teil des Auftrags.

## Offene nächste Schritte (nicht umgesetzt)

- Zwei weitere Gebiete, Teleport- und Questmarken vollständig verdrahten
- Dialog- und Questsystem mit NPCs
- Handwerk in Schmiede und Schmelzofen an das Inventar anbinden
