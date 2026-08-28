// Detaillierte, im Code gezeichnete Iso-Grafik (eigen/CC0). Zeichnet direkt in den
// (kamera-transformierten) Kontext in Weltkoordinaten. Kachel = 64×32.

const HW = 32, HH = 16;

// deterministischer "Zufall" pro Kachel (stabil über Frames)
function h(x, y, s = 0) {
  const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

function diamant(ctx, cx, cy) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - HH); ctx.lineTo(cx + HW, cy);
  ctx.lineTo(cx, cy + HH); ctx.lineTo(cx - HW, cy); ctx.closePath();
}

function schatten(ctx, cx, cy, rx = 14, ry = 7) {
  ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

// ---------- Bodenkacheln ----------
const BODEN = {
  0: ["#6ea043", "#4e7430"], 1: ["#6ea043", "#4e7430"],
  2: ["#7f7f88", "#565660"], 3: ["#3d84a6", "#215063"], 4: ["#c6ac78", "#9a8153"],
};
export function bodenKachel(ctx, typ, cx, cy, x, y) {
  const [c1, c2] = BODEN[typ] ?? BODEN[0];
  const g = ctx.createLinearGradient(cx, cy - HH, cx, cy + HH);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  diamant(ctx, cx, cy); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.lineWidth = 1; ctx.stroke();

  if (typ === 0 || typ === 1) {              // Gras: Büschel + gelegentlich Blume
    ctx.strokeStyle = "rgba(30,60,20,.55)"; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const gx = cx + (h(x, y, i) - 0.5) * 42, gy = cy + (h(x, y, i + 9) - 0.5) * 18;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 1.6, gy - 3.2);
      ctx.moveTo(gx, gy); ctx.lineTo(gx + 1.6, gy - 3.2); ctx.stroke();
    }
    if (h(x, y, 3) > 0.82) {
      const bx = cx + (h(x, y, 5) - 0.5) * 30, by = cy + (h(x, y, 6) - 0.5) * 12;
      ctx.fillStyle = h(x, y, 7) > 0.5 ? "#e8d24a" : "#e6e0ea";
      ctx.beginPath(); ctx.arc(bx, by, 1.6, 0, 7); ctx.fill();
    }
  } else if (typ === 4) {                     // Weg: Kopfstein
    for (let i = 0; i < 4; i++) {
      const sx = cx + (h(x, y, i) - 0.5) * 40, sy = cy + (h(x, y, i + 4) - 0.5) * 16;
      ctx.fillStyle = h(x, y, i) > 0.5 ? "#b09a68" : "#ab945f";
      ctx.beginPath(); ctx.ellipse(sx, sy, 3.4, 1.9, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(90,72,40,.4)"; ctx.stroke();
    }
  } else if (typ === 3) {                     // Wasser: Wellen
    ctx.strokeStyle = "rgba(180,225,240,.35)"; ctx.lineWidth = 1.4;
    for (let i = 0; i < 2; i++) {
      const wy = cy + (i - 0.5) * 8;
      ctx.beginPath(); ctx.moveTo(cx - 12, wy);
      ctx.quadraticCurveTo(cx - 4, wy - 2.2, cx + 4, wy);
      ctx.quadraticCurveTo(cx + 10, wy + 2.2, cx + 14, wy); ctx.stroke();
    }
  } else if (typ === 2) {                     // Fels-Boden: Risse
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 3); ctx.lineTo(cx + 2, cy + 1);
    ctx.lineTo(cx + 9, cy - 2); ctx.stroke();
  }
}

