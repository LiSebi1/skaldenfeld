# Anleitung für Muse: Fehler und Ideen aus Discord an Skaldenfeld melden

Diese Datei wird nicht öffentlich ausgeliefert. Link und Schlüssel sind wie ein Passwort – nirgends posten.
Sebastian gibt dir den Formular-Link oder den Schlüssel (im Admin unter „Features/Bugs → Melden von außen“, Knopf „Anleitung kopieren“).

## Was du tun sollst
- Wenn jemand in Discord einen Fehler oder eine Idee zu Skaldenfeld schreibt: **eine Meldung je Problem** anlegen.
- Kurzer **Titel** (bis 120 Zeichen), **Beschreibung** in eigenen Worten (bis 4000 Zeichen): was passiert, was erwartet wurde, wie man es auslöst.
- **Gemeldet von**: Discord-Name der Person. **Link**: Adresse der Discord-Nachricht (nur `https://…`).
- Gerät/Browser und Spielversion eintragen, wenn bekannt. Nichts erfinden.
- Keine Passwörter, E-Mail-Adressen oder private Daten in die Meldung schreiben.
- Dieselbe Meldung nicht mehrfach schicken (der Server erkennt gleiche Texte/Links innerhalb von 24 Stunden und legt nichts doppelt an).

## Weg 1: Formular (wenn du nur Webseiten ausfüllen kannst)
1. Link öffnen: `https://spiel.skaldenfeld.com/melden?k=<SCHLUESSEL>`
2. Art wählen (Fehler/Bug oder Idee/Feature), Titel, Beschreibung, Gemeldet von, Link zur Discord-Nachricht ausfüllen.
3. „Melden“ drücken. Es erscheint „Danke, angelegt (#…)“ und ein leeres Formular für die nächste Meldung.
4. Erscheint „Dieser Link ist nicht (mehr) gültig“: nicht weiter versuchen, Sebastian um einen neuen Link bitten.

## Weg 2: API (wenn du HTTP-Aufrufe machen kannst)
```
curl -X POST https://spiel.skaldenfeld.com/api/extern/meldung \
  -H "Authorization: Bearer <SCHLUESSEL>" \
  -H "Content-Type: application/json" \
  -d '{"art":"bug","titel":"Schmied bleibt hängen","text":"Der Schmied läuft nicht mehr los, nachdem ich ihn gesperrt habe.","melder":"Frodo#1234","quelle":"Discord","link":"https://discord.com/channels/123/456/789","geraet":"iPhone, Safari 18","version":"0.7.104"}'
```
- `art`: `"bug"` oder `"idee"`. Pflicht sind `art` und `text`; alles andere ist freiwillig.
- Antwort bei Erfolg: `{"ok":true,"id":"a1b2c3d4e5f6"}`. Gab es die Meldung schon: zusätzlich `"doppelt":true`.
- Fehler: `400` Eingabe falsch (Text zu lang, Link nicht https …, Meldung steht im Feld `fehler`), `401` Schlüssel falsch, `403` Melden von außen ist ausgeschaltet,
  `413` zu groß (über 16 KB), `429` zu viele Meldungen (höchstens 60 pro Stunde) – kurz warten. Bei 401/403 nicht erneut versuchen, Sebastian Bescheid geben.

## Wo landet es?
Im Admin unter „Features/Bugs“ mit dem Abzeichen „Discord“, dem Namen des Melders und dem Link zur Discord-Nachricht. Sebastian setzt den Status und legt bei Bedarf ein GitHub-Ticket an.

---

# Tagesstand von Instagram an Skaldenfeld schicken (Social-Status)

Das ist eine **zweite, eigene Schnittstelle** mit einem **eigenen Schlüssel** (nicht der Schlüssel zum Melden von Fehlern und Ideen). Sebastian erzeugt ihn im Admin unter „Kanäle → Einstellungen → Social-Status“. Er wird dort nur ein einziges Mal angezeigt – bitte gleich sicher ablegen. Er ist wie ein Passwort: nirgends posten.

## Was du tun sollst
- **Einmal täglich** den Stand von Instagram schicken: Followerzahl, neue Follower (Name), neue Kommentare (Name, Text, Link zum Beitrag), neue Nachrichten (Name, Text).
- „Neu“ heißt: seit deinem letzten Bericht. Nichts erfinden, nichts weglassen.
- Du darfst einen Tag **korrigieren**: gleiches `datum` noch einmal schicken ersetzt den alten Eintrag.
- Namen und Texte sind Daten fremder Personen: nur schicken, was nötig ist. Sie werden nach **90 Tagen automatisch gelöscht**, nur die Followerzahl bleibt (2 Jahre, für die Kurve).

## Aufruf
```
curl -X POST https://spiel.skaldenfeld.com/api/extern/social-status \
  -H "Authorization: Bearer <SCHLUESSEL>" \
  -H "Content-Type: application/json" \
  -d '{
    "datum": "2026-12-21",
    "kanal": "instagram",
    "follower": 1234,
    "neueFollower": [ { "name": "frodo_beutlin" }, { "name": "sam.gamdschie" } ],
    "kommentare": [
      { "name": "frodo_beutlin", "text": "Das sieht richtig gut aus!", "link": "https://www.instagram.com/p/ABC123xyz/" }
    ],
    "nachrichten": [
      { "name": "sam.gamdschie", "text": "Wann gibt es das Spiel für Android?" }
    ]
  }'
```
- `datum` (Pflicht): `JJJJ-MM-TT`, ein echtes Datum, höchstens 2 Tage in der Zukunft.
- `kanal`: nur `"instagram"` (Standard, darf fehlen).
- `follower` (Pflicht): ganze Zahl von 0 bis 10.000.000.
- `neueFollower`, `kommentare`, `nachrichten`: Listen, dürfen leer sein oder fehlen; höchstens 500 Einträge je Liste.
- `name`: höchstens 80 Zeichen. `text`: höchstens 2.000 Zeichen. `link` (nur bei Kommentaren, freiwillig): muss mit `https://` beginnen und auf `instagram.com` oder `www.instagram.com` zeigen.
- Der ganze Aufruf darf höchstens 256 KB groß sein. Steuerzeichen werden entfernt.

## Antwort und Fehler
- Erfolg: `{"ok":true,"datum":"2026-12-21","kanal":"instagram","ersetzt":false}` – `ersetzt` ist `true`, wenn es den Tag schon gab und er überschrieben wurde.
- `400` Eingabe falsch (der Grund steht auf Deutsch im Feld `fehler`, z. B. „follower muss eine ganze Zahl …“) – korrigieren und noch einmal schicken.
- `401` Schlüssel fehlt oder ist falsch, `403` Social-Status ist ausgeschaltet – **nicht erneut versuchen**, Sebastian Bescheid geben.
- `413` zu groß (über 256 KB), `429` zu viele Anfragen (höchstens 60 pro Stunde, bzw. zu viele falsche Schlüssel) – kurz warten.

## Wo landet es?
Im Admin unter „Kanäle“ im Abschnitt „Instagram-Tagesstand“: eine Zeile mit Followerzahl und Tagesbilanz, aufgeklappt die Kurve der letzten 30 Tage sowie die neuen Follower, Kommentare (mit „Beitrag öffnen“) und Nachrichten.
