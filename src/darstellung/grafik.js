// Detaillierte, im Code gezeichnete Iso-Grafik (eigen/CC0). Zeichnet direkt in den
// (kamera-transformierten) Kontext in Weltkoordinaten. Kachel = 64×32.
//
// Drop-in-Ersatz für src/darstellung/grafik.js — gleiche Export-Namen wie bisher,
// zusätzlich: frostkriecher(), lichtschein(), erzAder(ctx,cx,cy,typ).

const HW = 32, HH = 16;

// deterministischer "Zufall" pro Ort (stabil über Frames)
function h(x, y, s = 0) {
  const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

function diamant(ctx, cx, cy) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - HH); ctx.lineTo(cx + HW, cy);
  ctx.lineTo(cx, cy + HH); ctx.lineTo(cx - HW, cy); ctx.closePath();
}

function schatten(ctx, cx, cy, rx = 14, ry = 7, alpha = 0.4) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = "#0d1009";
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

// Polygon aus Punktepaaren, relativ zu (cx,cy)
function poly(ctx, cx, cy, pts, fill, stroke, lw = 1) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(cx + p[0], cy + p[1]) : ctx.moveTo(cx + p[0], cy + p[1])));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function linie(ctx, cx, cy, pts, farbe, lw = 1.2, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.strokeStyle = farbe; ctx.lineWidth = lw; ctx.lineCap = "round";
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(cx + p[0], cy + p[1]) : ctx.moveTo(cx + p[0], cy + p[1])));
  ctx.stroke(); ctx.restore();
}

// ---------- Bodenkacheln ----------
const GRAS    = ["#6d7a44", "#66723f", "#74814b"];
const WALD    = ["#4f5c33", "#556138", "#485430"];
const WEG     = ["#7e7053", "#877957", "#75684d"];
const STEINIG = ["#5c6349", "#646b4f", "#555c45"];

export function bodenKachel(ctx, typ, cx, cy, x, y) {
  const r = h(x, y, 1);
  const i = Math.floor(r * 3);

  if (typ === 3) {                                   // ---- Wasser: abgesenkt ----
    diamant(ctx, cx, cy); ctx.fillStyle = "#0c1b24"; ctx.fill();
    const s = 5;
    ctx.save(); ctx.translate(0, s);
    const g = ctx.createLinearGradient(cx, cy - HH, cx, cy + HH);
    g.addColorStop(0, "#3a748f"); g.addColorStop(1, "#1e3d51");
    diamant(ctx, cx, cy); ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    // Wellenkamm, leicht atmend
    const t = (Date.now() / 1000 + r * 6) % 4;
    const a = 0.18 + Math.abs(Math.sin(t * Math.PI / 2)) * 0.3;
    ctx.save(); ctx.globalAlpha = a;
    ctx.strokeStyle = "#bfe4f2"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 15, cy + s);
    ctx.quadraticCurveTo(cx - 8, cy + s - 5, cx - 1, cy + s);
    ctx.quadraticCurveTo(cx + 6, cy + s + 5, cx + 13, cy + s);
    ctx.stroke(); ctx.restore();
    return;
  }

  const pal = typ === 1 ? WALD : typ === 4 ? WEG : typ === 2 ? STEINIG : GRAS;
  diamant(ctx, cx, cy); ctx.fillStyle = pal[i]; ctx.fill();

  if (typ === 4) {                                   // ---- Weg: Kopfstein ----
    const n = r > 0.5 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const a = h(x, y, 20 + k), b = h(x, y, 40 + k);
      ctx.save(); ctx.globalAlpha = 0.55;
      ctx.fillStyle = b > 0.5 ? "#94866a" : "#6d6047";
      ctx.beginPath();
      ctx.ellipse(cx + (a - 0.5) * 34, cy + (b - 0.5) * 16, 4 + a * 4, 2 + b * 2, 0, 0, 7);
      ctx.fill(); ctx.restore();
    }
  } else if (typ === 0 && r > 0.68) {                // ---- Gras: Büschel ----
    const a = h(x, y, 60);
    const gx = cx + (a - 0.5) * 26, gy = cy + (h(x, y, 61) - 0.5) * 12;
    ctx.save(); ctx.globalAlpha = 0.8;
    ctx.strokeStyle = a > 0.85 ? "#9aa860" : "#8a9a57"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(gx - 4, gy + 3); ctx.quadraticCurveTo(gx - 2, gy - 4, gx, gy - 5);
    ctx.moveTo(gx, gy + 3);     ctx.quadraticCurveTo(gx, gy - 3, gx + 3, gy - 6);
    ctx.moveTo(gx + 5, gy + 2); ctx.quadraticCurveTo(gx + 6, gy - 4, gx + 8, gy - 5);
    ctx.stroke(); ctx.restore();
  }
}

