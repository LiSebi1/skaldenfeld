// Der Eisriese (Gletscherriese) – EINE Zeichnung für die Spielkarte (Mission 10, Riesengrab) und die Filmszene (Anfang/Ende).
// Alles ist aus Körperteilen gezeichnet (Beine, Rumpf, zwei Arme, Eiskeule, Kopf mit Bart und Kristallen) und wird nur gedreht/verschoben,
// nie als Ganzes gestaucht. Einheit der Zeichnung: Körperhöhe = 100, Fußpunkt (0, 0), nach oben negativ; Blick „rechts“ ist die Grundform,
// „links“ spiegelt. Path2D und Farbverläufe werden pro Zeichenfläche zwischengespeichert (kein ctx.filter, kein shadowBlur, keine neue Canvas je Bild).
// Unter Node (Tests) gibt es kein Path2D und kein document: beides wird erst beim Zeichnen gebraucht, nie beim Import.
//
// Aufruf: zeichneEisriese(c, sx, sy, h, o) mit (sx, sy) = Fußpunkt, h = Körperhöhe in Bildpunkten und
//   o = { pose: stehen|gehen|angriff|tot, blick: "rechts"|"links", t (ms, echte Zeit), getroffen 0..1,
//         gang: { phase, amp }  (Schrittphase in Gängen; fehlt sie, läuft der Schritt nach der Zeit),
//         schlag 0..1 (Angriffstakt: 1 − cd/takt; 1 = der Schlag landet), takt (s),
//         ring (roter Gegner-Ring), wank, knie, augen, risse, glut, blitz, keule: { frei } }   (die letzten für die Filmszene)

export const RIESE_HOEHE = 60;      // Spielkarte: Körperhöhe in Bildpunkten (Kristalle ragen noch ~10 % darüber) – die Halle ist 25–40, ein Krieger 15
export const RIESE_FILM_H = 22;     // Filmszene: Körperhöhe × groesse der Szene (≈ 79 bei groesse 3,6) – wie bisher
export const RIESE_RING = [33, 8.4];   // Boden-Ring (Halbachsen in Bildpunkten) auf der Karte: so breit wie der Körper samt Armen (55 × 14 Einheiten bei Höhe 60)
export const RIESE_SCHLAG_X = 126;  // so weit vor dem Körper (Einheiten) schlägt die Keule auf den Boden (Mitte der aufschlagenden Zacken)
const RUHE_AR = -0.3, RUHE_A = 2.0;   // Ruhe: der Arm leicht nach vorn, die Keule hängt schräg nach vorn unten, Spitze knapp über dem Boden
export const GANG_BEIN = 40;      // Beinlänge Hüfte → Fuß
const SCHRITT_X = 10;               // halbe Schrittlänge der Grundkurve (Einheiten); gezeichnet wird sie mit SCHRITT_FAKTOR gekürzt
const SCHRITT_FAKTOR = 0.525;       // kurze Schritte: jeder Fuß bleibt auf seiner Körperseite (breiter Stand, die Figur ist von vorn gezeichnet)
const FUSS_VERSATZ = 3.75;          // Fuß A (links) geht um −3,75 nach außen verschoben, Fuß B (rechts) um +3,75
const STAND = 0.55;                 // Anteil des Schritts, in dem der Fuß fest am Boden steht
export const GANG_LAENGE = (2 * SCHRITT_X * SCHRITT_FAKTOR) / STAND;   // so weit (Einheiten) kommt der Körper in einem ganzen Gang (zwei Schritte)
const SEK_PRO_GANG = 1.7;           // Zeitgang, wenn keine echte Strecke bekannt ist (Filmszene)

const TAU = Math.PI * 2;
const klammer = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const weich = (v) => { v = klammer(v); return v * v * (3 - 2 * v); };
const lerp = (a, b, q) => a + (b - a) * q;

// Farben „Nachteis“ (Wahl Sebastian 25.12.2026): fast schwarzes Eis, helle Kristalle, leuchtende Risse. k = Umriss, riss = Farbe der Adern (r, g, b)
const F = { eis: ["#5c83a3", "#2b4a68", "#15273c", "#0a1422"], armH: ["#6d95b5", "#2c4c6b", "#101f32"], armD: ["#3b5f7f", "#1c3550", "#0b1726"], beinH: ["#456b8b", "#20394f", "#0c1827"], beinD: ["#2b4a66", "#162a3e", "#091320"],
       kr: ["#1f4668", "#6cc7ee", "#eefcff"], kolben: ["#9fd9f2", "#2f5d80", "#162f48", "#0a1828"], faust: ["#6b93b2", "#2d4d6b", "#172c42", "#0b1726"], daumen: ["#86b0cc", "#355a7a", "#1a324a"], kopf: ["#7ba3bf", "#2f5170", "#101f32"], bart: ["#e9fbff", "#54b4e0"], riss: [70, 215, 255], k: "#02070e" };
const GRUND_RISSE = 0.95;   // so weit sind die leuchtenden Risse auch ohne Wut offen

// ------------------------------------------------------------------ Zwischenspeicher (Path2D, Verläufe)
const _pfade = new Map();
const pf = (d) => { let p = _pfade.get(d); if (!p) _pfade.set(d, p = new Path2D(d)); return p; };
const _verl = new WeakMap();   // Zeichenfläche → Verläufe (Koordinaten gelten im Nutzerraum beim Malen – derselbe Verlauf passt in jeder Lage)
function verlauf(c, schluessel, bau) {
  let m = _verl.get(c); if (!m) _verl.set(c, m = new Map());
  let g = m.get(schluessel); if (!g) m.set(schluessel, g = bau());
  return g;
}
const lin = (c, x0, y0, x1, y1, ...f) => verlauf(c, "l" + x0 + "," + y0 + "," + x1 + "," + y1 + f.join("|"), () => { const g = c.createLinearGradient(x0, y0, x1, y1); f.forEach((q, i) => g.addColorStop(i / (f.length - 1), q)); return g; });
const radG = (c, rgb) => verlauf(c, "r" + rgb, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.35, `rgba(${rgb},.35)`); g.addColorStop(1, `rgba(${rgb},0)`); return g; });

