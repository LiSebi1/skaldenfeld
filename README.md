# Skaldenfeld – Glut unter dem Frost

Ein nordisches **Aufbau- und Eroberungsspiel** (im Stil von Stronghold und Northgard):
Siedlung bauen, Gebiete erobern, Rohstoffe zu Ausrüstung schmieden, den Rabenclan und
den Frost zurückschlagen. Gespielt wird die Kampagne „Glut unter dem Frost“ – die erste
**Heerfahrt „Espenhain“** mit 5 Missionen – oder ein freies Spiel.

Das frühere Rollenspiel (Einzelcharakter, Skills, rundenbasierter Kampf) liegt archiviert in
`_altes Skaldenfeld.zip` (nur lokal, lauffähiger Gesamtstand v0.6.2; außerdem Git-Tag `v0.6.2`).

**Technik:** Web-nativ (HTML + Canvas + ES-Module, kein Build-Tool, keine Abhängigkeiten).
Läuft in jedem Browser – Desktop, Handy, Tablet – und lässt sich als **Web-App** auf den
Startbildschirm legen. Daten sind JSON-getrieben, Logik und Darstellung strikt getrennt.

## Starten

```bash
npm start        # startet einen lokalen Server auf http://localhost:8137
```

Am einfachsten: **`start.bat` doppelklicken** – startet den Server und stellt den externen
Zugriff sicher. Fenster offen lassen = Spiel läuft.

- lokal: `http://localhost:8137` (Startseite = Spiel; die Seite heißt `heerfahrt.html`, in der Adresse steht sie nicht)
- extern: `https://desktop-rabg6j8.taila43477.ts.net:10000/`

Seiten-Adressen:
- `/` (Datei `heerfahrt.html`) – **Kampagnenkarte** (Startseite: Missionen, Sterne, Clan-Ruhm)
- `/?mission=m1_ankunft` – eine Mission (Film → Einsatzbesprechung → Spiel)
- `/?karte=espenhain_tal` – **freies Spiel** auf einer Karte (auch `frostpass`, `gluttal`)

Direkt per Doppelklick geöffnet funktioniert es **nicht** (der Browser lädt die JSON-Daten
dann nicht) – daher der Mini-Server.

## Als App (Startbildschirm)

Auf Handy/Tablet erscheint auf der Startseite eine Einladung „Skaldenfeld als App“
(iPhone/iPad: Safari → Teilen → „Zum Home-Bildschirm“; Android: „Installieren“), jederzeit
auch über 📲 oben. Logo/Symbole: `icons/`, Manifest: `manifest.webmanifest`, Service Worker
(ohne Zwischenspeicher): `sw.js`.

## Konto: auf jedem Gerät weiterspielen

Mit einem Konto ist der Spielstand (Kampagne, Missionen, freies Spiel) auf Handy, Tablet und PC derselbe.

**Alpha-Tester werden (Selbst-Registrierung):** Auf der echten Spielseite (`skaldenfeld.com`, `spiel.skaldenfeld.com`)
ist ein Konto **Pflicht**. Wer ohne Anmeldung kommt, sieht zuerst das Fenster mit den Reitern „Anmelden“ und
„Alpha-Tester werden“ (Spielername 3–20 Zeichen, E-Mail, Passwort ab 8 Zeichen, Pflicht-Häkchen Datenschutz, freiwilliges
Häkchen „Neuigkeiten“). Nach dem Registrieren spielt man sofort (keine Bestätigungs-Mail). Ein Spielstand ohne Konto
(localStorage) wird ins neue Konto übernommen. Route `POST /api/registrieren` (Honeypot `website`, höchstens 5 je
Adresse und Stunde). Im Admin steht „Alpha“ am Konto, mit E-Mail und Neuigkeiten-Wunsch; Sperren und
Passwort zurücksetzen dort. „Passwort vergessen“: vorerst schreibt der Spieler uns, der Admin setzt es zurück (kein Mailversand).
**Testserver** (alles außer `*.skaldenfeld.com`, z. B. `localhost:8137`): weiter ohne Konto spielbar, damit Browser-Prüfungen
und der Bot laufen; die Kontopflicht dort erzwingt man mit `?konto=pflicht`. Ausnahme überall: Zuschauen (`?zuschauen=CODE`).

