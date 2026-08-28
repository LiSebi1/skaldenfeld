import { test, gleich, wahr } from "./pruef.js";
import { fitKamera, folgeKamera } from "../src/logik/kamera.js";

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

console.log("Verfolger-Kamera:");
const ZOOM = 1.35;

test("Handy: Figur in Kartenmitte wird zentriert dargestellt", () => {
  const vw = 393, vh = 852;
  const ziel = { x: MAP_W / 2, y: MAP_H / 2 };
  const k = folgeKamera(vw, vh, MAP_W, MAP_H, ziel, ZOOM);
  gleich(k.scale, ZOOM);
  const screenX = k.offsetX + ziel.x * k.scale;
  const screenY = k.offsetY + ziel.y * k.scale;
  wahr(Math.abs(screenX - vw / 2) < 0.5, "Figur horizontal zentriert");
  wahr(Math.abs(screenY - vh / 2) < 0.5, "Figur vertikal zentriert");
});

test("Am Kartenrand wird nicht ins Leere gescrollt (geklemmt)", () => {
  const vw = 393, vh = 852;
  const k = folgeKamera(vw, vh, MAP_W, MAP_H, { x: 0, y: 0 }, ZOOM);
  gleich(k.offsetX, 0);   // linke Kante bündig, kein Leerraum links
  gleich(k.offsetY, 0);   // obere Kante bündig
});

test("Gegenüberliegender Rand: rechte/untere Kante bündig", () => {
  const vw = 393, vh = 852;
  const k = folgeKamera(vw, vh, MAP_W, MAP_H, { x: MAP_W, y: MAP_H }, ZOOM);
  wahr(Math.abs((k.offsetX + MAP_W * ZOOM) - vw) < 0.5, "rechte Kante bündig");
  wahr(Math.abs((k.offsetY + MAP_H * ZOOM) - vh) < 0.5, "untere Kante bündig");
});

test("Kamera scrollt nie über die Karte hinaus", () => {
  const vw = 393, vh = 852;
  for (const p of [{ x: 0, y: 0 }, { x: MAP_W / 2, y: MAP_H / 2 }, { x: MAP_W, y: MAP_H }, { x: 50, y: 600 }]) {
    const k = folgeKamera(vw, vh, MAP_W, MAP_H, p, ZOOM);
    wahr(k.offsetX <= 0.5 && k.offsetX >= vw - MAP_W * ZOOM - 0.5, "X in gültigem Bereich");
    wahr(k.offsetY <= 0.5 && k.offsetY >= vh - MAP_H * ZOOM - 0.5, "Y in gültigem Bereich");
  }
});

test("Großer Bildschirm: kleine Karte wird zentriert (kein Scrollen nötig)", () => {
  const vw = 2560, vh = 1440;
  const k = folgeKamera(vw, vh, MAP_W, MAP_H, { x: 10, y: 10 }, ZOOM);
  gleich(Math.round(k.offsetX), Math.round((vw - MAP_W * ZOOM) / 2));
  gleich(Math.round(k.offsetY), Math.round((vh - MAP_H * ZOOM) / 2));
});
