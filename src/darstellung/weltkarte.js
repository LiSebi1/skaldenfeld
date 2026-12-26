// Weltkarte der Kampagne: eine große, ziehbare und zoombare Karte der ganzen Saga (5 Akte).
// Gelände wird deterministisch erzeugt (fester Seed, auf jedem Gerät gleich), in Chunks vorgebacken
// (je Chunk drei Auflösungsstufen, LRU mit Pixel-Budget) und im Bild nur für den sichtbaren Ausschnitt
// gezeichnet. Stationen, Wege, Nebel und Schilder werden je Bild dynamisch darübergelegt.
// Animation (Nebel, Puls, Glut) läuft nur, solange etwas davon im Bild ist.

import { HW, HH, hash2, rauschen } from "../logik/gebietskarte.js";
import { zeichneBaum } from "./figurengrafik.js";
import { findePfadGitter, naechsteBegehbare } from "../logik/wege.js";
import { zeichneHandelsschiff } from "./hafengrafik.js";
import { t as tr, tx } from "../sprache.js";

const SAAT = 90210;
const CH = 12;                         // Kacheln je Chunk-Kante
const STUFEN = [0.2, 0.4, 0.8, 1.6];       // Auflösungsstufen der Chunks (Pixel je Welteinheit, ohne Geräte-Faktor)
const MARG = { l: 34, r: 34, o: 60, u: 12 };
const PIXEL_BUDGET = 24e6;             // Summe der Chunk-Pixel (Stufe 1 und 2) im Cache
const ZOOM_MAX = 1.6;
const LAND = 0.12;                     // Geländewert, ab dem Land beginnt
const INSEL_KANAL = 0.12;              // Breite des Meereskanals um Inseln (Abstand der Einflüsse zweier Akte)
const MEER_BG = [30, 64, 92];
const SERIF = "'Grenze Gotisch','UnifrakturMaguntia',Georgia,serif";
const SANS = "'Nunito',system-ui,sans-serif";

