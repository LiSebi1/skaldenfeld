// Einheitengrafik der Heerfahrt (Etappe 3): Spieler-Krieger, Rabenfels-Gegner, Monster + Kampf-Zeichen.
// Alles wird in WELTKOORDINATEN gezeichnet (Kamera/Zoom sind beim Aufruf schon gesetzt).
// (sx, sy) = Bodenpunkt unter den Füßen. Keine Bilder, kein shadowBlur, kein getImageData, keine Verläufe.
// Der Canvas-Zustand bleibt unverändert (save/restore).

import { julSchmuck, zeichneMuetze } from "./julschmuck.js";
import { julMuetzeFuer } from "../logik/weihnachten.js";

const KONTUR = "rgba(30,18,10,0.85)";
const HAUT = "#e8b98c";
const GOLD = "#e6bc52";

// ------------------------------------------------------------------ Treffer-Blitz (Farbmischung)
// _fl = Stärke des Aufblitzens (0..1). Alle Füllfarben laufen durch fc(): erst rot, dann weiß, dann zurück.
let _fl = 0;
const _cache = new Map();
function fc(hex) {
  if (_fl < 0.02 || hex.charCodeAt(0) !== 35) return hex;
  let v = _cache.get(hex);
  if (!v) { v = [parseInt(hex.substr(1, 2), 16), parseInt(hex.substr(3, 2), 16), parseInt(hex.substr(5, 2), 16)]; _cache.set(hex, v); }
  const z = _fl > 0.5 ? [255, 244, 236] : [238, 62, 52];
  const k = Math.min(1, _fl * 1.7) * 0.88;
  return "rgb(" + ((v[0] + (z[0] - v[0]) * k) | 0) + "," + ((v[1] + (z[1] - v[1]) * k) | 0) + "," + ((v[2] + (z[2] - v[2]) * k) | 0) + ")";
}

// ------------------------------------------------------------------ Hilfen
function strich(c, pfad, farbe, breite) {
  c.beginPath(); pfad(); c.lineWidth = breite + 0.9; c.strokeStyle = KONTUR; c.stroke();
  c.lineWidth = breite; c.strokeStyle = fc(farbe); c.stroke();
}
function oval(c, x, y, rx, ry, f, rot = 0, lw = 0.6) {
  c.fillStyle = fc(f); c.strokeStyle = KONTUR; c.lineWidth = lw;
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); c.stroke();
}
function poly(c, pts, f, lw = 0.6) {
  c.fillStyle = fc(f); c.strokeStyle = KONTUR; c.lineWidth = lw;
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill(); c.stroke();
}
function punkt(c, x, y, r, f) { c.fillStyle = fc(f); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }

// ------------------------------------------------------------------ Ausrüstung aus der Schmiede (Erz-Kette)
// o.ausruestung 1 = Bronze (warm, kupferbraun), 2 = Eisen (dunkler Stahl, blank polierte Kanten, Helmkamm),
// 3 = Stahl (bläulich-dunkel, mit hellem Glanzstreif auf Helm, Brust und Waffe).
// Gilt nur für deine Krieger, Speerträger, Berserker, Bogenschützen und den Jarl; _M ist während eines Aufrufs gesetzt.
const METALL = [null,
  { helm: "#c4843a", hell: "#f0c27a", klinge: "#e2a95c", axt: "#d0904a", buckel: "#e2a95c" },
  { helm: "#5d6670", hell: "#e4eaf0", klinge: "#eef3f8", axt: "#cfd6de", buckel: "#c4ccd5", kamm: "#8f98a3" },
  { helm: "#3a5068", hell: "#bfe0ff", klinge: "#b4cbe2", axt: "#8fa9c4", buckel: "#7f9cbc", kamm: "#2c3f55" }];
// Hrafnkel (gegner_jarl) ist etwas größer als der Jarl (nur Optik: Treffer, Reichweite, Auswahl hängen an den Daten, nicht an der Zeichnung) und trägt
// roten Umhang und ein kleines Rabenbanner im Rücken, damit er zwischen den dunklen Rabenkriegern sofort auffällt.
export const HRAFNKEL_GROESSE = 1.25;
const MIT_AUSRUESTUNG = ["jarl", "krieger", "speertraeger", "berserker", "bogenschuetze"];
let _M = null, _stufe = 0;
// Hrafnkel (Frostpakt): _Z = { wut, eis } nur während seines Aufrufs gesetzt (wut = unter 50 % LP, eis = Eispanzer aktiv)
let _Z = null;
const EIS = "#bfe8fb", EIS2 = "#8fd0ee", EIS3 = "#e8f8ff";
function eisPoly(c, pts, fill, rand, lw = 0.45) {   // halbdurchsichtige Eisfläche mit hellem Rand
  c.fillStyle = fill; c.strokeStyle = rand; c.lineWidth = lw;
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill(); c.stroke();
}
const glitzer = (c, x, y, t, ph, r = 0.9) => {   // Glitzerkreuz, blinkt kurz auf
  const q = Math.sin(t / 260 + ph); if (q < 0.55) return;
  c.strokeStyle = "rgba(255,255,255," + Math.min(1, (q - 0.55) * 3) + ")"; c.lineWidth = 0.4;
  c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke();
};
// Schwebende Eiskristalle um Hrafnkel (in Figurenkoordinaten). hinten = nur die Kristalle hinter dem Körper
function eisKristalle(c, t, hinten) {
  const wut = !!(_Z && _Z.wut), n = wut ? 9 : 6;
  for (let i = 0; i < n; i++) {
    const a = t / (wut ? 700 : 1100) + i * 6.2832 / n, tiefe = Math.sin(a);
    if ((tiefe < 0) !== hinten) continue;
    const x = Math.cos(a) * (6.6 + (i % 3) * 1.1), y = -3.5 - ((i * 37) % 11) * 0.95 + Math.sin(t / 420 + i * 1.7) * 0.9;
    const g = 0.75 + (i % 3) * 0.3 + (wut ? 0.25 : 0);
    eisPoly(c, [[x, y - g * 1.9], [x + g * 0.9, y], [x, y + g * 1.3], [x - g * 0.9, y]], "rgba(190,236,255,0.85)", "rgba(240,252,255,0.95)", 0.35);
    c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = 0.25; c.beginPath(); c.moveTo(x, y - g * 1.9); c.lineTo(x, y + g * 1.3); c.stroke();
  }
}
// Pulsierende Frostaura am Boden (Weltmaß, vor dem Spiegeln der Figur)
function frostAura(c, t, R) {
  const wut = _Z.wut, p = 0.5 + 0.5 * Math.sin(t / (wut ? 230 : 520));
  const rx = (R[0] + 4.5 + p * 2.6) * (wut ? 1.32 : 1), ry = rx * 0.38;
  c.save(); c.translate(0, 0.6); c.lineJoin = "round";
  c.fillStyle = "rgba(80,175,255," + (0.10 + p * 0.06 + (wut ? 0.09 : 0)) + ")"; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.fill();
  c.fillStyle = "rgba(150,222,255," + (0.12 + p * 0.07 + (wut ? 0.08 : 0)) + ")"; c.beginPath(); c.ellipse(0, 0, rx * 0.68, ry * 0.68, 0, 0, 7); c.fill();
  c.strokeStyle = "rgba(170,230,255," + (0.55 + p * 0.3) + ")"; c.lineWidth = wut ? 1.1 : 0.8; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.stroke();
  // Runenring, dreht sich
  c.setLineDash([1.6, 2.4]); c.lineDashOffset = -t / (wut ? 40 : 90);
  c.strokeStyle = "rgba(220,246,255,0.65)"; c.lineWidth = 0.6; c.beginPath(); c.ellipse(0, 0, rx * 0.8, ry * 0.8, 0, 0, 7); c.stroke();
  c.setLineDash([]);
  // Eiszacken am Rand (in Wut mehr, höher, unruhiger)
  const n = wut ? 24 : 15;
  for (let i = 0; i < n; i++) {
    const a = i * 6.2832 / n + t / 5000, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    const h = (1.6 + (i % 3) * 0.9) * (0.75 + 0.25 * Math.sin(t / (wut ? 120 : 330) + i * 2.3)) * (wut ? 1.4 : 1);
    c.fillStyle = i % 2 ? "rgba(200,240,255,0.85)" : "rgba(130,205,245,0.85)"; c.strokeStyle = "rgba(235,250,255,0.9)"; c.lineWidth = 0.3;
    c.beginPath(); c.moveTo(x - 0.9, y); c.lineTo(x + 0.15, y - h * 2); c.lineTo(x + 0.9, y); c.closePath(); c.fill(); c.stroke();
  }
  if (_Z.eis) {   // Eispanzer: zweiter heller Ring
    c.strokeStyle = "rgba(255,255,255," + (0.5 + p * 0.4) + ")"; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, rx * 0.55, ry * 0.55, 0, 0, 7); c.stroke();
  }
  c.restore();
}
// Glanzlicht auf der Helmkuppel (bei Eisen zusätzlich ein Kamm über den Scheitel)
function helmGlanz(c, hx, hy) {
  if (!_M) return;
  if (_stufe >= 2) {   // Eisen: grauer Kamm über den Scheitel
    c.strokeStyle = KONTUR; c.lineWidth = 1.2; c.beginPath(); c.arc(hx, hy - 0.2, 2.45, Math.PI * 1.25, Math.PI * 1.8); c.stroke();
    c.strokeStyle = fc(_M.kamm); c.lineWidth = 0.6; c.beginPath(); c.arc(hx, hy - 0.2, 2.45, Math.PI * 1.25, Math.PI * 1.8); c.stroke();
  }
  c.strokeStyle = fc(_M.hell); c.lineWidth = 0.45;   // Glanzlicht (blank poliert)
  c.beginPath(); c.arc(hx, hy - 0.2, 1.6, Math.PI * 1.12, Math.PI * 1.42); c.stroke();
  if (_stufe >= 3) {   // Stahl: zweiter, heller Glanzstreif quer über die Kuppel
    c.strokeStyle = fc("#f4faff"); c.lineWidth = 0.35; c.beginPath(); c.moveTo(hx - 0.9, hy - 2.1); c.lineTo(hx + 0.6, hy - 2.5); c.stroke();
  }
}

// Körperrüstung (nur mit Ausrüstung): Bronze = Schuppenbrust, Eisen = Stahl-Brustplatte mit Kettenhemd und Nieten
function ruestungKoerper(c) {
  if (!_M) return;
  const eisen = _stufe >= 2;
  const stahl = _stufe >= 3;
  const f = stahl ? "#3f5873" : eisen ? "#6b7480" : "#c98a3e", hell = stahl ? "#c4e2ff" : eisen ? "#dfe6ee" : "#f6cf88", dunkel = stahl ? "#1f2f42" : eisen ? "#3c444e" : "#8a5424";
  if (eisen) {   // Kettenhemd: Saum unter der Platte
    poly(c, [[-2.5, -5.8], [2.7, -5.8], [2.9, -3.7], [-2.7, -3.7]], "#8d96a1", 0.6);
    c.strokeStyle = fc("#4a525c"); c.lineWidth = 0.3;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 1.05 + 0.1, -5.6); c.lineTo(i * 1.05 + 0.1, -3.9); c.stroke(); }
  }
  poly(c, [[-2.3, -8.3], [0.2, -9.1], [2.5, -8.3], [2.4, -5.6], [-2.1, -5.6]], f, 0.7);
  c.save(); c.beginPath(); c.moveTo(-2.3, -8.3); c.lineTo(0.2, -9.1); c.lineTo(2.5, -8.3); c.lineTo(2.4, -5.6); c.lineTo(-2.1, -5.6); c.closePath(); c.clip();
  c.strokeStyle = fc(dunkel); c.lineWidth = 0.35;
  if (!eisen) {   // Schuppenreihen
    for (let r = 0; r < 3; r++) for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 1.0 + 0.2 + (r % 2) * 0.5, -8.1 + r * 1.0, 0.55, 0, Math.PI); c.stroke(); }
  } else {        // Mittelgrat + Nieten
    c.beginPath(); c.moveTo(0.1, -9.0); c.lineTo(0.1, -5.6); c.stroke();
    c.fillStyle = fc(hell); c.fillRect(-1.3, -7.4, 0.5, 0.5); c.fillRect(1.4, -7.4, 0.5, 0.5); c.fillRect(-1.3, -6.2, 0.5, 0.5); c.fillRect(1.4, -6.2, 0.5, 0.5);
  }
  c.strokeStyle = fc(hell); c.lineWidth = 0.55; c.beginPath(); c.moveTo(-1.6, -8.1); c.lineTo(-0.9, -6.2); c.stroke();   // Glanz
  if (stahl) { c.strokeStyle = fc("#f4faff"); c.lineWidth = 0.4; c.beginPath(); c.moveTo(-0.2, -8.7); c.lineTo(1.8, -6.0); c.stroke(); }   // Stahl: heller Glanzstreif
  c.restore();
}
function ruestungSchulter(c, x, y) {
  if (!_M) return;
  const eisen = _stufe >= 2;
  oval(c, x, y, eisen ? 1.5 : 1.3, eisen ? 1.1 : 0.95, _stufe >= 3 ? "#3f5873" : eisen ? "#6b7480" : "#c98a3e", 0, 0.55);
  c.strokeStyle = fc(_M.hell); c.lineWidth = 0.4; c.beginPath(); c.arc(x, y, 0.8, Math.PI * 1.1, Math.PI * 1.6); c.stroke();
  if (eisen) { c.fillStyle = fc(_stufe >= 3 ? "#d8ecff" : "#e4eaf0"); c.fillRect(x - 0.2, y + 0.1, 0.45, 0.45); }
}
function ruestungArm(c, x0, y0, x1, y1) {   // Armschiene (Eisen) auf dem Unterarm
  if (_stufe < 2) return;
  strich(c, () => { c.moveTo(x0 + (x1 - x0) * 0.5, y0 + (y1 - y0) * 0.5); c.lineTo(x1, y1); }, _stufe >= 3 ? "#4b6684" : "#7b8591", 1.55);
}

// ------------------------------------------------------------------ Typen
const MENSCH = {
  jarl: { s: 1.22, tunika: "#2f4f8a", hose: "#4a3a2c", haar: "#c9822a", bart: 2, helm: "horn", cape: "#e6bc52", capeD: "#a97a22", waffe: "schwert", schild: "gold", rand: GOLD, kragen: "#eee6d0", schuh: "#2c2118", ring: [6.8, 2.6] },
  krieger: { s: 1.1, tunika: "#3f6aa0", hose: "#4d3d2c", haar: "#5a3520", bart: 1, helm: "eisen", waffe: "axt", schild: "blau", rand: GOLD, schuh: "#2c2118", ring: [5.6, 2.1] },
  speertraeger: { s: 1.1, tunika: "#3f6aa0", hose: "#4d3d2c", haar: "#5a3520", bart: 1, helm: "spangen", waffe: "speer", schild: "holz", rand: GOLD, schuh: "#2c2118", ring: [5.6, 2.1] },
  berserker: { s: 1.12, tunika: "#d9a47c", hose: "#5a4630", haar: "#9a4a1e", bart: 3, helm: "wild", waffe: "doppelaxt", schild: null, rand: "#c8503c", pelz: true, schuh: "#3a2a1a", ring: [5.8, 2.2] },
  bogenschuetze: { s: 1.06, tunika: "#587f3a", hose: "#5e4a32", haar: "#6a4226", bart: 0, helm: "kapuze", bogen: true, schuh: "#3a2a1a", ring: [5.2, 2.0] },
  gegner_jarl: { s: 1.22 * HRAFNKEL_GROESSE, hrafnkel: true, tunika: "#26222a", hose: "#2a2024", haar: "#1c1a1e", bart: 2, helm: "raben", cape: "#c4281c", capeD: "#6a120c", banner: true, waffe: "schwert", schild: "rabe", rand: "#17141a", kragen: "#3a3236", schuh: "#17141a", ring: [8.0, 3.0] },
  // Hrafnkel, der Frostgebundene (Akt 2): Rabenclan-Schwarzrot, vom Frost durchdrungen, deutlich größer als Hrafnkel aus Akt 1
  gegner_hrafnkel: { s: 1.75, frost: true, tunika: "#2a1f2a", hose: "#241a22", haar: "#9bb0c2", bart: 2, helm: "frostkrone", cape: "#17141a", capeD: "#c0402e", waffe: "schwert", schild: "rabe", rand: "#17141a", kragen: "#cfe6f2", schuh: "#17141a", ring: [11, 4.0] },
  gegner_krieger: { s: 1.1, tunika: "#8e2a24", hose: "#2a2024", haar: "#1c1a1e", bart: 1, helm: "schwarz", waffe: "axt", schild: "rotschwarz", rand: "#17141a", kragen: null, schuh: "#17141a", ring: [5.6, 2.1] },
};
const MONSTER = {
  frostkriecher: { ring: [5.6, 2.1] },
  hoehlenwicht: { ring: [5.4, 2.0] },
  fjordbestie: { ring: [9.4, 3.2] },
  eisriese: { ring: [12.6, 4.2] },
};
const HOEHE = { jarl: 18, krieger: 15, speertraeger: 15, berserker: 16, bogenschuetze: 14, landwehr: 14, landwehr_bogen: 14, gegner_jarl: 22, gegner_hrafnkel: 30, gegner_krieger: 15, frostkriecher: 9, hoehlenwicht: 13, fjordbestie: 14, eisriese: 22, frostnest: 16 };

