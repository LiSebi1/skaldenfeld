// Erzählerstimme (erzaehler.js): Aufnahme-Auswahl nur bei exakt gleichem Text, Szenendauer mit Stimme
import { test, gleich, wahr } from "./pruef.js";
import { aufnahmeFilm, aufnahmeNachher, szenenDauerMs, ERZAEHLER_NACHLAUF_MS } from "../src/logik/erzaehler.js";

console.log("Erzähler");

const kat = { stimme: "C", missionen: { m1: {
  film: [{ datei: "m1/film-1.mp3", text: "Erste Szene.", dauer: 7.43 }, null, { datei: "m1/film-3.mp3", text: "Dritte.", dauer: 4 }],
  nachher: { datei: "m1/nachher.mp3", text: "Zeile eins. Zeile zwei.", dauer: 12.1 },
} } };

test("Aufnahme je Szene nur bei exakt gleichem Text", () => {
  gleich(aufnahmeFilm(kat, "m1", 0, "Erste Szene.").datei, "m1/film-1.mp3");
  gleich(aufnahmeFilm(kat, "m1", 2, "Dritte.").datei, "m1/film-3.mp3");
  gleich(aufnahmeFilm(kat, "m1", 0, "Erste Szene"), null, "anderer Text");
  gleich(aufnahmeFilm(kat, "m1", 0, "erste Szene."), null, "Groß-/Kleinschreibung zählt");
  gleich(aufnahmeFilm(kat, "m1", 2, "Erste Szene."), null, "Text einer anderen Szene");
});

test("Aufnahme: fehlende Teile ergeben null, nie einen Fehler", () => {
  gleich(aufnahmeFilm(kat, "m1", 1, "Irgendwas"), null, "null-Eintrag");
  gleich(aufnahmeFilm(kat, "m1", 3, "Dritte."), null, "Index außerhalb (z. B. angehängte Zielkarte)");
  gleich(aufnahmeFilm(kat, "m1", -1, "Erste Szene."), null);
  gleich(aufnahmeFilm(kat, "m9", 0, "Erste Szene."), null, "Mission ohne Aufnahmen");
  gleich(aufnahmeFilm(null, "m1", 0, "Erste Szene."), null, "Katalog fehlt");
  gleich(aufnahmeFilm({}, "m1", 0, "x"), null);
  gleich(aufnahmeFilm(kat, "m1", 0, ""), null, "Szene ohne Text");
  gleich(aufnahmeFilm(kat, "m1", 0, undefined), null);
  const kaputt = { missionen: { m1: { film: [{ datei: "a.mp3", text: "T", dauer: 0 }, { text: "T", dauer: 3 }] } } };
  gleich(aufnahmeFilm(kaputt, "m1", 0, "T"), null, "Dauer 0");
  gleich(aufnahmeFilm(kaputt, "m1", 1, "T"), null, "Datei fehlt");
});

test("Nachher-Aufnahme: Zeilen mit Leerzeichen verbunden, sonst null", () => {
  gleich(aufnahmeNachher(kat, "m1", ["Zeile eins.", "Zeile zwei."]).datei, "m1/nachher.mp3");
  gleich(aufnahmeNachher(kat, "m1", ["Zeile eins.", "Zeile drei."]), null, "Text weicht ab");
  gleich(aufnahmeNachher(kat, "m1", ["Zeile eins. Zeile zwei."]).datei, "m1/nachher.mp3", "eine Zeile mit gleichem Gesamttext");
  gleich(aufnahmeNachher(kat, "m1", []), null);
  gleich(aufnahmeNachher(kat, "m1", undefined), null);
  gleich(aufnahmeNachher(kat, "m2", ["Zeile eins. Zeile zwei."]), null, "andere Mission");
  gleich(aufnahmeNachher({ missionen: { m1: {} } }, "m1", ["x"]), null, "kein nachher");
});

test("Szenendauer mit Stimme: max(bisher, Stimme + Nachlauf), ohne Stimme unverändert", () => {
  gleich(ERZAEHLER_NACHLAUF_MS, 600);
  gleich(szenenDauerMs(5200, 0), 5200);
  gleich(szenenDauerMs(5200, undefined), 5200);
  gleich(szenenDauerMs(5200, 3), 5200, "kurze Stimme: Szene bleibt wie bisher");
  gleich(szenenDauerMs(5200, 7.43), 8030, "lange Stimme verlängert die Szene");
  wahr(szenenDauerMs(5200, 4.6) === 5200 && szenenDauerMs(5200, 4.61) === 5210);
});