const klammer = (v, a, b) => Math.max(a, Math.min(b, v));
const glatt = (a, b, v) => { const t = klammer((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mischRGB = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lerp = (a, b, t) => a + (b - a) * t;
const isoXY = (x, y) => [(x - y) * HW, (x + y) * HH];

const BIOME = ["wald", "fjord", "klamm", "eis", "glut"];
const BIO_FARBE = {
  wald: [[104, 146, 74], [66, 112, 62]],
  fjord: [[86, 100, 98], [60, 72, 80]],
  klamm: [[136, 130, 120], [106, 102, 98]],
  eis: [[232, 239, 246], [176, 213, 234]],
  glut: [[64, 50, 54], [88, 58, 52]],
};
const NEBEL_TON = { wald: [176, 196, 206], fjord: [166, 186, 204], klamm: [182, 188, 198], eis: [200, 220, 238], glut: [176, 150, 160] };

// Zierobjekt-Arten (Byte im Gelände-Array)
const D = { nichts: 0, laub: 1, tanne: 2, busch: 3, fels: 4, berg: 5, nadel: 6, frostTanne: 7, kahl: 8, schwarz: 9, kleinBerg: 10, frostLaub: 11, bergM: 12 };
const R = { normal: 0, lava: 1, eisLava: 2, riss: 3, strand: 4 };   // Besonderheit der Kachel

// ---------------------------------------------------------------- Gelände erzeugen
const GELAENDE_CACHE = new WeakMap();
export function weltGelaende(welt) { return GELAENDE_CACHE.get(welt) || (GELAENDE_CACHE.set(welt, baueGelaende(welt)), GELAENDE_CACHE.get(welt)); }

// ---------------------------------------------------------------- Übergänge zwischen den Akten
// Meldung 17.12.2026 („dieser Weg/Übergang passt nicht“): der Weg vom letzten Ort eines Akts zum nächsten Akt lief als
// gerade Kurve quer über das Meer und endete im Nichts. Jetzt: Landweg (A* nur über Land) – ist der nächste Akt offen,
// bis zu seinem ersten Ort; liegt er im Nebel, verblassend Richtung seiner Mitte.
// Ergebnis je Übergang: { von, nach, punkte: [{x,y}] (Weltkacheln), nebel, fertig }
// Meldung 26.12.2026: Der Weg vom Eisriesen Richtung Akt 3 lief genau auf dem gelben Weg 9 → 10 und mitten durch Schild 9. Darum
// meidet er jetzt die anderen Orte samt Namensschild und die Wege zwischen ihnen (meide = { orte: [{x,y}], strecken: [[a, b]] }).
const ORT_ABSTAND = 8, WEG_ABSTAND = 5;
export function meideKosten(meide, x, y, von) {
  let k = 0;
  for (const o of meide.orte) for (const v of [0, 3]) k = Math.max(k, (ORT_ABSTAND - Math.hypot(x - o.x - v, y - o.y - v)) * 2);   // +3/+3 = am Schirm darunter: das Namensschild
  for (const [a, c] of meide.strecken) k = Math.max(k, (WEG_ABSTAND - abstandStrecke(x, y, a.x, a.y, c.x, c.y).d) * 2);
  return Math.max(0, k) * klammer((Math.hypot(x - von.x, y - von.y) - 1) / 4, 0.25, 1);   // direkt am Start geht es nicht anders
}
// Billigster Weg über das Gitter (8 Richtungen, keine Ecken über gesperrte Kacheln), kosten(i) ≥ 0 kommt je Kachel dazu
function wegMitKosten(W, H, frei, a, b, kosten) {
  const s0 = Math.floor(a.y) * W + Math.floor(a.x), ziel = Math.floor(b.y) * W + Math.floor(b.x), dist = new Float64Array(W * H).fill(Infinity), her = new Int32Array(W * H).fill(-1), eimer = [[s0]];
  dist[s0] = 0;   // Eimer-Warteschlange (Zehntel-Schritte) statt Haufen: kurz und schnell genug für eine Weltkarte
  for (let e = 0; e < eimer.length; e++) for (const i of eimer[e] || []) {
    if (Math.round(dist[i] * 10) !== e) continue;
    if (i === ziel) { const l = []; for (let k = ziel; k >= 0; k = her[k]) l.push({ x: (k % W) + 0.5, y: ((k / W) | 0) + 0.5 }); return l.reverse(); }
    const x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy; if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W || ny >= H || !frei(nx, ny) || (dx && dy && (!frei(nx, y) || !frei(x, ny)))) continue;
      const j = ny * W + nx, d = dist[i] + Math.hypot(dx, dy) * (1 + kosten(nx + 0.5, ny + 0.5)); if (d < dist[j] - 1e-9) { dist[j] = d; her[j] = i; const q = Math.round(d * 10); (eimer[q] ||= []).push(j); }
    }
  }
  return null;
}
export function landweg(gel, von, nach, meide = null) {
  const { W, H, f } = gel, land = (x, y) => f[y * W + x] >= LAND && !gel.sperre?.[y * W + x];   // Gebirgsriegel ist unpassierbar
  const cache = (gel._wege ||= new Map()), key = von.x + "," + von.y + ">" + nach.x + "," + nach.y + (meide ? "|" + meide.orte.map((o) => o.x + "," + o.y).join(";") : "");
  if (cache.has(key)) return cache.get(key);
  const a = naechsteBegehbare(W, H, land, von.x, von.y, 6), b = naechsteBegehbare(W, H, land, nach.x, nach.y, 8);
  const pfad = !a || !b ? null : meide ? wegMitKosten(W, H, land, a, b, (x, y) => meideKosten(meide, x, y, von))?.slice(1) || null : findePfadGitter(W, H, land, a, b, W * H);
  let out = null;
  if (pfad) {   // ausdünnen (jede 3. Kachelmitte), damit die Kurve weich wird – Anfang und Ende bleiben
    const roh = [a, ...pfad];
    out = roh.filter((_, i) => i % 3 === 0 || i === roh.length - 1);
    if (Math.hypot(von.x - a.x, von.y - a.y) < 2) out[0] = { x: von.x, y: von.y };
    if (pfad.length && Math.hypot(nach.x - b.x, nach.y - b.y) < 2) out[out.length - 1] = { x: nach.x, y: nach.y };
  }
  cache.set(key, out);
  return out;
}
// Seeweg (Akt mit „anreise: see“, Meldung 17.12.2026: „Hrafnkel ist entkommen – übers Wasser. Deine Schiffe folgen …“):
// an Land zur Küste, übers Meer, am anderen Ufer an Land bis zum Ziel. Dijkstra mit drei Abschnitten (Land → See → Land);
// Land kostet das Dreifache, damit möglichst viel gesegelt wird. Ergebnis: [{ art: "land"|"see", punkte }] (Übergänge geteilt).
export function seeweg(gel, von, nach) {
  const { W, H, f } = gel, N = W * H, istLand = (i) => f[i] >= LAND, gesperrt = (i) => !!gel.sperre?.[i];
  const cache = (gel._wege ||= new Map()), key = "see:" + von.x + "," + von.y + ">" + nach.x + "," + nach.y;
  if (cache.has(key)) return cache.get(key);
  const lb = (x, y) => istLand(y * W + x) && !gesperrt(y * W + x);
  const a = naechsteBegehbare(W, H, lb, von.x, von.y, 6), b = naechsteBegehbare(W, H, lb, nach.x, nach.y, 8);
  if (!a || !b) { cache.set(key, null); return null; }
  const LAND_K = 3, start = (Math.floor(a.y) * W + Math.floor(a.x)) * 3, ziel = (Math.floor(b.y) * W + Math.floor(b.x)) * 3 + 2;
  const dist = new Float64Array(N * 3).fill(Infinity), her = new Int32Array(N * 3).fill(-1), heap = [];
  const push = (d, s) => { heap.push([d, s]); let i = heap.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  dist[start] = 0; push(0, start);
  while (heap.length) {
    const [d, s] = pop();
    if (d > dist[s]) continue;
    if (s === ziel) break;
    const i = (s / 3) | 0, ph = s % 3, x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx, l = istLand(j);
      if (l && gesperrt(j)) continue;   // über den Gebirgsriegel geht es nicht
      if (dx && dy && (istLand(y * W + nx) !== l || istLand(ny * W + x) !== l)) continue;   // keine Ecken über fremden Grund
      const np = ph === 0 ? (l ? 0 : 1) : ph === 1 ? (l ? 2 : 1) : (l ? 2 : -1);
      if (np < 0) continue;
      const nd = d + (dx && dy ? 1.4142 : 1) * (l ? LAND_K : 1), t = j * 3 + np;
      if (nd < dist[t]) { dist[t] = nd; her[t] = s; push(nd, t); }
    }
  }
  if (!isFinite(dist[ziel])) { cache.set(key, null); return null; }
  const kette = []; for (let s = ziel; s >= 0; s = her[s]) kette.push(s); kette.reverse();
  const teile = [];
  for (const s of kette) {
    const i = (s / 3) | 0, art = s % 3 === 1 ? "see" : "land", p = { x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5 };
    const t = teile[teile.length - 1];
    if (!t || t.art !== art) {   // Übergangspunkt (Anlegestelle) genau auf der Uferkante, von beiden Abschnitten geteilt
      if (t) { const v = t.roh[t.roh.length - 1], kante = { x: (v.x + p.x) / 2, y: (v.y + p.y) / 2 }; t.roh.push(kante); teile.push({ art, roh: [kante, p] }); }
      else teile.push({ art, roh: [p] });
    }
    else t.roh.push(p);
  }
  const out = teile.map((t) => ({ art: t.art, punkte: t.roh.filter((_, k) => k % 3 === 0 || k === t.roh.length - 1) }));
  if (Math.hypot(von.x - a.x, von.y - a.y) < 2) out[0].punkte[0] = { x: von.x, y: von.y };
  if (Math.hypot(nach.x - b.x, nach.y - b.y) < 2) { const z = out[out.length - 1].punkte; z[z.length - 1] = { x: nach.x, y: nach.y }; }
  cache.set(key, out);
  return out;
}
export function aktUebergaenge(welt, gel, stand) {
  const akte = stand?.akte || [], st = stand?.stationen || [], out = [];
  const von = (id) => st.filter((s) => s.akt === id).sort((x, y) => x.nr - y.nr);
  for (let i = 0; i + 1 < akte.length; i++) {
    const a = akte[i], n = akte[i + 1];
    if (a.zustand === "nebel") continue;
    const sa = von(a.id); if (!sa.length) continue;
    const last = sa[sa.length - 1], sn = von(n.id);
    const nebel = n.zustand === "nebel" || !sn.length;
    if (nebel && last.zustand === "gesperrt") continue;   // Weg in den Nebel erst, wenn der letzte Ort des Akts erreichbar ist (sonst quer durch den Akt)
    const ziel = nebel ? (welt.akte.find((q) => q.id === n.id)?.mitte || n.mitte) : sn[0];
    if (!ziel) continue;
    const see = welt.akte.find((q) => q.id === n.id)?.anreise === "see";
    const A = { x: last.x, y: last.y }, Z = { x: ziel.x, y: ziel.y };
    let abschnitte = see ? seeweg(gel, A, Z) : null;
    const nah = [...sa, ...(nebel ? [] : sn)], meide = { orte: nah.filter((s) => s !== last && s !== sn[0]).map((s) => ({ x: s.x, y: s.y })), strecken: [sa, nebel ? [] : sn].flatMap((l) => l.slice(1).map((s, k) => [l[k], s])) };
    if (!abschnitte) {
      let p = landweg(gel, A, Z);
      if (p && p.some((q) => meide.orte.some((o) => Math.hypot(q.x - o.x, q.y - o.y) < ORT_ABSTAND / 2))) p = landweg(gel, A, Z, meide) || p;   // nur ausweichen, wenn er sonst durch einen Ort liefe
      abschnitte = p ? [{ art: "land", punkte: p }] : null;
    }
    if (!abschnitte) continue;
    const punkte = abschnitte.flatMap((t, k) => (k ? t.punkte.slice(1) : t.punkte));
    out.push({ von: a.id, nach: n.id, punkte, abschnitte, nebel, fertig: last.zustand === "fertig" && !nebel && sn[0].zustand !== "gesperrt" });
  }
  return out;
}
function fbm(x, y, s) {
  return rauschen(s, x, y, 34) * 0.46 + rauschen(s + 1, x, y, 15) * 0.28 + rauschen(s + 2, x, y, 6.5) * 0.17 + rauschen(s + 3, x, y, 3) * 0.09;
}
function abstandStrecke(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? klammer(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return { d: Math.hypot(px - (ax + dx * t), py - (ay + dy * t)), t };
}

function baueGelaende(welt) {
  const W = welt.breite, H = welt.hoehe, N = W * H;
  const akte = welt.akte;
  const stat = Object.entries(welt.stationen || {}).map(([id, s]) => ({ id, x: s.x, y: s.y, g: s.gepraege }));
  const f = new Float32Array(N), hoehe = new Float32Array(N);
  const rgb = new Uint8ClampedArray(N * 3);
  const dk = new Uint8Array(N), rel = new Uint8Array(N), bio = new Uint8Array(N), geb = new Uint8Array(N), sperre = new Uint8Array(N);
  // Gebirgsriegel (Akt mit „gebirge“, Wunsch 17.12.2026): geschlossener Kamm quer über eine Landenge – dort gibt es keinen
  // Landweg, nach Akt 2 geht es nur übers Meer. riegelT(px, py): 0 … 1 (Kern), leicht gewellt.
  const riegel = akte.flatMap((a) => a.gebirge || []);
  // Pass (Wunsch 17.12.2026: „über einen schmalen Spalt der Berge“): quer durch den Riegel ein schmaler Durchgang –
  // passT(px, py): 1 im Spalt, wandT: 1 direkt daneben (steile Felswände).
  const riegelT = (px, py) => {
    let t = 0;
    for (const r of riegel) {
      const s = abstandStrecke(px, py, r.von.x, r.von.y, r.bis.x, r.bis.y), d = s.d + (rauschen(SAAT + 41, px, py, 5) - 0.5) * 1.2;
      let v = glatt(r.breite + 0.6, r.breite * 0.5, d);
      if (r.pass) v *= 1 - passT1(r, px, py);
      t = Math.max(t, v);
    }
    return t;
  };
  const entlang = (r, px, py) => {   // Abstand zum Pass entlang des Kamms
    const lx = r.bis.x - r.von.x, ly = r.bis.y - r.von.y, l = Math.hypot(lx, ly) || 1;
    return Math.abs(((px - r.pass.x) * lx + (py - r.pass.y) * ly) / l);
  };
  const passT1 = (r, px, py) => (abstandStrecke(px, py, r.von.x, r.von.y, r.bis.x, r.bis.y).d < r.breite + 2.5 ? glatt(r.pass.breite + 0.5, r.pass.breite, entlang(r, px, py)) : 0);
  const passT = (px, py) => { let t = 0; for (const r of riegel) if (r.pass) t = Math.max(t, passT1(r, px, py)); return t; };
  const wandT = (px, py) => { let t = 0; for (const r of riegel) if (r.pass && abstandStrecke(px, py, r.von.x, r.von.y, r.bis.x, r.bis.y).d < r.breite + 0.8) { const e = entlang(r, px, py); t = Math.max(t, e >= r.pass.breite && e < r.pass.breite + 2.2 ? 1 : 0); } return t; };
  const lava = [];   // Kachel-Indizes mit Lava (für das Glühen)
  const brueckeSeg = [];
  // Landbrücken nur zwischen Festland-Akten; Inseln (anreise „see“, Wunsch 17.12.2026: Akt 4 und 5) erreicht man nur per Schiff
  const insel = (a) => a.anreise === "see";
  for (let i = 0; i + 1 < akte.length; i++) if (!insel(akte[i]) && !insel(akte[i + 1])) brueckeSeg.push([akte[i].mitte, akte[i + 1].mitte]);
  // Fjord-Arme (Meeresarme, die in den Akt hineinreichen), nur im Fjord-Akt
  const arme = [];
  for (const a of akte) if (a.biom === "fjord") for (const ang of [0.0, 0.85, 4.0, 5.2]) {
    const r = a.radius, dx = Math.cos(ang), dy = Math.sin(ang);
    // Meldung 17.12.2026 („ein Fluss ins Meer?“): Fjorde enden vor den Orten des Akts (0,62 r statt 0,42 r)
    arme.push([a.mitte.x + dx * r * 1.9, a.mitte.y + dy * r * 1.9, a.mitte.x + dx * r * 0.62, a.mitte.y + dy * r * 0.62]);
  }

  // Pass 1: Landfeld
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, px = x + 0.5, py = y + 0.5;
    const n = fbm(px, py, SAAT);
    const wx = px + (rauschen(SAAT + 5, px, py, 17) - 0.5) * 11, wy = py + (rauschen(SAAT + 6, px, py, 17) - 0.5) * 11;
    let best = -2;
    for (const a of akte) best = Math.max(best, 1 - Math.hypot(wx - a.mitte.x, wy - a.mitte.y) / (a.radius * 1.32));
    let brueckeD = 99, ruecken = 0;
    for (const [A, B] of brueckeSeg) {
      const s = abstandStrecke(wx, wy, A.x, A.y, B.x, B.y);
      best = Math.max(best, 1.0 * (1 - s.d / 10));
      if (s.d < brueckeD) brueckeD = s.d;
      const fern = Math.min(Math.hypot(px - A.x, py - A.y), Math.hypot(px - B.x, py - B.y));
      ruecken = Math.max(ruecken, (1 - s.d / 4.5) * glatt(14, 26, fern));
    }
    let v = best + (n - 0.5) * 0.5;
    // ferne Inseln im Meer
    const m = rauschen(SAAT + 3, px, py, 9) * 0.6 + rauschen(SAAT + 4, px, py, 4) * 0.4;
    if (m > 0.72) v = Math.max(v, LAND + 0.02 + (m - 0.72) * 2.2);
    // Meeresarme
    for (const [ax, ay, bx, by] of arme) {
      const s = abstandStrecke(wx, wy, ax, ay, bx, by);
      // wie ein echter Fjord: an der Mündung (t = 0) breit, nach innen schmal auslaufend (vorher umgekehrt – sah aus wie ein Fluss)
      const schnitt = 1.4 * glatt(4.2 - s.t * 3.0, 0.5, s.d) * (0.6 + 0.4 * n) * (1 - glatt(0.85, 1, s.t) * 0.6);
      // Meldung 17.12.2026: „im Meer sieht es aus wie ein Fluss“ – der Fjord schneidet nur LAND ein (Meer bleibt, wie es ist)
      // und wird im Land nur mäßig tief, sonst zieht er eine dunkle Rinne durchs offene Wasser
      if (schnitt > 0 && v >= LAND - 0.02) v = Math.min(v, Math.max(v - schnitt, LAND - 0.16));
    }
    // Rand der Welt läuft ins Meer aus
    const rand = Math.min(x, y, W - 1 - x, H - 1 - y);
    v -= 1.0 * (1 - glatt(0, 7, rand));
    // Inseln: Meereskanal entlang der Grenze zwischen einer Insel und ihren Nachbarn (die zwei stärksten Akte liegen gleichauf)
    if (akte.some(insel)) {
      let e1 = -9, e2 = -9, a1 = null, a2 = null;
      for (const a of akte) {
        const e = 1 - Math.hypot(wx - a.mitte.x, wy - a.mitte.y) / (a.radius * 1.32);
        if (e > e1) { e2 = e1; a2 = a1; e1 = e; a1 = a; } else if (e > e2) { e2 = e; a2 = a; }
      }
      if ((insel(a1) || insel(a2)) && e1 - e2 < INSEL_KANAL) v = Math.min(v, LAND - 0.25 * (1 - (e1 - e2) / INSEL_KANAL) - 0.02);
    }
    f[i] = v;
    hoehe[i] = v + Math.max(0, ruecken) * 0.9 * (rauschen(SAAT + 8, px, py, 4) + 0.2);
    rel[i] = 0;
    dk[i] = 0;
    hoehe[i] += 0;
    bio[i] = 0;
    // merken: Rücken-Stärke in dk-Zwischenwert (später)
    rgb[i * 3] = Math.round(klammer(ruecken, 0, 1) * 255);
  }

  // Pass 2: Biome, Farben, Zierobjekte
  const gew = new Float32Array(5);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, px = x + 0.5, py = y + 0.5;
    const ruecken = rgb[i * 3] / 255;
    const fv = f[i];
    // Biom-Gewichte
    let sum = 0;
    for (let b = 0; b < 5; b++) gew[b] = 1e-4;
    for (const a of akte) {
      const bi = BIOME.indexOf(a.biom), d = Math.hypot(px - a.mitte.x, py - a.mitte.y) / (a.radius * 1.4);
      const w = Math.exp(-d * d * 1.7); gew[bi] += w;
    }
    for (let b = 0; b < 5; b++) sum += gew[b];
    for (let b = 0; b < 5; b++) gew[b] /= sum;
    let bb = 0; for (let b = 1; b < 5; b++) if (gew[b] > gew[bb]) bb = b;
    bio[i] = bb;
    // Station-Prägung
    let zone = null, zt = 0, loch = 0;
    for (const s of stat) {
      const d = Math.hypot(px - s.x, py - s.y);
      if (d < 7) { const t = glatt(7, 2.5, d); if (t > zt) { zt = t; zone = s.g; } }
      if (d < 1.9) loch = 1;
    }
    if (fv < LAND) {   // ---- Wasser
      const tief = LAND - fv;
      let c = mischRGB([96, 156, 178], MEER_BG, glatt(0, 0.62, tief));
      c = mischRGB(c, [20, 52, 74], gew[1] * 0.7 * glatt(0.05, 0.4, tief));      // Fjord: tiefes, dunkles Wasser
      if (tief < 0.03) c = mischRGB(c, gew[3] > 0.35 || gew[1] > 0.35 ? [206, 226, 238] : [214, 236, 240], 0.55 * (1 - tief / 0.03));   // Brandung / Eiskante
      const v = (hash2(SAAT + 11, x, y) - 0.5) * 3.5;
      const rand = Math.min(x, y, W - 1 - x, H - 1 - y);
      c = mischRGB(c, MEER_BG, 1 - glatt(0, 12, rand));
      rgb[i * 3] = c[0] + v; rgb[i * 3 + 1] = c[1] + v; rgb[i * 3 + 2] = c[2] + v;
      continue;
    }
    // ---- Land
    const nc = rauschen(SAAT + 11, px, py, 4) * 0.6 + hash2(SAAT + 12, x, y) * 0.4;
    const nf = rauschen(SAAT + 7, px, py, 7);
    const n3 = rauschen(SAAT + 9, px, py, 11);
    let r = 0, g = 0, bl = 0;
    for (let b = 0; b < 5; b++) {
      const [A, B] = BIO_FARBE[BIOME[b]], t = glatt(0.36, 0.64, nc);
      r += gew[b] * lerp(A[0], B[0], t); g += gew[b] * lerp(A[1], B[1], t); bl += gew[b] * lerp(A[2], B[2], t);
    }
    // Eis-Platten im Eisland, Eisdecke über Glutland
    if (gew[3] > 0.4 && n3 > 0.6) { const t = glatt(0.6, 0.72, n3) * 0.5; r = lerp(r, 168, t); g = lerp(g, 208, t); bl = lerp(bl, 232, t); }
    // Küste: Sand bzw. Eis
    const rt = riegel.length ? riegelT(px, py) : 0, pt = riegel.length ? passT(px, py) : 0;
    if (rt > 0.3) sperre[i] = 1;
    const kueste = rt > 0.5 ? 0 : 1 - glatt(0, 0.075, fv - LAND);   // im Riegel kein Sandstrand: die Berge reichen bis ans Wasser
    if (kueste > 0) {
      const eisK = gew[1] + gew[3] > 0.5, glutK = gew[4] > 0.5;
      const sand = glutK ? [38, 28, 32] : eisK ? [220, 232, 240] : [204, 186, 134];
      const t = kueste * (glutK ? 0.5 : 0.75);
      r = lerp(r, sand[0], t); g = lerp(g, sand[1], t); bl = lerp(bl, sand[2], t);
      if (kueste > 0.4) rel[i] = R.strand;
    }
    // Gebirgsrücken zwischen den Akten
    // Gebirge als eigenes Gelände: Rücken zwischen den Akten + Berge im Fjord-/Klamm-/Eis-/Glutland
    const nf2 = rauschen(SAAT + 31, px, py, 9) * 0.65 + rauschen(SAAT + 32, px, py, 4) * 0.35;
    let gebirge = ruecken * (0.3 + nf * 0.8);
    gebirge = Math.max(gebirge, gew[1] * glatt(0.5, 0.72, nf2) * 0.95, gew[2] * glatt(0.58, 0.78, nf2) * 0.8, gew[3] * glatt(0.55, 0.74, nf2) * 0.85, gew[4] * glatt(0.6, 0.78, nf2) * 0.75);
    gebirge *= 1 - (zone ? zt : 0);
    if (fv < LAND + 0.1) gebirge *= glatt(LAND, LAND + 0.1, fv);
    gebirge = Math.max(gebirge, rt);
    geb[i] = Math.min(255, Math.round(gebirge * 255));
    if (gebirge > 0.14) {   // Boden wird steinig, grau-braun, weich ausblendend
      const fels = bb === 3 ? [168, 186, 200] : bb === 4 ? [74, 56, 54] : bb === 1 ? [98, 104, 110] : [128, 118, 104];
      const t = glatt(0.14, 0.5, gebirge) * 0.9;
      r = lerp(r, fels[0], t); g = lerp(g, fels[1], t); bl = lerp(bl, fels[2], t);
    }
    if (pt > 0.3) {   // Klamm: dunkler, kahler Felsboden im Spalt
      const t = glatt(0.3, 0.9, pt) * 0.85;
      r = lerp(r, 92, t); g = lerp(g, 86, t); bl = lerp(bl, 82, t);
    }
    // Prägung um die Stationen
    if (zone && zt > 0) {
      const t = zt * 0.85;
      if (zone === "wald") { r = lerp(r, 84, t); g = lerp(g, 132, t); bl = lerp(bl, 64, t); }
      else if (zone === "fels") { r = lerp(r, 128, t); g = lerp(g, 122, t); bl = lerp(bl, 112, t); }
      else if (zone === "schnee") { r = lerp(r, 236, t); g = lerp(g, 242, t); bl = lerp(bl, 247, t); }
      else if (zone === "glut") { r = lerp(r, 52, t); g = lerp(g, 38, t); bl = lerp(bl, 42, t); }
    }
    // Lava im Glutland / Glut-Prägung
    let lv = false;
    const glutAnteil = Math.max(gew[4], zone === "glut" ? zt : 0);
    if (glutAnteil > 0.3 && rel[i] !== R.strand) {
      const ader = Math.abs(rauschen(SAAT + 21, px, py, 6) - 0.5) + (rauschen(SAAT + 22, px, py, 2.5) - 0.5) * 0.04;
      const grenze = 0.012 + 0.03 * glatt(0.3, 0.9, glutAnteil) + (zone === "glut" ? 0.008 * zt : 0);
      if (ader < grenze && !loch) {
        lv = true;
        const unterEis = gew[4] > 0.3 && n3 > 0.6 && zone !== "glut";
        const h = hash2(SAAT + 23, x, y);
        if (unterEis) { rel[i] = R.eisLava; r = lerp(r, 128, 0.62); g = lerp(g, 150, 0.62); bl = lerp(bl, 176, 0.62); }
        else { rel[i] = R.lava; r = 196 + h * 40; g = 52 + h * 50; bl = 16 + h * 14; }
        lava.push(i);
      }
    }
    // Schluchten im Klammland
    if (!lv && gew[2] > 0.45 && !loch) {
      const ader = Math.abs(rauschen(SAAT + 25, px, py, 7) - 0.5);
      if (ader < 0.028 * glatt(0.45, 0.8, gew[2])) { rel[i] = R.riss; r = 52; g = 48; bl = 48; }
    }
    // Relief-Licht
    const v = (hash2(SAAT + 13, x, y) - 0.5) * 9;
    rgb[i * 3] = r + v; rgb[i * 3 + 1] = g + v; rgb[i * 3 + 2] = bl + v;
    // ---- Zierobjekte
    if (loch || lv || rel[i] === R.riss || rel[i] === R.strand) continue;
    const h1 = hash2(SAAT + 50, x, y), h2 = hash2(SAAT + 51, x, y), h3 = hash2(SAAT + 52, x, y);
    // Biom für diese Kachel gewichtet auswürfeln (weiche Übergänge)
    let acc = 0, wb = bb; for (let b = 0; b < 5; b++) { acc += gew[b]; if (h3 < acc) { wb = b; break; } }
    const dichteWald = glatt(0.38, 0.62, nf);
    let art = 0;
    if (pt > 0.3) {   // im Spalt: nur vereinzelt Geröll, der Weg bleibt frei
      art = h1 < 0.12 ? D.fels : 0;
    } else if (rt > 0.5 && wandT(px, py)) {   // steile Wände direkt am Spalt: lückenlos große Gipfel
      art = D.berg;
    } else if (rt > 0.5) {   // Riegel: dicht an dicht große Gipfel, dazwischen Fels – kein Durchkommen
      art = h1 < 0.72 ? (h2 < 0.62 ? D.berg : D.bergM) : D.fels;
    } else if (gebirge > 0.3) {   // Kette: in der Mitte große Gipfel, zum Rand kleiner; keine Bäume dazwischen
      const pp = 0.05 + glatt(0.3, 0.85, gebirge) * 0.3;
      if (h1 < pp) art = gebirge > 0.7 ? D.berg : gebirge > 0.48 ? D.bergM : D.kleinBerg;
      else if (h1 < pp + 0.06) art = D.fels;
    } else if (gebirge > 0.16) {   // Vorgebirge: Felsen, vereinzelt Nadelbäume
      art = h1 < 0.07 ? (wb === 3 ? D.frostTanne : D.tanne) : h1 < 0.15 ? D.fels : 0;
    } else if (zone && zt > 0.05) {
      const t = zt;
      if (zone === "wald") art = h1 < 0.5 * t ? (h2 < 0.6 ? D.laub : D.tanne) : h1 < 0.5 * t + 0.04 ? D.busch : 0;
      else if (zone === "fels") art = h1 < 0.26 * t ? D.fels : h1 < 0.26 * t + 0.04 ? D.kleinBerg : 0;
      else if (zone === "schnee") art = h1 < 0.2 * t ? D.frostTanne : h1 < 0.2 * t + 0.1 * t ? D.fels : h1 < 0.38 * t ? D.nadel : 0;
      else if (zone === "glut") art = h1 < 0.17 * t ? D.schwarz : h1 < 0.17 * t + 0.03 ? D.kahl : 0;
    }
    if (!art && gebirge <= 0.16) {
      if (wb === 0) art = h1 < 0.5 * dichteWald + 0.05 ? (h2 < 0.58 ? D.laub : D.tanne) : h1 < 0.5 * dichteWald + 0.09 ? D.busch : h1 < 0.5 * dichteWald + 0.105 ? D.fels : 0;
      else if (wb === 1) art = h1 < 0.07 * dichteWald + 0.02 ? D.tanne : h1 < 0.07 * dichteWald + 0.07 ? (h2 < 0.5 ? D.fels : 0) : 0;
      else if (wb === 2) art = h1 < 0.13 ? D.fels : h1 < 0.17 ? D.tanne : 0;
      else if (wb === 3) art = h1 < 0.1 * dichteWald ? D.nadel : h1 < 0.1 * dichteWald + 0.05 ? D.frostTanne : h1 < 0.1 * dichteWald + 0.08 ? D.fels : h1 < 0.1 * dichteWald + 0.11 ? D.frostLaub : 0;
      else art = h1 < 0.09 ? D.schwarz : h1 < 0.097 ? D.kahl : 0;
    }
    if (art && fv < LAND + 0.1 && rt <= 0.5 && (art === D.berg || art === D.bergM || art === D.kleinBerg)) art = D.fels;
    dk[i] = art;
  }

  // Pass 3: Licht aus der Höhe (West-Nordwest) auf Land
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (f[i] < LAND) continue;
    const s = klammer((hoehe[i - 1] - hoehe[i + 1] + hoehe[i - W] - hoehe[i + W]) * 0.55, -0.16, 0.16);
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = rgb[i * 3 + k] * (1 + s);
  }
  return { W, H, f, rgb, dk, rel, bio, geb, lava, sperre, ruecken: null };
}

