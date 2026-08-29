# Handoff: Anmeldung (Skaldenfeld)

Freigabe **nur Anmeldemaske + Ladebildschirm**. Karte/Schmiede (`design_handoff_karte_schmiede/`) und Schmelzofen (`design_handoff_schmelzofen/`) liegen unverändert; deren Design-Tokens (Farben, Typografie, Radien, Keyframes, Rahmenbau, Icon-Geometrie) gelten weiter und sind hier **nicht** wiederholt.

## Dateien
| Datei | Inhalt |
|---|---|
| `Anmeldung.dc.html` | Anmeldemaske, Registrierung, Passwort vergessen, Ladebildschirm |
| `support.js` | Prototyp-Runtime, nur zum lokalen Öffnen — **nicht** ins Zielprojekt |

Fidelity: **high-fidelity**, Zustandslogik und Layoutregeln 1:1 nachbauen.

---

## Aufbau
Seite `height:100dvh`, `overflow:hidden`, Hintergrund `#0d0b09`, Padding `10px 14px 12px` (Handy `7px 0 7px`), Spalte, zentriert, `gap:7px`.

1. **Geräte-Pille** (nur Vorschau, Breite ≥ 760 **und** `vh ≥ 700`) — entfällt im Spiel.
2. **Bühne** `flex:1; min-height:0`, `overflow:hidden`, max. 1600 px, Rahmen `3px solid #0e0a07` + `0 0 0 2px #4a3524` + `0 16px 38px rgba(0,0,0,.62)`, Radius 16 px; auf Handy randlos mit `border-top:2px solid #0e0a07`.
3. In der Bühne: Kulissen-SVG (`viewBox 0 0 1200 720`, `preserveAspectRatio="xMidYMid slice"`), darüber die Anmeldekarte (`z-index:1`), Kulissen-Leiste oben links (`z-index:2`), Sprach-/Versions-Fuß unten rechts (`z-index:2`).

Anmeldekarte: max. 424 px (Handy 100 %), `max-height:100%`, eigener Scroll, Padding `20px 22px 21px` / kompakt `16px 18px 17px` / winzig `13px 14px 14px`, Rahmen `3px solid #0e0a07`, Radius 15 px, Fläche `linear-gradient(180deg,rgba(58,42,30,.97),rgba(28,20,16,.97))`, Schatten `0 0 0 2px #4a3524, 0 18px 44px rgba(0,0,0,.7), inset 0 2px 0 rgba(255,220,170,.12)`.

Breakpoints: `handy` Breite < 760 · `kompakt` `vh < 700` · `winzig` `vh < 580` (kleinere Titel, Paddings, Feldabstände).

## Kulissen — **Durchlauf ist der Standard**
Espenhain ist **entfernt** (die Iso-Kulisse gehört zur Weltkarte, nicht zur Anmeldung). Es bleiben drei:

| id | Name | Himmel (oben → unten) | Tönung über allem |
|---|---|---|---|
| `schmiede` | Schmiede | `#241b15` → `#120e0b` | `rgba(60,26,8,.14)` |
| `frosttal` | Frosttal | `#0e1b2b` → `#16222f` | `rgba(16,30,52,.34)` |
| `dunkel` | Glut | `#1b1310` → `#0c0908` | `rgba(8,6,5,.34)` |

**Automatischer Durchlauf:** Reihenfolge fest `schmiede → frosttal → dunkel → …`, Wechsel per `setInterval` alle `wechselSekunden` (Standard **6 s**, Minimum 1,5 s erzwungen). Der Timer läuft **nur**, solange keine feste Kulisse gewählt ist (`state.kulisse === null` **und** `props.kulisse === "durchlauf"`); er wird bei Wechsel des Intervalls neu gesetzt und beim Unmount geräumt.

Kulissen-Leiste (Pillen, oben links, `gap:5px`, umbrechend): **Durchlauf** | Schmiede | Frosttal | Glut. „Durchlauf" ist aktiv, wenn nichts fest gewählt ist, und setzt `state.kulisse = null` — jeder andere Knopf pinnt seine Kulisse und **stoppt** den Durchlauf. Aktiv `rgba(74,58,38,.92)` / Rand `#6b5636` / `#f0e7d6`, inaktiv `rgba(12,11,8,.66)` / `#33291c` / `#9a8a70`.

Über jeder Kulisse liegen zwei Deckflächen: Vignette `radialGradient` (0 → `.38` bei 70 % → `.8`) und die Tönung der Tabelle; beide `pointer-events:none`.

