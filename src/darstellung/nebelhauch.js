// Nebelhauch (EN Mistbreath): Anführer des Frosts ohne Boss. Schwebende Gestalt aus Nebel und Eis.
// Gleicher Stil wie frostbestie.js/eisriese.js: Vektor auf Canvas, dunkler Umriss, Verläufe, keine Filter, kein shadowBlur.
// Körperhöhe = 100 Einheiten, Fußpunkt (0, 0), Blick nach rechts; h = Höhe in Bildpunkten.
// o = { t (ms), blick: "rechts"|"links", farbe (Teamfarbe für Herzsplitter und Ring), ring, ohneSchatten }

const K = "#091522", TAU = Math.PI * 2;

function verlauf(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [p, f] of stops) g.addColorStop(p, f);
  return g;
}
function form(c, d, fill, strich, lw = 1.5) {
  const p = new Path2D(d);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (strich) { c.strokeStyle = strich; c.lineWidth = lw; c.stroke(p); }
}
function glimmen(c, x, y, r, rgb, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.45, `rgba(${rgb},${a * 0.38})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
function dunst(c, x, y, rx, ry, a, rot = 0) {   // weicher Nebelballen
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(198,228,246,${a})`); g.addColorStop(0.6, `rgba(160,204,232,${a * 0.5})`); g.addColorStop(1, "rgba(140,190,224,0)");
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore();
}
function schwade(c, x0, y0, x1, y1, x2, y2, dicke, a) {   // spitz auslaufende Nebelfahne
  c.fillStyle = verlauf(c, x0, y0, x2, y2, [[0, `rgba(176,214,238,${a})`], [1, "rgba(176,214,238,0)"]]);
  c.beginPath(); c.moveTo(x0, y0 - dicke); c.quadraticCurveTo(x1, y1 - dicke * 0.7, x2, y2);
  c.quadraticCurveTo(x1, y1 + dicke * 0.7, x0, y0 + dicke); c.closePath(); c.fill();
}
// Geweihstange aus Eis: eine gebogene Hauptstange mit drei spitzen Sprossen (linke Seite, gespiegelt für rechts)
const STANGE = "M-4,-83 C-9,-88 -15,-89 -19,-94 C-22,-98 -23,-103 -22,-110 C-19,-105 -18,-101 -16,-98 C-16,-103 -14,-106 -11,-109 C-12,-104 -13,-100 -12,-95 C-9,-93 -7,-93 -3,-97 C-3,-93 -5,-90 -6,-89 C-3,-88 -1,-86 0,-83 Z";
const SPROSSE = "M-18,-93 C-23,-93 -27,-95 -31,-100 C-28,-92 -25,-89 -17,-89 Z";