// Aufblitzen bei Treffern: erst rot, dann weiß (wie bei den anderen Figuren)
const BLITZ = 0.24;   // schwach: im Kampf trifft ihn ständig jemand, sein Aussehen soll sichtbar bleiben
let FL = 0, LB = 1, WU = 0;   // WU = Wut 0..1 (o.wut): Risse, Augen und Kristall glühen in Glut
const glutMix = (a, b) => Math.round(a + (b - a) * WU);
function P(c, d, f, lw = 1.3, k = F.k) {
  const p = pf(d);
  if (f) { c.fillStyle = f; c.fill(p); if (FL > 0.02) { c.fillStyle = FL > 0.5 ? "rgba(255,244,236," + BLITZ * Math.min(1, FL * 1.7) + ")" : "rgba(238,62,52," + BLITZ * Math.min(1, FL * 1.7) + ")"; c.fill(p); } }
  if (lw) { c.lineJoin = c.lineCap = "round"; c.strokeStyle = k; c.lineWidth = lw * LB; c.stroke(p); }
}
function innen(c, d, fn) { c.save(); c.clip(pf(d)); fn(); c.restore(); }
// weicher Schein (radialer Verlauf, einmal gebaut, Stärke über globalAlpha)
function schein(c, x, y, r, rgb, a) {
  c.save(); c.globalAlpha *= klammer(a); c.translate(x, y); c.scale(r, r); c.fillStyle = radG(c, rgb); c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore();
}
// Eiskristall: Fuß (x,y), Länge l, Breite b, Winkel w – helle und dunkle Facette
function kristall(c, x, y, l, b, w) {
  c.save(); c.translate(x, y); c.rotate(w);
  const d1 = `M${-b / 2},2 L${-b * 0.55},${-l * 0.72} L0,${-l} L${b * 0.5},${-l * 0.62} L${b / 2},2 Z`;
  const p = pf(d1);
  c.fillStyle = lin(c, 0, 0, 0, -l, ...F.kr); c.fill(p);
  c.fillStyle = "rgba(28,84,128,.42)"; c.fill(pf(`M${b * 0.1},2 L${b * 0.08},${-l * 0.66} L0,${-l} L${b * 0.5},${-l * 0.62} L${b / 2},2 Z`));
  if (FL > 0.02) { c.fillStyle = FL > 0.5 ? "rgba(255,244,236," + BLITZ * Math.min(1, FL * 1.7) + ")" : "rgba(238,62,52," + BLITZ * Math.min(1, FL * 1.7) + ")"; c.fill(p); }
  c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 0.6; c.stroke(pf(`M${-b * 0.28},${-l * 0.12} L${-b * 0.3},${-l * 0.66}`));
  c.strokeStyle = F.k; c.lineWidth = 1.1 * LB; c.lineJoin = "round"; c.stroke(p); c.restore();
}

// ------------------------------------------------------------------ Körperformen (aus der freigegebenen Vorlage)
const BEIN = "M-24,-40 C-28,-28 -27,-17 -30,-6 C-31,-1 -28,1 -23,1 L-8,1 C-3,1 -3,-3 -4,-7 C-6,-18 -3,-28 -2,-38 Z";
const ARM = "M-27,-78 C-41,-80 -49,-69 -47,-57 C-46,-50 -50,-45 -53,-34 C-55,-26 -56,-20 -52,-15 C-47,-9 -37,-10 -34,-17 C-32,-23 -35,-28 -33,-36 C-31,-45 -26,-52 -24,-60 Z";
const RUMPF = "M-18,-34 C-22,-46 -36,-56 -35,-69 C-34,-81 -17,-86 0,-86 C17,-86 34,-81 35,-69 C36,-56 22,-46 18,-34 C9,-28 -9,-28 -18,-34 Z";
const KOPF = "M-12,-99 L-6,-105 L7,-105 L13,-99 L14,-88 L10,-78 L5,-73 L-5,-73 L-10,-78 L-14,-88 Z";
const SCHULTER = "M-52,-60 L-51,-74 L-42,-85 L-27,-88 L-14,-80 L-19,-72 L-30,-70 L-37,-61 Z";
const eis = (c, y0, y1) => lin(c, -34, y0, 30, y1, ...F.eis);

// Bein als EINE geschlossene, weiche Form: die Punkte der freigegebenen Säule (BEIN) werden an Hüfte–Knie–Knöchel „gehäutet“ (Skinning):
// oben bleibt alles, unter dem Knie dreht sich die Form um das Knie, am Fuß dreht sie sich wieder zurück (flache Sohle). Dazwischen wird weich überblendet.
// Ohne Beugung (Drehwinkel 0) ergibt das genau die Säule der Vorlage. Das Bein steht „von Haus aus“ mit Hüfte (−13, −39), Knie (−13, −20), Knöchel (−17, −3).
const BEIN_OPS = (() => { const o = []; BEIN.replace(/([MCLZ])([^MCLZ]*)/g, (_, k, z) => { const n = (z.match(/-?\d*\.?\d+/g) || []).map(Number), pt = []; for (let i = 0; i + 1 < n.length; i += 2) pt.push([n[i], n[i + 1]]); o.push([k, pt]); }); return o; })();
const BEIN_FACETTEN = [["M-30,-14 L-18,-22 L-3,-13 L-4,3 L-31,3 Z", "rgba(20,62,98,.28)"], ["M-25,-36 L-19,-34 L-22,-18 L-27,-15 Z", "rgba(255,255,255,.38)"]].map(([d, f]) => ({ f, pts: (d.match(/-?\d*\.?\d+/g) || []).map(Number).reduce((a, v, i, r) => (i % 2 ? a : [...a, [v, r[i + 1]]]), []) }));
function haeute(x, y, K) {
  const w1 = weich((y + 27) / 14), w2 = weich((y + 11) / 7);
  const dx = x + 13, dy = y + 20, lx = -13 + dx * K.c1 - dy * K.s1, ly = -20 + dx * K.s1 + dy * K.c1;
  const ex = lx - K.ax, ey = ly - K.ay, fx = K.ax + ex * K.c2 - ey * K.s2, fy = K.ay + ex * K.s2 + ey * K.c2;
  const mx = lx + (fx - lx) * w2, my = ly + (fy - ly) * w2;
  return [x + (mx - x) * w1, y + (my - y) * w1];
}
function beinWeg(c, K) {
  c.beginPath();
  for (const [k, pt] of BEIN_OPS) {
    const q = pt.map(([x, y]) => haeute(x, y, K));
    if (k === "M") c.moveTo(q[0][0], q[0][1]); else if (k === "L") c.lineTo(q[0][0], q[0][1]); else if (k === "C") c.bezierCurveTo(q[0][0], q[0][1], q[1][0], q[1][1], q[2][0], q[2][1]); else c.closePath();
  }
}
// dth = Drehung des Unterschenkels gegen den Oberschenkel (in der Bildebene des Beins), flach = Drehung, die die Sohle waagerecht hält
function beinForm(c, s, dth, flach, risse, puls) {
  const c1 = Math.cos(dth), s1 = Math.sin(dth), ax0 = -17 + 13, ay0 = -3 + 20, ax = -13 + ax0 * c1 - ay0 * s1, ay = -20 + ax0 * s1 + ay0 * c1;
  const K = { c1, s1, c2: Math.cos(flach), s2: Math.sin(flach), ax, ay };
  beinWeg(c, K); c.fillStyle = lin(c, -30, -40, -2, 0, ...(s > 0 ? F.beinH : F.beinD)); c.fill();
  if (FL > 0.02) { c.fillStyle = FL > 0.5 ? "rgba(255,244,236," + BLITZ * Math.min(1, FL * 1.7) + ")" : "rgba(238,62,52," + BLITZ * Math.min(1, FL * 1.7) + ")"; c.fill(); }
  c.save(); beinWeg(c, K); c.clip();
  for (const ft of BEIN_FACETTEN) { c.beginPath(); ft.pts.forEach(([x, y], i) => { const q = haeute(x, y, K); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); c.fillStyle = ft.f; c.fill(); }
  if (risse > 0) riss(c, RISS_BEIN[s > 0 ? 0 : 1].map(([x, y]) => haeute(x, y, K)), risse, 1, puls);
  c.restore();
  beinWeg(c, K); c.lineJoin = c.lineCap = "round"; c.strokeStyle = F.k; c.lineWidth = 1.5 * LB; c.stroke();
}
function bein(c, s, hx, hy, fx, fy, risse, puls) {
  // zwei Knochen (Oberschenkel 19, Unterschenkel 21): Knie nach vorn (+x), der Fuß bleibt dort, wo er hingehört
  const T = 19, S = 21;
  let dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy); const mx = T + S - 1e-4; if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
  const a = (T * T - S * S + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, T * T - a * a)); let nx = -dy / d, ny = dx / d; if (nx < 0) { nx = -nx; ny = -ny; }
  const kx = hx + dx * a / d + nx * hh, ky = hy + dy * a / d + ny * hh;
  const th1 = Math.atan2(-(kx - hx), ky - hy), th2 = Math.atan2(-(hx + dx - kx), hy + dy - ky);
  c.save(); c.translate(hx, hy); c.rotate(th1); c.scale(s, 1); c.translate(13, 39);
  beinForm(c, s, s * (th2 - th1), -s * th2, risse, puls);
  c.restore();
}