export function einheitHoehe(typ) { return HOEHE[typ] || HOEHE.krieger; }

// ------------------------------------------------------------------ Schilde, Waffen
function schild(c, x, y, r, art, rand) {
  const base = art === "gold" ? GOLD : art === "blau" ? "#3f6aa0" : art === "holz" ? "#a9794a" : art === "rabe" ? "#b8402e" : "#b83a2e";
  c.lineWidth = 0.7; c.strokeStyle = KONTUR;
  c.fillStyle = fc(base); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.save(); c.beginPath(); c.arc(x, y, r - 0.2, 0, 7); c.clip();
  if (art === "gold") {
    c.fillStyle = fc("#2f4f8a"); c.beginPath(); c.arc(x, y, r * 0.72, 0, 7); c.fill();
    c.fillStyle = fc(GOLD); c.beginPath(); c.arc(x, y, r * 0.5, 0, 7); c.fill();
    c.fillStyle = fc("#2f4f8a");
    c.fillRect(x - r * 0.12, y - r, r * 0.24, r * 2); c.fillRect(x - r, y - r * 0.12, r * 2, r * 0.24);
  } else if (art === "blau") {
    c.fillStyle = fc(GOLD);
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, 0, Math.PI / 2); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, Math.PI, Math.PI * 1.5); c.closePath(); c.fill();
  } else if (art === "holz") {   // Rundschild aus Brettern, blau-weißes Segment, Eisenbuckel
    c.fillStyle = fc("#3f6aa0");
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, Math.PI * 0.05, Math.PI * 0.55); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.55); c.closePath(); c.fill();
    c.strokeStyle = fc("#6f4c2a"); c.lineWidth = 0.35;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * r * 0.36, y - r); c.lineTo(x + i * r * 0.36, y + r); c.stroke(); }
  } else if (art === "rotschwarz") {
    c.fillStyle = fc("#1c1a1e");
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, 0, Math.PI / 2); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, Math.PI, Math.PI * 1.5); c.closePath(); c.fill();
  } else { // Rabe: schwarzer Vogel auf Rot
    c.fillStyle = fc("#17141a");
    c.beginPath(); c.ellipse(x - r * 0.05, y + r * 0.18, r * 0.5, r * 0.26, -0.15, 0, 7); c.fill();                 // Körper
    c.beginPath(); c.arc(x + r * 0.46, y - r * 0.12, r * 0.2, 0, 7); c.fill();                                       // Kopf
    c.beginPath(); c.moveTo(x + r * 0.6, y - r * 0.2); c.lineTo(x + r * 0.95, y - r * 0.02); c.lineTo(x + r * 0.6, y - r * 0.02); c.fill(); // Schnabel
    c.beginPath(); c.moveTo(x - r * 0.4, y + r * 0.05); c.lineTo(x - r * 0.15, y - r * 0.85); c.lineTo(x + r * 0.35, y + r * 0.05); c.fill(); // Flügel
    c.beginPath(); c.moveTo(x - r * 0.5, y + r * 0.2); c.lineTo(x - r * 0.95, y + r * 0.5); c.lineTo(x - r * 0.4, y + r * 0.4); c.fill();      // Schwanz
  }
  c.restore();
  c.strokeStyle = fc(rand); c.lineWidth = 0.9; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
  c.strokeStyle = KONTUR; c.lineWidth = 0.4; c.beginPath(); c.arc(x, y, r + 0.45, 0, 7); c.stroke();
  punkt(c, x, y, r * 0.2, _M ? _M.buckel : "#c9ced4"); // Buckel
  c.strokeStyle = KONTUR; c.lineWidth = 0.3; c.beginPath(); c.arc(x, y, r * 0.2, 0, 7); c.stroke();
}

function waffe(c, art, hx, hy, ang, L) {
  const dx = Math.cos(ang), dy = Math.sin(ang), ex = hx + dx * L, ey = hy + dy * L, nx = -dy, ny = dx;
  c.lineCap = "round";
  if (art === "schwert") {
    strich(c, () => { c.moveTo(hx + dx * 0.5, hy + dy * 0.5); c.lineTo(ex, ey); }, _M ? _M.klinge : "#e4e8ee", _stufe >= 2 ? 1.1 : 0.95);
    strich(c, () => { c.moveTo(hx + dx * 0.4 + nx * 1.6, hy + dy * 0.4 + ny * 1.6); c.lineTo(hx + dx * 0.4 - nx * 1.6, hy + dy * 0.4 - ny * 1.6); }, GOLD, 0.8);
    punkt(c, hx - dx * 0.7, hy - dy * 0.7, 0.7, GOLD);
  } else { // Axt
    strich(c, () => { c.moveTo(hx - dx, hy - dy); c.lineTo(ex, ey); }, "#8a5e34", 0.9);
    poly(c, [[ex - dx * 1.6 + nx * 0.2, ey - dy * 1.6 + ny * 0.2], [ex + nx * 2.7 + dx * 0.5, ey + ny * 2.7 + dy * 0.5],
      [ex + nx * 2.7 - dx * 1.7, ey + ny * 2.7 - dy * 1.7], [ex - dx * 1.7, ey - dy * 1.7]], _M ? _M.axt : "#c9ced4", 0.5);
    if (_M) {   // geschliffene Schneide (Eisen: breiter und heller)
      c.strokeStyle = fc(_M.hell); c.lineWidth = _stufe >= 2 ? 0.75 : 0.5;
      c.beginPath(); c.moveTo(ex + nx * 2.6 + dx * 0.4, ey + ny * 2.6 + dy * 0.4); c.lineTo(ex + nx * 2.6 - dx * 1.55, ey + ny * 2.6 - dy * 1.55); c.stroke();
    }
  }
}

// Speer: Hand bei (hx, hy), Richtung ang; hinten = Schaft hinter der Hand, vorn = bis zur Spitze (deutlich länger als die Figur)
function speer(c, hx, hy, ang, hinten, vorn) {
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const bx = hx - dx * hinten, by = hy - dy * hinten, tx = hx + dx * vorn, ty = hy + dy * vorn;
  c.lineCap = "round";
  strich(c, () => { c.moveTo(bx, by); c.lineTo(tx, ty); }, "#8a5e34", 0.95);
  punkt(c, bx, by, 0.55, "#4a3420");                                          // Schaftende
  c.strokeStyle = fc("#c79a5e"); c.lineWidth = 0.3; c.beginPath(); c.moveTo(bx + dx * 1.5 + nx * 0.2, by + dy * 1.5 + ny * 0.2); c.lineTo(tx - dx * 3.5 + nx * 0.2, ty - dy * 3.5 + ny * 0.2); c.stroke();   // Holzmaserung
  // Tüllenband + Wimpel unter der Spitze
  c.fillStyle = fc("#c8503c"); c.beginPath();
  c.moveTo(tx - dx * 2.8, ty - dy * 2.8); c.lineTo(tx - dx * 2.8 - dx * 2.6 + nx * 1.9, ty - dy * 2.8 - dy * 2.6 + ny * 1.9 + 0.5); c.lineTo(tx - dx * 2.8 - dx * 1.4, ty - dy * 2.8 - dy * 1.4 + 0.2); c.closePath(); c.fill();
  // Blattspitze (Bronze/Eisen/Stahl nach Stufe)
  const m = _M ? _M.klinge : "#d6dbe1";
  poly(c, [[tx - dx * 3.2 + nx * 0.5, ty - dy * 3.2 + ny * 0.5], [tx - dx * 1.6 + nx * 1.5, ty - dy * 1.6 + ny * 1.5], [tx + dx * 1.4, ty + dy * 1.4],
    [tx - dx * 1.6 - nx * 1.5, ty - dy * 1.6 - ny * 1.5], [tx - dx * 3.2 - nx * 0.5, ty - dy * 3.2 - ny * 0.5]], m, 0.5);
  c.strokeStyle = fc(_M ? _M.hell : "#ffffff"); c.lineWidth = 0.35;
  c.beginPath(); c.moveTo(tx - dx * 3.0, ty - dy * 3.0); c.lineTo(tx + dx * 0.6, ty + dy * 0.6); c.stroke();
}

function bogen(c, bx, by, zug) {
  const sehnex = bx - 0.5 - zug * 2.6;
  strich(c, () => { c.moveTo(bx - 0.4, by - 3.8); c.quadraticCurveTo(bx + 2.4, by, bx - 0.4, by + 3.8); }, "#8a5e34", 0.95);
  c.strokeStyle = "rgba(240,235,220,0.95)"; c.lineWidth = 0.35;
  c.beginPath(); c.moveTo(bx - 0.4, by - 3.8); c.lineTo(sehnex, by); c.lineTo(bx - 0.4, by + 3.8); c.stroke();
  return sehnex;
}

// ------------------------------------------------------------------ Kopf + Helm
function kopf(c, D, hx, hy, t) {
  const h = D.helm;
  if (h === "kapuze") {
    // Kapuze: Zipfel hinten, Gesicht vorn im Ausschnitt
    poly(c, [[hx - 1.8, hy - 1.4], [hx - 4.2, hy - 3.2], [hx - 2.6, hy + 1.2]], "#46702e", 0.55);
    oval(c, hx, hy, 2.5, 2.4, "#587f3a", 0, 0.65);
    oval(c, hx + 0.9, hy + 0.5, 1.35, 1.5, HAUT, 0, 0.4);
    c.fillStyle = "#1c120a"; c.fillRect(hx + 1.3, hy - 0.1, 0.65, 0.8);
    if (_M) {   // Metallkappe über der Kapuze
      c.fillStyle = fc(_M.helm); c.strokeStyle = KONTUR; c.lineWidth = 0.55;
      c.beginPath(); c.arc(hx, hy - 0.4, 2.35, Math.PI * 1.02, Math.PI * 1.98); c.closePath(); c.fill(); c.stroke();
      helmGlanz(c, hx, hy - 0.2);
    }
    return;
  }
  if (h === "wild") { // Berserker: kein Helm, wildes Haar (im Laufwind nach hinten), Kriegsbemalung
    const fl = Math.sin(t / 90) * 0.5;
    poly(c, [[hx - 1.6, hy - 1.2], [hx - 4.8, hy - 2.4 + fl], [hx - 3.2, hy - 0.8], [hx - 5.0, hy + 0.8 + fl], [hx - 2.4, hy + 0.9], [hx - 3.6, hy + 2.6], [hx - 1.4, hy + 1.8]], D.haar, 0.5);
    poly(c, [[hx - 1.9, hy - 1.7], [hx - 2.3, hy - 3.7], [hx - 0.8, hy - 2.8], [hx + 0.2, hy - 4.2], [hx + 1.0, hy - 2.8], [hx + 2.3, hy - 3.3], [hx + 2.2, hy - 1.7]], D.haar, 0.5);
  }
  // Gesicht
  c.fillStyle = fc(HAUT); c.strokeStyle = KONTUR; c.lineWidth = 0.7;
  c.beginPath(); c.arc(hx, hy, 2.1, 0, 7); c.fill(); c.stroke();
  // Haar am Nacken + Bart
  c.fillStyle = fc(D.haar);
  c.fillRect(hx - 2.1, hy - 0.4, 0.9, 2.4);
  if (D.bart === 2) { c.beginPath(); c.moveTo(hx + 0.2, hy + 0.7); c.lineTo(hx + 2.2, hy + 0.6); c.lineTo(hx + 1.3, hy + 4.4); c.lineTo(hx - 0.4, hy + 2.8); c.closePath(); c.fill(); }
  else if (D.bart === 1) { c.beginPath(); c.moveTo(hx + 0.4, hy + 0.8); c.lineTo(hx + 2.0, hy + 0.7); c.lineTo(hx + 0.9, hy + 3.0); c.closePath(); c.fill(); }
  else if (D.bart === 3) {   // zotteliger Vollbart mit Zöpfen
    c.beginPath(); c.moveTo(hx - 0.8, hy + 0.4); c.lineTo(hx + 2.3, hy + 0.5); c.lineTo(hx + 1.8, hy + 2.6); c.lineTo(hx + 2.4, hy + 4.4); c.lineTo(hx + 0.6, hy + 3.4); c.lineTo(hx - 0.2, hy + 5.2); c.lineTo(hx - 1.0, hy + 2.8); c.closePath(); c.fill();
  }
  c.fillStyle = "#1c120a"; c.fillRect(hx + 0.9, hy - 0.5, 0.7, 0.8);
  // Helm
  const dom = (f) => { c.fillStyle = fc(f); c.strokeStyle = KONTUR; c.lineWidth = 0.6; c.beginPath(); c.arc(hx, hy - 0.2, 2.45, Math.PI, Math.PI * 2); c.closePath(); c.fill(); c.stroke(); };
  if (h === "wild") {
    c.fillStyle = fc("#b3261e");   // Kriegsbemalung: zwei rote Streifen über Auge und Wange
    c.fillRect(hx + 0.4, hy - 1.3, 1.9, 0.45); c.fillRect(hx + 0.2, hy + 0.2, 1.6, 0.4);
    poly(c, [[hx - 2.0, hy - 1.2], [hx + 1.6, hy - 2.2], [hx + 2.1, hy - 0.8], [hx - 2.1, hy - 0.2]], D.haar, 0.3);   // Stirnhaar
  } else if (h === "spangen") {
    // Spangenhelm: Kuppel mit Kreuzspangen, Nasenschutz, Wangenklappe, kleiner blauer Rossschweif
    poly(c, [[hx - 1.8, hy - 2.0], [hx - 4.2, hy - 2.6], [hx - 3.4, hy - 0.4], [hx - 1.8, hy - 1.2]], "#3f6aa0", 0.45);
    dom(_M ? _M.helm : "#a7adb6");
    c.fillStyle = fc(GOLD); c.fillRect(hx - 2.45, hy - 0.8, 4.9, 0.5);
    c.strokeStyle = fc(_M ? _M.hell : "#e4eaf0"); c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(hx, hy - 2.6); c.lineTo(hx, hy - 0.8); c.moveTo(hx - 2.2, hy - 1.3); c.quadraticCurveTo(hx, hy - 3.0, hx + 2.2, hy - 1.3); c.stroke();
    helmGlanz(c, hx, hy);
    c.fillStyle = fc(_M ? _M.klinge : "#8a9098"); c.fillRect(hx + 1.5, hy - 0.2, 0.55, 2.0);
    c.fillRect(hx - 2.0, hy - 0.3, 0.9, 2.0);
  } else if (h === "horn" && julSchmuck() && julMuetzeFuer("jarl")) {
    zeichneMuetze(c, hx, hy, Math.sin(t / 140) * 0.3, fc);   // Julzeit: der Jarl trägt statt des Hörnerhelms eine rote Zipfelmütze
  } else if (h === "horn") {
    // Hörner (hinter der Kappe) in Elfenbein, vorn und hinten ausschwingend
    strich(c, () => { c.moveTo(hx - 1.8, hy - 1.6); c.quadraticCurveTo(hx - 4.4, hy - 2.0, hx - 4.0, hy - 5.0); }, "#efe6cf", 1.15);
    strich(c, () => { c.moveTo(hx + 1.6, hy - 1.7); c.quadraticCurveTo(hx + 4.2, hy - 2.2, hx + 3.8, hy - 5.2); }, "#efe6cf", 1.15);
    dom(_M ? _M.helm : "#b9bfc7");
    helmGlanz(c, hx, hy);
    c.fillStyle = fc(GOLD); c.fillRect(hx - 2.45, hy - 0.9, 4.9, 0.9);          // Goldrand
    c.fillRect(hx + 1.5, hy - 0.2, 0.55, 1.9);                                   // Nasenschiene
  } else if (h === "raben" || h === "frostkrone") {
    // Rabenflügel-Kamm (schwarz mit roten Spitzen) auf schwarzem Helm
    poly(c, [[hx - 1.6, hy - 1.8], [hx - 5.0, hy - 4.2], [hx - 2.2, hy - 3.0], [hx - 4.2, hy - 6.0], [hx - 0.4, hy - 3.2]], "#17141a", 0.5);
    poly(c, [[hx + 1.4, hy - 1.8], [hx + 4.6, hy - 4.4], [hx + 2.0, hy - 3.0], [hx + 3.8, hy - 6.2], [hx + 0.2, hy - 3.2]], "#17141a", 0.5);
    punkt(c, hx - 4.2, hy - 5.8, 0.55, "#d8402e"); punkt(c, hx + 3.8, hy - 6.0, 0.55, "#d8402e");
    dom("#2c2830");
    c.fillStyle = fc("#c8503c"); c.fillRect(hx - 2.45, hy - 0.9, 4.9, 0.9);
    c.fillRect(hx + 1.5, hy - 0.2, 0.55, 1.9);
    if (h === "frostkrone") {
      // Eiskrone: Reif auf dem Rabenhelm, Eisband statt Rotband, hohe Eiszacken
      c.fillStyle = fc(EIS2); c.fillRect(hx - 2.45, hy - 0.9, 4.9, 0.9);
      c.fillStyle = "rgba(235,250,255,0.9)"; c.fillRect(hx - 2.2, hy - 0.9, 4.4, 0.3);
      const zk = [[-2.1, 2.2, 0], [-1.1, 3.8, 1], [0.0, 5.4, 0], [1.1, 3.9, 1], [2.1, 2.3, 0]];
      for (const [dx, hh, k] of zk) eisPoly(c, [[hx + dx - 0.55, hy - 2.1], [hx + dx + 0.05, hy - 2.2 - hh], [hx + dx + 0.6, hy - 2.1]], k ? "rgba(150,215,245,0.95)" : "rgba(205,242,255,0.95)", "rgba(245,252,255,0.95)", 0.35);
      glitzer(c, hx - 0.8, hy - 5.2, t, 0.3, 0.8);
      // Augen: leuchtend blau, in Wut heller und größer (mit Schein)
      const ex = hx + 1.25, ey = hy - 0.1, wut = _Z && _Z.wut;
      c.fillStyle = "rgba(90,200,255," + (wut ? 0.55 : 0.32) + ")"; c.beginPath(); c.arc(ex, ey, wut ? 2.0 : 1.5, 0, 7); c.fill();
      c.fillStyle = wut ? "#f2fdff" : "#6fd6ff"; c.fillRect(ex - 0.35, ey - 0.45, wut ? 1.25 : 0.95, wut ? 0.95 : 0.8);
    }
  } else if (h === "schwarz") {
    dom("#34343a");
    c.fillStyle = fc("#c8503c"); c.fillRect(hx - 0.3, hy - 2.65, 0.8, 2.5);      // roter Streifen
    c.fillRect(hx + 1.5, hy - 0.2, 0.55, 1.7);
  } else { // eisen (Spieler-Krieger)
    dom(_M ? _M.helm : "#a7adb6");
    helmGlanz(c, hx, hy);
    c.fillStyle = fc(GOLD); c.fillRect(hx - 2.45, hy - 0.8, 4.9, 0.55);
    c.fillStyle = fc(_M ? _M.klinge : "#8a9098"); c.fillRect(hx + 1.5, hy - 0.2, 0.55, 1.7);
    if (_stufe >= 2) { c.fillStyle = fc(_M.helm); c.fillRect(hx - 2.0, hy - 0.3, 1.0, 2.1); }   // Nackenschutz (Eisen)
  }
}

