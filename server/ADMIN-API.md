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
{ "spieler": 12, "neuDieseWoche": 3, "heuteAktiv": 4, "aktiv7Tage": 9,
  "offen": { "fehler": 2, "idee": 3 },
  "einnahmenMonat": 0, "abosBezahlt": 0, "abosGeschenkt": 1,
  "tage": [ { "tag": "2026-12-05", "aktiv": 2, "einnahmen": 0 }, … 14 Einträge, ältester zuerst ],
  "neueMeldungen": [ …bis zu 5 Meldungen wie unten… ],
  "server": { …wie GET /admin/api/server… } }
```

### Spieler
`GET /admin/api/spieler` →
```json
{ "spieler": [ { "name": "sebastian", "erstellt": "2026-12-01T…Z", "gesperrt": false,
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
`abo` und `umsatz` bleiben `null`/`0`, bis ein Zahlungsanbieter angebunden ist.
`POST /admin/api/spieler/anlegen` `{ "name", "passwort" }` → `200 { ok, name }`; Name schon vergeben → `409`.
`POST /admin/api/spieler/passwort` `{ "name", "passwort" }` → neues Passwort, meldet alle Geräte ab → `200 { ok }`.
`POST /admin/api/spieler/sperren` `{ "name", "gesperrt": true|false }` → gesperrt: keine Anmeldung, alle Geräte abgemeldet → `200 { ok }`.
`POST /admin/api/spieler/abmelden` `{ "name" }` → alle Geräte des Spielers abmelden → `200 { ok }`.
`POST /admin/api/spieler/test` `{ "name", "test": true|false }` → als Testkonto markieren/aufheben → `200 { ok, test }`. Testkonten haben in `GET spieler` das Feld `"test": true`, zählen in `uebersicht` nicht mit (dort `testKonten`: Anzahl) und dürfen später Test-Werkzeuge im Spiel nutzen (`GET /api/ich` → `{ name, test }`).
`POST /admin/api/spieler/schenken` `{ "name", "bis": "2027-03-31", "grund": "Tester" }` → Abo gratis bis einschließlich diesem Tag; `"bis": null` beendet das Geschenk → `200 { ok, geschenkt }`.
Regeln: Name 2–32 Zeichen `a–z 0–9 _ . -`, Passwort mindestens 8 Zeichen.

### Meldungen
`GET /admin/api/meldungen` →
```json
{ "meldungen": [ { "id", "zeit", "zuletzt", "anzahl", "art": "fehler"|"idee", "status": "neu"|"in_arbeit"|"erledigt"|"verworfen",
    "text", "stapel", "name"|null, "version", "seite", "mission", "geraet" } ] }
```
(neueste zuerst). `POST /admin/api/meldungen/status` `{ "id", "status" }` → `200 { ok }`.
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
