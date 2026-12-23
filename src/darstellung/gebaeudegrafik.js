// Gebäudegrafik der Heerfahrt (Etappe 2): alle 9 Gebäudetypen komplett im Code gezeichnet (Canvas 2D).
// Gezeichnet wird in Weltkoordinaten bei Zoom 1; (cx, cy) = Mittelpunkt der Bauplatz-Kachel
// (Raute mit halber Breite 16 / halber Höhe 8). Keine Bilder, keine Schatten-Blur, keine Verläufe.
//
// Zeichenhilfe: Gebäude werden in "u/v/z"-Koordinaten gebaut (u = Richtung rechts-unten,
// v = Richtung links-unten, z = Höhe), umgerechnet auf den Bildschirm: x = u - v, y = (u + v) / 2 - z.

import { julSchmuck, zeichneJulbaum, zeichneJulbock, zeichneLaterne } from "./julschmuck.js";
import { LANGHAUS_MASSE, julDekoOrte, julLaternen } from "../logik/weihnachten.js";

export const GEBAEUDE_TYPEN = ["langhaus", "haus", "holzfaeller", "jaeger", "hof", "fischer", "steinmetz", "mine", "schmelze", "schmiede", "lager", "kriegerhalle", "getreidefarm", "wachturm", "koehlerei", "handelsposten"];
// Bauten der Frostwesen in ihren Lagern (nur eine Stufe, nicht baubar)
export const LAGER_TYPEN = ["eishoehle", "eishuette", "eiszacke", "felshoehle"];

// höchste Ausbaustufe je Typ (aus gebaeude.json); dort bekommt die letzte Stufe den Wimpel
const MAXSTUFE = { eishoehle: 1, eishuette: 1, eiszacke: 1, felshoehle: 1, langhaus: 3, haus: 3, holzfaeller: 3, jaeger: 2, hof: 3, fischer: 2, steinmetz: 3, mine: 2, schmelze: 2, schmiede: 2, lager: 3, kriegerhalle: 2, getreidefarm: 3, wachturm: 2, koehlerei: 3, handelsposten: 3 };

// Farben: l = linke (helle) Seite, r = rechte (dunkle) Seite, t = Oberseite
const HOLZ = { l: "#9a6e3e", r: "#6f4c2a", t: "#b58650" };
const HOLZ_ROT = { l: "#a9503a", r: "#7e3626", t: "#c0624a" };
const STEIN = { l: "#a5a197", r: "#7d7970", t: "#bdb9ae" };
const DACH_B = { l: "#6b4a2e", r: "#4b3220" };
const BORKE = { l: "#7c5d38", r: "#5a4228" };
const STROH = { l: "#d3b160", r: "#a98a45" };
const RASEN = { l: "#6aa24d", r: "#4b7a38" };
const FELL = { l: "#8d6c46", r: "#6a4e32" };
const LIN = "rgba(28,18,10,0.6)";
const GOLD = "#e6bc52";

// aktueller Zeichenzustand (ein Aufruf = ein Gebäude, kein Neueintritt)
let C = null, T = 0, ANIM = false, FAHNE = false, AKTIV = false, CLAN = false, SCHUSS = 0;
let JUL = false;   // Julzeit: Schmuck an deinen fertigen, nicht eingefrorenen Gebäuden
let BODEN = true;   // false: Schneefleck der Frost-Lager weglassen (die Karte zeichnet ihn vorab als Boden, unter den Figuren)

// Rabenclan: eigener, düsterer Baustil. Alle Farben (Holz, Stein, Stroh, Gras ...) laufen im Rabenmodus durch
// rabenFarbe() (verkohlt/dunkel; Blutrot, Knochenweiß und sehr Dunkles bleiben), Ergebnis je Farbe gemerkt.
const _clanCache = new Map();
function rabenFarbe(f) {
  let v = _clanCache.get(f);
  if (v !== undefined) return v;
  v = f;
  const m = f.charCodeAt(0) === 35 && f.length === 7 ? [0, parseInt(f.substr(1, 2), 16), parseInt(f.substr(3, 2), 16), parseInt(f.substr(5, 2), 16), null]
    : /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(f);
  if (m) {
    const r = +m[1], g = +m[2], b = +m[3], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let o = null;
    if (mn > 195 || (mn > 170 && mx - mn >= 30) || mx < 50 || (r >= 130 && g < 62 && b < 62)) o = null;                      // Knochen, Schwarz, Blutrot bleiben
    else if (r >= 225 && g >= 170 && g <= 205 && b < 110) o = [210, 73, 46];                    // Gold (Fenster, First) -> Glut
    else if (mx - mn < 28) o = [r * 0.6, g * 0.6, b * 0.67];                                    // Stein -> dunkles Grau
    else o = [(r * 0.45 + 34 * 0.55) * 0.9, (g * 0.45 + 24 * 0.55) * 0.9, (b * 0.45 + 26 * 0.55) * 0.9];   // Holz & Co. -> verkohlt
    if (o) v = m[4] != null ? "rgba(" + (o[0] | 0) + "," + (o[1] | 0) + "," + (o[2] | 0) + "," + m[4] + ")" : "rgb(" + (o[0] | 0) + "," + (o[1] | 0) + "," + (o[2] | 0) + ")";
  }
  _clanCache.set(f, v);
  return v;
}
// Zeichenfläche, die Füll-/Strichfarben durch rabenFarbe() schickt (je Kontext einmal gebaut).
// Schlanke Hülle mit festen Methoden statt Proxy – ein Proxy machte jedes Bild spürbar langsamer.
// Nutzt gebaeudegrafik.js einen weiteren Zeichenbefehl, muss er hier ergänzt werden.
class RabenKontext {
  constructor(c) { this.c = c; }
  get fillStyle() { return this.c.fillStyle; }
  set fillStyle(v) { this.c.fillStyle = typeof v === "string" ? rabenFarbe(v) : v; }
  get strokeStyle() { return this.c.strokeStyle; }
  set strokeStyle(v) { this.c.strokeStyle = typeof v === "string" ? rabenFarbe(v) : v; }
  get shadowColor() { return this.c.shadowColor; }
  set shadowColor(v) { this.c.shadowColor = v; }
  get lineWidth() { return this.c.lineWidth; }
  set lineWidth(v) { this.c.lineWidth = v; }
  get globalAlpha() { return this.c.globalAlpha; }
  set globalAlpha(v) { this.c.globalAlpha = v; }
  get shadowBlur() { return this.c.shadowBlur; }
  set shadowBlur(v) { this.c.shadowBlur = v; }
  get lineCap() { return this.c.lineCap; }
  set lineCap(v) { this.c.lineCap = v; }
  get lineJoin() { return this.c.lineJoin; }
  set lineJoin(v) { this.c.lineJoin = v; }
  beginPath(...a) { return this.c.beginPath(...a); }
  moveTo(...a) { return this.c.moveTo(...a); }
  lineTo(...a) { return this.c.lineTo(...a); }
  stroke(...a) { return this.c.stroke(...a); }
  fill(...a) { return this.c.fill(...a); }
  closePath(...a) { return this.c.closePath(...a); }
  ellipse(...a) { return this.c.ellipse(...a); }
  quadraticCurveTo(...a) { return this.c.quadraticCurveTo(...a); }
  save(...a) { return this.c.save(...a); }
  restore(...a) { return this.c.restore(...a); }
  translate(...a) { return this.c.translate(...a); }
  arc(...a) { return this.c.arc(...a); }
  fillRect(...a) { return this.c.fillRect(...a); }
  strokeRect(...a) { return this.c.strokeRect(...a); }
  bezierCurveTo(...a) { return this.c.bezierCurveTo(...a); }
  rotate(...a) { return this.c.rotate(...a); }
  rect(...a) { return this.c.rect(...a); }
  clip(...a) { return this.c.clip(...a); }
}
const _rabenCtx = new WeakMap();
function rabenKontext(ctx) {
  let p = _rabenCtx.get(ctx);
  if (!p) { p = new RabenKontext(ctx); _rabenCtx.set(ctx, p); }
  return p;
}

// ---------- Eingefroren ----------
// zeichneEingefroren / opts.eingefroren: das fertige Gebäude steht still (keine Animation, kein Rauch, keine Glut),
// alle Farben werden eisig-bläulich abgetönt (wie beim Rabenclan über eine Hülle um den Zeichenkontext), dazu
// Raureif-Boden, Schneehaube entlang der Umrisslinie, Eiszapfen an den Dachkanten, Eiskristalle am Fuß und Glitzern.
// Die Hülle merkt sich beim Zeichnen die Umrisse (oberste Kante je Pixelspalte) und die Dachtraufen (halle()).
const _frostCache = new Map();
function frostFarbe(f, q) {
  const key = f + "|" + q;
  let v = _frostCache.get(key);
  if (v !== undefined) return v;
  v = f;
  const m = f.charCodeAt(0) === 35 && f.length === 7 ? [0, parseInt(f.substr(1, 2), 16), parseInt(f.substr(3, 2), 16), parseInt(f.substr(5, 2), 16), null]
    : /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(f);
  if (m) {
    const r = +m[1], g = +m[2], b = +m[3], dunkel = m[4] != null && r < 80 && g < 80 && b < 80;
    const gr = (r * 0.3 + g * 0.55 + b * 0.15), ent = 0.18 * q;
    let rr = r + (gr - r) * ent, gg = g + (gr - g) * ent, bb = b + (gr - b) * ent;   // entsättigen
    const zr = dunkel ? [30, 52, 84] : [206, 232, 250], k = (dunkel ? 0.4 : 0.3 + 0.08 * Math.min(1, gr / 200)) * q;   // zum Eis hin mischen
    rr += (zr[0] - rr) * k; gg += (zr[1] - gg) * k; bb += (zr[2] - bb) * k;
    v = m[4] != null ? "rgba(" + (rr | 0) + "," + (gg | 0) + "," + (bb | 0) + "," + m[4] + ")" : "rgb(" + (rr | 0) + "," + (gg | 0) + "," + (bb | 0) + ")";
  }
  _frostCache.set(key, v);
  return v;
}
const FB = 160, FO = 80;   // Umriss-Spalten: x von -80 bis +80
class FrostKontext {
  constructor(c, q) {
    this.c = c; this.q = q; this.ox = 0; this.oy = 0; this.stack = []; this.cur = []; this.sub = null; this._fa = 1;
    this.top = new Float32Array(FB).fill(1e9); this.polys = []; this.kanten = [];
  }
  _p(x, y) { const p = [x + this.ox, y + this.oy]; if (this.sub) this.sub.push(p); return p; }
  _commit(poly) {
    if (this._fa < 0.6 || poly.length < 2) return;
    this.polys.push(poly);
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]);
      for (let x = Math.floor(x0); x < Math.max(Math.ceil(x1), Math.floor(x0) + 1); x++) {
        const bi = x + FO; if (bi < 0 || bi >= FB) continue;
        let y;
        if (x1 - x0 < 1e-6) y = Math.min(a[1], b[1]);
        else {   // höchster Punkt der Kante innerhalb dieser Pixelspalte
          const xa = Math.max(x, x0), xb = Math.min(x + 1, x1), ia = (xa - a[0]) / (b[0] - a[0]), ib = (xb - a[0]) / (b[0] - a[0]);
          y = Math.min(a[1] + (b[1] - a[1]) * ia, a[1] + (b[1] - a[1]) * ib);
        }
        if (y < this.top[bi]) this.top[bi] = y;
      }
    }
  }
  kante(x0, y0, x1, y1) { this.kanten.push([x0 + this.ox, y0 + this.oy, x1 + this.ox, y1 + this.oy]); }
  get fillStyle() { return this.c.fillStyle; }
  set fillStyle(v) { if (typeof v === "string") { const m = /,\s*([\d.]+)\)$/.exec(v); this._fa = m && v.charCodeAt(0) === 114 ? +m[1] : 1; this.c.fillStyle = frostFarbe(v, this.q); } else this.c.fillStyle = v; }
  get strokeStyle() { return this.c.strokeStyle; }
  set strokeStyle(v) { this.c.strokeStyle = typeof v === "string" ? frostFarbe(v, this.q) : v; }
  get shadowColor() { return this.c.shadowColor; }
  set shadowColor(v) { this.c.shadowColor = v; }
  get lineWidth() { return this.c.lineWidth; }
  set lineWidth(v) { this.c.lineWidth = v; }
  get globalAlpha() { return this.c.globalAlpha; }
  set globalAlpha(v) { this.c.globalAlpha = v; }
  get shadowBlur() { return this.c.shadowBlur; }
  set shadowBlur(v) { this.c.shadowBlur = v; }
  get lineCap() { return this.c.lineCap; }
  set lineCap(v) { this.c.lineCap = v; }
  get lineJoin() { return this.c.lineJoin; }
  set lineJoin(v) { this.c.lineJoin = v; }
  beginPath(...a) { this.cur = []; this.sub = null; return this.c.beginPath(...a); }
  moveTo(x, y) { this.sub = []; this.cur.push(this.sub); this._p(x, y); return this.c.moveTo(x, y); }
  lineTo(x, y) { if (!this.sub) { this.sub = []; this.cur.push(this.sub); } this._p(x, y); return this.c.lineTo(x, y); }
  quadraticCurveTo(cx, cy, x, y) { this._p(cx, cy); this._p(x, y); return this.c.quadraticCurveTo(cx, cy, x, y); }
  bezierCurveTo(a, b, cx, cy, x, y) { this._p(a, b); this._p(cx, cy); this._p(x, y); return this.c.bezierCurveTo(a, b, cx, cy, x, y); }
  arc(x, y, r, a0, a1, ccw) { this._bogen(x, y, r, r, 0, a0, a1); return this.c.arc(x, y, r, a0, a1, ccw); }
  ellipse(x, y, rx, ry, rot, a0, a1, ccw) { this._bogen(x, y, rx, ry, rot, a0, a1); return this.c.ellipse(x, y, rx, ry, rot, a0, a1, ccw); }
  _bogen(x, y, rx, ry, rot, a0, a1) {
    if (!this.sub) { this.sub = []; this.cur.push(this.sub); } else if (this.sub.length) { /* Fortsetzung desselben Teilpfads */ }
    const n = Math.max(6, Math.min(14, Math.ceil(Math.abs(a1 - a0) / 0.6)));
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n, px = Math.cos(t) * rx, py = Math.sin(t) * ry; this._p(x + px * cs - py * sn, y + px * sn + py * cs); }
  }
  closePath(...a) { return this.c.closePath(...a); }
  fill(...a) { for (const sp of this.cur) this._commit(sp); return this.c.fill(...a); }
  stroke(...a) { return this.c.stroke(...a); }
  fillRect(x, y, w, h) { const o = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map((p) => [p[0] + this.ox, p[1] + this.oy]); this._commit(o); return this.c.fillRect(x, y, w, h); }
  strokeRect(...a) { return this.c.strokeRect(...a); }
  rect(x, y, w, h) { return this.c.rect(x, y, w, h); }
  clip(...a) { return this.c.clip(...a); }
  rotate(...a) { return this.c.rotate(...a); }
  translate(x, y) { this.ox += x; this.oy += y; return this.c.translate(x, y); }
  save() { this.stack.push([this.ox, this.oy]); return this.c.save(); }
  restore() { const s = this.stack.pop(); if (s) { this.ox = s[0]; this.oy = s[1]; } return this.c.restore(); }
}
let FK = null;   // aktuelle Frost-Hülle (nur während eines eingefrorenen Gebäudes)

// einfache, deterministische Zufallszahl für Eisformen
const zuf = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

