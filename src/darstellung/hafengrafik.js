// Grafik für Hafen-Gebiete (Heerfahrt 2): Steg, Marktstände, Kran, Kisten/Fässer und Handelsschiffe.
// Gleiche Bauweise wie gebaeudegrafik.js: gezeichnet wird in Weltkoordinaten bei Zoom 1, Ursprung = Mitte der Kachel
// bzw. der Schiffsposition, Maße (u, v, z) in Pixeln (16 px = eine Kachelkante, u = Richtung +x, v = Richtung +y),
// Licht von links (l = helle linke Seite, r = dunkle rechte Seite, t = Oberseite), dünne dunkle Konturen.
// Alles ist Dekoration; es werden keine Hilfs-Canvas benutzt, sondern direkt auf den übergebenen Kontext gezeichnet.
//
// Besitzer-Stile (stilFuer):  "frei" (neutral: naturbelassenes Holz, rot/creme gestreifte Sonnendächer, bunte Segel),
// "spieler" (wie deine Gebäude: Holz mit dunklem Schindeldach, Gold und blau-goldene Wimpel),
// "raben" (Rabenclan: verkohltes Holz, schwarz/blutrote Tücher, Pfähle mit roten Spitzen, Rabenbanner),
// "frost" (eingefroren: Schnee und Reif, keine Schiffe).

const LIN = "rgba(28,18,10,0.6)";
const GOLD = "#e6bc52";

const STILE = {
  frei: {
    holz: { l: "#a37a48", r: "#765330", t: "#c79a5e" }, pfosten: "#6f4c2a", wand: "#8a6238", plank: ["#b9824d", "#a97a46"],
    streifen: [["#b8402e", "#e8dfc6"], ["#d19a2e", "#efe3c4"]], rumpf: { l: "#9a6e3e", r: "#6f4c2a" }, deck: "#5b4126", rand: "#c9a05a",
    segel: [["#b8402e", "#efe3c4"], ["#3f6aa0", "#efe3c4"], ["#d19a2e", "#9a4a2e"]], band: ["#b8402e", "#3f6aa0", "#d19a2e"], wimpel: ["#b8402e", "#efe3c4"],
  },
  spieler: {
    holz: { l: "#a37a48", r: "#765330", t: "#c79a5e" }, pfosten: "#6f4c2a", wand: "#8a6238", plank: ["#b9824d", "#a97a46"],
    dach: { l: "#6b4a2e", r: "#4b3220" }, streifen: [["#6b4a2e", "#7a5236"]], rumpf: { l: "#a37a48", r: "#765330" }, deck: "#5b4126", rand: GOLD,
    segel: [["#efe3c4", "#e6bc52"]], band: [GOLD, GOLD, GOLD], wimpel: ["#3f6aa0", GOLD], gold: true,
  },
  raben: {
    holz: { l: "#4a3a34", r: "#2f2420", t: "#5a463c" }, pfosten: "#241a16", wand: "#2a1f1b", plank: ["#4a3a34", "#3d2f2a"],
    dach: { l: "#524044", r: "#382a2e" }, streifen: [["#b3261e", "#1c1a1e"], ["#1c1a1e", "#8a1f18"]], rumpf: { l: "#4a3a34", r: "#2f2420" }, deck: "#1f1613", rand: "#7a1c16",
    segel: [["#1c1a1e", "#b3261e"]], band: ["#b3261e", "#b3261e", "#b3261e"], wimpel: ["#b3261e", "#1c1a1e"], raben: true,
  },
  frost: {
    holz: { l: "#8e98a0", r: "#667078", t: "#a9b4bc" }, pfosten: "#56606a", wand: "#6a747c", plank: ["#a9b4bc", "#98a4ac"],
    streifen: [["#9fb2c2", "#dce6ee"], ["#8da3b6", "#cfdbe6"]], rumpf: { l: "#8e98a0", r: "#667078" }, deck: "#4a545c", rand: "#c4d0d8",
    segel: [["#cfdbe6", "#9fb2c2"]], band: ["#8da3b6", "#8da3b6", "#8da3b6"], wimpel: ["#9fb2c2", "#dce6ee"], schnee: true,
  },
};
// Besitz + Frostland -> Stil
export function stilFuer(besitz, frost) { return frost ? "frost" : besitz === "spieler" ? "spieler" : besitz === "gegner" ? "raben" : "frei"; }

// ---------- Zeichenhilfen (u, v, z in Pixeln; z = Höhe) ----------
let C = null, RO = 0;   // RO = Schräglage (Schaukeln) in Bildpunkten je Höhenpixel
const px = (u, v, z) => [u - v + z * RO, (u + v) * 0.5 - z];

