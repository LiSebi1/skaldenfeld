# Skaldenfeld – Konzept Strategie-Umbau (Stand 11.12.2026)

Neue Richtung: **Aufbau- und Eroberungsspiel im Stil von Stronghold + Northgard**,
nordisches Setting, Kampagne aus **Heerfahrten** (Kriegszügen). Hauptsächlich
Einzelspieler, später asynchroner Mehrspieler. Löst die offene Welt mit
steuerbarem Helden ab.

> Rechtlich: Mechaniken dürfen ähnlich sein, Namen/Grafik/Texte nicht.
> Keine Begriffe aus Northgard/Stronghold übernehmen (siehe Briefing Kap. 9).

---

## 1. Entscheidungen

| Thema | Entscheidung |
|---|---|
| Genre | Stronghold + Northgard: Gebiete erobern, Wirtschaft, Einheiten |
| Welt | **Keine offene Welt** – jede Mission ist eine Karte aus einzelnen Gebieten |
| Gebäude | **Feste Bauplätze** je Gebiet (antippen → bauen) |
| Ansicht | **Eine Karte mit Zoom** (weit = Gebietsübersicht, nah = Gebäude/Einheiten) |
| Kampf | **Echtzeit mit Pause** |
| Held | **Wie Northgard:** Anführer-Einheit „Jarl“, wird ausgewählt und befehligt wie andere Einheiten |
| Setting | **Nordisch**, Kriegszüge heißen „Heerfahrten“, Story „Glut unter dem Frost“ bleibt |
| Grafik | Sehr kompakt: im Code gezeichnet (Canvas), kaum Bilddateien, läuft auf schwachen Geräten |
| Feedback | Spieler melden Fehler/Features/Story-Ideen → Tickets → Sebastian gibt frei → Claude setzt um |
| Mehrspieler | Später, **asynchron**: gespeicherte Spieler-Festungen werden von der KI verteidigt |
| Bezahlung | **Einmalkauf** + **Premium-Abo**; je Heerfahrt Standard- und Erweitert-Variante |
| Premium im MP | **Nur Optik.** Spielvorteile (z. B. schnellere Produktion) nur im Einzelspieler |

---

## 2. Spielaufbau

```
Kampagne „Glut unter dem Frost“
 └─ Heerfahrt (= Akt, z. B. „Espenhain“)       ← Standard / Erweitert (Premium)
     └─ Mission (eine Karte, 6–15 Gebiete)
         └─ Gebiet (Thema, Ressourcen, Bauplätze, Bonus, Eroberungsbedingung)
             └─ Bauplatz → Gebäude → Arbeiter/Einheiten
```

- Jede Mission startet mit **einem eigenen Gebiet**. Rest: neutral, Gegner oder gesperrt.
- Ziel einer Mission: z. B. „Erobere den Erzberg“, „Halte 10 Minuten gegen den Frost“,
  „Schmiede 5 Glutstahlklingen“, „Besiege den Gegner-Jarl“.
- Mission geschafft → **Story geht weiter** + **Freischaltungen** (bleiben dauerhaft):
  neue Ressource, neues Gebäude, neue Einheit, neues Gebietsthema, neue Heerfahrt.

### Gebiet (Daten-Beispiel)

```json
{
  "id": "steinbruch_grauklamm",
  "name": "Grauer Bruch",
  "thema": "steinbruch",
  "ressourcen": { "stein": 400, "eisenerz": 120 },
  "bauplaetze": 4,
  "erlaubt": ["steinmetz", "mine", "wachturm", "lager"],
  "bonus": { "stein_ertrag": 0.2 },
  "eroberung": { "art": "waechter", "gegner": ["hoehlenwicht", "hoehlenwicht"] },
  "nachbarn": ["espenwald", "frostpass"]
}
```

Gebietsthemen (Start): Wald, Weideland, Steinbruch, Erzberg, Fischküste,
Heiliger Hain, Moor, Glutspalte (Story-Freischaltung).

### Eroberung
1. Gebiet ist **neutral mit Wächtern** → Einheiten schicken, Wächter besiegen.
2. Gebiet **besetzen** kostet Nahrung oder Silber (steigt mit Anzahl Gebiete).
3. Gegner-Gebiete: erst Verteidiger + Wachturm besiegen, dann übernehmen.
4. Story-Gebiete: nur mit erfülltem Story-Schritt (wie heute das Gluttal-Siegel).

### Mission (Daten-Beispiel)

```json
{
  "id": "h1_m2_erste_esse",
  "heerfahrt": "espenhain",
  "titel": "Entfache die Esse",
  "karte": "espenhain_tal",
  "start": { "gebiet": "espenwald", "einheiten": { "jarl": 1, "siedler": 3 } },
  "ziele": [{ "art": "erobern", "gebiet": "erzberg_ost" }, { "art": "herstellen", "id": "kupferdolch", "menge": 3 }],
  "freischaltung": ["gebaeude:schmiede", "einheit:axtkrieger", "ressource:kupfererz"],
  "erweitert": { "karte": "espenhain_tal_gross", "extra_ziel": "...", "optik": "winterpracht" }
}
```

