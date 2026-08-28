# Projekt-Briefing: Skaldenfeld (Arbeitstitel)

Dieses Dokument ist so geschrieben, dass du es komplett in Claude Code einfügen kannst. Es beschreibt Vision, Systeme, Architektur und die konkreten ersten Schritte.

**Arbeitstitel:** Skaldenfeld · **Ausrichtung:** nordische Welt (Wikinger, Sagas, raue Berge)
Namensfreigabe steht noch aus — vor Veröffentlichung Marke (EUIPO + Österr. Patentamt), Domain und beide App-Stores prüfen.

---

## 1. Vision in einem Satz

Ein 2D-Spiel von oben, in dem ein einzelner Charakter durch Sammeln, Handwerk und Kampf Fähigkeiten steigert, immer bessere Ausrüstung herstellt und dadurch neue Gebiete freischaltet.

**Vorbild für das Gefühl:** RuneScape (Skill-Progression, endlose Schleife, Freischaltung durch Können)
**Nicht:** Aufbau-/Strategiespiel wie Northgard — das wurde bewusst verworfen, weil zu aufwendig für den Start.

**Plattformen:** Desktop (Linux/Mac/Windows), Web, später Android/iOS.

---

## 2. Technischer Stack

| Bereich | Wahl | Begründung |
|---|---|---|
| Engine | Godot 4 (godotengine.org) | kostenlos, offen, exportiert nach Desktop, Web und Mobile aus einem Projekt |
| Sprache | GDScript | schnell zu lesen, gut für Prototypen |
| Entwicklung | Claude Code im Terminal | läuft auf Linux und Mac |
| Speicherung | JSON-Datei lokal | später serverfähig, ohne Umbau |

**Wichtig:** iPad Pro funktioniert dafür nicht. Godot läuft dort nicht sinnvoll und ein Terminal für Claude Code gibt es nicht. Du brauchst einen Rechner (Linux oder Mac), auf den du dich vom iPad aus höchstens per Fernzugriff verbindest.

---

## 3. Die Kernschleife

Das ist der ganze Suchtfaktor, alles andere ist Verzierung:

```
Ressource sammeln  →  Erfahrung + Rohstoff
       ↓
Rohstoff verarbeiten  →  Erfahrung + Ausrüstung
       ↓
Mit Ausrüstung kämpfen  →  Erfahrung + Beute
       ↓
Höheres Level  →  besseres Gebiet  →  bessere Ressource
       ↺
```

Wenn diese Schleife nach zwei Wochen Prototyp Spaß macht, ist das Spiel tragfähig. Wenn nicht, hilft kein Inhalt der Welt.

---

## 4. Skills

### Startversion — nur diese vier

1. **Holzfällen** — liefert Holz
2. **Bergbau** — liefert Erz
3. **Schmieden** — Erz wird zu Waffen und Rüstung
4. **Kampf** — verbraucht Ausrüstung, liefert Beute und Erfahrung

Die Verzahnung ist entscheidend: Bergbau speist Schmieden, Schmieden speist Kampf. Kein Skill läuft ins Leere.

### Spätere Erweiterung

- Sammeln: Fischen, Ackerbau, Jagd
- Verarbeiten: Kochen, Zimmerei, Lederverarbeitung, Alchemie
- Kampf: Nahkampf, Fernkampf, Verteidigung getrennt

### Levelkurve

Klassisch exponentiell. Vorschlag als Formel:

```
benötigte_erfahrung(level) = floor(100 * level^1.8)
```

Level 1–20 gehen schnell (erste Stunde), Level 50+ wird zur Langzeitmotivation. Werte später über eine Tabelle feinjustieren, nicht im Code.

---

## 5. Material-Stufen (eigene Namen!)

Jede Stufe braucht höheren Schmiede- und Bergbau-Level. Das ist reine Tabellenarbeit, keine neue Programmierung.

| Stufe | Erz | Bergbau ab | Schmieden ab |
|---|---|---|---|
| 1 | Kupfer | 1 | 1 |
| 2 | Bronze (Kupfer + Zinn) | 5 | 5 |
| 3 | Eisen | 15 | 15 |
| 4 | Stahl | 30 | 30 |
| 5 | Froststahl | 45 | 45 |
| 6 | Glutstahl | 60 | 60 |
| 7 | Nachterz | 75 | 75 |
| 8 | Sternerz (aus Meteoreisen der Saga) | 90 | 90 |

