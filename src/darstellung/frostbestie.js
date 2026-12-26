// Frostherz (Boss in Mission 4, Wunsch Sebastian 25.12.2026): geduckte Bestie aus dunklem Eis mit Hörnern, Rückenstacheln und schlagendem Herz.
// EINE Zeichnung für Spielkarte und Filmszene. Körperhöhe = 100 Einheiten, Fußpunkt (0, 0), Blick nach rechts; h = Höhe in Bildpunkten.
// o = { pose: stehen|gehen|angriff|tot, blick, t (ms), getroffen 0..1, gang: { phase, amp }, schlag 0..1 (Hieb im Takt), ring,
//       lauf: { phase, amp, fx, fy (Schrittweite am Bildschirm), ruecken, breit } = echter Gang (bestiegang.js), ohneArme,
//       puls 0..1, glut 0..1, risse 0..1, blitz 0..1, seed (Zerbrechen in der Filmszene) }

export const BESTIE_HOEHE = 32;            // Karte: gut doppelt so hoch wie ein Krieger (15), der Eisriese hat 60
export const BESTIE_FILM_H = 14;           // Filmszene: Höhe × groesse der Szene (42 bei groesse 3)
export const BESTIE_RING = [19, 5.6];
const K = "#091522", TAU = Math.PI * 2;
const klammer = (v) => Math.max(0, Math.min(1, v));
const weich = (v) => { v = klammer(v); return v * v * (3 - 2 * v); };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const _pfade = new Map();
const pf = (d) => { let p = _pfade.get(d); if (!p) _pfade.set(d, p = new Path2D(d)); return p; };
const _verl = new WeakMap();
function verlauf(c, x0, y0, x1, y1, ...f) {
  let m = _verl.get(c); if (!m) _verl.set(c, m = new Map());
  const s = [x0, y0, x1, y1, ...f].join(); let g = m.get(s);
  if (!g) { g = c.createLinearGradient(x0, y0, x1, y1); f.forEach((q, i) => g.addColorStop(i / (f.length - 1), q)); m.set(s, g); }
  return g;
}
let FL = 0;   // Aufhellen beim Treffer
function P(c, d, f, lw = 1.7) {
  const p = pf(d); c.fillStyle = f; c.fill(p);
  if (FL > 0.02) { c.fillStyle = "rgba(255,255,255," + 0.24 * FL + ")"; c.fill(p); }
  if (lw) { c.strokeStyle = K; c.lineWidth = lw; c.stroke(p); }
}
function schein(c, x, y, r, rgb, a) { for (let i = 4; i >= 1; i--) { c.fillStyle = `rgba(${rgb},${a / 4})`; c.beginPath(); c.arc(x, y, r * i / 4, 0, TAU); c.fill(); } }
function zacke(c, x, y, l, b, w) {   // Eiszacke mit heller und dunkler Seite
  c.save(); c.translate(x, y); c.rotate(w);
  P(c, `M${-b},4 L${-b * 0.55},${-l * 0.55} L0,${-l} L${b * 0.75},${-l * 0.45} L${b},4 Z`, verlauf(c, 0, -l, 0, 4, "#e9f8ff", "#8fcbec", "#3a759f"), 1.5);
  P(c, `M0,${-l} L${b * 0.75},${-l * 0.45} L${b},4 L${b * 0.15},4 Z`, "rgba(16,52,84,.34)", 0);
  c.restore();
}

const RUMPF = "M-33,-20 C-45,-32 -53,-50 -48,-67 C-43,-84 -20,-94 2,-93 C24,-93 43,-84 47,-67 C50,-51 41,-32 31,-20 C18,-12 -20,-12 -33,-20 Z";
const ARM = "M-15,-8 C-20,4 -17,16 -13,26 C-18,34 -21,44 -19,53 L-22,60 L-17,68 L11,68 L17,60 L14,52 C16,42 13,32 11,25 C15,14 15,0 9,-10 C2,-17 -10,-16 -15,-8 Z";
const BEIN = "M-13,-30 L-16,-12 L-17,-1 L-12,2 L11,2 L15,-2 L12,-14 L13,-30 Z";
const KOPF = "M-19,-14 L-12,-23 L8,-24 L18,-16 L22,-4 L18,8 L10,16 L-8,17 L-17,9 L-21,-3 Z";
const HORN = "M-3,3 C-13,-1 -21,-11 -19,-27 C-14,-18 -7,-14 5,-9 Z";
const eis = (c, y0, y1) => verlauf(c, -24, y0, 22, y1, "#5f97bd", "#2f618a", "#1b4163", "#112a44");