export function zeichneNebelhauch(ctx, sx, sy, h, o = {}) {
  const c = ctx, t = o.t || 0, k = h / 100, farbe = o.farbe || "#63c6e4";
  const w = (s, p = 0) => Math.sin(t / s + p);
  const schweb = w(900) * 1.8, flack = 0.86 + 0.14 * w(170) * w(410, 2);
  c.save(); c.translate(sx, sy);
  if (!o.ohneSchatten) { c.fillStyle = "rgba(8,20,34,.34)"; c.beginPath(); c.ellipse(0, 0.5, (26 - schweb) * k, (6.5 - schweb * 0.3) * k, 0, 0, TAU); c.fill(); }
  if (o.ring) { c.strokeStyle = farbe; c.lineWidth = Math.max(1, 0.9 * k); c.beginPath(); c.ellipse(0, 0.6, 34 * k, 9 * k, 0, 0, TAU); c.stroke(); }
  c.scale(o.blick === "links" ? -k : k, k); c.lineJoin = c.lineCap = "round";

  // kalter Schein hinter der Gestalt, Nebel am Boden
  glimmen(c, 0, -60 + schweb, 56, "110,190,255", 0.30);
  for (let i = 0; i < 6; i++) dunst(c, -30 + i * 12 + w(1300, i * 1.7) * 6, -5 - (i % 2) * 4 + w(1100, i) * 2, 17, 6.5, 0.34);
  c.translate(0, schweb * 0.9); c.scale(0.9, 0.9); c.translate(0, -11);   // schwebt: Zungen enden über dem Boden

  // Nebelfahnen hinter dem Umhang (ziehen nach hinten)
  for (const [x0, y0, x2, y2, d, a, p] of [[-12, -52, -46, -30, 5.5, 0.55, 0], [-14, -36, -43, -8, 6, 0.5, 2], [-8, -24, -30, 6, 5, 0.45, 4], [10, -34, 30, -6, 3.5, 0.3, 1]])
    schwade(c, x0, y0, (x0 + x2) / 2 + w(800, p) * 7, (y0 + y2) / 2 - 8 + w(650, p) * 4, x2 + w(1000, p) * 5, y2 + w(720, p + 1) * 3, d, a);

  // hintere Klauenhand, erhoben, mit Nebelkugel
  form(c, "M-10,-61 C-20,-60 -27,-55 -30,-52 C-34,-54 -36,-60 -35,-65 L-31,-65 C-31,-61 -30,-58 -28,-57 C-23,-62 -18,-68 -10,-69 Z", verlauf(c, -36, -68, -8, -54, [[0, "#6f9dbd"], [1, "#22486b"]]), K, 1.5);
  const hx = -33, hy = -68;
  glimmen(c, hx, hy - 9, 17, "130,215,255", 0.55 * flack);
  for (const d of ["M-36,-65 C-41,-68 -42,-73 -39,-78 C-39,-73 -37,-71 -33,-68 Z", "M-34,-66 C-35,-71 -34,-76 -30,-79 C-31,-74 -31,-71 -30,-66 Z", "M-32,-65 C-29,-68 -26,-69 -23,-73 C-24,-68 -26,-65 -31,-62 Z", "M-36,-63 C-40,-63 -43,-65 -45,-69 C-41,-68 -39,-67 -35,-66 Z"])
    form(c, d, "#d8f0fc", K, 1);
  c.save(); c.translate(hx + 0.5, hy - 11); c.rotate(t / 1400);
  for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); form(c, "M0,-5.6 C4,-5 6,-1 4,3 C3.6,0 2,-2.6 -1,-3.2 Z", "rgba(222,244,255,.85)", null); }
  c.restore();
  glimmen(c, hx + 0.5, hy - 11, 4.5, "240,252,255", 0.95);

  // Umhang: schmale Taille, unten in Zungen, die ins Nichts auslaufen
  const a = w(620) * 3, b = w(760, 2) * 3, d = w(540, 4) * 2.5;
  const umhang = `M-13,-68 C-19,-63 -20,-56 -17,-48 C-15,-40 -20,-30 -27,-19 C-30,-14 ${-33 + a},-9 ${-35 + a},-3
    C${-27 + a},-8 -23,-13 -19,-19 C-20,-10 ${-22 + b},-2 ${-25 + b},8 C-16,0 -12,-9 -10,-17 C-10,-8 ${-7 + d},0 ${-10 + d},13
    C0,3 0,-8 1,-17 C3,-8 ${9 + a},-2 ${8 + a},9 C14,0 14,-9 12,-18 C15,-11 ${20 + b},-8 ${23 + b},0 C24,-10 21,-16 19,-22
    C22,-18 ${26 + d},-17 ${31 + d},-12 C27,-22 20,-32 17,-42 C16,-50 20,-57 14,-68 Z`;
  const stoff = verlauf(c, 0, -70, 0, 12, [[0, "#5a86ab"], [0.3, "#355f87"], [0.62, "rgba(74,128,170,.82)"], [1, "rgba(160,206,236,0)"]]);
  const rand = verlauf(c, 0, -70, 0, 10, [[0, K], [0.62, "rgba(9,21,34,.85)"], [1, "rgba(9,21,34,0)"]]);
  form(c, umhang, stoff, rand, 1.7);
  c.save(); c.clip(new Path2D(umhang));
  // innen offen: dunkle Tiefe mit Rippen aus Eis
  form(c, "M-6,-62 C-9,-48 -10,-32 -5,-12 L-1,4 L4,-12 C10,-32 9,-48 7,-62 Z", verlauf(c, 0, -62, 0, 4, [[0, "#081b30"], [0.6, "rgba(10,32,54,.9)"], [1, "rgba(10,32,54,0)"]]), null);
  c.strokeStyle = "rgba(168,218,244,.5)"; c.lineWidth = 1.1;
  c.beginPath(); for (const y of [-45, -38, -31]) { c.moveTo(-5.5, y + 2); c.quadraticCurveTo(-1, y - 2, 0.5, y); c.quadraticCurveTo(3, y - 2, 7, y + 2); } c.stroke();
  // Faltenlicht
  form(c, "M-13,-64 C-16,-46 -20,-30 -29,-12 C-20,-22 -13,-38 -11,-58 Z", "rgba(196,232,252,.28)", null);
  form(c, "M14,-62 C13,-46 18,-30 27,-17 C19,-26 10,-40 9,-58 Z", "rgba(5,18,34,.34)", null);
  for (let i = 0; i < 5; i++) dunst(c, -20 + i * 10 + w(900, i * 2) * 5, -14 + (i % 2) * 8, 13, 5, 0.36);
  c.restore();

  // Herzsplitter in Teamfarbe
  glimmen(c, 0.5, -55, 11, "150,225,255", 0.5 * flack);
  form(c, "M0.5,-62 L4.6,-55 L0.5,-46 L-3.6,-55 Z", farbe, K, 1.1);
  form(c, "M0.5,-62 L-3.6,-55 L0.5,-53 Z", "rgba(255,255,255,.6)", null);

  // Schulterkragen mit Eiszapfen
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    form(c, "M3,-66 C9,-70 17,-70 22,-65 L27,-72 L23,-62 L25,-55 L19,-60 L16,-52 L13,-61 C9,-60 5,-61 3,-63 Z", verlauf(c, 0, -72, 0, -52, [[0, "#eefaff"], [0.5, "#a3d2ee"], [1, "#4d85ad"]]), K, 1.4);
    c.restore();
  }

  // Geweih-Krone (hinter der Kapuze angesetzt)
  const eis = verlauf(c, 0, -110, 0, -83, [[0, "#ffffff"], [0.45, "#cdecfc"], [1, "#6ea6cc"]]);
  for (const s of [-1, 1]) { c.save(); c.scale(s, 1); form(c, STANGE, eis, K, 1.3); form(c, SPROSSE, eis, K, 1.2); c.restore(); }

  // Kapuze
  form(c, "M0,-93 C8,-90 15,-83 15,-74 C16,-69 17,-66 19,-62 C12,-65 8,-64 0,-60 C-8,-64 -12,-65 -19,-62 C-17,-66 -16,-69 -15,-74 C-15,-83 -8,-90 0,-93 Z",
    verlauf(c, -12, -93, 12, -60, [[0, "#86b4d4"], [0.5, "#487599"], [1, "#22456a"]]), K, 1.8);
  form(c, "M-1,-91 C-8,-87 -13,-81 -13,-73 C-10,-80 -6,-85 2,-88 Z", "rgba(214,240,255,.55)", null);
  // Dunkel in der Kapuze, darin eine schmale Eismaske
  form(c, "M1,-86 C8,-84 11,-78 11,-73 C11,-68 7,-63 2,-61 C-4,-63 -9,-68 -9,-74 C-9,-80 -5,-84 1,-86 Z", "#051222", K, 1.2);
  form(c, "M2,-81 C6,-80 8,-77 8,-74 C8,-70 5,-66 2.5,-63 C0,-66 -4,-70 -4,-74 C-4,-78 -2,-81 2,-81 Z", verlauf(c, 0, -81, 0, -63, [[0, "rgba(150,190,218,.55)"], [1, "rgba(80,126,164,.15)"]]), null);
  for (const [d2, x] of [["M-6,-77.5 C-3,-76.5 -0.5,-75 0.6,-72.8 C-2.4,-72.6 -5,-74 -6,-77.5 Z", -2.4], ["M10,-77.5 C7,-76.5 4.8,-75 3.8,-72.8 C6.8,-72.6 9,-74 10,-77.5 Z", 6.6]]) {
    glimmen(c, x, -74.6, 7.5, "120,220,255", 0.85 * flack);
    form(c, d2, "#dffaff", null);
  }
  form(c, "M2,-88.5 L4,-84 L2,-80.5 L0,-84 Z", "#bfeaff", K, 0.9);   // Stirnsplitter

  // vordere Hand mit Eisstab
  const stab = verlauf(c, 24, -92, 34, 2, [[0, "#e9f8ff"], [0.55, "#7fb3d4"], [1, "rgba(127,179,212,0)"]]);
  form(c, "M27.4,-84 L30.6,-84 L30,-40 L28.6,6 L27.6,-40 Z", stab, verlauf(c, 0, -84, 0, 4, [[0, K], [0.7, "rgba(9,21,34,.8)"], [1, "rgba(9,21,34,0)"]]), 1.3);
  glimmen(c, 29, -93, 19, "135,220,255", 0.62 * flack);
  form(c, "M29,-107 L34,-95 L29,-84 L24,-95 Z", "#8fe0ff", K, 1.3);
  form(c, "M29,-107 L24,-95 L29,-93 Z", "#f4fdff", null);
  form(c, "M29,-84 L34,-95 L29,-93 Z", "#3ea9dd", null);
  for (const s of [-1, 1]) { c.save(); c.translate(29, -86); c.scale(s, 1); form(c, "M1,1 C6,0 8,-4 8,-10 C10,-5 9,3 1,5 Z", "#cdecfc", K, 1); c.restore(); }
  form(c, "M11,-65 C18,-63 21,-57 24,-54 L27,-55 L28,-49 C24,-47 21,-47 18,-51 C15,-54 11,-55 9,-57 Z", verlauf(c, 10, -65, 28, -47, [[0, "#6a99ba"], [1, "#2a5377"]]), K, 1.5);
  for (const y of [-56, -52.6, -49.2]) form(c, `M26,${y} C29,${y - 2} 32,${y - 1.6} 32.6,${y + 1.2} C30,${y + 0.6} 28.4,${y + 1.8} 26,${y + 2.4} Z`, "#d8f0fc", K, 0.9);

  // ziehender Dunst und Eisflocken davor
  for (let i = 0; i < 4; i++) { const q = ((t / 5200) + i / 4) % 1; dunst(c, -34 + q * 68, -20 + w(900, i * 3) * 5 - i * 3, 14, 5, 0.26 * Math.sin(q * Math.PI)); }
  for (let i = 0; i < 11; i++) {
    const q = ((t / 4200) + i * 0.31) % 1, x = Math.sin(i * 12.9) * 36 + w(700, i) * 3, y = -6 - q * 84;
    c.fillStyle = `rgba(232,248,255,${0.85 * Math.sin(q * Math.PI)})`;
    c.beginPath(); c.moveTo(x, y - 1.8); c.lineTo(x + 0.9, y); c.lineTo(x, y + 1.8); c.lineTo(x - 0.9, y); c.fill();
  }
  c.restore();
}
