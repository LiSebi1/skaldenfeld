// Feier beim Erreichen eines neuen Rangs im Freien Spiel: „Der Schild wird geschmiedet“ mit Raketen (gewählt von Sebastian am 26.12.2026).
// Durchscheinende Zeichenfläche über der echten Karte. Ein Tipp, Esc, Enter oder die Leertaste beendet sie sofort. Regeln, Farben und Aufteilung: ../logik/rangfeier.js.
import { t as tr, tx } from "../sprache.js";
import { FELDER } from "../logik/aufstiegdaten.js";
import { rangName } from "../logik/aufstieg.js";
import { trennbar } from "../logik/aufstieglage.js";
import { DAUER, AUSBLENDEN, SCHLAG, STEIGEN, RAKETEN, feierFarben, feierLage, feierTeilchen, feierKlaenge, nieten, ortVon } from "../logik/rangfeier.js";
import { spiele } from "./ton.js";

const TAU = Math.PI * 2, RUHE_BILD = 2.6, PIXEL_MAX = 3.2e6;   // PIXEL_MAX: auf großen, feinen Bildschirmen etwas gröber zeichnen, damit es flüssig bleibt
const TITEL = (gr) => `800 ${gr}px 'Grenze Gotisch', Georgia, serif`, TEXT = (gr) => `900 ${gr}px 'Nunito', system-ui, sans-serif`;
const kl = (x) => Math.max(0, Math.min(1, x)), st = (t, a, b) => kl((t - a) / (b - a)), aus = (x) => 1 - Math.pow(1 - x, 3);
const schwung = (x) => 1 + 2.9 * Math.pow(x - 1, 3) + 1.9 * Math.pow(x - 1, 2);
const rund = (x, l, o, b, h, r) => { x.beginPath(); x.moveTo(l + r, o); x.arcTo(l + b, o, l + b, o + h, r); x.arcTo(l + b, o + h, l, o + h, r); x.arcTo(l, o + h, l, o, r); x.arcTo(l, o, l + b, o, r); x.closePath(); };
const flaeche = (b, h, k) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(b * k)); c.height = Math.max(1, Math.ceil(h * k)); const x = c.getContext("2d"); x.scale(k, k); return [c, x]; };