function arm(c, x, y, rot, zieh, hell, sp = 1) {   // von der Schulter bis zur Faust, 68 lang
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(sp, zieh);   // sp = -1: rechter Arm gespiegelt (Ellbogenzacke nach außen)
  P(c, ARM, verlauf(c, -20, -16, 16, 68, hell ? "#74aacd" : "#3f7199", hell ? "#34688f" : "#214a6d", hell ? "#1d4567" : "#132f4b"));
  P(c, "M-13,-4 L-4,-11 L1,6 L-10,20 Z M-17,50 L-8,36 L-2,50 L-9,62 Z", "rgba(190,230,250,.26)", 0);
  P(c, "M11,-4 L3,12 L9,24 Z M12,54 L3,46 L4,66 L11,66 Z", "rgba(6,22,40,.3)", 0);
  P(c, "M-14,26 L-23,20 L-18,33 Z", "#a9d9f1", 1.2);   // Zacke am Ellbogen
  c.strokeStyle = K; c.lineWidth = 1.4; c.lineCap = "round"; c.beginPath(); for (const q of [-9, -1, 7]) { c.moveTo(q, 57); c.lineTo(q, 67); } c.stroke();
  for (const q of [-13, -5, 3, 11]) P(c, `M${q - 3},66 L${q},73 L${q + 3},66 Z`, "#dff4ff", 1);   // Krallen
  c.restore();
}
function bein(c, x, dx, hoch) {
  c.save(); c.translate(x + dx, -hoch);
  P(c, BEIN, verlauf(c, 0, -30, 0, 2, "#2c5a80", "#132c46")); P(c, "M-12,-26 L-3,-24 L-7,-8 L-14,-8 Z", "rgba(170,215,240,.2)", 0);
  for (const q of [-9, -1, 7]) P(c, `M${q - 3},1 L${q},6 L${q + 3},1 Z`, "#dff4ff", 1);
  c.restore();
}
const HX = 1, HY = -40;   // Herz in der Brust
function risse(c, menge, puls, seed) {   // leuchtende Adern vom Herz weg; beim Zerbrechen (menge → 1) lang und hell
  const n = 6 + Math.round(menge * 5);
  c.lineCap = c.lineJoin = "round";
  for (let i = 0; i < n; i++) {
    const w = (i / n) * TAU + hash(seed + i * 5) * 0.5 + 0.3, l = (17 + 9 * hash(seed + i * 3)) * (1 + menge * 1.3);
    c.beginPath(); c.moveTo(HX + Math.cos(w) * 9, HY + Math.sin(w) * 10);
    for (let q = 1; q <= 3; q++) c.lineTo(HX + Math.cos(w) * (9 + l * q / 3) + (hash(seed + i * 7 + q) - 0.5) * 7, HY + Math.sin(w) * (10 + l * q / 3) * (Math.sin(w) > 0 ? 0.55 : 0.95) + (hash(seed + i * 11 + q) - 0.5) * 7);
    c.strokeStyle = "rgba(5,14,26,.85)"; c.lineWidth = 3.2 + menge * 2; c.stroke();
    c.strokeStyle = `rgba(150,228,255,${0.5 + 0.5 * puls})`; c.lineWidth = 1.3 + menge * 1.2; c.stroke();
  }
}
function tot(c) {   // Trümmerhaufen: Eisbrocken, ein Horn, erloschenes Herz
  for (const [x, y, g, r] of [[-30, -6, 13, 0.3], [27, -7, 14, 1.1], [-8, -13, 18, 0.7], [12, -9, 15, 2.1], [-44, -3, 7, 0.9], [44, -3, 7, 0.2]]) {
    c.save(); c.translate(x, y); c.rotate(r); const a = g, b = g * 0.7;
    P(c, `M${-a},${b * 0.3} L${-a * 0.5},${-b} L${a * 0.5},${-b * 0.8} L${a},${b * 0.2} L${a * 0.3},${b} L${-a * 0.6},${b * 0.8} Z`, verlauf(c, -15, -12, 15, 12, "#6ea5ca", "#28587f", "#14304c")); c.restore();
  }
  c.save(); c.translate(-20, -16); c.rotate(-0.9); P(c, HORN, "#cfeaf8"); c.restore();
  P(c, "M4,-20 L11,-13 L5,-4 L-2,-12 Z", "#7fa3b8");
}

