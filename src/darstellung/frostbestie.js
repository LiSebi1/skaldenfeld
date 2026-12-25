// Frostherz (Boss in Mission 4, Wunsch Sebastian 25.12.2026): geduckte Bestie aus dunklem Eis mit Hörnern, Rückenstacheln und schlagendem Herz.
// EINE Zeichnung für Spielkarte und Filmszene. Körperhöhe = 100 Einheiten, Fußpunkt (0, 0), Blick nach rechts; h = Höhe in Bildpunkten.
// o = { pose: stehen|gehen|angriff|tot, blick, t (ms), getroffen 0..1, gang: { phase, amp }, schlag 0..1 (Hieb im Takt), ring,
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
    const geht = pose === "gehen", amp = o.gang ? o.gang.amp : geht ? 1 : 0, w = (o.gang ? o.gang.phase : t / 1100) * TAU;
    const schlag = pose === "angriff" ? hieb(o.schlag ?? (t % 1500) / 1500) : { a: 0, lean: 0, drop: 0, auf: 0 };
    const atem = Math.sin(t / 750), s1 = Math.sin(w) * amp, s2 = -s1, h1 = Math.max(0, Math.cos(w)) * amp, h2 = Math.max(0, -Math.cos(w)) * amp;
    if (!o.ohneSchatten) { c.fillStyle = `rgba(130,215,255,${0.1 + 0.12 * puls})`; c.beginPath(); c.ellipse(0, 0, 52, 13, 0, 0, TAU); c.fill(); }
    bein(c, -21, s2 * 6, h2 * 5); bein(c, 22, s1 * 6, h1 * 5);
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
    if (schlag.a <= 0.02) arm(c, 40, -66 + (-h2) * 4, -s2 * 0.12 - 0.05, 1 - schlag.drop * 0.012, false, -1);
    arm(c, -40, -66 + (-h1) * 4, schlag.a > 0.02 ? weg : -s1 * 0.12 + 0.05, 1 - (schlag.a > 0.02 ? 0 : schlag.drop * 0.012), true);
    // Schnee auf den Schultern
    for (const s of [1, -1]) { c.save(); c.scale(s, 1); P(c, "M-55,-66 C-55,-80 -44,-88 -31,-86 C-25,-86 -20,-83 -19,-79 C-23,-76 -26,-80 -30,-77 C-33,-71 -37,-77 -41,-73 C-44,-66 -47,-72 -50,-67 C-52,-63 -54,-63 -55,-66 Z", verlauf(c, -40, -88, -38, -66, "#ffffff", "#c9e4f3"), 1.4); c.restore(); }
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
