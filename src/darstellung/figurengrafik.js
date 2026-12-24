// Figurengrafik der Heerfahrt: Siedler, Rehe, Lagerfeuer, Bäume (fällen/Stumpf/Setzling) und Pfeile.
// Alles wird in WELTKOORDINATEN gezeichnet (Kamera/Zoom sind beim Aufruf schon gesetzt).
// (sx, sy) = Bodenpunkt unter den Füßen bzw. Mitte des Objekts am Boden.
// Keine Bilder, keine Schatten-Blur, keine Verläufe, kein getImageData. Der Canvas-Zustand bleibt unverändert.

import { julSchmuck, zeichneMuetze } from "./julschmuck.js";
import { julMuetzeFuer } from "../logik/weihnachten.js";

const KONTUR = "rgba(30,18,10,0.85)";
const HAUT = "#e8b98c";

// Kleidung 0..7: Kittel, Hose, Haar, Bart-Flag (erdig-nordisch, gut unterscheidbar)
const KLEIDER = [
  { k: "#b04a36", h: "#5b4630", haar: "#d9a441", bart: 1 }, // rot, blond
  { k: "#3f6aa0", h: "#4d3d2c", haar: "#5a3520", bart: 0 }, // blau, braun
  { k: "#5c8a3c", h: "#5a4a34", haar: "#b8581f", bart: 1 }, // grün, rotblond
  { k: "#c9a54a", h: "#4a3b2a", haar: "#2d2118", bart: 0 }, // ocker, dunkel
  { k: "#8a8a8f", h: "#4b4136", haar: "#7a4a2a", bart: 1 }, // grau, braun
  { k: "#7a4a8a", h: "#4a3a30", haar: "#e0c27a", bart: 0 }, // violett, hell
  { k: "#d8d0bd", h: "#5a4a38", haar: "#3a2a1c", bart: 1 }, // leinen, dunkel
  { k: "#a8663a", h: "#443626", haar: "#cfcfc8", bart: 1 }, // lehm, grau
];
// Rabenclan (Gegner): dunkle Kittel in Schwarz/Blutrot, rote Schärpe statt Ledergürtel – klar von deinen Siedlern zu unterscheiden
const KLEIDER_RABEN = [
  { k: "#2a2326", h: "#1e1a1a", haar: "#15110f", bart: 1, guertel: "#c8402e" }, // schwarz
  { k: "#6e1f1c", h: "#2a201c", haar: "#2b1d14", bart: 0, guertel: "#1a1414" }, // blutrot
  { k: "#3a3036", h: "#221c1c", haar: "#8a8a86", bart: 1, guertel: "#c8402e" }, // rabengrau
  { k: "#541a1a", h: "#241c18", haar: "#0f0c0b", bart: 1, guertel: "#1a1414" }, // dunkelrot
];

// Bodenschatten (kräftig) + heller Bodenring + zarter heller Hof hinter dem Körper (h = Körperhöhe, 0 = keiner),
// damit sich Figuren und Tiere vom Grün/Wald abheben. Billig: nur Ellipsen, kein Blur.
// Hafenarbeiter der Händler: gedeckte Erdfarben (Leinen, Lehm, Moosgrün, Braun), schlichte Ledergürtel
const KLEIDER_HAENDLER = [
  { k: "#8b7355", h: "#4a3d2e", haar: "#3a2a1c", bart: 1 },
  { k: "#6f7a55", h: "#43392b", haar: "#8a6a3a", bart: 0 },
  { k: "#a39274", h: "#4d4034", haar: "#2d2118", bart: 1 },
  { k: "#7a5f4a", h: "#3f3428", haar: "#b0a898", bart: 1 },
];

function schattenOval(c, rx, ry, a, h = 0) {
  c.fillStyle = "rgba(0,0,0," + Math.min(0.5, a * 1.5) + ")";
  c.beginPath(); c.ellipse(0, 0.6, rx, ry, 0, 0, 7); c.fill();
  c.strokeStyle = "rgba(255,248,215,0.55)"; c.lineWidth = 0.6;
  c.beginPath(); c.ellipse(0, 0.6, rx + 0.9, ry + 0.5, 0, 0, 7); c.stroke();
  if (h > 0) { c.fillStyle = "rgba(255,250,225,0.14)"; c.beginPath(); c.ellipse(0, -h * 0.5, rx * 0.8, h * 0.62, 0, 0, 7); c.fill(); }
}

// dicke dunkle Linie + farbige Linie darüber (Kontur ohne Extra-Geometrie)
function strich(c, pfad, farbe, breite) {
  c.beginPath(); pfad(); c.lineWidth = breite + 0.9; c.strokeStyle = KONTUR; c.stroke();
  c.lineWidth = breite; c.strokeStyle = farbe; c.stroke();
}

// ------------------------------------------------------------------ Siedler
function werkzeug(c, name, hx, hy, ang, L, auf = 0.35) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const ex = hx + dx * L, ey = hy + dy * L; // Ende des Stiels
  const nx = -dy, ny = dx;                  // Normale
  c.lineCap = "round";
  if (name === "axt") {
    strich(c, () => { c.moveTo(hx - dx, hy - dy); c.lineTo(ex, ey); }, "#8a5e34", 0.9);
    c.fillStyle = "#c9ced4"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(ex - dx * 1.6 + nx * 0.2, ey - dy * 1.6 + ny * 0.2); c.lineTo(ex + nx * 2.3 + dx * 0.4, ey + ny * 2.3 + dy * 0.4);
    c.lineTo(ex + nx * 2.3 - dx * 1.5, ey + ny * 2.3 - dy * 1.5); c.lineTo(ex - dx * 1.6, ey - dy * 1.6); c.closePath(); c.fill(); c.stroke();
  } else if (name === "hammer") {
    strich(c, () => { c.moveTo(hx - dx, hy - dy); c.lineTo(ex, ey); }, "#8a5e34", 0.9);
    strich(c, () => { c.moveTo(ex + nx * 1.5, ey + ny * 1.5); c.lineTo(ex - nx * 1.5, ey - ny * 1.5); }, "#9aa0a8", 1.7);
  } else if (name === "hacke" || name === "spitzhacke") {
    strich(c, () => { c.moveTo(hx - dx, hy - dy); c.lineTo(ex, ey); }, "#8a5e34", 0.9);
    const b = name === "spitzhacke" ? 2.8 : 2.2;
    strich(c, () => { c.moveTo(ex + nx * b - dx * 0.8, ey + ny * b - dy * 0.8); c.lineTo(ex, ey); c.lineTo(ex - nx * b - dx * 0.8, ey - ny * b - dy * 0.8); }, "#aab0b8", 1.0);
  } else if (name === "schere") {   // Schafschere: zwei Klingen; auf = Öffnung (beim Scheren zwickt sie auf und zu)
    for (const sg of [1, -1]) { const a2 = Math.atan2(dy, dx) + sg * auf, ex2 = hx + Math.cos(a2) * L * 0.75, ey2 = hy + Math.sin(a2) * L * 0.75;
      strich(c, () => { c.moveTo(hx, hy); c.lineTo(ex2, ey2); }, "#cfd3d8", 0.8); }
  } else if (name === "sense") {   // langer Stiel mit Griff, unten das gebogene Sensenblatt
    const sx = hx - dx * L * 0.35, sy = hy - dy * L * 0.35;               // oberes Stielende hinter der Hand
    const bx = hx + dx * L * 1.25, by = hy + dy * L * 1.25;               // unteres Ende mit Blatt
    strich(c, () => { c.moveTo(sx, sy); c.lineTo(bx, by); }, "#8a5e34", 0.8);
    strich(c, () => { c.moveTo(hx + dx * 1.2 - nx * 0.9, hy + dy * 1.2 - ny * 0.9); c.lineTo(hx + dx * 1.2 + nx * 0.9, hy + dy * 1.2 + ny * 0.9); }, "#8a5e34", 0.6);
    const s0 = dx >= 0 ? 1 : -1;   // Blatt zeigt nach vorn (in Blickrichtung)
    c.fillStyle = "#d7dbe0"; c.strokeStyle = KONTUR; c.lineWidth = 0.45;
    c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + s0 * 2.6, by - 1.6, bx + s0 * 5.2, by + 0.2);
    c.quadraticCurveTo(bx + s0 * 2.6, by - 0.4, bx, by + 0.7); c.closePath(); c.fill(); c.stroke();
  } else if (name === "messer") {
    strich(c, () => { c.moveTo(hx - dx * 0.4, hy - dy * 0.4); c.lineTo(hx + dx * 1.2, hy + dy * 1.2); }, "#5a3a22", 1.0);
    strich(c, () => { c.moveTo(hx + dx * 1.2, hy + dy * 1.2); c.lineTo(hx + dx * 3.6, hy + dy * 3.6); }, "#d7dbe0", 0.8);
  } else if (name === "angel") {
    strich(c, () => { c.moveTo(hx - dx, hy - dy); c.lineTo(ex, ey); }, "#9a7140", 0.7);
    c.strokeStyle = "rgba(235,235,225,0.9)"; c.lineWidth = 0.35;
    c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + 1.5, 0.4); c.stroke();
  }
}

function bogen(c, bx, by, zug) {
  // Bogen senkrecht vor dem Schützen; zug 0..1 = wie weit die Sehne zurückgezogen ist
  const sehnex = bx - 0.5 - zug * 2.6, sehney = by;
  strich(c, () => { c.moveTo(bx - 0.4, by - 3.4); c.quadraticCurveTo(bx + 2.2, by, bx - 0.4, by + 3.4); }, "#8a5e34", 0.9);
  c.strokeStyle = "rgba(240,235,220,0.95)"; c.lineWidth = 0.35;
  c.beginPath(); c.moveTo(bx - 0.4, by - 3.4); c.lineTo(sehnex, sehney); c.lineTo(bx - 0.4, by + 3.4); c.stroke();
  return sehnex;
}

// ------------------------------------------------------------------ Boot (Fischer auf dem Wasser)
// Alles in Bildschirm-Koordinaten der Figur (Boot-Mitte ≈ Bodenpunkt). Das Boot ist eine flache Iso-Ellipse mit Bug;
// rot = Neigung der Längsachse (vorwärts ≈ +0,46 rad, von hinten gesehen −0,46). Nur Pfade, keine Verläufe.
const BOOT_HOLZ = "#8a5e34", BOOT_DUNKEL = "#5a3a1c", BOOT_INNEN = "#3f2a18", BOOT_HELL = "#b98a52";
const BOOT_ROT = 0.46;

function bootPfad(c) {   // Rumpfumriss im Bootsrahmen: x = Längsachse (Bug rechts), y = quer
  c.moveTo(-11, -1.2); c.quadraticCurveTo(-5, -4.2, 3, -3.6); c.quadraticCurveTo(9, -3, 13.5, -0.4);
  c.quadraticCurveTo(9, 3.6, 2, 4); c.quadraticCurveTo(-6, 4.2, -11, 1.4); c.closePath();
}

function fischGrafik(c, x, y, ang, s, wedel) {   // kleiner Fisch, Kopf zeigt nach +x
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
  c.fillStyle = "#8fb1c4"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
  c.beginPath(); c.ellipse(0, 0, 3.0, 1.25, 0, 0, 7); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-2.6, 0); c.lineTo(-4.5, -1.3 + wedel); c.lineTo(-4.5, 1.3 + wedel); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = "#dbe8ee"; c.beginPath(); c.ellipse(0.1, 0.5, 2.1, 0.45, 0, 0, 7); c.fill();
  c.fillStyle = "#1c120a"; c.fillRect(1.7, -0.5, 0.6, 0.6);
  c.restore();
}

// Ruderstellung: Winkel der Ruder im Takt
function ruderWinkel(t) { return Math.sin(t / 330) * 0.55; }

// Rumpf, Wasserringe, Innenraum, ferne Ruderseite, Fisch im Boot (vor der Figur)
function bootHinten(c, t, rot, rudern, fisch) {
  c.save();
  c.translate(0, 0.2); c.rotate(rot); c.lineWidth = 0.5;   // Wasserringe um den Rumpf
  for (let i = 0; i < 2; i++) {
    const k = ((t / 1700) + i * 0.5) % 1;
    c.strokeStyle = "rgba(235,245,250," + (0.55 * (1 - k)).toFixed(2) + ")";
    c.beginPath(); c.ellipse(1, 0, 14.5 + k * 4.5, 5.6 + k * 2, 0, 0, 7); c.stroke();
  }
  c.restore();
  if (rudern) {   // Bugwelle
    c.save(); c.translate(0, 0); c.rotate(rot);
    c.strokeStyle = "rgba(240,248,252,0.7)"; c.lineWidth = 0.6;
    c.beginPath(); c.moveTo(13.8, 0.4); c.lineTo(9.8, -4.6); c.moveTo(13.8, 0.4); c.lineTo(9.8, 5.0); c.stroke();
    c.restore();
  }
  c.save(); c.rotate(rot);   // Rumpfseite (unten, dunkel)
  c.fillStyle = BOOT_DUNKEL; c.strokeStyle = KONTUR; c.lineWidth = 0.6;
  c.beginPath(); bootPfad(c); c.fill(); c.stroke();
  c.restore();
  c.save(); c.translate(0, -2.2); c.rotate(rot);   // Deck/Innenraum + Rand
  c.fillStyle = BOOT_INNEN; c.beginPath(); bootPfad(c); c.fill();
  c.strokeStyle = "rgba(0,0,0,0.28)"; c.lineWidth = 0.4;
  c.beginPath(); for (const x of [-7, -4, 4, 7]) { c.moveTo(x, -3.2); c.lineTo(x, 3.4); } c.stroke();
  c.strokeStyle = BOOT_HOLZ; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-1.4, -3.4); c.lineTo(-1.4, 3.6); c.stroke();   // Ruderbank
  c.beginPath(); bootPfad(c); c.lineWidth = 1.7; c.strokeStyle = KONTUR; c.stroke(); c.lineWidth = 0.8; c.strokeStyle = BOOT_HELL; c.stroke();
  if (fisch) fischGrafik(c, 6.4, 0.3, 0.12, 0.95, 0);   // gefangener Fisch liegt im Boot
  c.restore();
}

