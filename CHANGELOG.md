# Changelog – Skaldenfeld

Versionen nach `MAJOR.MINOR.PATCH`: 0.x bis zum ersten öffentlichen Release, Minor = Etappe/Feature,
Patch = Korrekturen, 1.0 nur nach Absprache. Jede Version hat ein Git-Tag `vX.Y.Z`.
Neueste Version oben. Spielseite: `heerfahrt.html` (Version steht im Titel).

## 0.7.196 — 26.12.2026
Freies Spiel: „1 gegen 1“ gegen Hrafnkel und den Rabenclan.

### Hinzugefügt
- **1 gegen 1:** Im Kriegsrat wählst du den Startplatz deines Gegners und seine Stärke: Leicht, Mittel oder Hart. Der Rabenclan baut, wächst in vier Rängen, besetzt Gebiete und greift dich an.
- **Stärke:** Er greift frühestens nach etwa 17, 12 oder 9 Minuten an. „Hart“ ist sehr schwer, darauf weist die Auswahl hin.
- **Karte meistern:** Gegen einen Gegner gehört sein Sieg dazu. Die Zielliste zeigt seinen Rang, seine Gebiete und ob er angreift.
- **Eigene Dörfer:** Spiele gegen einen Gegner werden getrennt vom friedlichen Dorf gespeichert.
- **Handy quer:** Der ganze Kartentisch passt ins Bild. Zielliste und Meldungen liegen nicht mehr hinter den Knöpfen.
- **„⌂ Start“** ist am Handy größer und leichter zu treffen.

### Bugs
- **Text:** „1 Gebiete besitzen“ heißt jetzt „1 Gebiet besitzen“.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), 43 neue. Ein neuer Test prüft alle Spieldateien auf fehlende Importe.
- Kampagne, Wochen-Herausforderung und friedliches Spiel rechnen genau wie vorher.
- Browser (Chromium und WebKit): sechs ganze Partien auf Zwillingsufer am Handy, Tablet und PC, die Zeit war großteils vorgespult.
- Nicht selbst geprüft: echte Geräte, ganze Partien im Browser auf Dreibund-Tal und Vierwinde.

### Danke
- Sebastian

## 0.7.195 — 26.12.2026
Freies Spiel: eine Feier beim Rangaufstieg, ein neuer Baum am Handy und eigene Speicherplätze je Karte.

### Hinzugefügt
- **Rang aufsteigen:** Drei Hammerschläge schmieden deinen neuen Schild, dazu Raketen über dem Dorf. Das Spiel steht so lange still, ein Tipp beendet die Feier.
- **Baum am Handy:** Jeder Rang ist eine eigene Seite mit Pfeilen, wechseln durch Antippen oder Wischen. Tablet und PC bleiben gleich.
- **Speichern:** Jede Karte hat ihre eigenen sechs Plätze, bisher galten sechs für alle Karten zusammen. Im Kriegsrat zeigt „💾 Laden“ alles nach Karten geordnet. Bisher Gespeichertes bleibt und steht bei seiner Karte.
- **Kürzere Wartezeiten im Freien Spiel:** Die letzten Gebiete auf Dreibund und Vierwinde kosten weniger Nahrung, Vierwinde verlangt weniger Krieger. Bronze, Stahl und Stahlwaffen schalten früher frei.
- **Admin, Social:** Pakete können einen Discord-Text und ein YouTube-Titelbild enthalten. „Auf Discord posten“ sendet nur auf Knopfdruck.

### Bugs
- **Hunger war eine Falle:** Bei Nahrung 0 halbierte sich auch die Ernte, man kam kaum mehr heraus. Im Freien Spiel bleibt die Ernte jetzt voll, alles andere geht weiter halb so schnell. Die Leiste zeigt bei Hunger auch, wie viel je Minute fehlt.
- **Kampf:** Krieger, Speerträger, Bogenschützen und Berserker bewegten sich schneller, als sie trafen. Jetzt gehört ein Stich, Hieb oder Schuss zu genau einem Treffer. Am Schaden ändert sich nichts.
- **Mission 5:** Das Frostherz zittert beim Herauskriechen nicht mehr, der Boden bebt nur noch am Anfang.
- **Kampagnenkarte:** Der Weg vom Eisriesen zum nächsten Akt lag auf dem Weg zwischen Mission 9 und 10. Jetzt führt er um die Orte herum.
- **Aufstieg:** In der Fußleiste stand bei freien Feldern das Wort „null“.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), 34 neue.
- 180 Durchläufe im Freien Spiel auf allen Karten und Startplätzen: alle geschafft.
- Browser (Chromium und WebKit) am Handy, Tablet und PC: Baum, Feier, Speichern und Laden.
- Nicht selbst geprüft: echte Geräte, Klang der Feier.

### Danke
- Sebastian

## 0.7.194 — 26.12.2026
Jeder Verkauf zeigt seinen Hinweis; die Besucher-Statistik trennt eigene Geräte ab.

### Hinzugefügt
- **Admin, Statistik-Website:** Knopf „Das ist mein Gerät“. Markierte Geräte und Geräte mit angemeldetem Testkonto stehen in einem eigenen Kasten und zählen sonst nirgends mit. Der Merker liegt nur auf dem Gerät und lässt sich wieder aufheben. Frühere Besuche werden nicht umgebucht.
- **Datenschutzerklärung (DE/EN):** nennt diesen Merker.

### Bugs
- **Handel:** Bei mehreren gleichen Verkäufen hintereinander kam nur ein Hinweis. Jetzt kommt er bei jedem Tipp, auch beim Kaufen, bei Söldnern, beim Schmied und beim Abriss.
- **Gebäude hinter einem anderen antippen:** Stand etwas Hohes davor, zum Beispiel eine Turm-Baustelle vor der Getreidefarm, wählte fast jeder Tipp das vordere. Jetzt gewinnt das Gebäude, das dem Finger am nächsten ist. Noch ein Tipp auf dieselbe Stelle wählt das dahinter. Gilt auf allen Karten.
- **Neue Vorkommen im Hafen:** Im Freien Spiel konnten Steine und Erz mitten zwischen Steg und Marktständen auftauchen. Diese Felder sind jetzt gesperrt. Schon vorhandene Vorkommen bleiben, wo sie sind.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), sieben neue.
- Browser (Chromium): fünf schnelle Verkäufe ergeben fünf Hinweise am iPhone, iPad und PC. Der Knopf „Das ist mein Gerät“ am iPhone und PC gesetzt, gezählt und wieder aufgehoben.
- Nicht selbst geprüft: echte Geräte.

### Danke
- Sebastian

## 0.7.193 — 26.12.2026
Freies Spiel: Auf dem iPad ist wieder alles zu sehen, die Zielliste klappt von selbst zu.

### Hinzugefügt
- **Zielliste „Karte meistern“:** klappt nach 12 Sekunden von selbst zu, auch nach dem Aufklappen. Erreichst du ein Ziel, geht sie am großen Bildschirm kurz auf.
- **Kriegsrat:** „Bauen“ und „Startvorräte“ stehen auf breiten Bildschirmen nebeneinander.
- **Vorrat im Gebiet:** Bei Holz steht jetzt „wächst nach“, bei Nahrung „erneuert sich“ statt einer Zahl. Stein und Erz zeigen weiter, wie viel noch da ist.

### Bugs
- **Eisen war nicht zu sehen:** Im Freien Spiel fehlten an neun Stellen sichtbare Vorkommen, meist Eisen (zum Beispiel im Westbruch). Jetzt liegt auf jeder Karte für jeden Rohstoff eine Gruppe Brocken, auch in laufenden Dörfern. Die Kampagnen-Karten sind unverändert.
- **Kriegsrat am iPad abgeschnitten:** Im Querformat verdeckte die Fußleiste den unteren Teil der Karten und der Startvorräte. Der Kartentisch nimmt jetzt nur noch den Platz, der wirklich frei ist.
- **Hafenarbeiter versanken im Steg:** Zeigte der Steg nach hinten, steckten sie an jedem Übergang bis zur Hüfte in den Brettern und liefen durch den Kran. Jetzt gehen sie auf den Planken und am Kran vorbei, auf allen Karten.

### Getestet
- Alle Tests grün (`node tests/lauf.js`).
- Browser (Chromium) in 14 Größen, darunter fünf iPads im Querformat: Am iPad ist nichts mehr verdeckt. Hafenarbeiter an zwei Stegen in Einzelbildern geprüft.
- Nicht selbst geprüft: echtes iPad.

### Danke
- Sebastian

## 0.7.192 — 26.12.2026
Freies Spiel: Die Regeln sind jetzt im Spiel erklärt.

### Hinzugefügt
- **Freies Spiel, „❓ Regeln“:** Ein Fenster erklärt auf sechs kurzen Karten, worum es geht: Gebiete holen, Aufstieg, Karte meistern, Holz/Stein/Erz und Speichern. Der Knopf steht im Kriegsrat und im Spiel (am Handy im ⋯-Menü).
- Das Fenster öffnet sich nie von selbst. Ein kleiner Punkt am Knopf zeigt, dass man es noch nicht gelesen hat. Solange es offen ist, steht das Spiel still.
- Die Zahlen darin kommen direkt aus dem Spiel und bleiben so immer richtig.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), Texte auf Deutsch und Englisch.
- Browser (Chromium) in vier Größen (PC, iPad, Handy hoch und quer): öffnen, schließen, Pause, Punkt am Knopf.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.191 — 26.12.2026
Freies Spiel: Nach dem Meistern einer Karte hat das nächste Dorf dort neue Bedingungen.

### Hinzugefügt
- **Neue Bedingungen nach dem Meistern:** Hast du eine Karte gemeistert, verlangen die Gebiete beim nächsten Dorf etwas anderes, und auch die Reihenfolge von leicht bis schwer ändert sich. Bis zum nächsten Meistern bleiben die Bedingungen gleich, auch wenn du neu beginnst.
- Laufende Dörfer behalten ihre Bedingungen.
- **Aufstieg, gesperrte Gebäude am Bauplatz:** Im Bau-Menü stehen jetzt auch Gebäude, die hier passen, aber noch nicht freigeschaltet sind. Ein Tipp führt zum passenden Feld im Baum. Dasselbe gilt für Bedingungen eines Gebiets, die noch gesperrt sind.
- **Wo gibt es Erz?** Der Baum und das Bau-Menü nennen die Gebiete mit Erz oder Hafen, eigene zuerst.

### Geändert
- **Dreibund-Tal, Schneekamm:** hat jetzt auch Kupfererz und Zinnerz, auch in laufenden Dörfern.
- **Gleicher Kopf in allen Menüs:** Freies Spiel und Rangliste haben jetzt oben Logo, „⌂ Start“ und Titel wie die Kampagne. So kommst du überall auf dieselbe Weise zurück.
- **Schneegebiete:** Erz und Felsboden sind dort jetzt auch verschneit, auf allen Karten.

### Bugs
- **Erz war im „Aufstieg“ unsichtbar:** Solange die Mine gesperrt war, sahen Erzbrocken aus wie gewöhnliche Steine und fehlten in der Liste der Rohstoffe. Jetzt sind sie von Anfang an zu sehen.
- **Falscher Text:** „Eisen wächst gerade nicht nach“ gab es auch in der Kampagne. Nachwachsen kann nur Holz; Metall wird jetzt „nicht hergestellt“, Stein und Erz werden „nicht abgebaut“.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), darunter: 40 verschiedene Runden auf jedem der neun Startplätze lassen sich mit und ohne „Aufstieg“ ganz erobern.
- Browser (Chromium): neu beginnen ohne Meistern, meistern und danach neu beginnen, im Spiel und über den Kriegsrat.
- Nicht selbst geprüft: echtes iPad/iPhone und ein ganzes Spiel ohne Hilfen.

### Danke
- Sebastian

## 0.7.190 — 25.12.2026
Freies Spiel: jedes Gebiet hat eigene Bedingungen, Karten lassen sich meistern, eigene Zwischenziele. Dazu ein Fehler beim Antippen von Bauplätzen behoben.

### Hinzugefügt
- **Eigene Bedingungen je Gebiet:** Im Freien Spiel verlangt jedes Gebiet etwas anderes, zum Beispiel 8 Krieger, einen Steinbruch auf Stufe 2, 24 Bewohner, eine Zahl eigener Gebiete oder Clan-Ruhm aus der Kampagne. Dazu kommen Kosten in Nahrung, Holz, Stein, Metall oder Silber. Das letzte Gebiet ist das schwerste. Im Gebiet steht, was erfüllt ist und was fehlt.
- **Karte meistern:** Alle Gebiete besitzen, Langhaus auf Stufe 3 und beim „Aufstieg“ alle Felder frei. Eine Zielliste zeigt den Stand und das nächste Gebiet. Im Kriegsrat steht auf jeder Karte, wie oft du sie gemeistert hast. Jedes Dorf zählt einmal.
- **Zwischenziele im Aufstieg:** Bis zu drei Felder lassen sich als Ziel setzen, auch gesperrte. Das Spiel zeigt, wie viele Felder noch fehlen und was als Nächstes zu tun ist.
- **Zwei Dörfer je Karte:** „Alles offen“ und „Aufstieg“ haben jeweils ein eigenes Dorf mit eigenem „Weiterspielen“. Bestehende Aufstiegs-Dörfer ziehen von selbst um.
- **Aufstiegs-Baum:** Verbindungen sind breiter, heller und haben Pfeile. Die Linien zum gewählten Feld leuchten blau.

### Bugs
- **Bauplatz ließ sich nicht antippen:** Stand ein Gebäude schräg davor, öffnete der Tipp auf den leeren Platz immer das Gebäude. Das betraf Plätze auf fast allen Karten, auch in der Kampagne. Jetzt gewinnt der leere Platz.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), darunter: Alle neun Startplätze lassen sich mit und ohne „Aufstieg“ bis zum letzten Gebiet erobern, ohne Sackgasse.
- Browser (Chromium): jeder leere Bauplatz auf allen neun Karten angetippt. Neue Funktionen in drei Größen (PC, iPad, Handy), Deutsch und Englisch.
- Nicht selbst geprüft: echtes iPad/iPhone und ein ganzes Spiel ohne Hilfen; die Mengen sind ein erster Vorschlag.

### Danke
- Sebastian

## 0.7.189 — 25.12.2026
Freies Spiel mit Aufstieg: klein beginnen und Gebäude und Krieger Rang für Rang freischalten.

### Hinzugefügt
- **Freies Spiel, „Aufstieg“:** Neuer Schalter im Kriegsrat. „Alles offen“ bleibt wie bisher. Mit „Aufstieg“ beginnst du als Siedlung und schaltest in einem Baum mit 24 Feldern frei: Rang 1 Siedlung, 2 Dorf, 3 Festung, 4 Stadt. Weitere Ränge lassen sich jederzeit anhängen.
- **Ziele statt Kosten:** Jedes Feld hat ein eigenes Ziel, zum Beispiel 4 Krieger, 10 Bronze im Lager oder ein Gebiet mit Hafen. Ein erreichtes Ziel bleibt erreicht, auch wenn die Waren danach ausgegeben sind.
- **Im Spiel:** Ein Knopf zeigt den Rang und wie viele Felder bereit sind. Bei gesperrten Ausbaustufen führt ein Knopf direkt zum passenden Feld.
- Der Fortschritt wird mit dem Dorf gespeichert, auch auf den Speicherplätzen. Dörfer von früher spielen unverändert mit „Alles offen“ weiter.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), darunter: Jedes Ziel ist auf allen drei Karten und jedem Startplatz erreichbar, und der ganze Baum ergibt genau das, was „Alles offen“ erlaubt.
- Browser (Chromium) in vier Größen (PC, iPad, Handy hoch und quer), Deutsch und Englisch: wählen, freischalten, schließen, neu laden, neu beginnen.
- Nicht selbst geprüft: echtes iPad/iPhone und ein ganzes Spiel von Anfang bis Rang 4 ohne Hilfen.

### Danke
- Sebastian

## 0.7.188 — 25.12.2026
Freies Spiel ohne Ende: Ist Stein oder Erz aufgebraucht, taucht anderswo ein neues Vorkommen auf.

### Hinzugefügt
- **Freies Spiel, neue Vorkommen:** Zwei Minuten nachdem ein Stein- oder Erzvorkommen leer ist, erscheint in einem anderen Gebiet ein gleich großes, sichtbar als neue Felsen. Eigene Gebiete kommen zuerst dran. Eine Meldung zeigt den Ort, ein Tipp darauf führt hin.
- Die Kampagne bleibt unverändert, dort sind Stein und Erz weiter begrenzt.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), darunter: 40 Runden hintereinander, die Gesamtmenge auf der Karte bleibt genau gleich, auch nach Speichern und Laden.
- Browser (Chromium) in PC-Größe: neues Vorkommen erscheint und wird von einem Steinbruch abgebaut.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.187 — 25.12.2026
Speichern und Laden im Freien Spiel, stärkere Bogenschützen mit Kurzschwert.

### Hinzugefügt
- **Freies Spiel, Speichern und Laden:** sechs Speicherplätze mit eigenem Namen, im Spiel über 💾, im Kriegsrat über „Laden“. Vor dem Überschreiben, Löschen und Verlassen wird nachgefragt. Die Plätze wandern mit dem Konto auf andere Geräte.
- **Bogenschützen mit Kurzschwert:** Steht der Gegner direkt vor ihnen, wandert der Bogen auf den Rücken und sie kämpfen mit dem Schwert (Angriff 8, Rüstung +1).
- **Stärkerer Bogen:** Angriff 9 statt 7, schnellere Schüsse (1,3 statt 1,6 Sekunden), 55 statt 45 Lebenspunkte. Die Kosten bleiben bei 30 Holz. Der Nahkampfwert steht bei der Ausbildung dabei.
- **Admin „Lokale KI“:** Der Kasten „Heute“ lässt sich auf Alle, Cluster oder KI 3 umstellen.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), darunter neue Tests für Speicherplätze, Bogen und Schwert.
- Browser (Chromium) in PC- und iPhone-Größe: speichern, laden, überschreiben, löschen, Laden aus dem Kriegsrat.
- 20 Probekämpfe gegen 10 Rabenkrieger: 5 Axtkrieger mit 3 Bogenschützen gewinnen jetzt alle, vorher keinen.
- Balance mit simulierten Durchläufen in Mission 3 und 5: gleich viele oder mehr Siege.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.186 — 25.12.2026
Das Freie Spiel ist da: eigene Karten, Startplatz wählen und in Ruhe bauen.

### Hinzugefügt
- **Freies Spiel, Teil 1:** neue Karte auf dem Startbildschirm. Im Kriegsrat wählst du Karte, Startplatz und Startvorräte. Gegner und Verbündete folgen.
- **Drei neue Karten:** Zwillingsufer (sofort offen), Dreibund-Tal (nach Akt 1), Vierwinde (nach Akt 2). Auf jeder lässt sich jedes Gebäude bis zur letzten Stufe bauen, mit Häfen, Handelsposten und allen Erzen.
- **Weiterspielen:** Je Karte bleibt ein Dorf gespeichert und wandert mit dem Konto auf andere Geräte. „Neu beginnen“ fragt vorher nach.
- **Admin „Lokale KI“:** Schätzzeit mit Balken, Zeilen je Datei, aktuelle Stelle und Tempo, dazu Code und Auftrag zum Aufklappen.

### Bugs
- Admin „Lokale KI“: Laufende Aufträge tauschten ständig die Plätze.
- Testwerkzeug für die Balance: In Mission 5 kam die Mine viel zu spät, weil Holz immer für anderes verbraucht wurde.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), darunter: jeder Startplatz bleibt friedlich, jedes Gebäude ist auf jeder Karte baubar.
- Browser (Chromium) in PC-, Tablet- und iPhone-Größe: Auswahl, Start, Speichern, Weiterspielen, Hafen.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.185 — 25.12.2026
Admin: neue Seite „Lokale KI“ zeigt, wie ausgelastet die KI-Rechner sind und woran sie gerade arbeiten.

### Hinzugefügt
- **Admin „🖥️ Lokale KI“:** Auslastung, Speicher und Temperatur je Grafikkarte, laufende Aufträge zum Mitlesen, letzte Aufträge mit Ergebnis, Übersicht für heute und die letzten 24 Stunden.
- **Meldeweg:** `POST /api/extern/ki-status` mit eigenem Schlüssel (nur als Prüfsumme gespeichert), höchstens 60 Meldungen je Minute. Mitgelesene Texte liegen nur im Arbeitsspeicher, auf der Platte bleibt die Liste der Aufträge für 30 Tage.

### Bugs
- Menüleiste im Admin am Handy: zwei Reihen zu fünf Punkten, damit nichts abgeschnitten wird.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), darunter Zugang, Bremse, Bewertung und Neustart.
- Browser (Chromium) in PC-, iPhone- und 360-px-Größe mit echten Meldungen.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.184 — 25.12.2026
Das Frostherz flieht in Mission 4 und wird in Mission 5 zum Endgegner von Akt 1.

### Hinzugefügt
- **Mission 4:** Das Frostherz stirbt nicht mehr. Schwer verwundet dreht es sich um und stapft nach Norden davon.
- **Mission 5, neuer Endkampf:** Wird das Siegel geöffnet, reißt der Boden auf und das Frostherz kriecht aus dem Loch (560 Lebenspunkte, Angriff 26, unter einem Drittel gerät es in Wut). Erst wenn es zerspringt, ist Akt 1 gewonnen.
- **Neue Zwischenszene** beim Erwachen, neue Schlussszenen für Mission 4 und 5, dazu neue Sätze des Erzählers (Deutsch und Englisch).
- **Gang des Frostherzes:** Die Tatzen stehen fest am Boden, es hat eine Rückenansicht, wirbelt Schnee auf und hinterlässt Spuren.
- **Marschierende Figuren** setzen ihre Schritte nach dem wirklich gegangenen Weg und drehen sich ruhig um.
- **Spielstände:** Wer das Siegel schon geöffnet hat, dem erwacht das Frostherz nachträglich. Gewonnene Missionen bleiben gewonnen.
- **Website:** Das Frostherz wird bei den Missionen 4 und 5 genannt.

### Bugs
- Marschierende Soldaten zitterten auf der Stelle.
- Am Handy ragte die Sprechblase des Frosts rechts aus dem Bild.
- Das Ziele-Fenster bleibt im Endkampf zugeklappt, sonst verdeckte es den Gegner.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), darunter neue Tests für Flucht, Erwachen, alte Spielstände und feste Tatzen.
- Browser (Chromium) in PC- und iPhone-Größe: beide Missionsenden, Erwachen, Kampf und Wut, mit hingestellter Truppe.
- Balance mit simulierten Durchläufen: 10 von 12 Läufen in Mission 5 gewonnen, einer knapp über der Zeitgrenze.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.183 — 25.12.2026
Startbildschirm: Die Bilder auf den Karten treten hinter die Schrift zurück.

### Hinzugefügt
- **Bildkarten am Startbildschirm** (Weiterspielen, Kampagne, Wochen-Rangliste): Hintergrundbilder auf 70 % und leicht weichgezeichnet, damit Titel und Knopf klar davor stehen.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`).
- Browser (Chromium) in PC- und iPhone-Größe.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.182 — 25.12.2026
Das neue Freie Spiel ist angekündigt, und fliehende Gegner zittern nicht mehr.

### Hinzugefügt
- **Website, Fahrplan:** „Freies Spiel: Karte und Gegner selbst wählen oder in Ruhe bauen“ steht unter „in Arbeit“ (Deutsch und Englisch).
- **Kampagnenkarte:** Der alte Link „Freies Spiel (Espenhain-Tal, alles offen)“ ist entfernt, das neue Freie Spiel ersetzt ihn. Gespeicherte Dörfer bleiben erhalten, die Adresse `?karte=<id>` funktioniert weiter.

### Bugs
- **Filmszenen, fliehende Gegner:** Vor der Flucht zitterten alle Figuren mehrere Sekunden hin und her (z. B. Hrafnkel am Ende von Mission 3). Jetzt stehen sie ruhig und zucken kurz vor dem Loslaufen einmal zusammen.

### Getestet
- Alle Tests grün (`node tests/lauf.js`), neuer Test für ruhiges Stehen vor der Flucht mit Gegenprobe.
- Browser (Chromium): Fahrplan in PC- und Handygröße, Kampagnenkarte, Filmszene von Mission 3.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.181 — 25.12.2026
Website: Das Frostherz steht jetzt als Endgegner von Akt 1 über dem Eisriesen.

### Hinzugefügt
- **Website, Endgegner-Bühne für das Frostherz** (Mission 4, Deutsch und Englisch): Text links, Bestie rechts, silberner Balken, pulsierendes Herz. Der Eisriese bleibt als größerer Endgegner von Akt 2 darunter.
- **Option `ohneSchatten`** in `zeichneFrostbestie` für freigestellte Bilder.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`).
- Browser (Chromium) in PC-, Tablet- und Handygröße, kein seitliches Scrollen.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.180 — 25.12.2026
Admin: Social-Pakete können jetzt auch normale YouTube-Videos enthalten.

### Hinzugefügt
- **YouTube-Video in Social-Paketen** (`"art": "video"` im YouTube-Teil): Querformat 1920×1080 bis 10 Minuten, mit eigenem Vorschaubild. So ein Paket zählt nur für YouTube, nicht für Instagram. Shorts bleiben unverändert.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`).

### Danke
- Sebastian

## 0.7.179 — 25.12.2026
Zwei Bosse in neuem Gewand: das Frostherz und der Eisriese.

### Hinzugefügt
- **Frostherz neu gezeichnet** (`src/darstellung/frostbestie.js`, eine Zeichnung für Karte und Filmszene): geduckte Bestie aus dunklem Eis mit Hörnern, Rückenstacheln und schlagendem Herz, gut doppelt so hoch wie ein Krieger. Die Fjordbestie in Espenhain sieht genauso aus.
- **Boss-Balken für das Frostherz** (Mission 4, nur Karte „frostpass“): schmaler als beim Eisriesen, mit silbernem Rahmen und kurzem Auftritt. Neue Felder `klein` und `karten` in `src/logik/endgegner.js`.
- **Eisriese neu gezeichnet:** fast schwarzes Eis, Hörner, Schulterplatten, leuchtende Risse und ein grimmiges Gesicht. In der Wut glühen die Risse orange. Werte und Bewegungen sind unverändert.
- **Website und Social-Beitrag:** Bilder mit dem neuen Eisriesen.

### Bugs
- **Boss-Balken am quer gehaltenen Handy:** Bei offenem Ziele-Fenster rutschte er unter den Bildrand.
- **Bosse im Kampf kaum zu erkennen:** Das Aufblitzen bei Treffern übermalte sie fast ständig rot oder weiß, jetzt ist es viel schwächer.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser (Chromium): Kampf in Mission 4 und 10 in PC- und iPhone-Größe, Mission 4 auch in iPad-Größe, Filmszenen in PC-Größe, Website.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.178 — 24.12.2026
Website: Der Text zum Eisriesen stimmt jetzt mit dem Spiel überein.

### Hinzugefügt
- Nichts Neues im Spiel.

### Bugs
- **Text zum Eisriesen auf der Website (DE/EN):** Dort stand, nur Speere könnten ihn aufhalten. Alle Truppen können ihn verletzen, Speere treffen ihn am härtesten.

### Getestet
- Alle Tests grün (`node tests/lauf.js`).

### Danke
- Sebastian

## 0.7.177 — 24.12.2026
Der Eisriese wird ein richtiger Endgegner.

### Hinzugefügt
- **Eisriese neu gezeichnet** (`src/darstellung/eisriese.js`, eine Zeichnung für Karte, Filmszene und Vorfilm):
  - Etwa viermal so hoch wie ein Krieger, mit kantiger Faust und Eiskeule. Er stapft durch das Riesengrab, holt aus und schlägt auf den Boden, mit Schneestaub und Fußspuren.
  - Bäume und Einheiten vor ihm verdecken ihn, eigene Einheiten hinter ihm scheinen durch und bleiben antippbar.
- **Endgegner-Balken** (`endgegner.js` in `src/logik` und `src/darstellung`): Name, Lebenspunkte, nachziehender Schaden und Auftritt mit Schriftzug. Sichtbar nur in seiner Nähe oder im Kampf, nie durch den Nebel.
- **Wut** unter einem Drittel Leben: +30 % Angriff, Schläge 15 % schneller, am Balken und am Riesen zu sehen (`wut` in `einheiten.json`).
- **Hrafnkel in der Rabenwacht** (nur Mission 10, freiwillig): Er flieht, wenn er besiegt ist, und gibt einmal 25 Ruhm. Neue Überschreibung `aendern.gegner` je Mission.
- **Website:** Endgegner-Bühne bei Akt 2, Deutsch und Englisch.
- **Social-Pakete:** eigene Beiträge (`paket.py post`), auf Wunsch mit Musik.

### Bugs
- **Eisbrocken in der Filmszene:** Beim Zerspringen schwebten dünne Linien in der Luft.
- **Website auf dem Tablet quer:** Die Sprachauswahl war rechts abgeschnitten.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Durchläufe von Mission 10 vorher und nachher: weiterhin schaffbar, zu frühe Angriffe kosten durch die Wut mehr Zeit.
- Browser (Chromium), Desktop, Tablet und iPhone-Größe: Kampf bis zum Sieg, Vorfilm, Website.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.176 — 24.12.2026
Admin: YouTube als eigener Kanal, Shorts in den Social-Paketen.

### Hinzugefügt
- **YouTube unter „Kanäle“** neben Instagram: eigener Haken „gepostet“, Filter und Tagesstand (Abonnenten, Aufrufe, Videos).
- **YouTube-Short in jedem neuen Release-Paket** (`werkzeuge/social/paket.py`): Titel, Beschreibung, Schlagwörter und Kommentar-Vorschlag auf Deutsch und Englisch, mit Kopieren-Knöpfen. Der Short ist ein vorhandener Clip (höchstens 60 s, 1080×1920).
- Ältere Pakete ohne YouTube-Teil bleiben unverändert und zählen dort nicht als offen.
- `POST /api/extern/social-status` nimmt auch `kanal: "youtube"` an. Anleitungen in `server/MELDEN-FUER-MUSE.md` und `server/ADMIN-API.md` ergänzt.

### Bugs
- **Social-Texte brachen nach Abkürzungen ab** (z. B. „z. B.“): Der Punkt gilt dort nicht mehr als Satzende.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release), neue Tests für Kanal, Pakete und Texte.
- Browser (Chrome): alle Kopieren-Knöpfe, Short ansehen und herunterladen, im Admin und in der eingeschränkten Social-Ansicht.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.175 — 24.12.2026
Admin: Bereich „Links“.

### Hinzugefügt
- **„🔗 Links“ im Admin:** alle wichtigen Adressen als Kacheln in Gruppen, ein Klick öffnet sie in einem neuen Tab. Benutzername mit Kopieren-Knopf, Suche ab 9 Einträgen.
- Links hinzufügen, bearbeiten, ordnen und löschen, auch am Handy. Startbelegung mit 11 öffentlichen Adressen.
- Es werden **keine Passwörter** gespeichert. Auf Wunsch gibt es einen Knopf zum Passwort-Manager.
- `GET`/`POST /admin/api/links`, nur mit Admin-Sitzung: nur https, http und mailto, Obergrenzen, Bremse, Schutz gegen gegenseitiges Überschreiben auf zwei Geräten. Gespeichert in `admin-links.json`, in der Sicherung enthalten.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release). 13 neue Tests in `tests/admin-links.test.js`; Gegenprobe mit geschwächter Adressprüfung: rot.
- Browser (Chromium), Desktop und iPhone-Größe: ansehen, hinzufügen, ordnen, löschen, Konflikt zwischen zwei Geräten.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.174 — 24.12.2026
Julzeit auch auf der Website.

### Hinzugefügt
- **Website in der Julzeit** (`web/index.html`, `web/en.html`), automatisch vom 20.12. bis 6.1. nach Gerätedatum, danach unverändert wie vorher:
  - Gruß „❄️ Gleðileg jól – Frohe Weihnachten“ bzw. „Merry Christmas“ im Kopfbereich.
  - Doppelt so viele und etwas größere Schneeflocken, mit Obergrenze für schwache Geräte.
  - Abschnitt „Julzeit im Spiel“ mit Bild und Spielknopf. Das Bild lädt nur in der Julzeit.
- Neuer Test `tests/website-jul.test.js`: beide Sprachen gleich aufgebaut, alles standardmäßig versteckt, Datumsregel gleich der im Spiel.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser (Chromium), Desktop und iPhone-Größe, Deutsch und Englisch, auch mit Datum nach dem 6.1.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.173 — 24.12.2026
Flagge in der Rangliste für alle, Land im Konto wählbar.

### Hinzugefügt
- **Land wählen:** Im Konto-Menü gibt es „🌍 Land“ mit allen Ländern und „Kein Land zeigen“. Eine Wahl hält immer und wird nie durch einen erratenen Wert überschrieben (Feld `landWahl` am Konto, alte Konten bleiben gültig).
- Neuer Endpunkt `POST /api/rangliste/land` (nur angemeldet, Kopf `X-Skaldenfeld`, höchstens 512 Byte, eigene Bremse, feste Länderliste in `src/logik/laender.js`).
- Datenschutzseite (DE/EN) um das frühere Speichern und die Wahlmöglichkeit ergänzt.

### Bugs
- **Eigene Zeile ohne Flagge:** Das Land wurde erst beim Einsenden eines Ergebnisses gespeichert. Wer vor v0.7.155 gespielt hatte, hatte deshalb keine Flagge. Jetzt merkt es sich das Spiel schon beim Öffnen der Rangliste.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release). 4 neue Tests; Gegenprobe ohne den Endpunkt: rot.
- Browser (Chromium), Desktop und iPhone-Größe: Flagge erscheint beim Öffnen, Land ändern und ausblenden.
- Nicht selbst geprüft: echtes iPad/iPhone.

### Danke
- Sebastian

## 0.7.172 — 24.12.2026
Julschmuck: Mützen für alle, Julbaum und Julbock neben der Halle.

### Hinzugefügt
- Julbaum und Julbock richten sich jetzt nach dem Steinsockel der größeren Hallen (`julHallenRand()` in `src/logik/weihnachten.js`).

### Bugs
- **Bewohner ohne Zipfelmütze:** Jeder vierte Bewohner trägt sonst einen Eisenhelm und behielt ihn auch in der Julzeit. Jetzt tragen alle Bewohner die Mütze.
- **Julbaum und Julbock standen mitten in der Halle:** Sie verdeckten Wand und Dach. Jetzt steht der Baum links und der Bock rechts neben der Halle, in jeder Ausbaustufe mit Abstand.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release). Neue Tests für beide Fehler.
- Browser (Chromium): alle drei Hallenstufen, alle vier Bewohner-Kleider und Mission 1 angesehen.

### Danke
- Sebastian

## 0.7.171 — 24.12.2026
Spielmusik wieder wie vorher.

### Hinzugefügt
- **MP3-Musikstücke aus dem Spiel genommen** (aus v0.7.167/v0.7.168): Die KI-erzeugten Stücke waren nur für den Trailer gedacht. Im Spiel läuft wieder die bisherige, selbst erzeugte Musik (Trommel, Harfe, Flöte; ruhig bzw. Kampf).
  - `src/darstellung/ton.js` und `src/logik/tonplan.js` wieder exakt wie vor v0.7.167, `musikOrt`-Aufrufe in `heerfahrt.js` entfernt.
  - `src/ton/musik/*.mp3` und `tests/musik.test.js` entfernt. Der Trailer behält seine Musik.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser (Chromium): Die Musik-Taktschleife läuft, keine MP3-Anfragen, keine Seitenfehler.

### Danke
- Sebastian

## 0.7.170 — 23.12.2026
Schnee auch auf dem Anmeldebildschirm.

### Hinzugefügt
- **Julschnee auf dem Anmeldebildschirm** (`schneeAnmeldung()` in `src/darstellung/schnee.js`): Das Schnee-Canvas liegt im Anmelde-Overlay, über dem Hintergrund und unter dem Anmeldefenster. Alle Felder bleiben bedienbar.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser (Chromium) mit `?konto=pflicht`, Desktop und iPhone-Größe: Schnee läuft, das Anmeldefenster liegt oben, keine Seitenfehler.

### Danke
- Sebastian

## 0.7.169 — 23.12.2026
Julzeit: Weihnachtsschmuck vom 20.12. bis 6.1.

### Hinzugefügt
- **Julzeit** (`src/logik/weihnachten.js`): automatisch vom 20.12. bis einschließlich 6.1. nach Gerätedatum, abschaltbar pro Gerät (localStorage `skaldenfeld-jul`).
- **Schneefall** (`src/darstellung/schnee.js`, Logik `src/logik/schneefall.js`):
  - Ein Overlay-Canvas für Startseite, Kampagnenkarte und Mission, nicht anklickbar.
  - Höchstens ca. 20 fps, Flockenzahl nach Fläche (24–110). Ruht im Hintergrund, Standbild bei „weniger Bewegung“.
  - In der Mission unter Kopfzeile, Knöpfen und Fenstern. Auf Start und Kampagne blendet er aus, solange ein Fenster offen ist.
- **Gruß** auf der Startseite: „❄️ Gleðileg jól – Frohe Weihnachten“ bzw. „Merry Christmas“.
- **Schalter** „❄️ Weihnachtsschmuck“ in den Einstellungen der Startseite, wirkt sofort.
- **Julmützen** (`src/darstellung/julschmuck.js`): rote Zipfelmütze für Jarl und Bewohner. Krieger, Speerträger, Berserker, Bogenschützen, Hrafnkel und Gegner bleiben unverändert.
- **Julbaum, Julbock und Laternen** an der Halle (Laternen auch am Wohnhaus). Reine Deko innerhalb des Hallenfelds, kein Spielobjekt; Karten, Bauplätze und Spielstände unverändert.
- Neue Tests in `tests/weihnachten.test.js`: Zeitraum und Schalter, Flockenzahl und -bewegung, Mützenregel, Baum und Bock im Feld und nicht auf der Halle, Laternen.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser (Chromium), Desktop und iPhone-Größe: Startseite, Einstellungen, Mission 1, jeweils mit und ohne Schmuck, keine Seitenfehler.
- Nicht selbst gesehen: echtes iPad/iPhone, Halle Stufe 2 und 3.

### Danke
- Sebastian

## 0.7.168 — 23.12.2026
Neue Kampfmusik.

### Hinzugefügt
- **Kampfmusik** ersetzt den Platzhalter: nordischer Folk mit Tagelharpa, Nyckelharpa, Drehleier und Rahmentrommeln, mittleres Tempo (Variante 322, lokal KI-erzeugt mit ACE-Step, Apache 2.0). Lautheit wie die anderen Stücke, 2,5 s Rand-Blenden.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Pegel gemessen (RMS 0,14, Spitze 0,61, 45 s). Gegenprobe: Die Datei stammt aus Variante 322.

### Danke
- Sebastian

## 0.7.167 — 23.12.2026
Echte Musik im Spiel.

### Hinzugefügt
- **Musikstücke statt Klangschleife:** Titel, Dorf, Frost und Kampf als MP3 (`src/ton/musik/`, je 45 s), lokal KI-erzeugt mit ACE-Step (Apache 2.0), nur Instrumente.
  - Startseite und Kampagnenkarte spielen die Titelmelodie. In der Mission kommt Kampfmusik bei Kampfstimmung, Frostmusik ab 50 % Frost im Bild, sonst Dorfmusik (`musikStueck()` in `src/logik/tonplan.js`).
  - Abspieler in `src/darstellung/ton.js`: lädt erst bei Bedarf, höchstens 2 Stücke im Speicher, 2,5 s Überblendung, höchstens ein Wechsel alle 8 s (Kampf sofort).
  - Nahtlose Runden: Jede neue Runde beginnt 2,5 s vor dem Ende der alten, kein Loch an der Schleifenstelle.
  - Folgt dem Musikregler und „stumm“. Die alte Klangschleife bleibt als Rückfall, falls ein Stück nicht lädt.
- Neuer Test `tests/musik.test.js`.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser (Chromium): Startseite lädt `titel.mp3`, die Einführung `dorf.mp3`. Die zweite Runde startet bei 42,8 s überlappend, keine Seitenfehler.
- Nicht selbst geprüft: Abspielen auf iPad/iPhone.

### Danke
- Sebastian

## 0.7.166 — 22.12.2026
Filmszenen für Akt 2, Nebel in Mission 6, Verbesserungen an Akt 1.

### Hinzugefügt
- **Filmszenen Akt 2** (M6–M10, Anfang und Ende), Hrafnkel und der Frost als Paar.
  - Neue Szenenfiguren: Speerträger, Berserker, Eisriese, Händlerschiff, Rabenschiff.
  - Neue Schritte: `nebel`, `glanz` (Stahlglanz), `beben`.
- **Eisriese-Fall** (M10 Ende), Zeichnung aus Körperteilen:
  - Ablauf: Wanken (Drehung um den Fuß), Einknicken, Keule fällt, leuchtende Risse, Blitz, Zeitlupe, Bruch in 24 eigene Stücke (Voronoi, feste Saat), Staub, Trümmerhaufen.
  - Nie gestaucht, der rote Ring verschwindet beim Fall.
  - Steht neben der Höhle, nicht darauf. Neuer Test für alle großen Szenenfiguren.
- **Nebel im Spiel (M6)** über `atmosphaere.nebel` in `kampagne.json` (`src/logik/atmosphaere.js`, `src/darstellung/nebel.js`).
  - Nur Stimmung (Overlay, nicht anklickbar), dünner sobald der Hafenmarkt dem Spieler gehört.
  - Höchstens ca. 20 fps, ruht bei reduced-motion.
- **Frost-Nest (M7)** zerbricht sichtbar, **Stahlglanz (M8)** über Jarl und Kriegern.
- **M5 Ende:** Hrafnkel flieht per Rabenschiff (1,7-fach) von der Aschenküste in den Nebel vom Meer. Neuer Test: Keine Flucht in einer Szene führt durch Spielerland oder auf den Spieler zu.
- **Hrafnkel** größer (×1,25 im Spiel, ×1,4 in Szenen), mit rotem Umhang und Rabenbanner. Nur Optik.
- **Händlerschiffe** als Knarr: bauchig, gestreiftes Segel, Kisten, keine Schilde. Eigene Schiffe bleiben Langschiffe.
- **Frost-Blase** fest oben im Bild, ohne Mitwandern. Jarl- und Hrafnkel-Blasen folgen gedämpft und pixelgenau.
- Frost-Sätze an Hrafnkel nennen ihn beim Namen (M7, M10).
- Frostherz und Frost-Nest ersetzen in der Szene das echte Lager (kein Doppel) und lassen Trümmer liegen.
- Aufnahme-Hilfe `?probe=bilder` nur auf localhost (`src/logik/probe.js`), mit Test.

### Bugs
- **Akt 2 zeigte „7 Missionen“** (Mission 6 von 7), es sind 5. Die Zahl wird jetzt aus den Missionsdaten berechnet.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Alle 20 Szenen im Browser aufgenommen und als Vorschau angesehen.
- Spielregeln, Balance und Bot-Werte unverändert.

### Danke
- Sebastian

## 0.7.165 — 22.12.2026
Frost-Satz in Mission 1 neu formuliert.

### Hinzugefügt
- Mission 1, Frost-Blase (Wunsch Sebastian):
  - DE: „Die Kälte kommt. Kinder der Glut – bald seid ihr erloschen.“
  - EN: „The cold is coming. Children of the embers – soon you will be snuffed out.“
  - Runen bzw. Altnordisch passend dazu: „Kuldi kemr. Glóðar börn, brátt eruð þér sloknuð.“
  - Anzeigedauer 7,8 → 9,0 s (Lesezeit-Regel), die Szene bleibt 39,7 s.

### Bugs
- Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).

## 0.7.164 — 22.12.2026
Filmszenen für ganz Akt 1, Hrafnkel und der Frost sprechen.

### Hinzugefügt
- **Filmszenen Mission 2–5** (Anfang und Ende), dazu Mission 1 ergänzt.
  - Anfang 36–40 s, Ende 23–25 s.
  - Unsere Leute laufen nie aus oder durch Feindgebiet ein, mit Test über alle Einläufe.
- **Hrafnkel spricht** (`wer: "hrafnkel"`, rote Blase an der Figur `gegner_jarl`), sich steigernd:
  - M1 stumm im Schatten
  - M2 Anfang und Ende
  - M3 Anfang und Ende (Fluch beim Fliehen)
  - M5 Anfang und Ende
  - Die echte Hrafnkel-Einheit wird während der Szene verborgen.
- **Der Frost spricht** (`wer: "frost"`, ohne Figur), in M1 Anfang, M2 Anfang und M3 Ende.
  - Eisblaue Blase mit Runen (Elder Futhark) und kursiver Übersetzung DE/EN.
  - Schriftkette Segoe UI Historic / Noto Sans Runic / Apple Symbols.
  - Feld `stimme` für das spätere Flüstern vorbereitet.
- **Frostherz zerbricht** (M4 Ende), neues Verhalten `zerbricht`:
  - groß im Bild (Größe 3), mit pulsierendem Herz
  - Risse, Blitz, Kamerawackeln, 28 Eissplitter mit fester Saat, danach leer
  - Zeichnung in `src/darstellung/frostherz.js`
- **M5 Ende:** warmes Licht (`licht`) beim Bruch des Siegels.
- In Filmszenen:
  - keine Zahlen an Erz- und Steinvorkommen
  - näherer Zoom erlaubt (bis 7)
  - Szenenfiguren mit Größe und Schatten
- Tests generisch über alle Szenen in `filmszenen.json`, 35 Filmszenen-Tests.

### Bugs
- Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Alle 10 Szenen im Browser aufgenommen und angesehen (Videoseite für Sebastian).
- Runen unter Windows/Chromium ohne Kästchen. iPad/Android sind noch nicht geprüft.

## 0.7.163 — 21.12.2026
Krieger stehen nicht mehr aufeinander und nicht im fremden Gebiet.

### Hinzugefügt
- Sammelplatz an Kriegerhalle bzw. Langhaus:
  - im Gebiet des Hauses
  - jede neue Einheit auf eigenem Platz mit mindestens 0,8 Kachel Abstand
  - gilt für Krieger, Söldner und Jarl
- Marschbefehl: Jede Einheit bekommt ein eigenes Zielfeld in der Ring-Formation.
- Neuer Test `tests/sammelplatz.test.js`: Rekruten im Gebiet mit Abstand, eigene Zielfelder; Mission 1 mit Bot bis 1000 s nie in fremdem Gebiet oder aufeinander.

### Bugs
- **Armee stand aufeinander im fremden Gebiet** (Meldung Sebastian, Mission 1, iPad).
  - Ursache: `vorDemHaus()` nahm immer dieselbe feste Kachel. Bei der Kriegerhalle auf Weidegrund (31,22) lag sie schon im gesperrten Rabenfels (33,23).
  - Die Filmszene und der Bot waren nicht beteiligt.
- `tests/erzkette.test.js`, Kampf-Schadenstest: misst jetzt gezielt Krieger gegen Frostkriecher, weil Landwehr am neuen Sammelplatz sonst zuerst getroffen wurde.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release), dazu die Tests der Erweiterung.
- Bot-Prüfwerte der Wochen-Herausforderungen neu berechnet. Alle 15 Läufe gewonnen bzw. Frist erreicht, alle in den unveränderten Grenzen.
  - W52 normal 975,8 → 976,5
  - W53 vorsichtig 92 → 109
  - W01 normal 1989,8 → 2363,5
  - W03 vorsichtig 2912 → 3308,8
- Browser, Mission 1 mit Bot „schnell“: Die Armee steht verteilt neben der Halle im eigenen Gebiet.

### Danke
- Sebastian

## 0.7.162 — 21.12.2026
Sprechblasen der Filmszene länger lesbar, kein automatisches „Was ist neu“.

### Hinzugefügt
- **Kein automatisches „Was ist neu“-Fenster** nach Updates mehr (Wunsch Sebastian). `kampagne.js` ruft `nachUpdateZeigen` nicht mehr auf, der Punkt an „📜 Neuigkeiten“ im Startbildschirm bleibt. Mit Test.
- Neue Testregel: Jede Sprechblase steht mindestens so lange wie Eintippen + Lesezeit (ca. 18 Zeichen/s) + 1,5 s, gerechnet mit dem längeren Text (DE/EN). Blasen dürfen sich nicht überlappen.

### Bugs
- **Texte des Jarls zu schnell weg** (Meldung Sebastian):
  - Die Blasen standen nur 2,8–4 s, davon ging ein Teil fürs Eintippen drauf.
  - Jetzt 5,5–11,5 s je nach Länge. Mission 1 dauert am Anfang 39,7 s statt 23,6 s, am Ende 20,6 s statt 14,4 s.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).

### Danke
- Sebastian

## 0.7.161 — 21.12.2026
Filmszene vor der Einsatzbesprechung.

### Hinzugefügt
- Neue Reihenfolge beim Missionsstart (Wunsch Sebastian): gezeichneter Film → Filmszene im Spiel → Einsatzbesprechung → „Los“ startet direkt das Spiel.

### Bugs
- Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release), dazu ein neuer Test für die Reihenfolge.
- Im Browser ist die Mission 1 durchgespielt: Film, Filmszene, Besprechung, Los. Danach läuft das Spiel ohne weitere Szene.

### Danke
- Sebastian

## 0.7.160 — 21.12.2026
Filmszenen im Spiel, zuerst für Mission 1.

### Hinzugefügt
- **Filmszene direkt in der Spielkarte** (Wunsch Sebastian, „wie bei Northgard“), mit Letterbox, Sprechblase mit Schreibmaschinen-Text und Überspringen (✕, Antippen, Esc).
  - **Anfang** (ca. 24 s), nach der Einsatzbesprechung: Kameraflug über Frostsenke und Grauen Bruch zum Langhaus, der Jarl kommt mit Siedlern an und spricht drei Sätze.
  - **Ende** (ca. 14 s), vor dem Siegfenster: Die Frostkriecher fliehen, der Jarl spricht.
- Drehbuch-Format `src/daten/filmszenen.json`.
  - Schritte: kamera / figuren / sprechblase / gegner / warte, mit „mit“ und „ab“.
  - Logik in `src/logik/filmszene.js`, Abspieler in `src/darstellung/filmszene.js`, Haken in `gebietskarte.js`.
  - Feld `stimme` ist vorbereitet, die Vertonung folgt.
- Standardmäßig an. Abschalten mit `?filmszene=0` bzw. localStorage `skaldenfeld-filmszene` = 0. Zum Ansehen: `?filmszene=anfang` bzw. `ende`.

### Bugs
- Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release), dazu 18 neue Tests.
- Im Browser: Mission 1 ohne Schalter: Film, Besprechung, „Los“, Szene, Überspringen, Spiel läuft. Mission 2 ohne Szene.
- Sieg mit Endszene, danach Siegfenster.
- Handy 390 px: Sprechblase im Bild.
- Der Spielstand bleibt unverändert, es gibt kein neues Feld.

## 0.7.159 — 21.12.2026
Neuigkeiten am Handy schließbar.

### Hinzugefügt
- Neuigkeiten-Fenster:
  - Fester Kopf mit ✕ (sticky), bleibt beim Scrollen sichtbar.
  - Das Fenster hält Abstand zu Statusleiste und Home-Balken (`--sat`/`--sab`, auch in der iPad-App).

### Bugs
- **Neuigkeiten ließen sich am Handy nicht schließen** (Meldung Sebastian, iPhone). Der einzige „Schließen“-Knopf stand ganz unten nach allen Versionen. Das Fenster füllte den Bildschirm, daneben tippen ging nicht.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release), dazu ein neuer Test.
- iPhone-13-Emulation mit Statusleiste: ✕ nach dem Scrollen sichtbar und schließt das Fenster.

### Danke
- Sebastian

## 0.7.158 — 21.12.2026
Admin: Instagram-Tagesstand von Muse.

### Hinzugefügt
- **Schnittstelle `POST /api/extern/social-status`** (Wunsch von Muse) mit eigenem Schlüssel.
  - Der Klartext ist im Admin nur einmal sichtbar, gespeichert wird nur der Hash.
  - Der Schlüssel ist neu erzeugbar und abschaltbar, getrennt vom Melde-Schlüssel.
  - Muse schickt täglich Datum, Followerzahl, neue Follower, Kommentare (mit Beitragslink) und Nachrichten.
  - Gleicher Tag = ersetzen.
  - Strenge Prüfung, Bremse gegen Fehlversuche.
  - Beschreibung in `server/MELDEN-FUER-MUSE.md`.
- **Admin → Kanäle → Instagram-Tagesstand:**
  - zugeklappte Zeile mit Followern und Tageszuwachs
  - aufgeklappt 30-Tage-Kurve, Kommentare und Nachrichten, ältere Tage
  - Der Instagram-Chip zeigt die Followerzahl.
- **Datenschutz:** Namen und Texte werden nach 90 Tagen gelöscht, die Followerzahl allein bleibt 2 Jahre.

### Bugs
- Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release), 22 neue Tests.
  - abgedeckt: Schlüssel, 401/403/429, Feldprüfung, Ersetzen, Aufräumen, XSS
- Admin bei 1200 und 375 px angesehen.

## 0.7.157 — 21.12.2026
Website: Fahrplan nach Phasen.

### Hinzugefügt
- **Fahrplan auf skaldenfeld.com** (DE/EN, Wunsch Sebastian): ersetzt „Was noch kommt“.
  - Vier Phasen statt Daten: Alpha-Test (Du bist hier) → Gemeinsam → Beta → Offizieller Start.
  - Je Phase: Punkte mit Stand (im Spiel / in Arbeit / geplant) und „Weiter, wenn: …“.
  - Auf dem Handy als senkrechte Zeitleiste.
  - Menüpunkt „Fahrplan“ / „Roadmap“.

### Bugs
- Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- DE/EN bei 1280, 1010–1100 und 390 px: kein seitliches Scrollen, Menü einzeilig.

## 0.7.156 — 21.12.2026
Spiel-Server sperrt weitere Ordner, Updates per Nur-Lese-Schlüssel.

### Hinzugefügt
- Der Server holt Updates von GitHub jetzt mit einem eigenen Nur-Lese-Schlüssel (Deploy-Key) statt anonym.

### Bugs
- **Lokale Ordner hätten ausgeliefert werden können:** Am PC-Testserver lieferte der Spiel-Server `privat/` und `social-pakete/` aus, live waren sie nie vorhanden. Beide stehen jetzt in der Sperrliste in `tests/statischer-server.js`, mit Test.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).

## 0.7.155 — 21.12.2026
Wochen-Rangliste mit Gewinnen und Ländern, Admin zeigt, wer gerade online ist.

### Hinzugefügt
- **Gewinne für Platz 1–3** der Wochen-Herausforderung, nur Spiel-Belohnungen ohne Geldwert (Wunsch Sebastian):
  - 🥇 +30 Clan-Ruhm und Titel „Wochensieger“, 🥈 +20, 🥉 +10 Clan-Ruhm, dazu wie bisher das Abzeichen am Namen.
  - Im Ranglisten-Fenster als Podest-Leiste unter „Es zählt“.
  - Preise stehen in `src/daten/herausforderungen.json` (`preise`, je Woche überschreibbar).
  - Einlösen einmalig beim nächsten Spielstart nach Wochenende (`meineGewinne` der letzten 8 Wochen, `kamp.wochenGewinne`), mit Gewinn-Fenster. Der Titel steht im Konto-Menü.
- **Land in der Rangliste:** Flagge bzw. Länderkürzel vor jedem Namen, abgeleitet aus der Spracheinstellung des Browsers, fest am Konto gespeichert. Datenschutzerklärung DE/EN ergänzt.
- **Admin „gerade online“:** Beim Darüberfahren bzw. Antippen erscheint eine Liste.
  - Angemeldete Spieler im Spiel mit Land, Gerät und Sitzungsdauer, per Klick zum Spieler.
  - Website-Besucher nur anonym nach Gerät und Land.
- **Admin Spielerliste:** Land, Kennzeichen und Gruppen-Filter.
- Server: optionaler Lader für Erweiterungen (`server/erweiterung.js`).
- Balance-Werkzeug `werkzeuge/durchspielen.mjs`: `--saat` und `--koennen` für gestreute Prüfläufe.

### Bugs
- Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Ranglisten-Fenster mit Gewinn-Leiste bei 1200, 375 und 360 px ohne seitliches Scrollen.
- Gewinn-Fenster: einmalig, nach dem Neuladen nicht erneut.
- Admin-Online-Liste auf Desktop und Handy.

## 0.7.154 — 21.12.2026
Admin: Bereich „Kanäle“ kompakt, mit Verlauf aller Posts.

### Hinzugefügt
- **Kanäle kompakt** (Wunsch Sebastian):
  - Oben Status-Anzeigen für Postfach, Discord und Instagram.
  - **Als Nächstes**: kommende Posts als zugeklappte Zeilen (Discord-Tageszusammenfassung, offene Instagram-Pakete, Wochenpost); ein Klick zeigt den Post.
  - **Vergangen**: alle früheren Posts, neueste zuerst, mit Filter Alle/Discord/Instagram und „Ältere anzeigen“.
  - **Einstellungen**: Postfach, Discord und Muse-Zugang in einer zugeklappten Zeile.
- **Discord-Verlauf** in `discord.json` (`verlauf`, höchstens 60 Einträge). Gespeichert werden gesendete Posts mit Text und Tageskarte, Fehler (je Tag zusammengefasst, mit Zahl der Versuche), übersprungene Tage („nichts Neues“, einmal pro Tag) und der Wochenpost. Testnachrichten und die Webhook-Adresse werden nie gespeichert.

### Bugs
- Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release), dazu 10 neue Tests für den Verlauf.
- Admin bei 1200 und 375 px Breite angesehen: kein seitliches Scrollen, Aufklappen, Filter und „Ältere anzeigen“ funktionieren.

## 0.7.153 — 21.12.2026
Einführung: Erzähler in Schritt 10 deutlicher.

### Hinzugefügt
- Aussprache-Hilfe in `werkzeuge/stimme/erzaehler.py`: „Frostmulde hausen“ wird mit kurzer Pause gesprochen, „Frostmulde“ als „Frost Mulde“.

### Bugs
- **„In der Frostmulde hausen Frostkriecher“ klang zusammengezogen** (Meldung Sebastian). Schritt 10 ist auf Deutsch neu vertont. Whisper erkennt jetzt Pausen: „in der Frostmulde, Hausen, …“.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release). Der Erzähler-Test bestätigt, dass Schritt 10 eine passende Aufnahme hat.

### Danke
- Sebastian

## 0.7.152 — 21.12.2026
Admin: Discord-Vorschauen zugeklappt.

### Hinzugefügt
- **Admin „📣 Kanäle“ → Discord** (Wunsch Sebastian):
  - Die Vorschau der nächsten Zusammenfassung ist standardmäßig zugeklappt. Im Kopf steht nur die Kurzfassung, z. B. „· 5 Versionen · Tageskarte ✓“ bzw. „· nichts Neues“.
  - Ein Klick zeigt die Details. Die Vorschau des Wochenposts ist ebenso zugeklappt.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Admin auf PC und iPhone (Wegwerf-Instanz): beim Laden zu, Kurzfassung stimmt, Klick öffnet, keine Fehler, kein seitliches Scrollen.

## 0.7.151 — 21.12.2026
Social: TikTok vorerst aus, nur Instagram.

### Hinzugefügt
- **Nur Instagram aktiv** (Sebastian: „TikTok lass ich weg vorerst“):
  - Im Admin und auf der Muse-Seite gibt es nur noch den Haken „Instagram gepostet“. Ein Paket gilt als gepostet, sobald Instagram abgehakt ist.
  - Rhythmus: Instagram Reel Di und So 18:30, Bild Do 19:00, Rangliste Mo.
  - TikTok lässt sich später mit einer Zeile wieder einschalten (`AKTIVE_KANAELE` in `server/social.js`). Ein schon gespeicherter TikTok-Haken bleibt erhalten.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Social-Tests angepasst: nur Instagram aktiv, ein TikTok-Haken zählt nicht.
  - Gegenprobe: Mit beiden Kanälen gibt es wieder „1 von 2“.
- Admin am iPhone mit den zwei echten Paketen: nur der Instagram-Haken, keine Fehler, kein seitliches Scrollen.

## 0.7.150 — 21.12.2026
Social-Pakete für Instagram und TikTok, Zugang für Muse.

### Hinzugefügt
- **Admin „📣 Kanäle“** (bisher „Postfach“): Postfach, Discord und neu **Social**, wie in der freigegebenen Vorschau.
  - Pakete, neueste zuerst: Clips 9:16 zum Abspielen, Bilder, Texte DE/EN mit „Kopieren“, „⬇ Paket herunterladen (ZIP)“.
  - Haken für TikTok und Instagram mit Zeit und Name. Markierung neu, „1 von 2“ oder gepostet.
  - Vorgeschlagener Rhythmus. Zähler für neue Pakete am Reiter.
  - `#social` springt direkt hin, `#postfach` geht weiter.
- **Zugang für Muse:**
  - Ein eigener Link `spiel.skaldenfeld.com/social/?k=…`, nur für die Pakete: ansehen, herunterladen, abhaken.
  - Der Schlüssel wird nur gehasht gespeichert. Neu erzeugen macht den alten ungültig, ausschalten ist möglich.
  - Falscher Schlüssel ergibt 404, nach 20 Fehlversuchen pro Stunde 429. Die Seite ist `noindex`.
- **Werkzeug `werkzeuge/social/paket.py`** (am PC):
  - `release <version>` bzw. `rangliste <woche>` erzeugt Clips aus dem echten Spiel (1080×1920, H.264, 15–30 s, mit Titelbalken und Logo), Bilder (1080×1350 / 1080×1080) und Texte DE/EN mit Hashtags.
  - `pruefe <ordner>` prüft ein Paket.
  - Ohne Bot-, Admin- oder Testinhalte, ohne Namen.
- Server: `server/social.js` (ZIP ohne Bibliothek, Range-Anfragen für Videos, Paketprüfung).

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 25 Tests:
    - Paketprüfung inklusive `..` und fremder Dateien.
    - ZIP mit eigenem Leser und CRC, Range 206/416.
    - Gepostet-Stand, Muse-Schlüssel (falsch 404, neu erzeugen, gehasht, Bremse).
    - Muse kommt nicht an Admin-Wege, 401.
- Admin und Muse-Seite im Browser (Wegwerf-Instanz) auf PC, iPad, iPhone und 360 px: keine Fehler, kein seitliches Scrollen.
- Zwei echte Pakete erzeugt, mit dem Werkzeug und mit der Server-Prüfung kontrolliert:
  - „Einführung für neue Jarls“: 2 Clips, 19,7 s und 24 s.
  - „Wochen-Rangliste KW 52“: 1 Clip, 20,9 s.
  - Einzelbilder angesehen.
- **Nicht geprüft:** Hochladen bei Instagram und TikTok, echtes Safari.

## 0.7.149 — 21.12.2026
Einführung oben im Startbildschirm.

### Hinzugefügt
- **„📖 Einführung“ als runder Knopf oben neben 👤 und ⚙️** statt in der unteren Zeile (Wunsch Sebastian: „unten zu unübersichtlich“).
- Am Handy sind Logo und Knöpfe etwas kleiner, damit „Skaldenfeld“ auch auf 360-px-Geräten ganz lesbar bleibt.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser (PC-Testserver) auf PC, iPhone und 360-px-Handy, Deutsch und Englisch: Knopf oben, Name nicht abgeschnitten, kein seitliches Scrollen, keine Fehler.

## 0.7.148 — 20.12.2026
Geführte Einführung für neue Spieler.

### Hinzugefügt
- **Einführung** (Design von Sebastian freigegeben):
  - Eine geführte Mission auf der eigenen kleinen Karte „Lichtung am Fjord“, 12 Schritte:
    - Karte, Gebiet, Holzfäller, Arbeiter, Vorräte
    - Wohnhaus, Nahrung, Gebiet besetzen
    - Kriegerhalle und Axtkrieger, Angriff, Schlachtruf und Heilung
    - Ziele, Sterne, Ruhm
  - Lichtkegel und Pfeil auf das echte Bedienelement. Weiter erst, wenn der Schritt im Spiel erledigt ist.
  - Startet direkt nach einer **neuen Registrierung**. Überspringen jederzeit mit Rückfrage, wiederholen über „📖 Einführung“ im Startbildschirm oder `?einfuehrung=1`.
  - Abschluss: Abzeichen **„Lehrling des Jarls“** und **+10 Clan-Ruhm**, nur einmal, über das Konto auf allen Geräten.
  - Der Kampagnen-Fortschritt bleibt sonst unberührt.
- **Erzählerstimme** für alle 12 Schritte, Deutsch und Englisch, Stimme „C“.
  - `erzaehler.py` vertont jetzt auch `einfuehrung` (bzw. `einfuehrung/schritt-n`).
  - Aussprache-Hilfe für „Frostkriecher“.
- Zweisprachig.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 27 Tests: Schrittfolge und Bedingungen mit Gegenproben, Belohnung nur einmal, Kampagnenstand unverändert, Start nur nach Neu-Registrierung, Karte, DE/EN, Aufnahmen für alle Schritte in beiden Sprachen.
- Browser (Wegwerf-Instanzen):
  - Alle 12 Schritte mit echten Klicks auf PC, iPad und iPhone, Deutsch und Englisch.
  - Registrierung → Einführung, Wiederholen ohne zweite Belohnung, Überspringen, Neuladen mitten drin.
  - Stimme lädt die passende Aufnahme je Sprache.
  - Keine Fehler, kein seitliches Scrollen.
- Whisper-Prüfung der Stimme: 46 Sätze, 3 unter 80 %.
  - Deutsch „Willkommen, Jarl!“ wurde als „Willkommen ja“ erkannt.
  - „Frostmuldehausen“ ist nur ein fehlendes Leerzeichen.
  - Englisch „Welcome, Jarl“ als „Jaal“.
  - Bitte probehören.
- **Abweichungen vom Plan:**
  - Schritt 7 baut eine Jagdhütte, weil das Startgebiet Wald ist und dort kein Viehhof möglich ist.
  - Schritt 4 verlangt − und +, weil neue Gebäude sich Arbeiter selbst holen.

## 0.7.147 — 20.12.2026
Wochen-Rangliste, Etappe 2: Admin und Discord-Wochenpost.

### Hinzugefügt
- **Admin „🏆 Rangliste“** (8. Reiter, Design von Sebastian freigegeben):
  - **Wochenplan:** beendet, läuft oder geplant, mit Teilnehmern, Versuchen, Top 3 und dem Bot-Ergebnis.
  - **Auffällige Ergebnisse** mit Grund im Klartext:
    - **Freigeben:** Bisherige auffällige Ergebnisse zählen. Spätere werden weiter geprüft.
    - **Sperren:** Das Konto ist diese Woche nicht in der Tabelle.
    - **Zurücksetzen.**
    - Protokoll: wer, wann, warum.
  - Ein dauerhafter **Vermerk:** Ergebnisse sind fälschbar. Vor Preisen braucht es eine Replay- oder Server-Prüfung.
  - Zähler-Abzeichen am Reiter für offene Fälle.
- **Discord-Wochenpost:**
  - Montags zur Discord-Uhrzeit, wenn Discord an ist und die Vorwoche Teilnehmer hatte: Top 3 mit Wert, Teilnehmerzahl, „Diese Woche: …“ und Link.
  - Nur einmal pro Woche, Namen entschärft (keine @-Erwähnungen, kein Markdown).
  - Im Discord-Kasten: Vorschau und „Wochenpost jetzt senden“.
- Admin am Handy: 8 Reiter, auf 360-px-Handys etwas kleinere Schrift.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 27 Tests:
    - 401/403.
    - Freigeben, Sperren und Zurücksetzen mit Wirkung auf Tabelle und Teilnehmer, Protokoll.
    - Wochenpost: nur montags, nur einmal, nur mit Teilnehmern, entschärfte Namen.
    - Keine Webhook-Adresse in Antworten.
- Admin im Browser (Wegwerf-Instanz, Test-Uhr) auf PC, iPad, iPhone und 360-px-Handy: keine Fehler, kein seitliches Scrollen, alle Reiter lesbar.
- **Nicht geprüft:** echter Discord-Post (nur mit eingespeister Sende-Funktion).

## 0.7.146 — 20.12.2026
Wochen-Rangliste, erster Mehrspieler-Modus, Etappe 1: Server und Spiel.

### Hinzugefügt
- **Wochen-Rangliste** (Entscheidungen Sebastian):
  - Jeden Montag 00:00 (Wien) eine neue Herausforderung, Ende Sonntag 23:59.
  - Wertung je Woche verschieden, beliebig viele Versuche, der beste zählt.
  - Die Top 3 der Vorwoche tragen 🥇🥈🥉. Keine Preise.
- **Plan für 5 Wochen** (`src/daten/herausforderungen.json`, jede vom Bot in 3 Stilen gelöst):
  - KW 52: Schnellster Sieg in Espenhain
  - KW 53: Ruhm in 30 Minuten (Nebelfjord)
  - KW 1: Erz für die Esse (Gluttal)
  - KW 2: Eisküste in 25 Minuten
  - KW 3: Eisen aus dem Pass
- **Spiel:**
  - Die Startbildschirm-Karte „Wochen-Rangliste“ ersetzt „Mehrspieler (bald)“. Das Mehrspieler-Fenster erreicht man über die untere Zeile.
  - Rangliste-Fenster, Herausforderung mit Anzeige „Es zählt: …“, Ergebnis mit Platz vorher → nachher, „Noch ein Versuch“.
  - Der Kampagnenstand bleibt unberührt. Spielen nur mit Konto.
- **Server** (`server/rangliste.js`): `GET /api/rangliste` und `POST /api/rangliste/ergebnis`, Ablage je Woche, Löschung nach 12 Monaten.
- **Plausibilitätsprüfung** (Vermerk: Ergebnisse sind fälschbar, weil das Spiel im Browser läuft; vor Preisen braucht es eine Replay- oder Server-Prüfung):
  - Grenzen je Herausforderung aus den Bot-Läufen, Spieldauer passt zum Wert, echte Zeit passt zum Tempo, Ablauf-Spur.
  - 40 Einreichungen pro Tag.
  - Unplausibles wird nicht öffentlich gezeigt, der Spieler sieht „wird geprüft“.
- **Datenschutz** (DE/EN): Absatz „Rangliste“.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 43 Tests:
    - Wochen-Kennung mit Jahreswechsel und Sommerzeit.
    - Wertungen, bester Versuch, Gleichstand.
    - Plausibilität, Bremsen, 401, Vorwoche, Aufräumen.
    - DE/EN.
    - Der Kampagnenstand bleibt unberührt.
- Browser (Wegwerf-Instanz mit Test-Uhr) auf PC, iPad und iPhone, Deutsch und Englisch:
  - Startkarte, Rangliste.
  - Herausforderung bis zum Ergebnis, Tabelle.
  - „Startet Montag“, „Wird geprüft“, „Erneut senden“.
  - Keine Fehler, kein seitliches Scrollen.
- Die Test-Uhr ist am Live-Server abgeschaltet.
- **Nicht geprüft:** Anmeldung aus dem Rangliste-Fenster im Browser, echte iOS-Geräte.

## 0.7.145 — 20.12.2026
Mission 10 „Der Eisriese“ beginnt von vorn, mit Vorsprung.

### Hinzugefügt
- **M10 startet wie die anderen Missionen** mit dem Start-Gebiet und dem Langhaus. Das hat Sebastian entschieden: „von 0, mit Vorsprung“, nur M10.
  - Vorher: 4 Gebiete, 9 fertige Gebäude (Kriegerhalle 2, Handelsposten 2 …), 14 Siedler.
  - Jetzt: 1 Gebiet, Langhaus, 10 Siedler, Holz 200, Stein 140, Nahrung 160, Silber 120.
  - Freischaltungen, Frost-Timing, Eisriese und Stern-Schwellen (90/160 Ruhm) sind unverändert. Rabenwacht gehört wieder dem Rabenclan.
  - M8 bleibt mit Startsiedlung.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu: M10 startet mit 1 Gebiet und nur dem Langhaus, Siedler und Lager wie eingestellt, M8 unverändert.
  - Ein alter M10-Spielstand mitten in der Mission lädt ohne Verlust.
- Bot-Durchläufe M10, alle Sieg mit 3 Sternen:
  - vorsichtig 51:42 (Ruhm 428)
  - normal 45:31 (309)
  - schnell 37:49 (271)
  - Vorher: 54:45 / 52:35 / 33:54.

## 0.7.144 — 20.12.2026
Neuer Startbildschirm im Spiel (Variante C).

### Hinzugefügt
- **Startbildschirm nach dem Anmelden** (von Sebastian aus 3 Vorschauen gewählt):
  - Fjord-Szene, Spruch „Das Herdfeuer ist erloschen. Entfache es neu.“, drei Bildkarten:
    - **Weiterspielen:** nächste offene Mission, sonst die letzte zum Wiederholen oder „Kampagne abgeschlossen“.
    - **Kampagne:** die bisherige Weltkarte, zurück über „⌂ Start“.
    - **Mehrspieler (bald):** Koop gegen Bosse, Gegen KI, Rangliste, Duell, mit Discord-Link.
  - ⚙️ Einstellungen: Ton, Sprache, Vollbild, Als App. 👤 öffnet das Konto-Menü.
  - Neuigkeiten mit Punkt, wenn es Neues gibt.
  - Zweisprachig.
- Direkte Mission-Links, Bot- und Zuschau-Modus und der Weg nach Missionsende bleiben unverändert. Neu ist `?ansicht=kampagne`, das öffnet direkt die Karte.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 14 Tests: Weiterspielen (neu, nach Sieg, Akt-Wechsel, zu wenig Sterne, alles gewonnen), Sternsumme, Texte DE/EN, Adressregeln.
  - Quelltext-Prüfung auf vergessene deutsche Texte, auch in den neuen Dateien.
- Browser (Wegwerf-Instanz) auf PC, iPad und iPhone, Deutsch und Englisch:
  - Registrierung und Anmeldung, Starten mit Film, Kampagne und zurück.
  - Konto-Menü, Einstellungen, Mehrspieler, Neuigkeiten, Melder.
  - Direkte Links und Bot-Modus.
  - Keine Fehler, kein seitliches Scrollen.
- **Nicht geprüft:** iPad als installierte App, Weiterspielen mit echtem Spielstand mit Siegen (nur Tests).

## 0.7.143 — 20.12.2026
Statistik-Website: echte Besucher, Scrolltiefe, Verweildauer.

### Hinzugefügt
- **Echte Besucher:** Ein Besuch zählt als echt, wenn gescrollt, die Maus bewegt oder getippt wurde und die Seite mindestens 5 s sichtbar war. Anlass: täglich 20 bis 30 „USA“-Aufrufe, alle direkt, rund um die Uhr, ohne Klicks, vermutlich Bots.
  - Kacheln „Echte Besucher“ und „Ohne Interaktion“, „Play now“-Klicks mit Anteil der echten Besucher.
  - Umschalter „alle Aufrufe | nur echte Besucher“ für Geräte, Länder, Seiten und Herkunft.
  - Länder und Seiten mit Spalte „echt“, Länder auch mit „Play“.
- **„Wie weit gelesen?“:** Scrolltiefe 25, 50 und 75 % sowie bis unten.
- **„Verweildauer“:** unter 10 s, 10 bis 30 s, 30 s bis 2 min, über 2 min.
- **Zähler** (`web/zaehler.js`): neue Ereignisse `aktiv`, `tiefe`, `dauer`. Weiterhin ohne Cookies, auf der Platte nur Tages-Summen.
- **Datenschutz** (DE/EN): ein Satz zu Interaktion, Scrolltiefe und Sichtdauer.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 31 Tests:
    - Werte prüfen.
    - echt nur mit Interaktion, ein Klick ohne Interaktion zählt nicht.
    - Tiefe je Seite nur einmal, Dauer-Grenzen.
    - Alte Tagesdateien bleiben lesbar.
    - Keine Kennung, IP oder User-Agent in der Datei.
    - Zähler-Logik mit nachgestellter Zeit.
- Browser (Wegwerf-Instanz):
  - Ohne Interaktion wird kein `aktiv` gesendet.
  - Mit Scrollen kommen `aktiv`, 25/50/75/100 und die Dauer an.
  - Admin auf PC, iPad und iPhone ohne Fehler und ohne seitliches Scrollen.
- **Nicht geprüft:** echtes Safari auf iPhone und iPad beim Verlassen der Seite. Die Werte stehen erst nach ein paar Tagen echter Daten fest.

## 0.7.142 — 19.12.2026
Admin: Kasten „⚙️ Aufgaben“ im Dashboard.

### Hinzugefügt
- **Kasten „⚙️ Aufgaben“** (Design von Sebastian freigegeben):
  - Normal eine Zeile: „✓ alle N in Ordnung · als Nächstes: …“.
  - Aufgeklappt je Aufgabe eine Zeile mit „zuletzt → als Nächstes“, dazu ein Verlauf der letzten 20 Läufe.
  - Bei einem Fehler rot umrandet, der Fehler steht direkt in der Zeile.
  - Aufgaben:
    - Spiel aktualisieren und Sicherung (aus den systemd-Zeitplänen am Server)
    - Discord-Post
    - Meldungen aufräumen
    - Ticket-Prüfung (Claude meldet sich über `server/aufgabe-melden.js`; nach 26 h ohne Meldung „überfällig“)
    - Letztes Release
- `GET /admin/api/aufgaben`, Ablage `aufgaben.json` (höchstens 200 Läufe).

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 27 Aufgaben-Tests:
    - systemd-Ausgabe (CET/CEST/UTC), Sicherung ok bzw. fehlgeschlagen, ohne systemctl „nur am Server“.
    - Discord aus, an und Fehler, ohne Geheimnisse in der Antwort.
    - Ticket-Prüfung überfällig, Verlauf-Grenzen, Werkzeug als Programm (Exit 1 bei unbekannter Aufgabe).
    - 401 ohne Anmeldung.
- Admin im Browser (Wegwerf-Instanz) auf PC, iPad und iPhone: zugeklappt, aufgeklappt, Verlauf und Fehleransicht. Kein seitliches Scrollen, keine Fehler.

## 0.7.141 — 19.12.2026
Englische Erzählerstimme.

### Hinzugefügt
- **Erzähler auf Englisch**, gleiche Stimme „C“ wie im Deutschen (Sebastians Wahl aus 4 Hörproben):
  - Alle 52 Filmszenen und Abschlüsse.
  - `src/ton/erzaehler/en/`, Katalog `en/erzaehler.json`, das Spiel lädt ihn auf Englisch.
- `werkzeuge/stimme/erzaehler.py --sprache=en`:
  - Liest die Texte aus den `_en`-Feldern, die Ziel-Szene heißt „Your objectives: …“.
  - Englische Aussprache-Hilfen, Whisper-Prüfung auf Englisch.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu: Jede englische Szene und jeder Abschluss hat eine passende englische Aufnahme.
  - Gegenprobe: Ein deutscher Text trifft die englische Aufnahme nicht.
- Erzeugung mit Whisper gegengehört:
  - 118 Sätze, davon 117 mit mindestens 80 % Erkennung.
  - Der eine Satz darunter: „Silberhafen“ wurde als „silverhaven“ erkannt.
- Trockenlauf: Die 52 Texte des Werkzeugs sind identisch mit dem Spiel. Deutsch ist unverändert, alle 42 Szenen passen zum vorhandenen Katalog.
- Browser: Englisch lädt `en/…mp3`, Deutsch die deutschen Dateien, keine Fehler.

## 0.7.140 — 19.12.2026
Skaldenfeld auf Englisch: Spiel und Website.

### Hinzugefügt
- **Sprache Englisch** (`src/sprache.js`):
  - Automatisch, wenn der Browser nicht auf Deutsch steht.
  - Umschalter **DE | EN** im Konto-Menü und im Anmeldefenster. Die Wahl wird gemerkt, `?lang=en` setzt sie.
  - Deutsch bleibt Standard und unverändert.
- **Übersetzt (rund 2.000 Texte, einheitliches Glossar):**
  - Rahmen und Konto: Anmeldung, Registrierung, Kampagnenkarte, Neuigkeiten, Melder, App-Hinweis.
  - Mission: Leisten, Baumenü, Gebäude- und Gebietsfenster, Handel, Armee, Ziele, Filmszenen.
  - Kampagne und Story: Missionen, Ziele, Intros, Abschlüsse, Akte.
  - Spieldaten und Spielmeldungen: Gebäude, Einheiten, Waren, Gebiete, Gründe wie „Not enough Wood“.
  - Server-Fehlermeldungen auf Englisch über den Kopf `X-Sprache`.
  - Beschreibende Gebietsnamen sind englisch (Grey Quarry, Pine Slope …). Eigennamen bleiben (Espenhain, Silberhafen, Nebelfjord).
- **Website:**
  - `skaldenfeld.com/web/en.html`. Besucher ohne deutschen Browser landen automatisch dort, Suchmaschinen werden nicht umgeleitet.
  - hreflang und Umschalter DE | EN.
  - AGB, Datenschutz und Impressum auf Englisch mit dem Hinweis „Only the German version is legally binding“.
  - Die Statistik zählt die englischen Seiten einzeln.
- **Englische Sätze für die Erzählerstimme vorbereitet** (`werkzeuge/stimme/saetze-en.json`). Bis die englische Stimme fertig ist, laufen die Filmszenen auf Englisch mit Untertiteln.

### Bugs
- Weltkarte: Eine lokale Variable `tx` überdeckte die neue Übersetzungsfunktion. Das Akt-Schild warf deshalb einen Fehler, beim Prüfen mit M9 gefunden. Behoben, bevor es live ging.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 64 Sprach-Tests:
    - Jedes sichtbare Datenfeld hat Englisch.
    - Keine Umlaute im Englischen.
    - Glossar-Stichproben.
    - Englische Spielmeldungen und Server-Fehler.
    - Website-Seiten, Links und Weiterleitung.
    - Quelltext-Prüfung auf vergessene deutsche Texte.
  - Gegenproben in den Tests.
- Browser (Wegwerf-Instanzen):
  - PC, iPad und iPhone auf Englisch und Deutsch: Anmeldung, Kampagnenkarte, Konto-Menü, Neuigkeiten, Mission M1 mit Film, Baumenü und Gebäudefenster, Website mit Rechtstexten.
  - Keine Fehler, kein seitliches Scrollen. Die deutsche Ansicht ist unverändert.
- **Nicht im Browser geprüft:** Handel und Söldner auf Englisch (M9 ist ohne Spielfortschritt gesperrt). Die Texte selbst sind durch Tests geprüft.

## 0.7.139 — 19.12.2026
Discord-Tageskarte in Spielschrift, Kennzeichnung „Alpha-Test“.

### Hinzugefügt
- **Tageskarte für Discord** (`werkzeuge/tageskarte/erstellen.py`, läuft am PC bei jedem Release):
  - Gestaltet in Grenze Gotisch und Nunito mit Spielszene, Logo, Datum und Abzeichen „ALPHA-TEST“.
  - Je Version ein Kasten mit NEU, VERBESSERT oder BEHOBEN.
  - Unten „Die Glut glimmt noch.“ und ▶ spiel.skaldenfeld.com.
  - Ergebnis: `web/bilder/neu/tag-JJJJ-MM-TT.jpg`. Der Server postet sie um 18:00.
  - Inhalt: alle Neuigkeiten zwischen dem 18:00-Post des Vortags und dem des Tages, höchstens 6 Versionen mit je 2 Punkten. Mit einer Auswahl-Datei lässt sich gezielt ein Rückblick zusammenstellen.
- **Erster Post (19.12.):** Rückblick „Das Wichtigste der letzten Tage“ mit 6 Neuerungen, dazu Nahaufnahmen vom Handelsfenster und vom Konto-Menü.
- **Kennzeichnung „🧪 Alpha-Test“** in der Textzeile des Posts und in der Rückfall-Textfassung.
- Neuigkeiten 0.7.130 und 0.7.125 haben jetzt Nahaufnahmen (`bilder`).

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Den 18:00-Post vom 19.12. mit dem echten Server-Code nachgestellt, mit eingespeister Sende-Funktion, also ohne zu senden:
  - Textzeile mit Anzahl der Neuerungen und Alpha-Test.
  - Anhänge: Tageskarte (555 KB) und 2 Nahaufnahmen.
- Werkzeug: Ohne Neuigkeiten an einem Tag wird keine Karte erstellt. Es bricht ab, wenn die Schriften nicht laden oder das Kopfbild außerhalb von `web/` liegt.

## 0.7.138 — 19.12.2026
Tägliche Discord-Zusammenfassung der Spieler-Neuigkeiten.

### Hinzugefügt
- **Discord #neuigkeiten** (Admin → ✉️ Postfach → Kasten „Discord“):
  - Täglich um 18:00 (Wien) postet der Server, was seit dem letzten Post neu ist. Gibt es nichts Neues, kommt kein Post. War der Server um 18:00 aus, holt er den Post am selben Abend nach. Bei einem Fehler versucht er es höchstens 4-mal am Tag.
  - Gibt es für den Tag eine gestaltete **Tageskarte** (`web/bilder/neu/tag-JJJJ-MM-TT.jpg`), besteht der Post aus einer Textzeile, der Karte und bis zu 2 Nahaufnahmen. Sonst kommt eine Textfassung als Rückfall.
  - Nur Spieler-Texte aus den Neuigkeiten, keine Admin- oder Tester-Sachen. Keine @-Erwähnungen.
  - Admin: Webhook verdeckt eingeben und ablegen (Rechte 600, kommt nie zurück), Ein/Aus, Uhrzeit, „Testnachricht senden“, „Jetzt posten“ und eine Vorschau der nächsten Zusammenfassung.
  - Standardmäßig **aus**.
- Neuigkeiten-Einträge können Bilder haben (`bilder`, nur unter `web/`).

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 56 Discord-Tests:
    - Webhook-Prüfung, auch Fallen wie `discord.com.evil.de` und `http://`.
    - Nachricht und Kürzung auf die Discord-Grenzen.
    - Auswahl nach Version.
    - Planer: genau einmal um 18:00, Nachholen, Sommer- und Winterzeit, Fehler und Versuche.
    - Anhänge: Pfade mit `..` abgelehnt.
    - Webhook steht nie in Antworten oder Fehlertexten.
  - Gegenproben in den Tests.
- Admin auf PC, iPad und iPhone (Wegwerf-Instanz): keine Fehler, kein seitliches Scrollen.
- **Nicht geprüft:** echter Versand an Discord. Der erste echte Post läuft über „Testnachricht senden“.

## 0.7.137 — 18.12.2026
Zuschau-Bot: kein Dauerklicken mehr auf den Handelsposten in M9.

### Hinzugefügt
- Zuschau-Bot: Hat er gehandelt oder Söldner angeheuert, bleibt das Fenster des Handelspostens für das nächste Geschäft offen, statt jedes Mal zu- und wieder aufzugehen.

### Bugs
- **Zuschau-Bot öffnete in M9 den Handelsposten etwa 170-mal in 3 Minuten** (Meldung Sebastian). Zwei Ursachen:
  - Er wollte alle 2 Spielsekunden Söldner anheuern, auch ohne genug Silber oder über der Söldner-Grenze. Jetzt plant er nur noch, was wirklich geht. Schlägt ein Handel trotzdem fehl, wartet er 45 Spielsekunden.
  - Die Arbeiterverteilung nahm dem Handelsposten den Händler immer wieder ab, der Handel setzte ihn sofort wieder ein. Jetzt bleibt der Händler, solange ein Handels- oder Söldner-Ziel offen ist.
  - Gemessen im Browser (M9, 4×): **7 statt ca. 170 Öffnungen**, keine Fehler.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 7 Bot-Tests:
    - In M9 wird keine Söldner- oder Handels-Absicht abgelehnt.
    - Ohne Silber bzw. an der Söldner-Grenze plant er keine Absicht.
    - Abklingzeit 45 s.
    - Der Händler bleibt besetzt (ohne die Änderung rot).
    - M9 in allen drei Stilen mit 3 Sternen.
- Bot-Durchläufe vorher → nachher:
  - Alle weiter Sieg mit 3 Sternen.
  - M6, M8, M10 und M9 normal und schnell unverändert.
  - M9 vorsichtig 2:16 min langsamer.

## 0.7.136 — 18.12.2026
Postfach kontakt@skaldenfeld.com, Etappe 1 und 2: E-Mail-Kern und Einstellungen im Admin.

### Hinzugefügt
- **E-Mail-Kern ohne fremde Bibliotheken** (`server/mail/`):
  - Versand über SMTP (TLS 465) mit Umlauten im Betreff, Text- und HTML-Teil und Abmelde-Kopfzeile. Schutz gegen eingeschleuste Kopfzeilen.
  - Abruf über IMAP (TLS 993): Ordner anlegen (auch mit Umlauten), ungelesene Mails suchen und holen, als gelesen markieren, verschieben (MOVE oder COPY + Löschen), in „Gesendet“ ablegen.
  - Eingehende Mails lesen: Zeichensätze, quoted-printable/base64, verschachtelte Teile, HTML → Text. Unzustellbar-Meldungen, Abwesenheitsnotizen und Spam-Markierungen werden erkannt.
- **Admin „✉️ Postfach“** (vorerst nur Einstellungen):
  - Passwort eingeben, ändern oder entfernen. Es wird getrennt mit Rechten 600 abgelegt und nie wieder angezeigt.
  - „Verbindung testen“ meldet sich bei IMAP und SMTP an, zeigt Ordner und Fähigkeiten und sendet **keine** Mail.
  - Posteingang, Sortieren und automatische Antworten folgen in der nächsten Etappe.
- Admin am Handy: Die Reiterleiste unten hat jetzt 7 Reiter, ohne Silbentrennung („Rechnungen“ statt „Rechnun-gen“).

### Bugs
- Test „fremde Rätsel-Lösung“ war wackelig: Im Test ist das Rätsel absichtlich leicht, eine fremde Lösung passte mit 1/256 zufällig doch. Jetzt wird nur eine fremde Lösung genommen, die sicher nicht passt. Am Spiel selbst ändert das nichts.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 48 Mail-Tests gegen nachgestellte Server, u. a.:
    - Dot-Stuffing, Umlaute, Kopfzeilen-Einschleusung, Anmeldefehler 535, Empfänger 550.
    - IMAP-Literale, MOVE und COPY-Rückfall, Ordnernamen mit Umlauten.
    - Latin1, Bounce, Spam.
  - Neu 18 Postfach-Tests:
    - Das Passwort steht in keiner Antwort und nicht in `mail.json`. Ein Server, der das Passwort zurückspiegelt, wird bereinigt.
    - Ohne Anmeldung 401, falsche Eingaben 400, Bremse 429, beim Test wird keine Mail gesendet.
  - Gegenproben: Code absichtlich kaputt gemacht → Tests rot.
- Admin im Browser (Wegwerf-Instanz) auf PC, iPad, iPhone und einem 360-px-Handy: keine Fehler, kein seitliches Scrollen, Passwort nicht im Seitenquelltext.
- **Nicht geprüft:** Verbindung zum echten netcup-Postfach (braucht das Passwort, das Sebastian selbst eingibt), TLS-Zertifikat von netcup, Dateirechte 600 auf dem Linux-Server.

## 0.7.135 — 18.12.2026
Kommentare an Tickets (Features/Bugs); ruhigere, schnellere Landingpage.

### Hinzugefügt
- **Kommentare an Meldungen** im Admin (Features/Bugs → Meldung öffnen):
  - Verlauf mit Name und Uhrzeit, neuer Kommentar über ein Textfeld.
  - In den Listen zeigt 💬 die Anzahl.
- **Werkzeug für die tägliche Ticket-Prüfung** (`server/meldung-werkzeug.js`): Kommentar schreiben und Status setzen direkt auf dem Server, ohne Admin-Schlüssel, z. B. „Behoben in v0.7.135“ → erledigt.
- **Landingpage:**
  - Nur noch das Titelbild ist bewegt. Die anderen Szenen sind scharfe Standbilder.
  - Die Galerie-Szenen bewegen sich erst in der Großansicht („▶ abspielen“).
  - Datenmenge beim kompletten Durchscrollen: Desktop ca. 2,5 statt 7,6 MB, Handy ca. 1,6 statt 4 MB.
- **Live-Server:** Der Spiel-Server lauscht jetzt nur intern (`SKALDENFELD_HOST=127.0.0.1`), Zugriff nur über Caddy.

### Bugs
- Landingpage: Das Story-Bild war am Desktop viel zu hoch, weil das `height`-Attribut das Seitenverhältnis überstimmte.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 7 Kommentar-Tests: Admin über HTTP (gespeichert, leer 400, unbekannt 404, ohne Anmeldung 401); Werkzeug (Status + Kommentar, Umlaute über die Standardeingabe, Fehlerfälle ändern nichts); Höchstgrenzen.
- Werkzeug als echter Aufruf gegen Wegwerf-Daten: Erfolg mit Exit-Code 0, falscher Status mit Exit-Code 1.
- Admin im Browser (Wegwerf-Instanz) auf PC, iPad und iPhone:
  - Kommentar gespeichert und angezeigt.
  - HTML erscheint als Text.
  - Keine Fehler, kein seitliches Scrollen.
- Landingpage auf PC und iPhone: Datenmenge gemessen, Großansicht spielt die bewegte Szene, keine JS-Fehler.

## 0.7.134 — 18.12.2026
Schutz gegen Bots bei Registrierung und Anmeldung; Spielzeiten je Spieler im Admin.

### Hinzugefügt
- **Rechenrätsel bei der Registrierung** (Proof-of-Work, selbst gebaut, ohne fremde Dienste): Der Server gibt eine signierte Aufgabe aus, der Browser rechnet im Hintergrund, solange man das Formular ausfüllt.
  - Rechenzeit gemessen: PC ca. 0,14 s, Mittelklasse-Handy (gedrosselt) ca. 1 s.
  - Jede Lösung gilt nur einmal, 10 min lang.
  - Bei vielen Registrierungen wird es automatisch schwerer.
- **Mindestzeit:** Absenden schneller als 3 s nach dem Öffnen wird abgelehnt.
- **Wegwerf-E-Mails** (ca. 430 Domains) werden abgelehnt.
- **Anmelde-Bremse:**
  - 5 Fehlversuche je Adresse in 15 min → kurze Sperre.
  - 10 je Konto-Name → 15 min Pause, ohne zu verraten, ob das Konto existiert.
- **Admin:** Warnband bei mehr als 10 Registrierungen pro Stunde, Spieler-Filter „Neu (24 h)“ mit „Alle in dieser Liste sperren“. Test-, Admin- und von Hand angelegte Konten bleiben ausgenommen.
- **Spielzeiten je Spieler** (Spieler-Fenster „⏱ Spielzeiten“):
  - Wärmekarte Wochentag × Uhrzeit (30 Tage) und Spielzeit je Tag (14 Tage).
  - Gesamtzeit, Sitzungen, Ø Dauer, „meist abends 19–22 Uhr“ und die letzten 10 Sitzungen mit Gerät.
  - Quelle: Lebenszeichen `POST /api/puls` jede Minute, nur bei sichtbarer Seite. Aufbewahrung 90 Tage.
- **Optionale Umgebungsvariable** `SKALDENFELD_HOST`: Server lauscht nur intern.
- **Datenschutz** ergänzt: Spielsitzungen, Lebenszeichen, Rechenrätsel, Wegwerf-Sperre.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 22 Schutz-Tests: Rätsel ohne, falsch, gefälscht, abgelaufen, doppelt, zu schnell; Schwierigkeit; Wegwerf; Bremse je IP und Konto; Warnung; Massensperre.
  - Neu 18 Spielzeiten-Tests: Sitzungen, nur aktive Zeit, Stunden- und Mitternachtsgrenzen, Sommerzeit, 90 Tage, Routen.
  - Gegenproben in den Tests.
- Browser (Wegwerf-Instanz):
  - Registrierung auf PC, iPhone und gedrosseltem Handy mit Fortschritt am Knopf. Zu schnelles Absenden abgelehnt, nach dem Warten ok.
  - Spielzeiten und Massensperre im Admin auf PC und iPhone. Keine Fehler.
- **Nicht geprüft:** echte Handy-Hardware für die Rechenzeit.

### Danke
- Sebastian (Bot-Schutz, Spielzeiten)

## 0.7.133 — 18.12.2026
Neue Kontakt-Adresse kontakt@skaldenfeld.com.

### Hinzugefügt
- `kontakt@skaldenfeld.com` steht im Impressum (dazu Discord), in der Datenschutzerklärung beim Verantwortlichen, in den AGB (§ 1, § 6) und im Spiel bei „Passwort vergessen?“. Damit hat das Impressum wieder die nach § 5 ECG nötige E-Mail-Adresse.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release); live per Abruf geprüft, dass die Adresse auf den Seiten steht.

### Danke
- Sebastian

## 0.7.132 — 18.12.2026
Musik läuft beim Wechsel von der Mission zur Kampagnenkarte weiter.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- **„Wenn ich auf die Kampagnenübersicht gehe, bleibt die Musik weg“** (Meldung `9b2e39b44203`, Sebastian):
  - Der Wechsel lädt die Seite neu, und der Ton wurde dort erst beim nächsten Antippen eingerichtet.
  - Lief der Ton in diesem Tab schon, startet die nächste Seite ihn jetzt sofort wieder (`sessionStorage`-Merker `skaldenfeld-ton-war-an`).
  - Erlaubt der Browser das nicht (iPhone/iPad), bleibt es beim ersten Tipp. Ein neuer Tab startet weiterhin keinen Ton von selbst.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser (Chromium, auch mit `--autoplay-policy=user-gesture-required`): Mission → Tipp → Kampagnenkarte ohne Tipp: Tonausgabe läuft, Musik-Oszillatoren laufen. Vorher: keine Tonausgabe ohne Tipp. Frischer Tab: kein Ton.
- **Nicht geprüft:** echtes Safari am iPhone/iPad (dort ist ein Tipp nötig).

### Danke
- Sebastian (Meldung über 💡)

## 0.7.131 — 18.12.2026
Eigene Besucher-Statistik „📈 Statistik-Website“ im Admin – ohne Cookies, ohne Banner, keine Daten an Dritte (statt Google Analytics).

### Hinzugefügt
- **Zähl-Skript** `web/zaehler.js` auf Landingpage, AGB, Datenschutz, Impressum und im Spiel.
  - Ereignisse: Seite, „Jetzt spielen“, Registrierungsfenster, Start und Sieg der ersten Mission, „online“ alle 45 s.
  - Herkunft aus UTM, Referrer oder In-App-Browser (Instagram, TikTok, Facebook, WhatsApp). Beim Wechsel ins Spiel wird sie über `?von=` mitgegeben.
  - Nicht gezählt werden Bots, automatisierte Browser, Zuschauer und Admin-Seiten.
- **Server** `server/statistik.js`, `POST /api/zaehler`:
  - Besucher-Kennung `sha256(Tagessalz|IP|UA)` nur im Arbeitsspeicher, Salz wechselt um Mitternacht (Wien).
  - Gespeichert werden nur Tageszusammenfassungen, 25 Monate lang.
  - CORS nur für skaldenfeld.com; Körper ≤ 2 KB; höchstens 120 Ereignisse/min je IP.
  - Registrierung zählt mit Quelle/Kampagne; die Quelle wird nicht im Konto gespeichert.
- **Admin „📈 Statistik-Website“:**
  - Kacheln mit Vorzeitraum, Verlauf, Trichter, Herkunft, Kampagnen, Kampagnen-Link-Bauer, Geräte, Länder (aus der Browsersprache), Seiten, „gerade online“.
  - Zeitraum Heute/7/30/90, Bereich Website/Spiel/beides. Aktualisierung alle 30 s.
- **Datenschutz:** Abschnitt „Besucher-Statistik (Reichweitenmessung)“ (rechtlich zu prüfen: kurzlebiger sessionStorage-Eintrag für die Herkunft).

### Bugs
- Admin-Handy-Reiter: „Features/Bugs“ brach unschön um.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 33 Statistik-Tests (echter HTTP-Weg, eingespeiste Uhr): Tageszählung, Mitternacht, keine IP/UA in den Dateien, Quellen, Trichter, Bots, 413/429, CORS, Admin-Route, Aufräumen, Zähl-Skript.
  - Gegenproben: IP mitspeichern, keine Deduplizierung, CORS offen, Salz fest → jeweils rot.
- Browser (Wegwerf-Instanz): Landingpage mit UTM → Jetzt spielen → Registrierung → Mission; Admin-Statistik auf PC, iPhone, iPad in allen Zeiträumen – 88/88 Prüfungen, keine Fehler.
- **Nicht gesehen:** ein echter Sieg in M1 im Browser (nur per Test).

### Danke
- Sebastian (Statistik statt Google Analytics)

## 0.7.130 — 18.12.2026
Handelsposten kompakt: eine Zeile je Ware.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- **Handel zu groß** (gemeldet von Sebastian):
  - Jede Ware brauchte eine eigene Zeile plus zwei große Knöpfe; bis „Söldner“ musste man weit scrollen.
  - Jetzt gibt es eine Zeile je Ware (Name, Lagerbestand) mit zwei schmalen Knöpfen unter den Spaltenköpfen „Verkaufen“ und „Kaufen“.
  - Beide Knöpfe lesen sich „gibst → bekommst“ (z. B. „10 → 5 🪙“ bzw. „5 🪙 → 10“).
  - Gemessen in M9 mit 6 Waren: ca. 300 statt ca. 660 Pixel. `data-bot`-Werte für den Zuschau-Bot sind unverändert.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser M9 (Handelsposten am Kai gesetzt), iPhone 13 und PC: kein Überlauf in den Knöpfen, Knöpfe 40 px hoch, keine Seitenfehler.

### Danke
- Sebastian

## 0.7.129 — 18.12.2026
Admin: Alpha-Tester wie Testkonten kennzeichnen.

### Hinzugefügt
- **Spieler-Liste:** Abzeichen „⚔️ Alpha-Tester“ (wie „🧪 Test“), Tooltip mit dem Datum. Vorher stand dort „Alpha · Datum“.
- **Spieler-Fenster:** Knopf „⚔️ Als Alpha-Tester markieren“ bzw. „… aufheben“. Damit lassen sich auch ältere, lokal angelegte Konten zu Alpha-Testern machen. Route `POST /admin/api/spieler/alpha`; `alphaSeit` merkt das Datum.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release). Neu: setzen, erneut setzen (Datum bleibt), aufheben, unbekannt 404. Gegenprobe: Aufheben ohne Löschen des Datums → rot.
- **Nicht geprüft:** die Admin-Oberfläche im Browser (nur Syntax und Server-Logik).

### Danke
- Sebastian

## 0.7.128 — 18.12.2026
Zuschauen: Fenster werden gespiegelt, der Zeiger bleibt sichtbar und steht auf demselben Knopf, Updates hängen nicht mehr.

### Hinzugefügt
- **Fenster spiegeln:** Öffnet beim Leiter der Bot (oder ein Mensch) ein Fenster (Gebiet, Bauplatz/Baumenü, Gebäude), öffnet es sich beim Zuschauer auch.
  - Neues Ereignis `auswahl` mit `typ`, `id`, `platz`; alle 4 s wiederholt für Nachzügler.
  - Knöpfe darin sind gedimmt und ohne Wirkung; im Fenster darf man wischen.
- **Zeiger auf dem richtigen Knopf:** Steht der Zeiger beim Leiter über einem Knopf, schickt er dessen `data-bot`-Wert bzw. die `id` mit. Der Zuschauer setzt den Zeiger auf die Mitte desselben Knopfs in seinem Layout und scrollt dorthin, etwa im Baumenü auf „Bauen“.
- **Abspielen der Ereignisse** im Abstand wie beim Leiter (höchstens 1,5 s), damit Fenster nicht im selben Moment auf- und zugehen.

### Bugs
- **Zeiger verschwand beim Zuschauen** (gemeldet von Sebastian): Er wurde nach 6 s ohne neue Zeigerdaten ausgeblendet. Jetzt bleibt er immer stehen und gleitet sanft zur nächsten Stelle.
- **Baumenü nicht zu sehen** (gemeldet von Sebastian): Fenster wurden beim Zuschauer nie geöffnet.
- **Update-Hinweis hing beim Zuschauen** (gemeldet von Sebastian): Klicks sind dort gesperrt, darum gingen „Jetzt aktualisieren“ und „Später“ nicht. Jetzt erscheint kurz „Neue Version – lade neu …“, und die Seite lädt einmal je Version selbst neu und bleibt beim Lauf.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu: Element-Anker, Zeiger mit Anker, Auswahl-Ereignis (Client).
  - Server nimmt `auswahl`, `platz`, `knopf` und `ort` an. Gegenprobe: alter Server-Code → rot.
- Browser:
  - Leiter PC mit Bot, Zuschauer iPhone 13 und iPad: Fenster mit denselben Titeln offen. Der Klickring liegt genau in der Mitte von „Bauen“ (0 px Abstand). Der Zeiger war über 50 s nie unsichtbar. Zuschauer-Klicks bewirken nichts.
  - Vorgetäuschtes Update: lädt einmal neu, bleibt beim Lauf, kein hängender Hinweis.
  - Selbst nachgeprüft am Testserver: Fenster gespiegelt, Zeiger in 60/60 Proben sichtbar, keine Fehler.
- **Nicht gespiegelt:** Rückfragen (z. B. „Weg durch fremdes Land“), Armee-Auswahl, das groß gezogene Handy-Fenster, freies Scrollen ohne Bot-Zeiger.

### Danke
- Sebastian (Zeiger, Fenster, Update beim Zuschauen)

## 0.7.127 — 18.12.2026
Sebastians E-Mail-Adresse von der ganzen Website entfernt; Kontakt über Discord oder Postanschrift.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- Auf Wunsch von Sebastian steht seine E-Mail-Adresse nirgends mehr:
  - Impressum: Kontakt über die Discord-Community oder schriftlich.
  - AGB § 1 ohne E-Mail; § 6 „per Nachricht an den Anbieter (Kontakt siehe Impressum)“.
  - Spiel: „Passwort vergessen? Schreib uns in der Discord-Community“.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Suche über `web/` und `src/`: keine Fundstelle der Adresse mehr; live per Abruf geprüft (Impressum, AGB, Datenschutz).
- **Rechtlicher Hinweis:** Das österreichische E-Commerce-Gesetz (§ 5 ECG) verlangt im Impressum eine E-Mail-Adresse. Bald eine eigene Adresse (z. B. für skaldenfeld.com) eintragen.

### Danke
- Sebastian

## 0.7.126 — 18.12.2026
Datenschutzerklärung ohne E-Mail-Adresse (vorerst).

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- Auf Wunsch von Sebastian steht beim Verantwortlichen vorerst nur die Anschrift, keine E-Mail-Adresse. Die E-Mail der Datenschutzbehörde bleibt.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release); live per Abruf geprüft, dass die Adresse nicht mehr in der Datenschutzerklärung steht.

### Danke
- Sebastian

## 0.7.125 — 18.12.2026
AGB, überarbeitete Datenschutzerklärung, AGB-Zustimmung bei der Registrierung, automatisches Löschen erledigter Meldungen nach 12 Monaten.

### Hinzugefügt
- **AGB** (`web/agb.html`, Entwurf für die Alpha-Phase, nach Sebastians Vorlage). Verlinkt in Landingpage, Impressum, Registrierung und im Konto-Menü der Kampagnenkarte.
- **Datenschutzerklärung überarbeitet:**
  - zusammengelegte Konto-Abschnitte
  - Cookies und lokale Speicherung (gegen den Code geprüft)
  - Speicherdauer: Protokolle 7 Tage, Meldungen 12 Monate nach Erledigung, Sicherungen 14 Tage
  - Rechtsgrundlagen, Hashwert-Formulierung
  - Hosting mit Auftragsverarbeitungs-Vertrag (netcup, abgeschlossen 18.12.2026)
  - Widerruf, Aufsichtsbehörde, Mindestalter 14
  - Mitschauen und Melden von außen
- **Impressum:** Stand Dezember 2026, AGB-Link.
- **Registrierung:** Pflicht-Häkchen „Ich akzeptiere die AGB und habe die Datenschutzerklärung gelesen“. Der Server verlangt `agb` und `datenschutz` und speichert den Zeitpunkt (`agb`, `agbStand`).
- **Meldungen:** `statusZeit` bei „erledigt“ bzw. „verworfen“. Ein Aufräumen beim Start und täglich löscht sie samt Anhang nach 365 Tagen; offene Meldungen bleiben.
- **Live-Server:** Protokolle mit IP-Adressen werden nach 7 Tagen gelöscht (journald und Syslog; Einstellung vom 18.12.2026).

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 6 Löschtests: 366/364 Tage, offen, ohne Zeitpunkt, Admin-HTTP, Planer.
  - AGB-Tests bei der Registrierung.
  - Gegenproben: Aufbewahrung 500 Tage bzw. AGB-Prüfung entfernt → rot.
- Browser: AGB, Datenschutz und Impressum auf iPhone 13 und PC ohne Überlauf und ohne Fehler, keine toten Links. Registrierung mit neuem Häkchen in einer Wegwerf-Instanz.
- **Hinweis:** Entwurf, keine Rechtsberatung. Vor kostenpflichtigen Angeboten rechtlich prüfen lassen und Widerrufsbelehrung, Umsatzsteuer und Abo-Details ergänzen.

### Danke
- Sebastian (AGB- und Datenschutz-Vorlage)

## 0.7.124 — 18.12.2026
Melden von außen: Muse (oder andere Helfer) legen Fehler und Ideen aus Discord direkt im Admin an.

### Hinzugefügt
- **Admin → Features/Bugs → „Melden von außen (z. B. Muse/Discord)“:**
  - Schlüssel erzeugen, erneuern (der alte ist sofort ungültig) und ausschalten.
  - Formular-Link, API-Adresse und eine fertige Anleitung „zum Weitergeben an Muse“ zum Kopieren.
- **Formular** `https://spiel.skaldenfeld.com/melden?k=…` (ohne JavaScript):
  - Felder: Art (Fehler/Idee), Titel, Beschreibung, Gemeldet von, Quelle, Discord-Link, Gerät, Version.
  - Nach dem Senden „Danke, angelegt“ und ein leeres Formular.
  - Ungültiger oder abgeschalteter Link: neutrale Hinweisseite.
- **API** `POST /api/extern/meldung` mit `Authorization: Bearer …` und JSON. Antwort `{ok, id}`, bei Dubletten zusätzlich `doppelt:true`.
- **Grenzen:**
  - Text ≤ 4000, Titel ≤ 120 Zeichen, Körper ≤ 16 KB.
  - 60 Meldungen je Stunde, 30 Fehlversuche je Stunde und Adresse.
  - Nur `https`-Links. Dubletten werden 24 h lang erkannt.
- **In der Liste:** externe Meldungen mit Quelle-Abzeichen und Melder-Namen, Filter Quelle Spiel/extern, Discord-Link im neuen Tab.
- `server/MELDEN-FUER-MUSE.md`: Anleitung, wird nicht ausgeliefert.

### Bugs
Keine.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 16 Tests über echten HTTP-Weg: Erfolg, 401/403/413/429, Erneuern, Aus, Dubletten, Formular GET/POST, `javascript:`-Link abgelehnt, HTML-Einschleusung.
  - Gegenprobe: Schlüsselvergleich entfernt → 5 Tests rot.
- Browser (Wegwerf-Instanz): Formular auf iPhone 13 und PC gesendet; Admin-Bereich, Quelle-Abzeichen, Filter und Discord-Link geprüft; Skript im Text wird nicht ausgeführt; keine Seitenfehler.
- **Nicht geprüft:** auf dem Live-Server mit echtem Schlüssel; den muss Sebastian im Admin einmal erzeugen.

### Danke
- Sebastian (Muse soll Fehler aus Discord melden)

## 0.7.123 — 18.12.2026
Der Bot spielt auf 3 Sterne (Zuschau-Bot und Balance-Werkzeug).

### Hinzugefügt
- **3-Sterne-Plan im Bot** (Wunsch Sebastian: „Der Bot schaut immer, dass er 3 Sterne bekommt“):
  - Eine Mission endet, sobald alle Ziele erfüllt sind. Deshalb hält der Bot das letzte zurückhaltbare Ziel zurück, bis die Ruhm-Schwelle für ★★★ erreicht ist.
  - Bis dahin sammelt er gezielt Ruhm: Wächter- und Angriffsgebiete erobern, Ruhm-Gebiete besetzen, Überfälle abwehren. Den letzten Rabenclan-Stützpunkt bzw. die letzte Eishöhle schont er dabei bis 45 min.
  - Die Bot-Leiste zeigt z. B. „Ruhm sammeln für ★★★ (noch 24) – Ziel „…“ wartet bis 60 Ruhm“.
  - Obergrenze: Nach 75 min oder 20 min ohne Ruhm-Zuwachs gibt er das Ziel frei und vermerkt es.
- `werkzeuge/durchspielen.mjs`: `sterne_plan` im JSON-Bericht.

### Bugs
- Bot im Stil „schnell“: eroberte das einzige Stein-Gebiet nie (M2/M4 hingen im 90-min-Limit). Außerdem fehlte ihm in M9 lange Silber für Söldner; er verkauft dafür jetzt früher Nahrung und Stein.

### Getestet
- Bot (10 Missionen × 3 Stile): alle 30 Läufe Sieg mit **3 Sternen** (vorher 20 von 30 und 3 Zeitlimits). Längste Läufe 69 min (M6 normal, M9 schnell), sonst unter 55 min. Stichprobe selbst nachgerechnet: M1 normal, M6 normal, M8 vorsichtig, M10 schnell – alle 3★.
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 5 Tests in `bot-sterne.test.js`: Ruhm-Absicht, kein vorzeitiges Ende, Siegel nicht zu früh, Zeitgrenze.
  - Gegenprobe: Plan abgeschaltet → 3 von 5 rot.
- Zuschau-Bot im Browser (M1, Anfang): Leiste zeigt die Ruhm-Absicht, keine Seitenfehler.
- **Nicht geprüft:** Zuschau-Bot bis Missionsende im Browser; Handy-Größe.

### Danke
- Sebastian (Bot auf 3 Sterne)

## 0.7.122 — 18.12.2026
Selbst-Registrierung als Alpha-Tester; auf skaldenfeld.com wird nur noch mit Konto gespielt.

### Hinzugefügt
- **„Alpha-Tester werden“** (Wunsch Sebastian: „Jetzt spielen“ → als Alpha-Tester anmelden):
  - Ohne Konto zeigt die Spielseite zuerst ein Fenster mit den Reitern „Anmelden“ und „Alpha-Tester werden“.
  - Abgefragt werden Spielername, E-Mail, Passwort, das Pflicht-Häkchen Datenschutz und ein freiwilliges Häkchen für Neuigkeiten.
  - Danach ist man sofort angemeldet, es gibt keine Bestätigungs-Mail. Ein lokaler Spielstand wird ins Konto übernommen.
  - „Passwort vergessen?“ verweist aufs Impressum; zurückgesetzt wird im Admin.
- **Kontopflicht** auf skaldenfeld.com (`kontoPflicht`). Am Testserver darf man weiter ohne Konto spielen; mit `?konto=pflicht` lässt sich die Pflicht erzwingen. Zuschauen (`?zuschauen=`) bleibt ohne Konto.
- **Server** `POST /api/registrieren`:
  - Namen 3–20 Zeichen (auch Umlaute), eindeutig ohne Groß-/Kleinschreibung, reservierte Namen gesperrt. Passwort ≥ 8 Zeichen, E-Mail eindeutig.
  - Honeypot. Höchstens 5 Registrierungen je IP und Stunde (danach 429), Körper ≤ 8 KB.
  - Konto mit `alpha`, `registriert`, `email`, `neuigkeiten`, Zeitpunkt der Datenschutz-Zustimmung. `/api/ich` liefert `alpha`.
- **Admin:** Abzeichen „Alpha · Datum“ und Filter „Alpha-Tester“. Im Spieler-Fenster stehen E-Mail und Neuigkeiten ja/nein. Das Dashboard zeigt „n Alpha-Tester · +m neu (7 Tage)“.
- **Datenschutz:** Abschnitt „Konto und Alpha-Registrierung“ (rechtliche Prüfung steht noch aus).

### Bugs
- „Passwort zurücksetzen“ im Admin klappte nicht für Namen mit Umlaut oder Leerzeichen; das alte Namensmuster gilt jetzt nur für neue Konten über das Werkzeug.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu 17 Registrierungs-Tests: Erfolg + Cookie, doppelter Name/E-Mail, kurzes Passwort, Datenschutz fehlt, Honeypot, 429, gesperrtes Konto, Kontopflicht-Regel, Admin-Felder, Übernahme des lokalen Spielstands.
  - Gegenproben: Datenschutz-Prüfung, Honeypot und Limit einzeln aus → jeweils rot.
- Browser in einer Wegwerf-Instanz (eigener Datenordner) auf iPhone 13, iPhone SE, iPad und PC: 136 Prüfungen ohne Fehler.
  - Fenster erscheint; Fehlermeldungen; Registrieren → Kampagnenkarte; Abmelden; Anmelden.
  - `?mission=` ohne Konto zeigt das Fenster. Kein Überlauf, Knöpfe ≥ 44 px.
- **Nicht geprüft:** echte Handy-Tastatur (nur nachgestellt); keine Konten auf dem Live-Server angelegt; der Datenschutz-Text ist nicht rechtlich geprüft.

### Danke
- Sebastian (Alpha-Tester-Anmeldung)

## 0.7.121 — 18.12.2026
Jeder Bot-Lauf steht sofort im Admin unter „Testläufe“.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- **Testläufe leer, obwohl der Bot lief** (gemeldet von Sebastian): Ein Lauf wurde erst angelegt, wenn man am Bot-Gerät „📡 Mitschauen“ antippte. Jetzt meldet sich jeder Bot-Start gleich selbst an (für Testkonten bzw. am Testserver). 📡 zeigt danach nur Code und QR-Code. Klappt das Anmelden nicht, läuft der Bot trotzdem.

### Getestet
- Alle Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
- Browser (PC, Testserver): `?mission=m1_ankunft&bot=normal` → nach dem Start `POST /api/lauf`, danach Stand- und Ereignis-Pakete. Der Code steht im Spiel bereit, keine Seitenfehler.
- **Nicht geprüft:** auf spiel.skaldenfeld.com mit Testkonto im Browser.

### Danke
- Sebastian (Testläufe leer)

## 0.7.120 — 18.12.2026
Zuschau-Bot Etappe 2 „Mitschauen“ auf mehreren Geräten; Armee nimmt den Weg über eigenes Land, Rückfrage auf allen Befehlswegen.

### Hinzugefügt
- **Mitschauen** (nur Testkonten bzw. Testserver):
  - In der Bot-Leiste „📡 Mitschauen“ zeigt Code, QR-Code und Link `/?zuschauen=CODE`.
  - Andere Geräte (iPhone, iPad, PC) sehen den Lauf live, ohne Anmeldung.
  - Aufbau Leiter–Zuschauer: Schnappschuss alle 4 s, Ereignisse sofort (Zeiger, Klick, Absicht, Tempo/Pause, Kamera). Dazwischen rechnet der Zuschauer selbst weiter, ohne Lockstep.
  - Der Zuschauer speichert nichts, nimmt keine Eingaben an und hat ein Band „👀 Du schaust zu“ mit „Kamera folgen“.
  - Abweichungen (Spielzeit, Einheiten, Gebäude) gehen als Prüfwert an den Server.
  - „Ich übernehme“ beendet den Lauf nicht; die Zuschauer sehen dann dem Menschen zu. Ende über „Lauf beenden“, am Missionsende oder 30 min ohne Lebenszeichen.
- **Server** `server/lauf.js`: `POST /api/lauf`, `PUT …/stand` (≤ 3 MB), `POST …/ereignis`, `GET /api/lauf/<code>`, `…/diagnose`, `…/ende`. Schreiben nur mit `X-Lauf-Schluessel`, Läufe nur im Arbeitsspeicher.
- **Admin „🤖 Testläufe“:** reine Übersicht der laufenden und kürzlich beendeten Läufe (Code, Mission, Konto, Zuschauer-Geräte, Abweichung) mit „👀 Zuschauen“ und QR-Code. Route `GET /admin/api/laeufe`.

### Bugs
- **Armee lief durch fremdes Land** (gemeldet von Sebastian, M8):
  - Mit einem Gebietsbefehl jagten Truppen jeden Gegner in Sichtweite, auch im Nachbarland, auf dem kürzesten Weg quer durch Rabenland.
  - Jetzt jagen sie nur Gegner im Zielgebiet, im eigenen Land oder auf dem gewählten Weg. Gegner in Reichweite und Notwehr gelten weiter.
  - Die Verfolgung nimmt dieselbe Wegwahl wie der Marsch (erst eigenes Land).
- **Rückfrage fehlte:** „Armee hinschicken“ im Info-Fenster und der Angriff auf einen angetippten Gegner fragten nicht nach dem Weg durch fremdes Land. Jetzt laufen alle Befehlswege über dieselbe Rückfrage.
- **Bot:** Gibt es keinen Weg über eigenes Land, nimmt er den besten Weg der Rückfrage (Korridor) und nennt ihn in Bot-Leiste und Spur („über …“).

### Getestet
- Alle 470 Tests grün (`node tests/lauf.js`), neu:
  - 11 Server-Tests Mitschauen: Code-Format, 403 ohne Schlüssel, 401 auf dem echten Server ohne Testkonto, Ablauf nach 30 min, 413, Zuschauer-Zählung, Admin-Route.
  - 6 Client-Tests.
  - 7 Tests Weg über eigenes Land: Spieler, Gegner-Angriff, Bot mit Korridor, Quelltext-Prüfung aller Befehlswege.
- **Gegenproben:** Schlüsselprüfung aus → 2 Tests rot; alter Armee-Code → 6 von 7 Weg-Tests rot.
- **Bot M6/M7/M8 (normal, 3 Entscheidungstakte):** alle 18 Läufe gewonnen.
- **Browser:**
  - PC als Leiter (Bot schnell, 4×), iPhone 13 und iPad als Zuschauer: gleicher Stand (Spielzeit, Gebäude, Siedler).
  - Zeiger sichtbar, Pause wird übernommen.
  - Zuschauer speichern nichts und Klicks wirken nicht.
  - Keine Seitenfehler.
  - Rückfrage „Kein Weg über dein Land“ über Info-Fenster, Karte und Gegner am PC.
- **Nicht geprüft:** echte iPhones/iPads; Mitschauen auf skaldenfeld.com mit Testkonto im Browser (nur per HTTP-Test); Handy-Ansicht der Rückfrage.

### Danke
- Sebastian (Weg durch fremdes Land, Mitschauen auf mehreren Geräten)

## 0.7.119 — 18.12.2026
Schlachtruf und Heilung an den Einheiten sichtbar; Schmieden Stufe für Stufe; Reif statt Eisnadeln im Rabenland.

### Hinzugefügt
- **Fähigkeiten sichtbar** (rein grafisch, `einheitengrafik.js`/`gebietskarte.js`):
  - Beim Auslösen läuft vom Jarl eine Welle bis zum Wirkradius (4 Felder), 1,2 Spielsekunden. Beim Schlachtruf ist sie glutrot mit Schall-Bögen, bei der Heilung grün. Jede erreichte Einheit blitzt kurz auf.
  - Solange die Fähigkeit wirkt:
    - Schlachtruf: orange-roter Bodenschimmer, aufsteigende Glut, kleines Schwertkreuz am Kopf.
    - Heilung: grüner Schimmer, aufsteigende „+“, grün leuchtender Lebensbalken.
  - Die letzten 2 s blenden aus. Nur eigene Einheiten.
- **Rabenland:** flache Reif-Flecken (Variante C) statt stehender Eisnadeln.

### Bugs
- **Stahl-Ausrüstung ohne Bronze/Eisen:** Die Regel ließ Stufen überspringen. Der Bot schmiedete deshalb direkt Stahl, während die Schmiede dir nur Bronze anbot. Jetzt gilt für alle „Stufe für Stufe“ (Bronze → Eisen → Stahl), mit der Meldung „Erst … schmieden“. Der Bot plant Erze, Schmelze und Schmiede für den ganzen Weg.

### Getestet
- Alle 446 Tests grün (`node tests/lauf.js`, sauberer Arbeitsbaum nur mit diesem Release).
  - Neu: Grafik-Hilfen der Fähigkeiten (Ein-/Ausblenden, Welle, Blitz, Zeichnen).
  - Schmiede Stufe für Stufe (Eisen erst nach Bronze, Stahl erst nach Eisen).
  - Gegenprobe: mit der alten Regel werden 2 Tests rot.
- Bot (normal), alle Siege: M1 2★, M2–M5 3★, M6 2★, M7 2★, M8 2★ in 36 min (vorher 28, jetzt mit Bronze und Eisen vorher), M9/M10 3★. M8 vorsichtig 39 min, schnell 38 min (3★).
- Browser: Fähigkeiten auf Desktop (normal/nah) und iPhone 13 ausgelöst, keine Fehler, Bildrate −3 bis −6 % (nah gezoomt −17 %, einmal gemessen). Reif im Rabenland von M8 am Desktop angesehen, keine Fehler.
- **Nicht geprüft:** echte Geräte; die Schmiede-Ansicht im Browser (sie ist unverändert und zeigt weiter die nächste Stufe).

### Danke
- Sebastian (Fähigkeiten sichtbar machen, Eisnadeln, Stahl ohne Bronze)

## 0.7.118 — 18.12.2026
Rabenclan in M7/M8 gefährlich, Handy-Oberfläche platzsparend.

### Hinzugefügt
- **Handy-Oberfläche** (nur schmale Bildschirme, Bedingung wie die kompakte Leiste; iPad/PC unverändert):
  - Rohstoffe in einer schmalen Zeile (Symbol + Zahl), Ketten nur mit Endprodukt im Goldrahmen (orange, wenn eine Zutat fehlt), volles Lager/Hunger rot, Bürger rot bei vollen Wohnplätzen. Antippen klappt die ausführliche Ansicht auf (▾/▴).
  - Titelzeile: Ziele als Knopf „🎯 0/3 · ⭐ 0“ (öffnet die Ziel-Liste); Vollbild, Ton, Zuschau-Bot, App und Neu im ⋯-Menü.
  - Fenster unten 36 % hoch, Kopf in einer Zeile, Griff zum Größerziehen (75 %). Baumenü: eine Zeile je Gebäude, Beschreibung beim Antippen, „in Gebiet ›“ im Kopf. Gebiet: „Besetzen · Kosten“ in einem Knopf, Vorräte/Bonus/Bauplätze als kleine Felder.
- **Rabenclan-Startheer:** neue KI-Einstellung `start_heer` (Standard 0) – bei neuem Spielstand stehen so viele Rabenkrieger am Stammsitz.
- **M7 „Das Eis wächst“:** Rabenclan mit 4 Kriegern, erster Angriff ab 7 min (statt 12), Ausbreiten ab 4 min (statt 20), Pause 3 min, schon ab 3 Kriegern. Sterne-Schwellen 100/220.
- **M8 „Kohle und Stahl“:** Kupferkuppe, Nebelsenke und Eisenrinne gehören dem Rabenclan (je 3 Rabenkrieger Besatzung), Startheer 5, erster Angriff ab 6 min. Neue Ziele (hinten angehängt): Kupferkuppe zurückholen, 8 Rabenkrieger besiegen. Sterne-Schwellen 140/300. Intro-Satz 3 und Zielansage neu eingesprochen.

### Bugs
- Geladene Spielstände bekommen Ziele, die nach dem Speichern dazugekommen sind, nachgetragen (`missionAnlegen`). Vorher hätte ein alter Stand weniger Ziel-Einträge gehabt.
- Bot (Balance-Werkzeug/Zuschau-Bot): zählt bei Raben-Gebieten nur das Raben-Heer als Gegner, nicht Besatzungen ferner Gebiete – sonst griff er Raben-Gebiete nie an.
- Erzählerstimme: Aussprachehilfe für „Rabenkrieger“ (Whisper hörte „Grabenkläger“).

### Getestet
- Alle 440 Tests grün (`node tests/lauf.js`, in einem sauberen Arbeitsbaum nur mit den Dateien dieses Release), neu: `start_heer` (Standard 0, Startheer bei neuem Stand, keins beim Laden), M8-Startlage, alter Spielstand bekommt neue Ziele nachgetragen.
  - Gegenproben: `start_heer`-Bedingung verfälscht → rot; Nachtragen der Ziele entfernt → rot.
- Bot (`werkzeuge/durchspielen.mjs`): M7 vorsichtig/normal/schnell Sieg in 19/19/20 min (2/2/0 Raben-Angriffe), M8 Sieg in 30/28/24 min (2/2/1 Angriffe), alle 2 Sterne. Übrige Missionen gewinnen weiter mit 3 Sternen.
- Alter M8-Spielstand (alte Daten gespielt, gespeichert, mit neuen Daten geladen und weitergespielt): keine Fehler.
- Handy (Playwright Chromium + WebKit): iPhone 13, iPhone SE, iPhone quer – kein Überlauf, keine Fehler, nichts verdeckt in Leiste zu/auf, Ziele, ⋯-Menü, Baumenü, Gebiet, großem Fenster und Gebäudefenstern. iPad hoch/quer und PC pixelgleich zu vorher.
- Zuschau-Bot am iPhone mit neuer Oberfläche: in 75 s 5 Gebäude gebaut, 2 Gebiete besetzt, keine Fehler.
- Sprachaufnahmen M8 Szene 3 und 4 mit Whisper gegengehört (alle Sätze ≥ 80 %).
- **Nicht geprüft:** echte iPhones/iPads; die Sterne-Schwellen sind nur am Bot eingestellt.

### Danke
- Sebastian (Rabenclan in M7/M8 zu harmlos, Handy zu wenig Platz)

## 0.7.117 — 18.12.2026
iPad als App: Leiste oben unter dem Weichzeichner des Systems hervorgeholt; Versionsnummer auf der Weltkarte verschwindet nicht mehr hinter dem Missionsfenster.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- **iPad (als App): oben weiterhin verschwommen** (trotz v0.7.84).
  - Gemessen im neuen Bildschirmfoto: Die Statusleiste ist nicht schwarz, die Karte reicht bis ganz oben. Das Meer wird von etwa 67 Punkten unter dem oberen Rand nach oben hin dunkler und weicher; die Kopfleiste begann bei etwa 44 Punkten, das Ziele-Feld darunter war scharf.
  - Neueres iPadOS übergeht `apple-mobile-web-app-status-bar-style: black`. Daher jetzt: Am iPad als App (Erkennung im Kopf von heerfahrt.html, Klasse `ipad-app`) ist `--sat` um 36 px größer. Kopfleiste, Kampagnenkopf und alle Elemente am oberen Rand beginnen tiefer, der dunkle Streifen `.statusband` füllt den Bereich darüber.
  - Im Browser, am iPhone und am PC ändert sich nichts.
- **Versionsnummer weg nach einer Mission:** Nach der Rückkehr ist das Missionsfenster offen und verdeckte die Ecke unten rechts (am iPad auch beim ersten Öffnen).
  - Die Ecke weicht dem Fenster jetzt aus: breit links neben das Fenster, am Handy über die Leiste unten. Sie folgt beim Auf-/Zuklappen und bei anderer Fenstergröße.
- Hinweis „Neue Version verfügbar“ nutzt denselben oberen Abstand.

### Getestet
- Alle 438 Tests grün (`node tests/lauf.js`), Skripte syntaktisch geprüft.
- Browser (Playwright), Kampagne → Mission → zurück auf Desktop, iPad quer/hoch und iPhone 13: Versionsecke jedes Mal frei sichtbar und im Bild, keine Seitenfehler.
  - Gegenprobe: Mit dem alten Stand war die Ecke am iPad vom Missionsfenster verdeckt.
- iPad als App im Test-Browser nachgestellt: Kopfleiste beginnt bei 46 statt 10 px, dunkler Streifen 36 px. Am iPad im Browser, als App am iPhone und am PC unverändert (10 px, kein Streifen).
- **Nicht geprüft:** am echten iPad. Den Weichzeichner gibt es nur dort.

### Danke
- Sebastian (Meldung mit Bildschirmfoto)

## 0.7.116 — 18.12.2026
Neuigkeiten zeigen zu jeder Version auch die Uhrzeit der Veröffentlichung.

### Hinzugefügt
- „📜 Neuigkeiten“ / „✨ Was ist neu“: Die Kopfzeile jeder Version lautet jetzt z. B. „Version 0.7.112 · 18.12.2026, 17:57 Uhr“.
  - Neues Feld `uhrzeit` (HH:MM) in `src/daten/neuigkeiten.json`. Ältere Einträge haben die Zeit ihres Release-Tags.
  - Fehlt die Uhrzeit oder ist sie ungültig, steht wie bisher nur das Datum da.

### Bugs
Keine.

### Getestet
- Alle 438 Tests grün (`node tests/lauf.js`), davon 1 neu: Kopfzeile mit/ohne/kaputter Uhrzeit und ohne Datum; die Datei-Prüfung kontrolliert jetzt auch das Uhrzeit-Format.
  - Gegenprobe: Mit der Uhrzeit „25:99“ in der Datei wird der Test rot.
- Im Browser (Desktop, iPad, iPhone): Fenster geöffnet, alle Versionen zeigen „· Datum, HH:MM Uhr“, kein Überlauf, am iPhone passt die Zeile neben „aktuell“.

### Danke
- Sebastian (Wunsch: Uhrzeit dazu)

## 0.7.115 — 18.12.2026
Zuschau-Bot, Etappe 1: Testkonten können im Spiel sagen „🤖 Bot macht weiter“ und zusehen, wie der Bot die Mission mit sichtbarem Mauszeiger weiterspielt.

### Hinzugefügt
- **🤖 Bot macht weiter** (nur für Testkonten und am PC-Testserver, normale Spieler sehen nichts):
  - In der Kopfleiste der Mission öffnet 🤖 ein Menü: Spielstil (vorsichtig/normal/schnell) wählen und „Bot macht weiter“.
  - Der Bot spielt ab der aktuellen Stelle im eigenen Spielstand weiter. Ein Sieg zählt wie ein eigener.
  - Läuft der Bot, wird der Knopf zu 🙋 „Ich übernehme“. Direkt starten geht auch mit `?bot=normal|vorsichtig|schnell` in der Adresse.
- **Bot-Leiste:** ⏸/▶ (Spiel und Bot), Tempo 1×/2×/4×, „Was er vorhat“ (z. B. „Wohnhaus bauen (Wachstum)“) und „🙋 Ich übernehme“.
- **Sichtbarer Zeiger:**
  - Ein Mauszeiger mit Bot-Abzeichen fährt zum Ziel, die Karte schwenkt mit, ein gelber Ring zeigt den Klick.
  - Bauen, Ausbauen, Ausbilden, Schmieden, Anheuern, Handel, Besetzen, Siegel, Arbeiter und Fähigkeiten laufen über echte Klicks auf die Knöpfe im Spiel.
  - Armee-Befehle: echter Klick auf „⚔️ Armee“ und Zeigerfahrt zum Ziel, der Befehl selbst wie beim getesteten Bot.
  - Routine (Arbeiter verteilen, Erze, Schmelzwaren) läuft ohne Zeigerfahrt.
- **Spur:** Jede Bot-Aktion steht als „🤖 …“ im Ablauf der Meldungen. So sieht man bei einem Fehler, dass der Bot gespielt hat.
- Klickst du selbst, während der Bot läuft, erscheint „Du klickst – der Bot macht weiter“. Nur 🙋 stoppt ihn.

### Bugs
Keine.

### Getestet
- Alle 437 Tests grün (`node tests/lauf.js`), davon 8 neu: Berechtigung (Testserver, Testkonto, normales Konto), `?bot`-Wert, Zeigerbahn und -dauer, Taktlogik (Pause, Dialog, Missionsende, nicht fällig), Absicht → Klickweg, Spielzeit an den Bot.
  - Gegenprobe: Mit falscher Berechtigung bzw. ohne Tempo-Bedingung werden die Tests rot.
- Bot-Werkzeug unverändert: M7 normal vorher/nachher gleicher Bericht.
- Im Browser:
  - M1 mit Bot bei 4×: **Sieg mit 2 Sternen** nach 666 s Spielzeit (167 s Echtzeit), 12 verschiedene „Was er vorhat“-Anzeigen, keine Fehler (selbst nachgeprüft).
  - ⏸ hält Spiel und Bot an, 🙋 stoppt den Bot (danach keine neuen Gebäude), Neustart mit anderem Stil.
  - Desktop, iPad und iPhone ohne seitliches Scrollen.
- Bekannte Schwäche: Am iPhone ist es eng. Die Bot-Leiste liegt über einem Teil der Vorratsleiste, und der Zeiger ist bei offenem Info-Fenster nur kurz zu sehen.

### Danke
- Danke an Sebastian für die Idee, dem Bot beim Spielen zuzusehen und jederzeit übernehmen zu können.

## 0.7.114 — 18.12.2026
Die aktuelle Versionsnummer steht auf der Weltkarte klein unten rechts.

### Hinzugefügt
- **Versionsnummer unten rechts** auf der Kampagnen-/Weltkarte, dezent („v0.7.114“). Ein Tipp darauf öffnet die Neuigkeiten.
  - Sie liegt hinter dem Missionsfenster, weil dort unten die Version ohnehin steht. So verdeckt sie am Handy nicht „Mission starten“.

### Bugs
Keine.

### Getestet
- Alle 429 Tests grün (`node tests/lauf.js`).
- Im Browser (Desktop, iPad, iPhone): In der Weltansicht ist die Nummer sichtbar und öffnet die Neuigkeiten. Bei offenem Missionsfenster liegt sie dahinter, der Knopf „Mission starten“ bleibt frei. Keine Fehler.

### Danke
- Danke an Sebastian für den Wunsch, die Version immer sehen zu können.

## 0.7.113 — 18.12.2026
Update-Verlauf für Spieler: Unter „📜 Neuigkeiten“ steht verständlich, was sich geändert hat, und nach einem Update erscheint einmal „Was ist neu“.

### Hinzugefügt
- **📜 Neuigkeiten:**
  - Ein eigener Update-Verlauf für Spieler (`src/daten/neuigkeiten.json`), je Version mit Titel und den Rubriken Neu / Verbessert / Behoben.
  - In Spielersprache, ohne Technisches. Er reicht zurück bis zu Akt 2 und zum eigenen Server.
  - Erreichbar über das Konto oben rechts und unten im Missionsfenster („v0.7.x · 📜 Neuigkeiten“), auch ohne Anmeldung.
- **„Was ist neu“ nach einem Update:** Einmal automatisch, nur die Versionen seit dem letzten Besuch. Beim allerersten Besuch nicht.
- **Konto-Menü:** Ein Tipp auf das Konto öffnet ein kleines Menü (📜 Neuigkeiten, 🚪 Abmelden), statt gleich „Abmelden?“ zu fragen.

### Bugs
Keine.

### Getestet
- Alle 429 Tests grün (`node tests/lauf.js`), davon 2 neu:
  - Versionsvergleich und „seit dem letzten Besuch“.
  - Neuigkeiten-Datei gültig, neueste zuerst, nicht neuer als das Spiel, nichts Technisches.
- Im Browser (Desktop, iPad, iPhone) gegen eine Test-Instanz mit angemeldetem Testkonto:
  - „Was ist neu“ erscheint nach einem Update mit den richtigen Versionen und beim nächsten Laden nicht mehr.
  - Konto-Menü öffnet sich, „Neuigkeiten“ zeigt alle Versionen.
  - Das Fenster passt auf jeden Bildschirm, keine Fehler.

### Danke
- Danke an Sebastian für den Wunsch nach einem Update-Verlauf für Spieler.

## 0.7.112 — 18.12.2026
Die Einladung „Skaldenfeld als App“ zeigt am iPad in Brave die richtige Stelle, und Dialoge im Admin-Bereich passen aufs iPhone.

### Hinzugefügt
Keine.

### Bugs
- **App-Einladung am iPad in Brave falsch:**
  - Brave gibt sich auf iPhone/iPad als Safari aus. Deshalb stand dort „oben rechts auf Teilen“ samt Pfeil, in Brave liegt Teilen aber oben links. Jetzt wird Brave erkannt, wenn es sich zu erkennen gibt, und die Anleitung nennt die Stelle je Browser (Safari am iPad oben rechts, Brave am iPad oben links, am iPhone meist unten).
  - Der Pfeil erscheint nur noch am iPhone in Safari.
- **„Teilen-Menü öffnen“ führte nicht zu „Zum Home-Bildschirm“:** Der Knopf öffnete das Teilen-Fenster der Seite, und dort bietet Apple „Zum Home-Bildschirm“ gar nicht an, nur über den Teilen-Knopf des Browsers. Auf iPhone/iPad fällt der Knopf deshalb weg.
- **Admin: Dialoge am iPhone rechts abgeschnitten:** Dialoge mit breiterem Inhalt ragten über den Bildschirmrand. Jetzt passen sie sich der Breite an und scrollen bei Bedarf.

### Getestet
- Alle 427 Tests grün (`node tests/lauf.js`), davon 1 neu: Stelle des Teilen-Knopfs je Browser (Safari, Brave, Chrome, iPhone).
- Im Browser (iPad nachgestellt): als Safari „oben rechts (Safari)“, als Brave (`navigator.brave`) „oben links“. Beide ohne „Teilen-Menü öffnen“ und ohne Pfeil, keine Fehler.
- Admin am iPhone: alle Dialoge innerhalb des Bildschirms. Admin-Oberflächentest 218 Prüfungen, 0 Fehler.
- Ob echtes Brave am iPad `navigator.brave` mitbringt, ist nicht geprüft. Falls nicht, steht dort trotzdem die Übersicht mit „Brave am iPad: oben links“.

### Danke
- Danke an Sebastian für den Hinweis vom iPad mit Brave.

## 0.7.111 — 18.12.2026
Die Vorratsleiste zeigt jetzt die ganze Stahl-Kette und knappe Zutaten, der Admin-Bereich meldet neue Bugs und Ideen nach wenigen Sekunden. Dazu 💡 auf der Kampagnenkarte, ein sichtbarer Vollbild-Knopf und das M8-Intro neu eingesprochen.

### Hinzugefügt
- **Stahl-Kette in der Vorratsleiste:** Statt „Eisenerz → Eisen“ und getrennt „Kohle → Stahl“ steht jetzt in einem Rahmen **Eisenerz → Eisen + Kohle → Stahl**. So sieht man, dass Stahl Eisen und Kohle braucht.
- **Knappe Zutaten sichtbar:**
  - Kupfer-, Zinn- und Eisenerz sowie Kohle bleiben oben stehen, solange eine Schmelze oder Köhlerei sie braucht, auch bei leerem Lager. Vorher verschwanden sie, sobald die Schmelze jedes Stück sofort verbrauchte.
  - Fehlt einer arbeitenden Schmelze eine Zutat, bekommt sie einen orangen Rand.
  - Im Schmelzen-Fenster steht dann „⚠ Nachschub knapp: … – es geht nur so schnell, wie es nachkommt“ und beim Ertrag „bis +6/min“ statt „+6/min“.
- **Admin-Bereich aktualisiert sich selbst:**
  - Meldungen werden alle 5 s abgefragt, der Rest alle 30 s, und sofort beim Zurückkehren zum Tab.
  - Eine neue Meldung zeigt einen Hinweis („🐞 Neuer Fehler: …“ / „💡 Neue Idee: …“).
  - Der Tab-Titel zeigt die Zahl der offenen Meldungen, z. B. „(3) Skaldenfeld Admin“.
- **💡 auf der Kampagnenkarte:** Ideen und Fehler kann man jetzt auch auf der Weltkarte melden.
- **Kopfleiste der Kampagnenkarte auf dem Handy:** Auf schmalen Bildschirmen zeigt der Konto-Knopf nur 👤 und der Titel wird gekürzt. Bis 370 px steht nur das Logo da, damit alle Knöpfe Platz haben.
- **Mine, klarerer Text:** Bei mehreren Arbeitern steht jetzt z. B. „2 Arbeiter teilen sich auf 3 Erze auf – je ⅔ Arbeiter pro Erz (zusammen 2)“ statt „je zwei Drittel“.
- **Bot-Grundlage für den Zuschau-Bot:** Das „Gehirn“ des Test-Bots liegt jetzt in `src/logik/bot.js` und kann später auch im Browser laufen. Es liefert, was der Bot vorhat, z. B. „Schmiede bauen – Eisen fehlt“, und führt es aus. `werkzeuge/durchspielen.mjs` spielt damit genau wie vorher.

### Bugs
- **Vollbild-Knopf ohne Symbol:** Neben dem Konto bzw. zwischen 💡 und 🔊 war nur ein leeres Feld. Das Symbol wurde gesetzt, bevor der Knopf auf der Seite stand, und danach nie wieder. Jetzt ist es sofort da.
- **Meldungsfenster und Versionshinweis auf der Kampagnenkarte unsichtbar:** Die Kampagnenkarte blendete beide aus. Jetzt erscheinen sie.
- **M8-Intro mit Sprechfehlern:** Die Stimme sagte u. a. „Die Bauer“ statt „Baue“, „Kläger“ statt „Krieger“ und „Sperre“ statt „Späher“. Alle Szenen von M8 (Film, Ziele, Abschluss) sind neu eingesprochen. Das Sprechwerkzeug prüft jetzt zusätzlich, ob Whisper „Clan“, „Köhler“, „Späher“ und „Axtkrieger“ hört.

### Getestet
- Alle 426 Tests grün (`node tests/lauf.js`), davon 6 neu:
  - Bot-Kern: baut, gleiche Ergebnisse bei zwei Läufen, Schritt für Schritt wie am Stück, unbekannte Mission/Stil.
  - Leiste: Stahl-Kette in einer Gruppe; Zutaten einer arbeitenden Schmelze sichtbar und knapp.
  - Gegenprobe: Ohne das Anhängen der Kette wird der Test rot.
- Bot vor und nach dem Umbau: alle 10 Missionen × 3 Stile mit identischen Berichten. M2 vorsichtig, M7 normal und M9 schnell zusätzlich selbst nachgerechnet.
- Im Browser:
  - M8 auf Desktop, iPad und iPhone: Leiste zeigt „Eisenerz → Eisen + Kohle → Stahl“, kein seitliches Scrollen, keine Fehler.
  - Kampagnenkarte auf Desktop, iPad, iPhone 13, iPhone SE und Android mit 360 px: Vollbild-Symbol da, 💡-Dialog sichtbar und schließbar, alle Knöpfe im Bildschirm.
  - Admin gegen eine Test-Instanz: Eine von außen geschickte Idee erscheint nach 3,7 s als Hinweis, der Tab-Titel zählt hoch. Oberflächentest 218 Prüfungen, 0 Fehler.
- M8-Stimme per Whisper gegengehört. Die meisten Fehler sind weg. „Clan“, „Köhler“/„Köhlerei“ und „Späher“ erkennt das Whisper-Modell weiterhin teils falsch. Ob sie wirklich falsch klingen, ist nicht geprüft und muss Sebastian anhören.

### Danke
- Danke an Sebastian für die Hinweise zu 💡 auf der Kampagnenkarte, zum unsichtbaren Vollbild-Symbol, zur Stahl-Anzeige, zur leeren Bronze-Anzeige, zum ⅔-Text, zum M8-Intro und zur Aktualisierung des Admin-Bereichs.

## 0.7.110 — 18.12.2026
Meldungen zeigen jetzt, was in den letzten Minuten davor passiert ist, mit Spielstand zum Nachladen. Neue Versionen kündigen sich im Spiel an.

### Hinzugefügt
- **„Was ist davor passiert?“ bei jeder Meldung** (💡 und automatische Fehler):
  - Das Spiel führt ein kurzes Protokoll der letzten etwa 3 Minuten: Knöpfe, gewählte Gebiete und Bauplätze, Armee-Befehle, Tempo, Ereignisse aus den Meldungen im Spiel und alle 30 s ein Lagebild.
  - Getippte Texte (Meldungsfeld, Anmeldung) werden nie mitgeschnitten.
  - Mitgeschickt werden außerdem die Lage bei der Meldung und ein Abbild des Spielstands der laufenden Mission (komprimiert).
  - Im Admin-Bereich zeigt jede Meldung die Zeitleiste (z. B. „−1:41 Armee → Kupferkuppe (hinlaufen)“) und bietet den Spielstand zum Herunterladen an.
  - Nur die neuesten 300 Meldungen behalten ihren Ablauf, ältere werden gelöscht.
- **Hinweis „Neue Version verfügbar“:**
  - Das Spiel prüft alle 90 s und beim Zurückkehren zur App, ob es eine neuere Version gibt. Dann erscheint oben ein Hinweis.
  - „Jetzt aktualisieren“ speichert und lädt neu. „Später“ blendet den Hinweis für diese Sitzung aus.
  - Während eines Films wartet der Hinweis bis danach.
- **Datenschutzerklärung** um einen Abschnitt zu Fehler- und Ideenmeldungen ergänzt.

### Bugs
- **Zu große Anfragen brachen die Verbindung ab:** War eine Anfrage größer als erlaubt, trennte der Server die Verbindung, und der Browser sah nur einen Netzwerkfehler. Jetzt kommt eine saubere Antwort „zu groß“.

### Getestet
- Alle 421 Tests grün (`node tests/lauf.js`), davon 11 neu:
  - Protokoll: 3-Minuten-Grenze, höchstens 400 Einträge, Zusammenfassen, Kürzen, Versionsvergleich.
  - Server: Anhang prüfen und zuschneiden, getrennt speichern, erster Anhang bleibt bei gleichen Fehlern, nur die neuesten 300 behalten ihren Anhang.
  - Gegenproben: Mit kaputtem Altersfilter bzw. ohne die Regel „erster Anhang bleibt“ werden die Tests rot.
- HTTP-Ablauf gegen eine Test-Instanz, mit und ohne Admin-Schlüssel: je 49 Prüfungen, 0 Fehler. Neu: Anhang annehmen, abrufen, Spielstand herunterladen und entpacken, ohne Anmeldung gesperrt, über 2 MB sauber abgelehnt.
- Vollständiger Weg im Browser gegen die Test-Instanz:
  - Mission starten, Tempo, Armee-Befehl, 💡 senden.
  - Auf dem Server liegen Spur (9 Einträge), Lage und Spielstand, und das Abbild ist entpackbar.
  - Der getippte Meldungstext steht nicht im Protokoll.
  - „Jetzt aktualisieren“ lädt neu und bleibt in der Mission.
- Admin-Oberfläche: 218 Prüfungen, 0 Fehler. Die Zeitleiste ist auf Desktop und iPhone angesehen, der Download klappt.
- Spielseite auf Desktop, iPad und iPhone: keine Fehler, kein seitliches Scrollen. Der Versionshinweis erscheint bei höherer Version und bei gleicher nicht.

### Danke
- Danke an Sebastian für die Idee, bei Meldungen den Ablauf davor mitzuschicken, und für den Versionshinweis.

## 0.7.109 — 18.12.2026
Kürzere Adresse ohne „heerfahrt.html“, Skaldenfeld-Logo im Admin-Tab und Testkonten im Admin-Bereich.

### Hinzugefügt
- **Kurze Adresse:**
  - Die Kampagnenkarte liegt jetzt direkt unter **spiel.skaldenfeld.com/**, eine Mission unter **spiel.skaldenfeld.com/?mission=m7_eis**.
  - Alte Links und Lesezeichen mit `heerfahrt.html` funktionieren weiter, die Adressleiste zeigt dann die kurze Form.
  - Die installierte App startet ebenfalls unter der kurzen Adresse.
- **Testkonto im Admin-Bereich:**
  - Im Spieler-Fenster gibt es „🧪 Als Testkonto markieren“ bzw. „aufheben“, dazu ein „Test“-Abzeichen und den Filter „🧪 Test“.
  - Testkonten zählen im Dashboard nicht mit (Spieler, aktive Spieler, Balken).
  - Später bekommen sie im Spiel Test-Werkzeuge wie „🤖 Bot macht weiter“. Das Spiel kann das schon abfragen (`/api/ich` meldet `test`).
- **Logo im Admin-Tab:** Der Admin-Bereich zeigt im Browser-Tab und auf dem Home-Bildschirm das Skaldenfeld-Logo.

### Bugs
Keine.

### Getestet
- Alle 410 Tests grün (`node tests/lauf.js`), davon 1 neu: Testkonto (Kennzeichen, zählt nicht mit, Passwortwechsel behält es, aufhebbar).
- HTTP-Ablauf gegen eine Test-Instanz, mit und ohne Admin-Schlüssel: je 42 Prüfungen, 0 Fehler. Neu dabei: Testkonto setzen, Übersicht ohne Testkonto, `/api/ich`.
- Im Browser (Desktop, iPhone), mit neuem Server-Code und mit dem alten PC-Server: `/` zeigt die Kampagne, ein alter `heerfahrt.html`-Link wird zu `/?mission=…`, Neuladen lädt die Mission, „Mission starten“, der Kampagne-Knopf und die Zurück-Taste funktionieren, keine Fehler.
- Admin-Oberfläche: 218 Prüfungen, 0 Fehler. Testkonto-Knopf gegen die Test-Instanz in beide Richtungen durchgeklickt (Desktop und iPhone).

### Danke
- Danke an Sebastian für die Wünsche: Adresse ohne heerfahrt.html, Logo im Admin-Tab und Testkonten.

## 0.7.108 — 18.12.2026
Admin-Bereich: QR-Code für Google Authenticator und klarere Anleitung am iPhone. Der Tab zeigt am PC „Skaldenfeld – Testserver“.

### Hinzugefügt
- **QR-Code beim Einrichten der Code-App:** Am PC öffnet man den Admin-Bereich und scannt den Code mit Google Authenticator (+ → QR-Code scannen). Erzeugt wird er von der freien Bibliothek „qrcode-generator“ (MIT-Lizenz, `admin/qrcode.js`). Sie läuft im Browser, ohne Verbindung nach außen.
- **Tab-Titel:** Am PC und über Tailscale steht „Skaldenfeld – Testserver“ bzw. „Skaldenfeld Admin – Testserver“. Live auf skaldenfeld.com nur „Skaldenfeld“ bzw. „Skaldenfeld Admin“. Das „– Heerfahrt“ im Titel fällt weg.

### Bugs
- **„In Google Authenticator öffnen“ öffnete am iPhone die Passwörter-App:** iOS öffnet solche Einrichtungslinks mit der eingebauten Passwörter-App, eine Webseite kann das nicht ändern. Der Knopf heißt jetzt „In Code-App öffnen“, mit Hinweis darauf. Die Anleitung führt am Handy für Google Authenticator über „Kopieren“ → „Einrichtungsschlüssel eingeben“.
- **Anmeldefenster am iPhone zu breit:** Die Anmeldekarte war fest 420 px breit, die Seite ließ sich am iPhone seitlich verschieben. Jetzt passt sie sich der Bildschirmbreite an.

### Getestet
- Alle 409 Tests grün (`node tests/lauf.js`).
- QR-Bibliothek: ihre eigenen 5 Prüfungen mit festen Referenzbildern grün, die Datei im Projekt ist identisch mit dem Original.
- Admin-Oberfläche auf Desktop, iPad und iPhone: 218 Prüfungen, 0 Fehler. Neu geprüft: QR-Code sichtbar. Einrichtungsfenster am iPhone ohne seitliches Scrollen, angesehen.
- Tab-Titel im Browser: am PC mit „Testserver“, auf (nachgestellten) skaldenfeld.com-Adressen ohne.
- Den QR-Code mit einer echten Kamera zu scannen, konnte ich nicht prüfen.

### Danke
- Danke an Sebastian für die Hinweise vom iPhone, den Wunsch nach QR-Code und den Testserver-Titel.

## 0.7.107 — 18.12.2026
Schickst du deine Armee in ein eigenes Gebiet, in dem Gegner stehen (z. B. bei einem Frost-Überfall), greift sie an, sobald sie das Gebiet betritt.

### Hinzugefügt
Keine.

### Bugs
- **Truppen liefen an Angreifern vorbei:** Tippt man im Armee-Modus auf ein eigenes Gebiet, ist das ein Hinlauf-Befehl. Dabei kämpften die Truppen erst am angetippten Punkt, meist in der Mitte. Bei einem Überfall liefen sie so an den Angreifern vorbei (M7, Überfall auf die Kupferkuppe, Armee kam von der Grauklippe). Jetzt greifen sie die Gegner in diesem Gebiet an, sobald sie es betreten, und laufen danach weiter zum Zielpunkt. Durch andere Gebiete ziehen sie wie bisher ohne anzuhalten.

### Getestet
- Alle 409 Tests grün (`node tests/lauf.js`), davon 2 neu:
  - Hinlaufen ins eigene Gebiet mit Überfall-Gegnern: erster Treffer schon vor der Ankunft am Zielpunkt.
  - Hinlaufen durch ein fremdes Gebiet: unterwegs kein Angriff.
  - Gegenprobe: Mit der alten Logik wird der erste Test rot.
- Bot: alle 10 Missionen (normal) und M6, M7, M9, M10 zusätzlich vorsichtig und schnell. Vorher und nachher gleiche Ergebnisse, alle gewonnen.

### Danke
- Danke an Sebastian für den Hinweis aus M7.

## 0.7.106 — 18.12.2026
Neu: Admin-Bereich (noch nicht freigeschaltet) und der 💡-Melder im Spiel. Steine und Erz sitzen jetzt im Boden, Frostkriecher laufen über den Schnee der Frost-Lager, und die Mine zeigt ⅓ statt ½.

### Hinzugefügt
- **💡-Melder im Spiel** (Kopfleiste, neben ↻):
  - Idee oder Fehler melden. Mitgeschickt werden Spielversion, Mission und Gerätetyp. Der Kontoname kommt vom Server, nicht vom Spiel.
  - Während das Fenster offen ist, pausiert das Spiel.
  - Fehler im Spiel werden zusätzlich automatisch gemeldet: gleiche Fehler nur einmal pro Aufruf, höchstens 5.
  - Auf dem iPhone ist die Kopfleiste dafür etwas schmaler (kleineres Symbol, kürzerer Untertitel).
- **Admin-Bereich für admin.skaldenfeld.com:**
  - Dashboard, Spieler (Fortschritt, Geräte-Nutzung, Konto anlegen, Passwort zurücksetzen, abmelden, sperren, Abo schenken bis Datum), Rechnungen (vorerst leer) und Features/Bugs (Status, GitHub-Ticket).
  - Anmeldung mit Passwort und Code aus Google Authenticator. Admin-Konten legt man nur auf dem Server an (`Admin anlegen.bat`).
  - Erreichbar nur über admin.skaldenfeld.com, über spiel.… oder die IP gibt es „Nicht gefunden“. Am PC nur unter http://localhost:8137/admin/.
  - Freigeschaltet wird er erst mit der Server-Einrichtung (`einrichten.sh`).
- **Gespielt auf:** Der Server zählt Spielsitzungen je Gerätetyp (iPhone, iPad, Android, Windows, Mac, Linux) und aktive Tage, für den Admin-Bereich.
- **Gesperrte Konten** können sich nicht mehr anmelden. Ein Passwortwechsel behält jetzt Sperre und geschenktes Abo.

### Bugs
- **Steine und Erz schwebten:** Felsen und Erzbrocken standen wie aufgeklebt auf dem Boden, mit versetztem dunklen Schatten. Jetzt haben sie einen engen Kontaktschatten und Bodenmaterial am Fuß: Gras auf Gras, Sandwehe auf Sand, Geröll auf Fels, Schlamm und Moos auf Moor. Große Brocken bekommen Begleitsteine.
- **Frostkriecher hinter dem Schnee:** Der Schneefleck der Frost-Lager (Eishöhle, Eishütte, Eiszacke, Felshöhle) wurde über Figuren gezeichnet, die etwas weiter hinten standen. Jetzt liegt er als Boden unter allen Figuren.
- **Mine mit drei Erzen zeigte ½:** Bei 1 Arbeiter und 3 Erzen stand bei jedem Erz „½“ und „je die Hälfte“. Gerechnet wurde schon richtig mit je ⅓, nur die Anzeige war falsch. Jetzt steht dort ⅓ (bzw. ⅔, ¼ …) und „je ein Drittel“.

### Getestet
- Alle 407 Tests grün (`node tests/lauf.js`), davon 14 neu:
  - Admin-Bereich: Google-Authenticator-Codes mit den offiziellen Prüfwerten (RFC 6238), Wiederholungsschutz, Zugang nur mit Schlüssel bzw. nur lokal, Sperren, Abo schenken, Meldungen (Zusammenfassen, Längen), Gerätezählung, Spielerliste.
  - Melder: Gerätetyp-Erkennung (iPad meldet sich als Mac).
  - Mine: ⅓ bei drei Erzen.
  - Gegenprobe: Ohne Wiederholungsschutz, mit falscher iPad-Erkennung bzw. mit der alten ½-Anzeige wird der jeweilige Test rot.
- HTTP-Ablauf gegen eine Test-Instanz, mit und ohne Admin-Schlüssel: je 38 Prüfungen, 0 Fehler.
- Admin-Oberfläche im Browser (Desktop, iPad, iPhone):
  - 218 Prüfungen mit nachgebildeten Daten, 54 gegen den echten Server-Teil.
  - Schadcode in Meldungen erscheint nur als Text.
- Spiel auf Desktop, iPad und iPhone ohne Fehler; Bilder von Steinen und Erz auf allen Böden, Frostkriecher auf dem Lager-Schnee und 💡-Dialog angesehen.

### Danke
- Danke an Sebastian für die Hinweise zu schwebenden Steinen, zum Frostkriecher hinter dem Schnee und zur ½-Anzeige der Mine.

## 0.7.105 — 18.12.2026
Der Frostkriecher ist jetzt ein Frostwurm, und Felsen und Erz liegen im Schnee wirklich eingeschneit.

### Hinzugefügt
- **Frostkriecher als Frostwurm:**
  - Statt der Eis-Spinne ist er jetzt ein Eis-Wurm mit Zacken auf dem Rücken und eisblau leuchtenden Augen.
  - Beim Gehen windet er sich wie eine Raupe, beim Angriff richtet er sich auf und schnappt mit seinem Eiskiefer zu.
  - Passt zum Namen und zur Frost-Seite (gleiches Blau wie die Augen in den Frost-Lagern).
- **Eingeschneite Felsen und Erz:**
  - Im Schnee und in vom Frost eroberten Gebieten haben Felsen und Erzbrocken jetzt Schneekappen und eine weiche Schneewehe am Fuß statt eines harten dunklen Schattens.
  - Die Felsen sind kühler und bläulicher.
  - Die Erzadern liegen dezenter im Gestein, die Erzsorten bleiben unterscheidbar.
  - Auf grünem Boden sieht alles aus wie bisher.

### Bugs
Keine.

### Getestet
- Alle 393 Tests grün (`node tests/lauf.js`).
- Im Browser (Desktop, iPad, iPhone): Frostwurm in allen Posen (stehen, gehen, angriff, tot, nach links und rechts) und eingeschneite Felsen und Erz im Frost-, Rabenfrost- und Grüngebiet, ohne Fehler auf der Seite.

### Danke
- Danke an Sebastian für den Hinweis, dass Frostkriecher, Steine und Erz nicht recht in die Schneelandschaft passten.

## 0.7.104 — 18.12.2026
Das Spiel läuft jetzt mit HTTPS unter spiel.skaldenfeld.com und lädt nichts mehr von Google.

### Hinzugefügt
- **Eigener Server mit HTTPS:**
  - **spiel.skaldenfeld.com**: das Spiel.
  - **skaldenfeld.com**: vorerst die Seite „Website in Arbeit“ mit Impressum und Datenschutz.
  - **www**: leitet auf skaldenfeld.com um, die nackte IP leitet auf das Spiel um.
  - Die Zertifikate kommen von Let's Encrypt und werden automatisch verlängert.
  - Jede neue Version landet bis zum offiziellen Start automatisch innerhalb von 2 Minuten auf dem Server.
- **Anmelde-Cookie nur über HTTPS** (`Secure`) auf dem Server. Am PC (localhost) bleibt es wie bisher.
- **Tägliche Sicherung** von Konten und Spielständen:
  - auf dem Server um 01:30, 14 Tage aufbewahrt,
  - der PC holt sie jede Nacht ab, ebenfalls 14 Tage,
  - Notfall-Umzug auf einen neuen Server mit `server/NEUER-SERVER.md`, `einrichten.sh` und `wiederherstellen.sh`.

### Bugs
- **Schriften von Google:** Das Spiel lud „Grenze Gotisch“ und „Nunito“ von fonts.googleapis.com. Dabei ging deine IP-Adresse an Google, was nicht zur Datenschutzerklärung passte. Jetzt kommen die Schriften vom eigenen Server.

### Getestet
- Alle 393 Tests grün (`node tests/lauf.js`), davon 1 neu:
  - Anmelde-Cookie immer mit HttpOnly und SameSite=Strict, „Secure“ nur auf dem Server.
  - Gegenprobe: Ohne die Änderung fehlt die Funktion, der Test schlägt an.
- Server:
  - Das Secure-Cookie wurde mit einer Wegwerf-Instanz und einem Wegwerf-Konto geprüft.
  - Alle Weiterleitungen sind von außen geprüft, ebenso dass auf skaldenfeld.com keine Spieldateien erreichbar sind.
  - Der Service Worker läuft über HTTPS, das Spiel ist also als App installierbar.
- Sicherung:
  - Die Probe-Wiederherstellung hat identische Prüfsummen.
  - Das Abholen auf den PC ist getestet, auch der Fall „Server nicht erreichbar“.
  - `einrichten.sh` ist auf dem laufenden Server zweimal komplett durchgelaufen.
- Browser (Playwright), Desktop und iPhone: Schriften geladen, keine Anfrage an fremde Server, keine Seitenfehler.
- Nicht geprüft: echtes Safari; `einrichten.sh` auf einem wirklich frischen Server.

### Danke
- Danke an Sebastian für die Idee.

## 0.7.103 — 17.12.2026
Die Eiszacke im Frost-Lager passt jetzt in die Schneelandschaft.

### Hinzugefügt
- Keine.

### Bugs
- **Eiszacke passte nicht in die Landschaft:**
  - Sie bestand aus hohen, knallblauen, glasigen Splittern mit grellen Flächen und stand steif auf einer Schneeplatte, etwa doppelt so hoch wie die Eishütte.
  - Jetzt wächst eine gedrungene Eisformation aus dem Schnee:
    - sechs Kristalle in verschiedenen Größen, teils schräg und abgebrochen
    - vereiste Brocken und Schneewehen am Fuß
    - gedämpftes Gletscherblau bis Weißgrau, dieselbe Umrisslinie wie Eishütte und Felsen
    - nur ein leiser kalter Schimmer
  - Die Trefferhöhe für das Antippen ist an die neue Größe angepasst (46 → 30).

### Getestet
- Alle 392 Tests grün (`node tests/lauf.js`).
- Browser (Playwright), Frost-Lager im Nebelfjord, vorher und nachher, Desktop, iPad und iPhone: keine Seitenfehler.
- Nicht geprüft:
  - echtes Safari
  - Antippen der Eiszacke mit der neuen Trefferhöhe
  - Kupferkuppe und Nebelsenke einzeln (nur die Grauklippe genau angesehen)

### Danke
- Danke an Sebastian für den Hinweis.

## 0.7.102 — 17.12.2026
Das Rabenland zeigt jetzt, dass der Rabenclan mit dem Frost verbündet ist: rot verbrannt, aber mit Schnee und Eis, nicht ganz Frostland.

### Hinzugefügt
- **Mischprägung „Rabenland im Pakt“:** Solange der Pakt mit dem Frost gilt (ganz Akt 2), sieht Rabenclan-Land so aus:
  - roter, verbrannter Grundton, etwas kühler
  - auf etwa einem Drittel der Felder Schneeflecken und Reif
  - Asche und glimmende Risse, dazu kleine Eiskristalle
  - kahle Bäume mit Reif und Schnee auf den Ästen
  - Felsen teils mit Schneekappen, Büsche mit Reif
  - Rabenclan-Gebäude mit Schneehaube auf dem Dach, Eiszapfen an der Traufe und Raureif am Fuß; Rauch und Glut laufen weiter
- Ohne Pakt (Akt 1) bleibt das Rabenland wie bisher rot.

### Bugs
- Keine.

### Getestet
- Alle 392 Tests grün (`node tests/lauf.js`), davon 1 neu:
  - Prägung: Rabenland mit Pakt ergibt „rabenfrost“, ohne Pakt „raben“, Frostland „frost“ (Frost hat Vorrang), eigenes Land keine Prägung.
  - Gegenprobe (Mischprägung abgeschaltet): Der Test schlägt an.
- Browser (Playwright), M7 mit aufgedeckter Rabenschanze auf Desktop, iPad und iPhone:
  - Vergleich Rabenland ohne Pakt, Rabenland mit Pakt und Frostland.
  - Keine Seitenfehler.
- Nicht geprüft:
  - echtes Safari
  - höhere Gebäudestufen im Rabenland mit Vereisung (nur Langhaus und Baugerüste angesehen)
  - der Hafen im Rabenland (sieht aus wie bisher)

### Danke
- Danke an Sebastian für die Idee.

## 0.7.101 — 17.12.2026
M7 „Das Eis wächst“: Jetzt liegt wirklich fast alles unter Eis, auch der Hafenmarkt. Der verbündete Rabenclan hält zwei Gebiete und überfällt dich.

### Hinzugefügt
- **M7: Frost hat alles:**
  - Auch der Hafenmarkt ist jetzt Frostland mit Frost-Wachen.
  - Insgesamt sind 10 Gebiete vom Frost besetzt.
  - Dein ist nur der Nebelwald. Frei ist nur die Fjordweide, ohne Kampf zu besetzen.
- **Rabenclan (mit dem Frost verbündet):**
  - Er hält die Rabenschanze und neu auch den Kohlwald, beide mit Rabenkriegern.
  - Er **greift dich an** wie der Frost: das erste Mal nach 12 Minuten, danach alle 7 Minuten (vorher nie).
- Ein schon laufendes M7 bleibt, wie es ist. Die neue Ausgangslage gilt mit ↻ Neu oder beim nächsten Start.

### Bugs
- Keine.

### Getestet
- Alle 391 Tests grün (`node tests/lauf.js`), geprüft in einer sauberen Kopie nur mit dieser Änderung.
  - M7-Test: nur der Nebelwald ist deins, die Fjordweide frei, Rabenschanze und Kohlwald gehören dem Rabenclan (mit Kriegern), alles andere ist Frostland mit Wachen, der Rabenclan greift an, und der Pakt gilt.
  - Gegenprobe mit dem vorigen Stand: Beide M7-Tests schlagen an.
- Bot (Durchspiel-Werkzeug), M7 in drei Stilen: alle gewonnen, je 2 Sterne (normal 21:32, vorsichtig 22:04, schnell 20:27). Der Rabenclan griff im Lauf an (normal: nach 13:47 Minuten auf die Eisenrinne).
- Nicht geprüft: echtes Safari. Die Eis-Rot-Mischung für das Rabenland ist noch in Arbeit und folgt gleich.

### Danke
- Danke an Sebastian für den Hinweis.

## 0.7.100 — 17.12.2026
Intro von M1: Der Clan zieht gemächlich durch den Schnee, statt durchs Bild zu rasen. Der Erzähler spricht „Weg“ jetzt mit langem e.

### Hinzugefügt
- Keine.

### Bugs
- **Wanderung im Intro von M1 viel zu schnell:** Die Kolonne lief in wenigen Sekunden über die volle Bildbreite. Jetzt legt sie je Szene gut ein Drittel des Bildes zurück und wippt beim Gehen leicht.
- **„Weg“ falsch ausgesprochen:**
  - Die Stimme sprach „Weg“ kurz wie „weg“ (fort).
  - Für die Stimme steht es jetzt als „Weeg“ da. Die Regel gilt nur für das ganze Wort, „weg“, „Wege“ und „Wegweiser“ bleiben unverändert.
  - Neu aufgenommen:
    - M1, Szene 5: „… Dorthin ist der Weg noch versperrt.“
    - M4, Abschluss: „… Der Weg nach Norden ist frei. …“

### Getestet
- Alle 391 Tests grün (`node tests/lauf.js`), auch „jede Szene hat eine passende Aufnahme“.
- Erzählerstimme:
  - Alle neuen Aufnahmen sind von Whisper vollständig richtig erkannt.
  - Die Stimme schwingt im Wort „Weg“ jetzt länger (M1: 330 statt 250 ms, M4: 370 ms).
  - Nach dem letzten Wort gibt es kein Nachgeräusch.
- Browser (Playwright, iPad): Szene „Wanderung“ alt gegen neu im Abstand von 2 s. Vorher legte die Kolonne in 2 s etwa die halbe Bildbreite zurück, jetzt etwa ein Neuntel. Keine Seitenfehler.
- Nicht geprüft: echtes Safari. Den Klang des langen e konnte ich nur messen, nicht selbst hören. Bitte reinhören.

### Danke
- Danke an Sebastian für die Hinweise.

## 0.7.99 — 17.12.2026
M7 „Das Eis wächst“: Fast das ganze Land liegt jetzt unter Eis. Frei ist nur noch die Fjordweide.

### Hinzugefügt
- **M7: Frost überall:**
  - Zum Start sind 10 Gebiete Frostland: Grauklippe, Kupferkuppe, Nebelsenke, Eisenrinne, Eisfeld, Nordstrand, Nebelmoor, Runenhain, Kohlwald und Ostbucht.
  - Jedes davon hat Frost-Wachen, also mindestens 3 Frostkriecher. Zurückholen heißt kämpfen.
  - **Frei** ist nur die Fjordweide. Sie lässt sich ohne Kampf besetzen (40 Nahrung).
  - Nebelwald und Hafenmarkt gehören dir, die Rabenschanze bleibt beim Rabenclan (mit dem Frost verbündet).
- **Neuer Text samt Erzählerstimme:** „Fast das ganze Land liegt unter Eis – nur die Fjordweide ist noch frei. Stein, Erz und Holz: alles unter dem Frost.“ (vorher: „Die Grauklippe und die Kupferkuppe sind Frostland …“)
- Missionen können jetzt die Eroberungsart einzelner Gebiete ändern (`aendern.eroberung`), z. B. Frost-Wachen in sonst freie Gebiete stellen.
- Ein schon laufendes M7 bleibt, wie es ist. Die neue Ausgangslage gilt beim nächsten Start von M7 (oder mit ↻ Neu).

### Bugs
- Keine.

### Getestet
- Alle 391 Tests grün (`node tests/lauf.js`), davon 1 neu:
  - In M7 sind alle Gebiete außer Nebelwald, Hafenmarkt, Fjordweide und Rabenschanze Frostland mit mindestens 3 Wachen.
  - Die Fjordweide ist frei und ohne Kampf zu besetzen.
  - Der bisherige M7-Test (Zurückholen, Halten, Verlust) ist an die 10 Frostgebiete angepasst und grün.
  - Gegenprobe mit dem alten Stand: Beide Tests schlagen an.
- Bot (Durchspiel-Werkzeug), M7 in drei Stilen: alle gewonnen (normal 18:35 und vorsichtig 21:43 mit 3 Sternen, schnell 30:30 mit 2 Sternen).
- Erzählerstimme: Beide Sätze zu 100 % gegengehört, nach dem letzten Wort kein Nachgeräusch.
- Browser (Playwright): Start von M7 auf iPad und Desktop, 10 Frostgebiete, keine Seitenfehler.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für die Idee.

## 0.7.98 — 17.12.2026
Weltkarte: Die Fjorde gehen jetzt vom Meer ins Land. Draußen im Meer gibt es keinen dunklen „Fluss“ mehr.

### Hinzugefügt
- Keine.

### Bugs
- **Dunkle Rinne im Meer:**
  - Ein Fjord-Arm begann weit draußen im Meer und vertiefte dort das Wasser entlang seiner Linie. Im offenen Meer lag dadurch eine dunkle Rinne, die wie ein Fluss aussah.
  - Jetzt schneidet ein Fjord nur noch Land ein, das Meer bleibt unberührt.
  - Im Land wird der Fjord nur mäßig tief, er erscheint als helle Bucht statt als schwarzer Kanal.

### Getestet
- Alle 390 Tests grün (`node tests/lauf.js`), davon 1 neu:
  - Gemessen wird quer zur Fjord-Linie im offenen Meer: vorher 1,15 tiefer als das Wasser daneben, jetzt 0,21. Die natürliche Unebenheit ohne Fjord liegt bei 0,37.
  - Gegenprobe mit dem alten Gelände: Der Test schlägt an.
  - Kein Weg zwischen zwei Missionen läuft übers Wasser (Test aus v0.7.97 weiter grün).
- Browser (Playwright), ganze Welt und Akt 2 auf Desktop: keine Rinne im Meer, Fjorde als Buchten im Land, keine Seitenfehler.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für den Hinweis.

## 0.7.97 — 17.12.2026
Weltkarte: Die Fjorde in Akt 2 sehen jetzt wie Fjorde aus, nicht mehr wie gerade Flüsse, und kein Weg zwischen zwei Missionen führt mehr übers Wasser.

### Hinzugefügt
- Keine.

### Bugs
- **Fjord-Arme sahen aus wie Flüsse:**
  - Sie wurden nach innen breiter (2,8 → 4,4 Felder) statt schmaler.
  - Einer reichte bis zwischen die Orte von Akt 2, sodass der Weg „Silber für Speere“ → „Der Eisriese“ quer übers Wasser lief.
  - Jetzt sind sie an der Mündung breit, laufen nach innen keilförmig schmal aus und enden vor den Orten des Akts.

### Getestet
- Alle 389 Tests grün (`node tests/lauf.js`), davon 1 neu:
  - Kein Weg zwischen zwei Orten eines Akts läuft übers Wasser. Geprüft auf der gezeichneten Kurve, alle 8 Wege.
  - Gegenprobe mit dem alten Gelände: Der Test schlägt an (M9 → M10, 6 Punkte im Wasser).
- Browser (Playwright), Weltkarte auf Desktop und iPhone sowie ganze Welt: Fjorde keilförmig, Weg M9 → M10 über Land, keine Seitenfehler.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für den Hinweis.

## 0.7.96 — 17.12.2026
Der Handelsposten lässt sich nur noch am Kai eines Hafens bauen. Wer handeln will, muss den Hafen erobern.

### Hinzugefügt
- **Handelsposten nur am Kai:**
  - Er ist nur auf dem Kai-Platz eines Hafen-Gebiets baubar: Hafenmarkt (Nebelfjord) und Silberhafen (Eisküste).
  - Auf allen anderen Plätzen erscheint er im Bau-Menü nicht mehr.
  - Ohne den Hafen zu besitzen, gibt es also weder Handelsposten noch Handel.
  - Die Beschreibung des Gebäudes sagt jetzt „Nur am Kai eines Hafens baubar“.
- **M10 „Der Eisriese“:** Der Handelsposten der Startsiedlung steht jetzt am Kai des Silberhafens statt auf Platz 0.
- Schon gebaute Handelsposten auf anderen Plätzen (ältere Spielstände) bleiben stehen und funktionieren weiter.
- Im freien Spiel auf Karten ohne Hafen (z. B. Espenhain-Tal) gibt es keinen Handelsposten mehr.

### Bugs
- Keine.

### Getestet
- Alle 388 Tests grün (`node tests/lauf.js`), davon 2 neu:
  - Auf allen 5 Karten ist der Handelsposten nur an den 2 Kais baubar, an allen anderen Plätzen weder baubar noch im Menü. Ohne Besitz des Hafens geht es auch am Kai nicht.
  - Jeder Start-Handelsposten einer Mission steht am Kai.
  - Gegenprobe mit dem alten Code: Der Test schlägt an.
  - Zwei bestehende Tests bauen ihren Handelsposten jetzt am Kai statt im Espenwald.
- Bot (Durchspiel-Werkzeug), M6, M9 und M10 in je drei Stilen: alle 9 Läufe gewonnen, meist mit 3 Sternen.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für den Hinweis.

## 0.7.95 — 17.12.2026
Der Endgegner für das Finale von Akt 2 ist fertig: Hrafnkel, der Frostgebundene. Er ist viel stärker als in Akt 1, das sieht man, und er ist trotzdem machbar.

### Hinzugefügt
- **Boss „Hrafnkel, der Frostgebundene“** für M12 „Hrafnkels Ende“:
  - 2000 LP (Akt 1: 200), Angriff 28 (13), Rüstung 9 (3).
  - Er zählt als groß, Speerträger machen also den vielfachen Schaden.
  - Er flieht nicht mehr, sondern fällt.
  - **Frostschlag:** Jeder 3. Schlag trifft alle deine Einheiten im Umkreis von 1,3 Feldern. Eine Eiswelle läuft über den Boden.
  - **Eispanzer:** Einmal unter 50 % LP schließt sich ein Eispanzer um ihn, 8 s lang +8 Rüstung.
  - **Frostkriecher:** Bei 75 % und 25 % LP brechen je 3 Frostkriecher aus dem Eis und kämpfen für ihn.
- **Optik:**
  - etwa 1,4-mal so groß wie Hrafnkel in Akt 1
  - Eiskrone auf dem Rabenhelm, leuchtend blaue Augen, bereifter schwarz-roter Umhang, blau glühendes Runenschwert
  - pulsierende Frostaura mit Runenring und schwebenden Eiskristallen
  - Unter 50 % LP („Wut“) wird alles wilder, im Eispanzer tragen Brust und Schultern sichtbare Eisplatten.
  - Effekte für Frostschlag, Eispanzer und den Eisausbruch der Frostkriecher.
- **Große Boss-Leiste:**
  - Sobald deine Truppen in seiner Nähe sind, erscheint sie unter den Zielen: Name, Lebenspunkte und Marken bei 75 / 50 / 25 %.
  - Sie wird eisblau im Eispanzer und rot in der Wut.
  - Dazu kommen Meldungen für Eispanzer, Frostkriecher und seinen Fall.
- **Zum Ausprobieren im freien Spiel:** `heerfahrt.html?karte=nebelfjord&probe=hrafnkel` stellt ihn vor deinen Jarl. Die Missionen M11 und M12 folgen noch.

### Bugs
- Keine.

### Getestet
- Alle 386 Tests grün (`node tests/lauf.js`), davon 7 neu (`tests/hrafnkel.test.js`):
  - Werte, Frostschlag (genau jeder 3. Schlag, trifft mehrere), Eispanzer (+8 für 8 s, nur einmal), Frostkriecher (je 3 bei 75 % und 25 %, greifen ihn nicht an), keine Flucht, Speerträger-Bonus.
  - **Machbarkeit** per Kampfsimulation mit Stahl-Ausrüstung:
    - Jarl + 5 Krieger verliert, auch mit Schlachtruf und Heilung.
    - 14 Einheiten verlieren ohne Fähigkeiten knapp und gewinnen mit Schlachtruf + Heilung.
    - 16 Einheiten gewinnen mit Verlusten.
  - Gegenprobe mit dem alten Kampf-Code: Die Tests zu Frostschlag, Eispanzer und Frostkriechern schlagen an.
- Browser (Playwright), freies Spiel mit Probe-Boss auf Desktop, iPad und iPhone:
  - Figur, Wut, Eispanzer, Frostschlag und Eisausbruch sind zu sehen.
  - Die Boss-Leiste ist da, keine Seitenfehler.
- Kein Bot-Durchlauf: Keine bestehende Mission enthält den Boss.
- Nicht geprüft:
  - echtes Safari,
  - der Kampf in einer echten Mission (M12 gibt es noch nicht).

### Danke
- Danke an Sebastian für die Idee.

## 0.7.94 — 17.12.2026
Weltkarte: Akt 4 und Akt 5 sind jetzt eigene Inseln. Später kommt man nur per Schiff hin (von Akt 3 auf 4, von 4 auf 5).

### Hinzugefügt
- **Inseln für Akt 4 („Der Ewige Winter“) und Akt 5 („Muspels Herz“):**
  - Beide sind ringsum von Meer umgeben.
  - Die Landbrücken zum Festland und zwischen den beiden Inseln sind weg, entlang der Grenze zu den Nachbar-Akten läuft ein Meereskanal.
  - Akt 1–3 bleiben ein zusammenhängendes Festland.
- Sobald Akt 4 und 5 Missionen haben, führt der Weg dorthin automatisch per Schiff: an Land zur Küste, übers Meer, an Land weiter, mit deinem blau-goldenen Schiff auf der Seestrecke. Seefahrt selbst lernt man in Akt 3 (geplant).

### Bugs
- Keine.

### Getestet
- Alle 379 Tests grün (`node tests/lauf.js`), davon 1 neu:
  - Landmassen werden per Flutfüllung gezählt: Akt 1–3 ein Festland, Akt 4 und Akt 5 je eine eigene Insel.
  - Alle Ortsnamen liegen auf Land.
  - Der Seeweg Akt 3 → 4 und 4 → 5 verläuft als „Land, See, Land“.
  - Gegenprobe mit dem alten Stand: Der Test schlägt an („je eine eigene Insel“).
- Browser (Playwright), ganze Welt auf Desktop und iPhone: beide Inseln mit Meer ringsum zu sehen, keine Seitenfehler.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für die Idee.

## 0.7.93 — 17.12.2026
Noch keine eigenen Schiffe: Nach Akt 2 zieht dein Heer zu Fuß durch eine schmale Klamm im Gebirge. Seefahrt kommt erst in Akt 3.

### Hinzugefügt
- **Klamm im Gebirgsriegel (Weltkarte):**
  - Der Kamm zwischen Gluttal und Nebelfjord hat jetzt einen schmalen Pass (2 Kacheln breit) mit dunklem Felsboden. Direkt daneben stehen lückenlos hohe Gipfel als steile Wände.
  - Der goldene Weg führt zu Fuß durch die Klamm zu „Spuren im Nebel“.
  - Die Seeroute mit Schiff ist dort weg, bleibt aber als Möglichkeit für später erhalten (Akt 3 → Insel in Akt 4).
- **Neue Filmszene „Klamm“ (Intro M6, Szene 1):** Eine enge Schlucht aus dunklem Fels mit hellem Himmelsspalt, Nebel und Schneetreiben. Hrafnkels Leute ziehen mit dem Rabenbanner in die Tiefe, Raben kreisen im Spalt.
- **Filmszene „Fjord“ ohne eigene Schiffe:** Statt deiner Langschiffe zieht dein Heer mit Fackeln, Rundschilden und goldenem Banner über einen Uferpfad in den Fjord. Weit hinten liegt nur ein kleines fremdes Händlerschiff. Das gilt für M6, M7 und M9.
- **Texte und Erzählerstimme neu:**
  - M6: „… Doch Hrafnkel ist entkommen – nach Westen, durch eine schmale Klamm im Gebirge.“
  - M6: „Dein Heer folgt seiner Spur über den Pass in den Nebelfjord. …“
  - M9: „Dein Heer erreicht den Silberhafen. …“
- Das Kai-Schiff im Hafenmarkt (blau-gold) bleibt. Es ist ein gecharterter Händler unter deiner Flagge, kein selbst gebautes Schiff.

### Bugs
- Keine.

### Getestet
- Alle 378 Tests grün (`node tests/lauf.js`).
- Weltkarten-Test umgestellt:
  - Akt 2 wird über Land erreicht, der Weg führt durch die Klamm.
  - Mit der Klamm gibt es eine Landverbindung, ohne die Klamm keine (Gebirge geschlossen).
  - Die Klamm ist schmal (1–4 Kacheln).
  - Der Seeweg bleibt als eigene Prüfung (Land, See, Land).
  - Gegenprobe mit geschlossenem Riegel: Der Test schlägt an.
- Erzählerstimme:
  - Alle neuen Sätze sind von Whisper gegengehört, keiner unter 80 %. „Espenhain“ und „Gebirge“ werden richtig erkannt.
  - Am Ende von M6 Szene 2 steht eine kurze Pause vor dem Schluss-„t“ von „warten“. Das stimmt mit der alten Aufnahme überein und ist kein Nachgeräusch.
  - Der Erzähler-Test (jede Szene hat eine passende Aufnahme) ist grün.
- Browser (Playwright):
  - Weltkarte mit Kampagne bis M6 auf Desktop und iPhone, die Klamm auch nah gezoomt.
  - Intro-Film M6 (Klamm und Fjord) auf Desktop, iPad und iPhone.
  - Keine Seitenfehler.
- Nicht geprüft: echtes Safari; die Fjord-Szene in M7 und M9 nicht eigens angesehen (gleicher Code wie M6).

### Danke
- Danke an Sebastian für die Idee.

## 0.7.92 — 17.12.2026
Weltkarte: Ein Gebirge riegelt die Landenge zwischen Akt 1 und Akt 2 ab. Nach Akt 2 kommt man nur noch übers Meer.

### Hinzugefügt
- **Gebirgsriegel zwischen Akt 1 und Akt 2:**
  - Ein geschlossener Kamm aus großen Gipfeln zieht sich quer über die Landenge zwischen Gluttal und Nebelfjord, von der Bucht bis zum Meer im Osten.
  - Kein Sandstrand als Lücke: Die Berge reichen bis ans Wasser.
  - Die Wege der Weltkarte gelten dort als unpassierbar, die Seeroute führt daran vorbei.
- In den Weltdaten lässt sich je Akt ein solcher Riegel festlegen (`gebirge`: Strecke und Breite).

### Bugs
- Keine.

### Getestet
- Alle 378 Tests grün (`node tests/lauf.js`). Der Weltkarten-Test wurde erweitert:
  - Zwischen Gluttal und Nebelfjord gibt es keine Landverbindung mehr (Flutfüllung über Land).
  - Die Landstücke des Seewegs laufen nicht übers Gebirge.
  - Gegenprobe ohne Riegel: Der Test schlägt an („war true“).
- Browser (Playwright), Kampagne bis M6, iPhone und Desktop: Der Gebirgskamm ist durchgehend, der Weg mit Schiff ist unverändert, keine Seitenfehler.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für die Idee.

## 0.7.91 — 17.12.2026
Weltkarte: Nach Akt 2 geht es jetzt per Schiff übers Meer, so wie in der Geschichte („Hrafnkel ist entkommen – übers Wasser. Deine Schiffe folgen seiner Spur in den Nebelfjord.“).

### Hinzugefügt
- **Seeweg zwischen Akt 1 und Akt 2:**
  - Vom Gluttal geht es an Land zur Küste, dann gepunktet übers Meer und am anderen Ufer an Land weiter bis „Spuren im Nebel“.
  - Auf der Seestrecke fährt dein eigenes blau-goldenes Schiff, in Fahrtrichtung ausgerichtet.
  - Ist Akt 2 geschafft, ist der ganze Weg golden. Liegt Akt 2 noch im Nebel, verblasst auch die Seeroute in den Nebel.
- In der Kampagne lässt sich je Akt einstellen, ob man per Schiff anreist (`anreise: "see"`). Bisher gilt das nur für Akt 2. Alle anderen Übergänge bleiben Landwege.

### Bugs
- Keine.

### Getestet
- Alle 378 Tests grün (`node tests/lauf.js`). Der Weltkarten-Test zu den Übergängen wurde erweitert:
  - Akt 1 → Akt 2 verläuft als „Land, See, Land“, mit mindestens 10 Kacheln Seefahrt.
  - Die Landstücke liegen nur auf Land (außer an der Anlegestelle auf der Uferkante). Die Seestrecke liegt zu mindestens 80 % auf dem Meer.
  - Der Nebelweg geht ebenso per Schiff. Der Übergang zu Akt 3 bleibt ein Landweg.
  - Gegenprobe ohne `anreise: "see"`: Der Test schlägt an („land“ statt „land,see,land“).
- Browser (Playwright), Kampagne bis M6, iPhone und Desktop: Der Weg vom Gluttal über die Bucht nach „Spuren im Nebel“ ist mit Schiff zu sehen, keine Seitenfehler.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für die Idee.

## 0.7.90 — 17.12.2026
Weltkarte: Der Weg von Akt 1 nach Akt 2 führt jetzt über Land bis zur ersten Mission von Akt 2, statt übers Meer zu laufen und im Nichts zu enden.

### Hinzugefügt
- Keine.

### Bugs
- **Übergang zwischen den Akten:**
  - Vom letzten Ort eines Akts lief eine gerade Kurve Richtung Mitte des nächsten Akts. Sie querte dabei die Bucht zwischen Gluttal und Nebelfjord und hörte nach 62 % der Strecke einfach auf, auch wenn der nächste Akt längst offen war.
  - Jetzt sucht die Karte einen Landweg (A* nur über Land).
    - Ist der nächste Akt offen, führt der Weg durchgehend bis zu dessen erster Mission, in Gold, wenn der Akt davor geschafft ist.
    - Liegt der nächste Akt im Nebel, verblasst der Weg über Land Richtung Nebel.
  - Der Weg in den Nebel erscheint erst, wenn der letzte Ort eines Akts erreichbar ist. Vorher lief er vom gesperrten „Der Eisriese“ quer durch Akt 2.

### Getestet
- Alle 378 Tests grün (`node tests/lauf.js`), davon 1 neu:
  - Übergang Akt 1 → Akt 2 beginnt im Gluttal und endet im Nebelfjord.
  - Kein Punkt der gezeichneten Kurve liegt im Wasser, auch nicht beim Weg in den Nebel.
  - Kein Nebelweg, solange der letzte Ort des Akts gesperrt ist.
  - Die alte Gerade kreuzt Wasser (15 von 63 Punkten).
  - Gegenprobe mit der alten Weltkarte: Der Test schlägt an.
- Browser (Playwright), Kampagne bis M6 geschafft, iPhone und Desktop:
  - Der goldene Weg führt an der Bucht entlang über Land zu „Spuren im Nebel“.
  - Keine blasse Linie mehr quer durch Akt 2.
  - Keine Seitenfehler.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für den Hinweis.

## 0.7.89 — 16.12.2026
Abreißen beginnt sofort, auch wenn kein Siedler frei ist. Dein eigenes Handelsschiff am Kai erkennst du jetzt auf den ersten Blick.

### Hinzugefügt
- **Eigenes Handelsschiff am Kai (Hafenmarkt):** Sobald dein Handelsposten am Kai steht, legt dort dein eigenes Schiff an:
  - tiefblaues Segel mit Goldrand, goldenen Streifen und goldenem Ring
  - langer blau-goldener Wimpel
  - blau-goldene Rundschilde an der Bordwand
  - Die Händlerschiffe bleiben, wie sie sind. Auch weit herausgezoomt hat dein Schiff ein blaues Segel.

### Bugs
- **Abriss ohne freien Siedler ruhte:**
  - Bisher kam ein Abrissarbeiter nur, wenn gerade ein Siedler frei war. Arbeiteten alle, wartete der Abriss, bis zufällig ein neuer Bürger kam. Ohne Zuwachs wartete er für immer.
  - Jetzt verlässt der nächste Arbeiter kurz seinen Arbeitsplatz, reißt ab und geht danach dorthin zurück.
  - Der Hinweis im Gebäudefenster heißt jetzt „Abrissarbeiter ist unterwegs …“.
  - Das Durchspiel-Werkzeug (Bot) rechnet nach derselben Regel.

### Getestet
- Alle 377 Tests grün (`node tests/lauf.js`), davon 2 neu:
  - Abriss, während alle 4 Siedler beim Holzfäller arbeiten und kein Zuwachs möglich ist:
    - Der Arbeiter kommt sofort.
    - Das Gebäude ist abgerissen.
    - Danach sind wieder alle 4 beim Holzfäller.
    - Gegenprobe mit altem Code: „Abrissarbeiter kam nie“.
  - Eigenes Schiff mit blauem Segel, Händlerschiffe ohne:
    - Gilt in normaler und in einfacher Darstellung.
    - Gegenprobe mit alter Grafik schlägt an.
- Bestehender Test angepasst: neuer Hinweistext beim Abriss.
- Sebastians M6-Stand nachgespielt (Steinmetz im Nebelwald abreißen, kein Siedler frei): Der Arbeiter ist nach 0,9 s da, der Abriss dauert 10,3 s statt der vorgesehenen 10 s.
- Browser (Playwright): eigenes Schiff am Kai und in Fahrt auf iPhone, iPad und Desktop, keine Seitenfehler.
- Kein Bot-Durchlauf: Der Bot reißt nie ab.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für die Hinweise.

## 0.7.88 — 16.12.2026
Die Hafenarbeiter stehen nicht mehr herum, wenn kein Schiff am Steg liegt.

### Hinzugefügt
- **Hafenarbeit zwischen den Schiffen:** Liegt kein Schiff am Steg, arbeiten die Arbeiter abwechselnd an Land:
  - Sie holen Kisten vom Steg, tragen sie zum Stand (bzw. zum Handelsposten) und schlichten sie dort kniend.
  - Sie holen Säcke vom Stand und stellen sie für das nächste Schiff am Stegende bereit.
  - Jede Runde beginnt und endet am Stegende. Kommt ein Schiff, gehen sie ohne Sprung zum Be- und Entladen über.

### Bugs
- Ohne Schiff standen die Hafenarbeiter bis zu 80 Sekunden still am Stegende.

### Getestet
- Alle 375 Tests grün (`node tests/lauf.js`), davon 1 neu:
  - In allen Häfen (Hafenmarkt, Kai, Silberhafen) steht kein Arbeiter länger als 1,5 s untätig.
  - Ohne Schiff wird getragen und geschlichtet.
  - Kein Schritt führt ins Wasser, kein Arbeiter springt.
  - Gegenprobe mit dem alten Code: 80,5 s Stillstand, der Test schlägt an.
- Browser (Playwright, iPhone): Hafenmarkt zu sechs Zeitpunkten ohne angelegtes Schiff. Die Arbeiter tragen Säcke und Kisten oder schlichten kniend am Stand. Keine Seitenfehler.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für den Hinweis.

## 0.7.87 — 16.12.2026
Am iPhone: Die Befehlsleiste der Armee ist nicht mehr riesig, und die Bewohner-Anzeige zeigt ehrlich, wie voll die Wohnplätze sind.

### Hinzugefügt
- Keine.

### Bugs
- **Befehlsleiste am Handy viel zu hoch:**
  - Der Hinweis „Tippe ein Ziel …“ stand in derselben Zeile wie „Schlachtruf“ und „Heilung“. Ihm blieben nur etwa 60 px Breite, deshalb brach er auf 7 Zeilen um und streckte die Fähigkeitsknöpfe auf die gleiche Höhe.
  - Jetzt steht er am Handy in einer eigenen Zeile darunter. Die Höhe sinkt von 162 auf 117 px, die Knöpfe sind wieder normal groß.
  - Am Tablet, am Desktop und am quer gehaltenen Handy bleibt alles in einer Zeile.
- **Bewohner-Anzeige am Handy (kompakt) zählte die Krieger nicht mit:**
  - Angezeigt wurde „12 · 🏠14“, das sah nach 2 freien Wohnplätzen aus. Mit 2 Kriegern waren aber alle 14 belegt, deshalb kamen keine neuen Bürger.
  - Jetzt steht dort „🏠14/14“ (belegt/alle), rot, wenn alles voll ist.

### Getestet
- Alle 374 Tests grün (`node tests/lauf.js`).
- Browser (Playwright), M6 im Befehlsmodus, keine Seitenfehler:
  - iPhone hochkant: Leiste 117 statt 162 px hoch, Fähigkeitsknöpfe 46 px, Truppenleiste sitzt darüber.
  - iPad, iPhone quer, Desktop: unverändert in einer Zeile.
  - Bewohner bei voller Belegung durch Krieger: „🏠5/5“.
  - Gegenprobe mit den alten Dateien: 162 px hohe Leiste und „🏠5“.
- Nicht geprüft: echtes Safari am iPhone.

### Danke
- Danke an Sebastian für den Hinweis.

## 0.7.86 — 16.12.2026
Der Hafen lebt: Arbeiter laden Schiffe ent und be, der Kai im Hafenmarkt bekommt seinen eigenen Steg, und die Schiffe verschwinden hinter dem Kartenrand im Dunst. Die Eishütte passt jetzt zum Rest.

### Hinzugefügt
- **Hafenarbeiter:**
  - Sobald ein Schiff am Steg liegt, tragen Arbeiter Kisten und Säcke zwischen Schiff und Marktständen hin und her.
  - Ohne Schiff am Steg ruhen sie.
  - Die Händler am Steg tragen eigene Kleidung.
- **Eigener Kai-Hafen:**
  - Im Hafenmarkt liegt der Kai (Bauplatz für den Handelsposten) jetzt getrennt vom Händler-Steg und hat einen eigenen Steg.
  - Sobald dort ein Handelsposten steht, legt ein eigenes Schiff an, und zwei Arbeiter laden zum Handelsposten.
  - Gehört der Hafen dem Rabenclan, tragen die Kai-Arbeiter dessen Farben.
  - Im Silberhafen (Eisküste) ist das offene Ufer zu kurz: Händler und Kai teilen sich dort einen Steg, mit je einem Arbeiter.
- **Schiffe aus der Ferne:**
  - Hinter dem Kartenrand blenden die Schiffe schrittweise aus und sind nach 6 Kacheln ganz verschwunden.
  - Sie fahren nur noch 10 statt 16 Kacheln hinaus und kommen so schneller wieder.
- **Eishütte (Frost) neu gezeichnet:**
  - unregelmäßige grauweiße Eisblöcke
  - Schneehaube
  - Eingang aus Knochen und Fell
  - im selben Zeichenstil wie die übrigen Gebäude

### Bugs
- Die Schiffsgrafik setzte beim Zeichnen des Kielwassers die Deckkraft hart auf voll zurück. Fahrende Schiffe konnten deshalb nie verblassen.

### Getestet
- Alle 374 Tests grün (`node tests/lauf.js`), davon 3 neu:
  - Kai-Hafen: eigener Steg im Hafenmarkt, im Silberhafen ein geteilter Steg.
  - Hafenarbeiter:
    - Sie arbeiten nur bei angelegtem Schiff.
    - Sie tragen Kisten und Säcke.
    - Sie laufen nur auf Land und Steg und springen nie.
  - Das Schiff hält die vorgegebene Deckkraft, auch in Fahrt.
  - Gegenprobe: Mit der alten Hafenlogik schlagen die beiden Hafen-Tests an. Mit der alten Schiffsgrafik schlägt der Deckkraft-Test an.
- Browser (Playwright), keine Seitenfehler:
  - Arbeiter im Hafenmarkt mit und ohne Handelsposten am Kai, und im Silberhafen; Desktop, iPad und iPhone.
  - Schiff am Kartenrand zu festen Zeitpunkten fotografiert: Es blendet ab dem Rand schrittweise aus.
- Kein Bot-Durchlauf: Die Hafen-Anlage ist reine Darstellung und ändert weder Spiellogik noch Spielstand. Alte Spielstände sind nicht betroffen.
- Nicht geprüft: echtes Safari auf iPad und iPhone.

### Danke
- Danke an Sebastian für die Hinweise.

## 0.7.85 — 16.12.2026
Der Handelsposten braucht Metall – M6 und M9 lassen sich nicht mehr ohne Kampf lösen. Das verbaute Metall sieht man am Gebäude.

### Hinzugefügt
- **Handelsposten kostet Metall** (zusätzlich zu Holz und Stein):
  - Stufe 1: 5 Bronze
  - Stufe 2: 5 Eisen
  - Stufe 3: 3 Stahl
  - Bronze braucht Kupfer- und Zinnerz, das es in M6 nur in bewachten Gebieten gibt (Kupferkuppe, Eisenrinne). In M9 liegt das Erz in der bewachten Erzklippe oder der Rabenwacht.
  - Bereits gebaute Handelsposten in laufenden Spielständen bleiben, wie sie sind.
- **Metall am Gebäude sichtbar**, je Stufe mehr:
  - Stufe 1: Kupferwaage und Kupferbeschläge am Stand
  - Stufe 2: zusätzlich eisenbeschlagene Kisten, eine Eisenlaterne und ein Kupferschild mit Waage
  - Stufe 3: zusätzlich ein Stahlgitter vor dem Lagerfenster und schwere Stahlbänder am Tor

### Bugs
- Bot (Durchspiel-Werkzeug):
  - Er kannte Metall in den Baukosten von Zielgebäuden nicht und förderte in der Kupferkuppe nur Eisenerz statt Kupfer und Zinn.
  - Er legte Holz und Stein für den Handelsposten zurück, die er für die Schmelze brauchte, die das fehlende Eisen erst liefert (Verklemmung).
  - Im Stil „schnell“ griff er Erzgebiete für ein Zielgebäude nie an.

### Getestet
- Alle 371 Tests grün (`node tests/lauf.js`), davon 1 neu: Der Handelsposten kostet 5 Bronze, 5 Eisen bzw. 3 Stahl und ist ohne Bronze nicht baubar. Gegenprobe mit den alten Kosten schlägt an.
- Bot über alle 30 Läufe: 27 gewonnen.
  - M6 jetzt 37–64 min (vorher 17–24), M9 41–75 min (vorher 20–29), jeweils in allen Stilen gewonnen, meist mit 3 Sternen.
  - Nicht gewonnen, wie zuvor: M2 „schnell“, M4 „schnell“, M5 „vorsichtig“.
- Browser (Playwright): Handelsposten Stufe 1–3 auf Kai und Landplatz, Desktop und iPad, keine Seitenfehler.
- Nicht geprüft: Rabenclan- und Frost-Färbung des neuen Metalls im Bild; echtes Safari.

### Danke
- Danke an Sebastian für den Hinweis.

## 0.7.84 — 16.12.2026
Als App auf dem iPad: Titel und Rohstoffleiste oben sollen nicht mehr verschwommen wirken.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- **iPad (als App): oben verschwommen.** Titel und Rohstoffleiste wirkten blass und weichgezeichnet, das Ziele-Fenster darunter nicht.
  - Gemessen im Bildschirmfoto: Bis etwa 110 Bildpunkte unter dem oberen Rand ist alles abgedunkelt und weichgezeichnet. Die Schrift dort ist nur etwa 178 statt 240 hell, das Gold des Titels ins Grau verschoben.
  - Im Spiel liegt dort keine Ebene darüber, alle Kacheln sind gleich gestylt. Der Schleier kommt von iPadOS: Die App reicht unter die durchsichtige Statusleiste, und das System legt dort einen Weichzeichner über den oberen Rand.
  - Die App fordert jetzt eine deckende schwarze Statusleiste an (`apple-mobile-web-app-status-bar-style: black`). Das Spiel beginnt damit unterhalb der Statusleiste. Im Browser ändert sich nichts.

### Getestet
- Alle 370 Tests grün (`node tests/lauf.js`), Inline-Skripte syntaktisch geprüft.
- Browser (Playwright) auf Desktop, iPad und iPhone 13: Angabe vorhanden, Rohstoffleiste sichtbar, keine Seitenfehler.
- **Nicht geprüft:** die Wirkung auf einem echten iPad. Die Statusleiste einer App lässt sich nur dort testen. Unter Umständen übernimmt iPadOS die neue Einstellung erst, wenn die App einmal ganz geschlossen und neu geöffnet wird.

### Danke
- Danke an Sebastian für die Meldung.

## 0.7.83 — 16.12.2026
Handelsschiffe kommen aus der Ferne: Sie fahren über den Kartenrand hinaus aufs offene Meer und wieder zurück.

### Hinzugefügt
- **Fernfahrer im Hafen** (Hafenmarkt M6, Silberhafen M9): Zwei der drei Handelsschiffe fahren vom Steg über das Wasser bis an den Kartenrand und rund 16 Felder darüber hinaus aufs offene Meer, wenden dort und kommen zurück.
  - Weit draußen verblassen sie im Dunst, als kämen sie von weit her.
  - Das dritte Schiff bleibt im Hafenbecken, damit am Steg immer etwas los ist.
- Jedes Schiff hat jetzt seine eigene Fahrzeit. Die langen Fahrten der Fernfahrer bremsen das Küstenschiff nicht aus.

### Bugs
- Keine.

### Getestet
- Alle 370 Tests grün (`node tests/lauf.js`), davon 1 neu: Je Hafen fahren 2 Fernfahrer mindestens 10 Felder über den Kartenrand und sind zur Wendezeit wirklich draußen. Fernfahrer sind länger unterwegs als das Küstenschiff.
- Die Wasser-Tests gelten jetzt für „offenes Meer“, also Wasserkacheln oder jenseits des Kartenrands. Die Schiffe sind zu jeder Zeit auf dem Wasser und nie auf dem Steg.
- Gegenprobe mit der alten Datei: keine Fernfahrer.
- Browser (Playwright): 1 Minute am Südrand vor dem Hafenmarkt aufgenommen. Schiffe fahren aus dem Hafen über den Kartenrand ins Meer und zurück, keine Seitenfehler.
- Nicht geprüft: echtes Safari.

### Danke
- Danke an Sebastian für die Idee.

## 0.7.82 — 16.12.2026
Die Masten der Handelsschiffe flackern nicht mehr.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- **Handelsschiffe im Hafen: Masten und Segel flackerten** (gemeldet am iPad).
  - Ursache: Am Steg liegt ein Schiff oft genau in einem Grenzwinkel. Beim leichten Schaukeln kippten dort drei Entscheidungen bei jedem Bild hin und her:
    - ob das Segel vor oder hinter dem Mast gezeichnet wird,
    - welche Bordwand vorne liegt,
    - zu welcher Seite die Rah zum Betrachter gedreht wird.
  - Im Hafenmarkt waren das bis zu 591 Wechsel in 2 Minuten.
  - Jetzt merkt sich jedes Schiff seinen Zustand und wechselt erst, wenn es deutlich über die Grenze hinaus gedreht hat. Das passiert nur noch einmal pro Wende. Das Segel bleibt dabei immer mindestens zur Hälfte sichtbar.
- **Tests:** Die Testhilfe hat async-Tests nicht wirklich geprüft; ihre Fehler wurden verschluckt.
  - Betroffen war der erste Vollbild-Test aus v0.7.73. Er ist jetzt synchron und besteht wirklich.
  - Die Testhilfe meldet async-Tests künftig als Fehler.

### Getestet
- Alle 369 Tests grün (`node tests/lauf.js`), davon 1 neu: Ein Schiff pendelt knapp um die vier Grenzwinkel, und das Bild bleibt gleich aufgebaut. Die Rah springt an keinem von 128 Kurswinkeln.
- Gegenproben mit der alten Zeichnung:
  - Zeichenreihenfolge kippt am Grenzwinkel 2,36.
  - Die Rah springt an 6 von 128 Kurswinkeln.
- Gemessen über 2 Minuten je Schiff: Rah-Wechsel von bis zu 535 auf 6–17 (nur bei Wenden).
- Browser (Playwright): Hafenmarkt auf Desktop und iPad, Schiffe fahren, keine Seitenfehler.
- Nicht geprüft: echtes iPad-Safari.

### Danke
- Danke an Sebastian für die Meldung.

## 0.7.81 — 16.12.2026
Wichtige Korrektur: Spielstände von vor dem Kai gingen beim Laden verloren. Dazu ein Schutz, damit ein versehentlicher Neustart auf einem Gerät den Fortschritt auf den anderen nicht mehr löscht.

### Hinzugefügt
- **Spielstand-Rettung:** Bevor der Abgleich einen Spielstand auf diesem Gerät durch einen neueren vom Server ersetzt, legt er eine Sicherungskopie auf dem Gerät an. Dasselbe gilt für Stände, die sich nicht laden lassen.
  - Beim Start der Mission fragt das Spiel: „Spielstand mit mehr Fortschritt gefunden“. Es zeigt Spielzeit, Gebiete und Gebäude beider Stände und bietet „Wiederherstellen“ oder „Neuen Stand behalten“ an.
  - Gefragt wird nur, wenn der gesicherte Stand mindestens eine Minute weiter war.

### Bugs
- **M6 am iPad begann neu (mit Intro), der Fortschritt vom Browser war weg** (eingeführt in v0.7.80).
  - Ursache: Das Spiel verwarf beim Laden jeden Spielstand, dessen Bauplatzzahl nicht zur Karte passte. Mit dem Kai hatte der Hafenmarkt einen Platz mehr. Das iPad holte den Browser-Stand vom Server, verwarf ihn, begann neu und überschrieb den Stand auf dem Server.
  - Jetzt werden fehlende Bauplätze beim Laden ergänzt, und der Spielstand bleibt erhalten.
  - Der Test aus v0.7.80 hatte den Ladeweg übersprungen; der neue Test lädt den Spielstand wirklich als Text.

### Getestet
- Alle 368 Tests grün (`node tests/lauf.js`), davon 1 neu: Ein Spielstand mit 3 Hafen-Plätzen lädt mit allem Fortschritt und bekommt den Kai dazu; Stände mit mehr Plätzen als die Karte bleiben ungültig.
- Browser (Playwright), mit nachgebildetem Server:
  - Alter M6-Stand (10 min, 3 Hafen-Plätze) lädt ohne Intro weiter, Gebäude erhalten.
  - Server hat einen neueren, frisch begonnenen Stand: Der Dialog erscheint, „Wiederherstellen“ holt die 10 min zurück und lädt sie hoch.
  - Gegenprobe mit dem alten Code: Intro bei 0 min und keine Rettung – genau die Meldung.
- Nicht geprüft: echtes Safari; der Abgleich mit dem echten Server nur nachgebildet.

### Danke
- Danke an Sebastian für die Meldung.

## 0.7.80 — 16.12.2026
Der Handelsposten gehört ans Wasser: Häfen bekommen einen Kai, nur dort gilt der Hafen-Bonus. Fels im Frostland ist verschneit.

### Hinzugefügt
- **Kai** in Hafen-Gebieten (Hafenmarkt M6, Silberhafen M9): ein zusätzlicher Bauplatz ganz vorne am offenen Wasser, direkt am Steg der Händler.
  - Auf der Karte mit einem goldenen Anker markiert.
  - Nur für den Handelsposten. Der Hafen-Bonus (50 % mehr Silber beim Verkauf, 25 % billiger beim Kauf) gilt nur für einen Handelsposten auf dem Kai.
  - Das Bau-Menü des Kais erklärt das.
  - Die drei bisherigen Bauplätze bleiben unverändert. Laufende Spielstände bekommen den Kai beim Laden dazu.
  - Steht dein Handelsposten schon auf einem anderen Platz, gibt es dort keinen Bonus mehr. Du kannst ihn abreißen und auf dem Kai neu bauen (es gibt ihn nur einmal).
- **Fels im Frostland verschneit:** Fels trägt im Frost eine überwiegend weiße Schneedecke. Stein sieht man nur an Kanten, Rissen und Schattenseiten, damit er vom glatten, begehbaren Schnee unterscheidbar bleibt.

### Bugs
- Hafen-Anlage:
  - Kran und Kisten stehen nicht mehr direkt neben dem Kai, wo sie den Handelsposten verdecken würden.
  - Ein Handelsschiff hatte an einem Liegeplatz in enger Bucht nur 1 Feld Ausfahrt und legte nie ab. Liegeplätze brauchen jetzt mindestens 3 Felder Ausfahrt.

### Getestet
- Alle 367 Tests grün (`node tests/lauf.js`), davon 1 neu: Jeder Hafen hat genau einen Kai am offenen Wasser, nur für den Handelsposten, und alte Spielstände bekommen den Platz dazu.
- Angepasste Tests: Bauplatzzahl (Häfen +1), Bau-Menü (Kai nur Handelsposten), Hafen-Preise nur auf dem Kai, Platz 1 ohne Bonus.
- Browser (Playwright) auf Desktop, iPad und iPhone 13:
  - Kai mit Anker am Steg; Bau-Menü zeigt nur den Handelsposten mit Hinweis.
  - Handelsposten auf dem Kai: 10 Holz → 5 Silber.
  - Keine Seitenfehler.
- Bot: 27 von 30 Läufen gewonnen (der Bot baut den Handelsposten auf den Kai). M6 und M9 in allen Stilen. Nicht gewonnen, wie zuvor: M2 „schnell“, M4 „schnell“, M5 „vorsichtig“.
- Nicht geprüft: echtes Safari; die Backzeit der verschneiten Fels-Grafik ist nicht gemessen.

### Danke
- Danke an Sebastian für die Ideen.

## 0.7.79 — 16.12.2026
Pässe durch den Fels, Fels sieht jetzt wie Fels aus, und die Knöpfe im Missionsfenster sind immer sichtbar.

### Hinzugefügt
- **Pässe durch Fels (alle Karten):** Fels ist nicht begehbar und hat Gebiete in Inseln geteilt oder Nachbarn ganz getrennt. Die Kartenerzeugung schlägt jetzt schmale Pässe frei, damit
  - jedes Gebiet in sich zusammenhängt und
  - benachbarte Gebiete mindestens einen begehbaren Übergang haben.
  - Wasser, Fjorde und Glut trennen weiterhin, Bauplätze werden nie angetastet.
  - Beispiele M6:
    - vom Nebelwald direkt in die Kupferkuppe
    - von der eroberten Kupferkuppe direkt in die Grauklippe
    - ohne den Umweg über den Hafenmarkt
  - Wirkt auch in laufenden Spielständen; Gebäude und Bauplätze bleiben, wo sie sind.
- **Fels gut erkennbar:** Fels wird als zusammenhängendes, graues Geröllfeld gezeichnet, mit weichen, unregelmäßigen Kanten zum begehbaren Boden. Im Frostland liegen Schneehauben darauf; vorher war Fels dort nicht von Schnee zu unterscheiden. Die freigeschlagenen Pässe heben sich als Wege ab.

### Bugs
- **Weltkarte:** Im Missionsfenster rechts waren „Weiterspielen“ und „Neu beginnen“ bei kleineren Fensterhöhen (z. B. Mac im Vollbild) unten abgeschnitten. Das Fenster war scrollbar, aber macOS blendet die Scrollleiste aus. Die Knopfleiste bleibt jetzt unten im Fenster stehen, der übrige Inhalt scrollt darüber.
- Die erste Fassung der Fels-Optik hatte harte, gerade Kanten entlang des Kachelrasters („Zwischenfelsen“). Sie ist überarbeitet, bevor sie veröffentlicht wurde.
- Gegner wurden beim Auseinanderschieben gedrängter Einheiten über Gebietsgrenzen gedrückt, an den neuen Pässen sogar in dein Land. Gegner werden jetzt nie mehr über eine Grenze geschoben, deine Einheiten schon.

### Getestet
- Alle 366 Tests grün (`node tests/lauf.js`), davon 1 neu: Auf allen 5 Karten hängt jedes Gebiet in sich zusammen, und Nachbarn haben einen Übergang (außer über Wasser/Glut).
  - Gegenprobe mit der alten Kartenerzeugung: Schon in Heerfahrt 1 waren Grauer Bruch, Kupferhang und Glutspalte durch Fels geteilt, dazu Kupferhang/Frostsenke und Ahnenhain/Rabenfels getrennt.
  - Die Weg-Tests sind an die neuen Karten angepasst. Zur Kupferkuppe geht es jetzt direkt; zwei Wege gibt es z. B. Nebelwald → Nebelsenke und M5 Aschenküste → Flammenhang.
- Browser (Playwright):
  - Fels vorher/nachher auf Espenhain, Nebelfjord und Eisküste, Desktop/iPad/iPhone.
  - Missionsfenster bei 1440×900, 1366×768, iPad und iPhone: Knöpfe immer sichtbar, Fußzeile durch Scrollen erreichbar.
  - Keine Seitenfehler.
- Bot: 27 von 30 Läufen gewonnen, dieselben drei Ausnahmen wie zuvor: M2 „schnell“, M4 „schnell“, M5 „vorsichtig“.
- Nicht geprüft: echtes Safari auf Mac/iPad/iPhone (nur Chromium); die Backzeit der Fels-Grafik ist nicht gemessen.

### Danke
- Danke an Sebastian für die Meldungen.

## 0.7.78 — 16.12.2026
Lagerwächter bleiben auch im Kampf in ihrem Gebiet.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- **Mission 6:** Beim Angriff auf die Kupferkuppe lief ein Frostkriecher über Grauklippe, Nebelwald (dein Land) und Hafenmarkt zur Kupferkuppe.
  - Ursache: Die Kupferkuppe ist durch Fels in Teile getrennt. Greifst du einen Teil an, wehrt sich das ganze Lager. Der Wächter aus dem anderen Teil fand seinen Weg nur außen herum durch fremdes Land.
  - Die Korrektur aus v0.7.74 galt nur fürs Umherstreifen. Jetzt laufen Lagerwächter auch beim Verteidigen, Verfolgen und Zurückkehren nur innerhalb ihres Gebiets.
  - Ist der Angreifer so nicht erreichbar, bleibt der Wächter stehen; wer ihm nahe kommt, wird angegriffen.
  - Wächter, die gerade einen Befehl haben (z. B. ein Feldzug des Rabenclans), sind davon nicht betroffen.

### Getestet
- Alle 365 Tests grün (`node tests/lauf.js`), davon 1 neu: Auf allen drei Karten greifen für jedes bewachte Gebiet Krieger an, und kein Wächter verlässt sein Gebiet.
- Gegenprobe mit der alten Datei: Der Test findet genau die Meldung (Frostkriecher der Kupferkuppe → Grauklippe, Nebelwald, Hafenmarkt).
- Browser (Playwright): M6, Jarl greift die Kupferkuppe über den Hafenmarkt an. 60 s vorgespult, kein Wächter verlässt die Kupferkuppe, keine Seitenfehler.
- Bot: 27 von 30 Läufen gewonnen (vorher 26). M5 „normal“ gewinnt wieder. Nicht gewonnen: M2 „schnell“, M4 „schnell“, M5 „vorsichtig“ (bekannte Schwächen der Bot-Strategie).

### Danke
- Danke an Sebastian für die Meldung.

## 0.7.77 — 16.12.2026
Häfen mit echtem Bonus und lebendigem Handel, dazu die Wahl, über welches Gebiet deine Truppen ziehen.

### Hinzugefügt
- **Hafen-Bonus** (Hafenmarkt in M6, Silberhafen in M9): Ein Handelsposten im Hafen verkauft 50 % teurer und kauft 25 % billiger (gerundet), z. B. 10 Holz → 5 statt 3 Silber.
  - Bisher stand dort nur ein Text ohne Wirkung.
  - Im Handelsposten zeigt eine Zeile „⚓ Hafen-Bonus“, die Preise sind gleich mit Bonus angegeben.
- **Leben im Hafen:** fremde Händler mit Steg, zwei Marktständen, Lastkran, Kisten und Fässern. Dazu drei Handelsschiffe (Knorr), die zwischen Steg und offener See hin- und herfahren und am Steg anlegen.
  - Rein Zierde: Sie belegen keine Bauplätze und sind nicht anklickbar.
  - Immer sichtbar, in der Bauweise des Besitzers:
    - frei: gestreifte Dächer und bunte Segel
    - deins: Schindeldach, blau-gold
    - Rabenclan: dunkles Holz, schwarz-rot mit Raben
  - Ist der Hafen Frostland, liegen Schnee und Reif auf allem, und es fahren keine Schiffe.
- **Wegwahl:** Führen mehrere Wege durch fremdes Land, fragt der Dialog „Über welches Gebiet sollen deine Truppen ziehen?“ und zeigt je Weg einen Knopf mit Besitz und Verteidigern. Beispiel M6, Nebelwald → Kupferkuppe: „Über Hafenmarkt (frei)“ oder „Über Grauklippe (3 Verteidiger)“.
  - Die Truppen bleiben bis zur Ankunft im Zielgebiet auf dem gewählten Weg, auch wenn sie unterwegs Verteidiger verfolgen. Danach kämpfen sie wie gewohnt.
  - Gibt es nur einen Weg, bleibt der Dialog wie bisher.

### Bugs
- Der Dialog „Kein Weg über dein Land“ nannte das Ziel selbst als Durchgangsgebiet („führt durch: Hafenmarkt, Kupferkuppe“).
  - Ursache: Die Mitte der Kupferkuppe liegt an Fels, und die Suche nach einem freien Zielfeld rutschte ins Nachbargebiet.
  - Zielfelder eines Gebietsangriffs liegen jetzt immer im Zielgebiet, auch beim Aufstellen der Truppen.
- Ein Gebiet, das durch Fels geteilt ist (Kupferkuppe: Süden über den Hafenmarkt, Norden über die Grauklippe), wird jetzt auf beiden Wegen erkannt.

### Getestet
- Alle 364 Tests grün (`node tests/lauf.js`), davon 11 neu:
  - Hafen-Preise mit Bonus und ohne Karte bzw. außerhalb eines Hafens unverändert.
  - 9 Tests zur Hafen-Anlage, u. a.:
    - Steg beginnt am Ufer und liegt sonst auf Wasser.
    - Stände und Kran stehen auf Land und nicht an Bauplätzen.
    - Schiffe immer auf dem Wasser, ohne Sprünge.
    - Die Anlage ist bei jedem Aufbau gleich.
  - Wegwahl M6: zwei Wege (Hafenmarkt frei, Grauklippe 3 Verteidiger). Die Truppen bleiben bis zur Ankunft auf dem gewählten Weg, ein neuer Befehl löscht den Weg.
- Gegenproben:
  - Hafen-Preise mit der alten Datei: 3/8 statt 5/6 Silber.
  - Ohne Korridor lief der Jarl bei der Verfolgung durch die Grauklippe.
- Browser (Playwright) auf Desktop, iPad und iPhone 13:
  - M6 Armee-Befehl auf die Kupferkuppe zeigt beide Weg-Knöpfe. Die Wahl landet als Weg beim Jarl.
  - Hafenmarkt und Silberhafen in allen Besitzer-Stilen; die Schiffe bewegen sich.
  - Bonus-Text im Gebiet sichtbar; Handelsposten im Hafen zeigt 5 statt 3 Silber.
  - Keine Seitenfehler.
- Bot: 26 von 30 Läufen gewonnen.
  - M6 und M9 mit Hafen-Bonus in allen Stilen gewonnen.
  - Nicht gewonnen: M2 „schnell“, M4 „schnell“, M5 „normal“, M5 „vorsichtig“.
  - In M5 findet der Bot keinen freien Bauplatz für die Schmelze, und der Rabenclan erobert den Flammenhang zuerst. Das ist eine bekannte Schwäche der Bot-Strategie, die durch die neue Aufstellung im Zielgebiet anders gewürfelt wird. M5 „schnell“ gewinnt jetzt dafür.
- Nicht geprüft: echtes Safari auf iPad/iPhone (nur Chromium mit Geräte-Nachbildung).

### Danke
- Danke an Sebastian für die Ideen und die Meldung.

## 0.7.76 — 16.12.2026
Der Erzähler liest jetzt in jeder Mission die Ziele vor, nicht nur in Mission 1.

### Hinzugefügt
- **Ziele vorgelesen in M2–M10:** Die letzte Filmszene „Deine Ziele: …“ hat jetzt in allen Missionen eine Erzählerstimme.
  - Gesprochen werden die Ziele als einzelne Sätze.
  - Der Untertitel bleibt wie bisher.

### Bugs
- In Mission 1 wurden die Ziele vorgelesen, ab Mission 2 nicht.
  - Ursache: Nur M1 hat die Ziel-Szene im Film eingetragen. Ab M2 hängt das Spiel sie selbst an, und für diese angehängte Szene hat das Erzähler-Werkzeug nie eine Aufnahme gemacht.
  - Die Regel „Ziel-Szene anhängen“ liegt jetzt in der Logik (`zieleSzene` in `src/logik/erzaehler.js`). Spiel und Erzähler-Werkzeug verwenden denselben Text.

### Getestet
- Alle 353 Tests grün (`node tests/lauf.js`), davon 2 neu.
  - Neuer Test: Jede Szene jeder Mission, auch die angehängte Ziel-Szene, und jeder Abschluss hat eine passende Aufnahme. So eine Lücke fällt künftig sofort auf.
  - Gegenprobe mit dem alten Katalog: Der Test meldet genau die 9 fehlenden Ziel-Szenen von M2–M10.
- Erzähler: die 9 neuen Aufnahmen als ganze Datei gegengehört.
  - Für M6 und M9 blieb von zwei Fassungen die bessere. M4 und M7 wurden ein zweites Mal vertont.
  - Alle 52 Aufnahmen ohne Nachgeräusch nach dem letzten Wort.
- Browser: Die Ziel-Szene in M6 erscheint unverändert, keine Seitenfehler.
- Bekannte Schwächen der Stimme (von Whisper erkannt):
  - Das „H“ am Wortanfang wird oft verschluckt („andle“ statt „Handle“, „Heure“ statt „Heuere“).
  - „Fjordbestie“ (M4) und „Ruhm“ (M5) klingen undeutlich.
- Nicht geprüft: Anhören im Browser (der Test-Browser spielt keinen Ton ab).

### Danke
- Danke an Sebastian für die Meldung.

## 0.7.75 — 15.12.2026
Erzähler im Intro von Mission 6: kein Nachgeräusch mehr nach dem letzten Satz.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- **Intro Mission 6, erste Szene:** Nach „… übers Wasser.“ hängte die Stimme nach 0,6 s Pause noch ein unverständliches Geräusch von 0,6 s an. Die Prüfung in v0.7.74 hatte nur die Wörter kontrolliert, deshalb ist es durchgerutscht. Dasselbe steckte im Abschluss von Mission 1 (0,8 s).
- **Erzähler-Werkzeug:** Jeder erzeugte Satz wird jetzt 0,25 s nach seinem letzten gesprochenen Wort (laut Whisper-Zeitstempel) sanft abgeschnitten. Solche Nachgeräusche können so nicht mehr entstehen.

### Getestet
- Alle 351 Tests grün (`node tests/lauf.js`).
- Alle 43 Erzähler-Aufnahmen wortgenau mit Zeitstempeln gegengehört:
  - Vorher hatten 2 Aufnahmen Ton nach dem letzten Wort (M6 Intro 0,6 s, M1 Abschluss 0,8 s), jetzt keine.
  - M6 Intro: alle Wörter erkannt, einschließlich „Espenhain“. Die Aufnahme endet 0,25 s nach „Wasser.“ und ist jetzt 5,65 s statt 6,87 s lang.
  - Alle 43 Aufnahmen passen zum Missionstext.
- Server liefert die neue Datei ohne Zwischenspeicher aus (Prüfsumme gleich der Datei).
- Nicht geprüft: Anhören im Browser (der Test-Browser spielt keinen Ton ab).

### Danke
- Danke an Sebastian für die Meldung.

## 0.7.74 — 15.12.2026
Hrafnkels Pakt mit dem Frost wirkt jetzt auch im Spiel, Lagerwächter bleiben in ihrem Gebiet, die Zielübersicht klappt von selbst zu und der Erzähler spricht sauberer.

### Hinzugefügt
- **Pakt Rabenclan–Frost (Heerfahrt 2):** Hrafnkel ist mit dem Frost verbündet. Deshalb gilt in allen Missionen von Heerfahrt 2:
  - Frost-Überfälle treffen nur noch dich, nie den Rabenclan.
  - Frostwesen und Rabenkrieger kämpfen nicht gegeneinander.
  - Der Rabenclan erobert keine Lager der Frostwesen mehr.
  - In Heerfahrt 1 bleibt der Frost der Feind aller.
  - Ein in einem gespeicherten Spiel schon geplanter Überfall auf den Rabenclan wird neu geplant.
- **Zielübersicht klappt selbst zu:**
  - Beim Start einer Mission (oder beim Laden) ist sie 6 Sekunden offen und klappt dann zu.
  - Sie geht wieder kurz auf, wenn du ein Ziel erreichst oder auf einen Schlag Ruhm bekommst (z. B. Sieg über Gegner, erobertes Gebiet). Der langsame „+1/min“-Ruhm löst das nicht aus.
  - Klappst du sie selbst auf, bleibt sie offen, bis du sie wieder zuklappst.

### Bugs
- **Mission 6:** Gleich am Anfang lief ein Frostkriecher aus dem Lager der Kupferkuppe in deinen Nebelwald.
  - Ursache 1: Ein Wachposten wurde beim Aufstellen in die Nebelsenke gesetzt, weil die Mitte der Kupferkuppe an Fels liegt.
  - Ursache 2: Beim Umherstreifen durfte der Weg durch fremde Gebiete abkürzen.
  - Jetzt stehen Wachposten immer im eigenen Gebiet, und auch der Weg bleibt dort. Gespeicherte Spiele werden beim Laden korrigiert.
- **Frost-Überfall auf die Rabenschanze** in Heerfahrt 2: Der Frost hat den Rabenclan angegriffen, obwohl Hrafnkel mit ihm verbündet ist (siehe Pakt).
- **Erzähler:** Mehrere Aufnahmen hatten Sprechfehler, zum Beispiel im Intro von Mission 6 „Espenheim“ statt „Espenhain“, ein loses „A.“ und ein wiederholtes „übers Wasser“ am Ende.
  - Alle 43 Aufnahmen wurden mit Whisper gegengehört.
  - 12 auffällige Szenen sind neu vertont (M1, M5, M6, M7, M8, M9, M10), 3 davon in einem zweiten Durchgang.
  - Die Prüfung ist strenger:
    - „Espenhain“ muss richtig gehört werden.
    - Angehängte Wiederholungen werden nicht mehr durchgelassen.
    - Bis zu 8 Versuche je Satz.
  - Einzelne Szenen lassen sich jetzt gezielt neu vertonen (`erzaehler.py m6_nebelfjord/film-1`).
- **Bot:** Er hat sich in M9 beim Handeln selbst ausgebremst.
  - Er verkaufte Holz, auf das seine Bauten warteten.
  - Er kaufte Stein trotz vollem Lager, sodass nie 30 Silber für einen Söldner übrig blieben.
  - Jetzt verkauft er Holz erst bei fast vollem Lager und behält Silber für Söldner zurück.
  - Die Einzelsatz-Prüfung hört jetzt in Endlautstärke; vorher rutschte leises Gemurmel am Satzende durch. Neue Option `--saat=N` für andere Fassungen.

### Getestet
- Alle 351 Tests grün (`node tests/lauf.js`), davon 6 neu:
  - Wächter bleiben auf allen drei Karten auch auf dem Weg in ihrem Gebiet.
  - Alte Spielstände: Wachposten werden ins eigene Gebiet verlegt.
  - Pakt gilt genau für Heerfahrt 2.
  - Kein Überfall auf den Rabenclan im Pakt.
  - Kein Kampf zwischen Frostwesen und Rabenkriegern im Pakt.
  - Ein alter Raben-Überfallplan wird verworfen.
- Gegenproben mit den alten Dateien:
  - Die Frostkriecher der Kupferkuppe liefen durch Nebelsenke, Grauklippe und Nebelwald.
  - Ohne Pakt griff der Frost die Rabenschanze an.
- Browser (Playwright):
  - M6 vorgespult: ohne Pakt Überfälle auf Rabenschanze und Kupferkuppe, mit Pakt keine auf den Rabenclan.
  - Zielübersicht auf Desktop und iPhone 13: 6 s offen, dann zu. Bei +5 Ruhm kurz offen, bei +0,2 Ruhm nicht. Von Hand geöffnet bleibt sie offen.
  - Keine Seitenfehler.
- Erzähler: alle 43 Aufnahmen gegengehört.
  - Auffällige Aufnahmen: vorher 12, jetzt 5. Keine davon hat noch ein Anhängsel oder eine Wiederholung.
  - Die restlichen 5 sind überwiegend Hörfehler von Whisper bei Namen („Hrafnkel“, „Ruhm“).
  - M6 Szene 1 jetzt zu 100 % richtig.
  - Alle 43 Aufnahmen passen zum Missionstext.
- Bot: 27 von 30 Läufen gewonnen.
  - Heerfahrt 2 (M6–M10) in allen Stilen. M9 jetzt in 23–29 min statt knapp in 53–66 min.
  - Nicht gewonnen:
    - M4 „schnell“ (schon vorher).
    - M2 „schnell“ (Heer an der Frostsenke verloren).
    - M5 „vorsichtig“ (kein Bauplatz für die Schmelze).
  - M2 und M5 kippen, weil die Wächter andere Wege laufen und der Verlauf anders gewürfelt ist. Das sind Schwächen der Bot-Strategie; Aufstellung und Gegner der Espenhain-Karte sind unverändert.
- Nicht geprüft: das Abspielen der Erzählerstimme im Browser. Der Test-Browser lädt die Tondateien ohne echte Bedienung nicht. Geprüft ist nur, dass alle Aufnahmen zum Missionstext passen.
- Bitte anhören: M5 Abschluss („… zurück ins Espenhain“). Whisper hört dort im Zusammenhang noch „Espenheim“.

### Danke
- Danke an Sebastian für die Meldungen.

## 0.7.73 — 15.12.2026
Vollbild am Computer, keine fremden Fehlermeldungen mehr, Spiegelbilder im Film am richtigen Platz und Eisspitzen im Stil der Weltkarte.

### Hinzugefügt
- **Vollbild-Knopf** im Browser am PC, Mac und Linux (Chrome, Edge, Firefox, Safari am Mac):
  - auf der Weltkarte oben rechts neben Konto und Ton
  - im Spiel in der Titelleiste
  - Ein Klick schaltet Vollbild ein, ein zweiter (oder Esc) wieder aus. Das Symbol wechselt passend.
  - Wo der Browser kein Vollbild kann (iPhone-Safari), erscheint der Knopf gar nicht.

### Bugs
- Die Meldung „Fehler: Uncaught TypeError: this.event.setServer is not a function“ kam nicht aus dem Spiel, sondern aus einer Browser-Erweiterung. Die Fehleranzeige zeigt jetzt nur noch Fehler aus den Spieldateien. Fehler von Erweiterungen und fremden Skripten werden ignoriert.
- Intro von Mission 6 (und alle Fjord- und Hafenszenen): Die Spiegelbilder der Schiffe schwebten weit unter dem Wasser, bis unter die Textleiste. Sie werden jetzt an der Wasserlinie gespiegelt und liegen direkt unter dem Rumpf.
- Weltkarte: Die Eisspitzen im Eisland waren noch im alten Stil (spitze, hellblaue Dreiecke mit harter blauer Kontur). Sie passen jetzt zu Felsen und Bergen: kantige Flächen mit Licht- und Schattenseite, helle Kappe, weiche Kontur und eine Schneewehe am Fuß. Das gilt auch in der Fernansicht.

### Getestet
- Alle 345 Tests grün (`node tests/lauf.js`), darunter 3 neue für den Vollbild-Knopf.
- Browser (Playwright):
  - Desktop Chromium: Knopf sichtbar, Vollbild ein und wieder aus.
  - iPhone 13 (WebKit): kein Knopf.
  - Keine Seitenfehler.
- Fehleranzeige:
  - Ein Erweiterungs-Fehler und ein fremder Fehler werden nicht mehr gezeigt, ein eigener Fehler schon.
  - Gegenprobe mit der alten Seite zeigt den gemeldeten setServer-Fehler.
- Film: Screenshots der M6-Szenen Fjord und Hafen, vorher und nachher verglichen.
- Weltkarte: Screenshots um „Das Eis wächst“ in zwei Zoomstufen, alter und neuer Stil verglichen.
- Nicht geprüft: echtes iPad. Im Test-WebKit erscheint dort kein Knopf, ein echtes iPad-Safari kann Vollbild eventuell.

### Danke
- Danke an Sebastian für die Meldungen.

## 0.7.72 — 15.12.2026
Weltkarte am Handy: Der Kopf mit Titel, Konto und Ruhm ist jetzt klar lesbar statt verwaschen.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- Am Handy lag der Kopf der Weltkarte halb durchsichtig über Schnee und Nebel der Karte. Uhrzeit-Leiste, „Skaldenfeld“ und der Untertitel wirkten dadurch verschwommen. Der Kopf hat jetzt einen festen dunklen Hintergrund (auch hinter der Uhrzeit-Leiste), der nur ganz unten weich in die Karte ausläuft; der Titel bekommt einen Schatten, der Untertitel mehr Kontrast. iPad und Desktop unverändert.

### Getestet
- Alle 342 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): iPhone 13 und iPhone SE → Kopf fest dunkel, im Bild klar lesbar; iPad und Desktop unverändert; keine Seitenfehler.

### Danke
- Danke an Sebastian für die Meldung.

## 0.7.71 — 15.12.2026
**Die Eisküste:** neue Karte mit Mission 9 „Silber für Speere“ und Mission 10 „Der Eisriese“ – samt neuem Endgegner.

### Hinzugefügt
- **Karte Eisküste** (60×44, 14 Gebiete, drei Fjorde):
  - Start im Kiefernhang
  - Silberhafen (Handel und Söldner)
  - Rabenwacht (Vorposten des Rabenclans)
  - Riesengrab (Lager des Eisriesen)
  - Frost-Nest im Eisfjord
  - Erzklippe, Kaltwald, Weiden und Küsten
- **Mission 9 „Silber für Speere“:**
  - Die Schiffe legen im Silberhafen an.
  - Ziele: Handelsposten bauen und auf Stufe 2 ausbauen, 3 Söldner anheuern, die Rabenwacht erobern
  - Neu: Söldner (Handelsposten Stufe 2) und Speerträger
  - Sterne: ★★ ab 100, ★★★ ab 200 Ruhm
- **Mission 10 „Der Eisriese“:**
  - Der Pakt hat einen Riesen aus Eis geweckt.
  - Ziele: den Eisriesen im Riesengrab besiegen, das Frost-Nest im Eisfjord zerstören
  - Start mit der Siedlung aus Mission 9 (Kriegerhalle 2, Handelsposten 2, Hof, Häuser); die Rabenwacht gehört dir.
  - Sterne: ★★ ab 90, ★★★ ab 160 Ruhm
- **Neuer Endgegner Eisriese:** 700 LP, Angriff 30, Rüstung 6, eine große Bestie, gegen die Speerträger 2,5-fach treffen (11,5 statt 2 Schaden wie ein Axtkrieger ohne Ausrüstung). +40 Ruhm. Grafik vom Hilfs-Agenten (Sonnet): blaugrauer Riese mit Eiskeule, Kristallzacken und Eiszapfenbart, alle Posen, von mir angesehen.
- Neue Zielart „Söldner angeheuert“.
- Film und **Erzählerstimme** für beide Missionen, Stationen 9 und 10 auf der Weltkarte.

### Bugs
- Keine gemeldet. Selbst gefunden und behoben:
  - Auf der ersten Fassung der Eisküste waren drei Bauplätze nicht zu Fuß erreichbar.
  - Der Erzklippe fehlten sichtbare Kupfer- und Zinnbrocken.
  - Beides behoben durch eine andere Saat und eine größere Erzklippe.

### Getestet
- Alle 342 Tests grün (`node tests/lauf.js`), davon neu:
  - die Kartentests für die Eisküste
  - Zugangstests für die Missionen 9 und 10
  - ein Test für Mission 9/10: Söldner-Ziel zählt bis 3/3; Eisriese wacht im Riesengrab; Startsiedlung; kein Rabenclan, weil die Rabenwacht dir gehört
- **Bot-Durchspiel**, alle 10 Missionen × 3 Stile:
  - Mission 9: normal und vorsichtig 53:02, schnell 65:53, jeweils 2 ★
  - Mission 10: normal 35:33 (3 ★), vorsichtig 35:21 (3 ★), schnell 30:24 (2 ★)
  - Missionen 1–8 gewonnen wie zuvor (Mission 4 „schnell“ wie schon immer im Zeitlimit).
  - Der Bot bildet gegen große Bestien Speerträger aus, heuert für Söldner-Ziele an, baut Ziel-Gebäude auf die verlangte Stufe aus und spart erst, wenn Holz hereinkommt.
- Browser (Playwright) auf Desktop und iPhone 13:
  - Weltkarte → „Silber für Speere, Mission 4 von 7“ und „Der Eisriese, Mission 5 von 7“
  - Film, Eisküste, Ziele
  - Eisriese im Riesengrab im Bild
  - keine Seitenfehler
- **Erzählerstimme:** 3 von 21 Sätzen bestanden die Whisper-Gegenprobe nur mit 67–75 %. Bitte probehören:
  - „Hrafnkels Späher sind zur Eisküste geflohen.“
  - „Dann brich das Frost-Nest im Eisfjord.“
  - „Der Eisriese ist gefallen.“

## 0.7.70 — 15.12.2026
**Mission 8 „Kohle und Stahl“:** Köhlerei, Schmelze Stufe 3 und Stahl-Ausrüstung – der Nebelfjord ist damit durchgespielt.

### Hinzugefügt
- **Mission 8 „Kohle und Stahl“** (Nebelfjord):
  - Hrafnkel lässt in der Rabenschanze Stahl schmieden – deine Krieger brauchen ihn auch.
  - Ziele: Köhlerei bauen, die Eisenrinne erobern (Eisen für den Stahl), 20 Stahl schmelzen, Stahl-Ausrüstung für die Axtkrieger schmieden
  - Sterne: ★★ ab 50 Ruhm, ★★★ ab 110 Ruhm
  - Neu: Köhlerei, Schmelze und Schmiede bis Stufe 3
  - Der Rabenclan greift ab Minute 20 an, der Frost-Vormarsch läuft weiter (seltener).
- **Startsiedlung aus den Vormissionen:** Mission 8 beginnt mit Langhaus 2, drei Holzfällern, zwei Wohnhäusern, Mine an der Kupferkuppe, Schmelze und Schmiede (Stufe 2) am Hafenmarkt, Fischer in der Nebelsenke und Steinbruch an der Grauklippe. Hafenmarkt, Grauklippe, Kupferkuppe und Nebelsenke gehören dir. So geht es gleich mit dem Neuen los, statt das Bekannte noch einmal aufzubauen.
- Film mit den Motiven Hafen, Esse und Raben; **Erzählerstimme** für Film und Abschluss (10 Sätze, alle von Whisper gegengehört).
- Station 8 auf der Weltkarte.

### Bugs
- Keine gemeldet. Selbst gefunden und behoben: Die erste Fassung der Startsiedlung hatte keine Nahrungsquelle (Hunger nach 10 Minuten) und zu wenig Stein.

### Getestet
- Alle 329 Tests grün (`node tests/lauf.js`), davon 1 neuer: Mission 8 mit Startgebäuden, Freischaltungen, Gebieten, Rabenclan und Zielen. Gegenprobe ohne Mission 8: rot.
- **Bot-Durchspiel** (alle 8 Missionen × 3 Stile):
  - Mission 8: normal 24:05, vorsichtig 25:58, schnell 31:29 – jeweils Sieg mit 2 ★
  - Mission 7: 20–21 min, 2 ★
  - Mission 6: normal 38:55 (vorher 23:28 – der Bot spart jetzt für den Handelsposten), vorsichtig 27:37, schnell 27:17
  - Missionen 1–5: unverändert. Mission 4 „schnell“ erreicht wie schon vorher das Zeitlimit.
- **Bot erweitert** (`werkzeuge/durchspielen.mjs`):
  - Stahl-Kette: Bedarf an Stahl, Eisen und Kohle; Köhlerei bauen, Schmelze und Schmiede auf Stufe 3; Stahl-Ausrüstung direkt
  - Köhler arbeiten erst, wenn die Schmelze Stahl kann
  - Die Schmelze teilt ihre Arbeiter auf Eisen und Stahl auf
  - Für die Stahl-Ausbauten und Ziel-Gebäude wird angespart, sie kommen zuerst an die Reihe
- Browser (Playwright) auf Desktop und iPhone 13:
  - Weltkarte → „Kohle und Stahl, Akt 2 · Mission 3 von 7“, „Neu: Schmelze bis Stufe 3, Schmiede bis Stufe 3, Köhlerei“
  - Mission startet mit der Startsiedlung (angesehen)
  - Ziele 0/4 mit Stahl-Balken, Kopfzeile „Hrafnkels Rache“
  - keine Seitenfehler

## 0.7.69 — 15.12.2026
**Mission 7 „Das Eis wächst“:** Zum ersten Mal erobert der Frost selbst Land – hol es dir zurück.

### Hinzugefügt
- **Mission 7 „Das Eis wächst“** (Nebelfjord):
  - Die Mission beginnt mit **Grauklippe und Kupferkuppe als Frostland**. Der Frost-Vormarsch ist an: alle 6 Minuten zieht ein Trupp gegen ein angrenzendes Gebiet, auch gegen deins.
  - Ziele: 2 Gebiete aus dem Frostland zurückholen, 2 zurückgeholte Gebiete 10 Minuten halten (die Uhr beginnt neu, wenn eins verloren geht), das Frost-Nest in der Nebelsenke zerstören
  - Sterne: ★★ ab 100 Ruhm, ★★★ ab 180 Ruhm
  - Der Hafenmarkt aus Mission 6 gehört dir schon.
- **Neue Zielarten** „zurückholen“ (zählt die aus dem Frostland zurückgeholten Gebiete) und „halten“ (Uhr mm:ss / 10:00 in der Ziele-Box).
- Missionen können mit Frostland beginnen (`ki.frost.land_start`).
- Film mit den Motiven Frost, Lagekarte und Fjord; **Erzählerstimme** für die Filmszenen und den Abschluss (9 Sätze, alle von Whisper gegengehört).
- Station 7 auf der Weltkarte (Akt 2).

### Bugs
- In Missionen der Heerfahrt 2 stand oben und im Film-Untertitel noch „Heerfahrt Espenhain“ – jetzt der Name der Heerfahrt der Mission („Hrafnkels Rache“).

### Getestet
- Alle 326 Tests grün (`node tests/lauf.js`), davon 1 neuer:
  - Mission 7 startet mit Frostland und Vormarsch
  - zurückholen 1/2 → 2/2
  - Halten 5:00 → Verlust setzt auf 0:00 zurück → 10 Minuten erfüllt
  - Gegenprobe mit der alten Logik: rot
- **Bot-Durchspiel:**
  - Mission 7: normal 20:51, vorsichtig 20:10, schnell 21:21 – jeweils Sieg mit 2 ★
  - Der Frost-Vormarsch greift wirklich an (mehrmals auf den Hafenmarkt, abgewehrt; im schnellen Spiel wird der Nordstrand Frostland).
  - Missionen 1–6 unverändert gewonnen.
  - Der Bot kennt jetzt Frostland-Gebiete als Angriffsziele und protokolliert Vormarsch, Frostland und Zurückholen.
- Browser (Playwright) auf Desktop und iPhone 13:
  - Weltkarte → „Das Eis wächst, Akt 2 · Mission 2 von 7“ → Film → Frostland verschneit mit Frost-Hütten (angesehen)
  - Ziele zeigen 0/2 und 0:00 / 10:00
  - Zurückholen + 10 Minuten halten → „Sieg!“
  - Kopfzeile „Hrafnkels Rache“; Startholz 100/100
  - keine Seitenfehler

## 0.7.68 — 15.12.2026
**Heerfahrt 2 „Hrafnkels Rache“ beginnt:** Mission 6 „Spuren im Nebel“ auf dem Nebelfjord. Damit öffnet sich Akt 2 auf der Weltkarte.

### Hinzugefügt
- **Mission 6 „Spuren im Nebel“** (Karte Nebelfjord): Hrafnkel ist übers Wasser nach Westen entkommen, deine Schiffe folgen ihm in den Nebelfjord.
  - Ziele: Hafenmarkt besetzen, Handelsposten bauen, dreimal handeln, auf 10 Bürger wachsen
  - Sterne: ★★ ab 60 Ruhm, ★★★ ab 120 Ruhm
  - Neu: der Handelsposten
  - Der Rabenclan in der Rabenschanze greift noch nicht an, der Frost ab Minute 10
- **Akt 2 auf der Weltkarte offen:** Hast du Heerfahrt 1 geschafft und mindestens 8 ★, ist Mission 6 die nächste Station. Das Fenster zählt die geplanten 7 Missionen des Akts.
- **Zwei neue Filmmotive** für die Zwischensequenz: „Fjord“ (Langschiffe im Nebel zwischen Felswänden) und „Hafen“ (Marktstände, Waage, Schiff am Steg). Gezeichnet vom Hilfs-Agenten (Sonnet), von mir angesehen.
- **Erzählerstimme** (Stimme C) für die drei Filmszenen und den Abschluss von Mission 6. Lokal erzeugt, alle 10 Sätze von Whisper gegengehört (je über 80 %).
- Neue Zielart „Handeln“: zählt die Geschäfte am Handelsposten.
- Nebelfjord: mehr Stein im Startgebiet (160 statt 60) und 30 Stein im Startlager – sonst fehlte der Stein für den Handelsposten, bevor man eine Steingrube erobern kann.

### Bugs
- Keine.

### Getestet
- Alle 323 Tests grün (`node tests/lauf.js`), davon 1 neuer:
  - Mission 6: Nebelfjord, Handelsposten frei, Köhlerei/Speerträger noch nicht, Rabenclan greift nicht an, Frost nach 10 min; das Handelsziel zählt bis 3/3
  - Gegenprobe ohne Handelsziel: rot
  - Bestehende Tests an die zweite Heerfahrt angepasst: Heerfahrt 1 hat weiter 5 Missionen; „Heerfahrt 1 bleibt wie sie war“ prüft nur deren Missionen; die Sterne-Tests nutzen einen Test-Akt auf Basis von Heerfahrt 1
- **Bot-Durchspiel** (`werkzeuge/durchspielen.mjs`, Bericht lokal in `werkzeuge/berichte/`):
  - normal: Sieg nach 23:28, 2 ★
  - vorsichtig: Sieg nach 25:24, 2 ★
  - schnell (ohne Kämpfe): Sieg nach 18:46, 1 ★
  - Der Bot baut ein Gebäude, das ein Missionsziel verlangt, jetzt gleich nach Holz und Nahrung und handelt, bis das Handelsziel erfüllt ist. Heerfahrt 1 spielt er unverändert (alle 5 Missionen gleich wie vorher).
- Browser (Playwright) auf Desktop, iPad quer und iPhone 13:
  - Weltkarte mit Heerfahrt 1 geschafft → Mission 6 aktuell
  - Mission starten → Film läuft → Nebelfjord 60×44
  - Ziele 0/4; Hafenmarkt, Handelsposten, dreimal über das Fenster handeln, 12 Bürger → „Sieg!“ mit Abschlusstext
  - keine Seitenfehler
- Filmmotive in Chromium und WebKit (Desktop, iPad, iPhone SE) angesehen.

## 0.7.67 — 15.12.2026
Das Bau-Menü zeigt nur noch, was an diesem Bauplatz wirklich geht – in allen Missionen und im freien Spiel.

### Hinzugefügt
- Bau-Menü eines Bauplatzes, ausgeblendet wird:
  - **Einmalige Gebäude**, sobald eines steht (auch im Bau): Schmiede und Handelsposten (wie bisher das Langhaus)
  - **Was hier nicht passt:** Mine ohne Erz, Steinbruch ohne Stein, Holzfäller ohne Holz, Fischerhütte ohne genug Wasser in der Nähe, Getreidefarm ohne freie Felder rundum, Hof nur auf Weideland, Jagdhütte nur in Wald, Hain, Moor und Frost
  - aufgebrauchte Vorkommen
- Grau mit Grund bleibt nur noch, was an fehlenden Rohstoffen scheitert. Passt gar nichts mehr, sagt ein Hinweis das.

### Bugs
- Keine.

### Getestet
- Alle 320 Tests grün (`node tests/lauf.js`), davon 4 neue (`tests/baumenue.test.js`):
  - auf Espenhain-Tal und Nebelfjord an **jedem** Bauplatz: Mine genau dort, wo Erz ist; Steinbruch genau mit Stein; Fischer genau mit Wasser; Hof genau auf Weideland; nie ein Langhaus
  - Schmiede und Handelsposten verschwinden überall, sobald einer gebaut ist
  - fehlen nur Rohstoffe, bleibt das Gebäude sichtbar
  - Gegenprobe mit dem alten Filter: 3 rot
- Browser (Playwright), Mission 2, auf Desktop und iPhone 13:
  - Espenwald: keine Mine, kein Fischer, kein Hof
  - nach dem Bau der Schmiede keine Schmiede mehr
  - Kupferhang: Mine, aber kein Holzfäller und keine Jagdhütte
  - keine Seitenfehler

### Danke
- Danke an Sebastian für den Wunsch.

## 0.7.66 — 15.12.2026
Ein angeklickter Link führt jetzt dorthin, wohin er zeigt – auch wenn zuletzt eine andere Mission gespielt wurde.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- Der Link `heerfahrt.html?karte=nebelfjord` leitete zur zuletzt gespielten Mission (Rabenfels) weiter. Die Weiterleitung von v0.7.38 (auf allen Geräten bei der letzten Mission weitermachen) gilt jetzt nur noch, wenn ein Tab seine eigene Adresse neu lädt bzw. die App wieder geöffnet wird. Ein neu angeklickter Link gilt so, wie er ist, und wird zur neuen „zuletzt gespielt“-Stelle für die anderen Geräte.

### Getestet
- Alle 316 Tests grün (`node tests/lauf.js`), davon 1 neuer:
  - frischer Tab mit Link bleibt
  - Link im selben Tab bleibt
  - Neuladen derselben Adresse folgt „zuletzt“
  - Kampagnenkarte bleibt
  - Die bisherigen Weiterleitungs-Tests bleiben grün. Gegenprobe mit der alten Regel: rot.
- Browser (Playwright) auf Desktop und iPhone 13:
  - „zuletzt“ = Rabenfels, Nebelfjord-Link geklickt → bleibt auf dem Nebelfjord
  - neu geladen → bleibt
  - ein anderes Gerät spielt Rabenfels, neu geladen → weiter zum Rabenfels
  - keine Seitenfehler

### Danke
- Danke an Sebastian für die Meldung.

## 0.7.65 — 15.12.2026
Heerfahrt 2, letzte Grundlage: größere Karten und Fjorde – und die erste neue Karte, der **Nebelfjord** (60×44, 14 Gebiete).

### Hinzugefügt
- **Fjorde** in der Kartenerzeugung: Meeresarme entlang einer Linie greifen tief ins Land, verjüngen sich zum Ende und haben ein natürlich ausgefranstes Ufer. Gebiete wachsen um sie herum; ein Gebietsmittelpunkt im Fjord wird abgelehnt.
- **Karte Nebelfjord** (für die Missionen 6–8), deutlich größer als bisher (60×44 statt 48×36–50×38):
  - Der Hauptfjord trennt den Westen (Nebelwald = Start, Fjordweide, **Hafenmarkt**, Grauklippe, Kupferkuppe, Frost-Nest Nebelsenke) vom Osten (Runenhain, Nebelmoor, Eisenrinne, **Kohlwald**, Frost-Nest Eisfeld, **Rabenschanze** = Vorposten des Rabenclans, Ostbucht). West und Ost hängen nur über das Hochland im Norden zusammen.
  - Dazu ein kleiner Fjord im Nordwesten und eine Bucht im Osten.
  - Zum Ausprobieren schon im freien Spiel: `heerfahrt.html?karte=nebelfjord` (alles aus Heerfahrt 2 freigeschaltet). Die Missionen auf dieser Karte folgen.

### Bugs
- Keine.

### Getestet
- Alle 315 Tests grün (`node tests/lauf.js`), davon 12 neue:
  - die 8 allgemeinen Kartentests jetzt auch für den Nebelfjord (Zusammenhang, Bauplätze, Vorkommen, Start nicht neben Rabenschanze/Eisfeld …)
  - Nebelfjord: Fjordkacheln sind Meer, keine Nachbarschaft über den Fjord, West–Ost nur im Norden; Fjord-Eingaben werden geprüft
  - Der Jarl marschiert vom Start um den Fjord herum bis zum Nordstrand
  - Rechenzeit: ein ganzer Spieltakt auf der großen Karte 0,5 ms
  - Gegenprobe ohne Fjord-Erzeugung: rot
- Browser (Playwright): Bildtempo beim Ziehen auf Gluttal und Nebelfjord verglichen – Desktop 16,7/16,7 ms, iPad 90/89 ms, iPhone SE 33/33 ms (Median; Test-WebKit zeichnet ohne Grafikkarte, deshalb zählt nur der Vergleich): die große Karte ist nicht langsamer. Karte aufgedeckt und Fjord nah angesehen. Keine Seitenfehler.

## 0.7.64 — 15.12.2026
Heerfahrt 2, vierte Grundlage: zwei neue Truppen. Der Speerträger stellt sich großen Bestien, der Berserker stürmt ohne Rüstung nach vorn.

### Hinzugefügt
- **Speerträger** (🔱, Kriegerhalle Stufe 2, 25 Holz + 10 Nahrung): ❤ 70 · ⚔ 7 · 🛡 3, langsamer, etwas längerer Speer. Gegen **große Bestien** (Höhlenwicht, Fjordbestie/Frostherz, später der Eisriese) trifft er **2,5-fach** – z. B. 12,5 gegen die Fjordbestie, wo ein Axtkrieger nur 3 schafft.
- **Berserker** (🐻, Kriegerhalle **Stufe 3**, 30 Holz + 20 Nahrung): ❤ 85 · ⚔ 15 · 🛡 0, schnell, schlägt mit zwei Äxten oft zu.
- **Kriegerhalle Stufe 3** (60 Holz + 70 Stein).
- Beide brauchen eine **eigene Freischaltung**: in Heerfahrt 1 tauchen sie nicht auf (die Kriegerhalle zeigt dort weiter nur Axtkrieger und Bogenschütze); im Feldzug kommen sie mit Mission 9 (Speerträger) und Mission 11 (Berserker). **Freies Spiel:** beide offen, Kriegerhalle bis Stufe 3.
- Die Schmiede rüstet auch Speerträger und Berserker aus (Bronze, Eisen, Stahl).
- Eigene Symbole in Truppenleiste und Fenstern (🔱, 🐻), Grafik vom Hilfs-Agenten (v0.7.56).

### Bugs
- Keine.

### Getestet
- Alle 303 Tests grün (`node tests/lauf.js`), davon 4 neue (`tests/einheiten2.test.js`):
  - erster Treffer des Speerträgers gegen Fjordbestie 12,5 und Höhlenwicht 14,5, gegen einen Frostkriecher 6; Axtkrieger gegen die Bestie 3
  - Berserker erst an Halle 3, beide nur mit Freischaltung (Axtkrieger immer)
  - Ausrüstung gilt für beide
  - keine Mission der Heerfahrt 1 schaltet sie frei
  - Datentest der Freischaltungen erlaubt jetzt auch diese zwei Einheiten. Gegenprobe mit der alten Armee-Logik: 2 Tests rot.
- Browser (Playwright):
  - freies Spiel auf Desktop, iPad quer und iPhone 13: Kriegerhalle 3 bietet alle vier Truppen; Speerträger und Berserker ausgebildet, stehen an der Halle (im Bild angesehen); Truppenleiste 👑 🔱 🐻; Schmiede listet beide
  - Mission 2: Kriegerhalle nur Axtkrieger und Bogenschütze
  - keine Seitenfehler
- Werte sind Startwerte; Mission 10 (Eisriese) und 11 prüft der Bot-Durchspiel.

## 0.7.63 — 15.12.2026
iPhone SE: Bei offenem Fenster liegen keine Knöpfe mehr über der Rohstoffleiste.

### Hinzugefügt
- Keine neuen Funktionen.

### Bugs
- Am iPhone SE (und Handys quer) rutschten bei offenem Gebäude-/Gebietsfenster die Zoom-Knöpfe und die Truppenleiste über die Rohstoffleiste (gemessen: 54 bzw. 47 px). Auf niedrigen Handys (bis 620 px Höhe) sind Zoom, Armee-Zeile und Truppenleiste jetzt ausgeblendet, solange das Fenster offen ist; das Tempo bleibt, Zoomen geht mit zwei Fingern. Fenster zu → alles wieder da.

### Getestet
- Alle 299 Tests grün (`node tests/lauf.js`).
- Browser (Playwright), Überlappung gemessen (sichtbare Knöpfe gegen die Unterkante der Leiste), Fenster zu / offen / wieder zu:
  - iPhone SE und iPhone 13 quer: offen → Zoom/Armee/Truppen aus, Tempo ok
  - iPhone 13, iPad und Desktop: unverändert, nichts überlappt (vorher gemessen: dort gab es keine Überlappung)
  - keine Seitenfehler
- Gegenprobe mit der alten Fassung: nur das iPhone SE überlappte.

## 0.7.62 — 15.12.2026
Söldner: Die Grenze gilt jetzt für gleichzeitig lebende Söldner – fällt einer, heuerst du für Silber einen neuen an.

### Hinzugefügt
- Bis zu 4 Söldner **gleichzeitig im Dienst** (statt 4 insgesamt je Mission). Fällt einer, ist wieder Platz – der Ersatz kostet erneut Silber.
- Das Fenster zeigt „Söldner im Dienst: x von 4“, der Hinweis bei voller Zahl sagt, dass nach einem Verlust wieder einer möglich ist.

### Bugs
- Keine.

### Getestet
- Alle 299 Tests grün (`node tests/lauf.js`); der Söldner-Test prüft jetzt: 4 im Dienst → kein fünfter; einer fällt → ein Ersatz für 30 Silber; danach wieder voll. Gegenprobe mit der alten Regel: rot.
- Browser (Playwright) auf Desktop und iPhone 13: 4 anheuern → Knopf aus; einer fällt → „3 von 4“, Knopf an; Ersatz → Silber −30, „4 von 4“; keine Seitenfehler.

### Danke
- Danke an Sebastian für die Idee.

## 0.7.61 — 15.12.2026
Heerfahrt 2, dritte Grundlage: Handel und Söldner. Am Handelsposten tauschst du Waren gegen Silber und heuerst für Silber Söldner an.

### Hinzugefügt
- **Handelsposten** (⚖️, einmal je Siedlung, Stufe 1–3, 1 Händler): Ein Tipp tauscht ein Bündel sofort zu festen Preisen, in beide Richtungen.
  - Stufe 1: Holz, Stein, Nahrung (z. B. 10 Holz → 3 Silber, 10 Stein für 8 Silber)
  - Stufe 2: dazu Bronze und Eisen
  - Stufe 3: dazu Kohle
  - Ohne Händler, bei vollem Lager oder eingefroren geht nichts, und das Fenster sagt warum.
- **Söldner:** ab Stufe 2 Axtkrieger für 30 Silber, ab Stufe 3 Bogenschützen für 35 Silber. Sie stehen sofort vor dem Posten bereit, kosten keinen Siedler, essen nicht mit, brauchen keinen Wohnplatz und werden nie zu Bürgern. **Höchstens 4 je Mission**; Gefallene zählen weiter mit. Eine Mission kann die Grenze und die Preise selbst festlegen.
- Das Fenster zeigt je Ware „Verkaufen“ und „Kaufen“ mit Lagerstand, was mit dem Ausbau dazukommt, und „In dieser Mission angeheuert: x von 4“.
- Der Händler wartet am Stand (statt zu hämmern).
- **Freies Spiel** schaltet den Handelsposten (Stufe 3) frei. Heerfahrt 1 bleibt unverändert – im Feldzug kommt er mit Mission 6, die Söldner mit Mission 9.

### Bugs
- Keine.

### Getestet
- Alle 299 Tests grün (`node tests/lauf.js`), davon 6 neue (`tests/handel.test.js`):
  - Verkaufen und Kaufen mit den richtigen Mengen
  - Bronze erst ab Stufe 2; ohne Händler, zu wenig Ware, volles Lager oder eingefroren kein Handel
  - eigene Preise einer Mission
  - Söldner ab Stufe 2 für 30 Silber – Siedler und Bevölkerung bleiben gleich
  - höchstens 4 je Mission, auch nach Verlusten; eine Mission kann 2 festlegen; Söldner können nicht zurück zu den Bürgern
  - keine Mission der Heerfahrt 1 schaltet den Posten frei
  - Gegenprobe mit der alten Logik: die 5 Verhaltens-Tests rot.
- Browser (Playwright) im freien Spiel auf Desktop, iPad quer, iPhone 13 und iPhone SE:
  - Der Handelsposten steht im Bau-Menü.
  - Verkaufen: 10 Holz → +3 Silber.
  - Viermal Anheuern bringt 4 Söldner in die Truppenleiste; danach „mehr gibt es in dieser Mission nicht“.
  - Keine Seitenfehler.
  - Selbst gefunden und behoben: Am Desktop waren die Handelsknöpfe zu breit und abgeschnitten – jetzt zweizeilig (Ware oben, Knöpfe darunter).
- Die Preise sind Startwerte; der Bot-Durchspiel von Mission 6 und 9 prüft sie.

## 0.7.60 — 14.12.2026
Heerfahrt 2, zweite Grundlage: Kohle und Stahl. Die Köhlerei macht aus Holz Kohle, die Schmelze aus Eisen und Kohle Stahl, die Schmiede Stahl-Ausrüstung – die stärkste Stufe.

### Hinzugefügt
- **Köhlerei** (♨️, Stufe 1–3): Verkohlt Holz im Meiler, 2 Holz → 1 Kohle, 1,5 Stück je Köhler und Minute. Die Köhler holen Holz vom Stapel, schichten es in den Meiler und tragen die Kohle zum Haufen; ab zwei teilen sie sich die Arbeit. Der Meiler glüht, solange er arbeitet.
- **Schmelze Stufe 3:** 1 Eisen + 1 Kohle → 1 Stahl, dazu weiter Bronze und Eisen. Die Arbeiter lassen sich je Ware mit −/+ verteilen. Die Schmelzer holen Eisenbarren und Kohle und tragen den blauen Stahlbarren heraus.
- **Schmiede Stufe 3:** Stahl-Ausrüstung (20 Stahl + 30 Holz, 80 s) je Truppenart → Stufe 3 mit **+6 Angriff / +3 Rüstung** (Bronze +2/+1, Eisen +4/+2).
- Neue Rohstoffe **Kohle** und **Stahl** mit eigenen Symbolen. In der Leiste steht „Kohle → Stahl“ beieinander; Holz bleibt als Grundrohstoff an seinem Platz.
- Fenster passen sich an: Köhlerei mit „♨️ Verkohlen“ und „Im Meiler“; fehlt etwas, sagt der Hinweis, wer es liefert (Holzfäller, Köhlerei, Schmelze, Mine). Die automatische Verteilung der Schmelze nennt alle Waren.
- **Freies Spiel** schaltet Köhlerei (bis Stufe 2), Schmelze 3 und Schmiede 3 frei, damit du Stahl gleich ausprobieren kannst. Heerfahrt 1 bleibt unverändert – im Feldzug kommt Stahl mit Mission 8 „Kohle und Stahl“.

### Bugs
- Keine.

### Getestet
- Alle 293 Tests grün (`node tests/lauf.js`), davon 6 neue (`tests/stahl.test.js`):
  - Köhlerei: 2 Holz → 1 Kohle je 20 s
  - Schmelze 3: Stahl je 13⅓ s, ohne Kohle kein Stahl, Stufe 2 macht keinen Stahl
  - Schmiede 3: Stahl-Ausrüstung in 80 s, +6/+3
  - Leiste: Holz einzeln, Kohle → Stahl zusammen
  - keine Mission der Heerfahrt 1 schaltet Stahl frei
  - Köhler tragen Holz und Kohle, Schmelzer Eisen, Kohle und Stahl
  - Der Datentest der Erz-Kette ist an die drei Stufen angepasst. Gegenprobe mit der alten Logik: Leisten- und Bewohner-Test rot.
- Browser (Playwright), freies Spiel mit Köhlerei, Schmelze 3 und Schmiede 3, auf Desktop, iPad quer und iPhone 13: Kohle und Stahl entstehen, die Leiste zeigt beide mit Symbol, die drei Fenster stimmen, Stahl-Ausrüstung setzt die Axtkrieger auf Stufe 3; keine Seitenfehler. Symbole groß und klein verglichen.
- Grafik (Köhlerei, Symbole, Stahl-Ausrüstung) vom Hilfs-Agenten (Sonnet) aus v0.7.56, jetzt im Spiel eingebunden.

## 0.7.59 — 14.12.2026
Sterne zählen: Jeder Akt zeigt seine Sterne, und ein neuer Akt braucht genug Sterne. Offene Akte lassen sich antippen und zeigen einen kompletten Überblick.

### Hinzugefügt
- Sterne-Bedingung für neue Akte: Die erste Mission eines Akts öffnet sich, wenn der Akt davor geschafft ist **und** du genug Sterne gesammelt hast (Summe deiner besten Wertungen). Akt 2 braucht 8 ★ (von 15 aus Akt 1), Akt 3 braucht 20 ★. Akt 4 und 5 folgen, wenn ihre Missionen feststehen.
- Nach Mission 5 geht es direkt mit der ersten Mission von Akt 2 weiter, sobald Akt 2 spielbar ist und die Sterne reichen. Fehlen Sterne, bleibt die letzte Mission ausgewählt, damit du sie für mehr Sterne erneut spielen kannst.
- Sterne auf der Karte: Das Akt-Schild zeigt „3/5 · ★ 9/15“, ein Akt im Nebel zeigt, wie viele Sterne er verlangt („· ★ 8“).
- Überblick für offene Akte (Tipp auf das Akt-Schild):
  - Missionen mit Sternen; die aktuelle ist hervorgehoben, ein Tipp wählt sie aus
  - Freischaltungen des Akts: ✓ schon frei oder 🔒 ab Mission N
  - Neuerungen des Akts mit Bildern
  - was der nächste Akt verlangt
  - „▶ Zur aktuellen Mission“
- Akt-Vorschau im Nebel: „So schaltest du Akt N frei“ mit ✓/🔒, steht jetzt gleich unter dem Text, z. B. „8 ★ gesammelt – du hast 5 (es fehlen 3)“ und der Tipp, Missionen für mehr Sterne erneut zu spielen.
- 🌍 räumt das Missionsfenster weg (Handy: einklappen), damit die ganze Welt frei liegt.

### Bugs
- Keine gemeldet. Selbst gefunden und behoben: Am Handy traf ein Tipp auf das Akt-Schild manchmal eine Station darunter – das Schild liegt oben und hat jetzt Vorrang.

### Getestet
- Alle 287 Tests grün (`node tests/lauf.js`), davon 1 neuer: Akt 1 geschafft mit 5 ★ → Akt 2 zu, mit 8 bzw. 15 ★ → offen, die zweite Mission erst nach der ersten, Sterne je Akt 15/15. Gegenprobe mit der alten Logik: rot.
- Browser (Playwright) auf Desktop und iPhone 13 mit einem Test-Akt-2 (nur im Test eingespielt): A) Akt 1 mit 15 ★ → Mission 6 ist die aktuelle, beide Akt-Überblicke stimmen, Bedingung für Akt 3 sichtbar; B) 5 ★ → Akt 2 im Nebel, „es fehlen 3“; C) echte Daten, Akt 1 mit 3/5 und ★ 6/15. Keine Seitenfehler. Bilder angesehen.
- Die Werte 8 ★ und 20 ★ sind ein Vorschlag (im Konzept notiert) und jederzeit änderbar.

## 0.7.58 — 14.12.2026
Weltkarte: Ein Tipp auf einen verschlossenen Akt zeigt, was dich dort erwartet. Schiebst du die Karte, macht das Missionsfenster Platz.

### Hinzugefügt
- Akt-Vorschau: Tippe auf das 🔒-Schild eines Akts im Nebel (oder in seinen Nebel), dann zeigt das Fenster seine Geschichte, „Das erwartet dich“ und die Landschaften. Bei Akt 2 „Hrafnkels Rache“ mit echten Spielbildern: der Frost erobert (eingefrorenes Haus), Köhlerei & Stahl, Handelsposten & Söldner, Speerträger, Berserker, größere Karten, 7 Missionen.
- Darunter steht, wie du den Akt freischaltest (z. B. „schaffe Akt 1 · Heerfahrt Espenhain (3/5 Missionen)“). „‹ Zurück zu Mission …“ bringt dich zurück.
- Ziehst oder zoomst du die Karte, gleitet das Missionsfenster am Desktop und iPad rechts hinaus, am Handy klappt es ein. Ein Tipp auf eine Station oder 📍 holt es zurück. Liegt die Station dann unter dem Fenster, schiebt die Karte sie sanft ins Bild.

### Bugs
- Keine gemeldet. Selbst gefunden und behoben:
  - In v0.7.57 verschwand die Fußzeile (Freies Spiel, Version), sobald man eine andere Mission wählte.
  - Am Handy klappte die Akt-Vorschau sofort wieder zu (der Tipp auf die Karte wurde vom Browser als zweiter Klick auf den Fensterkopf gewertet).

### Getestet
- Alle 286 Tests grün (`node tests/lauf.js`), davon 1 neuer: Jeder Akt im Nebel hat eine Vorschau, Ortsnamen haben eine feste Lage.
- Browser (Playwright) auf Desktop, iPad quer, iPhone 13 und iPhone SE: Tipp auf das Schild von Akt 2 zeigt die Vorschau mit 5 Bildern und dem Freischalt-Hinweis; „Zurück“ zeigt wieder Mission 4; Ziehen lässt das Fenster verschwinden (Desktop/iPad) bzw. einklappen (Handy); Tipp auf Station 4 holt es zurück; Fußzeile bleibt; keine Seitenfehler. Bilder der Vorschau angesehen (Gebäude zuerst zu klein, vergrößert).
- Ziehen auf Touch-Geräten im Test über nachgestellte Zeiger-Ereignisse. Auf echten Geräten noch nicht ausprobiert.

## 0.7.57 — 14.12.2026
Die Kampagne ist jetzt eine große Weltkarte: Deine Missionen sind Stationen auf einer Reise durch den Norden. Zoomst du heraus, siehst du alle 5 Akte der Saga.

### Hinzugefügt
- Weltkarte statt Missionsreihe: eine gezeichnete Isometrie-Welt im Stil des Spiels (Wald, Fels, Schnee, Glut, Fjorde, Gebirge, Meer und ferne Inseln). Ziehen und Zoomen mit Maus, Mausrad oder zwei Fingern, dazu Knöpfe für + / − / 🌍 ganze Welt / 📍 zur gewählten Mission.
- Missionen als Schilde mit Nummer und Sternen, verbunden durch einen gestrichelten Weg. Geschafft = goldener Rand mit ✓, die aktuelle Mission leuchtet, gesperrte zeigen ein 🔒. Ein Tipp auf eine Station zeigt ihre Einsatzbesprechung.
- 5 Akte: 1 Heerfahrt Espenhain, 2 Hrafnkels Rache, 3 Die Grauklamm, 4 Der Ewige Winter, 5 Muspels Herz. Künftige Akte liegen im Nebel, nur ihr Name ist sichtbar. Ein Weg führt aus Akt 1 in den Nebel weiter.
- Beim Öffnen zeigt die Karte den ganzen aktuellen Akt. Sie zentriert nur im freien Teil, also nie unter dem Missionsfenster, der Kopfzeile oder den Knöpfen.
- Missionsfenster: am Desktop und iPad rechts neben der Karte, am Handy unten und einklappbar (Titel und Start-Knopf bleiben immer sichtbar).
- Fällt die Karte aus (z. B. in einem alten Browser), erscheint wie bisher die Missionsreihe.
- Gebirge nach deiner Rückmeldung neu gezeichnet: weiche Flanken im Stil der Spielfelsen, steiniger Boden ohne Bäume darin, gestaffelte Ketten mit Bodenschatten.

### Bugs
- Keine gemeldet. Selbst gefunden und behoben: Ortsnamen lagen zufällig verteilt („Frostpass“ stand am Gluttal); sie haben jetzt eine feste Lage.

### Getestet
- Alle 285 Tests grün (`node tests/lauf.js`), davon 4 neue zur Weltkarte: jede Mission hat eine Station in ihrem Akt; neuer Spieler (Akt 1 offen, Akte 2–5 im Nebel); Stand nach 3 Missionen; ein neuer Akt öffnet sich erst, wenn der vorige geschafft ist. Gegenprobe mit leerer Logik: rot.
- Browser (Playwright) auf Desktop, iPad quer, iPhone 13 und iPhone SE: alle Stationen frei sichtbar; ein Tipp auf eine gesperrte Station ändert nichts, auf eine offene wählt er sie; ganze Welt mit allen 5 Akten; Mission starten führt in die Mission; keine Seitenfehler. Rückfall ohne Weltkarte geprüft.
- Pinch-Zoom nur in Chromium geprüft (in WebKit lässt er sich nicht automatisch testen). Auf echten Geräten noch nicht ausprobiert.
- Grafik der Weltkarte von einem Hilfs-Agenten (Sonnet). Von mir geprüft und um den freien Ausschnitt und die festen Ortsnamen ergänzt.

## 0.7.56 — 14.12.2026
Heerfahrt 2, erste Grundlage: der Frost erobert Gebiete. Deine Gebäude dort frieren ein und tauen auf, wenn du das Gebiet zurückholst.

### Hinzugefügt
- Frost-Vormarsch (nur wenn eine Mission ihn einschaltet, `ki.frost.besetzen`; Heerfahrt 1 bleibt unverändert): In festen Abständen zieht ein Trupp Frostkriecher aus dem Frostland in ein angrenzendes Gebiet. Vorher kommt eine Warnung mit Countdown („🧊 Frost-Vormarsch in X s → …“). Das Langhaus-Gebiet ist nie Ziel.
- Schafft der Trupp die Eroberung, wird das Gebiet **Frostland**: Die Eroberer bleiben dort als Frost-Wächter. Auf der Karte ist es verschneit und trägt das Abzeichen „❄️ Frostland“.
- Eingefrorene Gebäude: Liegen deine Gebäude im eroberten Gebiet, frieren sie ein. Sie bringen keine Arbeit, keine Wohnplätze und kein Lager, und Arbeiter lassen sich nicht zuteilen. Sie werden vereist gezeichnet, mit Raureif, Schneehaube und Eiszapfen. Das Gebäude-Fenster erklärt, was zu tun ist.
- Zurückerobern: Besiegst du die Frost-Wächter und eroberst das Gebiet, taut alles auf („🔥 … zurückerobert – Gebäude tauen auf“).
- Vorab gezeichnet für die nächsten Etappen, noch nicht im Spiel: Köhlerei und Handelsposten (Stufe 1–3), Speerträger und Berserker, Ausrüstung Stufe 3 (Stahl), Symbole für Kohle und Stahl.

### Bugs
- Keine gemeldet. Selbst gefunden und behoben: In Mission 5 (Gluttal) fand der Vormarsch keinen Weg, weil Felsen das Frostland teilen. Der Aufbruchspunkt wird jetzt vom Ziel aus gesucht, damit der Trupp immer über Frostland hinkommt.

### Getestet
- Alle 281 Tests grün (`node tests/lauf.js`), davon 5 neue: Vormarsch besetzt und hinterlässt Wächter; dein Gebiet friert ein (Wohnplätze sinken, keine Arbeiter) und taut beim Zurückerobern auf; Langhaus-Gebiet nie Ziel; Gluttal-Karte mit geteiltem Frostland; ohne Einschalten kein Vormarsch. Gegenprobe mit dem alten Code: rot.
- Browser (Playwright), Mission 5 mit eingeschaltetem Vormarsch, auf Desktop, iPad quer und iPhone SE: Warnung, Countdown, Vormarsch, „Glutweide ist Frostland – 2 Gebäude eingefroren“ und das Eis-Fenster laufen durch. Im Bild verschneites Gebiet mit vereisten Gebäuden. Keine Seitenfehler.
- Grafik von einem Hilfs-Agenten (Sonnet), von mir im Spiel und in seinen Vorschaubildern geprüft.

## 0.7.55 — 14.12.2026
Ruhm in der Rohstoffleiste – mit laufendem Zuwachs aus deinen Ruhm-Gebieten.

### Hinzugefügt
- Rohstoffleiste (in Missionen): Kästchen „⭐ 106“ rechts neben den Bürgern, golden; darunter der laufende Zuwachs aus eigenen Ruhm-Gebieten (z. B. Ahnenfeuer „+1/min“), sonst „±0/min“. Der Tooltip erklärt, woher der Ruhm kommt. Am Handy kompakt („106 +1“); das Kästchen zählt für die Kompakt-Schwelle mit.
- Ruhm je Minute wird an einer Stelle berechnet (mission.js ruhmProMinute) – Leiste und Mission nutzen dieselbe Zahl.

### Bugs
- Keine.

### Getestet
- Alle 276 Tests grün (`node tests/lauf.js`), davon 1 neuer (Mission 5: ohne Ruhm-Gebiet 0, mit Ahnenfeuer +1/min, die Mission zahlt in 60 s genau +1). Gegenprobe: rot. Der bisherige Test „Hain der Ahnen bringt Ruhm je Minute“ bleibt grün.
- Browser (Playwright), Mission 5 ohne und mit Ahnenfeuer: Desktop, iPad quer, iPhone 13 (kompakt) – „⭐ 0 ±0/min“ bzw. „⭐ 106 +1/min“, im Bild; Stern zunächst weiß – golden gefärbt; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt.

## 0.7.54 — 14.12.2026
Fortschritt der Missionsziele als Balken – beim Siegel: Ruhm, Eisen und Stein.

### Hinzugefügt
- Ziele-Fenster: Unter einem offenen Ziel steht je Bedingung ein Balken mit „ist/soll“, grün mit ✓, sobald erreicht. Mission 5 (Siegel): ⭐ Ruhm 89/100, Eisen 18/20, Stein 40/40 ✓. Darunter, was noch fehlt (z. B. „➜ Erobere zuerst ein Gebiet direkt am Siegel“) bzw. „✨ Bereit! Tippe auf das Siegel-Gebiet und öffne es.“
- Zugeklappt: Der Ruhm steht im Verhältnis zum Ziel („⭐ 89/100“), darunter ein dünner Fortschrittsbalken – immer im Blick.
- Auch andere Zähl-Ziele bekommen einen Balken: „8 Bürger“ (Mission 1), „10 Bronze“ (Mission 2).

### Bugs
- Keine.

### Getestet
- Alle 275 Tests grün (`node tests/lauf.js`), davon 2 neue (Siegel: Teile ist/soll, Grund „Erobere zuerst …“ bzw. „Zu wenig Ruhm“, bereit erst wenn alles erfüllt; Bürger- und Lager-Ziele). Gegenprobe: rot.
- Browser (Playwright), Mission 5 mit 89 Ruhm/18 Eisen/98 Stein und mit allem erfüllt: Desktop, iPad quer, iPhone 13 – Balken und Hinweise stimmen, nichts ragt hinaus, zugeklappt „⭐ 89/100“ mit Balken 89 %; ein „null“ im Entwurf entdeckt und behoben; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt.

## 0.7.53 — 14.12.2026
Felder mit echtem Kreislauf: säen, düngen, wachsen, reif – gemäht wird nur, wo wirklich Korn steht. Bei dir und beim Rabenclan.

### Hinzugefügt
- Getreidefelder: Jede Feldkachel hat eine Phase – leer (Stoppeln) → gesät → gedüngt → wächst (ca. 45 s) → reif. Die Bauern arbeiten immer an der Kachel, die dran ist: Reifes wird gemäht (Garbe zum Hof), leere Beete werden besät, besäte gedüngt; wächst gerade alles, warten sie am Hof. Zwei Bauern nehmen nie dieselbe Kachel.
- Neue Arbeitshaltungen: Säen (Saatbeutel, Körner fliegen im Bogen) und Düngen (Eimer, Dung wird gestreut) – auch für Raben-Bauern.
- Feld-Grafik je Phase (gepflügt mit Stoppeln, Saatkörner, dunkle gedüngte Erde, wachsende Halme, goldene Ähren), beim Rabenclan im dürren, verbrannten Stil.
- Der Feldzustand wird mit dem Spielstand gespeichert. Ein Viehhof ohne Tiere mäht nicht mehr ins Leere, sondern wartet am Hof.

### Bugs
- Bauern mähten an zufälligen Stellen, auch wo nichts stand; die Felder reiften nach einer festen Uhr, unabhängig von der Arbeit – behoben.

### Getestet
- Alle 273 Tests grün (`node tests/lauf.js`), davon 2 neue (150 s Getreidefarm: säen, düngen und mähen kommen vor, NIE gemäht ohne reifes Korn, mindestens eine Kachel durchläuft leer → gesät → gedüngt → wächst → reif; Speichern/Laden behält die Phasen, mit 1 Arbeiter nur jede zweite Kachel). Gegenprobe: rot.
- Browser (Playwright), Mission 5: deine Getreidefarm (Desktop, iPad quer) und ein Raben-Hof (Desktop) je 40–50 s beobachtet – säen, düngen, mähen gesehen, 0-mal gemäht ohne reifes Korn; keine Seitenfehler. Raben-Felder im Bild nicht gesehen (Gebiet im Test noch im Nebel), nur über die Logik und die Grafik-Vorschau.
- Feld-Grafik und Haltungen von einem Hilfs-Agenten (Sonnet) gezeichnet, Vorschau von mir angesehen; Logik und Einbau von mir.

## 0.7.52 — 14.12.2026
Truppenleiste zeigt die Ausrüstung: Bronze- oder Eisen-Abzeichen je Soldat.

### Hinzugefügt
- Truppenleiste: Hat eine Truppenart Ausrüstung aus der Schmiede, trägt jedes ihrer Kästchen links oben ein kleines Abzeichen – Bronzebarren bzw. Eisenbarren (dasselbe Symbol wie in der Rohstoffleiste). Der Tooltip nennt es mit, z. B. „Axtkrieger (Bronze) – 70/75 LP“.

### Bugs
- Keine.

### Getestet
- Alle 271 Tests grün (`node tests/lauf.js`), davon 1 neuer (ohne Schmiede keine Ausrüstung; Jarl Eisen, Axtkrieger Bronze, Bogenschützen nichts). Gegenprobe: rot.
- Browser (Playwright), Mission 5 mit Jarl (Eisen), 2 Axtkriegern (Bronze), 1 Bogenschützen: Desktop, iPad quer, iPhone 13 – Abzeichen richtig zugeordnet, keins abgeschnitten (erst ragte es oben aus der Leiste – nachgebessert), Bogenschütze ohne Abzeichen; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt.

## 0.7.51 — 14.12.2026
Rückfrage, wenn der Weg nur durch fremdes Land führt: durchziehen, zuerst angreifen oder abbrechen.

### Hinzugefügt
- Marschbefehl (Ort oder Gebiet antippen): Gibt es für deine Truppen keinen Weg über dein eigenes Land, fragt das Spiel nach – „🧭 Kein Weg über dein Land. Der Weg nach ‹Ziel› führt durch: …“ mit jedem fremden Gebiet auf dem Weg (Rabenclan/neutral, Anzahl Verteidiger bzw. frei).
- Knöpfe: „⚔️ Durchziehen“ (unterwegs wird gekämpft, wo Verteidiger stehen; ohne Verteidiger „🚶 Durchziehen“), „🎯 Zuerst ‹Gebiet› angreifen“ (das erste Gebiet mit Verteidigern auf dem Weg) und „Abbrechen“. Antippen neben das Fenster = abbrechen.
- Ziele im eigenen Land oder Angriffe auf eine Einheit: wie bisher ohne Rückfrage.

### Bugs
- Keine.

### Getestet
- Alle 270 Tests grün (`node tests/lauf.js`), davon 1 neuer (Mission 5: Aschenküste → Flammenhang nennt die Schwarzwacht als Rabenland mit Verteidigern, nicht Start/Ziel; Gebiets-Angriff auf die Schwarzwacht selbst ohne Nachfrage; eigener Weg → keine Rückfrage). Gegenprobe: rot.
- Browser (Playwright), Mission 5, Armee-Knopf + Antippen des Flammenhangs: Desktop, iPad quer, iPhone 13 – Fenster nennt „Rabenmoor – neutral, frei“ und „Schwarzwacht – Rabenclan, 6 Verteidiger“; Durchziehen → Marschbefehl, Zuerst angreifen → Angriff auf die Schwarzwacht, Abbrechen → kein Befehl; Ziel im eigenen Gebiet → keine Rückfrage; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt.

## 0.7.50 — 14.12.2026
Deine Truppen marschieren über dein eigenes Land; Verteidiger laufen dir nicht über die Grenze nach.

### Hinzugefügt
- Marschweg deiner Armee: zuerst NUR über dein eigenes Land (plus das Gebiet, in dem sie steht, und das Ziel); erst wenn es so keinen Weg gibt, auch über leere neutrale Gebiete, dann wie bisher. Die Wegsuche darf dafür längere Umwege prüfen.
- Verteidiger (Wächter, Lager-Besatzungen – auch beim Rabenclan) verlassen ihr Gebiet nicht mehr: Steht ihr Gegner schon jenseits der Grenze, gehen sie an die Grenze ihm gegenüber und bleiben dort stehen; wer direkt an der Grenze in Reichweite ist, wird weiter angegriffen. Frost-Überfälle und Raben-Feldzüge greifen weiterhin an.

### Bugs
- Mission 5: Truppen liefen auf dem Weg zu deinem Gebiet durch fremde Gebiete (z. B. Aschenwald → Erzschlund quer durch die neutrale Glutweide) – behoben.
- Verteidiger liefen dir beim Rückzug bis in dein Land nach (z. B. Frostgrat → Flammenhang) – behoben.

### Getestet
- Alle 269 Tests grün (`node tests/lauf.js`), davon 2 neue (Mission 5: Aschenwald → Erzschlund nur über eigenes Land; Frostgrat-Verteidiger bleiben beim Rückzug in ihrem Gebiet). Gegenprobe mit altem Code: rot (Weg durch die Glutweide; Verteidiger 33 Takte in deinem Land).
- Geprüft, dass es Fälle ohne eigenen Weg gibt (z. B. Aschenküste → Flammenhang geht nur über die Schwarzwacht) – dort wird wie bisher der nächstbeste Weg genommen.
- Browser (Playwright), Mission 5, Rückzug vom Frostgrat: Desktop und iPad quer – kein Verteidiger verlässt sein Gebiet, sie stehen an der Grenze; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt.

## 0.7.49 — 14.12.2026
Gegner verteilen sich auf deine Einheiten; ruhiger Streifen hinter der Statusleiste am Tablet.

### Hinzugefügt
- Zielwahl der Gegner (Monster, Frost, Rabenclan): Wer schon angegriffen wird, zählt für den nächsten Angreifer derselben Seite als weiter weg (+2 Felder je Mitangreifer) – so nimmt sich jedes Monster einen eigenen Gegner, statt dass alle auf einen deiner Soldaten gehen. Das bisherige Ziel wird leicht bevorzugt (kein Hin- und Herspringen). Deine eigenen Einheiten wählen wie bisher.
- Tablet/Handy als App: Hinter der Statusleiste (Uhrzeit, Akku) liegt ein dunkler Streifen. iPadOS zeichnet dort den Inhalt weich – statt verschwommener Karte steht dort jetzt ein ruhiger Hintergrund. Ohne Statusleiste (Browser, PC) unsichtbar.

### Bugs
- Alle Monster eines Lagers bzw. Überfalls stürzten sich auf denselben Soldaten – behoben.

### Getestet
- Alle 267 Tests grün (`node tests/lauf.js`), davon 1 neuer (3 Frostkriecher → 3 verschiedene Krieger; mit alter Zielwahl gingen 2 auf denselben: rot).
- Folge der Verteilung: Kleine Frost-Überfälle (2 Frostkriecher) werden vom Aufgebot deiner Siedler jetzt meist ganz abgewehrt (Simulation Espenhain, 10 min: 6 von 6 statt 2 von 3). Ein Frost-Test erwartete „mindestens 2-mal geplündert“ – angepasst auf „mindestens 2 Überfälle auf dich (geplündert oder abgewehrt)“; alle anderen Frost-Prüfungen unverändert und grün.
- Browser (Playwright): Statusleisten-Streifen bei nachgestellter Statusleiste (24 px) auf iPad quer und iPhone 13 – Titel und Leiste beginnen darunter, keine Überlappung; ohne Statusleiste unsichtbar (Desktop); keine Seitenfehler. Den echten iPadOS-Weichzeichner konnte ich nicht nachstellen.
- Ohne Hilfs-Agenten umgesetzt.

## 0.7.48 — 14.12.2026
Sobald eine Mine fördert, stehen ihre Erze sofort oben in der Leiste.

### Hinzugefügt
- Rohstoffleiste: Ein Rohstoff erscheint, sobald er gefördert wird (Zuwachs > 0) – nicht erst, wenn das erste ganze Stück im Lager liegt. Beispiel: Mine im Erzschlund – Kupfererz, Zinnerz und Eisenerz stehen gleich oben („0/100 +2/min“), sobald die Arbeiter abbauen. Ohne Förderung und mit leerem Lager verschwindet ein Erz wieder.

### Bugs
- Neue Erze tauchten erst nach dem ersten ganzen Stück im Lager auf (bei +2,4/min erst nach ca. 25 s) – behoben.

### Getestet
- Alle 266 Tests grün (`node tests/lauf.js`), davon 1 neuer (Mission 5, Mine im Erzschlund mit 2 Arbeitern, Lager 0: alle 3 Erze stehen in der Leiste; ohne Mine kein Eisenerz; nichts doppelt). Gegenprobe: rot.
- Browser (Playwright), Mission 5, Mine im eroberten Erzschlund: Desktop, iPad quer, iPhone 13 – nach 1,5 s alle 3 Erze oben (Lager noch 0,06); keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt (eine Stelle).

## 0.7.47 — 14.12.2026
Truppenleiste unten: jeder Soldat mit Lebensbalken – wer angegriffen wird, ist markiert; der Jarl steht vorne.

### Hinzugefügt
- Truppenleiste: unten rechts neben 1×/2×/4× (am Handy über der Armee-Zeile) je Soldat ein Kästchen mit Bild und Lebensbalken (grün → gelb → rot). Rot umrandet/blinkend = wird gerade getroffen, ⚔ = im Kampf.
- Feste Reihenfolge: Jarl zuerst (goldener Rand), dann Axtkrieger, dann Bogenschützen – nichts springt. Ist der Jarl gefallen, steht er grau mit Rückkehr-Countdown vorne.
- Antippen eines Soldaten: wählt genau ihn aus (Befehle wie beim Tipp auf der Karte) und fährt die Kamera zu ihm. Viele Soldaten: Leiste waagrecht wischen.

### Bugs
- Keine.

### Getestet
- Alle 265 Tests grün (`node tests/lauf.js`), davon 1 neuer (Reihenfolge Jarl → Axtkrieger → Bogenschützen, LP-Anteil, getroffen/im Kampf, Reihenfolge stabil, gefallener Jarl mit Rückkehr). Gegenprobe: rot.
- Browser (Playwright), Mission 4 mit 7 Einheiten im Kampf gegen Frostkriecher: Desktop, iPad quer, iPhone 13, iPhone SE – Leiste im Bild, überlappt weder Tempo noch Armee-Knopf noch Zoom (auch nicht mit Befehlsleiste), Markierungen und Lebensbalken stimmen, Antippen wählt genau den Soldaten; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt.

## 0.7.46 — 14.12.2026
Neben den Kosten steht, wie lange es noch dauert, bis die fehlenden Rohstoffe da sind.

### Hinzugefügt
- Wartezeit bei fehlenden Rohstoffen: neben den Kosten steht „⏳ in ca. 7 s“ (bzw. „2 min 10 s“) – überall, wo etwas fehlt: Bauen, Ausbau, Ausbilden, Schmieden, Besetzen. Gerechnet aus dem aktuellen Zuwachs und der genauen Restmenge; zählt laufend herunter, ohne dass das Fenster flackert. Fehlen mehrere Rohstoffe, zählt der langsamste.
- Wächst ein fehlender Rohstoff gerade nicht nach (kein Zuwachs oder Verbrauch), steht dort „⏳ Stein wächst gerade nicht nach“; reicht das Lager nicht für die Menge: „⏳ Lager zu klein für …“.

### Bugs
- Keine.

### Getestet
- Alle 264 Tests grün (`node tests/lauf.js`), davon 1 neuer (Wartezeit: wie auf dem Bild 1 Stein bei +9,6/min → 7 s; genaue Restmenge 0,76 → 5 s; längste zählt; kein Zuwachs; Lager zu klein; Nahrung unbegrenzt). Gegenprobe: rot.
- Browser (Playwright), Mission 5, Holzfällerhütte Aschenwald (Ausbau, Stein fehlt): Desktop, iPad quer, iPhone 13 – Anzeige zählt herunter (11 s → … → 1 s) und verschwindet genau, wenn der Stein da ist; ohne Steinbruch „Stein wächst gerade nicht nach“; Fenster wird dabei nicht neu aufgebaut; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt (eine Stelle in Wirtschaft und Anzeige).

## 0.7.45 — 14.12.2026
Ein Erzähler liest die Missionsszenen vor – vor jeder Mission und im Abschluss nach dem Sieg.

### Hinzugefügt
- Erzählerstimme (tiefe deutsche Erzählerstimme „C“): liest alle Filmszenen vor der Mission (18 Szenen) und den Abschluss-Text nach einem Sieg (5 Missionen) – zusammen gut 3 Minuten, 1,7 MB (MP3).
- Die Szene bleibt stehen, bis der Erzähler fertig ist; Weiterklicken/Überspringen beendet die Stimme sofort. Während er spricht, wird die Musik leiser.
- Ton-Fenster: eigener Regler „📜 Erzähler“ (Standard 90 %); „Stumm“ gilt auch für ihn. Bestehende Ton-Einstellungen bleiben erhalten.
- Ändert sich später ein Szenentext, bleibt diese Szene still, statt etwas Falsches vorzulesen (Aufnahme gilt nur bei genau gleichem Text).
- Erzeugt lokal auf dem PC (KI-Sprachmodell Chatterbox, MIT-Lizenz; Stimmklang nach einer gemeinfreien LibriVox-Aufnahme von Wilhelm Buschs „Bildergeschichten“) – kein Text ging an einen fremden Dienst. Werkzeug zum Neu-Erzeugen: `werkzeuge/stimme/erzaehler.py` (jeder Satz wird per Spracherkennung gegengehört).

### Bugs
- Keine.

### Getestet
- Alle 263 Tests grün (`node tests/lauf.js`), davon 4 neue (Zuordnung Aufnahme ↔ Szene nur bei gleichem Text, Abschluss, Szenendauer mit Stimme, gespeicherter Erzähler-Regler). Gegenprobe: rot.
- Aufnahmen per Spracherkennung (Whisper, lokal) geprüft: 46 Sätze, im Schnitt 95 % der Wörter richtig erkannt, keiner unter 80 % (ein zu kurzer Satz in Mission 4 wurde neu erzeugt).
- Browser (Playwright): Chromium – Mission 1 und 4 werden alle Szenen vorgelesen, jede Szene wartet auf die Stimme (z. B. 7,47 s Aufnahme → Szenenwechsel nach 8,1 s), Musik dabei auf 40 %, Überspringen stoppt; Mission 5 Abschluss nach Sieg vorgelesen. iPad quer und iPhone 13 (Test-WebKit ohne Ton): Film läuft normal, keine Fehler. Am echten iPad/iPhone mit Ton nicht geprüft.
- Aufnahmen und Prüfung von mir, Einbau ins Spiel von einem Hilfs-Agenten (Sonnet), von mir durchgesehen und nachgeprüft.

## 0.7.44 — 14.12.2026
Bau-Menü erkennt Stein-Plätze besser: Felsen neben dem Bauplatz zählen richtig, und seltene Plätze kommen zuerst.

### Hinzugefügt
- Steinbruch/Mine: Brocken zählen bis 2 Felder Abstand voll und erst bis 6 Felder abnehmend (vorher voll nur bei 1 Feld, Schluss bei 5) – Felsen, die sichtbar neben dem Bauplatz liegen, bringen jetzt den Standort-Bonus.
- Bau-Menü: Bei gleichem Bonus kommt zuerst, was im Gebiet nur an wenigen Plätzen so gut geht (z. B. Stein nur an 2 Plätzen, Holz im Wald überall) – so landet der Steinbruch dort, wo die Felsen sind.

### Bugs
- Mission 5, Aschenwald Bauplatz 2: 4 Steinbrocken 3,6–5 Felder daneben, trotzdem kein Bonus für den Steinbruch und Holzfällerhütte zuerst im Menü – jetzt Steinbruch +20 % und ganz oben.

### Getestet
- Alle 259 Tests grün (`node tests/lauf.js`), davon 2 neue (Aschenwald Platz 2: Steinbruch +20 %, seltener als Holz, im Bau-Menü zuerst; Sortierung „gleicher Bonus → seltener zuerst, Bonus geht vor“). Gegenprobe mit altem Code: rot.
- Auswirkung auf allen Karten nachgerechnet: einige Plätze mehr mit Stein-/Erz-Bonus (z. B. Espenhain Steinbruch vorher 5/1/9 → nachher 2/1/12 Plätze mit 0/+10/+20 %), weiterhin Plätze ohne Bonus.
- Browser (Playwright), Mission 5, Aschenwald Bauplatz 2: Desktop, iPad quer, iPhone 13 – Reihenfolge Steinbruch (+20 %), Jagdhütte, Holzfällerhütte, Getreidefarm; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt (eine Stelle in Standort-Logik und Menü).

## 0.7.43 — 13.12.2026
Jarl Hrafnkel stirbt nicht mehr – er flieht in die Berge (Mission 3 und 5), passend zur Geschichte.

### Hinzugefügt
- Jarl Hrafnkel flieht, statt zu fallen: Bei 0 Lebenspunkten bricht er den Kampf ab, ruft „Das ist nicht das Ende, Glutträger!“ und rennt weg von den Angreifern Richtung Kartenrand/Berge. Während der Flucht ist er unverwundbar, kein Ziel mehr (Krieger, Türme, Frost), ohne Lebensbalken, hält keine Eroberung auf und löst kein Aufgebot aus. Nach dem Ankommen bzw. spätestens 12 s ist er verschwunden. Gilt in Mission 3 und Mission 5.
- Mission 3: Ziel heißt jetzt „Schlage Jarl Hrafnkel in die Flucht“; die Flucht erfüllt es und gibt +25 Ruhm („Jarl Hrafnkel vertrieben“, auch so in der Ruhm-Liste).

### Bugs
- Hrafnkel starb in Mission 3, obwohl die Geschichte danach erzählt, dass er in die Berge entkommt und in Mission 5 in der Schwarzwacht wartet – behoben.

### Getestet
- Alle 257 Tests grün (`node tests/lauf.js`), davon 4 neue (tests/flucht.test.js: Mission 3 und 5 – kein „tot“, einmal „geflohen“, unverwundbar, verschwindet, Ziel/Ruhm genau einmal; andere Rabenkrieger sterben normal; Speichern/Laden mitten in der Flucht). Gegenprobe mit altem Code: rot.
- Browser (Playwright), Mission 3: Desktop Chromium und iPad quer (WebKit) – Meldungen „🏔️ Jarl Hrafnkel flieht in die Berge! …“, „+25 Ruhm – Jarl Hrafnkel vertrieben“, „Ziel erfüllt: Schlage Jarl Hrafnkel in die Flucht“; im echten Spieltempo (1×) läuft er gleichmäßig ca. 2 Felder/s davon und verschwindet; keine Seitenfehler. Mission 5 nur per Logiktest geprüft.
- Flucht-Logik und Tests von einem Hilfs-Agenten (Sonnet) gebaut, von mir geprüft; von mir ergänzt: Emoji (🐦‍⬛ zerfiel auf älteren Geräten) und Zieltext.

## 0.7.42 — 13.12.2026
Mine/Schmelze: Bild und Erzname stehen sauber nebeneinander, „noch …“ klein darunter.

### Hinzugefügt
- In den −/+-Zeilen von Mine („Abbau verteilen“) und Schmelze („🔥 Schmelzen“, ab Stufe 2): Bild fest links, daneben der Name, darunter klein der Vorrat („noch 162“).

### Bugs
- Am iPad stand das Erz-Bild allein über dem Namen, „Kupfererz“ brach mitten im Wort um („Kupferer|z“) und „noch 162“ rutschte unter das Bild – die Namensspalte war zu schmal (ca. 85 px). Abstände, rechte Spalte (70 → 62 px) und Zahl zwischen −/+ etwas schmaler, Knöpfe gleich groß; Wörter brechen nicht mehr mitten drin um.

### Getestet
- Alle 253 Tests grün (`node tests/lauf.js`).
- Browser (Playwright), Mission 2 mit Mine (Kupfer erschöpft, Zinn) und Schmelze Stufe 2 (Bronze, Eisen): Desktop, iPad quer, iPhone 13, iPhone SE – Bild jeweils links vom Namen, jeder Name einzeilig, „noch 139“ einzeilig, −/+ weiter exakt untereinander, nichts ragt hinaus; Ausschnitte iPad und iPhone SE angesehen; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt (eine Stelle).

## 0.7.41 — 13.12.2026
Mine/Schmelze: −/+ stehen in allen Zeilen genau untereinander; „erschöpft“ steht rechts.

### Hinzugefügt
- Mine, „Abbau verteilen“: „erschöpft“ steht jetzt in der rechten Spalte (dort, wo sonst „+7,2/min“ steht), nicht mehr hinter dem Erznamen.

### Bugs
- Die −/+-Knöpfe der Zeilen standen versetzt (bis zu 58 px), weil die rechte Spalte je Zeile verschieden breit war – jetzt feste Breite, gilt auch für die Schmelze-Verteilung.

### Getestet
- Alle 253 Tests grün (`node tests/lauf.js`).
- Browser (Playwright), Mission 2 mit Mine (Kupfer erschöpft, Zinn 2 Arbeiter): Desktop, iPad quer, iPhone 13, iPhone SE – vorher − um 58 px versetzt, nachher − und + in beiden Zeilen auf exakt derselben Position; nichts ragt hinaus; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt (eine Stelle).

## 0.7.40 — 13.12.2026
Rohstoffleiste: Zusammengehöriges steht als Gruppe beieinander (Kupfer + Zinn → Bronze, Eisenerz → Eisen).

### Hinzugefügt
- Rohstoffe, die zusammengehören, bilden in der Leiste eine Gruppe mit goldenem Rand: Zutaten zuerst, dann das Ergebnis, dazwischen kleine Plaketten „+“ und „→“ (`[Kupfererz] + [Zinnerz] → [Bronze]`, `[Eisenerz] → [Eisen]`). Die Gruppen ergeben sich aus den Schmelz-Rezepten in den Daten – ein neues Rezept wird von selbst gruppiert.
- Eine Gruppe erscheint, sobald mindestens zwei ihrer Rohstoffe sichtbar sind (z. B. Kupfer + Zinn auch schon vor dem ersten Bronzebarren).
- Funktioniert in der normalen Leiste (iPad/PC) und in der kompakten Leiste am Handy (Gruppe nimmt dort so viele Rasterplätze ein, wie sie Kästchen hat; Lücken werden aufgefüllt).

### Bugs
- Keine.

### Getestet
- Alle 253 Tests grün (`node tests/lauf.js`), davon 1 neuer (Gruppen wie auf dem Bild; durcheinander im Lager → trotzdem zusammen, Zutaten vor Ergebnis; nur Erze ohne Barren; nichts geht verloren oder doppelt). Gegenprobe mit wirkungsloser Gruppierung: rot.
- Browser (Playwright): Desktop, iPad quer, iPhone 13, iPhone SE, iPhone quer – je 2 Gruppen (3 und 2 Kästchen), nichts abgeschnitten, Höhe der Leiste unverändert (Handy weiter 2 Zeilen, quer 1), in 4 s kein Kästchen neu gebaut (kein Flackern), keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt (eine Stelle in Leiste, Stil und Wirtschaft).

## 0.7.39 — 13.12.2026
Handy: kompakte Kopfzeile, sobald es viele verschiedene Rohstoffe gibt.

### Hinzugefügt
- Kompakte Rohstoffleiste am Handy (schmal, oder quer mit wenig Höhe) ab 7 Kästchen (Rohstoffe + Bürger): kleinere Kästchen im Raster über die ganze Breite, nur Menge und Zuwachs (ohne „/100“ und „/min“; ein volles Lager bleibt rot, die volle Angabe steht im Tooltip). Bürger-Kästchen: Bürger und freie Bürger (sonst die Wohnplätze) – die Krieger stehen auf „Armee (n)“.
- Im Kompaktmodus ist auch der Titelblock schlanker (kleinere Schrift, Missionsname einzeilig).
- Bei wenigen Rohstoffen (z. B. Mission 1) und auf iPad/PC bleibt alles wie bisher.

### Bugs
- Keine.

### Getestet
- Alle 252 Tests grün (`node tests/lauf.js`).
- Browser (Playwright), Mission 4 mit 9 Rohstoffen + 7 Kriegern, Titel + Leiste vorher → nachher: iPhone 13 238 → 124 px (2 Zeilen), iPhone SE (320 px breit) 284 → 124 px, iPhone quer 155 → 84 px (1 Zeile); kein Kästchen abgeschnitten; Mission 1 (4 Kästchen) und iPad/Desktop unverändert; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt (eine Stelle in Leiste und Stil).

## 0.7.38 — 13.12.2026
Gerätewechsel: Jedes Gerät macht dort weiter, wo du zuletzt gespielt hast – auch in einer anderen Mission.

### Hinzugefügt
- „Zuletzt gespielt“ wird im Kampagnen-Stand gemerkt (der ohnehin zwischen den Geräten abgeglichen wird; am Server ändert sich nichts). Startest du eine Mission oder das freie Spiel, gilt sie als zuletzt gespielt; nach dem Ende einer Mission die Kampagnenkarte.
- Öffnet ein Gerät eine Mission (App wieder geöffnet, Neuladen, Zurückkehren zur Seite), in der du zuletzt NICHT warst, springt es dorthin, wo du zuletzt gespielt hast. Gesperrte Missionen werden nie angesprungen; auf der Kampagnenkarte springt nichts.

### Bugs
- Am Handy in Mission 3 aufgehört, am iPad Mission 4 gestartet → das Handy öffnete trotzdem wieder Mission 3 – behoben.

### Getestet
- Alle 252 Tests grün (`node tests/lauf.js`), davon 1 neuer (Handy Mission 3 → iPad Mission 4 → Handy springt zu 4, keine Schleife; nach Missionsende → Kampagne; freies Spiel; nie in gesperrte Missionen; alter Stand ohne „zuletzt“ bleibt). Gegenprobe mit altem Code: rot.
- Zwei Geräte (Playwright/WebKit: iPhone 13 + iPad quer) an einem eigenen Test-Server mit Wegwerf-Konto: Handy startet Mission 3, iPad startet über die Kampagnenkarte Mission 4 → Handy beim Zurückkehren zur Seite UND beim frischen Öffnen von Mission 3: landet in Mission 4. Mit altem Code: bleibt in Mission 3.
- Ohne Hilfs-Agenten umgesetzt (Abgleich-Logik, braucht den Überblick über Konto und Start).

## 0.7.37 — 13.12.2026
Kriegerhalle: selbst wählen, wie viele Krieger wieder Bürger werden.

### Hinzugefügt
- Kriegerhalle, „Zurück zum Bürger“: Je Truppenart (Axtkrieger, Bogenschütze) wählst du mit − und + die Anzahl (1 bis so viele, wie gerade nicht kämpfen) und schickst sie mit „↩ Zurück zum Bürger“ gemeinsam zur Halle. Danach steht die Wahl wieder auf 1. Name und Anzahl („4 da“) stehen in einer eigenen Zeile, damit nichts umbricht.

### Bugs
- Keine.

### Getestet
- Alle 251 Tests grün (`node tests/lauf.js`), davon 1 neuer (3 von 4 Kriegern zurück: 3 verschiedene gehen, einer bleibt; danach 3 Krieger weniger, 3 Siedler mehr, Bevölkerung gleich; 5 gewählt bei 1 freiem → nur 1). Gegenprobe mit altem Code: rot.
- Browser (Playwright): Desktop Chromium, iPad quer, iPhone 13 und iPhone SE (WebKit), Mission 4 mit 4 Axtkriegern und 3 Bogenschützen – + bis 4 (dann gesperrt), − auf 3, „↩ Zurück zum Bürger“: 3 unterwegs, danach 4 → 1 Krieger, 12 → 15 Siedler; nichts ragt aus dem Fenster; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt (kleine Änderung an einer Stelle).

## 0.7.36 — 13.12.2026
Der Schmied hämmert nur noch, wenn er wirklich etwas schmiedet.

### Hinzugefügt
- Schmiede: Ohne laufenden Ausrüstungs-Auftrag steht der Schmied ruhig an der Schmiede (kein Hammer in der Hand, kein Amboss-Klang). Sobald du eine Aufwertung in Auftrag gibst, hämmert er; ist sie fertig, hört er wieder auf.

### Bugs
- Der Schmied hämmerte ununterbrochen, auch wenn gar nichts geschmiedet wurde – behoben.

### Getestet
- Alle 250 Tests grün (`node tests/lauf.js`), davon 1 neuer (Schmiede: ohne Auftrag nie Hämmern/Hammer, mit Auftrag Hämmern, danach wieder Ruhe). Gegenprobe mit altem Code: rot.
- Browser (Playwright): Desktop Chromium, iPad quer und iPhone 13 (WebKit), Mission 4 – ohne Auftrag nur „stehen“ ohne Werkzeug, mit Auftrag „arbeiten“ mit Hammer; keine Seitenfehler.
- Ohne Hilfs-Agenten umgesetzt (kleine Änderung an einer Stelle).

## 0.7.35 — 13.12.2026
Fischer fahren mit dem Boot hinaus; Krieger können wieder Bürger werden.

### Hinzugefügt
- Fischer: Jeder hat seinen eigenen Fangplatz auf offenem Wasser (mind. 2,5 Felder auseinander). Er geht zum Anleger, steigt ins Boot, rudert hinaus, angelt (Schwimmer wippt), fängt einen Fisch (Angel biegt sich, Fisch zappelt, Spritzer), rudert mit dem Fisch im Boot zurück, steigt am Ufer aus und bringt ihn zur Hütte. Ohne offenes Wasser (schmaler Bach) angelt jeder von einer eigenen Uferstelle.
- Kriegerhalle: „↩ Zurück zum Bürger“ je Truppenart – ein Krieger/Bogenschütze, der gerade nicht kämpft, geht zur Halle, legt die Waffen ab und arbeitet wieder als Siedler (zählt weiter zur Bevölkerung; Ausbildungskosten gibt es nicht zurück). Unter „Unterwegs zur Halle“ steht „wird Bürger“, danach die Meldung „… ist wieder Bürger“. Der Jarl bleibt.

### Bugs
- Beide Fischer standen auf derselben Uferkachel übereinander – behoben.

### Getestet
- Alle 249 Tests grün (`node tests/lauf.js`), davon 2 neue (Fischer: eigene Fangplätze, rudern/angeln/fangen im Boot, nie ohne Boot auf dem Wasser; Zurückbilden: Krieger weniger, Siedler mehr, Bevölkerung gleich, kein Gefallener). Gegenprobe Fischer mit altem Code: rot.
- Simulation Mission 4 (Eisfjord, 2 Fischer, 4 min): 28 Fische abgeliefert, kein Schritt ohne Boot auf dem Wasser.
- Zeichnung (Boot, Rudern, Angeln, Fang, Fisch im Boot) als Vorschau angesehen; im Spiel (Desktop) zwei Boote an verschiedenen Fangplätzen.
- Browser (Playwright): Desktop Chromium, iPad quer und iPhone 13 (WebKit) – Kriegerhalle „↩ Zurück zum Bürger“: 2 → 1 Krieger, 12 → 13 Siedler; keine Seitenfehler.
- Boot/Fang von einem Hilfs-Agenten (Sonnet) gezeichnet, von mir geprüft; Fischer-Ablauf und Zurückbilden selbst.

## 0.7.34 — 13.12.2026
Ressourcenleiste flackert nicht mehr.

### Hinzugefügt
- keine neuen Funktionen

### Bugs
- Ressourcenleiste flackerte: Sie wurde bei jeder Änderung (fast jede Sekunde) komplett neu gebaut, die Erz-/Barren-Bildchen luden dabei jedes Mal neu (v. a. iPhone/iPad sichtbar). Jetzt bleiben die Kästchen und Bildchen stehen, nur geänderte Zahlen und Texte werden ersetzt.

### Getestet
- Alle 247 Tests grün (`node tests/lauf.js`).
- Browser (Playwright), Mission 4 mit Mine, Schmelze, Tempo 4×, 15 s gemessen: alt 12 Neuaufbauten und 120 neu geladene Bildchen, neu 0 und 0 – iPad (WebKit) und Desktop (Chromium) gleich; Leiste sieht aus wie vorher; keine Seitenfehler.

## 0.7.33 — 13.12.2026
Schmelze Stufe 2: Arbeiter auf Bronze und Eisen aufteilen.

### Hinzugefügt
- Schmelze ab Stufe 2: je Ware ein eigener Ofen mit den zugeteilten Arbeitern – beide laufen gleichzeitig (vorher ein Ofen, der abwechselte). Standard: 3 Arbeiter → 2 Bronze + 1 Eisen, 2 → 1 + 1, 1 → Bronze.
- Fenster „Schmelzen“: je Ware eine Zeile mit −/+ (verschiebt einen Arbeiter zur anderen Ware), Fortschritt des Ofens und Ertrag; „Ofen kalt – es fehlt …“ je Ware; Knopf „↺ Automatisch verteilen“. Ressourcenleiste rechnet je Ofen.
- Schmelzer auf der Karte: die Bronze-Leute teilen Kupfer/Zinn, der Eisen-Schmelzer holt Eisenerz und nimmt das Eisen heraus.
- Laufende Spielstände: Ein Stück im alten Ofen geht nicht verloren (wird in den Ofen seiner Ware übernommen).
- Hinweis: Fehlen Zutaten für eine Ware, wartet ihr Ofen (die Arbeiter wechseln nicht von selbst) – umstellen mit −/+.

### Bugs
- keine

### Getestet
- Alle 247 Tests grün (`node tests/lauf.js`), davon 3 neue (Standard je Arbeiterzahl, −/+ und „Automatisch“, alter Spielstand; beide Öfen gleichzeitig mit Bilanz; Figuren: Kupfer/Zinn/Eisen), 1 umgeschriebener (vorher: abwechselnd). Gegenprobe mit altem Code: rot.
- Browser (Playwright): Desktop Chromium, iPad quer und iPhone 13 (WebKit), Mission 4 – 3 Arbeiter 2/1 (+3/+1,5), „−“ Bronze → 1/2, „↺“ → 2/1, 2 Arbeiter 1/1, 1 Arbeiter Bronze; Zeilen nicht abgeschnitten; keine Seitenfehler.

## 0.7.32 — 13.12.2026
Mine-Fenster: „Abbau verteilen“ wird nicht mehr abgeschnitten.

### Hinzugefügt
- keine neuen Funktionen

### Bugs
- „Abbau verteilen“: Der Ertrag (z. B. „+3,6/min“) ragte rechts aus dem Fenster (iPad quer, kleine Handys). Die Zeile ist jetzt kompakter (−/+ etwas kleiner, Name darf umbrechen, Ertrag ohne Umbruch).

### Getestet
- Alle 245 Tests grün (`node tests/lauf.js`).
- Browser (Playwright), Mine mit 2 Arbeitern in Kupferkluft (Mission 4): iPad hoch und quer, iPhone 13, iPhone SE (WebKit), Desktop (Chromium) – jede Zeile endet 17 px vor dem Fensterrand. Gegenprobe mit der alten Regel: iPad quer und iPhone SE 17 px abgeschnitten.

## 0.7.31 — 13.12.2026
Frost-Warnung verschwindet, wenn ihre Eishöhle erobert ist.

### Hinzugefügt
- Während eine Frost-Warnung läuft, prüft das Spiel laufend, ob ihre Eishöhle noch steht und das Ziel noch dem Opfer gehört. Ändert sich das, wird neu geplant (andere Höhle) oder die Warnung zurückgenommen.

### Bugs
- Nach dem Erobern der letzten Eishöhlen (z. B. Mission 4: Weiße Öde, Frostherz) zeigte das Spiel weiter „Frost-Überfall in … s → Kupferkluft“ – die Warnung war vorher geplant worden und blieb stehen; kommen konnte nichts. Behoben.

### Getestet
- Alle 245 Tests grün (`node tests/lauf.js`), davon 1 neuer (Warnung wechselt die Höhle bzw. verschwindet, danach kein Überfall); Gegenprobe: mit dem alten Code rot.
- Nachgestellt (Mission 4, alles erobert außer den Höhlen, Warnung läuft, dann Höhlen erobert): vorher Warnung bleibt mit 0 Höhlen stehen, jetzt sofort weg.
- Browser (Playwright): Desktop Chromium und iPad (WebKit) – „❄️ Frost-Überfall in 39 s → Kupferkluft“ vor der Eroberung, danach keine Frost-Warnung; keine Seitenfehler.

## 0.7.30 — 13.12.2026
Mine teilt die Arbeiter von selbst gleichmäßig auf die Erze auf.

### Hinzugefügt
- Mine automatisch: Die Arbeiter verteilen sich gleichmäßig auf die Erze, die gerade gehen – 2 Arbeiter bei Kupfer + Zinn → 1 und 1 (die Regler zeigen 1 / 1), 3 → 2 und 1 (der dritte aufs Erz mit weniger im Lager). Ein einzelner Arbeiter wechselt ab: angezeigt wird beides mit je der Hälfte (½ / ½, je +1,5/min) statt einer springenden Anzeige.
- „Abbau verteilen“: −/+ schiebt einen Arbeiter von einem Erz aufs andere (z. B. − bei Kupfer → beide aufs Zinn); danach gilt die Aufteilung als fest eingestellt. Neuer Knopf „↺ Automatisch verteilen“.
- „Produktion“ der Mine zeigt immer jedes Erz für sich. Die Bergleute auf der Karte gehen zu den Brocken ihres Erzes (bei einem Arbeiter abwechselnd).

### Bugs
- Mine-Anzeige sprang zwischen Kupfer und Zinn hin und her, die Regler zeigten 0 / 0 – behoben.

### Getestet
- Alle 244 Tests grün (`node tests/lauf.js`), davon 2 neue (automatische Verteilung 1/1, ½/½, 2/1, Ablauf gleichmäßig; −/+ und „Automatisch“), 1 angepasster (automatisch bleibt 1 + 1, auch wenn mehr Kupfer im Lager liegt). Vergleich alt/neu: alt Regler 0/0 und nur „Kupfererz 3 bzw. 6/min“, neu ½/½ bzw. 1/1 mit Kupfer und Zinn.
- Browser (Playwright): Desktop Chromium und iPad (WebKit), Mission 2 – 2 Arbeiter 1/1 (+3/+3), „−“ Kupfer → 0/2 (+6 Zinn), „↺ Automatisch“ → 1/1, 1 Arbeiter ½/½ (+1,5/+1,5); keine Seitenfehler.

## 0.7.29 — 13.12.2026
Mission 5: Rabenclan greift seltener an.

### Hinzugefügt
- Mission 5 (Gluttal): Pause zwischen den Angriffen des Rabenclans 420 statt 240 s. Seit 0.7.28 erreicht er den Flammenhang über einen echten Zugang und griff ihn sehr oft an; das Siegel war dadurch kaum noch zu schaffen. Gilt auch für laufende Spielstände.
- Spiel-Server neu gestartet: `werkzeuge/` ist jetzt über das Netz gesperrt (404).

### Bugs
- keine

### Getestet
- Alle 242 Tests grün (`node tests/lauf.js`).
- Spieler-Bot Mission 5: Sieg in allen drei Spielweisen – vorsichtig 42 min, normal 65 min, schnell 45 min (mit 240 s Pause: in allen dreien Zeitlimit nach 90 min).
- Browser (Playwright): Desktop Chromium und iPad (WebKit) – Mission 5 lädt, Raben-Pause 420 s, keine Seitenfehler. Nach dem Server-Neustart: Spiel und Konto-Schnittstelle antworten, werkzeuge/, kontodaten/, referenz/ liefern 404.

## 0.7.28 — 12.12.2026
Jedes Lager hat einen begehbaren Zugang – Armeen laufen nicht mehr durch Fels. (Enthält auch den Stand des Tags v0.7.27: der wurde versehentlich ohne Versionsnummer/Changelog gesetzt – kein eigenes Release.)

### Hinzugefügt
- Kartenbau schlägt fehlende Zugänge frei: Ist ein Bauplatz (dort stehen auch die Wächter-Lager) oder eine Kachel rund um ihn vom Land aus nicht begehbar erreichbar – eingeschlossen von Fels oder Glut (Erzbrocken machen ihre Kachel zu Fels) –, wird der kürzeste Weg zur Landmasse zu Erdboden; nie über andere Bauplätze, Wasser bleibt Wasser. Betraf Kupferhang (Missionen 1–3), Erzschlund und Flammenhang (Mission 5), Eisengrube Platz 2/3 (Mission 4) und die Glutspalte.
- Werkzeug `werkzeuge/durchspielen.mjs`: Spieler-Bot für Balance-Prüfungen (spielt eine Mission rein rechnerisch durch, drei Spielweisen, Bericht mit Zeitleiste, Verlauf, Stau-Hinweisen). Für den Server gesperrt (wirkt nach dem nächsten Server-Neustart); Berichte nicht im Repo.

### Bugs
- Wächter-Lager auf „Inseln“: Armeen erreichten sie nur, indem sie geradewegs durch Fels liefen – behoben.

### Getestet
- Alle 242 Tests grün (`node tests/lauf.js`), davon 10 neue (`zugang.test.js`: je Mission jeder Bauplatz und jeder Wächter vom Start aus begehbar erreichbar, mit Lagergebäuden als Hindernis); Gegenprobe mit altem Kartenbau: 8 davon rot. KI-Test angepasst (Kupferhang ist jetzt von der Fjordküste aus über die gemeinsame Grenze erreichbar).
- Browser (Playwright): Desktop Chromium und iPad (WebKit) – Armee (Jarl + 6) nach Kupferhang (M2) bzw. Erzschlund (M5) geschickt: 0 von 280 bzw. 244 Positionen auf Fels/Glut/Wasser, Gebiet erobert, keine Seitenfehler.
- Spieler-Bot (Stil normal): M1 11 min, M2 27 min, M3 27 min (vorher 42), M4 37 min (vorher 64) – Siege. **M5: Zeitlimit in allen drei Spielweisen (vorher Siege nach 46–77 min)**, weil der Rabenclan den Flammenhang jetzt erreicht und 6–13-mal angreift. Wird mit Sebastian abgestimmt.

## 0.7.26 — 12.12.2026
Standort-Bonus für Steinbruch und Mine nach den Brocken ringsum; kein Feld im Geröll.

### Hinzugefügt
- Steinbruch und Mine: Der Standort-Bonus zählt jetzt alle Stein- bzw. Erzbrocken des Gebiets im Umkreis (nahe mehr als ferne) statt nur den Abstand zu einem einzigen Vorkommen-Punkt. Viele Brocken rundum → +20 %. Der Tipp nennt „N Steinbrocken in der Nähe (nächster X Felder)“.
- Feld/Getreidefarm und Hof: In Steinbruch- und Erzberg-Gebieten zählt nur Gras als fruchtbar – der Erdboden dort ist Geröll. Felder werden dort darum kaum noch vorgeschlagen (meist gar nicht baubar).

### Bugs
- Mitten im Steingebiet (z. B. Grauhang, Grauer Bruch, Basaltbruch) schlug der Bauplatz Feld/Weide mit +20 % vor, den Steinbruch nur mit +10 % oder ohne Bonus – behoben.

### Getestet
- Alle 232 Tests grün (`node tests/lauf.js`), davon 1 neuer (Grauer Bruch: Steinbruch überall vorn, mind. ein Platz +20 %, Feld nennt steinigen Boden), 1 angepasster; Gegenprobe: neuer Test mit der alten Bewertung rot.
- Alle Stein-/Erzgebiete der Missionen 3–5 nachgerechnet: Steinbruch bzw. Mine steht jetzt an erster Stelle, meist +20 %.
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit), Mission 4, Grauhang Bauplatz 1 – „Steinbruch: Guter Platz: 10 Steinbrocken in der Nähe · +20 % Ertrag“ zuerst; keine Seitenfehler.

## 0.7.25 — 12.12.2026
Gebäude lassen sich am ganzen Umriss antippen.

### Hinzugefügt
- Antippen eines Gebäudes zählt jetzt am ganzen sichtbaren Umriss (Dach, Turm, Anbauten), nicht nur am Bodenquadrat – vorher landete ein Tipp aufs Dach oft beim Gebiet (oder sogar beim Nachbargebiet). Höhe je Gebäudeart (Wachturm höher als Wohnhaus); überlappen sich zwei, gewinnt das vordere. Leere Bauplätze weiter über ihre Kachel; gilt auch für Gebäude des Rabenclans und Lager der Frostwesen.

### Bugs
- Tipp aufs Dach wählte das Gebiet statt des Gebäudes – behoben.

### Getestet
- Alle 231 Tests grün (`node tests/lauf.js`), davon 3 neue (`treffer.test.js`: Dach trifft, daneben/darüber nicht; Wachturm höher; vorderes gewinnt).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit), Mission 1 – Tipp aufs Dach der Kriegerhalle (+28) und auf die Turmspitze (+48) wählt jeweils das Gebäude; Gegenprobe mit altem Code: beide Male das Gebiet (einmal das Nachbargebiet). Leerer Bauplatz (Desktop) und Gebiet in der Übersicht wie bisher; keine Seitenfehler.

## 0.7.24 — 12.12.2026
Gluterz im ruhigen Stil – jetzt sehen alle Erze einheitlich aus.

### Hinzugefügt
- Gluterz-Brocken als „Fels mit Adern“: dunkler, fast schwarzer Fels in normaler Felsgröße, glühend orange Adern mit hellem Kern, Glutpunkte und ein leichter Schein; im Frost mit Schnee. Damit haben Kupfer, Zinn, Eisen und Gluterz denselben ruhigen Stil.

### Bugs
- keine

### Getestet
- Alle 228 Tests grün (`node tests/lauf.js`).
- Im Spiel (Mission 5, Erzschlund/Glutspalte): Desktop Chromium und iPad (WebKit) angesehen, keine Seitenfehler.

## 0.7.23 — 12.12.2026
Eisenerz im ruhigen Stil wie Kupfer und Zinn.

### Hinzugefügt
- Eisenerz-Brocken als „Fels mit Adern“: normale Felsgröße, leicht rostbraun getönter Stein, rostrote Adern und dunkle Einsprengsel mit kleinem Metallglanz; im Frost mit Schnee, auf Raben-Land rußig. Gluterz bleibt vorerst in der kräftigen Fassung.

### Bugs
- keine

### Getestet
- Alle 228 Tests grün (`node tests/lauf.js`).
- Im Spiel (Mission 4, Eisengrube im Frost): Desktop Chromium und iPad (WebKit) angesehen – Eisen klar von Kupfer unterscheidbar, keine Seitenfehler.

## 0.7.22 — 12.12.2026
Mine und Schmelze passen zusammen: 2 zu 2 (und 1 zu 1).

### Hinzugefügt
- Schmelze: 1,5 statt 2 Stück je Arbeiter und Minute (Stufe 1 und 2). Damit versorgt eine Mine mit 2 Arbeitern (3 Kupfer + 3 Zinn/min) eine Schmelze mit 2 Arbeitern genau – 3 Bronze/min, Erz ±0. Auch 1 zu 1 geht auf (3 Erz ↔ 1,5 + 1,5). Das Bronze-Tempo mit 2 + 2 bleibt wie bisher tatsächlich (3/min); die Mine ist unverändert.

### Bugs
- keine

### Getestet
- Alle 228 Tests grün (`node tests/lauf.js`); Schmelze-Tests auf die neue Rate umgestellt (20 s je Bronze bei 2 Arbeitern, 13,3 s bei 3), neuer Prüfpunkt „2 zu 2 → Kupfer/Zinn ±0, Bronze +3“ und „1 zu 1 → ±0, +1,5“.
- Browser (Playwright): Desktop Chromium und iPad (WebKit), Mission 2, Mine 2 + Schmelze 2 mit vollem Erzlager – Leiste: Kupfer ±0/min, Zinn ±0/min, Bronze +3/min; keine Seitenfehler.

## 0.7.21 — 12.12.2026
Ressourcenleiste: kein falsches Minus bei Mine + Schmelze.

### Hinzugefügt
- keine neuen Funktionen

### Bugs
- Mit Mine und Schmelze zeigten Kupfer- und Zinnerz −1/min (und Bronze +4/min), obwohl das Lager fast leer war: Die Schmelze wollte mehr, als die Mine liefert, und wartete in Wirklichkeit auf Erz. Jetzt zeigt die Leiste den echten Fluss – ±0/min Erz und z. B. +3 Bronze/min. Liegt genug Erz im Lager, bleibt das Minus (der Vorrat schrumpft wirklich); kommt gar nichts nach, ebenfalls (der Rest wird verbraucht).

### Getestet
- Alle 228 Tests grün (`node tests/lauf.js`), davon 1 neuer (Anzeige ±0/+3 und echter Ablauf über 5 min ≈ 3 Bronze/min); Gegenprobe: mit der alten Rechnung rot (−1/−1/+4).
- Browser (Playwright): Desktop Chromium und iPad (WebKit), Mission 2 mit Mine (2 Arbeiter) und Schmelze (2 Arbeiter), Lager 3/3 – Leiste: Kupfer ±0/min, Zinn ±0/min, Bronze +3/min; keine Seitenfehler.

## 0.7.20 — 12.12.2026
Ton läuft vom ersten Tipp an weiter: Mission startet ohne Seitenwechsel.

### Hinzugefügt
- Kampagnenkarte → „Mission starten“/„Weiterspielen“ (und „Freies Spiel“) lädt keine neue Seite mehr, sondern startet die Mission auf derselben Seite. Der Tipp auf den Knopf gibt den Ton frei, und Musik/Geräusche laufen in der Mission sofort weiter – vorher musste man dort noch einmal tippen. Die Adresse in der Leiste wechselt trotzdem (`?mission=…`); „Zurück“ führt wieder zur Kampagnenkarte.
- Hinweis: Ganz ohne Antippen darf ein iPhone/iPad keinen Ton starten (Regel von iOS für alle Web-Apps) – der erste Tipp nach dem App-Start (z. B. auf „Weiterspielen“) reicht jetzt.

### Bugs
- „Skaldenfeld als App“-Einladung erscheint nur auf der Kampagnenkarte, nicht mitten in einer Mission.

### Getestet
- Alle 227 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): Desktop Chromium, iPad und iPhone 13 (WebKit) – Kampagne → „Mission starten“: dieselbe Seite (kein Neuladen), Adresse ?mission=m1_ankunft, Film und Einsatz erscheinen, Karte/Kopfleiste sichtbar, Spiel läuft (vorgespult), „Zurück“ zeigt die Kampagnenkarte; keine Seitenfehler. Desktop: Ton nach dem Klick auf „Mission starten“ an, Musik läuft in der Mission weiter, ohne weiteren Tipp. App-Einladung: auf der Kampagnenkarte ja, in der Mission nein.
- Nicht prüfbar: Ton auf echtem iPhone/iPad (Test-WebKit ohne Web Audio).

## 0.7.19 — 12.12.2026
Arbeitsteilung in der Schmelze.

### Hinzugefügt
- Schmelze mit 2 Arbeitern (Bronze): einer holt nur Kupfer, wirft es in den Ofen und nimmt den Bronzebarren heraus, der andere holt nur Zinn. Ein Arbeiter allein macht weiter alles nacheinander (Zinn, Kupfer, Barren). Eisen (nur ein Erz) unverändert.

### Bugs
- keine

### Getestet
- Alle 227 Tests grün (`node tests/lauf.js`), davon 1 neuer; Gegenprobe: mit dem alten Ablauf rot (beide trugen alles).
- Browser (Playwright): Desktop Chromium und iPad (WebKit), Mission 2 mit Schmelze und 2 Arbeitern, 30 s beobachtet – Arbeiter 1 trug nur Kupfererz und Bronze, Arbeiter 2 nur Zinnerz; keine Seitenfehler.

## 0.7.18 — 12.12.2026
Kupfer- und Zinnerz dezenter („Fels mit Adern“).

### Hinzugefügt
- Kupfer- und Zinnbrocken (gewählt aus drei Varianten: „Fels mit Adern“): Form und Größe wie die normalen Felsen, ohne dunklen Umriss; Kupfer mit feinen türkis-grünen Adern und kupfernen Glanzpunkten, Zinn auf etwas dunklerem, kühlem Stein mit silbrig-weißen Adern. Manchmal liegt ein kleiner Stein daneben; im Frost Schnee obendrauf, auf Raben-Land rußig. Eisen und Gluterz bleiben wie in 0.7.17.

### Bugs
- Kupfer-/Zinnbrocken aus 0.7.17 wirkten zu wuchtig – ersetzt.

### Getestet
- Alle 226 Tests grün (`node tests/lauf.js`).
- Drei Varianten als Vorschau-Tafel (Spielgröße neben normalen Felsen + groß, Schnee, Raben-Land) – Sebastian hat A gewählt.
- Im Spiel (Mission 3, Grauer Bruch/Kupferhang) im Frost und nach Eroberung (erdiges Land) angesehen: Zinn im Schnee zuerst kaum sichtbar → Stein dunkler gemacht, jetzt gut erkennbar. Desktop Chromium und iPad (WebKit) ohne Seitenfehler; Bildzeit Desktop ≈ 13 ms (nicht höher als 0.7.17).
- Varianten von einem Hilfs-Agenten (Sonnet) entworfen; Einbau, Größe, Zinn-Kontrast und Prüfung von mir.

## 0.7.17 — 12.12.2026
Schönere Erzbrocken auf der Karte.

### Hinzugefügt
- Neue Erzbrocken (eigene Datei `src/darstellung/erzgrafik.js`): Kupfer mit grünem Malachit und kupferroten Nuggets, Zinn mit silbrigen Kristallen, Eisen rostrot mit schwarz-metallischen Einschlüssen, Gluterz mit glühenden Rissen und leichtem Schein. Fels mit heller Oberseite und Schattenseite; jeder Brocken etwas anders (Form, gespiegelt, manchmal ein kleiner zweiter Brocken). Im Frost mit Schnee obendrauf, auf Raben-Land rußig.

### Bugs
- keine

### Getestet
- Alle 226 Tests grün (`node tests/lauf.js`).
- Vorschau alt/neu aller vier Erzarten (Abwandlungen, Schnee, Raben-Land, klein ×1,5) angesehen.
- Im Spiel (Mission 3, Kupferhang/Eisgrat): Desktop Chromium und iPad (WebKit) angesehen, keine Seitenfehler. Bildzeit Desktop 14,3 statt 13,3 ms (≈ +1 ms), iPad-WebKit kein messbarer Unterschied.
- Zeichnung von einem Hilfs-Agenten (Sonnet) erstellt, von mir geprüft; Auslagerung und Anbindung selbst.

## 0.7.16 — 12.12.2026
Neue Grenz-Regel für Gegner, Frost greift auch den Rabenclan an, Ton startet zuverlässiger.

### Hinzugefügt
- Grenz-Regel: Rabenclan und Frost-Überfälle ziehen nur durch ihr EIGENES Land und von dort direkt über die gemeinsame Grenze ins angegriffene Nachbargebiet – nie mehr quer durch dritte Gebiete. Ziele wählen sie nur, wenn sie über eine begehbare Grenze erreichbar sind (an Fjord oder Felsgrat kommt man nicht hinüber). Gegner jagen niemanden in dritte Gebiete hinein. Deine Armee bleibt frei.
- Rabenclan macht nach jeder Eroberung/Besetzung 90 s Pause, bevor er das nächste Gebiet angeht.
- Frost-Überfälle greifen nur Gebiete an, die direkt an Frostland grenzen – und jetzt auch den Rabenclan: abwechselnd dich und ihn. Jede Eishöhle kann schicken (die nächste zum Ziel). Beim Rabenclan wird dessen Vorrat geplündert, seine Krieger wehren sich; du bekommst eine eigene Meldung, aber kein Kriegshorn und keinen Ruhm.
- Folge in Mission 4 (Frostpass): Überfälle beginnen, sobald dein Land an Frostland grenzt (z. B. Ahnenstein besetzt), und treffen dann das Grenzgebiet statt dein Dorf.

### Bugs
- Ton startete nach dem Neuladen bzw. „Weiterspielen“ erst beim Tippen auf 🔊: Safari (iPad mit Trackpad/Maus) gibt Ton nur bei Klick/Loslassen frei. Jetzt reicht jeder Klick oder Tipp.

### Getestet
- Alle 226 Tests grün (`node tests/lauf.js`), davon 12 neue (`grenze.test.js`: Durchzug, Pause, Frost-Ziel, Spielerarmee frei; `frostraben.test.js`: abwechselnde Opfer, Plündern beim Richtigen, kein Ruhm für Rabenclan-Abwehr, ruhender Rabenclan). Gegenprobe mit altem Code: Frost-Durchzug, Pause und alle Frost-gegen-Raben-Tests werden rot. Ein alter KI-Test angepasst (Rabenclan nimmt den Kupferhang nicht mehr über den Umweg).
- Simulation je Mission (40 min ohne Eingreifen): M1 Überfälle auf dich; M2/M3 abwechselnd dich (Espenwald) und den Rabenclan (Fjordküste); M4 erst, wenn du an Frostland grenzt; M5 ohne Eishöhle.
- Browser (Playwright): Desktop Chromium – nach Neuladen startet der Ton beim Klick auf „1×“; Mission 3 vorgespult: Meldungen „Frostkriecher ziehen gegen den Rabenclan – Fjordküste“ und „… mit Beute vom Rabenclan ab“; iPad (WebKit) dieselben Meldungen, keine Seitenfehler. Ton auf echtem iPad nicht prüfbar (Test-WebKit ohne Web Audio).
- Tests von zwei Hilfs-Agenten (Sonnet) geschrieben, von mir geprüft; Regel und Umsetzung selbst.

## 0.7.15 — 12.12.2026
Bau-Menü springt nicht mehr.

### Hinzugefügt
- keine neuen Funktionen

### Bugs
- Bau-Menü: Wurde ein Gebäude bezahlbar (z. B. weil Holz kam), rutschte seine Karte nach oben und alles verschob sich. Jetzt bleibt die Reihenfolge fest: passende Gebäude mit dem besten Standort-Bonus zuerst, dann die übrigen, dann unpassende – ob bezahlbar oder nicht, ändert nichts mehr. Die Sortierung steht jetzt in der Logik (`standort.bauMenueReihenfolge`).

### Getestet
- Alle 214 Tests grün (`node tests/lauf.js`), davon 1 neuer; Gegenprobe: mit der alten Regel wird er rot (Steinbruch sprang über die Getreidefarm).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – Bau-Menü offen, Holz von 5 auf 32, 37, 300: Reihenfolge jedes Mal gleich, Scroll-Position bleibt (250 → 250), keine Seitenfehler.

## 0.7.14 — 12.12.2026
Der Rabenclan sieht anders aus: eigener, düsterer Baustil und dürre Felder.

### Hinzugefügt
- Raben-Gebäude in eigenem Stil (alle Typen und Stufen): verkohltes, fast schwarzes Holz, dunkler Stein, schwarze Dächer mit blutroter Kante und roten Streifen, gehörnter Schädel mit gekreuzten Knochen am Giebel, rote Krallen-Bemalung, angespitzte Pfähle mit roten Spitzen, schwarzer Rauch, glutrote statt goldene Fenster. Das Raben-Banner bleibt. Deine Gebäude und die Lager der Frostwesen sind unverändert.
- Getreidehöfe des Rabenclans haben jetzt Felder – dürr und abgestorben: graubraunes, rissiges Beet, lückige, fahle, geknickte Halme, wenige verdorrte Ähren.

### Bugs
- Raben-Getreidehof stand ohne Feld da (Felder wurden nur für deine Höfe gezeichnet) – behoben.

### Getestet
- Alle 213 Tests grün (`node tests/lauf.js`).
- Vorschau aller 14 Gebäudetypen, Spieler gegen Raben, Stufe 1–3, und des Feldes (normal/dürr, Reife 0/0,5/1) angesehen.
- Im Spiel (Mission 3, Raben-Heimat mit Hof, Holzfäller): Desktop Chromium und iPad (WebKit) angesehen, keine Seitenfehler.
- Leistung gemessen: Raben-Gebäude kosten praktisch nichts extra; dürres Feld ist günstiger als das normale (2,3 gegen 5,4 ms je 12 Felder). Ein voller Feld-Ring kostet so viel wie bei einem eigenen Hof mit 2 Arbeitern.
- Feld und Gebäude von zwei Hilfs-Agenten (Sonnet) gezeichnet, von mir geprüft; die Farb-Umleitung der Gebäude habe ich auf eine schlanke Hülle umgebaut. Anbindung der Raben-Felder selbst.
- Nicht angesehen: Raben-Baustellen (gleicher Code wie fertige Gebäude). Bekannt: Beim Raben-Langhaus Stufe 3 verdeckt das Banner den Schädel teilweise; Wachtürme haben schwarze Dächer, aber keine roten Streifen.

## 0.7.13 — 12.12.2026
Neue Standard-Lautstärken (wie am iPad eingestellt).

### Hinzugefügt
- Standard: Musik 50 %, Geräusche 40 %, Umgebung 5 %.
- Geräte mit den alten Standardwerten bekommen automatisch die neuen; „stumm“ bleibt erhalten. Ab jetzt selbst verstellte Werte bleiben je Gerät gespeichert.

### Bugs
- keine

### Getestet
- Alle 213 Tests grün (`node tests/lauf.js`), davon 1 neuer (Standard, Übernahme alter Einstellungen, ungültige Werte).
- Browser (Playwright): Desktop Chromium und iPad (WebKit) – neues Gerät startet mit 50/40/5, Regler im Ton-Feld zeigen 50/40/5; altes Gerät (stumm, alte Werte) bleibt stumm und bekommt 50/40/5; keine Seitenfehler.

## 0.7.12 — 12.12.2026
Ton und Musik – alles im Spiel selbst erzeugt (Web Audio), keine Audiodateien, keine fremden Lizenzen.

### Hinzugefügt
- Geräusche der Arbeit im Takt der Figuren: Axt, Spitzhacke, Hammer auf der Baustelle, Amboss in der Schmiede, Sense, Schafschere, Erz in den Ofen; Lagerfeuer knistern; Kühe, Schafe, Ziegen und Schweine rufen ab und zu. Leise und nur, was man sieht – je näher hineingezoomt und je mittiger, desto lauter, links/rechts nach Bildseite.
- Kampf: Schwerter, Bogensehne und Pfeileinschlag, Körpertreffer, Fallen, Zischen der Frostkriecher; Kriegshorn bei Frost-Überfall (Warnung und Angriff), Angriff des Rabenclans und Aufgebot.
- Oberfläche: Klick auf Knöpfe, Bau bestätigt, Gebäude fertig, Ziel erfüllt, Erfolge (erobert, Eishöhle zerstört …), Meldungs- und Warnton, Sieg- und Niederlage-Fanfare.
- Musik: ruhige nordische Musik – Bordun, Rahmentrommel, Leier und Flöte in D-dorisch; im Kampf wird die Trommel dichter. Umgebung: Wind (weit draußen stärker), Vögel (nah, nicht im Frost), Schneesturm über Frost-Gebieten.
- 🔊-Knopf in der Kopfleiste und auf der Kampagnenkarte: Ton an/aus, Regler für Musik, Geräusche, Umgebung. Gilt je Gerät. Der Ton startet beim ersten Antippen (Browser-Regel, v. a. iPhone/iPad) und pausiert, wenn die Seite im Hintergrund ist.
- Handy: Kopfleiste kompakter (Kampagne und Neu nur als Symbol, auf sehr schmalen Handys ohne das kleine Bild links), damit alle Knöpfe Platz haben.

### Bugs
- Kopfleiste auf schmalen Handys: „↻ Neu“ ragte rechts hinaus (auf dem iPhone SE schon vorher) – behoben.

### Getestet
- Alle 212 Tests grün (`node tests/lauf.js`), davon 8 neue für die Ton-Regeln (Schlag-Takt, Lautstärke nach Ort, Drosseln, Ereignis → Klang, Umgebung, Musik, alle Klänge vorhanden).
- Alle 28 Klänge einzeln in Chromium gerendert (3 Läufe): hörbar, nicht übersteuert, kein NaN.
- Browser (Playwright, Chromium): Ton startet erst nach dem ersten Antippen; Musik läuft; an einer Baustelle 22 Hammerschläge im Takt, Bau-bestätigt-Ton; Kampf gegen Frostkriecher mit Schwert-, Zisch- und Fall-Klängen; stumm schalten bleibt nach Neuladen; keine Seitenfehler.
- iPhone 13 / iPhone SE / iPad (WebKit): Kopfleiste vermessen, alles passt; Ton-Feld angesehen; keine Seitenfehler. **Nicht prüfbar:** Das WebKit der Testumgebung (Windows) hat kein Web Audio – ob es auf dem echten iPhone/iPad klingt, bitte selbst ausprobieren.
- Wie es klingt, konnte ich nicht hören – die Klänge sind nur gemessen, nicht angehört.
- Klänge von einem Hilfs-Agenten (Sonnet) gebaut, von mir geprüft; Musik, Umgebung, Regeln und Anbindung selbst.

## 0.7.11 — 12.12.2026
Ausrüstung sichtbar und schönere Erz-/Barren-Symbole.

### Hinzugefügt
- Ausrüstung aus der Schmiede ist an den Einheiten zu sehen: Bronze = Schuppenbrust und runde Schulterstücke in Bronze (dazu Helm/Waffe bronzefarben), Eisen = Stahl-Brustplatte mit Nieten, Kettenhemd-Saum, Schulterplatten und Armschienen (dazu Helmkamm und Nackenschutz). Gilt je Truppenart.
- Abzeichen über dem Kopf ausgerüsteter Einheiten: Wappen-Schild in Bronze bzw. Eisen (mit Nieten) – verdeckt den Lebensbalken nicht.
- Eigene, detaillierte Symbole statt Emoji für Kupfererz (Malachit + Kupfer), Zinnerz (silbrige Kristalle), Eisenerz, Gluterz (glühende Risse), Bronze und Eisen (je ein Stapel Barren) – in Leiste, Fenstern, Kosten, Meldungen, Armee-Knopf und auf den Gebietsschildern der Karte.
- Schmiede-Beschreibung: „je Truppenart (Axtkrieger, Bogenschützen, Jarl)“.

### Bugs
- keine

### Getestet
- Alle 204 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – Rüstung Stufe 0/1/2 für Axtkrieger, Bogenschütze, Jarl samt Abzeichen angesehen (Vorschau und im Spiel); Rohstoff-Bilder in Leiste (4) und Schmiedefenster (6) geladen, keines defekt; Symbole bei 16–64 px auf hellem und dunklem Grund angesehen; keine Seitenfehler.
- Rüstung/Abzeichen und Symbole mit Hilfs-Agenten (Sonnet) erstellt, von mir geprüft; Barren nach meiner Rückmeldung höher gestapelt.

## 0.7.10 — 12.12.2026
Schmiede je Truppenart: Axtkrieger, Bogenschützen und Jarl einzeln mit Bronze bzw. Eisen ausrüsten.

### Hinzugefügt
- Schmiede: je Truppenart eine Karte (🪓 Axtkrieger, 🏹 Bogenschützen – wenn es sie in der Mission gibt –, 👑 Jarl) mit der nächsten Stufe (Bronze, dann Eisen), Kosten und Dauer wie bisher je Auftrag. „Ausrüstung je Truppenart“ zeigt den Stand jeder Art; der laufende Auftrag zeigt, für wen geschmiedet wird.
- Fertig-Meldung nennt die Truppenart; der Armee-Knopf zeigt die Ausrüstung je Art (z. B. „· 🪓🟫 🏹🟫“); auf der Karte trägt jede Einheit ihre eigene Ausrüstung.
- Missionsziele „Bronze-/Eisen-Ausrüstung für deine Krieger“ zählen die Axtkrieger.
- Alte Spielstände: schon geschmiedete Ausrüstung gilt weiter für alle Arten.

### Bugs
- keine

### Getestet
- Alle 204 Tests grün (`node tests/lauf.js`); Schmiede-Tests prüfen jetzt: Bronze nur für die Axtkrieger, danach für die Bogenschützen, Jarl noch ohne; alter Spielstand (eine Zahl) gilt für alle.
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – drei Karten, Bronze für die Axtkrieger geschmiedet → Ausrüstung {krieger: 1}, Meldung „… 🪓 Axtkrieger: ⚔ +2, 🛡 +1“, Armee-Knopf „· 🪓🟫“, danach Karte „Axtkrieger → Eisen“; keine Seitenfehler.

## 0.7.9 — 12.12.2026
Klügere Armee: Gegner im Zielgebiet sofort angreifen, den gegnerischen Jarl zuletzt.

### Hinzugefügt
- „Armee hinschicken“ (Gebiet angreifen): Jeder Gegner, der im Zielgebiet steht, ist sofort ein Ziel – auch außerhalb der Sichtweite und auch umherziehende ohne festen Posten (z. B. Raben-Heer). Die Armee läuft direkt zu ihnen, nicht erst zur Gebietsmitte.
- Zielwahl deiner Einheiten: Der gegnerische Jarl (der Stärkste) wird erst angegriffen, wenn kein anderer Gegner mehr in Frage kommt.

### Bugs
- Gegner im Zielgebiet außer Sichtweite und ohne festen Posten wurden erst bemerkt, wenn die Armee in der Mitte ankam.

### Getestet
- Alle 204 Tests grün (`node tests/lauf.js`), neu: „Angriff aufs Gebiet: jeder Gegner im Gebiet ist sofort Ziel …; der gegnerische Jarl kommt zuletzt dran“ (Hrafnkel am nahen Rand, ein Rabenkrieger am fernen Rand → erst der Rabenkrieger). Gegenprobe: mit der alten Logik ist dieser Test rot.
- Browser (Playwright, Chromium + WebKit iPhone 13): „Armee hinschicken“ auf den Rabenfels – Armee marschiert los, keine Seitenfehler.

## 0.7.8 — 12.12.2026
Schmelze mit echtem Ablauf: Erz holen, in den Ofen werfen, Barren herausnehmen.

### Hinzugefügt
- Vor der Schmelze liegen ein Kupfererz- und ein Zinnerz-Haufen sowie ein Barrenstapel (Stufe 2 zusätzlich Eisenerz neben dem Eisenofen und ein Eisenbarren-Stapel).
- Die Schmelzer arbeiten jetzt Schritt für Schritt: Zinn vom Haufen aufheben (knien) → zum Ofen tragen und hineinwerfen → Kupfer aufheben → hineinwerfen → kurz warten → den Bronzebarren herausnehmen und auf den Stapel legen. Beim Eisen: Eisenerz holen → Ofen → Eisenbarren. Erz und Barren werden sichtbar in den Händen getragen. Kein „Draufhauen“ mehr.
- Neue Haltung „knien“ (aufheben, einsetzen) – auch Holzfäller pflanzen Setzlinge damit (vorher stand dabei versehentlich ein Melkeimer).

### Bugs
- Beim Setzlinge-Pflanzen (v0.7.7) wurde ein Melkeimer gezeichnet.

### Getestet
- Alle 203 Tests grün (`node tests/lauf.js`), neu: „Schmelze: Zinn holen → … → Bronzebarren …“ (Reihenfolge Zinn → Kupfer → Bronze, knien/werfen, kein Hauen).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – Aufheben, Zinn/Kupfer in den Ofen werfen, Bronze tragen und ablegen beobachtet, Nahaufnahmen angesehen; Schmelze Stufe 1/2 freigestellt mit Haufen angesehen; keine Seitenfehler.

## 0.7.7 — 12.12.2026
Gegner nicht mehr übermächtig, und Holzfäller stehen nicht mehr fest.

### Hinzugefügt
- Holzfäller (deine und die des Rabenclans): Steht kein fällbarer Baum mehr, pflanzen sie Setzlinge in der Umgebung (bis 14 Bäume je Hütte), statt am Hackklotz stehen zu bleiben. Der Wald wächst so wieder nach.

### Bugs
- Rabenkrieger waren stärker als dein Axtkrieger (95 LP/10 Angriff gegen 75/8), Jarl Hrafnkel deutlich stärker als dein Jarl (300/16/4 gegen 200/13/3). Jetzt gleich stark: Rabenkrieger = Axtkrieger, Hrafnkel = dein Jarl. Deine Ausrüstung aus der Schmiede gibt dir den Vorteil. Bestehende Spielstände werden beim Laden auf die neuen Lebenspunkte gekappt.
- Holzfäller des Rabenclans standen dauerhaft an derselben Stelle (alle Bäume auf seinem Land gefällt).

### Getestet
- Alle 202 Tests grün (`node tests/lauf.js`), neu: „Holzfäller … pflanzen Setzlinge“ und „Ausgeglichen: Rabenkrieger wie dein Axtkrieger …“ (inkl. Kappen alter Spielstände).
- Simulation 15 min Rabenclan: Bewegungsbereich der Raben-Holzfäller 7 × 5 Kacheln statt 2 × 4, Wald 15 Bäume (vorher 6, alle gefällt).
- Browser (Playwright, Chromium + WebKit iPhone 13): Spiel lädt ohne Seitenfehler, Hrafnkel 200 LP, Rabenkrieger 75 LP.

## 0.7.6 — 12.12.2026
Mine: Du bestimmst, wer Kupfer und wer Zinn abbaut.

### Hinzugefügt
- Minenfenster, Abschnitt „Abbau verteilen“: je Erz im Gebiet (z. B. Kupfer, Zinn) mit −/+ festlegen, wie viele Arbeiter es abbauen – 1 Kupfer + 1 Zinn, 2 Kupfer, 2 Zinn usw.; je Erz die Förderung pro Minute. Wer nicht zugeteilt ist, fördert wie bisher automatisch das Erz, von dem am wenigsten im Lager liegt. Ohne Aufteilung (und in alten Spielständen) bleibt alles wie bisher.
- Zieht man Arbeiter aus der Mine ab, schrumpft die Aufteilung mit. Die sichtbaren Bergleute gehen zu einem Brocken ihres Erzes. „Produktion“ zeigt bei Aufteilung jedes Erz einzeln.

### Bugs
- keine

### Getestet
- Alle 200 Tests grün (`node tests/lauf.js`), neu: „Mine: Arbeiter auf Erze verteilen …“ (2 Kupfer → nur Kupfer, 1 + 1 → gleich viel, 2 Zinn → nur Zinn, nicht mehr als Arbeiter, Abzug kürzt, ohne Aufteilung automatisch).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – per −/+ 1 Kupfer + 1 Zinn eingestellt (je +3/min), Bergleute arbeiten am Kupfer- bzw. Zinnbrocken; „2 Zinn“ zeigt Zinnerz +6/min; keine Seitenfehler.

## 0.7.5 — 12.12.2026
Meldungen antippen bringt dich zum Ort; Gebäude auf Stufe 3 sehen sichtbar ausgebaut aus.

### Hinzugefügt
- Meldungen mit Ort (Frost-Überfall, Rabenclan-Angriff, Eroberung, Gebiet verloren/erobert, Eishöhle zerstört …) lassen sich antippen (➜) – die Karte fährt hin. Die Warnzeile („❄️ Frost-Überfall in 50 s → Birkenmoor“) ebenso.
- Stufe 3 deutlich sichtbar: größere Steinplatte und größere Gebäude; Langhaus länger mit Vorbau und Rauchlaterne, Wohnhaus mit Anbau/Gaube/Brennholz, Holzfäller mit zweitem Holzstapel unter Vordach und Sägebock, Hof mit größerer Scheune, Stall und zweitem Heuhaufen, Steinbruch mit Quaderlager und Obelisk, Lager mit zweitem Speicher, Fässern und Kisten, Getreidefarm mit größerer Mühle, mehr Garben und Erntewagen. Jagdhütte Stufe 2 mit Zielscheibe.

### Bugs
- Die Warnzeile ließ sich am Handy nicht antippen: Sie wurde wegen des Countdowns jede Sekunde neu gebaut, der Tipp ging dabei verloren. Jetzt ändert sich nur der Text.

### Getestet
- Alle 199 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): iPhone 13 (WebKit, Touch) und Desktop Chromium (Maus 1 s gedrückt, Countdown läuft weiter) – Tipp auf Warnzeile und auf Meldung fährt die Karte genau zum Ziel, Meldung verschwindet; keine Seitenfehler.
- Gebäude Stufe 2/3 aller 3-stufigen Typen nebeneinander mit Bauplatz-Umriss angesehen (bleiben innerhalb der freien Fläche um den Bauplatz); Gebäude-Vorschau ohne Seitenfehler. Grafik teilweise mit Hilfs-Agent (Sonnet) erstellt, von mir geprüft.

## 0.7.4 — 12.12.2026
Nach dem Neuladen machen alle dort weiter, wo sie waren – und das Schwein wird jetzt wirklich geschlachtet.

### Hinzugefügt
- Der Stand der sichtbaren Bewohner wird mit dem Spielstand gespeichert: wo jeder Siedler steht, welche Arbeit er hat und was er trägt, dazu Kühe/Schafe/Ziegen/Schweine, Wild und Bäume (Stümpfe, nachwachsende) – auch für die Rabenclan-Leute. Nach dem Neuladen (und mit Konto auf einem anderen Gerät) kommt niemand mehr aus dem Langhaus; wer etwas trug, bringt es zuerst heim.
- Schwein schlachten: etwa jedes 4. Mal holt ein Bauer ein Schwein – auch das einzige auf Stufe 1 (vorher erst ab 2 Schweinen, also nie auf Stufe 1). Danach nach 60 s Nachwuchs; ~8 Schlachtungen in 10 min.

### Bugs
- Auf Stufe 1 wurde das Schwein nie geschlachtet.
- Zwei Bauern konnten gleichzeitig ein Schwein holen (dann fehlten zwei Tiere) – jetzt wird die Entscheidung sofort am Tier vermerkt.

### Getestet
- Alle 199 Tests grün (`node tests/lauf.js`), neu: „Schwein wird regelmäßig geschlachtet …“ und „Neuladen: Siedler, Tiere und Bäume machen dort weiter …“ (gleiche Siedler, Plätze < 0,6 Kacheln, gleiche Arbeit, gleiche Stümpfe und Tiere, arbeiten danach weiter).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – 40 s gespielt, Seite neu geladen: dieselben Siedler mit derselben Arbeit an ihren Plätzen (Abstand höchstens ~0,6 Kacheln durch die Zeit zwischen Speichern und Messen); keine Seitenfehler.

## 0.7.3 — 12.12.2026
Was es in einer Mission nicht zu holen gibt, ist dort auch nicht zu sehen – Mission 1 ohne Stein, Kupfer, Zinn.

### Hinzugefügt
- Regel „nutzbare Rohstoffe“: Holz, Nahrung, Silber immer; sonst nur, was ein freigeschaltetes Gebäude abbaut oder herstellt (Mission 1: zusätzlich Fisch; ab Mission 2 Stein und Erze, Bronze; ab Mission 4 Eisen). Was schon im Lager liegt, bleibt sichtbar.
- Ausgeblendet, wenn nicht nutzbar: Rohstoff in der Leiste oben (Mission 1: kein Stein), Zahlen an den Stein-/Erzbrocken (sie sind dann gewöhnliche Felsen), farbige Erzpunkte an den Erzfelsen, Rohstoffe und Erz-/Stein-Bonus im Gebietsfenster, Rohstoff-Symbole auf den Gebietsschildern. Felsen als Landschaft bleiben.

### Bugs
- keine

### Getestet
- Alle 197 Tests grün (`node tests/lauf.js`), neu: „Nutzbare Rohstoffe …“ je Mission.
- Browser (Playwright): Mission 1 vs. freies Spiel auf Desktop Chromium und iPhone 13 (WebKit) – Leiste ohne Stein, Brocken ohne Zahl, Erzfelsen ohne Erzpunkte, Kupferhang „Ressourcen: keine“; freies Spiel unverändert; keine Seitenfehler.

## 0.7.2 — 12.12.2026
Der Steinbruch kommt erst mit Mission 2 – in Mission 1 gibt es nichts, wofür man Stein braucht.

### Hinzugefügt
- Mission 1 ohne Steinbruch (kein Gebäude dort kostet Stein, und Steine nimmt man nicht in die nächste Mission mit). Nach Mission 1 wird er freigeschaltet (bis Stufe 2) und steht ab Mission 2 im Baumenü.
- Entschieden: Sind alle Eishöhlen einer Karte erobert, hören die Frost-Überfälle auf (so seit v0.6.13).

### Bugs
- keine

### Getestet
- Alle 196 Tests grün (`node tests/lauf.js`), neu: „Steinbruch erst ab Mission 2“ (prüft auch, dass in Mission 1 nichts Stein kostet).
- Browser (Playwright, Desktop Chromium + iPhone 13 WebKit): Mission 1 Baumenü 8 Gebäude ohne Steinbruch, freies Spiel unverändert 13; keine Seitenfehler.
- Server auf Port 8137 nach Sebastians Ja neu gestartet: Spiel 200, `/api/ich` 401 (Konto aktiv), `.git`/Archiv/`kontodaten` 404 – lokal und über Tailscale geprüft.

## 0.7.1 — 12.12.2026
Mehr Leben am Hof: Ziegen und Schweine am Viehhof, Sense auf der Getreidefarm, Schere zwickt; Heilung sichtbar.

### Hinzugefügt
- Viehhof: neu **Ziegen** (werden wie Kühe gemolken, Milch zum Hof) und **Schweine** (werden ab und zu in den Stall geführt und geschlachtet → Fleisch). Geschlachtet werden nur noch Schweine. Herde Stufe 1: 2 Kühe, 2 Schafe, 1 Ziege, 1 Schwein; je Stufe von jeder Art eines mehr.
- Ziege (Hörner, Kinnbart, 3 Fellfarben) und Schwein (rosa, Rüssel, Ringelschwanz, 3 Varianten) im Code gezeichnet – grasen, laufen, stehen.
- Getreidefarm: Bauern mähen mit der **Sense** (flache Schwünge über den Boden) statt mit der Hacke und tragen danach eine **Garbe** auf dem Rücken zum Hof.
- Schafe scheren: eigene Haltung – die Hände bleiben am Schaf, die **Schere zwickt** auf und zu (vorher wurde wie mit der Hacke zugeschlagen).
- Heilung: Heilt eine deiner Einheiten (Rast außerhalb des Kampfes oder Jarl-Fähigkeit), pulsiert ein grünes **„+“** über ihrem Lebensbalken.

### Bugs
- Schere: Beim Scheren wurde mit der Schere „hingehauen“.

### Getestet
- Alle 195 Tests grün (`node tests/lauf.js`): Viehhof-Test prüft jetzt Kuh **und** Ziege gemolken, Scheren in eigener Haltung, niemand haut zu, nur Schweine geschlachtet; Herdengrößen angepasst; neuer Test „Heilanzeige“.
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – melken (Kuh/Ziege), scheren, Schwein zum Stall, mähen, Garbe/Milch/Wolle tragen beobachtet; Einzelbilder Sense/Garbe/Mähen/Schere angesehen; Heil-„+“ über dem Jarl (Chromium + WebKit); keine Seitenfehler.
- Teilweise mit Hilfs-Agenten (Sonnet) erstellt (Ziege/Schwein-Grafik, Heil-„+“), von mir geprüft.

## 0.7.0 — 12.12.2026
Konto: Mit deinem Konto spielst du auf Handy, Tablet und PC genau dort weiter, wo du aufgehört hast.

### Hinzugefügt
- Anmeldung (Name + Passwort) auf der Kampagnenkarte oben rechts („👤 Anmelden“ / „👤 name ☁︎“, Antippen = abmelden); bleibt 60 Tage angemeldet.
- Konto anlegen bzw. Passwort ändern nur lokal am PC: `Konto anlegen.bat` (Passwort verdeckt, nur als scrypt-Hash gespeichert). Keine Registrierung über das Internet.
- Spielstände (Kampagne, Missionen, freies Spiel) werden zusätzlich auf dem Server gespeichert (`kontodaten/`), beim Spielen spätestens alle 10 s und beim Verlassen der Seite sofort; beim Öffnen und beim Zurückkehren holt jedes Gerät den neuesten Stand.
- Ein aktives Gerät: Wer öffnet oder zurückkehrt, übernimmt. Ein anderes, noch offenes Gerät hält an und zeigt „Anderes Gerät – Hier weiterspielen“ (holt dann den neuesten Stand) – ein im Hintergrund weiterlaufendes Spiel kann so nichts überschreiben.
- Ohne Anmeldung läuft alles wie bisher nur im Browser des Geräts.
- Sicherheit (der Server ist über Tailscale öffentlich): Sitzungs-Cookie httpOnly/SameSite=Strict, ändernde Anfragen brauchen einen eigenen Kopf, Fehlversuch-Sperre (6 je Adresse / 40 insgesamt in 15 min), Größenlimits, nur Spielstand-Schlüssel erlaubt.

### Bugs
- Der Webserver lieferte bisher **jede** Datei im Projektordner aus – auch `.git`, `_altes Skaldenfeld.zip`, `backup/` und `referenz/` (über den öffentlichen Tailscale-Zugang). Jetzt nur noch Spieldateien; private Ordner und Dateien liefern 404.

### Getestet
- Alle 194 Tests grün (`node tests/lauf.js`), neu `tests/konto.test.js`: Passwort nur als Hash, Sitzungen (60 Tage, Abmelden, Passwortwechsel), Spielstände (Neueres gewinnt, nur erlaubte Schlüssel, Größenlimit), ein aktives Gerät (409 für das alte Gerät), Fehlversuch-Sperre.
- Eigener Test-Server (Port 8139, Wegwerf-Daten, Test-Konto): gesperrte Pfade 404, ohne Anmeldung 401, ohne Schutz-Kopf 403, 7. Fehlversuch 429; kein Klartext-Passwort in den Dateien.
- Zwei Geräte (Playwright): Desktop Chromium spielt → iPhone 13 (WebKit) meldet sich an und hat denselben Stand; iPhone spielt weiter → Desktop hält mit Hinweis an, „Hier weiterspielen“ → iPhone-Stand; Desktop spielt → iPhone kehrt zurück → Desktop-Stand. Falsches Passwort zeigt Meldung, Abmelden geht. WebKit meldet beim Neuladen einmal eine abgebrochene Anfrage (`/api/aktiv`) – ohne Auswirkung.
- Der laufende Server (Port 8137) wurde nicht angefasst: die Neuerungen wirken dort erst nach einem Neustart.

## 0.6.19 — 12.12.2026
Am Tablet startet die Karte im gewünschten Ausschnitt: dein Gebiet mit den Nachbarn ringsum.

### Hinzugefügt
- Tablet-Startansicht (Touch-Gerät ab 700 px Breite): Langhaus-Gebiet mit den Nachbarn ringsum, etwa 470 × 350 Karteneinheiten sichtbar, Mitte leicht nach oben versetzt – nach Sebastians Wunsch-Bild vom iPad. Passt sich an Tablet-Größe und Ausrichtung an (hochkant: gleiche Breite, mehr Karte nach oben/unten).
- Handy (Zoom wie „Hinzoomen“) und Desktop (eigenes Land samt erkundeter Nachbarn) unverändert.

### Bugs
- keine

### Getestet
- Alle 189 Tests grün (`node tests/lauf.js`).
- Browser (Playwright, Mission 1): iPad (7. Gen.) quer Zoom 2,30 / Mitte 64,298 (Wunsch-Bild: 2,30 / 70,298), iPad Pro 11 quer 2,38, iPad Pro 11 hoch 1,77 – Bilder angesehen; iPhone 13 unverändert 1,49, Desktop unverändert 1,16; keine Seitenfehler.

## 0.6.18 — 12.12.2026
Gegner-Land sieht nach seinem Herrn aus: Frost-Gebiete sind verschneit weiß, Rabenclan-Land ist rot verbrannt mit kahlen Bäumen.

### Hinzugefügt
- Prägung je Gebiet: **Frost** (Gebiete mit Lager der Frostwesen) – Boden fast weiß, Wasser vereist, Schneeverwehungen statt Grasbüscheln, Tannen mit Schnee auf jeder Astlage, Laubbäume und Büsche mit Schneehauben, Felsen kalt mit hellen Kappen.
- **Rabenclan** (sein Land, auch das ruhende Dorf in Mission 1) – rot-braun verbrannter Boden mit glimmenden Glutrissen und Asche, kahle Bäume (Nadeln/Blätter abgefallen, Stamm angekohlt, letzte rostrote Nadeln), verdorrte Büsche, dunklere Felsen. Holz fällen geht dort weiterhin.
- Erobert jemand ein Gebiet, ändert sich die Prägung mit (deins = normal grün, Raben = rot, Frost-Lager zerstört = normal).
- Die Felshöhle steht jetzt ebenfalls auf einem Schneefleck (passt ins weiße Frost-Gebiet).

### Bugs
- keine

### Getestet
- Alle 189 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): Desktop Chromium – Übersicht und Nahaufnahmen Frostsenke, Grauer Bruch, Kupferhang, Rabenfels; iPhone 13 (WebKit) – Rabenfels (nach dem Backen der Kartenstücke vollständig); keine Seitenfehler.

## 0.6.17 — 12.12.2026
Die Lager der Frostwesen passen sich ins Gelände ein – keine eckige Stellfläche mehr.

### Hinzugefügt
- Eishöhle, Eishütte und Eiszacke stehen auf einem unregelmäßigen Schneefleck mit weichem Rand (Frost breitet sich aus), die Felshöhle auf einem Geröllfleck; der Fleck überdeckt die Bauplatz-Kachel.
- Das steinerne Bauplatz-Fundament (Raute mit Eckpunkten) wird unter den Bauten der Frostwesen nicht mehr gezeichnet. Der Boden selbst bleibt unverändert (1:1 wie im Prototyp).

### Bugs
- Unter den Frost-Bauten war die quadratische Stellfläche des Bauplatzes zu sehen.

### Getestet
- Alle 189 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): Nahaufnahmen Grauer Bruch, Frostsenke, Kupferhang (Desktop Chromium) vorher/nachher verglichen; Mission 2 am iPhone 13 (WebKit) wie auf Sebastians Bild – keine eckigen Flächen mehr; keine Seitenfehler. Am Kupferhang liegt die Felshöhle im Gelände auf einem kleinen Grasfleck (2×2 Kacheln) – der Geröllfleck deckt ihn bis auf eine kleine Spitze ab.

## 0.6.16 — 12.12.2026
In einer Mission siehst du nur noch, was dort auch geht – Gesperrtes ist ausgeblendet statt mit 🔒 angezeigt.

### Hinzugefügt
- Baumenü: Gebäude, die in dieser Mission noch nicht freigeschaltet sind, erscheinen gar nicht mehr (Mission 1: keine Schmelze, Schmiede, Mine, Wachturm).
- Gebäudestufen: Die Sterne zeigen nur die Stufen dieser Mission (kein 🔒 mehr für spätere); ist die Höchststufe der Mission erreicht, steht „★ Höchste Stufe in dieser Mission erreicht.“ statt Ausbau-Vorschau auf die gesperrte Stufe.
- Kriegerhalle, Schmiede, Schmelze: Einheiten, Schmiede-Aufträge und Rezepte, für die die nötige Ausbaustufe in dieser Mission nicht möglich ist, sind ausgeblendet (Mission 1: nur Axtkrieger). Was durch Ausbau in der Mission erreichbar ist, bleibt mit Hinweis sichtbar.
- Sobald eine spätere Mission etwas freischaltet, erscheint es dort automatisch. Freies Spiel unverändert (alles offen).

### Bugs
- keine

### Getestet
- Alle 189 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – Mission 1: Baumenü mit genau den 9 freigeschalteten Gebäuden, kein 🔒, Langhaus 1 Stern + „Höchste Stufe in dieser Mission erreicht“, Kriegerhalle nur Axtkrieger; freies Spiel: alle 13 Gebäude, Ausbau auf Stufe 2, Bogenschütze mit Hinweis; keine Seitenfehler.

## 0.6.15 — 12.12.2026
Sterne und Ruhm sichtbar: Wie viel Ruhm du für ★★ und ★★★ brauchst und wofür es Ruhm gibt – im Spiel, in der Einsatzbesprechung und auf der Kampagnenkarte.

### Hinzugefügt
- Ziele-Kasten im Spiel: oben „⭐ Ruhm + aktuelle Sterne“; aufgeklappt ein Abschnitt mit Sternen, „noch X Ruhm bis ★★★“, Fortschrittsbalken mit Marke für ★★ und darunter „Ruhm bekommst du für: 🚩 Gebiet erobert +15 · ❄️ Frost-Überfall abgewehrt +10 · ⚔️ Frostkriecher besiegt +1 …“.
- Einsatzbesprechung und Kampagnenkarte: Abschnitt „Sterne“ (★ geschafft · ★★ ab … · ★★★ ab … Ruhm) mit derselben Ruhm-Liste; auf der Kampagnenkarte auch das bisher beste Ergebnis.
- Die Liste nennt nur, was es in der Mission wirklich gibt (z. B. Mission 1 ohne Rabenclan, Mission 3 mit Jarl Hrafnkel und „Gebiet gehalten“, Frostpass mit „Ahnenstein besitzen +1/min“).
- Fehlende Sterne werden grau statt als ☆ gezeigt (☆ war in kleiner Schrift kaum von ★ zu unterscheiden).

### Bugs
- keine

### Getestet
- Alle 189 Tests grün (`node tests/lauf.js`), neu: „Sterne sichtbar machen …“ (Stand zum nächsten Stern; Ruhm-Quellen je Mission 1/3/4).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – Kampagnenkarte, Einsatzbesprechung und Ziele-Kasten angesehen; keine Texte wie null/NaN, keine Seitenfehler.

## 0.6.14 — 12.12.2026
Kriegerhalle ohne Warteschlange: Wer an der Halle ankommt, wird sofort zum Krieger.

### Hinzugefügt
- „Ausbilden“ schickt sofort einen freien Siedler zur Kriegerhalle – sobald er dort ist, kommt er als Krieger heraus. Keine Ausbildungszeit und keine Warteschlange mehr; mehrere Siedler laufen gleichzeitig los (keine Grenze von 5, nur freie Siedler und Rohstoffe zählen).
- Fenster der Kriegerhalle: statt „Warteschlange“ der Abschnitt „Unterwegs zur Halle“ (verschwindet, wenn alle da sind); die ⏱-Zeit beim Ausbilden entfällt.
- Hängt ein Siedler unterwegs fest, wird er nach 30 s trotzdem Krieger (Notfall); ohne sichtbare Figuren (Tests, Vorspulen) zählt die Laufzeit vom Langhaus zur Halle.

### Bugs
- keine
- Laufende Spielstände: bereits bestellte Krieger werden nach dem Laden wie neue behandelt (Siedler läuft hin).

### Getestet
- Alle 188 Tests grün (`node tests/lauf.js`), neu: „Kriegerhalle ohne Warteschlange …“ (6 gleichzeitig, sofort bei Ankunft, Notfall nach 30 s); Bewohner-Test: Siedler ist sofort bei Ankunft Krieger, aus einem Siedler genau ein Krieger.
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – 3 Krieger bestellt, alle 3 Siedler laufen zugleich los und werden in dem Moment Krieger, in dem sie an der Tür sind (nach ca. 4 s); Fenster zeigt „Unterwegs zur Halle“ und danach nichts mehr; keine Seitenfehler.

## 0.6.13 — 12.12.2026
Die Gegner haben jetzt sichtbare Lager: Eishöhlen und Eishütten der Frostwesen, ein fertiges Dorf des Rabenclans.

### Hinzugefügt
- Lager der Frostwesen: In jedem Wächter-Gebiet stehen eigene Bauten – in den Frostgebieten **Eishöhle** (dunkler Schlund mit glühenden Augen und kaltem Hauch), **Eishütte** (Iglu aus Eisblöcken) und **Eiszacke** (glühende Frost-Kristalle); beim Höhlenwicht eine **Felshöhle** mit Knochen vor dem Eingang. Alles im Code gezeichnet.
- Die Frost-Überfälle kommen **aus den Eishöhlen** (Sammelpunkt vor dem Höhleneingang). Eroberst du ein Gebiet, sind die Bauten dort zerstört und die Bauplätze frei („🧊 Die Eishöhle … ist zerstört“). Ist keine Eishöhle mehr übrig, gibt es **keine Frost-Überfälle mehr** („🔥 Keine Eishöhle mehr“).
- Ruhender Rabenclan (Mission 1: Rabenfels noch gesperrt): Sein Dorf steht trotzdem – Langhaus, Kriegerhalle, Wohnhaus. In den späteren Missionen baut der Clan wie bisher selbst; übernimmt er ein Lager der Frostwesen, sind deren Bauten dort weg.
- Gebietsfenster: Abschnitt „Bauten der Frostwesen“ (Eishöhle = Ursprung der Überfälle) auch bei neutralen Lagern; freie Bauplätze zählen Gegner-Bauten nicht mehr als frei.
- Laufende Spielstände bekommen die Lager beim Laden nachträglich.

### Bugs
- Wächter standen zum Teil auf einem bebauten Feld (auch schon beim Raben-Langhaus) und blieben dort hängen – sie werden jetzt aufs nächste freie Feld gesetzt.

### Getestet
- Alle 187 Tests grün (`node tests/lauf.js`), neu: „Lager der Gegner …“ und „Frost-Überfälle kommen aus der Eishöhle … ohne Eishöhle keine Überfälle mehr“; Raben-Test prüft, dass übernommene Lager keine Frost-Bauten behalten (Gegenprobe: ohne Aufräumen rot).
- Simulation aller Missionskarten (Mission 1, 3, 4, 5, je 700 s): kein Wächter auf einem Bau-Feld, Überfälle starten vor der Eishöhle.
- Browser (Playwright): Mission 1 auf Desktop Chromium und iPhone 13 (WebKit) – Frostsenke, Grauer Bruch, Kupferhang und Rabenfels angesehen, Gebietsfenster geprüft; keine Seitenfehler.

## 0.6.12 — 12.12.2026
Am Viehhof wird jetzt gemolken, geschoren und ab und zu geschlachtet – keine Spitzhacke mehr.

### Hinzugefügt
- Bauern am Viehhof arbeiten an den Tieren: Kuh melken (sitzend mit Eimer, ca. 6,5 s), Schaf scheren (mit Schere, ca. 5 s) und tragen danach Milch (Eimer) bzw. Wolle (Bündel auf dem Rücken) zum Hof.
- Ab und zu wird ein Tier geschlachtet: Der Bauer führt es zum Stall, drinnen wird geschlachtet, heraus kommt er mit Fleisch. Höchstens ein Tier je Hof fehlt; nach 60 s kommt Nachwuchs.
- Während gemolken/geschoren wird, steht das Tier still; neue Werkzeuge „Schere“ und „Messer“.
- Ohne Vieh (z. B. Hof noch im Aufbau beim Rabenclan) arbeiten die Bauern weiter wie auf dem Feld.

### Bugs
- keine
- Nur Anzeige (Begleit-Simulation): Seite neu laden genügt, Spielstände bleiben gültig.

### Getestet
- Alle 185 Tests grün (`node tests/lauf.js`), neuer Test „Viehhof-Arbeit“ (melken, scheren, Milch/Wolle, Schlachten, keine Hacke, Kuh steht beim Melken).
- Browser (Playwright): Desktop Chromium und iPhone 13 (WebKit) – melken, scheren, Stall, Milch und Wolle tragen beobachtet, Nahaufnahmen angesehen; keine Seitenfehler.

## 0.6.11 — 12.12.2026
Am Handy startet die Karte nah an deiner Siedlung statt weit herausgezoomt.

### Hinzugefügt
- Startansicht auf schmalen Bildschirmen (Handy): Zoom wie „Hinzoomen“ auf ein Gebiet, Mitte zwischen Langhaus und Gebietsmitte – Siedler, Gebäude, Feuer und Jarl sind sofort zu sehen. Desktop unverändert (eigenes Land samt erkundeter Nachbarn). „⌂“ zeigt weiterhin die ganze Karte.

### Bugs
- keine
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 184 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): Mission 1 gestartet und neu geladen – iPhone 13 und iPhone SE (WebKit) Zoom 1,49 statt 0,79, Siedlung mittig (Bilder angesehen, entspricht Sebastians Wunsch-Bild); Desktop Chromium unverändert 1,16; keine Seitenfehler.

## 0.6.10 — 12.12.2026
Lagekarte im Film auch am Handy gut lesbar.

### Hinzugefügt
- keine neuen Funktionen

### Bugs
- Im Hochformat schrumpfte die Lagekarte zu einem kleinen Haufen in der Mitte, Namen überlappten. Jetzt: Karte in der Höhe gestreckt (Himmelsrichtungen bleiben – Norden oben), Kreise und Schrift passen sich der Bildschirmgröße an, Namen weichen nach oben aus, wenn darunter ein Gebiet liegt; die Karte reicht bis knapp über den Untertitel (Textband wird vorab berechnet, auf kleinen Handys etwas kleinere Schrift); Kartenrahmen unter „Überspringen“, Kompass unten links. Desktop praktisch unverändert.
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 184 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): Lagekarten von Mission 1 (Lage, Ziele) und Mission 5 auf iPhone 13, iPhone SE, iPad Pro 11 (WebKit) und Desktop Chromium angesehen – keine Überlappungen von Knopf/Kompass, Namen lesbar; keine Seitenfehler.

## 0.6.9 — 11.12.2026
Fehler behoben: Auf der Kampagnenkarte stand bei Mission 1 und 5 „nullnull“.

### Hinzugefügt
- keine neuen Funktionen

### Bugs
- Bei Missionen ohne neue Freischaltungen (1 und 5) schrieb der Detailbereich zweimal „null“ unter die Ziele (leere Einträge wurden als Text eingesetzt). Jetzt werden leere Einträge weggelassen.
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 184 Tests grün (`node tests/lauf.js`).
- Browser (Playwright, iPhone 13 WebKit und Desktop Chromium): Suche nach „null/undefined/NaN/[object Object]“ in allen Texten der Kampagnenkarte (alle 5 Missionen), Einsatzbesprechung, Gebietsfenster (Espenwald, Weidegrund, Grauer Bruch, Rabenfels), Langhaus und Bauplatz → nichts gefunden. Selbsttest der Suche und Gegenprobe mit dem alten Stand (findet „null“ bei Mission 1 und 5) bestätigen, dass die Prüfung greift.

## 0.6.8 — 11.12.2026
Kampagnenkarte am Handy kompakt – kein langes Scrollen mehr.

### Hinzugefügt
- Am Handy: Missionen als eine Reihe runder Abzeichen (Nummer, darunter Sterne oder Schloss) statt fünf großer Zeilen; der Titel steht im Detailbereich direkt darunter. Kopf und Clan-Leiste kleiner (Fähigkeiten in einer wischbaren Zeile), Story auf den ersten Absatz gekürzt mit „Weiterlesen ▾“, „▶ Mission starten“ bleibt unten immer sichtbar. Desktop unverändert.

### Bugs
- Gesperrte Missionen zeigten das Schloss doppelt („🔒 🔒 Gesperrt“).
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 184 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): iPhone 13 und iPhone SE (WebKit) – Missionsreihe 63 px hoch, „Mission starten“ ohne Scrollen sichtbar (auch nach Wechsel auf Mission 2), „Weiterlesen“ klappt die Story auf, Antippen wählt die Mission; Desktop Chromium unverändert; kein doppeltes Schloss; keine Seitenfehler.

## 0.6.7 — 11.12.2026
Film passt zur Mission (Lagekarte mit Gegnern und Zielen); neue Titelschrift statt der Pixel-Schrift.

### Hinzugefügt
- **Lagekarte im Film:** gezeichnete Karte des Missionsgebiets, so ausgerichtet wie im Spiel (Norden = oben) – Langhaus, Wächter-Lager (Frostkriecher, Höhlenwicht, Fjordbestie), Rabenclan, freie Gebiete, Kompass. Szene „Lage“ hebt Start und Gegner hervor, Szene „Ziele“ zieht Pfeile vom Langhaus zu den Zielgebieten (nummeriert wie die Missionsziele).
- **Mission 1** erzählt jetzt, was dich erwartet: im Norden die Wächter-Lager (von dort auch die Frost-Überfälle), im Süden die Rabenbanner am Rabenfels (Weg noch versperrt), und die Ziele – 8 Bürger, Weidegrund direkt südlich besetzen, Grauen Bruch im Norden erobern.
- Missionen 2–5 bekommen am Filmende automatisch eine Ziel-Karte aus ihren Zielen.
- **Schrift „Grenze Gotisch“** (nordisch-kantig, glatt) statt der Pixel-Schrift „Jersey 15“ für Titel, „Pause“, Kampagne, Missionstitel, Fenster-Überschriften und Film (Auswahl von Sebastian aus 6 Vorschlägen).

### Bugs
- Die Pixel-Schrift wirkte verpixelt.
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 184 Tests grün (`node tests/lauf.js`).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Mission 1 – Lagekarte „Lage“ und „Ziele“ (Pfeile zu Weidegrund und Grauem Bruch) angesehen, Mission 3 mit automatisch angehängter Ziel-Karte; Schrift auf Kampagnenkarte, Kopfzeile, Pause-Schild und Filmtitel geladen und angezeigt (document.fonts.check); keine Seitenfehler. Einen Fehler beim Einbau (Kartenposition) gefunden und behoben.

## 0.6.6 — 11.12.2026
Der Film gehört fest zum Missionsstart – kein eigener Film-Knopf mehr.

### Hinzugefügt
- keine neuen Funktionen

### Bugs
- Knopf „🎬 Film ansehen“ auf der Kampagnenkarte entfernt: Der Film läuft beim Start einer Mission („▶ Mission starten“, „↻ Neu beginnen“, „↻ Neu“) automatisch zuerst, danach die Einsatzbesprechung. Beim „Weiterspielen“ eines gespeicherten Spiels kommt er nicht noch einmal.
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 184 Tests grün (`node tests/lauf.js`).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Kampagnenkarte zeigt nur „▶ Mission starten“; Mission 1 starten → zuerst der Film (Einsatzbesprechung noch nicht sichtbar), nach dem Film die Einsatzbesprechung; keine Seitenfehler.

## 0.6.5 — 11.12.2026
Ordner ganz aufgeräumt: nur noch, was das neue Skaldenfeld braucht.

### Hinzugefügt
- `ASSETS.md` beschreibt jetzt das neue Spiel (Schriften, selbst gezeichnete Karte/Gebäude/Figuren/Einheiten/Filme/Logo, Emoji als Platzhalter, To-dos vor einem Verkauf).

### Bugs
- Entfernt (nach Rückfrage): `referenz/Skaldenfeld.zip` und die alten Protokolle `logs/` (beide vorher ins Archiv `_altes Skaldenfeld.zip` aufgenommen), `.remote_config.json`, leere Helfer-Ordner, die ungenutzte Feedback-/Fehler-Schnittstelle des alten Spiels im Server (wirkt nach dem nächsten Server-Neustart). Behalten: Datensicherung (backup/ + Datensicherung.bat), start.bat.
- Server-Kommentar nannte Port 8080 statt 8137.

### Getestet
- Alle 184 Tests grün (`node tests/lauf.js`).
- Archiv geprüft (217 Dateien, unbeschädigt, enthält das alte Projektpaket und die Protokolle).
- Geänderter Server als Kopie auf Port 8199 gestartet: Startseite, heerfahrt.html, Manifest (richtiger Typ), Skripte, sw.js → 200; alte Schnittstelle → 404; Kopie danach beendet.
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): `/` → Kampagne, Mission mit Film, freies Spiel; keine fehlenden Dateien, keine Seitenfehler.

## 0.6.4 — 11.12.2026
Nachtrag zu 0.6.3: Der Commit von 0.6.3 enthielt nur das Entfernen der alten Dateien, nicht die zugehörigen Anpassungen – diese Version ist der vollständige, lauffähige Stand des Aufräumens.

### Hinzugefügt
- Alles aus 0.6.3 (siehe dort), jetzt vollständig: Testliste nur noch mit den Tests des neuen Spiels, `index.html` als Weiterleitung, Kopfzeilen-Link „🗺 Kampagne“, neue README, Archiv in .gitignore.

### Bugs
- Stand v0.6.3 (Git-Tag) ist unvollständig: Dort fehlen die Anpassungen, der Testlauf bricht ab (er lädt die entfernten Tests). Bitte v0.6.4 verwenden. Ursache: Beim Vormerken der Dateien scheiterte ein Git-Befehl an der Schreibweise eines Ausschlusses, der Commit lief trotzdem.
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 184 Tests grün (`node tests/lauf.js`).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): `/` → Kampagne, Mission mit Film, freies Spiel; keine fehlenden Dateien, keine Seitenfehler (geprüft am Arbeitsstand, der jetzt committet ist).

## 0.6.3 — 11.12.2026
Aufgeräumt: Das alte Rollenspiel ist archiviert, im Ordner liegt nur noch das neue Skaldenfeld.

### Hinzugefügt
- Archiv `_altes Skaldenfeld.zip` im Skaldenfeld-Ordner: vollständiger, lauffähiger Stand v0.6.2 (altes Rollenspiel + Heerfahrt; nur lokal, zusätzlich Git-Tag `v0.6.2`).
- `index.html` leitet auf `heerfahrt.html` weiter (Start über `http://localhost:8137` und den Tailscale-Link ohne Pfad); der Kopfzeilen-Link heißt jetzt „🗺 Kampagne“.
- README beschreibt das neue Spiel (Seiten-Adressen, App, Aufbau).

### Bugs
- keine
- Entfernt (nach Rückfrage): welt.html; Darstellung spiel, spielwelt, weltgrafik, grafik, anmeldung, intro, wachter; Logik auftraege, hitze, inventar, kamera, kampf, konten, levelkurve, schmieden, skills, spielerdaten, story, wachter, wegfindung, weltkarte; Daten auftraege, gegenstaende, karte, material, monster, ressourcen, rezepte, schmelzen, skills; die zugehörigen 15 Tests + _smoke.mjs; alte Mockups/Design-Übergaben in referenz/ (Konzept bleibt); „Gui Design Skaldenfeld.zip“. Behalten: Server, start.bat, Datensicherung, logs, ASSETS.md.

### Getestet
- Alle 184 Tests des neuen Spiels grün (`node tests/lauf.js`; die 113 Tests des alten Rollenspiels sind mit ihm archiviert).
- Archiv geprüft (214 Dateien, unbeschädigt, enthält index.html, spiel.js, welt.html …).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): `/` → heerfahrt.html (Kampagne), Mission startet mit Film, freies Spiel läuft; keine fehlenden Dateien (kein 404), keine Seitenfehler.

## 0.6.2 — 11.12.2026
Film vor jeder Mission: animierte Zwischensequenz mit Text, danach die Einsatzbesprechung.

### Hinzugefügt
- Vor jeder Mission läuft ein kurzer Film (Canvas-Animation im Spielstil, offline, kein Video-Download) mit Untertiteln: Mission 1 beginnt mit dem Prolog (das Herdfeuer erlischt, der Frost kriecht heran, die versiegelte Pforte, der Zug nach Süden, das neue Dorf), die übrigen mit eigenen Bildern (Erzberg mit Spitzhacke, Rabenbanner und kreisende Raben, Esse, Wachtürme vor dem Rabenfels, Schneesturm am Pass, das Frostherz, das glühende Gluttal, das brechende Siegel). Am Ende eine Titelkarte mit „Zur Einsatzbesprechung ▶“.
- Antippen = nächste Szene, „Überspringen ⏭“ jederzeit; Fortschrittsbalken oben. Der Film läuft einmal je Missionsstart (nach „↻ Neu“ wieder); auf der Kampagnenkarte „🎬 Film ansehen“.

### Bugs
- keine
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 297 Tests grün (`node tests/lauf.js`).
- Browser (Playwright): alle 5 Missionsfilme auf Desktop Chromium Szene für Szene durchgeklickt (Bilder angesehen), Mission 1 und 4 auf iPhone 13 WebKit; Spiel steht währenddessen (Pause), Titelkarte mit Knopf, danach Einsatzbesprechung; keine Seitenfehler. Fehler auf der Titelkarte (Untertitel zeigte Programmtext) gefunden und behoben.

## 0.6.1 — 11.12.2026
Ausgebaute Gebäude sehen anders aus; am Viehhof grasen Kühe und Schafe.

### Hinzugefügt
- Ausbaustufen sichtbar: Stufe 2 steht auf einer Steinplatte, die höchste Stufe auf einem höheren Sockel mit Goldkante und zwei Eckpfeilern mit Goldkappe (Rabenclan: rot) – für Langhaus, Wohnhaus, Holzfäller, Jäger, Viehhof, Lager, Kriegerhalle, Getreidefarm, Schmiede, Steinbruch (Pflaster); Fischer St. 2 zusätzlich mit Steg, Fischkisten und Laterne. Mine, Wachturm und Schmelze waren schon deutlich verschieden.
- Viehhof mit Kühen und Schafen (St. 1: je 2, St. 2: je 3, St. 3: je 4): grasen, stehen und ziehen langsam um den Hof, nur auf deinem Land, werden nicht gejagt, verschwinden beim Abriss/Landverlust; auch beim Rabenclan. Reine Anzeige (Wirtschaft unverändert).

### Bugs
- keine
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 297 Tests grün (`node tests/lauf.js`), neu (7): Tiere je Stufe und nah am Hof, Umherziehen nur auf eigenem Land, keine Jagd, Abriss/Ausbau, deterministisch, Rabenclan-Hof, Wirtschaft unverändert und Laufzeit.
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Viehhof St. 1 und St. 3 → 12 Tiere (Kühe und Schafe) sichtbar; Wohnhaus St. 1 und St. 3 nebeneinander klar unterscheidbar; keine Seitenfehler. (Umgesetzt von einem Hilfs-Agenten, zusammengeführt und nachgeprüft.)

## 0.6.0 — 11.12.2026
Etappe 5: Kampagne „Glut unter dem Frost“ – Heerfahrt Espenhain mit 5 Missionen, Ruhm, Sternen, Jarl-Fähigkeiten; App-Einladung.

### Hinzugefügt
- **Kampagnenkarte** als Startseite (heerfahrt.html): 5 Missionen als Weg mit Sternen, Schlössern und „Weiterspielen“, Clan-Ruhm und Jarl-Fähigkeiten, Story-Text, Ziele und „Neu in dieser Mission“; „Freies Spiel“ bleibt erreichbar (`?karte=espenhain_tal`).
- **5 Missionen:** 1 Ankunft im Espenhain (Dorf, Weidegrund, Grauer Bruch) · 2 Erz am Kupferhang (Schmelze, Schmiede, Bronze-Ausrüstung) · 3 Der Rabenfels (Hrafnkel besiegen) · 4 Der Frostpass (neue Winterkarte: Eisen, Frostherz) · 5 Das Gluttal-Siegel (neue Karte: Siegel öffnen mit Eisen, Stein und Ruhm). Jede Mission fängt neu an; Freischaltungen (Gebäude und Stufen) wachsen von Mission zu Mission.
- **Einsatzbesprechung** vor dem Start (Spiel pausiert), **Ziele-Kasten** oben (Haken, Fortschritt, Ruhm; am Handy aufklappbar), Meldungen bei erfüllten Zielen.
- **Ruhm:** für Eroberungen, abgewehrte Überfälle, gehaltene Gebiete, besiegte Gegner (Hrafnkel +25) und den Hain der Ahnen; bestimmt die Sterne (★ geschafft, ★★/★★★ ab Ruhm-Schwelle) und wächst zum Clan-Ruhm (nur Verbesserungen zählen).
- **Jarl-Fähigkeiten** über Clan-Ruhm: 📯 Schlachtruf (ab 50: +30 % Schaden in 4 Feldern, 15 s) und 💚 Heilung (ab 150: heilt die Hälfte der Lebenspunkte über 8 s); Knöpfe neben „Armee“ mit Abklingzeit.
- **Sieg/Niederlage:** Abschluss-Fenster mit Sternen, Ruhm, neuen Freischaltungen und Story-Nachwort; Niederlage, wenn dein Langhaus-Gebiet fällt („Neu versuchen“).
- **Winter** (Mission 4): Nahrung −40 %, leiser Schneefall über der Karte (steht in der Pause still).
- **App-Einladung:** erscheint auf Handy/Tablet von selbst auf der Startseite (iPhone/iPad: Pfeil auf Safaris Teilen-Knopf, Schritte, „Teilen-Menü öffnen“; Android: „Installieren“); „Später“ = 7 Tage Ruhe, „Nicht mehr zeigen“; jederzeit über 📲.

### Bugs
- Ziele-Kasten zeigte zugeklappt „null“ (iPhone).
- Testseite heerfahrt-probe.html lädt jetzt das freie Spiel.
- Nur Frontend und Spiellogik: Seite neu laden genügt. Spielstände der Missionen getrennt (`skaldenfeld-mission-<id>`), Kampagnen-Fortschritt in `skaldenfeld-kampagne`.

### Getestet
- Alle 290 Tests grün (`node tests/lauf.js`), u. a. Missionen/Kampagne/Ruhm/Siegel/Fähigkeiten/Winter.
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit), ganzer Ablauf: Kampagnenkarte (Mission 1 offen, Rest gesperrt) → Mission starten → Einsatzbesprechung (Pause) → Los → Ziele 0/3 → Ziele erfüllt → Sieg ★★★, Clan-Ruhm 0 → 70, „Neue Fähigkeit: Schlachtruf“ → Kampagne: Mission 2 offen mit „Mine bis Stufe 2, Schmelze, Schmiede“ → Mission 2: Schmelze freigeschaltet, Schlachtruf-Knopf → Niederlage (Langhaus-Gebiet überrannt) → Mission 4 mit Winter; keine Seitenfehler.
- App-Einladung auf iPhone, iPad, Android (von selbst, Pfeil bei Apple, „Später“ wirkt nach dem Neuladen, 📲 öffnet sie wieder) und Desktop (kein Automatismus); „Teilen-Menü öffnen“ nur im echten Safari prüfbar (nicht geprüft).
- **Nicht geprüft:** alle 5 Missionen vollständig durchgespielt und balanciert – bitte beim Spielen Rückmeldung geben.

## 0.5.13 — 11.12.2026
Erz-Kette (Schmelze, Schmiede, Bronze-/Eisen-Ausrüstung), App-Knopf, Alarm im ganzen Gebiet, Grenzfrieden, Rabenclan baut eroberte Gebiete aus, Langhaus-Gebiet kann fallen; dazu die Missionslogik der Etappe 5 (noch ohne Oberfläche).

### Hinzugefügt
- **Erz-Kette:** Schmelze (St. 1: 1 Kupfererz + 1 Zinnerz → 1 Bronze; St. 2: Eisenerz → Eisen, wechselt ab) und Schmiede („Bronze-Ausrüstung“ 20 Bronze + 30 Holz, 40 s → deine Krieger, Bogenschützen und der Jarl +2 Angriff/+1 Rüstung; „Eisen-Ausrüstung“ 20 Eisen + 30 Holz, 60 s → +4/+2), sichtbar an Helmen und Waffen. Die Mine fördert Kupfer und Zinn im Wechsel. Neue Waren Bronze und Eisen. Im freien Spiel freigeschaltet (alter Spielstand: einmal „↻ Neu“).
- **📲 App-Knopf** oben: Android/Chrome öffnet den Installationsdialog; iPad/iPhone zeigt die Schritte (Safari → Teilen → „Zum Home-Bildschirm“). Ein Service Worker (ohne Zwischenspeicher) macht das Spiel installierbar. Als App geöffnet verschwindet der Knopf.
- **Alarm im ganzen Gebiet:** Kommt ein Gegner in dein Gebiet, laufen ALLE deine Einheiten ohne Befehl dort hin (Krieger, Bogenschützen, Jarl – egal wie weit) und danach zurück auf ihren Posten. Das Siedler-Aufgebot startet bei jedem Gegner, nicht nur bei Frost.
- **Grenzfrieden:** Ohne Befehl greift niemand über die Grenze an – weder deine Krieger (z. B. an der Kriegerhalle) noch Wächter oder Rabenkrieger; Wachtürme schießen nur auf Gegner in deinem Land. Gekämpft wird bei deinem Befehl, im eigenen Land, im Gebiet, das man gerade erobert, und in Notwehr (wenn man getroffen wurde).
- **Rabenclan baut eroberte Gebiete zügig aus:** Beute aus deinen zerstörten Gebäuden (Hälfte der Baukosten), Startvorrat je neuem Gebiet, bis zu 2 Bauten je Entscheidung, etwas mehr Holz; sein Heer bleibt auf höchstens 16 Krieger begrenzt.
- **Langhaus-Gebiet kann fallen** (Grundlage der Niederlage): der Rabenclan kann es erobern, ein Frost-Überfall kann es überrennen (30 s ungestört). Meldung im freien Spiel.
- **Etappe 5 – Logik (Oberfläche folgt):** Kampagne „Glut unter dem Frost“ mit 5 Missionen (Daten, Freischaltungen, Ziele, Ruhm, Sterne, Sieg/Niederlage, Siegel), zwei neue Karten Frostpass (Winter) und Gluttal, Winter (Nahrung −40 %), Jarl-Fähigkeiten Schlachtruf und Heilung.

### Bugs
- An der Grenze gingen ständig Kämpfe los (Krieger an der Kriegerhalle griffen Wächter jenseits der Grenze an, umherstreifende Wächter griffen über die Grenze an).
- Der Rabenclan baute in eroberten Gebieten nur ein Gebäude.
- Ohne Langhaus hing ein laufender Frost-Überfall fest (zog nicht ab).
- Nur Frontend und Spiellogik: Seite neu laden genügt.

### Getestet
- Alle 290 Tests grün (`node tests/lauf.js`), neu u. a.: Erz-Kette (13), Karten Frostpass/Gluttal (26), Missionen/Kampagne/Ruhm/Siegel/Fähigkeiten/Winter (9), Alarm im ganzen Gebiet mit Rückkehr auf den Posten, Aufgebot gegen Rabenkrieger, Grenzfrieden (auf Abstand und Schulter an Schulter), KI baut neue Gebiete binnen 3 min aus (Heer ≤ 16), Frost überrennt das unverteidigte Langhaus-Gebiet und zieht ab, Arbeit ruht während einer Eroberung.
- Nachgespielt (Node, 30 min): neue Raben-Gebiete nach 3 min voll bebaut (vorher 0–1 Gebäude), Rabenkrieger 16 (vorher 15).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Schmelze macht Bronze, Schmiede zeigt beide Ausrüstungen, 15 min vorgespult; App-Knopf auf Desktop, iPhone, iPad und Android (Anleitung je Gerät, Kopfzeile ohne Überlauf, Service Worker angemeldet); keine Seitenfehler. Erz-Kette, Karten: von Hilfs-Agenten gebaut, zusammengeführt und nachgeprüft.

## 0.5.12 — 11.12.2026
Logo und App-Symbol – fürs Browser-Tab und als Web-App auf dem Startbildschirm.

### Hinzugefügt
- Logo „Glut unter dem Frost“: glühende Flamme vor einem Frostkristall im goldenen Runenring auf Nachtblau (`icons/logo.svg`, dazu `logo-maskierbar.svg` für Startbildschirme).
- Symbole in allen Größen: Browser-Tab (SVG, 32/16 px), iPhone-Startbildschirm (`apple-touch-icon.png` 180 px), Web-App/Android (192/512 px, maskierbar 512 px).
- Web-App-Manifest (`manifest.webmanifest`): Name „Skaldenfeld“, startet mit heerfahrt.html, Vollbild ohne Browserleiste („standalone“), Farben passend zum Spiel. Eingebunden in heerfahrt.html, index.html und welt.html.
- Spielserver kennt den Dateityp für Manifeste (wirkt nach dem nächsten Server-Neustart; Browser lesen das Manifest auch vorher).

### Bugs
- keine
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 237 Tests grün (`node tests/lauf.js`).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit) auf heerfahrt.html und index.html: alle 5 Symbol-/Manifest-Links und alle Manifest-Symbole laden mit HTTP 200, Manifest gültig („Skaldenfeld → heerfahrt.html“); keine Seitenfehler. Logo in 512 px und 32 px angesehen (Flamme und Ring auch klein erkennbar).
- Tailscale-Link erreichbar (HTTP 200) und liefert die neuen Symbole aus.

## 0.5.11 — 11.12.2026
Beim Ausbau siehst du, was die nächste Stufe besser macht.

### Hinzugefügt
- Abschnitt „Ausbau auf Stufe X“ zeigt „Das wird besser:“ mit alt → neu (neu grün): Arbeitsplätze, Ertrag je Arbeiter und voll besetzt (z. B. Holz 12 → 21/min), Wohnplätze, Lagerplatz je Ware, neu ausgebildete Einheiten (Kriegerhalle: Bogenschütze), beim Wachturm Lebenspunkte, Schaden, Rüstung, Reichweite. Auch bei noch gesperrten Stufen sichtbar.

### Bugs
- keine
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 237 Tests grün (`node tests/lauf.js`).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Holzfäller (Arbeitsplätze 2 → 3, Ertrag 6 → 7/min, voll besetzt 12 → 21/min), Langhaus (Wohnplätze 5 → 8, Lager 100 → 160), Kriegerhalle (Bogenschütze), Wachturm (LP 300 → 450, Schaden 8 → 11, Rüstung 4 → 5, Reichweite 4,5 → 5 Felder); keine Seitenfehler.

## 0.5.10 — 11.12.2026
Seitenfenster friert nicht mehr ein – es zeigte z. B. „Weidegrund neutral“, während der Rabenclan ihn eroberte.

### Hinzugefügt
- keine neuen Funktionen

### Bugs
- Das Gebiets-/Gebäudefenster wird nicht neu geschrieben, solange ein Finger oder die Maus darauf drückt. Ging das Loslassen verloren (aus dem Fenster gezogen, App-Wechsel, Screenshot), blieb es dauerhaft auf dem alten Stand – etwa „Weidegrund: Neutral – Besetzen“, obwohl er dir gehörte und der Rabenclan ihn gerade eroberte. Jetzt höchstens 1,5 s Sperre; Loslassen außerhalb, Fensterwechsel und App-Wechsel heben sie ebenfalls auf.
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 237 Tests grün (`node tests/lauf.js`).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Fenster gedrückt, Loslassen „verloren“, Weidegrund geht an den Rabenclan → nach 2,5 s zeigt das Fenster „Rabenclan“; mit dem alten Stand blieb es auf „Neutral“ (Fehler nachgestellt).
- Raben-Angriff auf den Weidegrund live nachgestellt (Tempo 4): Angriff, Zähler 30 s, Übernahme – funktioniert; keine Seitenfehler.

## 0.5.9 — 11.12.2026
Der Rabenclan bebaut jetzt auch eroberte und besetzte Gebiete.

### Hinzugefügt
- Nach seiner Startliste nutzt der Rabenclan jeden freien Bauplatz: das Gebäude, das dort passt (Holz → Holzfäller, Stein → Steinbruch, Wasser → Fischer, Weide → Hof, Wild → Jäger, freie Felder → Getreidefarm), bevorzugt für den Rohstoff, der ihm gerade fehlt, und mit gutem Standort; Wohnhäuser nur maßvoll (höchstens 1 je 2 Produktionsgebäude + 1), auf kahlem Fels ein Lagerhaus.
- Wartet ein Bau aufs Holz und steht schon ein einsatzfähiges Heer, spart er, statt weiter Krieger auszubilden. Fischerhütten bringen ihm jetzt auch Nahrung.

### Bugs
- Der Rabenclan baute nach den ersten 9 Gebäuden nichts mehr – eroberte Gebiete (z. B. Fjordküste) blieben leer. Außerdem prüft er jetzt Wasser/freie Felder, bevor er Fischer oder Getreidefarm setzt.
- Nur Spiellogik: Seite neu laden genügt.

### Getestet
- Alle 237 Tests grün (`node tests/lauf.js`), neu: in jedem länger gehaltenen Raben-Gebiet steht ein fertiges Gebäude, ≥ 60 % seiner Bauplätze belegt, Heer bleibt im Rahmen.
- Nachgespielt (Node, 40 min passiv): vorher 9 von 19 Raben-Bauplätzen belegt (Fjordküste, Kupferhang leer), jetzt alle; Rabenkrieger gleich viele (15 vorher/nachher).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): nach 25 min Vorspulen Fjordküste mit Haus und 2 Fischerhütten, Raben-Leute fischen dort; keine Seitenfehler.

## 0.5.8 — 11.12.2026
Frost-Überfälle werden nicht mehr von Welle zu Welle stärker.

### Hinzugefügt
- Jede Frost-Welle kommt mit gleich vielen Frostkriechern (2); je Mission über die Karte (ki.frost.basis/zuwachs) einstellbar.
- Geladene Spielstände übernehmen immer die aktuellen KI-Werte (Balance-Änderungen wirken auch in laufenden Spielen; der Spielfortschritt bleibt).

### Bugs
- keine
- Nur Spiellogik: Seite neu laden genügt (laufende Spiele werden beim Laden angepasst).

### Getestet
- Alle 236 Tests grün (`node tests/lauf.js`), angepasst: alle Wellen gleich groß; neu: alter Spielstand (Zuwachs 1, Welle 5) bekommt beim Laden Zuwachs 0, Welle 6 ist so groß wie Welle 1.
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): alten Spielstand gespeichert und neu geladen → Zuwachs 0, Welle bleibt 5, nächste Welle mit 2 Frostkriechern; keine Seitenfehler.

## 0.5.7 — 11.12.2026
Kriegerhalle: Ein Siedler läuft hin, geht hinein und kommt als Krieger heraus.

### Hinzugefügt
- Ausbilden reserviert einen freien Siedler für die Halle: Er läuft sichtbar zur Kriegerhalle und geht hinein; erst wenn die Ausbildung fertig ist, wird aus dem Siedler der Krieger (vorher wurde er sofort abgezogen und war einfach weg). Jeder Rekrut in der Warteschlange geht so zur Halle.
- Reservierte Siedler zählen nicht mehr als frei; wird die Halle abgerissen, sind sie wieder frei.

### Bugs
- Gemischte Zeilenenden (CRLF/LF) nach der Zusammenführung vereinheitlicht (nur Arbeitskopie, Inhalt unverändert).
- Nur Frontend und Spiellogik: Seite neu laden genügt.

### Getestet
- Alle 235 Tests grün (`node tests/lauf.js`), neu: Rekrut läuft zur Halle, geht an der Tür hinein, nach der Ausbildung Siedler −1, genau diese Figur verschwindet, Krieger da; Ausbildungstest angepasst (Siedler erst bei Fertigstellung abgezogen, sofort reserviert).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Krieger ausgebildet → Rekrut läuft vom Feuer zur Halle, geht hinein, danach Siedler 4 → 3, Figuren 4 → 3, ein Krieger; keine Seitenfehler.

## 0.5.6 — 11.12.2026
Der Rabenclan hat sichtbare Leute: Arbeiter, Bauarbeiter, Lagerfeuer.

### Hinzugefügt
- Raben-Siedler (dunkle/blutrote Kittel, Schärpe, teils Helm) leben auf dem Land des Rabenclans: sitzen am Feuer vor seinen Häusern, gehen zu seinen Gebäuden und arbeiten dort (Holz fällen, jagen, Stein hacken, Felder), je KI-Baustelle hämmern zwei Bauarbeiter. Anzahl = Bevölkerung des Clans (höchstens 30).
- Reine Anzeige: Die Wirtschaft und Entscheidungen der Gegner-KI bleiben unverändert (per Test belegt). Im Nebel werden Raben-Leute, ihre Feuer und Pfeile nicht gezeichnet. Während um ein Raben-Gebiet gekämpft wird, arbeitet dort niemand.

### Bugs
- keine
- Nur Frontend: Seite neu laden genügt.

### Getestet
- Alle 234 Tests grün (`node tests/lauf.js`), neu (7): Figurenzahl = Bevölkerung, Raben-Kleidung, Arbeit an Steinbruch/Holzfäller/Hof nur auf Rabenland, KI-Zustand byte-gleich, Bauarbeiter an KI-Baustellen ohne Einfluss auf den Fortschritt, 400-s-Lauf mit echter KI identisch mit/ohne Raben-Figuren, Gebietsverlust/besiegt, deine Siedler unbeeinflusst, Leistung (30 Figuren, 1800 Schritte ≈ 10 ms).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): nach 300 s Vorspulen 10 Raben-Leute am Rabenfels (sitzend am Feuer, bauend an der Baustelle im Weidegrund), deine 5 Siedler unverändert; keine Seitenfehler. (Umgesetzt von einem Hilfs-Agenten, zusammengeführt und nachgeprüft.)

## 0.5.5 — 11.12.2026
Neue Eroberungsregel für beide Seiten: 30 s halten, ohne Gegner im Gebiet.

### Hinzugefügt
- Erobern (du wie der Rabenclan): Wer ein Gebiet nehmen will, muss 30 s darin stehen, ohne dass ein Gegner im Gebiet ist. Kommt ein Gegner hinein (Einheit, Wachturm, Frostkriecher …), steht der Zähler, bis er besiegt ist; fallen die Eroberer oder ziehen sie ab, läuft der Zähler zurück bis 0. Wächter-Lager und Besatzungen müssen vorher besiegt sein.
- Solange um ein Gebiet gekämpft wird, arbeiten die Bürger dort nicht (Produktion und Baustellen ruhen) – egal, in welche Richtung es geht; gilt auch für den Rabenclan.
- Anzeige: Umriss und Zähler auf der Karte (gold = du eroberst, rot = der Rabenclan; ⏸ gestoppt, ↩ läuft zurück), Warnleiste („🚩 … erobern: noch 18 s halten“ / „⚠ … wird erobert: 18 s bis verloren“), Abschnitt im Gebietsfenster, Meldungen bei Start, Erfolg und Abbruch.
- Rabenheer hält während eines Feldzugs die Stellung (streift nicht heim), Raben-Einheiten meiden auf dem Weg fremdes Land (wie deine Armee).

### Bugs
- Ersetzt das alte „Rabenclan hält 15 s“ und die Sofort-Eroberung von geräumten Lagern.
- Hinweistexte im Gebietsfenster passen zur neuen Regel.
- Nur Frontend und Spiellogik: Seite neu laden genügt.

### Getestet
- Alle 227 Tests grün (`node tests/lauf.js`), neu: Lager geräumt → erst nach 30 s deins; Gegner im Gebiet stoppt den Zähler, nach dem Sieg läuft er weiter; Abzug → Zähler sinkt je Sekunde um 1 bis zum Abbruch; Rabenclan erobert in 30 s, dein Krieger stoppt ihn, Holzfäller ruht währenddessen; KI-Test: Weidegrund frühestens 30 s nach dem Angriff verloren.
- Nachgespielt (Node, 30 min passiv): Rabenclan erobert Weidegrund, Kupferhang, Grauen Bruch jeweils nach 30 s Halten; Feldzug bricht nicht mehr ab, weil das Heer heimläuft.
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Grauer Bruch – Meldung, Warnleiste, goldener Zähler, Gebietsfenster; nach 30 s erobert. Weidegrund – roter Zähler und Warnung „wird erobert“; keine Seitenfehler.

## 0.5.4 — 11.12.2026
Übersichtlichere Bauplätze und Bevölkerung; neue Siedler helfen zuerst beim Bau; Countdown bis zum nächsten Bürger.

### Hinzugefügt
- Bürgeranzeige oben: erst die Bürger, dann + Krieger, dann die Summe („👥 6 + ⚔️ 1 = 7“), darunter freie Siedler und Wohnplätze.
- Bauplatz-Auswahl: Das Langhaus (gibt es nur einmal) wird nicht mehr angeboten. Jedes Gebäude zeigt, wie oft du es schon hast („2×“) – Drüberfahren (Handy: Antippen) zeigt, in welchen Gebieten; was du noch gar nicht hast, ist grün mit „noch keins“ markiert.
- Neuer Siedler: Läuft gerade eine Baustelle, hilft er zuerst beim Bau; erst wenn alle Baustellen fertig sind, schließt er eine Lücke an einem Gebäude (z. B. 1/2 → 2/2). Bewusst frei gelassene Siedler bleiben frei.
- Langhaus/Wohnhaus anklicken: Abschnitt „👶 Nächster Bürger“ mit Fortschrittsbalken und Countdown, Bewohner/Wohnplätze – oder der Grund, warum keiner kommt (Wohnplätze voll, zu wenig Nahrung, Hunger).

### Bugs
- Bauplatz-Kacheln im Gebietsfenster: lange Namen („Holzfällerhütte“) liefen unter den Standort-Stern und das ⓘ, „Im Bau 21 %“ brach um. Jetzt eigene rechte Spalte für Stern/ⓘ, Text kürzt sauber, und die Kacheln stehen nur dann zweispaltig, wenn jede mindestens 175 px breit ist (Desktop-Seitenfenster und schmale Handys einspaltig).
- Nur Frontend und Spiellogik: Seite neu laden genügt.

### Getestet
- Alle 223 Tests grün (`node tests/lauf.js`), neu: Siedler hilft erst beim Bau, dann Lücke 1/2 → 2/2; ohne Baustelle sofort an die freie Stelle, freiwillig Freie bleiben frei; „Nächster Bürger“ (Restzeit, Fortschritt, Gründe voll/Nahrung).
- Browser (Playwright): Bauplatz-Kacheln auf Desktop Chromium, iPhone 13, iPhone SE (320 px) und iPad Mini (WebKit) – keine Überlappung von Text mit Stern/ⓘ, nichts ragt hinaus; Bauplatz-Auswahl ohne Langhaus, „2×“-Abzeichen mit Gebieten (Tippen zeigt Meldung), „noch keins“; Bürgeranzeige „👥 4 + ⚔️ 1 = 5“; „Nächster Bürger“ zählt live herunter (29 → 26 s in 3 s), bei vollen Wohnplätzen der Hinweis; keine Seitenfehler.

## 0.5.3 — 11.12.2026
Siedler-Aufgebot gegen Frost-Überfälle; Gegner laufen sauber umher.

### Hinzugefügt
- Siedler-Aufgebot: Kommen Frostkriecher in ein Gebiet von dir, lassen die Arbeiter dort die Arbeit fallen und stürzen sich mit ihrem Werkzeug auf sie – Holzfäller mit Axt, Steinmetz/Bergmann mit Spitzhacke, Bauern mit Hacke, Jäger mit Bogen (schießen), sonst Hammer. Im Langhaus-Gebiet ziehen auch die freien Siedler mit. Sie sind schwächer als Krieger (50 LP, Angriff 6, keine Rüstung) und nicht befehligbar.
- Solange sie kämpfen, ruhen ihre Gebäude; 5 s nach dem letzten Frostkriecher gehen sie zurück an die Arbeit. Fällt ein Siedler, ist er tot (ein Siedler und ein Arbeiter weniger; er liegt als Siedler da).
- Meldungen: „🪓 n Siedler greifen zu den Werkzeugen!“, „💀 Ein Siedler ist im Kampf gefallen“, „🏠 Deine Siedler gehen zurück an die Arbeit“.
- Hast du das letzte Wächter-Lager geräumt und stehst noch außerhalb, marschiert die Truppe ins Gebiet ein (zum Erobern muss man im Gebiet stehen).

### Bugs
- Umherstreifende Gegner liefen sich gegenseitig fest (traten auf der Stelle an der Fahne): Wer steht, weicht jetzt dem Gehenden aus; wer trotzdem 2 s festhängt, sucht ein neues Ziel. Ziele werden nur noch aus begehbaren Feldern des eigenen Gebiets gewählt. Beim Schlendern bewegen sich die Beine langsamer.
- Nach dem Sieg über ein umherstreifendes Lager blieb die Armee manchmal knapp vor der Grenze stehen – das Gebiet wurde nicht erobert.
- Nur Frontend und Spiellogik: Seite neu laden genügt.

### Getestet
- Alle 220 Tests grün (`node tests/lauf.js`), neu: Aufgebot (3 Arbeiter rücken aus, Axt/Bogen, Holzfäller ruht, Frostkriecher besiegt, Rückkehr, Gebäude arbeitet wieder), gefallener Siedler (Siedler −1, Arbeiter −1), freie Siedler im Langhaus-Gebiet, kein Aufgebot gegen Wächter/außerhalb deines Landes, Werte schwächer als Krieger/Bogenschütze.
- Gemessen (Node, 120 s): Anteil gehend 30–55 % statt Auf-der-Stelle-Treten, Wächter verteilen sich (Kupferhang ist eng: nur wenige begehbare Felder zwischen Felsen).
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Frostkriecher am Langhaus → 4 Siedler-Figuren verschwinden, 4 Aufgebot-Einheiten mit Hammer greifen an, Meldung erscheint; danach 4 Figuren zurück; keine Seitenfehler.

## 0.5.2 — 11.12.2026
Armee-Marsch meidet feindliche Lager: zur Fjordküste nicht mehr quer durch den Rabenfels.

### Hinzugefügt
- Marschweg deiner Armee führt um feindliche Gebiete herum (Rabenclan-Land, Lager mit lebenden Wächtern) – außer um das Zielgebiet und das Gebiet, in dem sie gerade steht. Gibt es keinen solchen Weg, meidet sie wenigstens die Lager mit lebenden Verteidigern; erst dann nimmt sie den direkten Weg.

### Bugs
- „⚔️ Armee hinschicken“ auf die (vom Rabenclan besetzte) Fjordküste: Der kürzeste Weg führte mitten durch das Rabenlager am Rabenfels, dort blieb die Armee im Kampf hängen – es sah aus, als marschiere sie zum Rabenfels.
- Nur Spiellogik: Seite neu laden genügt.

### Getestet
- Alle 217 Tests grün (`node tests/lauf.js`), neu: Marsch zur Fjordküste betritt den Rabenfels nicht, alle kommen an, kein Kampf unterwegs; ist der Rabenfels selbst das Ziel, geht die Armee hinein.
- Nachgespielt (Node): Rabenclan besetzt nach ~14 min Weidegrund und Fjordküste → Armee läuft Espenwald → Kupferhang/Weidegrund → Fjordküste und besiegt die Besatzung.
- Browser (Playwright, Desktop Chromium und iPhone 13 WebKit): Fjordküste rabisch, Klick auf „⚔️ Armee hinschicken“ → Weg Espenwald → Weidegrund → Fjordküste, nie Rabenfels; keine Seitenfehler.

## 0.5.1 — 11.12.2026
Pause hält alles an und zeigt es an; Gegner und Frost-Wesen streifen in ihrem Gebiet umher.

### Hinzugefügt
- Pause-Schild in der Mitte der Karte („Pause – Weiter mit 1×“); die Karte bleibt bedienbar (Gebiete ansehen, planen).
- Gegner ohne Auftrag streifen gemächlich in ihrem eigenen Gebiet umher: Wächter-Monster (Frostkriecher, Höhlenwicht, Fjordbestie), Hrafnkel und die Rabenkrieger am Rabenfels und in besetzten Gebieten. Sie bleiben innerhalb ihres Gebiets und ihrer Leine und verteidigen ihr Lager weiterhin gemeinsam.
- Wächter heilen im ganzen Lagerbereich, nicht nur genau auf ihrem Wachposten.

### Bugs
- In der Pause bewegten sich Siedler, Tiere, Einheiten, Feuer und Felder weiter (die Animation lief mit der echten Uhr). Jetzt gibt es eine eigene Spielzeit für Animationen, die in der Pause stillsteht; nur der Auswahl-Puls und die Warnpfeile laufen weiter.
- Pause-Taste wurde am iPhone als blaues Emoji-Kästchen gezeichnet – jetzt gezeichnete Balken wie im Spiel-Stil.
- Nur Frontend und Spiellogik: Seite neu laden genügt.

### Getestet
- Alle 216 Tests grün (`node tests/lauf.js`), neu: Umherstreifen (alle Gegner-Arten bewegen sich, keiner verlässt sein Gebiet oder die Leine, Schlendertempo, deterministisch), Lager wird trotz Umherstreifen gemeinsam verteidigt; Leinen-Test angepasst (zurück im eigenen Lager statt exakt am Posten).
- Browser (Playwright, Desktop Chromium 1280×800 und iPhone 13 WebKit): Pause-Schild erscheint bei Pause und verschwindet bei 1×; in der Pause bleiben Animationszeit, Gegner und Siedler stehen und das Kartenbild ist trotz ständigem Neuzeichnen identisch; nach dem Fortsetzen läuft alles weiter; 24/24 Gegner bewegen sich im laufenden Spiel; keine Seitenfehler.

## 0.5.0 — 11.12.2026
Etappe 4: Gegner-KI – der Rabenclan baut, wächst, erobert und greift an; Frost-Überfälle.

### Hinzugefügt
- Rabenclan (Jarl Hrafnkel) mit eigener Wirtschaft: baut sichtbar auf seinen Bauplätzen (rote Rabenbanner), wächst, bildet Rabenkrieger aus, besetzt neutrale Gebiete und erobert Wächter-Gebiete selbst (ab Minute 3).
- Angriffe auf deine Grenzgebiete (ab ~Minute 12, nur wenn er stärker ist als deine Verteidigung dort): hält er ein Gebiet 15 s ohne Gegenwehr, gehört es ihm, deine Gebäude dort sind zerstört. Das Langhaus-Gebiet kann er (noch) nicht nehmen. Rückeroberung: Besatzung besiegen und mit eigenen Einheiten im Gebiet stehen.
- Frost-Überfälle: ab Minute 8 alle 5 Minuten, jede Welle größer; Warnung 60 s vorher (Warnleiste mit Countdown, Warnpfeil am Bildschirmrand); unverteidigt wird dein Lager geplündert.
- Wachturm (2 Stufen): schießt selbstständig auf Feinde in Reichweite; fällt er, ist er zerstört.
- Alarm: eigene Einheiten ohne Befehl verteidigen dein Land gegen Eindringlinge (bis 7 Felder).
- Fraktionen (Spieler, Rabenclan, wilde Monster) – der Rabenclan kämpft auch gegen Wächter-Monster.
- Oberfläche: Warnleiste, Meldungen, Rabenclan-Fenster (Besatzung, Gebäude, nächster Angriff), Wachturm-Fenster, „Gebiet wird gehalten“-Anzeige, Rabenclan-Abzeichen.
- Steinmetze bauen an verschiedenen Brocken gleichzeitig ab; Bauarbeiter teilen sich auf mehrere Baustellen auf.

### Bugs
- Nach „Neu“ schienen keine Bürger da: der Jarl stand genau auf dem Lagerfeuer und verdeckte die Siedler – eigener Sammelplatz neben dem Langhaus.
- Räumte jemand anderes ein Wächter-Lager, bekam der Spieler es geschenkt – jetzt nur mit eigenen Einheiten im Gebiet.
- Frost-Überfälle starben beim Erscheinen in der Frostsenke (Frost gegen Frost) – Überfälle gehören zur Monster-Fraktion.
- Eine Frost-Welle konnte ewig hängen – Zeitlimit für Überfälle.
- Bei zwei Baustellen standen zwei Helfer an einer, die andere wartete.
- Am Handy verdeckten bis zu vier Meldungen die Karte – höchstens 2, kompakter.

### Getestet
- `npm test`: 214 bestanden (neu: Gegner-KI mit zwei 30-Minuten-Spielen – passiv/verteidigt –, Anlaufzeit, Angriff/Verlust, Rückeroberung, Frost-Warnung/Plündern/Alarm, Wachturm, Determinismus; Steinmetz-Parallelabbau; Bau-Aufteilung).
- 30-Minuten-Simulationen: passiv verliert der Spieler den Weidegrund nach ~13 min; verteidigt (Jarl + 4 Krieger + Wachturm) greift der Rabenclan dort nicht an.
- Browser: iPhone 13 (WebKit) und Desktop – Warnleiste mit Countdown, Rabenclan-Fenster mit Besatzung, Wachturm-Einheit, Rabenfels mit KI-Gebäuden; Prüfseite ohne Fehler.

## 0.4.1 — 11.12.2026
Gegner deutlich stärker: Der Jarl allein kann kein ⚔️-Gebiet mehr erobern.

### Hinzugefügt
- Neue Balance (per Kampf-Simulation abgestimmt): Grauer Bruch 5 Frostkriecher, Kupferhang Höhlenwicht + 3 Frostkriecher, Frostsenke 6 Frostkriecher, Eisgrat Fjordbestie + 2 Frostkriecher, Rabenfels Jarl Hrafnkel + 5 Rabenkrieger; stärkere Werte für Frostkriecher, Höhlenwicht, Fjordbestie, Hrafnkel und Rabenkrieger; Jarl etwas schwächer (200 LP, Angriff 13).
- Benötigt (mindestens): Grauer Bruch Jarl + 1 Krieger (knapp), Kupferhang + 2, Frostsenke + 3, Eisgrat + 5, Rabenfels + 7.

### Bugs
- Wächter verteidigten ihr Lager einzeln: wer mehr als 3 Felder entfernt stand, sah tatenlos zu – jetzt verteidigt sich das ganze Lager gemeinsam gegen jeden Eindringling im Lagerbereich (um die Lagermitte).

### Getestet
- `npm test`: 200 bestanden, neu: Balance-Test für alle ⚔️-Gebiete (Jarl allein verliert, mit 8 Kriegern machbar); Aufstellung prüft gegen die Kartendaten.
- Kampf-Simulation je Gebiet (Jarl allein / mindestens nötige Krieger), sekundengenaues Kampfprotokoll am Grauen Bruch.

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