// ---------- Fels ----------
// Ein einzelner kantiger Brocken mit Licht-/Schattenfacette.
function felsBlock(ctx, bx, by, w, ht, kalt, mitSchnee) {
  const hb = w * 0.42;
  const cU = kalt ? "#5c6360" : "#655f56";
  const cH = kalt ? "#878f8a" : "#8b8377";
  const cD = kalt ? "#454c4a" : "#4b453d";

  schatten(ctx, bx, by + 2, w * 1.06, w * 0.42, 0.38);
  poly(ctx, bx, by, [[-w, 0], [-w * .62, -ht * .72], [-w * .16, -ht], [w * .5, -ht * .82],
                     [w, -ht * .16], [w * .58, hb], [-w * .42, hb]], cU);
  poly(ctx, bx, by, [[-w, 0], [-w * .62, -ht * .72], [-w * .16, -ht], [w * .06, hb * .2], [-w * .42, hb]], cD);
  poly(ctx, bx, by, [[-w * .16, -ht], [w * .5, -ht * .82], [w, -ht * .16], [w * .58, hb], [w * .06, hb * .2]], cH);
  linie(ctx, bx, by, [[-w * .16, -ht], [w * .5, -ht * .82]], "#a7ada6", 1.2, 0.55);
  linie(ctx, bx, by, [[-w * .32, -ht * .58], [-w * .06, -ht * .38], [w * .12, -ht * .64]], "#2f3532", 1.2, 0.75);
  // Flechte
  ctx.save(); ctx.globalAlpha = 0.38; ctx.strokeStyle = "#7d8c4e"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(bx - w * .55, by - ht * .2);
  ctx.quadraticCurveTo(bx - w * .35, by - ht * .34, bx - w * .13, by - ht * .22);
  ctx.stroke(); ctx.restore();

  if (mitSchnee) {
    ctx.save(); ctx.globalAlpha = 0.72;
    poly(ctx, bx, by, [[-w * .16, -ht], [w * .5, -ht * .82], [w * .2, -ht * .58], [-w * .36, -ht * .7]], "#dfe9ec");
    ctx.restore();
  }
}

// Felsformation einer Kachel: 1–3 Brocken auf Steingrund (kein erhöhtes Plateau).
export function felsBrocken(ctx, cx, cy) {
  const r = h(cx, cy, 1);
  const anz = r > 0.70 ? 3 : r > 0.34 ? 2 : 1;
  const teile = [];
  for (let i = 0; i < anz; i++) {
    const a = h(cx, cy, 100 + i), b = h(cx, cy, 130 + i), d = h(cx, cy, 160 + i);
    teile.push({
      w: (i === 0 ? 17 : 10) + a * 9,
      ht: (i === 0 ? 26 : 14) + b * (i === 0 ? 20 : 11),
      bx: cx + (a - 0.5) * (i === 0 ? 14 : 34),
      by: cy + (b - 0.5) * 10 + (i === 0 ? 2 : 5),
      kalt: d > 0.55,
      schnee: b > 0.62 && i === 0,
    });
  }
  teile.sort((p, q) => p.by - q.by);                 // hintere Brocken zuerst
  for (const t of teile) felsBlock(ctx, t.bx, t.by, t.w, t.ht, t.kalt, t.schnee);
}

// ---------- Vegetation ----------
// Nadelbaum (Waldkulisse)
export function baumPinie(ctx, cx, cy) {
  const a = h(cx, cy, 70), b = h(cx, cy, 90);
  const s = 0.72 + a * 0.36;
  const px = cx + (a - 0.5) * 24, py = cy + (b - 0.5) * 12;
  const c1 = b > 0.5 ? "#33482c" : "#2c4027";
  const c2 = b > 0.5 ? "#435c36" : "#3b5230";

  ctx.save(); ctx.translate(px, py); ctx.scale(s, s);
  schatten(ctx, 1, 3, 13, 6, 0.42);
  poly(ctx, 0, 0, [[-2.4, 4], [2.4, 4], [1.6, -13], [-1.6, -13]], "#3c2b1c");
  poly(ctx, 0, 0, [[0, -50], [10, -27], [5, -27], [13, -13], [-13, -13], [-5, -27], [-10, -27]], c1);
  poly(ctx, 0, 0, [[0, -50], [10, -27], [5, -27], [13, -13], [0, -13]], c2);
  ctx.save(); ctx.globalAlpha = 0.5;
  poly(ctx, 0, 0, [[0, -50], [4, -38], [0, -36]], "#8fa877");
  ctx.restore();
  ctx.restore();
}