1. **Konto anlegen** (von Hand, hier am PC): `Konto anlegen.bat` doppelklicken, Name und Passwort eingeben.
   Das Passwort wird nicht angezeigt und nur als Hash (scrypt) gespeichert. Gleiche Datei = Passwort ändern
   (danach müssen sich alle Geräte neu anmelden). Spieler legen sich jetzt selbst Konten an (siehe oben).
2. Auf jedem Gerät auf der Kampagnenkarte oben rechts **„👤 Anmelden“** – die Anmeldung hält 60 Tage.
3. Gespeichert wird weiter im Browser (geht auch ohne Netz) und zusätzlich auf dem Server: beim Spielen
   spätestens alle 10 s, beim Verlassen der Seite sofort.
4. **Ein aktives Gerät:** Wer das Spiel öffnet oder zu ihm zurückkehrt, ist das aktive Gerät und bekommt den
   neuesten Stand. Ist auf einem anderen Gerät das Spiel noch offen, hält es dort an („Anderes Gerät – Hier
   weiterspielen“), damit es nichts überschreibt.

Ablage: `kontodaten/` (nicht in Git, nicht über das Web abrufbar, aber in der täglichen Datensicherung).
Code: `server/konto.js` (Server), `src/darstellung/konto.js` (Abgleich im Browser).
Der Server liefert nur Spieldateien aus – `kontodaten/`, `server/`, `backup/`, `referenz/`, `.git`,
`_…`, `.bat`/`.zip`/`.md` usw. sind gesperrt.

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
- **Achtung:** Das ist **öffentlich im Internet** – jeder mit der URL kann spielen (auf diesem Testserver auch ohne Konto,
  dann nur lokal im eigenen Browser). Spielstände auf dem Server gibt es nur mit Konto (siehe oben).
- Abschalten: `tailscale funnel --https=10000 off`

## Testen

```bash
npm test         # führt alle Logik-Tests headless aus (kein Browser nötig)
```

Vorschauseiten zum Ansehen einzelner Teile (im Browser über den lokalen Server öffnen):
- `tests/einheiten-vorschau.html` – Einheiten
- `tests/figuren-vorschau.html` – Figuren
- `tests/gebaeude-vorschau.html` – Gebäude (alle Typen und Stufen)

**Bedien-Prüfung im echten Browser:** `tests/heerfahrt-probe.html?w=390&h=844` mit
Python-Playwright in Echtzeit ausführen. Nicht mit Chrome und `--virtual-time-budget`:
Dabei liefert Chrome keine Animationsbilder, die Prüfung wäre wertlos.

## Geräte-Support (bei JEDER Änderung prüfen)

Skaldenfeld muss auf **allen** Formaten laufen. Checkliste vor „fertig":

- [ ] **Handy hoch** (iPhone/Android): Karte füllt den Bildschirm, Panel als Bottom-Sheet, Touch-Ziele groß genug.
- [ ] **Handy quer** & **Tablet** (iPad hoch/quer): Layout bricht nicht, Panel lesbar.
- [ ] **Desktop** (Win/Mac/Linux): Panel als rechte Spalte, Maus **und** Touch bedacht.
- [ ] Safe-Area/Notch beachtet (`env(safe-area-inset-*)`, `dvh` statt `vh`).
- [ ] Kein Feature nur für einen Formfaktor; Eingabe per Maus **und** Finger möglich.

Hinweis: Pixel/Touch-Gefühl lässt sich nicht headless prüfen – nach UI-Änderungen
kurz real auf iPhone **und** iPad gegentesten.

## Aufbau

