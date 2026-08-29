# Handoff: Schmiede (Skaldenfeld)

Freigabe **nur Schmiede**. Alle Tokens, Mechaniken und Datentabellen stehen unverändert in `design_handoff_karte_schmiede/README.md`; die Layoutregeln sind identisch zu `design_handoff_schmelzofen/README.md`. Hier steht nur, was für die Schmiede gilt bzw. abweicht.

## Datei
| Datei | Inhalt |
|---|---|
| `Schmiede.dc.html` | Schmiede-Bildschirm (Stand der Freigabe) |
| `support.js` | Prototyp-Runtime, nur zum lokalen Öffnen — **nicht** ins Zielprojekt |

Fidelity: **high-fidelity**.

## Neu: passt auf ein volles Fenster, kein Scrollen
- Seite `height:100dvh`, `overflow:hidden` — anders als beim Schmelzofen gibt es **keine** Sektion unter dem Fenster, die Seite scrollt also nie.
- Fenster `flex:1; min-height:0`, Kopf- und Reiterleiste `flex:none`, Körper `flex:1; min-height:0`.
- Geräte-Pille nur bei Breite ≥ 760 **und** `vh ≥ 700`.

## Breakpoints (simulierte Breite × echte Fensterhöhe `vh`)
| Flag | Bedingung | Wirkung |
|---|---|---|
| `handy` | < 720 | randloses Fenster, engste Paddings |
| `tablet` | 720 – 1059 | einspaltig, Waffenliste als Scrollreihe |
| `breit` | ≥ 1060 | drei Spalten `230px minmax(0,1fr) minmax(300px,340px)` |
| `kompakt` | schmal und `vh < 980` | Unterreiter **Esse & Amboss / Waffen-Info** |
| `schmal` | schmal und `vh < 800` | Kopf-Untertitel und „Esse & Amboss"-Label aus, Slots 50 px, Esse-Grafik 78 px |
| `winzig` | `vh < 660` | Esse-Grafik und Rezept-Metazeile aus, Mini-Werkbank, verdichtete Bedienung |

## Spalten (Desktop)
1. **Links (230 px):** Liste „Waffen", eigener Scrollbereich, Einträge `box-sizing:border-box` (Hitzemarke „heiß/kalt" darf nicht abgeschnitten werden). Hinweiskasten „Barren kommen aus dem Schmelzofen" nur im Desktop-Layout.
2. **Mitte:** oben scrollbar Werkbank-Kette (Barren + Espenholz → Esse & Amboss → Ergebnis) und Essehitze-Panel; unten **fest angepinnt** Mengen-Reihe, Schmieden-Knopf, Hinweiszeile.
3. **Rechts (300–340 px):** Waffen-Ergebniskarte, eigener Scrollbereich; Werteband (Angriff / Schmiedezeit / Ausrüstungswert) hier **gestapelt**, dreispaltig nur im Tablet-Layout.

## Handy & Tablet
- Waffenliste als horizontale Scrollreihe: Einträge `flex:none; white-space:nowrap; scroll-snap-align:start`, Reihe `scroll-snap-type:x proximity` — keine feste Mindestbreite.
- **Esse & Amboss:** Werkbank im inneren Scrollbereich (Mindesthöhe 130 / 108 / 34 px), darunter angepinnt die kompakte Hitzeleiste + Bedienung.
- **Waffen-Info:** nur die Ergebniskarte, scrollt innerhalb des Fensters; Hitzeleiste, Mengen-Reihe, Knopf und Hinweiszeile sind dort ausgeblendet.
- **Kompakte Hitzeleiste** (ersetzt das große Panel): eine Kopfzeile (Hitze Jersey 15 21 px · „benötigt n °C" · „Glut n % · Trend"), Balken 12 px, Knopf „Kohle einwerfen · n". Immer sichtbar — **Nachheizen darf niemals Scrollen erfordern.** Skala bleibt 600 … 1.800 °C.
- **Mini-Werkbank** (`winzig`): einzeilige Chips je Zutat (20 px Icon, Name, „hat / braucht", ✓/✕) plus Ergebnis-Chip mit Klingen-Icon, Höhe ~34 px.
- Verdichtung in `winzig`: Stepper 28 px, Knopf `padding:9px` / 19 px, Unterreiter `5px 10px`, Hinweiszeile 10,5 px ohne Mindesthöhe.
- Lager-Reiter ist ein eigener Scrollbereich innerhalb des Fensters.

## Unverändert
Esse-Simulation (T 600–1.800 °C, Zielhitze `600 + glut*12`, TAKT 0,12 s, `GLUT_PRO_KOHLE` 11), sechs Waffenrezepte samt Werten/Effekten/Sprüchen, Serienlauf mit Restzeit-Label, Werkstück-Glühen am Amboss, geteiltes Lager mit dem Schmelzofen (`skaldenfeld.inventar.v2` / `skaldenfeld.lager.v2`), Rucksack 24 Plätze / Lager 40 Stapel, Props `schmiedenStufe` / `kohleProWurf` / `abkuehlTempo` / `vorrat`.

## Offen
- Gold-Chip (`5.502`) ist statisch.
- Karte hat die neue Höhenanpassung noch nicht.
- Navigation (Karte ↔ Fenster, ✕ zurück), EP-Verbuchung, Spielstand statt localStorage — wie im Vorgänger-Handoff.