function poly(pts, fill, lin = LIN, lw = 0.6) {
  C.beginPath();
  for (let i = 0; i < pts.length; i++) { const q = px(pts[i][0], pts[i][1], pts[i][2]); if (i) C.lineTo(q[0], q[1]); else C.moveTo(q[0], q[1]); }
  C.closePath();
  C.fillStyle = fill; C.fill();
  if (lin) { C.strokeStyle = lin; C.lineWidth = lw; C.stroke(); }
}
function sl(segs, farbe, breite) {
  C.beginPath();
  for (const s of segs) { const a = px(s[0], s[1], s[2]), b = px(s[3], s[4], s[5]); C.moveTo(a[0], a[1]); C.lineTo(b[0], b[1]); }
  C.strokeStyle = farbe; C.lineWidth = breite; C.stroke();
}
function box(u0, v0, u1, v1, z0, z1, m, lin = LIN) {
  poly([[u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1]], m.l, lin);
  poly([[u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1]], m.r, lin);
  poly([[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], m.t, lin);
}
function kreis(x, y, r, f) { C.fillStyle = f; C.beginPath(); C.arc(x, y, r, 0, 7); C.fill(); }
const schnee = (pts) => poly(pts, "rgba(244,249,252,0.94)", "rgba(150,170,186,0.6)", 0.5);
function zacken(a, b, v, z, n, farbe) {   // kleine Zipfel am Saum (Vordach/Tuch)
  const w = (b - a) / n;
  for (let i = 0; i < n; i++) poly([[a + i * w, v, z], [a + (i + 1) * w, v, z], [a + (i + 0.5) * w, v + 0.2, z - 1.6]], farbe, "rgba(28,18,10,0.45)");
}
function wimpelXY(x, y, h, S, t, anim) {   // Wimpel (2 Farben), weht leicht
  C.strokeStyle = "#4b3220"; C.lineWidth = 1; C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - h); C.stroke();
  const w = anim ? Math.sin(t / 240) * 1.2 : 0;
  C.fillStyle = S.wimpel[0]; C.strokeStyle = "rgba(20,30,60,0.7)"; C.lineWidth = 0.4;
  C.beginPath(); C.moveTo(x, y - h); C.lineTo(x + 8 + w, y - h + 1.6 + w * 0.3); C.lineTo(x, y - h + 3.6); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = S.wimpel[1]; C.beginPath(); C.moveTo(x + 0.4, y - h + 1.1); C.lineTo(x + 4 + w * 0.5, y - h + 1.5 + w * 0.2); C.lineTo(x + 0.4, y - h + 2.6); C.closePath(); C.fill();
}
function rabenBanner(x, y, h, t, anim) {   // Rabenclan-Banner: roter Stoff mit schwarzem Raben
  const sw = anim ? Math.sin(t / 420) * 0.9 : 0;
  C.strokeStyle = "#2b1c10"; C.lineWidth = 1.2;
  C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - h); C.moveTo(x - 0.5, y - h + 1); C.lineTo(x + 7, y - h + 1); C.stroke();
  const x0 = x + 0.6, x1 = x + 6.4, y0 = y - h + 1.6, y1 = y - h + 11;
  C.fillStyle = "#c8503c"; C.strokeStyle = "rgba(30,6,4,0.85)"; C.lineWidth = 0.6;
  C.beginPath(); C.moveTo(x0, y0); C.lineTo(x1, y0 + sw * 0.3); C.lineTo(x1 + sw * 0.5, y1 - 1); C.lineTo((x0 + x1) / 2 + sw * 0.3, y1 - 3); C.lineTo(x0, y1 - 0.6); C.closePath(); C.fill(); C.stroke();
  const rx = (x0 + x1) / 2 + 0.2, ry = y0 + 4;
  C.fillStyle = "#14121a";
  C.beginPath(); C.ellipse(rx, ry, 2.1, 1.2, -0.25, 0, 7); C.fill();
  C.beginPath(); C.arc(rx + 2, ry - 1.2, 0.9, 0, 7); C.fill();
  C.beginPath(); C.moveTo(rx + 2.8, ry - 1.5); C.lineTo(rx + 4.2, ry - 1.1); C.lineTo(rx + 2.8, ry - 0.8); C.closePath(); C.fill();
  C.beginPath(); C.moveTo(rx - 0.5, ry - 0.4); C.lineTo(rx - 1.2, ry - 3.3); C.lineTo(rx + 1.3, ry - 0.7); C.closePath(); C.fill();
}
function pfahl(u, v, S, h = 7) {   // Rabenclan: angespitzter Pfahl mit blutroter Spitze
  sl([[u, v, 0, u, v, h - 2]], S.pfosten, 1.7);
  const a = px(u, v, h - 2), b = px(u, v, h + 1.6);
  C.fillStyle = "#b3261e"; C.beginPath(); C.moveTo(a[0] - 0.9, a[1]); C.lineTo(b[0], b[1]); C.lineTo(a[0] + 0.9, a[1]); C.closePath(); C.fill();
}

// ---------- Steg ----------
// ax: 0 = Steg verläuft entlang u (+x), 1 = entlang v (+y); rolle: "wurzel" (Landkachel), "mitte" oder "ende" (letzte Wasserkachel)
export function zeichneStegKachel(ctx, sx, sy, ax, rolle, stil, t) {
  const S = STILE[stil] || STILE.frei;
  C = ctx; RO = 0; ctx.save(); ctx.translate(sx, sy);
  const hw = 3.6, a0 = -8.2, a1 = 8.2;
  // Querachse c (über den Steg) und Längsachse l (entlang)
  const P = ax === 0 ? (l, c, z) => [l, c, z] : (l, c, z) => [c, l, z];
  const quad = (l0, l1, c0, c1, z) => [P(l0, c0, z), P(l1, c0, z), P(l1, c1, z), P(l0, c1, z)];
  if (rolle === "wurzel") {   // am Ufer: flacher Bohlenbelag auf dem Boden
    poly(quad(a0, a1, -hw, hw, 1.2), S.plank[0], LIN);
    for (let i = 0; i < 4; i++) { const l = a0 + (i + 1) * (a1 - a0) / 4; sl([[...P(l, -hw, 1.2), ...P(l, hw, 1.2)]], "rgba(40,24,10,0.42)", 0.6); }
  } else {
    const zt = 3.4;
    // Schatten auf dem Wasser
    poly(quad(a0, a1, -hw - 1.4, hw + 2.2, 0), "rgba(10,25,40,0.28)", null);
    // Pfähle unter dem Deck (im Wasser)
    for (const c of [-hw + 0.6, hw - 0.6]) sl([[...P(-7.4, c, -2.5), ...P(-7.4, c, zt)]], S.pfosten, 1.5);
    // Seitenwand (vorn sichtbar) + Stirn am Ende
    if (ax === 0) poly([[a0, hw, 0.6], [a1, hw, 0.6], [a1, hw, zt], [a0, hw, zt]], S.holz.l, LIN);
    else poly([[hw, a0, 0.6], [hw, a1, 0.6], [hw, a1, zt], [hw, a0, zt]], S.holz.r, LIN);
    if (rolle === "ende") { if (ax === 0) poly([[a1, -hw, 0.6], [a1, hw, 0.6], [a1, hw, zt], [a1, -hw, zt]], S.holz.r, LIN); else poly([[-hw, a1, 0.6], [hw, a1, 0.6], [hw, a1, zt], [-hw, a1, zt]], S.holz.l, LIN); }
    // Deck: Bohlen quer
    for (let i = 0; i < 4; i++) { const l0 = a0 + i * (a1 - a0) / 4, l1 = a0 + (i + 1) * (a1 - a0) / 4; poly(quad(l0, l1, -hw, hw, zt), S.plank[i % 2], "rgba(40,24,10,0.5)", 0.5); }
    // Poller / Pfosten an den Ecken
    const post = (l, c) => { sl([[...P(l, c, zt), ...P(l, c, zt + 4.2)]], S.pfosten, 1.5); const q = px(...P(l, c, zt + 4.4)); kreis(q[0], q[1], 1.1, S.holz.t); };
    if (rolle === "ende") { post(6.4, -hw + 0.6); post(6.4, hw - 0.6); }
    else { post(0, hw - 0.6); }
    if (rolle === "ende") {   // aufgerolltes Tau
      const q = px(...P(1.5, -hw + 1.2, zt + 0.4));
      C.strokeStyle = "#d3c08a"; C.lineWidth = 0.8; C.beginPath(); C.ellipse(q[0], q[1], 2.2, 1.1, 0, 0, 7); C.stroke(); C.beginPath(); C.ellipse(q[0], q[1] - 0.8, 1.5, 0.7, 0, 0, 7); C.stroke();
    }
    if (S.schnee) { poly(quad(-6, 6, -hw + 0.4, hw - 0.4, zt + 0.2), "rgba(244,249,252,0.7)", null); }
  }
  ctx.restore();
}