---

## 3. Kernsysteme

**Wirtschaft:** Holz, Stein, Nahrung, Erz → Barren (Schmelzen) → Waffen (Schmiede),
Silber als Währung. Ressourcen kommen nur aus Gebieten mit passendem Thema.
**Nahrung begrenzt die Bevölkerung.** Bestehende Ketten (Köhlerei, Schmelzofen,
Schmiede) bleiben als Gebäude erhalten.

**Bevölkerung:** Siedler kommen über Häuser. Siedler werden Gebäuden zugeteilt
(Arbeiter) oder zu Kriegern ausgebildet. Keine Einzelsteuerung der Arbeiter.

**Einheiten (Start):** Jarl (Anführer, einzigartig, stärker, kehrt nach Niederlage
zurück), Siedler/Arbeiter, Axtkrieger, Speerwache, Bogenschütze. Weitere über
Freischaltungen.

**Kampf (Echtzeit + Pause):** Einheiten auswählen → Ziel antippen. Pause-Taste
für Befehle auf dem Handy. Kämpfe werden in der Logik berechnet (rein, testbar),
die Darstellung zeigt sie nur an.

**Optional später:** Jahreszeiten/Winter als nordisches Element (Nahrung knapp,
Frost als Story-Gegner) – passt zur Story „Glut unter dem Frost“.

---

## 4. Spieler-Feedback → Tickets → Claude

1. **Im Spiel:** 💡-Knopf (gibt es schon) erweitern: Art = Fehler / Feature /
   Story-Idee, Text, optional Bildschirmfoto; Spielstand, Mission, Gerät automatisch.
2. **Ticket-Übersicht (Hintergrund):** Liste, Filter, Status
   *neu → gesichtet → freigegeben → in Arbeit → erledigt / verworfen*.
   Doppelte zusammenlegen, Stimmen zählen („3 Spieler wollen das“).
3. **Freigabe durch Sebastian:** kurze eigene Formulierung des Auftrags.
4. **„An Claude geben“:** übergibt **nur den freigegebenen Auftrag** (nicht den
   rohen Spielertext) an eine Claude-Sitzung, die im Repo umsetzt und testet.
5. **Rückmeldung:** erledigte Tickets erscheinen im Spiel („Dein Vorschlag ist drin“).

**Sicherheit:** Spielertext ist fremder Inhalt und kann versteckte Anweisungen
enthalten. Er darf nie ungeprüft als Befehl an Claude gehen.
Prüfen: ob das bestehende Linecker-To-Dos-Ticketsystem genutzt werden kann
statt eines eigenen.

Weil Missionen und Gebiete reine Daten sind, lassen sich Story-Ideen der Spieler
meist **ohne Code-Änderung** als neue Mission/Heerfahrt umsetzen.

---

## 5. Asynchroner Mehrspieler (später)

- Spieler speichert seine **Festung** (Gebiete, Gebäude, Verteidiger, Verhaltensregeln)
  als Schnappschuss auf dem Server.
- Andere greifen diese Festung an; die **KI verteidigt** nach diesen Regeln.
- Punkte/Rangliste für Angriff und Verteidigung; Benachrichtigung „Deine Festung
  wurde angegriffen“ + Wiederholung ansehen.
- **Gegen Schummeln:** Die Kampflogik ist reines, deterministisches JavaScript →
  der Server rechnet den Kampf mit gleichen Eingaben nach.
- Premium wirkt hier **nur optisch**.
- Einzelspieler bleibt offline spielbar (local-first, siehe frühere Vision).

### Ergänzung 12.12.2026 (Sebastian): drei Mehrspieler-Arten

1. **Gemeinsam gegen Bosse (Koop):** Spieler (z. B. Verbündete aus dem „Bündnis“, siehe 6.3) kämpfen
   zusammen gegen besonders starke Saison-Bosse; Beute/Ruhm wird geteilt. Passt zur Vision
   „eigene Welt lokal, gemeinsam Handel & Bosskämpfe“.
2. **Gegeneinander live (PvP in Echtzeit):** zwei (oder mehr) Spieler auf einer Karte zur selben Zeit.
   Technisch die größte Stufe (Echtzeit-Server, Abgleich, Verbindungsabbrüche) → erst nach Koop und Ranglisten.
3. **Saison-Ranglisten (indirektes Messen):** jeder spielt für sich, verglichen wird z. B. wer die
   meisten Stufen/Missionen schafft, die meisten Sterne/Ruhm sammelt, ein Saison-Ziel am schnellsten
   erreicht. Rangliste gilt **eine Saison**, danach Neustart; Platzierungen bleiben als Abzeichen.
   Gegen Schummeln: Ergebnisse vom Server aus den Eingaben nachrechnen (deterministische Logik).

Empfohlene Reihenfolge: **Saison-Ranglisten → Koop-Bosse → Live-PvP** (jeweils größerer Aufwand).

---

## 6. Bezahlung

- **Einmalkauf:** Grundspiel mit allen Standard-Heerfahrten.
- **Premium-Abo (monatlich):** je Heerfahrt die **Erweitert-Variante** (größere Karte,
  Zusatzziele, eigene Optik), im Einzelspieler auch Komfort wie schnellere Produktion;
  Kosmetik (Wappen, Festungsoptik).