// Espe (abbaubarer Holzknoten) — helle Rinde, goldenes Laub
export function baumLaub(ctx, cx, cy) {
  // weicher Interaktions-Schein
  const puls = 0.16 + Math.abs(Math.sin(Date.now() / 1700)) * 0.1;
  const sg = ctx.createRadialGradient(cx, cy - 34, 2, cx, cy - 34, 26);
  sg.addColorStop(0, `rgba(230,188,82,${puls})`); sg.addColorStop(1, "rgba(230,188,82,0)");
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy - 34, 26, 0, 7); ctx.fill();

  schatten(ctx, cx + 2, cy + 4, 17, 8, 0.42);
  poly(ctx, cx, cy, [[-3, 5], [3, 5], [2, -26], [-2, -26]], "#ddd6c6");
  poly(ctx, cx, cy, [[1, 5], [3, 5], [2, -26], [1, -26]], "#a89f8d");
  linie(ctx, cx, cy, [[-2, -6], [1, -6]], "#3a352c", 1.5);
  linie(ctx, cx, cy, [[-2, -15], [0.5, -15]], "#3a352c", 1.5);
  linie(ctx, cx, cy, [[-2, -22], [-11, -29]], "#c4bcaa", 2);
  linie(ctx, cx, cy, [[2, -26], [11, -32]], "#c4bcaa", 2);

  const krone = (ox, oy, rx, ry, farbe) => {
    ctx.fillStyle = farbe; ctx.beginPath();
    ctx.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, 7); ctx.fill();
  };
  krone(-9, -33, 12, 10, "#c8922f");
  krone(9, -35, 12, 10, "#b8801f");
  const lg = ctx.createLinearGradient(cx - 14, cy - 54, cx + 6, cy - 32);
  lg.addColorStop(0, "#f0c463"); lg.addColorStop(1, "#b87c26");
  krone(0, -43, 14, 11, lg);
  ctx.save(); ctx.globalAlpha = 0.8; krone(-5, -46, 6, 4.5, "#f5d585"); ctx.restore();
}

// Erzader — typ: "kupferader" | "zinnader" | "eisenader".
// mitErz=false zeichnet nur den nackten Fels (abgebaut, Erz verschwunden).
export function erzAder(ctx, cx, cy, typ = "kupferader", mitErz = true) {
  const K = {
    kupferader: ["#3f9e78", "#c8702f"],
    zinnader:   ["#b9c6cc", "#8d9aa1"],
    eisenader:  ["#a5583c", "#6f3c2a"],
  }[typ] ?? ["#3f9e78", "#c8702f"];
  const [c1, c2] = K;

  if (mitErz) {                                 // sanftes Leuchten der Ader
    const puls = 0.12 + Math.abs(Math.sin(Date.now() / 1900)) * 0.08;
    const sg = ctx.createRadialGradient(cx, cy - 12, 2, cx, cy - 12, 24);
    sg.addColorStop(0, c1); sg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save(); ctx.globalAlpha = puls; ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(cx, cy - 12, 24, 0, 7); ctx.fill(); ctx.restore();
  }

  // ---- nackter Fels (bleibt immer stehen) ----
  schatten(ctx, cx + 2, cy + 5, 21, 9, 0.45);
  poly(ctx, cx, cy, [[-19, 3], [-13, -14], [-2, -20], [12, -16], [19, -1], [8, 6], [-8, 7]], "#6b736d");
  poly(ctx, cx, cy, [[-2, -20], [12, -16], [19, -1], [4, -4]], "#565e59");
  poly(ctx, cx, cy, [[-19, 3], [-13, -14], [-2, -20], [4, -4], [-8, 7]], "#7c847d");
  linie(ctx, cx, cy, [[-9, -9], [-3, -3]], "#4a514c", 1.4);
  linie(ctx, cx, cy, [[6, -12], [9, -5]], "#4a514c", 1.4);

  if (!mitErz) return;                          // abgebaut: keine Erzadern zeichnen

  // ---- Erzadern (verschwinden beim Abbau) ----
  poly(ctx, cx, cy, [[-6, -6], [-2, -18], [2, -5]], c1);
  poly(ctx, cx, cy, [[-2, -18], [2, -5], [4, -13]], c2);
  poly(ctx, cx, cy, [[6, -4], [10, -14], [13, -3]], c1);
  poly(ctx, cx, cy, [[10, -14], [13, -3], [14, -9]], c2);
  ctx.save(); ctx.globalAlpha = 0.85;
  poly(ctx, cx, cy, [[-14, -1], [-11, -9], [-8, 0]], c2);
  ctx.restore();
  ctx.fillStyle = "rgba(255,246,221,.9)";
  ctx.beginPath(); ctx.arc(cx - 1, cy - 14, 1.7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 11, cy - 10, 1.2, 0, 7); ctx.fill();
}