// Haltung beim Hieb: p 0..1 – beide Fäuste hoch, Schlag auf den Boden, zurück
function hieb(p) {
  if (p < 0.45) { const q = weich(p / 0.45); return { a: q, lean: -0.1 * q, drop: -2 * q, auf: 0 }; }
  if (p < 0.55) { const q = klammer((p - 0.45) / 0.1); return { a: 1 - q * q, lean: -0.1 + 0.2 * q * q, drop: -2 + 8 * q * q, auf: 0 }; }
  const q = weich((p - 0.65) / 0.35); return { a: 0, lean: 0.1 * (1 - q), drop: 6 * (1 - q), auf: klammer((p - 0.55) / 0.35) };
}

// ---------- Gang mit festen Tatzen ----------
// Jede Tatze steht ab ihrem Aufsetzen am Boden fest und wandert erst im Schwung nach vorn. Darum rutscht nichts.
// p = Lage im Schritt 0..1; Ergebnis: v (−1..1 entlang der Laufrichtung) und hoch (0..1)
const STAND = 0.62;
export function tatze(p) {
  p = ((p % 1) + 1) % 1;
  if (p < STAND) return { v: 1 - (2 * p) / STAND, hoch: 0 };
  const q = (p - STAND) / (1 - STAND); return { v: -1 + 2 * weich(q), hoch: Math.sin(Math.PI * q) };
}
export const TATZEN = [[-21, 0, 0], [22, 0, 0.5], [-47, 1, 0.56], [47, 1, 0.06]];   // [x, Arm?, Versatz im Schritt]: links hinten mit rechts vorn
function laufBein(c, x, ox, oy, hoch) {   // Hüfte bleibt am Rumpf, die Tatze geht zum Ziel
  c.save(); c.translate(x, 0); const sy = Math.max(0.45, (30 + oy - hoch) / 30); c.transform(1, 0, ox / 30, sy, ox, oy - hoch); 
  P(c, BEIN, verlauf(c, 0, -30, 0, 2, "#2c5a80", "#132c46")); P(c, "M-12,-26 L-3,-24 L-7,-8 L-14,-8 Z", "rgba(170,215,240,.2)", 0);
  for (const q of [-9, -1, 7]) P(c, `M${q - 3},1 L${q},6 L${q + 3},1 Z`, "#dff4ff", 1);
  c.restore();
}
export function armZu(c, x, y, hx, hy, hell, sp) {   // Arm von der Schulter genau bis zur Tatze (hx, hy)
  const dx = hx - x, dy = hy - y; arm(c, x, y, Math.atan2(-dx, dy), Math.max(0.55, Math.min(1.25, Math.hypot(dx, dy) / 68)), hell, sp);
}
function laeuft(c, o, t, puls) {
  const L = o.lauf, a = L.amp, T = TATZEN.map(([x, vorn, ph]) => { const q = tatze(L.phase + ph); return { x, vorn, ox: q.v * L.fx * a, oy: q.v * L.fy * a, hoch: q.hoch * (vorn ? 13 : 11) * a }; });
  // Körper: schwerer Tritt (sackt beim Aufsetzen ein), Schultern rollen über den stehenden Arm
  const w = L.phase * TAU, fall = -3.5 * a * Math.abs(Math.sin(w)), roll = 0.045 * a * Math.sin(w), seit = 3 * a * Math.sin(w);
  c.save(); c.scale(L.breit ?? 1, 1);
  const rumpf = () => { c.translate(seit, fall - 18); c.rotate(roll); c.translate(0, 18); };
  const schulter = (x) => { const y = -66 + 18, co = Math.cos(roll), si = Math.sin(roll); return [x * co - y * si + seit, x * si + y * co - 18 + fall]; };
  const armTeil = (q) => { const [x, y] = schulter(q.x < 0 ? -40 : 40); armZu(c, x, y, q.x + q.ox, q.oy - q.hoch, q.x < 0, q.x < 0 ? 1 : -1); };
  const beine = () => { for (const q of T) if (!q.vorn) laufBein(c, q.x, q.ox, q.oy, q.hoch); };
  if (L.ruecken) {   // von hinten: Kopf und Arme liegen vor ihm, also hinter dem Rumpf; der Rücken voller Stacheln
    c.save(); rumpf(); c.translate(2, -86);
    for (const s of [1, -1]) { c.save(); c.scale(s, 1); c.translate(-13, -13); P(c, HORN, verlauf(c, -20, -27, 4, 3, "#ffffff", "#b5dbee", "#5f93b5"), 1.6); c.restore(); }
    P(c, KOPF, verlauf(c, -16, -24, 14, 17, "#5b91b5", "#2b5b81", "#17395a"), 1.9); c.restore();
    for (const q of T) if (q.vorn) armTeil(q);
    beine();
    c.save(); rumpf(); P(c, RUMPF, eis(c, -94, -12), 2);
    c.save(); c.clip(pf(RUMPF)); P(c, "M-52,-62 L-28,-92 L-14,-70 L-32,-44 Z M-14,-70 L10,-96 L20,-72 L2,-60 Z", "rgba(180,225,248,.16)", 0);
    P(c, "M50,-70 L22,-72 L30,-40 L46,-36 Z M-40,-30 L-14,-24 L10,-22 L34,-28 L34,-8 L-40,-8 Z M-3,-90 L3,-90 L5,-22 L-5,-22 Z", "rgba(4,16,32,.32)", 0); c.restore();
    if (o.risse) { c.save(); c.clip(pf(RUMPF)); risse(c, o.risse * 0.8, puls, o.seed || 3); c.restore(); }
    for (const [x, y, l, b, ro] of [[-44, -70, 25, 7, -0.95], [44, -70, 25, 7, 0.92], [-29, -76, 34, 8, -0.5], [29, -76, 34, 8, 0.48], [-11, -80, 38, 8, -0.15], [12, -80, 38, 8, 0.15], [-24, -52, 22, 7, -0.4], [24, -52, 22, 7, 0.4], [0, -58, 27, 8, 0], [-12, -34, 15, 6, -0.2], [13, -34, 15, 6, 0.2]]) zacke(c, x, y, l, b, ro);
    schnee(c); c.restore();
  } else {
    beine();
    c.save(); rumpf(); zeichneFrostbestie(c, 0, 0, 100, { ...o, lauf: null, ring: false, ohneSchatten: true, ohneArme: true, ohneBeine: true, pose: "stehen", blick: "rechts" }); c.restore();
    for (const q of T) if (q.vorn) armTeil(q);
  }
  c.restore();
}
function schnee(c) {   // Schnee auf den Schultern
  for (const s of [1, -1]) { c.save(); c.scale(s, 1); P(c, "M-55,-66 C-55,-80 -44,-88 -31,-86 C-25,-86 -20,-83 -19,-79 C-23,-76 -26,-80 -30,-77 C-33,-71 -37,-77 -41,-73 C-44,-66 -47,-72 -50,-67 C-52,-63 -54,-63 -55,-66 Z", verlauf(c, -40, -88, -38, -66, "#ffffff", "#c9e4f3"), 1.4); c.restore(); }
}