- **Nicht:** Lootboxen, Zufallskäufe, Bettel-Mechaniken (EU-Regeln, Minderjährige).
- **Voraussetzung:** echter Server + Zahlungsanbieter + Konten mit Server-Anmeldung
  (heute läuft alles lokal / über Tailscale auf Sebastians PC – reicht dafür nicht).
- Vor Verkauf prüfen: Widerrufsrecht digitale Inhalte, App-Store-Gebühren, Namensrecht.

### 6.1 Ergänzung 12.12.2026: Abo mit Saisons (Ideenphase, nicht entschieden)

- **Ziel:** monatliches Einkommen. **Premium-Abo** (ca. 3–5 €/Monat) mit Mehrspieler und **monatlicher Saison**
  (neue Karte/Ereignis, Saison-Herausforderungen, Saison-Rangliste, Saison-Boss).
- **Saison-Belohnungen bleiben** (Banner, Gebäude-Stile, Farben, Abzeichen) – nichts Gekauftes oder Verdientes
  verfällt; das „Besondere je Monat“ ist das Sammelstück dieses Monats.
- **Clan-Stile nur optisch** (z. B. Raben-Lord dunkel, Römer …): einzeln dauerhaft kaufbar oder im Abo enthalten.
  Kein Spielvorteil gegen Geld im Mehrspieler.
- **Laufzeiten:** monatlich, 3 Monate, 6 Monate, 1 Jahr – längere Laufzeit günstiger
  (Vorschlag: 3 M −10 %, 6 M −15 %, 1 Jahr −25 bis −30 %). Bringt Geld im Voraus und weniger Kündigungen.
- **Grundspiel:** erste Missionen kostenlos, volle Kampagne Einmalkauf oder im Abo.
- **Technik/Recht:** Zahlungsdienst als „Merchant of Record“ (Paddle/Lemon Squeezy – EU-Mehrwertsteuer),
  Web-App spart App-Store-Gebühren; Kündigung per Knopf; klar angeben, was enthalten ist und was bleibt.

### 6.2 Saisons mit wenig Aufwand (Vorschlag 12.12.2026)

- **Saison = eine Daten-Datei** (`saisons/<monat>.json`): Karte (bestehende Karte + Abwandlung), 1–2 Regel-Modifikatoren
  (z. B. „Ewiger Winter“, „Rabenflut“, „Goldrausch“), Saison-Boss, 5–8 Herausforderungen, Belohnungen, Ranglisten-Wertung.
  Kein neuer Code je Saison – nur ein Baukasten aus Modifikatoren, der einmal gebaut und dann kombiniert wird.
- **Vorlauf statt Hetze:** 3 Saisons im Voraus fertig; Saison-Länge 4–6 Wochen (muss nicht exakt 1 Monat sein).
- **Abstimmung mit Kunden:** im Spiel 3 Vorschläge für die übernächste Saison zur Wahl stellen (z. B. „Frost-Saison /
  Raben-Saison / Glut-Saison“); dazu der 💡-Ideen-Melder (Abschnitt 4). Sebastian wählt aus dem Ergebnis,
  formuliert den Auftrag → Claude baut die Saison-Datei samt Tests → Sebastian spielt sie auf einem Test-Link an →
  erst bei „gefällt mir“ wird sie freigeschaltet.
- **Wiederkehrend statt neu:** Belohnungs-Stile, Boss-Typen und Modifikatoren werden über Saisons neu kombiniert;
  echte Neuheiten (neue Gebäude/Einheiten) nur gelegentlich als „große Saison“.
- **Automatisch:** Ranglisten-Neustart, Belohnungsvergabe und Saison-Wechsel laufen nach Kalender, ohne Handarbeit.

### 6.3 Weiterempfehlung / „Bündnis“ (Ideenphase)

- Sebastians Idee: Werber bekommt 1 Monat gratis, wenn der Geworbene kauft; +1 Monat, wenn dieser weiter zahlt.
- Ergänzung: **beide** belohnen (Freund z. B. erster Monat −50 % oder exklusives Banner); Monat 1 erst nach Ablauf der
  14-Tage-Widerrufsfrist, Monat 2 nach der 3. Monatszahlung; Obergrenze ca. 12 Gratismonate/Jahr; Selbst-Werbung
  ausschließen; Werber-Abzeichen (ab 3 Freunden eigenes Banner).
- Im Spiel als **„Bündnis“**: geworbener Freund + Werber bekommen ein gemeinsames Bündnis-Banner und sind später
  Verbündete (Handel, gemeinsame Bosskämpfe). Technisch: Einladungslink je Konto (`…/heerfahrt.html?bund=CODE`),
  Gutschriften über den Zahlungsdienst.

### 6.4 Herausforderungen mit Kosmetik-Belohnung (Ideenphase, notiert 14.12.2026)

Sebastians Idee (noch nicht entschieden, nichts gebaut):
- **Herausforderungen in drei Stufen: leicht, mittel, schwer**, quer durch alle Bereiche: Kampagne, Koop,
  Ranglisten usw.
