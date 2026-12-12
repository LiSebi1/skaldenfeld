# Asset-Nachweis

Herkunft und Lizenz aller Bestandteile von Skaldenfeld (für einen späteren Verkauf/App-Store wichtig).
Regel: nur selbst erstellte oder eindeutig frei nutzbare Assets verwenden – jede neue Grafik, Musik
oder Ton hier mit Quelle und Lizenz eintragen.

## Schriften

| Asset | Herkunft | Lizenz |
|---|---|---|
| Grenze Gotisch (Überschriften, Titel) | Google Fonts (geladen über fonts.googleapis.com) | SIL Open Font License 1.1 – frei nutzbar, auch kommerziell |
| Nunito | Google Fonts | SIL Open Font License 1.1 |

## Grafik

| Asset | Herkunft | Lizenz |
|---|---|---|
| Karte, Böden, Bäume, Felsen, Erz, Wasser | **selbst erstellt** – im Code gezeichnet (`src/logik/gebietskarte.js`, `src/darstellung/gebietskarte.js`) | eigen |
| Gebäude aller Stufen (inkl. Rabenclan) und Lager der Frostwesen (Eishöhle, Eishütte, Eiszacke, Felshöhle) | **selbst erstellt** – `src/darstellung/gebaeudegrafik.js` | eigen |
| Siedler, Tiere (Wild, Kühe, Schafe, Ziegen, Schweine), Feuer | **selbst erstellt** – `src/darstellung/figurengrafik.js` | eigen |
| Einheiten (Jarl, Krieger, Bogenschützen, Rabenclan, Frostkriecher, Höhlenwicht, Fjordbestie) | **selbst erstellt** – `src/darstellung/einheitengrafik.js` | eigen |
| Filme vor den Missionen (Zwischensequenzen) | **selbst erstellt** – Canvas-Animation `src/darstellung/film.js` | eigen |
| Logo und App-Symbole | **selbst erstellt** – `icons/logo.svg`, `icons/logo-maskierbar.svg`, daraus erzeugte PNGs | eigen |
| Erzbrocken auf der Karte (Kupfer, Zinn, Eisen, Gluterz) | **selbst erstellt** – `src/darstellung/erzgrafik.js` | eigen |
| Rohstoff-Symbole Kupfererz, Zinnerz, Eisenerz, Gluterz, Bronze, Eisen | **selbst erstellt** – SVG `icons/rohstoffe/*.svg` | eigen |
| Emoji in der Oberfläche (übrige Rohstoffe, Knöpfe, Meldungen) | System-/Browser-Emoji | vom Betriebssystem gestellt – Platzhalter, Darstellung je Gerät verschieden |

## Ton und Musik

| Was | Quelle | Lizenz |
|---|---|---|
| Alle Geräusche (Axt, Spitzhacke, Hammer, Amboss, Sense, Schere, Ofen, Feuer, Kuh, Schaf, Ziege, Schwein, Vögel, Schwerter, Pfeile, Treffer, Frostkriecher-Zischen, Kriegshorn, Klick, Meldungs-, Bau-, Ziel-, Sieg- und Niederlage-Klänge) | **selbst erstellt, im Code erzeugt** (Web-Audio-Synthese, keine Audiodateien) – `src/darstellung/tonstimmen.js` | eigen |
| Hintergrundmusik (Bordun, Rahmentrommel, Leier, Flöte – Melodien aus fester Saat) und Umgebung (Wind, Schneesturm) | **selbst erstellt, im Code erzeugt** – `src/darstellung/ton.js`, Noten in `src/logik/tonplan.js` | eigen |

## To-do vor Veröffentlichung

- Emoji in der Oberfläche durch eigene Symbole ersetzen (einheitliches Aussehen auf allen Geräten).
- Schriften ggf. selbst ausliefern statt von Google Fonts zu laden (Datenschutz/Offline-Betrieb).
- Weitere Musik/Töne: nur mit eindeutiger Lizenz (z. B. selbst erstellt oder CC0) und hier eintragen.
