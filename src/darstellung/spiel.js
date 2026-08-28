// Darstellungsschicht: ISOMETRISCHE Karte (3/4-Ansicht wie die Stilreferenz),
// Figurbewegung (A*), Abbau und rundenbasierter Kampf.
// Nutzt ausschließlich reine Logik aus /logik und Daten aus /daten (Briefing-Regel 1).
// Grafik sind Platzhalter (Formen/Emoji) – später durch isometrisches Pixelart-Pack ersetzbar.

import { SpielerDaten } from "../logik/spielerdaten.js";
import { fortschritt } from "../logik/levelkurve.js";
import { erfahrungGeben } from "../logik/skills.js";
import * as Inv from "../logik/inventar.js";
import * as Weg from "../logik/wegfindung.js";
import * as Kampf from "../logik/kampf.js";
import { folgeKamera } from "../logik/kamera.js";
import * as Spr from "./sprites.js";

const SPEICHER = "skaldenfeld-spielstand";
const TEMPO_KACHELN = 3.0;             // Bewegungstempo in Kacheln pro Sekunde

// --- Fehler sichtbar machen (statt stiller schwarzer Fläche) ---
function zeigeFehler(text) {
  const h = document.querySelector(".hinweis");
  if (h) { h.textContent = "⚠ " + text; h.style.color = "#ff9d3c"; h.style.fontWeight = "800"; }
  console.error(text);
}
window.addEventListener("unhandledrejection", (e) => zeigeFehler(e.reason?.message ?? String(e.reason)));
window.addEventListener("error", (e) => zeigeFehler(e.message));

// --- Daten laden ---
async function ladeJson(pfad) {
  let r;
  try {
    r = await fetch(pfad);
  } catch {
    throw new Error(`Daten (${pfad}) nicht ladbar. Bitte die Seite über den Server öffnen: 'npm start' und dann http://localhost:8137 – nicht die Datei direkt doppelklicken.`);
  }
  if (!r.ok) throw new Error(`${pfad}: HTTP ${r.status}`);
  return r.json();
}
const [karte, ressourcen, gegenstaende, skillsDef, monsterDef] = await Promise.all([
  ladeJson("./src/daten/karte.json"),
  ladeJson("./src/daten/ressourcen.json"),
  ladeJson("./src/daten/gegenstaende.json"),
  ladeJson("./src/daten/skills.json"),
  ladeJson("./src/daten/monster.json"),
]);

// --- Isometrische Maße ---
const TW = 64, TH = 32;            // Kachelbreite/-höhe (2:1-Diamant)
const HW = TW / 2, HH = TH / 2;
const originX = karte.hoehe * HW;  // damit die linkeste Kachel ins Bild passt
const originY = 72;                // Kopfraum für hohe Gebäude

// tile -> Bildschirm (Mittelpunkt der Boden-Raute)
function iso(tx, ty) {
  return { x: originX + (tx - ty) * HW, y: originY + (tx + ty) * HH };
}
// Bildschirm -> tile (gerundet)
function zuTile(mx, my) {
  const a = (mx - originX) / HW;
  const b = (my - originY) / HH;
  return { x: Math.round((a + b) / 2), y: Math.round((b - a) / 2) };
}

// --- Spielstand ---
function laden() {
  try { const r = localStorage.getItem(SPEICHER); return r ? JSON.parse(r) : null; }
  catch { return null; }
}
function speichern() {
  localStorage.setItem(SPEICHER, JSON.stringify({ spieler: spieler.toJSON(), tile: { ...spielerTile } }));
}
const gespeichert = laden();
const spieler = SpielerDaten.fromJSON(gespeichert?.spieler);
const spielerTile = gespeichert?.tile ?? { ...karte.start };

// Gesperrte Felder (Gebäude) für die Wegfindung.
const gesperrt = new Set((karte.objekte ?? []).map((o) => `${o.x},${o.y}`));