// ---------- Loch im Boden (Mission 5) ----------
// auf 0..1: Risse → Loch offen; Mitte (0, 0), Breite 2 × LOCH_X (Körpereinheiten). teil: "grund" (Loch) | "rand" (Brocken davor)
export const LOCH_X = 70, LOCH_Y = 25, LOCH_VERSATZ = 34;   // so weit steht er danach vor der Lochmitte
export function zeichneLoch(ctx, sx, sy, h, auf = 1, teil = "alles", t = 0) {
  const c = ctx, k = h / 100, q = weich((auf - 0.35) / 0.65), rx = LOCH_X * q, ry = LOCH_Y * q; FL = 0;
  c.save(); c.translate(sx, sy); c.scale(k, k); c.lineJoin = c.lineCap = "round";
  if (teil !== "rand") {
    const rl = klammer(auf / 0.5);   // Risse im Boden laufen voraus
    for (let i = 0; i < 11; i++) {
      const w = (i / 11) * TAU + hash(i * 3) * 0.4, l = (24 + 34 * hash(i * 7 + 1)) * rl; let x = Math.cos(w) * rx * 0.9, y = Math.sin(w) * ry * 0.9; c.beginPath(); c.moveTo(x, y);
      for (let j = 1; j <= 3; j++) { x = Math.cos(w) * (rx * 0.9 + (l * j) / 3) + (hash(i * 5 + j) - 0.5) * 12; y = (Math.sin(w) * (rx * 0.9 + (l * j) / 3)) * 0.37 + (hash(i * 9 + j) - 0.5) * 5; c.lineTo(x, y); }
      c.strokeStyle = "rgba(10,18,28,.85)"; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = `rgba(130,215,255,${0.75 * (1 - 0.6 * q)})`; c.lineWidth = 1.2; c.stroke();
    }
    if (q > 0.02) {
      const kante = () => { c.beginPath(); for (let i = 0; i <= 22; i++) { const w = (i / 22) * TAU, z = 1 + (hash((i % 22) * 13) - 0.5) * 0.16; c.lineTo(Math.cos(w) * rx * z, Math.sin(w) * ry * z); } c.closePath(); };
      c.save(); c.scale(1.09, 1.12); kante(); c.fillStyle = "#5d6a76"; c.fill(); c.restore();
      kante(); c.fillStyle = verlauf(c, 0, -LOCH_Y, 0, LOCH_Y, "#33475a", "#0c1722", "#03070c"); c.fill(); c.strokeStyle = K; c.lineWidth = 2; c.stroke();
      c.save(); kante(); c.clip(); c.fillStyle = `rgba(110,205,255,${0.2 + 0.05 * Math.sin(t / 400)})`; c.beginPath(); c.ellipse(0, ry * 0.75, rx * 0.72, ry * 0.6, 0, 0, TAU); c.fill(); c.restore();
    }
  }
  if (teil !== "grund" && q > 0.02) for (let i = 0; i < 17; i++) {   // aufgeworfene Brocken am Rand; hinten kleiner
    const w = (i / 17) * TAU + 0.12, vorn = Math.sin(w) > -0.15; if (teil === "rand" ? !vorn : false) continue;
    const g = (7 + 7 * hash(i * 17)) * (vorn ? 1 : 0.75) * q, x = Math.cos(w) * rx * 1.07, y = Math.sin(w) * ry * 1.14, eisig = i % 4 === 0;
    c.save(); c.translate(x, y); c.rotate((hash(i * 5) - 0.5) * 0.9); c.scale(g / 10, g / 10);
    P(c, "M-10,3 L-7,-7 L2,-10 L9,-4 L10,4 L-2,7 Z", eisig ? "#8cc4e2" : "#7c8791", 1.6); P(c, "M-7,-7 L2,-10 L9,-4 L0,-3 Z", eisig ? "#e4f6ff" : "#aab4bc", 0); c.restore();
  }
  c.restore();
}