Die Basisstufen (Kupfer bis Stahl) sind echte, generische Metallnamen — die darf jeder nutzen. Ab Stufe 5 werden die Namen nordisch-eigen: Frost, Glut, Nacht, Stern. So bleibt es rechtlich sauber und passt zur Welt.

Später zusätzlich: Aufwertungen (+1 bis +10) und Verzauberungen. Damit trägt die Spirale praktisch endlos.

---

## 6. Freischaltungen (datengetrieben)

**Prinzip:** Gebiete, Rezepte und Monster stehen in einer Datendatei, nicht im Code. Das Spiel prüft die Bedingung nur beim Betreten. So schiebst du beliebig viele Gebiete nach, ohne Code zu ändern.

Beispielstruktur:

```json
{
  "gebiet_bergwerk_tief": {
    "name": "Tiefe Stollen",
    "bedingungen": {
      "bergbau": 25,
      "kampf": 20,
      "quests_abgeschlossen": ["einsturz_im_alten_schacht"]
    },
    "ressourcen": ["eisen", "stahl"],
    "monster": ["hoehlenkriecher"]
  }
}
```

Genauso für Rezepte:

```json
{
  "stahlschwert": {
    "bedingungen": { "schmieden": 30 },
    "zutaten": { "stahlbarren": 3, "holz": 1 },
    "ergebnis": "stahlschwert"
  }
}
```

---

## 6b. Abenteuer & Quests (das Ziel-System)

Abenteuer sind die großen Herausforderungen, die dem Leveln Richtung geben. Jedes Abenteuer ist einer Region zugeordnet, hat eine **Schwierigkeitsstufe** und enthält **mehrere Quests** (Teilaufgaben). Wer alle Quests erfüllt, schließt das Abenteuer ab und erhält die Belohnung.

**Schwierigkeitsstufen** (steuern Gegnerstärke und Belohnungsklasse):
`leicht` · `mittel` · `schwer` · `legendär`

**Belohnungsarten:**
- `faehigkeit` — eine neue aktive/passive Fähigkeit (z.B. „Glutschlag", „Erzgespür")
- `artefakt` — einzigartiges, oft legendäres Ausrüstungsstück (nur hier erhältlich)
- `ausruestung` — normale Waffe/Rüstung
- `freischaltung` — öffnet Region, Rezept, Skill oder Titel

Wie die Freischaltungen ist das **rein datengetrieben** — neue Abenteuer schiebst du per JSON nach, ohne Code zu ändern.

**Quests sind erzählerische Schrittketten, keine bloßen Sammelaufgaben.** Jede Quest besteht aus mehreren **Schritten in fester Reihenfolge**, und jeder Schritt hat einen Typ, der bestimmt, was der Spieler tut und wie das UI ihn führt:

| Schritt-Typ | Bedeutung | Beispiel |
|---|---|---|
| `reise` | zu einem Ort gehen | „Reise nach Aschfjord" |
| `sprich` | mit einem NPC reden (zeigt Dialog) | „Frage den Jäger nach der Fährte" |
| `sammle` | Rohstoffe sammeln | „Sammle 15 Frostbeeren" |
| `schmiede` | etwas herstellen | „Schmiede eine Froststahl-Waffe" |
| `erkunde` | Ort absuchen / Fährte finden | „Folge der Fährte, 2/3 Spuren" |
| `besiege` | Gegnergruppe besiegen | „Schlag dich durchs Rudel, 0/6" |
| `boss` | einzelner starker Gegner | „Stelle den Aschwolf" |
| `liefere` | Gegenstand zu einem NPC bringen | „Bring den Aschzahn zurück" |