// --- Canvas + Vollbild-Kamera ---
const cv = document.getElementById("karte");
const ctx = cv.getContext("2d");
const OBEN = originY, UNTEN = 28;
const MAP_W = (karte.breite + karte.hoehe) * HW;              // Weltbreite in Pixeln
const MAP_H = (karte.breite + karte.hoehe) * HH + OBEN + UNTEN; // Welthöhe in Pixeln
const ZOOM_STD = 1.5, ZOOM_MIN = 0.6, ZOOM_MAX = 3.2;   // Zoom-Grenzen
const ZOOM_SPEICHER = "skaldenfeld-zoom";
let zoom = (() => {
  const z = parseFloat(localStorage.getItem(ZOOM_SPEICHER));
  return z >= ZOOM_MIN && z <= ZOOM_MAX ? z : ZOOM_STD;
})();
function setzeZoom(z) {
  zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
  localStorage.setItem(ZOOM_SPEICHER, zoom.toFixed(3)); // fürs nächste Mal merken
}
const kam = { scale: zoom, ox: 0, oy: 0 };
let dpr = 1, vw = 0, vh = 0;

function passeGroesseAn() {
  vw = window.innerWidth; vh = window.innerHeight;
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(vw * dpr);
  cv.height = Math.round(vh * dpr);
  cv.style.width = vw + "px";
  cv.style.height = vh + "px";
}
window.addEventListener("resize", passeGroesseAn);
window.addEventListener("orientationchange", passeGroesseAn);
passeGroesseAn();

// Kamera folgt der Figur; an den Kartenrändern wird das Scrollen gestoppt.
function aktualisiereKamera() {
  const ziel = iso(figur.fx, figur.fy);
  const k = folgeKamera(vw, vh, MAP_W, MAP_H, ziel, zoom);
  kam.scale = k.scale; kam.ox = k.offsetX; kam.oy = k.offsetY;
}

// Zoom per Mausrad (Desktop)
cv.addEventListener("wheel", (e) => {
  e.preventDefault();
  setzeZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
}, { passive: false });

// Zoom per Pinch (zwei Finger, mobil)
let pinchStart = 0, pinchZoom = zoom;
function fingerAbstand(t) {
  const dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
  return Math.hypot(dx, dy);
}
cv.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) { pinchStart = fingerAbstand(e.touches); pinchZoom = zoom; }
}, { passive: false });
cv.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2 && pinchStart > 0) {
    e.preventDefault();
    setzeZoom(pinchZoom * (fingerAbstand(e.touches) / pinchStart));
  }
}, { passive: false });
cv.addEventListener("touchend", (e) => { if (e.touches.length < 2) pinchStart = 0; });

// --- Figur (Position in Bruchteil-Kacheln für flüssige Iso-Bewegung) ---
const figur = { fx: spielerTile.x, fy: spielerTile.y, pfad: [], pending: null };
let abbau = null;   // {knoten, def, start, dauer}
let kampf = null;
const logZeilen = [];

const knotenAuf = (x, y) => karte.knoten.find((k) => k.x === x && k.y === y);
const gegnerAuf = (x, y) => (karte.gegner ?? []).find((g) => g.x === x && g.y === y);
const objektAuf = (x, y) => (karte.objekte ?? []).find((o) => o.x === x && o.y === y);

function log(text, klasse = "") {
  logZeilen.unshift({ text, klasse });
  if (logZeilen.length > 40) logZeilen.pop();
  zeichnePanel();
}

// Nächstes erreichbare Nachbarfeld eines Ziels (zum Davorstellen).
function anlaufFeld(zx, zy) {
  const kandidaten = [{ x: zx, y: zy }, { x: zx + 1, y: zy }, { x: zx - 1, y: zy }, { x: zx, y: zy + 1 }, { x: zx, y: zy - 1 }];
  let bestes = null, best = Infinity;
  for (const k of kandidaten) {
    if (!Weg.begehbar(karte.terrain, k.x, k.y, gesperrt)) continue;
    const w = Weg.findeWeg(karte.terrain, spielerTile, k, gesperrt);
    if (w.length > 0 && w.length < best) { bestes = k; best = w.length; }
  }
  return bestes;
}
function laufeZu(ziel) {
  const w = Weg.findeWeg(karte.terrain, spielerTile, ziel, gesperrt);
  if (w.length === 0) return false;
  figur.pfad = w.slice(1);
  return true;
}

