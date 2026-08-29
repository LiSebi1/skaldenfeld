# Handoff: Weltkarte „Espenhain", Schmelzofen & Schmiede

## Überblick
Drei Bildschirme für **Skaldenfeld** (mittelalterliches isometrisches Adventure-RPG):

1. **Espenhain Karte** — isometrische Weltkarte als Hub: ziehbare Kamera, Zoom, Minikarte, Tag-/Nachtzyklus mit Gebäudelicht, klickbare Rohstoffknoten / Gebäude / Gegner mit Detailleiste.
2. **Schmelzofen** — Erz → Barren. Glutbett/Hitze-Mechanik in Echtzeit, Mengenwahl, Serienguss, Funkenflug beim Gießen, Lager.
3. **Schmiede** — Barren → Waffen. Dieselbe Hitze-Mechanik an der Esse, Mengenwahl, Serie, Lager.

Produktionskette: **Erz** (Karte) → **Schmelzofen** → **Barren** → **Schmiede** → **Waffen**. Barren werden ausschließlich im Schmelzofen erzeugt, Waffen ausschließlich in der Schmiede.

## Zu den Design-Dateien
Die drei `.dc.html` sind **Design-Referenzen in HTML** — lauffähige Prototypen für Aussehen und Verhalten, **kein Produktionscode zum Kopieren**. Sie laufen auf einer hauseigenen Streaming-Template-Runtime (`support.js`, Tags `<x-dc>`, `<sc-for>`, `<sc-if>`, `{{ }}`-Holes); diese Runtime gehört **nicht** ins Zielprojekt.

Aufgabe: die Designs in der bestehenden Umgebung des Repos **Skaldenfeld** nachbauen (Vanilla-JS, kein Build-Schritt):

```
src/darstellung/grafik.js   Rendering
src/darstellung/spiel.js    Spielschleife / Bildschirmwechsel
src/logik/schmieden.js      Rezeptlogik (vorhanden) — um Hitze/Glut + Menge erweitern
src/logik/inventar.js       Inventar (vorhanden) — um Lager-Transfer erweitern
src/logik/kamera.js         Kamera (vorhanden)
src/daten/*.json            karte.json, rezepte.json, material.json, ressourcen.json …
tests/*.test.js             u. a. schmieden.test.js, inventar.test.js, kamera.test.js
```

Alle Zahlen in den Prototypen (Rezepte, Metalltabelle, Kartenraster, Startbestände) sind **Mock-Daten**; im Zielprojekt sind die JSONs unter `src/daten/` die Quelle. Die SVG-Sprites sind in objekt-lokalen Koordinaten mit Ursprung auf der Kachelmitte formuliert und damit 1:1 auf Canvas-2D übertragbar.

## Fidelity
**High-fidelity.** Farben, Typografie, Abstände, Radien, Schatten, Animationen und Zustandslogik sind final und pixelgenau nachzubauen.

---

# Design-Tokens

## Farben — Grundflächen
| Zweck | Wert |
|---|---|
| Seitenhintergrund Karte | `radial-gradient(130% 95% at 50% -12%, #2f4553 0%, #1d1a16 44%, #0d0b09 100%)` |
| Seitenhintergrund Schmiede/Schmelzofen | `radial-gradient(130% 95% at 50% -12%, #4a3524 0%, #2b1d13 42%, #14100c 100%)` (Handy: `150% 95%`) |
| Fensterkörper Karte | `linear-gradient(180deg,#31261f,#221b17 8%,#161311)` |
| Fensterkörper Handwerk | `linear-gradient(180deg,#3a2a1e,#2a1e16 12%,#1c1410)` |
| Fensterrahmen | `3px solid #0b0908` (Karte) / `3px solid #0e0a07` (Handwerk) |
| Fensterschatten Karte | `0 0 0 2px #3a4d57, 0 20px 50px rgba(0,0,0,.65), inset 0 2px 0 rgba(180,210,230,.12)` |
| Fensterschatten Handwerk | `0 0 0 2px #4a3524, 0 20px 46px rgba(0,0,0,.62), inset 0 2px 0 rgba(255,220,170,.12)` |
| Kopfleiste Karte | `linear-gradient(180deg,#2b3a42,#1a1512)` |
| Kopfleiste Handwerk | `linear-gradient(180deg,#3a2a1e,#241a12)` |
| Panel / Karte (Inhalt) | `linear-gradient(180deg,#241913,#160e09)` bzw. `linear-gradient(180deg,#241d18,#171310)` |
| Seitenleiste Rezepte | `linear-gradient(180deg,#20160f,#180f0a)` |
| Kartenbühne | `radial-gradient(120% 90% at 50% 0%, #1a2229 0%, #0f1316 60%, #090b0c 100%)`, Rahmen `#0a0908` |

## Farben — Text & Akzente
| Zweck | Hex |
|---|---|
| Text primär | `#f0e7d6` (Karte) / `#f2e6cf` (Handwerk) |
| Text sekundär | `#a99a82` / `#b6a488` |
| Text tertiär | `#8f8069`, `#7d7263`, `#9a8a70` |
| Gold | `#e6bc52` (Karte) / `#efc04a` (Handwerk) |
| Ember | `#f0872c`, `#ff9d3c`, `#ffb95c`, `#ffc061`, `#ffd88a`, `#d5701c` |
| Blau (Info/Frost) | `#7fb4d4`, `#5f93b3` |
| Grün (positiv) | `#68c258` |
| Rot (negativ) | `#e0574a` |
| Link `a` / `a:hover` | `#e6bc52` / `#ff9d3c` |

## Materialpalette (8 Stufen — dunkel = Sockel, farbe = Hauptfläche, hell = Oberseite)
| Schlüssel | Name | Stufe | dunkel | farbe | hell |
|---|---|---|---|---|---|
| kupfer | Kupfer | 1 | `#8a4718` | `#c8702f` | `#e89a52` |
| bronze | Bronze | 2 | `#7a5620` | `#b5883c` | `#dcb45f` |
| eisen | Eisen | 3 | `#5e646a` | `#9aa0a6` | `#c3c9ce` |
| stahl | Stahl | 4 | `#6f7c86` | `#b8c4cc` | `#e6eff5` |
| froststahl | Froststahl | 5 | `#3f7590` | `#7ec0d8` | `#cdeaf4` |
| glutstahl | Glutstahl | 6 | `#9c4310` | `#f0872c` | `#ffc061` |
| nachterz | Nachterz | 7 | `#3d2c58` | `#8a6ab8` | `#c0a4e2` |
| sternerz | Sternerz | 8 | `#9a8730` | `#e6d98a` | `#fff6cc` |

