// Musikstück-Wahl (tonplan.js musikStueck): Ort, Kampfstimmung, Frost-Anteil
import { test, gleich } from "./pruef.js";
import { musikStueck } from "../src/logik/tonplan.js";

console.log("Musik");

test("Startseite und Kampagnenkarte: Titelmusik, auch bei Kampf und Frost", () => {
  gleich(musikStueck({ ort: "start", stimmung: "ruhe", frostAnteil: 0 }), "titel");
  gleich(musikStueck({ ort: "kampagne", stimmung: "ruhe", frostAnteil: 0 }), "titel");
  gleich(musikStueck({ ort: "start", stimmung: "kampf", frostAnteil: 1 }), "titel");
  gleich(musikStueck({ ort: "kampagne", stimmung: "kampf", frostAnteil: 0.9 }), "titel");
});
test("Mission: Kampf hat Vorrang vor Frost", () => {
  gleich(musikStueck({ ort: "mission", stimmung: "kampf", frostAnteil: 0 }), "kampf");
  gleich(musikStueck({ ort: "mission", stimmung: "kampf", frostAnteil: 1 }), "kampf");
});
test("Mission: Frost ab 0.5, darunter Dorf", () => {
  gleich(musikStueck({ ort: "mission", stimmung: "ruhe", frostAnteil: 0.5 }), "frost", "Grenzwert");
  gleich(musikStueck({ ort: "mission", stimmung: "ruhe", frostAnteil: 0.49 }), "dorf");
  gleich(musikStueck({ ort: "mission", stimmung: "ruhe", frostAnteil: 1 }), "frost");
  gleich(musikStueck({ ort: "mission", stimmung: "ruhe", frostAnteil: 0 }), "dorf");
});
test("Fehlende Angaben ergeben Dorf", () => {
  gleich(musikStueck({ ort: "mission" }), "dorf");
  gleich(musikStueck(), "dorf");
});
