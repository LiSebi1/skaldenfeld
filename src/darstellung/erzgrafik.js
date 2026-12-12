// Erzbrocken auf der Karte (Kupfer, Zinn, Eisen, Gluterz) – selbst gezeichnet, Canvas 2D.
// zeichneErzBrocken(g, o): g ist bereits auf den Fußpunkt verschoben und skaliert (Ursprung = Bodenmitte des Brockens,
// y nach oben negativ). Platzbedarf: Breite ≈ ±10, Höhe bis ≈ −16 (je nach o.v). Den Schatten zeichnet der Aufrufer.
// o = { erz: "kupfer"|"zinn"|"eisen"|"glut", v: 0..1, v2: 0..1 (feste Abwandlung je Brocken), kalt: Schnee, raben: verbranntes Land }
// v = Größe/Form des Felsens, v2 = Spiegelung + Lage der Adern + ob ein zweiter kleiner Brocken daneben liegt.
// Leistung: je Brocken nur ≈ 9–13 fill/stroke, keine Farbverläufe, kein Schattenwurf – wird jedes Bild gezeichnet.

// Farben je Erz: Fels dunkel, Fels hell (Oberseite), Linienfarbe passt zu den Rohstoff-Symbolen (icons/rohstoffe)
const ERZ_FARBEN = {
  kupfer: { fels: "#5f5a52", hell: "#8c887c" },
  zinn: { fels: "#4a4d54", hell: "#757c88" },
  eisen: { fels: "#74382a", hell: "#a85a40" },
  glut: { fels: "#2a2222", hell: "#4a3e3c" },
};
const KONTUR = "#1c120a";

// Eckpunkte (flache Liste x,y,x,y …) als Teilpfad anhängen (kein beginPath/fill hier)
function eck(g, p, m) {
  g.moveTo(p[0] * m, p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * m, p[i + 1]);
  g.closePath();
}