Abgeleitet: Glut/Schein = `farbe + "59"` (35 % Alpha), Kartenecklicht = `farbe + "26"`.

## Terrain-Paletten (3 Varianten je Kachel, pseudo-random)
| Index | Name | Farben |
|---|---|---|
| 0 | Grasland | `#6d7a44` `#66723f` `#74814b` |
| 1 | Wald | `#4f5c33` `#556138` `#485430` |
| 2 | Steingrund | `#5c6349` `#646b4f` `#555c45` |
| 3 | Wasser | Boden `#24485d`; Fläche `#2c5a74` `#2a5670` `#2e5f79`; Rand `#1a3444` + Gradient `#3a748f`→`#1e3d51` |
| 4 | Pflasterweg | `#7e7053` `#877957` `#75684d` |

Minikarte je Index: `["#6d7a44","#4a5730","#737b74","#2c5a74","#7e7053"]`

## Typografie
- **Jersey 15** (400) — Titel, Zahlenwerte, Buttons, Reiter. Textschatten `0 2px 0 #12100b` (Karte) / `0 2px 0 #1a0f06` (Handwerk).
- **Nunito** (400/600/700/800/900) — Fließtext, Labels, Chips.
- Import: `https://fonts.googleapis.com/css2?family=Jersey+15&family=Nunito:wght@400;600;700;800;900&display=swap`

| Element | Font | Größe | Weight |
|---|---|---|---|
| Fenstertitel | Jersey 15 | 30 px (Handy 25) / 29 px Karte | 400 |
| Sektionstitel h2 | Jersey 15 | 24–25 px | 400 |
| Reiter im Fenster | Jersey 15 | 19 px | 400 |
| Ergebnisname | Jersey 15 | 25 px | 400 |
| Große Werte / Hitze | Jersey 15 | 27 px / 23 px | 400 |
| Mengen-Stepper | Jersey 15 | 22 px | 400 |
| Lagerzeile Menge | Jersey 15 | 19 px | 400 |
| Untertitel Kopf | Nunito | 11,5 px | 400 |
| Chips | Nunito | 11–11,5 px | 800 |
| Rezeptname | Nunito | 13 px | 800 |
| Rezept-Meta | Nunito | 10,5 px | 700 |
| Label uppercase | Nunito | 10 px | 900, letter-spacing 1,1 px |
| Attributzeile | Nunito | 13 px | 600 / 800 |
| Flavourtext | Nunito | 11,5 px italic | 400 |
| Hinweiszeile | Nunito | 11,5 px | 800 |
| Steuerknöpfe (Kohle) | Nunito | 12,5 px | 800 |

## Radien, Schatten, Abstände
- Radien: Fenster 15–16 px, Bühne 12 px, Panels 11–13 px, Listeneinträge 9 px, Slots 11 px (klein) / 13 px (Ergebnis), Icon-Kacheln 6–10 px, Chips 999 px, Steuerknöpfe 10 px, Zoomknöpfe 8 px, Reiter `10px 10px 0 0`.
- Slot-Innenschatten `inset 0 2px 5px rgba(0,0,0,.55)`; Balken-Innenschatten `inset 0 2px 4px rgba(0,0,0,.6)`.
- Hauptbutton: `0 3px 0 <rand>, 0 6px 15px rgba(240,135,44,.4), inset 0 2px 0 rgba(255,255,255,.3)`.
- Padding Kopfleiste `14px 18px` (Handy `11px 13px`), Bank/Lager `18px 20px 20px` (Handy `14px 13px`), Bühne `10px`.
- Gaps: Bausteine/Palette 11–12 px, Listeneinträge 4 px (Sidebar) bzw. 8 px (Scrollreihe), Steuerreihe 9 px.

## Keyframes
| Name | Dauer | Wirkung |
|---|---|---|
| `sf-schimmer` | 3,6–6,0 s, Delay pro Kachel | Wasserwelle: `opacity .18→.55`, `translateX 0→6px` |
| `sf-glimmen` | 3,4 / 3,8 s | Knoten-Aura: `opacity .30→.06`, `r 20→30` |
| `sf-funken` | 1,1–3,2 s, gestaffelte Delays | Funke: `opacity 0→1→0`, `translate(4–5px,-26/-30px) scale(.35)` |
| `sf-frost` | 2,8 s | Gegner-Aura: `opacity .34→.12`, `scale 1→1.22` |
| `sf-glut` | 2,3–6,5 s | `opacity .34→.8` (Karte: `.55→1`) |
| `sf-glut2` | 0,8–2,9 s | `opacity .55→1` — Essen-/Ofenmund |
| `sf-hitze` | 3,2 s | `opacity .5→.95` — Ofenaura |
| `sf-schweben` | 3,2–3,6 s | `translateY 0→-4/-5px` — Marker, Ergebnis-Icon |

---

# Gemeinsame Muster in Schmelzofen & Schmiede

Beide Fenster sind identisch aufgebaut; Unterschiede stehen in den jeweiligen Abschnitten.

## Geräte-Reiter (alle drei Bildschirme)
Über dem Fenster eine Pille (`padding:4px`, `border-radius:999px`, `background:rgba(12,11,8,.72)`, `border:1px solid #33291c`, `inset 0 1px 0 rgba(255,255,255,.04)`) mit drei Knöpfen **Handy 390 / Tablet 834 / Desktop voll**.
- aktiv: `linear-gradient(180deg,#4a3a26,#33281a)`, Text `#f0e7d6`, `box-shadow:0 0 0 1px #6b5636, 0 2px 6px rgba(0,0,0,.45)`
- inaktiv: transparent, Text `#8f8069`
- Der Reiter setzt die **simulierte Breite** (390 / 834 / echte `window.innerWidth`); der Inhaltsrahmen wird darauf begrenzt (`width:<n>px;max-width:100%`), Desktop = `max-width:1080px` (Karte 1180 px). Alle Breakpoints rechnen mit dieser simulierten Breite, nicht mit dem echten Viewport.
- **Nur ein Vorschauhilfsmittel** — im Spiel entfällt der Reiter; dort gelten die echten Breakpoints.

