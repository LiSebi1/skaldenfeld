// Heerfahrt 2: Köhlerei (Holz → Kohle) → Schmelze Stufe 3 (Eisen + Kohle → Stahl) → Schmiede Stufe 3 (Stahl-Ausrüstung)
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, takt, kannSchmieden, schmieden, ausruestungsStufe, schmelzLinien, leistenReihen, leistenRohstoffe, nutzbareRohstoffe, maxStufe } from "../src/logik/wirtschaft.js";
import { alleMissionen, freigeschaltetFuer } from "../src/logik/mission.js";
import { armeeAnlegen, wirksameWerte, einheitErzeugen } from "../src/logik/armee.js";
import { neueBewohner, bewohnerTakt } from "../src/logik/bewohner.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const KA = lies("../src/daten/kampagne.json");
const K = erzeugeKarte(M, T);

function mit(typ, stufe, arbeiter, lager = {}) {
  const z = neueWirtschaft(K, M, D);
  z.siedler = 6; z.lager.nahrung = 500;
  Object.assign(z.lager, lager);
  z.bebaut.espenwald[1] = { typ, stufe, arbeiter, bezahlt: {}, bau: null };
  return z;
}
const g1 = (z) => z.bebaut.espenwald[1];

console.log("Stahl (Köhlerei → Schmelze 3 → Schmiede 3):");

test("Köhlerei: 2 Holz → 1 Kohle aus dem Lager, 2 Köhler × 1,5/min = 1 Stück je 20 s", () => {
  const z = mit("koehlerei", 1, 2, { holz: 10 });
  takt(K, z, D, 1);
  gleich(z.lager.holz, 8, "das erste Holz geht beim Start in den Meiler");
  takt(K, z, D, 18);
  gleich(z.lager.kohle || 0, 0, "nach 19 s noch nicht fertig");
  takt(K, z, D, 1);
  gleich(z.lager.kohle, 1, "nach 20 s: 1 Kohle");
  gleich(z.lager.holz, 6, "das nächste Holz ist schon im Meiler");
  wahr(nutzbareRohstoffe(z, D).has("kohle"), "Kohle ist im freien Spiel gewinnbar");
});

test("Schmelze Stufe 3: 1 Eisen + 1 Kohle → 1 Stahl (3 Schmelzer am Stahl = 1 Stück je 13⅓ s)", () => {
  const z = mit("schmelze", 3, 3, { eisen: 5, kohle: 5 });
  g1(z).waren = { bronze: 0, eisen: 0, stahl: 3 };
  takt(K, z, D, 13);
  gleich(z.lager.stahl || 0, 0, "nach 13 s noch nicht");
  takt(K, z, D, 1);
  gleich(z.lager.stahl, 1, "nach 14 s: 1 Stahl");
  gleich([z.lager.eisen, z.lager.kohle], [3, 3], "je Stück 1 Eisen + 1 Kohle (das zweite ist schon im Ofen)");
  const ohneKohle = mit("schmelze", 3, 3, { eisen: 5 });
  ohneKohle.bebaut.espenwald[1].waren = { bronze: 0, eisen: 0, stahl: 3 };
  gleich(schmelzLinien(ohneKohle, D, g1(ohneKohle)).find((l) => l.ware === "stahl").fehlt, ["kohle"], "ohne Kohle kein Stahl");
  const st2 = mit("schmelze", 2, 3, { eisen: 5, kohle: 5 });
  takt(K, st2, D, 120);
  gleich(st2.lager.stahl || 0, 0, "Stufe 2 macht keinen Stahl");
});