// ---------- Held ----------
export function held(ctx, cx, cy) {
  schatten(ctx, cx, cy + 3, 12, 6, 0.45);
  poly(ctx, cx, cy, [[-7, 2], [-3, 3], [-3, -10], [-7, -10]], "#33251a");
  poly(ctx, cx, cy, [[3, 3], [7, 2], [7, -10], [3, -10]], "#33251a");
  ctx.beginPath();                                     // Umhang/Tunika
  ctx.moveTo(cx - 9, cy - 10);
  ctx.quadraticCurveTo(cx, cy - 16, cx + 9, cy - 10);
  ctx.lineTo(cx + 7, cy - 26); ctx.quadraticCurveTo(cx, cy - 30, cx - 7, cy - 26);
  ctx.closePath(); ctx.fillStyle = "#6b4a2c"; ctx.fill();
  poly(ctx, cx, cy, [[-8, -26], [8, -26], [7, -32], [-7, -32]], "#8a6a3a");
  ctx.fillStyle = "#e0b487"; ctx.beginPath(); ctx.arc(cx, cy - 30, 6.5, 0, 7); ctx.fill();
  ctx.fillStyle = "#9a8256"; ctx.beginPath();
  ctx.moveTo(cx - 6.5, cy - 32); ctx.quadraticCurveTo(cx, cy - 39, cx + 6.5, cy - 32);
  ctx.quadraticCurveTo(cx, cy - 36, cx - 6.5, cy - 32); ctx.fill();
  linie(ctx, cx, cy, [[11, -30], [14, -4]], "#6d5a3a", 2.6);   // Speerschaft
  poly(ctx, cx, cy, [[9, -32], [17, -30], [13, -24]], "#b9c2c6");
}

// ---------- Gegner ----------
export function frostkriecher(ctx, cx, cy) {
  schatten(ctx, cx, cy + 4, 20, 9, 0.45);
  const puls = 0.14 + Math.abs(Math.sin(Date.now() / 1400)) * 0.2;
  ctx.save(); ctx.globalAlpha = puls; ctx.fillStyle = "#7fb4d4";
  ctx.beginPath(); ctx.arc(cx, cy - 12, 24, 0, 7); ctx.fill(); ctx.restore();

  ctx.strokeStyle = "#5f93b3"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + 14 * s, cy - 2); ctx.quadraticCurveTo(cx + 20 * s, cy + 4, cx + 24 * s, cy + 2);
    ctx.moveTo(cx + 9 * s, cy - 4); ctx.quadraticCurveTo(cx + 13 * s, cy + 4, cx + 18 * s, cy + 5);
    ctx.stroke();
  }
  ctx.fillStyle = "#4d7d99"; ctx.beginPath(); ctx.ellipse(cx, cy - 10, 16, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#8fc6de"; ctx.beginPath(); ctx.ellipse(cx - 2, cy - 13, 13, 8, 0, 0, 7); ctx.fill();
  poly(ctx, cx, cy, [[-9, -19], [-6, -30], [-2, -19]], "#cdeaf6");
  poly(ctx, cx, cy, [[2, -20], [7, -33], [11, -18]], "#e4f4fb");
  poly(ctx, cx, cy, [[-16, -14], [-22, -22], [-13, -19]], "#bfe4f2");
  ctx.fillStyle = "#0e1c24";
  ctx.beginPath(); ctx.arc(cx - 6, cy - 12, 2.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 4, cy - 13, 2.4, 0, 7); ctx.fill();
  ctx.fillStyle = "#eaf7ff";
  ctx.beginPath(); ctx.arc(cx - 5.4, cy - 12.8, 0.8, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 4.6, cy - 13.8, 0.8, 0, 7); ctx.fill();
}

// ---------- Gebäude ----------
export function haus(ctx, cx, cy) {
  schatten(ctx, cx + 3, cy + 12, 32, 14, 0.45);
  poly(ctx, cx, cy, [[-26, 0], [0, 14], [0, -14], [-26, -28]], "#3a2b1e");
  poly(ctx, cx, cy, [[26, 0], [0, 14], [0, -14], [26, -28]], "#4d3927");
  linie(ctx, cx, cy, [[-26, -6], [0, 8]], "#2b2016", 1.2, 0.7);
  linie(ctx, cx, cy, [[-26, -14], [0, 0]], "#2b2016", 1.2, 0.7);
  linie(ctx, cx, cy, [[26, -6], [0, 8]], "#3b2b1c", 1.2, 0.7);
  linie(ctx, cx, cy, [[26, -14], [0, 0]], "#3b2b1c", 1.2, 0.7);
  poly(ctx, cx, cy, [[-16, -3], [-7, 2], [-7, -11], [-16, -16]], "#241a12");   // Tür
  const flack = 0.75 + Math.abs(Math.sin(Date.now() / 2000)) * 0.25;
  ctx.save(); ctx.globalAlpha = flack;
  poly(ctx, cx, cy, [[8, -6], [16, -10], [16, -20], [8, -16]], "#f0a848");     // Fenster
  ctx.restore();
  poly(ctx, cx, cy, [[-30, -28], [0, -12], [0, -58]], "#4a5f34");              // Grassodendach
  poly(ctx, cx, cy, [[30, -28], [0, -12], [0, -58]], "#5d7442");
  linie(ctx, cx, cy, [[0, -58], [0, -12]], "#7c9459", 1.6, 0.55);
  linie(ctx, cx, cy, [[-30, -28], [0, -12], [30, -28]], "#2e3a22", 2);
}

