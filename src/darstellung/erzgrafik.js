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

// ---------- Kupfer & Zinn: „Fels mit Adern“ (Wunsch 12.12.2026: die kräftige Fassung war zu wuchtig) ----------
// Form und Größe wie die normalen Felsen (gebietskarte.js „felsen“, ohne Umriss), dazu feine farbige Adern und
// kleine Glanz-Einsprengsel. Manchmal liegt ein kleiner, schlichter Stein daneben (wie bei den Felsen).
const ADER = {
  kupfer: { ader: "#4cc2a0", glanz: "#e08a42" },
  zinn: { ader: "#e4eaf0", glanz: "#ffffff" },
  eisen: { ader: "#b5502e", glanz: "#2a2d33" },   // rostrote Adern, dunkle metallische Einsprengsel
  glut: { ader: "#ff7a30", glanz: "#ffb347" },    // glühende Adern (mit hellem Kern), Glutpunkte
};

// ---------- Eingeschneite Brocken (Frost/Schnee): gemeinsame Bausteine für Felsen (gebietskarte.js) und Erz ----------
// Nur flache Füllungen (kein Verlauf): Stein mit Licht-/Schattenfläche, unregelmäßige Schneekappe, Schneewehe am Fuß.
export const KALT_STEIN = { fels: ["#7d8b9a", "#acb9c6", "#66747f"], nebenfels: ["#74828f", "#a3b0bd", "#5f6d79"] };   // [Fläche, Licht, Schatten]
export function schneeSchatten(g, w) {   // weicher, bläulicher Schlagschatten statt hartem dunklem Oval
  g.fillStyle = "rgba(95,125,160,0.20)"; g.beginPath(); g.ellipse(1.5, 1.6, w * 1.25, w * 0.5, 0, 0, 7); g.fill();
  g.fillStyle = "rgba(95,125,160,0.16)"; g.beginPath(); g.ellipse(1, 1.2, w * 0.9, w * 0.34, 0, 0, 7); g.fill();
}
export function schneeStein(g, ox, w, hh, farben) {   // farben = [Fläche, Licht, Schatten]
  g.fillStyle = farben[0]; g.beginPath(); g.moveTo(ox - w, 0); g.lineTo(ox - w * 0.7, -hh * 0.7); g.lineTo(ox - w * 0.1, -hh); g.lineTo(ox + w * 0.7, -hh * 0.8); g.lineTo(ox + w, 0); g.closePath(); g.fill();
  g.fillStyle = farben[2]; g.beginPath(); g.moveTo(ox + w * 0.1, -hh * 0.4); g.lineTo(ox + w * 0.7, -hh * 0.8); g.lineTo(ox + w, 0); g.lineTo(ox + w * 0.15, 0); g.closePath(); g.fill();
  g.fillStyle = farben[1]; g.beginPath(); g.moveTo(ox - w * 0.7, -hh * 0.7); g.lineTo(ox - w * 0.1, -hh); g.lineTo(ox + w * 0.7, -hh * 0.8); g.lineTo(ox + w * 0.1, -hh * 0.4); g.closePath(); g.fill();
}
// Schneekappe: sitzt auf der Oberkante, unten wellig (je Brocken über r/r2 anders), mit bläulicher Unterkante
export function schneeKappe(g, ox, w, hh, r, r2, dick = 1) {
  const oben = (x) => (x < -0.1 ? -hh * (0.7 + (x + 0.7) / 0.6 * 0.3) : -hh * (1 - (x + 0.1) / 0.8 * 0.2));   // Oberkante (x relativ zu w)
  const d = hh * (0.26 + 0.2 * r2) * dick;
  const xs = [0.74, 0.48, 0.2, -0.1, -0.4, -0.78];
  const ys = xs.map((x, i) => oben(x) + d * (0.45 + 0.7 * Math.abs(Math.sin(r * 7.1 + i * 2.3 + r2 * 5))));
  const pfad = (dy) => {
    g.beginPath();
    g.moveTo(ox - w * 0.8, oben(-0.7) + 0.8 + dy);
    g.lineTo(ox - w * 0.1, -hh - 1.1 + dy); g.lineTo(ox + w * 0.76, oben(0.7) - 0.4 + dy);
    for (let i = 0; i < xs.length - 1; i++) {
      const x1 = ox + xs[i] * w, y1 = ys[i] + dy, x2 = ox + xs[i + 1] * w, y2 = ys[i + 1] + dy;
      g.quadraticCurveTo(x1, y1 + 1.4, (x1 + x2) / 2, (y1 + y2) / 2 + 0.4);
    }
    g.closePath(); g.fill();
  };
  g.fillStyle = "rgba(140,170,200,0.75)"; pfad(1);
  g.fillStyle = "#f3f8fb"; pfad(0);
}
// Schneewehe am Fuß: macht den Übergang zum Boden weich
export function schneeFuss(g, ox, w, r) {
  g.fillStyle = "rgba(150,180,208,0.55)";
  g.beginPath(); g.ellipse(ox - w * 0.45, 1.5, w * 0.6, 2.3, 0, 0, 7); g.ellipse(ox + w * 0.5, 1.8, w * 0.65 + r * 2, 2.5, 0, 0, 7); g.fill();
  g.fillStyle = "#f3f8fb";
  g.beginPath(); g.ellipse(ox - w * 0.45, 0.6, w * 0.6, 2.1, 0, 0, 7); g.ellipse(ox + w * 0.5, 0.9, w * 0.65 + r * 2, 2.3, 0, 0, 7); g.ellipse(ox + (r - 0.5) * w, 1.1, w * 0.4, 1.7, 0, 0, 7); g.fill();
}
// ---------- Brocken im Boden (alle Böden außer Schnee): Kontaktschatten + Bodenband + Bodenmaterial am Fuß ----------
// Nur flache Füllungen. f = { bn: Bodenart, rgb: [r,g,b] Bodenfarbe der Kachel, r, r2: Zufall je Brocken, stein: [Fläche, Licht, Schatten] des Brockens, big: Begleitsteine }
const frac = (x) => x - Math.floor(x);
export function bodenSchatten(g, ox, w) {   // eng und weich direkt unter der Basis, nicht seitlich versetzt
  g.fillStyle = "rgba(25,18,10,0.15)"; g.beginPath(); g.ellipse(ox + 0.3, 1.3, w * 1.15, w * 0.34, 0, 0, 7); g.fill();
  g.fillStyle = "rgba(25,18,10,0.26)"; g.beginPath(); g.ellipse(ox + 0.1, 0.8, w * 0.9, w * 0.21, 0, 0, 7); g.fill();
}
function kiesel(g, x, y, s, farben, q) {   // kleiner Stein, Form je q (0..1) leicht anders
  g.fillStyle = farben[0]; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * (0.6 + q * 0.3), y - s * 0.85); g.lineTo(x + s * 0.2, y - s * (1 + q * 0.3)); g.lineTo(x + s, y - s * 0.4); g.lineTo(x + s * 0.9, y); g.closePath(); g.fill();
  g.fillStyle = farben[1]; g.beginPath(); g.moveTo(x - s * 0.6, y - s * 0.85); g.lineTo(x + s * 0.2, y - s * (1 + q * 0.3)); g.lineTo(x + s, y - s * 0.4); g.lineTo(x - s * 0.1, y - s * 0.35); g.closePath(); g.fill();
}
export function bodenFuss(g, ox, w, f) {
  const R = (i) => frac(Math.sin((f.r * 131.7 + f.r2 * 57.3 + i * 7.31 + ox * 1.7) * 12.9898) * 43758.5453);
  const [r0, g0, b0] = f.rgb, bn = f.bn;
  const mix = (k) => `rgb(${Math.min(255, Math.round(r0 * k))},${Math.min(255, Math.round(g0 * k))},${Math.min(255, Math.round(b0 * k))})`;
  const dunkel = mix(bn === "sand" ? 0.9 : 0.78), mitte = mix(0.95), hell = mix(1.12);
  const n = 5 + Math.floor(R(0) * 2);
  // 1) Bodenband: überdeckt die Unterkante (eingesunken), unregelmäßig je Brocken
  for (let i = 0; i < n; i++) {
    const x = ox + (-1 + 2 * (i + 0.2 + R(i + 1) * 0.6) / n) * w * 1.02, rx = w * (0.26 + R(i + 9) * 0.2), ry = 1.5 + R(i + 17) * 1.3, y = 0.5 - R(i + 3) * 0.5;
    g.fillStyle = dunkel; g.beginPath(); g.ellipse(x, y + 0.5, rx, ry, 0, 0, 7); g.fill();
    g.fillStyle = mitte; g.beginPath(); g.ellipse(x - 0.4, y - 0.1, rx * 0.8, ry * 0.62, 0, 0, 7); g.fill();
  }
  // 2) Bodenmaterial je Boden
  const stein = bn === "fels" ? [mix(1.13), mix(1.34), mix(0.84)] : f.stein;
  if (bn === "gras" || bn === "wald") {   // Grasbüschel wachsen über die Unterkante
    const cs = [mix(0.72), mix(1.0), mix(1.22)], m = 4 + Math.floor(R(30) * 3);
    for (let i = 0; i < m; i++) {
      const x = ox + (-1 + 2 * (i + R(31 + i) * 0.7) / m) * w * 0.95, h = 2.6 + R(40 + i) * 2.4, y = 1.1;
      for (let k = -1; k <= 1; k++) { g.fillStyle = cs[(k + 1 + i) % 3]; g.beginPath(); g.moveTo(x + k * 1.1 - 0.7, y); g.lineTo(x + k * 1.9 + (R(50 + i) - 0.5) * 1.2, y - h * (k === 0 ? 1 : 0.7)); g.lineTo(x + k * 1.1 + 0.7, y); g.fill(); }
    }
  } else if (bn === "sand") {   // Sandwehe: heller Haufen an der Seite + Rippelstrich
    const s = R(60) < 0.5 ? 1 : -1;
    g.fillStyle = hell; g.beginPath(); g.ellipse(ox + s * w * 0.55, 0.9, w * 0.62, 1.9, 0, 0, 7); g.ellipse(ox - s * w * 0.3, 1.3, w * 0.45, 1.5, 0, 0, 7); g.fill();
    g.strokeStyle = dunkel; g.lineWidth = 0.6; g.lineCap = "round"; g.beginPath(); g.moveTo(ox + s * w * 0.3, 2.6); g.lineTo(ox + s * w * 1.0, 2.2); g.stroke();
  } else if (bn === "moor") {   // Schlamm + Moos
    g.fillStyle = mix(0.62); g.beginPath(); g.ellipse(ox - w * 0.3, 1.1, w * 0.7, 1.8, 0, 0, 7); g.ellipse(ox + w * 0.55, 1.5, w * 0.55, 1.5, 0, 0, 7); g.fill();
    g.fillStyle = "#5f7a38"; g.beginPath(); g.ellipse(ox - w * 0.45, -0.2, w * 0.4, 1.5, 0, 0, 7); g.ellipse(ox + w * 0.2, 0.1, w * 0.3, 1.2, 0, 0, 7); g.fill();
    g.fillStyle = "#74924a"; g.beginPath(); g.ellipse(ox - w * 0.5, -0.6, w * 0.22, 0.8, 0, 0, 7); g.fill();
  } else {   // Fels/Geröll, Erde, Glutboden: Erdkrümel
    g.fillStyle = mix(0.6); g.beginPath();
    const m = 5 + Math.floor(R(70) * 4);
    for (let i = 0; i < m; i++) { const x = ox + (R(71 + i) * 2 - 1) * (w + 3), y = 0.8 + R(90 + i) * 2.6, rr = 0.55 + R(110 + i) * 0.55; g.moveTo(x + rr, y); g.arc(x, y, rr, 0, 7); }
    g.fill();
  }
  // 3) Kiesel am Fuß (auf Fels/Geröll größer und mehr)
  const nk = (bn === "fels" ? 2 : 1) + Math.floor(R(120) * 2);
  for (let i = 0; i < nk; i++) kiesel(g, ox + (R(121 + i) * 2 - 1) * w * 0.95, 1.0 + R(140 + i) * 1.4, (bn === "fels" ? 1.4 : 1.0) + R(150 + i) * 0.9, stein, R(160 + i));
  // 4) Begleitsteine und Splitter etwas abseits (nur große Brocken)
  if (f.big) {
    const m = 1 + Math.floor(R(170) * 2);
    for (let i = 0; i < m; i++) {
      const s = i % 2 ? 1 : -1, x = ox + s * (w + 1.5 + R(171 + i) * 5), y = 1.2 + R(180 + i) * 2.4, sz = 1.2 + R(190 + i) * 1.3;
      g.fillStyle = "rgba(25,18,10,0.2)"; g.beginPath(); g.ellipse(x + 0.3, y + 0.5, sz * 1.1, sz * 0.4, 0, 0, 7); g.fill();
      kiesel(g, x, y, sz, stein, R(200 + i));
    }
  }
}
function adernRumpf(g, ox, w, hh, f, hl) {
  g.fillStyle = f; g.beginPath(); g.moveTo(ox - w, 0); g.lineTo(ox - w * 0.7, -hh * 0.7); g.lineTo(ox - w * 0.1, -hh); g.lineTo(ox + w * 0.7, -hh * 0.8); g.lineTo(ox + w, 0); g.closePath(); g.fill();
  g.fillStyle = hl; g.beginPath(); g.moveTo(ox - w * 0.7, -hh * 0.7); g.lineTo(ox - w * 0.1, -hh); g.lineTo(ox + w * 0.7, -hh * 0.8); g.lineTo(ox + w * 0.1, -hh * 0.4); g.closePath(); g.fill();
}
function felsMitAdern(g, o) {
  const F = ADER[o.erz], v = o.v || 0, v2 = o.v2 || 0, m = v2 < 0.5 ? 1 : -1;
  const zinn = o.erz === "zinn", eisen = o.erz === "eisen", glut = o.erz === "glut";
  const w = 8, h = 10 + v * 4;
  const kappe = o.kalt || o.kappe;   // eingeschneit (Frost) bzw. nur Schneekappe (Rabenfrost)
  // Stein: [Fläche, Licht, Schatten]; im Schnee kühle, entsättigte Töne, die Erzsorte schimmert leicht durch
  const kaltStein = glut ? ["#5a5254", "#7b7173", "#463f42"] : zinn ? ["#6c7885", "#9fadba", "#58636f"] : eisen ? ["#87797a", "#b3a6a6", "#6f6264"] : ["#7f8c96", "#aebbc4", "#697680"];
  const stein = glut ? (o.kalt ? "#5a5250" : "#4a3f3b") : o.kalt ? "#7d8b9a" : o.raben ? "#52453f" : zinn ? "#65676d" : eisen ? "#7a6458" : "#77716a";
  const licht = o.kalt ? "" : "rgba(255,255,255,0.22)";
  const rFuss = (o.v2 * 13.7) % 1;
  const fu = !o.kalt && o.fuss;   // Bodenmaterial am Fuß (nicht im Schnee)
  const neben = v2 > 0.25 && v2 < 0.75;
  if (o.kalt) schneeSchatten(g, w);
  else if (fu) { bodenSchatten(g, -2 * m, w); if (neben) bodenSchatten(g, 7 * m, 4.5); }
  // kleiner Nebenstein (hinten rechts bzw. links), schlicht
  if (neben) {
    if (o.kalt) { schneeStein(g, 7 * m, 4.5, 6, KALT_STEIN.nebenfels); schneeKappe(g, 7 * m, 4.5, 6, v, v2, 0.8); }
    else {
      adernRumpf(g, 7 * m, 4.5, 6, o.raben ? "#4a3e38" : "#69645d", "rgba(255,255,255,0.18)");
      if (fu) bodenFuss(g, 7 * m, 4.5, { ...fu, r: v2, r2: v, big: false });
    }
  }
  g.save(); g.translate(-2 * m, 0);
  if (glut) { g.fillStyle = "rgba(255,120,40,0.16)"; g.beginPath(); g.ellipse(0, -h * 0.45, w * 1.25, h * 0.8, 0, 0, 7); g.fill(); }   // leichter Schein
  if (o.kalt) schneeStein(g, 0, w, h, kaltStein); else adernRumpf(g, 0, w, h, stein, glut ? "rgba(255,170,110,0.12)" : licht);
  g.lineCap = "round"; g.lineJoin = "round";
  // Im Schnee: Adern dezenter und tiefer im Gestein (oben deckt der Schnee sie zu)
  const sy = o.kalt ? 0.7 : 1, ya = o.kalt ? 0.08 : 0;
  g.globalAlpha = o.kalt ? 0.95 : 1;
  g.strokeStyle = F.ader; g.lineWidth = o.kalt ? 0.95 : 1.1; g.beginPath();
  g.moveTo(-w * 0.55 * m, -h * (0.55 * sy + ya)); g.lineTo(-w * 0.15 * m, -h * (0.4 * sy + ya)); g.lineTo(w * 0.1 * m, -h * 0.12);
  g.moveTo(w * 0.15 * m, -h * (0.72 * sy + ya)); g.lineTo(w * 0.5 * m, -h * (0.5 * sy + ya)); g.lineTo(w * 0.62 * m, -h * 0.28);
  g.stroke();
  if (glut) {   // heller, gelber Kern in den glühenden Adern
    g.strokeStyle = "#ffe08a"; g.lineWidth = 0.45; g.beginPath();
    g.moveTo(-w * 0.55 * m, -h * (0.55 * sy + ya)); g.lineTo(-w * 0.15 * m, -h * (0.4 * sy + ya)); g.lineTo(w * 0.1 * m, -h * 0.12);
    g.moveTo(w * 0.15 * m, -h * (0.72 * sy + ya)); g.lineTo(w * 0.5 * m, -h * (0.5 * sy + ya)); g.lineTo(w * 0.62 * m, -h * 0.28);
    g.stroke();
  }
  // Einsprengsel (im Schnee weniger und kleiner)
  g.fillStyle = F.glanz; g.beginPath();
  const punkte = o.kalt ? [[-w * 0.2, -h * 0.25, 0.9], [w * 0.4, -h * 0.34, 0.8]] : [[-w * 0.2, -h * 0.25, 1.1], [w * 0.4, -h * 0.4, 1.0], [-w * 0.5, -h * 0.3, 0.8], [w * 0.05, -h * 0.62, 0.9]];
  for (const [x, y, r] of punkte) { g.moveTo(x * m + r, y); g.arc(x * m, y, r, 0, 7); }
  g.fill();
  if (o.erz === "eisen") {   // Metallglanz auf den dunklen Einsprengseln
    g.fillStyle = "rgba(235,240,245,0.75)"; g.beginPath();
    for (const [x, y, r] of punkte) { const gx = x * m - r * 0.35, gy = y - r * 0.35; g.moveTo(gx + r * 0.38, gy); g.arc(gx, gy, r * 0.38, 0, 7); }
    g.fill();
  }
  g.globalAlpha = 1;
  if (kappe) schneeKappe(g, 0, w, h, v, v2, o.kalt ? 0.78 : 0.8);
  if (o.kalt) schneeFuss(g, 0, w, rFuss);
  else if (fu) bodenFuss(g, 0, w, { ...fu, r: v, r2: v2, big: true });
  g.restore();
  if (o.kalt && v2 > 0.25 && v2 < 0.75) schneeFuss(g, 7 * m, 4.5, v);
}

export function zeichneErzBrocken(g, o = {}) {
  if (ADER[o.erz]) return felsMitAdern(g, o);   // alle Erze: „Fels mit Adern“ (die kräftige Fassung unten ist nur noch Rückfall)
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
