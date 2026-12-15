// Heerfahrt 2: Speerträger (Bonus gegen große Bestien) und Berserker (Kriegerhalle Stufe 3) – eigene Freischaltung
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, einheitErzeugen, kannAusbilden, wirksameWerte } from "../src/logik/armee.js";
import { alleMissionen, freigeschaltetFuer } from "../src/logik/mission.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const KA = lies("../src/daten/kampagne.json");
const K = erzeugeKarte(M, T);

function halle(stufe, frei = M.freigeschaltet) {
  const z = neueWirtschaft(K, { ...M, freigeschaltet: frei }, D);
  z.siedler = 8; Object.assign(z.lager, { holz: 200, nahrung: 200 });
  z.bebaut.espenwald[1] = { typ: "kriegerhalle", stufe, arbeiter: 0, bezahlt: {}, bau: null };
  armeeAnlegen(K, z, E, T);
  return z;
}
// erster Treffer eines Spieler-Kämpfers gegen einen Gegner direkt daneben
function ersterTreffer(typ, gegner) {
  const z = halle(1);
  z.armee.einheiten = [];
  const g = K.gebiete.find((x) => x.id === "espenwald"), x = g.mitte.x + 0.5, y = g.mitte.y + 0.5;
  const u = einheitErzeugen(z, E, typ, { x, y });
  einheitErzeugen(z, E, gegner, { x: x + 0.6, y }, { clan: "wild" });
  for (let i = 0; i < 100; i++) { const t = armeeTakt(K, z, D, E, T, 0.05).find((e) => e.art === "treffer" && e.vonId === u.id); if (t) return t.schaden; }
  return null;
}

console.log("Speerträger & Berserker (Heerfahrt 2):");

test("Speerträger: 2,5-facher Angriff gegen große Bestien (Fjordbestie, Höhlenwicht), normal gegen andere", () => {
  gleich(ersterTreffer("speertraeger", "fjordbestie"), 7 * 2.5 - 5, "gegen die Fjordbestie (Rüstung 5): 17,5 − 5");
  gleich(ersterTreffer("speertraeger", "hoehlenwicht"), 7 * 2.5 - 3, "gegen den Höhlenwicht (Rüstung 3)");
  gleich(ersterTreffer("speertraeger", "frostkriecher"), 7 - 1, "gegen einen Frostkriecher: kein Bonus");
  gleich(ersterTreffer("krieger", "fjordbestie"), 8 - 5, "ein Axtkrieger schafft gegen die Bestie nur 3");
});

test("Berserker: braucht Kriegerhalle Stufe 3; Speerträger Stufe 2 – beide nur mit eigener Freischaltung", () => {
  const z2 = halle(2);
  wahr(kannAusbilden(z2, D, E, "espenwald", 1, "speertraeger", T).ok, "Speerträger an Halle 2 (freies Spiel)");
  const b2 = kannAusbilden(z2, D, E, "espenwald", 1, "berserker", T);
  wahr(!b2.ok && /Stufe 3/.test(b2.grund), "Berserker an Halle 2: " + b2.grund);
  wahr(kannAusbilden(halle(3), D, E, "espenwald", 1, "berserker", T).ok, "Berserker an Halle 3");
  const ohne = halle(3, { ...M.freigeschaltet, speertraeger: 0, berserker: 0 });
  const s = kannAusbilden(ohne, D, E, "espenwald", 1, "speertraeger", T);
  wahr(!s.ok && s.gesperrt && /freigeschaltet/.test(s.grund), "ohne Freischaltung: " + s.grund);
  wahr(!kannAusbilden(ohne, D, E, "espenwald", 1, "berserker", T).ok, "Berserker ohne Freischaltung");
  wahr(kannAusbilden(ohne, D, E, "espenwald", 1, "krieger", T).ok, "Axtkrieger gehen immer");
});

test("Ausrüstung aus der Schmiede gilt auch für Speerträger und Berserker", () => {
  const z = halle(1);
  z.armee.ausruestung = { speertraeger: 3, berserker: 2 };
  gleich(wirksameWerte(z, E, { typ: "speertraeger", seite: "spieler" }).angriff, 7 + 6);
  gleich(wirksameWerte(z, E, { typ: "berserker", seite: "spieler" }).ruestung, 0 + 2);
});

test("Heerfahrt 1 bleibt wie sie war: keine Mission schaltet Speerträger, Berserker oder Kriegerhalle 3 frei", () => {
  for (const m of alleMissionen(KA).filter((m) => m.heerfahrt === "espenhain")) {
    const f = freigeschaltetFuer(KA, m.id);
    wahr(!(f.speertraeger > 0) && !(f.berserker > 0) && (f.kriegerhalle || 0) <= 2, m.id);
  }
});
