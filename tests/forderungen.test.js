// Freies Spiel: jedes Gebiet hat eine eigene Anforderung, und keine führt in eine Sackgasse – auf jeder Karte, jedem Startplatz, mit und ohne Aufstieg
import { readFileSync } from "fs";
import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen } from "../src/sprache.js";
import { erzeugeKarte, grenztAnEigenes } from "../src/logik/gebietskarte.js";
import * as W from "../src/logik/wirtschaft.js";
import { fortschritt, zielText, freiAus, rang } from "../src/logik/aufstieg.js";
import { FELDER } from "../src/logik/aufstiegdaten.js";
import { STUFEN, FOLGE, NACHBARN, HAEFEN, RUHM } from "../src/logik/forderungendaten.js";
import { KARTEN, karteVorbereiten, gebietsPlan } from "../src/logik/freiesspiel.js";
const j = (p) => JSON.parse(readFileSync(new URL("../src/daten/" + p, import.meta.url), "utf8")), D = j("gebaeude.json"), T = j("gebietsthemen.json"), K = j("kampagne.json");
const start = (id, platz, runde = 0) => { const def = karteVorbereiten(j("karten/" + id + ".json"), { karte: id, platz, vorrat: "normal", runde }), karte = erzeugeKarte(def, T); return { def, karte, z: W.neueWirtschaft(karte, def, D) }; };
const jeder = (fn) => { for (const k of KARTEN) for (let p = 0; p < k.plaetze; p++) fn(k, p, k.id + " Platz " + (p + 1)); };
console.log("Freies Spiel, Anforderungen der Gebiete (tests/forderungen.test.js):");

