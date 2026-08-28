import { test, gleich, wahr } from "./pruef.js";
import { findeWeg, begehbar } from "../src/logik/wegfindung.js";

console.log("Wegfindung:");

// Kleine Testkarte: 2 = Fels (gesperrt), 0 = Gras.
const terrain = [
  [0, 0, 0, 0],
  [0, 2, 2, 0],
  [0, 0, 0, 0],
];

test("Gras begehbar, Fels nicht", () => {
  wahr(begehbar(terrain, 0, 0));
  wahr(!begehbar(terrain, 1, 1));
  wahr(!begehbar(terrain, -1, 0), "außerhalb ist gesperrt");
});

test("Findet Weg um die Fels-Mauer herum", () => {
  const weg = findeWeg(terrain, { x: 0, y: 0 }, { x: 3, y: 0 });
  wahr(weg.length > 0, "Weg muss existieren");
  gleich(weg[0], { x: 0, y: 0 });
  gleich(weg[weg.length - 1], { x: 3, y: 0 });
  // Jeder Schritt ist ein direkter Nachbar und begehbar.
  for (let i = 1; i < weg.length; i++) {
    const d = Math.abs(weg[i].x - weg[i - 1].x) + Math.abs(weg[i].y - weg[i - 1].y);
    gleich(d, 1, "nur Schritte auf Nachbarfelder");
    wahr(begehbar(terrain, weg[i].x, weg[i].y));
  }
});

test("Kein Weg auf ein gesperrtes Zielfeld", () => {
  gleich(findeWeg(terrain, { x: 0, y: 0 }, { x: 1, y: 1 }), []);
});

test("Ziel = Start liefert einen Ein-Feld-Pfad", () => {
  gleich(findeWeg(terrain, { x: 2, y: 2 }, { x: 2, y: 2 }), [{ x: 2, y: 2 }]);
});

test("Weg/Pflaster (4) ist begehbar", () => {
  const t = [[0, 4, 0]];
  wahr(begehbar(t, 1, 0));
});

test("gesperrte Felder (z. B. Gebäude) blockieren den Weg", () => {
  const frei = [[0, 0, 0]];
  const gesperrt = new Set(["1,0"]);
  gleich(findeWeg(frei, { x: 0, y: 0 }, { x: 2, y: 0 }, gesperrt), []); // Mauer in der Mitte
  wahr(!begehbar(frei, 1, 0, gesperrt));
});