// ------------------------------------------------------------------ Eiskeule (Entwurf „Eiskeule“; Koordinaten: Griff bei (0, 0), die Keule zeigt nach oben)
// Griff −12 … 13 (umwickelt, Knauf unten), darüber der grobe Kolben. Die Hand greift im Koordinatensystem der Keule zu: so sitzt die Faust in jeder Haltung fest um den Griff.
const KOLBEN = "M-4.8,-12 L-8,-23 L-11.5,-35 L-10,-48 L-3,-56 L6.5,-55 L12,-46 L11.5,-33 L7.5,-21 L5,-12 Z";
const GRIFF = "M-3.1,14 L3.1,14 L3.4,-14 L-3.4,-14 Z", KNAUF = "M-5,14.5 L-3.4,11.4 L3.4,11.4 L5,14.5 L3,19 L-3,19 Z", BUND = "M-6.4,-11 L-5.6,-14.6 L5.8,-14.6 L6.6,-11 L5,-9.4 L-4.9,-9.4 Z";
const FAUST = "M-12,-9 L-8.5,-13 L6,-13.5 L12,-10 L13.5,1 L12,10 L7,13.5 L-7,13 L-12.5,8.5 L-13.5,-1 Z", DAUMEN = "M1.5,-10.5 L9,-12 L13,-6.5 L11.5,2 L6,4.5 L3,-1 Z";
const GROB = 1.28;   // Hand und Griff kräftig genug für den massigen Arm
function faust(c) {   // kantige Eisfaust aus einem Stück, geschlossen VOR dem Griff; Fingerfugen wie an der linken Hand
  P(c, FAUST, lin(c, -13, -13, 13, 13, ...F.faust), 1.3);
  innen(c, FAUST, () => { P(c, "M-14,-9 L-8,-14 L7,-14 L3,-7 L-9,-5 Z", "rgba(255,255,255,.5)", 0); P(c, "M3,-7 L7,-14 L15,-9 L14,12 L6,14 L5,2 Z", "rgba(24,78,120,.26)", 0); });
  c.strokeStyle = "rgba(20,40,62,.85)"; c.lineWidth = 1.2; c.lineCap = "round"; c.stroke(pf("M-13,-3.8 L1.5,-4.6 M-13.2,2.4 L2.4,1.8 M-11.5,8 L1.8,7.6"));
  P(c, DAUMEN, lin(c, 2, -12, 12, 4, ...F.daumen), 1.2); P(c, "M1.5,-10.5 L9,-12 L7,-6 L3,-1 Z", "rgba(255,255,255,.45)", 0);
}
function keuleForm(c) {   // grobe Keule aus demselben Eis: umwickelter Griff mit Knauf, Kolben nach vorn breiter, mit Zacken
  c.save(); c.scale(GROB, GROB);
  P(c, GRIFF, lin(c, -3.4, 0, 3.4, 0, "#4f86ad", "#2b587f", "#1d4163"), 1.2);
  c.strokeStyle = "rgba(190,228,246,.55)"; c.lineWidth = 0.8; c.stroke(pf("M-3.1,11 L3.2,8.6 M-3.2,-8 L3.3,-10.4"));
  P(c, KNAUF, lin(c, -5, 12, 5, 19, "#e2f6ff", "#86bfde", "#3d779f"), 1.1);
  c.restore(); c.save(); c.translate(0, -3);
  kristall(c, -7.5, -36, 13, 6.5, -1.0); kristall(c, 8.5, -32, 14, 7, 0.95); kristall(c, -3, -51, 13, 7, -0.35); kristall(c, 6.5, -50, 12, 6.5, 0.5);
  P(c, KOLBEN, lin(c, -11, -56, 11, -14, ...F.kolben));
  innen(c, KOLBEN, () => { P(c, "M-11.5,-35 L-1,-39 L-3,-56 L-10.5,-48 Z", "rgba(255,255,255,.55)", 0); P(c, "M-1,-39 L11.5,-33 L7.5,-21 L5,-12 L0,-12 Z", "rgba(24,78,120,.35)", 0); P(c, "M-10,-48 L-3,-56 L6.5,-55 L-1,-39 Z", "rgba(255,255,255,.3)", 0); });
  c.strokeStyle = "rgba(255,255,255,.65)"; c.lineWidth = 0.7; c.stroke(pf("M-11.5,-35 L-1,-39 L6.5,-55 M-1,-39 L0,-13 M-1,-39 L11.5,-33"));
  ader(c, "M0,-15 L-3,-24 L3,-32 L-4,-41 L1,-52 M3,-32 L9,-37 M-3,-24 L-7,-28");
  P(c, BUND, lin(c, -6, -14, 6, -10, "#e2f6ff", "#86bfde", "#3d779f"), 1.1);
  c.restore();
}
function ader(c, d) {   // leuchtende Ader (in der Wut glutrot)
  const [r0, g0, b0] = F.riss, q = (a) => "rgba(" + glutMix(r0, 255) + "," + glutMix(g0, 110) + "," + glutMix(b0, 35) + "," + a + ")", w = 0.97;
  c.lineCap = c.lineJoin = "round"; c.strokeStyle = q(0.28 * w); c.lineWidth = 4.6; c.stroke(pf(d)); c.strokeStyle = q(w); c.lineWidth = 1.5; c.stroke(pf(d)); c.strokeStyle = "rgba(255,255,255," + 0.75 * w + ")"; c.lineWidth = 0.5; c.stroke(pf(d));
}
const zacken = (c, l) => { for (const [x, y, len, b, w] of l) kristall(c, x, y, len, b, w); };
function armForm(c, hell) {
  P(c, ARM, hell ? lin(c, -52, -78, -28, -12, ...F.armH) : lin(c, -52, -78, -28, -12, ...F.armD));
  innen(c, ARM, () => { P(c, "M-47,-56 L-36,-50 L-25,-58 L-30,-38 L-44,-34 L-54,-40 Z", "rgba(24,70,108,.22)", 0); P(c, "M-44,-72 L-37,-76 L-39,-60 L-45,-58 Z", "rgba(255,255,255,.5)", 0); P(c, "M-51,-32 L-46,-34 L-47,-20 L-52,-20 Z", "rgba(255,255,255,.35)", 0); });
  ader(c, "M-40,-70 L-44,-60 L-39,-52 L-46,-42 L-42,-34 M-39,-52 L-32,-47");
  c.strokeStyle = "rgba(6,20,34,.8)"; c.lineWidth = 0.9; c.stroke(pf("M-46,-12 C-47,-16 -46,-19 -45,-21 M-40.5,-11.5 C-41.5,-15 -41,-18 -40,-20"));
}
// der Keulenarm hängt an der rechten Schulter (34, −72): ar = Drehung des Arms (Uhrzeigersinn, vorwärts = negativ), hm = Drehung der Keule um die Hand
function keulenArm(c, ar, hm, frei) {
  c.save(); c.translate(34, -72); c.rotate(ar); c.scale(-1, 1); c.translate(34, 72);
  armForm(c, false);   // Handfläche hinten, davor der Griff, davor die Faust
  if (!frei) { c.save(); c.translate(-43, -18); c.rotate(-hm); keuleForm(c); faust(c); c.restore(); }
  c.restore();
}
// die Keule für sich (Filmszene: fällt aus der Hand, schlägt auf, bleibt liegen): Mitte der Keule im Ursprung, h = Körperhöhe, rot = Drehung (0 = Spitze nach oben)
export function zeichneRiesenkeule(ctx, sx, sy, h, rot) {
  const c = ctx, k = h / 100; c.save(); c.translate(sx, sy); c.rotate(rot); c.scale(k, k); LB = Math.max(1, 1.1 / k / 1.3); c.translate(0, 24); keuleForm(c); LB = 1; c.restore();
}
// tiefster Punkt der Keule über dem Boden (Einheiten, y nach unten; 0 = Boden) bei Armdrehung ar, Keulenachse A (Uhrzeigersinn ab „oben“), Rumpfneigung lean und Rumpfversatz ty:
// so bleibt die Keule im Stehen und Gehen über dem Boden (nie im Boden, nie im Bein)
const KEULE_PKT = [[-6.4, 19], [6.4, 19], [-4, 24.3], [4, 24.3], [-8, -26], [-11.5, -38], [-10, -51], [-3, -59], [6.5, -58], [12, -49], [11.5, -36], [7.5, -24], [-7.5, -66.2], [12.3, -63.5], [-18.5, -46], [19.9, -43.2]];
function keuleTiefe(ar, A, lean, ty) {
  const hm = A - ar, ch = Math.cos(hm), sh = Math.sin(hm), ca = Math.cos(ar), sa = Math.sin(ar), cl = Math.cos(lean), sl = Math.sin(lean);
  let tief = -1e9;
  for (const [x, y] of KEULE_PKT) {
    const qx = -x, qy = y, px = qx * ch - qy * sh + 9, py = qx * sh + qy * ch + 54, rx = px * ca - py * sa + 34, ry = px * sa + py * ca - 72, ux = rx, uy = ry + 34;
    const y2 = ux * sl + uy * cl - 34 + ty; if (y2 > tief) tief = y2;
  }
  return tief;
}
const KEULE_ABSTAND = 5;   // so weit (Einheiten) darf die Spitze unter der Fußlinie liegen: die Karte ist schräg von oben gesehen, das ist der Boden knapp VOR ihm
function keuleHoch(ar, A, lean, ty) {   // Achse A so weit anheben (kleiner), dass die Spitze nicht im Boden steckt
  if (keuleTiefe(ar, A, lean, ty) <= KEULE_ABSTAND) return A;
  let lo = A - 1.2, hi = A;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (keuleTiefe(ar, m, lean, ty) > KEULE_ABSTAND) hi = m; else lo = m; }
  return lo;
}

