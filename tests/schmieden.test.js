import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { test, gleich, wahr } from "./pruef.js";
import { SpielerDaten } from "../src/logik/spielerdaten.js";
import * as Inv from "../src/logik/inventar.js";
import * as Schmiede from "../src/logik/schmieden.js";

const hier = dirname(fileURLToPath(import.meta.url));
const laden = (p) => JSON.parse(readFileSync(join(hier, "..", "src", "daten", p), "utf8"));
const rezepte = laden("rezepte.json").rezepte;
const gegenstaende = laden("gegenstaende.json").gegenstaende;

console.log("Schmieden:");

test("Kupferbarren herstellen zieht Erz ab und gibt Barren", () => {
  const s = new SpielerDaten();
  Inv.hinzufuegen(s.inventar, "kupfererz", 2);
  const r = Schmiede.herstellen(s, rezepte.kupferbarren, gegenstaende);
  wahr(r.ok, "sollte klappen");
  gleich(Inv.menge(s.inventar, "kupfererz"), 0);
  gleich(Inv.menge(s.inventar, "kupferbarren"), 1);
});

test("Schmieden gibt Erfahrung", () => {
  const s = new SpielerDaten();
  Inv.hinzufuegen(s.inventar, "kupfererz", 2);
  const r = Schmiede.herstellen(s, rezepte.kupferbarren, gegenstaende);
  gleich(s.skillErfahrung("schmieden"), rezepte.kupferbarren.erfahrung);
  gleich(r.skill_ereignis.gewonnen, rezepte.kupferbarren.erfahrung);
});

test("Ohne Zutaten schlägt Herstellung fehl", () => {
  const s = new SpielerDaten();
  const r = Schmiede.herstellen(s, rezepte.kupferbarren, gegenstaende);
  wahr(!r.ok, "sollte fehlschlagen");
  gleich(r.grund, "zutat");
});

test("Zu niedriges Level blockiert Rezept", () => {
  const s = new SpielerDaten();
  Inv.hinzufuegen(s.inventar, "eisenerz", 2);
  const r = Schmiede.pruefen(s, rezepte.eisenbarren, gegenstaende); // braucht schmieden 15
  wahr(!r.ok, "sollte blockiert sein");
  gleich(r.grund, "level");
});
