import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen } from "../src/sprache.js";
import {
  PLAETZE,
  platzSchluessel,
  alterSchluessel,
  alleSchluessel,
  gespeicherteKarten,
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
  gleich(platzSchluessel("dreibund", 1), "skaldenfeld-heerfahrt-frei_dreibund_platz1");
  gleich(platzSchluessel("vierwinde", 6), "skaldenfeld-heerfahrt-frei_vierwinde_platz6");
});

test("platzSchluessel ungültig", () => {
  gleich(platzSchluessel("dreibund", 0), null);
  gleich(platzSchluessel("dreibund", 7), null);
  gleich(platzSchluessel("dreibund", 1.5), null);
  gleich(platzSchluessel("dreibund", "1"), null);
  gleich(platzSchluessel("unbekannt", 1), null);
  gleich(platzSchluessel(null, 1), null);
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
  
  const geladen = laden(sp, "zwillingsufer", 1);
  wahr(geladen !== null, "Sollte laden");
  gleich(geladen.stand, gueltigerStand);
  gleich(geladen.karte, "zwillingsufer");
  gleich(geladen.frei.platz, 1);
});

test("liste leer", () => {
  const sp = speicherErstellen();
  const l = liste(sp, "zwillingsufer");
  gleich(l.length, 6);
  wahr(l.every(e => e.leer === true), "Alle sollten leer sein");
});

test("liste mit Eintrag", () => {
  const sp = speicherErstellen();
  speichern(sp, 2, gueltigerStand, "Test", 100);
  const l = liste(sp, "zwillingsufer");
  gleich(l[1].leer, false);
  gleich(l[1].name, "Test");
  gleich(l[1].karte, "zwillingsufer");
});

test("liste kaputter Eintrag", () => {
  const sp = speicherErstellen();
  sp.setze("skaldenfeld-heerfahrt-frei_platz1", "invalid json");
  const l = liste(sp, "zwillingsufer");
  gleich(l[0].leer, true);
});

test("loeschen", () => {
  const sp = speicherErstellen();
  speichern(sp, 1, gueltigerStand, "Test", 100);
  wahr(laden(sp, "zwillingsufer", 1) !== null, "Sollte vorhanden sein");
  gleich(loeschen(sp, "zwillingsufer", 1), true);
  gleich(laden(sp, "zwillingsufer", 1), null);
  gleich(loeschen(sp, "zwillingsufer", 0), false);
});

test("freierPlatz", () => {
  const sp = speicherErstellen();
  gleich(freierPlatz(sp, "zwillingsufer"), 1);
  speichern(sp, 1, gueltigerStand, "Test", 100);
  gleich(freierPlatz(sp, "zwillingsufer"), 2);
  for (let i = 2; i <= 6; i++) {
    speichern(sp, i, gueltigerStand, "Test" + i, 100);
  }
  gleich(freierPlatz(sp, "zwillingsufer"), null);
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

const standAuf = (karte, siedler = 5) => JSON.stringify({ karte, zeit: 60, siedler, besitz: { a: "spieler" }, frei: { platz: 0, vorrat: "viel" } });
test("Jede Karte hat ihre eigenen sechs Plätze (Wunsch 26.12.2026): sechs auf der einen belegt, auf der anderen alle frei", () => {
  const sp = speicherErstellen();
  for (let nr = 1; nr <= PLAETZE; nr++) gleich(speichern(sp, nr, standAuf("zwillingsufer", nr), "Z" + nr, nr).ok, true);
  gleich([freierPlatz(sp, "zwillingsufer"), freierPlatz(sp, "dreibund"), freierPlatz(sp, "vierwinde")], [null, 1, 1]); wahr(liste(sp, "dreibund").every((p) => p.leer));
  gleich(speichern(sp, 1, standAuf("dreibund", 40), "D1", 9).ok, true);
  gleich([laden(sp, "zwillingsufer", 1).karte, laden(sp, "dreibund", 1).karte, liste(sp, "zwillingsufer")[0].siedler, liste(sp, "dreibund")[0].siedler], ["zwillingsufer", "dreibund", 1, 40], "gleiche Nummer, getrennte Spiele");
  loeschen(sp, "dreibund", 1); gleich([laden(sp, "dreibund", 1), laden(sp, "zwillingsufer", 1).stand], [null, standAuf("zwillingsufer", 1)], "Löschen trifft nur die eine Karte");
  gleich(gespeicherteKarten(sp, "vierwinde").map((k) => k.karte + k.plaetze.length), ["zwillingsufer6"]); speichern(sp, 2, standAuf("vierwinde"), "", 9);
  gleich(gespeicherteKarten(sp, "vierwinde").map((k) => k.karte + k.plaetze.length), ["vierwinde1", "zwillingsufer6"], "gewählte Karte zuerst");
});
test("Alte Plätze (bis v0.7.193 für alle Karten zusammen) bleiben: jeder steht bei seiner Karte, lädt, lässt sich überschreiben und löschen", () => {
  const sp = speicherErstellen(), alt = (nr, karte) => sp.setze("skaldenfeld-heerfahrt-frei_platz" + nr, JSON.stringify({ v: 1, name: "Alt" + nr, zeit: nr, stand: standAuf(karte) }));
  alt(1, "dreibund"); alt(2, "zwillingsufer"); alt(3, "dreibund");
  gleich(liste(sp, "dreibund").map((p) => (p.leer ? "-" : p.name)), ["Alt1", "-", "Alt3", "-", "-", "-"]); gleich(liste(sp, "zwillingsufer").map((p) => (p.leer ? "-" : p.name)), ["-", "Alt2", "-", "-", "-", "-"]);
  gleich(laden(sp, "dreibund", 3).stand, standAuf("dreibund")); gleich(laden(sp, "zwillingsufer", 3), null);
  speichern(sp, 1, standAuf("zwillingsufer"), "Neu", 9); gleich([liste(sp, "dreibund")[0].name, liste(sp, "zwillingsufer")[0].name], ["Alt1", "Neu"], "andere Karte überschreibt den alten nicht");
  speichern(sp, 1, standAuf("dreibund", 77), "Neu D", 9); gleich([liste(sp, "dreibund")[0].name, sp.lies(alterSchluessel(1))], ["Neu D", null]);
  loeschen(sp, "dreibund", 3); gleich([liste(sp, "dreibund")[2].leer, sp.lies(alterSchluessel(3))], [true, null], "gelöscht heißt weg, auch der alte Eintrag");
});
test("Abgleich kennt alle Plätze: 3 Karten mal 6 und die 6 alten, keiner doppelt", () => { const l = alleSchluessel(); gleich([l.length, new Set(l).size, l.includes(null)], [24, 24, false]); });