// Berserker: Wolfs-/Bärenfell über den Schultern (zottiger Saum, Fellschwänze) und Lederriemen-Harnisch auf nackter Brust
function pelzUmhang(c, t, gehen) {
  const sw = Math.sin(t / 130) * (gehen ? 0.7 : 0.15);
  poly(c, [[-3.6, -9.2], [0.4, -10.0], [3.8, -9.0], [3.5, -7.4], [2.6, -6.4], [1.8, -7.3], [0.6, -5.9], [-0.4, -7.2], [-1.6, -5.8], [-2.6, -7.0], [-3.9, -7.0]], "#7d7366", 0.7);
  poly(c, [[-3.6, -9.2], [-1.0, -9.9], [-1.2, -8.2], [-2.8, -8.0], [-3.9, -7.0]], "#a39a8b", 0.4);                   // helle Oberseite
  c.strokeStyle = fc("#4e4639"); c.lineWidth = 0.35;
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-3 + i * 1.6, -9.2 + (i % 2) * 0.3); c.lineTo(-3.2 + i * 1.6 + sw * 0.3, -7.6 + (i % 2) * 0.5); c.stroke(); }   // Fellhaare
  poly(c, [[-3.6, -8.6], [-5.2 - sw, -6.2], [-4.0 - sw * 0.6, -4.2], [-3.0, -6.6]], "#6a6155", 0.5);               // Fellzipfel am Rücken
  oval(c, 2.9, -9.2, 1.0, 0.9, "#6a6155", 0, 0.45);                                                                 // Pfote/Kopfteil auf der Schulter
  punkt(c, 3.3, -9.3, 0.25, "#ffd27a");
}
function berserkerHarnisch(c) {
  c.strokeStyle = fc("#4a3420"); c.lineWidth = 0.9;   // gekreuzte Lederriemen
  c.beginPath(); c.moveTo(-2.2, -8.2); c.lineTo(2.2, -4.4); c.moveTo(2.4, -8.2); c.lineTo(-2.0, -4.4); c.stroke();
  c.strokeStyle = fc("#8a6238"); c.lineWidth = 0.4;
  c.beginPath(); c.moveTo(-2.2, -8.2); c.lineTo(2.2, -4.4); c.moveTo(2.4, -8.2); c.lineTo(-2.0, -4.4); c.stroke();
  c.strokeStyle = fc("#a0643c"); c.lineWidth = 0.35;   // Narben
  c.beginPath(); c.moveTo(-1.6, -6.4); c.lineTo(-0.4, -5.6); c.moveTo(1.2, -7.4); c.lineTo(1.9, -6.4); c.stroke();
  if (_M) {   // Metallscheibe in der Riemenkreuzung (+ Schulterspangen bei Eisen/Stahl in ruestungSchulter)
    punkt(c, 0.1, -6.3, _stufe >= 2 ? 1.25 : 1.1, _M.helm); c.strokeStyle = KONTUR; c.lineWidth = 0.35; c.beginPath(); c.arc(0.1, -6.3, _stufe >= 2 ? 1.25 : 1.1, 0, 7); c.stroke();
    punkt(c, -0.2, -6.6, 0.4, _M.hell);
  }
}

// ------------------------------------------------------------------ Mensch (Jarl, Krieger, Speerträger, Berserker, Bogenschütze, Gegner)
function mensch(c, D, pose, t) {
  c.scale(D.s, D.s);
  c.lineCap = "round"; c.lineJoin = "round";
  const tot = pose === "tot";
  let bob = Math.sin(t / 900) * 0.15, fuss = 0, l0 = 0, l1 = 0, armSw = 0, lunge = 0, a = -1.15, a2 = -2.0, bz = 0, ph = 0, stoss = 0;
  if (pose === "gehen") {
    const w = t / 130, s = Math.sin(w);
    fuss = s * 2.2; l0 = Math.max(0, Math.cos(w)); l1 = Math.max(0, -Math.cos(w));
    bob = -(1 - Math.abs(s)) * 0.55; armSw = s; a = -0.95;
  } else if (pose === "angriff") {
    if (D.bogen) { ph = (t % 1100) / 1100; bz = ph < 0.6 ? ph / 0.6 : ph < 0.7 ? 1 : 0; }
    else if (D.waffe === "speer") {   // Stoß: ausholen (Hand zurück), vorstoßen, zurückziehen
      ph = (t % 800) / 800;
      stoss = ph < 0.4 ? -ph / 0.4 : ph < 0.52 ? -1 + (ph - 0.4) / 0.12 * 2 : ph < 0.68 ? 1 : 1 - (ph - 0.68) / 0.32;
      lunge = stoss > 0.2 ? 1.6 : 0;
    } else if (D.waffe === "doppelaxt") {   // wildes Schwingen: beide Äxte im Wechsel
      ph = (t % 560) / 560;
      const atk = (p) => p < 0.5 ? -2.3 + (p / 0.5) * 0.5 : p < 0.65 ? -1.8 + ((p - 0.5) / 0.15) * 2.6 : 0.8 - ((p - 0.65) / 0.35) * 3.1;
      a = atk(ph); a2 = atk((ph + 0.5) % 1);
      lunge = (ph > 0.45 && ph < 0.75) || ((ph + 0.5) % 1 > 0.45 && (ph + 0.5) % 1 < 0.75) ? 1.3 : 0;
    }
    else {
      ph = (t % 650) / 650;
      a = ph < 0.5 ? -2.3 + (ph / 0.5) * 0.5 : ph < 0.65 ? -1.8 + ((ph - 0.5) / 0.15) * 2.6 : 0.8 - ((ph - 0.65) / 0.35) * 3.1;
      lunge = ph > 0.45 && ph < 0.75 ? 1.3 : 0;
    }
  } else if (tot) {
    bob = 0; a = D.waffe === "speer" ? 1.3 : -0.3; a2 = 0.7;
    c.globalAlpha = 0.72; c.translate(0, -2.4); c.rotate(-1.45);
  }
  c.translate(lunge, 0);
  if (D.frost && !tot) eisKristalle(c, t, true);

  // Rabenbanner im Rücken (Hrafnkel): Stange mit roter Fahne und schwarzem Raben
  if (D.banner && !tot) {
    const wehe = Math.sin(t / 420) * 0.5;
    c.strokeStyle = "#3a2a1c"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-5.2, 0); c.lineTo(-5.2, -21.5); c.stroke();
    poly(c, [[-5.0, -21.0], [1.4, -20.2 + wehe], [-0.4, -18.2 + wehe], [1.6, -16.4 + wehe], [-5.0, -16.6]], "#c4281c", 0.5);
    punkt(c, -2.4, -18.9, 1.25, "#17141a"); poly(c, [[-3.6, -19.2], [-1.0, -19.8], [-2.2, -18.0]], "#17141a", 0.3);
  }
  // Umhang (hinter dem Körper)
  if (D.cape) {
    const sw = pose === "gehen" ? Math.abs(armSw) * 1.3 + 0.8 : 0.4 + (pose === "angriff" ? 1.2 : 0);
    poly(c, [[-1.4, -8.8], [1.2, -8.8], [0.8, -2.0], [-2.4 - sw, -0.9], [-5.4 - sw * 1.5, -1.8]], D.cape, 0.6);
    c.strokeStyle = fc(D.capeD); c.lineWidth = 0.6;
    c.beginPath(); c.moveTo(-0.2, -8.2); c.lineTo(-1.6 - sw * 0.6, -1.6); c.moveTo(-1.8, -8.0); c.lineTo(-3.8 - sw, -1.5); c.stroke();
    if (D.frost) {   // bereifter Umhang: Eiskante am Saum, Reifstreifen, glitzernde Stellen
      const ax = -2.4 - sw, bx = -5.4 - sw * 1.5;
      for (let i = 0; i < 5; i++) {
        const u = i / 4, x = ax + (bx - ax) * u, y = -0.9 + (-1.8 + 0.9) * u;
        eisPoly(c, [[x + 0.7, y - 0.3], [x + 0.1 - 0.3 * (i % 2), y + 1.3 + (i % 2) * 0.9], [x - 0.7, y - 0.2]], "rgba(205,242,255,0.95)", "rgba(245,252,255,0.9)", 0.3);
      }
      c.strokeStyle = "rgba(200,240,255,0.75)"; c.lineWidth = 0.45;
      c.beginPath(); c.moveTo(-1.4, -8.8); c.lineTo(1.2, -8.8); c.lineTo(0.8, -2.0); c.moveTo(-0.4, -7.0); c.lineTo(-2.4 - sw * 0.7, -3.6); c.stroke();   // Reifkante + Frostader
      glitzer(c, -2.2 - sw * 0.5, -4.6, t, 0.9, 0.8);
    }
  }
  // Köcher (hinter dem Körper)
  if (D.bogen) {
    c.save(); c.translate(-2.4, -6.4); c.rotate(-0.35);
    c.fillStyle = fc("#7a5530"); c.strokeStyle = KONTUR; c.lineWidth = 0.55;
    c.beginPath(); c.rect(-1.0, -1.0, 2.0, 5.2); c.fill(); c.stroke();
    c.strokeStyle = fc("#e8dfc6"); c.lineWidth = 0.4; c.beginPath(); c.moveTo(-0.5, -1.0); c.lineTo(-0.7, -3.0); c.moveTo(0.4, -1.0); c.lineTo(0.7, -2.7); c.stroke();
    c.fillStyle = fc("#b04a36"); c.fillRect(-0.9, -3.3, 0.6, 0.9); c.fillRect(0.4, -3.0, 0.6, 0.9);
    c.restore();
  }

  // Beine + Schuhe
  strich(c, () => {
    c.moveTo(-0.9, -4.2); c.lineTo(-0.9 - fuss * 0.9, -l0);
    c.moveTo(0.9, -4.2); c.lineTo(0.9 + fuss * 0.9, -l1);
  }, D.hose, 1.5);
  c.fillStyle = fc(D.schuh);
  c.fillRect(-1.7 - fuss * 0.9, -l0 - 0.5, 1.7, 1.0); c.fillRect(0.2 + fuss * 0.9, -l1 - 0.5, 1.8, 1.0);

  c.translate(0, bob);
  // Körper: Tunika
  poly(c, [[-2.4, -3.6], [-2.0, -8.2], [0.2, -9.0], [2.3, -8.2], [2.6, -3.6]], D.tunika, 0.7);
  if (D.kragen) { oval(c, 0.2, -8.6, 2.6, 1.0, D.kragen, 0, 0.5); }                  // Pelzkragen
  if (D.pelz) poly(c, [[-2.6, -4.6], [2.7, -4.6], [2.9, -3.0], [1.8, -3.5], [0.8, -2.4], [-0.4, -3.4], [-1.6, -2.5], [-2.8, -3.2]], "#7d7366", 0.5);   // Fellschurz
  else { c.fillStyle = fc(D.rand === GOLD ? GOLD : "#c8503c"); c.fillRect(-2.5, -4.1, 5.1, 0.6); } // Saum
  c.strokeStyle = "#3a2a1a"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-2.2, -5.5); c.lineTo(2.4, -5.5); c.stroke(); // Gürtel
  if (D.s > 1.2 && !D.pelz) { c.fillStyle = fc(GOLD === D.rand ? GOLD : "#c8503c"); c.fillRect(0.0, -6.0, 0.9, 1.0); } // Schnalle
  if (D.pelz) berserkerHarnisch(c); else ruestungKoerper(c);

  // Schild vor dem Körper
  const sr = D.s > 1.2 ? 4.0 : 3.4;
  if (D.schild) schild(c, 2.0, -6.0, sr, D.schild, D.rand);

  // Kopf + Helm (Berserker: Fellumhang liegt hinter dem Kopf)
  if (D.pelz) pelzUmhang(c, t, pose === "gehen");
  kopf(c, D, 0.2, -10.4, t);

  // Waffenarm
  const sx0 = 0.3, sy0 = -7.6;
  let hx1, hy1, hx2, hy2;
  if (D.bogen) {
    if (pose === "angriff") { hx1 = sx0 + 3.8; hy1 = sy0 + 0.2; hx2 = hx1 - 0.5 - bz * 2.6; hy2 = hy1; }
    else { hx1 = sx0 + 2.4 + armSw * 0.6; hy1 = sy0 + 2.0; hx2 = sx0 - 0.6 - armSw; hy2 = sy0 + 3.1; }
  } else if (D.waffe === "speer") {   // Speerhand vorn, Schildhand wie beim Krieger
    if (pose === "angriff") { hx1 = sx0 + 3.0 + stoss * 2.6; hy1 = -6.2; }
    else if (pose === "gehen") { hx1 = sx0 + 3.4 + armSw * 0.5; hy1 = -5.2; }
    else if (tot) { hx1 = sx0 + 2.0; hy1 = sy0 + 2.4; }
    else { hx1 = sx0 + 3.6; hy1 = -5.0; }
    hx2 = 1.6; hy2 = -6.2;
  } else if (D.waffe === "doppelaxt") {   // zwei Axthände
    if (pose === "angriff") { hx1 = sx0 + Math.cos(a) * 3.0; hy1 = sy0 + Math.sin(a) * 3.0; hx2 = sx0 + Math.cos(a2) * 3.0; hy2 = sy0 + Math.sin(a2) * 3.0; }
    else if (tot) { hx1 = sx0 + 1.5; hy1 = sy0 + 2.5; hx2 = sx0 - 0.5; hy2 = sy0 + 2.6; }
    else { hx1 = sx0 + 4.4 + armSw * 0.6; hy1 = -5.2 - Math.abs(armSw) * 0.3; hx2 = sx0 - 3.2 - armSw * 0.8; hy2 = -5.0; a = -0.8 + armSw * 0.25; a2 = -2.35 - armSw * 0.25; }
  } else {
    hx1 = sx0 + Math.cos(pose === "angriff" ? a : (pose === "gehen" ? -0.1 : 0.2)) * 3.0 + (pose === "gehen" ? armSw * 0.9 : 0);
    hy1 = sy0 + Math.sin(pose === "angriff" ? a : 0.9) * 3.0 + (pose === "angriff" ? 0 : 0.3);
    if (pose !== "angriff") { hx1 = sx0 + 1.5 + (pose === "gehen" ? armSw * 0.8 : 0); hy1 = sy0 + 2.5; }
    hx2 = 1.6; hy2 = -6.2; // Schildhand
  }
  strich(c, () => { c.moveTo(sx0, sy0); c.lineTo(hx2, hy2); c.moveTo(sx0 + 0.4, sy0); c.lineTo(hx1, hy1); }, D.tunika, 1.35);
  ruestungArm(c, sx0, sy0, hx2, hy2); ruestungArm(c, sx0 + 0.4, sy0, hx1, hy1);
  ruestungSchulter(c, -2.2, -8.3); ruestungSchulter(c, 2.5, -8.2);
  c.fillStyle = fc(HAUT); c.fillRect(hx1 - 0.55, hy1 - 0.55, 1.1, 1.1); c.fillRect(hx2 - 0.55, hy2 - 0.55, 1.1, 1.1);

  if (D.bogen) {
    const sehne = bogen(c, hx1, hy1, bz);
    if (pose === "angriff") {
      if (ph < 0.7 && bz > 0.02) { // Pfeil eingelegt
        c.strokeStyle = "#e6dcc0"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(sehne, hy1); c.lineTo(hx1 + 1.8, hy1); c.stroke();
        c.fillStyle = fc(_M ? _M.klinge : "#cfd3d8"); c.fillRect(hx1 + 1.7, hy1 - 0.45, 1.0, 0.9);
      } else if (ph >= 0.7 && ph < 0.88) { // Pfeil fliegt los
        const u = (ph - 0.7) / 0.18, ax = hx1 + 2 + u * 14;
        c.globalAlpha *= 1 - u * 0.8;
        c.strokeStyle = "#e6dcc0"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(ax - 4, hy1); c.lineTo(ax, hy1); c.stroke();
        c.fillStyle = "#cfd3d8"; c.fillRect(ax, hy1 - 0.45, 1.0, 0.9);
        c.globalAlpha /= 1 - u * 0.8;
      }
    }
  } else {
    // Schlag-Spur
    if (pose === "angriff" && D.waffe !== "speer" && D.waffe !== "doppelaxt" && ph > 0.5 && ph < 0.72) {
      c.strokeStyle = "rgba(255,255,255," + (0.55 * (1 - (ph - 0.5) / 0.22)) + ")"; c.lineWidth = 0.8;
      c.beginPath(); c.arc(sx0, sy0, 7.2, -1.9, a + 0.2); c.stroke();
    }
    if (D.waffe === "speer") {
      const sa = pose === "angriff" ? -0.08 : pose === "gehen" ? -1.28 + armSw * 0.05 : tot ? 1.3 : -1.3;
      speer(c, hx1, hy1, sa, 5.0, 15.5);
      if (pose === "angriff" && stoss > 0.5) {   // Stoß-Spur hinter der Spitze
        c.strokeStyle = "rgba(255,255,255," + (0.5 * (stoss - 0.5) * 2).toFixed(2) + ")"; c.lineWidth = 0.7;
        c.beginPath(); c.moveTo(hx1 + 6, hy1 - 0.2); c.lineTo(hx1 + 15, hy1 - 0.2); c.moveTo(hx1 + 8, hy1 + 1.1); c.lineTo(hx1 + 14, hy1 + 1.1); c.stroke();
      }
    } else if (D.waffe === "doppelaxt") {
      if (pose === "angriff") {
        for (const [aa, pp] of [[a, ph], [a2, (ph + 0.5) % 1]]) if (pp > 0.5 && pp < 0.72) {
          c.strokeStyle = "rgba(255,255,255," + (0.55 * (1 - (pp - 0.5) / 0.22)) + ")"; c.lineWidth = 0.8;
          c.beginPath(); c.arc(sx0, sy0, 7.6, -1.9, aa + 0.2); c.stroke();
        }
      }
      waffe(c, "axt", hx2, hy2, a2 + (pose === "angriff" ? 0.15 : 0), 5.4);
      waffe(c, "axt", hx1, hy1, a + (pose === "angriff" ? 0.15 : 0), 5.8);
      if (_M) for (const [x, y] of [[hx1, hy1], [hx2, hy2]]) { c.strokeStyle = fc(_M.helm); c.lineWidth = 0.9; c.beginPath(); c.arc(x, y, 0.95, 0, 7); c.stroke(); }   // Armreif
      else for (const [x, y] of [[hx1, hy1], [hx2, hy2]]) { c.strokeStyle = fc("#4a3420"); c.lineWidth = 0.8; c.beginPath(); c.arc(x, y, 0.95, 0, 7); c.stroke(); }   // Lederband
    } else {
      const wa = a + (pose === "angriff" ? 0.15 : 0), wl = D.waffe === "schwert" ? (D.s > 1.2 ? 7.4 : 6.2) : 5.2;
      if (D.frost) {   // Runenschwert: blau glühende Klinge mit Schein, Runen und Funken
        const dx = Math.cos(wa), dy = Math.sin(wa), nx = -dy, ny = dx, ex = hx1 + dx * wl, ey = hy1 + dy * wl, wut = _Z && _Z.wut;
        const pu = 0.6 + 0.4 * Math.sin(t / (wut ? 110 : 240));
        c.strokeStyle = "rgba(80,190,255," + (0.22 + 0.18 * pu) + ")"; c.lineWidth = wut ? 3.6 : 3.0;
        c.beginPath(); c.moveTo(hx1 + dx * 0.5, hy1 + dy * 0.5); c.lineTo(ex, ey); c.stroke();
        waffe(c, D.waffe, hx1, hy1, wa, wl);
        strich(c, () => { c.moveTo(hx1 + dx * 1.6, hy1 + dy * 1.6); c.lineTo(ex, ey); }, "#7fdcff", 0.95);
        c.strokeStyle = "rgba(240,252,255,0.95)"; c.lineWidth = 0.3; c.beginPath(); c.moveTo(hx1 + dx * 1.6, hy1 + dy * 1.6); c.lineTo(ex, ey); c.stroke();
        c.strokeStyle = "rgba(20,70,120,0.9)"; c.lineWidth = 0.35;
        for (let i = 0; i < 3; i++) { const u = 2.6 + i * 1.6, mx = hx1 + dx * u, my = hy1 + dy * u; c.beginPath(); c.moveTo(mx + nx * 0.35, my + ny * 0.35); c.lineTo(mx - nx * 0.35 + dx * 0.4, my - ny * 0.35 + dy * 0.4); c.stroke(); }
        glitzer(c, ex, ey, t, 1.7, 1.1);
        if (wut) { c.fillStyle = "rgba(200,240,255,0.9)"; for (let i = 0; i < 3; i++) { const q = ((t / 400 + i / 3) % 1); c.fillRect(ex - dx * i * 1.8 + nx * (q - 0.5) * 3 - 0.2, ey - dy * i * 1.8 + ny * (q - 0.5) * 3 - q * 3, 0.4, 0.4); } }
      } else waffe(c, D.waffe, hx1, hy1, wa, wl);
    }
  }
  if (D.frost && !tot) {
    if (_Z && _Z.eis) eisPanzer(c, t);
    eisKristalle(c, t, false);
  }
}
// Eispanzer: Eisplatten über Brust, Schultern und Hüfte, leicht durchscheinend, glitzernd
function eisPanzer(c, t) {
  const F = "rgba(185,232,252,0.36)", F2 = "rgba(140,205,240,0.42)", R = "rgba(235,250,255,0.8)";
  eisPoly(c, [[-3.0, -8.9], [0.2, -9.8], [3.2, -8.9], [3.1, -4.4], [0.2, -3.2], [-3.1, -4.4]], F, R, 0.5);       // Brustpanzer
  c.strokeStyle = "rgba(255,255,255,0.45)"; c.lineWidth = 0.3;
  c.beginPath(); c.moveTo(0.2, -9.8); c.lineTo(0.2, -3.2); c.moveTo(-3.0, -6.4); c.lineTo(3.1, -6.4); c.stroke();
  eisPoly(c, [[-2.7, -9.2], [-5.3, -8.6], [-4.6, -11.9], [-3.0, -10.4]], F2, R, 0.45);                          // Schulterzacken links
  eisPoly(c, [[2.8, -9.2], [5.5, -8.5], [4.8, -12.2], [3.1, -10.6]], F2, R, 0.45);                              // rechts
  eisPoly(c, [[-5.0, -8.3], [-4.0, -6.0], [-2.8, -8.0]], F, R, 0.35);
  eisPoly(c, [[-3.2, -4.6], [-0.6, -3.4], [-2.2, -1.4], [-4.0, -2.8]], F2, R, 0.4);                             // Hüftplatten
  eisPoly(c, [[3.2, -4.6], [0.8, -3.4], [2.4, -1.4], [4.2, -2.8]], F2, R, 0.4);
  eisPoly(c, [[-1.0, -10.0], [0.2, -12.0], [1.4, -10.0]], F, R, 0.35);                                           // Kragenzacke
  glitzer(c, -1.6, -7.8, t, 0.0, 1.0); glitzer(c, 1.9, -6.2, t, 1.9, 1.0); glitzer(c, -4.6, -10.4, t, 3.1, 1.0); glitzer(c, 4.6, -10.8, t, 4.4, 1.0); glitzer(c, 0.4, -4.2, t, 5.2, 0.8);
}

