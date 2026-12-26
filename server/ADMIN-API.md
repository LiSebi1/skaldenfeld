# Admin-Bereich und Melder – Schnittstelle (Vertrag zwischen Server und Oberfläche)

Alle Antworten sind JSON. **Ändernde** Anfragen (POST) brauchen den Kopf `X-Skaldenfeld: 1` und `Content-Type: application/json`.
Fehler kommen als `{ "fehler": "Text für Menschen" }` mit passendem HTTP-Code (400, 401, 403, 404, 409, 429).

## A) Melder im Spiel (für alle Spieler, angemeldet oder nicht)

`POST /api/meldung`
```json
{ "art": "fehler" | "idee", "text": "…", "version": "0.7.104", "seite": "heerfahrt.html?mission=m7_eis",
  "mission": "m7_eis" | null, "geraet": "iPhone; Safari 18" , "stapel": "Error: …\n at …" }
```
- `text` Pflicht (1–2000 Zeichen); `stapel` höchstens 4000, `geraet`/`seite` höchstens 200 Zeichen. Längeres wird gekürzt.
- Angemeldet → der Kontoname wird vom Server ergänzt (nie vom Spiel mitschicken).
- Antwort `200 { "ok": true, "id": "…" }`. Zu viele Meldungen von derselben Adresse → `429`.
- Gleiche Fehler (gleicher Text, gleiche erste Stapelzeile, gleiche Version, noch offen) werden zusammengefasst (`anzahl` steigt).

### Anhang: „Was ist davor passiert?“ (Wunsch Sebastian 18.12.2026)
Zusätzliche, freiwillige Felder in `POST /api/meldung` (ganzer Körper höchstens 2 MB):
```json
{ "spur": [ { "s": 172.4, "art": "aktion" | "ereignis" | "lage" | "fehler", "text": "Mine in Kupferhang gebaut" } ],
  "lage": { "spielzeit": 1312, "tempo": 1, "vorrat": { "holz": 80 }, "bevoelkerung": 12, "armee": 7, "gebiete": 4 },
  "abbild": { "kodierung": "gzip-base64" | "text", "daten": "…" } }
```
- `spur`: die letzten ca. 3 Minuten, älteste zuerst; `s` = Sekunden **vor** der Meldung (Echtzeit). Höchstens 400 Einträge, `text` höchstens 200 Zeichen.
  `aktion` = was der Spieler getan hat (Knopf, Tipp auf Karte, Befehl), `ereignis` = was im Spiel passiert ist (Meldungen/Toasts),
  `lage` = kurzer Zwischenstand (alle 30 s), `fehler` = JS-Fehler.
- `lage`: Momentaufnahme bei der Meldung, höchstens 4 KB.
- `abbild`: Spielstand der laufenden Mission im Moment der Meldung (derselbe Text, den das Spiel speichert), wenn möglich gzip-komprimiert und Base64. Höchstens 1,5 MB.
- Der Server speichert Spur, Lage und Abbild getrennt von der Meldungsliste. In `GET /admin/api/meldungen` hat jede Meldung `"anhang": { "spur": 37, "abbildKB": 120 } | null`.
- Werden gleiche Fehler zusammengefasst, bleibt der Anhang der ersten Meldung (ist noch keiner da, wird der neue genommen).

`GET /admin/api/meldungen/anhang?id=…` → `{ "spur": [...], "lage": {...} | null, "abbild": { "kodierung", "kb" } | null }`
`GET /admin/api/meldungen/abbild?id=…` → Datei zum Herunterladen (`{ "kodierung", "daten" }`, JSON).

## A2) Konto: Selbst-Registrierung als Alpha-Tester (für alle, ohne Anmeldung)

`POST /api/registrieren` (Kopf `X-Skaldenfeld: 1`, Körper höchstens 8 KB)
```json
{ "name": "Jörg Eisen", "passwort": "mindestens 8 Zeichen", "email": "joerg@example.org", "agb": true, "datenschutz": true, "neuigkeiten": false, "website": "" }
```
- `name` 3–20 Zeichen: Buchstaben (auch Umlaute), Ziffern, Leer-, Binde-, Unterstrich; nicht am Anfang/Ende, nicht doppelt hintereinander; reservierte Namen (admin, skaldenfeld, system …) verboten.
  Eindeutig ohne Rücksicht auf Groß-/Kleinschreibung; als Kontoschlüssel dient die kleingeschriebene Form, die Schreibweise bleibt als `anzeige` erhalten.
- `passwort` 8–200 Zeichen. `email` einfaches Format, höchstens 254 Zeichen, eindeutig (klein gespeichert). `agb` und `datenschutz` müssen beide `true` sein (Boolean; im Spiel ein gemeinsames Häkchen).
  `neuigkeiten` nur bei `true` = Einwilligung zu Alpha-Neuigkeiten per E-Mail (nie vorangekreuzt).
- `website` ist ein Honeypot: gefüllt → `200` wie bei Erfolg (ohne Cookie), es wird aber **kein** Konto angelegt.
- Erfolg: `200 { name, anzeige, alpha: true }` + Sitzungs-Cookie wie bei `/api/anmelden` (sofort angemeldet).
  Gespeichert wird wie bei jedem Konto (scrypt-Hash) plus `email`, `neuigkeiten`, `alpha: true`, `registriert`, `datenschutz` und `agb` (Zeitpunkte der Zustimmung), `agbStand` (z. B. "2026-12"), `herkunft: "registrierung"`.
- Fehler: `{ fehler: "Text für Menschen", feld: "name"|"email"|"passwort"|"agb" }` – `400` ungültig, `409` Name oder E-Mail schon vergeben, `413` zu groß, `429` zu viele.
- Begrenzung: höchstens 5 erfolgreiche Registrierungen je Adresse (`X-Forwarded-For`, erster Eintrag – wie bei der Anmeldung) und Stunde, 100 insgesamt; Fehleingaben höchstens 40 je Adresse und Stunde.
- `GET /api/ich` → `{ name, anzeige, test, alpha }`. Gesperrte Konten können sich nicht anmelden (`401`), bestehende Sitzungen werden ungültig.

## C) Melden von außen (Muse/Discord) – Formular und API mit demselben Schlüssel

Ein geheimer Schlüssel (43 Zeichen, zufällig) steht serverseitig in `extern.json` im Datenordner (nie im Web, nie im Log). Verwaltung im Admin unter
„Features/Bugs → Melden von außen“. Der Vergleich läuft zeitkonstant (SHA-256 + `timingSafeEqual`). Beide Wege sind auf `spiel.skaldenfeld.com` erreichbar
(Caddy leitet alles durch), nicht über den Admin-Host.

Admin (angemeldet; POST mit Kopf `X-Skaldenfeld: 1`):
- `GET /admin/api/extern` → `{ "an": true|false, "schluessel": "…"|null, "erstellt": "ISO"|null }`
- `POST /admin/api/extern/erzeugen` → neuer Schlüssel (der alte ist sofort ungültig), schaltet ein → gleiche Antwort wie oben
- `POST /admin/api/extern/aus` → ausschalten (Schlüssel bleibt gespeichert, geht aber nicht mehr)

