import { test, gleich, wahr } from "./pruef.js";
import { fitKamera } from "../src/logik/kamera.js";

console.log("Kamera (responsive über Gerätegrößen):");

// Beispielhafte Kartengröße in Weltpixeln.
const MAP_W = 1088, MAP_H = 664;

// Typische Viewports: Handy hoch/quer, Tablet hoch/quer, Desktop.
const geraete = [
  { name: "iPhone SE hoch", w: 375, h: 667 },
  { name: "iPhone 15 hoch", w: 393, h: 852 },
  { name: "iPhone quer", w: 852, h: 393 },
  { name: "iPad hoch", w: 768, h: 1024 },
  { name: "iPad quer", w: 1024, h: 768 },
  { name: "Laptop", w: 1366, h: 768 },
  { name: "Desktop groß", w: 1920, h: 1080 },
  { name: "sehr schmal", w: 320, h: 900 },
];

for (const g of geraete) {
  test(`${g.name} (${g.w}×${g.h}): Karte passt ganz hinein & zentriert`, () => {
    const k = fitKamera(g.w, g.h, MAP_W, MAP_H, 8);
    const belegtB = MAP_W * k.scale;
    const belegtH = MAP_H * k.scale;
    wahr(k.scale > 0, "Skalierung positiv");
    wahr(belegtB <= g.w + 0.5, `Breite passt (${belegtB.toFixed(0)} <= ${g.w})`);
    wahr(belegtH <= g.h + 0.5, `Höhe passt (${belegtH.toFixed(0)} <= ${g.h})`);
    wahr(k.offsetX >= -0.5 && k.offsetY >= -0.5, "zentriert, nichts abgeschnitten");
    // Mindestens eine Dimension füllt den nutzbaren Bereich (contain-Fit).
    const fuelltB = Math.abs(belegtB - (g.w - 16)) < 1;
    const fuelltH = Math.abs(belegtH - (g.h - 16)) < 1;
    wahr(fuelltB || fuelltH, "eine Achse füllt den Rand-bereinigten Bereich");
  });
}

test("Extremformat (sehr breit) schneidet nichts ab", () => {
  const k = fitKamera(3000, 200, MAP_W, MAP_H, 0);
  wahr(MAP_H * k.scale <= 200 + 0.5, "Höhe bleibt im Rahmen");
});
