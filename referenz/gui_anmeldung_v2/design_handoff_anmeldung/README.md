# Handoff: Anmeldung (Login / Registrierung) — Skaldenfeld

## Overview
Anmeldebildschirm des Browser-Spiels **Skaldenfeld** (deutschsprachig, Fantasy-Schmiede-Setting).
Ein einziger Bildschirm mit vier Zuständen — Anmelden, Registrieren, Passwort vergessen, Ladebildschirm —
vor einer animierten, langsam überfliegenden Spielkulisse, die zwischen drei Schauplätzen wechselt
(Schmiede, Frosttal, Glut). Zusätzlich: Geräte-Vorschau (Handy / Tablet / Desktop), Sprachumschalter DE/EN,
Kulissen-Wahl und Versionszeile.

## About the Design Files
Die Dateien in diesem Bundle sind **Design-Referenzen in HTML** — ein Prototyp, der Aussehen und Verhalten
zeigt, **kein Produktionscode zum Kopieren**. `Anmeldung.dc.html` ist ein „Design Component“: Template-Markup
plus eine Logikklasse, gerendert von der beiliegenden Laufzeit `support.js` (React unter der Haube).
Aufgabe ist es, dieses Design **im Ziel-Codebase mit dessen etablierten Mustern und Bibliotheken
nachzubauen** (React, Vue, Svelte, native …). Existiert noch keine Umgebung, das passendste Framework wählen
und dort umsetzen. `support.js` selbst wird **nicht** übernommen.

## Fidelity
**High-fidelity (hifi).** Alle Farben, Schriftgrößen, Abstände, Radien, Schatten und Animationszeiten sind
final und unten exakt dokumentiert. Pixelgenau nachbauen; nur Layout-Technik und Komponentenbasis dürfen
den Konventionen des Ziel-Codebase folgen.

## Screens / Views
Es gibt **einen** Bildschirm mit vier Modi. Gemeinsamer Aufbau von außen nach innen:

1. **Seite** — `height:100dvh; overflow:hidden; background:#0d0b09`, Flex-Spalte, zentriert,
   `gap:7px`, Padding `10px 14px 12px` (Desktop) bzw. `7px 0` (Handy, < 720px Bühnenbreite).
2. **Geräteleiste** (nur wenn Fensterbreite ≥ 760px **und** Höhe ≥ 700px) — Pill-Leiste oben:
   `background:rgba(12,11,8,.72)`, `border:1px solid #33291c`, `border-radius:999px`, `padding:3px`, `gap:4px`.
   Drei Knöpfe „Handy 390 / Tablet 834 / Desktop voll“, Label 11.5px/800, Maßangabe 10px/700 mit `opacity:.62`.
   Aktiv: `background:linear-gradient(180deg,#4a3a26,#33281a)`, Text `#f0e7d6`,
   `box-shadow:0 0 0 1px #6b5636, 0 2px 6px rgba(0,0,0,.45)`. Inaktiv: transparent, Text `#8f8069`.
3. **Bühne** — `flex:1`, relativ, `overflow:hidden`, zentriert, Padding 20px (Handy 12px).
   Desktop: `border:3px solid #0e0a07; border-radius:16px; box-shadow:0 0 0 2px #4a3524, 0 16px 38px rgba(0,0,0,.62)`;
   `max-width:1600px` im Desktop-Modus, sonst die simulierte Gerätebreite. Handy: kein Rahmen, nur
   `border-top:2px solid #0e0a07`.
   Darin, in dieser Reihenfolge: Kulissen-SVG (absolut, `inset:0`, `viewBox="0 0 1200 720"`,
   `preserveAspectRatio="xMidYMid slice"`), Kulissen-Leiste (oben links, z-index 2),
   Fußzeile (unten rechts, z-index 2), Anmeldekarte (z-index 1, zentriert).
4. **Anmeldekarte** — `max-width:424px` (Handy: 100%), `max-height:100%`, `overflow-y:auto`,
   `border:3px solid #0e0a07`, `border-radius:15px`,
   `background:linear-gradient(180deg,rgba(58,42,30,.97),rgba(28,20,16,.97))`,
   `box-shadow:0 0 0 2px #4a3524, 0 18px 44px rgba(0,0,0,.7), inset 0 2px 0 rgba(255,220,170,.12)`.
   Padding gestaffelt nach Fensterhöhe: `20px 22px 21px` normal, `16px 18px 17px` bei Höhe < 700px (kompakt),
   `13px 14px 14px` bei Höhe < 580px (winzig).