// ---------- Vegetation / Ressourcen ----------
export function baumPinie(ctx, cx, cy) {
  schatten(ctx, cx, cy + 8, 12, 5);
  ctx.fillStyle = "#6b4a2c"; ctx.fillRect(cx - 2, cy - 2, 4, 12);   // Stamm
  ctx.fillStyle = "#5a3c22"; ctx.fillRect(cx - 2, cy - 2, 1.5, 12);
  const tier = (ty, hw, hh) => {
    const g = ctx.createLinearGradient(cx - hw, ty - hh, cx + hw, ty);
    g.addColorStop(0, "#7bb356"); g.addColorStop(0.5, "#4f8a34"); g.addColorStop(1, "#356324");
    ctx.beginPath(); ctx.moveTo(cx, ty - hh);
    ctx.quadraticCurveTo(cx - hw, ty - hh * 0.2, cx - hw, ty);
    ctx.lineTo(cx + hw, ty); ctx.quadraticCurveTo(cx + hw, ty - hh * 0.2, cx, ty - hh); ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "rgba(20,45,15,.5)"; ctx.lineWidth = 1; ctx.stroke();
  };
  tier(cy - 2, 13, 16); tier(cy - 12, 11, 15); tier(cy - 22, 8, 14);
  ctx.fillStyle = "rgba(190,230,160,.5)";                          // Licht oben links
  ctx.beginPath(); ctx.ellipse(cx - 3, cy - 30, 2.5, 3.5, 0, 0, 7); ctx.fill();
}

export function baumLaub(ctx, cx, cy) {
  schatten(ctx, cx, cy + 8, 12, 5);
  ctx.fillStyle = "#6b4a2c"; ctx.fillRect(cx - 2.5, cy - 4, 5, 14);
  ctx.fillStyle = "#5a3c22"; ctx.fillRect(cx - 2.5, cy - 4, 2, 14);
  const cyy = cy - 16, r = 15;
  const g = ctx.createRadialGradient(cx - 5, cyy - 5, 2, cx, cyy, r);
  g.addColorStop(0, "#8ec766"); g.addColorStop(0.6, "#5ea23c"); g.addColorStop(1, "#3f7a2a");
  ctx.fillStyle = g;
  for (const [ox, oy, rr] of [[0, 0, r], [-8, 3, 9], [8, 2, 9], [0, -8, 9]]) {
    ctx.beginPath(); ctx.arc(cx + ox, cyy + oy, rr, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = "rgba(30,60,20,.4)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cyy, r, 0, 7); ctx.stroke();
}

export function felsBrocken(ctx, cx, cy) {
  schatten(ctx, cx, cy + 7, 13, 6);
  const pts = [[-11, 2], [-7, -7], [1, -10], [9, -6], [12, 2], [4, 6], [-5, 6]];
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(cx + p[0], cy + p[1]) : ctx.moveTo(cx + p[0], cy + p[1])); ctx.closePath();
  const g = ctx.createLinearGradient(cx, cy - 10, cx, cy + 6);
  g.addColorStop(0, "#9a9aa4"); g.addColorStop(1, "#5c5c66"); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = "#3f3f47"; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 6); ctx.lineTo(cx + 1, cy - 9); ctx.lineTo(cx + 7, cy - 6); ctx.stroke();
}

export function erzAder(ctx, cx, cy) {
  schatten(ctx, cx, cy + 6, 12, 5);
  const pts = [[-10, 2], [-6, -6], [2, -8], [9, -4], [10, 3], [2, 6], [-6, 5]];
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(cx + p[0], cy + p[1]) : ctx.moveTo(cx + p[0], cy + p[1])); ctx.closePath();
  const g = ctx.createLinearGradient(cx, cy - 8, cx, cy + 6);
  g.addColorStop(0, "#8f8f99"); g.addColorStop(1, "#55555f"); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = "#3a3a42"; ctx.lineWidth = 1.2; ctx.stroke();
  for (const [ox, oy] of [[-4, -2], [3, 0], [6, 2], [-1, 3]]) {   // Kupferadern
    ctx.fillStyle = "#d07b38"; ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 1.7, 0, 7); ctx.fill();
    ctx.fillStyle = "#f0a860"; ctx.beginPath(); ctx.arc(cx + ox - 0.4, cy + oy - 0.4, 0.7, 0, 7); ctx.fill();
  }
}