- **Wochenaufgaben statt reiner Tagesaufgaben:** Im Kern stehen wöchentliche Aufgaben, die mit täglichen Aufgaben
  gekoppelt sind (die täglichen zahlen auf die Woche ein).
- **Belohnung = Kosmetik zur Auswahl:** Wer die Woche schafft, sucht sich **ein** Kosmetik-Teil aus (bis zu
  **3 Auswahlmöglichkeiten**). Das Angebot wechselt (z. B. wöchentlich).
- **Erreichte Kosmetik bleibt für immer** und kann jederzeit wieder benutzt werden. Wer sie im Zeitraum (z. B. in
  diesem Monat) nicht erreicht hat, bekommt sie danach **nicht mehr** – vielleicht kommt sie später einmal wieder,
  aber nicht sofort (Seltenheit).
- **Free und Abo kombiniert:** Free bekommt etwas Leichtes/Kleines, Abo etwas Extravagantes, Größeres, Besseres.
- Passt zu 6.1/6.2 (Saisons, Kosmetik statt Pay-to-win, kein Verfall von Erreichtem).

Offene Fragen (bei Gelegenheit mit Sebastian klären): Was genau ist „Kosmetik“ (Clan-Banner, Rüstungs-Optik,
Gebäude-Stil, Jarl-Umhang, Einheiten-Farben …)? Wie viele Wochenaufgaben je Stufe? Zählt die Woche nur, wenn alle
Tage erledigt sind, oder reicht eine Mindestzahl? Wann kehrt eine alte Kosmetik frühestens zurück?

---

## 7. Technik

- Bleibt: Web-nativ (HTML + Canvas + ES-Module), Logik/Darstellung getrennt,
  Daten als JSON, ein serialisierbarer Spielstand, Tests mit `npm test`, alle Geräte.
- **Wiederverwendbar:** Iso-Kachel-Renderer, Wegfindung (A*), Siedler-Job-Logik,
  Bauen/Lager, Rezepte (Schmelzen/Schmieden), Story-Gerüst (`story.js`), Konten,
  Fehler-Wächter, 💡-Feedback, Intro.
- **Fällt weg / wird umgebaut:** offene begehbare Welt + Wildnis-„überall bauen“,
  direkt gesteuerter Held, rundenbasierter Kampf, Beutel/Skill-RPG-Teile
  (Skills können als Freischalt-/Forschungsbaum weiterleben – offen).
- **Schwache Geräte:** Obergrenze Einheiten je Mission, einfache Einheiten-Zeichnung,
  Sparstufe Grafik, Gebiete fern gezoomt vereinfacht zeichnen.

---

## 8. Etappen

| # | Etappe | Ergebnis |
|---|---|---|
| 0 | **Sichern** | Aktuellen Stand committen (seit 30.08. ungesichert), GitHub-Repo anlegen |
| 1 | **Gebietskarte + Zoom** | Karte in Gebiete geteilt, Grenzen, Bauplätze, Gebiet-JSON, Zoom weit/nah |
| 2 | **Wirtschaft** | Gebäude auf Bauplätzen, Arbeiter zuteilen, Ressourcen je Gebiet, Nahrung/Bevölkerung |
| 3 | **Einheiten + Echtzeitkampf** | Jarl, Krieger, Auswahl/Befehle, Pause, Eroberung von Gebieten |
| 4 | **Missionen + Kampagne** | Missions-JSON, Ziele, Freischaltungen, Heerfahrt 1 „Espenhain“ (3 Missionen) |
| 5 | **Feedback-Tickets** | Erweiterter 💡-Melder, Ticket-Übersicht, Freigabe, Übergabe an Claude |
| 6 | **Server, Kauf, Premium** | Konten am Server, Einmalkauf, Abo, Standard/Erweitert-Varianten |
| 7 | **Asynchroner Mehrspieler** | Festungs-Schnappschuss, KI-Verteidigung, Rangliste, Nachrechnen |

Stand 11.12.2026: Etappe 0–2 fertig und gesichert, Etappe 3 gebaut (Endprüfung läuft).

Etappe 5 kann vorgezogen werden, sobald Tester die neue Version spielen.

## 9. Entschieden am 11.12.2026 (Nachtrag)

- **Winter:** ja, aber erst in späteren Missionen (als Freischaltung/Story-Element).
- **Kein Tag-/Nacht-Wechsel.**
- **Ticketsystem:** eigenes, im Skaldenfeld-Projekt.
- **Gegner-KI:** beides – rivalisierende Jarle **und** Frost-Kreaturen.

- **Skills fallen weg. Stattdessen Gebäudestufen:**
  - **Missionen schalten frei**, *welche* Gebäude es gibt und *bis zu welcher Stufe*
    sie ausgebaut werden dürfen (z. B. „Schmiede“, später „Schmiede Stufe 2“).
  - **In jeder Mission fängt man neu an:** erst Stufe 1 bauen, dann mit abgebauten
    Ressourcen (z. B. Stein) auf Stufe 2, 3 … erweitern – nur so weit, wie freigeschaltet.
  - Höhere Stufe = mehr/bessere Möglichkeiten, z. B. Schmiede Stufe 2 kann Bronze,
    Stufe 3 Eisen verarbeiten; mehr Arbeiterplätze; schneller.
  - Dauerhaft über die Kampagne bleiben **nur die Freischaltungen**, nicht Gebäude oder Ressourcen.