```
heerfahrt.html   die Spielseite (Kampagne, Missionen, freies Spiel)
werkzeuge/       Entwickler-Werkzeuge (nicht über den Server abrufbar):
  durchspielen.mjs  Spieler-Bot für die Balance-Prüfung – spielt eine Mission rein rechnerisch durch
                    (node werkzeuge/durchspielen.mjs m3_rabenfels --stil normal --json bericht.json)
index.html       Weiterleitung auf heerfahrt.html
src/
  logik/         reine Spiellogik – kennt KEINE Darstellung, voll testbar, deterministisch
    gebietskarte.js  Karte aus Gebietszentren erzeugen: Gebiete, Grenzen, Bauplätze
    zoomkamera.js    Zoom und Verschieben der Karte
    wirtschaft.js    Bauen, Ausbauen, Produktion, Schmelze/Schmiede, Nahrung, Bevölkerung, Winter
    armee.js         Einheiten, Befehle, Echtzeitkampf, Eroberung (30 s), Aufgebot, Grenzfrieden, Jarl-Fähigkeiten
    ki.js            Gegner-KI: Rabenclan (baut, wächst, erobert), Lager der Frostwesen (Eishöhlen …) und Frost-Überfälle
    mission.js       Kampagne, Missionen, Ziele, Ruhm, Sterne, Sieg/Niederlage, Siegel
    wege.js          gemeinsame Wegfindung (Siedler und Einheiten)
    bewohner.js      sichtbare Siedler, Rabenclan-Leute, Wild, Vieh, Bäume – Begleit-Simulation (Anzeige, mit dem Spielstand gesichert)
    standort.js      Standort-Bonus und Vorschläge für Bauplätze
    vorkommen.js     abbaubare Stein- und Erzbrocken
    tonplan.js       Ton-Regeln: welcher Klang wann (Schlag-Takt der Figuren, Ereignisse), Lautstärke nach Zoom/Ort, Musiknoten
  darstellung/   Canvas und Oberfläche – nutzt nur /logik und /daten (+ konto.js: Anmeldung, Abgleich)
    heerfahrt.js     Einstieg der Seite: Spielschleife, Fenster, Meldungen
    gebietskarte.js  zeichnet die Karte (Gebiete, Gebäude, Figuren, Einheiten, Effekte)
    kampagne.js      Kampagnenkarte, Einsatzbesprechung, Abschluss
    film.js          Zwischensequenz (Film) vor jeder Mission
    installieren.js  „Als App“-Einladung
    ton.js           Ton & Musik (Web Audio): Busse, Musik, Umgebung, 🔊-Knopf; startet beim ersten Antippen
    tonstimmen.js    die einzelnen Klänge – alle im Code erzeugt, keine Audiodateien
    treffer.js       Antippen: welches Gebäude liegt unter dem Finger (sichtbarer Umriss, vorderstes gewinnt)
    gebaeudegrafik.js / einheitengrafik.js / figurengrafik.js / erzgrafik.js   Zeichnungen
  daten/         JSON
    kampagne.json    Missionen, Ziele, Freischaltungen, Story, Filme, Ruhm, Fähigkeiten
    karten/          Missionskarten (espenhain_tal, frostpass, gluttal)
    gebietsthemen.json  Gebietsthemen, Böden, Rohstoff-Namen
    gebaeude.json    Gebäude mit Ausbaustufen
    einheiten.json   Einheiten mit Werten, Kampf-Regeln
  version.js     Versionsnummer (muss zu package.json und CHANGELOG.md passen)
server/          Konten & Spielstände (konto.js), Konto anlegen (konto-anlegen.js)
tests/           headless-Tests + Webserver (statischer-server.js) + Vorschauseiten
referenz/        konzept-strategie-umbau.md (Spielkonzept, Etappen, Entscheidungen)
```

**Regel 1:** Logik weiß nichts über Canvas/Sprites → späterer Wechsel der Grafik bleibt möglich.
**Regel 2:** Der ganze Spielstand ist reines JSON (eine Mission = ein Spielstand) → später serverfähig.

## Stand

Siehe `CHANGELOG.md` (jede Version mit Hinzugefügt/Bugs/Getestet) und
`referenz/konzept-strategie-umbau.md` (Etappen). Nächste Etappen: Spieler-Feedback als Tickets,
Server/Kauf/Premium, asynchroner Mehrspieler.