// --- Eingabe ---
cv.addEventListener("click", (e) => {
  if (kampf) return;
  const rect = cv.getBoundingClientRect();
  const cssX = e.clientX - rect.left, cssY = e.clientY - rect.top;
  // Bildschirm -> Weltkoordinaten (Kamera rückwärts), dann -> Kachel.
  const t = zuTile((cssX - kam.ox) / kam.scale, (cssY - kam.oy) / kam.scale);

  abbau = null;
  const g = gegnerAuf(t.x, t.y);
  const k = knotenAuf(t.x, t.y);
  const o = objektAuf(t.x, t.y);

  if (g) {
    const a = anlaufFeld(t.x, t.y);
    if (a && laufeZu(a)) figur.pending = { art: "kampf", gegner: g };
  } else if (k) {
    const a = anlaufFeld(t.x, t.y);
    if (a && laufeZu(a)) figur.pending = { art: "abbau", knoten: k };
  } else if (o) {
    const a = anlaufFeld(t.x, t.y);
    if (a && laufeZu(a)) figur.pending = { art: "objekt", objekt: o };
  } else if (Weg.begehbar(karte.terrain, t.x, t.y, gesperrt)) {
    figur.pending = null;
    laufeZu({ x: t.x, y: t.y });
  }
});

const menuBtn = document.getElementById("menu");
const seiteEl = document.getElementById("seite");
if (menuBtn && seiteEl) menuBtn.addEventListener("click", () => seiteEl.classList.toggle("offen"));

document.getElementById("reset").addEventListener("click", () => {
  if (confirm("Spielstand wirklich löschen und neu beginnen?")) {
    localStorage.removeItem(SPEICHER);
    location.reload();
  }
});

// --- Abbau ---
function starteAbbau(knoten) {
  const def = ressourcen.knoten[knoten.typ];
  if (!def) return;
  if (spieler.skillLevel(def.skill) < def.skill_ab) {
    log(`${def.name}: braucht ${def.skill} ${def.skill_ab}.`);
    return;
  }
  abbau = { knoten, def, start: performance.now(), dauer: def.dauer_ms };
}
function schliesseAbbauAb() {
  const { def } = abbau;
  const gdef = gegenstaende[def.ertrag] ?? {};
  Inv.hinzufuegen(spieler.inventar, def.ertrag, def.menge, gdef.stapelbar ?? true);
  const e = erfahrungGeben(spieler, def.skill, def.erfahrung);
  log(`+${def.menge} ${gdef.name ?? def.ertrag}, +${def.erfahrung} ${def.skill}-XP`, "gut");
  if (e.aufgestiegen) log(`⬆ ${def.skill} ist jetzt Stufe ${e.level_nachher}!`, "auf");
  speichern();
  abbau = { ...abbau, start: performance.now() }; // automatisch weiter abbauen
}

// --- Kampf ---
function starteKampf(gegnerFeld) {
  const mdef = monsterDef.monster[gegnerFeld.typ];
  if (!mdef) return;
  kampf = Kampf.neuerKampf(spieler, mdef, gegenstaende);
  kampf.gegnerFeld = gegnerFeld;
  kampf.naechsteRunde = performance.now() + 700;
  kampf.stoss = 0; kampf.stossWer = null;
  log(`⚔ Ein ${mdef.name} stellt sich dir!`, "auf");
}
function kampfSchritt(jetzt) {
  if (jetzt < kampf.naechsteRunde) return;
  const vorher = kampf.gegner_hp;
  Kampf.angreifen(kampf);
  const letzte = kampf.log[kampf.log.length - 1];
  kampf.stoss = 1;
  kampf.stossWer = kampf.gegner_hp < vorher && letzte?.wer === "spieler" ? "spieler" : letzte?.wer;
  kampf.naechsteRunde = jetzt + 700;
  if (kampf.vorbei) {
    if (kampf.sieg) {
      const b = Kampf.beuteVergeben(spieler, kampf.gegner, gegenstaende);
      log(`🏆 ${kampf.gegner.name} besiegt! +${kampf.gegner.erfahrung} Kampf-XP`, "gut");
      for (const t of b.beute) log(`  Beute: +${t.menge} ${gegenstaende[t.id]?.name ?? t.id}`, "gut");
      if (b.skill_ereignis.aufgestiegen) log(`⬆ Kampf ist jetzt Stufe ${b.skill_ereignis.level_nachher}!`, "auf");
    } else {
      log("💀 Du wurdest bezwungen. Ruh dich in Espenhain aus.");
    }
    speichern();
    setTimeout(() => { kampf = null; zeichnePanel(); }, 1100);
  }
}

