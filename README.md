# Skaldenfeld

Ein nordisches 2D-Skill-RPG: Ein einzelner Charakter steigert durch **Sammeln,
Handwerk und Kampf** seine Fähigkeiten, stellt bessere Ausrüstung her und schaltet
neue Gebiete frei. Vorbild fürs Gefühl: RuneScape.

Das Spiel wird gerade zu einem Aufbau- und Eroberungsspiel umgebaut (im Stil von
Stronghold und Northgard) – siehe Abschnitt „Heerfahrt“ unten.

**Technik:** Web-nativ (HTML + Canvas + ES-Module, kein Build-Tool, keine
Abhängigkeiten). Läuft in jedem Browser – Desktop, Handy, später als PWA/App
verpackbar. Daten sind JSON-getrieben, Logik und Darstellung strikt getrennt.

## Starten

```bash
npm start        # startet einen lokalen Server auf http://localhost:8137
```

Dann im Browser `http://localhost:8137` öffnen.
(Direkt die `index.html` per Doppelklick zu öffnen funktioniert **nicht**, weil der
Browser die JSON-Daten dann aus Sicherheitsgründen nicht lädt – daher der Mini-Server.)

Am einfachsten: **`start.bat` doppelklicken** – startet den Server und stellt den
externen Zugriff sicher. Fenster offen lassen = Spiel läuft.

## Heerfahrt (neuer Strategie-Modus, im Aufbau)

„Heerfahrt“ ist der neue Aufbau- und Eroberungsmodus. Eine Mission ist eine Karte aus
einzelnen **Gebieten**. Jedes Gebiet hat **feste Bauplätze**, auf denen man Gebäude
errichtet; Gebäude lassen sich in **Ausbaustufen** erweitern. Die Karte lässt sich
per **Zoom** wie in Northgard betrachten: weit weg als Gebietsübersicht, nah heran
mit Gebäuden und Einheiten.

Aufruf:
- lokal: `http://localhost:8137/heerfahrt.html`
- extern: `https://desktop-rabg6j8.taila43477.ts.net:10000/heerfahrt.html`

Stand:
- **Etappe 1** (Gebietskarte mit Zoom) ist fertig.
- **Etappe 2** (Wirtschaft: bauen, ausbauen, Arbeiter, Nahrung, besetzen) ist fertig.
- **Etappe 3** (Einheiten und Echtzeitkampf) ist fertig und in Prüfung.

Die Gesamtplanung für alle Etappen steht in `referenz/konzept-strategie-umbau.md`
(Abschnitte 1, 2 und 8 sind die wichtigsten).

## Datensicherung (täglich, automatisch)

**`Datensicherung.bat` doppelklicken** öffnet das Entwickler-Menü:
- Zielpfad und Uhrzeit einstellen, Aufbewahrung (Tage), sofort sichern.
- „Zeitplan eintragen" legt eine **Windows-Aufgabe** an, die den ganzen Ordner
  **täglich als ZIP** sichert (`Skaldenfeld-JJJJ-MM-TT_hhmm.zip`).
- Es werden nur die letzten **N Tage** behalten (Standard 7), ältere ZIPs werden gelöscht.

Konfiguration: `backup/backup-config.json` · Skript: `backup/backup.ps1` (läuft ohne Fenster).
Standard: Ziel `C:\Linecker\Backups`, 03:00 Uhr, 7 Tage.

## Externer Zugriff (von überall)

Über **Tailscale Funnel** ist das Spiel öffentlich erreichbar unter:

> **https://desktop-rabg6j8.taila43477.ts.net:10000**

- Funktioniert von jedem Gerät/Netz (Handy mobil, Freunde …), gültiges HTTPS.
- Voraussetzung: Dieser PC ist an und `start.bat` läuft (Server auf 8137).
- **Achtung:** Das ist **öffentlich im Internet, ohne Login** – jeder mit der URL
  kann spielen. Für einen Prototyp ok (keine Geheimnisse; Spielstände liegen nur
  lokal im Browser des Spielers).
- Abschalten: `tailscale funnel --https=10000 off`

## Testen

```bash
npm test         # führt alle Logik-Tests headless aus (kein Browser nötig)
```

Vorschauseiten zum Ansehen einzelner Teile (im Browser über den lokalen Server öffnen):
- `tests/einheiten-vorschau.html` – Einheiten
- `tests/figuren-vorschau.html` – Figuren
- `tests/gebaeude-vorschau.html` – Gebäude

**Bedien-Prüfung im echten Browser** (Heerfahrt): Die Seite
`tests/heerfahrt-probe.html?w=390&h=844` mit Python-Playwright in Echtzeit ausführen.
Nicht mit Chrome und `--virtual-time-budget`: Dabei liefert Chrome keine
Animationsbilder, die Prüfung wäre wertlos.