### Karteninhalt
- **Marke**: 44×44px Wappen (Radialgradient `#55402c → #2a1d13`, `border:2px solid #12100c`,
  `border-radius:10px`, `inset 0 2px 3px rgba(255,200,140,.25)`) mit 26px-Amboss-SVG, dessen Glutfläche
  `#f0872c` pulsiert. Daneben `<h1>` „Skaldenfeld“ in **Jersey 15**, 36px (winzig 28px), Farbe `#efc04a`,
  `text-shadow:0 2px 0 #1a120b, 0 0 16px rgba(239,192,74,.28)`, `letter-spacing:.5px`.
  Untertitel 11.5px `#b6a488`, modusabhängig:
  Anmelden „Die Schmiede von Espenhain erwartet dich“ · Registrieren „Neues Konto in Espenhain“ ·
  Vergessen „Zugang wiederherstellen“ · Laden „Die Esse wird angeheizt“.
- **Reiter** (nur Anmelden/Registrieren): Pill-Leiste, `margin-bottom:13px`, zwei Knöpfe je `flex:1`,
  12px/800; aktiv wie Geräteleiste-aktiv.
- **Feldliste**: Labels 10px/900, `letter-spacing:1.1px`, `text-transform:uppercase`, `#b6a488`.
  Inputs: `padding:10px 12px` (winzig `8px 11px`), `border-radius:9px`, `border:2px solid #2c2018`,
  `background:#191108`, Text `#f2e6cf` 13.5px/700, `inset 0 2px 4px rgba(0,0,0,.55)`;
  Fokus `border-color:#efc04a` (kein Outline); bei Fehlermeldung Rand `#5a3a2a`.
  Registrieren nutzt auf Desktop ein zweispaltiges Grid (`1fr 1fr`, `gap:11px 12px`), sonst Spalte `gap:11px`.
- **„Angemeldet bleiben“** (nur Anmelden): 19×19px Kästchen, an =
  `linear-gradient(180deg,#ffc061,#f0872c)` + `border:2px solid #7a3d10` + Haken „✓“ in `#2a1607`;
  aus = `#191108`, Rand `#3a2f24`. Rechts daneben Textknopf „Passwort vergessen?“ `#e6bc52`, Hover `#ff9d3c`.
- **Hauptknopf**: volle Breite, `margin-top:15px`, `padding:13px`, **Jersey 15** 23px, `letter-spacing:1px`,
  `border-radius:11px`, `border:2px solid #7a3d10`,
  `background:linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c)`, Text `#2a1607`,
  `box-shadow:0 3px 0 #7a3d10, 0 6px 15px rgba(240,135,44,.4), inset 0 2px 0 rgba(255,255,255,.3)`.
  Während des Ladens (unter 100 %) deaktiviert-Optik: `background:linear-gradient(180deg,#4a4038,#332b25)`,
  Rand `#1c1712`, Text `#8a7d6c`, kein Glühen, `cursor:progress`.
  Beschriftung: „Einloggen“ / „Konto anlegen“ / „Zugang zurücksetzen“ / „Lädt …“ → „Espenhain betreten“.
- **Meldungszeile**: zentriert, 11.5px/800, `margin-top:8px`, `min-height:16px`;
  Fehler `#e0574a`, Erfolg `#68c258`.
- **Wechselzeile**: zentriert, 11.5px/800, `margin-top:9px`. Text `#8f8069` + Textknopf `#e6bc52` (Hover `#ff9d3c`):
  „Noch kein Konto? → Konto anlegen“ · „Schon ein Konto? → Zur Anmeldung“ ·
  „Passwort wieder da? → Zur Anmeldung“ · im Laden „Zu lange? → Abbrechen“.
- **Ladeansicht** (ersetzt Felder und Merken): Kopfzeile mit Schrittname (10px/900 uppercase `#b6a488`)
  und Prozentwert in Jersey 15 23px `#efc04a`. Balken 14px hoch, `border-radius:7px`, Spur `#100b07`
  mit `border:1px solid #0a0705` und `inset 0 2px 4px rgba(0,0,0,.6)`; Füllung
  `linear-gradient(90deg,#7a3d10,#f0872c 62%,#ffd88a)` mit `box-shadow:0 0 12px rgba(240,135,44,.5)`.
  Darunter Tippkasten: `background:rgba(230,188,82,.06)`, `border:1px solid #3a2c1e`, `border-radius:9px`,
  Überschrift „RAT DER SCHMIEDE“ 10px/900 `#efc04a`, Text 11.5px `#a99a82`, `line-height:1.45`.