// ---------------------------------------------------------------- Zeichen-Hilfen
const KONTUR = "rgba(30,18,10,0.85)";

function neueCanvas(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

function felsZeichnen(g, r, r2, farbe, hell) {
  const st = (ox, oy, w, hh, f, hl) => {
    g.fillStyle = f; g.beginPath(); g.moveTo(ox - w, oy); g.lineTo(ox - w * 0.7, oy - hh * 0.7); g.lineTo(ox - w * 0.1, oy - hh); g.lineTo(ox + w * 0.7, oy - hh * 0.8); g.lineTo(ox + w, oy); g.closePath(); g.fill();
    g.fillStyle = hl; g.beginPath(); g.moveTo(ox - w * 0.7, oy - hh * 0.7); g.lineTo(ox - w * 0.1, oy - hh); g.lineTo(ox + w * 0.7, oy - hh * 0.8); g.lineTo(ox + w * 0.1, oy - hh * 0.4); g.closePath(); g.fill();
  };
  g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(1, 1, 9, 3.8, 0, 0, 7); g.fill();
  st(-2, 0, 8, 10 + r * 4, farbe[0], hell);
  if (r2 > 0.4) st(7, 2, 4.5, 6, farbe[1], hell);
}
const FELS_FARBE = { grau: ["#77716a", "#69645d"], kalt: ["#8d9aa6", "#7f8c98"], schwarz: ["#463b3e", "#3a3134"], dunkel: ["#5d6470", "#50565f"] };

const BERG_PAL = [   // je Biom: [Lichtseite, Schattenseite, Schnee, Schneeschatten]
  ["#978c7c", "#6c6358", "#dde5ec", "rgba(112,132,164,0.34)"],
  ["#7d8695", "#555d6b", "#d5dfe9", "rgba(100,122,160,0.38)"],
  ["#958e83", "#6a655d", "#dbe2e8", "rgba(112,132,160,0.34)"],
  ["#b3c2cf", "#899cb0", "#e7eef5", "rgba(120,150,190,0.34)"],
  ["#5b4849", "#372c2e", null, null],
];
// Ein Gipfel: runde Flanken, Licht- und Schattenseite, weiche Schneekappe, Bodenschatten; (0,0) = Fußpunkt
function gipfelZeichnen(g, w, h, bio, schnee, fein, r) {
  const pal = BERG_PAL[bio] || BERG_PAL[0];
  g.fillStyle = "rgba(0,0,0,0.26)"; g.beginPath(); g.ellipse(w * 0.12, w * 0.1, w * 1.08, w * 0.36, 0, 0, 7); g.fill();
  const koerper = () => {
    g.beginPath(); g.moveTo(-w, 0);
    g.bezierCurveTo(-w * 0.96, -h * 0.34, -w * 0.5, -h * 0.64, -w * 0.12, -h);
    g.quadraticCurveTo(w * 0.04, -h * 1.05, w * 0.16, -h * 0.97);
    g.bezierCurveTo(w * 0.5, -h * 0.68, w * 0.96, -h * 0.3, w, 0);
    g.quadraticCurveTo(0, w * 0.4, -w, 0); g.closePath();
  };
  const schatten = () => { g.beginPath(); g.moveTo(-w * 0.04, -h * 1.1); g.quadraticCurveTo(-w * 0.2, -h * 0.4, w * 0.1 + r * w * 0.12, w * 0.5); g.lineTo(w * 1.2, w * 0.5); g.lineTo(w * 1.2, -h * 1.1); g.closePath(); };
  g.save(); koerper(); g.clip();
  g.fillStyle = pal[0]; g.fillRect(-w * 1.2, -h * 1.2, w * 2.4, h * 1.2 + w);
  g.fillStyle = pal[1]; schatten(); g.fill();
  if (fein) {
    const gr = g.createLinearGradient(0, -h, 0, w * 0.3); gr.addColorStop(0, "rgba(255,255,255,0.12)"); gr.addColorStop(0.6, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(30,20,12,0.28)");
    g.fillStyle = gr; g.fillRect(-w * 1.2, -h * 1.2, w * 2.4, h * 1.2 + w);
    g.strokeStyle = "rgba(25,16,10,0.16)"; g.lineWidth = 0.8; g.lineCap = "round";
    g.beginPath(); g.moveTo(-w * 0.4, -h * 0.5); g.lineTo(-w * 0.3, -h * 0.12); g.moveTo(w * 0.35, -h * 0.55); g.lineTo(w * 0.5, -h * 0.1); g.moveTo(w * 0.12, -h * 0.3); g.lineTo(w * 0.2, 0); g.stroke();
    if (schnee) {
      const y0 = -h * (0.6 + r * 0.04);
      g.beginPath(); g.moveTo(-w * 1.2, -h * 1.2); g.lineTo(-w * 1.2, y0 + 2);
      g.bezierCurveTo(-w * 0.8, y0 + 5, -w * 0.62, y0 - 2, -w * 0.42, y0 + 3); g.bezierCurveTo(-w * 0.28, y0 + 8, -w * 0.12, y0 - 1, w * 0.02, y0 + 4);
      g.bezierCurveTo(w * 0.18, y0 + 9, w * 0.34, y0 - 1, w * 0.52, y0 + 3); g.bezierCurveTo(w * 0.7, y0 + 6, w * 0.9, y0 + 1, w * 1.2, y0 + 3);
      g.lineTo(w * 1.2, -h * 1.2); g.closePath();
      g.save(); g.clip(); g.fillStyle = pal[2]; g.fillRect(-w * 1.2, -h * 1.2, w * 2.4, h); g.fillStyle = pal[3]; schatten(); g.fill(); g.restore();
    }
    if (bio === 4) { g.strokeStyle = "rgba(255,120,50,0.7)"; g.lineWidth = 1; g.beginPath(); g.moveTo(w * 0.25, -h * 0.05); g.lineTo(w * 0.12, -h * 0.3); g.lineTo(w * 0.24, -h * 0.5); g.stroke(); }
  }
  g.restore();
  g.lineJoin = "round"; g.lineWidth = 0.6; g.strokeStyle = "rgba(30,20,12,0.42)"; koerper(); g.stroke();
}
function bergZeichnen(g, r, r2, art, bio, fein) {
  const gross = art === D.berg, mittel = art === D.bergM;
  const h = gross ? 40 + r * 10 : mittel ? 25 + r * 7 : 12 + r * 6, w = gross ? 21 + r2 * 4 : mittel ? 16 + r2 * 3 : 13 + r2 * 3;
  // Fußsteine verankern den Berg am Boden
  const stein = (x, y, rr) => { g.fillStyle = (BERG_PAL[bio] || BERG_PAL[0])[1]; g.beginPath(); g.ellipse(x, y, rr, rr * 0.62, 0, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,0.14)"; g.beginPath(); g.ellipse(x - rr * 0.2, y - rr * 0.25, rr * 0.55, rr * 0.3, 0, 0, 7); g.fill(); };
  gipfelZeichnen(g, w, h, bio, (gross && bio !== 4) || (mittel && (bio === 3 || bio === 1)), fein, r2);
  if (gross || mittel) { stein(-w * 0.9, w * 0.14, 3.4 + r * 1.2); stein(w * 0.82, w * 0.2, 2.8 + r2); }
  else stein(w * 0.7, w * 0.12, 2.4);
}

// Eisspitzen im Stil der Felsen: kantige Flächen (Licht links, Schatten rechts, helle Kappe), stumpf, weiche Kontur, Schneewehe
const EIS_PAL = ["#dde9f1", "#a4b8ca", "#f5f9fc", "rgba(38,48,66,0.38)"];   // Licht, Schatten, Kappe, Kontur
function nadelZeichnen(g, r, r2, fein = true) {
  g.fillStyle = "rgba(0,0,0,0.22)"; g.beginPath(); g.ellipse(1.5, 1, 11, 3.6, 0, 0, 7); g.fill();
  const spitze = (ox, w, hh, neig) => {   // neig: Kippen nach links/rechts
    const tx = ox + neig * hh, fx = tx + w * 0.08;
    const bl = [ox - w, 0], bm = [ox + w * 0.1, w * 0.32], br = [ox + w, 0];
    const tl = [tx - w * 0.6, -hh * 0.8], tp = [tx - w * 0.05, -hh], tr = [tx + w * 0.55, -hh * 0.78], tf = [fx, -hh * 0.68];
    const flaeche = (pts, farbe) => { g.fillStyle = farbe; g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.closePath(); g.fill(); };
    flaeche([bl, bm, tf, tl], EIS_PAL[0]);
    flaeche([bm, br, tr, tf], EIS_PAL[1]);
    flaeche([tl, tp, tr, tf], EIS_PAL[2]);
    if (fein) {
      g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = Math.max(0.7, w * 0.18); g.lineCap = "round";
      g.beginPath(); g.moveTo(ox - w * 0.55 + neig * hh * 0.15, -hh * 0.18); g.lineTo(tl[0] + w * 0.3, tl[1] + hh * 0.1); g.stroke();
      g.strokeStyle = "rgba(70,96,128,0.35)"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(...tf); g.lineTo(...bm); g.stroke();
    }
    g.lineJoin = "round"; g.lineWidth = 0.6; g.strokeStyle = EIS_PAL[3];
    g.beginPath(); g.moveTo(...bl); g.lineTo(...tl); g.lineTo(...tp); g.lineTo(...tr); g.lineTo(...br); g.lineTo(...bm); g.closePath(); g.stroke();
  };
  spitze(-5, 3.6, 9 + r * 4, -0.16);
  spitze(5.5, 3.2, 7 + r2 * 3, 0.18);
  spitze(0.5, 4.6, 13 + r2 * 5, 0.03);
  // Schneewehe am Fuß verankert die Gruppe im Boden
  g.fillStyle = "#eaf0f5"; g.beginPath(); g.ellipse(-1, 0.8, 8.5, 2.3, 0, 0, 7); g.fill();
  g.fillStyle = "rgba(110,135,165,0.22)"; g.beginPath(); g.ellipse(1.5, 1.5, 6.5, 1.2, 0, 0, 7); g.fill();
}

// ---------------------------------------------------------------- Weltkarte
export class Weltkarte {
  // onWahl(missionId): Tipp auf eine Station · onAkt(aktId): Tipp auf ein Akt-Schild oder in einen Nebel-Akt ·
  // onBewegung(): der Spieler schiebt/zoomt die Karte selbst (einmal je Geste)
  constructor(canvas, welt, { onWahl, onAkt, onBewegung } = {}) {
    this.cv = canvas; this.welt = welt; this.onWahl = onWahl || (() => {}); this.onAkt = onAkt || (() => {}); this.onBewegung = onBewegung || (() => {});
    this._aktTreffer = [];
    this.g = canvas.getContext("2d");
    this.dpr = 1; this.vw = 0; this.vh = 0;
    this.stand = null; this.gewaehlt = null;
    this.stat = new Map();
    this.kam = { x: 0, y: 0, z: 0.3 };
    this.cache = new Map(); this.cachePx = 0; this.l0 = new Map();
    this.zeiger = new Map();
    this.tween = null; this.traegheit = null;
    this.raf = 0; this.letzter = 0; this.laeuft = true;
    this.warte = null;
    this.gelaende = weltGelaende(welt);
    this.cx = Math.ceil(welt.breite / CH); this.cy = Math.ceil(welt.hoehe / CH);
    // Begrenzung: Umriss der Akte
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const a of welt.akte) {
      const [mx, my] = isoXY(a.mitte.x, a.mitte.y), r = a.radius * 1.38 * 1.414;
      x0 = Math.min(x0, mx - r * HW); x1 = Math.max(x1, mx + r * HW); y0 = Math.min(y0, my - r * HH - 60); y1 = Math.max(y1, my + r * HH + 40);
    }
    this.rahmen = { x0, x1, y0, y1 };
    this._baueSprites();
    canvas.style.touchAction = "none"; canvas.style.display = "block"; canvas.style.width = "100%"; canvas.style.height = "100%";
    canvas.style.userSelect = "none"; canvas.style.webkitUserSelect = "none"; canvas.style.webkitTapHighlightColor = "transparent";
    this._bindEreignisse();
    this.ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => this._groesse()) : null;
    const el = canvas.parentElement || canvas;
    if (this.ro) this.ro.observe(el);
    this._groesse();
    this.fontsTimer = 0;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this._anfordern());
    this._sichtbar = () => { if (!document.hidden) this._anfordern(); };
    document.addEventListener("visibilitychange", this._sichtbar);
  }

  // ---------- Schnittstelle
  setzeStand(stand, gewaehltId) {
    this.stand = stand || { akte: [], stationen: [] };
    this._uebergaenge = null;   // Akt-Übergänge neu berechnen (Landwege selbst bleiben im Gelände zwischengespeichert)
    this.stat = new Map();
    for (const s of this.stand.stationen || []) this.stat.set(s.id, s);
    if (gewaehltId !== undefined) this.gewaehlt = gewaehltId;
    this._anfordern();
  }
  waehle(id) { this.gewaehlt = id; this._anfordern(); }
  // Verdeckte Ränder in CSS-px (Kopfzeile, Missionsfenster, Knöpfe): Zentrieren und Einpassen nur im freien Teil
  setzeRand(r = {}) { this.rand = { oben: r.oben || 0, rechts: r.rechts || 0, unten: r.unten || 0, links: r.links || 0 }; }
  _frei() {
    const r = this.rand || { oben: 0, rechts: 0, unten: 0, links: 0 };
    return { w: Math.max(120, this.vw - r.links - r.rechts), h: Math.max(120, this.vh - r.oben - r.unten), dx: (r.links - r.rechts) / 2, dy: (r.oben - r.unten) / 2 };
  }
  _nahZoom() { return klammer(Math.max(1.05, this._zoomMin() * 2.5), this._zoomMin(), ZOOM_MAX); }
  zoomZu(id, sanft = true) {
    const s = this.stat.get(id) || (this.welt.stationen?.[id] ? { id, ...this.welt.stationen[id] } : null);
    if (!s) return;
    const z = this._nahZoom(), f = this._frei();
    const [wx, wy] = isoXY(s.x, s.y);
    this._ziel({ x: wx - f.dx / z, y: wy - 16 / z - f.dy / z, z }, sanft);
  }
  // Mehrere Stationen (z. B. den aktuellen Akt) in den freien Teil einpassen – höchstens so nah wie zoomZu
  zeigeStationen(ids, sanft = true) {
    const ps = ids.map((id) => this.stat.get(id)).filter(Boolean).map((s) => isoXY(s.x, s.y));
    if (!ps.length || !this.vw) return;
    const f = this._frei(), xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
    // Rand in Bildschirm-px: Namensschilder (bis ~90 px je Seite) und Schild/Sterne oben/unten bleiben im Bild
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const mx = Math.min(95, f.w * 0.2), my = Math.min(75, f.h * 0.16);   // kleine Handys: schmalerer Rand
    const z = klammer(Math.min((f.w - 2 * mx) / Math.max(1, x1 - x0), (f.h - 2 * my) / Math.max(1, y1 - y0)), this._zoomMin(), this._nahZoom());
    this._ziel({ x: (x0 + x1) / 2 - f.dx / z, y: (y0 + y1) / 2 - 10 / z - f.dy / z, z }, sanft);
  }
  insBild(id, sanft = true) {
    const s = this.stat.get(id); if (!s || !this.vw) return;
    const r = this.rand || { oben: 0, rechts: 0, unten: 0, links: 0 }, p = this.pixelVonStation(id), m = 60;
    if (p.x >= r.links + m && p.x <= this.vw - r.rechts - m && p.y >= r.oben + m && p.y <= this.vh - r.unten - m) return;
    const f = this._frei(), z = this.kam.z, [wx, wy] = isoXY(s.x, s.y);
    this._ziel({ x: wx - f.dx / z, y: wy - 16 / z - f.dy / z, z }, sanft);
  }
  ganzeWelt(sanft = true) {
    const z = this._zoomMin(), f = this._frei();
    this._ziel({ x: (this.rahmen.x0 + this.rahmen.x1) / 2 - f.dx / z, y: (this.rahmen.y0 + this.rahmen.y1) / 2 - f.dy / z, z }, sanft);
  }
  zoom(faktor) {
    const k = this.kam, z = klammer(k.z * faktor, this._zoomMin(), ZOOM_MAX);
    this._ziel({ x: k.x, y: k.y, z }, true, 260);
  }
  pixelVonStation(id) {
    const s = this.stat.get(id); if (!s) return null;
    const p = this._schirm(...isoXY(s.x, s.y)), sc = this._stationsGroesse(s, id === this.gewaehlt);
    return { x: p[0], y: p[1] - 22 * sc };
  }
  zerstoeren() {
    this.laeuft = false;
    if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0;
    if (this.ro) this.ro.disconnect();
    document.removeEventListener("visibilitychange", this._sichtbar);
    const c = this.cv;
    for (const [n, fn, o] of this._ev) c.removeEventListener(n, fn, o);
    for (const e of this.cache.values()) e.canvas.width = e.canvas.height = 0;
    for (const e of this.l0.values()) e.canvas.width = e.canvas.height = 0;
    this.cache.clear(); this.l0.clear(); this.cachePx = 0;
    if (this.puffer) { this.puffer.width = this.puffer.height = 0; this.puffer = null; }
  }

  // ---------- Größe, Kamera
  _groesse() {
    const el = this.cv.parentElement || this.cv;
    const w = el.clientWidth || this.cv.clientWidth, h = el.clientHeight || this.cv.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const erste = this.vw === 0;
    if (w === this.vw && h === this.vh && dpr === this.dpr) return;
    this.vw = w; this.vh = h; this.dpr = dpr;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    if (erste) { this.kam.z = this._zoomMin(); this.kam.x = (this.rahmen.x0 + this.rahmen.x1) / 2; this.kam.y = (this.rahmen.y0 + this.rahmen.y1) / 2; }
    this._begrenze(this.kam);
    this._anfordern();
  }
  _zoomMin() {
    if (!this.vw) return 0.2;
    const r = this.rahmen, f = this._frei();
    return Math.min(f.w / (r.x1 - r.x0), f.h / (r.y1 - r.y0)) * 0.94;
  }
  _begrenze(k) {
    k.z = klammer(k.z, this._zoomMin(), ZOOM_MAX);
    // im freien Teil (ohne verdeckte Ränder) begrenzen: Kamera-Mitte = Mitte des freien Teils minus Versatz
    const r = this.rahmen, f = this._frei(), hx = f.w / 2 / k.z, hy = f.h / 2 / k.z, ox = f.dx / k.z, oy = f.dy / k.z;
    const ein = (v, lo, hi, mitte) => (hi - lo) <= 0 ? mitte : klammer(v, lo, hi);
    const pad = 0.28;
    k.x = ein(k.x, r.x0 + hx * (1 - pad * 2) - 40 - ox, r.x1 - hx * (1 - pad * 2) + 40 - ox, (r.x0 + r.x1) / 2 - ox);
    k.y = ein(k.y, r.y0 + hy * (1 - pad * 2) - 40 - oy, r.y1 - hy * (1 - pad * 2) + 40 - oy, (r.y0 + r.y1) / 2 - oy);
    if (r.x1 - r.x0 < hx * 2 * 0.62) k.x = (r.x0 + r.x1) / 2 - ox;
    if (r.y1 - r.y0 < hy * 2 * 0.62) k.y = (r.y0 + r.y1) / 2 - oy;
  }
  _schirm(wx, wy) { const k = this.kam; return [(wx - k.x) * k.z + this.vw / 2, (wy - k.y) * k.z + this.vh / 2]; }
  _ziel(ziel, sanft, dauer) {
    if (!this.vw) { this.warte = { ziel, sanft }; return; }
    const z = klammer(ziel.z, this._zoomMin(), ZOOM_MAX), t = { x: ziel.x, y: ziel.y, z };
    this._begrenze(t);
    this.traegheit = null;
    if (!sanft) { this.tween = null; Object.assign(this.kam, t); this._anfordern(); return; }
    const von = { ...this.kam };
    const ds = Math.hypot((t.x - von.x) * Math.max(von.z, t.z), (t.y - von.y) * Math.max(von.z, t.z)), dz = Math.abs(Math.log(t.z / von.z));
    this.tween = { t0: performance.now(), dur: dauer || klammer(380 + ds * 0.45 + dz * 420, 420, 1100), von, nach: t };
    this._anfordern();
  }
  _zoomUm(faktor, sx, sy) {
    const k = this.kam, z0 = k.z, z1 = klammer(z0 * faktor, this._zoomMin(), ZOOM_MAX);
    k.x += (sx - this.vw / 2) * (1 / z0 - 1 / z1); k.y += (sy - this.vh / 2) * (1 / z0 - 1 / z1); k.z = z1;
    this._begrenze(k);
  }

  // ---------- Eingabe
  _bindEreignisse() {
    const c = this.cv;
    this._ev = [];
    const bind = (n, fn, o) => { c.addEventListener(n, fn, o); this._ev.push([n, fn, o]); };
    let tippOk = false, start = null, pinch = null, bewegt = 0, v = { x: 0, y: 0 }, probe = [], gemeldet = false;
    const melde = () => { if (!gemeldet) { gemeldet = true; this.onBewegung(); } };
    const pos = (e) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    bind("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      try { c.setPointerCapture(e.pointerId); } catch {}
      const p = pos(e);
      this.zeiger.set(e.pointerId, p);
      this.tween = null; this.traegheit = null;
      if (this.zeiger.size === 1) { tippOk = true; start = { ...p }; bewegt = 0; probe = [{ t: e.timeStamp, ...p }]; gemeldet = false; }
      else { tippOk = false; const [a, b] = [...this.zeiger.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; }
      this._anfordern();
    });
    bind("pointermove", (e) => {
      const alt = this.zeiger.get(e.pointerId); if (!alt) return;
      const p = pos(e);
      this.zeiger.set(e.pointerId, p);
      if (this.zeiger.size >= 2) {
        const [a, b] = [...this.zeiger.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (pinch) {
          const [oa, ob] = [...this.zeiger.values()];
          this._zoomUm(d / pinch.d, mx, my);
          // Mitte mitnehmen
          const vorM = pinch.m || { x: mx, y: my };
          this.kam.x -= (mx - vorM.x) / this.kam.z; this.kam.y -= (my - vorM.y) / this.kam.z;
          this._begrenze(this.kam);
        }
        pinch = { d, m: { x: mx, y: my } };
        tippOk = false; melde();
      } else {
        const dx = p.x - alt.x, dy = p.y - alt.y;
        bewegt = Math.max(bewegt, Math.hypot(p.x - start.x, p.y - start.y));
        if (bewegt >= 8) { tippOk = false; melde(); }
        if (!tippOk || bewegt >= 8) {
          this.kam.x -= dx / this.kam.z; this.kam.y -= dy / this.kam.z; this._begrenze(this.kam);
          probe.push({ t: e.timeStamp, ...p }); if (probe.length > 6) probe.shift();
        }
      }
      this._anfordern();
    });
    const ende = (e, abbruch) => {
      if (!this.zeiger.has(e.pointerId)) return;
      const p = pos(e);
      this.zeiger.delete(e.pointerId);
      try { c.releasePointerCapture(e.pointerId); } catch {}
      if (this.zeiger.size === 0) {
        if (tippOk && !abbruch && bewegt < 8) {
          // Akt-Schilder liegen oben (zuletzt gezeichnet) → zuerst; dann Stationen; dann die Fläche eines Nebel-Akts
          const schild = this._trefferSchild(p.x, p.y), id = schild ? null : this._trefferStation(p.x, p.y), akt = schild || (id ? null : this._trefferAkt(p.x, p.y));
          if (id) { this.gewaehlt = id; this.onWahl(id); } else if (akt) this.onAkt(akt);
        }
        else if (!abbruch && probe.length >= 2) {
          const a = probe[0], b = probe[probe.length - 1], dt = b.t - a.t;
          if (dt >= 8 && dt < 200 && e.timeStamp - b.t < 90) {
            let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;   // px/ms
            const vb = Math.hypot(vx, vy);
            if (vb > 2) { vx *= 2 / vb; vy *= 2 / vb; }
            if (vb > 0.15) this.traegheit = { vx, vy };
          }
        }
        pinch = null; tippOk = false;
      } else if (this.zeiger.size === 1) {
        pinch = null; const q = [...this.zeiger.values()][0]; start = { ...q }; bewegt = 99;
      }
      this._anfordern();
    };
    bind("pointerup", (e) => ende(e, false));
    bind("pointercancel", (e) => ende(e, true));
    bind("lostpointercapture", (e) => { if (this.zeiger.has(e.pointerId)) ende(e, true); });
    bind("wheel", (e) => {
      e.preventDefault();
      const r = c.getBoundingClientRect(), f = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1;
      this.tween = null; this.traegheit = null; this.onBewegung();
      this._zoomUm(Math.exp(-e.deltaY * f * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - r.left, e.clientY - r.top);
      this._anfordern();
    }, { passive: false });
    bind("contextmenu", (e) => e.preventDefault());
    // Safari: Gesten der Seite unterdrücken
    bind("gesturestart", (e) => e.preventDefault());
  }
  // Akt-Schild (gezeichnete Fläche, etwas großzügiger) oder Fläche eines Akts im Nebel
  _trefferSchild(px, py) {
    for (const t of this._aktTreffer) if (px >= t.x - 4 && px <= t.x + t.w + 4 && py >= t.y - 4 && py <= t.y + t.h + 4) return t.id;
    return null;
  }
  _trefferAkt(px, py) {
    for (const t of this._aktTreffer) if (px >= t.x - 8 && px <= t.x + t.w + 8 && py >= t.y - 8 && py <= t.y + t.h + 8) return t.id;
    const k = this.kam, wx = (px - this.vw / 2) / k.z + k.x, wy = (py - this.vh / 2) / k.z + k.y;
    const tx = (wx / HW + wy / HH) / 2, ty = (wy / HH - wx / HW) / 2;
    for (const a of this.stand?.akte || []) if (a.zustand === "nebel" && Math.hypot(tx - a.mitte.x, ty - a.mitte.y) <= a.radius * 0.9) return a.id;
    return null;
  }
  _trefferStation(px, py) {
    if (!this.stand) return null;
    let best = null, bd = 28;
    for (const s of this.stand.stationen || []) {
      const p = this._schirm(...isoXY(s.x, s.y)), sc = this._stationsGroesse(s, s.id === this.gewaehlt);
      const d = Math.min(Math.hypot(px - p[0], py - (p[1] - 22 * sc)), Math.hypot(px - p[0], py - p[1]));
      if (d < bd) { bd = d; best = s.id; }
    }
    return best;
  }

  // ---------- Schleife
  _anfordern() { if (this.laeuft && !this.raf && !document.hidden) this.raf = requestAnimationFrame((t) => this._bild(t)); }
  _bild(t) {
    this.raf = 0;
    if (!this.laeuft) return;
    if (this.warte && this.vw) { const w = this.warte; this.warte = null; this._ziel(w.ziel, false); }
    let aktiv = false;
    const jetzt = performance.now();
    if (this.tween) {
      const q = this.tween, u = klammer((jetzt - q.t0) / q.dur, 0, 1), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      this.kam.x = lerp(q.von.x, q.nach.x, e); this.kam.y = lerp(q.von.y, q.nach.y, e); this.kam.z = Math.exp(lerp(Math.log(q.von.z), Math.log(q.nach.z), e));
      if (u >= 1) this.tween = null; aktiv = true;
    }
    if (this.traegheit && this.zeiger.size === 0) {
      const dt = Math.min(48, jetzt - (this.letzter || jetzt - 16)), q = this.traegheit;
      this.kam.x -= q.vx * dt / this.kam.z; this.kam.y -= q.vy * dt / this.kam.z;
      const dampf = Math.pow(0.0012, dt / 1000); q.vx *= dampf; q.vy *= dampf;
      this._begrenze(this.kam);
      if (Math.hypot(q.vx, q.vy) < 0.02) this.traegheit = null; aktiv = true;
    }
    if (this.zeiger.size) aktiv = true;
    const ambient = this._zeichne(jetzt / 1000);
    this.letzter = jetzt;
    if (this._offeneChunks) aktiv = true;
    if (aktiv) this._anfordern();
    else if (ambient && this.laeuft) {   // nur Nebel/Puls/Glut: gemächlich (≈ 30 Bilder/s)
      this.raf = requestAnimationFrame((tt) => { this.raf = 0; if (tt - this.letzter < 30) { this._anfordern(); return; } this._bild(tt); });
    }
  }

  // ---------- Sprites (frische Canvas je Sprite)
  _baueSprites() {
    const weich = (r, gr, b, groesse, stufen) => {
      const c = neueCanvas(groesse, groesse), g = c.getContext("2d"), m = groesse / 2;
      const gr1 = g.createRadialGradient(m, m, 0, m, m, m);
      for (const [s, a] of stufen) gr1.addColorStop(s, `rgba(${r},${gr},${b},${a})`);
      g.fillStyle = gr1; g.fillRect(0, 0, groesse, groesse);
      return c;
    };
    this.sp = { puff: {}, basis: {}, glut: weich(255, 140, 50, 64, [[0, 0.95], [0.35, 0.45], [1, 0]]), puls: weich(255, 170, 60, 96, [[0, 0.9], [0.5, 0.35], [1, 0]]), schein: weich(255, 250, 220, 96, [[0, 0.9], [0.5, 0.3], [1, 0]]) };
    for (const b of BIOME) {
      const [r, g, bl] = NEBEL_TON[b];
      this.sp.puff[b] = weich(r, g, bl, 160, [[0, 0.9], [0.45, 0.55], [0.75, 0.18], [1, 0]]);
      this.sp.basis[b] = weich(r - 8, g - 8, bl - 6, 256, [[0, 0.9], [0.45, 0.8], [0.72, 0.45], [0.9, 0.12], [1, 0]]);
    }
    this.sp.puff.rand = weich(150, 176, 196, 160, [[0, 0.7], [0.5, 0.35], [1, 0]]);
    // Nebelwolken-Plätze je Akt (fest, aus dem Seed)
    this.wolken = {};
    for (const a of this.welt.akte) {
      const l = [], [mx, my] = isoXY(a.mitte.x, a.mitte.y), rx = a.radius * 1.414 * HW, ry = a.radius * 1.414 * HH;
      for (let i = 0; i < 34; i++) {
        const w = hash2(SAAT + 300 + a.nr, i, 1) * Math.PI * 2, d = Math.sqrt(hash2(SAAT + 301 + a.nr, i, 2)) * 1.25;
        l.push({ x: mx + Math.cos(w) * rx * d, y: my + Math.sin(w) * ry * d * 1.05, r: 150 + hash2(SAAT + 302, i, a.nr) * 190, ph: hash2(SAAT + 303, i, a.nr) * 6.28, sp: 0.04 + hash2(SAAT + 304, i, a.nr) * 0.05, a: 0.45 + hash2(SAAT + 305, i, a.nr) * 0.35 });
      }
      this.wolken[a.id] = l;
    }
    // Wolken am Rand der Welt
    this.randWolken = [];
    const Wb = this.welt.breite, Hb = this.welt.hoehe;
    for (let i = 0; i < 70; i++) {
      const u = hash2(SAAT + 400, i, 1) * 4, t = hash2(SAAT + 401, i, 2);
      const gx = u < 1 ? t * Wb : u < 2 ? Wb : u < 3 ? (1 - t) * Wb : 0, gy = u < 1 ? 0 : u < 2 ? t * Hb : u < 3 ? Hb : (1 - t) * Hb;
      const ix = gx + (Wb / 2 - gx) * 0.03 * hash2(SAAT + 402, i, 3) * 6, iy = gy + (Hb / 2 - gy) * 0.03 * hash2(SAAT + 402, i, 4) * 6;
      const [wx, wy] = isoXY(ix, iy);
      this.randWolken.push({ x: wx, y: wy, r: 160 + hash2(SAAT + 403, i, 5) * 220, ph: hash2(SAAT + 404, i, 6) * 6.28, sp: 0.03 + hash2(SAAT + 405, i, 7) * 0.04, a: 0.5 + hash2(SAAT + 406, i, 8) * 0.4 });
    }
    // Lava-Glühpunkte (Weltkoordinaten)
    const G = this.gelaende, W = G.W;
    this.glut = G.lava.map((i) => { const [wx, wy] = isoXY((i % W) + 0.5, Math.floor(i / W) + 0.5); return { x: wx, y: wy + HH * 0.2, p: hash2(SAAT + 500, i, 1) * 6.28, e: G.rel[i] === R.eisLava ? 0.5 : 1 }; });
  }

  // ---------- Chunks
  _chunkRahmen(cx, cy) {
    const x0 = cx * CH, y0 = cy * CH, x1 = Math.min(this.welt.breite, x0 + CH), y1 = Math.min(this.welt.hoehe, y0 + CH);
    const wx0 = (x0 - y1) * HW, wx1 = (x1 - y0) * HW, wy0 = (x0 + y0) * HH, wy1 = (x1 + y1) * HH;
    return { cx, cy, x0, y0, x1, y1, ox: wx0 - MARG.l, oy: wy0 - MARG.o, w: wx1 - wx0 + MARG.l + MARG.r, h: wy1 - wy0 + MARG.o + MARG.u };
  }
  _chunk(c, stufe, backen) {
    if (stufe === 0) {
      const k = c.cx + ":" + c.cy; let e = this.l0.get(k);
      if (!e && backen) { e = this._backe(c, 0); this.l0.set(k, e); }
      return e || null;
    }
    const key = stufe + ":" + c.cx + ":" + c.cy;
    let e = this.cache.get(key);
    if (e) { this.cache.delete(key); this.cache.set(key, e); return e; }
    if (!backen) return null;
    e = this._backe(c, stufe);
    this.cache.set(key, e); this.cachePx += e.px;
    const limit = Math.max(this.vw < 700 || this.vh < 500 ? 14e6 : PIXEL_BUDGET, this._sichtPx || 0);
    while (this.cachePx > limit && this.cache.size > 1) {
      const [ak, av] = this.cache.entries().next().value;
      if (ak === key) break;
      this.cache.delete(ak); this.cachePx -= av.px; av.canvas.width = av.canvas.height = 0;
    }
    return e;
  }
  _backe(c, stufe) {
    const G = this.gelaende, W = G.W;
    const L = STUFEN[stufe], sc = L * this.dpr;
    // IMMER eine frische Canvas (WebKit/iPad: Wiederverwendung führt zu leeren Chunks)
    const cv = neueCanvas(c.w * sc, c.h * sc);
    const g = cv.getContext("2d");
    g.setTransform(sc, 0, 0, sc, -c.ox * sc, -c.oy * sc);
    const fein = stufe >= 2;
    for (let y = c.y0; y < c.y1; y++) for (let x = c.x0; x < c.x1; x++) {
      const i = y * W + x, px = (x - y) * HW, py = (x + y) * HH;
      g.fillStyle = `rgb(${G.rgb[i * 3] | 0},${G.rgb[i * 3 + 1] | 0},${G.rgb[i * 3 + 2] | 0})`;
      g.beginPath(); g.moveTo(px, py - 0.7); g.lineTo(px + HW + 1, py + HH); g.lineTo(px, py + 2 * HH + 0.7); g.lineTo(px - HW - 1, py + HH); g.closePath(); g.fill();
    }
    if (fein) for (let y = c.y0; y < c.y1; y++) for (let x = c.x0; x < c.x1; x++) this._detail(g, G, x, y, stufe);
    // Zierobjekte, hinten nach vorn
    const items = [];
    for (let y = Math.max(0, c.y0 - 3); y < Math.min(G.H, c.y1 + 3); y++) for (let x = Math.max(0, c.x0 - 3); x < Math.min(W, c.x1 + 3); x++) {
      const i = y * W + x, art = G.dk[i]; if (!art) continue;
      const berg = art === D.berg || art === D.bergM || art === D.kleinBerg;
      if (!berg && (x < c.x0 || x >= c.x1 || y < c.y0 || y >= c.y1)) continue;   // große Gipfel der Nachbar-Chunks ragen herein
      const r = hash2(SAAT + 77, x, y), r2 = hash2(SAAT + 78, x, y), [mx, my] = isoXY(x + 0.5, y + 0.5);
      const jit = berg ? 0.5 : 1;
      items.push({ art, r, r2, i, x: mx + (r - 0.5) * 14 * jit, y: my + (r2 - 0.5) * 6 * jit + 2 });
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) this._deko(g, it, stufe, G);
    return { canvas: cv, ox: c.ox, oy: c.oy, w: c.w, h: c.h, px: cv.width * cv.height, stufe };
  }
  _detail(g, G, x, y, stufe) {
    const i = y * G.W + x, [mx, my0] = isoXY(x + 0.5, y + 0.5), my = my0 + 0;
    const h = hash2(SAAT + 31, x, y), h2 = hash2(SAAT + 32, x, y), rl = G.rel[i], bn = G.bio[i];
    if (G.f[i] < LAND) {
      if (h > 0.62) { g.strokeStyle = "rgba(210,236,248,0.26)"; g.lineWidth = 1; g.beginPath(); g.moveTo(mx - 7 + h2 * 6, my - 1); g.lineTo(mx + 1 + h2 * 6, my - 1); g.stroke(); }
      if (h < 0.1 && G.f[i] > LAND - 0.1) { g.strokeStyle = "rgba(255,255,255,0.4)"; g.lineWidth = 1; g.beginPath(); g.moveTo(mx - 6 + h2 * 5, my + 2); g.lineTo(mx + 4 + h2 * 3, my + 2); g.stroke(); }
      return;
    }
    if (rl === R.lava) {
      g.strokeStyle = "rgba(255,225,110,0.85)"; g.lineWidth = 1.6; g.lineCap = "round";
      g.beginPath(); g.moveTo(mx - 9, my + (h - 0.5) * 3); g.lineTo(mx - 3, my - 2 + h2 * 3); g.lineTo(mx + 2, my + 1 - h * 2); g.lineTo(mx + 9, my - 1 + (h2 - 0.5) * 3); g.stroke();
      return;
    }
    if (rl === R.eisLava) { g.strokeStyle = "rgba(255,200,120,0.5)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(mx - 7, my); g.lineTo(mx - 1, my - 2 + h2 * 3); g.lineTo(mx + 7, my + 1); g.stroke(); g.fillStyle = "rgba(255,255,255,0.28)"; g.beginPath(); g.ellipse(mx + 2, my - 3, 4, 1.2, 0, 0, 7); g.fill(); return; }
    if (rl === R.riss) { g.fillStyle = "rgba(0,0,0,0.35)"; g.beginPath(); g.moveTo(mx - 12, my); g.lineTo(mx, my - 6); g.lineTo(mx + 12, my); g.lineTo(mx, my + 6); g.closePath(); g.fill(); return; }
    if (G.geb[i] > 60) {   // Gebirgsboden: Steinchen
      if (h > 0.35) { g.fillStyle = "rgba(60,52,44,0.3)"; g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 16, my + (h - 0.7) * 6, 1.8, 0.9, 0, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,0.18)"; g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 16 - 0.4, my + (h - 0.7) * 6 - 0.5, 1, 0.5, 0, 0, 7); g.fill(); }
      return;
    }
    if (bn === 0) {   // Gras
      if (h > 0.45) { g.strokeStyle = "rgba(30,70,30,0.35)"; g.lineWidth = 1; const tx = mx + (h2 - 0.5) * 16, ty = my + (h - 0.7) * 6; g.beginPath(); g.moveTo(tx - 1.5, ty); g.lineTo(tx - 2.5, ty - 3); g.moveTo(tx, ty); g.lineTo(tx, ty - 4); g.moveTo(tx + 1.5, ty); g.lineTo(tx + 2.5, ty - 3); g.stroke(); }
    } else if (bn === 3) {   // Schnee
      if (h > 0.55) { g.fillStyle = "rgba(255,255,255,0.55)"; g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 14, my + (h - 0.8) * 5, 4.2, 1.3, 0, 0, 7); g.fill(); }
      else if (h < 0.18) { g.fillStyle = "rgba(150,180,205,0.38)"; g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 12, my + (h - 0.1) * 6, 3, 0.9, 0, 0, 7); g.fill(); }
    } else if (bn === 4) {   // Glutland
      if (h > 0.8) { g.fillStyle = "rgba(255,120,50,0.5)"; g.beginPath(); g.arc(mx + (h2 - 0.5) * 12, my + (h - 0.9) * 8, 0.9, 0, 7); g.fill(); }
      else if (h > 0.45) { g.fillStyle = "rgba(20,14,16,0.3)"; g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 14, my + (h - 0.6) * 5, 2.6, 1.1, 0, 0, 7); g.fill(); }
    } else {   // Fels / Fjordgestein
      if (h > 0.6) { g.fillStyle = "rgba(0,0,0,0.15)"; g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 14, my + (h - 0.8) * 5, 2.4, 1.2, 0, 0, 7); g.fill(); }
    }
  }
  _deko(g, it, stufe, G) {
    const bn = G.bio[it.i], art = it.art, r = it.r, r2 = it.r2;
    if (stufe <= 1) {   // klein und einfach
      g.save(); g.translate(it.x, it.y);
      if (art === D.laub || art === D.frostLaub) { g.fillStyle = art === D.frostLaub ? "#7d9a88" : "#46823f"; g.beginPath(); g.arc(0, -10, 10, 0, 7); g.fill(); }
      else if (art === D.tanne || art === D.frostTanne) { g.fillStyle = art === D.frostTanne ? "#9fb7b0" : "#2f5e3b"; g.beginPath(); g.moveTo(0, -30); g.lineTo(9, 0); g.lineTo(-9, 0); g.closePath(); g.fill(); }
      else if (art === D.busch) { g.fillStyle = "#4f8040"; g.beginPath(); g.arc(0, -3, 6, 0, 7); g.fill(); }
      else if (art === D.berg || art === D.bergM || art === D.kleinBerg) bergZeichnen(g, r, r2, art, bn, false);
      else if (art === D.nadel) nadelZeichnen(g, r, r2, false);
      else { g.fillStyle = art === D.schwarz ? "#3a3134" : bn === 3 ? "#8d9aa6" : "#77716a"; g.beginPath(); g.ellipse(0, -4, 8, 6, 0, 0, 7); g.fill(); }
      g.restore(); return;
    }
    switch (art) {
      case D.laub: zeichneBaum(g, it.x, it.y, { art: "baum", variante: r, variante2: r2, boden: "gras" }); break;
      case D.tanne: zeichneBaum(g, it.x, it.y, { art: "tanne", variante: r, variante2: r2, boden: bn === 3 ? "schnee" : "gras" }); break;
      case D.frostTanne: zeichneBaum(g, it.x, it.y, { art: "tanne", variante: r, variante2: r2, boden: "schnee", stil: "frost" }); break;
      case D.frostLaub: zeichneBaum(g, it.x, it.y, { art: "baum", variante: r, variante2: r2, boden: "schnee", stil: "frost" }); break;
      case D.kahl: zeichneBaum(g, it.x, it.y, { art: r2 > 0.5 ? "tanne" : "baum", variante: r, variante2: r2, stil: "kahl" }); break;
      case D.busch: {
        g.save(); g.translate(it.x, it.y);
        g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(1, 1, 6, 2.5, 0, 0, 7); g.fill();
        for (const [x, y, rr, f] of [[-3, -3, 4.4, "#4d7d3c"], [3, -3.5, 4.8, "#5c8f46"], [0, -6, 4, "#68a050"]]) { g.fillStyle = f; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); }
        if (r > 0.6) { g.fillStyle = "#e65c5c"; g.beginPath(); g.arc(2, -6, 0.9, 0, 7); g.arc(-3, -4, 0.9, 0, 7); g.fill(); }
        g.restore(); break;
      }
      case D.fels: case D.schwarz: {
        g.save(); g.translate(it.x, it.y); const s = 0.85 + r * 0.3; g.scale(s, s);
        const pal = art === D.schwarz ? FELS_FARBE.schwarz : bn === 3 ? FELS_FARBE.kalt : bn === 1 ? FELS_FARBE.dunkel : FELS_FARBE.grau;
        felsZeichnen(g, r, r2, pal, art === D.schwarz ? "rgba(255,140,80,0.2)" : bn === 3 ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.22)");
        g.restore(); break;
      }
      case D.berg: case D.bergM: case D.kleinBerg: g.save(); g.translate(it.x, it.y); bergZeichnen(g, r, r2, art, bn, true); g.restore(); break;
      case D.nadel: g.save(); g.translate(it.x, it.y); nadelZeichnen(g, r, r2); g.restore(); break;
    }
  }

  // ---------- Zeichnen
  _stufeFuer(z) { return z <= 0.21 ? 0 : z <= 0.42 ? 1 : z <= 0.84 ? 2 : 3; }
  _stationsGroesse(s, gew) { return klammer(0.5 + this.kam.z * 0.55, 0.64, 1.15) * (gew ? 1.28 : 1); }

  _zeichne(t) {
    const g = this.g, k = this.kam, vw = this.vw, vh = this.vh;
    if (!vw) return false;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const z = k.z, stufe = this._stufeFuer(z);
    // sichtbarer Weltausschnitt
    const wx0 = k.x - vw / 2 / z, wx1 = k.x + vw / 2 / z, wy0 = k.y - vh / 2 / z, wy1 = k.y + vh / 2 / z;
    // Gelände in einen Zwischenspeicher (Puffer) zeichnen; steht die Kamera still, genügt ein einziges Blit
    const schluessel = k.x + "," + k.y + "," + z + "," + vw + "," + vh + "," + this.dpr;
    if (!this.puffer || this.puffer.width !== this.cv.width || this.puffer.height !== this.cv.height) { this.puffer = neueCanvas(this.cv.width, this.cv.height); this.pufferKey = ""; }
    if (this.pufferKey !== schluessel || this._offeneChunks) {
      const pc = this.puffer.getContext("2d");
      pc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      pc.imageSmoothingEnabled = true; pc.imageSmoothingQuality = "medium";
      pc.fillStyle = `rgb(${MEER_BG[0]},${MEER_BG[1]},${MEER_BG[2]})`; pc.fillRect(0, 0, vw, vh);
      this._gelaendeZeichnen(pc, stufe, wx0, wx1, wy0, wy1);
      this.pufferKey = this._offeneChunks ? "" : schluessel;
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.puffer, 0, 0); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "medium";
    // Lava-Glühen (nur nah genug, nur im Bild)
    let ambient = false;
    if (z > 0.3 && this.glut.length) {
      g.globalCompositeOperation = "lighter";
      let n = 0;
      for (const p of this.glut) {
        if (p.x < wx0 || p.x > wx1 || p.y < wy0 || p.y > wy1) continue;
        if (++n > 260) break;
        const a = (0.16 + 0.12 * Math.sin(t * 1.7 + p.p)) * p.e, r = 22 * z * (0.9 + 0.2 * Math.sin(t * 1.3 + p.p));
        g.globalAlpha = a; g.drawImage(this.sp.glut, (p.x - k.x) * z + vw / 2 - r, (p.y - k.y) * z + vh / 2 - r, r * 2, r * 2);
      }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      if (n) ambient = true;
    }
    // Weltrand: Nebelwolken
    g.globalCompositeOperation = "source-over";
    for (const w of this.randWolken) {
      const wxp = w.x + Math.sin(t * w.sp + w.ph) * 40, wyp = w.y + Math.cos(t * w.sp * 0.8 + w.ph) * 10;
      if (wxp + w.r < wx0 || wxp - w.r > wx1 || wyp + w.r * 0.5 < wy0 || wyp - w.r * 0.5 > wy1) continue;
      g.globalAlpha = w.a * 0.8; g.drawImage(this.sp.puff.rand, (wxp - k.x) * z + vw / 2 - w.r * z, (wyp - k.y) * z + vh / 2 - w.r * 0.55 * z, w.r * 2 * z, w.r * 1.1 * z);
      ambient = true;
    }
    g.globalAlpha = 1;
    // Wege, Stationen, Nebel
    if (this.stand) {
      this._wege(g, t);
      if (this._nebel(g, t, wx0, wx1, wy0, wy1)) ambient = true;
      this._beschriftung(g, t);
      if (this._stationen(g, t)) ambient = true;
      this._schilder(g, t);
    }
    return ambient;
  }

  _gelaendeZeichnen(g, stufe, wx0, wx1, wy0, wy1) {
    const k = this.kam, z = k.z, vw = this.vw, vh = this.vh;
    // Chunks sammeln
    const sicht = [];
    for (let cy = 0; cy < this.cy; cy++) for (let cx = 0; cx < this.cx; cx++) {
      const c = this._chunkRahmen(cx, cy);
      if (c.ox > wx1 || c.ox + c.w < wx0 || c.oy > wy1 || c.oy + c.h < wy0) continue;
      sicht.push(c);
    }
    sicht.sort((a, b) => (a.cx + a.cy) - (b.cx + b.cy));
    // Pixelbedarf der sichtbaren Chunks (für das Cache-Budget)
    const sc = STUFEN[stufe] * this.dpr;
    this._sichtPx = stufe ? sicht.reduce((s, c) => s + c.w * c.h * sc * sc, 0) * 1.25 : 0;
    let gebacken = 0, offen = false;
    const t0 = performance.now();
    if (stufe > 0) {   // zuerst fehlende Chunks vorbacken (von der Mitte nach außen), begrenzt je Bild
      const fehl = sicht.filter((c) => !this.cache.has(stufe + ":" + c.cx + ":" + c.cy));
      fehl.sort((a, b) => Math.hypot(a.ox + a.w / 2 - k.x, a.oy + a.h / 2 - k.y) - Math.hypot(b.ox + b.w / 2 - k.x, b.oy + b.h / 2 - k.y));
      for (const c of fehl) { if (gebacken >= 10 || performance.now() - t0 > 9) break; this._chunk(c, stufe, true); gebacken++; }
    }
    for (const c of sicht) {
      let e = null;
      if (stufe > 0) {
        e = this._chunk(c, stufe, false);
        if (!e) { offen = true; e = this._chunk(c, stufe - 1 >= 1 ? stufe - 1 : 2, false) || this._chunk(c, stufe + 1 <= 3 ? stufe + 1 : 2, false) || this._chunk(c, 2, false) || this._chunk(c, 1, false) || this._chunk(c, 3, false); }
      }
      if (!e) e = this._chunk(c, 0, true);
      const x = (c.ox - k.x) * z + vw / 2, y = (c.oy - k.y) * z + vh / 2;
      g.drawImage(e.canvas, x, y, c.w * z, c.h * z);
    }
    this._offeneChunks = offen;
  }

  _stationenVon(aktId) { return (this.stand.stationen || []).filter((s) => s.akt === aktId).sort((a, b) => a.nr - b.nr); }

  _kurve(g, pts, tangente) {
    // Catmull-Rom durch pts (Schirmkoordinaten); liefert die abgetasteten Punkte
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const n = 14;
      for (let j = 0; j < n; j++) {
        const u = j / n, u2 = u * u, u3 = u2 * u;
        out.push([
          0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3),
          0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3),
        ]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  // Dein Schiff auf dem Seeweg zwischen zwei Akten (blau-gold wie am Kai), in Fahrtrichtung, in der Mitte der Seestrecke
  _seeSchiff(g, m, sk) {
    const k = Math.floor(m.length / 2), p = m[k], q = m[Math.min(m.length - 1, k + 3)], r = m[Math.max(0, k - 3)];
    // Schirmrichtung → Kachelrichtung (Iso umkehren): dx_k ∝ dx/HW + dy/HH, dy_k ∝ dy/HH − dx/HW
    const dx = q[0] - r[0], dy = q[1] - r[1], kurs = Math.atan2(dy / HH - dx / HW, dx / HW + dy / HH);
    g.save(); g.setLineDash([]); g.globalAlpha = 1; g.translate(p[0], p[1]); g.scale(1.05 * sk, 1.05 * sk);
    try { zeichneHandelsschiff(g, 0, 0, { kurs, var: 0, stil: "spieler", t: 0, fahrt: true, einfach: false, merk: (this._seeMerk ||= {}), eigen: true }); } catch (_) { /* Zier darf die Karte nicht stoppen */ }
    g.restore();
  }
  _strich(g, pts, farbe, breite, dash, alpha = 1) {
    g.globalAlpha = alpha; g.strokeStyle = farbe; g.lineWidth = breite; g.setLineDash(dash); g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
  }
  _wege(g, t) {
    const z = this.kam.z, sk = klammer(0.6 + z * 0.5, 0.75, 1.2), akte = this.stand.akte || [];
    for (let ai = 0; ai < akte.length; ai++) {
      const a = akte[ai]; if (a.zustand === "nebel") continue;
      const st = this._stationenVon(a.id); if (!st.length) continue;
      const P = st.map((s) => this._schirm(...isoXY(s.x, s.y)));
      for (let i = 0; i + 1 < st.length; i++) {
        // Segment mit Nachbarn für die Tangente
        const seg = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
        const pts = this._kurve(g, seg);
        // _kurve über 4 Punkte liefert drei Abschnitte; wir nehmen nur den mittleren
        const n = 14, mitte = pts.slice(n, 2 * n + 1);
        const fertig = st[i].zustand === "fertig" && st[i + 1].zustand !== "gesperrt";
        const gesperrt = st[i + 1].zustand === "gesperrt";
        this._strich(g, mitte, "rgba(20,12,6,0.6)", 4.4 * sk, [9 * sk, 7 * sk], 1);
        this._strich(g, mitte, fertig ? "#f2c75a" : gesperrt ? "rgba(190,190,196,0.75)" : "#f4ecd2", 2.2 * sk, [9 * sk, 7 * sk], 1);
      }
    }
    // Übergänge zwischen den Akten: Landweg (nicht übers Meer). Offener Akt → bis zu seinem ersten Ort, sonst verblassend in den Nebel
    for (const u of (this._uebergaenge ||= aktUebergaenge(this.welt, this.gelaende, this.stand))) {
      // je Abschnitt eine eigene Kurve (Land: lange Striche, See: kurze Striche + Schiff); Übergangspunkte sind geteilt
      const teile = u.abschnitte.map((t) => ({ art: t.art, m: t.punkte.length > 1 ? this._kurve(g, t.punkte.map((q) => this._schirm(...isoXY(q.x, q.y)))) : [] })).filter((t) => t.m.length > 1);
      const muster = (art) => (art === "see" ? [3 * sk, 6 * sk] : [9 * sk, 7 * sk]);
      if (!u.nebel) {
        for (const t of teile) {
          this._strich(g, t.m, "rgba(20,12,6,0.6)", 4.4 * sk, muster(t.art), 1);
          this._strich(g, t.m, u.fertig ? "#f2c75a" : t.art === "see" ? "#d8ecf6" : "#f4ecd2", 2.2 * sk, muster(t.art), 1);
        }
        const see = teile.find((t) => t.art === "see");
        if (see) this._seeSchiff(g, see.m, sk);
        continue;
      }
      const m = teile.flatMap((t) => t.m.map((q) => [q[0], q[1], t.art]));
      const a = akte.find((q) => q.id === u.von), tl = Math.max(2, Math.round(m.length * 0.62)), pieces = 12;
      for (let q = 0; q < pieces; q++) {
        const a0 = Math.floor(q / pieces * (tl - 1)), a1 = Math.floor((q + 1) / pieces * (tl - 1)) + 1;
        const al = Math.pow(1 - q / pieces, 1.4) * (a && a.fertig >= a.gesamt ? 0.95 : 0.55);
        const sl = m.slice(a0, a1 + 1); if (sl.length < 2) continue;
        this._strich(g, sl, "rgba(20,12,6,0.6)", 4.2 * sk, muster(sl[0][2]), al);
        this._strich(g, sl, "#f4ecd2", 2.1 * sk, muster(sl[0][2]), al);
      }
    }
    g.setLineDash([]); g.globalAlpha = 1;
  }

  _nebel(g, t, wx0, wx1, wy0, wy1) {
    let sichtbar = false;
    const z = this.kam.z, k = this.kam, vw = this.vw, vh = this.vh;
    for (const a of this.stand.akte || []) {
      if (a.zustand !== "nebel") continue;
      const [mx, my] = isoXY(a.mitte.x, a.mitte.y), rx = a.radius * 1.414 * HW * 1.3, ry = a.radius * 1.414 * HH * 1.3;
      if (mx + rx < wx0 || mx - rx > wx1 || my + ry < wy0 || my - ry > wy1) continue;
      sichtbar = true;
      const [sx, sy] = this._schirm(mx, my);
      g.globalAlpha = 1;
      g.drawImage(this.sp.basis[a.biom], sx - rx * z, sy - ry * z, rx * 2 * z, ry * 2 * z);
      const l = this.wolken[a.id] || [];
      for (const w of l) {
        const px = w.x + Math.sin(t * w.sp + w.ph) * 60, py = w.y + Math.cos(t * w.sp * 0.7 + w.ph * 1.3) * 18;
        if (px + w.r < wx0 || px - w.r > wx1 || py + w.r * 0.5 < wy0 || py - w.r * 0.5 > wy1) continue;
        g.globalAlpha = w.a;
        g.drawImage(this.sp.puff[a.biom], (px - k.x) * z + vw / 2 - w.r * z, (py - k.y) * z + vh / 2 - w.r * 0.55 * z, w.r * 2 * z, w.r * 1.1 * z);
      }
      g.globalAlpha = 1;
    }
    return sichtbar;
  }

  _beschriftung(g, t) {
    // Ortsnamen offener Akte: klein, auf der Karte (niedrige Priorität, daher ohne Kollisionsprüfung vorab)
    const z = this.kam.z; if (z < 0.2 || z > 1.1) return;
    this._namen = [];
    for (const a of this.stand.akte || []) {
      if (a.zustand === "nebel" || !a.orte?.length) continue;
      const n = a.orte.length;
      for (let i = 0; i < n; i++) {
        const o = a.orte[i];   // { name, x, y } = feste Lage (kampagne.json); alter Text-Eintrag: auf einem Ring um die Aktmitte
        const w = hash2(SAAT + 600 + a.nr, i, 1) * 0.5 + (i / n) * Math.PI * 2 + 0.4, d = a.radius * (0.78 + 0.18 * hash2(SAAT + 601, i, a.nr));
        const [wx, wy] = typeof o === "object" ? isoXY(o.x, o.y) : isoXY(a.mitte.x + Math.cos(w) * d, a.mitte.y + Math.sin(w) * d), p = this._schirm(wx, wy);
        this._namen.push({ text: typeof o === "object" ? tx(o, "name") : o, x: p[0], y: p[1] });
      }
    }
  }

  _stationen(g, t) {
    let ambient = false;
    const sts = this.stand.stationen || [];
    this._rects = [];
    const z = this.kam.z;
    const reihe = sts.map((s) => ({ s, p: this._schirm(...isoXY(s.x, s.y)) })).sort((a, b) => a.p[1] - b.p[1]);
    const gew = reihe.find((r) => r.s.id === this.gewaehlt);
    if (gew) { const i = reihe.indexOf(gew); reihe.splice(i, 1); reihe.push(gew); }
    // Titelschilder zuerst planen (damit Kollisionen gegen alle Schilde gelten)
    for (const { s, p } of reihe) {
      const sc = this._stationsGroesse(s, s.id === this.gewaehlt);
      this._rects.push({ x: p[0] - 16 * sc, y: p[1] - 42 * sc, w: 32 * sc, h: 52 * sc });
    }
    for (const { s, p } of reihe) {
      this._station(g, s, p, t, s.id === this.gewaehlt);
      if (s.aktuell) ambient = true;
    }
    // Titel
    const rects = this._rects.slice();
    const zeige = z >= 0.36;
    g.font = `700 ${klammer(10 + z * 3, 10.5, 12.5)}px ${SANS}`;
    g.textBaseline = "middle"; g.textAlign = "center";
    for (const { s, p } of reihe.slice().sort((a, b) => (a.s.id === this.gewaehlt ? 1 : 0) - (b.s.id === this.gewaehlt ? 1 : 0)).reverse()) {
      const istG = s.id === this.gewaehlt;
      if (!zeige && !istG) continue;
      const sc = this._stationsGroesse(s, istG);
      const w = Math.min(g.measureText(s.titel).width + 14, 190), h = 18;
      const lx = p[0] - w / 2, ly = p[1] + 12 * sc + (s.zustand === "gesperrt" ? 2 : 14 * sc + 2);
      const r = { x: lx, y: ly, w, h };
      if (!istG && rects.some((q) => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y)) continue;
      if (lx + w < -10 || lx > this.vw + 10 || ly + h < -10 || ly > this.vh + 10) continue;
      rects.push(r);
      g.fillStyle = "rgba(24,17,12,0.88)"; g.strokeStyle = istG ? "#f6d878" : "rgba(230,188,82,0.65)"; g.lineWidth = istG ? 1.6 : 1;
      this._rundRect(g, lx, ly, w, h, 6); g.fill(); g.stroke();
      g.fillStyle = s.zustand === "gesperrt" ? "#a89f94" : "#f4ecd2";
      g.fillText(this._kuerze(g, s.titel, w - 10), p[0], ly + h / 2 + 0.5);
    }
    // Ortsnamen darunter, falls Platz
    if (this._namen && z >= 0.2 && z <= 1.1) {
      g.font = `italic 700 ${klammer(10 + z * 3, 10, 13)}px ${SANS}`;
      for (const n of this._namen) {
        const w = g.measureText(n.text).width + 6, r = { x: n.x - w / 2, y: n.y - 8, w, h: 16 };
        if (r.x + r.w < 0 || r.x > this.vw || r.y + r.h < 0 || r.y > this.vh) continue;
        if (rects.some((q) => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y)) continue;
        rects.push(r);
        g.lineWidth = 3; g.strokeStyle = "rgba(20,14,10,0.7)"; g.lineJoin = "round"; g.strokeText(n.text, n.x, n.y);
        g.fillStyle = "rgba(244,236,210,0.92)"; g.fillText(n.text, n.x, n.y);
      }
    }
    this._rects = rects;
    return ambient;
  }
  _kuerze(g, text, max) {
    if (g.measureText(text).width <= max) return text;
    let s = text; while (s.length > 3 && g.measureText(s + "…").width > max) s = s.slice(0, -1);
    return s + "…";
  }
  _rundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  _stern(g, cx, cy, r, voll) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.closePath();
    if (voll) { g.fillStyle = "#f6c945"; g.strokeStyle = "#6b4a10"; g.lineWidth = 0.9; g.fill(); g.stroke(); }
    else { g.fillStyle = "rgba(40,30,22,0.55)"; g.strokeStyle = "rgba(220,205,170,0.7)"; g.lineWidth = 0.9; g.fill(); g.stroke(); }
  }
  _station(g, s, p, t, gewaehlt) {
    const sc = this._stationsGroesse(s, gewaehlt), x = p[0], y = p[1];
    if (x < -60 || x > this.vw + 60 || y < -60 || y > this.vh + 80) return;
    const fertig = s.zustand === "fertig", gesperrt = s.zustand === "gesperrt";
    // Schein bei der aktuellen Station
    if (s.aktuell) {
      const puls = 0.5 + 0.5 * Math.sin(t * 2.6), r = (38 + puls * 14) * sc;
      g.globalAlpha = 0.5 + 0.35 * puls; g.drawImage(this.sp.puls, x - r, y - 22 * sc - r, r * 2, r * 2); g.globalAlpha = 1;
    }
    if (gewaehlt) { g.globalAlpha = 0.55; g.drawImage(this.sp.schein, x - 46 * sc, y - 22 * sc - 46 * sc, 92 * sc, 92 * sc); g.globalAlpha = 1; }
    // Bodenschatten + Pfahl
    g.fillStyle = "rgba(0,0,0,0.32)"; g.beginPath(); g.ellipse(x, y + 1, 11 * sc, 4.4 * sc, 0, 0, 7); g.fill();
    if (gewaehlt) { g.strokeStyle = "rgba(255,246,200,0.95)"; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y + 1, 15 * sc, 6 * sc, 0, 0, 7); g.stroke(); }
    g.strokeStyle = "#3a2716"; g.lineWidth = 3 * sc; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 14 * sc); g.stroke();
    g.strokeStyle = "#8a6a44"; g.lineWidth = 1.6 * sc; g.beginPath(); g.moveTo(x - 0.4, y); g.lineTo(x - 0.4, y - 14 * sc); g.stroke();
    // Schild
    const cx = x, cy = y - 24 * sc, w = 15 * sc, h = 17.5 * sc;
    g.save(); g.translate(cx, cy);
    const pfad = () => { g.beginPath(); g.moveTo(-w, -h * 0.85); g.quadraticCurveTo(0, -h * 1.12, w, -h * 0.85); g.lineTo(w, h * 0.12); g.quadraticCurveTo(w * 0.9, h * 0.7, 0, h); g.quadraticCurveTo(-w * 0.9, h * 0.7, -w, h * 0.12); g.closePath(); };
    pfad();
    const fill = g.createLinearGradient(0, -h, 0, h);
    if (fertig) { fill.addColorStop(0, "#7a5a22"); fill.addColorStop(1, "#4d3612"); }
    else if (gesperrt) { fill.addColorStop(0, "#8b8a8e"); fill.addColorStop(1, "#5c5b60"); }
    else { fill.addColorStop(0, "#f7efd4"); fill.addColorStop(1, "#d3c196"); }
    g.fillStyle = fill; g.fill();
    g.lineJoin = "round";
    g.strokeStyle = "rgba(20,12,6,0.92)"; g.lineWidth = (gewaehlt ? 5.5 : 4.4) * sc; g.stroke();
    g.strokeStyle = gewaehlt ? "#fff3b8" : fertig ? "#f0c24a" : gesperrt ? "#a9a8ad" : "#8a6a2e"; g.lineWidth = (gewaehlt ? 3 : 2.2) * sc; g.stroke();
    if (!gesperrt) { g.save(); pfad(); g.clip(); g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(-w, -h, w * 0.9, h * 2); g.restore(); }
    // Nummer / Schloss
    g.textAlign = "center"; g.textBaseline = "middle";
    if (gesperrt) { g.font = `${Math.round(15 * sc)}px ${SANS}`; g.fillStyle = "#222"; g.fillText("🔒", 0, 0.5 * sc); }
    else {
      g.font = `900 ${Math.round(17 * sc)}px ${SANS}`;
      g.fillStyle = fertig ? "#fbe9a8" : "#3b2a14"; g.fillText(String(s.nr), 0, -0.5 * sc);
    }
    g.restore();
    // Haken
    if (fertig) {
      const bx = cx + w * 0.9, by = cy - h * 0.75, r = 6.4 * sc;
      g.fillStyle = "#3f9b4a"; g.strokeStyle = "#173d1c"; g.lineWidth = 1.2; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = "#fff"; g.lineWidth = 1.9 * sc; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(bx - r * 0.5, by + 0.2); g.lineTo(bx - r * 0.12, by + r * 0.42); g.lineTo(bx + r * 0.52, by - r * 0.4); g.stroke();
    }
    // Sterne
    if (!gesperrt) {
      const sr = 4.3 * sc, ys = y + 5.5 * sc + sr * 0.6;
      for (let i = 0; i < 3; i++) this._stern(g, x + (i - 1) * sr * 2.15, ys, sr, i < (s.sterne || 0));
    }
  }

  _schilder(g, t) {
    const z = this.kam.z, sk = klammer(z * 1.5, 0.66, 1.1);
    const akte = this.stand.akte || [];
    const rects = this._rects || [];
    this._aktTreffer = [];
    for (const a of akte) {
      const nebel = a.zustand === "nebel";
      const [mx, my] = isoXY(a.mitte.x, a.mitte.y);
      const hoch = nebel ? 0 : a.radius * 1.414 * HH * 1.4 + 30;
      const p = this._schirm(mx, my - hoch);
      const komplett = !nebel && a.gesamt > 0 && a.fertig >= a.gesamt;
      const kopf = `${tr("Akt", "Act")} ${a.nr} · ${tx(a, "name")}`;
      // offen: Missionen + Sterne des Akts; Nebel: wie viele Sterne er verlangt
      const rechts = nebel ? (a.sterneNoetig ? `  · ★ ${a.sterneNoetig}` : "") : a.gesamt ? (komplett ? "  ✓" : `  ${a.fertig}/${a.gesamt}`) + `  · ★ ${a.sterne || 0}/${a.sterneMax || a.gesamt * 3}` : "";
      const zeile2 = nebel && sk > 0.8 ? tx(a, "untertitel") : "";
      const f1 = Math.round(16 * sk), f2 = Math.round(11.5 * sk);
      g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `700 ${f1}px ${SERIF}`;
      const lock = nebel ? 1 : 0;
      const w1 = g.measureText(kopf + rechts).width + (lock ? f1 * 1.5 : 0);
      g.font = `600 ${f2}px ${SANS}`;
      const w2 = zeile2 ? g.measureText(zeile2).width : 0;
      const w = Math.max(w1, w2) + 22 * sk, h = (zeile2 ? f1 + f2 + 14 : f1 + 12) * (sk > 0.9 ? 1 : 1);
      const x = p[0] - w / 2, y = p[1] - h / 2;
      if (x + w < 0 || x > this.vw || y + h < 0 || y > this.vh) continue;
      // Holzschild
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, nebel ? "#3a2f2a" : "#4a3626"); gr.addColorStop(1, nebel ? "#241c18" : "#2d2016");
      g.globalAlpha = nebel ? 0.94 : 0.95;
      g.fillStyle = "rgba(0,0,0,0.35)"; this._rundRect(g, x + 1.5, y + 3, w, h, 8 * sk); g.fill();
      g.fillStyle = gr; this._rundRect(g, x, y, w, h, 8 * sk); g.fill();
      g.strokeStyle = komplett ? "#f2c75a" : nebel ? "rgba(190,200,215,0.7)" : "#c79a3e"; g.lineWidth = 2 * sk; g.stroke();
      g.globalAlpha = 1;
      // Text
      const yy = zeile2 ? y + 7 * sk + f1 / 2 : y + h / 2;
      g.font = `700 ${f1}px ${SERIF}`;
      g.fillStyle = nebel ? "#dfe7f2" : "#f6dd8c";
      const textX = p[0] + (lock ? f1 * 0.75 : 0);
      g.fillText(kopf + rechts, textX, yy + 0.5);
      if (lock) { g.font = `${Math.round(f1 * 0.95)}px ${SANS}`; g.fillText("🔒", p[0] - w1 / 2 + f1 * 0.55, yy + 1); }
      if (zeile2) { g.font = `600 ${f2}px ${SANS}`; g.fillStyle = "rgba(205,215,230,0.9)"; g.fillText(zeile2, p[0], yy + f1 / 2 + f2 / 2 + 3 * sk); }
      rects.push({ x, y, w, h });
      this._aktTreffer.push({ id: a.id, x, y, w, h });
    }
  }
  aktSchild(id) { return this._aktTreffer.find((t) => t.id === id) || null; }   // für Tests: Lage des Schilds in CSS-px
}
