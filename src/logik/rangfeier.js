// Feier beim Erreichen eines neuen Rangs: „Der Schild wird geschmiedet“ mit Raketen (gewählt von Sebastian am 26.12.2026).
// Reine Rechnung (Zeitplan, Farben, Aufteilung des Bildschirms, Teilchen, Klänge) – gezeichnet wird in ../darstellung/rangfeier.js.
import { RAENGE } from "./aufstiegdaten.js";

export const DAUER = 4, AUSBLENDEN = 0.35;
export const SCHLAG = [0.42, 0.78, 1.18];   // drei Hammerschläge: Eisenrand, Bemalung, Buckel mit der Rangzahl
export const STEIGEN = 0.42;                // so lange fliegt eine Rakete, bis sie platzt
// Raketen: Zeitpunkt des Platzens, Ort als Anteil von Breite und Höhe
export const RAKETEN = [[1.45, 0.2, 0.22], [1.62, 0.8, 0.2], [2.12, 0.12, 0.36], [2.32, 0.88, 0.34], [2.78, 0.27, 0.13], [2.96, 0.74, 0.14]];
export const TEILCHEN_MAX = 250;            // nie mehr gleichzeitig zu sehen
const TAU = Math.PI * 2;

// ---------- Farben ----------
const zahl = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mische = (a, b, k) => "#" + zahl(a).map((v, i) => Math.round(v + (zahl(b)[i] - v) * k).toString(16).padStart(2, "0")).join("");
// hell/mittel/dunkel = Metall und Schrift, tuch = Bemalung, funken = Raketen. Fehlt „feier“ (oder der ganze Rang) in den Daten, wird aus den Farben des Baums abgeleitet.
export function feierFarben(rang, raenge = RAENGE) {
  const r = raenge[rang - 1] || raenge[raenge.length - 1], [mittel, dunkel] = r.farben, e = r.feier || {};
  return { mittel, dunkel, hell: e.hell || mische(mittel, "#ffffff", 0.6), tuch: e.tuch || mische(mittel, dunkel, 0.6), funken: e.funken?.length ? e.funken : [mittel, mische(mittel, "#ffffff", 0.35), "#ffc23c", mische(mittel, "#ffffff", 0.7)] };
}
// Nieten am Schildrand: vier je Rang, ab Rang 10 wird der Rand nicht mehr voller
export const nieten = (rang) => 4 * Math.max(1, Math.min(10, rang));

// ---------- Aufteilung des Bildschirms (CSS-Pixel) ----------
// rand = Kerbe, Statuszeile usw. Ergebnis: schild {x,y,r}, name/hinweis {x,y,gr}, karten [{x,y}] (Mitte), kb × kh
export function feierLage(w, h, n, rand = {}) {
  const { oben = 0, unten = 0, links = 0, rechts = 0 } = rand, bw = w - links - rechts, bh = h - oben - unten, reihen = (je) => Math.ceil(n / je);
  const lege = (je, mx, y0, kb, kh, l) => Array.from({ length: n }, (_, i) => { const z = Math.floor(i / je), inZ = Math.min(je, n - z * je); return { x: mx + ((i % je) - (inZ - 1) / 2) * (kb + l), y: y0 + z * (kh + l) + kh / 2 }; });
  if (h <= 500 && w > h) {   // Handy quer: links der Schild, rechts die neuen Felder
    const lb = n ? bw * 0.42 : bw, r = Math.min(bh * 0.29, lb * 0.36), gr = r * 0.52, x = links + lb / 2, y = oben + (bh - 2 * r - gr * 1.3) / 2 + r, l = 8, breit = bw - lb - 14, frei = bh - 62;
    let je = Math.min(4, Math.max(1, n)), kb, kh;
    for (; ; je++) { kb = Math.min(122, (breit - (je - 1) * l) / je); kh = Math.min(kb * 1.12, (frei - (reihen(je) - 1) * l) / Math.max(1, reihen(je))); if (kh >= 64 || je >= n) break; }
    const hoch = 34 + reihen(je) * (kh + l) - l, ky = oben + (bh - hoch) / 2, mx = links + lb + breit / 2;
    return { quer: true, schild: { x, y, r }, name: { x, y: y + r + gr * 0.95, gr }, hinweis: { x: mx, y: ky + 18, gr: 16 }, karten: lege(je, mx, ky + 34, kb, kh, l), kb, kh };
  }
  const weit = w >= 700, l = weit ? 12 : 6, seite = weit ? 40 : 14, x = links + bw / 2; let je = weit && w >= h ? 7 : 4, k = 1, a;
  const rechne = () => {
    const r = Math.min(bw * 0.29, bh * (weit ? 0.2 : 0.17), 175) * k, gr = r * 0.54, kb = Math.min(122, (bw - 2 * seite - (je - 1) * l) / je), kh = kb * (weit ? 1.05 : 1.15) * Math.max(0.72, k), z = reihen(je);
    return { r, gr, kb, kh, hoch: 2 * r + gr * 1.15 + (n ? 62 + z * (kh + l) - l : 0) };
  };
  for (a = rechne(); a.hoch > bh - 20 && k > 0.45; a = rechne()) k -= 0.05;
  for (; a.hoch > bh - 20 && je < n; a = rechne()) je++;
  const y = oben + Math.max(10, (bh - a.hoch) * 0.42) + a.r, ny = y + a.r + a.gr * 0.98, hy = ny + 44;
  return { quer: false, schild: { x, y, r: a.r }, name: { x, y: ny, gr: a.gr }, hinweis: { x, y: hy, gr: weit ? 20 : 16 }, karten: lege(je, x, hy + 18, a.kb, a.kh, l), kb: a.kb, kh: a.kh };
}