// ---------- Teile des Bilds ----------
function schildMalen(x, r, F, rang, stufe) {   // Mitte = 0/0. stufe 0 = Rohling, 1 = Eisenrand, 2 = bemalt, 3 = Buckel mit Zahl
  x.save(); x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = r * 0.2; x.shadowOffsetY = r * 0.07; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fillStyle = "#1a120d"; x.fill(); x.restore();
  x.save(); x.beginPath(); x.arc(0, 0, r * 0.93, 0, TAU); x.clip();
  for (let i = -4; i < 4; i++) { x.fillStyle = i % 2 ? "#6b4a2c" : "#7a5735"; x.fillRect((i * r) / 4, -r, r / 4 + 1, 2 * r); x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect((i * r) / 4, -r, 2, 2 * r); }
  if (stufe >= 2) {
    for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, (i * TAU) / 4, ((i + 1) * TAU) / 4); x.closePath(); x.globalAlpha = 0.92; x.fillStyle = i % 2 ? F.tuch : "#f0e2c4"; x.fill(); }
    x.globalAlpha = 1; x.strokeStyle = "#1a100a"; x.lineWidth = r * 0.035; x.beginPath(); x.moveTo(-r, 0); x.lineTo(r, 0); x.moveTo(0, -r); x.lineTo(0, r); x.stroke();
    x.globalAlpha = 0.22; x.fillStyle = "#1a100a"; for (let i = -4; i < 4; i++) x.fillRect((i * r) / 4, -r, 2, 2 * r);
  }
  x.restore();
  if (stufe < 2) { x.beginPath(); x.arc(0, 0, r * 0.93, 0, TAU); x.fillStyle = stufe ? "rgba(20,10,5,.35)" : "rgba(20,10,5,.6)"; x.fill(); }
  const g = x.createLinearGradient(-r, -r, r, r); for (const [q, c] of [[0, F.hell], [0.35, F.mittel], [0.62, F.dunkel], [0.85, F.mittel], [1, F.hell]]) g.addColorStop(q, c);
  x.lineWidth = r * 0.13; x.strokeStyle = stufe >= 1 ? g : "#3a2c25"; x.beginPath(); x.arc(0, 0, r * 0.935, 0, TAU); x.stroke();
  x.lineWidth = 2.5; x.strokeStyle = "#140c08"; for (const q of [1, 0.87]) { x.beginPath(); x.arc(0, 0, r * q, 0, TAU); x.stroke(); }
  if (stufe >= 1) for (let i = 0, n = nieten(rang); i < n; i++) { const w = ((i + 0.5) / n) * TAU; x.beginPath(); x.arc(Math.cos(w) * r * 0.935, Math.sin(w) * r * 0.935, r * 0.034, 0, TAU); x.fillStyle = F.hell; x.fill(); x.lineWidth = 1.5; x.stroke(); }
  x.beginPath(); x.arc(0, 0, r * 0.5, 0, TAU); x.fillStyle = "#140c08"; x.fill(); x.beginPath(); x.arc(0, 0, r * 0.47, 0, TAU);
  if (stufe < 3) { x.fillStyle = "#3d3029"; x.fill(); return; }
  const b = x.createRadialGradient(-r * 0.16, -r * 0.2, 0, 0, 0, r * 0.5); for (const [q, c] of [[0, "#ffffff"], [0.28, F.hell], [0.75, F.mittel], [1, F.dunkel]]) b.addColorStop(q, c); x.fillStyle = b; x.fill();
  let gr = r * 0.82; x.font = TITEL(gr); const bz = x.measureText(rang).width; if (bz > r * 0.72) x.font = TITEL((gr *= (r * 0.72) / bz));   // zweistellige Ränge
  x.textAlign = "center"; x.textBaseline = "alphabetic"; const m = x.measureText(rang), y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  x.fillStyle = "rgba(255,255,255,.7)"; x.fillText(rang, 1.5, y + 2.5); x.fillStyle = "#1d120b"; x.fillText(rang, 0, y);
}
function hammer(x, L, winkel, a) {   // Drehpunkt rechts unten; bei winkel 0 trifft der Kopf die Schildmitte
  if (a <= 0) return;
  const px = L.x + L.r * 1.35, py = L.y + L.r * 0.95, l = Math.hypot(L.x - px, L.y - py), b = L.r * 0.13; x.save(); x.globalAlpha *= a; x.translate(px, py); x.rotate(Math.atan2(L.y - py, L.x - px) + winkel);
  let g = x.createLinearGradient(0, -b / 2, 0, b / 2); g.addColorStop(0, "#a9764a"); g.addColorStop(1, "#5d3a20"); x.fillStyle = g; x.strokeStyle = "#140c08"; x.lineWidth = 3; rund(x, -10, -b / 2, l + L.r * 0.14, b, b * 0.4); x.fill(); x.stroke();
  x.translate(l, -L.r * 0.06); const kb = L.r * 0.4, kh = L.r * 0.82; g = x.createLinearGradient(-kb / 2, 0, kb / 2, 0); g.addColorStop(0, "#8d979f"); g.addColorStop(0.4, "#dfe7ec"); g.addColorStop(1, "#59636b"); x.fillStyle = g; rund(x, -kb / 2, -kh * 0.72, kb, kh, 8); x.fill(); x.stroke();
  x.fillStyle = "rgba(20,12,8,.55)"; x.fillRect(-kb / 2 + 2, -kh * 0.3, kb - 4, 4); x.fillRect(-kb / 2 + 2, -kh * 0.52, kb - 4, 4); x.restore();
}
function hammerWinkel(t) {
  if (t > SCHLAG[2]) return 0.8 * aus(st(t, SCHLAG[2] + 0.06, SCHLAG[2] + 0.32));
  for (const [i, s] of SCHLAG.entries()) { const vor = i ? SCHLAG[i - 1] : 0.1; if (t > vor && t <= s) { const q = (t - vor) / (s - vor); return q < 0.62 ? (i ? 0.95 * aus(q / 0.62) : 0.95) : 0.95 * (1 - Math.pow((q - 0.62) / 0.38, 2)); } }
  return 0.95;
}
function umrandet(x, text, mx, y, font, breite, dick, farbe) {
  x.font = font(100); const gr = Math.min(breite.gr, (100 * breite.max) / x.measureText(text).width); x.font = font(gr); x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.lineJoin = "round"; x.lineWidth = dick; x.strokeStyle = "rgba(14,8,5,.92)"; x.strokeText(text, mx, y); x.fillStyle = farbe(gr); x.fillText(text, mx, y);
}
function karteMalen(f, bild, F, kb, kh, k) {   // eine Kachel „neues Feld“, einmal vorgezeichnet
  const R = 12, [c, x] = flaeche(kb + 2 * R, kh + 2 * R, k); x.translate(R + kb / 2, R + kh / 2);
  const v = x.createLinearGradient(0, -kh / 2, 0, kh / 2); v.addColorStop(0, F.dunkel); v.addColorStop(1, "#1c1411"); rund(x, -kb / 2, -kh / 2, kb, kh, 12);
  x.save(); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 10 * k; x.shadowOffsetY = 3 * k; x.fillStyle = v; x.fill(); x.restore(); x.lineWidth = 2; x.strokeStyle = F.mittel; x.stroke();
  let fs = Math.min(15, Math.max(12, kb * 0.145)); x.font = TEXT(fs); x.textAlign = "center"; x.textBaseline = "alphabetic"; const name = tx(f, "name"), passt = (s) => x.measureText(s).width <= kb - 7;
  const worte = name.split(" ").flatMap((w) => (passt(w) ? [w] : trennbar(w, "- ").split(" "))), zl = [];
  for (const w of worte) { const alt = zl[zl.length - 1]; if (alt && !alt.endsWith("-") && passt(alt + " " + w)) zl[zl.length - 1] = alt + " " + w; else zl.push(w); }
  const breit = Math.max(...zl.map((s) => x.measureText(s).width)); if (breit > kb - 7) x.font = TEXT((fs *= (kb - 7) / breit));
  const zh = fs * 1.08, bh = kh - Math.max(2, zl.length) * zh - 15, q = Math.min((kb - 16) / bild.naturalWidth, bh / bild.naturalHeight), bb = bild.naturalWidth * q, hh = bild.naturalHeight * q;
  x.imageSmoothingQuality = "high"; x.drawImage(bild, -bb / 2, -kh / 2 + 7 + (bh - hh) / 2, bb, hh);
  x.fillStyle = "#f8efdc"; zl.forEach((s, j) => x.fillText(s, 0, kh / 2 - 7 - (zl.length - 1 - j) * zh - (zl.length === 1 ? zh * 0.45 : 0)));
  return { c, b: kb + 2 * R, h: kh + 2 * R };
}

