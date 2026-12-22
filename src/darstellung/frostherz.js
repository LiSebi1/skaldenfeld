// Frostherz für die Filmszene (Mission 4, Ende): riesige Eisbestie mit pulsierendem Herz, Risse, Eissplitter, Eisglitzer.
// Reine Canvas-Zeichnung im Spielstil (flächig, Umriss, keine Bilder/Schatten-Weichzeichner). Zeitverlauf und Splitterbahnen kommen
// aus der Logik (src/logik/filmszene.js: bruchZustand), hier wird nur gemalt. (sx, sy) = Bodenpunkt, h = Körperhöhe in Bildpunkten.

import { RIESE_BB, bruchStuecke } from "../logik/filmszene.js";

const TAU = Math.PI * 2;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function kreis(c, x, y, r, farbe) { c.fillStyle = farbe; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }

// b = { puls 0..1, pulsWinkel, risse 0..1, glut 0..1, blitz 0..1, seed }
export function zeichneFrostherz(ctx, sx, sy, h, b = {}) {
  const c = ctx, puls = b.puls ?? 0.5, glut = b.glut ?? 0, risse = b.risse ?? 0, blitz = b.blitz ?? 0, seed = b.seed ?? 0;
  c.save();
  c.translate(sx, sy);
  // Bodenschatten + kalter Schein am Boden
  c.fillStyle = "rgba(0,0,0,0.4)"; c.beginPath(); c.ellipse(0, 1, h * 0.62, h * 0.17, 0, 0, TAU); c.fill();
  c.fillStyle = "rgba(120,200,255," + (0.10 + 0.12 * puls * (0.4 + glut)) + ")"; c.beginPath(); c.ellipse(0, 1, h * 0.8, h * 0.23, 0, 0, TAU); c.fill();
  // Beine (zwei Eisblöcke)
  c.fillStyle = "#16283a"; c.strokeStyle = "#0a1520"; c.lineWidth = Math.max(1, h * 0.02);
  for (const dx of [-0.3, 0.3]) { c.beginPath(); c.moveTo(h * (dx - 0.17), 0); c.lineTo(h * (dx - 0.13), -h * 0.32); c.lineTo(h * (dx + 0.13), -h * 0.32); c.lineTo(h * (dx + 0.17), 0); c.closePath(); c.fill(); c.stroke(); }
  // Rumpf: breite Eisbrust
  c.fillStyle = "#1c3145";
  c.beginPath(); c.moveTo(-h * 0.62, -h * 0.18); c.quadraticCurveTo(-h * 0.7, -h * 0.72, -h * 0.2, -h * 0.9); c.quadraticCurveTo(0, -h * 0.98, h * 0.2, -h * 0.9);
  c.quadraticCurveTo(h * 0.7, -h * 0.72, h * 0.62, -h * 0.18); c.quadraticCurveTo(0, -h * 0.08, -h * 0.62, -h * 0.18); c.closePath(); c.fill(); c.stroke();
  // Eisplatten auf der Brust (heller)
  c.fillStyle = "#2a4a62";
  for (let i = 0; i < 5; i++) { const x = (i - 2) * h * 0.22, y = -h * (0.3 + 0.07 * hash(seed + i)); c.beginPath(); c.moveTo(x - h * 0.09, y); c.lineTo(x, y - h * 0.34); c.lineTo(x + h * 0.09, y); c.closePath(); c.fill(); }
  // Rückenstacheln
  c.fillStyle = "#3f6a88"; c.strokeStyle = "#a6dcff"; c.lineWidth = Math.max(1, h * 0.014);
  for (let i = 0; i < 6; i++) { const x = -h * 0.5 + i * h * 0.2, hoch = h * (0.2 + 0.18 * hash(seed + 9 + i)); c.beginPath(); c.moveTo(x - h * 0.06, -h * 0.82 + Math.abs(x) * 0.15); c.lineTo(x + h * 0.01, -h * 0.82 - hoch + Math.abs(x) * 0.15); c.lineTo(x + h * 0.08, -h * 0.82 + Math.abs(x) * 0.15); c.closePath(); c.fill(); c.stroke(); }
  // Kopf mit Hörnern und glühenden Augen
  c.fillStyle = "#223a50"; c.strokeStyle = "#0a1520"; c.lineWidth = Math.max(1, h * 0.02);
  c.beginPath(); c.ellipse(0, -h * 0.92, h * 0.2, h * 0.15, 0, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = "#cfeaff"; for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * h * 0.12, -h * 1.0); c.lineTo(sd * h * 0.3, -h * 1.22); c.lineTo(sd * h * 0.2, -h * 0.96); c.closePath(); c.fill(); }
  kreis(c, -h * 0.07, -h * 0.93, h * 0.032, "#ff5a40"); kreis(c, h * 0.07, -h * 0.93, h * 0.032, "#ff5a40");
  // Herz: pulsierender Schein (mehrere weiche Ringe) und heller Kristall
  const hy = -h * 0.55, r0 = h * (0.13 + 0.07 * puls) * (0.8 + 0.5 * glut);
  for (let i = 4; i >= 1; i--) kreis(c, 0, hy, r0 * (1 + i * 0.7), "rgba(140,210,255," + (0.07 + 0.05 * puls) * (1 + glut) + ")");
  c.fillStyle = "#e8f6ff"; c.strokeStyle = "#7fc8ff"; c.lineWidth = Math.max(1, h * 0.015);
  const d = h * (0.075 + 0.025 * puls);
  c.beginPath(); c.moveTo(0, hy - d * 1.3); c.lineTo(d, hy); c.lineTo(0, hy + d * 1.5); c.lineTo(-d, hy); c.closePath(); c.fill(); c.stroke();
  // Risse: von Herz nach außen, wachsen mit risse (0..1)
  if (risse > 0) {
    const n = Math.ceil(2 + risse * 7);
    c.lineCap = "round";
    for (let k = 0; k < n; k++) {
      const w = (k / 9) * TAU + hash(seed + k * 5) * 0.6, laenge = h * (0.25 + 0.55 * risse) * (0.7 + 0.5 * hash(seed + k * 3));
      let x = 0, y = hy;
      c.beginPath(); c.moveTo(x, y);
      for (let q = 1; q <= 4; q++) { const f = q / 4; x = Math.cos(w) * laenge * f + (hash(seed + k * 7 + q) - 0.5) * h * 0.08; y = hy + Math.sin(w) * laenge * f * 0.9 + (hash(seed + k * 11 + q) - 0.5) * h * 0.08; c.lineTo(x, y); }
      c.strokeStyle = "rgba(6,14,22,0.9)"; c.lineWidth = Math.max(1.5, h * 0.03); c.stroke();
      c.strokeStyle = "rgba(225,245,255," + (0.6 + 0.4 * puls) + ")"; c.lineWidth = Math.max(1, h * 0.014); c.stroke();
    }
  }
  // Blitz: heller Schein über der ganzen Figur
  if (blitz > 0) { kreis(c, 0, -h * 0.55, h * 1.15, "rgba(235,248,255," + (0.85 * blitz) + ")"); }
  c.restore();
}