// ---------- Teilchen (feste Saat: jedes Bild hängt nur von der Zeit ab) ----------
function zufall(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const teil = (t0, x, y, vx, vy, leben, farbe, gr, g, k, spur) => ({ t0, x, y, vx, vy, leben, farbe, gr, g, k, spur });
// Ort eines Teilchens z Sekunden nach seinem Start (Luftwiderstand k, Schwerkraft g)
export function ortVon(p, z) { const e = 1 - Math.exp(-p.k * z); return [p.x + (p.vx * e) / p.k, p.y + (p.vy * e) / p.k + p.g * (z / p.k - e / (p.k * p.k))]; }
export function feierTeilchen(rang, w, h, lage, F = feierFarben(rang)) {
  const r = zufall(21 + rang), L = lage.schild, M = Math.max(0.68, Math.min(1, Math.min(w, h * 1.5) / 1150)), l = [];
  SCHLAG.forEach((t0, i) => {
    for (let k = 0, n = [40, 48, 84][i]; k < n; k++) {
      const a = -Math.PI / 2 + (r() - 0.5) * (i === 2 ? TAU : 3.9), s = (320 + 760 * r()) * M * (i === 2 ? 1.25 : 1);
      l.push(teil(t0, L.x + (r() - 0.5) * 30, L.y + (r() - 0.5) * 20, Math.cos(a) * s, Math.sin(a) * s, 0.45 + 0.7 * r(), ["#ffd27a", "#ff9a3c", "#fff1c4", i === 2 ? F.hell : "#ffb14e"][(r() * 4) | 0], 1.6 + 1.6 * r(), 620 * M, 2, 0.045));
    }
  });
  for (let k = 0; k < 28; k++) l.push(teil(1.25 + r() * 1.9, w * r(), h * (0.75 + 0.3 * r()), (r() - 0.5) * 50, -120 - 130 * r(), 1.5, "#ff9a3c", 1.6, -30, 0.7, 0.03));   // Glut steigt auf
  RAKETEN.forEach(([t0, px, py], i) => {
    const y = h * py * (h > w ? 0.85 : 1);
    for (let k = 0; k < 34; k++) { const a = (k / 34) * TAU + r() * 0.1, s = 800 * M * Math.sqrt(0.1 + 0.9 * r()); l.push(teil(t0, w * px, y, Math.cos(a) * s, Math.sin(a) * s - 20, 0.8 + 0.4 * r(), i % 2 ? "#ffc23c" : F.funken[(i / 2) % F.funken.length], M > 0.9 ? 3.2 : 2.5, 110 * M, 2.4, 0.15)); }
  });
  return l;
}
export const sichtbar = (liste, t) => liste.reduce((n, p) => n + (t >= p.t0 && t <= p.t0 + p.leben ? 1 : 0), 0);

// ---------- Klänge: vorhandene Stimmen aus tonstimmen.js ----------
// Drei Ambossschläge, der dritte tiefer und mit Wucht; Raketen nur leise; zum Rangnamen das bekannte Ziel-Motiv. Die ruhige Fassung behält nur das Motiv.
export function feierKlaenge(ruhig = false) {
  const motiv = { t: 1.4, stimme: "ziel", laut: 0.9, hoehe: 1, bus: "ui" };
  if (ruhig) return [{ ...motiv, t: 0.2 }];
  const l = [{ t: SCHLAG[0], stimme: "amboss", laut: 0.8, hoehe: 1 }, { t: SCHLAG[1], stimme: "amboss", laut: 0.85, hoehe: 1.06 }, { t: SCHLAG[2], stimme: "amboss", laut: 1, hoehe: 0.62 }, { t: SCHLAG[2], stimme: "fall", laut: 0.7, hoehe: 1 }, motiv];
  RAKETEN.forEach(([t0, px], i) => { const pan = (px - 0.5) * 1.2; l.push({ t: t0 - STEIGEN, stimme: "pfeilAb", laut: 0.12, hoehe: 1.3 + (i % 3) * 0.12, pan }, { t: t0, stimme: "treffer", laut: 0.28, hoehe: 0.8 + (i % 3) * 0.1, pan }, { t: t0 + 0.12, stimme: "knistern", laut: 0.3, hoehe: 1, pan }); });
  return l.sort((a, b) => a.t - b.t);
}