// ------------------------------------------------------------------ Frostkriecher
function frostkriecher(c, pose, t) {
  c.lineCap = "round"; c.lineJoin = "round";
  const tot = pose === "tot", gehen = pose === "gehen", ang = pose === "angriff";
  const n = 7, seg = [];
  const w = t / (gehen ? 130 : 420);
  let hoch = 1, schlag = 0, lunge = 0;
  if (ang) {
    const ph = (t % 900) / 900;
    hoch = ph < 0.4 ? 1 + ph / 0.4 * 0.7 : ph < 0.55 ? 1.7 - (ph - 0.4) / 0.15 * 1.9 : -0.2 + (ph - 0.55) / 0.45 * 1.2;
    schlag = ph > 0.4 && ph < 0.6 ? 1 : 0;
    lunge = ph > 0.4 && ph < 0.6 ? 1.4 : 0;
  }
  if (tot) c.globalAlpha = 0.72;
  c.translate(lunge - 1.2, 0);
  for (let i = 0; i < n; i++) {
    const r = 2.0 - i * 0.14;
    if (tot) { seg.push({ x: 3.0 - i * 1.5, y: -r * 0.8 + (i % 2) * 0.15, r }); continue; }
    const wellen = Math.sin(w - i * 0.95) * (gehen ? 0.9 : 0.3);
    const bogen = Math.max(0, 1 - i / 4.0);
    const x = 2.4 - i * 1.4 + (ang ? hoch * 0.5 * bogen : 0) + (gehen ? Math.cos(w - i * 0.95) * 0.35 : 0);
    const y = -r + 0.1 - wellen * 0.55 - bogen * bogen * 3.8 * Math.max(0.15, hoch);
    seg.push({ x, y, r });
  }
  for (let i = n - 1; i >= 0; i--) {   // Schwanzspitze zuerst
    const s = seg[i];
    if (i === n - 1) poly(c, [[s.x - s.r * 0.8, s.y - 0.5], [s.x - s.r - 2.0, s.y + 0.2 - (tot ? 0 : Math.sin(w - n) * 0.7)], [s.x - s.r * 0.8, s.y + 0.7]], "#8dcbe8", 0.5);
    if (i > 0) poly(c, [[s.x - s.r * 0.5, s.y - s.r * 0.8], [s.x - 0.1, s.y - s.r * 1.75 - (i % 3) * 0.25], [s.x + s.r * 0.5, s.y - s.r * 0.8]], "#eefaff", 0.4);
    oval(c, s.x, s.y, s.r * 1.1, s.r, i % 2 ? "#8dcbe8" : "#b4e0f4", 0, 0.6);
    oval(c, s.x - 0.1, s.y + s.r * 0.4, s.r * 0.75, s.r * 0.35, "#e4f6ff", 0, 0);
  }
  const h = seg[0], kj = schlag * 1.1;
  if (tot) {
    oval(c, h.x + 0.4, h.y, 2.4, 1.9, "#a6dcf2", 0, 0.6);
    c.strokeStyle = fc("#2a4a5e"); c.lineWidth = 0.5; c.beginPath();
    c.moveTo(h.x + 0.6, h.y - 0.8); c.lineTo(h.x + 1.6, h.y + 0.2); c.moveTo(h.x + 1.6, h.y - 0.8); c.lineTo(h.x + 0.6, h.y + 0.2); c.stroke();
    return;
  }
  poly(c, [[h.x - 1.1, h.y - 1.6], [h.x - 2.2, h.y - 3.7], [h.x - 0.2, h.y - 2.0]], "#eefaff", 0.4);
  poly(c, [[h.x + 0.4, h.y - 1.8], [h.x + 0.6, h.y - 3.9], [h.x + 1.5, h.y - 1.6]], "#eefaff", 0.4);
  oval(c, h.x + 0.4, h.y, 2.5, 2.1, "#a6dcf2", 0, 0.6);
  poly(c, [[h.x + 1.5, h.y + 0.6 + kj], [h.x + 3.9, h.y + 1.1 + kj], [h.x + 1.7, h.y + 1.9 + kj]], "#8dcbe8", 0.4);   // Unterkiefer
  c.fillStyle = fc("#243648"); c.beginPath(); c.moveTo(h.x + 1.6, h.y + 0.6); c.lineTo(h.x + 3.7, h.y + 0.7); c.lineTo(h.x + 2.6, h.y + 0.9 + kj); c.fill();   // Maul
  c.fillStyle = fc("#ffffff");   // Eiszähnchen
  c.beginPath(); c.moveTo(h.x + 1.9, h.y + 0.6); c.lineTo(h.x + 2.2, h.y + 1.7 + kj); c.lineTo(h.x + 2.5, h.y + 0.6); c.fill();
  c.beginPath(); c.moveTo(h.x + 2.9, h.y + 0.65); c.lineTo(h.x + 3.15, h.y + 1.5 + kj); c.lineTo(h.x + 3.4, h.y + 0.65); c.fill();
  // eisblau leuchtende Augen: schwacher Schein + heller Kern (kein Blur)
  const gl = 0.3 + 0.12 * Math.sin(t / 300);
  for (const [ex, ey, er] of [[h.x + 1.5, h.y - 0.7, 0.8], [h.x - 0.3, h.y - 0.8, 0.6]]) {
    punkt(c, ex, ey, er * 2.1, "rgba(90,200,255," + gl + ")");
    punkt(c, ex, ey, er * 1.25, "#1d4a6e");   // dunkle Augenhöhle, damit der Schein auf dem hellen Kopf auffällt
    punkt(c, ex, ey, er * 0.9, "#4fd8ff"); punkt(c, ex + 0.1, ey - 0.1, er * 0.45, "#f4fdff");
  }
  glitzer(c, h.x - 2.6, h.y - 3.6, t, 0.3, 0.8); glitzer(c, seg[4].x, seg[4].y - 3.0, t, 2.4, 0.7);
}