export function zeichneErzBrocken(g, o = {}) {
  const erz = ERZ_FARBEN[o.erz] ? o.erz : "kupfer";
  const C = ERZ_FARBEN[erz];
  const v = o.v || 0, v2 = o.v2 || 0;
  const m = v2 < 0.5 ? 1 : -1;            // Spiegelung der Lage der Adern
  const w = 8 + v * 2;                    // halbe Breite 8..10
  const h = 12 + v * 4;                   // Höhe 12..16
  const k = (v2 - 0.5) * 3;               // Gipfel seitlich verschoben
  // Umriss des Felsens
  const rumpf = [-w, 0, -w + 1.2, -h * 0.55, -w * 0.4 + k * 0.5, -h, w * 0.25 + k, -h * 0.92, w - 0.8, -h * 0.5, w, 0, w * 0.45, 0.8, -w * 0.5, 0.8];
  g.lineJoin = "round";

  // 1) Fels + 2) bei verbranntem Land ruß-dunkler
  g.fillStyle = C.fels; g.beginPath(); eck(g, rumpf, 1); g.fill();
  if (o.raben) { g.fillStyle = "rgba(20,12,8,0.38)"; g.fill(); }
  // 3) helle Oberseite (links oben beleuchtet) – bei Schnee etwas kühler
  g.fillStyle = C.hell; g.globalAlpha = o.raben ? 0.65 : 1;
  g.beginPath(); eck(g, [-w + 1.2, -h * 0.55, -w * 0.4 + k * 0.5, -h, w * 0.25 + k, -h * 0.92, w * 0.5, -h * 0.55, -w * 0.1, -h * 0.4], 1); g.fill();
  g.globalAlpha = 1;
  // 4) Schattenseite rechts unten
  g.fillStyle = "rgba(0,0,0,0.2)"; g.beginPath(); eck(g, [w - 0.8, -h * 0.5, w, 0, w * 0.45, 0.8, w * 0.05, -h * 0.1, w * 0.5, -h * 0.55], 1); g.fill();

  // 5–9) Erz je Art
  if (erz === "kupfer") {
    // grüne Patina-Flecken (Malachit)
    g.fillStyle = "#3fae7a"; g.beginPath();
    eck(g, [-w * 0.6, -h * 0.5, -w * 0.15, -h * 0.72, w * 0.15, -h * 0.55, -w * 0.1, -h * 0.35, -w * 0.5, -h * 0.3], m);
    eck(g, [w * 0.25, -h * 0.28, w * 0.55, -h * 0.4, w * 0.7, -h * 0.2, w * 0.4, -h * 0.1], m);
    g.fill();
    // kupferrote Nuggets
    g.fillStyle = "#e0833a"; g.beginPath();
    eck(g, [w * 0.2, -h * 0.82, w * 0.5, -h * 0.74, w * 0.55, -h * 0.5, w * 0.25, -h * 0.5], m);
    eck(g, [-w * 0.45, -h * 0.2, -w * 0.15, -h * 0.28, -w * 0.05, -h * 0.1, -w * 0.4, -h * 0.05], m);
    g.fill();
    g.strokeStyle = KONTUR; g.lineWidth = 0.6; g.stroke();
    // Glanzlichter: Kupfer warm, Malachit hell
    g.strokeStyle = "#ffd29a"; g.lineWidth = 0.9; g.lineCap = "round"; g.beginPath();
    g.moveTo(w * 0.28 * m, -h * 0.76); g.lineTo(w * 0.42 * m, -h * 0.72); g.moveTo(-w * 0.4 * m, -h * 0.17); g.lineTo(-w * 0.22 * m, -h * 0.22); g.stroke();
    g.strokeStyle = "#a8f0c8"; g.beginPath(); g.moveTo(-w * 0.42 * m, -h * 0.48); g.lineTo(-w * 0.2 * m, -h * 0.6); g.stroke();
  } else if (erz === "zinn") {
    // silbrige, kantige Kristalle (Zinnstein)
    g.fillStyle = "#dfe6ec"; g.beginPath();
    eck(g, [-w * 0.55, -h * 0.3, -w * 0.3, -h * 0.85, -w * 0.05, -h * 0.3], m);
    eck(g, [w * 0.15, -h * 0.25, w * 0.42, -h * 0.68, w * 0.7, -h * 0.25], m);
    eck(g, [-w * 0.1, -h * 0.12, w * 0.05, -h * 0.4, w * 0.2, -h * 0.12], m);
    g.fill();
    // dunklere Flanke je Kristall
    g.fillStyle = "#8d98a6"; g.beginPath();
    eck(g, [-w * 0.3, -h * 0.85, -w * 0.05, -h * 0.3, -w * 0.3, -h * 0.3], m);
    eck(g, [w * 0.42, -h * 0.68, w * 0.7, -h * 0.25, w * 0.42, -h * 0.25], m);
    g.fill();
    g.strokeStyle = KONTUR; g.lineWidth = 0.6; g.stroke();
    // kühle Glanzlichter
    g.strokeStyle = "#ffffff"; g.lineWidth = 0.9; g.lineCap = "round"; g.beginPath();
    g.moveTo(-w * 0.42 * m, -h * 0.4); g.lineTo(-w * 0.32 * m, -h * 0.7); g.moveTo(w * 0.24 * m, -h * 0.32); g.lineTo(w * 0.4 * m, -h * 0.58); g.stroke();
  } else if (erz === "eisen") {
    // metallisch-dunkle Einschlüsse
    g.fillStyle = "#34343c"; g.beginPath();
    eck(g, [-w * 0.6, -h * 0.55, -w * 0.15, -h * 0.75, w * 0.1, -h * 0.5, -w * 0.25, -h * 0.35], m);
    eck(g, [w * 0.2, -h * 0.35, w * 0.65, -h * 0.4, w * 0.7, -h * 0.12, w * 0.3, -h * 0.08], m);
    eck(g, [-w * 0.5, -h * 0.2, -w * 0.3, -h * 0.25, -w * 0.25, -h * 0.07, -w * 0.5, -h * 0.05], m);
    g.fill();
    g.strokeStyle = KONTUR; g.lineWidth = 0.6; g.stroke();
    // Metallglanz + Rostspritzer
    g.strokeStyle = "#a9b0be"; g.lineWidth = 0.9; g.lineCap = "round"; g.beginPath();
    g.moveTo(-w * 0.5 * m, -h * 0.58); g.lineTo(-w * 0.25 * m, -h * 0.7); g.moveTo(w * 0.28 * m, -h * 0.34); g.lineTo(w * 0.55 * m, -h * 0.36); g.stroke();
    g.strokeStyle = "#d98a6a"; g.beginPath(); g.moveTo(w * 0.05 * m, -h * 0.9); g.lineTo(w * 0.15 * m, -h * 0.72); g.moveTo(-w * 0.1 * m, -h * 0.25); g.lineTo(w * 0.05 * m, -h * 0.18); g.stroke();
  } else {
    // glühende Risse: schwarzer Rand, orange Ader, gelber Kern
    g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath();
    g.moveTo(-w * 0.55 * m, -h * 0.75); g.lineTo(-w * 0.2 * m, -h * 0.55); g.lineTo(-w * 0.3 * m, -h * 0.3); g.lineTo(w * 0.05 * m, -h * 0.12);
    g.moveTo(-w * 0.2 * m, -h * 0.55); g.lineTo(w * 0.3 * m, -h * 0.62); g.lineTo(w * 0.6 * m, -h * 0.35);
    g.strokeStyle = KONTUR; g.lineWidth = 3.4; g.stroke();
    g.strokeStyle = "#ff6a1f"; g.lineWidth = 1.9; g.stroke();
    g.strokeStyle = "#ffd45a"; g.lineWidth = 0.7; g.stroke();
    // Glutnest
    g.fillStyle = "#ff8a30"; g.beginPath(); g.arc(w * 0.45 * m, -h * 0.15, 1.6, 0, 7); g.fill();
    // leichter Schein
    g.fillStyle = "rgba(255,110,40,0.16)"; g.beginPath(); g.arc(0, -h * 0.4, 9.5, 0, 7); g.fill();
  }

  // Umriss
  g.strokeStyle = KONTUR; g.lineWidth = 0.9; g.beginPath(); eck(g, rumpf, 1); g.stroke();

  // zweiter kleiner Brocken vorn (nur bei manchen)
  if (v2 > 0.7 || v2 < 0.15) {
    const sx = -m * (w - 3.2);
    const erzF = { kupfer: "#e0833a", zinn: "#dfe6ec", eisen: "#34343c", glut: "#ff7a30" }[erz];
    g.fillStyle = C.fels; g.beginPath(); eck(g, [sx - 3.2, 1.6, sx - 2.4, -3.2, sx + 0.4, -4.6, sx + 3, -2, sx + 3.4, 1.6], 1); g.fill();
    if (o.raben) { g.fillStyle = "rgba(20,12,8,0.38)"; g.fill(); }
    g.strokeStyle = KONTUR; g.lineWidth = 0.8; g.stroke();
    g.fillStyle = erzF; g.beginPath(); g.arc(sx + 0.2, -1.6, 1.3, 0, 7); g.fill();
  }

  // Schnee obenauf
  if (o.kalt) {
    g.fillStyle = "#f4f8fb"; g.beginPath();
    eck(g, [-w + 1.2, -h * 0.55, -w * 0.4 + k * 0.5, -h, w * 0.25 + k, -h * 0.92, w * 0.5, -h * 0.62, w * 0.25, -h * 0.74, w * 0.05, -h * 0.66, -w * 0.15, -h * 0.8, -w * 0.45, -h * 0.66], 1);
    g.fill();
  }
}
