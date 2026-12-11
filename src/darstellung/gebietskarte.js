// Darstellung der Gebietskarte (Heerfahrt, Etappe 1): Renderer + Eingabe.
// Boden und Zierobjekte werden in Chunks (8×8 Kacheln) in Offscreen-Canvas vorgebacken,
// der Rest (Grenzen, Auswahl, Bauplätze, Beschriftung) wird je Bild dynamisch darübergelegt.
// Gezeichnet wird nur bei Änderung (dirty); nur die pulsierende Auswahl hält die Schleife am Laufen.

import {
  HW, HH, BODEN, iso, kachelAus, isoRahmen, gebietBei, bauplatzBei,
  sichtbarkeit, bauplaetzeFrei, hash2, rauschen, erkundet, gebietsRahmen,
} from "../logik/gebietskarte.js";
import {
  neueKamera, anpassen, zoomUm, verschiebe, zentriereAuf, schirmZuWelt, weltZuSchirm,
  detailStufe, naehe, begrenze, kameraAufRahmen, ZOOM_BASIS_MIN,
} from "../logik/zoomkamera.js";

const CH = 8;                         // Kacheln je Chunk-Kante
const STUFEN = [0.5, 1, 2, 3.2];      // Zoom-Stufen der vorgebackenen Chunks
const MARG = { l: 14, r: 14, o: 42, u: 8 };   // Rand um den Chunk (hohe Zierobjekte ragen nach oben)
const PIXEL_BUDGET = 22e6;            // Summe der Chunk-Pixel im Cache (LRU)
const MEER = "#1f4560";

const BODEN_RGB = {
  gras: [100, 142, 72], wald: [64, 108, 60], fels: [130, 124, 116], wasser: [56, 102, 134],
  erde: [138, 108, 74], sand: [202, 180, 122], moor: [82, 98, 72], glut: [152, 62, 36], schnee: [228, 236, 242],
};
const GRENZ_FARBE = { gold: "#e6bc52", rot: "#c8503c", neutral: "#c2b295", dim: "rgba(194,178,149,0.45)" };

const klammer = (v, a, b) => Math.max(a, Math.min(b, v));

export class GebietskarteAnsicht {
  constructor(canvas, karte, zustand, themen, opts = {}) {
    this.cv = canvas;
    this.ctx = canvas.getContext("2d");
    this.karte = karte;
    this.themen = themen;
    this.onAuswahl = opts.onAuswahl || (() => {});
    this.rahmen = isoRahmen(karte);
    this.cache = new Map();            // "stufe:cx:cy" -> { canvas, ox, oy, w, h, px }
    this.cachePx = 0;
    this.auswahl = null;               // { typ:'gebiet'|'bauplatz', id, nr? }
    this.tw = null;                    // laufende Kamerafahrt
    this.zeiger = new Map();
    this._plan = 0;
    this._letzteZeit = 0;
    this._tot = false;
    this._baueGeometrie();
    this._baueChunkListen();
    this._messen();
    this.kamera = neueKamera(this.vw, this.vh, this.rahmen, { rand: 24 });
    this.setzeZustand(zustand);
    this.startansicht(false);
    this._eingabe();
  }

  // ---------- Öffentliche Methoden ----------
  setzeZustand(zustand) {
    this.zustand = zustand;
    const k = this.karte;
    this.sicht = k.gebiete.map((g) => sichtbarkeit(k, zustand, g.id));
    this.besitzDe = k.gebiete.map((g) => zustand.besitz[g.id]);
    // Grenzlinien nach Besitz in Pfade sortieren
    const P = { gold: new Path2D(), rot: new Path2D(), neutral: new Path2D(), dim: new Path2D(), dunkel: new Path2D() };
    for (const gr of k.grenzen) {
      const sa = this.besitzDe[gr.a], sb = this.besitzDe[gr.b];
      let kl;
      if (sa === "spieler" || sb === "spieler") kl = "gold";
      else if (sa === "gegner" || sb === "gegner") kl = "rot";
      else if (sa === "gesperrt" || sb === "gesperrt") kl = "dunkel";
      else if (this.sicht[gr.a] === "nebel" && this.sicht[gr.b] === "nebel") kl = "dim";
      else kl = "neutral";
      const [ax, ay] = gr.seite === "o" ? iso(gr.x + 1, gr.y) : iso(gr.x, gr.y + 1);
      const [bx, by] = iso(gr.x + 1, gr.y + 1);
      P[kl].moveTo(ax, ay); P[kl].lineTo(bx, by);
    }
    this.grenzPfade = P;
    this._leereCache();
    this.zeichneNeu();
  }