// ------------------------------------------------------------------ Höhlenwicht
function hoehlenwicht(c, pose, t) {
  c.lineCap = "round"; c.lineJoin = "round";
  const HAUTG = "#7f8f68", BAUCH = "#9aa882", DUNKEL = "#4c5640", LENDEN = "#6a4a2c";
  const tot = pose === "tot";
  let bob = Math.sin(t / 800) * 0.15, fuss = 0, l0 = 0, l1 = 0, armSw = 0, a = -0.7, lunge = 0, ph = 0;
  if (pose === "gehen") { const w = t / 150, s = Math.sin(w); fuss = s * 1.9; l0 = Math.max(0, Math.cos(w)); l1 = Math.max(0, -Math.cos(w)); bob = -(1 - Math.abs(s)) * 0.5; armSw = s; a = -0.3; }
  else if (pose === "angriff") {
    ph = (t % 800) / 800;
    a = ph < 0.55 ? -2.4 + (ph / 0.55) * 0.5 : ph < 0.7 ? -1.9 + ((ph - 0.55) / 0.15) * 2.7 : 0.8 - ((ph - 0.7) / 0.3) * 3.2;
    lunge = ph > 0.5 && ph < 0.8 ? 1.6 : 0;
  } else if (tot) { bob = 0; a = 0.2; c.globalAlpha = 0.72; c.translate(0, -2.8); c.rotate(-1.45); }
  c.translate(lunge, 0);
  // Beine
  strich(c, () => { c.moveTo(-1.2, -4.4); c.lineTo(-1.2 - fuss * 0.8, -l0); c.moveTo(1.4, -4.4); c.lineTo(1.4 + fuss * 0.8, -l1); }, DUNKEL, 2.0);
  c.fillStyle = fc("#3a4030"); c.fillRect(-2.2 - fuss * 0.8, -l0 - 0.6, 2.4, 1.2); c.fillRect(0.4 + fuss * 0.8, -l1 - 0.6, 2.6, 1.2);
  c.translate(0, bob);
  // Rumpf (gebückt, dicker Bauch)
  oval(c, -0.4, -6.4, 3.6, 3.4, HAUTG, -0.2, 0.7);
  oval(c, 0.2, -5.4, 2.4, 1.9, BAUCH, 0, 0.3);
  poly(c, [[-2.8, -4.6], [2.4, -4.6], [2.0, -2.6], [0.2, -3.4], [-2.2, -2.4]], LENDEN, 0.5); // Lendenschurz
  // Kopf: breit, vorgeschoben
  const hx = 2.8, hy = -10.0;
  poly(c, [[hx - 1.6, hy - 1.6], [hx - 4.2, hy - 3.6], [hx - 2.2, hy + 0.2]], HAUTG, 0.5);   // Ohr hinten
  poly(c, [[hx + 0.4, hy - 2.0], [hx - 0.6, hy - 4.2], [hx + 1.4, hy - 2.4]], HAUTG, 0.5);    // Ohr oben
  oval(c, hx, hy, 3.0, 2.5, HAUTG, 0, 0.7);
  c.fillStyle = fc("#2a3024"); c.beginPath(); c.moveTo(hx + 0.4, hy + 1.2); c.lineTo(hx + 3.0, hy + 1.0); c.lineTo(hx + 2.8, hy + 2.0); c.lineTo(hx + 0.2, hy + 2.0); c.fill(); // Maul
  c.fillStyle = fc("#efe6cf"); c.beginPath(); c.moveTo(hx + 0.9, hy + 1.2); c.lineTo(hx + 1.3, hy - 0.4); c.lineTo(hx + 1.7, hy + 1.2); c.fill(); c.beginPath(); c.moveTo(hx + 2.2, hy + 1.1); c.lineTo(hx + 2.6, hy - 0.3); c.lineTo(hx + 2.9, hy + 1.1); c.fill(); // Hauer
  punkt(c, hx + 1.2, hy - 0.8, 0.75, "#ffe04a"); c.fillStyle = "#1c120a"; c.fillRect(hx + 1.2, hy - 1.1, 0.45, 0.8);
  poly(c, [[hx + 2.6, hy - 0.4], [hx + 4.0, hy + 0.5], [hx + 2.6, hy + 0.7]], BAUCH, 0.4); // Nase
  // Arme + Keule
  const sx0 = 1.0, sy0 = -8.0;
  const hx1 = sx0 + Math.cos(pose === "angriff" ? a : 0.7 + armSw * 0.3) * 4.2, hy1 = sy0 + Math.sin(pose === "angriff" ? a : 0.7 + armSw * 0.3) * 4.2;
  strich(c, () => { c.moveTo(sx0 - 1.4, sy0 + 0.2); c.lineTo(-1.8 - armSw * 0.8, -4.6); c.moveTo(sx0, sy0); c.lineTo(hx1, hy1); }, HAUTG, 1.6);
  punkt(c, hx1, hy1, 0.95, HAUTG);
  const ka = pose === "angriff" ? a + 0.15 : (tot ? -0.2 : -0.9), kx = hx1 + Math.cos(ka) * 6.4, ky = hy1 + Math.sin(ka) * 6.4;
  strich(c, () => { c.moveTo(hx1 - Math.cos(ka), hy1 - Math.sin(ka)); c.lineTo(kx, ky); }, "#7a5530", 1.3);
  oval(c, kx, ky, 1.9, 1.6, "#6a4526", ka, 0.6);
  c.fillStyle = fc("#c9ced4");
  for (let i = 0; i < 3; i++) { const q = ka + (i - 1) * 0.8 + 1.57; c.fillRect(kx + Math.cos(q) * 1.9 - 0.3, ky + Math.sin(q) * 1.6 - 0.3, 0.7, 0.7); }
  if (pose === "angriff" && ph > 0.55 && ph < 0.77) {
    c.strokeStyle = "rgba(255,255,255," + (0.5 * (1 - (ph - 0.55) / 0.22)) + ")"; c.lineWidth = 0.9;
    c.beginPath(); c.arc(sx0, sy0, 8.2, -2.0, a + 0.2); c.stroke();
  }
}

// ------------------------------------------------------------------ Fjordbestie
function fjordbestie(c, pose, t) {
  c.scale(0.85, 0.85);
  c.lineCap = "round"; c.lineJoin = "round";
  const FELL = "#2e3140", HELL = "#4a5064", DUNKEL = "#14161e", REIF = "#c4deee", ZAHN = "#efe6cf";
  const tot = pose === "tot";
  if (tot) {
    c.globalAlpha = 0.72;
    strich(c, () => { c.moveTo(-5, -3); c.lineTo(-7.2, -0.4); c.moveTo(-2, -2.6); c.lineTo(-3.2, 0); c.moveTo(3, -2.6); c.lineTo(5.6, -0.6); c.moveTo(5, -3.6); c.lineTo(8.0, -1.6); }, DUNKEL, 1.6);
    oval(c, 0, -4.2, 8.6, 3.8, FELL, 0, 0.8);
    oval(c, 0.4, -2.6, 6.4, 1.5, HELL, 0, 0.4);
    poly(c, [[-5.5, -7.6], [-4.2, -10.2], [-3.0, -7.8], [-1.4, -10.6], [0, -7.8], [1.8, -10.2], [3.0, -7.6]], REIF, 0.45);
    oval(c, 9.4, -3.0, 3.4, 2.4, FELL, 0.25, 0.8);
    strich(c, () => { c.moveTo(11.0, -2.0); c.quadraticCurveTo(12.4, -4.2, 11.0, -5.6); }, ZAHN, 1.1);
    c.strokeStyle = fc("#d8d8e0"); c.lineWidth = 0.5; c.beginPath(); c.moveTo(9.4, -4.0); c.lineTo(10.6, -3.0); c.moveTo(10.6, -4.0); c.lineTo(9.4, -3.0); c.stroke();
    return;
  }
  const gehen = pose === "gehen", ang = pose === "angriff";
  const w = t / 150;
  let bob = gehen ? -Math.abs(Math.sin(w)) * 0.9 : Math.sin(t / 1000) * 0.25, lunge = 0, kn = 0;
  let v0 = 0, v1 = 0;
  if (gehen) { v0 = Math.cos(w) * 3.0; v1 = -Math.cos(w) * 3.0; }
  if (ang) { const ph = (t % 850) / 850; lunge = ph < 0.45 ? ph / 0.45 * 2.4 : ph < 0.6 ? 2.4 : 2.4 * (1 - (ph - 0.6) / 0.4); kn = ph < 0.4 ? ph / 0.4 * 2.2 : ph < 0.6 ? 2.2 - (ph - 0.4) / 0.2 * 5.2 : -3.0 * (1 - (ph - 0.6) / 0.4); }
  c.translate(lunge, 0);
  const LH = -5.6 + bob * 0.3;
  strich(c, () => { c.moveTo(-5.6, LH); c.lineTo(-5.6 + v1, -0.4); c.moveTo(-3.4, LH); c.lineTo(-3.4 + v0, -0.4); }, "#1a1c26", 2.0);
  c.translate(0, bob);
  // Körper: Buckel über den Schultern, Rumpf nach hinten abfallend
  c.fillStyle = fc(FELL); c.strokeStyle = KONTUR; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(-8.4, -6.6); c.quadraticCurveTo(-8.6, -10.8, -3.6, -12.2); c.quadraticCurveTo(1.6, -15.2, 5.4, -12.0);
  c.quadraticCurveTo(8.0, -10.0, 7.8, -7.0); c.quadraticCurveTo(7.0, -4.2, 3.4, -4.0); c.lineTo(-4.2, -3.8); c.quadraticCurveTo(-8.8, -3.8, -8.4, -6.6); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = fc(HELL); c.beginPath(); c.ellipse(0.4, -5.2, 5.6, 1.1, 0, 0, 7); c.fill();
  // Reif-Stacheln entlang des Rückens
  poly(c, [[-6.6, -9.8], [-6.0, -12.8], [-4.6, -11.6], [-3.4, -15.0], [-1.8, -13.2], [-0.2, -16.4], [1.4, -14.4], [3.0, -16.6], [4.4, -13.4], [5.8, -13.2]], REIF, 0.5);
  // Fell-Riss: Schulter
  c.strokeStyle = fc("#5c6480"); c.lineWidth = 0.5; c.beginPath(); c.moveTo(2.4, -11.4); c.quadraticCurveTo(3.8, -8.6, 2.6, -6.0); c.moveTo(-3.4, -10.4); c.quadraticCurveTo(-2.4, -8.0, -3.8, -6.0); c.stroke();
  // Schwanz
  strich(c, () => { c.moveTo(-8.2, -8.0); c.quadraticCurveTo(-10.6, -9.6, -10.0, -6.4); }, FELL, 0.9);
  // Vorderbeine
  strich(c, () => { c.moveTo(3.6, LH + 0.2); c.lineTo(3.6 + v0, -0.4); c.moveTo(5.6, LH + 0.2); c.lineTo(5.6 + v1, -0.4); }, "#1a1c26", 2.2);
  c.fillStyle = fc(DUNKEL); c.fillRect(-6.6 + v1 * 1, -1.0 - bob, 2.0, 1.1); c.fillRect(-4.4 + v0, -1.0 - bob, 2.0, 1.1); c.fillRect(2.8 + v0, -1.0 - bob, 2.2, 1.1); c.fillRect(4.8 + v1, -1.0 - bob, 2.2, 1.1);
  // Kopf: tief getragener Keil
  const hx = 8.6, hy = -8.0 + kn * 0.5;
  poly(c, [[hx - 3.0, hy - 3.0], [hx + 1.6, hy - 2.2], [hx + 4.6, hy + 0.6], [hx + 4.0, hy + 2.6], [hx - 1.8, hy + 3.0], [hx - 3.6, hy + 0.6]], FELL, 0.8);
  oval(c, hx + 4.2, hy + 1.0, 1.2, 1.4, "#3a3040", 0, 0.5);
  poly(c, [[hx - 1.6, hy - 2.6], [hx - 1.0, hy - 5.4], [hx + 0.4, hy - 2.4]], FELL, 0.5);            // Ohr
  // Hauer: lange, nach oben gebogene Zähne
  strich(c, () => { c.moveTo(hx + 1.8, hy + 2.2); c.quadraticCurveTo(hx + 4.8, hy + 3.2, hx + 5.2, hy - 1.0); }, ZAHN, 1.25);
  strich(c, () => { c.moveTo(hx - 0.2, hy + 2.6); c.quadraticCurveTo(hx + 2.4, hy + 4.0, hx + 3.2, hy + 0.4); }, "#d8d0b8", 1.0);
  punkt(c, hx + 1.0, hy - 0.8, 0.85, "#ff5a40"); punkt(c, hx + 1.2, hy - 0.8, 0.35, "#ffe0a0"); // glühendes Auge
  // Atemwolke
  if (!ang && Math.sin(t / 600) > 0.6) { c.globalAlpha *= 0.5; punkt(c, hx + 6.6, hy - 1.2, 1.2, "#e8f4ff"); punkt(c, hx + 8.0, hy - 2.0, 0.8, "#e8f4ff"); c.globalAlpha /= 0.5; }
}

// ------------------------------------------------------------------ Eisriese (Boss des Frost-Pakts)
function eisriese(c, pose, t) {
  c.lineCap = "round"; c.lineJoin = "round";
  const KORP = "#6f8296", HELL = "#9db4c8", DUNKEL = "#3a4858", FELS = "#586676", KRIST = "#cdeeff", KRIST2 = "#8fd0ee", BART = "#f2fbff", AUGE = "#bff2ff";
  const tot = pose === "tot";
  const glitz = (x, y, ph) => { const s = Math.sin(t / 350 + ph); if (s > 0.8) { c.strokeStyle = "rgba(255,255,255," + ((s - 0.8) * 4) + ")"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(x - 1, y); c.lineTo(x + 1, y); c.moveTo(x, y - 1); c.lineTo(x, y + 1); c.stroke(); } };
  if (tot) {
    c.globalAlpha = 0.78;
    // zerbrochener Brocken: zusammengesunken
    poly(c, [[-10, -0.4], [-9, -4.6], [-5, -7.4], [0, -6.0], [5, -8.0], [9, -4.4], [10.6, -0.4]], KORP, 0.8);
    poly(c, [[-6, -0.6], [-3, -4.4], [2, -3.6], [6, -0.6]], FELS, 0.5);
    poly(c, [[-7, -6.6], [-6, -10.0], [-4.6, -6.4]], KRIST, 0.5);
    poly(c, [[-1, -6.4], [0.6, -11.2], [2.0, -6.2]], KRIST2, 0.5);
    poly(c, [[4.6, -7.4], [6.4, -10.4], [7.4, -6.6]], KRIST, 0.5);
    // Kopf seitlich am Boden
    oval(c, 11.0, -2.4, 3.4, 2.6, KORP, 0.15, 0.8);
    for (let i = 0; i < 4; i++) poly(c, [[9.6 + i * 1.0, -0.6], [10.0 + i * 1.0, 1.8 - (i % 2) * 0.6], [10.5 + i * 1.0, -0.6]], BART, 0.35);
    c.strokeStyle = fc("#dfe8f0"); c.lineWidth = 0.5; c.beginPath(); c.moveTo(11.6, -3.6); c.lineTo(12.8, -2.6); c.moveTo(12.8, -3.6); c.lineTo(11.6, -2.6); c.stroke();
    // Keule liegt daneben, Splitter
    oval(c, -13.0, -1.8, 3.2, 2.2, "#a8cce2", -0.2, 0.7);
    poly(c, [[-16, -0.4], [-15, -3.4], [-14, -0.4]], KRIST, 0.4);
    poly(c, [[3, -0.5], [4.2, -2.4], [5.2, -0.5]], KRIST, 0.4);
    poly(c, [[-12, -0.4], [-11.2, -1.8], [-10.4, -0.4]], KRIST2, 0.4);
    return;
  }
  const w = t / 280, s = Math.sin(w);
  let bob = Math.sin(t / 900) * 0.25, f0 = 0, f1 = 0, l0 = 0, l1 = 0, lunge = 0, a = 0.5, ph = 0, arm2 = 0, lehn = 0;
  if (pose === "gehen") { f0 = s * 2.6; f1 = -s * 2.6; l0 = Math.max(0, Math.cos(w)) * 1.6; l1 = Math.max(0, -Math.cos(w)) * 1.6; bob = -Math.abs(Math.sin(w)) * 0.9 + 0.3; arm2 = s; a = 0.9 + s * 0.12; lehn = 0.04; }
  else if (pose === "angriff") {
    ph = (t % 1100) / 1100;
    a = ph < 0.5 ? -1.3 - (ph / 0.5) * 1.2 : ph < 0.65 ? -2.5 + ((ph - 0.5) / 0.15) * 3.4 : 0.9 - ((ph - 0.65) / 0.35) * 2.2;
    lunge = ph < 0.5 ? -(ph / 0.5) * 0.8 : ph < 0.75 ? -0.8 + Math.min(1, (ph - 0.5) / 0.15) * 3.2 : 2.4 * (1 - (ph - 0.75) / 0.25);
    lehn = ph < 0.5 ? -0.07 * (ph / 0.5) : ph < 0.75 ? 0.1 : 0;
    bob = ph > 0.62 && ph < 0.72 ? 0.6 : 0;
  }
  c.translate(lunge, 0);
  // Beine: dicke Stümpfe
  const bein = (x, fx, l, col) => {
    poly(c, [[x - 2.2 + fx * 0.4, -8.4], [x + 2.2 + fx * 0.4, -8.4], [x + 2.0 + fx, -1.8 - l], [x - 2.0 + fx, -1.8 - l]], col, 0.8);
    poly(c, [[x - 2.8 + fx, -1.8 - l], [x + 3.2 + fx, -1.8 - l], [x + 3.6 + fx, -l + 0.1], [x - 2.6 + fx, -l + 0.1]], FELS, 0.8);
    poly(c, [[x + 0.2 + fx, -l + 0.1], [x + 1.0 + fx, -l - 1.4], [x + 1.8 + fx, -l + 0.1]], KRIST2, 0.35);
  };
  bein(-2.6, f1, l1, DUNKEL); bein(3.2, f0, l0, KORP);
  c.translate(0, bob);
  c.rotate(lehn);
  // hinterer Arm (hängt, schwingt)
  const bx = -4.6, by = -15.0;
  strich(c, () => { c.moveTo(bx, by); c.lineTo(bx - 2.6 - arm2 * 1.2, by + 4.2); c.lineTo(bx - 2.8 - arm2 * 2.0, by + 8.2); }, DUNKEL, 3.6);
  oval(c, bx - 2.8 - arm2 * 2.0, by + 8.6, 1.9, 1.7, FELS, 0, 0.7);
  // Rumpf: breite Brust, schmale Hüfte
  poly(c, [[-5.6, -8.6], [-7.4, -14.4], [-5.6, -17.0], [4.6, -17.2], [7.4, -14.6], [6.0, -8.6]], KORP, 0.9);
  poly(c, [[-3.4, -8.4], [-4.4, -13.0], [4.0, -13.4], [4.4, -8.4]], HELL, 0.4);           // heller Bauch
  c.strokeStyle = fc("#5a6c80"); c.lineWidth = 0.45;
  c.beginPath(); c.moveTo(-1.6, -16.6); c.lineTo(-0.6, -12.4); c.lineTo(-2.0, -9.4); c.moveTo(2.2, -16.4); c.lineTo(1.4, -13.0); c.stroke();   // Eisrisse
  poly(c, [[-5.8, -9.0], [6.2, -9.0], [6.4, -7.6], [-5.8, -7.4]], "#4a3a2c", 0.6);      // Gürtel/Fell
  poly(c, [[-5.4, -7.6], [-4.6, -5.6], [-3.4, -7.4], [-2.0, -5.2], [-0.6, -7.4], [0.8, -5.0], [2.4, -7.4], [3.8, -5.4], [5.6, -7.6]], "#6a5a48", 0.5);
  // Rücken-Kristalle
  poly(c, [[-6.6, -14.2], [-9.6, -19.4], [-6.0, -17.2]], KRIST, 0.55);
  poly(c, [[-5.8, -16.8], [-6.4, -21.6], [-3.6, -17.6]], KRIST2, 0.55);
  poly(c, [[-3.6, -17.2], [-2.4, -22.4], [-0.6, -17.4]], KRIST, 0.55);
  // Schultern mit Felsbuckeln + Kristallen
  oval(c, bx - 0.2, by + 0.2, 3.1, 2.7, FELS, 0, 0.8);
  poly(c, [[bx - 2.0, by - 1.6], [bx - 3.2, by - 5.4], [bx - 0.4, by - 2.4]], KRIST, 0.5);
  // Kopf
  const hx = 1.2, hy = -19.0;
  oval(c, hx, hy + 0.4, 2.7, 2.7, KORP, 0, 0.8);
  poly(c, [[hx - 2.5, hy - 0.8], [hx - 1.4, hy - 3.2], [hx + 2.5, hy - 3.0], [hx + 3.0, hy - 0.6]], FELS, 0.6);   // Stirn
  poly(c, [[hx - 1.6, hy - 2.8], [hx - 2.6, hy - 6.0], [hx - 0.6, hy - 3.0]], KRIST, 0.45);
  poly(c, [[hx + 0.2, hy - 3.0], [hx + 0.8, hy - 6.8], [hx + 1.8, hy - 3.0]], KRIST2, 0.45);
  poly(c, [[hx + 2.0, hy - 2.8], [hx + 3.6, hy - 5.4], [hx + 3.2, hy - 2.2]], KRIST, 0.45);
  // Augen
  const gl = 0.75 + 0.25 * Math.sin(t / 420);
  c.globalAlpha *= gl; punkt(c, hx + 2.0, hy - 0.2, 1.1, "rgba(150,230,255,0.5)"); c.globalAlpha /= gl;
  punkt(c, hx + 2.0, hy - 0.2, 0.62, AUGE); punkt(c, hx + 2.1, hy - 0.2, 0.25, "#ffffff");
  c.strokeStyle = fc(DUNKEL); c.lineWidth = 0.55; c.beginPath(); c.moveTo(hx + 0.8, hy - 1.4); c.lineTo(hx + 3.2, hy - 0.6); c.stroke();   // finstere Braue
  poly(c, [[hx + 2.6, hy + 0.6], [hx + 4.0, hy + 1.4], [hx + 2.6, hy + 1.8]], HELL, 0.4);   // Nase
  // Eiszapfen-Bart
  poly(c, [[hx - 1.6, hy + 1.8], [hx + 3.0, hy + 2.2], [hx + 2.6, hy + 3.4], [hx - 1.2, hy + 3.4]], BART, 0.5);
  const zp = [[-1.4, 2.4], [-0.5, 3.4], [0.4, 2.8], [1.3, 3.8], [2.2, 2.9]];
  for (const [zx, zl] of zp) poly(c, [[hx + zx - 0.55, hy + 3.2], [hx + zx, hy + 3.2 + zl], [hx + zx + 0.55, hy + 3.2]], BART, 0.4);
  // Atemwölkchen
  if (pose !== "angriff") { const p = (t % 2200) / 2200; if (p < 0.6) { c.globalAlpha *= 0.55 * (1 - p / 0.6); punkt(c, hx + 4.8 + p * 6, hy + 1.2 - p * 3, 0.8 + p * 1.6, "#eaf6ff"); punkt(c, hx + 6.4 + p * 7, hy + 0.4 - p * 4, 0.6 + p * 1.3, "#eaf6ff"); c.globalAlpha /= 0.55 * (1 - p / 0.6); } }
  // vorderer Arm + Eiskeule
  const sx0 = 4.6, sy0 = -15.0;
  const e1 = pose === "angriff" ? a - 0.35 : 1.2, e2 = pose === "angriff" ? a : 0.9 + (pose === "gehen" ? 0.12 * s : 0);
  const ex = sx0 + Math.cos(e1) * 4.0, ey = sy0 + Math.sin(e1) * 4.0, hx1 = ex + Math.cos(e2) * 4.0, hy1 = ey + Math.sin(e2) * 4.0;
  strich(c, () => { c.moveTo(sx0, sy0); c.lineTo(ex, ey); c.lineTo(hx1, hy1); }, KORP, 3.8);
  strich(c, () => { c.moveTo(ex, ey); c.lineTo(hx1, hy1); }, FELS, 1.4);
  const ka = pose === "angriff" ? a - 0.1 : pose === "gehen" ? -1.0 + s * 0.12 : -1.2, kl = 9.0;
  const kx = hx1 + Math.cos(ka) * kl, ky = hy1 + Math.sin(ka) * kl;
  strich(c, () => { c.moveTo(hx1 - Math.cos(ka) * 2.2, hy1 - Math.sin(ka) * 2.2); c.lineTo(kx, ky); }, "#7a8ea4", 2.0);
  // Eisbrocken am Ende
  c.save(); c.translate(kx, ky); c.rotate(ka);
  poly(c, [[-1.0, -2.8], [3.2, -3.6], [6.6, -1.6], [7.0, 1.6], [3.4, 3.8], [-1.0, 2.6]], "#a8d8f0", 0.8);
  poly(c, [[0.4, -1.8], [3.4, -2.4], [5.2, -0.6], [2.0, 0.4]], "#e4f8ff", 0.35);
  poly(c, [[2.6, -3.4], [3.4, -6.4], [4.8, -3.2]], KRIST, 0.45);
  poly(c, [[5.6, -1.8], [8.8, -1.2], [6.0, 0.4]], KRIST, 0.45);
  poly(c, [[3.0, 3.6], [4.0, 6.2], [5.0, 3.0]], KRIST2, 0.45);
  c.restore();
  poly(c, [[hx1 - 1.3, hy1 - 1.3], [hx1 + 1.3, hy1 - 1.3], [hx1 + 1.5, hy1 + 1.3], [hx1 - 1.3, hy1 + 1.3]], KORP, 0.6);   // Faust
  glitz(-2, -12.5, 0); glitz(2.5, -15.5, 2.1); glitz(kx + Math.cos(ka) * 3.2, ky + Math.sin(ka) * 3.2 - 1, 4.2);
  if (pose === "angriff" && ph > 0.5 && ph < 0.72) {
    const k = 1 - (ph - 0.5) / 0.22;
    c.strokeStyle = "rgba(225,245,255," + (0.6 * k) + ")"; c.lineWidth = 1.2;
    c.beginPath(); c.arc(sx0, sy0, 14.0, -2.4, a + 0.1); c.stroke();
  }
}

