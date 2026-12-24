// Frostherz für die Filmszene (Mission 4, Ende): riesige Eisbestie mit pulsierendem Herz, Risse, Eissplitter, Eisglitzer.
// Reine Canvas-Zeichnung im Spielstil (flächig, Umriss, keine Bilder/Schatten-Weichzeichner). Zeitverlauf und Splitterbahnen kommen
// aus der Logik (src/logik/filmszene.js: bruchZustand), hier wird nur gemalt. (sx, sy) = Bodenpunkt, h = Körperhöhe in Bildpunkten.

import { RIESE_BB, bruchStuecke } from "../logik/filmszene.js";
import { zeichneEisriese, zeichneRiesenkeule } from "./eisriese.js";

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

function vieleck(c, pts, fill, lw, kontur = "#141c26") {
  c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath();
  c.fillStyle = fill; c.fill(); if (lw) { c.strokeStyle = kontur; c.lineWidth = lw; c.lineJoin = "round"; c.stroke(); }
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
  zeichneEisriese(g, 0, 0, hpx, { blick: "rechts", wank: 0.14, knie: 1, risse: 1, glut: 0.8, augen: 1, ring: false, keule: { frei: true }, t: 1000 });
  const b = { cv, W, H }; _bilder.set(key, b); return b;
}
// Ein Stück als fertiges kleines Bild (einmal je Größe, Saat und Nummer): die helle Bruchkante liegt nur dort, wo wirklich Eis ist (source-atop) –
// sonst stehen dünne Linien leerer Bildflächen in der Luft. Eigene Canvas je Stück (WebKit: nie eine Hilfs-Canvas wiederverwenden).
const _stuecke = new Map();
function stueckBild(hpx, saat, k, st) {
  const key = Math.round(hpx * 4) + "/" + saat + "/" + k; if (_stuecke.has(key)) return _stuecke.get(key);
  if (_stuecke.size > 72) _stuecke.clear();
  const b = riesenBild(hpx), bw = (RIESE_BB.x1 - RIESE_BB.x0) * hpx, bh = (RIESE_BB.y1 - RIESE_BB.y0) * hpx, pts = st.poly.map(([u, v]) => [(u - st.cx) * bw, (v - st.cy) * bh]);
  const x0 = Math.min(...pts.map((q) => q[0])) - 1, y0 = Math.min(...pts.map((q) => q[1])) - 1, w = Math.max(...pts.map((q) => q[0])) + 1 - x0, h = Math.max(...pts.map((q) => q[1])) + 1 - y0;
  const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.ceil(w * SK)); cv.height = Math.max(1, Math.ceil(h * SK));
  const g = cv.getContext("2d"); g.scale(SK, SK); g.translate(-x0, -y0);
  g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
  g.save(); g.clip(); g.drawImage(b.cv, -st.cx * bw, -st.cy * bh, bw, bh); g.restore();
  g.globalCompositeOperation = "source-atop"; g.lineJoin = "round"; g.strokeStyle = "rgba(205,238,255,0.85)"; g.lineWidth = Math.max(1.6, hpx * 0.018); g.stroke();   // helle Bruchkante
  const r = { cv, x0, y0, w: cv.width / SK, h: cv.height / SK }; _stuecke.set(key, r); return r;
}
export function zeichneRieseStueck(ctx, sx, sy, hpx, k, saat, rot, skala) {
  const st = bruchStuecke(saat)[k]; if (!st || !st.poly.length) return;
  const b = stueckBild(hpx, saat, k, st), c = ctx;
  c.save(); c.translate(sx, sy); c.rotate(rot); c.scale(skala, skala); c.drawImage(b.cv, b.x0, b.y0, b.w, b.h); c.restore();
}

// die frei gewordene Eiskeule der Filmszene (Körperhöhen, Fußpunkt als Ursprung): kippt, schlägt auf und bleibt liegen
export function zeichneKeule(ctx, sx, sy, h, rot) { zeichneRiesenkeule(ctx, sx, sy, h, rot); }