### Kulissen-Leiste und Fußzeile
- Kulissen-Leiste oben links: vier Pills „Durchlauf / Schmiede / Frosttal / Glut“, 10.5px/800,
  `padding:6px 11px`; aktiv `background:rgba(74,58,38,.92)`, Rand `#6b5636`, Text `#f0e7d6`;
  inaktiv `rgba(12,11,8,.66)`, Rand `#33291c`, Text `#9a8a70`.
- Fußzeile unten rechts: Sprach-Pills „DE / EN“ (10.5px/900, `letter-spacing:.06em`) plus
  Versionstext `Skaldenfeld v0.7.3 · Espenhain-Patch` in 10.5px/800 `#8f8069`.

## Kulissen (SVG, 1200×720)
Alle drei Kulissen liegen im selben SVG und werden per Modus ein-/ausgeblendet. Über allem liegen
zwei Overlay-Rechtecke: Vignette (`radialGradient` 50%/42%, r 72%: transparent → `rgba(0,0,0,.38)` bei 70 %
→ `rgba(0,0,0,.8)`) und eine kulissenspezifische Tönung. Himmel ist ein vertikaler Verlauf:

| Kulisse | Himmel oben → unten | Tönung |
|---|---|---|
| schmiede | `#241b15` → `#120e0b` | `rgba(60,26,8,.14)` |
| frosttal | `#0e1b2b` → `#16222f` | `rgba(16,30,52,.34)` |
| dunkel (Glut) | `#1b1310` → `#0c0908` | `rgba(8,6,5,.34)` |

**Überflug.** Jede Kulisse ist in zwei Parallax-Ebenen gegliedert, die endlos hin- und herschweben:
`sf-flug` (ferne Ebene, `translateX(-58px) → 52px`, `scale(1.09)`) und
`sf-flug-nah` (nahe Ebene, `-104px → 96px`, `scale(1.12)`), beide
`ease-in-out infinite alternate`; Dauer 50s (Schmiede), 46s (Frosttal), 52s (Glut).
Deshalb reichen alle Kulissenpfade von x = −140 bis x = 1340 — sonst entstehen beim Schwenk Ränder.

- **Schmiede**: Steinboden aus 7×11 Quadern (118×54, `rx:3`, Farben `#211b17`/`#28211c`/`#1c1714`,
  `stroke:#171310`, versetzte Reihen). Links Esse mit Glutbett (`#ffd88a`, pulsierend), Rauch und Funken;
  rechts Amboss mit glühendem Werkstück; oben rechts hängendes Werkzeugregal.
- **Frosttal**: 40 blinkende Sterne, zwei Polarlichtbänder (`#3fa08d` 17s, `#6d8fd6` 23s, Animation
  `sf-polarlicht`: Opazität .16→.48 mit `skewX`), Mond (r 46 `#e4f1fa` mit Schattenkreis + Halo),
  zwei Gebirgszüge (`#16222f` / `#101a24`) mit Schneekappen `#2b3d4c`, gefrorener See `#1b3040` mit
  Eisschollen `#5f8ba3`, 9 Tannen mit Schneespitzen, verschneite Hütte mit warm leuchtendem Fenster
  (`#ffb95c`) und rauchendem Kamin, Steinhaufen-Gruppe, 34 fallende Flocken (`sf-schnee`, 7–16s).
- **Glut**: zerklüftetes Vulkanmassiv (`#191412`), Lavariss `#f0872c` am Horizont, große Ruine mit
  glühender Feuerstelle, zerfallene Werkbank mit Werkzeugen, radiales Glutlicht (r 360) über der Mitte,
  zwei Lavaströme als Kurvenlinien (`#f0872c` 7px + `#ffd88a` 2.5px, gegenläufig pulsierend), Schmelztiegel,
  15 Glutbrocken mit Funken, 22 aufsteigende Asche-/Funkenpartikel (`sf-steigen`, 6–13s,
  `#ffb95c` oder `#8a7b6d`).

## Interactions & Behavior
- **Kulissen-Durchlauf**: ohne feste Wahl wechselt die Kulisse zyklisch
  `schmiede → frosttal → dunkel` per Intervall. Standardtakt **16 s** (einstellbar 4–45 s, Minimum 1.5 s).
  Ein Klick auf eine Kulissen-Pill fixiert sie und stoppt den Durchlauf; „Durchlauf“ startet ihn wieder.