// --- Aktualisierung ---
function aktualisiere(dt, jetzt) {
  if (kampf) { kampfSchritt(jetzt); return; }
  if (figur.pfad.length > 0) {
    const z = figur.pfad[0];
    const dx = z.x - figur.fx, dy = z.y - figur.fy;
    const dist = Math.hypot(dx, dy);
    const schritt = TEMPO_KACHELN * dt;
    if (dist <= schritt) {
      figur.fx = z.x; figur.fy = z.y;
      spielerTile.x = z.x; spielerTile.y = z.y;
      figur.pfad.shift();
      if (figur.pfad.length === 0) ankunft();
    } else {
      figur.fx += (dx / dist) * schritt;
      figur.fy += (dy / dist) * schritt;
    }
    return;
  }
  if (abbau && jetzt - abbau.start >= abbau.dauer) schliesseAbbauAb();
}
function ankunft() {
  const p = figur.pending; figur.pending = null;
  if (!p) return;
  if (p.art === "abbau") starteAbbau(p.knoten);
  else if (p.art === "kampf") starteKampf(p.gegner);
  else if (p.art === "objekt") {
    if (p.objekt.typ === "schmiede") log("⚒ Die Schmiede von Espenhain – hier entsteht bald dein Handwerk.", "auf");
    else if (p.objekt.typ === "brunnen") log("💧 Der Dorfbrunnen. Frisches Wasser aus den Bergen.");
    else if (p.objekt.typ === "markt") log("🧺 Ein Marktstand. Handel kommt später.");
    else log("🏠 Ein Haus von Espenhain.");
  }
}

// ===== ZEICHNEN =====
const BODEN_SPR = { 0: Spr.grasTile, 1: Spr.grasTile, 2: Spr.felsTile, 3: Spr.wasserTile, 4: Spr.wegTile };

function raute(cx, cy, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - HH);
  ctx.lineTo(cx + HW, cy);
  ctx.lineTo(cx, cy + HH);
  ctx.lineTo(cx - HW, cy);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

// Pixel-Sprite crisp einfügen, unten-mittig auf (cx, unten) verankert.
function blit(spr, cx, unten, worldH) {
  if (!spr || !spr.height) return;
  const dw = worldH * spr.width / spr.height;
  ctx.drawImage(spr, Math.round(cx - dw / 2), Math.round(unten - worldH), Math.round(dw), Math.round(worldH));
}

function zeichneBoden() {
  for (let y = 0; y < karte.hoehe; y++) {
    for (let x = 0; x < karte.breite; x++) {
      const s = BODEN_SPR[karte.terrain[y][x]] ?? Spr.grasTile;
      const p = iso(x, y);
      ctx.drawImage(s, p.x - HW, p.y - HH, TW, TH);
    }
  }
}

// Isometrischer Quader mit Satteldach – Platzhalter für ein Gebäude.
function isoGebaeude(cx, cy, h, wandL, wandR, dach, dachH) {
  const gTop = { x: cx, y: cy - HH }, gRight = { x: cx + HW, y: cy },
        gBot = { x: cx, y: cy + HH }, gLeft = { x: cx - HW, y: cy };
  const tTop = { x: gTop.x, y: gTop.y - h }, tRight = { x: gRight.x, y: gRight.y - h },
        tBot = { x: gBot.x, y: gBot.y - h }, tLeft = { x: gLeft.x, y: gLeft.y - h };
  const poly = (pts, f) => { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath();
    ctx.fillStyle = f; ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1; ctx.stroke(); };
  // Bodenschatten
  ctx.save(); ctx.globalAlpha = .25; raute(cx, cy + 4, "#000", null); ctx.restore();
  poly([gLeft, gBot, tBot, tLeft], wandL);            // linke Wand
  poly([gBot, gRight, tRight, tBot], wandR);           // rechte Wand
  if (dachH > 0) {
    const apex = { x: cx, y: cy - h - dachH };
    poly([tLeft, tBot, apex], dach);                   // Dach vorn-links
    poly([tBot, tRight, apex], shade(dach, -18));      // Dach vorn-rechts
    poly([tTop, tLeft, apex], shade(dach, 12));        // Dach hinten (leicht sichtbar)
  } else {
    poly([tTop, tRight, tBot, tLeft], dach);           // flaches Dach/Plane
  }
}
function shade(hex, d) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + d));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + d));
  const b = Math.max(0, Math.min(255, (n & 255) + d));
  return `rgb(${r},${g},${b})`;
}