// ------------------------------------------------------------------ Risse (Filmszene): gezackte, leuchtende Linien in Körperteil-Koordinaten
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const zick = (x0, y0, x1, y1, n, seed, amp) => { const a = [[x0, y0]]; for (let i = 1; i < n; i++) { const f = i / n; a.push([x0 + (x1 - x0) * f + (hash(seed + i * 3.1) - 0.5) * amp, y0 + (y1 - y0) * f + (hash(seed + i * 5.3 + 1) - 0.5) * amp]); } a.push([x1, y1]); return a; };
const RISS_TORSO = [
  zick(0, -50, -24, -74, 5, 1, 7), zick(0, -52, 25, -72, 5, 2, 7), zick(0, -46, 3, -34, 3, 3, 4), zick(-5, -66, -3, -83, 3, 4, 4),
  zick(31, -70, 33, -52, 4, 5, 5), zick(-31, -70, -30, -52, 4, 6, 5), zick(2, -66, 8, -80, 3, 7, 4),
];
const RISS_BEIN = [zick(-14, -38, -17, -4, 4, 20, 5), zick(-14, -38, -17, -4, 4, 21, 5)];
// r = Fortschritt 0..1, U = Maßstab (Einheit der Punkte)
function riss(c, pts, p, U, puls) {
  if (p <= 0) return;
  const n = Math.max(1, Math.floor(p * (pts.length - 1))), teil = p * (pts.length - 1) - n + 1, ls = [pts[0]];
  for (let i = 1; i <= n; i++) ls.push(pts[i]);
  if (n < pts.length - 1 && teil > 0) { const a = pts[n], b = pts[n + 1]; ls.push([a[0] + (b[0] - a[0]) * teil, a[1] + (b[1] - a[1]) * teil]); }
  const weg = () => { c.beginPath(); ls.forEach((q, i) => (i ? c.lineTo(q[0] * U, q[1] * U) : c.moveTo(q[0] * U, q[1] * U))); };
  c.lineCap = "round"; c.lineJoin = "round";
  // in Wut (WU): die Risse glühen in Glut (orange), breiter und heller
  weg(); c.strokeStyle = "rgba(" + glutMix(F.riss[0], 255) + "," + glutMix(F.riss[1], 105) + "," + glutMix(F.riss[2], 35) + "," + (0.3 + 0.12 * puls + 0.2 * WU) + ")"; c.lineWidth = 4.2 + 1.8 * WU; c.stroke();
  weg(); c.strokeStyle = "rgba(10,24,36,0.9)"; c.lineWidth = 2.2; c.stroke();
  weg(); c.strokeStyle = "rgba(" + glutMix(F.riss[0], 255) + "," + glutMix(F.riss[1], 160) + "," + glutMix(255, 60) + ",0.95)"; c.lineWidth = 1.3; c.stroke();
  weg(); c.strokeStyle = "rgba(" + glutMix(245, 255) + "," + glutMix(254, 235) + "," + glutMix(255, 190) + "," + (0.75 + 0.25 * puls) + ")"; c.lineWidth = 0.6; c.stroke();
}

