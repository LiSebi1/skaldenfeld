import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen } from "../src/sprache.js";
import {
  PLAETZE,
  platzSchluessel,
  zusammenfassung,
  nameSaeubern,
  speichern,
  liste,
  laden,
  loeschen,
  freierPlatz,
  zeitText
} from "../src/logik/spielstaende.js";

console.log("Speicherplätze im Freien Spiel (tests/spielstaende.test.js):");

// Kleiner Speicher mit Map
function speicherErstellen() {
  const m = new Map();
  return {
    lies: (k) => m.has(k) ? m.get(k) : null,
    setze: (k, v) => {
      if (m.size >= 100) throw new Error("Voll");
      m.set(k, v);
    },
    loesche: (k) => m.delete(k)
  };
}

const gueltigerStand = JSON.stringify({
  karte: "zwillingsufer",
  zeit: 125.7,
  siedler: 5,
  besitz: { a: "spieler", b: "neutral", c: "spieler" },
  frei: { platz: 1, vorrat: "voll" }
});

test("PLAETZE ist 6", () => {
  gleich(PLAETZE, 6);
});

test("platzSchluessel gültig", () => {
  gleich(platzSchluessel(1), "skaldenfeld-heerfahrt-frei_platz1");
  gleich(platzSchluessel(6), "skaldenfeld-heerfahrt-frei_platz6");
});

test("platzSchluessel ungültig", () => {
  gleich(platzSchluessel(0), null);
  gleich(platzSchluessel(7), null);
  gleich(platzSchluessel(1.5), null);
  gleich(platzSchluessel("1"), null);
});

test("zusammenfassung gültig", () => {
  const z = zusammenfassung(gueltigerStand);
  wahr(z !== null, "Sollte nicht null sein");
  gleich(z.karte, "zwillingsufer");
  gleich(z.spielzeit, 125);
  gleich(z.siedler, 5);
  gleich(z.gebiete, 2);
  gleich(z.frei.platz, 1);
  gleich(z.frei.vorrat, "voll");
});

test("zusammenfassung ungültig", () => {
  gleich(zusammenfassung("invalid"), null);
  gleich(zusammenfassung(JSON.stringify({ karte: "unbekannt", zeit: 1, siedler: 1, besitz: {}, frei: {} })), null);
  gleich(zusammenfassung(JSON.stringify({ karte: "zwillingsufer", zeit: "a", siedler: 1, besitz: {}, frei: {} })), null);
});

test("nameSaeubern", () => {
  gleich(nameSaeubern("  Test   Name  "), "Test Name");
  gleich(nameSaeubern("A\nB\tC"), "A B C");
  gleich(nameSaeubern(""), "");
  gleich(nameSaeubern(null), "");
  gleich(nameSaeubern("a".repeat(50)).length, 30);
});

test("speichern ungültiger Platz", () => {
  const sp = speicherErstellen();
  const r = speichern(sp, 0, gueltigerStand, "Test", 100);
  gleich(r.ok, false);
  spracheFestlegen("de");
  gleich(r.grund, "Dieser Platz ist ungültig.");
});

test("speichern ungültiger Stand", () => {
  const sp = speicherErstellen();
  const r = speichern(sp, 1, "invalid", "Test", 100);
  gleich(r.ok, false);
  spracheFestlegen("de");
  gleich(r.grund, "Dieser Spielstand lässt sich nicht speichern.");
});

test("speichern voll", () => {
  const sp = speicherErstellen();
  // Speicher füllen
  for (let i = 0; i < 100; i++) {
    sp.setze("key" + i, "val");
  }
  const r = speichern(sp, 1, gueltigerStand, "Test", 100);
  gleich(r.ok, false);
  spracheFestlegen("de");
  gleich(r.grund, "Der Speicher ist voll.");
});

test("speichern und laden", () => {
  const sp = speicherErstellen();
  const r = speichern(sp, 1, gueltigerStand, "Mein Spiel", 12345);
  gleich(r.ok, true);
  
  const geladen = laden(sp, 1);
  wahr(geladen !== null, "Sollte laden");
  gleich(geladen.stand, gueltigerStand);
  gleich(geladen.karte, "zwillingsufer");
  gleich(geladen.frei.platz, 1);
});

test("liste leer", () => {
  const sp = speicherErstellen();
  const l = liste(sp);
  gleich(l.length, 6);
  wahr(l.every(e => e.leer === true), "Alle sollten leer sein");
});

test("liste mit Eintrag", () => {
  const sp = speicherErstellen();
  speichern(sp, 2, gueltigerStand, "Test", 100);
  const l = liste(sp);
  gleich(l[1].leer, false);
  gleich(l[1].name, "Test");
  gleich(l[1].karte, "zwillingsufer");
});

test("liste kaputter Eintrag", () => {
  const sp = speicherErstellen();
  sp.setze("skaldenfeld-heerfahrt-frei_platz1", "invalid json");
  const l = liste(sp);
  gleich(l[0].leer, true);
});

test("loeschen", () => {
  const sp = speicherErstellen();
  speichern(sp, 1, gueltigerStand, "Test", 100);
  wahr(laden(sp, 1) !== null, "Sollte vorhanden sein");
  gleich(loeschen(sp, 1), true);
  gleich(laden(sp, 1), null);
  gleich(loeschen(sp, 0), false);
});

test("freierPlatz", () => {
  const sp = speicherErstellen();
  gleich(freierPlatz(sp), 1);
  speichern(sp, 1, gueltigerStand, "Test", 100);
  gleich(freierPlatz(sp), 2);
  for (let i = 2; i <= 6; i++) {
    speichern(sp, i, gueltigerStand, "Test" + i, 100);
  }
  gleich(freierPlatz(sp), null);
});

test("zeitText Deutsch", () => {
  spracheFestlegen("de");
  gleich(zeitText(0), "0 Min");
  gleich(zeitText(720), "12 Min");
  gleich(zeitText(3600), "1 Std 00 Min");
  gleich(zeitText(7200 + 300), "2 Std 05 Min");
});

test("zeitText Englisch", () => {
  spracheFestlegen("en");
  gleich(zeitText(720), "12 min");
  gleich(zeitText(7200 + 300), "2 h 05 min");
  spracheFestlegen("de");
});