Kulissen-Inhalt (deterministisch aus `zuf(i, seed)`, kein `Math.random` — gleiche Kulisse sieht immer gleich aus):
- **Schmiede:** Bodenplatte `#241b15` ab y 470, 77 Mauersteine (118×54, versetzt), Esse mit Glut-Radialschein + `sf-glut2`-Puls, Rauchschwaden `sf-rauch`, Amboss mit glühendem Werkstück, Werkzeugleiste an der Wand.
- **Frosttal:** 40 Sterne (`sf-stern`, Takt 2,4–6,4 s), Mond mit Halo, zwei Bergzüge (`#16222f`, `#101a24`), 9 Tannen, 34 Flocken (`sf-schnee`, 7–16 s linear).
- **Glut:** großer Glutschein (`sf-glut` 6,5 s) plus 15 Kohlestücke mit eigenem Puls- und Funkentakt.

## Zustände der Karte (`modus`)
`anmelden` · `registrieren` · `vergessen` · `laden`.

- Reiter **Anmelden | Registrieren** nur wenn nicht `laden` und nicht `vergessen`.
- **anmelden:** Konto **oder** E-Mail (ein Feld) + Passwort; „Angemeldet bleiben" (Haken, aktiv `linear-gradient(180deg,#ffc061,#f0872c)` / Rand `#7a3d10`) und „Passwort vergessen?".
- **registrieren:** Kontoname, E-Mail, Passwort, Passwort wiederholen — auf Desktop **zweispaltig** (`grid-template-columns:1fr 1fr`), sonst gestapelt.
- **vergessen:** nur E-Mail; Erfolg meldet „✓ Ein Zugangsschlüssel liegt in deinem Postfach." (Art `gut`).
- Prüfungen: Konto nicht leer / ≥ 3 Zeichen beim Registrieren, Passwort ≥ 4 (anmelden) bzw. ≥ 6 (registrieren), Passwörter gleich, E-Mail gegen `/.+@.+\..+/`. Fehler erscheinen in der Meldungszeile (Art `fehler`), nicht als Feldrand.

## Ladebildschirm
Start nach gültiger Anmeldung/Registrierung. Fortschritt ist **zeitbasiert**: `_ladeStart = Date.now()`, Dauer `4200 ms / ladeTempo`, Tick 80 ms, `lade = min(100, verstrichen/Dauer*100)`; bei Wiederaufnahme wird `_ladeStart` aus dem vorhandenen Prozentwert zurückgerechnet, damit ein Neuaufbau der Logik den Balken nicht zurückwirft. Timer stoppt bei 100 %.

Anzeige: Schrittlabel (5 Stufen, `floor(lade/25)`), Prozent in Jersey 15 23 px `#efc04a`, Balken 14 px / Radius 7 px, Füllung `linear-gradient(90deg,#7a3d10,#f0872c 62%,#ffd88a)` + `0 0 12px rgba(240,135,44,.5)`, darunter Kasten **„Rat der Schmiede"** mit einem von 5 Tipps (beim Start zufällig gezogen). Hauptknopf: „Lädt …" (gesperrt) → bei 100 % **„Espenhain betreten"**.

## Fuß
Sprachpille **DE | EN** (aktiv `linear-gradient(180deg,#4a3a26,#33281a)` / `#f0e7d6`) und Versionstext `Skaldenfeld v0.7.3 · Espenhain-Patch` — im Spiel aus dem Build ziehen.

## Props
| Prop | Editor | Standard | Wirkung |
|---|---|---|---|
| `kulisse` | enum `durchlauf`/`schmiede`/`frosttal`/`dunkel` | `durchlauf` | feste Kulisse statt Durchlauf |
| `wechselSekunden` | range 2–20 s | 6 | Takt des Durchlaufs |
| `ladeTempo` | range 0,3–3 | 1 | Länge des Ladebalkens (4200 ms ÷ Tempo) |

## Offen
- Übergang „Espenhain betreten" → Weltkarte ist noch nicht verdrahtet (Karte und Anmeldung sind getrennte Dateien).
- Echte Kontenprüfung, Sitzung/Token, „Angemeldet bleiben" serverseitig, Sprachumschaltung als echte Lokalisierung (aktuell nur Pille), Versionsnummer aus dem Build.
- Ein Überblenden zwischen den Kulissen (Crossfade) ist bewusst **nicht** enthalten — Wechsel ist ein harter Schnitt; falls gewünscht, nachträglich als Doppel-Layer mit Opazitäts-Transition.