function emoji(z, cx, cy, groesse, lift = 0) {
  ctx.font = `${groesse}px serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillText(z, cx, cy - lift);
}
function ring(cx, cy, r, anteil, farbe) {
  ctx.save(); ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,.5)";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = farbe;
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + anteil * Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function rauch(cx, cy, jetzt) {
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const t = ((jetzt / 900) + i * 0.25) % 1;
    ctx.globalAlpha = (1 - t) * 0.4;
    ctx.fillStyle = "#c9c2b6";
    ctx.beginPath(); ctx.arc(cx + Math.sin(t * 6 + i) * 4, cy - t * 34, 4 + t * 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function zeichneObjekt(o, jetzt) {
  const p = iso(o.x, o.y);
  if (o.typ === "haus") {
    isoGebaeude(p.x, p.y, 30, "#b8a079", "#93794f", "#8a4a34", 20);
  } else if (o.typ === "schmiede") {
    isoGebaeude(p.x, p.y, 26, "#8a8a92", "#6d6d76", "#3a2f2a", 16);
    rauch(p.x + 8, p.y - 40, jetzt);
    emoji("🔥", p.x - 2, p.y - 8, 16);
  } else if (o.typ === "markt") {
    isoGebaeude(p.x, p.y, 12, "#7a5a3a", "#5f4630", "#c85a4a", 0);
    emoji("🧺", p.x, p.y - 6, 16);
  } else if (o.typ === "brunnen") {
    isoGebaeude(p.x, p.y, 10, "#8a8a92", "#6d6d76", "#2f6076", 0);
    emoji("💧", p.x, p.y - 8, 14);
  }
}

function zeichneFigur() {
  const p = iso(figur.fx, figur.fy);
  ctx.save(); ctx.globalAlpha = .3; ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 10, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  blit(Spr.spHeld, p.x, p.y + 10, 32);
}

// Alle stehenden Objekte tiefensortiert zeichnen (hinten zuerst).
function zeichneWelt(jetzt) {
  const ents = [];
  for (let y = 0; y < karte.hoehe; y++) {
    for (let x = 0; x < karte.breite; x++) {
      const t = karte.terrain[y][x];
      if (knotenAuf(x, y) || objektAuf(x, y)) continue; // Boden bleibt, Objekt zeichnet extra
      if (t === 1) ents.push({ d: x + y, f: () => { const p = iso(x, y); blit(Spr.spBaum, p.x, p.y + 8, 40); } });
      if (t === 2) ents.push({ d: x + y, f: () => { const p = iso(x, y); blit(Spr.spFels, p.x, p.y + 9, 24); } });
    }
  }
  for (const k of karte.knoten) {
    ents.push({ d: k.x + k.y, f: () => {
      const p = iso(k.x, k.y);
      if (k.typ === "espe") blit(Spr.spLaubbaum, p.x, p.y + 8, 36);
      else blit(Spr.spErz, p.x, p.y + 9, 22);
      if (abbau && abbau.knoten === k) {
        const anteil = Math.min(1, (jetzt - abbau.start) / abbau.dauer);
        ring(p.x, p.y - 22, 14, anteil, "#68c258");
      }
    } });
  }
  for (const o of karte.objekte ?? []) ents.push({ d: o.x + o.y, f: () => zeichneObjekt(o, jetzt) });
  for (const g of karte.gegner ?? []) {
    if (kampf && kampf.gegnerFeld === g) continue;
    const mdef = monsterDef.monster[g.typ];
    ents.push({ d: g.x + g.y, f: () => { const p = iso(g.x, g.y); emoji(mdef?.icon ?? "❓", p.x, p.y + 2, 26, 10); } });
  }
  ents.push({ d: figur.fx + figur.fy + 0.01, f: zeichneFigur });

  ents.sort((a, b) => a.d - b.d);
  for (const e of ents) e.f();
}

// --- Kampf-Overlay (2D, unabhängig von der Iso-Karte) ---
function zeichneKampf(jetzt) {
  const lw = cv.width / dpr, lh = cv.height / dpr; // logische Bildschirmgröße
  kampf.stoss = Math.max(0, kampf.stoss - 0.06);
  const versatz = kampf.stoss * 14;
  ctx.fillStyle = "rgba(10,8,6,.82)"; ctx.fillRect(0, 0, lw, lh);
  const gy = lh / 2;
  const sx = lw * 0.32 + (kampf.stossWer === "spieler" ? versatz : 0);
  const gx = lw * 0.68 - (kampf.stossWer === "gegner" ? versatz : 0);
  kaempfer("🧑‍🌾", sx, gy, kampf.spieler_hp, kampf.spieler_max, "Du", "#e05a4a");
  kaempfer(kampf.gegner.icon ?? "👹", gx, gy, kampf.gegner_hp, kampf.gegner_max, kampf.gegner.name, "#e05a4a");
  if (kampf.stoss > 0.5 && kampf.stossWer) {
    const tx = kampf.stossWer === "spieler" ? gx : sx;
    ctx.fillStyle = `rgba(255,157,60,${kampf.stoss})`;
    emoji("💥", tx, gy - 24, 30);
  }
}
function kaempfer(icon, x, y, hp, max, name, farbe) {
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = "54px serif"; ctx.fillText(icon, x, y);
  const bw = 100, bh = 10, bx = x - bw / 2, by = y - 56;
  ctx.fillStyle = "#100d0b"; ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = farbe; ctx.fillRect(bx, by, bw * Math.max(0, hp / max), bh);
  ctx.strokeStyle = "#000"; ctx.strokeRect(bx + .5, by + .5, bw, bh);
  ctx.fillStyle = "#f0e7d6"; ctx.font = "bold 12px Nunito";
  ctx.fillText(`${name}  ${Math.max(0, hp)}/${max}`, x, by - 8);
}

// --- Panel ---
function zeichnePanel() {
  document.getElementById("skills").innerHTML = skillsDef.skills.map((s) => {
    const f = fortschritt(spieler.skillErfahrung(s.id));
    return `<div class="skill"><div class="sic">${s.icon}</div><div class="body">
      <div class="zeile"><span>${s.name}</span><span class="lv">Stufe ${f.level}</span></div>
      <div class="bar"><i style="width:${Math.round(f.anteil * 100)}%"></i></div></div></div>`;
  }).join("");

  const slots = [...spieler.inventar];
  while (slots.length < 8) slots.push(null);
  document.getElementById("inventar").innerHTML = slots.map((e) => {
    if (!e) return `<div class="slot leer"></div>`;
    const d = gegenstaende[e.id] ?? {};
    return `<div class="slot" title="${d.name ?? e.id}">${d.icon ?? "❔"}<span class="mng">${e.menge}</span></div>`;
  }).join("");

  document.getElementById("log").innerHTML =
    logZeilen.map((z) => `<div class="${z.klasse}">${z.text}</div>`).join("");
}

// --- Hauptschleife ---
let letzte = performance.now();
function schleife(jetzt) {
  const dt = Math.min(0.05, (jetzt - letzte) / 1000);
  letzte = jetzt;
  aktualisiere(dt, jetzt);
  aktualisiereKamera();
  // Ganzen Puffer leeren
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  // Welt mit Kamera zeichnen (Skalierung + Versatz, dazu Geräte-Pixeldichte)
  ctx.imageSmoothingEnabled = false; // Pixel bleiben scharf beim Hochskalieren
  ctx.setTransform(kam.scale * dpr, 0, 0, kam.scale * dpr, kam.ox * dpr, kam.oy * dpr);
  zeichneBoden();
  zeichneWelt(jetzt);
  // Kampf-Overlay im Bildschirmraum (nur Pixeldichte)
  if (kampf) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); zeichneKampf(jetzt); }
  requestAnimationFrame(schleife);
}

document.getElementById("ortsname").textContent = karte.name;
log("Willkommen in Espenhain. Deine Saga beginnt.", "auf");
zeichnePanel();
requestAnimationFrame(schleife);