// ------------------------------------------------------------------ Einstieg: eine Einheit
// o: { typ, pose: stehen|gehen|angriff|tot, blick: links|rechts, t (ms), getroffen 0..1, seite: spieler|gegner,
//      wut / eispanzer (nur gegner_hrafnkel: unter 50 % LP / Eispanzer aktiv),
//      ausruestung: 0|1|2 (Schmiede: Bronze/Eisen – nur für deine Krieger, Bogenschützen und den Jarl) }
export function zeichneEinheit(ctx, sx, sy, o = {}) {
  const c = ctx, t = o.t || 0, pose = o.pose || "stehen";
  let typ = o.typ;
  const istMonster = !!MONSTER[typ];
  if (!MENSCH[typ] && !istMonster) typ = "krieger";
  const seite = o.seite || (istMonster || typ.indexOf("gegner_") === 0 ? "gegner" : "spieler");
  const gt = Math.max(0, Math.min(1, o.getroffen || 0));
  const R = (istMonster ? MONSTER[typ] : MENSCH[typ]).ring;
  c.save();
  c.translate(sx, sy);
  if (gt > 0.02) c.translate(Math.sin(t / 23) * 0.9 * gt, 0); // kurzes Zittern
  // Bodenschatten + Seiten-Ring (hellgold = Spieler, rot = Gegner)
  const tot = pose === "tot";
  c.fillStyle = "rgba(0,0,0," + (tot ? 0.3 : 0.4) + ")";
  c.beginPath(); c.ellipse(0, 0.6, R[0] * (tot ? 1.1 : 1), R[1], 0, 0, 7); c.fill();
  if (!tot) {
    c.strokeStyle = seite === "gegner" ? "rgba(226,84,64,0.9)" : "rgba(255,228,140,0.9)"; c.lineWidth = 0.75;
    c.beginPath(); c.ellipse(0, 0.6, R[0] + 1.0, R[1] + 0.6, 0, 0, 7); c.stroke();
    c.fillStyle = "rgba(255,250,225,0.12)"; c.beginPath(); c.ellipse(0, -einheitHoehe(typ) * 0.5, R[0] * 0.75, einheitHoehe(typ) * 0.6, 0, 0, 7); c.fill();
  }
  _Z = typ === "gegner_hrafnkel" ? { wut: !!o.wut, eis: !!o.eispanzer } : null;
  if (_Z && !tot) frostAura(c, t, R);
  if (o.blick === "links") c.scale(-1, 1);
  _fl = gt;
  _stufe = seite === "spieler" && MIT_AUSRUESTUNG.includes(typ) ? Math.max(0, Math.min(3, o.ausruestung | 0)) : 0;
  _M = METALL[_stufe];
  try {
    if (typ === "frostkriecher") frostkriecher(c, pose, t);
    else if (typ === "hoehlenwicht") hoehlenwicht(c, pose, t);
    else if (typ === "fjordbestie") fjordbestie(c, pose, t);
    else if (typ === "eisriese") eisriese(c, pose, t);
    else mensch(c, MENSCH[typ], pose, t);
  } finally { _fl = 0; _M = null; _stufe = 0; _Z = null; }
  c.restore();
}

// ------------------------------------------------------------------ Jarl-Fähigkeiten: Schlachtruf (📯) und Heilung (💚) sichtbar machen
// Rein grafisch. Die Logik setzt u.schlachtruf / u.heilen = { bis, … }; Alter eines Effekts = Dauer − Restzeit (Armee-Sekunden).
// Boden (vor der Figur), Oben (nach der Figur) und die Welle vom Jarl nutzen nur einfache Formen – keine Farbverläufe, keine neuen Canvas.
export const FAEHIG_DAUER = { schlachtruf: 15, heilung: 8 };   // wie kampagne.json (Rückfall, wenn die Daten nichts liefern)
export const FAEHIG_RADIUS = 4;                                 // Felder um den Jarl
export const WELLE_S = 1.2;                                     // so lange läuft die Welle bis zum Wirkradius
const AUSBLEND_S = 2;                                           // die letzten Sekunden blenden die Effekte aus
const EINBLEND_S = 0.45;                                        // nach der Welle sanft einblenden

// Stärke 0..1 eines laufenden Effekts nach Alter und Restzeit (Einblenden nach der Welle, Ausblenden zum Schluss)
export function faehigStaerke(alter, rest) {
  if (!(rest > 0) || alter < 0) return 0;
  const ein = Math.max(0, Math.min(1, (alter - WELLE_S * 0.5) / EINBLEND_S));
  const aus = Math.max(0, Math.min(1, rest / AUSBLEND_S));
  return ein * aus;
}
// Fortschritt 0..1 der Welle (leicht abgebremst) nach Alter
export function welleFortschritt(alter) { const p = Math.max(0, Math.min(1, alter / WELLE_S)); return 1 - (1 - p) * (1 - p); }
// Aufblitzen 0..1 an einer Einheit: beginnt, wenn die Welle sie erreicht (Abstand d in Feldern), dauert ~0,45 s
export function faehigBlitz(alter, abstand) {
  const q = (alter - WELLE_S * Math.min(1, abstand / FAEHIG_RADIUS)) / 0.45;
  return q <= 0 || q >= 1 ? 0 : 1 - q;
}
const RING = (typ) => (MENSCH[typ] || MONSTER[typ] || MENSCH.krieger).ring;

// Am Boden unter der Figur (vor dem Zeichnen der Figur aufrufen). o: { typ, id, t, ruf, heil } mit ruf/heil = Stärke 0..1
export function zeichneFaehigkeitBoden(ctx, sx, sy, o = {}) {
  const c = ctx, t = o.t || 0, R = RING(o.typ), ph = (o.id || 0) * 1.7;
  c.save(); c.translate(sx, sy + 0.6);
  if (o.ruf > 0.01) {   // glutroter, pulsierender Schimmer
    const p = 0.5 + 0.5 * Math.sin(t / 340 + ph), k = o.ruf, rx = R[0] + 2.6 + p * 1.6, ry = R[1] + 1.2 + p * 0.6;
    c.fillStyle = "rgba(255,92,28," + (k * (0.20 + p * 0.10)) + ")"; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.fill();
    c.fillStyle = "rgba(255,176,70," + (k * (0.20 + p * 0.10)) + ")"; c.beginPath(); c.ellipse(0, 0, rx * 0.62, ry * 0.62, 0, 0, 7); c.fill();
    c.strokeStyle = "rgba(255,130,50," + (k * (0.55 + p * 0.3)) + ")"; c.lineWidth = 0.7; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.stroke();
  }
  if (o.heil > 0.01) {   // sanftes Grün, langsamer
    const p = 0.5 + 0.5 * Math.sin(t / 620 + ph * 0.7), k = o.heil, rx = R[0] + 3.4 + p * 1.8, ry = R[1] + 1.5 + p * 0.7;
    c.fillStyle = "rgba(90,225,120," + (k * (0.17 + p * 0.08)) + ")"; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.fill();
    c.fillStyle = "rgba(190,255,200," + (k * (0.14 + p * 0.07)) + ")"; c.beginPath(); c.ellipse(0, 0, rx * 0.6, ry * 0.6, 0, 0, 7); c.fill();
    c.strokeStyle = "rgba(150,255,170," + (k * (0.5 + p * 0.3)) + ")"; c.lineWidth = 0.6; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.stroke();
  }
  c.restore();
}

// Über der Figur (nach dem Zeichnen der Figur): Funken/Plus-Zeichen, kleines Zeichen am Kopf, Aufblitzen.
// o: { typ, id, t, ruf, heil, blitzRuf, blitzHeil }
export function zeichneFaehigkeitOben(ctx, sx, sy, o = {}) {
  const c = ctx, t = o.t || 0, h = einheitHoehe(o.typ), R = RING(o.typ), id = o.id || 0, ph = id * 0.37;
  c.save(); c.translate(sx, sy);
  for (const [art, bl, farbe] of [["ruf", o.blitzRuf, "255,150,60"], ["heil", o.blitzHeil, "140,255,160"]]) {   // Aufblitzen am ganzen Körper
    if (!(bl > 0.01)) continue;
    c.fillStyle = "rgba(" + farbe + "," + (bl * 0.45) + ")"; c.beginPath(); c.ellipse(0, -h * 0.5, R[0] * (1.1 + (1 - bl) * 0.9), h * 0.62 * (1 + (1 - bl) * 0.3), 0, 0, 7); c.fill();
    c.strokeStyle = "rgba(255,250,225," + (bl * 0.8) + ")"; c.lineWidth = 0.6; c.beginPath(); c.ellipse(0, -h * 0.5, R[0] * (1.1 + (1 - bl) * 0.9), h * 0.62 * (1 + (1 - bl) * 0.3), 0, 0, 7); c.stroke();
  }
  if (o.ruf > 0.01) {   // aufsteigende Glut + Schwertkreuz
    const k = o.ruf;
    for (let i = 0; i < 4; i++) {
      const q = ((t / 1500 + i / 4 + ph) % 1), x = Math.sin(q * 7 + i * 2.1 + id) * R[0] * 0.7, y = -1.5 - q * h * 0.95;
      c.fillStyle = (i % 2 ? "rgba(255,210,90," : "rgba(255,110,40,") + (k * (1 - q) * 0.9) + ")";
      c.fillRect(x - 0.45, y - 0.45, 0.9, 0.9);
    }
    const zx = 7.2, zy = -h - 1.5 + Math.sin(t / 480 + ph) * 0.4;   // ⚔ klein, rechts neben dem Kopf
    c.strokeStyle = "rgba(20,10,6," + (k * 0.8) + ")"; c.lineWidth = 1.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(zx - 1.8, zy - 1.8); c.lineTo(zx + 1.8, zy + 1.8); c.moveTo(zx + 1.8, zy - 1.8); c.lineTo(zx - 1.8, zy + 1.8); c.stroke();
    c.strokeStyle = "rgba(255,150,60," + (k * 0.95) + ")"; c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(zx - 1.8, zy - 1.8); c.lineTo(zx + 1.8, zy + 1.8); c.moveTo(zx + 1.8, zy - 1.8); c.lineTo(zx - 1.8, zy + 1.8); c.stroke();
  }
  if (o.heil > 0.01) {   // aufsteigende „+“ und Lichtpunkte
    const k = o.heil;
    for (let i = 0; i < 3; i++) {
      const q = ((t / 1900 + i / 3 + ph * 1.3) % 1), x = Math.sin(q * 5 + i * 2.7 + id * 0.9) * R[0] * 0.8, y = -2 - q * h * 0.9, g = 0.55 + (i % 2) * 0.2;
      c.fillStyle = "rgba(140,255,160," + (k * (1 - q) * 0.95) + ")";
      c.fillRect(x - g * 1.5, y - g * 0.5, g * 3, g); c.fillRect(x - g * 0.5, y - g * 1.5, g, g * 3);
    }
    for (let i = 0; i < 2; i++) {
      const q = ((t / 1300 + i / 2 + ph * 0.6) % 1), x = Math.cos(q * 6 + i * 3 + id) * R[0] * 0.9, y = -1 - q * h;
      c.fillStyle = "rgba(220,255,225," + (k * (1 - q) * 0.8) + ")"; c.fillRect(x - 0.4, y - 0.4, 0.8, 0.8);
    }
  }
  c.restore();
}