Breakpoints Handwerk: **Handy < 720**, **Tablet 720–1059** (Schmelzofen 720–1099), **Desktop ≥ 1060/1100**. Handy: Fenster randlos (kein Radius/Schatten, nur `border-bottom:3px solid #0e0a07`), Werteband gestapelt, Pfeile 90° gedreht. Handy + Tablet: Rezeptliste als horizontale Scrollreihe (`overflow-x:auto`, Einträge `min-width:186px`, `scrollbar-color:#5a482e #16100a`) statt Sidebar (Desktop `grid-template-columns:248px 1fr` bzw. `236px 1fr`).

## Fenster-Reiter „Werkbank/Ofen ↔ Lager"
Direkt unter der Kopfleiste, `padding:10px 13px 0`, Hintergrund `linear-gradient(180deg,#241a12,#1e150f)`, `gap:5px`. Knöpfe: `padding:9px 17px`, `border-radius:10px 10px 0 0`, `border:2px solid`, `border-bottom:0`, Jersey 15 19 px + kleiner Nunito-Zusatz (10 px/800, `opacity:.72`) mit der Stapelzahl des Lagers.
- aktiv: `linear-gradient(180deg,#3a2a1e,#2a1e16)`, Rand `#0e0a07`, Text `#efc04a`
- inaktiv: `rgba(18,12,8,.55)`, Rand `#221913`, Text `#8f8069`

Reiter 1 zeigt Werkbank/Ofen (und im Schmelzofen zusätzlich die Palettensektion unter dem Fenster), Reiter 2 das Lager. State: `tab: "werk" | "lager"`.

## Hitze-Mechanik (Echtzeit)
Ein Timer läuft mit **TAKT = 0,12 s**.

```
T_MIN/T_MAX      Schmelzofen 700 … 2200 °C   |  Schmiede 600 … 1800 °C
GLUT_PRO_KOHLE   11 Glutpunkte je Stück Holzkohle
zielHitze(glut)  Schmelzofen: min(T_MAX, 700 + glut*15)
                 Schmiede:    min(T_MAX, 600 + glut*12)

// pro Tick
brand = (0.26 + (läuft ? 0.5 : 0)) * abkuehlTempo      // Glutpunkte pro Sekunde
glut  = max(0, glut - brand * TAKT)
rate  = ziel > temp ? 0.075 : (läuft ? 0.010 : 0.0035) * abkuehlTempo
temp  = temp + (ziel - temp) * rate * (TAKT / 0.12)     // snappt bei |Δ| < 1 auf ziel
```
Aufheizen ist deutlich schneller als Abkühlen; ohne Nachlegen sinkt die Hitze langsam, während eines Laufs etwa dreifach schneller. Startwerte: Schmelzofen `temp 940, glut 18`; Schmiede `temp 780, glut 16`.

**Kohle einwerfen** (einziger Steuerknopf): zieht `kohleProWurf` (Default 3) Holzkohle aus dem Rucksack und hebt das Glutbett um `wurf * 11`, gedeckelt auf 100. Knopf deaktiviert (`#241d18`, Text `#7a6f60`, `not-allowed`) wenn zu wenig Kohle da ist. Es gibt **keinen Blasebalg und keinen Hammerschlag** — Kohle ist der einzige Hebel, Holzkohle ist ein normaler Rohstoff wie Espenholz.

**Anzeige:**
- Hitzebalken: Höhe 16 px, Radius 8 px, Spur `#100b07` + `1px #0a0705`, Füllung `linear-gradient(90deg,#7a3d10,#f0872c 62%,#ffd88a)` mit `0 0 12px rgba(240,135,44,.5)`. Bedarfsmarker: 3 px breit, `top/bottom:-5px`, Farbe grün `#68c258` wenn heiß genug, sonst rot `#e0574a`, Position `calc(<spanne>% - 1.5px)`.
- Unter dem Balken drei Werte: `T_MIN`, „benötigt n °C" (in Markerfarbe), `T_MAX`.
- Glutbettbalken: Höhe 10 px, Radius 5 px, Füllung `linear-gradient(90deg,#2b2726,#7a3d10 45%,#f0872c)`; Beschriftung „n % · Hitze steigt | hält | kühlt ab" (Trend aus `ziel - temp > 6` bzw. `temp - ziel > 6`), Farbe `#f0872c` > 55 %, `#e6bc52` > 18 %, sonst `#e0574a`.
- Notizzeile (10,5 px/700, `#8f8069`): „Ein Wurf = 3 Holzkohle = +33 Glut. Zielhitze bei diesem Glutbett: 1.240 °C. Das Glutbett brennt langsam ab — beim Schmelzen/Schmieden schneller."
- Die Ofen-/Esse-Grafik reagiert live: Mundfarbe stufig (`> 1500/1300 °C` → `#ffd88a`, `> 1100/950` → `#ffb95c`, sonst `#c2611f`), Munddeckkraft `0.34 + min(1, glut/70) * 0.62`, Aura-Deckkraft `0.18 + min(1, glut/80) * 0.82`, Grundfunken bei `glut > 30` sichtbar (sonst `opacity .15`).

## Mengenwahl & Serienlauf
Über dem Hauptknopf eine Reihe (`display:flex;gap:9px;flex-wrap:wrap;margin-top:14px`):
Label „MENGE" · Stepper (`–` / Zahl / `+`, je 34 px hoch, Rahmen `2px #14100b`, Radius 10 px, Fläche `#241d18`, Hover `rgba(239,192,74,.16)`) · Knopf „Max n×" (`rgba(230,188,82,.10)`, Rand `1px #4a3a26`, Text `#e6bc52`) · Gesamtzeile (10,5 px/700, `#8f8069`).

```
maxMenge = min(99, …r.zutaten.map(([k,n]) => floor(vorrat[k] / n)))
menge    = clamp(state.menge ?? max(1, maxMenge), 1, max(1, maxMenge))
```
`state.menge = null` bedeutet „Vorschlag" und folgt automatisch dem Maximum; Rezeptwechsel setzt auf `null` zurück. Der Zutatenbedarf in den Slots rechnet mit `basisMenge * menge`.