// ---------- Marktstand ----------
export function zeichneStand(ctx, sx, sy, variante, stil, t, einfach = false) {
  const S = STILE[stil] || STILE.frei;
  C = ctx; RO = 0; ctx.save(); ctx.translate(sx, sy);
  if (einfach) {
    poly([[-6, -4, 0], [6, -4, 0], [6, 5, 0], [-6, 5, 0]], "rgba(0,0,0,0.16)", null);
    box(-5, -3, 5, 4, 0, 6, S.holz);
    const [c1, c2] = (S.streifen[variante % S.streifen.length]);
    poly([[-6.5, -4.5, 11], [6.5, -4.5, 11], [6.5, 5.5, 8], [-6.5, 5.5, 8]], stil === "spieler" ? S.dach.l : c1, LIN);
    ctx.restore(); return;
  }
  const st = S.streifen[variante % S.streifen.length], st1 = st[0], st2 = st[1];
  poly([[-9, -7, 0], [9, -7, 0], [9, 8, 0], [-9, 8, 0]], "rgba(0,0,0,0.16)", null);
  // Rückwand und hintere Pfosten
  poly([[-6.2, -4.5, 0], [6.2, -4.5, 0], [6.2, -4.5, 14.2], [-6.2, -4.5, 14.2]], S.wand, LIN);
  sl([[-6.2, -4.5, 0, -6.2, -4.5, 15], [6.2, -4.5, 0, 6.2, -4.5, 15]], S.pfosten, 1.4);
  // Waren (Tuchballen/Äpfel) hinter der Theke
  if (!S.schnee) {
    const farben = variante ? ["#d9c9a0", "#7a8f4a", "#b8402e"] : ["#b8402e", "#d19a2e", "#3f6aa0"];
    [-3.5, 0.8, 4.6].forEach((u, i) => { poly([[u - 1.7, -3.8, 0.4], [u + 1.7, -3.8, 0.4], [u + 1.7, -3.8, 6.2], [u - 1.7, -3.8, 6.2]], farben[i], "rgba(28,18,10,0.4)", 0.5); });
  }
  // Theke
  box(-6.5, 0.8, 6.5, 5.6, 0, 4.2, S.holz);
  sl([[-6.5, 5.6, 1.9, 6.5, 5.6, 1.9]], "rgba(40,24,10,0.35)", 0.6);
  if (!S.schnee) {   // Obst/Waren auf der Theke
    for (const [u, f] of [[-3.8, "#b8402e"], [-2.4, "#c9553a"], [-3.1, "#d19a2e"], [2.2, "#7a8f4a"], [3.6, "#8aa055"], [2.9, "#d9c9a0"]]) { const q = px(u, 3.2, 4.2 + 0.9); kreis(q[0], q[1], 1.15, f); }
  } else schnee([[-6.7, 0.6, 4.5], [6.7, 0.6, 4.5], [6.7, 5.8, 4.5], [-6.7, 5.8, 4.5]]);
  // vordere Pfosten
  sl([[-6.2, 6.2, 0, -6.2, 6.2, 11.6], [6.2, 6.2, 0, 6.2, 6.2, 11.6]], S.pfosten, 1.4);
  // Dach
  if (stil === "spieler") {   // Schindel-Satteldach wie bei den Gebäuden, goldener First, blau-goldener Wimpel
    poly([[7.9, -5.8, 12.4], [7.9, 0.4, 17.4], [7.9, 6.9, 12.4]], S.dach.r, LIN);
    poly([[-7.9, 0.4, 17.4], [7.9, 0.4, 17.4], [7.9, 6.9, 12.4], [-7.9, 6.9, 12.4]], S.dach.l, LIN);
    for (let i = 1; i < 4; i++) sl([[-7.9, 0.4 + i * 1.6, 17.4 - i * 1.25, 7.9, 0.4 + i * 1.6, 17.4 - i * 1.25]], "rgba(28,18,10,0.35)", 0.5);
    sl([[-7.9, 0.4, 17.4, 7.9, 0.4, 17.4]], GOLD, 1.1);
    sl([[-7.9, 6.9, 12.4, 7.9, 6.9, 12.4]], "rgba(230,188,82,0.85)", 0.8);
    const q = px(7.9, 0.4, 17.4); wimpelXY(q[0], q[1], 7, S, t, true);
  } else {            // Sonnendach: schräge Streifen von hinten oben nach vorn unten
    const n = 6, a0 = -7.6, a1 = 7.6, w = (a1 - a0) / n;
    for (let i = 0; i < n; i++) poly([[a0 + i * w, -5.2, 15.6], [a0 + (i + 1) * w, -5.2, 15.6], [a0 + (i + 1) * w, 7.4, 11.2], [a0 + i * w, 7.4, 11.2]], i % 2 ? st2 : st1, LIN);
    for (let i = 0; i < n; i++) { const a = a0 + i * w, b = a + w, f = i % 2 ? st2 : st1; if (stil === "raben") poly([[a, 7.4, 11.2], [b, 7.4, 11.2], [(a + b) / 2, 7.6, 8.4]], f, "rgba(28,18,10,0.45)"); else poly([[a, 7.4, 11.2], [b, 7.4, 11.2], [(a + b) / 2, 7.6, 9.6]], f, "rgba(28,18,10,0.45)"); }
    sl([[a1, -5.2, 15.6, a1, 7.4, 11.2]], "rgba(28,18,10,0.55)", 0.8);
    if (S.schnee) {   // Schneedecke und Eiszapfen
      poly([[a0, -5.2, 15.9], [a1, -5.2, 15.9], [a1, 2.6, 13.3], [a0, 2.6, 13.3]], "rgba(244,249,252,0.92)", "rgba(150,170,186,0.55)", 0.5);
      for (let i = 0; i < n; i++) { const q = px(a0 + (i + 0.5) * w, 7.6, 9.8); C.fillStyle = "rgba(210,232,246,0.9)"; C.beginPath(); C.moveTo(q[0] - 0.8, q[1]); C.lineTo(q[0], q[1] + 2.4 + (i % 2) * 1.6); C.lineTo(q[0] + 0.8, q[1]); C.closePath(); C.fill(); }
    }
    if (stil === "raben") { const q = px(6.2, 6.2, 11.6); rabenBanner(q[0], q[1] - 0.5, 9, t, true); }
    else if (stil === "frei") { const q = px(-6.2, 6.2, 11.6); wimpelXY(q[0], q[1], 5.5, S, t, true); }
  }
  if (stil === "raben") { pfahl(-9, 7, S, 7.5); pfahl(9, 7.5, S, 6.5); }
  if (S.schnee) { const q = px(8.5, 6.5, 0); schnee([[-9, 5, 0.8], [-6, 8.4, 0.8], [-9.6, 8.4, 0.8]]); void q; }
  ctx.restore();
}