```json
"schmiede": {
  "stufen": [
    { "stufe": 1, "kosten": { "holz": 12, "stein": 16 }, "kann": ["kupfer"], "arbeiter": 1 },
    { "stufe": 2, "kosten": { "holz": 10, "stein": 30 }, "kann": ["kupfer", "bronze"], "arbeiter": 2 },
    { "stufe": 3, "kosten": { "stein": 40, "eisenbarren": 5 }, "kann": ["kupfer", "bronze", "eisen"], "arbeiter": 3 }
  ]
}
```

## 10. Offene Punkte

- Preise (Einmalkauf, Abo) und Zahlungsanbieter.

## 11. Umgesetzt in Etappe 2 (Stand 11.12.2026)

- **Wirtschaft:** 9 Gebäude (Langhaus, Wohnhaus, Holzfällerhütte, Jagdhütte, Bauernhof, Fischerhütte, Steinbruch, Mine, Lagerhaus) mit bis zu 3 Stufen. Daten in `src/daten/gebaeude.json`, Logik in `src/logik/wirtschaft.js`.
- **Freischaltung:** Die Mission legt fest, welche Gebäude bis zu welcher Stufe erlaubt sind (`freigeschaltet` in der Missionskarte). Stufe 2 und 3 kosten Stein.
- **Rohstoffe:** Rohstoff-Gebäude nur dort, wo der Rohstoff im Gebiet vorkommt. Holz, Wild und Fisch wachsen nach, Stein und Erz nicht.
- **Lager je Ware:** Das Lager gilt JE WARE (z. B. 100 = bis 100 Holz UND 100 Stein). Grund: Mit einem gemeinsamen Lager hat Stein das Holz verdrängt – Sackgasse, in der Simulation gefunden.
- **Nahrung:** Jeder Siedler isst. Ohne Nahrung gibt es Hunger, die Produktion sinkt auf die Hälfte. Neue Siedler kommen alle 30 s, wenn ein Wohnplatz frei und Nahrung da ist.
- **Gebietsbesitz:** Neutrale Gebiete können mit Gütern „besetzt“ werden (💰). Wächter- und Feindgebiete nur durch Angriff (⚔️, Etappe 3). Story-Gebiete sind gesperrt (🔒). Eigene Gebiete sind mit 👑 markiert.
- **Karte:** Zeigt je Gebiet Abzeichen, „Bauplätze belegt/gesamt“ (voll = rot) und Rohstoff-Symbole.
- **Sichtbare Bewohner:** Begleit-Simulation in `src/logik/bewohner.js`, verändert die Wirtschaft nicht. Untätige sitzen am Lagerfeuer bzw. an der Feuerstelle ihres Hauses, Bauhelfer an Baustellen. Holzfäller fällen Bäume (Stumpf, Nachwachsen, neue Bäume sprießen). Jäger schießen Rehe und tragen Fleisch heim. Lasten werden zur Hütte getragen.
- **Spielstand und Tempo:** Der Spielstand wird automatisch im Browser gespeichert. Tempo: ⏸ / 1× / 2× / 4×.
- **Offen / Nächstes:** Etappe 3 mit Einheiten und Echtzeitkampf (Jarl, Krieger, Erobern von ⚔️-Gebieten). Bessere Erz-Symbole, denn Kupfer, Zinn und Eisen sind derzeit nur farbige Punkte.

## 12. Umgesetzt in Etappe 3 (Stand 11.12.2026)

- **Einheiten:** Jarl als Anführer-Einheit (fällt er, kehrt er nach 45 s am Langhaus zurück). Axtkrieger und Bogenschützen kommen aus der neuen Kriegerhalle (Stufe 2 für Bogenschützen). Ein freier Siedler wird zum Krieger. Kämpfer zählen zur Bevölkerung und essen mit.
- **Steuerung:** Knopf „⚔️ Armee“ schaltet in den Befehlsmodus. Gebiet antippen = angreifen, Ort antippen = hinlaufen, Gegner antippen = angreifen. Eigene Einheit antippen = nur sie steuern. Pause ist jederzeit möglich.
- **Echtzeitkampf:** Nah- und Fernkampf, Lebensbalken, Schadenszahlen, Heilen auf eigenem Land. Wächter verteidigen ihr Lager nur bis zu einer Leine.
- **Erobern:** In ⚔️-Gebieten stehen Verteidiger (Frostkriecher, Höhlenwicht, Fjordbestie, Jarl Hrafnkel mit Rabenkriegern). Sind alle besiegt und grenzt das Gebiet an eigenes Land, gehört es dir.
- **Wirtschaft (Ergänzungen):**
  - Getreidefarm: braucht mindestens 5 freie Felder, Getreidefelder sind sichtbar.
  - Fischerei an jedem Wasser (Küste, See, Fluss).
  - Viehhof auf dem Weideland.
  - Bau und Abriss nur mit Siedler vor Ort. Niemand läuft durch Gebäude.
  - Erschöpfte Gebiete (Stein/Erz) sperren neue Steinbrüche und Minen, mit Hinweis.
  - Birkenmoor mit Birken. Hain der Ahnen: heilige Bäume werden nicht gefällt.