// Das Frostherz kriecht aus dem Loch. p 0..1; (sx, sy) = wo es am Ende steht. Ablauf: Risse, Loch, linke Pranke, rechte Pranke,
// zwei Mal hochziehen, dann ein Schritt über den Rand nach vorn.
export function zeichneAuftauchen(ctx, sx, sy, h, p, o = {}) {
  const c = ctx, k = h / 100, t = o.t || 0, ly = sy - LOCH_VERSATZ * k, S = (a, b) => klammer((p - a) / (b - a));
  zeichneLoch(c, sx, ly, h, S(0, 0.26), "grund", t);
  const zug = 0.52 * weich(S(0.46, 0.62)) + 0.48 * weich(S(0.68, 0.84)), tief = 118 * (1 - zug), vor = weich(S(0.86, 1)) * LOCH_VERSATZ;
  const zittern = weich(S(0.46, 0.54)) * (1 - weich(S(0.78, 0.86))) * Math.sin(t / 260) * 0.8;   // schweres, langsames Stemmen (früher schnelles Zittern: „zu wackelig“, 26.12.2026)
  const haende = [[-60, 0.3, 1], [60, 0.38, -1]];
  c.save(); c.translate(sx, ly); c.scale(k, k); c.lineJoin = "round";
  if (p > 0.28) {
    // Rumpf: unter der vorderen Lochkante abgeschnitten, solange er noch drin steckt
    c.save();
    if (p < 0.86) { c.beginPath(); c.moveTo(-190, -260); c.lineTo(190, -260); c.lineTo(190, 0); c.lineTo(LOCH_X, 0); c.ellipse(0, 0, LOCH_X, LOCH_Y, 0, 0, Math.PI); c.lineTo(-190, 0); c.closePath(); c.clip(); }
    const hopp = Math.sin(Math.PI * S(0.86, 1)) * 7;
    if (p >= 0.86) { c.fillStyle = `rgba(8,20,34,${0.4 * S(0.86, 1)})`; c.beginPath(); c.ellipse(0, vor, 58, 15, 0, 0, TAU); c.fill(); }
    zeichneFrostbestie(c, zittern, tief + vor - hopp, 100, { ...o, lauf: null, pose: "stehen", ring: false, ohneSchatten: true, ohneArme: true });
    c.restore();
  }
  zeichneLoch(c, 0, 0, 100, S(0, 0.26), "rand", t);
  for (const [hx, ab, sp] of haende) {
    const g = S(ab, ab + 0.09); if (g <= 0) continue;
    // Pranke stößt mit den Krallen nach oben heraus, kippt über den Rand und krallt sich fest
    const hoch = Math.sin(Math.PI * Math.min(1, g * 1.05)) * 46, seite = Math.sign(hx), los = weich(S(0.86, 1));
    const x = hx * (0.72 + 0.28 * weich(g)) * (1 - los) + seite * 47 * los, y = (LOCH_Y * 0.72 + 30 * (1 - g)) * (1 - los) + vor * los - hoch - Math.sin(Math.PI * los) * 9;
    const kippt = weich(S(ab + 0.05, ab + 0.12)), sx0 = seite * 40 + zittern, sy0 = -66 + tief + vor - Math.sin(Math.PI * S(0.86, 1)) * 7;
    c.save();
    const unten = sy0 > y - 22;
    if (unten && kippt < 0.6) { c.beginPath(); c.moveTo(-190, -300); c.lineTo(190, -300); c.lineTo(190, 4); c.lineTo(LOCH_X, 4); c.ellipse(0, 4, LOCH_X, LOCH_Y, 0, 0, Math.PI); c.lineTo(-190, 4); c.closePath(); c.clip(); }
    if (unten) {   // Schulter steckt noch unten: nur Unterarm und Pranke sind zu sehen
      c.translate(x, y); c.rotate(-seite * (2.9 - 2.05 * kippt)); c.translate(0, -68 * 0.72); arm(c, 0, 0, 0, 0.72, hx < 0, sp);
    } else armZu(c, sx0, sy0, x, y, hx < 0, sp);
    c.restore();
    if (g >= 1 && p < ab + 0.2) staubring(c, hx, LOCH_Y * 0.8, S(ab + 0.09, ab + 0.2), 9);   // Aufschlag
  }
  if (p > 0.3 && p < 0.6) {   // Unterarme verlieren sich im Dunkel des Lochs
    const a = 0.85 * (1 - S(0.48, 0.6)), g = c.createRadialGradient(0, 0, 4, 0, 0, 46); g.addColorStop(0, `rgba(4,9,15,${a})`); g.addColorStop(0.55, `rgba(4,9,15,${a * 0.9})`); g.addColorStop(1, "rgba(4,9,15,0)");
    if (tief > 60) { c.save(); c.scale(1, 0.36); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 46, 0, TAU); c.fill(); c.restore(); }
  }
  if (p > 0.1 && p < 0.42) brocken(c, S(0.1, 0.42));
  if (p > 0.93) staubring(c, 0, vor + 2, S(0.93, 1) * 0.7, 40);
  c.restore();
}
export function staubring(c, x, y, q, weit) {
  if (q <= 0 || q >= 1) return;
  for (let i = 0; i < 9; i++) { const w = (i / 9) * TAU, d = weit * (0.8 + 0.7 * q); c.fillStyle = `rgba(232,243,252,${0.7 * (1 - q)})`; c.beginPath(); c.arc(x + Math.cos(w) * d, y + Math.sin(w) * d * 0.35 - q * 9, (4 + 7 * q) * (0.7 + 0.5 * hash(i)), 0, TAU); c.fill(); }
}
function brocken(c, q) {   // Steine und Eis fliegen aus dem Loch
  for (let i = 0; i < 16; i++) {
    const s = q * 1.25 - hash(i) * 0.25; if (s <= 0 || s >= 1) continue;
    const w = (hash(i * 3) - 0.5) * 2, x = w * 125 * s + w * 20, y = -(95 + 90 * hash(i * 7)) * 4 * s * (1 - s) * 0.9 + 14 * s, g = 0.45 + 0.6 * hash(i * 11);
    c.save(); c.translate(x, y); c.rotate(s * 7 * (w > 0 ? 1 : -1)); c.scale(g, g); P(c, "M-10,3 L-7,-7 L2,-10 L9,-4 L10,4 L-2,7 Z", i % 3 ? "#7c8791" : "#a5d8f0", 1.6); c.restore();
  }
}