// ---------- Kran ----------
// (dx, dy) = Richtung des Stegs; der Ausleger reicht über die erste Stegkachel
export function zeichneKran(ctx, sx, sy, dx, dy, stil, t) {
  const S = STILE[stil] || STILE.frei;
  C = ctx; RO = 0; ctx.save(); ctx.translate(sx, sy);
  const fu = dx * 16, fv = dy * 16;   // Länge einer Kachel in u/v
  const nu = -dy, nv = dx;            // quer zum Steg
  poly([[-6, -6, 0], [6, -6, 0], [6, 6, 0], [-6, 6, 0]], "rgba(0,0,0,0.16)", null);
  box(-5, -5, 5, 5, 0, 1.8, S.holz);                                                       // Fundament
  const M = [0, 0], zm = 25;
  // Stützen (A-Rahmen) und Mast
  sl([[-4.5 * dx + 4 * nu, -4.5 * dy + 4 * nv, 1.8, 0, 0, 15], [-4.5 * dx - 4 * nu, -4.5 * dy - 4 * nv, 1.8, 0, 0, 15]], S.pfosten, 1.3);
  sl([[0, 0, 1.8, M[0], M[1], zm]], S.holz.r, 2.8);
  sl([[0, 0, 1.8, M[0], M[1], zm]], S.holz.l, 1.4);
  // Gegenausleger mit Gewicht
  sl([[M[0], M[1], zm - 2.5, -5.5 * dx, -5.5 * dy, zm - 2.5]], S.pfosten, 1.6);
  box(-7.2 * dx - 1.5, -7.2 * dy - 1.5, -7.2 * dx + 1.5, -7.2 * dy + 1.5, zm - 8, zm - 3, S.holz);
  sl([[-5.5 * dx, -5.5 * dy, zm - 2.5, -7.2 * dx, -7.2 * dy, zm - 3]], S.pfosten, 0.7);
  // Ausleger über das Wasser (nach +d) mit Strebe
  const tu = fu * 0.97, tv = fv * 0.97;
  sl([[M[0], M[1], zm, tu, tv, zm - 1.5]], S.pfosten, 2.1);
  sl([[M[0], M[1], zm - 11, tu * 0.62, tv * 0.62, zm - 1.9]], S.holz.r, 1.1);
  const tip = px(tu, tv, zm - 1.5); kreis(tip[0], tip[1], 1.5, S.holz.t);
  // Last: schwingt quer zum Steg
  const sw = Math.sin(t / 900) * 1.3;
  const lu = tu + nu * sw, lv = tv + nv * sw, lz = 11 + Math.sin(t / 1400) * 0.9;
  sl([[tu, tv, zm - 1.5, lu, lv, lz + 4.2]], "rgba(235,225,195,0.9)", 0.5);
  box(lu - 2.2, lv - 2.2, lu + 2.2, lv + 2.2, lz, lz + 4, { l: "#b58650", r: "#8a6238", t: "#c79a5e" });
  if (S.schnee) { schnee([[lu - 2.4, lv - 2.4, lz + 4.2], [lu + 2.4, lv - 2.4, lz + 4.2], [lu + 2.4, lv + 2.4, lz + 4.2], [lu - 2.4, lv + 2.4, lz + 4.2]]); schnee([[-5.4, -5.4, 2], [5.4, -5.4, 2], [5.4, 5.4, 2], [-5.4, 5.4, 2]]); }
  const top = px(M[0], M[1], zm);
  if (stil === "spieler") wimpelXY(top[0], top[1], 7, S, t, true);
  else if (stil === "raben") rabenBanner(top[0], top[1], 11, t, true);
  else if (stil === "frei") wimpelXY(top[0], top[1], 6, S, t, true);
  ctx.restore();
}