  // Wie Northgard: Start auf eigenem Land + erkundeten Nachbarn
  startansicht(fahren = true) {
    const box = gebietsRahmen(this.karte, [...erkundet(this.karte, this.zustand)]);
    const ziel = kameraAufRahmen(this.kamera, box, this.vw, this.vh, this.rahmen, { rand: 24 });
    if (fahren) this._fahre(ziel); else { this.kamera = ziel; this.zeichneNeu(); }
  }
  zoomRein() { this._zoomMitte(1.7); }
  zoomRaus() { this._zoomMitte(1 / 1.7); }
  uebersicht() {
    const k = this.kamera;
    this._fahre({ ...k, x: (this.rahmen.x0 + this.rahmen.x1) / 2, y: (this.rahmen.y0 + this.rahmen.y1) / 2, zoom: k.fit });
  }
  hinzoomen(id) {
    const g = this.karte.gebiete.find((q) => q.id === id);
    if (!g) return;
    const [wx, wy] = iso(g.mitte.x + 0.5, g.mitte.y + 0.5);
    const k = this.kamera;
    this._fahre(zentriereAuf(k, wx, wy, this.vw, this.vh, this.rahmen, Math.max(k.fit, ZOOM_BASIS_MIN) * 2.4));
  }
  waehle(a) {
    this.auswahl = a;
    this.zeichneNeu();
    const g = a ? this.karte.gebiete.find((q) => q.id === a.id) : null;
    this.onAuswahl(g ? { typ: a.typ, gebiet: g, platz: a.typ === "bauplatz" ? g.bauplaetze[a.nr] : null } : null);
  }
  anpassen() {
    const alt = this.dpr;
    this._messen();
    if (alt !== this.dpr) this._leereCache();
    this.kamera = anpassen(this.kamera, this.vw, this.vh, this.rahmen, { rand: 24 });
    this.zeichneNeu();
  }
  zerstoere() {
    this._tot = true;
    if (this._plan) cancelAnimationFrame(this._plan);
    for (const f of this._abmelden || []) f();
    this._leereCache();
  }
  zeichneNeu() { this._dirty = true; this._plane(); }