export function schmiede(ctx, cx, cy, jetzt = Date.now()) {
  schatten(ctx, cx + 4, cy + 14, 40, 17, 0.5);
  const g = ctx.createRadialGradient(cx, cy - 20, 4, cx, cy - 20, 34);
  g.addColorStop(0, "rgba(255,185,92,.5)"); g.addColorStop(0.6, "rgba(240,135,44,.24)");
  g.addColorStop(1, "rgba(240,135,44,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - 20, 34, 0, 7); ctx.fill();

  poly(ctx, cx, cy, [[-32, 2], [0, 19], [0, -13], [-32, -30]], "#4b4740");
  poly(ctx, cx, cy, [[32, 2], [0, 19], [0, -13], [32, -30]], "#5c574e");
  linie(ctx, cx, cy, [[-32, -8], [0, 9]], "#3a372f", 1.3, 0.8);
  linie(ctx, cx, cy, [[-32, -19], [0, -2]], "#3a372f", 1.3, 0.8);
  linie(ctx, cx, cy, [[32, -8], [0, 9]], "#48443c", 1.3, 0.8);
  linie(ctx, cx, cy, [[32, -19], [0, -2]], "#48443c", 1.3, 0.8);

  poly(ctx, cx, cy, [[-22, -2], [-4, 8], [-4, -8], [-22, -18]], "#1a1410");    // Essenöffnung
  const glut = 0.6 + Math.abs(Math.sin(jetzt / 1300)) * 0.4;
  ctx.save(); ctx.globalAlpha = glut;
  poly(ctx, cx, cy, [[-20, -3], [-6, 5], [-6, -4], [-20, -12]], "#f0872c");
  ctx.restore();

  poly(ctx, cx, cy, [[-36, -30], [0, -12], [0, -62]], "#33302a");              // Dach
  poly(ctx, cx, cy, [[36, -30], [0, -12], [0, -62]], "#413d35");
  linie(ctx, cx, cy, [[-36, -30], [0, -12], [36, -30]], "#211f1a", 2);
  poly(ctx, cx, cy, [[14, -44], [22, -48], [22, -68], [14, -64]], "#5a544a");  // Kamin
  poly(ctx, cx, cy, [[14, -64], [22, -68], [18, -70], [10, -66]], "#6d665a");

  for (let i = 0; i < 4; i++) {                                                // Funken
    const t = ((jetzt / 1100) + i * 0.25) % 1;
    ctx.save(); ctx.globalAlpha = (1 - t) * 0.7;
    ctx.fillStyle = i % 2 ? "#ffb95c" : "#f0872c";
    ctx.beginPath();
    ctx.arc(cx + 16 + Math.sin(t * 6 + i) * 3, cy - 70 - t * 26, 3.4 - t * 2.2, 0, 7);
    ctx.fill(); ctx.restore();
  }
  poly(ctx, cx + 30, cy + 10, [[-9, 0], [9, 0], [6, -5], [-6, -5]], "#4a4a4a"); // Amboss
  poly(ctx, cx + 30, cy + 10, [[-4, -5], [4, -5], [3, -11], [-3, -11]], "#5c5c5c");
  poly(ctx, cx + 30, cy + 10, [[-11, -11], [7, -11], [11, -15], [-7, -15]], "#6e6e6e");
}

// Schmelzofen (Schachtofen). opts.glut/temp/lauf steuern die Live-Glut (für das Fenster);
// ohne opts ein ruhiges Standardglühen (für die Karte).
export function schmelzofen(ctx, cx, cy, jetzt = Date.now(), opts = null) {
  const glut = opts ? Math.max(0, Math.min(100, opts.glut)) : 42;
  const heiss = opts ? opts.temp : 1200;
  const lauf = opts ? opts.lauf : false;
  const mundFarbe = heiss > 1500 ? "#ffd88a" : heiss > 1100 ? "#ffb95c" : "#c2611f";
  const mundA = 0.34 + Math.min(1, glut / 70) * 0.62;
  const auraA = 0.18 + Math.min(1, glut / 80) * 0.82;

  schatten(ctx, cx, cy + 8, 30, 13, 0.5);
  // Glutaura
  const ag = ctx.createRadialGradient(cx, cy - 16, 3, cx, cy - 16, 34);
  ag.addColorStop(0, "#ffb95c"); ag.addColorStop(0.6, "rgba(240,135,44,.5)"); ag.addColorStop(1, "rgba(240,135,44,0)");
  ctx.save(); ctx.globalAlpha = auraA * 0.6; ctx.fillStyle = ag;
  ctx.beginPath(); ctx.arc(cx, cy - 16, 34, 0, 7); ctx.fill(); ctx.restore();
  // Iso-Sockel
  poly(ctx, cx, cy, [[-26, 0], [0, 13], [0, -12], [-26, -25]], "#4a453c");
  poly(ctx, cx, cy, [[26, 0], [0, 13], [0, -12], [26, -25]], "#5b554a");
  linie(ctx, cx, cy, [[-26, -6], [0, 7]], "#3a352e", 1.2, 0.7);
  linie(ctx, cx, cy, [[26, -6], [0, 7]], "#48433b", 1.2, 0.7);
  // Mundloch mit Glut
  poly(ctx, cx, cy, [[-14, -3], [-2, 3], [-2, -9], [-14, -15]], "#17120e");
  ctx.save(); ctx.globalAlpha = mundA;
  poly(ctx, cx, cy, [[-13, -4], [-3, 1], [-3, -8], [-13, -13]], mundFarbe);
  ctx.restore();
  // Schacht
  poly(ctx, cx, cy, [[-16, -24], [0, -16], [0, -52]], "#3f3a32");
  poly(ctx, cx, cy, [[16, -24], [0, -16], [0, -52]], "#4e483e");
  linie(ctx, cx, cy, [[0, -52], [0, -16]], "#2a261f", 1.4, 0.6);
  poly(ctx, cx, cy, [[-14, -50], [0, -44], [14, -50], [0, -56]], "#6a6357"); // Krone
  // Mündungsglut
  ctx.save(); ctx.globalAlpha = Math.min(1, 0.5 + glut / 120); ctx.fillStyle = "#ffb95c";
  ctx.beginPath(); ctx.ellipse(cx, cy - 51, 7, 3, 0, 0, 7); ctx.fill(); ctx.restore();
  // Funken (bei Glut oder Lauf)
  if (glut > 30 || lauf) {
    const anz = lauf ? 6 : 2;
    for (let i = 0; i < anz; i++) {
      const t = ((jetzt / 1100) + i * 0.22) % 1;
      ctx.save(); ctx.globalAlpha = (1 - t) * (lauf ? 0.85 : 0.5);
      ctx.fillStyle = i % 2 ? "#ffd88a" : "#f0872c";
      ctx.beginPath(); ctx.arc(cx + (i - anz / 2) * 3 + Math.sin(t * 6 + i) * 3, cy - 54 - t * 26, 3 - t * 2, 0, 7); ctx.fill(); ctx.restore();
    }
  }
}

// ===== 1:1-Port des Schachtofen-SVG aus dem Design-Handoff =====
// viewBox "-46 -100 92 132", Objekt-lokale Koordinaten. Pixelgleich per Path2D.
function _fp(ctx, d, fill, alpha) {
  const p = new Path2D(d);
  if (alpha != null) { ctx.save(); ctx.globalAlpha = alpha; }
  ctx.fillStyle = fill; ctx.fill(p);
  if (alpha != null) ctx.restore();
}
function _sp(ctx, d, stroke, w, alpha) {
  const p = new Path2D(d);
  ctx.save(); if (alpha != null) ctx.globalAlpha = alpha;
  ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.lineCap = "butt"; ctx.stroke(p); ctx.restore();
}
function _funke(ctx, x, y, r, col, dur, delay, jetzt, gAlpha, baseOp) {
  const t = ((((jetzt / 1000) - delay) / dur) % 1 + 1) % 1;
  const op = Math.sin(t * Math.PI) * (baseOp ?? 1) * gAlpha;
  if (op <= 0.001) return;
  const dx = t * 4, dy = -t * 28, sc = 1 - t * 0.65;
  ctx.save(); ctx.globalAlpha = op; ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x + dx, y + dy, Math.max(0.1, r * sc), 0, 7); ctx.fill(); ctx.restore();
}