// Welle vom Jarl über den Boden bis zum Wirkradius. o: { art: "ruf"|"heil", alter (Armee-Sekunden seit Einsatz), teil: "boden"|"horn", hoehe }
// „boden“ = Ringe am Boden (unter allen Figuren), „horn“ = Schall-Bögen über dem Jarl (nur Schlachtruf)
export function zeichneFaehigkeitWelle(ctx, sx, sy, o = {}) {
  const alter = o.alter || 0, ruf = o.art === "ruf";
  if (alter < 0 || alter > WELLE_S + 0.5) return;
  const c = ctx, p = welleFortschritt(alter), nach = Math.max(0, Math.min(1, (alter - WELLE_S) / 0.5)), al = 1 - nach;
  c.save(); c.translate(sx, sy); c.lineCap = "round";
  if (o.teil === "horn") {
    if (!ruf) { c.restore(); return; }
    const hy = -(o.hoehe || 20) * 0.75;
    for (let i = 0; i < 3; i++) {
      const r = 5 + i * 4.5 + p * 10, a = al * (1 - i * 0.22) * (alter < 0.15 ? alter / 0.15 : 1);
      for (const rich of [0.25, Math.PI - 0.25]) {
        c.strokeStyle = "rgba(255,170,70," + (a * 0.9) + ")"; c.lineWidth = 1.3 - i * 0.25;
        c.beginPath(); c.arc(0, hy, r, rich - 0.62, rich + 0.62); c.stroke();
      }
    }
    c.restore(); return;
  }
  // Bodenwelle: Rand läuft nach außen, dahinter ein verblassender Schweif
  const RX = FAEHIG_RADIUS * 22.63, RY = FAEHIG_RADIUS * 11.31, rx = RX * p, ry = RY * p;
  if (rx < 0.5) { c.restore(); return; }
  const f = ruf ? "255,110,40" : "110,235,140", f2 = ruf ? "255,200,110" : "200,255,210";
  c.fillStyle = "rgba(" + f + "," + (al * (ruf ? 0.10 : 0.08)) + ")"; c.beginPath(); c.ellipse(0, 0.6, rx, ry, 0, 0, 7); c.fill();
  c.strokeStyle = "rgba(" + f + "," + (al * (ruf ? 0.35 : 0.28)) + ")"; c.lineWidth = ruf ? 4.2 : 6; c.beginPath(); c.ellipse(0, 0.6, rx * 0.95, ry * 0.95, 0, 0, 7); c.stroke();   // Schweif (weicher bei Heilung)
  c.strokeStyle = "rgba(" + f2 + "," + (al * (ruf ? 0.95 : 0.75)) + ")"; c.lineWidth = ruf ? 1.6 : 1.1; c.beginPath(); c.ellipse(0, 0.6, rx, ry, 0, 0, 7); c.stroke();            // Wellenrand
  c.restore();
}

// ------------------------------------------------------------------ Lebensbalken
export function zeichneLebensbalken(ctx, sx, sy, anteil, o = {}) {
  const q = Math.max(0, Math.min(1, anteil == null ? 1 : anteil));
  if (q >= 1 && !o.immer) return;
  const c = ctx, h = einheitHoehe(o.typ);
  const w = h >= 17 ? 15 : h >= 14 ? 13 : 11, hh = 2.2;
  const x = sx - w / 2, y = sy - h - 5;
  const rahmen = o.seite === "gegner" ? "#d8503c" : GOLD;
  c.save();
  c.fillStyle = "rgba(14,10,8,0.9)"; c.fillRect(x - 0.9, y - 0.9, w + 1.8, hh + 1.8);
  c.strokeStyle = rahmen; c.lineWidth = 0.55; c.strokeRect(x - 0.9, y - 0.9, w + 1.8, hh + 1.8);
  c.fillStyle = "#3a2420"; c.fillRect(x, y, w, hh);
  c.fillStyle = q > 0.6 ? "#6fc24a" : q > 0.3 ? "#e8c23c" : "#e04030";
  c.fillRect(x, y, w * q, hh);
  c.fillStyle = "rgba(255,255,255,0.28)"; c.fillRect(x, y, w * q, hh * 0.38);
  if (o.faehigHeil > 0.01) {   // Jarl-Heilung: Balken leuchtet sanft grün
    const p = 0.5 + 0.5 * Math.sin((o.t || 0) / 520);
    c.strokeStyle = "rgba(140,255,165," + (o.faehigHeil * (0.45 + p * 0.4)) + ")"; c.lineWidth = 1.1;
    c.strokeRect(x - 1.5, y - 1.5, w + 3, hh + 3);
  }
  if (o.heilt) {   // heilt gerade: grünes Plus über dem Balken, pulsiert (~1 s)
    const p = 0.5 + 0.5 * Math.sin((o.t || 0) / 1000 * 2 * Math.PI), r = 2.3 + p * 0.9, k = r * 0.38;
    c.translate(sx, y - 4.2 - r * 0.4);
    c.globalAlpha = 0.65 + p * 0.35;
    c.fillStyle = "#6fe05a"; c.strokeStyle = "rgba(14,10,8,0.95)"; c.lineWidth = 0.9; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-k, -r); c.lineTo(k, -r); c.lineTo(k, -k); c.lineTo(r, -k); c.lineTo(r, k); c.lineTo(k, k);
    c.lineTo(k, r); c.lineTo(-k, r); c.lineTo(-k, k); c.lineTo(-r, k); c.lineTo(-r, -k); c.lineTo(-k, -k);
    c.closePath(); c.stroke(); c.fill();
  }
  c.restore();
}

// ------------------------------------------------------------------ Ausrüstungs-Abzeichen (Schild-Wappen über dem Kopf)
// stufe 1 = Bronze, 2 = Eisen (mit Nieten), 3 = Stahl (bläulich, dunkler, heller Glanzstreif + Nieten). (x, y) = Mitte des Abzeichens. opts: { skala }
export function zeichneAusruestungsZeichen(ctx, x, y, stufe, opts = {}) {
  if (!(stufe > 0)) return;
  const c = ctx, k = opts.skala || 1, eisen = stufe >= 2, stahl = stufe >= 3;
  const fl = stahl ? "#4a6584" : eisen ? "#7d8792" : "#c98a3e", rd = stahl ? "#a9c8e6" : eisen ? "#c4ccd5" : "#f0c27a", dk = stahl ? "#1f2e42" : eisen ? "#3c444e" : "#7a4a1c";
  c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = "round"; c.lineCap = "round";
  const pfad = () => { c.beginPath(); c.moveTo(-2.7, -3.1); c.lineTo(2.7, -3.1); c.lineTo(2.7, 0.3); c.quadraticCurveTo(2.5, 2.2, 0, 3.5); c.quadraticCurveTo(-2.5, 2.2, -2.7, 0.3); c.closePath(); };
  pfad(); c.fillStyle = "rgba(255,244,214,0.35)"; c.lineWidth = 2.3; c.strokeStyle = "rgba(14,10,8,0.9)"; c.stroke();   // dunkle Kontur
  pfad(); c.fillStyle = fc(fl); c.fill(); c.lineWidth = 0.8; c.strokeStyle = fc(rd); c.stroke();                       // Rand
  c.save(); pfad(); c.clip();
  c.fillStyle = fc(dk); c.fillRect(-0.5, -3.1, 1.0, 7); c.fillRect(-2.8, -1.1, 5.6, 0.9);                               // Kreuz
  c.fillStyle = "rgba(255,255,255,0.4)"; c.fillRect(-2.7, -3.1, 1.3, 7);                                                // Glanz
  if (stahl) { c.strokeStyle = "rgba(235,246,255,0.85)"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(0.4, -3.1); c.lineTo(2.7, -0.6); c.stroke(); }   // Stahl: heller Glanzstreif
  c.restore();
  if (eisen) { c.fillStyle = "#f2f6fa"; for (const [px, py] of [[-1.9, -2.3], [1.9, -2.3], [-1.6, 0.9], [1.6, 0.9]]) c.fillRect(px - 0.3, py - 0.3, 0.6, 0.6); }
  c.restore();
}

// ------------------------------------------------------------------ Auswahlring
export function zeichneAuswahlring(ctx, sx, sy, t = 0) {
  const c = ctx, p = 0.5 + 0.5 * Math.sin(t / 220), rx = 8.2 + p * 1.2, ry = rx * 0.5;
  c.save();
  c.translate(sx, sy + 0.6);
  c.strokeStyle = "rgba(30,18,10,0.7)"; c.lineWidth = 2.4;
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.stroke();
  c.strokeStyle = "rgba(255," + (205 + (p * 40) | 0) + "," + (70 + (p * 60) | 0) + "," + (0.75 + p * 0.25) + ")"; c.lineWidth = 1.3;
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.stroke();
  // vier Zacken auf dem Ring
  c.fillStyle = "rgba(255,226,130,0.95)";
  for (let i = 0; i < 4; i++) {
    const a = t / 900 + i * Math.PI / 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    c.beginPath(); c.arc(x, y, 0.9, 0, 7); c.fill();
  }
  c.restore();
}

// ------------------------------------------------------------------ Befehlsmarker
export function zeichneBefehlsmarker(ctx, sx, sy, o = {}) {
  const c = ctx, p = Math.max(0, Math.min(1, o.p || 0)), al = Math.min(1, (1 - p) * 1.5);
  if (al <= 0) return;
  const angriff = o.art === "angriff";
  c.save();
  c.translate(sx, sy);
  c.globalAlpha = al;
  c.lineCap = "round"; c.lineJoin = "round";
  const rx = 4 + p * 6, ry = rx * 0.5;
  c.strokeStyle = angriff ? "#e0503c" : "#7ed860"; c.lineWidth = 1.3;
  c.beginPath(); c.ellipse(0, 0.4, rx, ry, 0, 0, 7); c.stroke();
  c.strokeStyle = "rgba(255,226,130,0.9)"; c.lineWidth = 0.6;
  c.beginPath(); c.ellipse(0, 0.4, rx * 0.55, ry * 0.55, 0, 0, 7); c.stroke();
  if (angriff) {
    const s = 1 + (p < 0.15 ? (1 - p / 0.15) * 0.4 : 0), y = -9;
    c.save(); c.translate(0, y); c.scale(s, s);
    for (const d of [-1, 1]) { // gekreuzte Klingen
      c.beginPath(); c.moveTo(-4.4 * d, 4.2); c.lineTo(4.4 * d, -4.2); c.lineWidth = 2.6; c.strokeStyle = KONTUR; c.stroke();
      c.lineWidth = 1.5; c.strokeStyle = "#e6ebf0"; c.stroke();
      c.beginPath(); c.moveTo(-3.0 * d + 1.4, 3.0 + 1.0); c.lineTo(-3.0 * d - 1.4, 3.0 - 1.0); c.lineWidth = 1.2; c.strokeStyle = "#e0503c"; c.stroke(); // Parierstange (rot)
      c.fillStyle = "#e6bc52"; c.beginPath(); c.arc(-4.6 * d, 4.4, 0.8, 0, 7); c.fill();
    }
    c.restore();
  } else {
    const wipp = Math.sin(p * 14) * 0.8, y = -11 + wipp;
    c.beginPath(); c.moveTo(0, y + 8.6 - 3.0); c.lineTo(5.0, y + 3.0 - 3.0); c.lineTo(1.8, y + 3.0 - 3.0); c.lineTo(1.8, y - 4.0); c.lineTo(-1.8, y - 4.0); c.lineTo(-1.8, y); c.lineTo(-5.0, y);
    c.closePath();
    c.fillStyle = "#7ed860"; c.strokeStyle = "#e6bc52"; c.lineWidth = 0.9;
    c.fill(); c.stroke();
    c.strokeStyle = KONTUR; c.lineWidth = 0.4; c.stroke();
  }
  c.restore();
}

// ------------------------------------------------------------------ Treffer-Funken
export function zeichneTreffer(ctx, sx, sy, p = 0) {
  const q = Math.max(0, Math.min(1, p));
  if (q >= 1) return;
  const c = ctx, al = 1 - q;
  c.save();
  c.translate(sx, sy);
  c.lineCap = "round";
  if (q < 0.4) { // Schlag-Stern
    const r = 2 + q * 9;
    c.globalAlpha = (1 - q / 0.4) * 0.95;
    c.fillStyle = "#fff6d0";
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.42 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath(); c.fill();
    c.fillStyle = "#e0503c"; c.beginPath(); c.arc(0, 0, r * 0.28, 0, 7); c.fill();
  }
  // Funken
  c.globalAlpha = al;
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3, d = 3 + q * (7 + (i % 3) * 2.5), l = 2.2 * (1 - q * 0.6);
    c.strokeStyle = i % 2 ? "#ffd070" : "#fff0c0"; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(Math.cos(a) * d, Math.sin(a) * d * 0.8 + q * 3); c.lineTo(Math.cos(a) * (d + l), Math.sin(a) * (d + l) * 0.8 + q * 3); c.stroke();
  }
  c.restore();
}

// ------------------------------------------------------------------ Frost-Effekte des Bosses (Boden-Ellipsen = isometrisch)
const _rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// Frostschlag: Eiswelle breitet sich am Boden aus. rx = Endradius in Pixeln (Breite der Iso-Ellipse), p 0..1 (~0,8 s)
export function zeichneFrostschlag(ctx, sx, sy, rx, p = 0) {
  const q = Math.max(0, Math.min(1, p)); if (q >= 1) return;
  const c = ctx, e = 1 - (1 - Math.min(1, q / 0.7)) ** 2, r = Math.max(2, rx * e), ry = r * 0.5, al = q < 0.6 ? 1 : 1 - (q - 0.6) / 0.4;
  c.save(); c.translate(sx, sy); c.lineJoin = "round"; c.lineCap = "round";
  c.globalAlpha = al * 0.32; c.fillStyle = "#8fd0ff"; c.beginPath(); c.ellipse(0, 0, r, ry, 0, 0, 7); c.fill();
  c.globalAlpha = al; c.strokeStyle = "rgba(40,110,170,0.8)"; c.lineWidth = 3.4; c.beginPath(); c.ellipse(0, 0, r, ry, 0, 0, 7); c.stroke();
  c.strokeStyle = "#e8f8ff"; c.lineWidth = 1.7; c.beginPath(); c.ellipse(0, 0, r, ry, 0, 0, 7); c.stroke();
  c.strokeStyle = "rgba(190,235,255,0.7)"; c.lineWidth = 0.8; c.beginPath(); c.ellipse(0, 0, r * 0.72, ry * 0.72, 0, 0, 7); c.stroke();
  const n = 22;
  for (let i = 0; i < n; i++) {   // Eiszacken am Wellenrand, wachsen kurz und schmelzen
    const a = i * 6.2832 / n + _rnd(i) * 0.2, x = Math.cos(a) * r, y = Math.sin(a) * ry, h = (4 + _rnd(i + 9) * 6) * Math.sin(Math.min(1, q / 0.5) * 3.14) * (1 - q * 0.4);
    if (h < 0.5) continue;
    c.fillStyle = i % 2 ? "#d4f1ff" : "#9ad6f5"; c.strokeStyle = "rgba(30,90,150,0.8)"; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(x - 1.5, y); c.lineTo(x + (_rnd(i + 3) - 0.5) * 1.6, y - h); c.lineTo(x + 1.5, y); c.closePath(); c.fill(); c.stroke();
  }
  for (let i = 0; i < 16; i++) {   // Splitter fliegen hoch
    const a = _rnd(i + 40) * 6.2832, d = e * r * (0.45 + 0.55 * _rnd(i + 70)), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.5 - q * (10 + _rnd(i) * 14) - 1;
    c.fillStyle = "rgba(235,250,255," + (0.95 * (1 - q)) + ")"; c.beginPath(); c.moveTo(x, y - 1.8); c.lineTo(x + 0.9, y); c.lineTo(x, y + 1.2); c.lineTo(x - 0.9, y); c.closePath(); c.fill();
  }
  c.restore();
}
// Eispanzer: heller Blitz, Ringe schließen sich um den Boss (~1 s). h = Figurenhöhe
export function zeichneEispanzerBlitz(ctx, sx, sy, h, p = 0) {
  const q = Math.max(0, Math.min(1, p)); if (q >= 1) return;
  const c = ctx; c.save(); c.translate(sx, sy); c.lineJoin = "round"; c.lineCap = "round";
  if (q < 0.35) {   // Blitz: weiße Säule + Scheibe
    const b = 1 - q / 0.35;
    c.globalAlpha = b * 0.75; c.fillStyle = "#f4fcff"; c.beginPath(); c.ellipse(0, -h * 0.5, 8 + (1 - b) * 4, h * 0.65, 0, 0, 7); c.fill();
    c.globalAlpha = b * 0.9; c.fillStyle = "#bfe8fb"; c.beginPath(); c.ellipse(0, 0, 17, 6.5, 0, 0, 7); c.fill();
  }
  const sch = Math.min(1, q / 0.6), al = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3;
  for (let k = 0; k < 3; k++) {   // drei Ringe, die sich nach innen und nach oben zuziehen
    const u = Math.max(0, Math.min(1, sch * 1.4 - k * 0.2)), rx = 24 - u * 17 + k * 1.5, y = -u * h * (0.35 + k * 0.28) * 0.9;
    c.globalAlpha = al * (0.4 + 0.6 * u);
    c.strokeStyle = "rgba(40,110,170,0.8)"; c.lineWidth = 2.6; c.beginPath(); c.ellipse(0, y, rx, rx * 0.4, 0, 0, 7); c.stroke();
    c.strokeStyle = "#e8f8ff"; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, y, rx, rx * 0.4, 0, 0, 7); c.stroke();
  }
  c.globalAlpha = al;
  for (let i = 0; i < 10; i++) {   // Eisplättchen schießen heran und setzen sich
    const a = i * 0.628 + 0.2, u = 1 - sch, x = Math.cos(a) * (6 + u * 18), y = -h * (0.15 + (i % 5) * 0.16) + Math.sin(a) * u * 4;
    c.fillStyle = "rgba(200,240,255,0.9)"; c.strokeStyle = "rgba(240,252,255,1)"; c.lineWidth = 0.35;
    c.beginPath(); c.moveTo(x, y - 2.2); c.lineTo(x + 1.2, y); c.lineTo(x, y + 1.6); c.lineTo(x - 1.2, y); c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}