test("Jedes Gebiet außer dem Start steht genau einmal in der Folge, alle Anforderungen sind verschieden", () => jeder((k, p, wo) => {
  const { karte, z } = start(k.id, p), folge = FOLGE[k.id][p], rest = karte.gebiete.filter((g) => z.besitz[g.id] !== "spieler").map((g) => g.id);
  gleich([...folge].sort(), rest.sort(), wo); gleich(STUFEN[k.id].length, folge.length, wo);
  gleich(new Set(folge.map((id) => JSON.stringify(karte.gebiete.find((g) => g.id === id).eroberung))).size, folge.length, wo);
}));
test("In der Reihenfolge der Folge grenzt jedes Gebiet an ein eigenes und verlangt nie mehr Gebiete, als man hat", () => jeder((k, p, wo) => {
  const { karte, z } = start(k.id, p);
  FOLGE[k.id][p].forEach((id, i) => {
    wahr(grenztAnEigenes(karte, z, id), wo + ": " + id);
    for (const b of STUFEN[k.id][i].braucht) if (b.art === "gebiete") wahr(b.n <= 1 + i, wo + ": " + id);
    z.besitz[id] = "spieler";
  });
}));
// Was lässt sich mit den eigenen Gebieten und den freien Gebäuden überhaupt erreichen? (Mengen und Zeit zählen nicht, nur ob es einen Weg gibt)
function durchspielen(karte, z, aufstieg) {
  const mein = () => karte.gebiete.filter((g) => z.besitz[g.id] === "spieler"), felder = [], frei = () => (aufstieg ? freiAus(felder) : z.freigeschaltet);
  const steht = (typ, stufe) => (frei()[typ] || 0) >= stufe && mein().some((g) => { const d = D.gebaeude[typ]; return (!d.themen || d.themen.includes(g.thema)) && (!d.rohstoff || d.rohstoff.some((r) => g.ressourcen[r] > 0)) && (!d.nur_kai || g.bauplaetze.some((x) => x.kai)); });
  const erz = (r) => steht("mine", 1) && mein().some((g) => g.ressourcen[r] > 0);
  const ware = { nahrung: () => true, holz: () => true, stein: () => steht("steinmetz", 1), kupfererz: () => erz("kupfererz"), zinnerz: () => erz("zinnerz"), eisenerz: () => erz("eisenerz"), silber: () => steht("handelsposten", 1), kohle: () => steht("koehlerei", 1),
    bronze: () => steht("schmelze", 1) && erz("kupfererz") && erz("zinnerz"), eisen: () => steht("schmelze", 2) && erz("eisenerz"), stahl: () => steht("schmelze", 3) && erz("eisenerz") && steht("koehlerei", 1) };
  const geht = (b) => (b.art === "krieger" ? steht("kriegerhalle", 1) : b.art === "gebiete" ? mein().length >= b.n : b.art === "gebaeude" ? steht(b.typ, b.stufe) : b.art === "lager" ? ware[b.ware]() : b.art === "merkmal" ? fortschritt(b, z, karte).erfuellt : b.art === "bewohner" || b.art === "ruhm");
  for (let neu = true; neu;) {
    neu = false;
    for (const g of karte.gebiete) if (z.besitz[g.id] !== "spieler" && grenztAnEigenes(karte, z, g.id) && Object.keys(g.eroberung.kosten).every((w) => ware[w]()) && g.eroberung.braucht.every(geht)) { z.besitz[g.id] = "spieler"; neu = true; }
    if (aufstieg) for (const f of FELDER) if (!felder.includes(f.id) && f.rang <= rang(felder) && f.braucht.every((v) => felder.includes(v)) && geht(f.bedingung)) { felder.push(f.id); neu = true; }
  }
  return { offen: karte.gebiete.filter((g) => z.besitz[g.id] !== "spieler").map((g) => g.id), felder: felder.length };
}
test("Keine Sackgasse: jede Karte lässt sich von jedem Startplatz ganz erobern, mit „Alles offen“ und mit „Aufstieg“ (samt allen Feldern)", () => jeder((k, p, wo) => {
  const a = start(k.id, p), b = start(k.id, p);
  gleich(durchspielen(a.karte, a.z, false).offen, [], wo + " offen");
  gleich(durchspielen(b.karte, b.z, true), { offen: [], felder: FELDER.length }, wo + " Aufstieg");
}));
test("Gegenprobe: eine unmögliche Anforderung fällt auf", () => {
  const { karte, z } = start("zwillingsufer", 0); karte.gebiete.find((g) => g.id === "furtost").eroberung.braucht = [{ art: "gebiete", n: 6 }];
  wahr(durchspielen(karte, z, false).offen.includes("furtost"));
});
test("Verlangter Clan-Ruhm ist mit zwei Sternen in den Missionen davor erreichbar", () => {
  const alle = []; (function such(o) { if (o && typeof o === "object") { if (o.sterne_ruhm) alle.push(o); Object.values(o).forEach(such); } })(K);
  for (const k of KARTEN) {
    const bis = k.ab ? alle.findIndex((m) => m.id === k.ab) + 1 : 0, da = alle.slice(0, bis).reduce((s, m) => s + m.sterne_ruhm[0], 0);
    for (const s of STUFEN[k.id]) for (const b of s.braucht) if (b.art === "ruhm") wahr(b.n <= da, k.id + ": " + b.n + " von " + da);
  }
});
test("Besetzen: erst die Bedingungen, dann die Kosten; Meldung nennt, was fehlt", () => {
  const { karte, z } = start("zwillingsufer", 0), gid = karte.gebiete.find((g) => z.besitz[g.id] === "spieler").id;
  gleich(W.kannBesetzen(karte, z, "westwiese", T).ok, true); z.lager = { holz: 100, stein: 100, nahrung: 100 }; z.siedler = 5;
  let k = W.kannBesetzen(karte, z, "westbruch", T);
  wahr(!k.ok && k.grund.includes("8 Bewohner haben") && k.grund.includes("Einen Steinbruch haben"), k.grund); gleich(k.braucht.map((b) => b.erfuellt), [false, false]);
  z.siedler = 8; z.bebaut[gid][1] = { typ: "steinmetz", stufe: 0, bau: {} }; wahr(!W.kannBesetzen(karte, z, "westbruch", T).ok, "Baustelle zählt nicht");
  z.bebaut[gid][1] = { typ: "steinmetz", stufe: 1 }; wahr(W.besetzen(karte, z, "westbruch", T).ok);
  gleich([z.besitz.westbruch, z.lager.holz, z.lager.stein], ["spieler", 40, 70]);
  k = W.kannBesetzen(karte, z, "furtwest", T); wahr(!k.ok && k.braucht.length === 1, "Holzfällerhütte fehlt");
  gleich(fortschritt({ art: "ruhm", n: 200 }, { frei: { ruhm: 150 } }, karte), { ist: 150, soll: 200, erfuellt: false });
});
test("Texte: Gebäudenamen wie in den Spieldaten, deutsch und englisch", () => {
  const de = (b) => { spracheFestlegen("de"); return zielText(b, (x) => x); }, en = (b) => { spracheFestlegen("en"); const s = zielText(b, (x) => x); spracheFestlegen("de"); return s; };
  for (const [typ, d] of Object.entries(D.gebaeude)) { const b = { art: "gebaeude", typ, stufe: 2, n: 1 }; gleich(de(b), d.name + " auf Stufe 2 haben"); gleich(en(b), "Have the " + d.name_en + " at level 2"); }
  gleich([de({ art: "gebaeude", typ: "haus", stufe: 2, n: 3 }), de({ art: "gebaeude", typ: "schmiede", stufe: 1, n: 1 }), en({ art: "gebaeude", typ: "schmiede", stufe: 1, n: 1 })], ["3 Wohnhäuser auf Stufe 2 haben", "Eine Schmiede haben", "Have a Smithy"]);
  gleich([de({ art: "ruhm", n: 200 }), en({ art: "ruhm", n: 200 })], ["200 Clan-Ruhm haben (aus der Kampagne)", "Have 200 Clan Renown (from the campaign)"]);
});
test("Runden: Nachbarn, Häfen und Clan-Ruhm in den Daten passen zu den echten Karten", () => {
  for (const k of KARTEN) {
    const { karte } = start(k.id, 0);
    for (const g of karte.gebiete) gleich(karte.gebiete.filter((h) => h !== g && grenztAnEigenes(karte, { besitz: { [g.id]: "spieler" } }, h.id)).map((h) => h.id).sort(), [...NACHBARN[k.id][g.id]].sort(), k.id + ": " + g.id);
    gleich(karte.gebiete.filter((g) => g.bauplaetze.some((b) => b.kai)).map((g) => g.id).sort(), [...HAEFEN[k.id]].sort(), k.id);
    gleich(STUFEN[k.id].flatMap((s) => s.braucht).find((b) => b.art === "ruhm")?.n || 0, RUHM[k.id], k.id);
  }
});
test("Nach dem Meistern neue Anforderungen: 40 Runden auf jedem Startplatz ohne Sackgasse, mit und ohne „Aufstieg“", () => jeder((k, p, wo) => {
  const gesehen = new Set();
  for (let r = 0; r <= 40; r++) {
    const a = start(k.id, p, r), b = start(k.id, p, r); gesehen.add(JSON.stringify(a.karte.gebiete.map((g) => g.eroberung)));
    gleich(JSON.stringify(b.karte.gebiete.map((g) => g.eroberung)), JSON.stringify(a.karte.gebiete.map((g) => g.eroberung)), wo + ": gleiche Runde, gleiche Anforderungen");
    gleich(durchspielen(a.karte, a.z, false).offen, [], wo + " Runde " + r + " offen"); gleich(durchspielen(b.karte, b.z, true), { offen: [], felder: FELDER.length }, wo + " Runde " + r + " Aufstieg");
  }
  gleich(gesehen.size, 41, wo + ": jede Runde anders");
}));
test("Runde fehlt oder ist Unsinn: die ersten Anforderungen", () => {
  const def = j("karten/dreibund.json"), eins = JSON.stringify(gebietsPlan(def, { karte: "dreibund", platz: 1 }));
  for (const runde of [0, -1, 1.5, "3", null]) gleich(JSON.stringify(gebietsPlan(def, { karte: "dreibund", platz: 1, runde })), eins);
  wahr(JSON.stringify(gebietsPlan(def, { karte: "dreibund", platz: 1, runde: 1 })) !== eins); gleich(gebietsPlan(def, null), { folge: [], stufen: [] });
});