Das UI zeigt die Schritte als **Timeline**: erledigte abgehakt, der aktuelle hervorgehoben (mit Aktions-Knopf wie „Zum Ziel reisen" / „Sprechen" / „Kämpfen"). **Künftige Schritte bleiben verdeckt** — der Spieler sieht immer nur den aktuellen und die erledigten, nie die ganze Kette im Voraus. Das erhält die Spannung und verhindert, dass die Saga „vorausgelesen" wird. Im UI erscheint statt der nächsten Schritte nur ein dezenter Hinweis wie „Die Saga geht weiter …".

**NPCs leben auch in Daten** (eigene Datei), damit Dialoge nicht im Code stehen:

```json
{
  "npc_sigrun": { "name": "Hirtin Sigrun", "ort": "espenhain_halle", "portrait": "hirtin" },
  "npc_halvar": { "name": "Jäger Halvar", "ort": "aschfjord_anleger", "portrait": "jaeger" }
}
```

Abenteuer mit erzählerischer Schrittkette:

```json
{
  "abenteuer_aschwolf": {
    "name": "Die Jagd auf den Aschwolf",
    "region": "aschfjord",
    "schwierigkeit": "schwer",
    "intro": "Ein Aschwolf reißt das Vieh von Aschfjord. Die Halle ruft nach einem, der die Bestie stellt.",
    "bedingungen": { "kampf": 35, "abenteuer_abgeschlossen": ["stollen_von_frosttal"] },
    "schritte": [
      { "typ": "sprich", "npc": "npc_sigrun", "ort": "espenhain_halle",
        "text": "Höre die Klage der Hirtin",
        "dialog": "Drei Nächte, drei gerissene Ziegen. Der Aschwolf kennt keine Furcht mehr." },
      { "typ": "reise", "ort": "aschfjord", "text": "Reise nach Aschfjord" },
      { "typ": "sprich", "npc": "npc_halvar", "ort": "aschfjord_anleger",
        "text": "Frage den Jäger nach der Fährte",
        "dialog": "Roh gehst du da nicht hin — sein Fell trotzt Eisen." },
      { "typ": "schmiede", "rezept": "froststahl_axt", "ziel": 1, "text": "Schmiede eine Froststahl-Waffe" },
      { "typ": "erkunde", "ort": "aschfeld", "ziel": 3, "text": "Folge der Fährte durchs Aschfeld" },
      { "typ": "besiege", "gegner": "aschwolf", "ziel": 6, "text": "Schlag dich durch das Rudel" },
      { "typ": "boss", "gegner": "aschwolf_leitwolf", "ziel": 1, "text": "Stelle den Aschwolf" },
      { "typ": "liefere", "gegenstand": "aschzahn", "npc": "npc_sigrun", "text": "Bring den Aschzahn zurück" }
    ],
    "belohnungen": [
      { "typ": "artefakt", "id": "aschzahn_amulett", "seltenheit": "legendaer" },
      { "typ": "faehigkeit", "id": "glutschlag" }
    ]
  }
}
```

**Wichtig für den Fortschritt:** Welcher Schritt gerade aktiv ist und die Zähler (z.B. „2/3 Spuren") gehören ins `SpielerDaten`-Objekt aus Kapitel 8, nicht in die Abenteuer-Definition. Die Definition ist die feste Vorlage, die Spielerdatei der veränderliche Stand. So bleibt alles serverfähig.

Dieses eine System deckt mehrere Wünsche ab: geführte Story-Schritte statt bloßem Grinden, Ziele fürs Leveln, einzigartige Artefakte als Belohnung, und beliebig nachschiebbaren Inhalt.

---


Drei Mechanismen, die sich selbst nachfüllen:

1. **Tagesaufträge** — drei zufällig generierte Aufgaben pro Tag aus Bausteinen ("Fälle X Bäume", "Besiege Y Monster", "Schmiede Z Barren"). Der Generator ist einmal gebaut und liefert dann ewig.
2. **Erfolgsliste** — 100+ Achievements, einmal angelegt, permanent motivierend.
3. **Gebietsstufen** — jedes neue Gebiet ist derselbe Code mit anderen Werten.

Das gibt dir monatelang Spielzeit aus wenigen Wochen Entwicklung.

---

## 8. Architektur-Grundregeln (die zwei wichtigsten)

### Regel 1: Logik strikt von Darstellung trennen

Ressourcen, Level, Rezepte, Kampfberechnung dürfen **nichts** über Sprites, Kameras oder Szenen wissen. Grund: Wenn du irgendwann auf 3D wechseln willst, kannst du die gesamte Spiellogik mitnehmen und musst nur die Darstellung neu bauen. Ohne diese Trennung ist ein Wechsel ein kompletter Neubau.

Struktur:

```
/logik      → reine Datenklassen und Regeln, keine Godot-Nodes
/darstellung → Szenen, Sprites, UI
/daten      → JSON: Gebiete, Rezepte, Monster, Levelkurven
```

### Regel 2: Spielerdaten als ein einziges sauberes Objekt

Alle Spielerdaten (Skills, Inventar, Position, Quests) leben in **einem** serialisierbaren Objekt — nicht verteilt in der Spiellogik. Grund: Wenn du später Multiplayer willst, setzt du einen Server dahinter, ohne alles umzuschreiben.

```gdscript
class SpielerDaten:
    var skills: Dictionary   # {"bergbau": {"level": 12, "erfahrung": 4300}}
    var inventar: Array
    var position: Vector2
    var quests: Dictionary
```

---

## 9. Rechtliches — was erlaubt ist und was nicht

**Erlaubt (nicht schützbar):**
- Spielmechaniken jeder Art — Skills, Level, Erzabbau, Handwerkssysteme
- Das grundsätzliche Konzept "Charakter levelt Fähigkeiten"
- Genrekonventionen

**Verboten:**
- Namen, Grafiken, Musik, Texte, Icons aus anderen Spielen
- Eigenbegriffe anderer Werke — **kein "Mithril"** (Tolkien), keine RuneScape-Ortsnamen, keine Monsternamen aus bestehenden Spielen
- Assets ohne klare Lizenz

**Praktisch:** Erfinde eigene Namen für Metalle, Orte, Monster und Fähigkeiten. Nutze nur selbst erstellte oder eindeutig lizenzfreie Assets (z.B. CC0 von Kenney.nl oder OpenGameArt — Lizenz jeweils selbst prüfen und dokumentieren). Führe eine Datei `ASSETS.md` mit Herkunft und Lizenz jedes Assets. Das ist deine Absicherung, falls je jemand fragt.

---

## 10. Monetarisierung — Entscheidung später, Optionen jetzt

Entscheide das erst, wenn der Prototyp beweist, dass das Spiel Spaß macht.

**Empfohlen — RuneScape-Modell:** Grundbereich kostenlos, Abo öffnet die große Welt (mehr Gebiete, mehr Skills, mehr Inhalte). Fair, weil niemand Vorteile kauft, sondern nur Zugang. Passt zu deinem Wunsch, nicht permanent Neues nachliefern zu müssen.

**Alternative:** Basisversion kostenlos, Vollversion als Einmalkauf.

**Ergänzend:** Kosmetik, Komfort (mehr Speicherplätze, mehr Statistiken, eigene Wappen).

**Zu meiden:** Lootboxen und Zufallskäufe — in mehreren EU-Ländern reguliert oder verboten. Und wenn Kinder zur Zielgruppe gehören, gelten in der EU besonders strenge Regeln für Kaufmechaniken gegenüber Minderjährigen. Zwangsschleifen und Bettel-Mechaniken sind rechtlich riskant und beschädigen langfristig den Ruf des Spiels.

**Multiplayer nicht hinter eine Bezahlschranke stellen** — genau die Leute, die zahlen würden, bringen Freunde mit. Müssen die erst zahlen, stirbt der Modus.

---

## 11. Woche 1 — konkreter Plan

| Tag | Ziel |
|---|---|
| 1 | Godot installieren, Projekt anlegen, Kachelkarte mit ein paar Feldtypen |
| 2 | Spielerfigur, Bewegung per Mausklick |
| 3 | Rohstoffknoten (Baum, Erzader): anklicken → nach 3 Sekunden Ertrag |
| 4 | Inventar als Liste + einfache UI-Anzeige |
| 5 | Skill-System: Erfahrung sammeln, Levelaufstieg, Anzeige |
| 6 | Schmieden: Rezept aus JSON, Erz → Barren → Schwert |
| 7 | Speichern/Laden, erstes Monster, Testrunde |

Danach: selbst spielen, Magdalena spielen lassen, ehrlich bewerten. Erst dann weiterbauen.

---

## 12. Startprompt für Claude Code

Diesen Text kannst du direkt als ersten Auftrag verwenden:

> Erstelle ein neues Godot-4-Projekt für ein 2D-Top-Down-Spiel mit folgender Ordnerstruktur: `/logik` für reine Datenklassen ohne Godot-Node-Abhängigkeiten, `/darstellung` für Szenen und UI, `/daten` für JSON-Konfiguration.
>
> Baue als Erstes:
> 1. Eine Kachelkarte 40×40 mit den Feldtypen Gras, Wald, Fels, Wasser.
> 2. Eine Spielerfigur, die sich per Mausklick zum Zielfeld bewegt (einfaches A*-Pathfinding, Wasser und Fels nicht begehbar).
> 3. Eine Klasse `SpielerDaten` in `/logik`, die Skills, Inventar, Position und Quests als ein serialisierbares Objekt hält.
> 4. Rohstoffknoten als Szene: anklicken startet einen Timer, nach Ablauf gibt es einen Rohstoff plus Erfahrung im passenden Skill.
> 5. Levelkurve `benötigte_erfahrung(level) = floor(100 * level^1.8)`, ausgelagert in `/daten`.
>
> Halte die gesamte Spiellogik frei von Darstellungscode, damit ein späterer Wechsel der Grafikschicht möglich bleibt. Kommentiere auf Deutsch.

---

## 13. Visuelle Richtung

**Referenz:** isometrische Pixelart im Stil moderner Mobile-RPGs (Vorbild: der Screenshot von „Top Heroes"). Fachwerkdorf in 3/4-Ansicht, warme Farben, kleine Figuren mit klaren Silhouetten.

### Warum das gut passt

- Isometrie lässt ein 2D-Spiel räumlich wirken, ohne dass du je ein 3D-Modell brauchst
- Pixelart ist der einzige Stil, den ein Einzelentwickler realistisch selbst nachbessern kann
- Das Dorf funktioniert als zentraler Hub: Schmiede, Markt, Ausgänge zu den Ressourcengebieten

### UI-Muster, die du übernehmen solltest (Mechanik, nicht Grafik)

**Handwerks-Fenster:**
- Zutaten oben als Kästchen mit Menge und Häkchen, wenn vorhanden
- Ergebnis darunter, hervorgehoben
- Ein Blick genügt, um zu sehen, was noch fehlt

**Item-Tooltip:**
- Name + Seltenheitsstufe (gewöhnlich / selten / episch / legendär)
- Level-Anforderung sichtbar
- Attribute als Liste mit Plus-Werten
- Ein besonderer Effekt bei hohen Stufen
- Ein bis zwei Zeilen Flavourtext — das ist billig zu schreiben und wirkt enorm

**Inventar:** Raster mit Stapelmengen, farbliche Rahmen nach Seltenheit.

**Unten:** Lebens- und Energiebalken, Schnellzugriffsleiste mit Zahlen 1–9.

### Realistische Einschätzung zum Aufwand

Der Screenshot stammt von einem Studio mit eigenem Grafikteam. Für dich allein heißt das:

1. **Isometrisches Asset-Pack kaufen oder lizenzfrei nutzen** statt selbst zeichnen. Suchbegriffe: „isometric pixel art tileset medieval". Kenney.nl hat CC0-Material, itch.io hat viele günstige Packs — Lizenz immer prüfen und in `ASSETS.md` dokumentieren.
2. **Erst mit Platzhalter-Grafik bauen.** Farbige Rechtecke reichen, um zu testen, ob die Spielschleife Spaß macht. Grafik kommt zuletzt.
3. **Godot beherrscht isometrische TileMaps nativ** — im TileSet die Tile-Form auf „Isometric" stellen. Beim Pathfinding musst du dann in Kachelkoordinaten rechnen, nicht in Bildschirmkoordinaten.

### Wichtig zum Urheberrecht

Der Screenshot dient als **Stilreferenz, nicht als Vorlage zum Nachbauen**. UI-Anordnungen und Spielmechaniken darfst du übernehmen. Nicht übernehmen: konkrete Grafiken, Icons, Item-Namen wie „Flame Blade", Texte. Nimm eigene Namen — etwa „Glutklinge" statt „Flame Blade".

---

## 15. Die Welt von Skaldenfeld (nordische Ausrichtung)

Ein *Skalde* ist ein altnordischer Dichter, der Taten in Versen festhält. Das ist der rote Faden: Der Spieler steigt vom namenlosen Siedler zum besungenen Helden auf — jede Freischaltung ist eine neue Strophe seiner Saga.

### Ton und Stimmung

Raue Berge, Fjorde, lange Winter, Met und Feuerstellen. Nicht düster-brutal, sondern epische Aufbruchsstimmung. Der Winter ist Gegner und Taktgeber zugleich.

### Konsistente Namenswelt (alles selbst erfunden, keine fremde IP)

**Regionen (Beispiele, frei erweiterbar):**
- Espenhain — Startgebiet, ruhiger Wald
- Frosttal — erstes Bergbaugebiet, Kälte als Hürde
- Aschfjord — vulkanische Küste, Glutstahl-Quelle
- Nachtfels — Endgame-Höhlen, Nachterz
- Sternwacht — Gipfel, wo Meteoreisen (Sternerz) fällt

**Monster (Beispiele):**
- Frostkriecher, Höhlenwicht, Fjordbestie, Aschwolf, Sternwächter

**Flavour ohne fremde Begriffe:**
- Keine echten Götternamen (Odin, Thor …) verwenden — die sind zwar gemeinfrei, aber du willst eine *eigene* Welt. Erfinde eigene Sagengestalten, etwa „die Ahnenschmiede" oder „der Erste Skalde".
- Kein „Mithril", kein „Valyrischer Stahl" — deine Metalle heißen Froststahl, Glutstahl, Nachterz, Sternerz.

### Wie das die Systeme trägt

- **Saga-Fortschritt** statt nur „Level 30": Meilensteine bekommen Titel („Der den Winter überstand").
- **Tagesaufträge** werden zu „Aufträgen der Halle" — dieselbe Mechanik, nordischer Anstrich.
- **Achievements** werden zu „Strophen deiner Saga".

---

## 15b. Weltkarte & Navigation

Der Spieler reist zwischen den Regionen über eine **Weltkarte**. Zentral ist die Wegführung: Der aktuelle Quest-Schritt hat einen Zielort, und die Karte **markiert genau diesen einen Ort** mit einer pulsierenden Bake plus gestrichelter Route von der Spielerposition dorthin. So weiß der Spieler jederzeit, wo er hin muss, ohne Rätselraten.

**Datenlogik:**
- Jede Region und jeder Unterort hat feste Koordinaten in einer Kartendatei.
- Die Karte liest den aktiven Schritt aus `SpielerDaten`, nimmt dessen `ort`, und setzt Bake + Route dorthin. Kein fester Code pro Quest — die Markierung ergibt sich automatisch aus dem aktuellen Schritt.
- Nur das **aktuelle** Ziel wird markiert. Spätere Zielorte werden nicht vorab gezeigt (passt zum Verdecken künftiger Schritte).

**Zustände pro Ort:** Heimat, besucht, du-bist-hier, Ziel, gesperrt. Gesperrte Regionen zeigen ein Schloss und ihre Freischaltbedingung.

```json
{
  "aschfeld": { "region": "aschfjord", "x": 332, "y": 150, "name": "Aschfeld" },
  "aschfjord": { "x": 300, "y": 240, "name": "Aschfjord", "hub": "anleger" }
}
```

So bleibt die Navigation ein einziges System, das für jedes künftige Abenteuer automatisch funktioniert.

---

## 16. Offene Entscheidungen

- Namensfreigabe für „Skaldenfeld" (Marke, Domain, App-Stores) endgültig prüfen
- Zielgruppe: wenn Kinder dazugehören, beeinflusst das die Monetarisierung erheblich
- Konkretes Asset-Pack auswählen (nordisch/mittelalterlich, isometrisch)
- Kampf: Echtzeit mit Klick oder rundenbasiert