- **Noch nicht:** Gegner greifen nicht von selbst an (Überfälle, Frost im Winter). Das kommt mit den Missionen (Etappe 4).

## 13. Offene Designfragen für kommende Etappen (notiert 11.12.2026)

Diese Dinge gibt es schon im Spiel, aber sie **bedeuten noch nichts**. Vor dem Bauen gemeinsam festlegen, was sie im Spiel tun sollen.

### Ruhm
- Heute: Hain der Ahnen hat den Bonus „+1 Ruhm je Jahr“ – ohne Wirkung (es gibt keine Ruhm-Anzeige und keine Verwendung).
- Vorschläge zum Durchdenken:
  - **Ruhm als Fortschritt des Clans**: steigt durch Eroberungen, abgewehrte Überfälle, besiegte Jarle, Bauwerke; schaltet Jarl-Fähigkeiten frei (z. B. Schlachtruf, Heilen) oder gibt Missions-Bonusziele.
  - **Ruhm als Siegbedingung** einer Mission („Erreiche 100 Ruhm“) – passt zu Northgard-artigen Siegarten.
  - **Ruhm als Ausgabe-Währung** für besondere Dinge (Söldner anheuern, Heiligtum bauen, Bündnis mit neutralen Gebieten).
  - Verbindung zu den Jahreszeiten/Jahren (sobald Winter kommt): „je Jahr“ braucht eine Jahres-Uhr.

### Kupfererz und Zinnerz
- Heute: Kupferhang hat Kupfer- und Zinnerz (sichtbare Erzbrocken), die Mine kann es fördern – aber im neuen Spiel verwendet es niemand. Im alten RPG-Teil gab es dafür Schmelzofen (Erz → Barren, Bronze = Kupfer + Zinn) und Schmiede (Barren → Waffen).
- Vorschläge zum Durchdenken:
  - **Schmelze + Schmiede als Gebäude-Kette**: Kupfer → Kupferbarren, Kupfer + Zinn → Bronze, Eisen → Eisenbarren; Barren werden für bessere Einheiten gebraucht (z. B. Bronzekrieger, Eisenkrieger mit mehr Rüstung) und für Stufe-3-Ausbauten.
  - **Ausrüstung statt neuer Einheiten**: Barren rüsten vorhandene Krieger auf (Waffen-/Rüstungsstufe der Armee), sichtbar an der Figur.
  - **Handel**: Erz/Barren gegen Silber tauschen (Handelsposten) – Silber für Besetzen und Söldner.
  - Materialstufen aus dem Briefing (Kupfer → Bronze → Eisen → Stahl → Froststahl → Glutstahl …) als langfristiger Fortschritt über die Missionen.

### Ebenso offen (aus früheren Etappen)
- Silber hat außer beim Besetzen (Hain der Ahnen) kaum eine Verwendung.
- Mine ist in der ersten Mission gesperrt (`freigeschaltet.mine = 0`) – erst mit der Erz-Bedeutung freischalten.

## 14. Etappe 5: Heerfahrt „Espenhain“ – Entwurf (11.12.2026)

Entscheidungen von Sebastian: **5 Missionen** (ganze erste Heerfahrt inkl. Gluttal-Siegel), **Ruhm = Clan-Fortschritt**,
**Erze = Schmelze → Ausrüstung**, **Niederlage = Langhaus-Gebiet fällt**.

### Ablauf
- `heerfahrt.html` zeigt zuerst die **Kampagnenkarte** (5 Missionen, Sterne, gesperrt/offen). Mission wählen → **Einsatzbesprechung**
  (Story-Text, Ziele, neu freigeschaltet) → Spiel. Oben links: **Ziele** mit Häkchen. Sieg/Niederlage → Abschluss-Fenster
  (Sterne, Ruhm, Freischaltungen, Story-Nachwort) → zurück zur Kampagnenkarte.
- Jede Mission fängt neu an (Gebäude, Lager). Dauerhaft bleiben nur: **Freischaltungen** (Gebäude + max. Stufe) und **Clan-Ruhm**
  (→ Jarl-Fähigkeiten). Fortschritt in localStorage `skaldenfeld-kampagne`.
- Daten: `src/daten/kampagne.json` (Missionen: karte, Überschreibungen, Ziele, neu, belohnung, sterne, story), Logik `src/logik/mission.js`.
  Freigeschaltet in Mission k = Basis + Belohnungen der Missionen 1..k−1 + „neu“ von k.