// ------------------------------------------------------------------ Gang und Haltung
// Fuß im Schritt u (0..1): bis STAND fest am Boden (rückwärts, gleichmäßig = rutschfrei), danach nach vorn geschwungen und angehoben
export function fussBei(u) {
  u = u - Math.floor(u);
  if (u < STAND) return { x: SCHRITT_X * (1 - (2 * u) / STAND), hoch: 0 };
  const v = (u - STAND) / (1 - STAND);
  return { x: -SCHRITT_X + 2 * SCHRITT_X * weich(v), hoch: 14 * Math.sin(Math.PI * v) };
}
const easeIn = (v) => v * v * v, easeOut = (v) => 1 - (1 - v) * (1 - v) * (1 - v), easeIO = (v) => weich(v);
// Schlagfolge nach dem Angriffstakt p = 1 − cd/takt (1 = der Hieb landet, danach beginnt p wieder bei 0)
const R_ = { ar: RUHE_AR, A: RUHE_A, lean: 0, drop: 0, fl: 0 };
const W_ = { ar: -2.7, A: -0.75, lean: -0.12, drop: -1, fl: -0.5 };    // über Kopf nach vorn oben ausgeholt; der linke Arm geht zum Ausbalancieren nach außen
const I_ = { ar: -1.3, A: 2.05, lean: 0.25, drop: 5, fl: -0.45 };       // Arm und Keule in einer Linie schräg nach vorn unten, Aufschlag knapp vor ihm (alle Winkel laufen auf dem kürzesten Weg)
export function schlagHaltung(p) {
  p = klammer(p);
  let a, b, q;
  if (p < 0.10) { a = I_; b = I_; q = 0; }
  else if (p < 0.40) { a = I_; b = R_; q = easeIO((p - 0.10) / 0.30); }       // zurück in die Ruhe
  else if (p < 0.76) { a = R_; b = R_; q = 0; }
  else if (p < 0.935) { a = R_; b = W_; q = easeOut((p - 0.76) / 0.175); }    // ausholen
  else { a = W_; b = I_; q = easeIn((p - 0.935) / 0.065); }                   // zuschlagen
  return { ar: lerp(a.ar, b.ar, q), A: lerp(a.A, b.A, q), lean: lerp(a.lean, b.lean, q), drop: lerp(a.drop, b.drop, q), fl: lerp(a.fl, b.fl, q) };
}
function haltung(o) {
  const t = o.t || 0, pose = o.pose || "stehen", atem = Math.sin(t / 900), knie = o.knie || 0;
  const H = { atem, ar: RUHE_AR - atem * 0.02, A: RUHE_A, lean: 0.05, drop: 0, dip: 0, sway: 0, roll: 0, fl: atem * 0.02, kx: 3.2, ky: 0, fuss: [{ x: 0, hoch: 0 }, { x: 0, hoch: 0 }], atmen: 0.7 * atem, amp: 0, hart: false };
  let amp = 0, phase = 0;
  if (o.gang) { phase = o.gang.phase; amp = klammer(o.gang.amp); }
  else if (pose === "gehen") { phase = t / 1000 / SEK_PRO_GANG; amp = 1; }
  if (pose === "angriff" && o.schlag != null) {
    const m = schlagHaltung(o.schlag); amp = 0;
    H.ar = m.ar; H.A = m.A; H.hart = true; H.lean = m.lean; H.drop = m.drop; H.fl = m.fl; H.atmen = 0;
    H.kx = 3.2 + 2 * klammer(m.lean * 4, -1, 1); H.ky = m.lean * 6;
  } else if (amp > 0.001) {
    const uA = phase, uB = phase + 0.5, fA = fussBei(uA), fB = fussBei(uB);
    H.fuss = [{ x: (fA.x * SCHRITT_FAKTOR - FUSS_VERSATZ) * amp, hoch: fA.hoch * amp }, { x: (fB.x * SCHRITT_FAKTOR + FUSS_VERSATZ) * amp, hoch: fB.hoch * amp }];
    const cs = Math.cos(TAU * (phase - STAND / 2));
    H.sway = -2.4 * amp * cs; H.roll = 0.022 * amp * cs; H.lean = 0.05 + 0.035 * amp;
    H.fl = -0.32 * (fA.x / SCHRITT_X) * amp + atem * 0.01;                      // linker Arm schwingt gegen das linke Bein
    H.ar = RUHE_AR + 0.12 * (fB.x / SCHRITT_X) * amp;                           // Keulenarm: kleiner, gegen sein Bein
    H.A = RUHE_A + 0.2 * Math.sin(TAU * (phase - 0.18)) * amp;                  // schwere Keule schwingt verzögert mit (stetig aus der Ruhe, ohne Sprung)
    H.atmen = 0.3 * atem;
    const dip = (u) => { u = u - Math.floor(u); return u < 0.12 ? 1.5 * Math.pow(1 - u / 0.12, 2) : 0; };
    H.dip = (dip(uA) + dip(uB)) * amp;                                          // Körper senkt sich beim Auftritt
    H.ky = -0.5 * Math.abs(Math.sin(TAU * phase)) * amp;
  }
  H.amp = amp;
  // Hüfte: so tief, dass die Standbeine gestreckt am Boden stehen (Kniebeuge im Gehen ohne Rutschen)
  let xm = 0; for (const f of H.fuss) if (f.hoch < 0.5) xm = Math.max(xm, Math.abs(f.x));
  H.bob = 40 - Math.sqrt(GANG_BEIN * GANG_BEIN - xm * xm) + H.dip + H.drop;
  // Knien (Filmszene): die Hüften sinken, die Füße bleiben stehen; links stärker
  H.hueft = [{ x: -13 - knie * 3, y: -39 + H.bob + knie * 24 }, { x: 13, y: -39 + H.bob + knie * 9.4 }];
  H.knie = knie; H.torso = H.bob + knie * 16.7 + H.atmen;
  const neig = knie > 0 ? Math.atan2(H.hueft[1].y - H.hueft[0].y, H.hueft[1].x - H.hueft[0].x) * 0.85 : 0;
  H.neig = neig; H.leanGes = H.lean + H.roll + neig - knie * 0.05;
  H.hm = (H.hart ? H.A : keuleHoch(H.ar, H.A, H.leanGes, H.torso)) - H.ar;   // im Stehen/Gehen/Knien nie im Boden
  return H;
}

// nur für Tests: tiefster Punkt der Keule (Einheiten, y nach unten, 0 = Boden) in der Haltung o
export function keuleTiefsterPunkt(o) { const H = haltung(o); return keuleTiefe(H.ar, H.ar + H.hm, H.leanGes, H.torso); }

