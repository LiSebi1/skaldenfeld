// Heerfahrt 2: größere Karten (Nebelfjord 60×44 mit Fjorden) – lange Wege um den Fjord, Rechenzeit je Takt
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, gebietNachId } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, takt } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, befehl, lebend } from "../src/logik/armee.js";
import { kiAnlegen, kiTakt } from "../src/logik/ki.js";
import { neueBewohner, bewohnerTakt } from "../src/logik/bewohner.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/nebelfjord.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const K = erzeugeKarte(M, T);
const gebietVon = (u) => K.gebiete[K.gebietVon[Math.floor(u.y) * K.breite + Math.floor(u.x)]]?.id;

console.log("Größere Karten (Nebelfjord 60×44):");

test("Der Jarl marschiert vom Nebelwald bis zum Nordstrand – um den Fjord herum, ohne steckenzubleiben", () => {
  const z = neueWirtschaft(K, M, D);
  armeeAnlegen(K, z, E, T); kiAnlegen(K, z, D, E, T, M);
  z.ki.raben.naechsterAngriff = 1e9; z.ki.raben.naechsteErweiterung = 1e9; z.ki.frost.naechste = 1e9;
  // Wächter auf dem Weg ausblenden (hier zählt nur der Weg)
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.seite === "spieler");
  const jarl = lebend(z).find((u) => u.typ === "jarl");
  gleich(gebietVon(jarl), "nebelwald");
  for (const g of K.gebiete) if (g.id !== "nebelwald") z.besitz[g.id] = "neutral";
  befehl(K, z, E, T, [jarl.id], { art: "gebiet", gid: "nordstrand" });
  let t = 0;
  while (t < 240 && gebietVon(jarl) !== "nordstrand") { armeeTakt(K, z, D, E, T, 0.1); t += 0.1; }
  gleich(gebietVon(jarl), "nordstrand", "angekommen nach " + Math.round(t) + " s");
  wahr(t > 15, "der Weg ist lang (um den Fjord): " + Math.round(t) + " s");
});

test("Rechenzeit: ein Spieltakt (Wirtschaft, Armee, KI, Bewohner) bleibt auf der großen Karte unter 4 ms", () => {
  const z = neueWirtschaft(K, M, D);
  armeeAnlegen(K, z, E, T); kiAnlegen(K, z, D, E, T, M);
  const W = neueBewohner(K, T, K.saat);
  for (let i = 0; i < 50; i++) { takt(K, z, D, 0.25); armeeTakt(K, z, D, E, T, 0.25); kiTakt(K, z, D, E, T, 0.25); bewohnerTakt(W, K, z, D, 0.25); }   // aufwärmen
  const t0 = performance.now(), n = 400;
  for (let i = 0; i < n; i++) { takt(K, z, D, 0.25); armeeTakt(K, z, D, E, T, 0.25); kiTakt(K, z, D, E, T, 0.25); bewohnerTakt(W, K, z, D, 0.25); }
  const ms = (performance.now() - t0) / n;
  wahr(ms < 4, "je Takt " + ms.toFixed(2) + " ms");
  console.log("      (je Takt " + ms.toFixed(2) + " ms)");
});