  // ---------- Aufbau ----------
  _messen() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.vw = Math.max(1, this.cv.clientWidth || window.innerWidth);
    this.vh = Math.max(1, this.cv.clientHeight || window.innerHeight);
    this.cv.width = Math.round(this.vw * this.dpr);
    this.cv.height = Math.round(this.vh * this.dpr);
  }

  _baueGeometrie() {
    const k = this.karte, W = k.breite, H = k.hoehe;
    const seg = k.gebiete.map(() => new Path2D());
    const kueste = new Path2D();
    const von = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : k.gebietVon[y * W + x]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const g = k.gebietVon[y * W + x];
      if (g < 0) continue;
      const seiten = [[-1, 0, x, y, x, y + 1], [1, 0, x + 1, y, x + 1, y + 1], [0, -1, x, y, x + 1, y], [0, 1, x, y + 1, x + 1, y + 1]];
      for (const [dx, dy, ax, ay, bx, by] of seiten) {
        const n = von(x + dx, y + dy);
        if (n === g) continue;
        const [px, py] = iso(ax, ay), [qx, qy] = iso(bx, by);
        seg[g].moveTo(px, py); seg[g].lineTo(qx, qy);
        if (n < 0) { kueste.moveTo(px, py); kueste.lineTo(qx, qy); }
      }
    }
    this.umriss = seg;
    this.kueste = kueste;
  }

  _baueChunkListen() {
    const k = this.karte;
    this.cxN = Math.ceil(k.breite / CH); this.cyN = Math.ceil(k.hoehe / CH);
    this.chunks = [];
    this.dekoVon = new Map();
    for (let cy = 0; cy < this.cyN; cy++) for (let cx = 0; cx < this.cxN; cx++) {
      const x0 = cx * CH, y0 = cy * CH, x1 = Math.min(k.breite, x0 + CH), y1 = Math.min(k.hoehe, y0 + CH);
      const ox = (x0 - y1) * HW - MARG.l, oy = (x0 + y0) * HH - MARG.o;
      this.chunks.push({ cx, cy, x0, y0, x1, y1, ox, oy, w: (x1 - y0) * HW + MARG.r - ox, h: (x1 + y1) * HH + MARG.u - oy });
    }
    for (const d of k.deko) {
      const key = Math.floor(d.y / CH) * this.cxN + Math.floor(d.x / CH);
      let l = this.dekoVon.get(key);
      if (!l) this.dekoVon.set(key, (l = []));
      l.push(d);
    }
    for (const l of this.dekoVon.values()) l.sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.y - b.y);
  }

  // ---------- Chunk-Cache ----------
  _leereCache() { this.cache.clear(); this.cachePx = 0; }
  _stufe(zoom) { for (const s of STUFEN) if (zoom <= s * 1.05) return s; return STUFEN[STUFEN.length - 1]; }

  _hole(c, stufe, bake) {
    const key = stufe + ":" + c.cx + ":" + c.cy;
    let e = this.cache.get(key);
    if (e) { this.cache.delete(key); this.cache.set(key, e); return e; }   // LRU: nach hinten
    if (!bake) return null;
    e = this._bake(c, stufe);
    this.cache.set(key, e); this.cachePx += e.px;
    while (this.cachePx > PIXEL_BUDGET && this.cache.size > 1) {
      const [ak, av] = this.cache.entries().next().value;
      if (ak === key) break;
      this.cache.delete(ak); this.cachePx -= av.px; av.canvas.width = av.canvas.height = 0;
    }
    return e;
  }

  _farbe(b, x, y, k, sicht) {
    const saat = this.karte.saat;
    const bn = BODEN[b];
    let [r, g, bl] = BODEN_RGB[bn];
    const v = (hash2(saat + 11, x, y) - 0.5) * 14 + (rauschen(saat + 21, x, y, 4) - 0.5) * 16;
    r += v; g += v; bl += v;
    if (k < 0) { r = 40 + v * 0.5; g = 82 + v * 0.5; bl = 112 + v * 0.5; return [r, g, bl]; }
    if (sicht === "nebel") {
      const m = (r + g + bl) / 3;
      r = (r * 0.3 + m * 0.7) * 0.5 + 6; g = (g * 0.3 + m * 0.7) * 0.5 + 8; bl = (bl * 0.3 + m * 0.7) * 0.55 + 12;
      return [r, g, bl];
    }
    const be = this.besitzDe[k];
    const mischen = (t, a) => { r += (t[0] - r) * a; g += (t[1] - g) * a; bl += (t[2] - bl) * a; };
    if (be === "spieler") mischen([230, 188, 82], 0.2);
    else if (be === "gegner") mischen([200, 70, 50], 0.24);
    else if (be === "gesperrt") mischen([30, 20, 42], 0.5);
    return [r, g, bl];
  }

  _bake(c, stufe) {
    const kt = this.karte, W = kt.breite, saat = kt.saat;
    const sc = stufe * this.dpr;
    // IMMER eine frische Canvas (WebKit/iPad: Wiederverwendung führt zu leeren Chunks)
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.ceil(c.w * sc)); cv.height = Math.max(1, Math.ceil(c.h * sc));
    const g = cv.getContext("2d");
    g.setTransform(sc, 0, 0, sc, -c.ox * sc, -c.oy * sc);
    const fein = stufe >= 1;
    for (let y = c.y0; y < c.y1; y++) for (let x = c.x0; x < c.x1; x++) {
      const k = kt.gebietVon[y * W + x];
      const b = kt.boden[y * W + x];
      const sicht = k >= 0 ? this.sicht[k] : "meer";
      const [r, gr, bl] = this._farbe(b, x, y, k, sicht);
      g.fillStyle = `rgb(${r | 0},${gr | 0},${bl | 0})`;
      const px = (x - y) * HW, py = (x + y) * HH;
      g.beginPath();
      g.moveTo(px, py - 0.6); g.lineTo(px + HW + 0.9, py + HH); g.lineTo(px, py + 2 * HH + 0.6); g.lineTo(px - HW - 0.9, py + HH);
      g.closePath(); g.fill();
      if (fein && sicht !== "nebel") this._bodenDetail(g, BODEN[b], x, y, px, py + HH, k < 0);
    }
    if (fein) {
      const l = this.dekoVon.get(c.cy * this.cxN + c.cx);
      if (l) for (const d of l) {
        const k = kt.gebietVon[d.y * W + d.x];
        if (this.sicht[k] === "nebel") continue;
        this._deko(g, d, BODEN[kt.boden[d.y * W + d.x]], saat);
      }
    }
    return { canvas: cv, ox: c.ox, oy: c.oy, w: c.w, h: c.h, px: cv.width * cv.height };
  }

  _bodenDetail(g, bn, x, y, mx, my, meer) {
    const saat = this.karte.saat, h = hash2(saat + 31, x, y), h2 = hash2(saat + 32, x, y);
    if (meer || bn === "wasser") {
      if (h > 0.62) {
        g.strokeStyle = "rgba(200,230,245,0.22)"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(mx - 7 + h2 * 6, my - 1); g.lineTo(mx + 1 + h2 * 6, my - 1); g.stroke();
      }
    } else if (bn === "gras" || bn === "wald") {
      if (h > 0.45) {
        g.strokeStyle = "rgba(30,70,30,0.35)"; g.lineWidth = 1;
        const tx = mx + (h2 - 0.5) * 16, ty = my + (h - 0.7) * 6;
        g.beginPath(); g.moveTo(tx - 1.5, ty); g.lineTo(tx - 2.5, ty - 3); g.moveTo(tx, ty); g.lineTo(tx, ty - 4); g.moveTo(tx + 1.5, ty); g.lineTo(tx + 2.5, ty - 3); g.stroke();
      }
    } else if (bn === "fels" || bn === "erde") {
      if (h > 0.6) {
        g.fillStyle = "rgba(0,0,0,0.14)";
        g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 14, my + (h - 0.8) * 5, 2.4, 1.2, 0, 0, 7); g.fill();
      }
    } else if (bn === "glut") {
      if (h > 0.5) {
        g.strokeStyle = "rgba(255,150,50,0.55)"; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(mx - 6 + h2 * 5, my - 2); g.lineTo(mx - 1 + h2 * 5, my + 1); g.lineTo(mx + 4 + h2 * 3, my - 1); g.stroke();
      }
    } else if (bn === "schnee" || bn === "sand") {
      if (h > 0.7) {
        g.fillStyle = bn === "schnee" ? "rgba(150,180,205,0.28)" : "rgba(120,95,50,0.22)";
        g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 14, my + (h - 0.85) * 5, 3, 1.1, 0, 0, 7); g.fill();
      }
    }
  }

  // ---------- Zierobjekte (klein, im Code gezeichnet) ----------
  _deko(g, d, bn, saat) {
    const r = hash2(saat + 77, d.x, d.y), r2 = hash2(saat + 78, d.x, d.y);
    const [mx, my] = iso(d.x + 0.5, d.y + 0.5);
    const cx = mx + (r - 0.5) * 14, cy = my + (r2 - 0.5) * 6 + 2;
    const s = 0.85 + r * 0.3;
    g.save(); g.translate(cx, cy); g.scale(s, s);
    const schatten = (rx) => { g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(1, 1, rx, rx * 0.42, 0, 0, 7); g.fill(); };
    const kreis = (x, y, rr, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); };
    const dreieck = (x, y, w, hh, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x, y - hh); g.lineTo(x + w, y); g.lineTo(x - w, y); g.closePath(); g.fill(); };
    switch (d.art) {
      case "baum": {
        schatten(8);
        g.fillStyle = "#5a3f26"; g.fillRect(-1.5, -9, 3, 10);
        const dunkel = bn === "moor" ? "#3d5a35" : r2 > 0.5 ? "#3f7a3c" : "#4a8442";
        kreis(0, -15, 8.5, dunkel); kreis(-5, -11.5, 6, dunkel); kreis(5, -11.5, 6, dunkel);
        kreis(-2, -18, 4.6, "rgba(190,230,130,0.35)");
        break;
      }
      case "tanne": {
        schatten(7);
        g.fillStyle = "#4a3320"; g.fillRect(-1.2, -5, 2.4, 6);
        const c = r2 > 0.5 ? "#2c5a3a" : "#356644";
        dreieck(0, -5, 9, 12, c); dreieck(0, -13, 7.2, 12, c); dreieck(0, -21, 5, 11, c);
        g.fillStyle = "rgba(255,255,255,0.1)"; g.beginPath(); g.moveTo(0, -32); g.lineTo(5, -21); g.lineTo(0, -21); g.fill();
        if (bn === "schnee") { g.fillStyle = "rgba(240,246,250,0.85)"; g.beginPath(); g.moveTo(0, -32); g.lineTo(3.4, -25); g.lineTo(-3.4, -25); g.fill(); }
        break;
      }
      case "busch": {
        schatten(6);
        kreis(-3, -3, 4.4, "#4d7d3c"); kreis(3, -3.5, 4.8, "#5c8f46"); kreis(0, -6, 4, "#68a050");
        if (r > 0.6) { kreis(2, -6, 0.9, "#e65c5c"); kreis(-3, -4, 0.9, "#e65c5c"); }
        break;
      }
      case "felsen": {
        schatten(9);
        const kalt = bn === "schnee";
        const st = (ox, oy, w, hh, f, hl) => {
          g.fillStyle = f; g.beginPath(); g.moveTo(ox - w, oy); g.lineTo(ox - w * 0.7, oy - hh * 0.7); g.lineTo(ox - w * 0.1, oy - hh); g.lineTo(ox + w * 0.7, oy - hh * 0.8); g.lineTo(ox + w, oy); g.closePath(); g.fill();
          g.fillStyle = hl; g.beginPath(); g.moveTo(ox - w * 0.7, oy - hh * 0.7); g.lineTo(ox - w * 0.1, oy - hh); g.lineTo(ox + w * 0.7, oy - hh * 0.8); g.lineTo(ox + w * 0.1, oy - hh * 0.4); g.closePath(); g.fill();
        };
        st(-2, 0, 8, 10 + r * 4, kalt ? "#8d9aa6" : "#77716a", "rgba(255,255,255,0.22)");
        if (r2 > 0.4) st(7, 2, 4.5, 6, kalt ? "#7f8c98" : "#69645d", "rgba(255,255,255,0.18)");
        break;
      }
      case "erz": {
        schatten(8);
        g.fillStyle = "#5f5a55"; g.beginPath(); g.moveTo(-8, 0); g.lineTo(-6, -9); g.lineTo(0, -13); g.lineTo(7, -8); g.lineTo(8, 0); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,255,255,0.14)"; g.beginPath(); g.moveTo(-6, -9); g.lineTo(0, -13); g.lineTo(7, -8); g.lineTo(0, -6); g.closePath(); g.fill();
        const F = { kupfer: "#d98a4e", zinn: "#d3dde2", eisen: "#9a5a44", glut: "#ff7a30" }[d.erz] || "#d98a4e";
        kreis(-3, -7, 1.9, F); kreis(2, -9, 1.6, F); kreis(3, -4, 1.7, F); kreis(-1, -3, 1.2, F);
        if (d.erz === "glut") { kreis(0, -7, 8, "rgba(255,120,40,0.18)"); }
        break;
      }
      case "schilf": {
        g.strokeStyle = "#8c9a56"; g.lineWidth = 1.3; g.lineCap = "round";
        for (let i = 0; i < 5; i++) {
          const ox = (i - 2) * 2.2, hh = 9 + hash2(saat + 90 + i, d.x, d.y) * 8, bg = (i - 2) * 1.2;
          g.beginPath(); g.moveTo(ox, 1); g.lineTo(ox + bg, -hh); g.stroke();
          if (i % 2 === 0) { g.fillStyle = "#6b4a2a"; g.beginPath(); g.ellipse(ox + bg, -hh - 1.5, 1.1, 2.6, 0, 0, 7); g.fill(); }
        }
        break;
      }
      case "runenstein": {
        schatten(8);
        kreis(0, -9, 14, "rgba(230,188,82,0.12)");
        g.fillStyle = "#8a8a90"; g.beginPath(); g.moveTo(-5, 1); g.lineTo(-4.5, -16); g.quadraticCurveTo(0, -21, 4.5, -16); g.lineTo(5, 1); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(-4.5, -16, 2.4, 16);
        g.strokeStyle = "#e6bc52"; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(-1, -14); g.lineTo(-1, -5); g.moveTo(-1, -14); g.lineTo(3, -11); g.lineTo(-1, -8.5); g.lineTo(3, -5); g.stroke();
        break;
      }
    }
    g.restore();
  }

  // ---------- Kamera ----------
  _zoomMitte(f) {
    const k = this.kamera;
    this._fahre(zoomUm(k, f, this.vw / 2, this.vh / 2, this.vw, this.vh, this.rahmen));
  }
  _fahre(ziel, ms = 300) {
    this.tw = { von: { ...this.kamera }, zu: ziel, t0: performance.now(), ms };
    this.zeichneNeu();
  }

  // ---------- Eingabe ----------
  _eingabe() {
    const cv = this.cv, ab = (this._abmelden = []);
    const an = (ziel, ev, fn, o) => { ziel.addEventListener(ev, fn, o); ab.push(() => ziel.removeEventListener(ev, fn, o)); };
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    let mehrfach = false, bewegt = 0, pinch = null, letzterTipp = null;

    an(cv, "pointerdown", (e) => {
      this.tw = null;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* egal */ }
      const p = pos(e);
      this.zeiger.set(e.pointerId, { x: p.x, y: p.y });
      if (this.zeiger.size === 1) { bewegt = 0; mehrfach = false; }
      else { mehrfach = true; pinch = this._pinchWerte(); }
    });
    an(cv, "pointermove", (e) => {
      const z = this.zeiger.get(e.pointerId);
      if (!z) return;
      const p = pos(e);
      if (this.zeiger.size === 1) {
        const dx = p.x - z.x, dy = p.y - z.y;
        bewegt += Math.abs(dx) + Math.abs(dy);
        z.x = p.x; z.y = p.y;
        if (bewegt >= 8) {
          this.kamera = verschiebe(this.kamera, dx, dy, this.vw, this.vh, this.rahmen);
          this.zeichneNeu();
        }
      } else {
        z.x = p.x; z.y = p.y;
        const n = this._pinchWerte();
        if (pinch && pinch.d > 0 && n.d > 0) {
          let k = zoomUm(this.kamera, n.d / pinch.d, n.cx, n.cy, this.vw, this.vh, this.rahmen);
          k = verschiebe(k, n.cx - pinch.cx, n.cy - pinch.cy, this.vw, this.vh, this.rahmen);
          this.kamera = k; this.zeichneNeu();
        }
        pinch = n;
      }
    });
    const ende = (e, abbruch) => {
      const z = this.zeiger.get(e.pointerId);
      if (!z) return;
      const einzeln = this.zeiger.size === 1;
      this.zeiger.delete(e.pointerId);
      if (this.zeiger.size === 1) { pinch = null; }
      if (!einzeln || abbruch || mehrfach || bewegt >= 8) { if (!this.zeiger.size) mehrfach = false; return; }
      // Tippen
      const p = pos(e), jetzt = performance.now();
      if (letzterTipp && jetzt - letzterTipp.t < 350 && Math.hypot(p.x - letzterTipp.x, p.y - letzterTipp.y) < 30) {
        letzterTipp = null;
        this._fahre(zoomUm(this.kamera, 2, p.x, p.y, this.vw, this.vh, this.rahmen));
        return;
      }
      letzterTipp = { t: jetzt, x: p.x, y: p.y };
      this._tippe(p.x, p.y);
    };
    an(cv, "pointerup", (e) => ende(e, false));
    an(cv, "pointercancel", (e) => ende(e, true));
    an(cv, "wheel", (e) => {
      e.preventDefault();
      this.tw = null;
      const p = pos(e);
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      this.kamera = zoomUm(this.kamera, Math.exp(-dy * 0.0016), p.x, p.y, this.vw, this.vh, this.rahmen);
      this.zeichneNeu();
    }, { passive: false });
    an(cv, "contextmenu", (e) => e.preventDefault());

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => this.anpassen());
      ro.observe(cv); ab.push(() => ro.disconnect());
    } else {
      an(window, "resize", () => this.anpassen());
    }
    an(window, "orientationchange", () => setTimeout(() => this.anpassen(), 250));
    an(document, "visibilitychange", () => { if (!document.hidden) this.zeichneNeu(); });
  }

  _pinchWerte() {
    const [a, b] = [...this.zeiger.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }

  _tippe(sx, sy) {
    const k = this.kamera, w = schirmZuWelt(k, this.vw, this.vh, sx, sy), t = kachelAus(w.x, w.y);
    const g = gebietBei(this.karte, t.x, t.y);
    if (!g) { if (this.auswahl) this.waehle(null); return; }
    if (detailStufe(k) === "nah" && this.sicht[g.index] !== "nebel") {
      const bp = bauplatzBei(this.karte, t.x, t.y);
      if (bp) { this.waehle({ typ: "bauplatz", id: bp.gebiet.id, nr: bp.platz.nr }); return; }
    }
    this.waehle({ typ: "gebiet", id: g.id });
  }

  // ---------- Zeichnen ----------
  _plane() { if (!this._plan && !this._tot) this._plan = requestAnimationFrame((t) => this._bild(t)); }

  _bild(t) {
    this._plan = 0;
    if (this._tot) return;
    const pulsOnly = !this._dirty && !this.tw;
    if (pulsOnly && t - this._letzteZeit < 33) { this._plane(); return; }   // Puls-Animation: ~30 Bilder/s
    this._letzteZeit = t;
    this._dirty = false;
    if (this.tw) {
      const w = this.tw, p = klammer((performance.now() - w.t0) / w.ms, 0, 1), e = 1 - Math.pow(1 - p, 3);
      const zoom = Math.exp(Math.log(w.von.zoom) + (Math.log(w.zu.zoom) - Math.log(w.von.zoom)) * e);
      this.kamera = begrenze({ ...this.kamera, x: w.von.x + (w.zu.x - w.von.x) * e, y: w.von.y + (w.zu.y - w.von.y) * e, zoom }, this.vw, this.vh, this.rahmen);
      if (p >= 1) this.tw = null;
    }
    const fehlt = this._zeichne(t);
    if (this.tw || fehlt) this._dirty = true;
    if (this._dirty || this.auswahl) this._plane();
  }

  _zeichne(t) {
    const ctx = this.ctx, k = this.kamera, dpr = this.dpr, vw = this.vw, vh = this.vh, zoom = k.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = MEER; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
    const sx = dpr * zoom;
    ctx.setTransform(sx, 0, 0, sx, dpr * (vw / 2 - k.x * zoom), dpr * (vh / 2 - k.y * zoom));
    const wx0 = k.x - vw / 2 / zoom, wx1 = k.x + vw / 2 / zoom, wy0 = k.y - vh / 2 / zoom, wy1 = k.y + vh / 2 / zoom;

    // 1) vorgebackene Chunks (von oben nach unten)
    const stufe = this._stufe(zoom);
    let fehlt = false, gebacken = 0;
    const t0 = performance.now();
    for (const c of this.chunks) {
      if (c.ox > wx1 || c.ox + c.w < wx0 || c.oy > wy1 || c.oy + c.h < wy0) continue;
      let e = this._hole(c, stufe, false);
      if (!e) {
        if (gebacken === 0 || performance.now() - t0 < 12) { e = this._hole(c, stufe, true); gebacken++; }
        else {
          fehlt = true;
          for (const s of STUFEN) { if (s !== stufe && (e = this._hole(c, s, false))) break; }   // Ersatz aus anderer Stufe
        }
      }
      if (e) ctx.drawImage(e.canvas, e.ox, e.oy, e.w, e.h);
    }

    const px = (n) => n / zoom;      // Bildschirm-Pixel in Welteinheiten
    const nae = naehe(k);

    // 2) Küstenlinie
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(235,248,255,0.4)"; ctx.lineWidth = px(2.2); ctx.stroke(this.kueste);

    // 3) Gebietsgrenzen (fern dicker, nah dünner)
    const lb = 3.4 - 1.7 * nae;
    const P = this.grenzPfade;
    ctx.strokeStyle = "rgba(10,8,6,0.5)"; ctx.lineWidth = px(lb + 2);
    ctx.stroke(P.gold); ctx.stroke(P.rot); ctx.stroke(P.neutral);
    ctx.lineWidth = px(lb);
    ctx.strokeStyle = GRENZ_FARBE.dim; ctx.stroke(P.dim);
    ctx.strokeStyle = GRENZ_FARBE.neutral; ctx.stroke(P.neutral);
    ctx.strokeStyle = GRENZ_FARBE.rot; ctx.stroke(P.rot);
    ctx.strokeStyle = GRENZ_FARBE.gold; ctx.stroke(P.gold);
    ctx.save();
    ctx.setLineDash([px(7), px(5)]); ctx.lineCap = "butt";
    ctx.strokeStyle = "rgba(8,5,12,0.95)"; ctx.lineWidth = px(lb + 0.6); ctx.stroke(P.dunkel);
    ctx.restore();

    // 4) Auswahl: leuchtender Umriss
    const puls = 0.5 + 0.5 * Math.sin(t / 340);
    const a = this.auswahl;
    const sg = a ? this.karte.gebiete.find((q) => q.id === a.id) : null;
    if (sg) {
      const u = this.umriss[sg.index];
      ctx.strokeStyle = `rgba(255,222,120,${0.18 + 0.2 * puls})`; ctx.lineWidth = px(9); ctx.stroke(u);
      ctx.strokeStyle = `rgba(255,236,160,${0.75 + 0.25 * puls})`; ctx.lineWidth = px(3); ctx.stroke(u);
    }

    // 5) Bauplätze (nur nah, weich eingeblendet)
    if (nae > 0.03) {
      ctx.save(); ctx.globalAlpha = nae;
      for (const g of this.karte.gebiete) {
        if (this.sicht[g.index] === "nebel") continue;
        for (const p of g.bauplaetze) {
          const [cx, cy] = iso(p.x + 0.5, p.y + 0.5);
          if (cx < wx0 - 40 || cx > wx1 + 40 || cy < wy0 - 40 || cy > wy1 + 40) continue;
          const bebaut = this.zustand.bebaut[g.id]?.[p.nr];
          const gewaehlt = a && a.typ === "bauplatz" && a.id === g.id && a.nr === p.nr;
          this._bauplatz(ctx, cx, cy, !bebaut, gewaehlt, puls, zoom);
        }
      }
      ctx.restore();
    }

    // 6) Beschriftungen (Bildschirmraum)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (nae < 0.97) this._labels(ctx, k, 1 - nae, sg);
    return fehlt;
  }

  _bauplatz(ctx, cx, cy, frei, gewaehlt, puls, zoom) {
    const raute = (f) => { ctx.beginPath(); ctx.moveTo(cx, cy - HH * f); ctx.lineTo(cx + HW * f, cy); ctx.lineTo(cx, cy + HH * f); ctx.lineTo(cx - HW * f, cy); ctx.closePath(); };
    raute(0.84); ctx.fillStyle = "rgba(95,88,78,0.82)"; ctx.fill();
    ctx.strokeStyle = "rgba(20,16,12,0.9)"; ctx.lineWidth = 1.4; ctx.stroke();
    raute(0.58); ctx.fillStyle = "rgba(168,158,140,0.95)"; ctx.fill();
    ctx.strokeStyle = "rgba(40,32,24,0.7)"; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = "#b9ad96";
    for (const [dx, dy] of [[0, -0.84 * HH], [0.84 * HW, 0], [0, 0.84 * HH], [-0.84 * HW, 0]]) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 1.9, 0, 7); ctx.fill(); }
    if (frei) {
      ctx.save(); ctx.setLineDash([3, 2.5]); raute(0.97);
      ctx.strokeStyle = "rgba(230,188,82,0.95)"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    } else {
      // Platzhalter für ein späteres Gebäude
      ctx.fillStyle = "#6b4a2a"; ctx.fillRect(cx - 6, cy - 9, 12, 9);
      ctx.fillStyle = "#a8432e"; ctx.beginPath(); ctx.moveTo(cx - 8, cy - 9); ctx.lineTo(cx, cy - 17); ctx.lineTo(cx + 8, cy - 9); ctx.closePath(); ctx.fill();
    }
    if (gewaehlt) {
      const f = 1.02 + 0.16 * puls;
      raute(f); ctx.strokeStyle = `rgba(255,232,150,${0.7 + 0.3 * puls})`; ctx.lineWidth = 2.6; ctx.stroke();
      raute(f * 1.18); ctx.strokeStyle = `rgba(255,210,90,${0.25 + 0.3 * puls})`; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }

  _labels(ctx, k, alpha, gewaehlt) {
    const vw = this.vw, vh = this.vh, klein = vw < 600;
    const fs = klein ? 10.5 : 13, fs2 = klein ? 9 : 11;
    ctx.save();
    ctx.globalAlpha = alpha; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    // Reihenfolge = Wichtigkeit: Auswahl, eigene, erkundete, Nebel. Überlappt eine Beschriftung
    // eine schon gesetzte, wird sie nur als kleines Symbol gezeigt (oder ganz weggelassen).
    const rang = (g) => (gewaehlt === g ? 0 : this.besitzDe[g.index] === "spieler" ? 1 : this.sicht[g.index] === "nebel" ? 3 : 2);
    const reihe = [...this.karte.gebiete].sort((a, b) => rang(a) - rang(b) || a.index - b.index);
    const belegt = [];
    const platzFrei = (x0, y0, w, h) => !belegt.some((b) => x0 < b.x1 + 3 && x0 + w > b.x0 - 3 && y0 < b.y1 + 3 && y0 + h > b.y0 - 3);
    const nimm = (x0, y0, w, h) => belegt.push({ x0, y0, x1: x0 + w, y1: y0 + h });
    for (const g of reihe) {
      const [wx, wy] = iso(g.mitte.x + 0.5, g.mitte.y + 0.5);
      const s = weltZuSchirm(k, vw, vh, wx, wy);
      if (s.x < -120 || s.x > vw + 120 || s.y < -40 || s.y > vh + 40) continue;
      const sicht = this.sicht[g.index], besitz = this.besitzDe[g.index];
      const sel = gewaehlt === g;
      if (sicht === "nebel") {
        if (!platzFrei(s.x - 14, s.y - 14, 28, 28)) continue;
        nimm(s.x - 14, s.y - 14, 28, 28);
        ctx.fillStyle = "rgba(16,13,11,0.6)"; ctx.beginPath(); ctx.arc(s.x, s.y, 13, 0, 7); ctx.fill();
        ctx.strokeStyle = sel ? "#ffe9a0" : "rgba(169,154,130,0.7)"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "#cdbfa6"; ctx.font = `800 17px Nunito, sans-serif`; ctx.fillText("?", s.x, s.y + 1);
        continue;
      }
      const kopf = (besitz === "gesperrt" ? "🔒 " : g.themaDef.icon + " ") + g.name;
      const frei = bauplaetzeFrei(this.zustand, g.id), gesamt = g.bauplaetze.length;
      const zeile2 = gesamt && besitz !== "gesperrt" ? `Bauplätze ${frei}/${gesamt}` : "";
      ctx.font = `800 ${fs}px Nunito, sans-serif`;
      const w1 = ctx.measureText(kopf).width;
      ctx.font = `700 ${fs2}px Nunito, sans-serif`;
      const w2 = zeile2 ? ctx.measureText(zeile2).width : 0;
      const bw = Math.max(w1, w2) + 16, bh = zeile2 ? fs + fs2 + 12 : fs + 10;
      const x0 = s.x - bw / 2, y0 = s.y - bh / 2;
      if (!platzFrei(x0, y0, bw, bh)) {
        // kein Platz: nur Symbol-Plakette
        if (!platzFrei(s.x - 13, s.y - 13, 26, 26)) continue;
        nimm(s.x - 13, s.y - 13, 26, 26);
        ctx.beginPath(); ctx.arc(s.x, s.y, 12, 0, 7);
        ctx.fillStyle = "rgba(20,15,11,0.78)"; ctx.fill();
        ctx.strokeStyle = besitz === "spieler" ? "#e6bc52" : besitz === "gegner" ? "#c8503c" : "rgba(160,145,120,0.8)"; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.font = `13px Nunito, sans-serif`; ctx.fillStyle = "#f0e7d6";
        ctx.fillText(besitz === "gesperrt" ? "🔒" : g.themaDef.icon, s.x, s.y + 1);
        continue;
      }
      nimm(x0, y0, bw, bh);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x0, y0, bw, bh, 8); else ctx.rect(x0, y0, bw, bh);
      ctx.fillStyle = "rgba(20,15,11,0.74)"; ctx.fill();
      ctx.strokeStyle = sel ? "#ffe9a0" : besitz === "spieler" ? "#e6bc52" : besitz === "gegner" ? "#c8503c" : "rgba(160,145,120,0.7)";
      ctx.lineWidth = sel ? 2 : 1.4; ctx.stroke();
      ctx.font = `800 ${fs}px Nunito, sans-serif`;
      ctx.fillStyle = besitz === "gesperrt" ? "#9a90a8" : "#f0e7d6";
      ctx.fillText(kopf, s.x, y0 + 5 + fs / 2 + 1);
      if (zeile2) {
        ctx.font = `700 ${fs2}px Nunito, sans-serif`;
        ctx.fillStyle = frei ? "#e6bc52" : "#a99a82";
        ctx.fillText(zeile2, s.x, y0 + bh - 5 - fs2 / 2);
      }
    }
    ctx.restore();
  }
}