export function held(ctx, cx, cy) {
  schatten(ctx, cx, cy + 7, 9, 4);
  const B = cy + 6;                       // Fußlinie
  ctx.fillStyle = "#3f342c"; ctx.fillRect(cx - 4, B - 6, 3, 6); ctx.fillRect(cx + 1, B - 6, 3, 6); // Beine
  ctx.fillStyle = "#2a2018"; ctx.fillRect(cx - 4, B - 1, 3, 2); ctx.fillRect(cx + 1, B - 1, 3, 2);  // Stiefel
  const g = ctx.createLinearGradient(cx - 6, B - 16, cx + 6, B - 6);
  g.addColorStop(0, "#8aa046"); g.addColorStop(1, "#5c722a");
  ctx.fillStyle = g; ctx.fillRect(cx - 5, B - 16, 10, 10);                 // Tunika
  ctx.fillStyle = "#5a3f28"; ctx.fillRect(cx - 5, B - 8, 10, 1.5);         // Gürtel
  ctx.fillStyle = "#6c8036"; ctx.fillRect(cx - 7, B - 15, 2, 8); ctx.fillRect(cx + 5, B - 15, 2, 8); // Arme
  ctx.fillStyle = "#e6b98d"; ctx.fillRect(cx - 3, B - 22, 6, 6);           // Gesicht
  ctx.fillStyle = "#6e4326"; ctx.fillRect(cx - 3, B - 18, 6, 2);           // Bart
  const hg = ctx.createLinearGradient(cx, B - 26, cx, B - 20);
  hg.addColorStop(0, "#cfd3da"); hg.addColorStop(1, "#9aa0a9");
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, B - 22, 4, Math.PI, 0); ctx.fill(); // Helm
  ctx.fillStyle = "#8b909a"; ctx.fillRect(cx - 4, B - 22, 8, 1.4);         // Helmrand
  ctx.fillStyle = "#e7dcc0"; ctx.fillRect(cx - 6, B - 24, 2.5, 1.4); ctx.fillRect(cx + 3.5, B - 24, 2.5, 1.4); // Hörner
}