// Raureif-Bodenfläche (vor dem Gebäude gezeichnet)
function frostBoden(q) {
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, j = 0.86 + zuf(i + 3) * 0.28;
    pts.push([Math.cos(a) * 21 * j, 2 + Math.sin(a) * 10.5 * j]);
  }
  C.beginPath(); pts.forEach((p, i) => (i ? C.lineTo(p[0], p[1]) : C.moveTo(p[0], p[1]))); C.closePath();
  C.fillStyle = `rgba(214,236,252,${(0.62 * q).toFixed(2)})`; C.fill();
  C.strokeStyle = `rgba(150,196,230,${(0.7 * q).toFixed(2)})`; C.lineWidth = 0.7; C.stroke();
  for (let i = 0; i < 9; i++) {   // Eisplatten im Raureif
    const x = (zuf(i * 3.1) - 0.5) * 30, y = 2 + (zuf(i * 5.7) - 0.5) * 12;
    C.fillStyle = "rgba(245,252,255,0.55)"; C.beginPath(); C.ellipse(x, y, 2.6 + zuf(i) * 2, 0.9 + zuf(i + 9), 0, 0, 7); C.fill();
  }
}
function eisZapfen(x, y, l, w) {
  C.fillStyle = "#e6f6ff"; C.strokeStyle = "rgba(70,120,170,0.6)"; C.lineWidth = 0.35;
  C.beginPath(); C.moveTo(x - w, y); C.lineTo(x + w, y); C.lineTo(x + w * 0.1, y + l); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = "rgba(150,200,235,0.75)"; C.beginPath(); C.moveTo(x + w * 0.1, y); C.lineTo(x + w, y); C.lineTo(x + w * 0.1, y + l); C.closePath(); C.fill();
  C.strokeStyle = "rgba(255,255,255,0.9)"; C.lineWidth = 0.3; C.beginPath(); C.moveTo(x - w * 0.4, y + 0.3); C.lineTo(x - w * 0.05, y + l * 0.6); C.stroke();
}
// Eisdecke über dem Gebäude: Schneehaube am Umriss, Zapfen, Kristalle, Glitzern
function frostUeberzug(q, t, glitzer, leicht = false) {
  const F = FK, top = F.top;
  const qf = leicht ? 0.62 : q;   // Formen (Haube, Zapfen, Kristalle) im leichten Rabenfrost-Stil größer als der Farbton
  // Eis-Glasur über allen gezeichneten Flächen (hebt Kanten und Flächen leicht an)
  C.fillStyle = `rgba(190,226,252,${(0.12 * q).toFixed(2)})`;
  for (const p of F.polys) { if (p.length < 3) continue; C.beginPath(); p.forEach((pt, i) => (i ? C.lineTo(pt[0], pt[1]) : C.moveTo(pt[0], pt[1]))); C.closePath(); C.fill(); }
  // Schneehaube: Streifen unterhalb der obersten Umrisskante
  let i = 0;
  while (i < FB) {
    if (top[i] > 1e8) { i++; continue; }
    let j = i + 1; while (j < FB && top[j] < 1e8 && Math.abs(top[j] - top[j - 1]) < 3.5) j++;   // steile Sprünge trennen zwei Haubenstücke
    const dep = (k) => (2.0 + 1.3 * Math.abs(Math.sin(k * 0.8 + 1)) + zuf(k) * 0.9) * qf;
    C.beginPath();
    for (let k = i; k < j; k++) C.lineTo(k - FO, top[k] - 0.4);
    C.lineTo(j - FO, top[j - 1] - 0.4);
    for (let k = j - 1; k >= i; k--) C.lineTo(k - FO + 1, top[k] + dep(k));
    C.closePath(); C.fillStyle = "#f2faff"; C.fill();
    C.lineWidth = 0.5; C.strokeStyle = "rgba(120,170,215,0.85)"; C.beginPath();   // Unterkante der Haube und Oberkante (steile Sprünge auslassen)
    for (let k = i + 1; k < j; k++) if (Math.abs(top[k] - top[k - 1]) < 2.5) { C.moveTo(k - FO - 0.5, top[k - 1] + dep(k - 1)); C.lineTo(k - FO + 0.5, top[k] + dep(k)); }
    C.stroke();
    C.strokeStyle = "rgba(60,100,150,0.5)"; C.beginPath();
    for (let k = i + 1; k < j; k++) if (Math.abs(top[k] - top[k - 1]) < 2.5) { C.moveTo(k - FO - 0.5, top[k - 1] - 0.4); C.lineTo(k - FO + 0.5, top[k] - 0.4); }
    C.stroke();
    i = j;
  }
  // Zapfen an den Dachtraufen (halle) bzw. ersatzweise an steilen Stellen des Umrisses
  if (F.kanten.length) {
    for (const [x0, y0, x1, y1] of F.kanten) {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.floor(len / 2.3));
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f;
        eisZapfen(x, y + 0.3, (1.8 + zuf(k * 2 + x0) * 3.6) * qf, 0.55 + zuf(k + 4) * 0.35);
      }
    }
  } else {
    for (let k = 2; k < FB - 2; k += 3) {
      if (top[k] > 1e8 || top[k - 2] > 1e8 || top[k + 2] > 1e8) continue;
      const sl = Math.abs(top[k + 2] - top[k - 2]) / 4;
      if (sl > 0.2 && sl < 1.4) eisZapfen(k - FO + 0.5, top[k] + 3.6 + zuf(k) * 3, (1.6 + zuf(k + 1) * 2.4) * qf, 0.5);
    }
  }
  // Eiskristalle um den Fuß
  for (const [x, y, h, w, n] of [[-19, 5, 8, 2.4, -1], [-13.5, 9.5, 5, 1.8, 0.5], [17, 4, 9, 2.6, 1], [12, 9.5, 5.5, 1.9, -0.4], [0, 11.5, 4.5, 1.7, 0.3], [-6, 11, 3.4, 1.4, -0.6]]) { if (leicht && (Math.abs(x) < 10 || zuf(x * 3.3) > 0.55)) continue; kristall(x, y, h * qf * 0.8, w, n); }
  // Glitzern
  if (glitzer) {
    for (let k = 0; k < 7; k++) {
      const ph = (t / 900 + zuf(k * 7) * 3) % 1, a = Math.sin(ph * Math.PI);
      const bi = 10 + Math.floor(zuf(k + 20) * (FB - 20)); if (top[bi] > 1e8) continue;
      const x = bi - FO, y = top[bi] + 1.5 + zuf(k) * 4, r = 0.4 + a * 1.9;
      C.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`; C.lineWidth = 0.4;
      C.beginPath(); C.moveTo(x - r, y); C.lineTo(x + r, y); C.moveTo(x, y - r); C.lineTo(x, y + r); C.stroke();
    }
  }
}

// Dächer: fast schwarz mit leichtem Rotstich (Blutrot kommt als Kante/Streifen dazu)
const DACH_RABE = { l: "#524044", r: "#382a2e" };
const dachTon = (D) => CLAN ? DACH_RABE : D;

const P = (u, v, z) => [u - v, (u + v) * 0.5 - z];

function poly(pts, fill, lin = LIN) {
  C.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const q = pts[i], x = q[0] - q[1], y = (q[0] + q[1]) * 0.5 - q[2];
    if (i) C.lineTo(x, y); else C.moveTo(x, y);
  }
  C.closePath();
  C.fillStyle = fill; C.fill();
  if (lin) { C.strokeStyle = lin; C.lineWidth = 0.6; C.stroke(); }
}

// Strecken [u1,v1,z1,u2,v2,z2] in einem Pfad
function sl(segs, farbe, breite) {
  C.beginPath();
  for (const s of segs) {
    C.moveTo(s[0] - s[1], (s[0] + s[1]) * 0.5 - s[2]);
    C.lineTo(s[3] - s[4], (s[3] + s[4]) * 0.5 - s[5]);
  }
  C.strokeStyle = farbe; C.lineWidth = breite; C.stroke();
}

function box(u0, v0, u1, v1, z0, z1, m, lin = LIN) {
  poly([[u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1]], m.l, lin);
  poly([[u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1]], m.r, lin);
  poly([[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], m.t, lin);
}

function kreis(x, y, r, f) { C.fillStyle = f; C.beginPath(); C.arc(x, y, r, 0, 7); C.fill(); }
function schatten(a, b) { poly([[-a - 2, -b - 2, 0], [a + 2, -b - 2, 0], [a + 2, b + 2, 0], [-a - 2, b + 2, 0]], "rgba(0,0,0,0.15)", null); }

// Rauchwolke aus (x, y): n Wölkchen, steigen und verblassen
function rauch(x, y, n, farbe = "214,210,204") {
  if (!ANIM) return;
  if (CLAN && farbe === "214,210,204") farbe = "40,34,36";   // Rabenclan: schwarzer Qualm
  for (let i = 0; i < n; i++) {
    const ph = (T / 2300 + i / n) % 1;
    const px = x + ph * 7 + Math.sin(ph * 6 + i) * 1.2, py = y - ph * 15;
    kreis(px, py, 1.3 + ph * 3, `rgba(${farbe},${(0.55 * (1 - ph)).toFixed(2)})`);
  }
}

// Wimpel in Gold an einem Mast, weht leicht
function fahneXY(x, y, h) {
  C.strokeStyle = "#4b3220"; C.lineWidth = 1.1;
  C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - h); C.stroke();
  const w = ANIM ? Math.sin(T / 260) * 1.3 : 0, w2 = ANIM ? Math.sin(T / 260 + 1.4) * 1.1 : 0;
  C.fillStyle = CLAN ? "#b3261e" : GOLD; C.strokeStyle = CLAN ? "rgba(30,6,4,0.8)" : "rgba(90,60,10,0.7)"; C.lineWidth = 0.5;
  C.beginPath();
  C.moveTo(x, y - h); C.lineTo(x + 5 + w, y - h + 0.6 + w2 * 0.4); C.lineTo(x + 9 + w * 1.5, y - h + 2.3 + w2);
  C.lineTo(x + 6 + w, y - h + 3.6); C.lineTo(x + 9 + w * 1.5, y - h + 5 + w2); C.lineTo(x, y - h + 5.2);
  C.closePath(); C.fill(); C.stroke();
  if (CLAN) {   // schwarze Spitze
    C.fillStyle = "#1c1a1e";
    C.beginPath(); C.moveTo(x + 5.2 + w, y - h + 0.6 + w2 * 0.4); C.lineTo(x + 9 + w * 1.5, y - h + 2.3 + w2); C.lineTo(x + 6 + w, y - h + 3.6); C.lineTo(x + 9 + w * 1.5, y - h + 5 + w2); C.lineTo(x + 5.4 + w, y - h + 4.6); C.closePath(); C.fill();
  }
}

// Rabenclan-Banner: roter Stoff mit schwarzem Raben an einer Stange vorn rechts auf dem Bauplatz
function rabenBanner() {
  const x = 14, y = 5, h = 19, sw = ANIM ? Math.sin(T / 420) * 0.9 : 0;
  C.strokeStyle = "#2b1c10"; C.lineWidth = 1.5;
  C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - h - 1); C.moveTo(x - 0.5, y - h + 1); C.lineTo(x + 7.5, y - h + 1); C.stroke();
  const x0 = x + 0.6, x1 = x + 7, y0 = y - h + 1.6, y1 = y - h + 12.4;
  C.fillStyle = "#c8503c"; C.strokeStyle = "rgba(30,6,4,0.85)"; C.lineWidth = 0.6;
  C.beginPath(); C.moveTo(x0, y0); C.lineTo(x1, y0 + sw * 0.3); C.lineTo(x1 + sw * 0.5, y1 - 1); C.lineTo((x0 + x1) / 2 + sw * 0.3, y1 - 3); C.lineTo(x0, y1 - 0.6); C.closePath(); C.fill(); C.stroke();
  // Rabe (schwarze Silhouette, Blick nach rechts)
  const rx = (x0 + x1) / 2 + 0.2, ry = y0 + 4.4;
  C.fillStyle = "#14121a";
  C.beginPath(); C.ellipse(rx, ry, 2.3, 1.35, -0.25, 0, 7); C.fill();                                              // Körper
  C.beginPath(); C.arc(rx + 2.2, ry - 1.3, 0.95, 0, 7); C.fill();                                                   // Kopf
  C.beginPath(); C.moveTo(rx + 3, ry - 1.7); C.lineTo(rx + 4.6, ry - 1.2); C.lineTo(rx + 3, ry - 0.9); C.closePath(); C.fill();   // Schnabel
  C.beginPath(); C.moveTo(rx - 0.6, ry - 0.5); C.lineTo(rx - 1.3, ry - 3.6); C.lineTo(rx + 1.4, ry - 0.8); C.closePath(); C.fill();   // Flügel
  C.beginPath(); C.moveTo(rx - 1.9, ry + 0.2); C.lineTo(rx - 4, ry + 1.7); C.lineTo(rx - 1.6, ry + 1); C.closePath(); C.fill();   // Schwanz
  kreis(rx + 2.5, ry - 1.5, 0.28, "#ffd27a");                                                                       // Auge
}
function fahne(u, v, z, h) { const [x, y] = P(u, v, z); fahneXY(x, y, h); }

// Rabenclan an jeder Halle: blutrote Traufkante + Streifen auf dem Dach, Schädel mit Hörnern und
// gekreuzten Knochen am Giebel, rote Kriegsbemalung (Krallenspuren) auf der Giebelwand
function rabenHalle(a, b, sh, wh, rh, A, B, ez, top, rz) {
  const ro = "#a3221b";
  const st = [];
  for (let u = -A + 3.5; u < A - 1; u += 6) st.push([u, B - 0.2, ez + 0.1, u, 0, rz(u)]);
  sl(st, "rgba(163,34,27,0.75)", 1.1);
  sl([[-A, B, ez, A, B, ez], [A, B, ez, A, -B, ez]], ro, 1.5);
  // Krallenspuren auf der rechten Giebelwand (drei Schrammen)
  const kz = sh + wh * 0.3, cl = [];
  for (let k = -1; k <= 1; k++) cl.push([a, k * 1.3 - 0.6, kz + 2.6, a, k * 1.3 + 0.8, kz - 0.4]);
  sl(cl, ro, 0.9);
  // Schädel mit Hörnern + gekreuzte Knochen unter dem Giebel
  const [x, y] = P(a, 0, top + rh * 0.5);
  C.strokeStyle = "#d9cfb6"; C.lineWidth = 0.9;
  C.beginPath(); C.moveTo(x - 3.4, y + 3.4); C.lineTo(x + 3.4, y - 0.6); C.moveTo(x + 3.4, y + 3.4); C.lineTo(x - 3.4, y - 0.6); C.stroke();
  C.strokeStyle = "#cfc4a8"; C.lineWidth = 1;
  C.beginPath(); C.moveTo(x - 1.4, y - 1.6); C.quadraticCurveTo(x - 4.4, y - 2.4, x - 4.2, y - 5.4); C.moveTo(x + 1.4, y - 1.6); C.quadraticCurveTo(x + 4.4, y - 2.4, x + 4.2, y - 5.4); C.stroke();
  C.fillStyle = "#e6dcc2"; C.beginPath(); C.ellipse(x, y - 0.4, 2, 1.9, 0, 0, 7); C.fill();
  C.beginPath(); C.moveTo(x - 1.1, y + 0.8); C.lineTo(x + 1.1, y + 0.8); C.lineTo(x + 0.7, y + 2.4); C.lineTo(x - 0.7, y + 2.4); C.closePath(); C.fill();
  C.fillStyle = "#1a1214"; C.beginPath(); C.arc(x - 0.8, y - 0.5, 0.55, 0, 7); C.arc(x + 0.8, y - 0.5, 0.55, 0, 7); C.fill();
  if (AKTIV) { kreis(x - 0.8, y - 0.5, 0.35, "#ff6a3c"); kreis(x + 0.8, y - 0.5, 0.35, "#ff6a3c"); }
}

// Rabenclan: angespitzte Pfähle (Spitzen blutrot getaucht) an den vorderen Ecken des Bauplatzes
function rabenPfaehle(typ, s) {
  const pl = plattenMass(typ, s), vb = Math.max(8.7, (pl ? pl[1] : 0) + 1), ub = Math.max(8.7, (pl ? pl[0] : 0) + 1);
  const fuss = [], i0 = [];
  for (let k = 0; k < 4; k++) { fuss.push([-8.5 + k * 1.9 + (k % 2) * 0.4, vb, k % 2 ? 5.2 : 6.6]); fuss.push([ub, -8.5 + k * 1.9 + (k % 2) * 0.4, k % 2 ? 6.2 : 5]); }
  C.lineCap = "butt";
  for (const [u, v, h] of fuss) {
    const [x, y] = P(u, v, 0);
    C.fillStyle = "#3a2a24"; C.beginPath(); C.moveTo(x - 1.2, y); C.lineTo(x - 1.2, y - h); C.lineTo(x, y - h - 2.8); C.lineTo(x + 1.2, y - h); C.lineTo(x + 1.2, y); C.closePath(); C.fill();
    C.fillStyle = "#26191a"; C.beginPath(); C.moveTo(x + 0.2, y); C.lineTo(x + 0.2, y - h - 2.4); C.lineTo(x + 1.2, y - h); C.lineTo(x + 1.2, y); C.closePath(); C.fill();
    C.fillStyle = "#a3221b"; C.beginPath(); C.moveTo(x - 1.2, y - h); C.lineTo(x, y - h - 2.8); C.lineTo(x + 1.2, y - h); C.lineTo(x + 0.3, y - h + 0.7); C.lineTo(x - 0.5, y - h + 0.3); C.closePath(); C.fill();
  }
  C.lineCap = "round";
}

// Wohn-/Hallenkörper: Wände (+ Steinsockel), Giebel, Satteldach mit Überstand; Rückgabe = Hilfswerte
function halle(o) {
  const a = o.a, b = o.b, sh = o.sh || 0, top = sh + o.wh, rh = o.rh;
  const ov = o.ov == null ? 1.5 : o.ov, ku = o.kurve || 0;
  const W = o.wand || HOLZ, D = dachTon(o.dach || DACH_B), S = o.sockel || STEIN;
  const A = a + ov, B = b + ov, ez = top - ov * 0.35;
  const rz = (u) => top + rh + ku * (u / A) * (u / A);
  if (sh > 0) {
    poly([[-a, b, 0], [a, b, 0], [a, b, sh], [-a, b, sh]], S.l);
    poly([[a, -b, 0], [a, b, 0], [a, b, sh], [a, -b, sh]], S.r);
  }
  poly([[-a, b, sh], [a, b, sh], [a, b, top], [-a, b, top]], W.l);
  poly([[a, -b, sh], [a, b, sh], [a, b, top], [a, 0, top + rh], [a, -b, top]], W.r);
  const fg = [];
  for (let u = -a + 2.5; u < a - 1; u += 3) fg.push([u, b, sh, u, b, top]);
  sl(fg, "rgba(30,18,8,0.2)", 0.6);
  if (o.tuer !== false) {
    const tu = o.tu == null ? a * 0.35 : o.tu, tw = o.tw || 1.7, th = o.th || 5;
    poly([[tu - tw, b, sh], [tu + tw, b, sh], [tu + tw, b, sh + th], [tu - tw, b, sh + th]], "#2b1c10", null);
    if (o.tuerRahmen) sl([[tu - tw, b, sh, tu - tw, b, sh + th], [tu + tw, b, sh, tu + tw, b, sh + th], [tu - tw, b, sh + th, tu + tw, b, sh + th]], o.tuerRahmen, 0.9);
  }
  if (o.fenster) {
    const fu = o.fenster, z0 = sh + o.wh * 0.45;
    poly([[fu - 1, b, z0], [fu + 1, b, z0], [fu + 1, b, z0 + 2], [fu - 1, b, z0 + 2]], "#e6bc52", "#2b1c10");
  }
  const R = [A, A / 2, 0, -A / 2, -A].map((u) => [u, 0, rz(u)]);
  poly([[-A, -B, ez], [A, -B, ez], ...R], D.r);
  poly([[-A, B, ez], [A, B, ez], ...R], D.l);
  const pl = [];
  for (let u = -A + 2; u < A - 0.5; u += 3) pl.push([u, B, ez, u, 0, rz(u)]);
  sl(pl, "rgba(20,10,4,0.2)", 0.6);
  C.beginPath();
  for (let i = 0; i < R.length; i++) { const [x, y] = P(R[i][0], R[i][1], R[i][2]); if (i) C.lineTo(x, y); else C.moveTo(x, y); }
  C.strokeStyle = o.first || "#a98150"; C.lineWidth = 1.3; C.stroke();
  if (CLAN) rabenHalle(a, b, sh, o.wh, rh, A, B, ez, top, rz);
  if (FK) { const p0 = P(-A, B, ez), p1 = P(A, B, ez), p2 = P(A, -B, ez); FK.kante(p0[0], p0[1], p1[0], p1[1]); FK.kante(p1[0], p1[1], p2[0], p2[1]); }
  return { rz, top, A, B, ez };
}

function drachenkopf(vz, u, rz, gold) {
  const [x, y] = P(u, 0, rz);
  C.strokeStyle = "#3a281a"; C.lineWidth = 1.7;
  C.beginPath(); C.moveTo(x, y); C.quadraticCurveTo(x + vz * 1.2, y - 5, x + vz * 4.5, y - 7); C.stroke();
  C.fillStyle = gold ? GOLD : "#4b3220";
  C.beginPath(); C.moveTo(x + vz * 3.6, y - 9.5); C.lineTo(x + vz * 8.8, y - 6.8); C.lineTo(x + vz * 4.2, y - 5.2); C.closePath(); C.fill();
  C.strokeStyle = "#3a281a"; C.lineWidth = 0.5; C.stroke();
}

// ---------- Langhaus ----------
function langhaus(s) {
  const a = LANGHAUS_MASSE[s].a, b = LANGHAUS_MASSE[s].b, sh = [0, 2.5, 4][s], wh = [6, 7, 9][s], rh = [5, 6, 8.5][s], ku = [1.2, 2, 3][s];
  schatten(a, b);
  const h = halle({ a, b, sh, wh, rh, kurve: ku, ov: 1.6, tu: a * 0.3, tw: 1.9, th: 5.2, first: s === 2 ? GOLD : "#a98150", tuerRahmen: s ? "#3a281a" : null });
  if (s >= 1) {
    for (let i = 0; i < (s === 2 ? 5 : 3); i++) {
      const [x, y] = P(-a + 2.8 + i * 3.4, b, sh + wh * 0.55);
      kreis(x, y, 1.45, i % 2 ? GOLD : "#a8432e");
    }
    drachenkopf(1, h.A, h.rz(h.A), s === 2);
    drachenkopf(-1, -h.A, h.rz(-h.A), s === 2);
  }
  if (s >= 2) {   // Höchste Stufe: Vorbau mit Pultdach vor dem Tor + Dachreiter (Rauchlaterne) auf dem First
    const D = dachTon(DACH_B), pu = a * 0.3, pw = 3.6, pz = sh + 5.8;
    sl([[pu - pw, b + 3.6, sh, pu - pw, b + 3.6, pz], [pu + pw, b + 3.6, sh, pu + pw, b + 3.6, pz]], "rgba(28,18,10,0.6)", 2.4);
    sl([[pu - pw, b + 3.6, sh, pu - pw, b + 3.6, pz], [pu + pw, b + 3.6, sh, pu + pw, b + 3.6, pz]], "#9a6e3e", 1.5);
    poly([[pu + pw + 0.9, b, pz + 2.4], [pu + pw + 0.9, b + 4.4, pz], [pu + pw + 0.9, b, pz]], D.r);
    poly([[pu - pw - 0.9, b, pz + 2.4], [pu + pw + 0.9, b, pz + 2.4], [pu + pw + 0.9, b + 4.4, pz], [pu - pw - 0.9, b + 4.4, pz]], D.l);
    sl([[pu - pw - 0.9, b + 4.4, pz, pu + pw + 0.9, b + 4.4, pz]], "#c79a5e", 0.9);
    const lu = -1, lz = h.rz(lu);
    box(lu - 1.7, -1.5, lu + 1.7, 1.5, lz - 0.6, lz + 3.2, HOLZ);
    poly([[lu - 0.9, 1.5, lz + 0.8], [lu + 0.9, 1.5, lz + 0.8], [lu + 0.9, 1.5, lz + 2.6], [lu - 0.9, 1.5, lz + 2.6]], "#2b1c10", null);
    poly([[lu - 2.6, 2.2, lz + 3.2], [lu + 2.6, 2.2, lz + 3.2], [lu, 0, lz + 7]], D.l);
    poly([[lu + 2.6, -2.2, lz + 3.2], [lu + 2.6, 2.2, lz + 3.2], [lu, 0, lz + 7]], D.r);
  }
  const [rx, ry] = P(-a * 0.35, 0, h.rz(-a * 0.35));
  rauch(rx, ry - 1, AKTIV ? 3 : 2);
  if (FAHNE) fahne(a * 0.45, 0, h.rz(a * 0.45), 11);
  if (JUL) {   // Julzeit: Baum und Bock vor der Halle (innerhalb des eigenen Felds), Laternen an der Vorderwand
    const o = julDekoOrte(s);
    const [bx, by] = P(o.baum.u, o.baum.v, 0), [kx, ky] = P(o.bock.u, o.bock.v, 0);
    zeichneJulbaum(C, bx, by, T); zeichneJulbock(C, kx, ky);
    laternen(a, b, sh + wh * 0.72, 2);
  }
}

// Julzeit: warme Laternen an der Vorderwand (höchstens 3 pro Haus)
function laternen(a, b, z, n) {
  julLaternen(a, b, n).forEach((l, i) => { const [x, y] = P(l.u, l.v, z); zeichneLaterne(C, x, y, T, i + a); });
}

// ---------- Wohnhaus ----------
function haus(s) {
  const a = [6, 7.2, 8.6][s], b = [5, 5.8, 6.4][s], sh = [0, 2, 3][s], wh = [5, 5.5, 7.4][s], rh = [4.5, 5.5, 7][s];
  schatten(a, b);
  if (s >= 2) {   // Höchste Stufe: Anbau hinten rechts mit eigenem Gründach, Brennholzstapel vorn
    C.save(); C.translate(15, -2);
    halle({ a: 5, b: 4.2, sh: 3, wh: 5.4, rh: 4.4, ov: 1.1, dach: RASEN, tuer: false, fenster: 0, first: "#3f6a2e" });
    C.restore();
    box(-12, 4.5, -6.5, 7.5, 0, 3.6, { l: "#8a5e34", r: "#b48250", t: "#9a6e3e" });
    for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) { const [x, y] = P(-6.5, 5.3 + k * 1.5, 1.1 + r * 1.9); kreis(x, y, 0.8, "#d9b27a"); }
  }
  const h = halle({ a, b, sh, wh, rh, ov: 1.3, dach: s === 0 ? STROH : RASEN, tu: a * 0.4, tw: 1.5, th: 4.3, fenster: s ? -a * 0.45 : null, first: s === 0 ? "#8a6a2c" : "#3f6a2e" });
  if (s >= 2) {   // Dachgaube mit Fenster auf der Vorderseite
    const du = a * 0.1, dv = 3.4, zr = h.top + h.rz(0) - h.top - (h.rz(0) - h.ez) * (dv / h.B) - 0.2, D = dachTon(RASEN);
    poly([[du + 2, dv, zr], [du + 2, dv, zr + 3.6], [du + 2, dv - 3, zr + 4.6], [du + 2, dv - 3, zr]], HOLZ.r);
    poly([[du - 2, dv, zr], [du + 2, dv, zr], [du + 2, dv, zr + 3.6], [du - 2, dv, zr + 3.6]], HOLZ.l);
    poly([[du - 0.9, dv, zr + 0.8], [du + 0.9, dv, zr + 0.8], [du + 0.9, dv, zr + 2.8], [du - 0.9, dv, zr + 2.8]], "#e6bc52", "#2b1c10");
    poly([[du - 2.6, dv + 0.9, zr + 3.6], [du + 2.6, dv + 0.9, zr + 3.6], [du + 2.6, dv - 3.2, zr + 5], [du - 2.6, dv - 3.2, zr + 5]], D.l);
  }
  if (s >= 1) {   // Schornstein aus Stein
    const u = -a * 0.55, z0 = h.rz(u) - 2;
    box(u - 1.3, -2.8, u + 1.3, -0.4, z0 - 1, z0 + 4, STEIN);
    const [x, y] = P(u, -1.6, z0 + 4.2);
    rauch(x, y, AKTIV ? 3 : 1);
  } else if (AKTIV) { const [x, y] = P(0, 0, h.rz(0)); rauch(x, y, 2); }
  if (FAHNE) fahne(a * 0.5, 0, h.rz(a * 0.5), 10);
  if (JUL) laternen(a, b, sh + wh * 0.72, 1);
}

// ---------- Holzfällerhütte ----------
function holzfaeller(s) {
  const a = [5, 6, 7.6][s], b = [4, 4.6, 5.4][s], sh = [0, 2, 3][s], wh = [4.5, 5.5, 7][s], rh = [4, 5, 6.4][s];
  C.save(); C.translate(-4, -3);
  schatten(a, b);
  const h = halle({ a, b, sh, wh, rh, ov: 1.2, dach: BORKE, tu: 0, tw: 1.5, th: 4, first: "#9a7448" });
  if (FAHNE) fahne(a * 0.4, 0, h.rz(a * 0.4), 10);
  C.restore();
  // Holzstapel (Stirnseiten sichtbar)
  const R = 2 + s + (s >= 2 ? 1 : 0), hz = R * 2.1 + 0.4;
  box(3, -7.5, 9, -3.5, 0, hz, { l: "#8a5e34", r: "#b48250", t: "#9a6e3e" });
  for (let r = 0; r < R; r++) for (let k = 0; k < 3; k++) {
    const [x, y] = P(9, -6.6 + k * 1.3, 1.2 + r * 2.1);
    kreis(x, y, 0.95, "#d9b27a");
  }
  C.strokeStyle = "rgba(60,36,16,0.55)"; C.lineWidth = 0.4;
  for (let r = 0; r < R; r++) for (let k = 0; k < 3; k++) { const [x, y] = P(9, -6.6 + k * 1.3, 1.2 + r * 2.1); C.beginPath(); C.arc(x, y, 0.95, 0, 7); C.stroke(); }
  if (s >= 2) {
    // zweiter, breiter Holzstapel unter einem Vordach (Pultdach auf vier Pfosten) links vorn
    const D = dachTon(DACH_B), u0 = -14, u1 = -7.5, v0 = 1, v1 = 7.5;
    box(u0 + 0.8, v0 + 0.8, u1 - 0.6, v1 - 0.8, 0, 6.6, { l: "#8a5e34", r: "#b48250", t: "#9a6e3e" });
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const [x, y] = P(u1 - 0.6, v0 + 2 + k * 1.3, 1.2 + r * 2.1); kreis(x, y, 0.95, "#d9b27a"); }
    const pst = [[u0, v1], [u1, v1], [u0, v0], [u1, v0]].map(([u, v]) => [u, v, 0, u, v, 8.6]);
    sl(pst, "rgba(28,18,10,0.6)", 2.2); sl(pst, "#9a6e3e", 1.3);
    poly([[u1 + 0.8, v0 - 0.8, 9.8], [u1 + 0.8, v1 + 0.8, 8.2], [u1 + 0.8, v1 + 0.8, 7.6]], D.r);
    poly([[u0 - 0.8, v0 - 0.8, 9.8], [u1 + 0.8, v0 - 0.8, 9.8], [u1 + 0.8, v1 + 0.8, 8.2], [u0 - 0.8, v1 + 0.8, 8.2]], D.l);
    // Sägebock mit Stamm und Säge vorn rechts
    const bu = 4, bv = 7.4;
    sl([[bu, bv - 1.4, 0, bu + 1.6, bv + 1.4, 3.8], [bu + 1.6, bv - 1.4, 0, bu, bv + 1.4, 3.8], [bu + 6.4, bv - 1.4, 0, bu + 8, bv + 1.4, 3.8], [bu + 8, bv - 1.4, 0, bu + 6.4, bv + 1.4, 3.8]], "rgba(28,18,10,0.6)", 2);
    sl([[bu, bv - 1.4, 0, bu + 1.6, bv + 1.4, 3.8], [bu + 1.6, bv - 1.4, 0, bu, bv + 1.4, 3.8], [bu + 6.4, bv - 1.4, 0, bu + 8, bv + 1.4, 3.8], [bu + 8, bv - 1.4, 0, bu + 6.4, bv + 1.4, 3.8]], "#9a6e3e", 1.2);
    box(bu - 1.5, bv - 0.9, bu + 9.5, bv + 0.9, 3.6, 5.6, { l: "#8a5e34", r: "#b48250", t: "#c79a5e" });
    const [sx, sy] = P(bu + 4, bv + 0.9, 5.4);
    C.strokeStyle = "#c9ced4"; C.lineWidth = 0.9; C.beginPath(); C.moveTo(sx - 3.4, sy - 5.6); C.lineTo(sx + 3, sy - 0.6); C.stroke();
    C.strokeStyle = "#6f4c2a"; C.lineWidth = 1.2; C.beginPath(); C.moveTo(sx - 3.4, sy - 7); C.lineTo(sx - 3.4, sy - 4.6); C.stroke();
  }
  // Hackklotz + Axt
  const [x, y] = P(1, 6.5, 0);
  C.fillStyle = "#6f4c2a"; C.fillRect(x - 3, y - 4.2, 6, 4.4);
  C.fillStyle = "#c79a5e"; C.beginPath(); C.ellipse(x, y - 4.2, 3, 1.5, 0, 0, 7); C.fill(); C.strokeStyle = LIN; C.lineWidth = 0.5; C.stroke();
  const sw = AKTIV && ANIM ? Math.max(0, Math.sin(T / 220)) * 1.5 : 0;
  C.strokeStyle = "#4b3220"; C.lineWidth = 1.4;
  C.beginPath(); C.moveTo(x + 0.5, y - 4.4); C.lineTo(x + 5 - sw, y - 12 - sw); C.stroke();
  C.fillStyle = "#b8c0c6";
  C.beginPath(); C.moveTo(x + 3.6 - sw, y - 9.6 - sw); C.lineTo(x + 8 - sw, y - 12.6 - sw); C.lineTo(x + 7.2 - sw, y - 7.4 - sw); C.lineTo(x + 5 - sw, y - 8.6 - sw); C.closePath(); C.fill();
  C.strokeStyle = LIN; C.lineWidth = 0.4; C.stroke();
  if (AKTIV && ANIM) {   // Späne
    for (let i = 0; i < 2; i++) { const ph = (T / 500 + i / 2) % 1; C.fillStyle = `rgba(230,200,140,${(1 - ph).toFixed(2)})`; C.fillRect(x - 3 + ph * (i ? 9 : -7), y - 6 - Math.sin(ph * 3.1) * 5, 1.4, 1); }
  }
}

// ---------- Jagdhütte ----------
function jaeger(s) {
  const a = [5, 6.4][s], b = [4, 4.8][s], sh = [0, 2][s], wh = [4.5, 5.5][s], rh = [4.5, 5.5][s];
  C.save(); C.translate(2, -3);
  schatten(a, b);
  const h = halle({ a, b, sh, wh, rh, ov: 1.3, dach: FELL, wand: { l: "#8b6638", r: "#62431f", t: "#a37a48" }, tu: a * 0.2, tw: 1.5, th: 4, first: "#b09068" });
  // Geweih am Giebel
  const [x, y] = P(a, 0, h.rz(a) - 0.5);
  C.fillStyle = "#e8dcc0"; C.fillRect(x - 1.4, y - 1.2, 2.8, 2.2);
  C.strokeStyle = "#e8dcc0"; C.lineWidth = 1.1;
  C.beginPath();
  for (const sg of [-1, 1]) {
    C.moveTo(x + sg * 0.8, y - 1); C.lineTo(x + sg * 3.2, y - 4.4); C.lineTo(x + sg * 3.6, y - 8.6);
    C.moveTo(x + sg * 2.4, y - 3.2); C.lineTo(x + sg * 5.4, y - 4.4);
    C.moveTo(x + sg * 3.3, y - 6.2); C.lineTo(x + sg * 1.8, y - 8.2);
  }
  C.stroke();
  if (AKTIV) { const [rx, ry] = P(-a * 0.3, 0, h.rz(-a * 0.3)); rauch(rx, ry, 2); }
  if (FAHNE) fahne(-a * 0.5, 0, h.rz(-a * 0.5), 10);
  C.restore();
  // Fell-Trockengestell
  C.save(); C.translate(-9, 6);
  const nH = s + 1, br = 4.6 * nH + 1.6;
  C.strokeStyle = "#4b3220"; C.lineWidth = 1.5;
  C.beginPath(); C.moveTo(-br, 1); C.lineTo(-br, -12); C.moveTo(br, 1); C.lineTo(br, -12); C.moveTo(-br - 1, -11.5); C.lineTo(br + 1, -11.5); C.stroke();
  for (let i = 0; i < nH; i++) {
    const cx = -br + 4.6 * i + 4.6;
    C.fillStyle = i ? "#b9b2a4" : "#c9a272"; C.strokeStyle = LIN; C.lineWidth = 0.5;
    C.beginPath(); C.moveTo(cx - 3.8, -11); C.lineTo(cx + 3.8, -11); C.lineTo(cx + 3, -6); C.lineTo(cx + 1.4, -3.4); C.lineTo(cx - 0.6, -5.4); C.lineTo(cx - 3, -3.2); C.closePath(); C.fill(); C.stroke();
    kreis(cx - 1, -8.6, 0.9, "rgba(90,58,30,0.7)"); kreis(cx + 1.6, -7, 0.8, "rgba(90,58,30,0.7)");
  }
  C.restore();
  if (s >= 1) {   // Ausbau: Zielscheibe aus Stroh mit Pfeilen auf Holzbock vorn rechts
    C.save(); C.translate(14, 7);
    C.strokeStyle = "#4b3220"; C.lineWidth = 1.4; C.beginPath(); C.moveTo(-3, 2); C.lineTo(0, -6); C.lineTo(3, 2); C.moveTo(0, -6); C.lineTo(0, 2.5); C.stroke();
    C.fillStyle = "#d3b160"; C.strokeStyle = LIN; C.lineWidth = 0.6; C.beginPath(); C.ellipse(0, -9, 5.2, 5.6, 0, 0, 7); C.fill(); C.stroke();
    kreis(0, -9, 3.6, "#a8432e"); kreis(0, -9, 2.2, "#efe3c4"); kreis(0, -9, 0.9, "#a8432e");
    C.strokeStyle = "#e8dcc0"; C.lineWidth = 0.8; C.beginPath(); C.moveTo(0.6, -9.4); C.lineTo(-5, -6.4); C.moveTo(-1.6, -10.4); C.lineTo(-6.4, -8.6); C.stroke();
    C.restore();
  }
}

// ---------- Bauernhof ----------
function hof(s) {
  const a = [8, 9, 11.5][s], b = [4.4, 5, 5.8][s], sh = [0, 2, 3][s], wh = [5.5, 6.5, 8][s], rh = [4.5, 5.5, 7.2][s];
  // Feldstreifen vorn
  const nS = 3 + (s > 0 ? 1 : 0) + (s > 1 ? 1 : 0);
  for (let i = 0; i < nS; i++) {
    const v0 = 3.4 + i * 1.15, wheat = i % 2;
    poly([[-7, v0, 0], [6.5, v0, 0], [6.5, v0 + 1, 0], [-7, v0 + 1, 0]], wheat ? "#d1b04a" : "#7fa545", null);
  }
  const fur = [];
  for (let u = -6; u < 6.5; u += 1.6) fur.push([u, 3.4, 0, u, 3.4 + nS * 1.15, 0]);
  sl(fur, "rgba(60,40,10,0.22)", 0.5);
  if (s >= 2) {   // Silo
    const [x, y] = P(-12.5, 4.5, 0);
    C.fillStyle = "#b9ad96"; C.fillRect(x - 3.4, y - 16, 6.8, 16);
    C.fillStyle = "#8d836f"; C.fillRect(x + 0.8, y - 16, 2.6, 16);
    C.fillStyle = "#a8432e"; C.beginPath(); C.moveTo(x - 4, y - 16); C.quadraticCurveTo(x, y - 24, x + 4, y - 16); C.closePath(); C.fill();
    C.strokeStyle = "#6f654f"; C.lineWidth = 0.6; C.beginPath(); C.moveTo(x - 3.4, y - 10); C.lineTo(x + 3.4, y - 10); C.moveTo(x - 3.4, y - 5); C.lineTo(x + 3.4, y - 5); C.stroke();
  }
  if (s >= 2) {   // zweites Gebäude: Stall mit rotem Wänden und Pultdach, links hinten neben der Scheune
    C.save(); C.translate(-3, -16);
    halle({ a: 5.6, b: 4.2, sh: 3, wh: 5, rh: 3.8, ov: 1.1, wand: HOLZ_ROT, dach: DACH_B, tu: 1.5, tw: 1.6, th: 3.8, first: "#8a6a2c", tuerRahmen: "#e8d9b0" });
    C.restore();
  }
  // Scheune hinten
  C.save(); C.translate(3, -2);
  schatten(a, b);
  const h = halle({ a, b, sh, wh, rh, ov: 1.3, wand: HOLZ_ROT, dach: STROH, tu: a * 0.25, tw: 2.4, th: 5.4, first: "#8a6a2c", tuerRahmen: "#e8d9b0" });
  if (FAHNE) fahne(-a * 0.5, 0, h.rz(-a * 0.5), 10);
  C.restore();
  // Zaun vorn
  const pf = [], rl = [];
  for (let u = -7; u <= 7; u += 3.5) pf.push([u, 8, 0, u, 8, 3.4]);
  rl.push([-7, 8, 2.8, 7, 8, 2.8], [-7, 8, 1.3, 7, 8, 1.3]);
  sl(pf, "#4b3220", 1.2); sl(rl, "#8a6238", 0.9);
  if (s >= 2) {   // zweiter, größerer Heuhaufen mit Heugabel und Fuhrwerk-Karren
    const [x, y] = P(12.5, 1, 0);
    C.fillStyle = "#d3b160"; C.beginPath(); C.moveTo(x - 6, y + 1); C.quadraticCurveTo(x - 5.4, y - 11, x, y - 12.5); C.quadraticCurveTo(x + 5.4, y - 11, x + 6, y + 1); C.closePath(); C.fill();
    C.strokeStyle = "rgba(100,70,20,0.5)"; C.lineWidth = 0.5; C.stroke();
    C.strokeStyle = "#6f4c2a"; C.lineWidth = 1; C.beginPath(); C.moveTo(x + 7, y + 1); C.lineTo(x + 5.6, y - 10); C.stroke();
  }
  if (s >= 1) {   // Heuhaufen
    const [x, y] = P(8, -3, 0);
    C.fillStyle = "#d3b160"; C.beginPath(); C.moveTo(x - 5, y + 1); C.quadraticCurveTo(x - 4.4, y - 8, x, y - 9); C.quadraticCurveTo(x + 4.4, y - 8, x + 5, y + 1); C.closePath(); C.fill();
    C.strokeStyle = "rgba(100,70,20,0.5)"; C.lineWidth = 0.5; C.stroke();
    sl([[7, -3.6, 1, 8.6, -3.6, 5]], "rgba(120,86,30,0.45)", 0.6);
  }
  if (AKTIV && ANIM) {   // Arbeiter-Pünktchen auf dem Feld
    const w = (Math.sin(T / 700) + 1) * 0.5 * 8 - 4;
    kreis(w, 5.8, 1.1, "#e0c9a0"); C.fillStyle = "#a8432e"; C.fillRect(w - 1, 6.7, 2, 1.8);
  }
}

// ---------- Fischerhütte ----------
function fischer(s) {
  const zp = 4.2, pa = [6, 7][s], pb = [5, 5.6][s];
  // Wasser
  C.fillStyle = "rgba(58,112,146,0.78)"; C.beginPath(); C.ellipse(0, 3.5, 18, 9, 0, 0, 7); C.fill();
  C.strokeStyle = "rgba(205,232,245,0.4)"; C.lineWidth = 0.7; C.stroke();
  C.strokeStyle = "rgba(205,232,245,0.35)"; C.lineWidth = 0.6;
  C.beginPath(); C.moveTo(-13, 6); C.lineTo(-8, 6); C.moveTo(8, 8); C.lineTo(14, 8); C.moveTo(11, 0); C.lineTo(15, 0); C.stroke();
  // Pfähle
  const pf = [];
  for (const [u, v] of [[-pa, -pb], [pa, -pb], [pa, pb], [-pa, pb], [0, pb], [pa, 0]]) pf.push([u, v, -1.6, u, v, zp - 1]);
  sl(pf, "#3a281a", 1.9);
  // Plattform
  box(-pa, -pb, pa, pb, zp - 1.1, zp, s ? { l: "#a5774a", r: "#7a5230", t: "#c0905a" } : HOLZ);
  if (s >= 1) {   // Ausbau: Steg zum Ufer mit Fischkisten und Pfosten-Laternen
    box(pa, -1.3, pa + 9, 1.3, zp - 1.1, zp, { l: "#a5774a", r: "#7a5230", t: "#c0905a" });
    sl([[pa + 3, 1.3, -1.6, pa + 3, 1.3, zp - 1], [pa + 8.5, 1.3, -1.6, pa + 8.5, 1.3, zp - 1]], "#3a281a", 1.6);
    box(pa + 4, -1, pa + 6.2, 1, zp, zp + 2.2, { l: "#b58650", r: "#8a6238", t: "#c79a5e" });
    const [lx, ly] = P(pa + 8.4, -1, zp);
    C.strokeStyle = "#3a281a"; C.lineWidth = 1; C.beginPath(); C.moveTo(lx, ly); C.lineTo(lx, ly - 8); C.stroke();
    kreis(lx, ly - 9, 1.5, GOLD);
  }
  // Hütte
  C.save(); C.translate(0, -zp);
  const a = [4.2, 5][s], b = [3.4, 4][s], sh = [0, 1.6][s], wh = [4, 4.6][s], rh = [4, 4.6][s];
  const h = halle({ a, b, sh, wh, rh, ov: 1.2, dach: s ? DACH_B : STROH, tu: a * 0.3, tw: 1.4, th: 3.6, first: "#a98150" });
  if (AKTIV) { const [rx, ry] = P(0, 0, h.rz(0)); rauch(rx, ry, 2); }
  if (FAHNE) fahne(a * 0.4, 0, h.rz(a * 0.4), 10);
  C.restore();
  // Boot (schaukelt leicht)
  const bob = ANIM ? Math.sin(T / 600) * 0.8 : 0;
  C.save(); C.translate(-11, 7 + bob);
  C.fillStyle = "#6b4a2a"; C.strokeStyle = LIN; C.lineWidth = 0.6;
  C.beginPath(); C.moveTo(-7, -2); C.lineTo(7, 0.5); C.quadraticCurveTo(5, 3.8, 0, 3.4); C.lineTo(-5, 2.2); C.quadraticCurveTo(-7.5, 0.6, -7, -2); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = "#3a281a"; C.beginPath(); C.moveTo(-6, -1.4); C.lineTo(6, 0.4); C.lineTo(5, 1.2); C.lineTo(-5, -0.4); C.closePath(); C.fill();
  if (s >= 1) {
    C.strokeStyle = "#3a281a"; C.lineWidth = 1; C.beginPath(); C.moveTo(0, 0); C.lineTo(0, -12); C.stroke();
    C.fillStyle = "#ece3cf"; C.strokeStyle = LIN; C.lineWidth = 0.5; C.beginPath(); C.moveTo(0.8, -11.5); C.lineTo(6.2, -3); C.lineTo(0.8, -2.6); C.closePath(); C.fill(); C.stroke();
  }
  C.restore();
  // Netz an zwei Stangen
  C.strokeStyle = "#4b3220"; C.lineWidth = 1.3;
  C.beginPath(); C.moveTo(10, 0); C.lineTo(10, -12); C.moveTo(17, 3.5); C.lineTo(17, -8.5); C.stroke();
  C.fillStyle = "rgba(210,205,180,0.28)";
  C.beginPath(); C.moveTo(10, -11.5); C.lineTo(17, -8); C.quadraticCurveTo(15.5, -2.5, 17, 2); C.lineTo(10, -1); C.quadraticCurveTo(8.6, -6, 10, -11.5); C.closePath(); C.fill();
  C.strokeStyle = "rgba(225,220,195,0.7)"; C.lineWidth = 0.5;
  C.beginPath();
  for (let i = 1; i < 5; i++) { const f = i / 5; C.moveTo(10 + f * 7, -11.5 + f * 3.5); C.lineTo(10 + f * 7, -1 + f * 3); }
  for (let i = 1; i < 4; i++) { const f = i / 4; C.moveTo(10, -11.5 + f * 10.5); C.lineTo(17, -8 + f * 10); }
  C.stroke();
}

// ---------- Steinbruch ----------
function steinmetz(s) {
  // Felswand dahinter
  C.fillStyle = "#77716a"; C.strokeStyle = LIN; C.lineWidth = 0.6;
  C.beginPath(); C.moveTo(-15, 1); C.lineTo(-13, -9); C.lineTo(-6, -15 - s * 2); C.lineTo(2, -12); C.lineTo(5, -2); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = "rgba(255,255,255,0.18)"; C.beginPath(); C.moveTo(-13, -9); C.lineTo(-6, -15 - s * 2); C.lineTo(2, -12); C.lineTo(-4, -6); C.closePath(); C.fill();
  C.strokeStyle = "rgba(0,0,0,0.25)"; C.lineWidth = 0.6; C.beginPath(); C.moveTo(-9, -8); C.lineTo(-8, 0); C.moveTo(-2, -9); C.lineTo(-3, -1); C.stroke();
  if (s >= 1) {   // Schuppen
    C.save(); C.translate(-12, 5);
    halle({ a: 3.6, b: 3, sh: 1.8, wh: 3.6, rh: 3, ov: 1, dach: DACH_B, tu: 0, tw: 1.1, th: 3 });
    C.restore();
  }
  // Steinblöcke
  const blk = (u, v, w, d, h) => box(u, v, u + w, v + d, 0, h, STEIN);
  blk(-1, 1.5, 4.5, 3.2, 3.6);
  blk(4.5, 3.5, 3.4, 3, 2.6);
  box(-0.4, 2.1, 3, 4.2, 3.6, 6, { l: "#b0aca2", r: "#868279", t: "#c8c4b9" });
  if (s >= 1) blk(-5.5, 5, 3.6, 2.8, 2.4);
  if (s >= 2) {
    const HELL = { l: "#b0aca2", r: "#868279", t: "#c8c4b9" };
    blk(5.5, 6.8, 2.4, 2.2, 2); box(-4.8, 5.4, -2.2, 7.4, 2.4, 4.6, HELL);
    // Steinlager vorn rechts: Pyramide aus gesägten Quadern + fertige Säule mit Goldkappe
    blk(9, 6.5, 3.4, 2.6, 2.4); blk(12.6, 6.5, 3.4, 2.6, 2.4);
    box(9.6, 6.8, 13, 9.1, 2.4, 4.6, HELL); box(13, 6.8, 15.6, 9.1, 2.4, 4.4, HELL);
    box(11, 7.2, 13.6, 8.8, 4.6, 6.4, STEIN);
  }
  // Kran rechts
  const mh = 21 + s * 3;
  C.strokeStyle = "rgba(30,18,8,0.7)"; C.lineWidth = 3.2; C.lineJoin = "round";
  const kran = () => {
    C.beginPath(); C.moveTo(10, 3); C.lineTo(10, -mh); C.moveTo(10, -mh + 3) ; C.lineTo(-2, -mh + 1); C.moveTo(10, -mh + 9); C.lineTo(2, -mh + 1.4); C.moveTo(5, 2); C.lineTo(10, -4);
    C.stroke();
  };
  kran(); C.strokeStyle = "#b58650"; C.lineWidth = 1.7; kran();
  const sw = ANIM && AKTIV ? Math.sin(T / 500) * 1.4 : 0;
  C.strokeStyle = "#4b3220"; C.lineWidth = 0.6;
  C.beginPath(); C.moveTo(-2, -mh + 1); C.lineTo(-2 + sw * 0.3, -mh + 7 + sw * 0.2); C.stroke();
  C.fillStyle = "#9a968d"; C.strokeStyle = LIN; C.lineWidth = 0.5;
  C.beginPath(); C.rect(-5 + sw * 0.3, -mh + 7, 6, 4); C.fill(); C.stroke();
  if (s >= 2) {   // Obelisk: fertig behauenes Meisterstück mit goldener Spitze
    box(3.2, 7.4, 6.8, 11, 0, 3.2, { l: "#b0aca2", r: "#868279", t: "#c8c4b9" });
    box(4, 8.2, 6, 10.2, 3.2, 15, { l: "#c8c4b9", r: "#9a968d", t: "#d6d2c7" });
    poly([[3.6, 10.6, 15], [6.4, 10.6, 15], [5, 9.2, 19.5]], GOLD);
    poly([[6.4, 7.8, 15], [6.4, 10.6, 15], [5, 9.2, 19.5]], "#b08a2e");
  }
  // Hammer/Meißel-Staub
  if (AKTIV && ANIM) { const ph = (T / 600) % 1; kreis(4 + ph * 4, -3 - ph * 6, 1 + ph * 2, `rgba(210,205,195,${(0.5 * (1 - ph)).toFixed(2)})`); }
  if (FAHNE) fahneXY(-9, -13 - s * 2 - 0, 9);
}

// ---------- Mine ----------
function mine(s) {
  const hh = 21 + s * 5;
  // Felshügel
  C.fillStyle = "#6f6a62"; C.strokeStyle = LIN; C.lineWidth = 0.7;
  C.beginPath(); C.moveTo(-19, 5); C.bezierCurveTo(-19, -6, -9, -hh, 0, -hh); C.bezierCurveTo(9, -hh, 19, -6, 19, 5); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = "rgba(255,255,255,0.14)";
  C.beginPath(); C.moveTo(-17, -2); C.bezierCurveTo(-16, -9, -9, -hh + 2, -1, -hh + 1); C.bezierCurveTo(-6, -hh + 8, -10, -8, -9, 2); C.closePath(); C.fill();
  C.strokeStyle = "rgba(0,0,0,0.2)"; C.lineWidth = 0.6;
  C.beginPath(); C.moveTo(-12, -10); C.lineTo(-8, -3); C.moveTo(11, -11); C.lineTo(8, -4); C.moveTo(5, -hh + 5); C.lineTo(9, -hh + 12); C.stroke();
  kreis(-12.5, -6, 1.2, "#d98a4e"); kreis(12.5, -5, 1.1, "#d3dde2"); kreis(9, -12, 1, "#d98a4e"); kreis(-9, -13, 1, "#d3dde2");
  // Förderturm (nur Stufe 2)
  if (s >= 1) {
    const ty = -hh + 1;
    C.strokeStyle = "rgba(30,18,8,0.7)"; C.lineWidth = 3;
    const turm = () => { C.beginPath(); C.moveTo(-5, ty + 4); C.lineTo(0, ty - 10); C.lineTo(5, ty + 4); C.moveTo(-3, ty - 3); C.lineTo(3, ty - 3); C.stroke(); };
    turm(); C.strokeStyle = "#b58650"; C.lineWidth = 1.5; turm();
    C.strokeStyle = "#3a281a"; C.lineWidth = 1; C.beginPath(); C.arc(0, ty - 8, 2.6, 0, 7); C.stroke();
    const sp = ANIM && AKTIV ? T / 300 : 0;
    C.beginPath(); C.moveTo(Math.cos(sp) * 2.6, ty - 8 + Math.sin(sp) * 2.6); C.lineTo(-Math.cos(sp) * 2.6, ty - 8 - Math.sin(sp) * 2.6); C.stroke();
    if (FAHNE) fahneXY(8, ty + 2, 12);
  }
  // Stolleneingang
  C.fillStyle = "#120c08"; C.beginPath(); C.moveTo(-6, 4); C.lineTo(-6, -5); C.arc(0, -5, 6, Math.PI, 0); C.lineTo(6, 4); C.closePath(); C.fill();
  C.fillStyle = "#050302"; C.beginPath(); C.moveTo(-4, 4); C.lineTo(-4, -4); C.arc(0, -4, 4, Math.PI, 0); C.lineTo(4, 4); C.closePath(); C.fill();
  if (s === 0) {
    C.fillStyle = "#8a6238"; C.strokeStyle = LIN; C.lineWidth = 0.5;
    for (const x of [-8.2, 5.8]) { C.fillRect(x, -9, 2.4, 13.5); C.strokeRect(x, -9, 2.4, 13.5); }
    C.fillRect(-9.5, -12, 19, 3); C.strokeRect(-9.5, -12, 19, 3);
    C.strokeStyle = "#6f4c2a"; C.lineWidth = 1; C.beginPath(); C.moveTo(-6, -9); C.lineTo(-8.2, -6); C.moveTo(6, -9); C.lineTo(8.2, -6); C.stroke();
  } else {
    C.strokeStyle = "#a5a197"; C.lineWidth = 3; C.beginPath(); C.arc(0, -5, 7.6, Math.PI, 0); C.moveTo(-7.6, -5); C.lineTo(-7.6, 4.5); C.moveTo(7.6, -5); C.lineTo(7.6, 4.5); C.stroke();
    C.strokeStyle = "#5a564e"; C.lineWidth = 0.5; C.beginPath(); C.arc(0, -5, 9.1, Math.PI, 0); C.moveTo(-6.1, -5); C.lineTo(-6.1, 4.5); C.stroke();
    C.fillStyle = "#c8c4b9"; C.fillRect(-1.6, -14.4, 3.2, 3.6);
    const fl = ANIM ? 0.75 + 0.25 * Math.sin(T / 140) : 1;
    kreis(0, -9, 4.2, `rgba(255,190,80,${(0.22 * fl).toFixed(2)})`); kreis(0, -9, 1.3, "#ffd27a");
  }
  if (AKTIV) rauch(0, -10, 2, "150,145,138");
  // Schienen + Lore
  C.strokeStyle = "#3a281a"; C.lineWidth = 0.9;
  C.beginPath(); C.moveTo(-3, 4); C.lineTo(9, 10); C.moveTo(3, 4); C.lineTo(15, 10);
  for (const f of [0.15, 0.4, 0.65, 0.9]) { C.moveTo(-3 + f * 12 - 1, 4 + f * 6 + 0.5); C.lineTo(3 + f * 12 + 1, 4 + f * 6 - 0.5); }
  C.stroke();
  const cx = ANIM && AKTIV ? Math.sin(T / 900) * 3 : 0;
  C.save(); C.translate(cx, cx * 0.5);
  C.fillStyle = "#5b5b61"; C.strokeStyle = LIN; C.lineWidth = 0.6;
  C.beginPath(); C.moveTo(3, 1.5); C.lineTo(12, 1.5); C.lineTo(10.4, 7); C.lineTo(5, 7); C.closePath(); C.fill(); C.stroke();
  kreis(5.2, 1.3, 1.5, "#d98a4e"); kreis(8, 0.6, 1.6, "#d98a4e"); kreis(10.4, 1.3, 1.3, "#d3dde2");
  kreis(5.6, 7.6, 1.3, "#2d2d31"); kreis(9.8, 7.6, 1.3, "#2d2d31");
  C.restore();
  if (s === 0 && FAHNE) fahneXY(10, -6, 10);
}

// ---------- Lagerhaus ----------
function lager(s) {
  const a = [9.5, 11, 13.2][s], b = [5.6, 6.4, 7.4][s], sh = [0, 2, 3.5][s], wh = [5.5, 6.5, 8.4][s], rh = [3.6, 4.4, 6][s];
  C.save(); C.translate(0, -2);
  schatten(a, b);
  if (s >= 2) {   // zweiter, kleinerer Speicher dahinter rechts (Giebel zum Betrachter)
    C.save(); C.translate(12, -15);
    halle({ a: 6, b: 4.6, sh: 3.5, wh: 7, rh: 4.6, ov: 1.3, wand: { l: "#a37a48", r: "#765330", t: "#b58650" }, dach: { l: "#7a5236", r: "#583a26" }, tu: 0, tw: 1.8, th: 4, first: GOLD });
    C.restore();
  }
  const h = halle({ a, b, sh, wh, rh, ov: 1.6, wand: { l: "#a37a48", r: "#765330", t: "#b58650" }, dach: s === 2 ? { l: "#7a5236", r: "#583a26" } : DACH_B, tu: -a * 0.2, tw: 3, th: 5.4, first: s === 2 ? GOLD : "#a98150" });
  // Torbalken (Andreaskreuz)
  const tu = -a * 0.2;
  sl([[tu - 3, b, sh, tu + 3, b, sh + 5.4], [tu + 3, b, sh, tu - 3, b, sh + 5.4]], "#c79a5e", 0.8);
  // Querbalken der Wand
  sl([[-a, b, sh + wh - 0.8, a, b, sh + wh - 0.8]], "rgba(40,24,10,0.5)", 0.8);
  if (FAHNE) fahne(a * 0.5, 0, h.rz(a * 0.5), 12);
  C.restore();
  // Fässer und Kisten
  const fass = (x, y) => {
    C.fillStyle = "#7a5230"; C.strokeStyle = LIN; C.lineWidth = 0.5;
    C.beginPath(); C.moveTo(x - 2.4, y - 6); C.lineTo(x - 3.1, y - 3); C.lineTo(x - 2.4, y); C.lineTo(x + 2.4, y); C.lineTo(x + 3.1, y - 3); C.lineTo(x + 2.4, y - 6); C.closePath(); C.fill(); C.stroke();
    C.fillStyle = "#a9794a"; C.beginPath(); C.ellipse(x, y - 6, 2.4, 1.2, 0, 0, 7); C.fill(); C.stroke();
    C.strokeStyle = "#3a281a"; C.lineWidth = 0.7; C.beginPath(); C.moveTo(x - 2.9, y - 4.4); C.lineTo(x + 2.9, y - 4.4); C.moveTo(x - 2.9, y - 1.6); C.lineTo(x + 2.9, y - 1.6); C.stroke();
  };
  const kiste = (u, v, z, w, hz) => {
    box(u - w, v - w, u + w, v + w, z, z + hz, { l: "#b58650", r: "#8a6238", t: "#c79a5e" });
    sl([[u - w, v + w, z, u + w, v + w, z + hz]], "rgba(60,36,16,0.5)", 0.6);
  };
  fass(-12, 8); fass(-7, 10);
  kiste(11, 6, 0, 2, 3.4);
  if (s >= 1) { kiste(8.5, 7.6, 0, 1.7, 3); kiste(10.8, 6, 3.4, 1.5, 2.6); fass(15, 5); }
  if (s >= 2) {
    fass(-16, 6); kiste(6.5, 9, 0, 1.6, 2.4); fass(-9.5, 12); fass(-14.5, 11);
    kiste(14, 9.5, 0, 1.7, 3); kiste(14, 9.5, 3, 1.4, 2.4); kiste(17, 7, 0, 1.6, 2.4);
    // Kornsäcke
    for (const [u, v] of [[0, 11], [2.6, 10.4], [1.2, 12.2]]) { const [x, y] = P(u, v, 0); C.fillStyle = "#d9c9a0"; C.strokeStyle = LIN; C.lineWidth = 0.5; C.beginPath(); C.ellipse(x, y - 2, 2.3, 2.6, 0, 0, 7); C.fill(); C.stroke(); C.fillStyle = "#8a6238"; C.fillRect(x - 1.3, y - 4.6, 2.6, 1); }
  }
}

// ---------- Kriegerhalle ----------
// Palisadenpfosten entlang einer Linie (Spitzen oben)
function palisade(u0, v0, u1, v1, h) {
  const n = Math.max(2, Math.round(Math.hypot(u1 - u0, v1 - v0) / 1.7));
  for (let i = 0; i <= n; i++) {
    const u = u0 + (u1 - u0) * i / n, v = v0 + (v1 - v0) * i / n, hh = h + (i % 3 === 1 ? 0.9 : 0);
    const [x, y] = P(u, v, 0);
    C.strokeStyle = "rgba(28,18,10,0.6)"; C.lineWidth = 2.5; C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - hh); C.stroke();
    C.strokeStyle = i % 2 ? "#8a6238" : "#9a6e3e"; C.lineWidth = 1.7; C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - hh); C.stroke();
    C.fillStyle = "#b58650"; C.beginPath(); C.moveTo(x - 1.1, y - hh); C.lineTo(x, y - hh - 2); C.lineTo(x + 1.1, y - hh); C.closePath(); C.fill();
  }
  sl([[u0, v0, h * 0.35, u1, v1, h * 0.35]], "rgba(40,24,10,0.6)", 0.7);   // Querholz
}

function strohpuppe(u, v) {
  const [x, y] = P(u, v, 0);
  const sw = AKTIV ? Math.sin(T / 130) * 2.2 : 0;           // Wackeln bei Übung
  C.strokeStyle = "rgba(28,18,10,0.6)"; C.lineWidth = 2.4; C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - 10); C.stroke();
  C.strokeStyle = "#7a5230"; C.lineWidth = 1.4; C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - 10); C.stroke();
  C.save(); C.translate(x, y - 5); C.rotate(sw * 0.045);
  C.strokeStyle = "#7a5230"; C.lineWidth = 1.3; C.beginPath(); C.moveTo(-4.4, -1.5); C.lineTo(4.4, -1.5 + sw * 0.2); C.stroke();       // Arme
  C.fillStyle = "#d3b160"; C.strokeStyle = LIN; C.lineWidth = 0.55;
  C.beginPath(); C.ellipse(0, 0.5, 2.5, 3.2, 0, 0, 7); C.fill(); C.stroke();                                                         // Strohkörper
  C.strokeStyle = "#8a6a30"; C.lineWidth = 0.6; C.beginPath(); C.moveTo(-2.4, 1.2); C.lineTo(2.4, 1.2); C.moveTo(-2, -1.2); C.lineTo(2, -1.2); C.stroke();
  C.fillStyle = "#c19a4e"; C.beginPath(); C.arc(0, -4.5, 1.9, 0, 7); C.fill(); C.stroke();                                         // Kopf (Sack)
  C.fillStyle = "#a9503a"; C.fillRect(-2, -2.8, 4, 0.9);                                                                              // rotes Halstuch
  C.strokeStyle = "#d3b160"; C.lineWidth = 0.6; C.beginPath(); C.moveTo(-4.4, -1.5); C.lineTo(-5.2, 0.6); C.moveTo(4.4, -1.5); C.lineTo(5.2, 0.8); C.stroke(); // Strohbüschel
  C.restore();
  if (AKTIV) { const ph = (T / 520) % 1; if (ph < 0.25) { kreis(x + 3, y - 6, 1.6 * (1 - ph * 4), "rgba(255,236,170,0.85)"); } }
}

function rundschild(u, v, z, r, f1, f2) {
  const [x, y] = P(u, v, z);
  C.fillStyle = f1; C.strokeStyle = LIN; C.lineWidth = 0.6; C.beginPath(); C.ellipse(x, y, r, r * 0.95, 0, 0, 7); C.fill(); C.stroke();
  C.fillStyle = f2; C.beginPath(); C.moveTo(x, y); C.arc(x, y, r - 0.3, 0, Math.PI / 2); C.closePath(); C.fill();
  C.beginPath(); C.moveTo(x, y); C.arc(x, y, r - 0.3, Math.PI, Math.PI * 1.5); C.closePath(); C.fill();
  kreis(x, y, r * 0.26, "#c9ced4");
}

function kriegerhalle(s) {
  const a = [8.5, 11][s], b = [5.4, 6.6][s], sh = [0, 2.6][s], wh = [7.2, 8][s], rh = [3.6, 4.2][s];
  C.save(); C.translate(0, -2);
  schatten(a + 3, b + 3);
  // hintere Palisade (hinter dem Haus)
  palisade(-a - 4, -b - 3, a + 4, -b - 3, 6);
  palisade(-a - 4, -b - 3, -a - 4, b + 3, 6);
  const h = halle({ a, b, sh, wh, rh, ov: 1.0, wand: { l: "#8e5a38", r: "#664030", t: "#a9724a" }, dach: s ? { l: "#5a4636", r: "#3e3026" } : DACH_B, sockel: { l: "#a5a197", r: "#7d7970" }, tu: -a * 0.3, tw: 2, th: 5, tuerRahmen: "#c79a5e", first: s ? GOLD : "#a98150" });
  // Rundschilde am Giebel (rechte Wand) und neben der Tür
  rundschild(a, -b * 0.5, sh + wh * 0.5, 1.9, "#a9503a", "#1c1a1e");
  rundschild(a, b * 0.5, sh + wh * 0.5, 1.9, "#3f6aa0", GOLD);
  rundschild(a, 0, sh + wh + rh * 0.45, 1.5, "#d8d0bd", "#a9503a");
  rundschild(-a * 0.05, b, sh + wh * 0.55, 1.7, "#3f6aa0", GOLD);
  rundschild(a * 0.3, b, sh + wh * 0.55, 1.7, "#a9503a", "#1c1a1e");
  // Waffenständer mit Speeren links der Tür
  const ru = -a * 0.66, rv = b + 1.6;
  sl([[ru - 2.4, rv, 0, ru - 2.4, rv, 3.4], [ru + 2.4, rv, 0, ru + 2.4, rv, 3.4], [ru - 2.4, rv, 2.6, ru + 2.4, rv, 2.6]], "#6f4c2a", 1.3);
  for (let i = 0; i < 4; i++) {
    const uu = ru - 1.8 + i * 1.2, [x, y] = P(uu, rv, 2.6), lean = (i - 1.5) * 0.7;
    C.strokeStyle = "#8a5e34"; C.lineWidth = 0.8; C.beginPath(); C.moveTo(x, y + 1); C.lineTo(x + lean, y - 10); C.stroke();
    C.fillStyle = "#c9ced4"; C.beginPath(); C.moveTo(x + lean, y - 13); C.lineTo(x + lean + 0.9, y - 10); C.lineTo(x + lean - 0.9, y - 10); C.closePath(); C.fill();
  }
  rundschild(ru + 4.4, rv + 0.4, 1.9, 1.6, "#3f6aa0", GOLD);
  // vordere Palisade (links der Tür, mit Tor-Lücke) und rechts
  palisade(-a - 4, b + 3, -a - 0.5, b + 3, 5);
  if (s) palisade(a * 0.95 + 6, b + 3, a + 4, b + 3, 5.5);
  strohpuppe(a * 0.8, b + 5);
  if (s >= 1) {
    // Wachturm-Ecke rechts vorn: Steinsockel, Holzaufbau, Spitzdach, goldener Wimpel
    const tu = a + 1.2, tv = b + 1.2, w = 2.8;
    box(tu - w, tv - w, tu + w, tv + w, 0, 7, STEIN);
    sl([[tu - w, tv + w, 3.5, tu + w, tv + w, 3.5]], "rgba(40,36,30,0.35)", 0.6);
    box(tu - w - 0.5, tv - w - 0.5, tu + w + 0.5, tv + w + 0.5, 7, 11, HOLZ);
    poly([[tu - 1.1, tv + w + 0.5, 8.4], [tu + 1.1, tv + w + 0.5, 8.4], [tu + 1.1, tv + w + 0.5, 10], [tu - 1.1, tv + w + 0.5, 10]], "#2b1c10", null);
    const ap = [tu, tv, 17];
    poly([[tu - w - 1.3, tv + w + 1.3, 11], [tu + w + 1.3, tv + w + 1.3, 11], ap], DACH_B.l);
    poly([[tu + w + 1.3, tv - w - 1.3, 11], [tu + w + 1.3, tv + w + 1.3, 11], ap], DACH_B.r);
    fahne(tu, tv, 17, 9);
  } else if (FAHNE) { /* Stufe 1 hat keinen Wimpel */ }
  if (s === 0) { // kleines Holzschild über der Tür
    rundschild(-a * 0.3, b, sh + wh - 1.2, 1.2, "#a9503a", "#1c1a1e");
  }
  C.restore();
}

// ---------- Getreidefarm ----------
// Garbe: Strohkegel mit Band
function garbe(u, v) {
  const [x, y] = P(u, v, 0);
  C.fillStyle = "rgba(0,0,0,0.18)"; C.beginPath(); C.ellipse(x + 0.5, y + 0.6, 2.7, 1.1, 0, 0, 7); C.fill();
  C.fillStyle = "#dcbc5c"; C.strokeStyle = LIN; C.lineWidth = 0.5;
  C.beginPath(); C.moveTo(x - 2.5, y); C.lineTo(x - 1.2, y - 4.4); C.lineTo(x - 0.5, y - 6.4); C.lineTo(x + 0.7, y - 4.6); C.lineTo(x + 2.5, y); C.closePath(); C.fill(); C.stroke();
  C.strokeStyle = "#a98a45"; C.lineWidth = 0.5; C.beginPath(); C.moveTo(x - 0.6, y - 5.8); C.lineTo(x - 0.9, y - 0.4); C.moveTo(x + 0.5, y - 4); C.lineTo(x + 0.9, y - 0.2); C.stroke();
  C.strokeStyle = "#8a5e34"; C.lineWidth = 0.8; C.beginPath(); C.moveTo(x - 1.7, y - 2.6); C.lineTo(x + 1.4, y - 2.8); C.stroke();
}

// kleine Windmühle: Turm + Spitzdach, vier Flügel drehen sich mit T (nur wenn AKTIV)
function muehle(u, v, hoch, gr = 1) {
  const w = 2.6 * gr;
  box(u - w, v - w, u + w, v + w, 0, hoch, { l: "#d9cdae", r: "#a99c80", t: "#e8dcc0" });
  poly([[u - w, v + w, 0], [u + w * 0.2, v + w, 0], [u + w * 0.2, v + w, 3.4], [u - w, v + w, 3.4]], "#8a6238", null);
  poly([[u - w - 0.8, v + w + 0.8, hoch], [u + w + 0.8, v + w + 0.8, hoch], [u, v, hoch + 6 * gr]], DACH_B.l);
  poly([[u + w + 0.8, v - w - 0.8, hoch], [u + w + 0.8, v + w + 0.8, hoch], [u, v, hoch + 6 * gr]], DACH_B.r);
  const [hx, hy] = P(u + w * 0.3, v + w + 1, hoch - 1.2);
  const ang = AKTIV ? T / 650 : 0.5;
  C.save(); C.translate(hx, hy); C.rotate(ang);
  for (let i = 0; i < 4; i++) {
    C.rotate(Math.PI / 2);
    C.strokeStyle = "#5a3f26"; C.lineWidth = 1.1; C.beginPath(); C.moveTo(0, 0); C.lineTo(0, -9 * gr); C.stroke();
    C.fillStyle = "#efe3c4"; C.strokeStyle = LIN; C.lineWidth = 0.45;
    C.beginPath(); C.rect(0.3, -9 * gr, 2.6 * gr, 6 * gr); C.fill(); C.stroke();
  }
  kreis(0, 0, 1.2, "#3a281a");
  C.restore();
}

function getreidefarm(s) {
  const a = [8, 9.5, 12][s], b = [5.2, 6, 7][s], sh = [0, 1.2, 2][s], wh = [4.8, 5.4, 7][s], rh = [4.2, 5, 6.4][s];
  C.save(); C.translate(0, -2);
  schatten(a + 2, b + 2);
  if (s >= 1) muehle(a * 0.9, -b - 8.5, s === 2 ? 14 : 9, s === 2 ? 1.3 : 1);
  const h = halle({ a, b, sh, wh, rh, ov: 1.7, kurve: 0.4, wand: { l: "#b08650", r: "#84603a", t: "#c79a5e" }, dach: STROH, tu: a * 0.1, tw: 2.7, th: 5, tuerRahmen: "#6f4c2a", first: "#efd98c" });
  // Scheunentor mit Kreuzbalken
  const tu = a * 0.1, z0 = sh;
  sl([[tu - 2.7, b, z0, tu + 2.7, b, z0 + 5], [tu + 2.7, b, z0, tu - 2.7, b, z0 + 5]], "#c79a5e", 0.8);
  sl([[tu, b, z0, tu, b, z0 + 5]], "#c79a5e", 0.6);
  // Heuluke im Giebel
  poly([[a, -1, sh + wh + 0.8], [a, 1, sh + wh + 0.8], [a, 1, sh + wh + 2.6], [a, -1, sh + wh + 2.6]], "#2b1c10", null);
  if (FAHNE) fahne(a * 0.5, 0, h.rz(a * 0.5), 12);
  C.restore();
  // Garbenstapel und Wagenrad am Wegesrand
  garbe(-a * 0.5, b + 5); garbe(-a * 0.5 + 3.2, b + 6); garbe(-a * 0.5 + 1.6, b + 4);
  if (s >= 1) { garbe(a * 0.8, b + 6); garbe(a * 0.8 + 3, b + 5); }
  if (s >= 2) {
    garbe(a * 0.8 + 1.5, b + 7.6); garbe(-a * 0.5 + 4.8, b + 4.6);
    garbe(-a * 0.5 + 6.4, b + 5.8); garbe(-a * 0.5 + 8, b + 4.4); garbe(a * 0.8 + 4.6, b + 6.6); garbe(a * 0.8 + 6.2, b + 5.2);
    // Erntewagen mit Garben
    const [wx, wy] = P(-a * 0.5 - 6, b + 5, 0);
    C.fillStyle = "#8a6238"; C.strokeStyle = LIN; C.lineWidth = 0.5; C.fillRect(wx - 5, wy - 4.6, 10, 2.8); C.strokeRect(wx - 5, wy - 4.6, 10, 2.8);
    C.fillStyle = "#dcbc5c"; C.beginPath(); C.moveTo(wx - 4.4, wy - 4.6); C.quadraticCurveTo(wx, wy - 11, wx + 4.4, wy - 4.6); C.closePath(); C.fill(); C.stroke();
    kreis(wx - 3, wy - 1.2, 1.8, "#5a3f26"); kreis(wx + 3, wy - 1.2, 1.8, "#5a3f26");
  }
}

// ---------- Wachturm ----------
// Hölzerner Turm auf Pfählen (Stufe 1) bzw. Steinfuß + Feuerkorb + Wimpel (Stufe 2); darauf ein Bogenschütze.
// AKTIV = Schütze spannt, SCHUSS (0..1) = gerade abgeschossen (Aufblitzen an der Bogenspitze).
function bogenschuetze(x, y) {
  const aktiv = AKTIV, zug = aktiv ? 2.2 + (ANIM ? Math.sin(T / 300) * 0.3 : 0) : 0;
  // Beine/Körper
  C.fillStyle = "#2b1c10"; C.fillRect(x - 1.6, y - 2.2, 1.3, 2.3); C.fillRect(x + 0.3, y - 2.2, 1.3, 2.3);
  C.fillStyle = "#3f6aa0"; C.strokeStyle = LIN; C.lineWidth = 0.4;
  C.beginPath(); C.moveTo(x - 2, y - 2); C.lineTo(x - 1.5, y - 6.4); C.lineTo(x + 1.5, y - 6.4); C.lineTo(x + 2, y - 2); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = GOLD; C.fillRect(x - 1.8, y - 3.8, 3.6, 0.7);                     // Gürtel
  kreis(x, y - 8, 1.6, "#e8b98c");                                                // Kopf
  C.fillStyle = "#8a8f96"; C.beginPath(); C.arc(x, y - 8.3, 1.75, Math.PI, 0); C.closePath(); C.fill();   // Helm
  // Bogen (nach rechts gerichtet)
  const bx = x + 3.6, by = y - 5.4;
  C.strokeStyle = "#e8d9b0"; C.lineWidth = 0.4;
  C.beginPath(); C.moveTo(bx, by - 3.8); C.lineTo(bx - zug, by); C.lineTo(bx, by + 3.8); C.stroke();       // Sehne
  C.strokeStyle = "#6f4c2a"; C.lineWidth = 0.9;
  C.beginPath(); C.moveTo(bx, by - 3.8); C.quadraticCurveTo(bx + 2.6, by, bx, by + 3.8); C.stroke();
  C.strokeStyle = HAUTARM; C.lineWidth = 0.9;
  C.beginPath(); C.moveTo(x + 1.2, y - 5.6); C.lineTo(bx + 0.9, by); C.stroke();                         // Bogenarm
  if (aktiv) {
    C.strokeStyle = "#c9ced4"; C.lineWidth = 0.5;
    C.beginPath(); C.moveTo(bx - zug, by); C.lineTo(bx + 4.2, by); C.stroke();                            // Pfeil
    C.strokeStyle = HAUTARM; C.lineWidth = 0.8; C.beginPath(); C.moveTo(x, y - 5.8); C.lineTo(bx - zug, by); C.stroke();
  }
  if (SCHUSS > 0.02) {   // Mündungsblitz + Pfeilstreifen
    const a = 1 - SCHUSS * 0.5, r = 1.5 + (1 - SCHUSS) * 3.4, fx = bx + 4.4, fy = by;
    C.save(); C.globalAlpha = Math.min(1, SCHUSS * 1.3);
    C.strokeStyle = "#fff0b0"; C.lineWidth = 0.8;
    C.beginPath(); for (let i = 0; i < 6; i++) { const w = i * 1.047; C.moveTo(fx, fy); C.lineTo(fx + Math.cos(w) * r * 1.3, fy + Math.sin(w) * r * 1.3); } C.stroke();
    kreis(fx, fy, r * 0.5 * a + 0.6, "#ffe9a0");
    C.strokeStyle = "#e8e0c8"; C.lineWidth = 0.7; C.beginPath(); C.moveTo(fx + 1, fy); C.lineTo(fx + 8 + (1 - SCHUSS) * 6, fy + 1.6 + (1 - SCHUSS) * 2); C.stroke();
    C.restore();
  }
}
const HAUTARM = "#e8b98c";

function wachturm(s) {
  const w = s ? 4.4 : 3.6, zp = s ? 30 : 23, fuss = s ? 9 : 0;
  // Schatten
  schatten(s ? 6.5 : 5, s ? 6.5 : 5);
  // Steinfuß (Stufe 2)
  if (s) {
    box(-6, -6, 6, 6, 0, fuss, STEIN);
    sl([[-6, 6, 3, 6, 6, 3], [-6, 6, 6.3, 6, 6, 6.3], [6, -6, 3, 6, 6, 3], [6, -6, 6.3, 6, 6, 6.3]], "rgba(40,36,30,0.4)", 0.6);
    poly([[-1.4, 6, 0], [1.4, 6, 0], [1.4, 6, 4.4], [-1.4, 6, 4.4]], "#2b1c10", null);
  }
  // Pfähle (hintere zuerst) + Verstrebung
  const pf = (u, v) => [u, v, fuss - 0.5, u * 0.92, v * 0.92, zp - 1];
  sl([pf(-w, -w), pf(w, -w), pf(-w, w)], "rgba(28,18,10,0.65)", 2.6);
  sl([pf(-w, -w), pf(w, -w), pf(-w, w)], "#7a5230", 1.6);
  const zb = fuss + (zp - fuss) * 0.5;
  sl([[-w, w, fuss, w, w, zb], [w, w, fuss, -w, w, zb], [-w, w, zb, w, w, zp - 1], [w, w, zb, -w, w, zp - 1],
      [w, -w, fuss, w, w, zb], [w, w, fuss, w, -w, zb]], "#c79a5e", 0.9);
  sl([[-w, w, zb, w, w, zb], [w, w, zb, w, -w, zb]], "#c79a5e", 1);
  sl([pf(w, w)], "rgba(28,18,10,0.65)", 2.8);
  sl([pf(w, w)], "#9a6e3e", 1.8);
  // Leiter links vorn
  const lp = [];
  for (let z = fuss + 2; z < zp - 1; z += 3) lp.push([-w - 1, w + 0.8, z, -w + 1, w + 0.8, z]);
  sl([[-w - 1, w + 0.8, fuss, -w - 1, w + 0.8, zp], [-w + 1, w + 0.8, fuss, -w + 1, w + 0.8, zp]], "#8a6238", 0.9);
  sl(lp, "#8a6238", 0.7);
  // Plattform
  box(-w - 1, -w - 1, w + 1, w + 1, zp - 1.5, zp, HOLZ);
  // hintere Brüstung (niedrig)
  const rl = (z) => [[-w, -w, z, w, -w, z], [-w, -w, z, -w, w, z]];
  sl([[-w, -w, zp, -w, -w, zp + 3.4], [-w, w, zp, -w, w, zp + 3.4], [w, -w, zp, w, -w, zp + 3.4], ...rl(zp + 1.7), ...rl(zp + 3.4)], "#7a5230", 1);
  // Schütze
  const [ax, ay] = P(0, 0, zp);
  bogenschuetze(ax, ay);
  // vordere Brüstung: Bretterwand mit Zinnen
  const bw = (u0, v0, u1, v1) => poly([[u0, v0, zp], [u1, v1, zp], [u1, v1, zp + 3.4], [u0, v0, zp + 3.4]], s ? "#a5774a" : HOLZ.l);
  bw(-w, w, w, w);
  poly([[w, w, zp], [w, -w, zp], [w, -w, zp + 3.4], [w, w, zp + 3.4]], s ? "#7a5230" : HOLZ.r);
  sl([[-w + 2.2, w, zp, -w + 2.2, w, zp + 3.4], [w - 2.2, w, zp, w - 2.2, w, zp + 3.4], [w, w - 2.2, zp, w, w - 2.2, zp + 3.4], [w, -w + 2.2, zp, w, -w + 2.2, zp + 3.4]], "rgba(30,18,8,0.28)", 0.6);
  if (s) { // Rundschilde an der Brüstung
    rundschild(-w * 0.45, w, zp + 1.8, 1.4, "#3f6aa0", GOLD);
    rundschild(w * 0.45, w, zp + 1.8, 1.4, "#3f6aa0", GOLD);
  }
  // Dach auf Eckpfosten
  const zr = zp + (s ? 12.5 : 11.5), ap = zr + (s ? 8 : 7), D = dachTon(s ? { l: "#5a4636", r: "#3e3026" } : DACH_B), ov = w + 2.4;
  sl([[-w, -w, zp, -w, -w, zr], [w, -w, zp, w, -w, zr], [-w, w, zp, -w, w, zr], [w, w, zp, w, w, zr]], "rgba(28,18,10,0.6)", 2);
  sl([[-w, -w, zp, -w, -w, zr], [w, -w, zp, w, -w, zr], [-w, w, zp, -w, w, zr], [w, w, zp, w, w, zr]], "#9a6e3e", 1.2);
  poly([[-ov, ov, zr], [ov, ov, zr], [0, 0, ap]], D.l);
  poly([[ov, -ov, zr], [ov, ov, zr], [0, 0, ap]], D.r);
  sl([[-ov, ov, zr, 0, 0, ap], [ov, ov, zr, 0, 0, ap]], "rgba(20,10,4,0.22)", 0.6);
  sl([[-ov, ov, zr, ov, ov, zr], [ov, ov, zr, ov, -ov, zr]], "#a98150", 0.9);
  if (s) {
    // Feuerkorb an der linken Ecke (Pfosten + Schale + Flamme)
    const [kx, ky] = P(-w - 1.6, w + 1.6, zp - 1);
    C.strokeStyle = "#3a281a"; C.lineWidth = 1.2; C.beginPath(); C.moveTo(kx, ky); C.lineTo(kx, ky - 7); C.stroke();
    C.fillStyle = "#4a4640"; C.strokeStyle = LIN; C.lineWidth = 0.5;
    C.beginPath(); C.moveTo(kx - 2.6, ky - 9.5); C.lineTo(kx + 2.6, ky - 9.5); C.lineTo(kx + 1.4, ky - 6.6); C.lineTo(kx - 1.4, ky - 6.6); C.closePath(); C.fill(); C.stroke();
    const fl = ANIM ? 0.8 + 0.2 * Math.sin(T / 110) + 0.1 * Math.sin(T / 47) : 1;
    kreis(kx, ky - 11.5, 4.2 * fl, "rgba(255,170,60,0.22)");
    C.fillStyle = "#f08a2e"; C.beginPath(); C.moveTo(kx - 2, ky - 9.4); C.quadraticCurveTo(kx - 2.4, ky - 12, kx + (ANIM ? Math.sin(T / 130) * 0.6 : 0), ky - 9.6 - 4.2 * fl); C.quadraticCurveTo(kx + 2.6, ky - 12, kx + 2, ky - 9.4); C.closePath(); C.fill();
    C.fillStyle = "#ffd27a"; C.beginPath(); C.moveTo(kx - 1, ky - 9.4); C.quadraticCurveTo(kx - 1, ky - 11, kx, ky - 9.4 - 2.4 * fl); C.quadraticCurveTo(kx + 1.1, ky - 11, kx + 1, ky - 9.4); C.closePath(); C.fill();
    if (AKTIV) rauch(kx, ky - 13, 2, "120,116,110");
  }
  if (FAHNE) fahne(0, 0, ap, 10);
}

// ---------- Erz-Kette: Hilfen ----------
const BRONZE = { l: "#c98a42", r: "#9a6428", t: "#e2ac62" };
const EISEN = { l: "#8a929c", r: "#646b74", t: "#b4bcc6" };
// Ofenöffnung (Bildschirmkoordinaten): aktiv = glühend und flackernd, sonst dunkel mit kalter Asche
function glut(x, y, r) {
  if (AKTIV) {
    const fl = ANIM ? 0.75 + 0.25 * Math.sin(T / 110) : 1;
    kreis(x, y, r * 2.2, `rgba(255,140,40,${(0.26 * fl).toFixed(2)})`);
    kreis(x, y, r, "#ff8f2e"); kreis(x, y + r * 0.2, r * 0.55 * (0.85 + 0.15 * fl), "#ffe08a");
  } else { kreis(x, y, r, "#1a110b"); kreis(x, y + r * 0.35, r * 0.45, "rgba(120,70,40,0.7)"); }
}
// aufsteigende Funken (nur aktiv)
function funken(x, y, n) {
  if (!AKTIV || !ANIM) return;
  for (let i = 0; i < n; i++) {
    const ph = (T / 760 + i / n) % 1;
    kreis(x + Math.sin(i * 2.3 + ph * 5) * 2.6, y - ph * 11, 0.25 + 0.6 * (1 - ph), `rgba(255,${(210 - ph * 90) | 0},80,${(1 - ph).toFixed(2)})`);
  }
}
// Runder Ofen, Fuß bei (x, y): Mantel (links hell, rechts dunkel), Rand oben, Öffnung vorn
function ofen(x, y, r, h, hell, dunkel, rand) {
  C.strokeStyle = LIN; C.lineWidth = 0.7;
  C.fillStyle = hell;
  C.beginPath(); C.moveTo(x - r, y); C.lineTo(x - r * 0.7, y - h); C.lineTo(x + r * 0.7, y - h); C.lineTo(x + r, y); C.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = dunkel;
  C.beginPath(); C.moveTo(x + r * 0.2, y + r * 0.44); C.lineTo(x + r * 0.14, y - h); C.lineTo(x + r * 0.7, y - h); C.lineTo(x + r, y); C.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 0.44); C.closePath(); C.fill();
  C.fillStyle = rand; C.beginPath(); C.ellipse(x, y - h, r * 0.7, r * 0.28, 0, 0, 7); C.fill(); C.stroke();
  C.fillStyle = "#24160d"; C.beginPath(); C.ellipse(x, y - h + 0.1, r * 0.48, r * 0.17, 0, 0, 7); C.fill();
  if (AKTIV) { const fl = ANIM ? 0.7 + 0.3 * Math.sin(T / 150 + 1) : 1; C.fillStyle = `rgba(255,150,50,${(0.8 * fl).toFixed(2)})`; C.beginPath(); C.ellipse(x, y - h + 0.15, r * 0.36, r * 0.11, 0, 0, 7); C.fill(); }
  // Öffnung vorn (Bogen)
  const mx = x - r * 0.25, my = y - h * 0.18, mr = r * 0.36;
  C.fillStyle = "#24160d"; C.beginPath(); C.moveTo(mx - mr, my + mr * 0.6); C.lineTo(mx - mr, my); C.arc(mx, my, mr, Math.PI, 0); C.lineTo(mx + mr, my + mr * 0.6); C.closePath(); C.fill();
  glut(mx, my + mr * 0.15, mr * 0.7);
}
function erzHaufen(u, v, n) {
  const [x, y] = P(u, v, 0), f = ["#d98a4e", "#d3dde2", "#c47a40", "#e6eef2", "#b96f3c"];
  for (let i = 0; i < n; i++) { const w = i * 2.4; kreis(x + Math.cos(w) * (1 + i * 0.35), y - 0.8 - Math.sin(w) * 0.6 - (i > 3 ? 1.4 : 0), 1.35, f[i % f.length]); }
}
// Vorrats-Haufen vor der Schmelze (Kupfer-, Zinn-, Eisenerz) – die Schmelzer holen hier ihr Erz (bewohner.js SCHMELZE_STELLEN)
function vorratsHaufen(u, v, grund, punkt) {
  const [x, y] = P(u, v, 0);
  C.fillStyle = "rgba(0,0,0,0.18)"; C.beginPath(); C.ellipse(x, y + 0.6, 5.2, 2.2, 0, 0, 7); C.fill();
  const L = [[-3, 0, 1.6], [0, 0.4, 1.8], [3, 0, 1.6], [-1.5, -1.6, 1.6], [1.6, -1.5, 1.6], [0, -3, 1.5]];
  for (const [ox, oy, r] of L) {
    C.fillStyle = grund; C.strokeStyle = LIN; C.lineWidth = 0.5;
    C.beginPath(); C.arc(x + ox, y + oy - 0.6, r, 0, 7); C.fill(); C.stroke();
    C.fillStyle = punkt; C.beginPath(); C.arc(x + ox - r * 0.3, y + oy - 0.9 - r * 0.25, r * 0.38, 0, 7); C.fill();
  }
}
function barrenStapel(u, v, m) { barren(u, v, 0, m); barren(u + 0.2, v + 2.2, 0, m); barren(u + 0.3, v + 1.1, 0.9, m); }
function barren(u, v, z, m) { box(u - 1.6, v - 0.7, u + 1.6, v + 0.7, z, z + 0.9, m, "rgba(40,24,10,0.55)"); }

// ---------- Schmelze ----------
// Stufe 1: Lehmofen unter einem Holzschuppen, Erzhaufen, ein paar Bronzebarren.
// Stufe 2: großer Steinofen mit hohem Schornstein, Blasebalg, zweiter (dunkler) Eisenofen, Bronze- UND Eisenbarren.
// Aktiv (Erz im Ofen, Arbeiter da): Glut, Funken, Rauch.
function schmelze(s) {
  schatten(s ? 11 : 9, s ? 8 : 7);
  if (s === 0) {
    // Pultdach-Schuppen hinter dem Ofen
    sl([[-9, -7, 0, -9, -7, 9], [2, -7, 0, 2, -7, 9], [-9, -1, 0, -9, -1, 7], [2, -1, 0, 2, -1, 7]], "#6f4c2a", 1.2);
    poly([[-10, -8, 9.6], [3, -8, 9.6], [3, 0, 7], [-10, 0, 7]], dachTon(DACH_B).l);
    sl([[-10, -4, 8.3, 3, -4, 8.3]], "rgba(20,10,4,0.25)", 0.6);
    const [x, y] = P(1, 1.5, 0);
    ofen(x, y, 6.2, 12, "#b56c40", "#8c4f2c", "#9a5a34");
    funken(x, y - 13, 3);
    if (AKTIV) rauch(x, y - 13, 3, "120,112,104");
    vorratsHaufen(0, 14, "#b0643a", "#f2a868");   // Kupfererz
    vorratsHaufen(9, 13, "#8f9296", "#e6eef2");   // Zinnerz
    barrenStapel(13.5, 0.5, BRONZE);
    return;
  }
  // Stufe 2: Steinplattform, hoher Schornstein hinten
  box(-11, -8, 10, 7, 0, 1.2, STEIN);
  box(-3, -7.5, 1.5, -3, 1.2, 30, STEIN);
  sl([[-3, -3, 6, 1.5, -3, 6], [-3, -3, 12, 1.5, -3, 12], [-3, -3, 18, 1.5, -3, 18], [-3, -3, 24, 1.5, -3, 24]], "rgba(40,30,20,0.35)", 0.6);
  box(-3.6, -8.1, 2.1, -2.4, 29, 30.6, { l: "#8d897f", r: "#6c685f", t: "#4a3626" });
  const [sx, sy] = P(-0.75, -5.25, 30.6);
  if (AKTIV) rauch(sx, sy, 4, "96,90,84");
  // Hauptofen (Stein, Bronze-Bänder)
  const [x, y] = P(2, 1, 1.2);
  ofen(x, y, 7.4, 15, "#aaa59a", "#7f7a71", "#8f8a80");
  C.strokeStyle = "#b07a3a"; C.lineWidth = 1.1;
  C.beginPath(); C.ellipse(x, y - 6, 6.5, 2.6, 0, 0.15, Math.PI - 0.15); C.stroke();
  C.beginPath(); C.ellipse(x, y - 11.5, 5.7, 2.3, 0, 0.15, Math.PI - 0.15); C.stroke();
  funken(x, y - 16, 4);
  // Blasebalg rechts am Ofen (Leder auf Holz), pumpt, wenn aktiv
  const bb = AKTIV && ANIM ? Math.sin(T / 260) * 0.8 : 0;
  poly([[7, 2, 1.2], [11, 2, 1.2], [11, 5, 2.4 + bb], [7, 5, 2.4 - bb * 0.3]], "#7a5230");
  poly([[7, 2, 1.2], [7, 5, 2.4 - bb * 0.3], [7, 5, 3.6 + bb * 0.5]], "#5e3d22");
  sl([[11, 3.5, 2, 13, 3.5, 4]], "#6f4c2a", 1);
  // Eisenofen links vorn (dunkler, kleiner)
  const [ex, ey] = P(-7, 4, 1.2);
  ofen(ex, ey, 4.4, 9, "#6f6a62", "#545049", "#5d5952");
  funken(ex, ey - 9.5, 2);
  if (AKTIV) rauch(ex, ey - 9.5, 2, "110,104,98");
  vorratsHaufen(0, 14, "#b0643a", "#f2a868");    // Kupfererz
  vorratsHaufen(9, 13, "#8f9296", "#e6eef2");    // Zinnerz
  vorratsHaufen(-6, 10, "#5e4a40", "#a8604a");  // Eisenerz (neben dem Eisenofen)
  // Barren: Bronze und Eisen gestapelt
  barrenStapel(13.5, 0.5, BRONZE); barrenStapel(11, 6, EISEN);
  if (FAHNE) fahneXY(-11, -3, 13);
}

// ---------- Schmiede ----------
function amboss(x, y) {
  C.fillStyle = "#6a4a2c"; C.strokeStyle = LIN; C.lineWidth = 0.6;   // Klotz
  C.beginPath(); C.ellipse(x, y, 2.6, 1.2, 0, 0, 7); C.fill(); C.stroke();
  C.fillRect(x - 2.6, y - 2.6, 5.2, 2.6); C.strokeRect(x - 2.6, y - 2.6, 5.2, 2.6);
  C.fillStyle = "#8a6238"; C.beginPath(); C.ellipse(x, y - 2.6, 2.6, 1.2, 0, 0, 7); C.fill(); C.stroke();
  C.fillStyle = "#3d3f45";   // Amboss: Fuß, Körper, Horn
  C.beginPath(); C.moveTo(x - 1.4, y - 2.8); C.lineTo(x + 1.4, y - 2.8); C.lineTo(x + 0.8, y - 4.4); C.lineTo(x - 0.8, y - 4.4); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = "#56595f";
  C.beginPath(); C.moveTo(x - 2.6, y - 4.4); C.lineTo(x + 2.2, y - 4.4); C.quadraticCurveTo(x + 4.4, y - 4.6, x + 4.6, y - 5.6); C.lineTo(x - 2.6, y - 5.8); C.closePath(); C.fill(); C.stroke();
  C.strokeStyle = "rgba(220,226,232,0.8)"; C.lineWidth = 0.5; C.beginPath(); C.moveTo(x - 2.4, y - 5.7); C.lineTo(x + 3.8, y - 5.55); C.stroke();
  // Hammerschlag: kurzer Funkenregen
  if (AKTIV && ANIM) {
    const ph = (T / 560) % 1;
    if (ph < 0.28) {
      const q = ph / 0.28;
      for (let i = 0; i < 6; i++) { const w = -Math.PI * (0.15 + i * 0.14); kreis(x + 0.4 + Math.cos(w) * (1 + q * 5), y - 6 + Math.sin(w) * (1 + q * 4) + q * q * 3, 0.5 * (1 - q) + 0.15, `rgba(255,${(220 - q * 80) | 0},90,${(1 - q).toFixed(2)})`); }
      kreis(x + 0.4, y - 6, 2.2 * (1 - q), `rgba(255,240,180,${(0.6 * (1 - q)).toFixed(2)})`);
    }
  }
}
// Esse: gemauerter Herd mit Kohlen (glüht, wenn aktiv)
function esse(u0, v0, u1, v1, h) {
  box(u0, v0, u1, v1, 0, h, STEIN);
  poly([[u0 + 0.5, v0 + 0.5, h + 0.05], [u1 - 0.5, v0 + 0.5, h + 0.05], [u1 - 0.5, v1 - 0.5, h + 0.05], [u0 + 0.5, v1 - 0.5, h + 0.05]], "#2a1a10", null);
  const [x, y] = P((u0 + u1) / 2, (v0 + v1) / 2, h);
  if (AKTIV) {
    const fl = ANIM ? 0.7 + 0.3 * Math.sin(T / 120) : 1;
    kreis(x, y, 4.2, `rgba(255,140,40,${(0.28 * fl).toFixed(2)})`);
    kreis(x - 1, y, 1.2, "#ff8f2e"); kreis(x + 1.2, y + 0.4, 1.0, "#ffb44a"); kreis(x, y - 0.3, 0.8 * fl, "#ffe08a");
  } else { kreis(x - 1, y, 1, "#4a2a18"); kreis(x + 1.1, y + 0.3, 0.8, "#3a2214"); }
  return [x, y];
}
// Waffenständer mit zwei Äxten und einem Schwert (Farben = Material)
function waffenstaender(u, v, m) {
  sl([[u, v - 2, 0, u, v - 2, 7], [u, v + 2, 0, u, v + 2, 7], [u, v - 2.6, 6.2, u, v + 2.6, 6.2]], "#6f4c2a", 1.1);
  for (const [dv, art] of [[-1.3, "axt"], [0, "schwert"], [1.3, "axt"]]) {
    const [x0, y0] = P(u + 0.4, v + dv, 6.4), [x1, y1] = P(u + 0.4, v + dv, 0.6);
    C.strokeStyle = art === "axt" ? "#8a5e34" : m.t; C.lineWidth = art === "axt" ? 0.9 : 1.1;
    C.beginPath(); C.moveTo(x0, y0); C.lineTo(x1, y1); C.stroke();
    if (art === "axt") { C.fillStyle = m.l; C.strokeStyle = LIN; C.lineWidth = 0.4; C.beginPath(); C.moveTo(x0, y0 + 0.4); C.lineTo(x0 + 2.4, y0 - 0.4); C.lineTo(x0 + 2.4, y0 + 2.4); C.lineTo(x0, y0 + 1.8); C.closePath(); C.fill(); C.stroke(); }
    else { C.strokeStyle = GOLD; C.lineWidth = 0.8; C.beginPath(); C.moveTo(x0 - 1.2, y0 + 1.4); C.lineTo(x0 + 1.2, y0 + 1.4); C.stroke(); }
  }
}
// Stufe 1: kleine offene Schmiede (Holz, Esse mit Lehmschornstein, Amboss auf dem Klotz).
// Stufe 2: Steinsockel, größere Halle, gemauerter Schornstein, Waffenständer mit Bronze- und Eisenwaffen, Rundschild.
// Aktiv (Auftrag läuft, Schmied da): Kohlen glühen, Hammer-Funken am Amboss, Rauch.
function schmiede(s) {
  const a = [6.5, 8.5][s], b = [4.8, 5.8][s], sh = [0, 2][s], wh = [5, 6][s], rh = [4.2, 5.4][s];
  schatten(a + 4, b + 3);
  C.save(); C.translate(-3, -3);
  const h = halle({ a, b, sh, wh, rh, ov: 1.4, dach: s ? { l: "#5e5650", r: "#443e3a" } : DACH_B, tu: a * 0.25, tw: 1.8, th: 4.4, fenster: -a * 0.5, first: s ? GOLD : "#a98150", tuerRahmen: s ? "#3a281a" : null });
  const u = -a * 0.45, z0 = h.rz(u) - 2;
  box(u - 1.4, -2.8, u + 1.4, -0.2, z0 - 1, z0 + 5 + s * 3, s ? STEIN : { l: "#9a6a44", r: "#7a5032", t: "#8a5a3a" });
  const [kx, ky] = P(u, -1.5, z0 + 5.2 + s * 3);
  if (AKTIV) rauch(kx, ky, 3, "104,98,92");
  if (s) rundschild(a * 0.75, b, sh + wh * 0.55, 1.7, "#3f6aa0", GOLD);
  if (FAHNE) fahne(a * 0.55, 0, h.rz(a * 0.55), 10);
  C.restore();
  const [ex, ey] = esse(-11, 3, -7, 7, 3);
  funken(ex, ey - 1, 3);
  const [ax, ay] = P(5, 8, 0);
  amboss(ax, ay);
  if (s) waffenstaender(10, 1, EISEN);
  else { const [bx, by] = P(9.5, 2.5, 0); C.fillStyle = "#7a5230"; C.strokeStyle = LIN; C.lineWidth = 0.5; C.beginPath(); C.ellipse(bx, by - 3, 2.2, 1, 0, 0, 7); C.fill(); C.stroke(); C.fillRect(bx - 2.2, by - 3, 4.4, 3); C.strokeRect(bx - 2.2, by - 3, 4.4, 3); C.fillStyle = "#3d6e8a"; C.beginPath(); C.ellipse(bx, by - 3, 1.7, 0.7, 0, 0, 7); C.fill(); }   // Löschfass
}

// ---------- Bauten der Frostwesen ----------
// Zeichnen direkt in Bildschirmkoordinaten um die Platzmitte (Raute: halbe Breite 16, halbe Höhe 8).
function flaeche(pts, fill, lin = LIN) {
  C.beginPath(); pts.forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y))); C.closePath();
  C.fillStyle = fill; C.fill(); if (lin) { C.strokeStyle = lin; C.lineWidth = 0.6; C.stroke(); }
}
// Unregelmäßiger Bodenfleck, der die (eckige) Bauplatz-Kachel überdeckt: weicher Außenrand + Kern + Tupfen.
// Form fest je Typ (Saat), damit nichts flackert.
function fleck(saat, rx, ry, innen, rand, tupfen) {
  const pkt = (sk, phase) => {
    const out = [];
    for (let i = 0; i < 14; i++) {
      const w = (i / 14) * Math.PI * 2, r = 1 + 0.13 * Math.sin(i * 2.3 + saat + phase) + 0.08 * Math.sin(i * 5.1 + saat * 1.7);
      out.push([Math.cos(w) * rx * sk * r, 1.5 + Math.sin(w) * ry * sk * r]);
    }
    return out;
  };
  const glatt = (pts) => {   // weiche Kurve durch die Punkte
    C.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (i === 0) C.moveTo(mx, my); else C.quadraticCurveTo(a[0], a[1], mx, my);
    }
    const a = pts[0], b = pts[1]; C.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    C.closePath();
  };
  glatt(pkt(1.22, 0.9)); C.fillStyle = rand; C.fill();
  glatt(pkt(1, 0)); C.fillStyle = innen; C.fill();
  for (let i = 0; i < tupfen.length; i++) {
    const w = saat * 2.1 + i * 2.39, r = 0.35 + ((i * 37) % 10) / 18;
    C.fillStyle = tupfen[i]; C.beginPath(); C.ellipse(Math.cos(w) * rx * r, 1.5 + Math.sin(w) * ry * r, 1.6 + (i % 3) * 0.6, 0.8 + (i % 2) * 0.3, 0, 0, 7); C.fill();
  }
}
const schneeFleck = (saat, rx = 21, ry = 11) => BODEN && fleck(saat, rx, ry, "rgba(232,241,247,0.94)", "rgba(222,236,245,0.42)",
  ["rgba(255,255,255,0.9)", "rgba(190,214,230,0.7)", "rgba(255,255,255,0.8)", "rgba(176,204,224,0.6)", "rgba(255,255,255,0.85)"]);
// Schneefleck eines Frost-Lagers allein (Boden-Ebene der Karte: vor allen Figuren gezeichnet, damit sie darüber laufen)
const LAGER_FLECK = { eishoehle: [1.3, 22, 11.5], eishuette: [4.1, 21, 11], eiszacke: [7.7, 21, 11], felshoehle: [2.6, 31, 16.5] };
export function zeichneLagerBoden(ctx, typ, cx, cy) {
  const f = LAGER_FLECK[typ]; if (!f) return false;
  ctx.save(); ctx.translate(cx, cy); C = ctx; BODEN = true;
  try { schneeFleck(f[0], f[1], f[2]); } finally { ctx.restore(); C = null; }
  return true;
}

function bodenSchatten(rx, ry) { C.fillStyle = "rgba(0,0,0,0.16)"; C.beginPath(); C.ellipse(0, 1.5, rx, ry, 0, 0, 7); C.fill(); }
// Eiskristall: Prisma mit heller linker und dunkler rechter Fläche
function kristall(x, y, h, w, neig, hell = "#dff5ff", dunkel = "#86c4e4") {
  const tx = x + neig, ty = y - h;
  flaeche([[x - w, y], [tx, ty], [x, y + w * 0.45]], hell, "rgba(40,90,130,0.55)");
  flaeche([[x, y + w * 0.45], [tx, ty], [x + w, y]], dunkel, "rgba(40,90,130,0.55)");
  C.strokeStyle = "rgba(255,255,255,0.75)"; C.lineWidth = 0.5;
  C.beginPath(); C.moveTo(x - w * 0.45, y - h * 0.1); C.lineTo(tx - w * 0.15, ty + h * 0.25); C.stroke();
}
function eiszapfen(x0, x1, y, n, lang) {
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n, l = lang * (0.6 + ((i * 7) % 5) / 10);
    flaeche([[x - 0.9, y], [x + 0.9, y], [x, y + l]], "#e4f6ff", "rgba(60,110,150,0.45)");
  }
}
function kaelteHauch(x, y, n) { rauch(x, y, n, "226,242,255"); }
// Glühende Augen im Dunkeln: blinzeln ab und zu
function augen(x, y, farbe, abstand = 2.2) {
  const ph = ANIM ? (T / 3100 + x * 0.07) % 1 : 0.5;
  if (ph > 0.93) return;   // Lidschlag
  C.fillStyle = farbe; C.shadowColor = farbe; C.shadowBlur = 3;
  C.beginPath(); C.ellipse(x - abstand / 2, y, 0.75, 0.5, 0, 0, 7); C.ellipse(x + abstand / 2, y, 0.75, 0.5, 0, 0, 7); C.fill();
  C.shadowBlur = 0;
}

// Eishöhle: verschneiter Felsbuckel mit dunklem Schlund, aus dem kalter Hauch und blaues Glühen kommt
function eishoehle() {
  schneeFleck(1.3, 22, 11.5);
  bodenSchatten(17, 7.5);
  const fels = [[-16, 4], [-15, -3], [-11, -10], [-6, -16], [0, -20], [6, -17], [11, -11], [15, -4], [16, 3], [10, 7.5], [-9, 7.5]];
  flaeche(fels, "#7d8a97");
  flaeche([[-16, 4], [-15, -3], [-11, -10], [-6, -16], [0, -20], [-1, -6], [-5, 7.5], [-9, 7.5]], "#9fb0bf", null);   // Lichtseite
  flaeche([[6, -17], [11, -11], [15, -4], [16, 3], [10, 7.5], [5, 4], [4, -8]], "#5f6c79", null);                     // Schattenseite
  // Schneekappe
  flaeche([[-12, -9], [-7, -15.5], [0, -20], [6, -17], [10.5, -11.5], [7, -10.5], [4, -12.5], [0.5, -11], [-3, -12.5], [-6.5, -9.5], [-9.5, -10.5]], "#eef6fc", "rgba(90,120,150,0.5)");
  // Schlund
  const mx = -2.5, my = 7;
  C.fillStyle = "#151d28";
  C.beginPath(); C.moveTo(mx - 7.5, my); C.quadraticCurveTo(mx - 7, my - 13, mx + 0.5, my - 13.5); C.quadraticCurveTo(mx + 7.5, my - 12.5, mx + 7.5, my); C.closePath(); C.fill();
  C.strokeStyle = "rgba(200,230,250,0.85)"; C.lineWidth = 1.4; C.stroke();
  const puls = ANIM ? 0.5 + 0.5 * Math.sin(T / 700) : 0.6;
  C.fillStyle = `rgba(110,200,255,${(0.18 + 0.22 * puls).toFixed(2)})`;
  C.beginPath(); C.ellipse(mx, my - 3, 5.2, 3.6, 0, 0, 7); C.fill();
  augen(mx - 1.2, my - 6.5, "#8ff0ff"); augen(mx + 2.6, my - 4.2, "#8ff0ff", 1.8);
  eiszapfen(mx - 6, mx + 6.5, my - 12.6, 6, 3.2);
  // Eiskristalle am Hang
  kristall(-12.5, 4.5, 8, 2.2, -1.5); kristall(11.5, 4, 10, 2.6, 1.2); kristall(13.5, 6, 5.5, 1.7, 0.6);
  kristall(7.5, -12, 6, 1.6, 0.8);
  // Schnee am Fuß
  flaeche([[-11, 7.5], [-6, 6], [-3, 8.5], [3, 8.5], [6, 6.5], [10, 7.5], [4, 10], [-5, 10]], "#e8f2f8", null);
  kaelteHauch(mx + 1, my - 6, 3);
}

// Eishütte: grob aus Eis- und Schneeblöcken geschichtete, leicht schiefe Behausung der Frostwesen –
// unregelmäßige Blöcke, Schneekappe, dunkler Eingang mit grob gehauenem Rahmen, Fellvorhang und Eiszapfen
function eishuette() {
  schneeFleck(4.1);
  bodenSchatten(13, 6);
  // Umriss der Hütte (leicht schief, handgemacht)
  const umriss = [[-12.5, 5.5], [-12, -0.5], [-9.5, -6], [-4.5, -9.2], [1.5, -10], [7, -8.2], [11, -3.5], [12.5, 1.5], [12, 5.5], [5, 7], [-5, 7]];
  flaeche(umriss, "#a9bccb");
  C.save();
  C.beginPath(); umriss.forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y))); C.closePath(); C.clip();
  // Blockreihen: feste, unregelmäßige Breiten je Reihe (keine Zufallszahlen, nichts flackert)
  const reihen = [
    [-10.5, [5, 4.2, 5.6, 4.6, 5.2], 3.4],
    [-6.8, [4.4, 5.4, 4.2, 5.8, 4.6], 3.6],
    [-3.4, [5.6, 4.2, 5, 5.2, 4.4], 3.3],
    [0.2, [4.2, 5.6, 4.6, 5.4, 4.8], 3.6],
    [3.9, [5.2, 4.4, 5.8, 4.4, 5.2], 3.8],
  ];
  const farben = ["#d2e1ec", "#bccfdd", "#a9bccb", "#93a8ba", "#7f95a9"];
  reihen.forEach(([y0, bs, h], r) => {
    let x = -14 + (r % 2) * 1.6 - r * 0.3;
    bs.forEach((w, k) => {
      const ya = y0 + ((k * 3 + r) % 3) * 0.35 - 0.3, yb = ya + h + (((k + r) % 2) ? 0.4 : -0.2);
      const t = (x + w / 2 + 12) / 24;   // 0 = links (Licht), 1 = rechts (Schatten)
      const fi = Math.max(0, Math.min(4, Math.floor(t * 4.2 + ((k + r) % 3) * 0.35 - 0.2)));
      flaeche([[x, ya + 0.3], [x + w * 0.5, ya - 0.2], [x + w, ya + 0.15], [x + w + 0.3, yb - 0.2], [x + w * 0.55, yb + 0.25], [x - 0.2, yb]], farben[fi]);
      // helle Kante oben links = Licht von links oben
      C.strokeStyle = "rgba(255,255,255,0.45)"; C.lineWidth = 0.5;
      C.beginPath(); C.moveTo(x + 0.4, ya + 0.9); C.lineTo(x + w * 0.5, ya + 0.3); C.stroke();
      x += w;
    });
  });
  C.restore();
  // Umriss kräftig wie bei den anderen Gebäuden
  C.beginPath(); umriss.forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y))); C.closePath();
  C.strokeStyle = LIN; C.lineWidth = 0.9; C.stroke();
  // Schneekappe mit Tropfkante
  flaeche([[-11, -2.5], [-9.8, -6.2], [-4.6, -9.4], [1.5, -10.3], [7, -8.5], [10.5, -4.6], [9.5, -2.4], [7.4, -4], [5.6, -2.6], [3.2, -4.6], [0.6, -3], [-2, -5], [-4.8, -3.2], [-7.2, -5], [-9, -2.8]], "#f1f8fc");
  flaeche([[1.5, -10.3], [7, -8.5], [10.5, -4.6], [9.5, -2.4], [7.4, -4], [5.6, -2.6], [3.2, -4.6], [2, -6]], "#d5e6f1", null);   // Schattenseite der Kappe
  // Rauchloch / Eisblock als Dachspitze
  flaeche([[-1.5, -9.8], [-0.5, -12.4], [2.2, -12.8], [3.4, -10.2]], "#cfe0ec");
  flaeche([[-0.5, -12.4], [2.2, -12.8], [2.6, -11.8], [-0.2, -11.4]], "#f1f8fc", null);
  // Eingang vorn links: dunkle Öffnung, grober Rahmen aus Stein/Eis mit Knochenbalken
  const tx = -4.5, ty = 7;
  flaeche([[tx - 5.4, ty + 1], [tx - 5.6, ty - 4.2], [tx - 3.4, ty - 7.4], [tx + 2.6, ty - 7.8], [tx + 5.2, ty - 4.4], [tx + 5.6, ty + 1]], "#8a9fb0");
  C.fillStyle = "#171d27";
  C.beginPath(); C.moveTo(tx - 3.2, ty + 1); C.lineTo(tx - 3.4, ty - 3.4); C.lineTo(tx - 1.6, ty - 5.8); C.lineTo(tx + 1.8, ty - 5.6); C.lineTo(tx + 3.4, ty - 3.2); C.lineTo(tx + 3.2, ty + 1); C.closePath(); C.fill();
  // Fellvorhang, links zur Seite geschlagen
  flaeche([[tx - 3.4, ty - 3.4], [tx - 1.6, ty - 5.8], [tx - 0.2, ty - 5.5], [tx - 1.2, ty - 1.2], [tx - 2.2, ty + 0.8], [tx - 3.2, ty + 1]], "#7a6048");
  C.strokeStyle = "rgba(40,28,20,0.6)"; C.lineWidth = 0.4; C.beginPath(); C.moveTo(tx - 2.4, ty - 3.6); C.lineTo(tx - 2.2, ty - 0.2); C.moveTo(tx - 1.4, ty - 4.8); C.lineTo(tx - 1.1, ty - 1.6); C.stroke();
  augen(tx + 1.3, ty - 2.2, "#8ff0ff", 1.5);
  // Knochenbalken über dem Eingang
  C.strokeStyle = "#e9e1cc"; C.lineWidth = 1.1; C.beginPath(); C.moveTo(tx - 4.8, ty - 6.3); C.lineTo(tx + 4.2, ty - 6.8); C.stroke();
  kreis(tx - 5, ty - 6.3, 0.8, "#e9e1cc"); kreis(tx + 4.4, ty - 6.8, 0.8, "#e9e1cc");
  // Schnee auf dem Rahmen + Eiszapfen
  flaeche([[tx - 5.8, ty - 4.4], [tx - 3.4, ty - 7.8], [tx + 2.8, ty - 8.2], [tx + 5.8, ty - 4.6], [tx + 3.6, ty - 6.2], [tx - 0.5, ty - 6.8], [tx - 3.6, ty - 6]], "#f1f8fc", null);
  eiszapfen(tx - 3.2, tx + 3.4, ty - 6.7, 4, 2.2);
  // Schnee am Fuß und ein paar Eiskristalle
  flaeche([[-12, 5.5], [-7, 4.6], [-2, 7.6], [4, 7.4], [8, 5], [12.5, 5.2], [7, 8.2], [-6, 8.4]], "#e8f2f8", null);
  kristall(9.5, 2, 6, 1.6, 0.8); kristall(-12.5, 6, 4.5, 1.4, -0.6);
}

// Eisformation: gedrungener, leicht schiefer Gletscherkristall (Licht von links oben, gedämpftes Eisblau),
// Spitze wahlweise abgebrochen (br > 0 = Tiefe des Bruchs)
function eisKristall(x, y, h, w, neig, br = 0, fa = ["#d3e3ee", "#a9c3d6", "#e6f1f8"]) {
  const tx = x + neig, ty = y - h, mx = x + w * 0.15, my = y + w * 0.42;
  const tl = br ? [tx - w * 0.45, ty + br * 0.5] : [tx, ty], pk = [tx + (br ? w * 0.05 : 0), ty], tr = br ? [tx + w * 0.55, ty + br] : [tx, ty];
  flaeche([[x - w, y], tl, pk, [mx, my]], fa[0], LIN);
  flaeche([[mx, my], pk, tr, [x + w, y]], fa[1], LIN);
  if (br) flaeche([tl, pk, tr, [tx + w * 0.1, ty + br * 0.9]], fa[2], null);   // Bruchfläche, weiches Licht
  C.strokeStyle = "rgba(255,255,255,0.38)"; C.lineWidth = 0.5;
  C.beginPath(); C.moveTo(x - w * 0.55, y - h * 0.12); C.lineTo(tl[0] - w * 0.05, tl[1] + h * 0.3); C.stroke();
}

// Eiszacke: Eisformation, die aus dem verschneiten Boden wächst – mehrere schräge Kristalle,
// Fuß in Schneewehen, vereiste Felsbrocken, ein dezenter kalter Schimmer
function eiszacke() {
  schneeFleck(7.7);
  bodenSchatten(13, 5.5);
  const puls = ANIM ? 0.5 + 0.5 * Math.sin(T / 1100) : 0.5;
  C.fillStyle = `rgba(170,215,240,${(0.10 + 0.07 * puls).toFixed(2)})`;
  C.beginPath(); C.ellipse(0, 3.5, 12, 4.6, 0, 0, 7); C.fill();
  // vereiste Felsbrocken hinten
  for (const [x, y, r] of [[-13, 4, 3.6], [13, 3.5, 3.2]]) {
    flaeche([[x - r * 1.3, y + r * 0.5], [x - r, y - r * 0.5], [x - r * 0.2, y - r], [x + r * 0.8, y - r * 0.6], [x + r * 1.3, y + r * 0.5], [x, y + r * 0.9]], "#76838f");
    flaeche([[x - r * 1.2, y + r * 0.2], [x - r, y - r * 0.5], [x - r * 0.2, y - r], [x + r * 0.5, y - r * 0.7], [x - r * 0.1, y - r * 0.2]], "#c4d0da", null);
    flaeche([[x - r * 0.9, y - r * 0.55], [x - r * 0.1, y - r * 1.05], [x + r * 0.8, y - r * 0.65], [x + r * 0.2, y - r * 0.35]], "#eef5f9", null);
  }
  // Kristalle von hinten nach vorn
  eisKristall(-4.5, 1, 10, 3.6, -3.4, 3);
  eisKristall(6, 0.5, 8.5, 3.4, 3.2, 0);
  eisKristall(0.5, 2.5, 13, 4.8, -1.6, 4.5);
  eisKristall(-8, 4.5, 6, 3, -3, 2.2, ["#cfdee9", "#9fb9cc", "#e2eef6"]);
  eisKristall(9.5, 4.5, 5, 2.8, 2.6, 0, ["#cfdee9", "#9fb9cc", "#e2eef6"]);
  eisKristall(4, 5.5, 5.5, 2.8, -0.8, 1.6);
  // Schneewehen am Fuß
  flaeche([[-13, 5.5], [-9, 3.6], [-5, 5.2], [-1, 6.6], [3, 6.4], [7, 4.2], [11.5, 3.8], [13, 6], [7, 8.4], [-3, 9], [-10, 8]], "#eaf3f8", null);
  flaeche([[-8, 6.4], [-3, 5.8], [1, 7.4], [-4, 8.6]], "#f6fafc", null);
  flaeche([[3, 7.6], [8, 5.8], [11, 6.4], [6, 8.8]], "#dbe8f0", null);
  kristall(-12, 6, 3.5, 1.2, -0.5, "#d3e3ee", "#a9c3d6");
  kaelteHauch(0, -2, 2);
  if (ANIM) {   // sehr dezentes Funkeln
    const ph = (T / 1700) % 1, x = -2 + Math.sin(T / 2100) * 4;
    C.fillStyle = `rgba(255,255,255,${(0.6 * (1 - ph)).toFixed(2)})`; C.beginPath(); C.arc(x, -8 - ph * 4, 0.7, 0, 7); C.fill();
  }
}

// Felshöhle des Höhlenwichts: moosiger, dunkler Felsen mit Höhleneingang, Knochen davor, gelbe Augen
function felshoehle() {
  schneeFleck(2.6, 31, 16.5);   // das Lager-Gebiet ist verschneit (Prägung „frost“) – der Fleck deckt auch Grasreste ab
  bodenSchatten(16, 7);
  flaeche([[-15, 5], [-14, -4], [-9, -12], [-2, -17], [5, -15], [11, -9], [15, -2], [15, 5], [9, 8], [-8, 8]], "#6f675e");
  flaeche([[-15, 5], [-14, -4], [-9, -12], [-2, -17], [-2, -4], [-6, 8], [-8, 8]], "#8c8378", null);
  flaeche([[5, -15], [11, -9], [15, -2], [15, 5], [9, 8], [5, 3], [4, -7]], "#544d46", null);
  // Moos und Schneereste oben
  flaeche([[-10, -11], [-5, -14.5], [-2, -17], [3, -15.5], [0, -12.5], [-4, -12], [-7, -9.5]], "#6f8a4a", null);
  flaeche([[3, -15.3], [6, -14.5], [9.5, -10.5], [7, -10], [5, -12]], "#e9f1f6", null);
  // Eingang
  const mx = -1.5, my = 7.5;
  C.fillStyle = "#16120f";
  C.beginPath(); C.moveTo(mx - 6.5, my); C.quadraticCurveTo(mx - 6.5, my - 11.5, mx + 0.5, my - 12); C.quadraticCurveTo(mx + 7, my - 11, mx + 6.5, my); C.closePath(); C.fill();
  C.strokeStyle = "rgba(40,30,22,0.9)"; C.lineWidth = 1.1; C.stroke();
  augen(mx + 0.5, my - 5.5, "#ffd34a", 2.4);
  // Knochen und Schädel vor dem Eingang
  C.strokeStyle = "#e9e1cc"; C.lineWidth = 1.1;
  C.beginPath(); C.moveTo(mx - 9, my + 1); C.lineTo(mx - 5, my + 2.5); C.moveTo(mx + 6, my + 2.2); C.lineTo(mx + 9.5, my + 0.6); C.stroke();
  kreis(mx + 9.8, my + 0.4, 0.8, "#e9e1cc"); kreis(mx - 9.3, my + 1, 0.8, "#e9e1cc");
  kreis(mx - 6.5, my - 0.6, 1.6, "#ebe4d2"); kreis(mx - 7, my - 0.9, 0.4, "#2a2018"); kreis(mx - 6, my - 0.9, 0.4, "#2a2018");
  kristall(11, 6, 6, 1.7, 1);
}

// ---------- unbekannter Typ ----------
function huette() {
  schatten(5.5, 4.5);
  halle({ a: 5.5, b: 4.5, wh: 5, rh: 4.5, ov: 1.2, tu: 0, tw: 1.5, th: 4 });
}

// ---------- Köhlerei ----------
// Kohlenmeiler: runder Holzhaufen, mit Erde und Grassoden abgedeckt, qualmt aus dem Schlot oben. Fuß bei (x, y).
function meiler(x, y, r, h, s) {
  const koerper = () => { C.beginPath(); C.moveTo(x - r, y); C.bezierCurveTo(x - r * 1.02, y - h * 1.3, x + r * 1.02, y - h * 1.3, x + r, y); C.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI); C.closePath(); };
  koerper(); C.fillStyle = "#6c5036"; C.fill();
  C.save(); koerper(); C.clip();
  // Grassoden-Flecken und Erdstreifen
  const fl = [[-0.5, -0.38, 0.24, 0.1], [0.45, -0.3, 0.2, 0.09], [-0.2, -0.7, 0.2, 0.08], [0.1, -0.12, 0.18, 0.07]];
  for (const [fx, fy, rx, ry] of fl) {
    C.fillStyle = "#566f36"; C.beginPath(); C.ellipse(x + fx * r, y + fy * h * 1.1, rx * r, ry * h * 1.1, 0, 0, 7); C.fill();
    C.fillStyle = "#6f8c46"; C.beginPath(); C.ellipse(x + fx * r - rx * r * 0.2, y + fy * h * 1.1 - ry * h * 0.35, rx * r * 0.6, ry * h * 0.4, 0, 0, 7); C.fill();
  }
  C.strokeStyle = "rgba(30,18,8,0.35)"; C.lineWidth = 0.5;   // Schichtfugen der Soden
  for (let k = 1; k <= 3; k++) { C.beginPath(); C.ellipse(x, y - h * 0.18 * k, r * (1 - k * 0.2), r * 0.3 * (1 - k * 0.2), 0, 0.1, Math.PI - 0.1); C.stroke(); }
  C.fillStyle = "rgba(20,10,4,0.3)"; C.fillRect(x + r * 0.2, y - h * 1.3, r * 1.2, h * 1.8);   // rechte Seite im Schatten
  C.restore();
  C.strokeStyle = LIN; C.lineWidth = 0.7; koerper(); C.stroke();
  // Holzscheite am Rand (Stirnseiten sichtbar)
  const n = Math.round(r * 0.9);
  for (let i = 0; i < n; i++) {
    const a = 0.15 + (Math.PI - 0.3) * (i + 0.5) / n, lx = x + Math.cos(a) * r * 0.97, ly = y + Math.sin(a) * r * 0.42 * 0.97;
    kreis(lx, ly - 0.4, 0.95, "#c79a5e"); kreis(lx, ly - 0.4, 0.45, "#7a5230");
  }
  // Schlot oben + Zuglöcher
  const ty = y - h * 0.98;
  C.fillStyle = "#26180e"; C.beginPath(); C.ellipse(x, ty, r * 0.2, r * 0.08, 0, 0, 7); C.fill();
  C.strokeStyle = "#3a2a1a"; C.lineWidth = 0.7; C.beginPath(); C.ellipse(x, ty, r * 0.2, r * 0.08, 0, 0, 7); C.stroke();
  for (const fx of [-0.5, 0, 0.5]) {
    const hx = x + fx * r, hy = y - h * (0.45 - Math.abs(fx) * 0.12);
    kreis(hx, hy, 0.95, "#3a2a1a"); kreis(hx, hy, 0.65, AKTIV ? "#ff8f2e" : "#14100c");
  }
  const rr = s >= 1 ? 4 : 3;
  rauch(x, ty, AKTIV ? rr + 2 : rr + 1, "118,112,104");
}
// Holzstapel (Scheite quer), Stirnseiten links
function holzstapel(u, v, la, br, ho) {
  box(u, v, u + la, v + br, 0, ho, { l: "#8a5e34", r: "#6a4626", t: "#a9794a" });
  for (let z = 0.9; z < ho; z += 1.8) for (let w = 0.9; w < br; w += 1.8) { const [x, y] = P(u + la, v + w, z); kreis(x, y, 0.8, "#d9b27a"); kreis(x, y, 0.35, "#a9794a"); }
}
// offener Unterstand: vier Pfosten, Pultdach, darunter Kohlesäcke
function unterstand(u0, v0, u1, v1, h, dach, sacke) {
  sl([[u0, v0, 0, u0, v0, h + 3.2], [u1, v0, 0, u1, v0, h + 3.2], [u0, v1, 0, u0, v1, h], [u1, v1, 0, u1, v1, h]], "#6f4c2a", 1.3);
  if (sacke) for (let i = 0; i < sacke; i++) {
    const [x, y] = P(u0 + 1.8 + i * 2.6, v1 - 1.5 - (i % 2) * 1.6, 0);
    C.fillStyle = "#3a3633"; C.strokeStyle = LIN; C.lineWidth = 0.5; C.beginPath(); C.ellipse(x, y - 2, 1.9, 2.4, 0, 0, 7); C.fill(); C.stroke();
    C.fillStyle = "#6a6460"; C.fillRect(x - 1.1, y - 4.5, 2.2, 0.9); kreis(x - 0.7, y - 2.6, 0.5, "#5a5550");
  }
  const D = dachTon(dach);
  poly([[u1 + 1, v0 - 1, h + 3.2], [u1 + 1, v1 + 1, h], [u1 + 1, v1 + 1, h - 0.7], [u1 + 1, v0 - 1, h + 2.5]], D.r);
  poly([[u0 - 1, v0 - 1, h + 3.2], [u1 + 1, v0 - 1, h + 3.2], [u1 + 1, v1 + 1, h], [u0 - 1, v1 + 1, h]], D.l);
  sl([[u0 - 1, v1 + 1, h, u1 + 1, v1 + 1, h]], "rgba(20,10,4,0.35)", 0.6);
}
function koehlerei(s) {
  schatten(15, 11);
  if (s === 0) {
    unterstand(3, -12, 12, -5, 6.6, BORKE, 2);
    holzstapel(-14, -3, 3, 8, 3.2);
    meiler(-1, 3, 8.2, 9, s);
    box(6, 4.5, 9.5, 7, 0, 1.4, { l: "#8a5e34", r: "#6a4626", t: "#a9794a" });   // Holzkloben mit Beil
    return;
  }
  if (s === 1) {
    unterstand(2, -14, 14, -5, 7.4, DACH_B, 3);
    holzstapel(-15, -4, 3, 9, 4);
    holzstapel(-15, 7, 3, 5, 2.6);
    meiler(-12, -3, 5.6, 6.2, s);
    meiler(0, 4, 9, 10, s);
    box(7, 6, 10.5, 8.5, 0, 1.4, { l: "#8a5e34", r: "#6a4626", t: "#a9794a" });
    return;
  }
  // Stufe 3: zwei große Meiler (einer glimmt, der andere ist abgedeckt), Schuppen mit Gründach, Kohlehaufen, Wimpel
  C.save(); C.translate(9, -9);
  const h = halle({ a: 8, b: 5.4, sh: 2, wh: 5.8, rh: 4.4, ov: 1.3, dach: RASEN, wand: { l: "#8a5e34", r: "#6a4626", t: "#a9794a" }, tu: 3, tw: 1.9, th: 4.6, first: GOLD, tuerRahmen: "#3a281a" });
  if (FAHNE) fahne(-4, 0, h.rz(-4), 9);
  C.restore();
  holzstapel(-18, -4, 3, 10, 4.2);
  holzstapel(-18, 8, 3, 5, 2.8);
  meiler(-12, -2, 6.8, 7.6, s);
  meiler(2, 6, 9.4, 10.6, s);
  // Kohlehaufen vorn rechts
  const [kx, ky] = P(12, 9, 0);
  for (const [ox, oy, r] of [[-3, 0, 1.5], [0, 0.3, 1.8], [3, 0, 1.5], [-1.4, -1.5, 1.5], [1.6, -1.4, 1.5], [0, -2.8, 1.4]]) { kreis(kx + ox, ky + oy - 0.6, r, "#2b2825"); kreis(kx + ox - r * 0.3, ky + oy - 0.9 - r * 0.25, r * 0.3, "#8b97a6"); }
}

// ---------- Handelsposten ----------
function hFass(x, y) {
  C.fillStyle = "#7a5230"; C.strokeStyle = LIN; C.lineWidth = 0.5;
  C.beginPath(); C.moveTo(x - 2.3, y - 5.6); C.lineTo(x - 3, y - 2.8); C.lineTo(x - 2.3, y); C.lineTo(x + 2.3, y); C.lineTo(x + 3, y - 2.8); C.lineTo(x + 2.3, y - 5.6); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = "#a9794a"; C.beginPath(); C.ellipse(x, y - 5.6, 2.3, 1.1, 0, 0, 7); C.fill(); C.stroke();
  C.strokeStyle = "#3a281a"; C.lineWidth = 0.7; C.beginPath(); C.moveTo(x - 2.8, y - 4.2); C.lineTo(x + 2.8, y - 4.2); C.moveTo(x - 2.8, y - 1.5); C.lineTo(x + 2.8, y - 1.5); C.stroke();
}
function hSack(x, y, f = "#d9c9a0") {
  C.fillStyle = f; C.strokeStyle = LIN; C.lineWidth = 0.5; C.beginPath(); C.ellipse(x, y - 2, 2.2, 2.5, 0, 0, 7); C.fill(); C.stroke();
  C.fillStyle = "#8a6238"; C.fillRect(x - 1.2, y - 4.5, 2.4, 0.9);
}
function hKiste(u, v, z, w, hz) {
  box(u - w, v - w, u + w, v + w, z, z + hz, { l: "#b58650", r: "#8a6238", t: "#c79a5e" });
  sl([[u - w, v + w, z, u + w, v + w, z + hz]], "rgba(60,36,16,0.5)", 0.6);
}
// Balkenwaage auf einem Ständer (Fuß bei Bildschirmpunkt x, y)
function waage(x, y, kup) {
  const k = ANIM ? Math.sin(T / 700) * 0.5 : 0;
  C.strokeStyle = "#3a281a"; C.lineWidth = 0.9; C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - 6.5); C.stroke();
  C.strokeStyle = kup ? KUPFER : GOLD; C.lineWidth = 0.9; C.beginPath(); C.moveTo(x - 4.2, y - 6.4 - k); C.lineTo(x + 4.2, y - 6.4 + k); C.stroke();
  kreis(x, y - 6.6, 0.8, kup ? KUPFER_H : GOLD);
  for (const sg of [-1, 1]) {
    const px = x + sg * 4.2, py = y - 6.4 + sg * k;
    C.strokeStyle = "rgba(60,40,20,0.8)"; C.lineWidth = 0.35; C.beginPath(); C.moveTo(px, py); C.lineTo(px - 1.7, py + 3); C.moveTo(px, py); C.lineTo(px + 1.7, py + 3); C.stroke();
    C.fillStyle = kup ? "#d98a4c" : "#d8b24a"; C.strokeStyle = LIN; C.lineWidth = 0.4; C.beginPath(); C.ellipse(px, py + 3.2, 2, 0.7, 0, 0, 7); C.fill(); C.stroke();
    if (kup) { C.strokeStyle = KUPFER_H; C.lineWidth = 0.3; C.beginPath(); C.moveTo(px - 1.3, py + 3.0); C.lineTo(px + 0.3, py + 2.9); C.stroke(); }
  }
}
// Metall am Handelsposten: Stufe 1 Kupfer/Bronze, Stufe 2 Eisen, Stufe 3 Stahl (Licht von links oben: helle Kante oben/links)
const KUPFER = "#c8742f", KUPFER_H = "#f2b47c", KUPFER_D = "#8f4f22";
const HP_EISEN = "#4a4f57", HP_EISEN_H = "#838b96";
const HP_STAHL = "#b4c2d2", HP_STAHL_H = "#eaf3fb", HP_STAHL_D = "#6a7889";
function nieten(pts, f, r = 0.4) { for (const [u, v, z] of pts) { const [x, y] = P(u, v, z); kreis(x, y, r, f); } }
// waagerechtes Band auf einer Vorderwand (v fest), von u0 bis u1, Höhe z0..z1, mit heller Oberkante
function wandband(u0, u1, v, z0, z1, f, h, d) {
  poly([[u0, v, z0], [u1, v, z0], [u1, v, z1], [u0, v, z1]], f, "rgba(28,18,10,0.55)");
  sl([[u0, v, z1 - 0.15, u1, v, z1 - 0.15]], h, 0.4);
  if (d) sl([[u0, v, z0 + 0.1, u1, v, z0 + 0.1]], d, 0.3);
}
// kleine Balkenwaage als Schildzeichen (Mittelpunkt x, y)
function schildWaage(x, y) {
  C.strokeStyle = KUPFER_H; C.lineWidth = 0.55; C.beginPath(); C.moveTo(x, y + 1.3); C.lineTo(x, y - 1.2); C.moveTo(x - 1.5, y - 0.7); C.lineTo(x + 1.5, y - 0.7); C.stroke();
  C.fillStyle = "#e0904f"; C.beginPath(); C.ellipse(x - 1.5, y + 0.3, 0.7, 0.3, 0, 0, 7); C.ellipse(x + 1.5, y + 0.3, 0.7, 0.3, 0, 0, 7); C.fill();
}
// Kiste mit Eisenbändern und Nieten (Stufe 2+)
function eKiste(u, v, z, w, hz) {
  hKiste(u, v, z, w, hz);
  const vf = v + w;
  for (const du of [-0.55, 0.55]) {
    const a = u + du * w, e = 0.28;
    poly([[a - e, vf, z], [a + e, vf, z], [a + e, vf, z + hz], [a - e, vf, z + hz]], HP_EISEN, null);
    sl([[a - e, vf, z + 0.1, a - e, vf, z + hz - 0.1]], HP_EISEN_H, 0.25);
    nieten([[a, vf, z + hz * 0.22], [a, vf, z + hz * 0.78]], HP_EISEN_H, 0.28);
  }
  sl([[u - w, v - w, z + hz, u - w, v + w, z + hz], [u - w, v + w, z + hz, u + w, v + w, z + hz]], HP_EISEN, 0.5);
}
// Eisenlaterne an einem Wandarm (Aufhängung bei u, v, z an der Wand)
function eLaterne(u, v, z) {
  const [x, y] = P(u, v, z);
  C.strokeStyle = HP_EISEN; C.lineWidth = 0.7; C.beginPath(); C.moveTo(x - 2.6, y - 0.2); C.lineTo(x + 0.2, y - 0.2); C.lineTo(x + 0.2, y + 1); C.stroke();
  C.fillStyle = HP_EISEN; C.strokeStyle = LIN; C.lineWidth = 0.4; C.beginPath(); C.moveTo(x - 1.6, y + 1.2); C.lineTo(x + 2, y + 1.2); C.lineTo(x + 1.3, y + 0.4); C.lineTo(x - 0.9, y + 0.4); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = "#f4cf6a"; C.fillRect(x - 1.2, y + 1.3, 2.4, 2.7);
  C.strokeStyle = HP_EISEN; C.lineWidth = 0.5; C.strokeRect(x - 1.3, y + 1.3, 2.6, 2.8);
  C.beginPath(); C.moveTo(x, y + 1.3); C.lineTo(x, y + 4.1); C.stroke();
  C.fillStyle = HP_EISEN; C.fillRect(x - 1.6, y + 4.1, 3.2, 0.7);
  C.fillStyle = HP_EISEN_H; C.fillRect(x - 1.6, y + 0.45, 1.2, 0.3);
}
// Stoffvordach (rot/creme gestreift) von hinten (vb, zb) nach vorn (vf, zf), Breite u0..u1
function vordach(u0, u1, vb, zb, vf, zf, n) {
  const w = (u1 - u0) / n;
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w, b = a + w, f = i % 2 ? "#e8dfc6" : "#b8402e";
    poly([[a, vb, zb], [b, vb, zb], [b, vf, zf], [a, vf, zf]], f);
    poly([[a, vf, zf], [b, vf, zf], [(a + b) / 2, vf + 0.2, zf - 1.4]], f, "rgba(28,18,10,0.45)");   // Zacken am Saum
  }
}
function wimpel(x, y, h) {   // blau-goldener Wimpel (statt des Hallen-Wimpels bei niedrigen Stufen)
  C.strokeStyle = "#4b3220"; C.lineWidth = 1; C.beginPath(); C.moveTo(x, y); C.lineTo(x, y - h); C.stroke();
  const w = ANIM ? Math.sin(T / 240) * 1.2 : 0;
  C.fillStyle = CLAN ? "#b3261e" : "#3f6aa0"; C.strokeStyle = "rgba(20,30,60,0.7)"; C.lineWidth = 0.4;
  C.beginPath(); C.moveTo(x, y - h); C.lineTo(x + 8 + w, y - h + 1.6 + w * 0.3); C.lineTo(x, y - h + 3.6); C.closePath(); C.fill(); C.stroke();
  C.fillStyle = GOLD; C.beginPath(); C.moveTo(x + 0.4, y - h + 1.1); C.lineTo(x + 4 + w * 0.5, y - h + 1.5 + w * 0.2); C.lineTo(x + 0.4, y - h + 2.6); C.closePath(); C.fill();
}
function handelsposten(s) {
  schatten(14, 11);
  if (s === 0) {   // Marktstand mit Vordach
    const a = 8;
    box(-a, 1, a, 5, 0, 3.4, { l: "#a37a48", r: "#765330", t: "#c79a5e" });   // Verkaufstisch
    sl([[-a + 0.4, -3, 0, -a + 0.4, -3, 11.5], [a - 0.4, -3, 0, a - 0.4, -3, 11.5], [-a + 0.4, 6.4, 0, -a + 0.4, 6.4, 8.6], [a - 0.4, 6.4, 0, a - 0.4, 6.4, 8.6]], "#6f4c2a", 1.4);
    poly([[a + 0.3, -3.2, 11.6], [a + 0.3, 6.8, 8.6], [a + 0.3, 6.8, 7.4], [a + 0.3, -3.2, 10.4]], "#8a1f18");
    vordach(-a - 0.3, a + 0.3, -3.2, 11.6, 6.8, 8.6, 6);
    const [wx, wy] = P(-2.5, 3.2, 3.4); waage(wx, wy, true);   // Kupferwaage
    wandband(-a, a, 5, 2.3, 3.0, KUPFER, KUPFER_H, KUPFER_D);   // Kupferband an der Tischkante
    nieten([[-6.5, 5, 2.65], [-2, 5, 2.65], [2, 5, 2.65], [6.5, 5, 2.65]], KUPFER_H, 0.3);
    sl([[-a - 0.3, 6.8, 8.75, a + 0.3, 6.8, 8.75]], KUPFER, 0.9);   // Kupferleiste am Vordachsaum
    sl([[-a - 0.3, 6.8, 8.95, a + 0.3, 6.8, 8.95]], KUPFER_H, 0.3);
    const [s1, s2] = [P(3, 3, 3.4), P(5.4, 3.8, 3.4)]; hSack(s1[0], s1[1] + 0.6, "#d9c9a0"); hSack(s2[0], s2[1] + 0.6, "#b8a47c");
    hKiste(-6, 3, 3.4, 1.4, 2);
    const [f1x, f1y] = P(-10, 5, 0); hFass(f1x, f1y);
    const [f2x, f2y] = P(-9, 11, 0); hFass(f2x, f2y);
    hKiste(10, 3, 0, 2, 3.4); hKiste(11, 8, 0, 1.6, 2.6);
    const [px, py] = P(a - 0.4, 6.4, 8.6); wimpel(px, py, 7);
    return;
  }
  if (s === 1) {   // Kontor: Holzhaus mit vorgezogenem Stoffvordach, Schild, Waren davor
    C.save(); C.translate(0, -3);
    const h = halle({ a: 8, b: 4.8, wh: 5.4, rh: 4, ov: 1.3, dach: DACH_B, wand: { l: "#a37a48", r: "#765330", t: "#b58650" }, tu: -2, tw: 2, th: 4.6, fenster: 5, first: "#a98150", tuerRahmen: "#3a281a" });
    // Kupferbeschläge: Band unter der Traufe, Türbänder
    wandband(-8, 8, 4.8, 4.9, 5.4, KUPFER, KUPFER_H, KUPFER_D);
    wandband(-3.9, -0.1, 4.8, 1.0, 1.5, KUPFER, KUPFER_H, KUPFER_D);
    wandband(-3.9, -0.1, 4.8, 3.2, 3.7, KUPFER, KUPFER_H, KUPFER_D);
    nieten([[-3.4, 4.8, 1.25], [-0.6, 4.8, 1.25], [-3.4, 4.8, 3.45], [-0.6, 4.8, 3.45], [-7.4, 4.8, 5.15], [-3, 4.8, 5.15], [1.5, 4.8, 5.15], [6, 4.8, 5.15]], KUPFER_H, 0.3);
    eLaterne(-4.5, 4.8, 4.2);   // Eisenlaterne neben der Tür
    C.restore();
    // Schild über der Tür: Waage in Gold auf blauem Grund, Kupferwaage als Schildzeichen
    rundschild(-2, 1.8 + 4.8 - 3, 6.6, 1.9, "#3f6aa0", GOLD);
    { const [sx, sy] = P(-2, 1.8 + 4.8 - 3, 6.6); schildWaage(sx, sy); }
    // Stand vorn: Tisch + Vordach auf Pfosten
    box(2, 8.2, 12, 11.2, 0, 3, { l: "#a37a48", r: "#765330", t: "#c79a5e" });
    sl([[2.4, 8, 0, 2.4, 8, 7.6], [11.6, 8, 0, 11.6, 8, 7.6], [2.4, 12, 0, 2.4, 12, 6], [11.6, 12, 0, 11.6, 12, 6]], "#6f4c2a", 1.2);
    vordach(1.6, 12.4, 7.6, 7.6, 12.6, 5.8, 5);
    const [wx, wy] = P(6, 9.8, 3); waage(wx, wy, true);
    wandband(2, 12, 11.2, 2.1, 2.8, KUPFER, KUPFER_H, KUPFER_D);   // Kupferband an der Tischkante
    const [px, py] = P(11.6, 12, 6); wimpel(px, py, 7);
    const [f1x, f1y] = P(-13, 5, 0); hFass(f1x, f1y);
    const [f2x, f2y] = P(-12, 10, 0); hFass(f2x, f2y);
    const [f3x, f3y] = P(-8, 11, 0); hFass(f3x, f3y);
    eKiste(-9, 4, 0, 1.8, 3); eKiste(-9, 4, 3, 1.4, 2.4);   // eisenbeschlagen
    for (const [u, v] of [[-4, 12], [-1.4, 11.2], [-2.8, 13.6]]) { const [x, y] = P(u, v, 0); hSack(x, y); }
    return;
  }
  // Stufe 3: Lagerhaus mit Kranausleger, Steg zum Wasser, Wimpel
  const wa = P(-17, 11, 0);
  C.fillStyle = "#3f7aa6"; C.beginPath(); C.ellipse(wa[0] - 3, wa[1] + 3, 15, 7, 0, 0, 7); C.fill();   // Wasserfläche am Steg
  C.strokeStyle = "rgba(255,255,255,0.45)"; C.lineWidth = 0.5; for (const k of [0, 1, 2]) { C.beginPath(); C.ellipse(wa[0] - 3 + k * 2, wa[1] + 3 + k * 1.2, 10 - k * 3, 4 - k, 0, 0.3, 2.6); C.stroke(); }
  C.fillStyle = "#b9824d";   // Stegplanken
  for (let k = 0; k < 7; k++) poly([[-8 - k * 1.7, 6 + k * 1.9, 0.6], [-5 - k * 1.7, 6 + k * 1.9, 0.6], [-5 - k * 1.7, 7.5 + k * 1.9, 0.6], [-8 - k * 1.7, 7.5 + k * 1.9, 0.6]], k % 2 ? "#a97a46" : "#b9824d", "rgba(40,24,10,0.45)");
  for (const k of [0, 3, 6]) { const [x, y] = P(-8.4 - k * 1.7, 7.6 + k * 1.9, 0); C.strokeStyle = "#5e4228"; C.lineWidth = 1.4; C.beginPath(); C.moveTo(x, y - 0.5); C.lineTo(x, y - 3.4); C.stroke(); }
  C.save(); C.translate(0, -3);
  const h = halle({ a: 12, b: 6, sh: 2, wh: 6.8, rh: 5, ov: 1.4, kurve: 0.6, dach: { l: "#7a5236", r: "#583a26" }, wand: { l: "#a37a48", r: "#765330", t: "#b58650" }, tu: -4, tw: 2.6, th: 5.2, first: GOLD, tuerRahmen: "#3a281a" });
  sl([[-6.6, 6, 2, -1.4, 6, 7.2], [-1.4, 6, 2, -6.6, 6, 7.2]], "#c79a5e", 0.8);   // Torbalken
  // Bronze: Band unter der Traufe; Eisen: Laterne am Tor; Stahl: schwere Torbänder und Gitter am Lagerraum
  wandband(-12, 12, 6, 7.9, 8.5, KUPFER, KUPFER_H, KUPFER_D);
  wandband(-6.5, -1.5, 6, 3.0, 3.8, HP_STAHL, HP_STAHL_H, HP_STAHL_D);
  wandband(-6.5, -1.5, 6, 5.5, 6.3, HP_STAHL, HP_STAHL_H, HP_STAHL_D);
  nieten([[-6, 6, 3.4], [-4, 6, 3.4], [-2, 6, 3.4], [-6, 6, 5.9], [-4, 6, 5.9], [-2, 6, 5.9]], HP_STAHL_H, 0.35);
  eLaterne(-0.2, 6, 6.8);
  poly([[4, 6, 3.4], [9.4, 6, 3.4], [9.4, 6, 6.8], [4, 6, 6.8]], "#1e1812", null);   // Lagerraum-Fenster
  { const gu = [4, 5.35, 6.7, 8.05, 9.4];
    sl(gu.map((u) => [u, 6.1, 3.4, u, 6.1, 6.8]), HP_STAHL, 0.9);
    sl([[4, 6.1, 4.55, 9.4, 6.1, 4.55], [4, 6.1, 5.7, 9.4, 6.1, 5.7]], HP_STAHL, 0.9);
    sl([[4, 6.1, 3.4, 4, 6.1, 6.8], [4, 6.1, 6.8, 9.4, 6.1, 6.8]], HP_STAHL_H, 0.7);   // Glanzkante links/oben
    sl([[9.4, 6.1, 3.4, 9.4, 6.1, 6.8], [4, 6.1, 3.4, 9.4, 6.1, 3.4]], HP_STAHL_D, 0.7);
  }
  // Kranausleger am rechten Giebel mit pendelnder Last
  const [ax, ay] = P(12.4, 0, 2 + 6.8 + 2);
  const k = ANIM ? Math.sin(T / 900) * 1.2 : 0;
  C.strokeStyle = "#4b3220"; C.lineWidth = 1.5; C.beginPath(); C.moveTo(ax - 1, ay + 3); C.lineTo(ax + 6, ay - 3.5); C.lineTo(ax + 15, ay - 3.2); C.stroke();
  C.strokeStyle = "#6f4c2a"; C.lineWidth = 0.9; C.beginPath(); C.moveTo(ax + 2.5, ay + 1.4); C.lineTo(ax + 9, ay - 3.2); C.stroke();
  C.strokeStyle = "rgba(240,230,200,0.9)"; C.lineWidth = 0.4; C.beginPath(); C.moveTo(ax + 14, ay - 3.2); C.lineTo(ax + 14 + k, ay + 6); C.stroke();
  const [bx, by] = [ax + 14 + k, ay + 6];
  C.fillStyle = "#b58650"; C.strokeStyle = LIN; C.lineWidth = 0.5; C.fillRect(bx - 2.2, by, 4.4, 3.6); C.strokeRect(bx - 2.2, by, 4.4, 3.6);
  C.strokeStyle = "rgba(60,36,16,0.6)"; C.beginPath(); C.moveTo(bx - 2.2, by); C.lineTo(bx + 2.2, by + 3.6); C.stroke();
  if (FAHNE) fahne(-6, 0, h.rz(-6), 12);
  C.restore();
  // Waren vor dem Haus
  box(6, 9, 14, 12, 0, 3, { l: "#a37a48", r: "#765330", t: "#c79a5e" });
  const [wx, wy] = P(10, 10.5, 3); waage(wx, wy, true);
  wandband(6, 14, 12.0, 2.1, 2.8, KUPFER, KUPFER_H, KUPFER_D);
  eKiste(14, 6, 0, 1.8, 3); eKiste(14, 6, 3, 1.4, 2.4); eKiste(11, 7.6, 0, 1.6, 2.4);
  const [f1x, f1y] = P(-12, 8, 0); hFass(f1x, f1y);
  const [f2x, f2y] = P(-14, 3, 0); hFass(f2x, f2y);
  for (const [u, v] of [[2, 11.4], [4.6, 12.4], [3, 13.6]]) { const [x, y] = P(u, v, 0); hSack(x, y); }
  hKiste(-17, 14, 0.6, 1.6, 2.2);
  const [px, py] = P(-18.6, 14, 0.6); wimpel(px, py, 8);
}

const ZEICHNER = { eishoehle, eishuette, eiszacke, felshoehle, langhaus, haus, holzfaeller, jaeger, hof, fischer, steinmetz, mine, lager, kriegerhalle, getreidefarm, wachturm, schmelze, schmiede, koehlerei, handelsposten };

// ---------- Ausbau-Merkmale (gelten für alle Typen mit Steinplatte) ----------
// Stufe 2 (bzw. bei Typen mit nur 2 Stufen der Vollausbau): niedrige Steinplatte, auf der das Gebäude steht.
// Höchste Stufe: höhere Platte mit goldener (Rabenclan: roter) Kante und zwei Eckpfeilern mit Kappe.
// [halbe Breite u, halbe Tiefe v, Anhebung des Gebäudes ja/nein]
const PLATTE = {
  langhaus: [15, 8.5, 1], haus: [10, 8.5, 1], holzfaeller: [11, 9, 1], jaeger: [11, 8.5, 1], hof: [12.5, 9.5, 1],
  lager: [15, 10, 1], kriegerhalle: [14, 10, 1], getreidefarm: [13, 9, 1], schmiede: [12, 9.5, 1], steinmetz: [14, 9, 0],
};
// Höchste Stufe der 3-stufigen Typen: größere Platte, damit die Anbauten darauf Platz haben
const PLATTE_VOLL = { langhaus: [17.5, 10.5, 1], haus: [14, 9.5, 1], holzfaeller: [15, 10.5, 1], hof: [16.5, 10.5, 1], lager: [17.5, 10.5, 1], getreidefarm: [16.5, 10.5, 1], steinmetz: [16.5, 10.5, 0] };
const plattenMass = (typ, s) => (((MAXSTUFE[typ] || 3) === 3 && s >= 2 && PLATTE_VOLL[typ]) || PLATTE[typ]);
function platte(typ, s) {
  const pl = plattenMass(typ, s), max = MAXSTUFE[typ] || 3;
  if (!pl || s < 1) return 0;
  const voll = s >= max - 1;                 // höchste Stufe
  const h = voll ? 2.2 : 1.3;
  const [pa, pb] = pl;
  box(-pa, -pb, pa, pb, 0, h, STEIN);
  const rot = CLAN, kante = rot ? "#b3261e" : GOLD;
  if (voll) {
    sl([[-pa, pb, h, pa, pb, h], [pa, pb, h, pa, -pb, h]], kante, 1.1);
  } else {
    sl([[-pa + 2, pb, h * 0.5, pa - 2, pb, h * 0.5]], "rgba(40,36,30,0.35)", 0.6);
  }
  return pl[2] ? h : 0;
}

// Eckpfeiler mit Kappe vorn (nach dem Gebäude gezeichnet, damit sie davor stehen)
function pfeiler(typ, s) {
  const pl = plattenMass(typ, s), max = MAXSTUFE[typ] || 3;
  if (!pl || s < max - 1 || s < 1) return;
  const [pa, pb] = pl, h = 2.2;
  const kappe = CLAN ? { l: "#b3261e", r: "#8a1c16", t: "#c83a2c" } : { l: GOLD, r: "#b08a2e", t: "#f4d27a" };
  for (const u of [-pa + 1.3, pa - 1.3]) {
    box(u - 1, pb - 2.3, u + 1, pb - 0.3, h, h + 5, STEIN);
    box(u - 1.25, pb - 2.55, u + 1.25, pb - 0.05, h + 5, h + 6.2, kappe);
  }
}

function fertig(typ, s) {
  const h = platte(typ, s);
  if (h) { C.save(); C.translate(0, -h); }
  (ZEICHNER[typ] || huette)(s);
  if (h) C.restore();
  pfeiler(typ, s);
  if (CLAN) rabenPfaehle(typ, s);
}

// ---------- Baustelle / Ausbau ----------
function baustelle(typ, s, p) {
  const lang = typ === "langhaus" || typ === "lager" || typ === "hof";
  const a = Math.min(13, (7 + 2 * s) * (lang ? 1.25 : 1)), b = a * (lang ? 0.62 : 0.8);
  const H = typ === "wachturm" ? 34 + 16 * s : 18 + 9 * s;
  poly([[-a - 2, -b - 2, 0], [a + 2, -b - 2, 0], [a + 2, b + 2, 0], [-a - 2, b + 2, 0]], "rgba(125,95,62,0.8)", "rgba(40,28,16,0.45)");
  const alt = FAHNE;
  FAHNE = false;
  if (s > 0) { C.globalAlpha = 0.5; fertig(typ, s - 1); C.globalAlpha = 1; }   // alter Bau scheint durch
  if (p > 0.05) {
    C.save();
    C.beginPath(); C.rect(-40, -H * p, 80, H * p + 16); C.clip();
    C.globalAlpha = 0.92; fertig(typ, s);
    C.restore();
  }
  FAHNE = alt;
  // Gerüst: wächst mit dem Fortschritt
  const hs = H * (0.72 + 0.28 * Math.min(1, p * 2)) + 2;
  const seg = [];
  for (const [u, v] of [[-a, -b], [a, -b], [a, b], [-a, b]]) seg.push([u, v, 0, u, v, hs]);
  for (const z of [hs * 0.55]) seg.push([-a, b, z, a, b, z], [a, b, z, a, -b, z], [a, -b, z, -a, -b, z], [-a, -b, z, -a, b, z]);
  seg.push([-a, b, 0, a, b, hs * 0.55]);
  sl(seg, "rgba(30,18,8,0.55)", 2.2);
  sl(seg, "#c79a5e", 1);
  const zp = Math.max(1.5, H * p);
  if (zp < hs) poly([[-a, b, zp], [a, b, zp], [a, b, zp - 1.3], [-a, b, zp - 1.3]], "#d9b27a");   // Arbeitsbühne
  // Leiter + Bretterstapel
  sl([[a + 1.5, b + 1, 0, a + 1.5, b + 1, hs * 0.7], [a + 3, b + 1, 0, a + 3, b + 1, hs * 0.7]], "#8a6238", 0.9);
  const lp = [];
  for (let z = 2; z < hs * 0.7; z += 3) lp.push([a + 1.5, b + 1, z, a + 3, b + 1, z]);
  sl(lp, "#8a6238", 0.7);
  if (p < 0.7) box(-a, b + 2, -a + 5, b + 4, 0, 1.6, HOLZ);
  if (ANIM) {   // Hammerschlag-Funke
    const ph = (T / 420) % 1;
    if (ph < 0.3) kreis(P(a * 0.5, b, zp)[0], P(a * 0.5, b, zp)[1] - 2, 1.6 * (1 - ph * 3), "rgba(255,230,150,0.8)");
  }
}

// ---------- Öffentliche Funktion ----------
export function zeichneGebaeude(ctx, typ, stufe, cx, cy, opts = {}) {
  const max = MAXSTUFE[typ] || 3;
  const st = Math.max(1, Math.min(max, Math.floor(stufe) || 1));
  const s = st - 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.globalAlpha = 1;
  C = ctx; T = opts.t || 0; ANIM = opts.anim !== false; AKTIV = !!opts.aktiv; CLAN = opts.clan === "raben"; BODEN = !opts.ohneBoden;
  SCHUSS = typeof opts.schuss === "number" ? Math.max(0, Math.min(1, opts.schuss)) : 0;
  const bau = typeof opts.bau === "number" ? Math.max(0, Math.min(1, opts.bau)) : null;
  FAHNE = bau == null && (st >= 3 || (st === 2 && max === 2));
  // opts.rabenfrost: Rabenland im Pakt mit dem Frost – Rabenstil bleibt (rot-schwarz, animiert), dazu leichte Vereisung:
  // Raureif am Fuß, Schnee auf den Dächern, Eiszapfen an den Traufen (kein Stillstand wie beim eingefrorenen Gebäude)
  const leicht = bau == null && CLAN && !opts.eingefroren && !!opts.rabenfrost;
  const eis = bau == null && opts.eingefroren ? Math.max(0.25, Math.min(1, opts.eingefroren === true ? 1 : +opts.eingefroren || 1)) : leicht ? 0.3 : 0;
  const glitzer = ANIM, tt = T;
  JUL = bau == null && !CLAN && !eis && julSchmuck();
  if (eis && !leicht) { ANIM = false; AKTIV = false; SCHUSS = 0; }   // eingefroren: steht still
  try {
    if (eis) { FK = new FrostKontext(CLAN ? rabenKontext(ctx) : ctx, Math.round(eis * 4) / 4); C = ctx; frostBoden(leicht ? 0.5 : eis); C = FK; }
    else if (CLAN) C = rabenKontext(ctx);   // alle Farben düster abbilden
    if (bau == null) fertig(typ, s);
    else { ANIM = opts.anim !== false; baustelle(typ, s, bau); }
    if (eis) { C = ctx; frostUeberzug(eis, tt, glitzer, leicht); }
    if (CLAN) { C = ctx; rabenBanner(); }
  } finally {
    ctx.restore();
    C = null; FK = null; BODEN = true;
    JUL = false;
  }
}

// Eingefrorenes Gebäude: wie zeichneGebaeude, aber still und von Eis überzogen (nur fertige Gebäude, kein Bau-Fortschritt).
// opts wie bei zeichneGebaeude; opts.eingefroren (0.25..1, Standard 1) = Stärke der Vereisung.
export function zeichneEingefroren(ctx, typ, stufe, cx, cy, opts = {}) {
  zeichneGebaeude(ctx, typ, stufe, cx, cy, { ...opts, bau: undefined, eingefroren: opts.eingefroren || true });
}
