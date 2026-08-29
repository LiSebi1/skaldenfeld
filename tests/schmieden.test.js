import { test, gleich, wahr } from "./pruef.js";
import { SpielerDaten } from "../src/logik/spielerdaten.js";
import * as Inv from "../src/logik/inventar.js";
import * as Schmiede from "../src/logik/schmieden.js";
import { gesamtErfahrungFuerLevel } from "../src/logik/levelkurve.js";

// Eigenständige Testrezepte (unabhängig von den JSON-Daten), die die Herstell-Logik prüfen.
const gegenstaende = {
  kupferbarren: { name: "Kupferbarren", stapelbar: true },
  kupferschwert: { name: "Kupferschwert", stapelbar: false },
  eisenschwert: { name: "Eisenschwert", stapelbar: false },
};
const rez = {
  kupferschwert: { name: "Kupferschwert", ergebnis: "kupferschwert", menge: 1,
    bedingungen: { schmieden: 2 }, zutaten: { kupferbarren: 2, holz: 1 }, erfahrung: 25 },
  eisenschwert: { name: "Eisenschwert", ergebnis: "eisenschwert", menge: 1,
    bedingungen: { schmieden: 16 }, zutaten: { eisenbarren: 3, holz: 1 }, erfahrung: 90 },
};

console.log("Schmieden:");

test("Waffe herstellen zieht Zutaten ab und gibt Ergebnis", () => {
  const s = new SpielerDaten();
  erfahrungFuerLevel(s, "schmieden", 2);
  Inv.hinzufuegen(s.inventar, "kupferbarren", 2);
  Inv.hinzufuegen(s.inventar, "holz", 1, false);
  const r = Schmiede.herstellen(s, rez.kupferschwert, gegenstaende);
  wahr(r.ok, "sollte klappen");
  gleich(Inv.menge(s.inventar, "kupferbarren"), 0);
  gleich(Inv.menge(s.inventar, "kupferschwert"), 1);
});

test("Schmieden gibt Erfahrung", () => {
  const s = new SpielerDaten();
  erfahrungFuerLevel(s, "schmieden", 2);
  Inv.hinzufuegen(s.inventar, "kupferbarren", 2);
  Inv.hinzufuegen(s.inventar, "holz", 1, false);
  const vorher = s.skillErfahrung("schmieden");
  const r = Schmiede.herstellen(s, rez.kupferschwert, gegenstaende);
  gleich(r.skill_ereignis.gewonnen, rez.kupferschwert.erfahrung);
  gleich(s.skillErfahrung("schmieden") - vorher, rez.kupferschwert.erfahrung);
});

test("Ohne Zutaten schlägt Herstellung fehl", () => {
  const s = new SpielerDaten();
  erfahrungFuerLevel(s, "schmieden", 2);
  const r = Schmiede.herstellen(s, rez.kupferschwert, gegenstaende);
  wahr(!r.ok, "sollte fehlschlagen");
  gleich(r.grund, "zutat");
});

test("Zu niedriges Level blockiert Rezept", () => {
  const s = new SpielerDaten();
  Inv.hinzufuegen(s.inventar, "eisenbarren", 3);
  Inv.hinzufuegen(s.inventar, "holz", 1, false);
  const r = Schmiede.pruefen(s, rez.eisenschwert, gegenstaende); // braucht schmieden 16
  wahr(!r.ok, "sollte blockiert sein");
  gleich(r.grund, "level");
});

// Hilfe: Skill exakt auf ein Level heben.
function erfahrungFuerLevel(s, skill, level) {
  s.skills[skill] = { erfahrung: gesamtErfahrungFuerLevel(level) };
}
