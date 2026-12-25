// Gang des Frostherzes (Wunsch Sebastian 25.12.2026: „er läuft nicht zurück, es sieht aus, als würde er schweben“).
// Schritt nach dem wirklich zurückgelegten Weg am Boden: Die Tatzen stehen fest, bis sie wieder abheben. Läuft es vom Betrachter weg,
// sieht man den Rücken. Dazu Schneestaub beim Aufsetzen und Spuren. Nur Darstellung, x/y sind Kartenbild-Punkte (iso, 32 × 16 je Kachel).
import { TATZEN, tatze, staubring } from "./frostbestie.js";

const SCHRITT = 1.5;                       // Kacheln je Schrittfolge bei Kartengröße 32; größer gezeichnet → längere Schritte
const DREH_S = 0.42, SPUR_S = 9, STAUB_S = 0.7, STAND = 0.62;
const TAU = Math.PI * 2;

export class BestienGang {
  constructor() { this.m = new Map(); this.spuren = []; }
  // h = gezeichnete Höhe; jetzt in ms. Ergebnis für zeichneFrostbestie({ lauf })
  schritt(id, x, y, h, jetzt) {
    let s = this.m.get(id);
    const weit = s ? Math.hypot(x - s.x, y - s.y) : 1e9, dt = s ? (jetzt - s.t) / 1000 : 0;
    if (!s || weit > 60 || dt < 0 || dt > 3) { s = { x, y, t: jetzt, phase: 0, amp: 0, ux: 0.7, uy: 0.7, ruecken: false, dreh: 1, unten: TATZEN.map(() => true) }; this.m.set(id, s); return this._aus(s, h); }
    if (dt === 0) return this._aus(s, h);
    const a = (x - s.x) / 16, b = (y - s.y) / 8, gx = (a + b) / 2, gy = (b - a) / 2, g = Math.hypot(gx, gy), k = h / 32, L = SCHRITT * Math.sqrt(k), tempo = g / dt;
    const laeuft = tempo > 0.05;
    if (laeuft) {
      const n = Math.min(1, dt * 8); s.ux += (gx / g - s.ux) * n; s.uy += (gy / g - s.uy) * n;
      s.phase += g / L;
      const hoch = y - s.y, r = s.ruecken ? hoch < 0.35 * Math.abs(x - s.x) : hoch < -0.12 * Math.abs(x - s.x);   // mit Spielraum, damit nichts hin und her klappt
      if (r !== s.ruecken) { s.ruecken = r; s.dreh = 1 - s.dreh; }
    } else if (s.ruecken) { s.steht = (s.steht || 0) + dt; if (s.steht > 0.5) { s.ruecken = false; s.dreh = 1 - s.dreh; } }
    if (laeuft) s.steht = 0;
    s.dreh = Math.min(1, s.dreh + dt / DREH_S);
    s.amp += ((laeuft ? 1 : 0) - s.amp) * Math.min(1, dt * 7); if (s.amp < 0.01) s.amp = 0;
    s.x = x; s.y = y; s.t = jetzt;
    const aus = this._aus(s, h);
    TATZEN.forEach(([tx, , ph], i) => {   // Aufsetzen: Spur und Staub
      const p = (((s.phase + ph) % 1) + 1) % 1, unten = p < STAND;
      if (unten && !s.unten[i] && s.amp > 0.4) { const q = tatze(p), kk = h / 100; this.spuren.push({ x: x + (tx + q.v * aus.fx) * kk, y: y + q.v * aus.fy * kk, t: jetzt, k: kk }); if (this.spuren.length > 60) this.spuren.shift(); }
      s.unten[i] = unten;
    });
    return aus;
  }
  _aus(s, h) {
    const kk = h / 100, halb = (SCHRITT * Math.sqrt(h / 32) * STAND) / 2, w = Math.hypot(s.ux, s.uy) || 1, ux = s.ux / w, uy = s.uy / w;
    // Umdrehen: erst schmal (Seite), in der Mitte wechselt die Ansicht
    const mitte = s.dreh < 0.5, breit = 1 - 0.42 * Math.sin(Math.PI * s.dreh);
    return { phase: s.phase, amp: s.amp, fx: ((ux - uy) * 16 * halb) / kk, fy: ((ux + uy) * 8 * halb) / kk, ruecken: mitte ? !s.ruecken : s.ruecken, breit };
  }
  hatEffekte(jetzt) { this.spuren = this.spuren.filter((q) => jetzt - q.t < SPUR_S * 1000 && jetzt >= q.t); return this.spuren.length > 0; }
  zeichneSpuren(c, jetzt) {   // liegen am Boden, unter allen Figuren
    for (const q of this.spuren) { const a = (jetzt - q.t) / 1000; c.fillStyle = `rgba(70,104,134,${0.42 * Math.min(1, (SPUR_S - a) / 3)})`; c.beginPath(); c.ellipse(q.x, q.y, 14 * q.k, 6.5 * q.k, 0, 0, TAU); c.fill(); }
  }
  zeichneStaub(c, jetzt) {
    for (const q of this.spuren) { const a = (jetzt - q.t) / 1000 / STAUB_S; if (a >= 1) continue; c.save(); c.translate(q.x, q.y); c.scale(q.k, q.k); staubring(c, 0, 0, Math.max(0.01, a), 13); c.restore(); }
  }
}