// Eisausbruch aus dem Boden (Beschwörung eines Frostkriechers, ~1,2 s): Risse, Eissplitter, Nebel. seed = pro Punkt anders
export function zeichneEisausbruch(ctx, sx, sy, p = 0, seed = 0) {
  const q = Math.max(0, Math.min(1, p)); if (q >= 1) return;
  const c = ctx, al = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3; c.save(); c.translate(sx, sy); c.lineJoin = "round"; c.lineCap = "round";
  const rg = Math.min(1, q / 0.3);
  c.globalAlpha = al * 0.4; c.fillStyle = "#162434"; c.beginPath(); c.ellipse(0, 0, 8 * rg + 1, 3.6 * rg + 0.5, 0, 0, 7); c.fill();   // dunkles Loch
  c.globalAlpha = al; c.strokeStyle = "#cfeeff"; c.lineWidth = 0.9;
  for (let i = 0; i < 7; i++) {   // Risse im Boden
    const a = i * 0.9 + _rnd(seed + i) * 0.5, L = (6 + _rnd(seed + i + 5) * 8) * rg, m = L * 0.55;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * m + 1.2, Math.sin(a) * m * 0.5 - 0.8); c.lineTo(Math.cos(a + 0.25) * L, Math.sin(a + 0.25) * L * 0.5); c.stroke();
  }
  const hz = Math.min(1, q / 0.4) * (q < 0.75 ? 1 : 1 - (q - 0.75) / 0.25);
  for (let i = 0; i < 7; i++) {   // Eissplitter-Säulen, schießen hoch
    const x = (i - 3) * 1.9 + (_rnd(seed + i + 20) - 0.5) * 1.6, h = (7 + _rnd(seed + i + 30) * 9) * hz, bw = 1.5 + _rnd(seed + i + 50);
    c.fillStyle = i % 2 ? "rgba(205,243,255,0.95)" : "rgba(130,200,240,0.95)"; c.strokeStyle = "rgba(30,90,150,0.85)"; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(x - bw, -0.3); c.lineTo(x - bw * 0.2 + (_rnd(seed + i) - 0.5) * 1.5, -h); c.lineTo(x + bw, -0.3); c.closePath(); c.fill(); c.stroke();
  }
  for (let i = 0; i < 9; i++) {   // fliegende Splitter
    const a = _rnd(seed + i + 80) * 6.2832, d = (q * 12 + 3) * (0.5 + _rnd(seed + i + 90)), x = Math.cos(a) * d, y = -Math.abs(Math.sin(a)) * d * 1.3 - q * 6 + q * q * 12;
    c.fillStyle = "rgba(235,250,255," + (0.95 * (1 - q)) + ")"; c.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
  }
  for (let i = 0; i < 4; i++) {   // Nebel
    const u = Math.min(1, q / 0.8), x = (i - 1.5) * 3.2, y = -2 - u * (5 + i * 1.5), r = 3.5 + u * 3.5;
    c.globalAlpha = al * 0.28 * (1 - u * 0.6); c.fillStyle = "#e6f6ff"; c.beginPath(); c.ellipse(x, y, r * 1.3, r * 0.75, 0, 0, 7); c.fill();
  }
  c.restore();
}

// ------------------------------------------------------------------ Schadenszahl
export function zeichneSchaden(ctx, sx, sy, zahl, p = 0) {
  const q = Math.max(0, Math.min(1, p));
  if (q >= 1) return;
  const c = ctx, k = q < 0.15 ? 1 + (1 - q / 0.15) * 0.5 : 1;
  c.save();
  c.translate(sx, sy - q * 11);
  c.scale(k, k);
  c.globalAlpha = q < 0.55 ? 1 : 1 - (q - 0.55) / 0.45;
  c.textAlign = "center"; c.textBaseline = "middle";
  c.font = "900 7px Nunito, sans-serif";
  c.lineJoin = "round"; c.lineWidth = 2.0; c.strokeStyle = "rgba(24,6,4,0.95)";
  const s = String(zahl);
  c.strokeText(s, 0, 0);
  c.fillStyle = "#ff4a36"; c.fillText(s, 0, 0);
  c.restore();
}

// ------------------------------------------------------------------ Lager-Fahne
// o.seite: "gegner" (rot/schwarz) | "monster" (eisblau/grau); o.t = Zeit in ms (Wehen)
export function zeichneFahne(ctx, sx, sy, o = {}) {
  const c = ctx, t = o.t || 0, mon = o.seite === "monster";
  const F1 = mon ? "#9fd8f0" : "#b8402e", F2 = mon ? "#5f7686" : "#1c1a1e", SP = mon ? "#e4f6ff" : "#c8503c";
  c.save();
  c.translate(sx, sy);
  c.lineCap = "round"; c.lineJoin = "round";
  // Steinsockel
  c.fillStyle = "rgba(0,0,0,0.35)"; c.beginPath(); c.ellipse(0, 0.6, 5, 1.8, 0, 0, 7); c.fill();
  oval(c, -1.8, -0.4, 1.8, 1.2, "#8f8b82"); oval(c, 1.7, -0.3, 1.7, 1.1, "#7a766e"); oval(c, 0, -1.2, 1.6, 1.1, "#9a968c");
  // Stange
  strich(c, () => { c.moveTo(0, -0.8); c.lineTo(0, -22); }, "#6a4a2a", 1.1);
  // Spitze
  if (mon) {
    strich(c, () => { c.moveTo(0, -21); c.quadraticCurveTo(-3.0, -22.0, -3.2, -25.0); c.moveTo(0, -21); c.quadraticCurveTo(3.0, -22.0, 3.2, -25.0); }, "#e4f6ff", 0.8);
  } else {
    poly(c, [[0, -26], [1.3, -21.6], [-1.3, -21.6]], "#c9ced4", 0.5);
  }
  // Wimpel (wehend): Oberkante + Unterkante, hinten wird die Welle stärker
  const N = 5, L = 12, y0 = -21, y1 = -12.5;
  const top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, wv = Math.sin(t / 200 - i * 0.95) * 1.7 * u + Math.sin(t / 330 + i) * 0.4 * u;
    top.push([1 + u * L, y0 + wv]);
    bot.push([1 + u * L * (mon ? 0.9 : 0.78) , y1 + wv + (mon ? (i % 2 ? 1.0 : -0.6) : 0)]);
  }
  // Grundfläche
  c.fillStyle = fc(F1); c.strokeStyle = KONTUR; c.lineWidth = 0.6;
  c.beginPath(); c.moveTo(1, y0);
  for (let i = 1; i <= N; i++) c.lineTo(top[i][0], top[i][1]);
  c.lineTo(top[N][0] - 2.2, (top[N][1] + bot[N][1]) / 2);      // Schwalbenschwanz
  c.lineTo(bot[N][0], bot[N][1]);
  for (let i = N - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
  c.closePath(); c.fill(); c.stroke();
  // Unteres Band in der zweiten Farbe
  c.fillStyle = fc(F2);
  c.beginPath(); c.moveTo(bot[0][0], bot[0][1] - 3.2);
  for (let i = 1; i <= N; i++) c.lineTo(bot[i][0], bot[i][1] - 3.2 + (top[i][1] - y0) * 0.1);
  for (let i = N; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
  c.closePath(); c.fill();
  // Zeichen auf dem Wimpel
  const mx = (top[1][0] + top[2][0]) / 2 + 0.8, my = (top[1][1] + bot[1][1]) / 2 - 1.2;
  c.strokeStyle = fc(mon ? "#2a4a5e" : "#0e0c10"); c.lineWidth = 1.0;
  if (mon) { c.beginPath(); c.moveTo(mx, my - 2.2); c.lineTo(mx + 1.6, my); c.lineTo(mx, my + 2.2); c.lineTo(mx - 1.6, my); c.closePath(); c.stroke(); }
  else { c.beginPath(); c.moveTo(mx - 2.6, my - 1.6); c.lineTo(mx - 0.8, my + 1.0); c.lineTo(mx, my - 0.6); c.lineTo(mx + 0.8, my + 1.0); c.lineTo(mx + 2.6, my - 1.6); c.stroke(); } // Rabenflügel
  punkt(c, 0, -22.6, 0.0, SP);
  c.restore();
}

// ------------------------------------------------------------------ Warnpfeil (Bildschirmkoordinaten!)
// Wird am Bildschirmrand gezeichnet (ohne Welttransformation, Pixel = CSS-Pixel des Canvas).
// (sx, sy) = Mitte des Kreises; o.winkel = Richtung nach außen (Bogenmaß, 0 = rechts, PI/2 = unten);
// o.art "frost" (eisblau, Schneeflocke) | "raben" (rot, gekreuzte Äxte); o.text = kurzer Text; o.t = Zeit in ms (Pulsieren).
export function zeichneWarnpfeil(ctx, sx, sy, o = {}) {
  const c = ctx, t = o.t || 0, frost = o.art !== "raben", ang = o.winkel || 0;
  const R = 19, hell = frost ? "#9fdcf5" : "#ff7a62", mitte = frost ? "#7fb4d4" : "#c8503c";
  const puls = 0.5 + 0.5 * Math.sin(t / 230);
  const k = 1 + 0.05 * puls;
  c.save();
  c.translate(sx, sy);
  c.lineCap = "round"; c.lineJoin = "round";
  // Pfeil nach außen (federt leicht)
  const ca = Math.cos(ang), sa = Math.sin(ang), off = R + 3 + puls * 2.5;
  c.save();
  c.translate(ca * off, sa * off); c.rotate(ang);
  c.beginPath(); c.moveTo(11, 0); c.lineTo(-1, -9); c.lineTo(1.5, 0); c.lineTo(-1, 9); c.closePath();
  c.fillStyle = hell; c.strokeStyle = "rgba(10,8,12,0.9)"; c.lineWidth = 2; c.stroke(); c.fill();
  c.restore();
  // Kreis
  c.scale(k, k);
  c.beginPath(); c.arc(0, 0, R + 2.5, 0, 7); c.fillStyle = "rgba(0,0,0," + (0.18 + puls * 0.18).toFixed(2) + ")"; c.fill();
  c.beginPath(); c.arc(0, 0, R, 0, 7);
  c.fillStyle = "rgba(18,14,20,0.88)"; c.fill();
  c.lineWidth = 2.6; c.strokeStyle = mitte; c.stroke();
  c.lineWidth = 1; c.strokeStyle = "rgba(255,255,255," + (0.25 + puls * 0.3).toFixed(2) + ")"; c.beginPath(); c.arc(0, 0, R - 2.6, 0, 7); c.stroke();
  // Symbol
  if (frost) {
    c.strokeStyle = "#d8f2ff"; c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3, x = Math.cos(a) * 10, y = Math.sin(a) * 10;
      c.moveTo(-x, -y); c.lineTo(x, y);
    }
    c.stroke();
    c.lineWidth = 1.4; c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, bx = Math.cos(a) * 6.4, by = Math.sin(a) * 6.4;
      c.moveTo(bx + Math.cos(a - 0.9) * 3, by + Math.sin(a - 0.9) * 3); c.lineTo(bx, by); c.lineTo(bx + Math.cos(a + 0.9) * 3, by + Math.sin(a + 0.9) * 3);
    }
    c.stroke();
  } else {
    for (const sg of [-1, 1]) {
      c.save(); c.rotate(sg * 0.62);
      c.strokeStyle = "#2a1c12"; c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, 10); c.lineTo(0, -9); c.stroke();
      c.strokeStyle = "#c79a5e"; c.lineWidth = 1.7; c.beginPath(); c.moveTo(0, 10); c.lineTo(0, -9); c.stroke();
      c.beginPath(); c.moveTo(0, -9.5); c.quadraticCurveTo(7.8, -11, 8.4, -2.6); c.lineTo(1.2, -3.8); c.closePath();
      c.fillStyle = "#e8ecef"; c.strokeStyle = "#14121a"; c.lineWidth = 1; c.stroke(); c.fill();
      c.restore();
    }
  }
  c.restore();
  // Text (auf der dem Pfeil abgewandten Seite: unten, außer der Pfeil zeigt nach unten)
  if (o.text) {
    const nachUnten = sa > 0.55, ty = nachUnten ? sy - R - 11 : sy + R + 11;
    c.save();
    c.font = "800 12px Nunito, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.lineJoin = "round"; c.lineWidth = 3.4; c.strokeStyle = "rgba(10,8,12,0.95)";
    c.strokeText(o.text, sx, ty);
    c.fillStyle = frost ? "#d8f2ff" : "#ffd9cf"; c.fillText(o.text, sx, ty);
    c.restore();
  }
}

// ------------------------------------------------------------------ Plündern / Brand (Weltkoordinaten)
// (sx, sy) = Punkt über dem Gebäude (etwa Dachmitte); p 0..1 = Verlauf (Effekt wird zum Ende schwächer).
// Beute-Münzen und Funken steigen auf, dazu Rauchwölkchen. Billig: nur Kreise/Striche, keine Verläufe.
export function zeichnePluendern(ctx, sx, sy, p = 0) {
  const q = Math.max(0, Math.min(1, p)), c = ctx;
  const stark = q < 0.8 ? 1 : 1 - (q - 0.8) / 0.2;
  if (stark <= 0.02) return;
  c.save();
  c.translate(sx, sy);
  c.lineCap = "round";
  // Rauch (grau, wächst und steigt)
  for (let i = 0; i < 4; i++) {
    const ph = (q * 2.2 + i / 4) % 1, x = Math.sin(i * 2.4 + ph * 3) * 3 + ph * 4, y = -ph * 22 - 2;
    c.globalAlpha = 0.55 * (1 - ph) * stark;
    c.fillStyle = i % 2 ? "#4a4642" : "#6b6660";
    c.beginPath(); c.arc(x, y, 2 + ph * 4.2, 0, 7); c.fill();
  }
  // Funken
  for (let i = 0; i < 6; i++) {
    const ph = (q * 3.1 + i * 0.17) % 1, x = Math.sin(i * 1.7) * 7 + Math.sin(ph * 6 + i) * 1.6, y = -ph * 17 + 2;
    c.globalAlpha = (1 - ph) * stark;
    c.fillStyle = i % 2 ? "#ffb347" : "#ff6a2e";
    c.fillRect(x - 0.5, y - 0.5, 1.2, 1.2 + (1 - ph));
  }
  // Beute: Münzen und kleiner Sack steigen auf
  for (let i = 0; i < 3; i++) {
    const ph = (q * 1.6 + i / 3) % 1, x = (i - 1) * 6 + Math.sin(ph * 5 + i) * 1.4, y = -4 - ph * 26;
    c.globalAlpha = Math.min(1, (1 - ph) * 1.6) * stark;
    if (i === 1) {   // Beutesack
      c.fillStyle = "#b08a5a"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
      c.beginPath(); c.moveTo(x - 1, y - 2.4); c.quadraticCurveTo(x - 3.2, y + 1.4, x - 1.6, y + 2.6); c.lineTo(x + 1.6, y + 2.6); c.quadraticCurveTo(x + 3.2, y + 1.4, x + 1, y - 2.4); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = "#5a3f26"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x - 1.2, y - 2.1); c.lineTo(x + 1.2, y - 2.1); c.stroke();
    } else {
      c.fillStyle = GOLD; c.strokeStyle = "rgba(90,60,10,0.85)"; c.lineWidth = 0.5;
      c.beginPath(); c.arc(x, y, 1.9, 0, 7); c.fill(); c.stroke();
      c.fillStyle = "rgba(255,244,190,0.9)"; c.beginPath(); c.arc(x - 0.5, y - 0.5, 0.6, 0, 7); c.fill();
    }
  }
  c.restore();
}
