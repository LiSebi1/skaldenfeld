// Weltkarte – Kern-Mathematik & Terrain-Generator (1:1 aus dem Handoff, "algorithmisch identisch").
// Reine Logik, keine Darstellung. Der Generator ist der Prototyp und lässt sich später durch
// echte Regionsdateien (regionen/r_<rx>_<ry>.json) ersetzen.

export const TW = 64, TH = 32, HW = 32, HH = 16;   // Kachel 2:1 iso, Halbwerte
export const REG = 64;                             // Kacheln je Region (Kante)
export const CH = 8;                               // Kacheln je Chunk (Backeinheit)
export const CHR = REG / CH;                       // Chunks je Region
export const PADX = 16, PADO = 64, PADU = 20;      // Überhang im Chunk-Bild
export const CW = CH * TW, CHH = CH * TH;          // Chunk-Bildmaße (ohne Padding)

// Kachel -> Weltpixel (bildschirmmitte-relativ)
export function kachelZuWelt(wx, wy) { return { X: (wx - wy) * HW, Y: (wx + wy) * HH }; }
// Weltpixel -> Kachel (Fließkomma)
export function weltZuKachel(px, py) { return { x: (px / HW + py / HH) / 2, y: (py / HH - px / HW) / 2 }; }
// Region einer Kachel
export function regionVon(wx, wy) { return { rx: wx >> 6, ry: wy >> 6 }; }

// --- Terrain-Generator (Prototyp): Hash -> Value-Noise -> 3-oktaviges fBm ---
export function h2(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695040) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vn(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
export function fbm(x, y, s) {
  return vn(x * 0.018, y * 0.018, s) * 0.58 + vn(x * 0.052, y * 0.052, s + 11) * 0.28 + vn(x * 0.13, y * 0.13, s + 23) * 0.14;
}
// Terraintyp: 0 Gras · 1 Wald · 2 Fels · 3 Wasser · 4 Weg
export function terrainAt(wx, wy) {
  const h = fbm(wx, wy, 1);
  if (h < 0.325) return 3;
  if (h > 0.685) return 2;
  const sx = Math.abs((wx % REG) - 32), sy = Math.abs((wy % REG) - 32);
  if ((sx < 1.5 || sy < 1.5) && h >= 0.36) return 4;
  return fbm(wx, wy, 7) > 0.545 ? 1 : 0;
}

// Terrain einer ganzen Region als Uint8Array(64*64) füllen.
export function regionTerrain(rx, ry) {
  const t = new Uint8Array(REG * REG);
  for (let y = 0; y < REG; y++) for (let x = 0; x < REG; x++) t[y * REG + x] = terrainAt(rx * REG + x, ry * REG + y);
  return t;
}

// Culling: sichtbarer Kachel-Bereich aus Kamera + Bühnenmaß + Zoom (mit Rand).
export function sichtbareKachelBox(kamX, kamY, bw, bh, z, rand = { min: -4, max: 3 }) {
  const hw = bw / 2 / z, hh = bh / 2 / z;
  const ecken = [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]].map(([ex, ey]) => weltZuKachel(kamX + ex, kamY + ey));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k of ecken) { x0 = Math.min(x0, k.x); y0 = Math.min(y0, k.y); x1 = Math.max(x1, k.x); y1 = Math.max(y1, k.y); }
  return {
    x0: Math.floor(x0) + rand.min, y0: Math.floor(y0) + rand.min,
    x1: Math.ceil(x1) + rand.max, y1: Math.ceil(y1) + rand.max,
  };
}
