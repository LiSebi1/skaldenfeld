// Frostherz für die Filmszene (Mission 4, Ende): riesige Eisbestie mit pulsierendem Herz, Risse, Eissplitter, Eisglitzer.
// Reine Canvas-Zeichnung im Spielstil (flächig, Umriss, keine Bilder/Schatten-Weichzeichner). Zeitverlauf und Splitterbahnen kommen
// aus der Logik (src/logik/filmszene.js: bruchZustand), hier wird nur gemalt. (sx, sy) = Bodenpunkt, h = Körperhöhe in Bildpunkten.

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
