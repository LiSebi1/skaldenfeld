import { test, gleich, wahr } from "./pruef.js";
import { SpielerDaten } from "../src/logik/spielerdaten.js";
import { erfahrungGeben } from "../src/logik/skills.js";

console.log("Skills:");

test("Erfahrung wird aufsummiert", () => {
  const s = new SpielerDaten();
  erfahrungGeben(s, "bergbau", 50);
  erfahrungGeben(s, "bergbau", 30);
  gleich(s.skillErfahrung("bergbau"), 80);
});

test("Levelaufstieg wird gemeldet", () => {
  const s = new SpielerDaten();
  const e = erfahrungGeben(s, "bergbau", 120); // > 100 -> Level 2
  wahr(e.aufgestiegen, "sollte aufsteigen");
  gleich(e.level_vorher, 1);
  gleich(e.level_nachher, 2);
});

test("Kein Aufstieg unter der Schwelle", () => {
  const s = new SpielerDaten();
  const e = erfahrungGeben(s, "bergbau", 50);
  wahr(!e.aufgestiegen, "sollte nicht aufsteigen");
});

test("Negative/0 Erfahrung ändert nichts", () => {
  const s = new SpielerDaten();
  erfahrungGeben(s, "bergbau", 0);
  gleich(s.skillErfahrung("bergbau"), 0);
});