### Missionen
| # | Titel | Karte | Neu in der Mission | Ziele | Gegner |
|---|---|---|---|---|---|
| 1 | Ankunft im Espenhain | espenhain_tal (Rabenfels gesperrt) | Grundgebäude St. 1 | 8 Bürger · Weidegrund besitzen · Grauen Bruch erobern | Frost (erste Welle 10 min) |
| 2 | Erz am Kupferhang | espenhain_tal | Mine, **Schmelze**, **Schmiede** | Kupferhang erobern · 10 Bronze schmelzen · Bronze-Ausrüstung schmieden | Rabenclan baut, greift nicht an; Frost |
| 3 | Der Rabenfels | espenhain_tal (voll) | Wachturm St. 2 | Rabenfels erobern (Hrafnkel besiegen) | Rabenclan greift an; Frost |
| 4 | Der Frostpass | **frostpass** (neu, Schnee) | Eisen (Schmelze/Schmiede St. 2), Winter | Eisengrube erobern · Eisen-Ausrüstung schmieden · Frostherz (Fjordbestie) besiegen | Frost stark (3 je Welle, alle 4 min), Winter: Nahrung −40 % |
| 5 | Das Gluttal-Siegel | **gluttal** (neu, Glut) | – | Siegel in der Glutspalte öffnen (20 Eisen + 40 Stein, ab 100 Ruhm) | Hrafnkel zurück (Schwarzwacht) + Frost |

Sterne: 1 = geschafft, 2/3 = Ruhm-Schwellen je Mission (z. B. 40/80).

### Ruhm (`src/logik/ruhm.js`)
- Quellen (je Mission): Gebiet erobert +15, Überfall abgewehrt +10, Gebiet gegen den Rabenclan gehalten +5, besiegte Gegner
  (Frostkriecher +1, Rabenkrieger +2, Höhlenwicht +5, Fjordbestie +10, Hrafnkel +25), Hain der Ahnen besessen +1/min.
- Missions-Ruhm → Sterne; nach dem Sieg wird er zum **Clan-Ruhm** addiert.
- Jarl-Fähigkeiten (dauerhaft ab Clan-Ruhm): **Schlachtruf** (50): eigene Einheiten in 4 Feldern +30 % Schaden für 15 s, Abklingzeit 90 s;
  **Heilung** (150): Einheiten in 4 Feldern heilen 50 % ihrer Lebenspunkte über 8 s, Abklingzeit 120 s.

### Erz-Kette
- Mine (fördert Kupfer-/Zinn-/Eisenerz) → **Schmelze** (St. 1: 1 Kupfererz + 1 Zinnerz → 1 Bronze; St. 2: + 1 Eisenerz → 1 Eisen)
  → **Schmiede** (St. 1: „Bronze-Ausrüstung“ 20 Bronze + 30 Holz, 40 s → alle deine Krieger/Bogenschützen/Jarl +2 Angriff, +1 Rüstung,
  Waffen/Helme bronzefarben; St. 2: „Eisen-Ausrüstung“ 20 Eisen + 30 Holz, 60 s → +4/+2, eisengrau).
- Ausrüstung gilt für die ganze Armee (auch später ausgebildete), sichtbar an der Figur.

### Niederlage
- Das Langhaus-Gebiet kann jetzt erobert werden (30-s-Regel): vom Rabenclan, und von Frost-Überfällen (Frostkriecher, die 30 s
  ungestört im Langhaus-Gebiet stehen). Fällt es → Mission verloren („Neu versuchen“).

### Winter (ab Mission 4)
- Missions-Schalter `winter`: Nahrungs-Gebäude −40 %, Schnee-Schimmer über der Karte, Anzeige „❄️ Winter“.

**Stand 11.12.2026 (v0.6.0):** Etappe 5 umgesetzt wie oben beschrieben (Kampagnenkarte = Startseite von heerfahrt.html,
Mission per `?mission=<id>`, freies Spiel per `?karte=<id>`). Abweichungen/Ergänzungen: Ruhm-Schwellen je Mission in
kampagne.json; Frost kann das Langhaus-Gebiet überrennen; Grenzfrieden (ohne Befehl kein Angriff über die Grenze);
Alarm im ganzen Gebiet. Noch offen: Missionen 1–5 komplett durchgespielt und balanciert (bisher nur Logik-/Browser-Tests),
Gluttal-Optik (eigenes Glut-Thema), Feinschliff Story.

## 15. Heerfahrt 2 „Hrafnkels Rache“ – Entwurf (14.12.2026, zur Freigabe)

Entschieden mit Sebastian: Story **Hrafnkels Rache**, **7 Missionen**, Karten **etwas größer** (ca. 60×44 statt 48×36,
13–15 Gebiete statt 10–11), neu **Stahl + neue Einheiten**, **Handel + Silber**, und **der Frost erobert selbst Gebiete**.

### Geschichte
Die Urglut brennt wieder im Espenhain – doch Hrafnkel, zweimal entkommen, ist nach Westen an den **Nebelfjord** gezogen
und hat einen **Pakt mit dem Frost** geschlossen: Er will die Glut zurück, der Frost will sie löschen. Wo der Pakt
hinzieht, wird Land zu Eis. Der Clan folgt ihm übers Wasser nach Westen, findet am Hafenmarkt Händler und Söldner,
lernt Stahl zu schmieden und stellt Hrafnkel am Ende in seiner Festung, dem **Schwarzen Horst** – diesmal entkommt er nicht.