**Formular** `GET https://spiel.skaldenfeld.com/melden?k=SCHLUESSEL` – HTML-Seite mit Feldern art (`bug`|`idee`), titel, text (Pflicht), melder, quelle (Standard „Discord“),
link (nur `https://`), geraet, version. Absenden = `POST /melden` (Formular, `application/x-www-form-urlencoded`, Schlüssel als verstecktes Feld `k`), Antwort ist
dieselbe Seite mit „Danke, angelegt (#id)“ und leerem Formular. Ungültiger, fehlender oder abgeschalteter Schlüssel → freundliche Seite „Dieser Link ist nicht (mehr) gültig“ (403), ohne Grund.
Die Seite braucht kein JavaScript, setzt `Content-Security-Policy`, `Referrer-Policy: no-referrer` (der Schlüssel steht in der Adresse), `X-Robots-Tag: noindex`.

**API** `POST https://spiel.skaldenfeld.com/api/extern/meldung` mit Kopf `Authorization: Bearer SCHLUESSEL`, `Content-Type: application/json`:
```json
{ "art": "bug" | "idee", "titel": "kurz (optional, ≤ 120)", "text": "Beschreibung (Pflicht, ≤ 4000)", "melder": "Discord-Name", "quelle": "Discord",
  "link": "https://discord.com/channels/…", "geraet": "iPhone · Safari", "version": "0.7.104" }
```
- Antwort `200 { "ok": true, "id": "…" }`; gleiche Meldung innerhalb von 24 h (gleicher Link oder gleicher Text) → `200 { "ok": true, "id": "<bestehende>", "doppelt": true }`, keine zweite Meldung.
- `400` ungültig (Art, Text fehlt/zu lang, Titel zu lang, Link nicht `https://`, kein JSON), `401` Schlüssel fehlt/falsch, `403` Melden von außen ausgeschaltet (nur bei richtigem Schlüssel),
  `405` nicht POST, `413` Körper über 16 KB, `429` mehr als 60 Meldungen je Stunde (für den Schlüssel) oder mehr als 30 falsche Schlüssel je Stunde und Adresse.
- Eine externe Meldung steht in `GET /admin/api/meldungen` wie die anderen, zusätzlich mit `"titel": "…"|null` und `"extern": { "weg": "api"|"formular", "quelle": "Discord", "melder": "…"|null, "link": "https://…"|null }`;
  `name` ist `null`, `anhang` `null`. Die Oberfläche zeigt ein Abzeichen der Quelle, den Melder, den Link (neuer Tab) und den Filter „Quelle: alle | Spiel | extern“. Text wird überall nur als Text angezeigt.

## C2) Social-Status von Muse (Instagram-Tagesstand) – server/social-status.js

Eigener Schlüssel, getrennt vom Melde-Schlüssel (C) und vom Muse-Link der Social-Pakete; einzeln widerrufbar. Gespeichert wird **nur die SHA-256-Prüfsumme** (`social-status-schluessel.json`, Rechte 0600);
der Klartext steht genau einmal in der Antwort von „erzeugen“. Vergleich zeitkonstant (`timingSafeEqual`). Tageswerte in `social-status.json` (atomar geschrieben).

**Speicherdauer (Datenschutz):** Namen, Kommentare und Nachrichten sind personenbezogen. Die Tageseinträge werden nach **90 Tagen** gelöscht (täglich beim Planer, außerdem bei jedem Schreiben und beim Lesen im Admin).
Nur die Followerzahl je Tag (ohne Namen und Texte) bleibt **2 Jahre** für die Kurve.

Admin (angemeldet; POST mit Kopf `X-Skaldenfeld: 1`):
- `GET /admin/api/social-status` → `{ schluessel: { gesetzt, an, erstellt }, kanaele: { instagram: { tage: [Eintrag, …] (neueste zuerst), kurve: [{ datum, follower }] (30 Tage) } }, tageAufbewahren: 90 }` – nie Schlüssel oder Prüfsumme
- `POST /admin/api/social-status/schluessel` → `{ gesetzt, an, erstellt, schluessel }` (Klartext nur hier, der alte ist sofort ungültig); `POST …/schluessel/aus` → ausschalten

**API** `POST https://spiel.skaldenfeld.com/api/extern/social-status`, Kopf `Authorization: Bearer SCHLUESSEL`, `Content-Type: application/json` (wie bei C):
```json
{ "datum": "2026-12-21", "kanal": "instagram", "follower": 1234, "neueFollower": [ { "name": "…" } ],
  "kommentare": [ { "name": "…", "text": "…", "link": "https://www.instagram.com/p/…" } ], "nachrichten": [ { "name": "…", "text": "…" } ] }
```
- `datum` echtes JJJJ-MM-TT, höchstens 2 Tage in der Zukunft (und höchstens 2 Jahre alt); `kanal` `instagram` (Standard) oder `youtube`; `follower` ganze Zahl 0 bis 10 Mio.; Listen höchstens 500 Einträge;
  `name` ≤ 80, `text` ≤ 2000 Zeichen; `link` (nur Kommentare, freiwillig) nur `https://` auf `instagram.com`/`www.instagram.com` (Instagram) bzw. `youtube.com`/`www.youtube.com`/`m.youtube.com`/`youtu.be` (YouTube); Körper ≤ 256 KB; Steuerzeichen werden entfernt.
- **YouTube:** `follower` = Abonnenten (Alias `abonnenten`); freiwillig `aufrufe` (ganze Zahl 0 bis 100 Mrd.) und `videos` (0 bis 100.000); sie landen in Tageseintrag und Kurve. Bei Instagram werden diese Felder ignoriert. Die Kurve ist je Kanal getrennt.
- Gleiches `datum` + `kanal` noch einmal: der Eintrag wird ersetzt. Antwort `200 { "ok": true, "datum", "kanal", "ersetzt": true|false }`.
- `400` (deutscher Grund in `fehler`), `401` Schlüssel fehlt/falsch, `403` ausgeschaltet, `405` nicht POST, `413` über 256 KB, `429` mehr als 60 Meldungen je Stunde oder mehr als 30 falsche Schlüssel je Stunde und Adresse.

## B) Admin-Bereich (nur über admin.skaldenfeld.com; Oberfläche unter `/admin/`)

Anmeldung mit Passwort **und** 6-stelligem Code aus Google Authenticator. Sitzung über das Cookie `skaldenfeld_admin` (12 h).

### Anmelden
`POST /admin/api/anmelden` `{ "name", "passwort", "code"? }`
- Passwort falsch → `401 { fehler }`
- Passwort richtig, Zwei-Faktor **noch nicht eingerichtet** → `200 { "einrichten": true, "geheimnis": "BASE32…", "otpauth": "otpauth://totp/Skaldenfeld%20Admin:name?secret=…&issuer=Skaldenfeld%20Admin" }`
  → Oberfläche zeigt (vorerst ohne QR-Code) das Geheimnis groß in 4er-Gruppen zum Abtippen in Google Authenticator („Einrichtungsschlüssel eingeben“, Kontoname „Skaldenfeld Admin“, zeitbasiert), einen Link „In Google Authenticator öffnen“ (`href` = `otpauth`, für Handys) und ein Feld für den ersten 6-stelligen Code → `POST /admin/api/einrichten`.
- Passwort richtig, Code fehlt → `401 { fehler, "codeNoetig": true }`; Code falsch → `401 { fehler, "codeNoetig": true }`
- alles richtig → `200 { "name" }` und Cookie.

`POST /admin/api/einrichten` `{ "name", "passwort", "code" }` → erster Code zum Geheimnis aus `anmelden` richtig: `200 { "name" }` + Cookie; sonst `401 { fehler }`.

`POST /admin/api/abmelden` → `200 { ok: true }`.  `GET /admin/api/ich` → `200 { name }` oder `401`.

### Übersicht (Dashboard)
`GET /admin/api/uebersicht` →
```json
{ "spieler": 12, "neuDieseWoche": 3, "alphaGesamt": 5, "neueAlpha7Tage": 3, "heuteAktiv": 4, "aktiv7Tage": 9,
  "offen": { "fehler": 2, "idee": 3 },
  "einnahmenMonat": 0, "abosBezahlt": 0, "abosGeschenkt": 1,
  "tage": [ { "tag": "2026-12-05", "aktiv": 2, "einnahmen": 0 }, … 14 Einträge, ältester zuerst ],
  "neueMeldungen": [ …bis zu 5 Meldungen wie unten… ],
  "server": { …wie GET /admin/api/server… } }
```

### Spieler
`GET /admin/api/spieler` →
```json
{ "spieler": [ { "name": "sebastian", "anzeige": "Sebastian", "erstellt": "2026-12-01T…Z", "gesperrt": false,
    "alpha": false, "registriert": null, "email": null, "neuigkeiten": false, "herkunft": null,
    "zuletztAktiv": 1797500000000 | null, "geraet": "…" | null, "angemeldeteGeraete": 2,
    "fortschritt": { "geschafft": 6, "sterne": 17, "clanRuhm": 1272, "letzteMission": "m6_nebelfjord" | null },
    "standKB": 183,
    "geschenkt": { "bis": "2027-03-31", "grund": "Tester" } | null,
    "abo": null,
    "umsatz": 0,
    "nutzung": { "iPhone": 38, "iPad": 61, "Windows": 142 } } ],
  "missionen": 10 }
```
Gerätearten in `nutzung`: `iPhone`, `iPad`, `Android-Handy`, `Android-Tablet`, `Windows`, `Mac`, `Linux`, `Sonstiges` (Anzahl Spielsitzungen; eine neue Sitzung zählt, wenn das Spiel nach mehr als 30 min Pause wieder geöffnet wird).
`fortschritt.missionen`: `{ "m1_ankunft": { "sterne": 3, "ruhm": 140 }, … }` (zusätzlich zu geschafft/sterne/clanRuhm).
Alpha-Tester (Selbst-Registrierung, siehe A2): `alpha: true`, `registriert` (ISO), `email`, `neuigkeiten` (true = Einwilligung), `herkunft: "registrierung"`. Die Oberfläche zeigt ein Abzeichen „Alpha“ mit Datum, den Filter „Alpha-Tester“, im Spieler-Fenster E-Mail und Neuigkeiten-Wunsch.
„Passwort vergessen“ gibt es vorerst nur über den Admin: `POST /admin/api/spieler/passwort` (funktioniert auch bei Namen mit Umlaut/Leerzeichen, E-Mail und Alpha bleiben erhalten).
`abo` und `umsatz` bleiben `null`/`0`, bis ein Zahlungsanbieter angebunden ist.
`POST /admin/api/spieler/anlegen` `{ "name", "passwort" }` → `200 { ok, name }`; Name schon vergeben → `409`.
`POST /admin/api/spieler/passwort` `{ "name", "passwort" }` → neues Passwort, meldet alle Geräte ab → `200 { ok }`.
`POST /admin/api/spieler/sperren` `{ "name", "gesperrt": true|false }` → gesperrt: keine Anmeldung, alle Geräte abgemeldet → `200 { ok }`.
`POST /admin/api/spieler/abmelden` `{ "name" }` → alle Geräte des Spielers abmelden → `200 { ok }`.
`POST /admin/api/spieler/test` `{ "name", "test": true|false }` → als Testkonto markieren/aufheben → `200 { ok, test }`. Testkonten haben in `GET spieler` das Feld `"test": true`, zählen in `uebersicht` nicht mit (dort `testKonten`: Anzahl) und dürfen später Test-Werkzeuge im Spiel nutzen (`GET /api/ich` → `{ name, test }`).
`POST /admin/api/spieler/schenken` `{ "name", "bis": "2027-03-31", "grund": "Tester" }` → Abo gratis bis einschließlich diesem Tag; `"bis": null` beendet das Geschenk → `200 { ok, geschenkt }`.
Regeln für vom Admin angelegte Konten: Name 2–32 Zeichen `a–z 0–9 _ . -`, Passwort mindestens 8 Zeichen (Selbst-Registrierung: siehe A2).

### Meldungen
`GET /admin/api/meldungen` →
```json
{ "meldungen": [ { "id", "zeit", "zuletzt", "anzahl", "art": "fehler"|"idee", "status": "neu"|"in_arbeit"|"erledigt"|"verworfen",
    "text", "stapel", "name"|null, "version", "seite", "mission", "geraet",
    "kommentare": [ { "zeit", "von", "text" } ] } ] }
```
(neueste zuerst). `POST /admin/api/meldungen/status` `{ "id", "status" }` → `200 { ok }`.
`POST /admin/api/meldungen/kommentar` `{ "id", "text" }` → `200 { ok, kommentar: { zeit, von, text } }` (von = angemeldeter Admin; Text getrimmt, max. 2000 Zeichen, höchstens 50 Kommentare je Meldung, älteste fallen weg; leer → 400, unbekannte id → 404).
**Ohne Admin-Anmeldung, nur auf dem Server** (tägliche Ticket-Prüfung): `sudo -u skaldenfeld SKALDENFELD_DATEN=/var/lib/skaldenfeld/kontodaten node /opt/skaldenfeld/server/meldung-werkzeug.js kommentar|status|zeigen …` – siehe Kopf von `server/meldung-werkzeug.js`. Immer als Benutzer `skaldenfeld`, sonst gehört `meldungen.json` danach root. Tests: `tests/meldungen-kommentar.test.js`.
**Automatisches Löschen (Datenschutz, 12 Monate):** Setzt man den Status auf `erledigt` oder `verworfen`, merkt der Server die Zeit in `"statusZeit"` (ISO); jeder andere Status entfernt sie. `meldungenAufraeumen()` (server/admin.js) löscht Meldungen samt Anhang (`meldungen-anhang/<id>.json`), deren `statusZeit` mehr als 365 Tage zurückliegt. Es läuft beim Start des Servers und danach einmal täglich (`meldungenAufraeumenPlanen`, Zeitgeber mit `unref`). Fertige Meldungen ohne `statusZeit` (aus der Zeit davor) bekommen sie beim ersten Lauf auf „jetzt“ – es wird nie sofort gelöscht. Offene Meldungen (`neu`, `in_arbeit`) bleiben immer. Tests: `tests/meldungen-loeschen.test.js`.
„Als GitHub-Ticket“: die Oberfläche öffnet `https://github.com/LiSebi1/skaldenfeld/issues/new?title=…&body=…` (vorausgefüllt, kein Token nötig).

### Server
`GET /admin/api/server` →
```json
{ "version": "0.7.104", "commit": "abc1234", "commitText": "…", "commitZeit": "…",
  "laeuftSeit": 1797500000000, "platte": { "gesamtGB": 78, "freiGB": 70 },
  "sicherungen": [ { "datei": "konten-2026-12-18_0130.tar.gz", "zeit": "…", "kb": 28 } ],
  "aktualisierungen": [ { "zeit": "…", "von": "abc", "nach": "def", "text": "…" } ] }
```
Felder, die es lokal (am PC) nicht gibt, sind leere Listen bzw. `null`.

### Rechnungen
`GET /admin/api/rechnungen` → `{ "rechnungen": [] }` (bis ein Zahlungsanbieter angebunden ist, immer leer; Felder später: nr, zeit, spieler, produkt, betrag, status, zahlart).
Die Oberfläche zeigt dann „Noch keine Rechnungen“, die Kacheln mit 0 und geschenkte Abos aus der Spielerliste.


### Testläufe (Mitschauen, Zuschau-Bot Etappe 2)
Läufe leben nur im Arbeitsspeicher des Servers (`server/lauf.js`) und enden 30 Minuten nach dem letzten Lebenszeichen des Spielenden; beendete Läufe bleiben 2 Stunden in der Liste (ihr Spielstand-Text nur 10 Minuten).

`GET /admin/api/laeufe` (nur angemeldet) →
```json
{ "laeufe": [ { "code": "QF62NV", "mission": "m1_ankunft", "konto": "tester" | null, "beginn": 1797619900000,
    "letzterStand": 1797619930000 | null, "kontakt": 1797619930000, "spielzeit": 106.5 | null, "tempo": 4 | null, "absicht": "Getreidefarm bauen",
    "stand": 7, "standKB": 120, "zuschauer": 2, "geraete": { "iPhone": 1, "iPad": 1 }, "zuschauerGesamt": 3,
    "abweichung": { "n": 12, "maxSpielzeit": 9.6, "maxEinheiten": 0, "maxGebaeude": 1, "mittelSpielzeit": 2.4 } | null,
    "ende": null | { "zeit": 1797620000000, "grund": "Mission beendet (Sieg)" } } ] }
```
(neueste zuerst). `zuschauer` = Geräte, die in den letzten 15 s abgefragt haben. `abweichung` = Prüfwert der Zuschauer: Spielzeit in Sekunden
(Betrag), Zahl der Einheiten und Gebäude, um die das eigene Spiel eines Zuschauers vor dem Übernehmen eines Schnappschusses vom Leiter abwich.
Es gibt keine ändernden Admin-Routen (reine Übersicht). „👀 Zuschauen“ öffnet `<Spielseite>/?zuschauen=<code>`.

Routen für das Spiel (kein Admin; Anlegen nur Testkonto bzw. Testserver, Ändern mit Kopf `X-Skaldenfeld: 1`, Schreiben mit `X-Lauf-Schluessel`):
- `POST /api/lauf` `{ mission }` → `{ code, schreibschluessel }` (Code: 6 Zeichen ohne 0/O/1/I)
- `PUT /api/lauf/<code>/stand` `{ spielzeit, stand, kamera:{x,y,zoom,rel}, tempo, absicht, bot:{an,stil} }` → `{ nr, zuschauer }` (Stand höchstens 3 MB, sonst 413)
- `POST /api/lauf/<code>/ereignis` `{ ereignisse: [ { art: zeiger|klick|absicht|tempo|kamera|bot, … } ] }` (letzte 200 bleiben)
- `POST /api/lauf/<code>/ende` `{ grund? }` oder `DELETE /api/lauf/<code>`
- `GET /api/lauf/<code>?seit=<ereignisNr>&stand=<standNr>&geraet=<Kennung>&art=<Geräteart>` (nur Code nötig) → Schnappschuss nur wenn neuer, Ereignisse seit `seit`
- `POST /api/lauf/<code>/diagnose` `{ geraet, art, dSpielzeit, dEinheiten, dGebaeude }`


### Postfach (kontakt@skaldenfeld.com, Etappe 2: Einstellungen + Verbindungstest)
Kern ohne Bibliotheken: `server/mail/smtp.js` (Versand über TLS 465), `server/mail/imap.js` (Abruf/Ordner/Verschieben über TLS 993), `server/mail/mime.js` (eingehende Mails lesen, Unzustellbar/Spam erkennen). Tests: `tests/mail-*.test.js`, `tests/postfach-einstellungen.test.js`.
Ablage im Datenordner: `mail.json` (Einstellungen, nie das Passwort) und `mail-passwort.json` (nur das Passwort, Rechte 600, liest nur der Server selbst).
- `GET /admin/api/postfach/einstellungen` → `{ benutzer, imapHost, imapPort, smtpHost, smtpPort, von, schalter, geaendert, geaendertVon, passwortGesetzt }` – das Passwort kommt nie zurück.
- `POST /admin/api/postfach/einstellungen` `{ … }` → nur bekannte Felder, geprüft (Hostname-Zeichen, Port 1–65535, E-Mail-Form); Fehler → 400, nichts gespeichert.
- `POST /admin/api/postfach/passwort` `{ passwort }` → `{ ok, passwortGesetzt }` (1–200 Zeichen; leer = löschen).
- `POST /admin/api/postfach/test` → IMAP (LOGIN, CAPABILITY, LIST, INBOX) und SMTP (Anmeldung, **keine** Mail) → `{ imap: { ok, faehigkeiten, move, uidplus, ordner: [{ name, trenner, flags }], inbox: { anzahl, uidNext, uidValidity }, fehler? }, smtp: { ok, verfahren, fehler? }, dauerMs }`. Je Teil 15 s, höchstens 1 Test gleichzeitig und 10 je 10 min (sonst 429); ohne Passwort 400. Das Passwort wird aus Fehlertexten entfernt.

### Discord: tägliche Zusammenfassung der Neuigkeiten (`server/discord.js`)
Der Server postet jeden Tag um 18:00 (Europe/Vienna, Uhrzeit einstellbar) alles aus `src/daten/neuigkeiten.json`, was seit der zuletzt gepostet Version (`letzteVersion`, semver) dazukam; noch nie gepostet = letzte 24 h. Nichts Neues = kein Post. War der Server um 18:00 aus, wird am selben Abend nachgeholt. Fehler: `letzterFehler`, höchstens 4 Versuche (1 + 3) je Tag. Planer: `discordPlanen` in `tests/statischer-server.js` (jede Minute, `unref`).
Ablage im Datenordner: `discord.json` (`an`, `uhrzeit`, `kanal`, `letzteVersion`, `letzterTag`, `letzterPost { zeit, versionen }`, `letzterFehler { zeit, text }`, `versuche { tag, n }`) und `discord-webhook.json` (nur die Adresse, Rechte 600, nie über die Schnittstelle oder in Fehlertexten). Erlaubt: `https://[ptb.|canary.]discord.com|discordapp.com/api/webhooks/<Zahl>/<Token>`.
Aufbau des Posts: **Mit Tageskarte** `web/bilder/neu/tag-JJJJ-MM-TT.jpg|png` (Wiener Datum des Post-Tags): Textzeile `content` („📜 **Neu im Tal** – N Neuerungen seit gestern · ▶ …“), Karte als erster Anhang ohne Embed, dazu bis zu 2 Bilder aus `bilder` (höchstens 3 Anhänge). **Ohne Karte**: ein Embed je Tag (Version, ✨ Neu / 🔧 Verbessert / 🐞 Behoben, Kürzung auf Discord-Grenzen) und bis zu 4 Bilder aus den `bilder`-Feldern. Bilder: Pfad ab Projektordner, nur unter `web/`, kein `..`, jpg/jpeg/png/webp/gif, ≤ 8 MB; fehlende Dateien werden übersprungen. `allowed_mentions: { parse: [] }` immer.
- `GET /admin/api/discord` → `{ an, uhrzeit, kanal, letzteVersion, letzterTag, letzterPost, letzterFehler, webhookGesetzt, vorschau: { anzahl, versionen, karte: { tag, da, name }, content, embeds, bilder, bilderFehlen } }` – nie die Adresse.
- `GET /admin/api/discord/karte?tag=JJJJ-MM-TT` → das Bild der Tageskarte (nur `tag-…`-Dateien aus `web/bilder/neu/`), sonst 404.
- `POST /admin/api/discord/einstellungen` `{ an?, uhrzeit?, kanal? }` (Uhrzeit HH:MM, sonst 400) → wie GET.
- `POST /admin/api/discord/webhook` `{ url }` (ungültig → 400; leer = löschen) → `{ ok, webhookGesetzt }`.
- `POST /admin/api/discord/test` → Testnachricht; höchstens 5 je 10 min (429); ohne Webhook 400; Sendefehler 502 `{ fehler, retryAfter }`.
- `POST /admin/api/discord/jetzt` → postet sofort, setzt `letzteVersion`, aber **nicht** `letzterTag` (18:00 läuft trotzdem) → `{ ok, gepostet, versionen, …Ansicht }`.
Tests: `tests/discord.test.js` (echtes `senden` nur gegen einen lokalen http-Server; Admin über eingespeistes `opts.discordSende`).

### Statistik-Website (eigene Besucher-Statistik, `server/statistik.js`)
Ohne Cookies, ohne Daten an Dritte. Der Server speichert nur **Tages-Zusammenfassungen** in `<Datenordner>/statistik/JJJJ-MM-TT.json` (Zähler je Seite, Quelle, Kampagne, Gerät, Land, Stunde, Trichterschritt); keine IP, kein User-Agent, keine Besucher-Kennungen. Besucher werden mit `sha256(Tagessalz + IP + User-Agent)` (gekürzt) je Tag einmal gezählt; Salz und Kennungen liegen nur im Arbeitsspeicher und wechseln um Mitternacht (Europe/Vienna). Tagesdateien werden nach 25 Monaten gelöscht (beim Start und täglich).

`GET /admin/api/statistik?tage=1|7|30|90&bereich=website|spiel|beides` (nur angemeldet; Kurzformen `web`/`spiel`/`beides` gehen auch; ungültige Werte → 7 bzw. beides) →
```json
{ "stand": 1797620000000, "heute": "2026-12-18", "stunde": 15, "tage": 7, "bereich": "beides",
  "live": { "web": 3, "spiel": 2 },
  "von": "2026-12-12", "bis": "2026-12-18", "vorVon": "2026-12-05", "vorBis": "2026-12-11", "vorName": "Vorzeitraum", "leer": false,
  "aktuell": { "besucher": 812, "aufrufe": 1900, "klicks": 160, "reg": 41, "webBesucher": 700, "echt": 60, "klicksEcht": 40 },
  "vor":     { "besucher": 640, "aufrufe": 1500, "klicks": 120, "reg": 22, "webBesucher": 0, "echt": 0, "klicksEcht": 0 },
  "echt": { "besucher": 60, "basisSeiten": 75, "tiefe": { "25": 50, "50": 30, "75": 20, "100": 10 }, "dauer": { "u10": 5, "u30": 10, "u120": 30, "ue120": 15 }, "klicks": 40,
            "seiten": [ { "name": "/", "n": 50 } ], "geraete": [ { "name": "Windows", "n": 30 } ], "laender": [ { "name": "Österreich", "n": 20 } ],
            "quellen": [ { "name": "direkt", "n": 40 } ], "klicksLaender": [ { "name": "Österreich", "n": 15 } ] },
  "reihe": [ { "tag": "2026-12-12", "besucher": 100, "reg": 5 } ],
  "trichter": { "besucher": 700, "jetzt_spielen": 160, "reg_fenster": 120, "registriert": 41, "mission_start": 30, "mission_sieg": 14 },
  "herkunft": [ { "name": "tiktok", "besucher": 300, "reg": 20 } ],
  "kampagnen": [ { "kampagne": "alpha-start", "quelle": "tiktok", "besucher": 150, "reg": 9 } ],
  "geraete": [ { "name": "iPhone", "n": 400 } ], "laender": [ { "name": "Österreich", "n": 450 } ], "seiten": [ { "name": "/", "n": 900 } ] }
```
- `besucher` = Summe der je Tag eindeutigen Besucher des gewählten Bereichs (`beides` = je Tag über Website und Spiel eindeutig). `aufrufe` = Seitenaufrufe, `klicks` = „Jetzt spielen“-Klicks (nur Website), `reg` = erfolgreiche Registrierungen (immer alle, unabhängig vom Bereich).
- `tage=1`: `reihe` hat je Stunde `{ stunde, besucher, reg }` (0 bis aktuelle Stunde); `vor` = gestern **bis zur gleichen Uhrzeit**. Sonst je Tag `{ tag, besucher, reg }` (fehlende Tage = 0); `vor` = die gleich langen Tage davor.
- `trichter`: Besucher je Tag einmal je Schritt, immer Basis Website (`besucher` = Website-Besucher). Nur die erste Mission (`m1_ankunft`) zählt bei `mission_start`/`mission_sieg`. Schritt `registriert` zählt der Server selbst bei erfolgreichem `POST /api/registrieren`.
- `herkunft.name` ist ein kleingeschriebener Name (`tiktok`, `google`, `direkt`, `andere` oder ein Host); Reihenfolge der Ermittlung: `utm_source` bzw. `von` (von der Landingpage) → fremder Referrer → In-App-Browser (Instagram, Facebook, TikTok, WhatsApp) → `direkt`. `reg` je Quelle kommt aus dem Tab der Registrierung (`quelle`/`kampagne` im Registrierungsaufruf, nicht im Konto gespeichert).
- `laender`: aus der Region der Browser-Sprache (de-AT → Österreich), sonst `andere` – keine IP-Ortung. `seiten.name`: `/`, `/agb.html`, `/datenschutz.html`, `/impressum.html`, `/spiel`, `/sonstige`.
- **Echte Besucher** (nur Website; Bot-Filter des Servers greift vorher): Eine Besucher-Kennung (Tagessalz-Hash, nur im Arbeitsspeicher) ist „echt“, sobald `web/zaehler.js` ein `aktiv` gemeldet hat (mindestens eine Interaktion – scroll, pointermove mit Bewegung, pointerdown, touchstart, keydown, wheel – und ≥ 5 s sichtbar). `aktuell.webBesucher` = Website-Besucher (Bezug für „echt“-Anteil und „Ohne Interaktion“ = webBesucher − echt), `aktuell.echt`/`echt.besucher` = echte Besucher, `klicksEcht`/`echt.klicks` = „Play now“-Klicks echter Besucher (Klick **nach** `aktiv` derselben Kennung, je Kennung und Tag einmal; `echt.klicksLaender` je Land). `echt.seiten/geraete/laender/quellen` = Verteilung nur der echten Besucher (Seiten je Kennung und Seite einmal). `echt.tiefe` = Seitenaufrufe echter Besucher, die mindestens 25/50/75/100 % der Seite gesehen haben (je Kennung, Seite und Schwelle einmal; 100 = innerhalb ~2 % vom Ende); `echt.basisSeiten` = Summe der echten Seitenaufrufe (Bezug für die Tiefe). `echt.dauer` = sichtbare Zeit bis zum Verlassen je Kennung und Seite: `u10` < 10 s, `u30` 10–29 s, `u120` 30–119 s, `ue120` ≥ 120 s. Die Werte gibt es nur je ganzem Tag (kein Stunden-Verlauf; im Vergleich „gestern bis zur gleichen Uhrzeit“ fehlen sie). Bei `bereich=spiel` bleiben sie 0. Tagesdatei (`web`): `echt`, `echtSeiten`, `echtGeraete`, `echtLaender`, `echtQuellen`, `tiefe` (`"25"…"100"`), `dauer` (`u10,u30,u120,ue120`), `klicksEcht`, `klicksLaender`; alte Dateien ohne diese Felder zählen als 0.
- **Eigene Geräte:** `eigene: { besucher, aufrufe, reg, geraete: [ { name, n } ] }` – Geräte des Betreibers (Knopf „Das ist mein Gerät“) und Geräte, auf denen ein Testkonto angemeldet ist. `web/zaehler.js` schickt bei ihnen `eg: 1` mit (Merker `skf-eigenes-geraet` im localStorage, gesetzt über `?meingeraet=1`, aufgehoben über `?meingeraet=0`; reihum Website → Spiel → Admin, weil der Merker je Adresse gilt). Sie zählen in keiner anderen Zahl, auch nicht bei „gerade online“ oder im Trichter; Registrierungen von dort (`eigen: true`) nur in `eigene.reg`. Tagesdatei: `eigene: { web, spiel, alle, reg }`; alte Dateien ohne diesen Block zählen als 0. Nichts wird rückwirkend umgebucht.
- `leer: true`, wenn weder im Zeitraum noch im Vorzeitraum Daten vorliegen („Noch keine Daten für diesen Zeitraum“).
- Die Oberfläche (`admin/statistik.js`) aktualisiert alle 30 s.

Routen für Website und Spiel (kein Admin):
- `POST /api/zaehler` – Körper höchstens 2 KB (sonst 413), je IP höchstens 120 Ereignisse/Minute (sonst 429), Antwort 204. Als `text/plain` mit JSON gesendet (einfache Anfrage ohne CORS-Vorabprüfung): `{ e: seite|jetzt_spielen|reg_fenster|mission_start|mission_sieg|online, o: web|spiel, s: Pfad, q: Quelle, k: Kampagne, ref: Referrer-Host, l: Sprache, b: klein|mittel|gross, tp: Touchpunkte, m: Missions-Id }`. Bots (User-Agent) werden still nicht gezählt. Nur Website (`o: "web"`, sonst 400): `aktiv` (einmal je Seitenaufruf), `tiefe` mit `t` ∈ 25|50|75|100 (sonst 400), `dauer` mit `d` = sichtbare Sekunden 0–3600 (sonst 400). `tiefe`/`dauer` zählen nur für Seiten, auf denen dieselbe Kennung vorher `aktiv` gemeldet hat.
- CORS: nur `https://skaldenfeld.com`, `https://www.skaldenfeld.com` und lokal (`http://localhost|127.0.0.1[:Port]`) bekommen `Access-Control-Allow-Origin` (ohne Credentials); gleiche Origin geht ohne; jeder andere Origin → 403.
- `POST /api/registrieren` darf zusätzlich `quelle` und `kampagne` (Text, höchstens 60 Zeichen) mitbekommen; sie werden nur gezählt.


### Links (🔗 Links, alle wichtigen Adressen an einem Ort; `admin-links.json`)
Nur mit gültiger Admin-Sitzung (`POST` zusätzlich mit `X-Skaldenfeld: 1`); Muse-, Melde- und Spieler-Zugänge erreichen sie nicht. **Keine Passwörter**: nur Adressen, Namen, Benutzername/E-Mail und Notiz (die Passwörter gehören in den Passwort-Manager).
- `GET /admin/api/links` -> `{ version, passwortManager, gruppen: [..], eintraege: [ { id, gruppe, name, url, symbol, benutzer, notiz } ], vorgabe, geaendert, geaendertVon }`. Ist noch nichts gespeichert, kommt die Startbelegung (`vorgabe: true`, `version: 0`); sie wird erst beim ersten Speichern in die Datei geschrieben.
- `POST /admin/api/links` `{ version, passwortManager, eintraege: [..] }` ersetzt die ganze Sammlung (Reihenfolge = Reihenfolge der Liste, Gruppen nach erstem Auftreten). `id` darf fehlen (der Server vergibt sie). `version` muss die zuletzt gelesene sein, sonst `409 { fehler, aktuell }` mit dem aktuellen Stand und es wird nichts geschrieben.
- Grenzen: höchstens 100 Einträge und 20 Gruppen; Name 60, Gruppe 40, Benutzername 100, Notiz 200, Symbol 16, Adresse 500 Zeichen; Körper höchstens 256 KB; höchstens 60 Speichervorgänge je 10 Minuten (`429`).
- Adresse: nur `https:`, `http:`, `mailto:`; kein Leer-, Steuer- oder unsichtbares Zeichen irgendwo (auch nicht davor), keine Zugangsdaten in der Adresse. Passwort-Manager: nur `https:` (leer = entfernen). Fehler `400`.

## Schutz gegen Bots und Spielzeiten (18.12.2026)

### Übersicht (Warnung bei vielen Registrierungen)
`GET /admin/api/uebersicht` liefert zusätzlich `registrierungenStunde` (Selbst-Registrierungen der letzten Stunde, ohne Testkonten),
`neu24h` (Konten der letzten 24 h) und `registrierWarnung`: `null` oder `{ "anzahl": 14, "schwelle": 10, "stunden": 1 }` (nur wenn **mehr als** `schwelle`
Registrierungen in der letzten Stunde; Schwelle einstellbar mit `SKALDENFELD_REG_WARNUNG`, Standard 10). Das Dashboard zeigt dann oben einen Warnhinweis.

### Massensperre
`POST /admin/api/spieler/neue-sperren` Body `{ "namen": ["konto1", …] }` (höchstens 1000) → `{ "ok": true, "gesperrt": 12, "uebersprungen": 3 }`.
Gesperrt werden nur selbst registrierte Konten (`herkunft: "registrierung"`) der letzten 24 Stunden, die nicht Test-Konto, nicht schon gesperrt und nicht gleichnamig
mit einem Admin sind; alle anderen zählen als übersprungen. Gesperrte werden auf allen Geräten abgemeldet. Die Oberfläche (Spieler → „Neu (24 h)“) fragt vorher nach.

### Spielzeiten
`GET /admin/api/spielzeiten?name=<konto>` (404, wenn es das Konto nicht gibt):
```json
{ "name": "anna", "tage": 30, "wochentage": ["Mo","Di","Mi","Do","Fr","Sa","So"],
  "waerme": [[0,0,…24 Zahlen],…7 Zeilen], "waermeMax": 120,
  "tage14": [ { "tag": "2026-12-05", "min": 60 }, … 14 Einträge, ältester zuerst ],
  "summeMin": 1260, "sitzungen": 21, "mittelMin": 60, "tageszeit": "meist abends 19–22 Uhr",
  "letzte": [ { "tag": "2026-12-18", "wt": "Fr", "von": "19:42", "bis": "21:05", "min": 83, "art": "iPad", "b": 1797…, "e": 1797… } ] }
```
`waerme[wochentag][stunde]` = aktive Minuten der letzten 30 Tage (Montag = 0, Stunde 0–23, Zeitzone Europa/Wien inkl. Sommerzeit). `letzte` = höchstens 10 Sitzungen, neueste zuerst
(`min` = aktive Minuten, nicht Ende minus Beginn). Datenquelle: Lebenszeichen (`POST /api/puls`, jede Minute, solange das Spiel sichtbar und angemeldet ist) und Spielstand-Speichern.
Eine Sitzung endet nach 30 min ohne Lebenszeichen; Pausen über 3 min innerhalb einer Sitzung zählen nicht als Spielzeit. Aufbewahrung 90 Tage (`nutzung.json`, Feld `sitz`).

### Spieler-Seite (nicht Admin)
`GET /api/registrieren/raetsel` → signierte Rechenaufgabe `{ token, zufall, bits, teile, ausgestellt, ablauf, minMs }` (gültig 10 min, einmalig, höchstens 120 Abrufe je Adresse und Stunde).
`POST /api/registrieren` verlangt `raetsel: { token, loesung: [Zahl je Teil] }`; Fehler `feld: "raetsel"` mit `grund`: `ungueltig`, `abgelaufen`, `benutzt`, `falsch`, `zu_schnell` (Absenden früher als 3 s nach dem Holen).
Wegwerf-E-Mail-Adressen (`server/wegwerf-domains.txt`) → 400, Feld `email`. `POST /api/anmelden`: 429 mit `warten` (Sekunden) und `Retry-After`, wenn die Adresse (5 Fehlversuche / 15 min) oder der Konto-Name (10 / 15 min → 15 min Pause) gesperrt ist.

## Aufgaben (Dashboard-Kasten „⚙️ Aufgaben“, 19.12.2026)
`GET /admin/api/aufgaben` (nur angemeldete Admins, sonst 401):
```json
{ "aufgaben": [ { "id": "sicherung", "name": "Sicherung", "wer": "server", "plan": "01:30", "status": "ok",
                  "zuletzt": "2026-12-19T00:30:09.000Z", "naechste": "2026-12-20T00:30:00.000Z", "text": "2 MB" }, … 6 Einträge ],
  "verlauf": [ { "zeit": "…", "aufgabe": "ticket-pruefung", "name": "Ticket-Prüfung", "ok": true, "text": "…" }, … höchstens 20, neueste zuerst ],
  "naechste": { "name": "Discord-Post", "zeit": "…" },
  "zusammenfassung": { "ok": true, "anzahl": 5, "aus": 1, "fehler": [ { "id": "…", "name": "…", "text": "…", "seit": "…" } ] } }
```
Reihenfolge/IDs: `aktualisieren` (alle 2 min), `sicherung` (01:30), `discord` (Uhrzeit aus `discord.json`), `meldungen-aufraeumen` (täglich, im Server-Prozess),
`ticket-pruefung` (Claude, täglich 08:12 Wien), `release` (kein Zeitplan; `plan` = „v…“, `zuletzt`/`text` = Commit-Zeit/-Text aus dem Serverstand).
`wer`: `server` oder `claude`. `status`: `ok`, `fehler`, `wartet` (noch nicht dran oder überfällig – kein Fehler), `aus`, `unbekannt` (z. B. „nur am Server“).
`naechste` (oben) = früheste kommende Aufgabe, ohne „Spiel aktualisieren“. Die Antwort enthält nie Pfade, Webhook-Adresse oder Geheimnisse.

**Datenquellen**
- *Spiel aktualisieren*, *Sicherung*: am Linux-Server `systemctl show skaldenfeld-aktualisieren.service|.timer` und `skaldenfeld-sichern.service|.timer`
  (`execFile`, Zeitlimit 3 s, Ergebnis 30 s zwischengespeichert; läuft als Benutzer `skaldenfeld`, `show` braucht keine Rechte). Gelesen werden `Result`, `ExecMainStatus`,
  `ExecMainStartTimestamp`, `ExecMainExitTimestamp`, beim Timer `LastTriggerUSec`, `NextElapseUSecRealtime`, `ActiveState`. Zeiten wie `Sat 2026-12-19 01:30:00 CET`
  (auch deutsch/ohne Zone = Wiener Zeit, CET/CEST/UTC). `Result` ≠ `success` → `fehler` („Exit-Code 2“, „Zeitüberschreitung“ …). Aktualisierung > 20 min her → `wartet` „überfällig“.
  Ohne `systemctl` (Windows/PC, Test) → `unbekannt` „nur am Server“. Sicherung: Größe der letzten aus `sicherungen.json` (Statusordner).
- *Discord-Post*: `discord.json` (aus oder kein Webhook → `aus`; `letzterFehler` → `fehler`; heute nicht gepostet → `wartet`).
- *Meldungen aufräumen*, *Discord-Fehler/-Posts*, *Ticket-Prüfung*, *Release-Meldungen*: Verlauf `aufgaben.json` (`{ "laeufe": [ { "zeit", "aufgabe", "ok", "text" } ] }`, höchstens 200, älteste fallen weg).
  Der Server trägt „Meldungen aufräumen“ bei jedem Lauf und den Discord-Planer bei jedem echten Post/Fehler selbst ein (`aufgabeLauf` in `server/admin.js`).
- *Ticket-Prüfung*: meldet sich selbst (siehe unten). Keine Meldung seit > 26 h → `wartet` „überfällig“; letzte Meldung `fehler` → `fehler`.

**Werkzeug für Claude** (`server/aufgabe-melden.js`, auf dem Server als Benutzer `skaldenfeld`, sonst gehört `aufgaben.json` danach root):
```
sudo -u skaldenfeld SKALDENFELD_DATEN=/var/lib/skaldenfeld/kontodaten node /opt/skaldenfeld/server/aufgabe-melden.js <aufgabe-id> ok|fehler [text|-]
```
Erlaubte IDs: `ticket-pruefung`, `release`. Text höchstens 200 Zeichen (länger wird gekürzt), `-` = Text von der Standardeingabe (Umlaute über SSH).
Ausgabe: eine JSON-Zeile `{ "ok": true, "lauf": {…} }`; unbekannte ID/falsches Ergebnis → `{ "ok": false, "grund": … }` und Exit-Code 1. Tests: `tests/aufgaben.test.js`.

## Rangliste und Wochenpost (Wochen-Rangliste Etappe 2)
Oberfläche: Bereich „🏆 Rangliste“ (eigener Reiter, auch am Handy) mit Wochenplan, Auffälligen und dem dauerhaften Vermerk zur Fälschbarkeit. Logik: `server/rangliste.js` (`ranglisteAdminAnsicht`, `entscheidungSetzen`), Anschluss: `adminHandler(…, { rangliste: { ablage, plan, jetzt? } })` (in `tests/statischer-server.js`). Ohne `rangliste` antworten die Routen 404.
- `GET /admin/api/rangliste` → `{ jetzt, aktuelleWoche, vermerk, wochen: [ { woche, kw, id, titel, art, wertung, karte, zustand: "beendet"|"laeuft"|"geplant", beginn, ende, restMs, bot: { sieg, gesamt }|null, teilnehmer, versuche, auffaellig, top: [ { platz, name, wert, text } ] } ], auffaellige: [ { woche, kw, titel, name, anzeige, wert, wertText, grund, zeit, anzahl, versuche, entscheidung: { aktion, grund, von, zeit }|null, verlauf } ] }` (offene zuerst). `teilnehmer`/`top` zählen nur gültige Ergebnisse (wie die öffentliche Tabelle).
- `POST /admin/api/rangliste/entscheidung` `{ woche, name, aktion: "freigeben"|"sperren"|"zuruecksetzen", grund? }` (Konto = `name` wie in `auffaellige[].name`; Grund bis 200 Zeichen) → `{ ok, entscheidung, …wie GET }`. Fehler: 400 (Woche nicht im Plan, Aktion, Grund), 404 (Konto hat in der Woche nichts eingereicht), 409 (nichts freizugeben / nichts zurückzusetzen).
  - **freigeben**: die bis dahin eingereichten auffälligen Ergebnisse zählen normal (Tabelle, Teilnehmerzahl, Wochenpost); später eingereichte auffällige bleiben „wird geprüft“.
  - **sperren**: das Konto steht für diese Woche nicht in der Rangliste, alle seine Einträge sind verborgen (auch spätere); der Spieler sieht „wird geprüft“.
  - **zuruecksetzen**: hebt die Entscheidung auf. Wer/wann/warum steht in `rangliste/<woche>.json` unter `spieler.<name>.entscheidung` (aktuell) und `.entscheidungen` (Verlauf, höchstens 30).
- Die öffentliche `GET /api/rangliste` berücksichtigt Freigaben und Sperren.

### Discord-Wochenpost (`server/discord.js`: `wochenpostTakt`, `wochenpostPosten`)
Montags zur eingestellten Uhrzeit (Standard 18:00 Wien), nur wenn Discord an ist, ein Webhook da ist und die Vorwoche gültige Teilnehmer hatte, kommt zusätzlich zur Tages-Zusammenfassung eine eigene Nachricht: Top 3 der Vorwoche, Teilnehmerzahl, „Diese Woche: <Titel> – Es zählt: …“, Link. Namen und Titel werden entschärft (`discordEscape`), `allowed_mentions: { parse: [] }`. Einmal je Woche (Merker `wochenpost { woche, zeit, vorwoche }` in `discord.json`), bei Fehlern höchstens 4 Versuche je Woche (`wochenpostVersuche`, `wochenpostFehler`), Protokoll im Aufgaben-Verlauf („Discord-Post“). Planer: `discordPlanen(…, { rangliste: { ablage, plan } })`.
- `GET /admin/api/discord` enthält zusätzlich `wochenpost: { content (Vorschau), keineTeilnehmer, vorwoche, woche, schonDieseWoche, letzter, fehler, naechster: { tag, uhrzeit } }` (null ohne Rangliste).
- `POST /admin/api/discord/wochenpost` → postet jetzt (Vorschau-Inhalt), setzt den Merker dieser Woche (der Montags-Lauf postet dann nicht noch einmal). 400 ohne Webhook, 409 ohne Teilnehmer in der Vorwoche, 502 bei Sendefehler (ohne Webhook-Adresse), sonst `{ ok, gepostet, …Discord-Ansicht }`.
Tests: `tests/rangliste-admin.test.js` (Discord nur über eine eingespeiste Sende-Funktion, keine echte Verbindung).

## Social-Pakete (📣 Kanäle → Social, Zugang für Muse) – server/social.js

Pakete liegen als Ordner `<id>/` mit `paket.json` im Social-Ordner (`SKALDENFELD_SOCIAL`, Standard: Geschwister-Ordner `social` neben dem Datenordner; live `/var/lib/skaldenfeld/social`). Der Server liest nur; kaputte Pakete werden übersprungen (Log + Liste `uebersprungen`). Gepostet-Stand: `social-stand.json` im Datenordner. Muse-Zugang: `social-muse.json` (nur SHA-256 des Schlüssels).

Admin (angemeldet):
- `GET /admin/api/social` -> `{ pakete[], neu, kanaele: ["instagram","youtube","discord"], uebersprungen[], muse: { gesetzt, an, erstellt } }`; je Paket `stand: { tiktok: { zeit, von }, instagram: {...}, youtube: {...}, discord: {...} }`, `kanaele` (die Kanäle, die für dieses Paket zählen: `youtube` nur bei Paketen mit YouTube-Teil, `discord` nur bei Paketen mit Discord-Text, alte Pakete = `["instagram"]`), `status` neu | halb | fertig (nach diesen Kanälen)
- `POST /admin/api/social/gepostet` `{ id, kanal: "tiktok"|"instagram"|"youtube"|"discord", gepostet: true|false }` -> neue Ansicht; `youtube` bei einem Paket ohne YouTube-Teil und `discord` bei einem Paket ohne Discord-Text -> 400
- `POST /admin/api/social/discord` `{ id, nochmals? }` -> sendet das Paket über den hinterlegten Webhook, siehe „Discord-Teil“
- `POST /admin/api/social/schluessel` -> `{ gesetzt, an, erstellt, schluessel, pfad: "/social/?k=…" }` (Link nur in dieser Antwort; alter Schlüssel sofort ungültig); `POST .../schluessel/aus`
- `GET /admin/api/social/datei?id=&name=[&dl=1]` (Range/206), `GET /admin/api/social/zip?id=` (gespeichert ohne Kompression: Clips, Bilder, text-de.txt, text-en.txt; bei YouTube-Teil zusätzlich youtube-de.txt, youtube-en.txt und das Titelbild, bei Discord-Text discord.txt)

**Anlass** (`anlass` in `paket.json`): `release` (Neuigkeiten-Eintrag), `rangliste` (Wochen-Herausforderung) und `post` (eigener Beitrag, z. B. „Der erste Endgegner: Der Eisriese“). Alles andere lehnt die Prüfung ab, das ganze Paket wird dann übersprungen. Admin und Muse zeigen `post` als „Beitrag“ (statt „Release v…“ / „Rangliste“). Beiträge entstehen am PC mit `python werkzeuge/social/paket.py post <kennung> [--musik] [--sprache de|en]`; die Beschreibung (Texte DE/EN, YouTube-Teil, Dateiliste, Erzeuger-Skript) liegt in `werkzeuge/social/beitraege/<kennung>.json`. Ein Beitrag hat immer einen YouTube-Teil (Instagram + YouTube zählen). Mit `--musik` liegt die Titelmelodie leise unter dem Clip (AAC, Ein-/Ausblenden, Spitze höchstens 0,95), sonst ist er stumm.

**YouTube-Teil in `paket.json`** (freiwillig, Release-Pakete und Beiträge; Feld `youtube`, streng geprüft, sonst wird das ganze Paket übersprungen):
```json
"youtube": { "datei": "clip-2.mp4",
  "titel": { "de": "… #Shorts", "en": "… #Shorts" },
  "beschreibung": { "de": "…", "en": "…" },
  "tags": ["Skaldenfeld", "Indie Game"],
  "kommentar": { "de": "…", "en": "…" } }
```
- `datei` = ein Clip aus `dateien` (nicht doppelt gespeichert) mit `dauer_s` ≤ 60 und `breite`/`hoehe` = 1080/1920. `titel.*` ≤ 100 Zeichen, einzeilig, enthält `#Shorts`. `beschreibung.*` ≤ 4000 Zeichen. `tags` 1 bis 15 Einträge, je ≤ 30 Zeichen (ohne `#`, Komma, Zeilenumbruch), zusammen ≤ 400, keine Doppelten und **keine Namen anderer Spiele** (Liste `FREMDE_SPIELE` in `server/social.js`). `kommentar` freiwillig, je Sprache ≤ 500 Zeichen.
- **Normales Video statt Short:** `"art": "video"` (fehlt = Short). Dann gilt: `breite`/`hoehe` = 1920/1080, `dauer_s` ≤ 600, Titel **ohne** `#Shorts`; freiwillig `"vorschaubild"` = ein Bild (`art: "bild"`) aus `dateien`. Für so ein Paket zählt nur der Kanal YouTube (`kanaele: ["youtube"]`), mit Discord-Text auch Discord.
- **Titelbild** (freiwillig, für Short und Video): `"titelbild": "titelbild-1.jpg"` = eine Datei aus `dateien` mit der eigenen Art `"art": "titelbild"`, JPG, höchstens 2 MB, `breite`/`hoehe` angegeben. Short: 9:16, mindestens 1080×1920. Video: 16:9, mindestens 1280×720. Steht eine Titelbild-Datei in `dateien`, muss der YouTube-Teil sie nennen. Admin und Muse zeigen es beim YouTube-Teil mit Download (bei Shorts mit dem Hinweis, dass Hochladen nur geht, wenn YouTube es für den Kanal anbietet). Es zählt nirgends als Bild: weder für Instagram noch für Discord. Ist auch `vorschaubild` gesetzt, wird das Titelbild angeboten.
- Die Antwort enthält das normalisierte Feld `youtube` nur, wenn das Paket es hat.

**Discord-Teil in `paket.json`** (freiwillig; Feld `discord`, streng geprüft, sonst wird das ganze Paket übersprungen; Pakete ohne das Feld bleiben gültig und haben keinen Discord-Kanal):
```json
"discord": { "de": "**Zwei Endgegner** … <https://spiel.skaldenfeld.com>", "en": "**Two bosses** … <https://spiel.skaldenfeld.com>" }
```
- Discord-Schreibweise (`**fett**`, `<Adresse>` = Link ohne Vorschaukasten). Beide Sprachen Pflicht, zusammen mit dem Trenner (`DISCORD_TRENNER`) höchstens 2000 Zeichen. Je Sprache ein Link zum Spiel (`https://spiel.skaldenfeld.com` oder `https://skaldenfeld.com`), keine Hashtags, keine Erwähnungen (`@everyone`, `@here`, `<@…>`, `<#…>`).
- Antwort je Paket: `discord: { de, en, text }` (`text` = genau die Nachricht, die gesendet wird). Nur im Admin zusätzlich `discordVorschau: { bilder: [Name], clip: Name|null, weggelassen: [{ name, art, groesse, grund }], grenze }`.
- **Dateien:** höchstens 4 Bilder (Art `bild`) und ein Clip. Grenze je Datei: `WEBHOOK_DATEI_MAX` in `server/discord.js` = 20 MiB (Discord-Doku, Stand 3. September 2026; Server mit Boost dürfen mehr). Ein größerer Clip geht nicht mit, die Vorschau nennt ihn. Genommen wird der erste Clip, der passt: Ein Paket kann deshalb eine kleinere Fassung als weiteren Clip mitbringen.
- **Senden** `POST /admin/api/social/discord` `{ id, nochmals?: true }` – nur angemeldete Admins, nur auf Knopfdruck, kein Zeitplan. `allowed_mentions: { parse: [] }`, Zeitlimit 50 s. Erfolg: Haken `discord` gesetzt, Eintrag im Discord-Verlauf (`{ zeit, art: "social", ok, paket, titel, von, text, dateien, nochmals? }`) und im Aufgaben-Verlauf, Antwort `{ ok, dateien, …Social-Ansicht }`. 400 ohne Webhook, ohne Discord-Text oder bei falschen Angaben, 404 unbekanntes Paket, **409** schon gepostet (auch bei Haken von Hand), außer mit `nochmals: true`, 429 solange ein anderer Versand läuft, 502 `{ fehler, retryAfter? }` bei Sendefehler (kein Haken, Verlauf mit Zahl der Versuche; nie mit Webhook-Adresse). Kam von Discord keine Antwort (Zeitlimit, Abbruch), bittet der Fehlertext, zuerst in Discord nachzusehen.
- Muse sieht den Text zum Kopieren und kann `discord` abhaken, aber nicht senden.

Tests: `tests/social-discord.test.js` (nur über eine eingespeiste Sende-Funktion, keine echte Verbindung).

Muse (öffentlich, nur mit `?k=<Schlüssel>`, sonst 404; 20 Fehlversuche je Adresse und Stunde -> 429): Seite `/social/`, `GET /api/social`, `/api/social/datei`, `/api/social/zip`, `POST /api/social/gepostet` (Kopf `X-Skaldenfeld: 1`, von = „Muse“).

## Lokale KI (`server/ki-status.js`)
- `POST /api/extern/ki-status` mit `Authorization: Bearer <Schlüssel>`: `{ rechner: [{ id, zustand, modell, gruppen: [{ name, karten }] }], auftraege: [{ id, titel, rechner, start, fertig, ergebnis, verlauf: [{ art, text }] }] }`. Höchstens 128 KB und 60 Meldungen je Minute, je Rechner nur ein laufender Auftrag.
- `GET /admin/api/lokale-ki` (angemeldet): letzter Stand, laufende Aufträge, letzte 20 Aufträge, Zahlen für heute, Minuten je Stunde.
- Schlüssel: `ki-status-schluessel.json` im Datenordner `{ hash, an, erstellt }`, nur SHA-256. Abschalten: `an` auf `false`.
