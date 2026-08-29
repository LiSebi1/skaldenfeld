# Handoff: Schmelzofen (Skaldenfeld)

Freigabe **nur Schmelzofen**. Karte und Schmiede liegen unverändert in `design_handoff_karte_schmiede/`; alle dort dokumentierten Design-Tokens (Farben, Typografie, Radien, Keyframes, Materialpalette, Icon-Geometrie, Hitze-Mechanik, Lager, Rezeptdaten) gelten weiter und sind hier **nicht** wiederholt.

Dieses Paket dokumentiert nur, was sich seit jener Freigabe geändert hat: **das Fenster passt sich jetzt auf jedem Gerät in die Fensterhöhe ein — kein Scrollen für Bedienung oder Nachheizen.**

## Datei
| Datei | Inhalt |
|---|---|
| `Schmelzofen.dc.html` | Schmelzofen-Bildschirm (Stand der Freigabe) |
| `support.js` | Prototyp-Runtime, nur zum lokalen Öffnen — **nicht** ins Zielprojekt |

Fidelity: **high-fidelity**, Zustandslogik und Layoutregeln 1:1 nachbauen.

---

## Grundregel der Höhe
- Seite: `min-height:100dvh`, kein horizontales Scrollen.
- Fenster: **feste Höhe** `calc(100dvh − oben)` mit `oben = Seitenpadding (7 px Handy / 10 px) + Geräte-Pille (51 px, wenn sichtbar) + 12 px`, `min-height:400px`, `display:flex; flex-direction:column`.
- Kopfleiste und Reiterleiste `flex:none`; der Körper darunter `flex:1; min-height:0`.
- Nur die Palettensektion **„Barren — Farbstufen"** steht wie gehabt **unter** dem Fenster; sie ist der einzige Grund, aus dem die Seite überhaupt scrollt.
- Padding verdichtet: Kopfleiste `10px 16px` (Handy `8px 12px`), Reiterleiste `7px 12px 0`, Fenstertitel 27 px (Handy 23 px), Fenster-Reiter 17 px.

## Breakpoints (rechnen mit simulierter Breite und echter Fensterhöhe `vh`)
| Flag | Bedingung | Wirkung |
|---|---|---|
| `handy` | Breite < 720 | randloses Fenster, engste Paddings |
| `tablet` | 720 – 1059 | einspaltig, Rezepte als Scrollreihe |
| `breit` | ≥ 1060 | **drei Spalten** `230px minmax(0,1fr) minmax(300px,340px)` |
| `kompakt` | schmal **und** `vh < 980` | Unterreiter „Ofen & Guss / Barren-Info" |
| `schmal` | schmal **und** `vh < 800` | Kopf-Untertitel und „Schachtofen"-Label aus, kleinere Slots |
| `winzig` | `vh < 660` | Ofen-Grafik und Rezept-Metazeile aus, Mini-Werkbank statt Kette |
| Geräte-Pille | nur bei Breite ≥ 760 **und** `vh ≥ 700` | Vorschauhilfe, im Spiel entfällt sie |

## Desktop: drei Spalten
1. **Links (230 px):** Rezeptliste „Schmelzgänge", eigener Scrollbereich. Einträge `width:100%; box-sizing:border-box` — die Hitzemarke „heiß/kalt" darf nicht abgeschnitten werden.
2. **Mitte (1fr):** oben scrollbar Werkbank-Kette + Ofenhitze-Panel; unten **fest angepinnt** Mengen-Reihe, Hauptknopf, Hinweiszeile.
3. **Rechts (300–340 px):** Barren-Ergebniskarte, eigener Scrollbereich, Trennlinie `2px solid #0e0a07`, Fläche `linear-gradient(180deg,#20160f,#180f0a)`. Werteband hier **gestapelt** (Ausbeute / Schmelzdauer / Erfahrung untereinander), dreispaltig nur im Tablet-Layout.