// ---------- Gebäude ----------
// Punkt auf einer Wand-Quad-Fläche (u: Breite 0..1, v: Höhe 0..1).
function wandP(q, u, v) {
  const bx = q.gA.x + (q.gB.x - q.gA.x) * u, by = q.gA.y + (q.gB.y - q.gA.y) * u;
  const tx = q.tA.x + (q.tB.x - q.tA.x) * u, ty = q.tA.y + (q.tB.y - q.tA.y) * u;
  return { x: bx + (tx - bx) * v, y: by + (ty - by) * v };
}
function poly(ctx, pts, fill, stroke) {
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
function fensterUndTuer(ctx, q, mitTuer) {
  poly(ctx, [wandP(q, .18, .35), wandP(q, .4, .35), wandP(q, .4, .72), wandP(q, .18, .72)], "#3a4c58", "#20140c");
  poly(ctx, [wandP(q, .22, .4), wandP(q, .36, .4), wandP(q, .36, .66), wandP(q, .22, .66)], "#9fc0d0", null);
  if (mitTuer) poly(ctx, [wandP(q, .58, 0), wandP(q, .8, 0), wandP(q, .8, .62), wandP(q, .58, .62)], "#5a3c22", "#20140c");
  else poly(ctx, [wandP(q, .6, .35), wandP(q, .82, .35), wandP(q, .82, .72), wandP(q, .6, .72)], "#3a4c58", "#20140c");
}
function balken(ctx, q, farbe) {                       // Fachwerk-Balken
  ctx.strokeStyle = farbe; ctx.lineWidth = 2;
  for (const u of [0.02, 0.5, 0.98]) { const a = wandP(q, u, 0), b = wandP(q, u, 1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  for (const v of [0.02, 0.98]) { const a = wandP(q, 0, v), b = wandP(q, 1, v); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  const a = wandP(q, 0, 0), b = wandP(q, 0.5, 1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}

function gebaeudeKoerper(ctx, cx, cy, hoehe) {
  const gT = { x: cx, y: cy - HH }, gR = { x: cx + HW, y: cy }, gB = { x: cx, y: cy + HH }, gL = { x: cx - HW, y: cy };
  const tT = { x: gT.x, y: gT.y - hoehe }, tR = { x: gR.x, y: gR.y - hoehe }, tB = { x: gB.x, y: gB.y - hoehe }, tL = { x: gL.x, y: gL.y - hoehe };
  return {
    links: { gA: gL, gB: gB, tA: tL, tB: tB },
    rechts: { gA: gB, gB: gR, tA: tB, tB: tR },
    tT, tR, tB, tL, gB,
  };
}
function dach(ctx, k, dachH, farbe, dunkel) {
  const apex = { x: (k.tL.x + k.tR.x) / 2, y: k.tB.y - dachH };
  poly(ctx, [k.tL, k.tB, apex], farbe, "rgba(0,0,0,.4)");
  poly(ctx, [k.tB, k.tR, apex], dunkel, "rgba(0,0,0,.4)");
  poly(ctx, [k.tT, k.tL, apex], dunkel, "rgba(0,0,0,.35)");   // Rückseite
  ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = 1;     // Schindeln
  for (const t of [0.3, 0.55, 0.8]) {
    let a = { x: k.tL.x + (apex.x - k.tL.x) * t, y: k.tL.y + (apex.y - k.tL.y) * t };
    let b = { x: k.tB.x + (apex.x - k.tB.x) * t, y: k.tB.y + (apex.y - k.tB.y) * t };
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    a = { x: k.tB.x + (apex.x - k.tB.x) * t, y: k.tB.y + (apex.y - k.tB.y) * t };
    b = { x: k.tR.x + (apex.x - k.tR.x) * t, y: k.tR.y + (apex.y - k.tR.y) * t };
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}
function rauch(ctx, cx, cy, jetzt) {
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const t = ((jetzt / 950) + i * 0.25) % 1;
    ctx.globalAlpha = (1 - t) * 0.4; ctx.fillStyle = "#ccc6ba";
    ctx.beginPath(); ctx.arc(cx + Math.sin(t * 6 + i) * 4, cy - t * 34, 3 + t * 5, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function haus(ctx, cx, cy) {
  schatten(ctx, cx, cy + 6, 30, 12);
  const k = gebaeudeKoerper(ctx, cx, cy, 30);
  poly(ctx, [k.links.gA, k.links.gB, k.links.tB, k.links.tA], "#c9b48c", "#20140c");
  poly(ctx, [k.rechts.gA, k.rechts.gB, k.rechts.tB, k.rechts.tA], "#ad986f", "#20140c");
  fensterUndTuer(ctx, k.links, false);
  fensterUndTuer(ctx, k.rechts, true);
  balken(ctx, k.links, "#6b4a2c"); balken(ctx, k.rechts, "#5a3c22");
  dach(ctx, k, 20, "#a8452f", "#7e3122");
  const cxk = cx - 10;                                       // Kamin
  poly(ctx, [{ x: cxk, y: k.tL.y - 6 }, { x: cxk + 6, y: k.tL.y - 3 }, { x: cxk + 6, y: k.tL.y - 15 }, { x: cxk, y: k.tL.y - 18 }], "#8a8a92", "#20140c");
}

export function schmiede(ctx, cx, cy, jetzt) {
  schatten(ctx, cx, cy + 6, 30, 12);
  const k = gebaeudeKoerper(ctx, cx, cy, 26);
  poly(ctx, [k.links.gA, k.links.gB, k.links.tB, k.links.tA], "#8f8f98", "#20140c");
  poly(ctx, [k.rechts.gA, k.rechts.gB, k.rechts.tB, k.rechts.tA], "#73737c", "#20140c");
  ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 1;    // Steinfugen
  for (const v of [0.33, 0.66]) { const a = wandP(k.links, 0, v), b = wandP(k.links, 1, v); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); const c = wandP(k.rechts, 0, v), d = wandP(k.rechts, 1, v); ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke(); }
  // offene Front mit Esse
  poly(ctx, [wandP(k.rechts, .25, 0), wandP(k.rechts, .75, 0), wandP(k.rechts, .75, .6), wandP(k.rechts, .25, .6)], "#241a12", "#20140c");
  const fg = ctx.createRadialGradient(cx + 10, cy - 4, 1, cx + 10, cy - 4, 9);
  fg.addColorStop(0, "#ffd25a"); fg.addColorStop(0.6, "#f0872c"); fg.addColorStop(1, "rgba(240,135,44,0)");
  ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(cx + 10, cy - 4, 9, 0, 7); ctx.fill();
  ctx.fillStyle = "#2a2a30"; ctx.fillRect(cx + 6, cy - 2, 9, 3); ctx.fillRect(cx + 9, cy - 5, 3, 3); // Amboss
  dach(ctx, k, 16, "#4a3a30", "#382a22");
  rauch(ctx, cx + 6, cy - 24, jetzt);
}

export function markt(ctx, cx, cy) {
  schatten(ctx, cx, cy + 5, 26, 10);
  ctx.fillStyle = "#7a5638"; ctx.fillRect(cx - 16, cy - 6, 32, 8);      // Theke
  ctx.fillStyle = "#5f4326"; ctx.fillRect(cx - 16, cy + 1, 32, 2);
  ctx.strokeStyle = "#4a3320"; ctx.lineWidth = 2;                        // Pfosten
  ctx.beginPath(); ctx.moveTo(cx - 15, cy - 6); ctx.lineTo(cx - 15, cy - 26); ctx.moveTo(cx + 15, cy - 6); ctx.lineTo(cx + 15, cy - 26); ctx.stroke();
  for (let i = 0; i < 6; i++) {                                          // gestreifte Plane
    ctx.fillStyle = i % 2 ? "#c85a4a" : "#efe6d6";
    ctx.beginPath(); ctx.moveTo(cx - 18 + i * 6, cy - 24); ctx.lineTo(cx - 18 + (i + 1) * 6, cy - 24);
    ctx.lineTo(cx - 15 + (i + 1) * 6, cy - 28); ctx.lineTo(cx - 15 + i * 6, cy - 28); ctx.closePath(); ctx.fill();
  }
  for (const [ox, c] of [[-9, "#c0392b"], [-2, "#e08a2c"], [6, "#8a5a2a"]]) { // Waren
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx + ox, cy - 8, 2.4, 0, 7); ctx.fill();
  }
}

export function brunnen(ctx, cx, cy) {
  schatten(ctx, cx, cy + 5, 16, 7);
  ctx.fillStyle = "#7f7f88"; ctx.beginPath(); ctx.ellipse(cx, cy, 12, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#54545c"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#2f6a86"; ctx.beginPath(); ctx.ellipse(cx, cy, 8, 4.5, 0, 0, 7); ctx.fill();  // Wasser
  ctx.fillStyle = "#4f93b0"; ctx.beginPath(); ctx.ellipse(cx - 2, cy - 1, 3, 1.6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#5a3c22"; ctx.lineWidth = 2;                        // Pfosten + Dach
  ctx.beginPath(); ctx.moveTo(cx - 9, cy - 2); ctx.lineTo(cx - 9, cy - 18); ctx.moveTo(cx + 9, cy - 2); ctx.lineTo(cx + 9, cy - 18); ctx.stroke();
  poly(ctx, [{ x: cx - 12, y: cy - 16 }, { x: cx, y: cy - 24 }, { x: cx + 12, y: cy - 16 }], "#a8452f", "#20140c");
}