// Kopf: Hörner, Krone aus Kristallen, glühende Augen, offenes Maul und Bart aus Eiszapfen. aug = Leuchten der Augen 0..1 (0 = erloschen), vx = Blickrichtung
function kopf(c, t, aug, vx) {
  const glut = WU > 0.5 ? "255,120,40" : F.riss.join(), an = (0.85 + 0.15 * Math.sin(t / 300)) * klammer(aug);
  for (const q of [1, -1]) { c.save(); c.scale(q, 1); P(c, "M9,-99 C19,-101 26,-109 25,-124 C19,-115 13,-111 4,-107 Z", lin(c, 8, -98, 24, -124, "#2f5d80", "#8fd3f0", "#ffffff"), 1.3); c.restore(); }
  zacken(c, [[-4, -102, 14, 5, -0.2], [4, -102, 14, 5, 0.2], [0, -103, 18, 5, 0]]);
  P(c, KOPF, lin(c, -10, -104, 10, -76, ...F.kopf), 1.4); P(c, "M-11,-99 L-6,-104 L6,-104 L3,-97 L-5,-96 Z", "rgba(255,255,255,.35)", 0);
  P(c, "M-14,-96 L-3,-90 L0,-92 L3,-90 L14,-96 L13,-85 L4,-83 L0,-86 L-4,-83 L-13,-85 Z", "#03101c", 0);
  for (const q of [-1, 1]) {
    if (an > 0.01) schein(c, q * 6.5 + vx, -88.5, 10 + 3 * WU, glut, 0.95 * an);
    c.save(); c.translate(vx, 0); c.globalAlpha *= klammer(0.25 + 0.75 * aug); P(c, q < 0 ? "M-11,-92 L-2.5,-87.5 L-4,-85.8 L-9.5,-87 Z" : "M11,-92 L2.5,-87.5 L4,-85.8 L9.5,-87 Z", WU > 0.5 ? "#ffe6b8" : "#ecfeff", 0); c.restore();
  }
  P(c, "M-13.5,-85 L-10,-79 L-7,-81 L7,-81 L10,-79 L13.5,-85 L13,-74 L10,-66 L8,-71 L5.5,-61 L2.8,-69 L0,-56 L-2.8,-69 L-5.5,-61 L-8,-71 L-10,-66 L-13,-74 Z", lin(c, 0, -84, 0, -58, ...F.bart), 1.2);
  P(c, "M-6.5,-81.5 L7,-81.5 L5.5,-74.5 L-5,-74.5 Z", "#03101c", 1); if (an > 0.01) schein(c, 0.3, -77.5, 5, glut, 0.55 * an); P(c, "M-6.5,-81.5 L-4.5,-78 L-2.3,-81.5 L0.2,-78.6 L2.6,-81.5 L5,-78 L7,-81.5 Z", "#f4fdff", 0.6);
}

// ------------------------------------------------------------------ Tot: zerbrochene Eisbrocken
function tot(c, t) {
  c.save(); c.globalAlpha *= 0.96;
  const brock = (d, hell) => P(c, d, hell ? lin(c, -40, -26, 40, 2, "#7ba3bf", "#2f5170", "#172c42", "#0b1726") : lin(c, -40, -26, 40, 2, "#4a6f8f", "#223d57", "#122236", "#0a1524"));
  brock("M-50,1 L-48,-10 L-39,-15 L-33,1 Z", false);
  brock("M26,1 L30,-9 L42,-12 L52,-3 L50,1 Z", false);
  brock("M-34,1 L-31,-15 L-19,-25 L-6,-18 L6,-29 L21,-19 L33,-9 L39,1 Z", true);
  innen(c, "M-34,1 L-31,-15 L-19,-25 L-6,-18 L6,-29 L21,-19 L33,-9 L39,1 Z", () => { P(c, "M-6,-18 L6,-29 L21,-19 L12,-4 L-2,-6 Z", "rgba(24,78,120,.32)", 0); P(c, "M-31,-15 L-19,-25 L-8,-17 L-20,-10 Z", "rgba(255,255,255,.45)", 0); P(c, "M12,-4 L21,-19 L33,-9 L39,1 L14,1 Z", "rgba(18,58,94,.25)", 0); });
  c.strokeStyle = "rgba(20,48,74,.7)"; c.lineWidth = 0.9; c.stroke(pf("M-8,-19 L-4,-8 L-10,1 M12,-4 L16,1"));
  kristall(c, -16, -19, 22, 8, -0.32); kristall(c, 8, -26, 26, 9, 0.2); kristall(c, 25, -14, 17, 7, 0.55); kristall(c, -40, -13, 13, 6, -0.5);
  // Kopf liegt zur Seite (Bart, erloschene Augen)
  c.save(); c.translate(58, -10); c.rotate(1.35); c.scale(0.92, 0.92); c.translate(0, 89);
  kopf(c, 0, 0, 0); c.restore();
  // Keule liegt daneben
  c.save(); c.translate(-62, -10); c.rotate(-1.45); c.scale(0.9, 0.9); c.translate(0, 24); keuleForm(c); c.restore();
  c.restore();
}

