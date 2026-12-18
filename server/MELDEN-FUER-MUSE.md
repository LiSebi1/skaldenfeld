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
