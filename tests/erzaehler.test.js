// Erzählerstimme (erzaehler.js): Aufnahme-Auswahl nur bei exakt gleichem Text, Szenendauer mit Stimme
import { test, gleich, wahr } from "./pruef.js";
import { aufnahmeFilm, aufnahmeNachher, szenenDauerMs, ERZAEHLER_NACHLAUF_MS, zieleSzene, filmTexte } from "../src/logik/erzaehler.js";
import { readFileSync, existsSync } from "node:fs";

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

test("Ziel-Szene: wird angehängt, wenn der Film keine eigene hat (M1 hat eine eigene)", () => {
  const m = { film: [{ motiv: "fjord", text: "A." }], ziele: [{ text: "Baue X" }, { text: "Erobere Y" }] };
  gleich(zieleSzene(m), { motiv: "karte", fokus: "ziele", text: "Deine Ziele: Baue X · Erobere Y" });
  gleich(filmTexte(m), ["A.", "Deine Ziele: Baue X · Erobere Y"]);
  gleich(zieleSzene({ ...m, film: [...m.film, { motiv: "karte", fokus: "ziele", text: "Eigene." }] }), null);
});

// Meldung 16.12.2026: „bei M1 werden die Ziele vorgelesen, bei M6 nicht – entweder bei jedem oder bei keinem“
test("Jede Szene jeder Mission (auch die angehängte Ziel-Szene) und jeder Abschluss hat eine passende Aufnahme", () => {
  const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
  const K = lies("../src/daten/kampagne.json"), KAT = lies("../src/ton/erzaehler/erzaehler.json");
  const fehlt = [];
  for (const h of K.heerfahrten) for (const m of h.missionen) {
    filmTexte(m).forEach((text, i) => {
      if (!text) return;
      const a = aufnahmeFilm(KAT, m.id, i, text);
      if (!a || !existsSync(new URL("../src/ton/erzaehler/" + a.datei, import.meta.url))) fehlt.push(m.id + " Szene " + (i + 1));
    });
    const n = m.story?.nachher || [];
    if (n.length && !aufnahmeNachher(KAT, m.id, n)) fehlt.push(m.id + " Abschluss");
  }
  gleich(fehlt, []);
});

// Englische Stimme (19.12.2026, gleiche Stimme „C“): eigener Katalog src/ton/erzaehler/en/erzaehler.json, Dateien unter en/
const { spracheFestlegen, tx } = await import("../src/sprache.js");
test("Englisch: jede Szene (auch die Ziel-Szene) und jeder Abschluss hat eine passende englische Aufnahme", () => {
  const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
  const K = lies("../src/daten/kampagne.json"), KAT = lies("../src/ton/erzaehler/en/erzaehler.json");
  const fehlt = [];
  spracheFestlegen("en");
  try {
    for (const h of K.heerfahrten) for (const m of h.missionen) {
      filmTexte(m).forEach((text, i) => {
        if (!text) return;
        const a = aufnahmeFilm(KAT, m.id, i, text);
        if (!a || !a.datei.startsWith("en/") || !existsSync(new URL("../src/ton/erzaehler/" + a.datei, import.meta.url))) fehlt.push(m.id + " Szene " + (i + 1));
      });
      const n = tx(m.story || {}, "nachher") || [];
      if (n.length && !aufnahmeNachher(KAT, m.id, n)) fehlt.push(m.id + " Abschluss");
    }
    // Gegenprobe: ein deutscher Text passt nicht zur englischen Aufnahme
    const m1 = K.heerfahrten[0].missionen[0];
    wahr(!aufnahmeFilm(KAT, m1.id, 0, m1.film[0].text), "deutscher Text darf die englische Aufnahme nicht treffen");
  } finally { spracheFestlegen("de"); }
  gleich(fehlt, []);
});

// Einführung (20.12.2026): jeder Schritt hat in beiden Sprachen eine passende Aufnahme (Text exakt gleich)
const { aufnahmeEinfuehrung } = await import("../src/logik/erzaehler.js");
test("Einführung: jeder der 12 Schritte hat eine passende Aufnahme auf Deutsch und Englisch", () => {
  const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
  const E = lies("../src/daten/einfuehrung.json"), DE = lies("../src/ton/erzaehler/erzaehler.json"), EN = lies("../src/ton/erzaehler/en/erzaehler.json");
  const fehlt = [];
  for (const s of E.schritte) {
    for (const [kat, text, pre] of [[DE, s.text, ""], [EN, s.text_en, "en/"]]) {
      const a = aufnahmeEinfuehrung(kat, s.nr, text);
      if (!a || !a.datei.startsWith(pre + "einfuehrung/") || !existsSync(new URL("../src/ton/erzaehler/" + a.datei, import.meta.url))) fehlt.push((pre || "de/") + s.nr);
    }
  }
  gleich(fehlt, []);
  wahr(!aufnahmeEinfuehrung(EN, 1, E.schritte[0].text), "Gegenprobe: deutscher Text trifft die englische Aufnahme nicht");
});