// ---------- Kisten, Fässer, Säcke ----------
export function zeichneKram(ctx, sx, sy, art, stil) {
  const S = STILE[stil] || STILE.frei;
  C = ctx; RO = 0; ctx.save(); ctx.translate(sx, sy);
  const raben = stil === "raben", kalt = stil === "frost";
  if (art === "kiste") {
    const m = raben ? { l: "#4a3a34", r: "#2f2420", t: "#5a463c" } : kalt ? { l: "#98a4ac", r: "#6a747c", t: "#b4bec6" } : { l: "#b58650", r: "#8a6238", t: "#c79a5e" };
    box(-2.4, -2.4, 2.4, 2.4, 0, 4, m);
    sl([[-2.4, 2.4, 0, 2.4, 2.4, 4]], "rgba(60,36,16,0.5)", 0.6);
    if (kalt) schnee([[-2.6, -2.6, 4.1], [2.6, -2.6, 4.1], [2.6, 2.6, 4.1], [-2.6, 2.6, 4.1]]);
  } else if (art === "fass") {
    C.fillStyle = raben ? "#3a2a22" : kalt ? "#7e8a92" : "#7a5230"; C.strokeStyle = LIN; C.lineWidth = 0.5;
    C.beginPath(); C.moveTo(-2.3, -5.6); C.lineTo(-3, -2.8); C.lineTo(-2.3, 0); C.lineTo(2.3, 0); C.lineTo(3, -2.8); C.lineTo(2.3, -5.6); C.closePath(); C.fill(); C.stroke();
    C.fillStyle = kalt ? "#f0f6fa" : raben ? "#4a3a34" : "#a9794a"; C.beginPath(); C.ellipse(0, -5.6, 2.3, 1.1, 0, 0, 7); C.fill(); C.stroke();
    C.strokeStyle = raben ? "#b3261e" : "#3a281a"; C.lineWidth = 0.7; C.beginPath(); C.moveTo(-2.8, -4.2); C.lineTo(2.8, -4.2); C.moveTo(-2.8, -1.5); C.lineTo(2.8, -1.5); C.stroke();
  } else {
    C.fillStyle = raben ? "#6b5a4e" : kalt ? "#e4edf2" : "#d9c9a0"; C.strokeStyle = LIN; C.lineWidth = 0.5; C.beginPath(); C.ellipse(0, -2, 2.2, 2.5, 0, 0, 7); C.fill(); C.stroke();
    C.fillStyle = "#8a6238"; C.fillRect(-1.2, -4.5, 2.4, 0.9);
  }
  ctx.restore();
}