// o: { rang, bild(feld) → Bildadresse, onEnde() – genau einmal, sobald die Feier vorbei ist oder weggetippt wurde }
let laufend = null;
export function zeigeRangfeier({ rang, bild, onEnde }) {
  laufend?.();
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches, F = feierFarben(rang), felder = FELDER.filter((f) => f.rang === rang), titel = rangName(rang), vorher = document.activeElement;
  const cv = document.createElement("canvas"), sagt = document.createElement("div"), box = document.createElement("div");
  box.id = "rangfeier"; box.tabIndex = -1; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", tr("Rang ", "Rank ") + rang + ": " + titel);
  box.style.cssText = "position:fixed;inset:0;z-index:47;overflow:hidden;cursor:pointer;outline:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;padding:var(--sat) var(--sar) var(--sab) var(--sal)";
  cv.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:block"; cv.setAttribute("aria-hidden", "true");
  sagt.setAttribute("role", "status"); sagt.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"; const still = document.createElement("style"); still.textContent = ".pause-schild{display:none!important}";   // das Spiel steht, aber das Pause-Schild gehört nicht ins Bild
  box.append(still, cv, sagt); document.body.append(box); box.focus({ preventScroll: true });
  const bilder = felder.map((f) => { const i = new Image(); i.src = bild(f); return i; });
  for (const s of [TITEL(80), TEXT(20)]) document.fonts?.load(s, titel).catch(() => {});
  const x = cv.getContext("2d"), klaenge = feierKlaenge(ruhig); let w = 0, h = 0, k = 1, lage, teilchen, lager, t = 0, letzt = 0, lauf = 0, fertig = false, gemalt = false;

  function einrichten() {
    w = box.clientWidth || innerWidth; h = box.clientHeight || innerHeight; k = Math.min(2, devicePixelRatio || 1, Math.sqrt(PIXEL_MAX / (w * h))); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const s = getComputedStyle(box), px = (n) => parseFloat(s[n]) || 0;
    lage = feierLage(w, h, felder.length, { oben: px("paddingTop"), unten: px("paddingBottom"), links: px("paddingLeft"), rechts: px("paddingRight") });
    teilchen = ruhig ? [] : feierTeilchen(rang, w, h, lage, F); lager = { schein: {}, schild: [], karte: [] }; gemalt = false;
  }
  const schein = (farbe) => lager.schein[farbe] ||= (() => { const [c, q] = flaeche(64, 64, 1), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(0.09, farbe); g.addColorStop(0.5, farbe + "55"); g.addColorStop(1, farbe + "00"); q.fillStyle = g; q.fillRect(0, 0, 64, 64); return c; })();
  const schild = (stufe) => lager.schild[stufe] ||= (() => { const r = lage.schild.r, [c, q] = flaeche(r * 2.6, r * 2.6, k); q.translate(r * 1.3, r * 1.3); schildMalen(q, r, F, rang, stufe); return c; })();

  function funken() {
    x.save(); x.globalCompositeOperation = "lighter"; x.lineCap = "round";
    RAKETEN.forEach(([t0, px, py], i) => {   // aufsteigende Rakete mit Schweif
      const z = (t - t0 + STEIGEN) / STEIGEN, zx = w * px, zy = h * py * (h > w ? 0.85 : 1); if (z <= 0) return;
      if (z < 1) for (let j = 0; j < 7; j++) { const q = aus(Math.max(0, z - j * 0.04)), s = j ? 13 - j : 20, u = zx + (px < 0.5 ? 1 : -1) * w * 0.05 * (1 - q); x.globalAlpha = 1 - j / 8; x.drawImage(schein("#ffcf7a"), u - s / 2, h + 20 + (zy - h - 20) * q - s / 2, s, s); }
      const b = t - t0; if (b > 0 && b < 0.3) { const s = Math.min(420, w * 0.7) * (0.5 + b * 2); x.globalAlpha = (1 - b / 0.3) * 0.7; x.drawImage(schein(i % 2 ? "#ffc23c" : F.funken[0]), zx - s / 2, zy - s / 2, s, s); }
    });
    for (const p of teilchen) {
      const z = t - p.t0; if (z < 0 || z > p.leben) continue;
      const r = 1 - z / p.leben, a = Math.min(1, r * 1.7) * (r < 0.4 ? 0.6 + 0.4 * Math.sin(z * 60 + p.x) : 1), [px, py] = ortVon(p, z), [qx, qy] = ortVon(p, Math.max(0, z - p.spur)), s = p.gr * 6;
      x.globalAlpha = a * 0.85; x.strokeStyle = p.farbe; x.lineWidth = p.gr; x.beginPath(); x.moveTo(qx, qy); x.lineTo(px, py); x.stroke(); x.globalAlpha = a; x.drawImage(schein(p.farbe), px - s / 2, py - s / 2, s, s);
    }
    x.restore();
  }
  function malen(t, ruhe) {
    const L = lage.schild, auf = ruhe ? 1 : aus(st(t, 0, 0.25)); let ruck = 0, gr = ruhe ? 1 : 0.55 + 0.45 * schwung(st(t, 0, 0.28)), stufe = 0, glut = 0.75;
    for (const [i, s] of SCHLAG.entries()) if (t >= s) { stufe = i + 1; glut = 0.75 - stufe * 0.2; const d = t - s; if (!ruhe && d < 0.3) { glut += 0.6 * (1 - d / 0.3); if (d < 0.22) ruck = (1 - d / 0.22) * (i === 2 ? 9 : 5); if (d < 0.16) gr *= 1 - 0.06 * (1 - d / 0.16); } }
    if (stufe === 3) glut = 0.9 * (1 - st(t, SCHLAG[2], SCHLAG[2] + 0.45));
    x.setTransform(k, 0, 0, k, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, w, h);
    const g = x.createRadialGradient(L.x, L.y, 0, L.x, L.y, Math.max(w, h) * 0.75); g.addColorStop(0, `rgba(58,24,8,${0.6 * auf})`); g.addColorStop(0.5, `rgba(20,11,8,${0.76 * auf})`); g.addColorStop(1, `rgba(10,7,7,${0.84 * auf})`); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.save(); x.translate(Math.sin(t * 90) * ruck, Math.cos(t * 77) * ruck);
    if (stufe === 3) {   // Strahlen hinter dem fertigen Schild
      x.save(); x.globalCompositeOperation = "lighter"; x.translate(L.x, L.y); x.rotate(ruhe ? 0.1 : t * 0.12); x.globalAlpha = 0.34 * aus(st(t, SCHLAG[2], SCHLAG[2] + 0.5)); const R = L.r * 2.5, v = x.createRadialGradient(0, 0, L.r * 0.8, 0, 0, R); v.addColorStop(0, F.mittel); v.addColorStop(1, F.dunkel + "00"); x.fillStyle = v;
      x.beginPath(); for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; x.moveTo(0, 0); x.lineTo(Math.cos(q - 0.1) * R, Math.sin(q - 0.1) * R); x.lineTo(Math.cos(q + 0.1) * R, Math.sin(q + 0.1) * R); x.closePath(); } x.fill(); x.restore();
    }
    x.save(); x.globalAlpha = ruhe ? 1 : st(t, 0, 0.12); x.translate(L.x, L.y); x.scale(gr, gr); x.drawImage(schild(stufe), -L.r * 1.3, -L.r * 1.3, L.r * 2.6, L.r * 2.6);
    x.globalCompositeOperation = "lighter"; x.beginPath(); x.arc(0, 0, L.r, 0, TAU);
    if (glut > 0) { const q = Math.min(1, glut), v = x.createRadialGradient(0, 0, 0, 0, 0, L.r); v.addColorStop(0, `rgba(255,180,80,${q})`); v.addColorStop(0.5, `rgba(255,90,20,${q * 0.75})`); v.addColorStop(1, `rgba(170,30,0,${q * 0.5})`); x.fillStyle = v; x.fill(); }
    const gz = ruhe ? 0 : st(t, 1.75, 2.35); if (gz > 0 && gz < 1) { x.clip(); x.rotate(-0.5); const q = L.r * (3 * gz - 1.5), b = L.r * 0.3, v = x.createLinearGradient(q - b, 0, q + b, 0); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.5, "rgba(255,255,255,.6)"); v.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = v; x.fillRect(q - b, -L.r * 1.5, 2 * b, L.r * 3); }   // Lichtstreif
    x.restore();
    if (!ruhe) {
      if (t < 1.5) hammer(x, L, hammerWinkel(t), st(t, 0.05, 0.2) * (1 - st(t, 1.32, 1.5)));
      const d = t - SCHLAG[2]; if (d > 0 && d < 0.6) { x.save(); x.globalCompositeOperation = "lighter"; x.globalAlpha = 1 - d / 0.6; x.strokeStyle = F.hell; x.lineWidth = 16 * (1 - d / 0.6) + 1; x.beginPath(); x.arc(L.x, L.y, L.r + aus(d / 0.6) * Math.max(w, h) * 0.5, 0, TAU); x.stroke(); x.restore(); }
      funken();
    }
    felder.forEach((f, i) => {   // die neuen Felder fliegen aus dem Schild an ihren Platz
      const q = ruhe ? 1 : st(t, 1.5 + i * 0.06, 1.84 + i * 0.06), B = bilder[i]; if (!q || !B.complete || !B.naturalWidth) return;
      const c = lager.karte[i] ||= karteMalen(f, B, F, lage.kb, lage.kh, k), e = aus(q), z = lage.karten[i], s = 0.3 + 0.7 * e, mx = L.x + (z.x - L.x) * e, my = L.y + (z.y - L.y) * e - Math.sin(e * Math.PI) * 40;
      x.globalAlpha = Math.min(1, q * 2.4); x.drawImage(c.c, mx - (c.b * s) / 2, my - (c.h * s) / 2, c.b * s, c.h * s);
    });
    const a = ruhe ? 1 : st(t, 1.3, 1.6), N = lage.name, H = lage.hinweis;
    if (a > 0) { x.save(); x.globalAlpha = a; x.translate(0, (1 - aus(a)) * 20); umrandet(x, titel, N.x, N.y, TITEL, { gr: N.gr, max: (lage.quer && felder.length ? w * 0.4 : w * 0.9) }, 10, (q) => { const v = x.createLinearGradient(0, N.y - q * 0.7, 0, N.y); v.addColorStop(0, "#fff"); v.addColorStop(0.45, F.hell); v.addColorStop(1, F.mittel); return v; }); x.restore(); }
    const b = !felder.length ? 0 : ruhe ? 1 : st(t, 1.5, 1.7); if (b > 0) { x.save(); x.globalAlpha = b; umrandet(x, tr("Das kannst du jetzt freischalten", "Now you can unlock"), H.x, H.y, TEXT, { gr: H.gr, max: lage.quer ? w * 0.5 : w * 0.9 }, 5, () => "#fbf1dc"); x.restore(); }
    x.restore();
  }

  function takt(jetzt) {
    if (fertig) return;
    t += letzt ? Math.min(0.25, Math.max(0, (jetzt - letzt) / 1000)) : 0; letzt = jetzt;   // im Hintergrund steht auch die Feier still
    if (t >= DAUER) return ende();
    try {
      while (klaenge.length && t >= klaenge[0].t) { const s = klaenge.shift(); if (t - s.t < 0.3) spiele(s.stimme, { laut: s.laut, hoehe: s.hoehe, pan: s.pan, bus: s.bus || "effekte" }); }
      if (!ruhig) malen(t, false); else if (!gemalt) { malen(RUHE_BILD, true); gemalt = bilder.every((b) => b.complete) && t > 0.6; }   // ruhig: ein stehendes Bild, nur ein- und ausgeblendet
      cv.style.opacity = String((ruhig ? st(t, 0, 0.5) : 1) * (1 - st(t, DAUER - AUSBLENDEN, DAUER)));
    } catch (f) { console.warn("Rang-Feier abgebrochen:", f); return ende(); }   // nie das Spiel anhalten, weil ein Bild misslingt
    lauf = requestAnimationFrame(takt);
  }
  const groesse = () => { if (!fertig) einrichten(); };
  const taste = (e) => { e.stopPropagation(); if (e.type === "keydown" && !e.repeat && t > 0.15 && ["Escape", "Enter", "Space", "NumpadEnter"].includes(e.code)) ende(); if (e.code === "Space" || e.code === "Tab" || e.code === "Enter") e.preventDefault(); };
  function ende() {
    if (fertig) return; fertig = true; laufend = null; cancelAnimationFrame(lauf);
    window.removeEventListener("resize", groesse); document.removeEventListener("keydown", taste, true); document.removeEventListener("keyup", taste, true);
    box.remove(); cv.width = cv.height = 1; lager = null; teilchen = null; vorher?.focus?.({ preventScroll: true }); onEnde?.();
  }
  box.addEventListener("click", () => { if (t > 0.25) ende(); });   // erst nach einer Viertelsekunde: ein Doppeltipp auf „Freischalten“ soll die Feier nicht gleich beenden
  window.addEventListener("resize", groesse); document.addEventListener("keydown", taste, true); document.addEventListener("keyup", taste, true);
  laufend = ende; try { einrichten(); } catch (f) { console.warn("Rang-Feier nicht möglich:", f); ende(); return ende; }
  lauf = requestAnimationFrame(takt);
  setTimeout(() => { if (!fertig) sagt.textContent = tr("Rang ", "Rank ") + rang + tr(" erreicht: ", " reached: ") + titel + ". " + (felder.length ? tr("Das kannst du jetzt freischalten: ", "Now you can unlock: ") + felder.map((f) => tx(f, "name")).join(", ") + "." : ""); }, 60);
  return ende;
}