Gesamtzeile: Schmelzofen „Ergibt 5 × Stahlbarren · 50 s · +475 EP", Schmiede „Ergibt 3 × Eisenschwert · 33 s Schmiedezeit".

**Lauf:** `lauf = { id, rest, gesamt, fertig }`. Start zieht **alle** Zutaten für die ganze Serie ab. Pro Tick läuft `rest` nur herunter, **wenn `temp >= rezept.temp`** — sonst steht der Lauf und die Hinweiszeile wird rot („Der Schacht ist unter 1.840 °C gefallen — Kohle nachwerfen!"). Bei `rest <= 0`: ein Stück ins Inventar, `fertig++`, `rest = dauer` bis `fertig === gesamt`.

Hauptknopf (Jersey 15 23 px, volle Breite, Radius 11 px) mit Fortschrittsfüllung als absolut positionierter Balken (`linear-gradient(90deg,#ffb95c,#f0872c)`, `opacity:.55`), Breite = `((fertig + (1 - rest/dauer)) / gesamt) * 100 %`.
Label:
- Lauf: „Schmilzt · 2/5 · noch 42 s" bzw. „Schmiedet · …"; **Restzeit statt Prozent**, `restZeit = rest + (gesamt - fertig - 1) * dauer`, Format `n s` bzw. `m:ss min` ab 60 s
- gestockt: „Wartet auf Hitze · 2/5"
- bereit: „Einschmelzen · 5×" / „Schmieden · 5×"
- sonst: „Stufe zu niedrig" / „Zutaten fehlen" / „Ofen zu kalt" / „Esse zu kalt"

Zustände: aktiv/laufend `linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c)`, Rand `#7a3d10`, Text `#2a1607`; gesperrt `linear-gradient(180deg,#4a4038,#332b25)`, Rand `#1c1712`, Text `#8a7d6c`. Cursor `pointer` / `progress` / `not-allowed`.

Machbar = alle Zutaten für `menge` da **und** Stufe erreicht **und** heiß genug **und** kein Lauf aktiv.

## Lager (in beiden Fenstern, gemeinsamer Bestand)
Zwei Spalten (Desktop `grid-template-columns:1fr 1fr; gap:13px`; unter 900 px simulierter Breite gestapelt, `gap:11px`):
- **Rucksack** links, Panel `linear-gradient(180deg,#241913,#160e09)`, Kopf „Rucksack" (Jersey 15 19 px) + „n / 16 Stapel"
- **Lager** rechts, Panel `linear-gradient(180deg,#20160f,#150e09)`, Kopf „Lager" + „n / 40 Stapel"
- Zählerfarbe `#8f8069`, bei Vollstand `#e0574a`

Zeile: `padding:6px 8px`, Radius 9 px, Fläche `#1e1610` (Rucksack) / `#1a130d` (Lager), Rand `1px #120c08` — 28 px Icon-Kachel (`#140e08`, Radius 6 px), Name (12 px/800) + Gruppe (10 px/700, `#8f8069`), Menge (Jersey 15 19 px, `#efc04a`), zwei Transferknöpfe (26 px hoch, Radius 7 px, `rgba(230,188,82,.10)`, Rand `1px #4a3a26`, Text `#e6bc52`, Hover `rgba(230,188,82,.22)`): **„1"** und **„Alles ›"**. In der Lagerspalte sind Reihenfolge und Pfeilrichtung gespiegelt („‹ Alles", dann „1", dann Menge, Text rechtsbündig, Icon rechts).
Leerzustand: gestrichelter Kasten (`1px dashed #3a3128`), „Rucksack ist leer." / „Lager ist leer — lege links etwas ein."

**Transferregel:** verschiebt `min(menge, vorhanden)`; ein **neuer** Stapel wird abgelehnt, wenn die Zielseite ihr Stapellimit erreicht hat (Meldung „Lager ist voll." / „Rucksack ist voll."). Ein Stapel = ein Warenschlüssel mit Menge > 0; Mengen innerhalb eines Stapels sind unbegrenzt.

**Persistenz:** `localStorage`
- `skaldenfeld.inventar.v1` — Rucksack
- `skaldenfeld.lager.v1` — Lager

Beide Fenster lesen dieselben Schlüssel beim Mount und schreiben bei jeder Änderung; dadurch ist das Lager zwischen Schmelzofen und Schmiede geteilt („was hier liegt, liegt auch dort"). Im Zielprojekt gehört das in den zentralen Spielstand (`src/logik/spielerdaten.js`), nicht in localStorage.

## Warenkatalog (`DINGE`, identisch in beiden Fenstern)
| Schlüssel | Name | Gruppe | Form |
|---|---|---|---|
| kupfererz | Kupfererz | Erz | erz (m: kupfer) |
| zinnerz | Zinnerz | Erz | erz (m: stahl) |
| eisenerz | Eisenerz | Erz | erz (m: eisen) |
| nachtsplitter | Nachtsplitter | Erz | erz (m: nachterz) |
| sternensplitter | Sternensplitter | Erz | erz (m: sternerz) |
| kohle | Holzkohle | Material | kohle |
| holz | Espenholz | Material | holz |
| kupferbarren … sternerzbarren | 8 Barren | Barren | barren |
| kupferschwert, bronzeschwert, eisenschwert, stahlschwert, froststahlschwert (Froststahlklinge), glutstahlschwert (Glutklinge) | 6 Waffen | Waffe | waffe |

Die Form bestimmt das Icon: `barren` → Barrenglyph, `waffe` → Klingenglyph, `erz` → Felsbrocken mit Kristallen, `kohle` → Kohlestück mit Glutstrich, `holz` → Scheit mit Jahresring. Beide Fenster müssen **alle** Formen zeichnen können, weil das Lager geteilt ist.

Startbestände (Mock) — Rucksack: `holz 120, kupfererz 90, zinnerz 40, eisenerz 121, kohle 46, nachtsplitter 7, sternensplitter 2, kupferbarren 18, bronzebarren 9, eisenbarren 12, stahlbarren 5, froststahlbarren 3`. Lager: `eisenerz 240, kohle 180, holz 60, eisenbarren 24`.

## Icon-Geometrie
**Barren** (`viewBox="-14 -12 28 24"`):
```
M-11 3 L-7 -3 L7 -3 L11 3 Z        fill = dunkel
M-7 -3 L-4 -7 L10 -7 L7 -3 Z       fill = farbe
M-4 -7 L10 -7 L10 -3 L7 -3 Z       fill = hell, opacity .92
M-6 1 L-3 -1 L5 -1 L3 1 Z          fill = hell, opacity .45
```
**Klinge** (`viewBox="-13 -15 26 30"`): Griff `#6d5a3a`, Knauf `#8a6a2a` (r 1,6 @ y 12,4), Parierstange `#8a6a2a`, Blatt `farbe`, linke Hälfte `hell`, Mittelgrat `dunkel` (0,8 px @ ,8).

---

# Bildschirm: Schmelzofen

## Kopfzeile
40×40 Ofen-Icon-Kachel (`radial-gradient(circle at 50% 34%,#55402c,#2a1d13)`, Rand `2px #12100c`, `inset 0 2px 3px rgba(255,200,140,.25)`) · Titel „Schmelzofen" + „Espenhain · Kohle nachlegen, Hitze halten, Barren gießen" · Chips: Holzkohle-Bestand (`rgba(34,31,30,.6)`, Rand `#3a332c`, Text `#d8cdb8`), „Schmelzen 58" (`rgba(240,135,44,.10)`, Rand `#5a3a1e`, `#f0872c`) · Schließen ✕ (31×31, `#4a2a1e`, Rand `2px #1a0e08`, Hover `#5c3324`).

## Rezeptliste „Schmelzgänge"
Acht Einträge (eine je Materialstufe). Zeile: 32×32 Barren-Icon-Kachel (`#181009`, Rand `1px #0c0805`), Name (13 px/800), „Stufe n · 1.840 °C", rechts Hitzemarke **heiß** (`#f0872c`) / **kalt** (`#5f93b3`) — live gegen die aktuelle Ofenhitze.
Zustände: aktiv `linear-gradient(180deg,#4a3524,#3a2717)` + Rand `#f0872c` + `0 0 0 1px rgba(240,135,44,.55), 0 0 13px rgba(240,135,44,.45)`, Text = Metall-`hell`; inaktiv `#2a1d14` + Rand `#120c08`; gesperrt `opacity:.48`.
Darunter ein Hinweiskasten (`rgba(230,188,82,.06)`, Rand `1px #3a2c1e`): „Barren wandern von hier in die **Schmiede**, wo sie zu Waffen ausgeschlagen werden."

## Ofenszene
Zutatenslots (66×66) → Pfeil → **Schachtofen-SVG** (132 px, `viewBox="-46 -100 92 132"`) → Pfeil → Ergebnisslot (82×82, Label „Barren · <Bestand>").

Ofenaufbau (objekt-lokal): Bodenschatten · Aura `url(#sfOfenGlut)` (Radialgradient aus `ofenScheinFarbe`: `.5 / .18 @55% / 0`) r 44 mit `sf-hitze` · Iso-Sockel `#4a453c` / `#5b554a` mit Steinlinien `#3a352e` / `#48433b` · Mundloch `#17120e` mit Glutfläche in `ofenMundFarbe` (`sf-glut2` 2,2 s) · Schacht `#3f3a32` / `#4e483e`, Firstlinie `#2a261f`, Krone `#6a6357` · Schachtmündung als Ellipse rx 8 ry 3,4 (`sf-glut2` 2,8 s) · Grundfunken (zwei Kreise, `sf-funken` 2,4 s / 3,1 s +,7 s) · Kohlehaufen bei `translate(-31,12)` · Blasebalg-Attrappe bei `translate(30,4)` (nur Deko, keine Funktion).

**Funkenflug beim Gießen** — Gruppe mit `opacity: lauf ? 1 : 0`, direkt vor dem Kohlehaufen:
```
circle -16,-2  r2.4  #ffd88a  sf-funken 1.1s
circle -12,-5  r1.8  #ffb95c  sf-funken 1.4s .3s
circle -20, 1  r1.5  #f0872c  sf-funken 1.7s .6s
circle   0,-73 r3    #ffd88a  sf-funken 1.3s .15s
circle   5,-73 r2    #ffb95c  sf-funken 1.6s .5s
circle  -5,-73 r2.2  #f0872c  sf-funken 1.9s .8s
ellipse -14,-1 rx9 ry4 #ffd88a @.35  sf-glut2 .8s     (Glutzunge am Mundloch)
```
Also: drei Funken schlagen am Mundloch heraus, drei stieben aus dem Schacht, dazu ein schnell pulsierender Glutschein — nur während eines Gusses.

## Ergebniskarte
Kopf (56×56 Icon-Kachel mit Metallrand + `0 0 13px <schein>`, Name Jersey 15 25 px in Metallfarbe, Typ, „Schmelzen Lv. n ✓/benötigt") · Werteband **dreispaltig** (Ausbeute `#ff9d3c` / Schmelzdauer `#efc04a` / Erfahrung `#68c258`, Trennlinien `1px #3a2a1c`) · „EIGENSCHAFTEN"-Liste (Schlüssel `#b6a488`, Wert `#68c258`) · optionaler Effektblock (`rgba(255,140,42,.08)`, Rand `1px rgba(255,140,42,.32)`, Titel `#ff8c2a`) · Flavourtext italic in `„ "`.

## Rezeptdaten (Mock)
```js
{ id, metall, name, lv, temp, dauer, ausbeute, ep, zutaten: [[schlüssel, menge], …],
  typ, attrs: [[k, v], …], effekt?: [titel, text], spruch }
```
| id | Lv. | Hitze | Dauer | EP | Zutaten |
|---|---|---|---|---|---|
| kupferbarren | 1 | 1.085 °C | 4 s | 12 | kupfererz 2 |
| bronzebarren | 5 | 950 °C | 5 s | 20 | kupfererz 1, zinnerz 1 |
| eisenbarren | 15 | 1.538 °C | 7 s | 40 | eisenerz 2 |
| stahlbarren | 30 | 1.620 °C | 10 s | 95 | eisenbarren 2 |
| froststahlbarren | 45 | 1.710 °C | 14 s | 180 | stahlbarren 2, eisenerz 12 |
| glutstahlbarren | 60 | 1.840 °C | 18 s | 320 | stahlbarren 3 |
| nachterzbarren | 75 | 1.960 °C | 24 s | 560 | glutstahlbarren 2, nachtsplitter 6 |
| sternerzbarren | 90 | 2.100 °C | 32 s | 900 | nachterzbarren 2, sternensplitter 4 |

Ausbeute überall 1. Holzkohle steht **nicht** in den Zutatenlisten — sie geht ausschließlich über „Kohle einwerfen" in die Glut. Alle Texte (Typ, Eigenschaften, Effekte, Sprüche) stehen vollständig in `Schmelzofen.dc.html`.

## Palettensektion „Barren — Farbstufen"
Unter dem Fenster, nur im Ofen-Reiter. Grid `repeat(auto-fill, minmax(126px,1fr))` (Handy 104 px). Karte je Metall: Ecklicht, Barren-SVG, Name in Metallfarbe (Jersey 15 18 px), „Stufe n · 1.840 °C" (10 px/800), drei 15×11 Farbfelder (dunkel/farbe/hell, Radius 2 px, Rand `1px #0d0805`).

## State & Props
```
tab, geraet, sel, menge, meldung, vw
inv, lager            // Bestände
temp, glut            // Hitze-Simulation
lauf                  // { id, rest, gesamt, fertig } | null
```
Props: `schmelzenStufe` (1–99, Default 58), `kohleProWurf` (1–8, Default 3), `abkuehlTempo` (0,4–2,5, Default 1), `vorrat` (Record<string, number>).

---

# Bildschirm: Schmiede

Gleicher Aufbau, gleiche Mechanik — Unterschiede:

- **Kopf:** Amboss-Icon; Untertitel „Espenhain · Esse anheizen, Barren ausschlagen"; Chips Gold `5.502` (`rgba(239,192,74,.10)`, Rand `#4a3a26`, `#efc04a`), Holzkohle, „Schmieden 62".
- **Liste „Waffen":** sechs Einträge mit Klingen-Icon, „Lv. n · 1.580 °C" und Hitzemarke. Hinweiskasten: „Barren werden nicht hier gemacht — sie kommen aus dem **Schmelzofen**."
- **Szene:** Esse + Amboss (128 px, `viewBox="-46 -78 92 110"`) — Essekörper `#3b352d` / Sockel `#2d2822`, Feuerschale `#17120e` mit Glutellipse in `esseMundFarbe`, Rauchhaube `#4b4740`, Amboss `#3f4245` / `#6b7175` / `#9aa0a6` / `#c3c9ce`, darauf das Werkstück (Ellipse rx 7 ry 2,4) in `#ffd88a` (heiß) bzw. Metallfarbe, Deckkraft `.95` während des Laufs, sonst `.35`; Hammer als Deko bei `translate(30,-24)`. Aura `url(#sfEsseGlut)` r 40 mit `sf-glut2` 3,4 s. Hitzestufen: `> 1300 °C` → `#ffd88a`, `> 950 °C` → `#ffb95c`, sonst `#c2611f`.
- **Werteband:** Angriff (`#ff9d3c`) / Schmiedezeit (`#efc04a`) / Ausrüstungswert (`#efc04a`).
- **Ergebnisslot** ohne Bestandszahl, Label „Ergebnis".
- **Keine Palettensektion.**
- Balkenskala **600 … 1.800 °C**.

## Rezeptdaten (Mock)
```js
{ id, metall, name, lv, temp, dauer, zutaten,
  erg: { name, typ, w1: [label, wert], w2: [label, wert], attrs, effekt?, spruch } }
```
| id | Lv. | Hitze | Dauer | Zutaten | Angriff / Wert |
|---|---|---|---|---|---|
| kupferschwert | 2 | 900 °C | 6 s | kupferbarren 2, holz 1 | 34 / 120 |
| bronzeschwert | 6 | 960 °C | 8 s | bronzebarren 2, holz 1 | 72 / 310 |
| eisenschwert | 16 | 1.250 °C | 11 s | eisenbarren 3, holz 1 | 186 / 640 |
| stahlschwert | 31 | 1.350 °C | 14 s | stahlbarren 3, holz 1 | 352 / 1.180 |
| froststahlschwert (Froststahlklinge) | 46 | 1.460 °C | 18 s | froststahlbarren 3, holz 2 | 648 / 2.240 |
| glutstahlschwert (Glutklinge) | 61 | 1.580 °C | 24 s | glutstahlbarren 2, holz 3 | 1.236 / 3.850 |

Ausbeute 1 pro Stück. Eigenschaften, Effekttexte („Epischer Effekt", „Legendärer Effekt") und Sprüche vollständig in `Schmiede.dc.html`.

## State & Props
Wie Schmelzofen; Props: `schmiedenStufe` (Default 62), `kohleProWurf` (3), `abkuehlTempo` (1), `vorrat`.

---

# Bildschirm: Espenhain Karte

## Layout
Vertikaler Stack, `max-width:1180px`, Padding `18px 20px 46px`, `gap:16px` (Geräte-Reiter) bzw. 22 px im Inhaltsrahmen.

- **Kopfzeile:** 38×38 Iso-Rauten-Icon · h1 „Espenhain" + „Espenhain & Frosttal · 44 × 26 Kacheln · isometrische Ansicht" · drei Chips: `{n} Rohstoffknoten` (gold), `{n} Gebäude` (blau `#7fb4d4`, Rand `#2c4a5e`), `{n} Gegner` (orange).
- **Bühne:** `padding:10px`, Karten-SVG `width:100%; height:auto; cursor:grab; touch-action:none`.
- **Overlay links unten:** Zoom `–`/`+` (30×30, `rgba(18,16,11,.82)`, Rand `1px #4a3a26`, Jersey 15 20 px, gold) + Pille „ZIEHEN ZUM BEWEGEN" (ab 760 px).
- **Minikarte rechts unten** (siehe unten).
- **Detailleiste** unter der Bühne: bei Auswahl `linear-gradient(90deg,rgba(230,188,82,.10),rgba(230,188,82,.02))`, Rand `1px #3a2c1e`, Radius 11 px — 40×40 Farbpunkt · Typ-Label (9,5 px/900/uppercase) · Name (Jersey 15 22 px gold) · Text (12 px `#cfc2ab`) · rechts Meta (11 px/800 `#7fb4d4`). Ohne Auswahl gestrichelter Platzhalter mit „Klicke auf einen Baum, eine Erzader, ein Gebäude oder den Frostkriecher, um Details zu sehen."
- **Sektion „Bausteine der Karte":** Grid `repeat(auto-fill, minmax(168px,1fr))`, acht Sprite-Karten (Espe, Nadelbaum, Kupferader, Zinnader, Felsen, Wasser, Pflasterweg, Grasland) auf Iso-Raute, `viewBox="-60 -78 120 108"`.

## Isometrie
```
TW 64, TH 32, HW 32, HH 16
oX = hoehe * HW = 832 ; oY = 108
iso(x,y) = { x: oX + (x-y)*HW, y: oY + (x+y)*HH }
Raute(cx,cy) = "cx,cy-HH  cx+HW,cy  cx,cy+HH  cx-HW,cy"
WELT = { x:-52, y:-34, w:2384, h:1310 }
```
Zeichenreihenfolge: Boden → Wasser → Uferlinien → Pflaster → Grasbüschel → Felsbrocken → optionales Gitter → Objekte sortiert nach `tiefe = x + y (+ Sub-Offset)` → Held → Lichtgradient → Nachtfilter → Lichtkegel (`mix-blend-mode: screen`).

**Deterministischer Zufall** (exakt übernehmen, sonst verschiebt sich die ganze Streuung):
```js
function zuf(x, y, s) {
  let h = ((x+7)*374761393 + (y+13)*668265263 + (s||0)*1442695040) >>> 0;
  h = ((h ^ (h >>> 13)) * 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
```
Seeds: `1` Bodenvariante · `3/4` Baumanzahl · `7` Wasserfarbe · `20/40` Pflaster · `60/61` Büschel · `70/90` Baumposition · `100/130/160+i` Felsbrocken.

Terrain-Regeln, Felsbrocken-Geometrie, Wasserabsenkung (4 px an Süd-/Ostkanten), Uferlinien und Vegetationsdichte: vollständig dokumentiert im Code von `Espenhain Karte.dc.html` (Kommentare + Konstanten `GRAS/WALD/WEG/FELS/STEINIG`).

## Kartendaten
```js
KARTE = {
  breite: 44, hoehe: 26, start: { x: 10, y: 11 },
  terrain: number[26][44],                       // 0 Gras, 1 Wald, 2 Stein, 3 Wasser, 4 Weg
  knoten:  [{ typ: "espe"|"kupferader"|"zinnerz…", x, y }],  // 11
  objekte: [{ typ: "schmiede"|"schmelzofen"|"brunnen"|"markt"|"haus", x, y }], // 9
  gegner:  [{ typ: "frostkriecher", x, y }]      // 3
}
```
Gebäude: `schmiede 11,10` · **`schmelzofen 12,9`** · `brunnen 13,11` · `markt 15,10` · `markt 10,13` · `haus 9,10` · `haus 16,12` · `haus 12,13` · `haus 15,13`.

## Objekt-Sprites
Espe, Nadelbaum, Erzader, Wohnhaus, Schmiede, **Schmelzofen**, Dorfbrunnen, Marktstand, Frostkriecher, Held — alle Pfade in der Referenzdatei.

**Schmelzofen (neu)** — Bodenschatten (rx 34 ry 15) · Glutaura `url(#sfGlut)` r 30 @ .45 · Iso-Sockel `#4a453c` / `#5b554a` mit Steinlinien · Mundloch `#17120e` + Glutfläche `#f0872c` @ .9 (`sf-glut` 2,3 s) · Schacht `#3f3a32` / `#4e483e` bis `y=-62`, First `#2a261f`, Krone `#6a6357` bei `y=-67…-72` · Mündungsellipse `#ffb95c` @ .8 (`sf-glut` 2,9 s) · zwei Funken (`sf-funken` 2,5 s / 3,2 s +,7 s) · Kohlehaufen `translate(-28,10)` · Blasebalg `translate(26,4)` · schwebender Marker bei `translate(0,-92)`: Kreis r 15 `#1c1611` + Rand `#e6bc52` 2,2 px, Innenring `#8a6a2a`, Flammenglyph `#f0872c` (`sf-glut` 2,4 s), Zeiger-Dreieck `#e6bc52`, ganze Gruppe `sf-schweben` 3,6 s.

Auswahlmarkierung: Ellipse rx 30 ry 15, `#e6bc52` 2 px, `dasharray 4 4`, `opacity .9`. Hover `filter: brightness(1.16)`.

## Tag-/Nachtzyklus
Zwei vollflächige Rechtecke (`x:-60 y:-40 w:2400 h:1360`, `pointer-events:none`): dauerhafte Vignette `sfLicht` (`#ffd9a0` @.16 → `#ffb066` @.04 → `#000` @.55) und die Tageszeit-Tönung.

| Tageszeit | Tönung | Lichter |
|---|---|---|
| Morgen | `rgba(255,214,160,.05)` | aus |
| Mittag | `rgba(0,0,0,0)` | aus |
| Abenddämmerung (Default) | `rgba(90,46,20,.14)` | an |
| Nacht | `rgba(16,30,52,.44)` | an, stark |

Lichtkegel je Gebäude: zwei Ellipsen (`rx = r`, `ry = r*0.46`; Kern `y+2`, `rx = r*0.52`, `ry = r*0.24`), `sf-glut` 6,5 s bzw. 4,2 s.

| Gebäude | Offset | r normal | r Nacht | Gradient |
|---|---|---|---|---|
| haus | 6 / 10 | 52 | 68 | `sfFenster` |
| schmiede | -2 / 12 | 80 | 104 | `sfEsse` |
| **schmelzofen** | 0 / 10 | 74 | 96 | `sfEsse` |
| markt | 0 / 8 | 48 | 62 | `sfFenster` |
| brunnen | 0 / 8 | 40 | 52 | `sfFenster` |

Gradienten: `sfFenster` `#ffd79a` .26 → `#ffc077` .15 (30 %) → `#ffab5a` .06 (62 %) → `#ff9d3c` 0 · `sfEsse` `#ffc07a` .34 → `#f79a45` .18 (32 %) → `#f0872c` .07 (66 %) → 0 · `sfGlut` `#ffb95c` → `#f0872c` .55 (60 %) → 0.

## Kamera
```
Start kx 896, ky 500, zoom 1.35 ; Zoom 0.62 … 2.6 (+ ×1.25, – ×0.8)
vw = min(WELT.w, 1560 / zoom) ; vh = vw * 0.5
kx/ky auf [WELT.x + vw/2, WELT.x + WELT.w - vw/2] geklemmt
viewBox = `${kx - vw/2} ${ky - vh/2} ${vw} ${vh}`
```
Ziehen über Pointer Events: `pointerdown` merkt Clientposition + `getBoundingClientRect()`, `cursor: grabbing`; `pointermove` verschiebt um `(startX - clientX) * (vw / rect.width)`, Bewegungen < 0,4 Einheiten werden verworfen (Klick bleibt Klick); `pointerup`/`pointerleave` beendet. `touch-action: none` ist Pflicht.

## Minikarte
`MINI_S = 0.108`, `viewBox="0 0 {WELT.w*MINI_S} {WELT.h*MINI_S}"`, Fläche `#0c1310`, `cursor: crosshair`.
Container: Radius 10 px, Rand `1px #4a3a26`, `rgba(12,11,8,.86)`, `0 8px 24px rgba(0,0,0,.55)`; Breite 132 px (< 640), 196 px (< 1000), sonst 268 px. Kopf „Minikarte" (Jersey 15 15 px gold) + „KLICKEN ZUM SPRINGEN" (ab 1000 px).
Punkte: Knoten r 1,6 (`#e6bc52` Espe / `#c8702f` Erz) · Gebäude r 2,2, **Schmiede r 3 `#f0872c`, Schmelzofen r 3 `#d5701c`**, sonst `#f0e7d6` · Gegner r 2,2 `#a8483c` · Held r 3,2 `#7fb4d4`.
Sichtfeldrahmen: `rect`, `fill rgba(230,188,82,.10)`, `stroke #e6bc52`, 1,2 px. Klick → Weltkoordinate (`WELT.x + px / MINI_S`) → Kamera springt.

## Detail-Infotexte (`INFO`)
| Typ | Name | Kategorie | Meta | Farbe |
|---|---|---|---|---|
| espe | Espe | Rohstoffknoten | Holzfällen ab 1 · 3,0 s · +15 EP | `#e6bc52` |
| kupferader | Kupferader | Rohstoffknoten | Bergbau ab 1 · 3,0 s · +18 EP | `#c8702f` |
| zinnader | Zinnader | Rohstoffknoten | Bergbau ab 5 · 3,5 s · +22 EP | `#b9c6cc` |
| nadelbaum | Espenhainer Forst | Kulisse | begehbar | `#435c36` |
| schmiede | Schmiede | Gebäude | Handwerk öffnen | `#f0872c` |
| **schmelzofen** | **Schmelzofen** | Gebäude | **Schmelzen öffnen** | `#d5701c` |
| brunnen | Dorfbrunnen | Gebäude | Aufträge der Halle | `#7fb4d4` |
| markt | Marktstand | Gebäude | Handel öffnen | `#a8483c` |
| haus | Wohnhaus | Gebäude | Gespräch möglich | `#5d7442` |
| frostkriecher | Frostkriecher | Gegner | Stufe 3 · Kampf starten | `#7fb4d4` |

Beschreibungstexte im Code. Schmelzofen: „Steinschacht mit Blasebalg. Hier wird Erz zu Barren geschmolzen."

## State & Props
```
geraet, sel, selInfo, kx, ky, zoom, gesetzt, vw
```
Props: `tageszeit` (Morgen/Mittag/Abenddämmerung/Nacht, Default Abenddämmerung), `relief` (0–32 px, Default 15 — derzeit ungenutzt, für Höhenversatz vorgesehen), `waldDichte` (0–1, Default 0,75), `gitter` (bool).

---

# Noch offen (bewusst nicht im Prototyp)
- **Navigation:** Die Meta-Zeile der Karte benennt die Zielaktion („Schmelzen öffnen", „Handwerk öffnen", „Kampf starten"), löst sie aber nicht aus. Im Zielprojekt: Klick auf Schmelzofen → Schmelzofen-Fenster, Schmiede → Schmiede, Gegner → Kampf, Markt/Haus → Handel/Dialog. Schließen ✕ führt zurück zur Karte.
- **Held & Wegfindung:** Der Held steht fest auf `KARTE.start`; Bewegung über `src/logik/wegfindung.js` fehlt.
- **Erfahrung/Level:** EP werden nur angezeigt, nicht verbucht (`src/logik/levelkurve.js`, `skills.js`).
- **Gold:** Der Gold-Chip der Schmiede ist statisch (`5.502`).
- **Lager-Persistenz** läuft über localStorage — im Spiel in den Spielstand überführen.
- **Stapelgrenzen** (16 / 40) sind gesetzt, aber es gibt keine Mengengrenze je Stapel.

# Assets
Keine Bilddateien — **alle Grafiken sind handgezeichnete Inline-SVG-Vektoren** in den drei Dateien. Empfehlung fürs Zielprojekt: pro Sprite eine Zeichenfunktion in `src/darstellung/grafik.js` (`zeichneSchmelzofen(ctx, x, y, skalierung)` …) oder ein `<symbol>`-Sprite-Sheet, falls SVG bleibt. Fonts: Jersey 15 + Nunito von Google Fonts; für Offline-Builds lokal per `@font-face`.

# Dateien in diesem Paket
| Datei | Inhalt |
|---|---|
| `Espenhain Karte.dc.html` | Weltkarte: Iso-Mathematik, `KARTE`, `INFO`, `NACHT`, Kamera, Minikarte, alle Sprites (inkl. Schmelzofen) |
| `Schmelzofen.dc.html` | Schmelzofen: `DINGE`, `REZEPTE`, Hitze-Simulation, Mengenwahl, Serienguss, Funken, Lager |
| `Schmiede.dc.html` | Schmiede: Waffenrezepte, Esse-Simulation, Mengenwahl, Serie, Lager |
| `support.js` | Runtime der Prototypen — nur zum lokalen Öffnen der Dateien. **Nicht ins Zielprojekt übernehmen.** |

Zum Ansehen: die `.dc.html` im Browser öffnen (gleicher Ordner wie `support.js`), Internetverbindung für die Google Fonts. Der Geräte-Reiter oben schaltet Handy/Tablet/Desktop.
