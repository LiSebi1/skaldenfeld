// Antippen von Gebäuden: der sichtbare Umriss zählt, nicht nur das Bodenquadrat (treffer.js)
import { test, gleich, wahr } from "./pruef.js";
import { trefferWahl, gebaeudeUnter, UMRISS_HOEHE, UMRISS_HOEHE_STANDARD } from "../src/darstellung/treffer.js";

console.log("Antippen von Gebäuden");

test("Dach über dem Bodenquadrat trifft das Gebäude; daneben/darüber nicht", () => {
  const haus = { cx: 100, cy: 200, typ: "haus", nr: 1 };
  gleich(gebaeudeUnter([haus], 100, 200)?.nr, 1, "Fußpunkt");
  gleich(gebaeudeUnter([haus], 100, 200 - 30)?.nr, 1, "Dach 30 px über dem Fußpunkt");
  gleich(gebaeudeUnter([haus], 118, 190)?.nr, 1, "Seitenwand");
  gleich(gebaeudeUnter([haus], 100, 200 - UMRISS_HOEHE_STANDARD - 5), null, "über dem Dach");
  gleich(gebaeudeUnter([haus], 140, 195), null, "seitlich daneben");
  gleich(gebaeudeUnter([haus], 100, 230), null, "weit darunter");
});

test("Wachturm ist höher als ein Wohnhaus", () => {
  const turm = { cx: 0, cy: 0, typ: "wachturm" }, haus = { cx: 0, cy: 0, typ: "haus" };
  const y = -(UMRISS_HOEHE_STANDARD + 10);
  wahr(gebaeudeUnter([turm], 0, y) && !gebaeudeUnter([haus], 0, y), "Turmspitze trifft, beim Haus Luft");
});

test("Überlappen sich zwei Gebäude, gewinnt das vordere", () => {
  const hinten = { cx: 0, cy: 100, typ: "langhaus", nr: "hinten" }, vorn = { cx: 10, cy: 130, typ: "haus", nr: "vorn" };
  gleich(gebaeudeUnter([hinten, vorn], 5, 110).nr, "vorn", "Bereich, den beide abdecken");
  gleich(gebaeudeUnter([vorn, hinten], 5, 110).nr, "vorn", "Reihenfolge egal");
  gleich(gebaeudeUnter([hinten, vorn], -5, 60).nr, "hinten", "nur das hintere (hoch oben)");
});

test("Leerer Bauplatz hinter einem Haus ist antippbar (Fehler vom 25.12.2026: Nordhain Platz 5), ein bebauter wie bisher", () => {
  const haus = { cx: 100, cy: 200, typ: "langhaus", nr: 0 }, platz = (leer) => ({ cx: 95, cy: 175, kachel: true, leer, nr: 4 });
  gleich(gebaeudeUnter([haus], 97, 175)?.nr, 0, "der Umriss des Hauses reicht bis über den Platz");
  gleich([trefferWahl([haus, platz(true)], 97, 175).nr, trefferWahl([haus, platz(false)], 97, 175).nr, trefferWahl([haus], 100, 200).nr], [4, 0, 0]);
});

test("Getreidefarm hinter einer Turm-Baustelle ist antippbar (Fehler vom 26.12.2026), der Turm auch", () => {
  const farm = { cx: 100, cy: 100, typ: "getreidefarm", id: "g", nr: 1 }, turm = { cx: 125, cy: 135, typ: "wachturm", id: "g", nr: 2 }, k = [farm, turm];
  for (const [x, y] of [[100, 80], [110, 85], [112, 78], [90, 95], [80, 80]]) gleich(trefferWahl(k, x, y).nr, 1, "Farm bei " + x + "/" + y);
  for (const [x, y] of [[125, 135], [125, 100], [135, 85], [120, 118]]) gleich(trefferWahl(k, x, y).nr, 2, "Turm bei " + x + "/" + y);
});
test("Noch ein Tipp auf dieselbe Stelle wählt das Gebäude dahinter und dann wieder das erste; liegt dort nur eines, bleibt es", () => {
  const farm = { cx: 100, cy: 100, typ: "getreidefarm", id: "g", nr: 1 }, turm = { cx: 125, cy: 135, typ: "wachturm", id: "g", nr: 2 }, k = [farm, turm];
  gleich([trefferWahl(k, 110, 85).nr, trefferWahl(k, 110, 85, { id: "g", nr: 1 }).nr, trefferWahl(k, 110, 85, { id: "g", nr: 2 }).nr], [1, 2, 1]);
  gleich(trefferWahl(k, 80, 80, { id: "g", nr: 1 }).nr, 1); gleich(trefferWahl(k, 110, 85, { id: "anderes", nr: 1 }).nr, 1, "andere Auswahl: das nächste");
  const platz = { cx: 100, cy: 100 + 1e-3, kachel: true, leer: false, id: "g", nr: 1 }; gleich(trefferWahl([farm, platz], 100, 98, { id: "g", nr: 1 }).nr, 1, "Kachel und Haus sind dasselbe");
  const leer = { cx: 100, cy: 76, kachel: true, leer: true, id: "g", nr: 9 }; gleich([trefferWahl([farm, leer], 100, 78).nr, trefferWahl([farm, leer], 100, 78, { id: "g", nr: 9 }).nr], [9, 1]);
});