// ------------------------------------------------------------------ Einstieg
export function zeichneEisriese(ctx, sx, sy, h, o = {}) {
  const c = ctx, t = o.t || 0, pose = o.pose || "stehen", k = h / 100;
  const links = o.blick === "links";
  c.save(); c.translate(sx, sy); c.scale(links ? -k : k, k);
  LB = Math.max(1, 1.0 / k / 1.3); FL = klammer(o.getroffen || 0); WU = klammer(o.wut || 0);
  try {
    // Bodenschatten (weich) und, nur in der Filmszene, kalter Schein am Boden
    if (!o.ohneSchatten) { c.save(); c.globalAlpha *= pose === "tot" ? 0.7 : 1; c.translate(0, 1); c.scale(48, 11); c.fillStyle = radG(c, "8,20,34"); c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); }   // ohneSchatten: freigestellte Bilder
    if (o.ring) { c.strokeStyle = "rgba(226,84,64,0.9)"; c.lineWidth = Math.max(1, 1.0 / k * 0.8); c.beginPath(); c.ellipse(0, 1.5, 55, 14, 0, 0, TAU); c.stroke(); }
    if ((o.glut || 0) > 0.05) { c.fillStyle = "rgba(120,200,255," + (0.06 + 0.12 * o.glut) + ")"; c.beginPath(); c.ellipse(0, 1, 60 + 20 * (o.knie || 0), 16, 0, 0, TAU); c.fill(); }
    if (pose === "tot") { tot(c, t); return; }
    c.rotate(o.wank || 0);   // Wanken: der ganze Körper kippt um den Fußpunkt (gedreht, nicht verzerrt)
    if (WU > 0.02) { c.fillStyle = "rgba(255,100,35," + 0.12 * WU + ")"; c.beginPath(); c.ellipse(0, 1, 58, 15, 0, 0, TAU); c.fill(); }   // Glut am Boden
    const H = haltung(o), knie = o.knie || 0, aug = o.augen == null ? 1 : o.augen, pulsT = 0.5 + 0.5 * Math.sin(t / 1000 * 9 * (1 + 0.4 * WU)), risse = Math.max(o.risse || 0, WU, GRUND_RISSE);
    // --- Beine
    const fussPos = [0, 1].map((i) => ({ x: (knie > 0 ? (i === 0 ? -16 : 16) : H.hueft[i].x) + H.fuss[i].x, y: 1 - H.fuss[i].hoch }));
    const order = H.fuss[0].x < H.fuss[1].x ? [0, 1] : [1, 0];
    for (const i of order) bein(c, i === 0 ? 1 : -1, H.hueft[i].x + H.sway, H.hueft[i].y, fussPos[i].x + H.sway, fussPos[i].y, risse > 0 ? klammer((risse - 0.15 - i * 0.1) / 0.5) : 0, pulsT);
    kristall(c, fussPos[0].x + H.sway + 0.5, fussPos[0].y - 6, 11, 7, -0.35); kristall(c, fussPos[1].x + H.sway + 6, fussPos[1].y - 5, 9, 6, 0.4);
    // --- Körper im geneigten Rumpfraum
    c.save(); c.translate(H.sway, H.torso + (WU > 0 ? WU * 0.9 * Math.sin(t / 430) : 0)); c.translate(0, -34); c.rotate(H.leanGes); c.translate(0, 34);   // Wut: schwerer, schnellerer Atem hebt und senkt den Oberkörper
    zacken(c, [[-31, -70, 46, 11, -0.78], [31, -70, 44, 11, 0.78], [-22, -76, 52, 12, -0.45], [23, -76, 49, 12, 0.46], [-11, -78, 50, 11, -0.2], [12, -78, 48, 11, 0.2]]);
    // Keulenarm (hinter dem Rumpf)
    keulenArm(c, H.ar, H.hm, !!(o.keule && o.keule.frei));
    // Rumpf
    P(c, RUMPF, eis(c, -84, -32));
    innen(c, RUMPF, () => {
      P(c, "M-35,-70 L-16,-64 L-4,-70 L-8,-50 L-22,-46 Z", "rgba(255,255,255,.3)", 0); P(c, "M35,-70 L14,-64 L4,-70 L8,-50 L22,-44 Z", "rgba(18,58,94,.22)", 0);
      P(c, "M-14,-44 L0,-48 L14,-44 L9,-28 L-9,-28 Z", "rgba(18,58,94,.2)", 0); schein(c, H.kx * 0.6, -57, 21, "190,245,255", 0.65 + 0.2 * H.atem + 0.3 * (o.glut || 0));
      c.strokeStyle = "rgba(235,252,255,.7)"; c.lineWidth = 0.8; c.stroke(pf("M-6,-60 L-14,-65 L-17,-74 M6,-61 L15,-66 L20,-64 M-3,-50 L-8,-43 L-6,-36 M4,-50 L9,-44"));
      if (risse > 0) RISS_TORSO.forEach((pts, i) => riss(c, pts, klammer((risse - (i / RISS_TORSO.length) * 0.5) / 0.5), 1, pulsT));
    });
    schein(c, H.kx * 0.6, -52, 24, F.riss.join(), 0.5 + 0.3 * pulsT); c.save(); c.translate(H.kx * 0.6, 4);   // Rumpfkristall schaut mit in Laufrichtung
    P(c, "M0,-67 L6.5,-57 L0,-46 L-6.5,-57 Z", lin(c, -5, -66, 5, -46, "#ffffff", "#a5efff", "#3fb6ea"), 1.1); P(c, "M0,-67 L0,-46 L-6.5,-57 Z", "rgba(255,255,255,.55)", 0);
    if (WU > 0.02) { P(c, "M0,-67 L6.5,-57 L0,-46 L-6.5,-57 Z", "rgba(255,110,30," + 0.62 * WU + ")", 0); schein(c, 0, -57, 15, "255,140,50", WU * (0.7 + 0.3 * pulsT)); }   // Brustkristall glüht
    c.restore();
    // linker Arm vorn
    c.save(); c.translate(-34, -72); c.rotate(-(H.fl)); c.translate(34, 72); armForm(c, true); c.restore();
    // Schulterplatten aus Eis mit Zacken
    for (const q of [1, -1]) {
      c.save(); if (q < 0) c.scale(-1, 1);
      zacken(c, [[-48, -66, 30, 10, -1.15], [-43, -76, 36, 11, -0.72], [-33, -82, 30, 10, -0.3]]);
      P(c, SCHULTER, lin(c, -50, -88, -24, -60, "#7fb4d2", "#2b4c6a", "#101e30"), 1.5); P(c, "M-51,-74 L-42,-85 L-27,-88 L-31,-79 L-42,-73 Z", "rgba(210,242,255,.4)", 0);
      c.restore();
    }
    // Kopf: größer, vorgebeugt; Krone, glühende Augen, offenes Maul, Bart aus Eiszapfen
    c.save(); c.translate(H.kx + 1.5, H.ky + 3); c.translate(0, -84); c.scale(1.22, 1.22); c.translate(0, 84);
    kopf(c, t, aug, H.kx * 0.2); c.restore();
    c.restore();
    for (let i = 0; i < 5; i++) { const p = (t / 4200 + i / 5) % 1; c.fillStyle = "rgba(214,240,252," + 0.34 * Math.sin(Math.PI * p) + ")"; c.beginPath(); c.ellipse(-44 + i * 22 + 9 * Math.sin(t / 1300 + i * 2), -1 - 4 * p, 15 + 9 * p, 4 + 2 * p, 0, 0, TAU); c.fill(); }   // Frostnebel
    if (WU > 0.02) wutDunst(c, t, H.kx);
    // Aufschlag: Schnee- und Eisstaub an der Keulenspitze
    if (pose === "angriff" && o.schlag != null && o.takt) staubAufschlag(c, o.schlag * o.takt, k);
    if ((o.blitz || 0) > 0) { c.fillStyle = "rgba(235,248,255," + 0.85 * o.blitz + ")"; c.beginPath(); c.arc(0, -50, 120, 0, TAU); c.fill(); }
  } finally { FL = 0; LB = 1; WU = 0; c.restore(); }
}
// Wut: aufsteigende Funken am Körper, Atemwölkchen vor dem Kopf und Eisnebel am Boden (nur einfache Kreise, nach der Zeit berechnet, nichts gespeichert)
function wutDunst(c, t, kx) {
  const f = (v) => v - Math.floor(v);
  for (let i = 0; i < 4; i++) {   // Bodennebel
    const p = f(t / 3200 + i / 4);
    c.fillStyle = "rgba(205,232,250," + 0.2 * WU * (1 - p) + ")"; c.beginPath(); c.ellipse(-36 + i * 24 + 6 * Math.sin(t / 900 + i), -2 - 5 * p, 13 + 10 * p, 3.5 + 2.5 * p, 0, 0, TAU); c.fill();
  }
  for (let i = 0; i < 3; i++) {   // Atem: dichte Wölkchen vor dem Mund, steigen auf und verwehen
    const p = f(t / 1100 + i / 3), r = 2.6 + 6 * p;
    c.fillStyle = "rgba(232,246,255," + 0.55 * WU * (1 - p) + ")"; c.beginPath(); c.arc(kx + 9 + p * 17, -83 - p * 12, r, 0, TAU); c.fill();
  }
  for (let i = 0; i < 9; i++) {   // Funken
    const p = f(t / 1500 * (0.8 + 0.07 * i) + i * 0.317), a = WU * Math.min(1, (1 - p) * 1.6);
    c.fillStyle = "rgba(255," + (150 + 70 * (1 - p) | 0) + ",60," + a + ")";
    c.beginPath(); c.arc(-34 + f(i * 0.618) * 68 + 5 * Math.sin(t / 380 + i * 2), -24 - p * 72, 1.5 * (1 - p * 0.6) + 0.5, 0, TAU); c.fill();
  }
}
// Staub nach dem Hieb (Zeit seit dem Aufschlag in s): kleine helle Wolken, die aufsteigen und verblassen
function staubAufschlag(c, alter, k) {
  if (alter < 0 || alter > 0.9) return;
  const q = alter / 0.9, x0 = RIESE_SCHLAG_X;
  for (let i = 0; i < 6; i++) {
    const w = (i - 2.5) / 2.5, x = x0 + w * (10 + 22 * q), y = 5 - 14 * q * (0.6 + 0.4 * hash(i * 3.1)) - 2 * Math.abs(w), r = (5 + 7 * q) * (0.7 + 0.5 * hash(i * 1.7));
    c.fillStyle = "rgba(226,238,248," + 0.55 * Math.pow(1 - q, 1.3) + ")"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = "rgba(244,250,255," + 0.5 * Math.pow(1 - q, 1.3) + ")"; c.beginPath(); c.arc(x - r * 0.2, y - r * 0.2, r * 0.62, 0, TAU); c.fill();
  }
}