// Nähere Bootswand, Ruder/Angel, Spritzer (nach der Figur). hx/hy = Hand (Figurkoordinaten), off = Versatz der Figur.
function bootVorn(c, t, rot, off, pose, ph, hx, hy, fisch) {
  c.save(); c.translate(0, -off);   // zurück in Boots-/Bildkoordinaten (Figur ist um off verschoben)
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const abb = (x, y) => [x * cs - y * sn, -2.2 + x * sn + y * cs];   // Bootsrahmen -> Bild
  // nahe Bordwand: Band zwischen Deckrand und Rumpfunterkante
  c.fillStyle = BOOT_HOLZ; c.strokeStyle = KONTUR; c.lineWidth = 0.6;
  c.beginPath();
  c.save(); c.translate(0, -2.2); c.rotate(rot); c.moveTo(-11, 1.4); c.quadraticCurveTo(-6, 4.2, 2, 4); c.quadraticCurveTo(9, 3.6, 13.5, -0.4); c.restore();
  c.save(); c.rotate(rot); c.lineTo(13.5, -0.4); c.quadraticCurveTo(9, 3.6, 2, 4); c.quadraticCurveTo(-6, 4.2, -11, 1.4); c.restore();
  c.closePath(); c.fill(); c.stroke();
  c.save(); c.translate(0, -1.1); c.rotate(rot);   // Plankenlinie
  c.strokeStyle = "rgba(30,18,10,0.45)"; c.lineWidth = 0.35;
  c.beginPath(); c.moveTo(-10.6, 1.4); c.quadraticCurveTo(-6, 4.2, 2, 4); c.quadraticCurveTo(9, 3.6, 13.1, -0.4); c.stroke();
  c.restore();
  c.save(); c.translate(0, -2.2); c.rotate(rot);   // heller Rand oben
  c.strokeStyle = BOOT_HELL; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(-11, 1.4); c.quadraticCurveTo(-6, 4.2, 2, 4); c.quadraticCurveTo(9, 3.6, 13.5, -0.4); c.stroke();
  c.restore();

  if (pose === "gehen") {   // nahes Ruder + Spritzer an den Blättern
    const a = ruderWinkel(t);
    for (const sg of [1, -1]) {
      const px = 0.5, py = 3.9 * sg, dx = Math.sin(a), dy = Math.cos(a) * sg;
      const i0 = abb(px - dx * 3.2, py - dy * 3.2), o0 = abb(px + dx * 7, py + dy * 7), o1 = abb(px + dx * 9.6, py + dy * 9.6);
      if (sg < 0) continue;   // fernes Ruder wird unten (vor dem Körper) nicht nochmals gezeichnet
      strich(c, () => { c.moveTo(i0[0], i0[1]); c.lineTo(o0[0], o0[1]); }, "#9a7140", 0.7);
      strich(c, () => { c.moveTo(o0[0], o0[1]); c.lineTo(o1[0], o1[1]); }, "#c9a468", 1.5);
      if (Math.cos(t / 330) > 0.35) {   // Blatt taucht ein: kleine Spritzer
        c.fillStyle = "rgba(235,245,250,0.85)";
        c.beginPath(); c.arc(o1[0] + 0.8, o1[1] + 0.9, 0.5, 0, 7); c.arc(o1[0] - 0.8, o1[1] + 1.2, 0.4, 0, 7); c.arc(o1[0] + 0.1, o1[1] - 0.2, 0.4, 0, 7); c.fill();
      }
    }
  }

  if (pose === "angeln" || pose === "fang") {
    const B = [hx, hy + off];   // Hand im Bild
    const W = abb(17.5, 0.6);   // Schwimmer/Fangplatz vor dem Bug
    const fang = pose === "fang";
    const bend = fang ? (ph < 0.8 ? 0.8 + Math.sin(t / 55) * 0.2 : 0.4) : 0.0;
    const ang = -0.95, L = 9.5;
    const tx = B[0] + Math.cos(ang) * L * (1 - 0.14 * bend), ty = B[1] + Math.sin(ang) * L + bend * 5.2;
    const qx = B[0] + Math.cos(ang) * 5.5, qy = B[1] + Math.sin(ang) * 5.5 - bend * 0.6;
    strich(c, () => { c.moveTo(B[0] - 1, B[1] + 0.8); c.quadraticCurveTo(qx, qy, tx, ty); }, "#9a7140", 0.7);
    const wy0 = W[1], wx0 = W[0];
    if (!fang) {
      const wy = wy0 + Math.sin(t / 520) * 0.5;   // Schwimmer wippt
      c.strokeStyle = "rgba(240,238,225,0.9)"; c.lineWidth = 0.35;
      c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo((tx + wx0) / 2 + 1, Math.max(ty, wy) + 1.5, wx0, wy - 0.6); c.stroke();
      const k = (t / 1400) % 1;   // Wasserringe um den Schwimmer
      c.strokeStyle = "rgba(235,245,250," + (0.6 * (1 - k)).toFixed(2) + ")"; c.lineWidth = 0.4;
      c.beginPath(); c.ellipse(wx0, wy0 + 0.4, 1.4 + k * 3, 0.7 + k * 1.4, 0, 0, 7); c.stroke();
      c.fillStyle = "#f4f1e8"; c.beginPath(); c.arc(wx0, wy, 0.95, 0, 7); c.fill();
      c.fillStyle = "#c8402e"; c.beginPath(); c.arc(wx0, wy - 0.5, 0.8, Math.PI, Math.PI * 2); c.fill();
    } else {
      // Fisch: zappelt über dem Wasser (0..0.55), wird hochgezogen (0.55..0.8), dann in der Hand hochgehalten
      let fx, fy, fa, fs = 1;
      if (ph < 0.55) { const s2 = Math.abs(Math.sin(ph * 17)); fx = wx0 + Math.sin(ph * 40) * 1.2; fy = wy0 - 1.5 - s2 * 7; fa = -0.9 + Math.sin(ph * 40) * 0.9 + Math.PI * 0.5; }
      else if (ph < 0.8) { const u = (ph - 0.55) / 0.25, e = u * u * (3 - 2 * u); fx = wx0 + (hx + 4.5 - wx0) * e; fy = wy0 - 1.5 + (-11 - wy0 + 1.5) * e - Math.sin(u * Math.PI) * 3; fa = Math.PI * 0.5 + Math.sin(t / 60) * 0.5; }
      else { fx = hx + 4.5 + Math.sin(t / 90) * 0.3; fy = -11 + Math.sin(t / 110) * 0.25; fa = Math.PI * 0.5 + Math.sin(t / 70) * 0.25; fs = 1.1; }
      // Schnur zum Fischmaul (Fisch hängt senkrecht, Maul oben)
      c.strokeStyle = "rgba(240,238,225,0.9)"; c.lineWidth = 0.35;
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(fx + Math.cos(fa) * -0.0, fy - 2.4); c.stroke();
      fischGrafik(c, fx, fy, fa + Math.PI, fs, Math.sin(t / 45) * 1.1);
      if (ph < 0.62) {   // Spritzer + Wasserringe an der Fangstelle
        const k = (ph * 3.2) % 1;
        c.strokeStyle = "rgba(235,245,250," + (0.8 * (1 - k)).toFixed(2) + ")"; c.lineWidth = 0.45;
        c.beginPath(); c.ellipse(wx0, wy0 + 0.4, 1.5 + k * 4, 0.8 + k * 1.8, 0, 0, 7); c.stroke();
        c.fillStyle = "rgba(235,245,250,0.9)"; c.beginPath();
        for (let i = 0; i < 4; i++) { const dxs = (i - 1.5) * 1.5 * (0.4 + k), dys = -Math.sin(k * Math.PI) * (2 + i * 0.8); c.moveTo(wx0 + dxs + 0.5, wy0 + dys); c.arc(wx0 + dxs, wy0 + dys, 0.5, 0, 7); }
        c.fill();
      }
    }
  }
  c.restore();
}