- **Enter zum Absenden**: `keydown` auf jedem Eingabefeld — bei `Enter` `preventDefault()` und dieselbe
  Absende-Routine wie der Hauptknopf.
- **Absenden je Modus**
  - Anmelden: Konto/E-Mail darf nicht leer sein → „Trage deinen Kontonamen oder deine E-Mail ein.“;
    Passwort ≥ 4 Zeichen → „Das Passwort ist zu kurz — mindestens 4 Zeichen.“; sonst Ladebildschirm.
  - Registrieren: Kontoname ≥ 3 → „Der Kontoname braucht mindestens 3 Zeichen.“;
    E-Mail gegen `/.+@.+\..+/` → „Diese E-Mail sieht nicht gültig aus.“;
    Passwort ≥ 6 → „Wähle ein Passwort mit mindestens 6 Zeichen.“;
    Wiederholung muss übereinstimmen → „Die beiden Passwörter stimmen nicht überein.“; sonst Ladebildschirm.
  - Vergessen: gültige E-Mail nötig → sonst „Trage die E-Mail deines Kontos ein.“;
    bei Erfolg grüne Meldung „✓ Ein Zugangsschlüssel liegt in deinem Postfach.“
  - Laden mit 100 %: Knopf führt zurück in den Anmelden-Modus (im echten Spiel: Eintritt in die Welt).
- **Ladefortschritt**: aus verstrichener Zeit berechnet (`Date.now()`-Basis, Tick 80 ms), Gesamtdauer
  `4200 ms / ladeTempo`. Schrittname = Fortschritt/25 auf die Liste abgebildet:
  „Espenhain wird geladen“ → „Kacheln und Wege“ → „Glut wird entfacht“ → „Lager wird gelesen“ →
  „Willkommen in Espenhain“. Beim Start wird ein zufälliger Tipp gezogen.
- **Jede Eingabe löscht die Meldung** (`meldung: null`), ebenso jeder Moduswechsel.
- **Geräte-Vorschau**: Handy = 390px, Tablet = 834px, Desktop = echte Fensterbreite; ändert nur die
  Bühnenbreite und damit die Responsive-Schwellen. Im Produktivbau entfällt diese Leiste.
- **Responsive Schwellen**: `handy` = Bühnenbreite < 720px (Karte volle Breite, kein Bühnenrahmen,
  einspaltige Registrierung, engere Ränder); `kompakt` = Fensterhöhe < 700px; `winzig` = < 580px
  (kleinere Paddings, Titel 28px, Knopf 20px/10px, Meldungszeile ohne Mindesthöhe).

## Animationen (Keyframes)
| Name | Wirkung | Typische Dauer |
|---|---|---|
| `sf-glut` | Opazität .34 → .8 → .34 | 5–8 s |
| `sf-glut2` | Opazität .55 → 1 → .55 | 1.6–4.6 s |
| `sf-funken` | Funke steigt `translate(6px,-46px)`, skaliert auf .3, blendet aus | 1.3–3.2 s |
| `sf-rauch` | Rauchschwade `translate(-14px,-90px)`, `scale(2.4)`, blendet aus | 6.5–9 s |
| `sf-schnee` | Flocke fällt `translate(26px,520px)`, linear | 7–16 s |
| `sf-steigen` | Asche steigt `translateY(-190px)`, `scale(.35)` | 6–13 s |
| `sf-stern` | Opazität .25 → 1 → .25 | 2.4–6.4 s |
| `sf-polarlicht` | Opazität .16 → .48 mit `translateX(±30px) skewX(±6deg)` | 17 s / 23 s |
| `sf-flug` | ferne Ebene `translateX(-58px → 52px) scale(1.09)`, alternate | 46–52 s |
| `sf-flug-nah` | nahe Ebene `translateX(-104px → 96px) scale(1.12)`, alternate | 46–52 s |
| `sf-schweben` | `translateY(0 → -5px)` (Reserve) | — |
| `sf-schimmer` | Opazität .18 → .5 (Reserve) | — |

Deterministische Streuung: Sterne, Tannen, Flocken, Asche, Glutbrocken und Bodenquader werden aus einem
Hash-PRNG erzeugt (`zuf(index, seed)`, xorshift-artig, Rückgabe 0–1), damit das Bild bei jedem Rendern
identisch bleibt. Im Zielsystem gleichwertig: Werte einmal beim Mount erzeugen und memoisieren.