// ------------------------------------------------------------------ Bodenkontakt (nur Darstellung, nicht im Spielstand)
// Schrittphase aus der wirklich zurückgelegten Bildschirmstrecke (die Füße rutschen nie), Auftritte → etwas Schneestaub, auf Schnee kurz sichtbare Fußspuren.
export const SPUR_MAX = 18, STAUB_MAX = 12, SPUR_LEBEN = 8000, STAUB_LEBEN = 800;
export class RiesenGang {
  constructor() { this.zu = new Map(); this.spuren = []; this.staub = []; }
  // Pro gezeichnetem Bild und Riese einmal aufrufen. mx, my = Fußpunkt (Bildpunkte), h = Körperhöhe, blick, jetzt (ms), schnee (Bodenart unter ihm).
  schritt(id, mx, my, h, blick, jetzt, schnee) {
    const k = h / 100; let s = this.zu.get(id);
    if (!s) { s = { mx, my, phase: 0, amp: 0, n: 0 }; this.zu.set(id, s); }
    let d = Math.hypot(mx - s.mx, my - s.my); if (d > 40 * k * 4) d = 0;   // Sprung (Kamera war weg): kein Schritt
    s.mx = mx; s.my = my;
    const bewegt = d > 0.015 * k;
    s.phase += d / (GANG_LAENGE * k); s.amp += ((bewegt ? 1 : 0) - s.amp) * (bewegt ? 0.3 : 0.12);
    if (s.amp < 0.01) s.amp = 0;
    const n = Math.floor(s.phase * 2);
    if (n > s.n && s.amp > 0.3) {   // ein Fuß setzt auf
      const bein = n % 2 === 0 ? 0 : 1, dir = blick === "links" ? -1 : 1, hx = bein === 0 ? -13 : 13;
      const x = mx + dir * k * (hx + (SCHRITT_X * SCHRITT_FAKTOR + (bein === 0 ? -FUSS_VERSATZ : FUSS_VERSATZ)) * s.amp), y = my + 0.6;
      this.staub.push({ id, x, y, t0: jetzt, r: 3.2 * k * 1.6 }); if (this.staub.length > STAUB_MAX) this.staub.shift();
      if (bein === 1 && n % 4 === 1) this.staub.push({ id, x: mx + dir * k * 93, y: my + 0.6, t0: jetzt, r: 2.2 * k * 1.6 });   // alle zwei Gänge streift die Keulenspitze den Schnee: etwas Staub
      if (schnee) { this.spuren.push({ x, y, t0: jetzt, dir, k, bein }); if (this.spuren.length > SPUR_MAX) this.spuren.shift(); }
    }
    s.n = Math.max(s.n, n);
    if (this.spuren.length && jetzt - this.spuren[0].t0 > SPUR_LEBEN) this.spuren = this.spuren.filter((q) => jetzt - q.t0 <= SPUR_LEBEN);
    if (this.staub.length && jetzt - this.staub[0].t0 > STAUB_LEBEN) this.staub = this.staub.filter((q) => jetzt - q.t0 <= STAUB_LEBEN);
    return { phase: s.phase, amp: s.amp };
  }
  vergessen(id) { this.zu.delete(id); }
  hatEffekte() { return this.spuren.length > 0 || this.staub.length > 0; }
  // Fußspuren: flache, weiche Mulden, die über einige Sekunden verblassen (unter allen Figuren)
  zeichneSpuren(c, jetzt) {
    for (const q of this.spuren) {
      const a = 1 - (jetzt - q.t0) / SPUR_LEBEN; if (a <= 0) continue;
      c.save(); c.translate(q.x, q.y); c.scale(q.dir, 1);
      c.fillStyle = "rgba(78,108,140," + 0.5 * a + ")"; c.beginPath(); c.ellipse(0, 0, 13 * q.k, 5.2 * q.k, 0, 0, TAU); c.fill();
      c.fillStyle = "rgba(246,250,254," + 0.55 * a + ")"; c.beginPath(); c.ellipse(-1 * q.k, -1.6 * q.k, 11 * q.k, 2.6 * q.k, 0, 0, TAU); c.fill();
      c.restore();
    }
  }
  // Staub beim Auftritt (vor dem Riesen gezeichnet)
  zeichneStaub(c, jetzt, id) {
    for (const q of this.staub) {
      if (id != null && q.id !== id) continue;
      const p = (jetzt - q.t0) / STAUB_LEBEN; if (p < 0 || p >= 1) continue;
      for (let i = 0; i < 3; i++) {
        const x = q.x + (i - 1) * q.r * (0.7 + p), y = q.y - 1 - p * q.r * (1.2 + 0.5 * i), r = q.r * (0.5 + 0.9 * p) * (0.8 + 0.2 * i);
        c.fillStyle = "rgba(226,238,248," + 0.5 * Math.pow(1 - p, 1.4) + ")"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      }
    }
  }
}
