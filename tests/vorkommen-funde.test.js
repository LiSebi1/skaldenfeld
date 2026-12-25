import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { alleBrocken, aktiveBrocken } from "../src/logik/vorkommen.js";
import { karteVorbereiten } from "../src/logik/freiesspiel.js";

console.log("Vorkommen mit neuen Funden (tests/vorkommen-funde.test.js):");

const j = (f) => JSON.parse(readFileSync(new URL("../src/daten/" + f, import.meta.url), "utf8"));
const karte = erzeugeKarte(karteVorbereiten(j("karten/dreibund.json"), { karte: "dreibund", platz: 0, vorrat: "normal" }), j("gebietsthemen.json"));

// Basisspielstand: Seeweide hat 150 Stein, Südhain 200 Stein. Kein Kupfererz in Seeweide.
const zBasis = { vorrat: { seeweide: { stein: 150 }, moorsenke: {} }, bebaut: {} };

// 1. Ohne Funde und mit leerer Liste gleiches Ergebnis
test("Ohne Funde identisch", () => {
  const z1 = { ...zBasis };
  const z2 = { ...zBasis, funde: { liste: [] } };
  const b1 = alleBrocken(karte, z1);
  const b2 = alleBrocken(karte, z2);
  gleich(b1.length, b2.length);
  gleich(JSON.stringify(b1), JSON.stringify(b2));
});

// 2. Fund von 60 Stein in Seeweide (3 Brocken je 20)
// Vorrat 210: Alte voll (150), Fund voll (60)
test("Fund Stein: Vorrat 210", () => {
  const z = { ...zBasis, vorrat: { ...zBasis.vorrat, seeweide: { stein: 210 } }, funde: { liste: [{ gid: "seeweide", rohstoff: "stein", menge: 60, brocken: [{x:0,y:0,max:20},{x:1,y:0,max:20},{x:2,y:0,max:20}] }] } };
  const brocken = alleBrocken(karte, z).filter(b => b.gid === "seeweide" && b.rohstoff === "stein");
  const summe = brocken.reduce((s, b) => s + b.rest, 0);
  gleich(summe, 210);
  
  // Alte Brocken (aus Karte) sollten voll sein, Fund-Brocken auch
  // Wir prüfen nur die Summe, da die Zuordnung zu "alt" vs "fund" intern ist
});

// Vorrat 60: Alte leer, Fund voll
test("Fund Stein: Vorrat 60", () => {
  const z = { ...zBasis, vorrat: { ...zBasis.vorrat, seeweide: { stein: 60 } }, funde: { liste: [{ gid: "seeweide", rohstoff: "stein", menge: 60, brocken: [{x:0,y:0,max:20},{x:1,y:0,max:20},{x:2,y:0,max:20}] }] } };
  const brocken = alleBrocken(karte, z).filter(b => b.gid === "seeweide" && b.rohstoff === "stein");
  const summe = brocken.reduce((s, b) => s + b.rest, 0);
  gleich(summe, 60);
});

// Vorrat 30: Fund hat 30 Rest
test("Fund Stein: Vorrat 30", () => {
  const z = { ...zBasis, vorrat: { ...zBasis.vorrat, seeweide: { stein: 30 } }, funde: { liste: [{ gid: "seeweide", rohstoff: "stein", menge: 60, brocken: [{x:0,y:0,max:20},{x:1,y:0,max:20},{x:2,y:0,max:20}] }] } };
  const brocken = alleBrocken(karte, z).filter(b => b.gid === "seeweide" && b.rohstoff === "stein");
  const summe = brocken.reduce((s, b) => s + b.rest, 0);
  // Rundung auf 6 Stellen erlaubt, aber hier exakt 30
  wahr(Math.abs(summe - 30) < 1e-6, "Summe sollte 30 sein, ist: " + summe);
});

// 3. Fund von 40 Kupfererz in Seeweide
test("Fund Kupfererz: Aktive Brocken", () => {
  const z = { ...zBasis, vorrat: { ...zBasis.vorrat, seeweide: { stein: 150, kupfererz: 40 } }, funde: { liste: [{ gid: "seeweide", rohstoff: "kupfererz", menge: 40, brocken: [{x:0,y:0,max:10},{x:1,y:0,max:10},{x:2,y:0,max:10},{x:3,y:0,max:10}] }] } };
  const aktive = aktiveBrocken(karte, z, "seeweide", ["kupfererz"]);
  wahr(aktive.length >= 1, "Sollte mindestens einen aktiven Brocken haben");
  
  // Prüfe Art und Erz
  const alle = alleBrocken(karte, z).filter(b => b.gid === "seeweide" && b.rohstoff === "kupfererz");
  for (const b of alle) {
    gleich(b.art, "erz");
    gleich(b.erz, "kupfer");
  }
});

// 4. Summe über alle Brocken eines Gebiets und Rohstoffs ist immer der Vorrat
test("Summe entspricht Vorrat", () => {
  const z = { ...zBasis, vorrat: { ...zBasis.vorrat, seeweide: { stein: 100 } }, funde: { liste: [{ gid: "seeweide", rohstoff: "stein", menge: 50, brocken: [{x:0,y:0,max:50}] }] } };
  const brocken = alleBrocken(karte, z).filter(b => b.gid === "seeweide" && b.rohstoff === "stein");
  const summe = brocken.reduce((s, b) => s + b.rest, 0);
  const vorrat = z.vorrat.seeweide.stein;
  wahr(Math.abs(summe - vorrat) < 1e-6, `Summe ${summe} != Vorrat ${vorrat}`);
});