## State Management
Lokaler Komponenten-State, keine Datenanbindung im Prototyp:
`geraet` ("handy"|"tablet"|"desktop"), `vw`/`vh` (Fenstermaße, `resize`-Listener),
`modus` ("anmelden"|"registrieren"|"vergessen"|"laden"), `kulisse` (null = Durchlauf),
`konto`, `email`, `pw`, `pw2`, `merken` (Start true), `sprache` ("DE"|"EN"),
`meldung` + `meldungArt` ("fehler"|"gut"), `lade` (0–100), `tipp` (Index), `folgeIdx` (Kulissen-Zähler).
Refs außerhalb des States: Ladeintervall, Ladestartzeit, Kulissenintervall + dessen Takt.
Zwei Timer sauber in Auf-/Abbau verwalten; `sprache` schaltet im Prototyp noch keine Texte um —
im Produktivbau an die i18n-Schicht hängen. Anmelde-/Registrier-Absenden ruft im echten Bau die
Auth-API; „Angemeldet bleiben“ steuert die Session-Persistenz.

## Design Tokens
**Farben**
- Hintergrund/Rahmen: `#0d0b09` Seite · `#0e0a07` Rahmen innen · `#4a3524` Rahmen außen
- Karte: `rgba(58,42,30,.97)` → `rgba(28,20,16,.97)`
- Gold/Akzent: `#efc04a` Titel · `#e6bc52` Links · `#ffd88a` Glut hell
- Orange/Glut: `#ffc061`, `#f0872c`, `#d5701c`, `#7a3d10`, `#ff9d3c`, `#ffb95c`
- Text: `#f2e6cf` primär · `#f0e7d6` aktiv · `#b6a488` Labels · `#a99a82` Fließtext ·
  `#9a8a70` / `#8f8069` gedämpft · `#8a7d6c` inaktiv
- Eingaben: `#191108` Feld · `#2c2018` Rand · `#5a3a2a` Fehlerrand · `#3a2f24` Kästchen aus
- Pills: `rgba(12,11,8,.72)` · Rand `#33291c` · aktiv `#4a3a26 → #33281a`, Rand `#6b5636`
- Status: Fehler `#e0574a` · Erfolg `#68c258`
- Kulissen: siehe Tabelle oben

**Typografie** — `Jersey 15` (400) für Titel, Hauptknopf und Prozentzahl; `Nunito` (400/600/700/800/900)
für alles andere. Skala: 36/28px Titel · 23px Knopf und Prozent · 13.5px Eingaben ·
12px Reiter · 11.5px Untertitel/Meldung/Fließtext · 10.5px Pills und Version · 10px Labels (uppercase,
`letter-spacing:1.1px`).

**Abstände** — 3, 4, 5, 6, 7, 8, 9, 11, 13, 15, 20, 22px. **Radien** — 5 (Kästchen), 9 (Feld/Kasten),
10 (Wappen), 11 (Knopf), 15 (Karte), 16 (Bühne), 999px (Pills).
**Schatten** — Karte `0 0 0 2px #4a3524, 0 18px 44px rgba(0,0,0,.7), inset 0 2px 0 rgba(255,220,170,.12)` ·
Bühne `0 0 0 2px #4a3524, 0 16px 38px rgba(0,0,0,.62)` ·
Knopf `0 3px 0 #7a3d10, 0 6px 15px rgba(240,135,44,.4), inset 0 2px 0 rgba(255,255,255,.3)` ·
Feld `inset 0 2px 4px rgba(0,0,0,.55)`.

## Assets
Keine Bilddateien. Alle Grafik ist Inline-SVG (Kulissen, Wappen-Amboss). Schriften über Google Fonts:
`https://fonts.googleapis.com/css2?family=Jersey+15&family=Nunito:wght@400;600;700;800;900&display=swap`.
Im Zielprojekt Schriften nach dessen Konvention einbinden (selbst hosten, wenn vorgegeben).

## Konfigurierbare Werte (Props des Prototyps)
- `kulisse`: "durchlauf" (Standard) | "schmiede" | "frosttal" | "dunkel"
- `wechselSekunden`: 4–45, Standard **16**
- `ladeTempo`: 0.3–3, Standard 1 (Multiplikator auf die 4200 ms Ladedauer)

## Files
- `Anmeldung.dc.html` — der komplette Prototyp (Template + Logikklasse). Die maßgebliche Referenz.
- `support.js` — Laufzeit, damit die Datei lokal im Browser öffnet. **Nicht** in den Zielcode übernehmen.
