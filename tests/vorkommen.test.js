import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, gebietNachId } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, baue, takt } from "../src/logik/wirtschaft.js";
import { alleBrocken, naechsterBrocken, brockenSchluessel } from "../src/logik/vorkommen.js";
import { besterPlatz } from "../src/logik/standort.js";
import { neueBewohner, bewohnerTakt } from "../src/logik/bewohner.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const K = erzeugeKarte(M, T);
const summe = (l) => l.reduce((s, b) => s + b.rest, 0);

console.log("Abbaubare Brocken (Stein/Erz):");

test("Brocken enthalten zusammen genau den Vorrat, unterschiedlich groß", () => {
  const z = neueWirtschaft(K, M, D);
  const alle = alleBrocken(K, z);
  for (const g of K.gebiete) for (const id of ["stein", "kupfererz", "zinnerz", "eisenerz", "gluterz"]) {
    const l = alle.filter((b) => b.gid === g.id && b.rohstoff === id);
    if (!g.ressourcen[id]) { gleich(l.length, 0); continue; }
    wahr(l.length >= 3, g.id + " " + id + ": " + l.length + " Brocken");
    gleich(summe(l), g.ressourcen[id], g.id + " " + id + " Summe");
    wahr(new Set(l.map((b) => b.max)).size >= 2, g.id + " " + id + ": verschiedene Größen " + l.map((b) => b.max));
  }
  gleich(brockenSchluessel(K).size, alle.length);
});

test("Abbau: der Brocken am Steinbruch schrumpft zuerst, leere Brocken sind weg", () => {
  const z = neueWirtschaft(K, M, D); z.lager.holz = 100;
  const best = besterPlatz(K, z, "espenwald", "steinmetz");
  baue(K, z, D, "espenwald", best.nr, "steinmetz", T);
  const p = gebietNachId(K, "espenwald").bauplaetze[best.nr];
  const vor = alleBrocken(K, z).filter((b) => b.gid === "espenwald");
  const erster = naechsterBrocken(K, z, "espenwald", ["stein"]);
  const dist = (b) => Math.hypot(b.x - p.x, b.y - p.y);
  for (const b of vor) wahr(dist(erster) <= dist(b) + 1e-9, "nächster Brocken zuerst");
  z.vorrat.espenwald.stein -= erster.max - 1;   // fast leer
  const n1 = alleBrocken(K, z).find((b) => b.schluessel === erster.schluessel);
  gleich(n1.rest, 1, "der erste Brocken ist fast aufgebraucht");
  gleich(alleBrocken(K, z).filter((b) => b.gid === "espenwald" && b.schluessel !== erster.schluessel).every((b) => b.rest === b.max), true, "die anderen unberührt");
  z.vorrat.espenwald.stein = 0;
  gleich(summe(alleBrocken(K, z).filter((b) => b.gid === "espenwald")), 0);
  gleich(naechsterBrocken(K, z, "espenwald", ["stein"]), null);
});

test("Steinmetz hackt direkt am Brocken, der gerade schrumpft", () => {
  const z = neueWirtschaft(K, M, D), W = neueBewohner(K, T, 5); z.lager.holz = 100;
  const best = besterPlatz(K, z, "espenwald", "steinmetz");
  baue(K, z, D, "espenwald", best.nr, "steinmetz", T);
  let amBrocken = 0;
  for (let i = 0; i < 900; i++) {
    takt(K, z, D, 0.1, { bauAktiv: W.amBauen || new Set() }); bewohnerTakt(W, K, z, D, 0.1);
    const b = naechsterBrocken(K, z, "espenwald", ["stein"]);
    for (const f of W.figuren) if (f.job?.art === "steinmetz" && f.pose === "arbeiten" && b && Math.hypot(f.x - b.x - 0.5, f.y - b.y - 0.5) < 1.3) amBrocken++;
  }
  wahr(amBrocken > 20, "Steinmetze arbeiten am Brocken: " + amBrocken);
  wahr(z.vorrat.espenwald.stein < 90, "Stein wurde abgebaut: " + z.vorrat.espenwald.stein);
});

test("Eingeteilte Siedler laufen sofort los (sitzen nicht erst fertig)", () => {
  const z = neueWirtschaft(K, M, D), W = neueBewohner(K, T, 9);
  for (let i = 0; i < 120; i++) bewohnerTakt(W, K, z, D, 0.1);       // alle sitzen am Feuer
  wahr(W.figuren.every((f) => f.pose === "sitzen"), "alle sitzen");
  baue(K, z, D, "espenwald", 1, "holzfaeller", T);
  for (let i = 0; i < 10; i++) bewohnerTakt(W, K, z, D, 0.1);          // 1 s
  const bauer = W.figuren.filter((f) => f.job?.art === "bauen");
  gleich(bauer.length, 2);
  for (const f of bauer) gleich(f.pose, "gehen", "Bauarbeiter " + f.id + " läuft nach 1 s schon");
});
