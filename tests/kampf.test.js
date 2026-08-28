import { test, gleich, wahr } from "./pruef.js";
import { SpielerDaten } from "../src/logik/spielerdaten.js";
import * as Inv from "../src/logik/inventar.js";
import * as Kampf from "../src/logik/kampf.js";

console.log("Kampf:");

// Fester "Zufall" für deterministische Tests: rng()=0.5 -> Streuung 1.0 (kein Zufallseinfluss).
const festesRng = () => 0.5;

const frostkriecher = { name: "Frostkriecher", lebenspunkte: 30, angriff: 4, verteidigung: 1, erfahrung: 20, beute: [] };

test("Schadensformel: Angriff minus Verteidigung, mind. 1", () => {
  gleich(Kampf.schaden(5, 1, festesRng), 4);
  gleich(Kampf.schaden(1, 10, festesRng), 1); // nie unter 1
});

test("Spieler-Angriff = Kampf-Level + Waffe", () => {
  const s = new SpielerDaten();
  const gegenstaende = { kupferschwert: { attribute: { angriff: 4 } } };
  s.ausruestung.waffe = "kupferschwert";
  gleich(Kampf.spielerAngriff(s, gegenstaende), 1 + 4); // Level 1 + 4
});

test("Angriffsrunde reduziert HP beider Seiten", () => {
  const s = new SpielerDaten();
  const z = Kampf.neuerKampf(s, frostkriecher, {});
  const hpVorher = z.spieler_hp;
  Kampf.angreifen(z, festesRng);
  wahr(z.gegner_hp < z.gegner_max, "Gegner nimmt Schaden");
  wahr(z.spieler_hp < hpVorher, "Spieler nimmt Schaden");
});

test("Sieg beendet den Kampf", () => {
  const s = new SpielerDaten();
  const schwach = { name: "Motte", lebenspunkte: 1, angriff: 1, verteidigung: 0, erfahrung: 5, beute: [] };
  const z = Kampf.neuerKampf(s, schwach, {});
  Kampf.angreifen(z, festesRng);
  wahr(z.vorbei && z.sieg, "sollte gewonnen sein");
});

test("Beute vergeben gibt Kampf-XP", () => {
  const s = new SpielerDaten();
  const r = Kampf.beuteVergeben(s, frostkriecher, {}, festesRng);
  gleich(s.skillErfahrung("kampf"), 20);
  gleich(r.skill_ereignis.gewonnen, 20);
});

test("Beute-Chance: rng über Schwelle -> kein Drop", () => {
  const s = new SpielerDaten();
  const monster = { name: "X", erfahrung: 0, beute: [{ id: "holz", menge: 1, chance: 0.5 }] };
  const r = Kampf.beuteVergeben(s, monster, { holz: { stapelbar: true } }, () => 0.9); // 0.9 > 0.5
  gleich(r.beute.length, 0);
  gleich(Inv.menge(s.inventar, "holz"), 0);
});