## Geräte-Support (bei JEDER Änderung prüfen)

Skaldenfeld muss auf **allen** Formaten laufen. Checkliste vor „fertig":

- [ ] **Handy hoch** (iPhone/Android): Karte füllt den Bildschirm, Panel als Bottom-Sheet
      (scrollbar, runterziehen schließt), Touch-Ziele groß genug.
- [ ] **Handy quer** & **Tablet** (iPad hoch/quer): Layout bricht nicht, Panel lesbar.
- [ ] **Desktop** (Win/Mac/Linux): Panel als rechte Spalte, Maus **und** Touch bedacht.
- [ ] Kamera-/Layout-Tests grün: `npm test` (deckt 9 Gerätegrößen ab, `tests/kamera.test.js`).
- [ ] Safe-Area/Notch beachtet (`env(safe-area-inset-*)`, `dvh` statt `vh`).
- [ ] Kein Feature nur für einen Formfaktor; Eingabe per Maus **und** Finger möglich.

Hinweis: Pixel/Touch-Gefühl lässt sich nicht headless prüfen – nach UI-Änderungen
kurz real auf iPhone **und** iPad gegentesten.

## Aufbau (Architektur-Regeln aus dem Briefing)

```
src/
  logik/         reine Spiellogik – kennt KEINE Darstellung, voll testbar
    levelkurve.js    Erfahrungskurve
    spielerdaten.js  EIN serialisierbares Spieler-Objekt (Regel 2)
    inventar.js      Stapeln, Hinzufügen, Entfernen
    skills.js        Erfahrung geben + Levelaufstieg
    schmieden.js     datengetriebenes Herstellen
    kampf.js         rundenbasierter Kampf
    wegfindung.js    A*-Pfadsuche auf der Kachelkarte
    gebietskarte.js  Karte aus Gebietszentren erzeugen: Gebiete, Grenzen, Bauplätze
    zoomkamera.js    Zoom und Verschieben der Karte
    wirtschaft.js    Bauen, Ausbauen, Produktion, Nahrung, Bevölkerung, Besetzen
    armee.js         Einheiten, Befehle, Echtzeitkampf, Erobern
    wege.js          gemeinsame Wegfindung (von Siedlern und Einheiten genutzt)
    bewohner.js      sichtbare Siedler, Wild, Bäume – Begleit-Simulation (verändert die Wirtschaft nicht)
    standort.js      Standort-Bonus und Vorschläge für Bauplätze
    vorkommen.js     abbaubare Stein- und Erzbrocken
  darstellung/   Canvas, Bewegung, UI – nutzt nur /logik und /daten
    spiel.js
    gebietskarte.js  zeichnet die Gebietskarte (Heerfahrt)
    heerfahrt.js     Einstieg der Seite heerfahrt.html
    gebaeudegrafik.js  Gebäude-Zeichnungen
    einheitengrafik.js  Einheiten-Zeichnungen
    figurengrafik.js    Figuren (Siedler, Wild, Bäume …) zeichnen
  daten/         JSON: Karte, Ressourcen, Gegenstände, Rezepte, Material, Monster, Skills
    karten/          Missionskarten für Heerfahrten (z. B. espenhain_tal.json)
    gebietsthemen.json  Gebietsthemen (Wald, Steinbruch, …)
    gebaeude.json    Gebäude mit Ausbaustufen
    einheiten.json   Einheiten (Jarl, Krieger, Bogenschütze …) mit Werten
tests/           headless-Tests + Mini-Webserver
referenz/        ursprüngliches Briefing + HTML-Mockups
```

**Regel 1:** Logik weiß nichts über Canvas/Sprites → späterer Wechsel der Grafik
(z. B. auf eine Engine) bleibt möglich.
**Regel 2:** Alle Spielerdaten leben in `SpielerDaten` → später serverfähig für Multiplayer.

## Aktueller Stand (Prototyp)

- Begehbare Kachelkarte (Espenhain) mit A*-Bewegung per Mausklick
- Rohstoffknoten abbauen → Rohstoff + Erfahrung, automatische Wiederholung
- Live-Anzeige: Fähigkeiten mit Level & Fortschrittsbalken, Inventar, Saga-Log
- Rundenbasierter Kampf mit Animation (Stoß, Trefferblitz, HP-Balken)
- Speichern/Laden über den Browser (localStorage)

## Nächste Schritte

Siehe `referenz/spiel-projekt-briefing.md` – u. a. Schmiedefenster-UI, Weltkarte
mit Quest-Bake, Abenteuer/Quests (datengetrieben), weitere Gebiete.