// ---------- Handelsschiff (Knorr mit einem Rahsegel) ----------
// o: { kurs (Winkel in Kachelkoordinaten), var, stil, t (ms), fahrt (true = in Fahrt), einfach, eigen }
// o.eigen: das eigene Schiff des Spielers (Kai-Hafen): tiefblaues Segel mit Goldrand und Goldring, langer Wimpel, Schilde an der Bordwand
const N_RUMPF = 10;
// Händlerschiff (Knarr): kürzer, bauchiger, höhere Bordwand, KEINE Schilde, Segel mit Streifen in Erdtönen (braun-beige / rot-weiß), Kisten und Fässer an Deck.
// Eigene Schiffe (o.eigen: blau-golden mit Schilden, Langschiff) behalten ihre Optik. Gezeichnet wird ein Händlerschiff überall dort, wo o.eigen nicht gesetzt ist.
const ERDE = [["#b8402e", "#efe3c4"], ["#8a5a32", "#e6d3a8"], ["#a8452e", "#e8dcc0"]], ERDE_BAND = ["#b8402e", "#8a5a32", "#d19a2e"];
const L_KNARR = 21, B_KNARR = 7.8;
const L_RUMPF = 25, B_RUMPF = 5.6;   // Länge und halbe Breite in Pixeln (kleiner als ein Kriegs-Langschiff)
// o.merk: je Schiff ein dauerhaftes Objekt – Entscheidungen, die an einem Grenzwinkel kippen (was liegt vorn/hinten),
// wechseln erst mit Abstand zur Grenze (Hysterese). Ohne das flackerten Mast/Segel/Bordwand beim Schaukeln am Steg
// (gemeldet 16.12.2026, iPad: „die Masten flackern komplett“ – bis zu 591 Wechsel in 2 min).
const SPIELERBLAU = "#3f6aa0";   // Spielerfarbe (wie die Wimpel)
const HYST = 0.15;
function kippe(merk, name, wert) {
  if (!merk) return wert > 0;
  const alt = merk[name];
  const neu = alt === undefined ? wert > 0 : alt ? wert > -HYST : wert > HYST;
  merk[name] = neu; return neu;
}
export function zeichneHandelsschiff(ctx, sx, sy, o) {
  const S = STILE[o.stil] || STILE.frei, t = o.t, v = o.var | 0;
  C = ctx; ctx.save(); ctx.translate(sx, sy);
  const fx = Math.cos(o.kurs), fy = Math.sin(o.kurs), nx = -fy, ny = fx;
  const bob = Math.sin(t / 640 + v * 2.1) * 0.7;
  RO = Math.sin(t / 830 + v * 1.3) * 0.045 + (o.fahrt ? 0.015 : 0);   // leichtes Schaukeln (Krängung)
  const A = (a, b, z) => [fx * a + nx * b, fy * a + ny * b, z + bob];
  const knarr = !o.eigen && !o.krieg, erde = knarr && (o.stil === "frei" || o.stil === "spieler");
  const hl = (knarr ? L_KNARR : L_RUMPF) / 2;
  const ws = (q) => (knarr ? B_KNARR : B_RUMPF) * Math.pow(Math.max(0.0001, 1 - q * q), knarr ? 0.46 : 0.62) * (1 - 0.1 * q) + 0.5;     // Breite (bauchig, hinten etwas voller)
  const zs = (q) => (knarr ? 5.0 + 2.6 * q * q + (q > 0 ? 1.1 * q * q * q : 0) : 5.4 + 3.4 * q * q + (q > 0 ? 1.6 * q * q * q : 0));                                // Höhe der Reling (Bug und Heck steigen auf)
  const pts = [];
  for (let i = 0; i <= N_RUMPF; i++) { const q = -1 + 2 * i / N_RUMPF; pts.push({ q, a: q * hl, w: ws(q), z: zs(q) }); }
  const wdt = (p) => p.w * 0.74;
  if (o.einfach) {   // weit weg: nur Rumpf-Umriss und ein heller Segelfleck
    C.fillStyle = "rgba(10,25,40,0.22)"; C.beginPath(); for (let i = 0; i < pts.length; i++) { const p = px(...A(pts[i].a, pts[i].w + 1, 0)); if (i) C.lineTo(p[0], p[1]); else C.moveTo(p[0], p[1]); } for (let i = pts.length - 1; i >= 0; i--) { const p = px(...A(pts[i].a, -pts[i].w - 1, 0)); C.lineTo(p[0], p[1]); } C.closePath(); C.fill();
    const rim = []; for (const p of pts) rim.push(A(p.a, p.w, p.z)); for (let i = pts.length - 1; i >= 0; i--) rim.push(A(pts[i].a, -pts[i].w, pts[i].z));
    poly(rim, S.rumpf.l, LIN, 0.7);
    poly([A(1, 0, 9), A(1, 0, 27), A(1 + 6, 6, 27), A(1 + 6, 6, 9)].map((p, i) => i ? p : p), o.eigen ? SPIELERBLAU : S.segel[v % S.segel.length][0], LIN, 0.6);
    if (o.eigen) { const q = px(...A(4, 3, 18)); C.strokeStyle = GOLD; C.lineWidth = 1.4; C.beginPath(); C.arc(q[0], q[1], 2.2, 0, 7); C.stroke(); }
    ctx.restore(); RO = 0; return;
  }
  // Wasser: Schatten, Schaum am Rumpf, Kielwasser
  C.fillStyle = "rgba(8,22,36,0.26)"; C.beginPath();
  for (let i = 0; i < pts.length; i++) { const p = px(...A(pts[i].a, pts[i].w * 1.15 + 0.8, 0)); if (i) C.lineTo(p[0], p[1]); else C.moveTo(p[0], p[1]); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = px(...A(pts[i].a, -pts[i].w * 1.15 - 0.8, 0)); C.lineTo(p[0], p[1]); }
  C.closePath(); C.fill();
  C.strokeStyle = "rgba(235,248,255,0.5)"; C.lineWidth = 0.7;
  C.beginPath();
  for (let i = 0; i < pts.length; i++) { const p = px(...A(pts[i].a, pts[i].w * 0.85 + 0.4, 0.2)); if (i) C.lineTo(p[0], p[1]); else C.moveTo(p[0], p[1]); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = px(...A(pts[i].a, -pts[i].w * 0.85 - 0.4, 0.2)); C.lineTo(p[0], p[1]); }
  C.closePath(); C.stroke();
  if (o.fahrt) {   // Bugwelle und Kielwasser (Deckkraft der Karte beibehalten: Fernfahrer verblassen auf See)
    const ga0 = C.globalAlpha;
    C.strokeStyle = "rgba(235,248,255,0.4)"; C.lineWidth = 0.8;
    for (const s of [-1, 1]) { const a = px(...A(hl * 0.55, s * 3.6, 0.2)), b = px(...A(hl * 0.1, s * 8, 0.2)); C.beginPath(); C.moveTo(a[0], a[1]); C.lineTo(b[0], b[1]); C.stroke(); }
    for (const [k, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const w = (Math.sin(t / 300 + k * 1.7) * 0.6); const a = px(...A(-hl - 1, s * 2, 0.2)), b = px(...A(-hl - 9 - k * 5, s * (4 + k * 2.2 + w), 0.2)); C.globalAlpha = ga0 * (0.5 - k * 0.2); C.beginPath(); C.moveTo(a[0], a[1]); C.lineTo(b[0], b[1]); C.stroke(); C.globalAlpha = ga0; }
  }
  // Deck (Innenraum)
  const rim = [];
  for (const p of pts) rim.push(A(p.a, p.w, p.z));
  for (let i = pts.length - 1; i >= 0; i--) rim.push(A(pts[i].a, -pts[i].w, pts[i].z));
  poly(rim, S.deck, LIN, 0.7);
  // Fracht an Deck (vor dem Mast, im Heck)
  const kiste = (a, b, h, m) => { const [u, w] = [fx * a + nx * b, fy * a + ny * b]; box(u - 2, w - 2, u + 2, w + 2, zs(a / hl) - 0.4 + bob, zs(a / hl) - 0.4 + h + bob, m, "rgba(28,18,10,0.5)"); };
  const kistenM = o.stil === "raben" ? { l: "#4a3a34", r: "#2f2420", t: "#5a463c" } : { l: "#b58650", r: "#8a6238", t: "#c79a5e" };
  const hinten = kippe(o.merk, "hinten", fx + fy);   // Schiff schaut zum Betrachter: Heck liegt hinten
  const lad = [[-0.55 * hl, 0.9, 3.4], [-0.3 * hl, -1.2, 3.4]];
  const faesser = knarr ? [[0.5 * hl, 1.6, 3.0], [0.62 * hl, -1.5, 3.0], [-0.78 * hl, -0.4, 2.8]] : [];   // Fässer vorn und achtern (Knarr)
  if (!hinten) lad.reverse();
  for (const [a, b, h] of lad) kiste(a, b, h, kistenM);
  for (const [a, b, h] of faesser) kiste(a, b, h, { l: "#7a5230", r: "#5a3a20", t: "#94683c" });
  // nahe Bordwand (die dem Betrachter zugewandte Seite)
  const sv = kippe(o.merk, "seite", nx + ny) ? 1 : -1;
  const links = kippe(o.merk, "links", ny - nx), hell = sv > 0 ? links : !links;   // Außenseite zeigt nach links -> hell
  const wand = hell ? S.rumpf.l : S.rumpf.r;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1];
    poly([A(p.a, sv * p.w, p.z), A(q.a, sv * q.w, q.z), A(q.a, sv * wdt(q), 0), A(p.a, sv * wdt(p), 0)], wand, "rgba(28,18,10,0.5)", 0.5);
  }
  // Bordgang (Farbband) und Reling-Kante
  const band = erde ? ERDE_BAND[v % ERDE_BAND.length] : S.band[v % S.band.length];
  C.beginPath(); for (let i = 0; i < pts.length; i++) { const p = pts[i], z = Math.max(1.2, p.z - 2.6), pp = px(...A(p.a, sv * (p.w * 0.95 + 0.05), z)); if (i) C.lineTo(pp[0], pp[1]); else C.moveTo(pp[0], pp[1]); }
  C.strokeStyle = band; C.lineWidth = 1.5; C.stroke();
  C.beginPath(); for (let i = 0; i < pts.length; i++) { const p = pts[i], pp = px(...A(p.a, sv * p.w, p.z)); if (i) C.lineTo(pp[0], pp[1]); else C.moveTo(pp[0], pp[1]); }
  C.strokeStyle = S.rand; C.lineWidth = 1; C.stroke();
  C.beginPath(); for (let i = 0; i < pts.length; i++) { const p = pts[i], pp = px(...A(p.a, -sv * p.w, p.z)); if (i) C.lineTo(pp[0], pp[1]); else C.moveTo(pp[0], pp[1]); }
  C.strokeStyle = "rgba(28,18,10,0.7)"; C.lineWidth = 0.7; C.stroke();
  if (o.eigen || o.krieg) for (let i = 1; i < pts.length - 1; i += 2) {   // runde Schilde an der Bordwand (eigen: blau/gold im Wechsel, Rabenschiff: rot/schwarz)
    const p = pts[i], q = px(...A(p.a, sv * (p.w * 0.97 + 0.1), Math.max(2.2, p.z - 2)));
    C.fillStyle = o.krieg ? ((i >> 1) % 2 ? "#b3261e" : "#1c1a1e") : (i >> 1) % 2 ? GOLD : SPIELERBLAU; C.strokeStyle = LIN; C.lineWidth = 0.5;
    C.beginPath(); C.arc(q[0], q[1], 1.9, 0, 7); C.fill(); C.stroke();
    C.fillStyle = o.krieg ? ((i >> 1) % 2 ? "#1c1a1e" : "#b3261e") : (i >> 1) % 2 ? SPIELERBLAU : GOLD; C.beginPath(); C.arc(q[0], q[1], 0.7, 0, 7); C.fill();
  }
  // Vor-/Achtersteven
  sl([[...A(hl - 0.2, 0, zs(1)), ...A(hl + 2.4, 0, zs(1) + 4.6)]], S.rand, 1.5);
  sl([[...A(-hl + 0.2, 0, zs(-1)), ...A(-hl - 1.2, 0, zs(-1) + 4)]], S.rand, 1.5);
  if (o.stil === "raben") { const q = px(...A(hl + 2.4, 0, zs(1) + 4.8)); C.fillStyle = "#b3261e"; C.beginPath(); C.arc(q[0], q[1], 1, 0, 7); C.fill(); }
  // Mast, Rah, Segel
  const am = hl * 0.1, zy = 25, zf = 12.5, sw = 7.6;
  const tau = Math.atan2(-1, 1), nuw = o.kurs + Math.PI / 2;   // Rah möglichst quer über den Bildschirm
  // Drehung der Rah zum Betrachter (bis 0,87), damit das Segel gut zu sehen ist. Die Rah ist eine Linie (π-periodisch):
  // An der Grenze kann sie auf beide Seiten drehen – früher sprang sie dort bei jedem Schaukeln von −0,87 auf +0,87
  // (Flackern). Jetzt bleibt sie auf ihrer Seite, bis das Schiff 0,3 rad über die Grenze hinaus gedreht hat.
  let d0 = ((tau - nuw) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2;
  if (o.merk && o.merk.dRah !== undefined) for (const k of [-Math.PI, Math.PI]) {
    if (Math.abs(d0 + k - o.merk.dRah) < Math.abs(d0 - o.merk.dRah) && Math.abs(d0 + k) < Math.PI / 2 + 0.3) d0 += k;
  }
  if (o.merk) o.merk.dRah = d0;
  const dl = Math.max(-0.87, Math.min(0.87, d0));
  const ya = nuw + dl, yx = Math.cos(ya), yy = Math.sin(ya);
  let px_ = -yy, py_ = yx; if (px_ * fx + py_ * fy < 0) { px_ = -px_; py_ = -py_; }   // Bauchrichtung = nach vorn
  const mu = fx * am, mv = fy * am;
  const segelHinter = kippe(o.merk, "segel", fx + fy);   // Segelbauch zeigt zum Betrachter: Segel liegt vor dem Mast
  const sg = erde ? ERDE[v % ERDE.length] : S.segel[v % S.segel.length], NS = 8;
  const mast = () => sl([[mu, mv, zs(am / hl) + bob - 1, mu, mv, zy + 3.4 + bob]], o.stil === "raben" ? "#241a16" : "#4b3220", 1.7);
  const segel = () => {
    const bauch = (s, z) => 2.6 * (1 - s * s) * (0.35 + 0.65 * (zy - z) / (zy - zf));
    for (let i = 0; i < NS; i++) {
      const s0 = -1 + 2 * i / NS, s1 = -1 + 2 * (i + 1) / NS;
      const pt = (s, z, br) => [mu + yx * sw * s * br + px_ * bauch(s, z), mv + yy * sw * s * br + py_ * bauch(s, z), z + bob];
      let f = i % 2 ? sg[1] : sg[0];
      if (o.stil === "spieler" && !knarr) f = (i === 3 || i === 4) ? (i === 3 ? "#3f6aa0" : GOLD) : sg[0];
      if (o.eigen) f = (i === 0 || i === NS - 1 || i === 3 || i === 4) ? GOLD : SPIELERBLAU;   // blaues Segel, Goldrand und Goldstreifen mittig
      if (o.stil === "raben") f = (i === 3 || i === 4) ? "#b3261e" : "#1c1a1e";
      if (o.stil === "frost") f = i % 2 ? sg[1] : sg[0];
      poly([pt(s0, zy, 1), pt(s1, zy, 1), pt(s1, zf, 0.93), pt(s0, zf, 0.93)], f, "rgba(28,18,10,0.35)", 0.4);
    }
    // Rah (oben), Saum
    sl([[mu - yx * (sw + 1.4), mv - yy * (sw + 1.4), zy + 0.4 + bob, mu + yx * (sw + 1.4), mv + yy * (sw + 1.4), zy + 0.4 + bob]], o.stil === "raben" ? "#241a16" : "#5e4228", 1.4);
    if (o.eigen) {   // goldener Ring auf dem Segel
      const q = px(mu + px_ * 2.2, mv + py_ * 2.2, 19 + bob);
      C.strokeStyle = LIN; C.lineWidth = 3.2; C.beginPath(); C.arc(q[0], q[1], 2.6, 0, 7); C.stroke();
      C.strokeStyle = SPIELERBLAU; C.lineWidth = 2; C.beginPath(); C.arc(q[0], q[1], 2.6, 0, 7); C.stroke();
      C.strokeStyle = GOLD; C.lineWidth = 1.2; C.beginPath(); C.arc(q[0], q[1], 2.6, 0, 7); C.stroke();
    }
    if (o.stil === "raben") {   // Rabe auf dem Segel
      const q = px(mu + px_ * 1.6, mv + py_ * 1.6, 19 + bob);
      C.fillStyle = "#e8dfc6"; C.beginPath(); C.ellipse(q[0], q[1], 1.9, 1.1, -0.25, 0, 7); C.fill();
      C.beginPath(); C.arc(q[0] + 1.8, q[1] - 1.1, 0.8, 0, 7); C.fill();
      C.beginPath(); C.moveTo(q[0] - 0.4, q[1] - 0.3); C.lineTo(q[0] - 1, q[1] - 3); C.lineTo(q[0] + 1.1, q[1] - 0.6); C.closePath(); C.fill();
    }
  };
  if (segelHinter) { mast(); segel(); } else { segel(); mast(); }
  // Wimpel am Masttop, weht nach achtern
  {
    const w = Math.sin(t / 260 + v) * 1.1, top = px(mu, mv, zy + 3.6 + bob), back = px(-fx * 7, -fy * 7, 0);
    if (o.eigen) {   // langer blau-goldener Wimpel mit Schwalbenschwanz
      const L = 2.1, wl = Math.sin(t / 220 + v) * 1.6, ex = top[0] + back[0] * L, ey = top[1] + back[1] * L + wl;
      C.strokeStyle = LIN; C.lineWidth = 0.5;
      C.fillStyle = SPIELERBLAU; C.beginPath(); C.moveTo(top[0], top[1]); C.lineTo(ex, ey - 1.2); C.lineTo(ex - back[0] * 0.25, ey + 0.8); C.lineTo(ex, ey + 2.8); C.lineTo(top[0], top[1] + 3.6); C.closePath(); C.fill(); C.stroke();
      C.fillStyle = GOLD; C.beginPath(); C.moveTo(top[0], top[1] + 1.1); C.lineTo(top[0] + back[0] * L * 0.6, top[1] + back[1] * L * 0.6 + wl * 0.6 + 0.4); C.lineTo(top[0], top[1] + 2.5); C.closePath(); C.fill();
    } else {
    C.fillStyle = S.wimpel[0]; C.strokeStyle = "rgba(20,10,10,0.6)"; C.lineWidth = 0.4;
    C.beginPath(); C.moveTo(top[0], top[1]); C.lineTo(top[0] + back[0] * 0.75, top[1] + back[1] * 0.75 + w); C.lineTo(top[0], top[1] + 2.6); C.closePath(); C.fill(); C.stroke();
    C.fillStyle = S.wimpel[1]; C.beginPath(); C.moveTo(top[0], top[1] + 0.5); C.lineTo(top[0] + back[0] * 0.35, top[1] + back[1] * 0.35 + w * 0.5); C.lineTo(top[0], top[1] + 1.8); C.closePath(); C.fill();
    }
  }
  // Wanten zum Bug und Heck
  sl([[mu, mv, zy + 2, ...A(hl - 0.5, 0, zs(1))], [mu, mv, zy + 2, ...A(-hl + 0.4, 0, zs(-1))]], "rgba(70,50,30,0.55)", 0.5);
  ctx.restore(); RO = 0;
}
