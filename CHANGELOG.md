# Changelog – Skaldenfeld

Versionen nach `MAJOR.MINOR.PATCH`: 0.x bis zum ersten öffentlichen Release, Minor = Etappe/Feature,
Patch = Korrekturen, 1.0 nur nach Absprache. Jede Version hat ein Git-Tag `vX.Y.Z`.
Neueste Version oben. Spielseite: `heerfahrt.html` (Version steht im Titel).

## 0.4.0 — 11.12.2026
Etappe 3: Einheiten und Echtzeitkampf – Gebiete erobern.

### Hinzugefügt
- Jarl als Anführer-Einheit (fällt er, kehrt er nach 45 s am Langhaus zurück).
- Kriegerhalle: Axtkrieger (Stufe 1) und Bogenschützen (Stufe 2) aus freien Siedlern; Kämpfer zählen zur Bevölkerung und essen mit.
- Armee-Steuerung: Knopf „⚔️ Armee“ → Befehlsmodus (Gebiet = angreifen, Ort = hinlaufen, Gegner = angreifen), eigene Einheit antippen = nur sie steuern.
- Echtzeitkampf mit Nah- und Fernkampf, Lebensbalken, Schadenszahlen, Pfeilen, Heilen auf eigenem Land.
- Verteidiger in ⚔️-Gebieten (Frostkriecher, Höhlenwicht, Fjordbestie, Jarl Hrafnkel mit Rabenkriegern), Wächter an der Leine; Gebiet frei → wird dein, sobald es an dein Land grenzt.
- Getreidefarm (braucht ≥ 5 freie Felder, sichtbare Getreidefelder), Fischerei an jedem Wasser (Küste, See, Fluss), Bauernhof heißt jetzt Viehhof.
- Abriss mit Abrissarbeiter (Gebäude baut sich sichtbar zurück, Hälfte der Kosten zurück).
- Erschöpfte Gebiete (Stein/Erz) sperren neue Steinbrüche/Minen mit Hinweis.
- Versionsnummer im Spiel (Titel), `CHANGELOG.md`, Git-Tags.

### Bugs
- Siedler und Krieger liefen durch Gebäude (z. B. ins Lagerhaus) – Gebäudekacheln sind jetzt für Wege gesperrt.
- Gebiets-Angriff endete, sobald kein Gegner mehr in Sichtweite war – jetzt bis zum letzten Verteidiger; Angriff auf einen Lager-Wächter räumt das ganze Lager.
- Birkenmoor zeigte Holz, hatte aber kaum Bäume (kein Holzfäller-Bonus) – jetzt mit Birken; Hain der Ahnen liefert Nahrung statt Holz (heilige Bäume).
- 💤 (niemand arbeitet) hat jetzt Vorrang vor „Lager voll“; beide Hinweise im Fenster.

### Getestet
- `npm test`: 198 bestanden (u. a. Aufstellung, Ausbilden, Befehle, Erobern, Leine, Jarl-Rückkehr, Fernkampf, Heilen, Rabenfels-Balance, Speichern, Leistung 40 Einheiten, keine Wege durch Gebäude mit Gegenprobe).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – Ausbilden per Klick/Tipp, Befehlsmodus, Grauen Bruch erobert (3,6 s bzw. 4,2 s bei 2×), Prüfseite `tests/heerfahrt-probe.html` ohne Fehler.

## 0.3.0 — 11.12.2026
Etappe 2: Wirtschaft, Gebäudestufen und sichtbare Siedlung.

### Hinzugefügt
- 9 Gebäude mit bis zu 3 Stufen; die Mission legt Gebäude und maximale Stufe fest; Ausbau kostet Stein.
- Arbeiter, Produktion aus dem Gebietsvorrat, Nahrung/Hunger, Bevölkerungswachstum, Lager je Ware.
- Neutrale Gebiete mit Gütern besetzen (💰); Gebiets-Abzeichen 👑 ⚔️ 💰 🔒, „Bauplätze belegt/gesamt“, Rohstoff-Symbole.
- Standort-Bonus (+20 %/+10 %) mit Tipps im Bau-Menü und ⓘ in den Bauplatz-Kacheln; beste Plätze oben.
- Sichtbare Siedlung: Lagerfeuer, Bauhelfer, Holzfäller (Bäume fallen, wachsen nach), Jäger mit Reh/Hirsch/Hase/Wildschwein, Lasten, Ruhen mit 💤, Statusblasen.
- Stein/Erz als abbaubare Brocken mit Restmenge; Bau startet erst, wenn ein Siedler vor Ort ist.

### Bugs
- Gemeinsames Lager führte zur Sackgasse (Stein verdrängte Holz) – Lager gilt je Ware.
- iPhone zoomte bei Doppeltipp die ganze Seite – gesperrt.
- Eingeteilte Siedler blieben bis zu 40 s am Feuer sitzen – laufen jetzt sofort los.

### Getestet
- `npm test`: 179 bestanden; Browser-Prüfung Handy/Tablet/Desktop.

## 0.2.0 — 11.12.2026
Etappe 1: Gebietskarte mit Zoom wie Northgard (`heerfahrt.html`).

### Hinzugefügt
- Missionskarte aus Gebietszentren (Gebiete, Grenzen, feste Bauplätze, Deko), Zoom-Kamera, Nebel, Info-Fenster.

### Bugs
- keine

### Getestet
- `npm test`: 133 bestanden; Bedien-Prüfseite auf 4 Gerätegrößen.

## 0.1.0 — 11.12.2026
Stand des RPG-Prototyps vor dem Strategie-Umbau (Spielwelt, Story „Glut unter dem Frost“, Intro, Fehler-Wächter).

### Hinzugefügt
- Gesicherter Ausgangsstand.

### Bugs
- keine

### Getestet
- `npm test`: 113 bestanden.
