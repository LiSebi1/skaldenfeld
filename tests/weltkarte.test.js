import { test, gleich, wahr } from "./pruef.js";
import { kachelZuWelt, weltZuKachel, regionVon, terrainAt, regionTerrain, sichtbareKachelBox, REG } from "../src/logik/weltkarte.js";

console.log("Weltkarte (Mathematik & Generator):");

test("Kachel <-> Weltpixel ist umkehrbar", () => {
  for (const [wx, wy] of [[0, 0], [10, 3], [1024, 1024], [-5, 7]]) {
    const p = kachelZuWelt(wx, wy);
    const k = weltZuKachel(p.X, p.Y);
    wahr(Math.abs(k.x - wx) < 1e-9 && Math.abs(k.y - wy) < 1e-9, `(${wx},${wy})`);
  }
});

test("Region einer Kachel: rx = wx >> 6", () => {
  gleich(regionVon(0, 0), { rx: 0, ry: 0 });
  gleich(regionVon(63, 64), { rx: 0, ry: 1 });
  gleich(regionVon(1024, 1024), { rx: 16, ry: 16 });
});

test("terrainAt liefert gültige Typen (0..4) und ist deterministisch", () => {
  for (const [x, y] of [[0, 0], [100, 250], [1024, 1024], [500, 900]]) {
    const t = terrainAt(x, y);
    wahr(t >= 0 && t <= 4, `Typ im Bereich (${x},${y})=${t}`);
    gleich(terrainAt(x, y), t); // stabil
  }
});

test("Über eine Region kommen mehrere Terrainarten vor", () => {
  const t = regionTerrain(16, 16);
  gleich(t.length, REG * REG);
  const arten = new Set(t);
  wahr(arten.size >= 3, `Vielfalt (${arten.size} Arten)`);
});

test("Culling-Box umschließt die Kameraregion und hat Rand", () => {
  const b = sichtbareKachelBox(0, 0, 800, 600, 1);
  wahr(b.x0 < 0 && b.x1 > 0 && b.y0 < 0 && b.y1 > 0, "umschließt die Mitte");
  wahr(b.x1 - b.x0 > 4 && b.y1 - b.y0 > 4, "hat Ausdehnung + Rand");
});