export function zeichneFrostbestie(ctx, sx, sy, h, o = {}) {
  const c = ctx, t = o.t || 0, k = h / 100, pose = o.pose || "stehen", seed = o.seed || 3;
  c.save(); c.translate(sx, sy);
  if (!o.ohneSchatten) { c.fillStyle = "rgba(8,20,34,.4)"; c.beginPath(); c.ellipse(0, 0.5, 58 * k, 15 * k, 0, 0, TAU); c.fill(); }   // ohneSchatten: freigestellte Bilder
  if (o.ring && pose !== "tot") { c.strokeStyle = "rgba(226,84,64,.9)"; c.lineWidth = 0.75; c.beginPath(); c.ellipse(0, 0.6, 62 * k, 17.5 * k, 0, 0, TAU); c.stroke(); }
  c.scale(o.blick === "links" ? -k : k, k); c.lineJoin = "round"; FL = klammer(o.getroffen || 0);
  try {
    if (pose === "tot") { c.globalAlpha *= 0.85; tot(c); return; }
    // Herzschlag: doppelter Stoß (bumm-bumm), in der Filmszene vorgegeben
    const tz = (t % 1300) / 1300, puls = o.puls ?? Math.max(Math.exp(-((tz - 0.1) ** 2) / 0.003), 0.7 * Math.exp(-((tz - 0.32) ** 2) / 0.004)), glut = o.glut || 0;
    if (o.lauf && pose !== "angriff" && (o.lauf.amp > 0.01 || o.lauf.ruecken || (o.lauf.breit ?? 1) < 1)) { c.scale(o.blick === "links" ? -1 : 1, 1); laeuft(c, o, t, puls); return; }
    const geht = pose === "gehen", amp = o.gang ? o.gang.amp : geht ? 1 : 0, w = (o.gang ? o.gang.phase : t / 1100) * TAU;
    const schlag = pose === "angriff" ? hieb(o.schlag ?? (t % 1500) / 1500) : { a: 0, lean: 0, drop: 0, auf: 0 };
    const atem = Math.sin(t / 750), s1 = Math.sin(w) * amp, s2 = -s1, h1 = Math.max(0, Math.cos(w)) * amp, h2 = Math.max(0, -Math.cos(w)) * amp;
    if (!o.ohneSchatten) { c.fillStyle = `rgba(130,215,255,${0.1 + 0.12 * puls})`; c.beginPath(); c.ellipse(0, 0, 52, 13, 0, 0, TAU); c.fill(); }
    if (!o.ohneBeine) { bein(c, -21, s2 * 6, h2 * 5); bein(c, 22, s1 * 6, h1 * 5); }
    c.save(); c.translate(0, schlag.drop + Math.abs(s1) * -1.5 + atem * 0.5); c.translate(0, -18); c.rotate(schlag.lean + s1 * 0.025); c.translate(0, 18);
    const br = 1 + 0.008 * atem;
    // Rückenstacheln (hinter dem Rumpf)
    for (const [x, y, l, b, r] of [[-44, -72, 27, 7, -0.95], [-31, -84, 37, 8, -0.55], [-12, -90, 43, 9, -0.2], [12, -90, 42, 9, 0.16], [31, -84, 36, 8, 0.52], [44, -72, 26, 7, 0.92]]) zacke(c, x, y, l, b, r);
    const weg = schlag.a * 2.55;
    if (schlag.a > 0.02) { arm(c, 40, -66, -weg, 1, false, -1); }   // rechter Arm hoch: hinter dem Kopf
    c.save(); c.scale(br, br);
    P(c, RUMPF, eis(c, -94, -12), 2);
    c.save(); c.clip(pf(RUMPF));
    P(c, "M-52,-62 L-28,-92 L-14,-70 L-32,-44 Z M-14,-70 L10,-96 L20,-72 L2,-60 Z", "rgba(180,225,248,.2)", 0);
    P(c, "M50,-70 L22,-72 L30,-40 L46,-36 Z M-40,-30 L-14,-24 L10,-22 L34,-28 L34,-8 L-40,-8 Z", "rgba(4,16,32,.32)", 0);
    c.restore(); c.restore();
    // Herz: offene Brust, Kristall schlägt
    risse(c, o.risse || 0, puls, seed);
    schein(c, HX, HY, 24 + 12 * puls + 14 * glut, "120,215,255", 0.45 + 0.35 * puls);
    P(c, "M-12,-51 L-3,-57 L10,-54 L16,-42 L12,-27 L1,-21 L-10,-26 L-15,-39 Z", "#06182a", 1.6);
    const g = 1 + 0.16 * puls + 0.2 * glut; c.save(); c.translate(HX, HY); c.scale(g, g);
    P(c, "M0,-14 L8.5,-2 L0,14 L-8.5,-2 Z", "#8fe0ff", 1.2); P(c, "M0,-14 L-8.5,-2 L0,1 Z", "#f2fcff", 0); P(c, "M0,14 L8.5,-2 L0,1 Z", "#3ea9dd", 0); c.restore();
    // Arme (Knöchelgang)
    if (!o.ohneArme && schlag.a <= 0.02) arm(c, 40, -66 + (-h2) * 4, -s2 * 0.12 - 0.05, 1 - schlag.drop * 0.012, false, -1);
    if (!o.ohneArme) arm(c, -40, -66 + (-h1) * 4, schlag.a > 0.02 ? weg : -s1 * 0.12 + 0.05, 1 - (schlag.a > 0.02 ? 0 : schlag.drop * 0.012), true);
    schnee(c);
    // Kopf: tief zwischen den Schultern, Hörner, rote Augen, Reißzähne aus Eis
    c.save(); c.translate(7 + s1, -75 + atem * 0.6 - schlag.a * 4); c.rotate(-0.12 * schlag.a);
    for (const s of [1, -1]) { c.save(); c.scale(s, 1); c.translate(-13, -15); P(c, HORN, verlauf(c, -20, -27, 4, 3, "#ffffff", "#b5dbee", "#5f93b5"), 1.6); c.restore(); }
    P(c, KOPF, verlauf(c, -16, -24, 14, 17, "#7db2d2", "#386d95", "#1c4365"), 1.9);
    P(c, "M-12,-23 L8,-24 L4,-13 L-6,-13 Z", "rgba(205,238,252,.34)", 0);
    P(c, "M-17,-8 L-4,-3 L1,-5 L6,-3 L19,-9 L17,2 L6,4 L1,1 L-4,4 L-16,2 Z", "#071421", 0);   // Augenschatten
    const flack = 0.85 + 0.15 * Math.sin(t / 170);
    for (const x of [-9, 11]) { schein(c, x, -1.5, 8, "255,80,50", 0.6 * flack); P(c, `M${x - 5},${x < 0 ? -4 : -1} L${x + 5},${x < 0 ? -1 : -4} L${x + 2},2 L${x - 3},2 Z`, "#ff5a3c", 0); P(c, `M${x - 1.6},-2 L${x + 1.8},-2 L${x},1 Z`, "#ffe3b0", 0); }
    const auf = 3 + 5 * schlag.a;
    P(c, `M-11,7 L13,7 L10,${10 + auf} L-7,${10 + auf} Z`, "#06111e", 1.2);
    P(c, "M-11,7 L-8,14 L-5,7 L-2,11.5 L1,7 L4,11.5 L7,7 L10,14 L13,7 Z", "#f1fbff", 0.9);
    c.restore();
    // Kalter Atem
    const p = (t / 1500) % 1; if (pose !== "angriff" && !o.ohneSchatten) for (let i = 0; i < 3; i++) { const q = (p + i / 3) % 1; c.fillStyle = `rgba(225,243,255,${0.3 * (1 - q)})`; c.beginPath(); c.arc(16 + q * 18, -60 - q * 7, 2.5 + 5 * q, 0, TAU); c.fill(); }
    c.restore();
    if (schlag.auf > 0 && schlag.auf < 1) for (let i = 0; i < 8; i++) {   // Schneestaub am Aufschlag
      const q = schlag.auf, s = i < 4 ? -1 : 1, x = s * (42 + (i % 4) * 7 * (0.4 + q)); c.fillStyle = `rgba(238,247,255,${0.75 * (1 - q)})`; c.beginPath(); c.arc(x, -2 - q * (5 + 4 * (i % 3)), (4 + 6 * q) * (0.7 + 0.2 * (i % 3)), 0, TAU); c.fill();
    }
    if ((o.blitz || 0) > 0) { c.fillStyle = `rgba(235,248,255,${0.85 * o.blitz})`; c.beginPath(); c.arc(0, -52, 115, 0, TAU); c.fill(); }
  } finally { FL = 0; c.restore(); }
}