// Eissplitter: kleines helles Dreieck, dreht sich; z = Flughöhe (Bildpunkte), gr = Größe
export function zeichneSplitter(ctx, sx, sy, z, o = {}) {
  const c = ctx, g = (o.gr || 1.5) * (o.skala || 1) * 2, a = o.drehung || 0;
  c.save(); c.translate(sx, sy - z);
  c.fillStyle = "rgba(0,0,0,0.25)"; if (z > 0.5) { c.save(); c.translate(0, z); c.beginPath(); c.ellipse(0, 0, g * 0.9, g * 0.35, 0, 0, TAU); c.fill(); c.restore(); }
  c.rotate(a);
  c.fillStyle = "#d8f1ff"; c.strokeStyle = "#6fb8ee"; c.lineWidth = 0.6;
  c.beginPath(); c.moveTo(0, -g * 1.5); c.lineTo(g * 0.8, g * 0.9); c.lineTo(-g * 0.6, g * 0.7); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

// Eisglitzer: kleiner vierzackiger Stern
export function zeichneGlitzer(ctx, sx, sy, z, o = {}) {
  const c = ctx, g = (o.gr || 1) * (o.skala || 1) * 2.2;
  c.save(); c.translate(sx, sy - z);
  c.fillStyle = "#f4fbff";
  c.beginPath(); c.moveTo(0, -g); c.lineTo(g * 0.22, -g * 0.22); c.lineTo(g, 0); c.lineTo(g * 0.22, g * 0.22); c.lineTo(0, g); c.lineTo(-g * 0.22, g * 0.22); c.lineTo(-g, 0); c.lineTo(-g * 0.22, -g * 0.22); c.closePath(); c.fill();
  c.restore();
}

// Frost-Nest (Filmszene Mission 7, Ende): Eisstachel-Hügel mit einem Geflecht aus Eisranken und einem pulsierenden Kern. Bricht wie das Frostherz
// (Risse wachsen, Blitz, Splitter, Platz leer; Zeitverlauf kommt aus der Logik: bruchZustand). b = { puls, risse, glut, blitz, seed }, h = Höhe in Bildpunkten.
export function zeichneFrostNest(ctx, sx, sy, h, b = {}) {
  const c = ctx, puls = b.puls ?? 0.5, glut = b.glut ?? 0, risse = b.risse ?? 0, blitz = b.blitz ?? 0, seed = b.seed ?? 0;
  c.save(); c.translate(sx, sy);
  c.fillStyle = "rgba(0,0,0,0.38)"; c.beginPath(); c.ellipse(0, 1, h * 0.85, h * 0.22, 0, 0, TAU); c.fill();
  c.fillStyle = "rgba(120,200,255," + (0.10 + 0.14 * puls * (0.4 + glut)) + ")"; c.beginPath(); c.ellipse(0, 1, h * 1.05, h * 0.3, 0, 0, TAU); c.fill();
  // Hügel aus dunklem Eis
  c.fillStyle = "#1c3145"; c.strokeStyle = "#0a1520"; c.lineWidth = Math.max(1, h * 0.022);
  c.beginPath(); c.moveTo(-h * 0.8, 0); c.quadraticCurveTo(-h * 0.75, -h * 0.42, -h * 0.2, -h * 0.5); c.quadraticCurveTo(h * 0.1, -h * 0.58, h * 0.4, -h * 0.4); c.quadraticCurveTo(h * 0.85, -h * 0.25, h * 0.8, 0); c.quadraticCurveTo(0, h * 0.08, -h * 0.8, 0); c.closePath(); c.fill(); c.stroke();
  // Eisstacheln (hinten kleiner, vorn größer), jeder leicht schief
  const n = 11;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), x = (u - 0.5) * h * 1.35, hoch = h * (0.42 + 0.5 * hash(seed + i * 3)) * (1 - Math.abs(u - 0.5) * 0.9), schief = (hash(seed + i * 7) - 0.5) * h * 0.18, yb = -h * (0.12 + 0.2 * Math.sin(u * Math.PI)) + (i % 2) * h * 0.06, br = h * (0.07 + 0.04 * hash(seed + i));
    c.fillStyle = i % 2 ? "#3f6a88" : "#7fb4d4"; c.strokeStyle = "#cfeaff"; c.lineWidth = Math.max(1, h * 0.012);
    c.beginPath(); c.moveTo(x - br, yb); c.lineTo(x + schief, yb - hoch); c.lineTo(x + br, yb); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "rgba(235,250,255,0.55)"; c.beginPath(); c.moveTo(x - br * 0.1, yb); c.lineTo(x + schief, yb - hoch); c.lineTo(x + br * 0.5, yb); c.closePath(); c.fill();
  }
  // Eisgeflecht: gebogene Ranken zwischen den Stacheln
  c.strokeStyle = "rgba(190,230,250,0.75)"; c.lineWidth = Math.max(1, h * 0.016); c.lineCap = "round";
  for (let k = 0; k < 5; k++) { const x0 = -h * 0.6 + k * h * 0.3, y0 = -h * 0.2 - h * 0.08 * (k % 2); c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + h * 0.15, y0 - h * (0.28 + 0.1 * hash(seed + k)), x0 + h * 0.32, y0 + h * 0.02); c.stroke(); }
  // Kern: hoher heller Kristall mit pulsierendem Schein
  const hy = -h * 0.42, r0 = h * (0.12 + 0.06 * puls) * (0.8 + 0.5 * glut);
  for (let i = 4; i >= 1; i--) kreis(c, 0, hy, r0 * (1 + i * 0.65), "rgba(140,210,255," + (0.07 + 0.05 * puls) * (1 + glut) + ")");
  c.fillStyle = "#e8f6ff"; c.strokeStyle = "#7fc8ff"; c.lineWidth = Math.max(1, h * 0.016);
  const d = h * (0.09 + 0.03 * puls); c.beginPath(); c.moveTo(0, hy - d * 2.2); c.lineTo(d, hy); c.lineTo(0, hy + d * 1.6); c.lineTo(-d, hy); c.closePath(); c.fill(); c.stroke();
  if (risse > 0) {
    c.lineCap = "round"; const m = Math.ceil(2 + risse * 8);
    for (let k = 0; k < m; k++) {
      const w = (k / 9) * TAU + hash(seed + k * 5) * 0.6, laenge = h * (0.25 + 0.7 * risse) * (0.7 + 0.5 * hash(seed + k * 3)); let x = 0, y = hy;
      c.beginPath(); c.moveTo(x, y);
      for (let q = 1; q <= 4; q++) { const f = q / 4; x = Math.cos(w) * laenge * f + (hash(seed + k * 7 + q) - 0.5) * h * 0.08; y = hy + Math.sin(w) * laenge * f * 0.7 + (hash(seed + k * 11 + q) - 0.5) * h * 0.08; c.lineTo(x, y); }
      c.strokeStyle = "rgba(6,14,22,0.92)"; c.lineWidth = Math.max(1.5, h * 0.03); c.stroke();
      c.strokeStyle = "rgba(225,245,255," + (0.6 + 0.4 * puls) + ")"; c.lineWidth = Math.max(1, h * 0.014); c.stroke();
    }
  }
  if (blitz > 0) kreis(c, 0, -h * 0.35, h * 1.2, "rgba(235,248,255," + (0.85 * blitz) + ")");
  c.restore();
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Eisriese aus Körperteilen (Filmszene): Rumpf, Kopf mit Augen-Glühen, zwei Arme (einer mit Eiskeule), zwei Beine, Eisstacheln auf Schultern und Rücken.
// Nichts wird gestaucht oder skaliert: Wanken = der ganze Körper dreht sich um den Fußpunkt, Einknicken = die Beine knicken in Knie und Hüfte (2-Gelenk-IK mit festen Füßen),
// der Rumpf sinkt und neigt sich. Zustand z (aus filmszene.js: fallZustand): { wank, knie, augen, risse, glut, blitz, ring, keule: {frei,x,y,rot} } – alles in Körperhöhen.
// ---------------------------------------------------------------------------------------------------------------------------------------------
const F = { korp: "#6f8296", hell: "#9db4c8", dunkel: "#3a4858", fels: "#586676", krist: "#cdeeff", krist2: "#8fd0ee", kontur: "#141c26", auge: "#bff2ff" };
function glied(c, x0, y0, x1, y1, w, fill, kontur = F.kontur) {
  c.lineCap = "round";
  c.strokeStyle = kontur; c.lineWidth = w + Math.max(1.4, w * 0.16); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.strokeStyle = fill; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
}
function vieleck(c, pts, fill, lw, kontur = F.kontur) {
  c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath();
  c.fillStyle = fill; c.fill(); if (lw) { c.strokeStyle = kontur; c.lineWidth = lw; c.lineJoin = "round"; c.stroke(); }
}
// Kniegelenk zu Hüfte und Fuß (Oberschenkel T, Unterschenkel S); das Knie knickt nach außen (seite −1 links, +1 rechts)
function kniePunkt(hx, hy, fx, fy, T, S, seite) {
  let dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy); const maxd = T + S - 1e-4; if (d > maxd) { dx *= maxd / d; dy *= maxd / d; d = maxd; }
  const a = (T * T - S * S + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, T * T - a * a)), mx = hx + dx * a / d, my = hy + dy * a / d;
  let px = -dy / d, py = dx / d; if (px * seite < 0) { px = -px; py = -py; }
  return [mx + px * hh, my + py * hh];
}
// Risse: gezackte, leuchtende Linien entlang der Körperteile; r = Fortschritt 0..1 (alle Risse fertig bei risse = 1)
function riss(c, pts, p, U, puls) {
  if (p <= 0) return;
  const n = Math.max(1, Math.floor(p * (pts.length - 1))), teil = p * (pts.length - 1) - n + 1, ls = [pts[0]];
  for (let i = 1; i <= n; i++) ls.push(pts[i]);
  if (n < pts.length - 1 && teil > 0) { const a = pts[n], b = pts[n + 1]; ls.push([a[0] + (b[0] - a[0]) * teil, a[1] + (b[1] - a[1]) * teil]); }
  const weg = () => { c.beginPath(); ls.forEach((q, i) => (i ? c.lineTo(q[0] * U, q[1] * U) : c.moveTo(q[0] * U, q[1] * U))); };
  c.lineCap = "round"; c.lineJoin = "round";
  weg(); c.strokeStyle = "rgba(90,200,255," + (0.22 + 0.1 * puls) + ")"; c.lineWidth = Math.max(3, U * 0.05); c.stroke();      // kaltes Licht dringt heraus
  weg(); c.strokeStyle = "rgba(10,24,36,0.9)"; c.lineWidth = Math.max(1.6, U * 0.022); c.stroke();                                 // Kante
  weg(); c.strokeStyle = "rgba(120,225,255,0.95)"; c.lineWidth = Math.max(1, U * 0.014); c.stroke();                                // cyan
  weg(); c.strokeStyle = "rgba(245,254,255," + (0.75 + 0.25 * puls) + ")"; c.lineWidth = Math.max(0.6, U * 0.006); c.stroke();     // weißer Kern
}
const zick = (x0, y0, x1, y1, n, seed, amp) => { const a = [[x0, y0]]; for (let i = 1; i < n; i++) { const f = i / n; a.push([x0 + (x1 - x0) * f + (hash(seed + i * 3.1) - 0.5) * amp, y0 + (y1 - y0) * f + (hash(seed + i * 5.3 + 1) - 0.5) * amp]); } a.push([x1, y1]); return a; };
const RISS_TORSO = [
  zick(-0.02, -0.04, -0.22, -0.28, 5, 1, 0.07), zick(0.02, -0.06, 0.24, -0.26, 5, 2, 0.07), zick(0, -0.05, 0.03, 0.0, 3, 3, 0.04), zick(-0.05, -0.3, -0.03, -0.42, 3, 4, 0.04),
  zick(0.3, -0.28, 0.36, -0.13, 4, 5, 0.05), zick(-0.3, -0.28, -0.35, -0.12, 4, 6, 0.05), zick(0.0, -0.4, 0.06, -0.5, 3, 7, 0.04),
];
export function zeichneEisriese(ctx, sx, sy, h, z = {}) {
  const c = ctx, U = h, knie = z.knie || 0, wank = z.wank || 0, aug = z.augen ?? 0.8, risse = z.risse || 0, glut = z.glut || 0, blitz = z.blitz || 0, puls = 0.5 + 0.5 * Math.sin((z.t || 0) * 9);
  c.save(); c.translate(sx, sy);
  c.fillStyle = "rgba(0,0,0,0.38)"; c.beginPath(); c.ellipse(0, 1, U * 0.5, U * 0.12, 0, 0, TAU); c.fill();   // Bodenschatten
  if (glut > 0.05) { c.fillStyle = "rgba(120,200,255," + (0.06 + 0.12 * glut) + ")"; c.beginPath(); c.ellipse(0, 1, U * (0.6 + 0.2 * knie), U * 0.16, 0, 0, TAU); c.fill(); }
  if (z.ring) { c.strokeStyle = "rgba(226,84,64,0.9)"; c.lineWidth = Math.max(1, U * 0.012); c.beginPath(); c.ellipse(0, 1, U * 0.55, U * 0.14, 0, 0, TAU); c.stroke(); }   // roter Gegner-Ring: nur vor dem Fall
  c.rotate(wank);   // der ganze Körper kippt um den Fußpunkt – gedreht, nicht verzerrt
  // --- Beine (Füße bleiben am Boden, Hüften sinken; links knickt stärker ein) ---
  const T = 0.2 * U, S = 0.2 * U, fuss = [[-0.16 * U, 0], [0.16 * U, 0]], drop = knie * 0.17 * U;
  const hueft = [[-0.12 * U - knie * 0.03 * U, -0.395 * U + drop * 1.4], [0.12 * U, -0.395 * U + drop * 0.55]];
  const kn = [kniePunkt(hueft[0][0], hueft[0][1], fuss[0][0], fuss[0][1], T, S, -1), kniePunkt(hueft[1][0], hueft[1][1], fuss[1][0], fuss[1][1], T, S, 1)];
  const beinOrder = [1, 0];
  for (const i of beinOrder) {
    glied(c, hueft[i][0], hueft[i][1], kn[i][0], kn[i][1], U * 0.13, F.korp); glied(c, kn[i][0], kn[i][1], fuss[i][0], fuss[i][1] - U * 0.02, U * 0.11, F.dunkel);
    vieleck(c, [[kn[i][0] - U * 0.05, kn[i][1] - U * 0.03], [kn[i][0], kn[i][1] - U * 0.1], [kn[i][0] + U * 0.05, kn[i][1] - U * 0.03]], F.krist2, Math.max(1, U * 0.01));   // Eiszacke am Knie
    c.fillStyle = F.fels; c.strokeStyle = F.kontur; c.lineWidth = Math.max(1, U * 0.012); c.beginPath(); c.ellipse(fuss[i][0], fuss[i][1] - U * 0.02, U * 0.1, U * 0.045, 0, 0, TAU); c.fill(); c.stroke();
  }
  // --- Becken, Rumpf, Kopf, Arme im geneigten Rumpf-Raum ---
  const pel = [(hueft[0][0] + hueft[1][0]) / 2, (hueft[0][1] + hueft[1][1]) / 2 - U * 0.02], neig = Math.atan2(hueft[1][1] - hueft[0][1], hueft[1][0] - hueft[0][0]);
  c.save(); c.translate(pel[0], pel[1]); c.rotate(neig * 0.9 - knie * 0.05);
  c.fillStyle = F.dunkel; c.strokeStyle = F.kontur; c.lineWidth = Math.max(1, U * 0.014); c.beginPath(); c.ellipse(0, 0, U * 0.2, U * 0.085, 0, 0, TAU); c.fill(); c.stroke();
  // Rückenstacheln (hinter dem Rumpf)
  for (let k = 0; k < 6; k++) { const x = (k - 2.5) * U * 0.085, hoch = U * (0.12 + 0.07 * hash(k + 3)); vieleck(c, [[x - U * 0.04, -U * 0.34], [x + U * 0.005, -U * (0.34 + 0.12) - hoch], [x + U * 0.045, -U * 0.34]], k % 2 ? F.krist2 : F.krist, Math.max(1, U * 0.01)); }
  // rechter Arm (mit Keule) hinten, linker vorn
  const keuleFrei = z.keule && z.keule.frei, hand = keuleFrei ? [0.4 * U, 0.0] : [0.42 * U, -0.06 * U];
  glied(c, 0.28 * U, -0.3 * U, 0.38 * U, -0.15 * U, U * 0.11, F.korp); glied(c, 0.38 * U, -0.15 * U, hand[0], hand[1], U * 0.1, F.hell);
  c.fillStyle = F.hell; c.strokeStyle = F.kontur; c.lineWidth = Math.max(1, U * 0.012); c.beginPath(); c.arc(hand[0], hand[1], U * 0.055, 0, TAU); c.fill(); c.stroke();
  if (!keuleFrei) { glied(c, hand[0], hand[1] + U * 0.04, hand[0] + U * 0.05, hand[1] - U * 0.3, U * 0.045, "#5a4a3a"); vieleck(c, [[hand[0] - U * 0.02, hand[1] - U * 0.28], [hand[0] + U * 0.07, hand[1] - U * 0.43], [hand[0] + U * 0.2, hand[1] - U * 0.3], [hand[0] + U * 0.12, hand[1] - U * 0.2]], F.krist, Math.max(1.2, U * 0.014)); }
  // Rumpf
  vieleck(c, [[-0.17 * U, 0], [0.17 * U, 0], [0.27 * U, -0.3 * U], [0.0, -0.36 * U], [-0.27 * U, -0.3 * U]], F.korp, Math.max(1.2, U * 0.016));
  vieleck(c, [[-0.1 * U, -0.04 * U], [0.1 * U, -0.04 * U], [0.15 * U, -0.25 * U], [-0.15 * U, -0.25 * U]], F.hell, 0);
  vieleck(c, [[-0.17 * U, -0.2 * U], [-0.02 * U, -0.17 * U], [-0.04 * U, -0.3 * U], [-0.22 * U, -0.28 * U]], F.fels, 0);
  // Brustkristall (Kern) mit Schein
  const kx = 0, ky = -0.18 * U;
  for (let k = 3; k >= 1; k--) kreis(c, kx, ky, U * (0.05 + 0.03 * glut) * (1 + k * 0.7), "rgba(150,220,255," + (0.06 + 0.1 * glut) * (0.6 + 0.4 * puls) + ")");
  vieleck(c, [[kx, ky - U * 0.08], [kx + U * 0.045, ky], [kx, ky + U * 0.07], [kx - U * 0.045, ky]], "#e8f6ff", Math.max(1, U * 0.01), "#7fc8ff");
  // Schultern mit Eisstacheln
  for (const sd of [-1, 1]) {
    c.fillStyle = F.fels; c.strokeStyle = F.kontur; c.lineWidth = Math.max(1.2, U * 0.014); c.beginPath(); c.ellipse(sd * 0.29 * U, -0.3 * U, U * 0.1, U * 0.075, 0, 0, TAU); c.fill(); c.stroke();
    for (let k = 0; k < 3; k++) vieleck(c, [[sd * (0.23 + k * 0.05) * U - U * 0.025, -0.35 * U], [sd * (0.26 + k * 0.055) * U + sd * U * 0.03, -(0.46 + 0.04 * (k % 2)) * U], [sd * (0.23 + k * 0.05) * U + U * 0.03, -0.35 * U]], k % 2 ? F.krist : F.krist2, Math.max(1, U * 0.01));
  }
  glied(c, -0.28 * U, -0.3 * U, -0.36 * U, -0.14 * U, U * 0.11, F.korp); glied(c, -0.36 * U, -0.14 * U, -0.35 * U, 0.0, U * 0.1, F.hell);   // linker Arm hängt
  c.fillStyle = F.hell; c.strokeStyle = F.kontur; c.lineWidth = Math.max(1, U * 0.012); c.beginPath(); c.arc(-0.35 * U, 0.01 * U, U * 0.055, 0, TAU); c.fill(); c.stroke();
  // Hals, Kopf, Eisbart, Augen
  glied(c, 0, -0.34 * U, 0, -0.4 * U, U * 0.1, F.dunkel);
  c.fillStyle = F.korp; c.strokeStyle = F.kontur; c.lineWidth = Math.max(1.2, U * 0.016); c.beginPath(); c.ellipse(0, -0.47 * U, U * 0.115, U * 0.1, 0, 0, TAU); c.fill(); c.stroke();
  vieleck(c, [[-0.1 * U, -0.5 * U], [0.1 * U, -0.5 * U], [0.08 * U, -0.54 * U], [-0.08 * U, -0.54 * U]], F.fels, 0);
  for (const sd of [-1, 1]) vieleck(c, [[sd * 0.07 * U, -0.55 * U], [sd * 0.14 * U, -0.66 * U], [sd * 0.1 * U, -0.54 * U]], F.krist, Math.max(1, U * 0.01));   // Hörner aus Eis
  for (let k = 0; k < 5; k++) vieleck(c, [[(k - 2) * U * 0.04 - U * 0.02, -0.42 * U], [(k - 2) * U * 0.04, -(0.34 - 0.03 * (k % 2)) * U], [(k - 2) * U * 0.04 + U * 0.02, -0.42 * U]], "#f2fbff", Math.max(0.8, U * 0.008));   // Bart
  for (const sd of [-1, 1]) { kreis(c, sd * 0.045 * U, -0.48 * U, U * 0.05 * aug + U * 0.012, "rgba(150,230,255," + (0.18 * aug) + ")"); kreis(c, sd * 0.045 * U, -0.48 * U, U * 0.02 + U * 0.008 * aug, "rgba(191,242,255," + (0.35 + 0.65 * aug) + ")"); }
  // Risse (leuchtend, entlang der Körperteile)
  if (risse > 0) RISS_TORSO.forEach((pts, i) => riss(c, pts, klammer01((risse - (i / RISS_TORSO.length) * 0.5) / 0.5), U, puls));
  c.restore();
  if (risse > 0) {   // Risse an den Beinen
    [0, 1].forEach((i) => { const v = klammer01((risse - 0.15 - i * 0.1) / 0.5); riss(c, zick(hueft[i][0] / U, hueft[i][1] / U, kn[i][0] / U, kn[i][1] / U, 3, 20 + i, 0.04), v, U, puls); riss(c, zick(kn[i][0] / U, kn[i][1] / U, fuss[i][0] / U, fuss[i][1] / U - 0.03, 3, 30 + i, 0.04), klammer01((risse - 0.45 - i * 0.1) / 0.5), U, puls); });
  }
  c.restore();
  if (blitz > 0) { c.save(); c.translate(sx, sy); kreis(c, 0, -U * 0.5, U * 1.2, "rgba(235,248,255," + (0.85 * blitz) + ")"); c.restore(); }
}
const klammer01 = (v) => Math.max(0, Math.min(1, v));
// die frei gewordene Eiskeule (Körperhöhen, Fußpunkt als Ursprung): kippt, schlägt auf und bleibt liegen
export function zeichneKeule(ctx, sx, sy, h, rot) {
  const c = ctx, U = h; c.save(); c.translate(sx, sy); c.rotate(rot);
  glied(c, 0, U * 0.12, 0, -U * 0.14, U * 0.045, "#5a4a3a");
  vieleck(c, [[-U * 0.04, -U * 0.12], [U * 0.05, -U * 0.28], [U * 0.17, -U * 0.14], [U * 0.1, -U * 0.04]], F.krist, Math.max(1.2, U * 0.014));
  c.restore();
}
// Staubpuff (Schnee- und Eisstaub): weiche helle Kreise, h = Körperhöhe, r in Bildpunkten
export function zeichneStaub(ctx, sx, sy, r, alpha) {
  const c = ctx; c.fillStyle = "rgba(226,238,248," + (0.55 * alpha) + ")"; c.beginPath(); c.arc(sx, sy, r, 0, TAU); c.fill();
  c.fillStyle = "rgba(244,250,255," + (0.5 * alpha) + ")"; c.beginPath(); c.arc(sx - r * 0.2, sy - r * 0.2, r * 0.65, 0, TAU); c.fill();
}
// Haufen Eistrümmer (Frostherz, Frost-Nest): helle und dunkle Eisbrocken, fester Zufall über die Saat
export function zeichneTruemmerHaufen(ctx, sx, sy, h, seed = 0, art = "fjordbestie") {
  const c = ctx; c.save(); c.translate(sx, sy);
  c.fillStyle = "rgba(0,0,0,0.32)"; c.beginPath(); c.ellipse(0, 1, h * 0.7, h * 0.16, 0, 0, TAU); c.fill();
  const n = art === "frostnest" ? 16 : 14;
  for (let i = 0; i < n; i++) {
    const a = hash(seed + i * 1.7) * TAU, rr = Math.sqrt(hash(seed * 3 + i * 2.3)) * h * 0.62, x = Math.cos(a) * rr, y = -Math.abs(Math.sin(a)) * rr * 0.22 - h * 0.02 * hash(i), g = h * (0.07 + 0.09 * hash(seed + i * 4.1)), w0 = hash(seed + i * 9) * TAU;
    c.save(); c.translate(x, y); c.rotate(w0);
    vieleck(c, [[-g, g * 0.5], [-g * 0.6, -g], [g * 0.5, -g * 0.8], [g, g * 0.3]], i % 3 === 0 ? "#cfeaff" : i % 3 === 1 ? "#6f9ab8" : "#2f4a62", Math.max(1, h * 0.012), "#0a1520");
    vieleck(c, [[-g * 0.5, -g * 0.4], [g * 0.3, -g * 0.6], [0, g * 0.1]], "rgba(240,252,255,0.5)", 0);
    c.restore();
  }
  c.restore();
}
// Bruchstücke des Riesen: das einmal vorbereitete Bild des Riesen (kniend, voller Risse, ohne Keule) wird an den Voronoi-Kanten geschnitten
const _bilder = new Map(), SK = 3;
function riesenBild(hpx) {
  const key = Math.round(hpx * 4); if (_bilder.has(key)) return _bilder.get(key);
  const W = Math.ceil((RIESE_BB.x1 - RIESE_BB.x0) * hpx * SK), H = Math.ceil((RIESE_BB.y1 - RIESE_BB.y0) * hpx * SK), cv = document.createElement("canvas");
  cv.width = W; cv.height = H; const g = cv.getContext("2d"); g.translate(-RIESE_BB.x0 * hpx * SK, -RIESE_BB.y0 * hpx * SK); g.scale(SK, SK);
  zeichneEisriese(g, 0, 0, hpx, { wank: 0.14, knie: 1, risse: 1, glut: 0.8, augen: 1, ring: false, keule: { frei: true }, t: 1 });
  const b = { cv, W, H }; _bilder.set(key, b); return b;
}
export function zeichneRieseStueck(ctx, sx, sy, hpx, k, saat, rot, skala) {
  const st = bruchStuecke(saat)[k]; if (!st || !st.poly.length) return;
  const b = riesenBild(hpx), c = ctx, bw = (RIESE_BB.x1 - RIESE_BB.x0) * hpx, bh = (RIESE_BB.y1 - RIESE_BB.y0) * hpx;
  c.save(); c.translate(sx, sy); c.rotate(rot); c.scale(skala, skala);
  c.beginPath(); st.poly.forEach(([u, v], i) => { const x = (u - st.cx) * bw, y = (v - st.cy) * bh; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath();
  c.save(); c.clip(); c.drawImage(b.cv, -st.cx * bw, -st.cy * bh, bw, bh); c.restore();
  c.strokeStyle = "rgba(205,238,255,0.7)"; c.lineWidth = Math.max(0.8, hpx * 0.008); c.lineJoin = "round"; c.stroke();   // helle Bruchkante
  c.restore();
}