test("Schmiede Stufe 3: Stahl-Ausrüstung (20 Stahl + 30 Holz, 80 s) → Stufe 3, +6 Angriff / +3 Rüstung", () => {
  const z = mit("schmiede", 3, 1, { holz: 100, stahl: 25 });
  armeeAnlegen(K, z, E, T);
  wahr(kannSchmieden(mit("schmiede", 2, 1, { holz: 100, stahl: 25 }), D, "espenwald", 1, 3, T).gesperrt, "Stufe 2 kann keinen Stahl schmieden");
  const u = einheitErzeugen(z, E, "krieger", { x: 5, y: 5 });
  const vorher = wirksameWerte(z, E, u);
  wahr(kannSchmieden(z, D, "espenwald", 1, 3, T).vorher, "Stahl erst nach Eisen (Stufe für Stufe)");
  z.armee.ausruestung = { ...z.armee.ausruestung, krieger: 2 };
  const vorher2 = wirksameWerte(z, E, u);
  wahr(schmieden(z, D, "espenwald", 1, 3, T).ok, "nach Eisen geht Stahl");
  gleich([z.lager.stahl, z.lager.holz], [5, 70]);
  takt(K, z, D, 79);
  gleich(ausruestungsStufe(z, "krieger"), 2, "nach 79 s noch nicht");
  takt(K, z, D, 1);
  gleich(ausruestungsStufe(z, "krieger"), 3);
  const nachher = wirksameWerte(z, E, u);
  gleich([nachher.angriff - vorher.angriff, nachher.ruestung - vorher.ruestung], [6, 3]);
  wahr(nachher.angriff > vorher2.angriff, "Stahl stärker als Eisen");
});

test("Leiste: Holz bleibt einzeln (Grundrohstoff), Eisenerz → Eisen + Kohle → Stahl steht als Kette beieinander", () => {
  const reihe = (ids) => leistenReihen(D, ids).map((r) => r.ids.join("+") + (r.ziel ? "→" + r.ziel : ""));
  // seit 18.12.2026 als Kette (Wunsch Sebastian: „Stahl braucht Eisen und Kohle – sichtbar machen“)
  gleich(reihe(["holz", "stein", "nahrung", "eisenerz", "eisen", "kohle", "stahl"]), ["holz", "stein", "nahrung", "eisenerz+eisen+kohle+stahl→stahl"]);
  gleich(reihe(["holz", "kohle"]), ["holz", "kohle"], "Holz → Kohle wird nicht zusammengefasst");
  const alle = ["holz", "kohle", "stahl", "eisen", "eisenerz", "stein", "kupfererz", "zinnerz", "bronze"];
  gleich(leistenReihen(D, alle).flatMap((r) => r.ids).sort(), [...alle].sort(), "nichts geht verloren");
  const z = mit("koehlerei", 1, 2, { holz: 50 });
  takt(K, z, D, 2);
  wahr(leistenRohstoffe(z, D, { kohle: 3 }).includes("kohle"), "Kohle erscheint oben, sobald der Meiler arbeitet");
});

test("Heerfahrt 1 bleibt wie sie war: keine Mission schaltet Köhlerei, Schmelze 3 oder Schmiede 3 frei", () => {
  for (const m of alleMissionen(KA).filter((m) => m.heerfahrt === "espenhain")) {
    const f = freigeschaltetFuer(KA, m.id);
    wahr(!(f.koehlerei > 0) && (f.schmelze || 0) <= 2 && (f.schmiede || 0) <= 2, m.id + ": " + JSON.stringify({ k: f.koehlerei, s: f.schmelze, sm: f.schmiede }));
  }
});

test("Bewohner: Köhler holen Holz und bringen Kohle, Stahl-Schmelzer holen Eisen und Kohle", () => {
  const z = mit("koehlerei", 1, 2, { holz: 40 });
  z.bebaut.espenwald[2] = { typ: "schmelze", stufe: 3, arbeiter: 3, bezahlt: {}, bau: null, waren: { bronze: 0, eisen: 0, stahl: 3 } };
  z.lager.eisen = 20; z.lager.kohle = 20;
  const W = neueBewohner(K, T, K.saat);
  const traegt = new Set(), werk = new Set();
  for (let i = 0; i < 1200; i++) { bewohnerTakt(W, K, z, D, 0.1); for (const f of W.figuren) { if (f.traegt) traegt.add(f.job?.key?.endsWith("/1") ? "k:" + f.traegt : "s:" + f.traegt); } }
  wahr(traegt.has("k:holz") && traegt.has("k:kohle"), "Köhler tragen Holz und Kohle: " + [...traegt].join(","));
  wahr(traegt.has("s:eisen") && traegt.has("s:kohle") && traegt.has("s:stahl"), "Schmelzer tragen Eisen, Kohle und den Stahlbarren: " + [...traegt].join(","));
});