## Handy & Tablet: einspaltig mit Unterreitern
- Rezepte als horizontale Scrollreihe; Einträge `flex:none; white-space:nowrap; scroll-snap-align:start`, Reihe `padding:2px 2px 6px`, `scroll-snap-type:x proximity`, `scrollbar-color:#5a482e #16100a` — **keine** feste Mindestbreite mehr (früher 186 px, das schnitt „kalt/heiß" ab).
- Unterreiter-Pille (nur `kompakt`): **Ofen & Guss** | **Barren-Info**, `border-radius:999px`, Fläche `rgba(12,11,8,.6)`, Rand `1px #33291c`; aktiv `linear-gradient(180deg,#4a3a26,#33281a)` / `#f0e7d6`, inaktiv transparent / `#8f8069`.
- **Ofen & Guss:** Werkbank-Kette im inneren Scrollbereich (Mindesthöhe 130 px, `schmal` 108 px, `winzig` 34 px = Höhe der Mini-Zeile), darunter angepinnt die kompakte Hitzeleiste + Bedienung.
- **Barren-Info:** zeigt **ausschließlich** die Ergebniskarte, die innerhalb des Fensters scrollt. Hitzeleiste, Mengen-Reihe, Hauptknopf und Hinweiszeile sind dort ausgeblendet (`zeigeSteuerung = !kompakt || Unterreiter „ofen"`).

## Kompakte Hitzeleiste (ersetzt auf Handy/Tablet das große Panel)
Immer sichtbar, nie im Scrollbereich — **Nachheizen darf niemals Scrollen erfordern.**
Panel `linear-gradient(180deg,#241913,#160e09)`, Rand `2px #0d0805`, Radius 12 px, `padding:9px 11px` (`winzig` `7px 10px`), `gap:7px` (`winzig` 5 px):
1. Kopfzeile: Hitze in Jersey 15 21 px (Farbe wie gehabt heiß/kalt) · „benötigt n °C" in Markerfarbe · „Glut n % · steigt/hält/kühlt ab".
2. Hitzebalken 12 px hoch, Radius 6 px, gleiche Füllung und Bedarfsmarker wie das große Panel (Marker `top/bottom:-4px`).
3. Knopf „Kohle einwerfen · n" mit Kohle-Icon, `padding:9px 12px` (`winzig` `7px 12px`), Zustände wie bisher.

Das große Panel (Ofenhitze + Glutbett + Notizzeile) bleibt exklusiv dem Desktop-Layout.

## Mini-Werkbank (nur `winzig`, `vh < 660`)
Statt der abgeschnittenen Kette eine einzeilige Statusreihe, Höhe ~34 px: je Zutat ein Chip (20 px Icon, Name, „hat / braucht", ✓/✕, Rand = Slotrand-Farbe, Fläche `#1e1610`) plus ein Ergebnis-Chip (20 px Barren, „Name · Bestand", Rand = Metallfarbe, Fläche `#1a120b`). Zeile umbricht (`flex-wrap:wrap`), kein `margin-left:auto`.

## Verdichtete Bedienung (`winzig`)
Stepper 28 px (Schrift 19 px), Hauptknopf `padding:9px` / 19 px / `margin-top:7px`, Unterreiter `padding:5px 10px`, Hinweiszeile 10,5 px ohne Mindesthöhe. Regel: die feste Fußzeile hat Vorrang — der innere Scrollbereich gibt zuerst Höhe ab, unterschreitet aber nie die Höhe seines kleinsten sinnvollen Inhalts.

## Reiter im Fenster
Nur **Ofen** und **Lager** (12 Stapel-Zusatz). Ein zeitweiliger dritter Reiter „Barren" wurde wieder entfernt — die Palette steht unter dem Fenster.

## Unverändert
Hitze-/Glut-Simulation (TAKT 0,12 s, `GLUT_PRO_KOHLE` 11, Zielhitze `700 + glut*15`, Abkühlkurve), Rezepte und Rezeptdaten, Serienlauf mit Restzeit-Label, Rucksack (24 Plätze, nicht stapelbar) / Lager (40 Stapel) inkl. geteiltem Bestand mit der Schmiede, Persistenz `skaldenfeld.inventar.v2` / `skaldenfeld.lager.v2`, alle SVG-Sprites, Props `schmelzenStufe` / `kohleProWurf` / `abkuehlTempo` / `vorrat`.

## Offen
- Schmiede und Karte haben die neue Höhenanpassung **noch nicht** — bei Bedarf getrennt freigeben.
- Navigation (Karte ↔ Fenster, ✕ zurück), EP-Verbuchung und Spielstand statt localStorage bleiben wie im Vorgänger-Handoff beschrieben offen.