### Neue Spielelemente
- **Frost erobert:** Frost-Lager „wachsen“ – in Abständen greift der Frost ein angrenzendes Gebiet an (neutral oder deins).
  Gelingt die Eroberung (Zähler wie bei dir/Rabenclan), wird es Frostland: Boden vereist, neue Frost-Wächter, deine
  Gebäude dort **frieren ein** (stehen still, bis du es zurückeroberst). Verteidigen = Ruhm.
- **Köhlerei (neu):** Holz → Kohle. **Stahl** = Eisen + Kohle in der Schmelze (Stufe 3). Schmiede Stufe 3:
  **Stahl-Ausrüstung** (Stufe 3 nach Bronze und Eisen).
- **Handelsposten (neu):** Waren ↔ Silber zu festen, je Mission einstellbaren Preisen (z. B. 10 Holz → 4 Silber,
  Silber → Stein). **Silber** bekommt Gewicht: Handel, Besetzen, **Söldner**.
- **Söldner:** am Handelsposten für Silber sofort Krieger anheuern (ohne Siedler), begrenzte Zahl je Mission.
- **Neue Einheiten:** **Speerträger** (Kriegerhalle, Bonus gegen große Bestien/Bosse, langsam) und **Berserker**
  (viel Schaden, kaum Rüstung, schnell; Kriegerhalle Stufe 3 oder über Ruhm freigeschaltet).
- **Größere Karten:** 60×44 mit 13–15 Gebieten; Wegfindung und Leistung werden auf iPhone/iPad mitgeprüft.

### Missionen (Entwurf)
| # | Titel | Karte | Kern | Neu freigeschaltet |
|---|---|---|---|---|
| 6 | Spuren im Nebel | Nebelfjord | Siedlung aufbauen, Hafenmarkt besetzen, erster Handel | Handelsposten |
| 7 | Das Eis wächst | Nebelfjord | Der Frost erobert erstmals Land – 2 Gebiete zurückholen, 10 min halten | Frost-Eroberung |
| 8 | Kohle und Stahl | Nebelfjord | Köhlerei + Schmelze 3, Stahl-Ausrüstung schmieden | Köhlerei, Stahl |
| 9 | Silber für Speere | Eisküste | Söldner anheuern, Rabenvorposten erobern | Söldner, Speerträger |
| 10 | Der Eisriese | Eisküste | Boss: Eisriese des Pakts (Speerträger nötig) | – |
| 11 | Zorn der Berserker | Schwarzer Horst | Vorwerke erobern, Gegenangriffe von Raben UND Frost halten | Berserker |
| 12 | Hrafnkels Ende | Schwarzer Horst | Festung stürmen, Hrafnkel besiegen (keine Flucht mehr) | – |

Je Mission: Filmszenen + Abschluss mit der Erzählerstimme C (werkzeuge/stimme/erzaehler.py), Ruhm-Schwellen,
Bot-Durchspiel (werkzeuge/durchspielen.mjs) für die Balance.

### Bauweise (Etappen)
1. **Grundlagen** (je mit Tests + Browser-Prüfung): größere Karten, Frost-Eroberung, Köhlerei/Kohle/Stahl,
   Handelsposten/Silber/Söldner, Speerträger/Berserker, Kampagnenkarte für 2 Heerfahrten.
2. **Karten** Nebelfjord, Eisküste, Schwarzer Horst.
3. **Missionen 6–12** einzeln: Daten, Texte, Erzähler, Bot-Durchspiel, Release je Mission.

### Entschieden (14.12.2026, Sebastian: „Passt, loslegen“)
- Frost-Eroberung: deine Gebäude im eroberten Gebiet **frieren ein** (keine Produktion, Arbeiter gehen heim), tauen beim Zurückerobern auf.
- Söldner: **begrenzt je Mission** (ca. 4–6), für Silber sofort, ohne Siedler; nach der Mission weg wie alle Truppen.
- Berserker: über die **Kriegerhalle Stufe 3**.

### Kampagne als Weltkarte (14.12.2026, Sebastian)
- Kampagnenseite = große Weltkarte mit **5 Akten** (1 Espenhain, 2 Hrafnkels Rache, 3 Die Grauklamm, 4 Der Ewige Winter,
  5 Muspels Herz); künftige Akte im Nebel mit Name, Tipp aufs Schloss = Vorschau („Das erwartet dich“), offene Akte =
  Überblick (Missionen, Sterne, Freischaltungen, Bedingung für den nächsten Akt). Daten: `kampagne.json` → `welt`.
- **Sterne-Bedingung:** Die erste Mission eines Akts öffnet sich, wenn der Akt davor geschafft ist UND genug Sterne
  (Summe der besten Wertungen aller Missionen) gesammelt sind: Akt 2 = 8 ★ (von 15), Akt 3 = 20 ★ (von 36).
  Akt 4/5: noch offen, bis ihre Missionen feststehen (Vorschlag von Claude, Werte änderbar in `welt.akte[].sterne_noetig`).
- Akte 3–5 haben noch keinen Inhalt – ihre Vorschau ist bewusst vage („Noch im Nebel“).