export function zeichneSiedler(ctx, sx, sy, o = {}) {
  const pose = o.pose || "stehen", t = o.t || 0, hinten = !!o.hinten;
  // o.clan === "raben": Kleidung des Rabenclans (Gegner)
  const K = o.clan === "raben" ? KLEIDER_RABEN[((o.kleid | 0) % 4 + 4) % 4] : o.clan === "haendler" ? KLEIDER_HAENDLER[((o.kleid | 0) % 4 + 4) % 4] : KLEIDER[((o.kleid | 0) % 8 + 8) % 8];
  const c = ctx;
  c.save();
  c.translate(sx, sy);
  c.scale(1.12, 1.12);   // etwas größer: besser erkennbar
  const boot = o.boot === true;   // Fischer im Ruderboot auf dem Wasser (sitzt, Beine verdeckt)
  if (!boot) schattenOval(c, 4.6, 1.8, 0.28, 12);
  if (o.blick === "links") c.scale(-1, 1);
  c.lineCap = "round"; c.lineJoin = "round";
  const bRot = hinten ? -BOOT_ROT : BOOT_ROT;
  if (boot) {   // Boot schaukelt leicht auf den Wellen
    c.translate(0, Math.sin(t / 700) * 0.5); c.rotate(Math.sin(t / 900) * 0.018);
    bootHinten(c, t, bRot, pose === "gehen", o.traegt === "fisch");
    if (pose === "gehen") {   // fernes Ruder hinter dem Körper
      const a = ruderWinkel(t), cs = Math.cos(bRot), sn = Math.sin(bRot), dx = Math.sin(a), dy = -Math.cos(a);
      const m = (x, y) => [x * cs - y * sn, -2.2 + x * sn + y * cs];
      const i0 = m(0.5 - dx * 3.2, -3.9 - dy * 3.2), o0 = m(0.5 + dx * 7, -3.9 + dy * 7), o1 = m(0.5 + dx * 9.6, -3.9 + dy * 9.6);
      strich(c, () => { c.moveTo(i0[0], i0[1]); c.lineTo(o0[0], o0[1]); }, "#9a7140", 0.7);
      strich(c, () => { c.moveTo(o0[0], o0[1]); c.lineTo(o1[0], o1[1]); }, "#c9a468", 1.5);
    }
  }

  const sitzen = pose === "sitzen" || pose === "melken" || pose === "knien";   // knien: bücken/aufheben/pflanzen
  let bob = 0, fuss = 0, lift0 = 0, lift1 = 0, armSw = 0;
  if (pose === "gehen") {
    const w = t / 130, s = Math.sin(w);
    fuss = s * 2.2; lift0 = Math.max(0, Math.cos(w)) * 1.0; lift1 = Math.max(0, -Math.cos(w)) * 1.0;
    bob = -(1 - Math.abs(s)) * 0.55; armSw = s;
  } else if (sitzen) bob = Math.sin(t / 700) * 0.25;
  else bob = Math.sin(t / 900) * 0.15;
  const drop = boot ? 3.7 : sitzen ? 3.0 : 0;
  if (boot) bob = Math.sin(t / 700) * 0.2;

  // --- Beine
  if (boot) { /* Beine im Boot verdeckt */ } else if (sitzen) {
    strich(c, () => { c.moveTo(-0.8, -1.7); c.lineTo(3.6, -1.6); c.lineTo(3.8, -0.2); }, K.h, 1.5);
  } else {
    strich(c, () => {
      c.moveTo(-0.9, -4.2); c.lineTo(-0.9 - fuss * 0.9, -lift0); // hinteres Bein
      c.moveTo(0.9, -4.2); c.lineTo(0.9 + fuss * 0.9, -lift1);
    }, K.h, 1.4);
    // Schuhe
    c.fillStyle = "#2c2118";
    c.fillRect(-1.6 - fuss * 0.9, -lift0 - 0.5, 1.6, 0.9); c.fillRect(0.2 + fuss * 0.9, -lift1 - 0.5, 1.7, 0.9);
  }

  if (pose === "melken") {   // Melkeimer am Boden vor der Figur
    c.fillStyle = "#8a6a44"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(4.4, -3.2); c.lineTo(7.4, -3.2); c.lineTo(7.0, 0); c.lineTo(4.8, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#f4f1e8"; c.fillRect(4.6, -3.1, 2.6, 0.7);
  }
  c.translate(0, drop + bob);
  if (pose === "duengen") c.rotate(0.13 + Math.sin(t / 1400 * 6.283) * 0.02);   // leicht vorgebeugt

  // --- Last auf dem Rücken (hinter dem Körper)
  const traegt = o.traegt;
  const inHaenden = traegt === "kupfererz" || traegt === "zinnerz" || traegt === "eisenerz" || traegt === "bronze" || traegt === "eisen" || traegt === "stahl" || traegt === "kohle" || traegt === "kiste";
  const rucken = traegt && traegt !== "holz" && traegt !== "fisch" && traegt !== "milch" && !inHaenden;
  if (rucken) {
    if (traegt === "stein") { c.fillStyle = "#8f8b82"; c.strokeStyle = KONTUR; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-5, -4.6); c.lineTo(-4.4, -8.6); c.lineTo(-1.6, -9.1); c.lineTo(-1, -4.6); c.closePath(); c.fill(); c.stroke(); }
    else if (traegt === "erz") { c.fillStyle = "#6a6560"; c.strokeStyle = KONTUR; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-5, -4.6); c.lineTo(-4.4, -8.6); c.lineTo(-1.6, -9.1); c.lineTo(-1, -4.6); c.closePath(); c.fill(); c.stroke(); c.fillStyle = "#e0883a"; c.fillRect(-4, -7.6, 1.1, 1.1); c.fillRect(-2.6, -6, 1, 1); }
    else if (traegt === "wolle") { c.fillStyle = "#f2efe6"; c.strokeStyle = "#b9b4a6"; c.lineWidth = 0.5; for (const [ox, oy, rr] of [[-3.6, -6.2, 2.0], [-2.4, -8.0, 1.8], [-4.4, -7.8, 1.5], [-2.2, -5.6, 1.6]]) { c.beginPath(); c.arc(ox, oy, rr, 0, 7); c.fill(); c.stroke(); } }
    else if (traegt === "getreide") {   // Garbe auf dem Rücken: goldene Halme, in der Mitte gebunden
      c.save(); c.translate(-3.2, -6.6); c.rotate(-0.35);
      c.fillStyle = "#e2bf5c"; c.strokeStyle = "#9c7a2e"; c.lineWidth = 0.45;
      c.beginPath(); c.moveTo(-1.6, 3.6); c.lineTo(-0.7, 0); c.lineTo(-2.0, -3.8); c.lineTo(2.0, -3.8); c.lineTo(0.7, 0); c.lineTo(1.6, 3.6); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = "rgba(150,110,40,0.7)"; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-1.2, -3.6); c.lineTo(-0.3, 0); c.moveTo(0, -3.7); c.lineTo(0, 0); c.moveTo(1.2, -3.6); c.lineTo(0.3, 0); c.stroke();
      c.fillStyle = "#c9a245"; for (const ox of [-1.6, -0.5, 0.6, 1.6]) { c.beginPath(); c.ellipse(ox, -4.2, 0.55, 0.9, 0, 0, 7); c.fill(); }   // Ähren
      c.fillStyle = "#7a5a2a"; c.fillRect(-0.9, -0.4, 1.8, 0.8);   // Band
      c.restore();
    }
    else if (traegt === "sack") {   // Jutesack auf dem Rücken: hell, oben zugebunden, Zipfel
      c.save(); c.translate(-3.4, -6.4); c.rotate(-0.25);
      c.fillStyle = "#d3bf8a"; c.strokeStyle = KONTUR; c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(-1.6, -3.6); c.quadraticCurveTo(-3.4, -1, -2.6, 2.4); c.quadraticCurveTo(0, 3.6, 2.6, 2.4); c.quadraticCurveTo(3.4, -1, 1.6, -3.6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#e6d6a4"; c.beginPath(); c.ellipse(-0.6, -0.4, 1.0, 1.9, 0.2, 0, 7); c.fill();
      c.fillStyle = "#bba66f"; c.beginPath(); c.moveTo(-1.6, -3.6); c.lineTo(-0.2, -5.2); c.lineTo(1.6, -3.6); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = "#6a4a28"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-1.5, -3.4); c.lineTo(1.5, -3.4); c.stroke();
      c.restore();
    }
    else if (traegt === "fleisch") { c.fillStyle = "#b9503f"; c.strokeStyle = KONTUR; c.lineWidth = 0.6; c.beginPath(); c.ellipse(-3.2, -6.4, 2.3, 2.9, 0.2, 0, 7); c.fill(); c.stroke(); c.fillStyle = "#e8c9a0"; c.fillRect(-3.8, -9.6, 1.2, 1.4); }
  }

  // --- Körper (Kittel)
  c.fillStyle = K.k; c.strokeStyle = KONTUR; c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(-2.3, -3.6); c.lineTo(-1.9, -8.2); c.quadraticCurveTo(0.2, -9, 2.2, -8.2); c.lineTo(2.5, -3.6); c.closePath();
  c.fill(); c.stroke();
  c.strokeStyle = K.guertel || "#3a2a1a"; c.lineWidth = K.guertel ? 0.9 : 0.6; // Gürtel (Rabenclan: breitere Schärpe)
  c.beginPath(); c.moveTo(-2.1, -5.3); c.lineTo(2.3, -5.3); c.stroke();

  // --- Kopf
  const hx = 0.2, hy = -10.4;
  c.fillStyle = hinten ? K.haar : HAUT; c.strokeStyle = KONTUR; c.lineWidth = 0.7;
  c.beginPath(); c.arc(hx, hy, 2.1, 0, 7); c.fill(); c.stroke();
  if (!hinten) {
    c.fillStyle = K.haar; // Haarkappe + Nacken
    c.beginPath(); c.arc(hx, hy, 2.1, Math.PI * 0.85, Math.PI * 2.0); c.lineTo(hx - 0.2, hy + 0.2); c.closePath(); c.fill();
    c.fillRect(hx - 2.1, hy - 0.4, 0.9, 2.2);
    if (K.bart) { c.beginPath(); c.moveTo(hx + 0.4, hy + 0.8); c.lineTo(hx + 2.0, hy + 0.7); c.lineTo(hx + 0.9, hy + 3.0); c.closePath(); c.fill(); }
    c.fillStyle = "#1c120a"; c.fillRect(hx + 0.9, hy - 0.5, 0.7, 0.8);
  } else {
    c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 0.4;
    c.beginPath(); c.moveTo(hx - 1, hy - 1.2); c.lineTo(hx + 1, hy + 0.8); c.stroke();
  }
  if (julSchmuck() && julMuetzeFuer("siedler", { clan: o.clan })) {   // Julzeit: rote Zipfelmütze für alle Bewohner, auch statt Eisenhelm (keine Gegner/Händler)
    zeichneMuetze(c, hx, hy, pose === "gehen" ? armSw * 0.6 : 0);
  } else if ((o.kleid | 0) % 4 === 3) { // Eisenhelm bei einigen
    c.fillStyle = "#9aa0a8"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
    c.beginPath(); c.arc(hx, hy - 0.2, 2.25, Math.PI, Math.PI * 2); c.closePath(); c.fill(); c.stroke();
  }

  // --- Arme + Werkzeug
  const sx0 = 0.3, sy0 = -7.6;
  let hx1 = sx0 + 1.0, hy1 = sy0 + 3.2; // Hand vorn
  let hx2 = sx0 - 1.0, hy2 = sy0 + 3.0; // Hand hinten
  const wz = o.werkzeug;
  let wAng = null, wL = 5, bogZug = -1;
  if (pose === "gehen" && !traegt) { hx1 = sx0 + armSw * 1.8 + 0.4; hy1 = sy0 + 3.1; hx2 = sx0 - armSw * 1.8; hy2 = sy0 + 3.1; }
  if (pose === "hacken" || pose === "arbeiten" || pose === "bauen") {
    const per = pose === "hacken" ? 800 : pose === "bauen" ? 520 : 700;
    const ph = (t % per) / per;
    let a; // Winkel des Arms (0 = nach rechts, + = nach unten)
    if (ph < 0.55) a = -2.3 + (ph / 0.55) * 0.5;          // ausholen
    else if (ph < 0.68) a = -1.8 + ((ph - 0.55) / 0.13) * 2.5; // Schlag
    else a = 0.7 - ((ph - 0.68) / 0.32) * 3.0;            // zurück
    if (pose === "bauen") a = a * 0.6 - 0.3;
    hx1 = sx0 + Math.cos(a) * 3.3; hy1 = sy0 + Math.sin(a) * 3.3;
    hx2 = hx1 - 0.6; hy2 = hy1 + 0.4;
    wAng = a + 0.2; wL = pose === "hacken" ? 5 : 4.5;
  } else if (pose === "schiessen") {
    const ph = (t % 1800) / 1800;
    bogZug = ph < 0.6 ? ph / 0.6 : ph < 0.7 ? 1 : ph < 0.85 ? 0 : 0;
    hx1 = sx0 + 3.6; hy1 = sy0 + 0.2;
    hx2 = hx1 - 0.5 - bogZug * 2.6; hy2 = hy1;
  } else if (pose === "angeln") {
    hx1 = sx0 + 1.8; hy1 = sy0 + 2.6; hx2 = sx0 + 0.8; hy2 = sy0 + 3.2; wAng = -0.85 + Math.sin(t / 600) * 0.05; wL = 8;
  } else if (pose === "scheren") {   // Hände vorn am Schaf, die Schere zwickt auf und zu (kein Schwingen)
    hx1 = sx0 + 3.3; hy1 = sy0 + 3.4 + Math.sin(t / 900) * 0.4; hx2 = sx0 + 2.6; hy2 = sy0 + 2.6;
    wAng = 0.25 + Math.sin(t / 1300) * 0.15; wL = 3.4;
  } else if (pose === "maehen") {   // Sense in flachen Bögen über den Boden ziehen
    const ph = (t % 1100) / 1100, sw = ph < 0.55 ? ph / 0.55 : 1 - (ph - 0.55) / 0.45;   // durchziehen, dann zurück
    // Stiel zeigt schräg nach unten: vorn (≈ 0,9 rad) → hinten (≈ 2,2 rad), das Blatt streicht knapp über den Boden
    hx1 = sx0 + 1.6 - sw * 1.6; hy1 = sy0 + 3.0; hx2 = sx0 + 0.6 - sw * 1.0; hy2 = sy0 + 1.4;
    wAng = 0.9 + sw * 1.3; wL = 3.0;
  } else if (pose === "knien") {   // beide Hände vorn am Boden (Erz aufheben, Setzling einsetzen)
    const m = Math.sin(t / 260) * 0.4;
    hx1 = sx0 + 3.0; hy1 = sy0 + 5.4 + m; hx2 = sx0 + 2.2; hy2 = sy0 + 5.6 - m;
  } else if (pose === "werfen") {   // Arme nach vorn oben – Erz in den Ofen werfen, Barren ablegen
    const ph = (t % 900) / 900, a = ph < 0.5 ? ph * 2 : 1 - (ph - 0.5) * 2;
    hx1 = sx0 + 2.4 + a * 1.2; hy1 = sy0 + 1.6 - a * 1.6; hx2 = sx0 + 1.8 + a * 1.0; hy2 = sy0 + 1.9 - a * 1.4;
  } else if (pose === "saeen") {   // linke Hand am Saatbeutel vor dem Bauch, rechte wirft im weiten Bogen
    const ph = (t % 1200) / 1200;
    let u;   // 0 = Hand am Beutel, 1 = Wurf ganz vorn
    if (ph < 0.3) u = -(ph / 0.3) * 0.55;
    else if (ph < 0.55) u = -0.55 + ((ph - 0.3) / 0.25) * 1.55;
    else u = 1 - ((ph - 0.55) / 0.45) * 1.0;
    hx2 = sx0 + 1.9; hy2 = sy0 + 3.5;
    hx1 = sx0 + 1.4 + u * 3.0; hy1 = sy0 + 3.0 - Math.max(0, u) * 1.6 + Math.min(0, u) * 0.4;
  } else if (pose === "duengen") {   // vorgebeugt, linke Hand am Eimer, rechte greift hinein und streut
    const ph = (t % 1400) / 1400;
    hx2 = sx0 + 2.3; hy2 = sy0 + 3.4;
    if (ph < 0.3) { const k = ph / 0.3; hx1 = sx0 + 2.7 - k * 0.2; hy1 = sy0 + 4.6 - k * 0.4; }
    else if (ph < 0.62) { const k = (ph - 0.3) / 0.32; hx1 = sx0 + 2.5 + k * 2.4; hy1 = sy0 + 4.2 - k * 2.2 - Math.sin(k * Math.PI) * 0.8; }
    else { const k = (ph - 0.62) / 0.38; hx1 = sx0 + 4.9 - k * 2.2; hy1 = sy0 + 2.0 + k * 2.2; }
  } else if (pose === "melken") {   // Hände abwechselnd am Euter
    const m = Math.sin(t / 170) * 0.7;
    hx1 = sx0 + 3.6; hy1 = sy0 + 4.2 + m; hx2 = sx0 + 3.0; hy2 = sy0 + 4.2 - m;
  } else if (pose === "sitzen") {
    hx1 = 2.6; hy1 = -3.4 + 0; hx2 = 2.0; hy2 = -3.2;
  } else if (wz && (pose === "stehen" || pose === "gehen")) {
    wAng = wz === "angel" ? -1.0 : wz === "bogen" ? null : -1.1; wL = 5;
    hx1 = sx0 + 1.4; hy1 = sy0 + 2.4;
  }
  let fangPh = 0;
  if (boot) {   // Hände im Boot: Ruder greifen bzw. Angel halten (Hand in Figurkoordinaten)
    const sw = Math.cos(t / 330), a = ruderWinkel(t);
    if (pose === "gehen") {
      hx1 = sx0 + 0.9 + a * 1.6; hy1 = sy0 + 2.6 - sw * 0.5; hx2 = hx1 - 0.7; hy2 = hy1 + 0.5;
    } else if (pose === "angeln" || pose === "fang") {
      hx1 = sx0 + 1.8; hy1 = sy0 + 2.6; hx2 = sx0 + 0.8; hy2 = sy0 + 3.2;
      if (pose === "fang") {
        fangPh = Math.min(1, (t % 1400) / 1400);
        const up = fangPh < 0.6 ? 0 : Math.min(1, (fangPh - 0.6) / 0.2);   // zweite Hand greift/hält den Fisch hoch
        hx2 = hx2 + (sx0 + 4.2 - hx2) * up; hy2 = hy2 + (-11.8 - (drop + bob) - hy2) * up;
        hx1 += Math.sin(t / 55) * 0.3 * (fangPh < 0.8 ? 1 : 0);
      }
    }
  }
  if (boot) { /* Haltung der Hände oben festgelegt */ }
  else if (traegt === "holz" || traegt === "fisch") { // Arm greift zur Schulterlast
    hx1 = sx0 + 1.4; hy1 = sy0 - 1.0;
  } else if (traegt === "milch") { hx1 = sx0 + 1.6; hy1 = sy0 + 4.0; }   // Milcheimer hängt an der Hand
  else if (inHaenden && pose !== "werfen") { hx1 = sx0 + 2.0; hy1 = sy0 + 2.4; hx2 = sx0 + 1.4; hy2 = sy0 + 2.6; }   // vor der Brust
  // Ärmel + Hände
  strich(c, () => { c.moveTo(sx0, sy0); c.lineTo(hx2, hy2); c.moveTo(sx0 + 0.4, sy0); c.lineTo(hx1, hy1); }, K.k, 1.3);
  c.fillStyle = HAUT; c.fillRect(hx1 - 0.55, hy1 - 0.55, 1.1, 1.1); c.fillRect(hx2 - 0.55, hy2 - 0.55, 1.1, 1.1);

  if (pose === "schiessen") {
    const sehne = bogen(c, hx1, hy1, bogZug);
    if (bogZug > 0.02 && pose === "schiessen") { // Pfeil eingelegt, solange gespannt (bis zum Loslassen)
      const ph2 = (t % 1800) / 1800;
      if (ph2 < 0.7) { c.strokeStyle = "#e6dcc0"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(sehne, hy1); c.lineTo(hx1 + 1.6, hy1); c.stroke(); c.fillStyle = "#cfd3d8"; c.fillRect(hx1 + 1.5, hy1 - 0.4, 0.9, 0.8); }
    }
  } else if (!boot && wz && wz !== "bogen" && wAng !== null) {
    werkzeug(c, wz, hx1, hy1, wAng, wL, pose === "scheren" ? 0.08 + 0.32 * Math.abs(Math.sin(t / 110)) : 0.35);
  } else if (!boot && wz === "bogen" && (pose === "stehen" || pose === "gehen")) {
    bogen(c, hx1 + 0.6, hy1 - 1.6, 0);
  }
  if (inHaenden) {   // Erzbrocken bzw. Barren zwischen den Händen
    const mx = (hx1 + hx2) / 2 + 0.4, my = (hy1 + hy2) / 2 - 0.4;
    c.strokeStyle = KONTUR; c.lineWidth = 0.45;
    if (traegt === "kiste") {   // Holzkiste vor der Brust: Deckel, Latten, Eckbeschläge
      const x0 = mx - 3.2, y0 = my - 3.6, w = 6.4, h = 4.6;
      c.fillStyle = "#b58650"; c.fillRect(x0, y0, w, h); c.strokeRect(x0, y0, w, h);
      c.fillStyle = "#c79a5e"; c.fillRect(x0, y0, w, 1.3);
      c.fillStyle = "#8a6238"; c.fillRect(x0, y0 + h * 0.52, w, 0.7); c.fillRect(x0 + w * 0.5 - 0.35, y0 + 1.3, 0.7, h - 1.3);
      c.fillStyle = "#4a3a2a"; for (const [ox, oy] of [[0.5, 1.7], [w - 0.9, 1.7], [0.5, h - 0.9], [w - 0.9, h - 0.9]]) c.fillRect(x0 + ox, y0 + oy, 0.4, 0.4);
    } else if (traegt === "bronze" || traegt === "eisen" || traegt === "stahl") {
      c.fillStyle = traegt === "bronze" ? "#c98a42" : traegt === "stahl" ? "#5d7388" : "#8a929c";
      c.beginPath(); c.moveTo(mx - 1.8, my); c.lineTo(mx - 1.2, my - 1.1); c.lineTo(mx + 1.8, my - 1.1); c.lineTo(mx + 1.2, my); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = traegt === "bronze" ? "#e2ac62" : traegt === "stahl" ? "#c6dcef" : "#b4bcc6"; c.fillRect(mx - 1.1, my - 1.0, 2.6, 0.35);
    } else if (traegt === "kohle") {   // Korb mit schwarzer Kohle
      c.fillStyle = "#7a5634"; c.beginPath(); c.ellipse(mx, my - 0.2, 1.9, 1.1, 0, 0, Math.PI); c.fill(); c.stroke();
      c.fillStyle = "#26252a";
      for (const [ox, oy] of [[-0.8, -0.5], [0.3, -0.7], [0.9, -0.3], [-0.1, -0.2]]) { c.beginPath(); c.arc(mx + ox, my + oy, 0.55, 0, 7); c.fill(); }
      c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(mx + 0.1, my - 1.0, 0.4, 0.2);
    } else {
      c.fillStyle = "#6f6a64"; c.beginPath(); c.ellipse(mx, my - 0.4, 1.6, 1.2, 0.2, 0, 7); c.fill(); c.stroke();
      c.fillStyle = traegt === "kupfererz" ? "#d98a4e" : traegt === "zinnerz" ? "#e6eef2" : "#9a5a44";
      for (const [ox, oy] of [[-0.6, -0.6], [0.5, -0.2], [0.1, -1.1]]) { c.beginPath(); c.arc(mx + ox, my - 0.4 + oy, 0.42, 0, 7); c.fill(); }
    }
  }
  if (traegt === "milch") {   // Eimer mit Milch an der Hand
    strich(c, () => { c.moveTo(hx1 - 1.1, hy1 + 0.6); c.quadraticCurveTo(hx1, hy1 - 0.6, hx1 + 1.1, hy1 + 0.6); }, "#5a4a3a", 0.4);
    c.fillStyle = "#8a6a44"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(hx1 - 1.4, hy1 + 0.6); c.lineTo(hx1 + 1.4, hy1 + 0.6); c.lineTo(hx1 + 1.1, hy1 + 3.2); c.lineTo(hx1 - 1.1, hy1 + 3.2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#f4f1e8"; c.fillRect(hx1 - 1.2, hy1 + 0.7, 2.4, 0.6);
  }

  if (pose === "saeen" && !boot) {   // Saatbeutel am Bauch + fliegende Körner
    const bx = hx2 + 0.5, by = hy2 + 0.7;
    c.fillStyle = "#b89a68"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(bx - 1.0, by - 1.0); c.quadraticCurveTo(bx - 2.5, by + 1.6, bx - 0.4, by + 2.8); c.lineTo(bx + 1.6, by + 2.8);
    c.quadraticCurveTo(bx + 2.6, by + 1.2, bx + 1.2, by - 1.0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e9d9a0"; c.beginPath(); c.ellipse(bx + 0.1, by - 1.0, 1.3, 0.5, 0, 0, 7); c.fill(); c.stroke();
    const ph = (t % 1200) / 1200;
    if (ph > 0.42 && ph < 1) {
      const k0 = (ph - 0.42) / 0.58, x0 = sx0 + 4.2, y0 = sy0 + 1.4;
      c.fillStyle = "#f3e6b0"; c.strokeStyle = "rgba(60,40,15,0.6)"; c.lineWidth = 0.25;
      for (let i = 0; i < 6; i++) {
        const k = k0 - i * 0.045; if (k <= 0) continue;
        const sp = 0.6 + i * 0.22, x = x0 + k * 11 * sp, y = Math.min(-0.5, y0 - 3.4 * k + 9.6 * k * k + (i % 2) * 0.6);
        c.globalAlpha = Math.min(1, (1 - k0) * 3); c.beginPath(); c.arc(x, y, 0.55, 0, 7); c.fill(); c.stroke();
      }
      c.globalAlpha = 1;
    }
  } else if (pose === "duengen" && !boot) {   // Holzeimer + Mist
    const ex = hx2, ey = hy2;
    strich(c, () => { c.moveTo(ex - 1.7, ey + 1.5); c.quadraticCurveTo(ex, ey - 0.9, ex + 1.7, ey + 1.5); }, "#5a4a3a", 0.4);
    c.fillStyle = "#8a6a44"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(ex - 2.0, ey + 1.4); c.lineTo(ex + 2.0, ey + 1.4); c.lineTo(ex + 1.5, ey + 4.6); c.lineTo(ex - 1.5, ey + 4.6); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "#5a4024"; c.lineWidth = 0.4; c.beginPath(); c.moveTo(ex - 1.8, ey + 2.6); c.lineTo(ex + 1.8, ey + 2.6); c.stroke();
    c.fillStyle = "#3a2716"; c.beginPath(); c.ellipse(ex, ey + 1.4, 1.9, 0.6, 0, 0, 7); c.fill();
    c.fillRect(ex - 1.0, ey + 0.7, 0.8, 0.8); c.fillRect(ex + 0.3, ey + 0.5, 0.9, 0.9);
    const ph = (t % 1400) / 1400;
    if (ph > 0.52 && ph < 1) {
      const k0 = (ph - 0.52) / 0.48, x0 = sx0 + 4.9, y0 = sy0 + 2.0;
      c.fillStyle = "#4a3320"; c.strokeStyle = "rgba(255,238,200,0.45)"; c.lineWidth = 0.25;
      for (let i = 0; i < 5; i++) {
        const k = k0 - i * 0.05; if (k <= 0) continue;
        const x = x0 + k * (3 + i * 0.9), y = Math.min(-0.5, y0 + k * k * 6.0 - 0.8 * k);
        c.globalAlpha = Math.min(1, (1 - k0) * 3); c.beginPath(); c.arc(x, y, 0.75 + (i % 2) * 0.3, 0, 7); c.fill(); c.stroke();
      }
      c.globalAlpha = 1;
    }
  }

  if (boot) bootVorn(c, t, bRot, drop + bob, pose, fangPh, hx1, hy1, traegt === "fisch");

  // --- Last über der Schulter
  if (traegt === "holz") {
    c.save(); c.translate(0.2, -8.6); c.rotate(-0.12);
    strich(c, () => { c.moveTo(-4.2, 0); c.lineTo(4.2, 0); }, "#8a5e34", 1.9);
    c.fillStyle = "#d7b27a"; c.beginPath(); c.arc(4.2, 0, 0.8, 0, 7); c.fill();
    c.restore();
  } else if (traegt === "fisch" && !boot) {
    c.save(); c.translate(-1.8, -6.8); c.rotate(0.15);
    c.fillStyle = "#8fb1c4"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
    c.beginPath(); c.ellipse(0, 0, 1.2, 3.0, 0, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, 2.6); c.lineTo(-1.1, 4.0); c.lineTo(1.1, 4.0); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  c.restore();
}

// ------------------------------------------------------------------ Reh
export function zeichneReh(ctx, sx, sy, o = {}) {
  const pose = o.pose || "stehen", t = o.t || 0, c = ctx;
  c.save();
  c.translate(sx, sy);
  schattenOval(c, pose === "tot" ? 5.5 : 4.6, pose === "tot" ? 2 : 1.6, 0.26, pose === "tot" ? 0 : 9);
  if (o.blick === "links") c.scale(-1, 1);
  c.lineCap = "round"; c.lineJoin = "round";
  const FELL = "#a8743f", BAUCH = "#dcc08e", DUNKEL = "#5a3a1c";

  if (pose === "tot") {
    c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.7;
    c.beginPath(); c.ellipse(0, -2.2, 4.4, 2.1, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = BAUCH; c.beginPath(); c.ellipse(0.2, -1.2, 3.4, 0.9, 0, 0, 7); c.fill();
    strich(c, () => { c.moveTo(2.5, -3.2); c.lineTo(5.6, -4.6); c.moveTo(3.5, -2.6); c.lineTo(6.2, -3.4); c.moveTo(-2.5, -3.2); c.lineTo(-5.2, -4.4); }, DUNKEL, 0.8);
    c.fillStyle = FELL; c.beginPath(); c.ellipse(-5.4, -1.4, 1.9, 1.2, -0.2, 0, 7); c.fill(); c.stroke();
    c.fillStyle = "#e8e0d0"; c.fillRect(-4.6, -3.6, 1.2, 0.8);
    c.restore(); return;
  }

  let hop = 0, v0 = 0, v1 = 0, kopfy = -8.6, kopfx = 5.6;
  if (pose === "laufen") {
    const w = t / 200, s = Math.sin(w);
    hop = -Math.abs(s) * 2.4; v0 = Math.cos(w) * 2.6; v1 = -Math.cos(w) * 2.6;
    kopfy = -9.4 + hop * 0.2;
  } else if (pose === "grasen") {
    const nick = Math.max(0, Math.sin(t / 900)) * 0.6;
    kopfy = -1.8 + nick; kopfx = 6.0;
  } else {
    kopfy = -8.8 + Math.sin(t / 1400) * 0.4;
  }
  c.translate(0, hop);
  // Beine (4 Striche)
  const lb = pose === "laufen" ? 1 : 0;
  strich(c, () => {
    c.moveTo(-2.6, -4); c.lineTo(-2.6 + v1 * lb - 0.2, -hop * 0.9);
    c.moveTo(-1.7, -4); c.lineTo(-1.7 + v0 * lb, -hop * 0.9 - 0.2);
    c.moveTo(2.0, -4); c.lineTo(2.0 + v0 * lb, -hop * 0.9);
    c.moveTo(2.9, -4); c.lineTo(2.9 + v1 * lb + 0.2, -hop * 0.9 - 0.2);
  }, DUNKEL, 0.8);
  // Hals
  strich(c, () => { c.moveTo(3.0, -5.4); c.lineTo(kopfx - 0.8, kopfy + 0.4); }, FELL, 1.8);
  // Körper
  c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.7;
  c.beginPath(); c.ellipse(0, -5.2, 4.4, 2.2, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = BAUCH; c.beginPath(); c.ellipse(0.2, -4.2, 3.2, 0.9, 0, 0, 7); c.fill();
  c.fillStyle = "#f2ead8"; c.beginPath(); c.arc(-4.3, -6.0, 1.0, 0, 7); c.fill();
  // Kopf + Ohr
  c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.6;
  c.beginPath(); c.ellipse(kopfx, kopfy, 1.7, 1.2, 0.3, 0, 7); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(kopfx - 0.9, kopfy - 0.8); c.lineTo(kopfx - 1.8, kopfy - 3.0); c.lineTo(kopfx + 0.1, kopfy - 1.2); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = "#1c120a"; c.fillRect(kopfx + 0.2, kopfy - 0.6, 0.6, 0.6); c.fillRect(kopfx + 1.4, kopfy - 0.1, 0.5, 0.5);
  if (o.geweih) {
    strich(c, () => { c.moveTo(kopfx - 0.4, kopfy - 1); c.lineTo(kopfx - 0.8, kopfy - 3.6); c.lineTo(kopfx - 2.2, kopfy - 4.6); c.moveTo(kopfx - 0.8, kopfy - 3.2); c.lineTo(kopfx + 0.4, kopfy - 4.6); }, "#d9cfb4", 0.55);
  }
  c.restore();
}

// ------------------------------------------------------------------ Lagerfeuer
export function zeichneFeuer(ctx, sx, sy, o = {}) {
  const c = ctx, t = o.t || 0, gross = !!o.gross;
  const R = gross ? 8 : 5.2, n = gross ? 9 : 6;
  c.save();
  c.translate(sx, sy);
  // Lichtkreis am Boden (zwei flache Ellipsen)
  c.fillStyle = "rgba(255,170,70,0.07)";
  c.beginPath(); c.ellipse(0, 0, R * 2.9, R * 1.45, 0, 0, 7); c.fill();
  c.fillStyle = "rgba(255,190,90,0.09)";
  c.beginPath(); c.ellipse(0, 0, R * 1.8, R * 0.9, 0, 0, 7); c.fill();
  // Schatten/Asche
  c.fillStyle = "rgba(30,20,14,0.55)";
  c.beginPath(); c.ellipse(0, 0.4, R * 0.95, R * 0.5, 0, 0, 7); c.fill();
  // Steine: hintere zuerst
  const steine = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + 0.3; steine.push([Math.cos(a) * R, Math.sin(a) * R * 0.5]); }
  steine.sort((a, b) => a[1] - b[1]);
  c.fillStyle = "#8f8b82"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
  const hinten = steine.filter((s) => s[1] < 0), vorn = steine.filter((s) => s[1] >= 0);
  const zeichneSteine = (l) => { c.fillStyle = "#8f8b82"; c.beginPath(); for (const s of l) { c.moveTo(s[0] + 1.7, s[1]); c.ellipse(s[0], s[1] - 0.4, 1.7, 1.3, 0, 0, 7); } c.fill(); c.stroke(); };
  zeichneSteine(hinten);
  // Glut + Scheite
  c.fillStyle = "#e0602a"; c.beginPath(); c.ellipse(0, -0.3, R * 0.6, R * 0.3, 0, 0, 7); c.fill();
  const sl = R * 0.75;
  strich(c, () => { c.moveTo(-sl, 0.4); c.lineTo(sl * 0.8, -1.2); c.moveTo(-sl * 0.6, -1.4); c.lineTo(sl, 0.6); }, "#6a4526", 1.5);
  // Flammen
  const zungen = gross ? 3 : 2, H = gross ? 12 : 7.5;
  const flamme = (i, k, f) => { // k = Skalierung der Schicht
    const ph = t / 95 + i * 2.1, h = H * (0.72 + 0.28 * Math.sin(ph) * Math.cos(ph * 0.43 + i)) * (i === 0 ? 1 : 0.78) * k;
    const bx = (i - (zungen - 1) / 2) * (gross ? 3.6 : 2.6), sw = Math.sin(t / 130 + i * 1.7) * 1.1 * (h / H);
    const w = (gross ? 2.6 : 1.8) * k;
    c.fillStyle = f;
    c.moveTo(bx - w, -0.4); c.quadraticCurveTo(bx - w * 1.1, -h * 0.55, bx + sw, -h);
    c.quadraticCurveTo(bx + w * 1.1, -h * 0.5, bx + w, -0.4); c.closePath();
  };
  const schicht = (k, f) => { c.beginPath(); for (let i = 0; i < zungen; i++) flamme(i, k, f); c.fillStyle = f; c.fill(); };
  schicht(1, "#d8421f"); schicht(0.7, "#f58a28"); schicht(0.4, "#ffe27a");
  zeichneSteine(vorn);
  // Funken
  c.fillStyle = "#ffd070";
  for (let i = 0; i < 3; i++) {
    const ph = ((t / 28 + i * 23) % 40) / 40;
    c.globalAlpha = 1 - ph;
    c.fillRect(Math.sin(i * 5 + t / 400) * 2.5 + (i - 1) * 1.5, -H * 0.8 - ph * (gross ? 14 : 9), 0.8, 0.8);
  }
  c.globalAlpha = 1;
  c.restore();
}

// ------------------------------------------------------------------ Bäume
// Variation wie in gebietskarte.js _deko: r = hash2(saat+77, x, y), r2 = hash2(saat+78, x, y)
//   variante  = r  (Größe s = 0.85 + r*0.3)       variante2 = r2 (Farbton: r2 > 0.5 = hellere Variante)
// Hilfsfunktion, die genau diese Werte liefert (hash2 aus src/logik/gebietskarte.js übergeben):
export function baumVariante(hash2, saat, x, y) {
  return { variante: hash2(saat + 77, x, y), variante2: hash2(saat + 78, x, y) };
}

function baumKreis(c, x, y, rr, f) { c.fillStyle = f; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill(); }
function baumDreieck(c, x, y, w, hh, f) { c.fillStyle = f; c.beginPath(); c.moveTo(x, y - hh); c.lineTo(x + w, y); c.lineTo(x - w, y); c.closePath(); c.fill(); }

// Wie _deko, jedoch ohne Schatten (dieser wird separat gezeichnet)
// Prägung des Gebiets: "frost" = verschneit, "kahl" = Rabenland (Nadeln/Blätter abgefallen, Stamm angekohlt)
function baumKroneKahl(c, art, r2, reif = false) {
  const stamm = r2 > 0.5 ? "#3d2b20" : "#4a3426";
  c.lineCap = "round";
  if (art === "tanne") {
    c.fillStyle = stamm; c.beginPath(); c.moveTo(-1.6, 1); c.lineTo(-0.5, -30); c.lineTo(0.5, -30); c.lineTo(1.6, 1); c.closePath(); c.fill();
    c.strokeStyle = stamm; c.lineWidth = 0.9; c.beginPath();
    for (let i = 0; i < 6; i++) { const y = -6 - i * 4, w = 7.5 - i * 1.1; c.moveTo(0, y); c.lineTo(-w, y + 3); c.moveTo(0, y - 1); c.lineTo(w, y + 2); }
    c.stroke();
    c.fillStyle = "rgba(150,84,40,0.75)";   // letzte, rostrote Nadeln
    for (let i = 0; i < 5; i++) { const y = -8 - i * 4.4, w = 5.5 - i * 0.8; c.beginPath(); c.ellipse((i % 2 ? 1 : -1) * w * 0.6, y + 2, 1.8, 0.8, 0, 0, 7); c.fill(); }
  } else {
    c.fillStyle = stamm; c.beginPath(); c.moveTo(-1.8, 1); c.lineTo(-1, -12); c.lineTo(1, -12); c.lineTo(1.8, 1); c.closePath(); c.fill();
    c.strokeStyle = stamm; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(0, -11); c.lineTo(-6, -18); c.moveTo(0, -11); c.lineTo(6, -19); c.moveTo(0, -12); c.lineTo(0.5, -22); c.stroke();
    c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(-4, -15.5); c.lineTo(-8, -16); c.moveTo(-6, -18); c.lineTo(-6.5, -22); c.moveTo(4, -16); c.lineTo(8.5, -15);
    c.moveTo(6, -19); c.lineTo(5, -23); c.moveTo(0.3, -18); c.lineTo(-3, -21.5); c.moveTo(0.4, -19); c.lineTo(3.5, -22.5); c.stroke();
    c.fillStyle = "rgba(176,98,44,0.8)";   // ein paar welke Blätter
    for (const [x, y] of [[-7.5, -16.5], [5.5, -23], [8, -15.5], [-3, -21.8]]) { c.beginPath(); c.ellipse(x, y, 1.2, 0.8, 0.4, 0, 7); c.fill(); }
  }
  if (reif) {   // Rabenland im Pakt mit dem Frost: Reif und Schnee auf einigen Ästen, ein Eiszapfen
    c.fillStyle = "rgba(244,249,253,0.95)"; c.strokeStyle = "rgba(244,249,253,0.95)";
    if (art === "tanne") {
      for (const [i, s] of [[0, -1], [2, 1], [3, -1], [5, 1]]) { const y = -6 - i * 4, w = 7.5 - i * 1.1; c.lineWidth = 1.7; c.beginPath(); c.moveTo(s * w * 0.25, y + 0.2 + (s > 0 ? 0.3 : 0)); c.lineTo(s * w * 0.95, y + 2.2 + (s > 0 ? -0.3 : 0)); c.stroke(); }
      c.beginPath(); c.ellipse(0, -30, 1.6, 1, 0, 0, 7); c.fill();
    } else {
      c.lineWidth = 1.8; c.beginPath(); c.moveTo(-1.5, -12.5); c.lineTo(-5.6, -17.4); c.moveTo(1.4, -12.8); c.lineTo(5.6, -18.3); c.stroke();
      c.lineWidth = 1.1; c.beginPath(); c.moveTo(-6, -18.6); c.lineTo(-6.4, -22); c.moveTo(6, -19.6); c.lineTo(5.2, -23); c.stroke();
      c.beginPath(); c.ellipse(0.5, -22.2, 1.3, 0.8, 0, 0, 7); c.fill();
    }
    c.fillStyle = "#e6f6ff"; c.beginPath(); c.moveTo(-7, -16); c.lineTo(-6, -16); c.lineTo(-6.6, -12.6); c.closePath(); c.fill();
  }
}
function baumKrone(c, art, r2, bn, schnee, stil) {
  if (stil === "kahl") return baumKroneKahl(c, art, r2);
  if (stil === "kahlfrost") return baumKroneKahl(c, art, r2, true);   // Rabenland im Pakt mit dem Frost: kahl, mit Reif
  if (stil === "frost") schnee = true;
  if (art === "tanne") {
    c.fillStyle = "#4a3320"; c.fillRect(-1.2, -5, 2.4, 6);
    const col = r2 > 0.5 ? "#2c5a3a" : "#356644";
    baumDreieck(c, 0, -5, 9, 12, col); baumDreieck(c, 0, -13, 7.2, 12, col); baumDreieck(c, 0, -21, 5, 11, col);
    c.fillStyle = "rgba(255,255,255,0.1)"; c.beginPath(); c.moveTo(0, -32); c.lineTo(5, -21); c.lineTo(0, -21); c.fill();
    if (schnee) { c.fillStyle = "rgba(240,246,250,0.85)"; c.beginPath(); c.moveTo(0, -32); c.lineTo(3.4, -25); c.lineTo(-3.4, -25); c.fill(); }
    if (stil === "frost") {   // Schnee auf jeder Astlage
      c.fillStyle = "rgba(242,247,251,0.92)";
      for (const [y, w] of [[-5, 9], [-13, 7.2], [-21, 5]]) { c.beginPath(); c.moveTo(-w * 0.55, y - 3.2); c.lineTo(0, y - 6.5); c.lineTo(w * 0.55, y - 3.2); c.lineTo(w * 0.2, y - 2.6); c.lineTo(-w * 0.25, y - 2.9); c.closePath(); c.fill(); }
    }
  } else {
    c.fillStyle = "#5a3f26"; c.fillRect(-1.5, -9, 3, 10);
    const dunkel = stil === "frost" ? (r2 > 0.5 ? "#4f6e5a" : "#58785f") : bn === "moor" ? "#3d5a35" : r2 > 0.5 ? "#3f7a3c" : "#4a8442";
    baumKreis(c, 0, -15, 8.5, dunkel); baumKreis(c, -5, -11.5, 6, dunkel); baumKreis(c, 5, -11.5, 6, dunkel);
    if (stil === "frost") {   // Schneehauben
      c.fillStyle = "rgba(242,247,251,0.95)";
      c.beginPath(); c.ellipse(0, -20.5, 7, 3.2, 0, Math.PI, 0); c.ellipse(-5.5, -15.5, 4.5, 2.2, 0, Math.PI, 0); c.ellipse(5.5, -15.5, 4.5, 2.2, 0, Math.PI, 0); c.fill();
    } else baumKreis(c, -2, -18, 4.6, "rgba(190,230,130,0.35)");
  }
}

function baumSchatten(c, art, rx) {
  c.fillStyle = "rgba(0,0,0,0.25)"; c.beginPath(); c.ellipse(1, 1, rx, rx * 0.42, 0, 0, 7); c.fill();
}

export function zeichneBaum(ctx, sx, sy, o = {}) {
  const art = o.art === "tanne" ? "tanne" : "baum", zustand = o.zustand || "steht";
  const p = Math.max(0, Math.min(1, o.p == null ? 0 : o.p));
  const r = o.variante == null ? 0.5 : o.variante, r2 = o.variante2 == null ? (o.variante == null ? 0.2 : o.variante) : o.variante2;
  const bn = o.boden || "", schnee = bn === "schnee", stil = o.stil || null;   // stil: "frost" | "kahl" | "kahlfrost"
  const s = 0.85 + r * 0.3, srx = art === "tanne" ? 7 : 8;
  const c = ctx;
  c.save();
  c.translate(sx, sy);

  if (zustand === "steht") {
    c.scale(s, s); baumSchatten(c, art, srx); baumKrone(c, art, r2, bn, schnee, stil);
  } else if (zustand === "faellt") {
    c.scale(s, s);
    baumSchatten(c, art, srx * (1 - 0.3 * p));
    // Stumpf bleibt stehen
    c.fillStyle = art === "tanne" ? "#4a3320" : "#5a3f26"; c.fillRect(-1.5, -2, 3, 3);
    const dir = o.richtung === -1 ? -1 : 1;
    const ang = (p * p * 1.5 + (p > 0.9 ? Math.sin((p - 0.9) * 30) * 0.03 * (1 - p) * 10 : 0)) * dir;
    c.rotate(ang);
    baumKrone(c, art, r2, bn, schnee, stil);
  } else if (zustand === "stumpf") {
    c.scale(s, s);
    c.fillStyle = "rgba(0,0,0,0.22)"; c.beginPath(); c.ellipse(1, 1, 4.5, 1.9, 0, 0, 7); c.fill();
    const br = art === "tanne" ? 1.8 : 2.1;
    c.fillStyle = art === "tanne" ? "#4a3320" : "#5a3f26"; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(-br, -3.2); c.lineTo(-br - 0.4, 0.8); c.lineTo(br + 0.4, 0.8); c.lineTo(br, -3.2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#d9b98a"; c.beginPath(); c.ellipse(0, -3.2, br, br * 0.5, 0, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = "#a07a48"; c.lineWidth = 0.35; c.beginPath(); c.ellipse(0, -3.2, br * 0.55, br * 0.26, 0, 0, 7); c.stroke();
    c.fillStyle = "#d9b98a"; c.fillRect(3, 0.2, 1.4, 0.7); c.fillRect(-4.2, 0, 1.2, 0.6); // Späne
  } else { // jung
    if (p < 0.22) { // Setzling
      const k = 0.5 + p / 0.22 * 0.5;
      c.fillStyle = "rgba(0,0,0,0.18)"; c.beginPath(); c.ellipse(0.5, 0.6, 2.5, 1.1, 0, 0, 7); c.fill();
      c.strokeStyle = "#6a4a2a"; c.lineWidth = 0.8; c.lineCap = "round";
      c.beginPath(); c.moveTo(0, 0.4); c.lineTo(0, -3 * k - 0.5); c.stroke();
      c.fillStyle = art === "tanne" ? "#2f6a3f" : "#5fa34a";
      c.beginPath(); c.ellipse(-1.3 * k, -2.6 * k - 0.4, 1.4 * k, 0.8 * k, -0.5, 0, 7); c.ellipse(1.3 * k, -3.4 * k - 0.4, 1.4 * k, 0.8 * k, 0.5, 0, 7); c.fill();
    } else {
      const k = (0.2 + 0.75 * ((p - 0.22) / 0.78)) * s;
      c.scale(k, k); baumSchatten(c, art, srx); baumKrone(c, art, r2, bn, schnee, stil);
    }
  }
  c.restore();
}

// ------------------------------------------------------------------ Pfeil
// g0/g1 (optional) = Boden-y von Start/Ziel für den Bodenschatten, falls Start/Ziel auf Körperhöhe liegen
export function zeichnePfeil(ctx, x0, y0, x1, y1, p, g0 = y0, g1 = y1) {
  const q = Math.max(0, Math.min(1, p)), c = ctx;
  const dist = Math.hypot(x1 - x0, y1 - y0), bg = Math.min(14, dist * 0.22);
  const pos = (u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - bg * 4 * u * (1 - u)];
  const [x, y] = pos(q), [xa, ya] = pos(Math.max(0, q - 0.02)), [xb, yb] = pos(Math.min(1, q + 0.02));
  const w = Math.atan2(yb - ya, xb - xa), dx = Math.cos(w), dy = Math.sin(w);
  c.save();
  c.lineCap = "round";
  c.strokeStyle = "rgba(0,0,0,0.18)"; c.lineWidth = 0.7; // Bodenschatten
  const [gx, gy] = [x, g0 + (g1 - g0) * q + 1];
  c.beginPath(); c.moveTo(gx - dx * 2, gy); c.lineTo(gx + dx * 2, gy); c.stroke();
  c.strokeStyle = "#e8dfc6"; c.lineWidth = 0.9;
  c.beginPath(); c.moveTo(x - dx * 5, y - dy * 5); c.lineTo(x + dx * 1.5, y + dy * 1.5); c.stroke();
  c.fillStyle = "#cfd3d8";
  c.beginPath(); c.moveTo(x + dx * 3, y + dy * 3); c.lineTo(x + dx * 0.8 - dy * 0.9, y + dy * 0.8 + dx * 0.9); c.lineTo(x + dx * 0.8 + dy * 0.9, y + dy * 0.8 - dx * 0.9); c.closePath(); c.fill();
  c.strokeStyle = "#b04a36"; c.lineWidth = 0.7; // Befiederung
  c.beginPath(); c.moveTo(x - dx * 5, y - dy * 5); c.lineTo(x - dx * 3.4, y - dy * 3.4); c.stroke();
  c.restore();
}

// ------------------------------------------------------------------ Wild: Hase, Wildschwein, Hirsch
// Hase: ~5 px hoch, lange Ohren, Hoppel-Animation beim Laufen.
export function zeichneHase(ctx, sx, sy, o = {}) {
  const pose = o.pose || "stehen", t = o.t || 0, c = ctx;
  c.save();
  c.translate(sx, sy);
  schattenOval(c, pose === "tot" ? 3.6 : 3.0, pose === "tot" ? 1.3 : 1.1, 0.26, pose === "tot" ? 0 : 5);
  if (o.blick === "links") c.scale(-1, 1);
  c.lineCap = "round"; c.lineJoin = "round";
  const FELL = "#a89478", BAUCH = "#e6dcc6", DUNKEL = "#6a5640";

  if (pose === "tot") {
    c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.55;
    c.beginPath(); c.ellipse(0, -1.4, 2.9, 1.4, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = BAUCH; c.beginPath(); c.ellipse(0.2, -0.7, 2.1, 0.55, 0, 0, 7); c.fill();
    c.fillStyle = FELL; c.beginPath(); c.ellipse(3.2, -1.1, 1.2, 0.8, 0.2, 0, 7); c.fill(); c.stroke();
    strich(c, () => { c.moveTo(2.6, -1.6); c.lineTo(5.0, -2.6); }, FELL, 0.7);
    c.fillStyle = "#f2ead8"; c.beginPath(); c.arc(-3.0, -1.7, 0.7, 0, 7); c.fill();
    c.restore(); return;
  }

  let hop = 0, streck = 0, kopfy = -4.3, kopfx = 2.5, ohr = 0;
  if (pose === "laufen") {
    const w = t / 130, s = Math.sin(w);
    hop = -Math.abs(s) * 2.8; streck = Math.max(0, Math.abs(s)) * 0.5; kopfy = -4.6 + hop * 0.15;
  } else if (pose === "grasen") {
    kopfy = -1.4 + Math.max(0, Math.sin(t / 500)) * 0.4; kopfx = 3.1;
  } else {
    ohr = Math.sin(t / 800) > 0.85 ? 0.5 : 0; kopfy = -4.6 + Math.sin(t / 1100) * 0.2;
  }
  c.translate(0, hop);
  // Hinterlauf (Keule) + Vorderlauf
  const sp = pose === "laufen" ? streck : 0;
  strich(c, () => { c.moveTo(-1.4, -1.6); c.lineTo(-1.4 - sp * 2.2, -hop * 0.9); c.moveTo(-0.4, -1.6); c.lineTo(-0.4 - sp * 2.2, -hop * 0.9); }, DUNKEL, 0.8);
  strich(c, () => { c.moveTo(1.6, -1.6); c.lineTo(1.9 + sp * 1.6, -hop * 0.9); }, DUNKEL, 0.6);
  // Körper
  c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.55;
  c.beginPath(); c.ellipse(-0.1, -2.7, 2.7, 1.8, pose === "laufen" ? -0.15 : -0.08, 0, 7); c.fill(); c.stroke();
  c.fillStyle = BAUCH; c.beginPath(); c.ellipse(0.4, -1.8, 1.7, 0.6, 0, 0, 7); c.fill();
  c.fillStyle = "#f4eddc"; c.beginPath(); c.arc(-2.7, -3.0, 0.8, 0, 7); c.fill(); // Blume (Schwänzchen)
  // Kopf + lange Ohren
  c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
  c.beginPath(); c.ellipse(kopfx, kopfy, 1.3, 1.0, 0.2, 0, 7); c.fill(); c.stroke();
  const od = pose === "grasen" ? 0.5 : 0, oh = pose === "laufen" ? 0.9 : 0;
  strich(c, () => {
    c.moveTo(kopfx - 0.6, kopfy - 0.6); c.lineTo(kopfx - 1.6 - oh - od, kopfy - 3.3 + od * 2 - ohr);
    c.moveTo(kopfx - 0.2, kopfy - 0.8); c.lineTo(kopfx - 0.6 - oh * 0.6 - od, kopfy - 3.6 + od * 2 - ohr);
  }, FELL, 0.85);
  c.fillStyle = "#1c120a"; c.fillRect(kopfx + 0.3, kopfy - 0.5, 0.5, 0.5);
  c.fillStyle = "#e8b9a8"; c.fillRect(kopfx + 1.1, kopfy - 0.1, 0.4, 0.4);
  c.restore();
}

// Wildschwein: gedrungen, dunkelbraun, Borstenkamm, kleine Hauer, ~8 px hoch.
export function zeichneWildschwein(ctx, sx, sy, o = {}) {
  const pose = o.pose || "stehen", t = o.t || 0, c = ctx;
  c.save();
  c.translate(sx, sy);
  schattenOval(c, pose === "tot" ? 6.4 : 5.4, pose === "tot" ? 2.2 : 1.9, 0.28, pose === "tot" ? 0 : 8);
  if (o.blick === "links") c.scale(-1, 1);
  c.lineCap = "round"; c.lineJoin = "round";
  const FELL = "#4e3a2c", HELL = "#6a503c", DUNKEL = "#2e2118", RUESSEL = "#8a6a56";

  if (pose === "tot") {
    c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.7;
    c.beginPath(); c.ellipse(0, -2.8, 5.2, 2.7, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = HELL; c.beginPath(); c.ellipse(0.3, -1.5, 4.0, 1.0, 0, 0, 7); c.fill();
    strich(c, () => { c.moveTo(2.6, -3.9); c.lineTo(5.8, -5.0); c.moveTo(-2.6, -4.0); c.lineTo(-5.4, -4.8); c.moveTo(0.4, -4.0); c.lineTo(0.4, -5.4); }, DUNKEL, 0.8);
    c.fillStyle = FELL; c.beginPath(); c.ellipse(5.6, -2.3, 2.3, 1.6, 0.1, 0, 7); c.fill(); c.stroke();
    c.fillStyle = RUESSEL; c.fillRect(7.0, -2.8, 1.3, 1.5);
    c.fillStyle = "#e8e0d0"; c.fillRect(6.6, -1.2, 1.4, 0.6);
    c.restore(); return;
  }

  let bob = 0, v0 = 0, v1 = 0, kopfy = -5.2, kopfx = 5.3;
  if (pose === "laufen") {
    const w = t / 150, s = Math.sin(w);
    bob = -Math.abs(s) * 1.1; v0 = Math.cos(w) * 2.2; v1 = -Math.cos(w) * 2.2; kopfy = -5.0 + bob * 0.3;
  } else if (pose === "grasen") {
    kopfy = -1.8 + Math.max(0, Math.sin(t / 420)) * 0.7; kopfx = 6.0; // wühlt mit dem Rüssel am Boden
  } else {
    kopfy = -5.4 + Math.sin(t / 1300) * 0.3;
  }
  c.translate(0, bob);
  const lb = pose === "laufen" ? 1 : 0;
  strich(c, () => {
    c.moveTo(-3.4, -3.4); c.lineTo(-3.4 + v1 * lb, -bob * 0.9);
    c.moveTo(-2.2, -3.4); c.lineTo(-2.2 + v0 * lb, -bob * 0.9 - 0.2);
    c.moveTo(2.6, -3.4); c.lineTo(2.6 + v0 * lb, -bob * 0.9);
    c.moveTo(3.8, -3.4); c.lineTo(3.8 + v1 * lb, -bob * 0.9 - 0.2);
  }, DUNKEL, 1.1);
  // Körper: hinten niedriger, Widerrist hoch
  c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.7;
  c.beginPath(); c.moveTo(-5.6, -3.6); c.quadraticCurveTo(-5.4, -7.0, -1.0, -7.6); c.quadraticCurveTo(3.4, -8.4, 5.0, -5.6);
  c.quadraticCurveTo(5.4, -2.8, 2.0, -2.4); c.lineTo(-3.0, -2.2); c.quadraticCurveTo(-5.8, -2.2, -5.6, -3.6); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = HELL; c.beginPath(); c.ellipse(0.2, -3.2, 3.6, 0.8, 0, 0, 7); c.fill();
  // Borstenkamm
  c.fillStyle = DUNKEL;
  c.beginPath(); c.moveTo(-4.6, -6.1);
  for (let i = 0; i < 6; i++) { const x = -4.6 + i * 1.5; c.lineTo(x + 0.4, -8.0 - (i === 2 || i === 3 ? 0.6 : 0)); c.lineTo(x + 1.5, -7.0 - (i > 3 ? i * 0.1 : 0)); }
  c.lineTo(3.5, -6.6); c.closePath(); c.fill();
  strich(c, () => { c.moveTo(-5.5, -4.6); c.quadraticCurveTo(-7.0, -4.8, -6.6, -2.6); }, DUNKEL, 0.5); // Ringelschwänzchen
  // Kopf: Keil mit Rüssel
  c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.65;
  c.beginPath(); c.moveTo(kopfx - 2.4, kopfy - 2.0); c.lineTo(kopfx + 1.2, kopfy - 1.2); c.lineTo(kopfx + 3.0, kopfy + 0.7);
  c.lineTo(kopfx + 2.4, kopfy + 1.8); c.lineTo(kopfx - 2.0, kopfy + 1.9); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = RUESSEL; c.beginPath(); c.ellipse(kopfx + 2.8, kopfy + 0.9, 0.9, 1.0, 0, 0, 7); c.fill();
  c.fillStyle = "#1c120a"; c.fillRect(kopfx + 2.5, kopfy + 0.5, 0.35, 0.35);
  // Ohr + Auge + Hauer
  c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.45;
  c.beginPath(); c.moveTo(kopfx - 1.5, kopfy - 1.6); c.lineTo(kopfx - 1.0, kopfy - 3.4); c.lineTo(kopfx + 0.1, kopfy - 1.6); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = "#f0d070"; c.fillRect(kopfx + 0.6, kopfy - 0.5, 0.6, 0.6);
  c.fillStyle = "#efe6cf"; c.beginPath(); c.moveTo(kopfx + 1.7, kopfy + 1.7); c.lineTo(kopfx + 2.2, kopfy + 0.5); c.lineTo(kopfx + 2.6, kopfy + 1.8); c.closePath(); c.fill();
  c.restore();
}

// ------------------------------------------------------------------ Kuh (zahm, Viehhof)
// o.var 0..2: Fell (braun gefleckt / schwarz-weiß / hellbraun); pose: stehen | grasen | laufen
export function zeichneKuh(ctx, sx, sy, o = {}) {
  const pose = o.pose || "stehen", t = o.t || 0, c = ctx, vr = (o.var | 0) % 3;
  c.save();
  c.translate(sx, sy);
  schattenOval(c, 6.6, 2.3, 0.28, 10);
  if (o.blick === "links") c.scale(-1, 1);
  c.lineCap = "round"; c.lineJoin = "round";
  const F = [{ k: "#ece5d4", f: "#8a5230" }, { k: "#ebe8e0", f: "#2a2623" }, { k: "#b27a50", f: "#8a5a38" }][vr], DUNKEL = "#3a281a", HORN = "#efe6cc";
  let bob = 0, v0 = 0, v1 = 0, kopfy = -8.6, kopfx = 6.8;
  if (pose === "laufen") {
    const w = t / 330, s = Math.sin(w);
    bob = -Math.abs(s) * 0.8; v0 = Math.cos(w) * 1.9; v1 = -Math.cos(w) * 1.9; kopfy = -8.2 + bob * 0.3;
  } else if (pose === "grasen") {
    kopfy = -2.6 + Math.max(0, Math.sin(t / 900)) * 0.7; kopfx = 7.4;
  } else {
    kopfy = -8.5 + Math.sin(t / 1700) * 0.3;
  }
  c.translate(0, bob);
  const lb = pose === "laufen" ? 1 : 0;
  strich(c, () => {
    c.moveTo(-4.0, -4.6); c.lineTo(-4.0 + v1 * lb, -bob * 0.9);
    c.moveTo(-2.7, -4.6); c.lineTo(-2.7 + v0 * lb, -bob * 0.9 - 0.2);
    c.moveTo(3.2, -4.6); c.lineTo(3.2 + v0 * lb, -bob * 0.9);
    c.moveTo(4.5, -4.6); c.lineTo(4.5 + v1 * lb, -bob * 0.9 - 0.2);
  }, DUNKEL, 1.2);
  // Schwanz mit Quaste
  strich(c, () => { c.moveTo(-5.5, -7.6); c.quadraticCurveTo(-7.2, -6.4, -6.8, -4.2); }, DUNKEL, 0.6);
  c.fillStyle = DUNKEL; c.beginPath(); c.ellipse(-6.8, -3.8, 0.7, 1.0, 0, 0, 7); c.fill();
  // Hals
  strich(c, () => { c.moveTo(4.2, -7.0); c.lineTo(kopfx - 1.2, kopfy + 0.6); }, F.k, 3.0);
  // Körper
  c.fillStyle = F.k; c.strokeStyle = KONTUR; c.lineWidth = 0.7;
  c.beginPath(); c.ellipse(0, -6.8, 5.8, 3.0, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = F.f;
  if (vr < 2) {
    c.beginPath(); c.ellipse(-1.9, -8.0, 2.0, 1.3, 0.2, 0, 7); c.fill();
    c.beginPath(); c.ellipse(2.6, -6.0, 1.5, 1.1, -0.2, 0, 7); c.fill();
    c.beginPath(); c.ellipse(-4.2, -6.0, 1.0, 1.3, 0, 0, 7); c.fill();
  } else { c.fillStyle = "#c99b72"; c.beginPath(); c.ellipse(0.2, -5.2, 4.2, 1.0, 0, 0, 7); c.fill(); }
  // Euter
  c.fillStyle = "#eaa9a0"; c.beginPath(); c.ellipse(-2.0, -3.9, 1.2, 0.8, 0, 0, 7); c.fill();
  // Kopf: breit, rosa Maul, Hörner, Ohr
  c.fillStyle = F.k; c.strokeStyle = KONTUR; c.lineWidth = 0.6;
  c.beginPath(); c.ellipse(kopfx, kopfy, 2.3, 1.7, 0.35, 0, 7); c.fill(); c.stroke();
  c.fillStyle = F.f; c.beginPath(); c.ellipse(kopfx - 0.7, kopfy - 0.5, 1.1, 0.8, 0.2, 0, 7); c.fill();
  c.fillStyle = "#eab2a6"; c.beginPath(); c.ellipse(kopfx + 1.8, kopfy + 0.7, 1.1, 0.9, 0.35, 0, 7); c.fill();
  c.fillStyle = "#1c120a"; c.fillRect(kopfx + 0.5, kopfy - 0.3, 0.6, 0.6);
  strich(c, () => { c.moveTo(kopfx - 0.9, kopfy - 1.3); c.quadraticCurveTo(kopfx - 2.2, kopfy - 2.4, kopfx - 1.2, kopfy - 3.5); }, HORN, 0.6);
  c.fillStyle = F.f; c.beginPath(); c.moveTo(kopfx - 1.4, kopfy - 0.6); c.lineTo(kopfx - 3.2, kopfy - 1.2); c.lineTo(kopfx - 1.6, kopfy + 0.4); c.closePath(); c.fill();
  // Glocke
  if (pose !== "laufen") { c.fillStyle = "#e6bc52"; c.fillRect(kopfx - 2.0, kopfy + 1.4, 0.9, 0.9); }
  c.restore();
}

// ------------------------------------------------------------------ Schaf (zahm, Viehhof)
// o.var 0..2: Wolle weiß / hellgrau / dunkelbraun
export function zeichneSchaf(ctx, sx, sy, o = {}) {
  const pose = o.pose || "stehen", t = o.t || 0, c = ctx, vr = (o.var | 0) % 3;
  c.save();
  c.translate(sx, sy);
  schattenOval(c, 4.6, 1.7, 0.26, 7);
  if (o.blick === "links") c.scale(-1, 1);
  c.lineCap = "round"; c.lineJoin = "round";
  const WOLLE = ["#f3efe4", "#d9d4c6", "#74624f"][vr], SCHAT = ["#cfc8b6", "#b3ad9d", "#4e4032"][vr], GESICHT = vr === 2 ? "#2a2018" : "#4a3a30";
  let hop = 0, v0 = 0, v1 = 0, kopfy = -6.4, kopfx = 4.6;
  if (pose === "laufen") {
    const w = t / 240, s = Math.sin(w);
    hop = -Math.abs(s) * 1.1; v0 = Math.cos(w) * 1.7; v1 = -Math.cos(w) * 1.7; kopfy = -6.6 + hop * 0.2;
  } else if (pose === "grasen") {
    kopfy = -1.8 + Math.max(0, Math.sin(t / 800)) * 0.6; kopfx = 5.0;
  } else {
    kopfy = -6.4 + Math.sin(t / 1500) * 0.3;
  }
  c.translate(0, hop);
  const lb = pose === "laufen" ? 1 : 0;
  strich(c, () => {
    c.moveTo(-2.4, -3.2); c.lineTo(-2.4 + v1 * lb, -hop * 0.9);
    c.moveTo(-1.2, -3.2); c.lineTo(-1.2 + v0 * lb, -hop * 0.9 - 0.2);
    c.moveTo(1.6, -3.2); c.lineTo(1.6 + v0 * lb, -hop * 0.9);
    c.moveTo(2.8, -3.2); c.lineTo(2.8 + v1 * lb, -hop * 0.9 - 0.2);
  }, GESICHT, 0.9);
  // Hals (dunkel, kurz)
  strich(c, () => { c.moveTo(2.8, -4.6); c.lineTo(kopfx - 0.6, kopfy + 0.4); }, GESICHT, 1.6);
  // Wollkörper: mehrere Kreise, Kontur außen
  const K = [[-2.9, -4.7, 2.0], [-1.0, -5.9, 2.2], [1.3, -5.8, 2.1], [3.0, -4.6, 1.9], [-0.9, -3.8, 2.2], [1.7, -3.8, 2.0]];
  c.fillStyle = WOLLE; c.strokeStyle = KONTUR; c.lineWidth = 0.6;
  for (const [x, y, r] of K) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); }
  for (const [x, y, r] of K) { c.beginPath(); c.arc(x, y, r - 0.5, 0, 7); c.fill(); }
  c.strokeStyle = SCHAT; c.lineWidth = 0.5;
  c.beginPath(); c.arc(-0.6, -4.2, 1.5, 0.3, 2.6); c.arc(2.2, -4.0, 1.1, 0.4, 2.4); c.stroke();
  // Kopf
  c.fillStyle = GESICHT; c.strokeStyle = KONTUR; c.lineWidth = 0.55;
  c.beginPath(); c.ellipse(kopfx, kopfy, 1.7, 1.3, 0.3, 0, 7); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(kopfx - 0.8, kopfy - 0.6); c.lineTo(kopfx - 2.6, kopfy - 1.2); c.lineTo(kopfx - 1.0, kopfy + 0.3); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = WOLLE; c.beginPath(); c.arc(kopfx - 0.5, kopfy - 1.2, 0.9, 0, 7); c.fill();
  c.fillStyle = "#f0e0c0"; c.fillRect(kopfx + 0.4, kopfy - 0.4, 0.5, 0.5);
  c.restore();
}

// ------------------------------------------------------------------ Ziege (zahm, Viehhof)
// o.var 0..2: weiß / braun-weiß / schwarz-braun; pose: stehen | grasen | laufen
export function zeichneZiege(ctx, sx, sy, o = {}) {
  const pose = o.pose || "stehen", t = o.t || 0, c = ctx, vr = (o.var | 0) % 3;
  c.save();
  c.translate(sx, sy);
  schattenOval(c, 4.6, 1.7, 0.26, 8);
  if (o.blick === "links") c.scale(-1, 1);
  c.lineCap = "round"; c.lineJoin = "round";
  const FELL = ["#f1ece0", "#a8714a", "#2e2824"][vr], ZWEIT = ["#d6cfbd", "#efe8d8", "#8a5a38"][vr], DUNKEL = vr === 0 ? "#6a5a48" : "#2a1e16", HORN = "#d8caa4";
  let bob = 0, v0 = 0, v1 = 0, kopfy = -8.0, kopfx = 5.0;
  if (pose === "laufen") {
    const w = t / 260, s = Math.sin(w);
    bob = -Math.abs(s) * 1.0; v0 = Math.cos(w) * 1.8; v1 = -Math.cos(w) * 1.8; kopfy = -8.0 + bob * 0.3;
  } else if (pose === "grasen") {
    kopfy = -2.2 + Math.max(0, Math.sin(t / 850)) * 0.6; kopfx = 5.6;
  } else {
    kopfy = -8.0 + Math.sin(t / 1600) * 0.3;
  }
  c.translate(0, bob);
  const lb = pose === "laufen" ? 1 : 0;
  // schlanke Beine
  strich(c, () => {
    c.moveTo(-2.9, -4.2); c.lineTo(-2.9 + v1 * lb, -bob * 0.9);
    c.moveTo(-1.7, -4.2); c.lineTo(-1.7 + v0 * lb, -bob * 0.9 - 0.2);
    c.moveTo(2.0, -4.2); c.lineTo(2.0 + v0 * lb, -bob * 0.9);
    c.moveTo(3.2, -4.2); c.lineTo(3.2 + v1 * lb, -bob * 0.9 - 0.2);
  }, DUNKEL, 0.8);
  // kurzer hochstehender Schwanz
  strich(c, () => { c.moveTo(-4.0, -6.2); c.lineTo(-4.9, -8.0); }, FELL, 0.9);
  // Hals
  strich(c, () => { c.moveTo(3.0, -5.6); c.lineTo(kopfx - 0.8, kopfy + 0.4); }, FELL, 2.0);
  // Körper
  c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.65;
  c.beginPath(); c.ellipse(-0.2, -5.4, 4.4, 2.0, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = ZWEIT;
  if (vr === 1) { c.beginPath(); c.ellipse(1.0, -4.6, 2.2, 1.0, 0, 0, 7); c.fill(); }
  else if (vr === 2) { c.beginPath(); c.ellipse(-0.4, -6.2, 3.2, 0.9, 0, 0, 7); c.fill(); }
  else { c.beginPath(); c.ellipse(-0.4, -4.4, 3.0, 0.8, 0, 0, 7); c.fill(); }
  // kleines Euter
  c.fillStyle = "#eaa9a0"; c.beginPath(); c.ellipse(-2.0, -3.4, 0.9, 0.7, 0, 0, 7); c.fill();
  // Kopf: schmal, Kinnbart, Hörner nach hinten, Ohr
  c.fillStyle = FELL; c.strokeStyle = KONTUR; c.lineWidth = 0.55;
  c.beginPath(); c.ellipse(kopfx, kopfy, 1.7, 1.2, 0.4, 0, 7); c.fill(); c.stroke();
  c.fillStyle = vr === 2 ? "#4a3a30" : "#e6c4b0"; c.beginPath(); c.ellipse(kopfx + 1.3, kopfy + 0.6, 0.7, 0.6, 0.4, 0, 7); c.fill();
  c.fillStyle = "#140c06"; c.fillRect(kopfx + 0.2, kopfy - 0.4, 0.5, 0.5);
  // Hörner: lang, nach hinten gebogen
  strich(c, () => { c.moveTo(kopfx - 0.5, kopfy - 0.9); c.quadraticCurveTo(kopfx - 1.4, kopfy - 2.4, kopfx - 3.0, kopfy - 2.3); }, HORN, 0.55);
  // Ohr seitlich
  c.fillStyle = ZWEIT; c.strokeStyle = KONTUR; c.lineWidth = 0.45;
  c.beginPath(); c.moveTo(kopfx - 0.6, kopfy - 0.2); c.lineTo(kopfx - 2.5, kopfy + 0.2); c.lineTo(kopfx - 0.8, kopfy + 0.7); c.closePath(); c.fill(); c.stroke();
  // Kinnbart
  strich(c, () => { c.moveTo(kopfx + 1.2, kopfy + 1.0); c.lineTo(kopfx + 1.0, kopfy + 2.2); }, vr === 0 ? "#cfc7b2" : DUNKEL, 0.6);
  c.restore();
}

// ------------------------------------------------------------------ Schwein (zahm, Viehhof)
// o.var 0..2: rosa / rosa mit dunklen Flecken / braun (Weideschwein); pose: stehen | grasen | laufen
export function zeichneSchwein(ctx, sx, sy, o = {}) {
  const pose = o.pose || "stehen", t = o.t || 0, c = ctx, vr = (o.var | 0) % 3;
  c.save();
  c.translate(sx, sy);
  schattenOval(c, 4.8, 1.8, 0.28, 6);
  if (o.blick === "links") c.scale(-1, 1);
  c.lineCap = "round"; c.lineJoin = "round";
  const HAUTF = ["#f0b4aa", "#efb8ae", "#9a6a48"][vr], DUNK = ["#d98d84", "#d98d84", "#6e4628"][vr], RUESSEL = vr === 2 ? "#c89478" : "#f6c6bc";
  let bob = 0, v0 = 0, v1 = 0, kopfy = -3.8, kopfx = 5.0;
  if (pose === "laufen") {
    const w = t / 250, s = Math.sin(w);
    bob = -Math.abs(s) * 0.9; v0 = Math.cos(w) * 1.5; v1 = -Math.cos(w) * 1.5; kopfy = -3.8 + bob * 0.3;
  } else if (pose === "grasen") {
    kopfy = -1.8 + Math.max(0, Math.sin(t / 700)) * 0.6; kopfx = 5.4;
  } else {
    kopfy = -3.8 + Math.sin(t / 1500) * 0.25;
  }
  c.translate(0, bob);
  const lb = pose === "laufen" ? 1 : 0;
  // kurze Beine mit dunklen Klauen
  strich(c, () => {
    c.moveTo(-2.9, -2.4); c.lineTo(-2.9 + v1 * lb, -bob * 0.9);
    c.moveTo(-1.6, -2.4); c.lineTo(-1.6 + v0 * lb, -bob * 0.9 - 0.2);
    c.moveTo(2.0, -2.4); c.lineTo(2.0 + v0 * lb, -bob * 0.9);
    c.moveTo(3.3, -2.4); c.lineTo(3.3 + v1 * lb, -bob * 0.9 - 0.2);
  }, DUNK, 1.1);
  // Ringelschwanz
  strich(c, () => { c.moveTo(-4.4, -4.4); c.bezierCurveTo(-5.8, -5.0, -5.2, -6.4, -4.4, -5.8); c.bezierCurveTo(-4.0, -5.5, -4.6, -5.0, -4.9, -5.3); }, DUNK, 0.55);
  // Körper: rund und rundlich
  c.fillStyle = HAUTF; c.strokeStyle = KONTUR; c.lineWidth = 0.7;
  c.beginPath(); c.ellipse(-0.3, -3.9, 4.7, 2.7, 0, 0, 7); c.fill(); c.stroke();
  if (vr === 1) {
    c.fillStyle = "#6a4a40";
    c.beginPath(); c.ellipse(-2.0, -4.9, 1.6, 1.0, 0.2, 0, 7); c.fill();
    c.beginPath(); c.ellipse(1.8, -3.0, 1.3, 0.9, -0.2, 0, 7); c.fill();
  } else {
    c.fillStyle = DUNK; c.globalAlpha = 0.35; c.beginPath(); c.ellipse(-0.3, -2.4, 3.8, 0.9, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  // Kopf: rund, Rüssel vorn, Schlappohr
  c.fillStyle = HAUTF; c.strokeStyle = KONTUR; c.lineWidth = 0.6;
  c.beginPath(); c.ellipse(kopfx, kopfy, 2.2, 1.9, 0.2, 0, 7); c.fill(); c.stroke();
  c.fillStyle = RUESSEL; c.beginPath(); c.ellipse(kopfx + 1.9, kopfy + 0.5, 1.1, 1.0, 0.2, 0, 7); c.fill(); c.stroke();
  c.fillStyle = "#6a3a38"; c.fillRect(kopfx + 1.7, kopfy + 0.2, 0.4, 0.5); c.fillRect(kopfx + 2.4, kopfy + 0.3, 0.4, 0.5);
  c.fillStyle = "#140c06"; c.fillRect(kopfx + 0.3, kopfy - 0.7, 0.55, 0.55);
  c.fillStyle = DUNK; c.strokeStyle = KONTUR; c.lineWidth = 0.5;
  c.beginPath(); c.moveTo(kopfx - 0.9, kopfy - 1.7); c.lineTo(kopfx - 2.0, kopfy - 0.2); c.lineTo(kopfx - 0.2, kopfy - 0.5); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

// Einheitlicher Einstieg: o.art = "reh" | "hirsch" | "hase" | "wildschwein" | "kuh" | "schaf" | "ziege" | "schwein" (sonst Reh)
export function zeichneTier(ctx, sx, sy, o = {}) {
  const art = o.art;
  if (art === "ziege") return zeichneZiege(ctx, sx, sy, o);
  if (art === "schwein") return zeichneSchwein(ctx, sx, sy, o);
  if (art === "hase") return zeichneHase(ctx, sx, sy, o);
  if (art === "wildschwein") return zeichneWildschwein(ctx, sx, sy, o);
  if (art === "kuh") return zeichneKuh(ctx, sx, sy, o);
  if (art === "schaf") return zeichneSchaf(ctx, sx, sy, o);
  if (art === "hirsch") {
    // etwas größer: um den Bodenpunkt skalieren, Geweih dazu
    ctx.save(); ctx.translate(sx, sy); ctx.scale(1.18, 1.18);
    zeichneReh(ctx, 0, 0, { ...o, geweih: true });
    ctx.restore(); return;
  }
  return zeichneReh(ctx, sx, sy, { ...o, geweih: false });
}

// ------------------------------------------------------------------ Ruhe: z z Z + Statusblase
// (sx, sy) = Kopfpunkt. Drei Buchstaben steigen nacheinander auf und verblassen.
export function zeichneZzz(ctx, sx, sy, t = 0) {
  const c = ctx;
  c.save();
  c.textAlign = "center"; c.textBaseline = "middle";
  const buchst = ["z", "z", "Z"], gr = [4.6, 5.8, 7.2];
  for (let i = 0; i < 3; i++) {
    const ph = ((t / 2400 + i / 3) % 1);          // 0..1 je Buchstabe
    const a = Math.sin(ph * Math.PI);              // ein- und ausblenden
    const x = sx + 2.6 + ph * 5.5 + Math.sin(ph * 6.28 + i) * 0.8, y = sy - 2.5 - ph * 11;
    c.globalAlpha = Math.max(0, a) * 0.95;
    c.font = `800 ${gr[i]}px Nunito, sans-serif`;
    c.lineWidth = 1.4; c.strokeStyle = "rgba(20,28,50,0.85)"; c.lineJoin = "round";
    c.strokeText(buchst[i], x, y);
    c.fillStyle = "#e4efff"; c.fillText(buchst[i], x, y);
  }
  c.restore();
}

// Sprechblase über einem Gebäude. (sx, sy) = Spitze des Zipfels. o.art: "voll" | "erschoepft" | "leer" | "zutaten"
// (Schmelze: Erz fehlt im Lager – zwei Erzklumpen + „?“); o.skala (Standard 1).
export function zeichneStatusBlase(ctx, sx, sy, o = {}) {
  const c = ctx, t = o.t || 0, k = o.skala || 1, zut = o.art === "zutaten", voll = o.art !== "erschoepft" && o.art !== "leer" && !zut;
  const leer = o.art === "leer";
  const wipp = Math.sin(t / 420) * (leer ? 0.6 : 1.2) * k;
  const b = 30 * k, h = 22 * k, zip = 6 * k, r = 6 * k;
  const x0 = sx - b / 2, y1 = sy - zip + wipp, y0 = y1 - h;
  c.save();
  c.lineJoin = "round"; c.lineCap = "round";
  // Blase mit Zipfel
  c.beginPath();
  c.moveTo(x0 + r, y0); c.lineTo(x0 + b - r, y0); c.quadraticCurveTo(x0 + b, y0, x0 + b, y0 + r);
  c.lineTo(x0 + b, y1 - r); c.quadraticCurveTo(x0 + b, y1, x0 + b - r, y1);
  c.lineTo(sx + 3.5 * k, y1); c.lineTo(sx, sy + wipp); c.lineTo(sx - 3.5 * k, y1);
  c.lineTo(x0 + r, y1); c.quadraticCurveTo(x0, y1, x0, y1 - r); c.lineTo(x0, y0 + r); c.quadraticCurveTo(x0, y0, x0 + r, y0); c.closePath();
  c.fillStyle = leer ? "rgba(34,40,58,0.9)" : "rgba(34,26,20,0.93)"; c.fill();
  c.lineWidth = 1.8 * k; c.strokeStyle = leer ? "#9fb4d8" : voll ? "#f3e6c4" : "#ffd36a"; c.stroke();
  const my = y0 + h / 2;
  if (voll) {
    // Kiste (Lager) + rotes Ausrufezeichen
    const kx = x0 + 5 * k, ky = my - 5 * k, kw = 12 * k, kh = 10 * k;
    c.fillStyle = "#b98a4e"; c.fillRect(kx, ky, kw, kh);
    c.fillStyle = "#8a6232"; c.fillRect(kx, ky + kh * 0.42, kw, kh * 0.16); c.fillRect(kx + kw * 0.42, ky, kw * 0.16, kh);
    c.lineWidth = 0.9 * k; c.strokeStyle = "#3a2612"; c.strokeRect(kx, ky, kw, kh);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 ${15 * k}px Nunito, sans-serif`;
    c.lineWidth = 2.2 * k; c.strokeStyle = "#2a0d08"; c.strokeText("!", x0 + b - 8 * k, my + 0.5 * k);
    c.fillStyle = "#ff4a36"; c.fillText("!", x0 + b - 8 * k, my + 0.5 * k);
  } else if (leer) {   // niemand arbeitet: ruhiges, gedämpftes "z z"
    c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    const zz = [["z", 8, -3.5, 0], ["z", 11, 1.5, 3.5], ["Z", 14, 3.5, -2.5]];
    for (const [ch, gr, dx, dy] of zz) {
      c.font = `800 ${gr * k}px Nunito, sans-serif`;
      c.lineWidth = 2 * k; c.strokeStyle = "rgba(14,20,38,0.9)"; c.strokeText(ch, sx + (dx - 3) * k, my + dy * k);
      c.fillStyle = "#c9d8f2"; c.fillText(ch, sx + (dx - 3) * k, my + dy * k);
    }
  } else if (zut) {   // Zutaten fehlen: Kupfer- und Zinnklumpen, dahinter ein gelbes „?“
    const klumpen = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.lineWidth = 0.8 * k; c.strokeStyle = "#2a1a0c"; c.stroke(); };
    klumpen(x0 + 8 * k, my + 1.5 * k, 3.6 * k, "#d98a4e");
    klumpen(x0 + 13.5 * k, my - 1.5 * k, 3.1 * k, "#d3dde2");
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 ${15 * k}px Nunito, sans-serif`;
    c.lineWidth = 2.2 * k; c.strokeStyle = "#2a1e08"; c.strokeText("?", x0 + b - 7.5 * k, my + 0.5 * k);
    c.fillStyle = "#ffd36a"; c.fillText("?", x0 + b - 7.5 * k, my + 0.5 * k);
  } else {
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 ${17 * k}px Nunito, sans-serif`;
    c.lineWidth = 2.2 * k; c.strokeStyle = "#2a1e08"; c.strokeText("?", sx, my + 0.5 * k);
    c.fillStyle = "#ffd36a"; c.fillText("?", sx, my + 0.5 * k);
  }
  c.restore();
}

// Kleines, dezentes Abzeichen "+N" mit Arbeiter-Symbol: es passt noch jemand hinein. (sx, sy) = Mitte des Abzeichens.
export function zeichnePlatzAbzeichen(ctx, sx, sy, o = {}) {
  const c = ctx, k = o.skala || 1, n = Math.max(1, o.frei | 0 || 1);
  const b = 24 * k, h = 11 * k;
  c.save();
  c.lineJoin = "round";
  c.beginPath();
  if (c.roundRect) c.roundRect(sx - b / 2, sy - h / 2, b, h, h / 2); else c.rect(sx - b / 2, sy - h / 2, b, h);
  c.fillStyle = "rgba(34,26,20,0.82)"; c.fill();
  c.lineWidth = 1 * k; c.strokeStyle = "rgba(230,188,82,0.9)"; c.stroke();
  // winziger Arbeiter (Kopf + Körper mit Helm)
  const ax = sx - b / 2 + 6 * k;
  c.fillStyle = "#e6bc52"; c.beginPath(); c.arc(ax, sy - 2 * k, 1.8 * k, 0, 7); c.fill();
  c.beginPath(); c.moveTo(ax - 3 * k, sy + 4 * k); c.quadraticCurveTo(ax, sy - 1 * k, ax + 3 * k, sy + 4 * k); c.closePath(); c.fill();
  c.textAlign = "center"; c.textBaseline = "middle";
  c.font = `800 ${8 * k}px Nunito, sans-serif`; c.fillStyle = "#f0e7d6";
  c.fillText("+" + n, sx + 4.5 * k, sy + 0.5 * k);
  c.restore();
}

// Feld-Vorstufen (o.phase leer / gesaet / geduengt): Beet + Furchen sind schon gezeichnet. Je Stufe nur 1-3 Pfade, Positionen per Hash (kein Flackern).
function feldVorstufe(c, pt, rv, N, phase, duerr) {
  const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  const kr = 0.47;
  if (phase === "geduengt") {   // feuchte, satte Erde + Mistflecken + erste grüne Spitzen
    c.beginPath();
    for (const [u, v] of [[-kr, -kr], [kr, -kr], [kr, kr], [-kr, kr]]) { const [x, y] = pt(u, v); if (u < 0 && v < 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.closePath(); c.fillStyle = duerr ? "rgba(26,18,10,0.30)" : "rgba(34,20,8,0.34)"; c.fill();
  }
  if (phase === "leer") {   // kurze helle Stoppeln (frisch gemäht)
    c.beginPath();
    for (let k = 0; k < N; k++) for (let i = 0; i < 8; i++) {
      if (hs(k + 3, i) < 0.3) continue;
      const [x, y] = pt(-0.42 + i * 0.12 + (k % 2) * 0.05, rv(k));
      c.moveTo(x, y); c.lineTo(x + (hs(i, k) - 0.5) * 0.8, y - 0.9 - hs(k, i + 4) * 0.9);
    }
    c.lineWidth = 0.7; c.strokeStyle = duerr ? "#a39578" : "#d9c27c"; c.stroke();
  } else if (phase === "gesaet") {   // helle Saatkörner in den Furchen
    c.beginPath();
    for (let k = 0; k < N - 1; k++) {
      const v = (rv(k) + rv(k + 1)) / 2;
      for (let i = 0; i < 9; i++) {
        if (hs(k + 11, i) < 0.2) continue;
        const [x, y] = pt(-0.4 + i * 0.1 + hs(i, k) * 0.05, v + (hs(k, i + 2) - 0.5) * 0.03);
        c.rect(x - 0.45, y - 0.45, 0.9, 0.9);
      }
    }
    c.fillStyle = duerr ? "#c3b594" : "#f0e2a8"; c.fill();
  } else if (phase === "geduengt") {
    c.beginPath();   // dunkle Dungbrocken
    for (let i = 0; i < 9; i++) {
      const [x, y] = pt(-0.38 + hs(i, 1) * 0.76, -0.38 + hs(i, 5) * 0.76), r = 0.9 + hs(i, 9) * 0.7;
      c.moveTo(x + r * 1.3, y); c.ellipse(x, y, r * 1.3, r * 0.7, 0, 0, 7);
    }
    c.fillStyle = duerr ? "#2e2216" : "#2c1c0e"; c.fill();
    c.beginPath();   // erste winzige Spitzen
    for (let k = 0; k < N; k++) for (let i = 0; i < 8; i += 2) {
      if (hs(k + 7, i) < 0.35) continue;
      const [x, y] = pt(-0.4 + i * 0.12 + (k % 2) * 0.05, rv(k));
      c.moveTo(x, y); c.lineTo(x, y - 1.1);
    }
    c.lineWidth = 0.7; c.strokeStyle = duerr ? "#7d8460" : "#7ec45a"; c.stroke();
  }
}

// Dürres Feld (Rabenclan): ausgedörrtes Beet, Risse, lückige fahle Halme (teils geknickt), wenige dunkle Ähren.
// Lücken/Knicke fest per Position (Hash), nicht zufällig -> kein Flackern.
function zeichneFeldDuerr(ctx, cx, cy, o = {}) {
  const c = ctx, t = o.t || 0, q = Math.max(0, Math.min(1, o.reife == null ? (o.phase === "waechst" ? 0 : 1) : o.reife));
  const pt = (u, v) => [cx + (u - v) * 16, cy + (u + v) * 8];
  const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  const kr = 0.47;
  c.save();
  c.lineCap = "round"; c.lineJoin = "round";
  // Beet: graubraun, ausgetrocknet
  c.beginPath();
  for (const [u, v] of [[-kr, -kr], [kr, -kr], [kr, kr], [-kr, kr]]) { const [x, y] = pt(u, v); if (u < 0 && v < 0) c.moveTo(x, y); else c.lineTo(x, y); }
  c.closePath(); c.fillStyle = "#7d6850"; c.fill(); c.strokeStyle = "rgba(40,26,16,0.7)"; c.lineWidth = 0.8; c.stroke();
  // Furchen: dunkler
  const N = 6, rv = (k) => -0.38 + k * (0.76 / (N - 1));
  c.beginPath();
  for (let k = 0; k < N - 1; k++) { const v = (rv(k) + rv(k + 1)) / 2, [x0, y0] = pt(-kr + 0.02, v), [x1, y1] = pt(kr - 0.02, v); c.moveTo(x0, y0); c.lineTo(x1, y1); }
  c.lineWidth = 1.5; c.strokeStyle = "#42301e"; c.stroke();
  const phase = o.phase;
  if (phase === "leer" || phase === "gesaet" || phase === "geduengt") { feldVorstufe(c, pt, rv, N, phase, true); c.restore(); return; }
  // Risse: wenige feste Zickzack-Linien quer über das Beet
  c.beginPath();
  for (let r = 0; r < 4; r++) {
    let u = -0.36 + hs(r, 1) * 0.5, v = -0.4 + r * 0.24 + hs(r, 2) * 0.1;
    let [x, y] = pt(u, v); c.moveTo(x, y);
    for (let s = 0; s < 3; s++) { u += 0.1 + hs(r, s + 3) * 0.06; v += (hs(r, s + 7) - 0.5) * 0.14; [x, y] = pt(u, v); c.lineTo(x, y); }
  }
  c.lineWidth = 0.6; c.strokeStyle = "rgba(34,22,14,0.75)"; c.stroke();
  // Halme: fahl ocker/graubraun, kürzer, lückig; kaum Wind
  const m = (a, b) => (a + (b - a) * q) | 0;
  const halm = "rgb(" + m(120, 168) + "," + m(104, 144) + "," + m(72, 92) + ")";
  const knick = "rgb(" + m(96, 130) + "," + m(82, 110) + "," + m(60, 74) + ")";
  const H = phase === "waechst" ? 0.6 + q * 2.8 : 1.0 + q * 2.4;
  for (let k = 0; k < N; k++) {
    const v = rv(k);
    c.beginPath(); const spitzen = [], geknickt = [];
    for (let i = 0; i < 8; i++) {
      const h = hs(k, i);
      if (h < 0.3) continue; // Lücke
      const u = -0.42 + i * 0.12 + (k % 2) * 0.05, [x, y] = pt(u, v);
      const sw = Math.sin(t / 900 + u * 5 + k * 0.9) * 0.25;
      if (h < 0.5) { // umgeknickt: liegt schräg am Boden
        const d = (hs(i, k + 5) < 0.5 ? -1 : 1) * H * 0.9;
        geknickt.push([x, y, d]);
        continue;
      }
      const hang = h < 0.75; // oben abgeknickt, hängend
      for (let j = -1; j <= 1; j++) {
        const hh = H * (j === 0 ? 1 : 0.75) * (0.8 + 0.3 * hs(i, k)), px = x + j * 1.0;
        c.moveTo(px, y);
        if (hang && j === 0) { const ky = y - hh * 0.6; c.lineTo(px + sw, ky); c.lineTo(px + sw + 1.4, ky + hh * 0.3); }
        else c.lineTo(px + sw + j * 0.4, y - hh);
        if (j === 0 && !hang && h > 0.8) spitzen.push([px + sw, y - hh]);
      }
    }
    c.lineWidth = 0.7; c.strokeStyle = halm; c.stroke();
    if (geknickt.length) {
      c.beginPath();
      for (const [x, y, d] of geknickt) { c.moveTo(x, y); c.lineTo(x + d, y - H * 0.25); }
      c.lineWidth = 0.7; c.strokeStyle = knick; c.stroke();
    }
    if (q > 0.45 && spitzen.length) { // wenige, dunkle, verdorrte Ähren
      c.beginPath();
      for (const [x, y] of spitzen) { c.moveTo(x, y); c.lineTo(x + 0.2, y - 1.0 * q); }
      c.lineWidth = 1.1; c.strokeStyle = "#5a4630"; c.stroke();
    }
  }
  c.restore();
}

// ------------------------------------------------------------------ Getreidefeld (eine Kachel)
// (cx, cy) = Kachelmitte; Raute halbe Breite 16 / halbe Höhe 8. o.phase (optional) leer|gesaet|geduengt|waechst|reif, o.reife 0..1 (0 = frisch gepflügt, grüne Halme; 1 = goldene Ähren),
// o.t = Zeit in ms (Wiegen im Wind). Wenige Pfade: Beet, 6 Furchen, je Reihe ein Halm-Pfad + ein Ähren-Pfad.
export function zeichneFeld(ctx, cx, cy, o = {}) {
  if (o.stil === "duerr") return zeichneFeldDuerr(ctx, cx, cy, o);
  const c = ctx, t = o.t || 0, q = Math.max(0, Math.min(1, o.reife == null ? (o.phase === "waechst" ? 0 : 1) : o.reife));
  const pt = (u, v) => [cx + (u - v) * 16, cy + (u + v) * 8];
  const kr = 0.47;
  c.save();
  c.lineCap = "round"; c.lineJoin = "round";
  // Beet (Erde) mit dunklem Rand
  c.beginPath();
  for (const [u, v] of [[-kr, -kr], [kr, -kr], [kr, kr], [-kr, kr]]) { const [x, y] = pt(u, v); if (u < 0 && v < 0) c.moveTo(x, y); else c.lineTo(x, y); }
  c.closePath(); c.fillStyle = "#7a5632"; c.fill(); c.strokeStyle = "rgba(50,30,14,0.7)"; c.lineWidth = 0.8; c.stroke();
  // Furchen: dunkle Streifen zwischen den Reihen
  const N = 6, rv = (k) => -0.38 + k * (0.76 / (N - 1));
  c.beginPath();
  for (let k = 0; k < N - 1; k++) { const v = (rv(k) + rv(k + 1)) / 2, [x0, y0] = pt(-kr + 0.02, v), [x1, y1] = pt(kr - 0.02, v); c.moveTo(x0, y0); c.lineTo(x1, y1); }
  c.lineWidth = 1.5; c.strokeStyle = "#5a3c22"; c.stroke();
  const phase = o.phase;   // optional: leer | gesaet | geduengt | waechst | reif (fehlt = wie bisher nur o.reife)
  if (phase === "leer" || phase === "gesaet" || phase === "geduengt") { feldVorstufe(c, pt, rv, N, phase, false); c.restore(); return; }
  // Halmfarbe: grün -> gold
  const m = (a, b) => (a + (b - a) * q) | 0;
  const halm = "rgb(" + m(96, 214) + "," + m(168, 176) + "," + m(60, 62) + ")";
  const aehre = "rgb(" + m(120, 240) + "," + m(190, 200) + "," + m(70, 90) + ")";
  const H = phase === "waechst" ? 0.7 + q * 4.1 : 1.2 + q * 3.6;
  for (let k = 0; k < N; k++) {
    const v = rv(k);
    c.beginPath(); const spitzen = [];
    for (let i = 0; i < 8; i++) {
      const u = -0.42 + i * 0.12 + (k % 2) * 0.05, [x, y] = pt(u, v);
      const sw = Math.sin(t / 420 + u * 5 + k * 0.9) * 0.9 * (H / 4.8);
      for (let j = -1; j <= 1; j++) {
        const hh = H * (j === 0 ? 1 : 0.8), px = x + j * 1.0;
        c.moveTo(px, y); c.lineTo(px + sw + j * 0.4, y - hh);
        if (j === 0) spitzen.push([px + sw, y - hh]);
      }
    }
    c.lineWidth = 0.7; c.strokeStyle = halm; c.stroke();
    if (q > 0.45) { // Ähren: kurze, dickere Striche an den Spitzen
      c.beginPath();
      for (const [x, y] of spitzen) { c.moveTo(x, y); c.lineTo(x + 0.2, y - 1.4 * q); }
      c.lineWidth = 1.2; c.strokeStyle = aehre; c.stroke();
    }
  }
  c.restore();
}