export function zeichneSchachtofen(ctx, cx, cy, scale, opts) {
  const glut = Math.max(0, Math.min(100, opts.glut));
  const temp = opts.temp, lauf = !!opts.lauf, jetzt = opts.jetzt ?? Date.now();
  const mundFarbe = temp > 1500 ? "#ffd88a" : temp > 1100 ? "#ffb95c" : "#c2611f";
  const mundDeck = 0.34 + Math.min(1, glut / 70) * 0.62;
  const scheinFarbe = temp > 1500 ? "#ffb95c" : "#f0872c";
  const scheinDeck = 0.18 + Math.min(1, glut / 80) * 0.82;
  const funkenDeck = glut > 30 ? 1 : 0.15;
  const pulseH = 0.5 + Math.abs(Math.sin(jetzt / 1600)) * 0.45;     // sf-hitze
  const pulseG = 0.55 + Math.abs(Math.sin(jetzt / 1100)) * 0.45;    // sf-glut2

  ctx.save();
  ctx.translate(cx, cy); ctx.scale(scale, scale);

  ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(3, 20, 38, 12, 0, 0, 7); ctx.fill(); ctx.restore(); // Schatten
  // Glutaura (Radialgradient, cx0 cy-16 r44)
  const g = ctx.createRadialGradient(0, -16, 0, 0, -16, 44);
  g.addColorStop(0, scheinFarbe + "80"); g.addColorStop(0.55, scheinFarbe + "2e"); g.addColorStop(1, scheinFarbe + "00");
  ctx.save(); ctx.globalAlpha = scheinDeck * pulseH; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, -16, 44, 0, 7); ctx.fill(); ctx.restore();

  _fp(ctx, "M-28 6 L0 22 L0 -8 L-28 -24 Z", "#4a453c");
  _fp(ctx, "M28 6 L0 22 L0 -8 L28 -24 Z", "#5b554a");
  _sp(ctx, "M-28 -4 L0 12 M-28 -14 L0 2", "#3a352e", 1.3, 0.8);
  _sp(ctx, "M28 -4 L0 12 M28 -14 L0 2", "#48433b", 1.3, 0.8);
  _fp(ctx, "M-20 2 L-6 10 L-6 -2 L-20 -10 Z", "#17120e");
  _fp(ctx, "M-18 1 L-8 7 L-8 -1 L-18 -7 Z", mundFarbe, mundDeck * pulseG);
  _fp(ctx, "M-14 -24 L0 -16 L0 -66 L-11 -72 Z", "#3f3a32");
  _fp(ctx, "M14 -24 L0 -16 L0 -66 L11 -72 Z", "#4e483e");
  _sp(ctx, "M-14 -24 L0 -16 L14 -24", "#2a261f", 1.6);
  _fp(ctx, "M-11 -72 L0 -66 L11 -72 L0 -78 Z", "#6a6357");
  // Schachtmündung (ellipse cx0 cy-72 rx8 ry3.4)
  ctx.save(); ctx.globalAlpha = mundDeck * pulseG; ctx.fillStyle = mundFarbe;
  ctx.beginPath(); ctx.ellipse(0, -72, 8, 3.4, 0, 0, 7); ctx.fill(); ctx.restore();
  // Grundfunken
  _funke(ctx, 1, -76, 5, "#f0872c", 2.4, 0, jetzt, funkenDeck, 0.45);
  _funke(ctx, -2, -76, 3.4, "#ffb95c", 3.1, 0.7, jetzt, funkenDeck, 0.55);
  // Gussfunken (nur im Lauf)
  if (lauf) {
    _funke(ctx, -16, -2, 2.4, "#ffd88a", 1.1, 0, jetzt, 1, 1);
    _funke(ctx, -12, -5, 1.8, "#ffb95c", 1.4, 0.3, jetzt, 1, 1);
    _funke(ctx, -20, 1, 1.5, "#f0872c", 1.7, 0.6, jetzt, 1, 1);
    _funke(ctx, 0, -73, 3, "#ffd88a", 1.3, 0.15, jetzt, 1, 1);
    _funke(ctx, 5, -73, 2, "#ffb95c", 1.6, 0.5, jetzt, 1, 1);
    _funke(ctx, -5, -73, 2.2, "#f0872c", 1.9, 0.8, jetzt, 1, 1);
    ctx.save(); ctx.globalAlpha = 0.35 * pulseG; ctx.fillStyle = "#ffd88a";
    ctx.beginPath(); ctx.ellipse(-14, -1, 9, 4, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  // Kohlehaufen
  ctx.save(); ctx.translate(-31, 12);
  ctx.save(); ctx.globalAlpha = 0.38; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(0, 2, 11, 4, 0, 0, 7); ctx.fill(); ctx.restore();
  _fp(ctx, "M-9 1 L-5 -6 L2 -7 L8 -2 L5 3 L-4 4 Z", "#221f1e");
  _fp(ctx, "M-5 -6 L2 -7 L3 -2 L-3 -1 Z", "#3a3634");
  _sp(ctx, "M-2 -4 l2 2", "#f0872c", 1.3, 0.8);
  ctx.restore();
  // Blasebalg-Attrappe
  ctx.save(); ctx.translate(30, 4);
  _fp(ctx, "M-10 0 L2 -5 L10 0 L2 6 Z", "#6b4a2c");
  _fp(ctx, "M-10 0 L2 -5 L2 -1 L-10 4 Z", "#8a6a3a");
  _fp(ctx, "M10 0 L14 1 L14 3 L10 2 Z", "#4a453c");
  ctx.restore();

  ctx.restore();
}

export function markt(ctx, cx, cy) {
  schatten(ctx, cx + 2, cy + 10, 32, 14, 0.45);
  poly(ctx, cx, cy, [[-26, -2], [0, 11], [26, -2], [0, -15]], "#4a3524");       // Theke
  poly(ctx, cx, cy, [[-26, -2], [0, 11], [0, 6], [-26, -7]], "#33241a");
  poly(ctx, cx, cy, [[26, -2], [0, 11], [0, 6], [26, -7]], "#3d2c1f");
  linie(ctx, cx, cy, [[-24, -4], [-24, -34]], "#5a422c", 3);
  linie(ctx, cx, cy, [[24, -4], [24, -34]], "#5a422c", 3);
  poly(ctx, cx, cy, [[-30, -34], [0, -20], [30, -34], [0, -46]], "#8f3b32");    // Plane
  poly(ctx, cx, cy, [[-30, -34], [0, -20], [0, -46]], "#a8483c");
  ctx.save(); ctx.globalAlpha = 0.85;
  linie(ctx, cx, cy, [[-19, -39], [-9, -25]], "#e8dcc2", 4);
  linie(ctx, cx, cy, [[-8, -43], [2, -30]], "#e8dcc2", 4);
  linie(ctx, cx, cy, [[3, -46], [13, -33]], "#e8dcc2", 4);
  ctx.restore();
  linie(ctx, cx, cy, [[-30, -34], [0, -20], [30, -34]], "#5c241e", 1.6);
  poly(ctx, cx - 9, cy - 4, [[-8, 0], [0, 4], [8, 0], [0, -4]], "#7a5a3a");     // Kiste
  poly(ctx, cx - 9, cy - 4, [[-8, 0], [0, 4], [0, -3], [-8, -7]], "#5e4529");
  poly(ctx, cx - 9, cy - 4, [[8, 0], [0, 4], [0, -3], [8, -7]], "#6d5031");
  ctx.fillStyle = "#c8922f"; ctx.beginPath(); ctx.ellipse(cx + 10, cy - 2, 7, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#e6bc52"; ctx.beginPath(); ctx.ellipse(cx + 10, cy - 4, 7, 4, 0, 0, 7); ctx.fill();
}

export function brunnen(ctx, cx, cy) {
  schatten(ctx, cx + 2, cy + 8, 26, 12, 0.45);
  ctx.fillStyle = "#6a655c"; ctx.beginPath(); ctx.ellipse(cx, cy, 22, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#5b564e"; ctx.fillRect(cx - 22, cy - 8, 44, 8);
  ctx.fillStyle = "#7d7768"; ctx.beginPath(); ctx.ellipse(cx, cy - 8, 22, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#1c2f38"; ctx.beginPath(); ctx.ellipse(cx, cy - 8, 15, 7.5, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = "#4f8ba6";
  ctx.beginPath(); ctx.ellipse(cx - 3, cy - 9, 7, 3, 0, 0, 7); ctx.fill(); ctx.restore();
  poly(ctx, cx, cy, [[-15, -12], [-13, -44], [-10, -44], [-12, -12]], "#4a3524");
  poly(ctx, cx, cy, [[13, -12], [11, -44], [14, -44], [16, -12]], "#5a422c");
  poly(ctx, cx, cy, [[-20, -44], [1, -34], [22, -44], [1, -56]], "#4a5f34");
  poly(ctx, cx, cy, [[1, -34], [22, -44], [1, -56]], "#5d7442");
  poly(ctx, cx, cy, [[-2, -40], [4, -40], [4, -32], [-2, -32]], "#3c2b1c");
  linie(ctx, cx, cy, [[1, -34], [1, -26]], "#8a7a5e", 1.4);
}

// ---------- Nachtbeleuchtung ----------
// Weicher, verlaufender Lichtschein über der Nachtabdunklung.
// Aufruf NACH dem Abdunkeln, mit ctx.globalCompositeOperation = "screen".
const LICHT = {
  haus:     { x: 4,  y: -20, r: 48, r2: 62, c: [255, 199, 130] },
  schmiede: { x: -4, y: -22, r: 72, r2: 92, c: [255, 176, 100] },
  markt:    { x: 0,  y: -26, r: 44, r2: 56, c: [255, 199, 130] },
  brunnen:  { x: 0,  y: -30, r: 36, r2: 48, c: [255, 199, 130] },
};
export function lichtschein(ctx, cx, cy, typ, stark = false) {
  const L = LICHT[typ]; if (!L) return;
  const r = stark ? L.r2 : L.r;
  const [R, G, B] = L.c;
  const atem = 0.85 + Math.abs(Math.sin(Date.now() / 3200)) * 0.15;
  const g = ctx.createRadialGradient(cx + L.x, cy + L.y, 1, cx + L.x, cy + L.y, r);
  g.addColorStop(0.00, `rgba(${R},${G},${B},${0.30 * atem})`);
  g.addColorStop(0.32, `rgba(${R},${G},${B},${0.16 * atem})`);
  g.addColorStop(0.66, `rgba(${R},${G},${B},${0.06 * atem})`);
  g.addColorStop(1.00, `rgba(${R},${G},${B},0)`);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx + L.x, cy + L.y, r, 0, 7); ctx.fill();
  ctx.restore();
}

// Nachtstimmung über die ganze Szene (in Bildschirmkoordinaten aufrufen).
export const NACHT = {
  morgen:     "rgba(255,214,160,0.05)",
  mittag:     "rgba(0,0,0,0)",
  daemmerung: "rgba(90,46,20,0.14)",
  nacht:      "rgba(16,30,52,0.44)",
};
