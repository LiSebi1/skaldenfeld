import { test, gleich, wahr } from "./pruef.js";
import { regeln, REGELN_GESEHEN } from "../src/logik/freiregeln.js";
import { RAENGE } from "../src/logik/aufstiegdaten.js";
import { spracheFestlegen } from "../src/sprache.js";
import { MERK_MAX } from "../src/logik/aufstieg.js";
import { FELDER } from "../src/logik/aufstiegdaten.js";
import { FUND_WARTEN_S } from "../src/logik/funde.js";
import { PLAETZE } from "../src/logik/spielstaende.js";
import { TEMPI } from "../src/logik/freiesspiel.js";
import { RANG_MAX, ersterAngriffMin } from "../src/logik/gegner.js";

console.log("Freies Spiel, Regeln (tests/freiregeln.test.js):");

const erwarteteIds = ["ziel", "gebiete", "gegner", "aufstieg", "meistern", "rohstoffe", "speichern"];
const minuten = Math.floor(FUND_WARTEN_S / 60);

function pruefeRegeln(sprache) {
  spracheFestlegen(sprache);
  const daten = regeln();

  test(sprache + ": 7 Einträge vorhanden", () => {
    wahr(daten.length === 7);
  });

  test(sprache + ": IDs in korrekter Reihenfolge", () => {
    const ids = daten.map(d => d.id);
    gleich(ids, erwarteteIds);
  });

  test(sprache + ": Jeder Eintrag hat 3 bis 4 Punkte", () => {
    daten.forEach(d => {
      wahr(d.punkte.length >= 3 && d.punkte.length <= 4);
    });
  });

  test(sprache + ": Kein Text leer oder länger als 150 Zeichen", () => {
    daten.forEach(d => {
      wahr(d.titel.length > 0 && d.titel.length <= 150);
      d.punkte.forEach(p => {
        wahr(p.length > 0 && p.length <= 150);
      });
    });
  });

  test(sprache + ": Kein 'undefined' oder 'NaN' in Texten", () => {
    daten.forEach(d => {
      const alleTexte = [d.titel, ...d.punkte].join(" ");
      wahr(!alleTexte.includes("undefined"));
      wahr(!alleTexte.includes("NaN"));
    });
  });

  // Spezifische Zahlen prüfen
  const aufstieg = daten.find(d => d.id === "aufstieg");
  test(sprache + ": MERK_MAX und Rangnamen in der richtigen Sprache", () => {
    const n = sprache === "en" ? "name_en" : "name"; wahr(aufstieg.punkte.some(p => p.includes(RAENGE[0][n]) && p.includes(RAENGE[RAENGE.length - 1][n])));
    wahr(aufstieg.punkte.some(p => p.includes(String(MERK_MAX))));
  });

  test(sprache + ": Gegner mit echten Zahlen, vier Dörfer je Karte, nichts von „ohne Gegner“", () => {
    const g = daten.find(d => d.id === "gegner").punkte.join(" "), alles = daten.flatMap(d => d.punkte).join(" ");
    for (const v of TEMPI) wahr(g.includes(String(ersterAngriffMin(v))), v); wahr(g.includes(String(RANG_MAX)));
    wahr(/ 4 (Dörfer|villages)/.test(daten.find(d => d.id === "speichern").punkte.join(" "))); wahr(!/ohne Gegner|without enem|zwei Dörfer|two villages/i.test(alles));
  });

  const meistern = daten.find(d => d.id === "meistern");
  test(sprache + ": FELDER.length in Meistern vorhanden", () => {
    wahr(meistern.punkte.some(p => p.includes(String(FELDER.length))));
  });

  const rohstoffe = daten.find(d => d.id === "rohstoffe");
  test(sprache + ": Minuten in Rohstoffen vorhanden", () => {
    wahr(rohstoffe.punkte.some(p => p.includes(String(minuten))));
  });

  const speichern = daten.find(d => d.id === "speichern");
  test(sprache + ": PLAETZE in Speichern vorhanden", () => {
    wahr(speichern.punkte.some(p => p.includes(String(PLAETZE))));
  });
}

// Deutsch testen
pruefeRegeln("de");

// Englisch testen
pruefeRegeln("en");

// Zurück auf Deutsch setzen
spracheFestlegen("de");

// Prüfen, dass sich die Texte unterscheiden
const deRegeln = regeln();
spracheFestlegen("en");
const enRegeln = regeln();
spracheFestlegen("de");

test("Deutsch und Englisch unterscheiden sich", () => {
  deRegeln.forEach((d, i) => {
    wahr(d.titel !== enRegeln[i].titel);
    d.punkte.forEach((p, j) => {
      wahr(p !== enRegeln[i].punkte[j]);
    });
  });
});

test("REGELN_GESEHEN ist korrekt", () => {
  gleich(REGELN_GESEHEN, "skaldenfeld-freiregeln-gesehen");
});
