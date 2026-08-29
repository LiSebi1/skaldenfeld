// Darstellungsschicht: ISOMETRISCHE Karte (3/4-Ansicht wie die Stilreferenz),
// Figurbewegung (A*), Abbau und rundenbasierter Kampf.
// Nutzt ausschließlich reine Logik aus /logik und Daten aus /daten (Briefing-Regel 1).
// Grafik sind Platzhalter (Formen/Emoji) – später durch isometrisches Pixelart-Pack ersetzbar.

import { SpielerDaten } from "../logik/spielerdaten.js";
import { fortschritt, gesamtErfahrungFuerLevel } from "../logik/levelkurve.js";
import { erfahrungGeben } from "../logik/skills.js";
import * as Inv from "../logik/inventar.js";
import * as Weg from "../logik/wegfindung.js";
import * as Kampf from "../logik/kampf.js";
import * as Schmiede from "../logik/schmieden.js";
import * as Auftraege from "../logik/auftraege.js";
import * as Hitze from "../logik/hitze.js";
import { folgeKamera } from "../logik/kamera.js";
import * as G from "./grafik.js";

const SPEICHER = "skaldenfeld-spielstand";
const TEMPO_KACHELN = 3.0;             // Bewegungstempo in Kacheln pro Sekunde
let BEUTEL_KAP = 24;                   // Beutel-Plätze (Rohstoffe stapeln nicht; Testbenutzer bekommt mehr)

// --- Fehler sichtbar machen (statt stiller schwarzer Fläche) ---
function zeigeFehler(text) {
  const h = document.querySelector(".hinweis");
  if (h) { h.textContent = "⚠ " + text; h.style.color = "#ff9d3c"; h.style.fontWeight = "800"; }
  console.error(text);
}
window.addEventListener("unhandledrejection", (e) => zeigeFehler(e.reason?.message ?? String(e.reason)));
// Nur eigene Fehler zeigen – Browser-Erweiterungen (andere Dateien) ignorieren.
window.addEventListener("error", (e) => { if (!e.filename || e.filename.includes("/src/")) zeigeFehler(e.message); });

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
const [karte, ressourcen, gegenstaende, skillsDef, monsterDef, rezepteDef, auftragConfig, schmelzDef] = await Promise.all([
  ladeJson("./src/daten/karte.json"),
  ladeJson("./src/daten/ressourcen.json"),
  ladeJson("./src/daten/gegenstaende.json"),
  ladeJson("./src/daten/skills.json"),
  ladeJson("./src/daten/monster.json"),
  ladeJson("./src/daten/rezepte.json"),
  ladeJson("./src/daten/auftraege.json"),
  ladeJson("./src/daten/schmelzen.json"),
]);

// Farben nach Seltenheit (fürs Schmiede-Fenster / Tooltips).
const SELTENHEIT = { gewoehnlich: "#b3aa98", selten: "#4fa3e6", episch: "#b768e6", legendaer: "#ff8c2a" };

// Metallpalette (dunkel / farbe / hell) aus dem Design-Handoff.
const MATERIAL = {
  kupfer: ["#8a4718", "#c8702f", "#e89a52"], bronze: ["#7a5620", "#b5883c", "#dcb45f"],
  eisen: ["#5e646a", "#9aa0a6", "#c3c9ce"], stahl: ["#6f7c86", "#b8c4cc", "#e6eff5"],
  froststahl: ["#3f7590", "#7ec0d8", "#cdeaf4"], glutstahl: ["#9c4310", "#f0872c", "#ffc061"],
  nachterz: ["#3d2c58", "#8a6ab8", "#c0a4e2"], sternerz: ["#9a8730", "#e6d98a", "#fff6cc"],
};
// 1:1 Barren-Icon (viewBox -14 -12 28 24) aus dem Handoff.
function barrenSvg(metall, px) {
  const [d, f, h] = MATERIAL[metall] ?? MATERIAL.kupfer;
  return `<svg viewBox="-14 -12 28 24" width="${px}" height="${px}" style="display:block">
    <path d="M-11 3 L-7 -3 L7 -3 L11 3 Z" fill="${d}"/>
    <path d="M-7 -3 L-4 -7 L10 -7 L7 -3 Z" fill="${f}"/>
    <path d="M-4 -7 L10 -7 L10 -3 L7 -3 Z" fill="${h}" opacity=".92"/>
    <path d="M-6 1 L-3 -1 L5 -1 L3 1 Z" fill="${h}" opacity=".45"/></svg>`;
}
// 1:1 Item-Icons (Kohle/Holz/Erz) aus dem Handoff.
function kohleSvg(px) {
  return `<svg viewBox="-9 -9 18 18" width="${px}" height="${px}" style="display:block">
    <path d="M-7 1 L-4 -6 L2 -7 L7 -2 L5 4 L-3 6 Z" fill="#221f1e"/>
    <path d="M-4 -6 L2 -7 L3 -2 L-3 -1 Z" fill="#3a3634"/>
    <path d="M-1 -3 L1 -1" stroke="#f0872c" stroke-width="1.3" stroke-linecap="round" opacity=".8"/></svg>`;
}
function holzSvg(px) {
  return `<svg viewBox="-10 -10 20 20" width="${px}" height="${px}" style="display:block">
    <path d="M-9 -4 L3 -6 L9 -2 L-3 0 Z" fill="#7a5a34"/>
    <path d="M-3 0 L9 -2 L9 4 L-3 6 Z" fill="#5e442a"/>
    <path d="M-9 -4 L-3 0 L-3 6 L-9 2 Z" fill="#8a6a3e"/>
    <ellipse cx="6" cy="1" rx="2.2" ry="2.6" fill="#d8b478"/></svg>`;
}
function erzSvg(metall, px) {
  const [, f, h] = MATERIAL[metall] ?? MATERIAL.kupfer;
  return `<svg viewBox="-10 -9 20 18" width="${px}" height="${px}" style="display:block">
    <path d="M-8 2 L-6 -4 L-1 -7 L5 -6 L8 -1 L4 5 L-4 6 Z" fill="#6b736d"/>
    <path d="M-1 -7 L5 -6 L8 -1 L1 -1 Z" fill="#565e59"/>
    <path d="M-3 -1 L-1 -6 L1 0 Z" fill="${f}"/>
    <path d="M-1 -6 L1 0 L3 -4 Z" fill="${h}"/></svg>`;
}
// 1:1 Klingen-Icon (viewBox -13 -15 26 30) aus dem Handoff.
function klingeSvg(metall, px) {
  const [d, f, h] = MATERIAL[metall] ?? MATERIAL.kupfer;
  return `<svg viewBox="-13 -15 26 30" width="${px}" height="${px}" style="display:block">
    <path d="M-1.5 5 L1.5 5 L1.5 12 L-1.5 12 Z" fill="#6d5a3a"/>
    <circle cx="0" cy="12.4" r="1.6" fill="#8a6a2a"/>
    <path d="M-5.4 3 L5.4 3 L5.4 5.8 L-5.4 5.8 Z" fill="#8a6a2a"/>
    <path d="M-2.8 2.6 L2.8 2.6 L1.5 -9.5 L0 -13.4 L-1.5 -9.5 Z" fill="${f}"/>
    <path d="M-2.8 2.6 L0 2.6 L0 -13.4 L-1.5 -9.5 Z" fill="${h}"/>
    <path d="M0 1.4 L0 -10.5" stroke="${d}" stroke-width=".8" opacity=".8"/></svg>`;
}
const ERZ_METALL = { kupfererz: "kupfer", zinnerz: "stahl", eisenerz: "eisen", nachtsplitter: "nachterz", sternensplitter: "sternerz" };
const WAFFE_METALL = { kupferschwert: "kupfer", bronzeschwert: "bronze", eisenschwert: "eisen", stahlschwert: "stahl", froststahlschwert: "froststahl", glutstahlschwert: "glutstahl" };
const BARREN_METALL = { kupferbarren: "kupfer", bronzebarren: "bronze", eisenbarren: "eisen", stahlbarren: "stahl", froststahlbarren: "froststahl", glutstahlbarren: "glutstahl", nachterzbarren: "nachterz", sternerzbarren: "sternerz" };
// Liefert das 1:1-SVG-Icon eines Gegenstands oder null (dann Emoji-Fallback).
function itemSvg(id, px) {
  if (id === "kohle") return kohleSvg(px);
  if (id === "holz") return holzSvg(px);
  if (ERZ_METALL[id]) return erzSvg(ERZ_METALL[id], px);
  if (BARREN_METALL[id]) return barrenSvg(BARREN_METALL[id], px);
  if (WAFFE_METALL[id]) return klingeSvg(WAFFE_METALL[id], px);
  return null;
}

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

// Gesperrte Felder (Gebäude + Rohstoffknoten) für die Wegfindung – man läuft drumherum.
const gesperrt = new Set([
  ...(karte.objekte ?? []).map((o) => `${o.x},${o.y}`),
  ...(karte.knoten ?? []).map((k) => `${k.x},${k.y}`),
]);

// --- Canvas + Vollbild-Kamera ---
const cv = document.getElementById("karte");
const ctx = cv.getContext("2d");
const OBEN = originY, UNTEN = 28;
const MAP_W = (karte.breite + karte.hoehe) * HW;              // Weltbreite in Pixeln
const MAP_H = (karte.breite + karte.hoehe) * HH + OBEN + UNTEN; // Welthöhe in Pixeln
const ZOOM_MIN = 0.6, ZOOM_MAX = 3.2;                   // Zoom-Grenzen
const ZOOM_SPEICHER = "skaldenfeld-zoom";
// Basis-Zoom je nach Bildschirmbreite: Handy weiter raus, Desktop näher.
function standardZoom() {
  const w = window.innerWidth;
  if (w < 500) return 1.0;    // Handy
  if (w < 900) return 1.25;   // Tablet
  return 1.5;                 // Desktop
}
let zoom = (() => {
  const z = parseFloat(localStorage.getItem(ZOOM_SPEICHER));
  return z >= ZOOM_MIN && z <= ZOOM_MAX ? z : standardZoom();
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

// --- Knoten-Abbau/Respawn ---
const kkey = (k) => `${k.x},${k.y}`;
function respawnMs(def) { return Math.round((def.respawn_ms ?? 15000) * (0.8 + Math.random() * 0.4)); }
// Liefert den (veränderlichen) Zustand eines Knotens; setzt bei abgelaufenem Respawn zurück.
function knotenZustand(k) {
  const def = ressourcen.knoten[k.typ];
  const max = def?.vorkommen ?? 3;
  const key = kkey(k);
  let e = spieler.knoten[key];
  if (!e) { e = { rest: max }; spieler.knoten[key] = e; }
  if (e.ab && Date.now() >= e.ab) { delete e.ab; delete e.dauer; e.rest = max; speichern(); }
  return e;
}
function knotenVerfuegbar(k) { const e = knotenZustand(k); return !e.ab && e.rest > 0; }

// Ungefähre Bildhöhe der Gebäude (fürs Antippen der hohen Silhouette).
const OBJ_HOEHE = { schmiede: 64, schmelzofen: 64, haus: 58, markt: 46, brunnen: 54 };
// Gebäude unter einem Weltpunkt finden – testet die ganze gezeichnete Fläche, nicht nur das Bodenfeld.
function objektUnterPunkt(wx, wy) {
  let treffer = null, besteY = -Infinity;
  for (const o of karte.objekte ?? []) {
    const b = iso(o.x, o.y);
    const H = OBJ_HOEHE[o.typ] ?? 40;
    if (wx >= b.x - 36 && wx <= b.x + 36 && wy >= b.y - H && wy <= b.y + HH + 4) {
      if (b.y > besteY) { treffer = o; besteY = b.y; }   // vorderstes Gebäude gewinnt
    }
  }
  return treffer;
}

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
// Zu einem Objekt/Knoten laufen und danach die Aktion auslösen.
// Steht die Figur schon daneben (leerer Weg), startet die Aktion sofort.
function geheZuUndDann(zx, zy, pending) {
  const anlauf = anlaufFeld(zx, zy);
  if (!anlauf || !laufeZu(anlauf)) return;
  figur.pending = pending;
  if (figur.pfad.length === 0) ankunft();
}

// --- Eingabe ---
cv.addEventListener("click", (e) => {
  if (kampf) return;
  const rect = cv.getBoundingClientRect();
  const cssX = e.clientX - rect.left, cssY = e.clientY - rect.top;
  // Bildschirm -> Weltkoordinaten (Kamera rückwärts), dann -> Kachel.
  const wx = (cssX - kam.ox) / kam.scale, wy = (cssY - kam.oy) / kam.scale;
  const t = zuTile(wx, wy);

  abbau = null;
  const g = gegnerAuf(t.x, t.y);
  const k = knotenAuf(t.x, t.y);
  const o = objektUnterPunkt(wx, wy);   // testet die ganze Gebäude-Silhouette

  if (g) {
    geheZuUndDann(t.x, t.y, { art: "kampf", gegner: g });
  } else if (k) {
    if (!knotenVerfuegbar(k)) {
      log(`${ressourcen.knoten[k.typ]?.name ?? "Vorkommen"} ist erschöpft – kommt bald wieder.`);
    } else {
      geheZuUndDann(t.x, t.y, { art: "abbau", knoten: k });
    }
  } else if (o) {
    geheZuUndDann(t.x, t.y, { art: "objekt", objekt: o });
  } else if (Weg.begehbar(karte.terrain, t.x, t.y, gesperrt)) {
    figur.pending = null;
    laufeZu({ x: t.x, y: t.y });
  }
});

const menuBtn = document.getElementById("menu");
const seiteEl = document.getElementById("seite");
if (menuBtn && seiteEl) menuBtn.addEventListener("click", () => seiteEl.classList.toggle("offen"));

// Tabs unten: zwischen Held / Aufträge / Saga umschalten.
const tabInhalt = document.getElementById("tabinhalt");
const tabButtons = document.querySelectorAll(".tab");
function zeigeTab(name) {
  tabButtons.forEach((t) => t.classList.toggle("aktiv", t.dataset.tab === name));
  document.querySelectorAll(".pane").forEach((p) => { p.hidden = p.dataset.pane !== name; });
  if (tabInhalt) tabInhalt.scrollTop = 0;
}
tabButtons.forEach((t) => t.addEventListener("click", () => zeigeTab(t.dataset.tab)));

// Bottom-Sheet am Handy: über das ganze Panel runterziehen (wenn oben) zum Schließen.
const griff = document.querySelector(".griff");
if (griff && seiteEl) {
  griff.addEventListener("click", () => seiteEl.classList.remove("offen"));
  let sy = null;
  seiteEl.addEventListener("touchstart", (e) => {
    if ((tabInhalt?.scrollTop ?? 0) <= 0) { sy = e.touches[0].clientY; seiteEl.style.transition = "none"; } else sy = null;
  }, { passive: true });
  seiteEl.addEventListener("touchmove", (e) => {
    if (sy == null) return;
    const dy = e.touches[0].clientY - sy;
    if (dy > 0) { e.preventDefault(); seiteEl.style.transform = `translateY(${dy}px)`; }
  }, { passive: false });
  seiteEl.addEventListener("touchend", (e) => {
    if (sy == null) return;
    const dy = e.changedTouches[0].clientY - sy;
    seiteEl.style.transition = ""; seiteEl.style.transform = "";
    if (dy > 70) seiteEl.classList.remove("offen");
    sy = null;
  }, { passive: true });
}

document.getElementById("reset").addEventListener("click", () => {
  if (confirm("Spielstand wirklich löschen und neu beginnen?")) {
    localStorage.removeItem(SPEICHER);
    location.reload();
  }
});

// --- Schmiede-Fenster: 1:1-Controller weiter unten (nach dem Schmelzofen) ---

// --- Ausrüsten (Waffe an-/ablegen per Klick im Beutel) ---
function ausruesten(id) {
  const d = gegenstaende[id];
  if (!d || d.art !== "waffe") return;
  if (spieler.skillLevel("kampf") < (d.level_anforderung?.kampf ?? 1)) {
    log(`${d.name}: braucht Kampf ${d.level_anforderung.kampf}.`); return;
  }
  if (spieler.ausruestung.waffe === id) { spieler.ausruestung.waffe = null; log(`${d.name} abgelegt.`); }
  else { spieler.ausruestung.waffe = id; log(`⚔ ${d.name} ausgerüstet (+${d.attribute?.angriff ?? 0} Angriff)`, "auf"); }
  speichern();
  zeichnePanel();
}
document.getElementById("inventar").addEventListener("click", (e) => {
  const slot = e.target.closest(".slot");
  if (slot && slot.dataset.id) ausruesten(slot.dataset.id);
});

// --- Schmelzofen (1:1-Nachbau des Design-Handoffs) ---
const ofenWin = document.getElementById("ofenwin");
const OFEN_P = { tMin: 700, tMax: 2200, faktor: 15 };
let ofen = null;
const gid = (x) => document.getElementById(x);
const zahlDe = (n) => Math.round(n).toLocaleString("de-DE");
function zeitText(sek) { const s = Math.max(0, Math.ceil(sek)); return s >= 60 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " min" : s + " s"; }

function oeffneSchmelzofen() {
  if (typeof schmiede !== "undefined" && schmiede) schliesseSchmiede();
  ofen = { temp: 940, glut: 18, sel: Object.keys(schmelzDef.rezepte)[0], menge: null, lauf: null, timer: null, unterTab: "ofen" };
  document.getElementById("schmelzofen").hidden = false;
  ofenRender();
  ofen.timer = setInterval(ofenTick, 120);
}
function schliesseSchmelzofen() {
  if (ofen?.timer) clearInterval(ofen.timer);
  ofen = null; document.getElementById("schmelzofen").hidden = true;
}
const ofenRezept = () => schmelzDef.rezepte[ofen.sel];
function ofenMaxMenge() {
  const r = ofenRezept(); let m = 99;
  for (const [k, n] of Object.entries(r.zutaten)) m = Math.min(m, Math.floor(Inv.menge(spieler.inventar, k) / n));
  return Math.max(0, m);
}
function ofenMengeWert() { const max = Math.max(1, ofenMaxMenge()); return Math.max(1, Math.min(ofen.menge ?? max, max)); }

// Ofen-SVG 1:1 (Pfade aus dem Handoff), mit IDs für Live-Updates.
function ofFurnace(sf, mf, md, sd, fd, ld) {
  return `<svg viewBox="-46 -100 92 132" style="width:100%;height:auto;display:block">
    <defs><radialGradient id="sfOfenGlut" cx="50%" cy="50%" r="50%">
      <stop id="ofStop0" offset="0%" stop-color="${sf}" stop-opacity=".5"/><stop id="ofStop1" offset="55%" stop-color="${sf}" stop-opacity=".18"/><stop id="ofStop2" offset="100%" stop-color="${sf}" stop-opacity="0"/>
    </radialGradient></defs>
    <ellipse cx="3" cy="20" rx="38" ry="12" fill="#000" opacity=".45"/>
    <circle cx="0" cy="-16" r="44" fill="url(#sfOfenGlut)" opacity="${sd}" style="animation:sf-hitze 3.2s ease-in-out infinite"/>
    <path d="M-28 6 L0 22 L0 -8 L-28 -24 Z" fill="#4a453c"/><path d="M28 6 L0 22 L0 -8 L28 -24 Z" fill="#5b554a"/>
    <path d="M-28 -4 L0 12 M-28 -14 L0 2" stroke="#3a352e" stroke-width="1.3" opacity=".8"/><path d="M28 -4 L0 12 M28 -14 L0 2" stroke="#48433b" stroke-width="1.3" opacity=".8"/>
    <path d="M-20 2 L-6 10 L-6 -2 L-20 -10 Z" fill="#17120e"/>
    <path id="ofMund" d="M-18 1 L-8 7 L-8 -1 L-18 -7 Z" fill="${mf}" opacity="${md}" style="animation:sf-glut2 2.2s ease-in-out infinite"/>
    <path d="M-14 -24 L0 -16 L0 -66 L-11 -72 Z" fill="#3f3a32"/><path d="M14 -24 L0 -16 L0 -66 L11 -72 Z" fill="#4e483e"/>
    <path d="M-14 -24 L0 -16 L14 -24" fill="none" stroke="#2a261f" stroke-width="1.6"/>
    <path d="M-11 -72 L0 -66 L11 -72 L0 -78 Z" fill="#6a6357"/>
    <ellipse id="ofMundE" cx="0" cy="-72" rx="8" ry="3.4" fill="${mf}" opacity="${md}" style="animation:sf-glut2 2.8s ease-in-out infinite"/>
    <g id="ofFunken" opacity="${fd}"><circle cx="1" cy="-76" r="5" fill="#f0872c" opacity=".45" style="animation:sf-funken 2.4s ease-out infinite"/><circle cx="-2" cy="-76" r="3.4" fill="#ffb95c" opacity=".55" style="animation:sf-funken 3.1s ease-out .7s infinite"/></g>
    <g id="ofLauf" opacity="${ld}"><circle cx="-16" cy="-2" r="2.4" fill="#ffd88a" style="animation:sf-funken 1.1s ease-out infinite"/><circle cx="-12" cy="-5" r="1.8" fill="#ffb95c" style="animation:sf-funken 1.4s ease-out .3s infinite"/><circle cx="-20" cy="1" r="1.5" fill="#f0872c" style="animation:sf-funken 1.7s ease-out .6s infinite"/><circle cx="0" cy="-73" r="3" fill="#ffd88a" style="animation:sf-funken 1.3s ease-out .15s infinite"/><circle cx="5" cy="-73" r="2" fill="#ffb95c" style="animation:sf-funken 1.6s ease-out .5s infinite"/><circle cx="-5" cy="-73" r="2.2" fill="#f0872c" style="animation:sf-funken 1.9s ease-out .8s infinite"/><ellipse cx="-14" cy="-1" rx="9" ry="4" fill="#ffd88a" opacity=".35" style="animation:sf-glut2 .8s ease-in-out infinite"/></g>
    <g transform="translate(-31,12)"><ellipse cx="0" cy="2" rx="11" ry="4" fill="#000" opacity=".38"/><path d="M-9 1 L-5 -6 L2 -7 L8 -2 L5 3 L-4 4 Z" fill="#221f1e"/><path d="M-5 -6 L2 -7 L3 -2 L-3 -1 Z" fill="#3a3634"/><path d="M-2 -4 l2 2" stroke="#f0872c" stroke-width="1.3" stroke-linecap="round" opacity=".8"/></g>
    <g transform="translate(30,4)"><path d="M-10 0 L2 -5 L10 0 L2 6 Z" fill="#6b4a2c"/><path d="M-10 0 L2 -5 L2 -1 L-10 4 Z" fill="#8a6a3a"/><path d="M10 0 L14 1 L14 3 L10 2 Z" fill="#4a453c"/></g>
  </svg>`;
}

// Esse & Amboss (Schmiede) 1:1 – viewBox "-46 -78 92 110", IDs fürs Live-Update.
function ofEsse(mFarbe, temp, glut, lauf) {
  const mf = temp > 1300 ? "#ffd88a" : temp > 950 ? "#ffb95c" : "#c2611f";
  const md = 0.34 + Math.min(1, glut / 70) * 0.62;
  const sf = temp > 1300 ? "#ffb95c" : "#f0872c";
  const sd = 0.18 + Math.min(1, glut / 80) * 0.82;
  const fd = glut > 30 ? 1 : 0.15;
  const wf = lauf ? (temp > 1300 ? "#ffd88a" : "#f0872c") : mFarbe;
  const wd = lauf ? 0.95 : 0.35;
  return `<svg viewBox="-46 -78 92 110" style="width:100%;height:auto;display:block">
    <defs><radialGradient id="sfEsseGlut" cx="50%" cy="50%" r="50%"><stop id="smStop0" offset="0%" stop-color="${sf}" stop-opacity=".5"/><stop id="smStop1" offset="55%" stop-color="${sf}" stop-opacity=".18"/><stop id="smStop2" offset="100%" stop-color="${sf}" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="2" cy="22" rx="38" ry="11" fill="#000" opacity=".45"/>
    <circle cx="-4" cy="-14" r="40" fill="url(#sfEsseGlut)" opacity="${sd}" style="animation:sf-glut2 3.4s ease-in-out infinite"/>
    <path d="M-30 8 L-26 -14 L-4 -14 L0 8 Z" fill="#3b352d"/><path d="M-30 8 L0 8 L0 16 L-30 16 Z" fill="#2d2822"/>
    <ellipse cx="-15" cy="-14" rx="11" ry="4.6" fill="#17120e"/>
    <ellipse id="smMund" cx="-15" cy="-15" rx="8.6" ry="3.4" fill="${mf}" opacity="${md}" style="animation:sf-glut2 2.2s ease-in-out infinite"/>
    <g id="smFunken" opacity="${fd}"><circle cx="-13" cy="-19" r="3.4" fill="#ffb95c" opacity=".6" style="animation:sf-glut 2.1s ease-in-out infinite"/><circle cx="-18" cy="-22" r="2.2" fill="#f0872c" opacity=".5" style="animation:sf-glut 2.9s ease-in-out .5s infinite"/></g>
    <path d="M-26 -14 L-4 -14 L-2 -22 L-28 -22 Z" fill="#4b4740"/>
    <g transform="translate(20,4)"><path d="M-14 12 L14 12 L10 18 L-10 18 Z" fill="#3f4245"/><path d="M-5 12 L5 12 L4 2 L-4 2 Z" fill="#6b7175"/><path d="M-15 -4 L13 -4 L10 2 L-12 2 Z" fill="#9aa0a6"/><path d="M-15 -4 L0 -4 L0 2 L-12 2 Z" fill="#c3c9ce"/><ellipse id="smWerk" cx="-2" cy="-6" rx="7" ry="2.4" fill="${wf}" opacity="${wd}"/></g>
    <g transform="translate(30,-24)"><path d="M-2 0 L2 0 L1 22 L-1 22 Z" fill="#6d5a3a"/><path d="M-9 -6 L9 -6 L9 0 L-9 0 Z" fill="#5c5c5c"/><path d="M-9 -6 L0 -6 L0 0 L-9 0 Z" fill="#7a7a7a"/></g>
  </svg>`;
}

const PFEIL = `<svg width="28" height="16" viewBox="0 0 28 16"><path d="M0 8 L19 8" stroke="#efc04a" stroke-width="2.6" stroke-linecap="round"/><path d="M16 2 L26 8 L16 14 Z" fill="#efc04a"/></svg>`;
const LBL = "font-size:10px;font-weight:900;letter-spacing:1.1px;color:#b6a488;text-transform:uppercase";
const BIG = "font-family:'Jersey 15',sans-serif;line-height:1";

const KOHLE_SVG = `<svg width="17" height="17" viewBox="-8 -8 16 16"><path d="M-6 2 L-3 -5 L2 -6 L6 -1 L4 4 L-2 6 Z" fill="#221f1e"/><path d="M-3 -5 L2 -6 L3 -1 L-1 0 Z" fill="#454140"/><path d="M-1 -3 L1 -1" stroke="#f0872c" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const KOHLE_BTN = (id) => `<button id="${id}" data-act="kohle" style="flex:1;display:flex;align-items:center;justify-content:center;gap:8px;padding:9px 12px;border-radius:10px;cursor:pointer;font-family:'Nunito',sans-serif;font-size:12.5px;font-weight:800;color:#e6bc52;background:#2a1d13;border:2px solid #4a3a26;box-shadow:0 2px 0 #4a3a26">${KOHLE_SVG}Kohle einwerfen · 3</button>`;

function ofenRender() {
  const r = ofenRezept();
  const skill = spieler.skillLevel("schmelzen");
  const menge = ofenMengeWert(), maxM = Math.max(1, ofenMaxMenge());
  const [, mFarbe] = MATERIAL[r.metall] ?? MATERIAL.kupfer;
  const schein = mFarbe + "59";
  const lvOk = skill >= r.bedingungen.schmelzen;
  const kohle = Inv.menge(spieler.inventar, "kohle");
  const vw = window.innerWidth, vh = window.innerHeight;
  const handy = vw < 720, tablet = vw >= 720 && vw < 1060, eng = handy || tablet, breit = !eng;
  const kompakt = eng && vh < 980, schmal = eng && vh < 800, winzig = vh < 660;
  const stapelWerte = !tablet;
  const unterTab = ofen.unterTab ?? "ofen";
  const zeigeOfenTeil = !kompakt || unterTab === "ofen";
  const zeigeGuss = !kompakt || unterTab === "guss";
  const kompakteHitze = eng && zeigeOfenTeil;
  const zeigeSteuerung = !kompakt || zeigeOfenTeil;
  ofen._sig = `${handy}|${tablet}|${kompakt}|${schmal}|${winzig}|${unterTab}`;

  // Stil-Strings 1:1 aus dem Handoff
  const koerperStil = "flex:1;min-height:0;" + (breit ? "display:grid;grid-template-columns:230px minmax(0,1fr) minmax(300px,340px)" : "display:flex;flex-direction:column;" + (kompakt ? "overflow:hidden" : "overflow-y:auto;overflow-x:hidden"));
  const listeStil = breit
    ? "min-height:0;overflow-y:auto;overflow-x:hidden;background:linear-gradient(180deg,#20160f,#180f0a);border-right:2px solid #0e0a07;padding:10px 9px 12px;display:flex;flex-direction:column;gap:4px"
    : "flex:none;background:linear-gradient(180deg,#20160f,#180f0a);border-bottom:2px solid #0e0a07;padding:8px 11px 9px;display:flex;flex-direction:column;gap:4px";
  const gruppeStil = breit ? "display:flex;flex-direction:column;gap:4px" : "display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;scroll-snap-type:x proximity;scrollbar-width:thin;scrollbar-color:#5a482e #16100a";
  const eintragStil = breit ? "width:100%;box-sizing:border-box" : "flex:none;white-space:nowrap;scroll-snap-align:start";
  const mitteStil = (breit ? "min-height:0;overflow-y:auto;overflow-x:hidden;" : kompakt ? "flex:" + (zeigeOfenTeil ? "1 1 auto" : "none") + ";min-height:0;overflow:hidden;" : "flex:none;") + "display:flex;flex-direction:column;padding:" + (schmal ? "8px 12px 9px" : handy ? "10px 12px 12px" : "13px 16px 14px");
  const rechtsStil = (breit ? "min-height:0;overflow-y:auto;overflow-x:hidden;" : kompakt ? "flex:" + (zeigeGuss ? "1 1 auto" : "none") + ";min-height:0;overflow-y:auto;overflow-x:hidden;" : "flex:none;") + "padding:" + (handy ? "0 12px 14px" : "13px 15px 14px") + (breit ? ";border-left:2px solid #0e0a07;background:linear-gradient(180deg,#20160f,#180f0a)" : "");
  const scrollStil = (!zeigeOfenTeil ? "flex:none;height:0;overflow:hidden;" : (breit || kompakt) ? "flex:1 1 auto;min-height:" + (winzig ? "34px" : schmal ? "108px" : "130px") + ";overflow-y:auto;overflow-x:hidden;" : "flex:none;") + "display:flex;flex-direction:column";
  const werkbankStil = "flex:none;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:" + (handy ? "9px" : "13px") + ";margin-bottom:11px";
  const pfeilStil = "display:flex;align-items:center;flex:none;" + (handy ? "transform:rotate(90deg)" : "");
  const slotG = schmal ? 50 : kompakt ? 56 : 66;
  const ergSlotG = schmal ? 56 : kompakt ? 62 : 82;
  const ofenGrafikW = breit ? 128 : schmal ? 78 : kompakt ? 92 : 116;
  const stepG = winzig ? 28 : 34, stepF = winzig ? 19 : 22, knopfPad = winzig ? 9 : 12, knopfFont = winzig ? 19 : 22, knopfAbstand = winzig ? 7 : 10;
  const unterLeisteStil = "flex:none;display:flex;gap:4px;padding:3px;margin-bottom:" + (winzig ? "7px" : "10px") + ";border-radius:999px;background:rgba(12,11,8,.6);border:1px solid #33291c";
  const unterPad = winzig ? "5px 10px" : "7px 10px";
  const schmalPanelStil = "flex:none;background:linear-gradient(180deg,#241913,#160e09);border:2px solid #0d0805;border-radius:12px;padding:" + (winzig ? "7px 10px" : "9px 11px") + ";display:flex;flex-direction:column;gap:" + (winzig ? "5px" : "7px");
  const hitzePanelStil = "flex:none;background:linear-gradient(180deg,#241913,#160e09);border:2px solid #0d0805;border-radius:13px;padding:" + (kompakt ? "10px 12px" : "13px 15px") + ";position:relative;overflow:hidden";
  const mengeReiheStil = "flex:none;display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:8px";
  const hinweisStil = "flex:none;text-align:center;font-weight:800;font-size:" + (winzig ? "10.5px" : "11.5px") + ";margin-top:8px;min-height:15px;color:#8f8069";

  const liste = Object.entries(schmelzDef.rezepte).map(([id, x]) => {
    const active = id === ofen.sel, lock = skill < x.bedingungen.schmelzen;
    const [, , mh] = MATERIAL[x.metall] ?? MATERIAL.kupfer;
    const bg = active ? "linear-gradient(180deg,#4a3524,#3a2717)" : "#2a1d14";
    const rand = active ? "#f0872c" : "#120c08";
    const sh = active ? "0 0 0 1px rgba(240,135,44,.55),0 0 13px rgba(240,135,44,.45)" : "none";
    const tf = active ? mh : "#e8ddc9";
    return `<div data-rez="${id}" style="display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:9px;cursor:pointer;background:${bg};border:2px solid ${rand};box-shadow:${sh};opacity:${lock ? .48 : 1};${eintragStil}">
      <div style="width:32px;height:32px;flex:none;border-radius:7px;background:#181009;border:1px solid #0c0805;display:flex;align-items:center;justify-content:center">${barrenSvg(x.metall, 24)}</div>
      <div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:800;line-height:1.15;color:${tf}">${x.name}</div>${winzig ? "" : `<div style="font-size:10.5px;color:#8f8069;font-weight:700">Stufe ${x.bedingungen.schmelzen} · ${zahlDe(x.temp)} °C</div>`}</div>
      <span id="ofmark-${id}" style="font-size:10px;font-weight:900;flex:none;color:#5f93b3">kalt</span></div>`;
  }).join("");

  const zutEintraege = Object.entries(r.zutaten);
  const zutaten = zutEintraege.map(([k, n], i) => {
    const d = gegenstaende[k] ?? {}; const hat = Inv.menge(spieler.inventar, k); const need = n * menge; const ok = hat >= need;
    const ic = Math.round(slotG * 0.6);
    const slot = `<div style="width:${slotG}px;text-align:center;position:relative">
      <div style="width:${slotG}px;height:${slotG}px;border-radius:11px;background:radial-gradient(circle at 50% 30%,#34251a,#191009);border:2px solid ${ok ? "#3a2c1e" : "#6a2c24"};display:flex;align-items:center;justify-content:center;position:relative;box-shadow:inset 0 2px 5px rgba(0,0,0,.55)">
        ${itemSvg(k, ic) ?? d.icon ?? ""}
        <span style="position:absolute;bottom:3px;right:6px;font-size:11px;font-weight:900;color:#fff;text-shadow:0 1px 2px #000,0 0 4px #000">${hat}</span>
        <span style="position:absolute;top:-7px;right:-7px;width:21px;height:21px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:#fff;border:2px solid #0e0906;background:${ok ? "#68c258" : "#e0574a"}">${ok ? "✓" : "✕"}</span>
      </div>
      <div style="font-size:10.5px;color:#b6a488;margin-top:5px;font-weight:700;line-height:1.15">${d.name ?? k}<br><span style="color:${ok ? "#68c258" : "#e0574a"}">${hat}/${need}</span></div></div>`;
    const plus = i < zutEintraege.length - 1 ? `<div style="font-size:22px;color:#f0872c;font-weight:900;line-height:1;padding-top:20px">+</div>` : "";
    return `<div style="display:flex;align-items:flex-start;gap:9px">${slot}${plus}</div>`;
  }).join("");

  const resultSlot = `<div style="width:${ergSlotG}px;flex:none;text-align:center">
    <div style="width:${ergSlotG}px;height:${ergSlotG}px;border-radius:13px;background:radial-gradient(circle at 50% 28%,#3a2a1a,#17100a);border:2px solid ${mFarbe};display:flex;align-items:center;justify-content:center;position:relative;box-shadow:0 0 18px ${schein},inset 0 2px 5px rgba(0,0,0,.5)">
      <div style="position:absolute;inset:0;border-radius:13px;background:radial-gradient(circle at 50% 46%,${schein},transparent 68%);animation:sf-glut 2.6s ease-in-out infinite"></div>
      <div style="animation:sf-schweben 3.4s ease-in-out infinite;position:relative">${barrenSvg(r.metall, Math.round(ergSlotG * 0.54))}</div></div>
    <div style="font-size:10.5px;color:#b6a488;margin-top:5px;font-weight:800">Barren · <span id="ofBestand">${Inv.menge(spieler.inventar, r.ergebnis)}</span></div></div>`;

  const kette = `<div style="${werkbankStil}"><div style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:9px;justify-content:center">${zutaten}</div>
    <div style="${pfeilStil}">${PFEIL}</div>
    <div style="flex:none;text-align:center;width:${ofenGrafikW}px"><div id="ofSzene">${ofFurnace(mFarbe, "#c2611f", 0.34, 0.18, 0.15, 0)}</div>${schmal ? "" : `<div style="font-size:10.5px;color:#b6a488;margin-top:4px;font-weight:800">Schachtofen</div>`}</div>
    <div style="${pfeilStil}">${PFEIL}</div>${resultSlot}</div>`;

  const sceneMini = `<div style="flex:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:0 0 6px">
    ${zutEintraege.map(([k, n]) => { const d = gegenstaende[k] ?? {}; const hat = Inv.menge(spieler.inventar, k); const need = n * menge; const ok = hat >= need;
      return `<div style="display:flex;align-items:center;gap:5px;padding:3px 8px;border-radius:8px;background:#1e1610;border:1px solid ${ok ? "#3a2c1e" : "#6a2c24"}"><div style="width:20px;height:20px;display:flex;align-items:center;justify-content:center">${itemSvg(k, 20) ?? ""}</div><span style="font-size:11px;font-weight:800;color:#f2e6cf">${d.name ?? k}</span><span style="font-size:11px;font-weight:900;color:${ok ? "#68c258" : "#e0574a"}">${hat}/${need}</span><span style="font-size:11px;font-weight:900;color:${ok ? "#68c258" : "#e0574a"}">${ok ? "✓" : "✕"}</span></div>`; }).join("")}
    <div style="display:flex;align-items:center;gap:6px;min-width:0;padding:3px 8px;border-radius:8px;background:#1a120b;border:1px solid ${mFarbe}">${barrenSvg(r.metall, 20)}<span style="font-size:11px;font-weight:800;color:#f2e6cf">${r.name} · <span id="ofBestand">${Inv.menge(spieler.inventar, r.ergebnis)}</span></span></div></div>`;

  const bigHeat = `<div style="${hitzePanelStil}">
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:8px"><span style="${LBL}">Ofenhitze</span><span id="ofHitzeVal" style="${BIG};font-size:23px;color:#ffb95c">–</span></div>
    <div style="position:relative;height:16px;border-radius:8px;background:#100b07;border:1px solid #0a0705;box-shadow:inset 0 2px 4px rgba(0,0,0,.6)"><div id="ofHitzeFill" style="position:absolute;left:0;top:0;bottom:0;border-radius:7px;background:linear-gradient(90deg,#7a3d10,#f0872c 62%,#ffd88a);box-shadow:0 0 12px rgba(240,135,44,.5);width:0"></div><div id="ofMarker" style="position:absolute;top:-5px;bottom:-5px;width:3px;border-radius:2px;background:#e0574a;box-shadow:0 0 6px rgba(0,0,0,.7);left:0"></div></div>
    <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:10.5px;font-weight:700;color:#8f8069"><span>700 °C</span><span id="ofBedarf" style="font-weight:800">–</span><span>2.200 °C</span></div>
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:13px 0 6px"><span style="${LBL}">Glutbett</span><span id="ofGlutTrend" style="font-size:11.5px;font-weight:800;color:#e6bc52">–</span></div>
    <div style="position:relative;height:10px;border-radius:5px;background:#100b07;border:1px solid #0a0705;box-shadow:inset 0 2px 4px rgba(0,0,0,.6)"><div id="ofGlutFill" style="position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:linear-gradient(90deg,#2b2726,#7a3d10 45%,#f0872c);width:0"></div></div>
    <div style="display:flex;flex-wrap:wrap;gap:9px;margin-top:13px">${KOHLE_BTN("ofKohleBtn")}</div>
    <div style="font-size:10.5px;color:#8f8069;font-weight:700;margin-top:8px;line-height:1.4">Ein Wurf = 3 Holzkohle = +33 Glut. Das Glutbett brennt langsam ab — beim Schmelzen schneller.</div></div>`;

  const compactHeat = `<div style="${schmalPanelStil}">
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap"><span id="ofcVal" style="${BIG};font-size:21px;color:#ffb95c">–</span><span id="ofcBedarf" style="font-size:10.5px;font-weight:800;color:#e0574a">–</span><span id="ofcGlut" style="font-size:10.5px;font-weight:800;color:#e6bc52">–</span></div>
    <div style="position:relative;height:12px;border-radius:6px;background:#100b07;border:1px solid #0a0705;box-shadow:inset 0 2px 4px rgba(0,0,0,.6)"><div id="ofcFill" style="position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:linear-gradient(90deg,#7a3d10,#f0872c 62%,#ffd88a);width:0"></div><div id="ofcMarker" style="position:absolute;top:-4px;bottom:-4px;width:3px;border-radius:2px;background:#e0574a;left:0"></div></div>
    ${KOHLE_BTN("ofcKohleBtn")}</div>`;

  const werte = (stapel) => stapel
    ? `<div style="margin-bottom:11px">
        <div style="display:flex;justify-content:space-between;align-items:baseline;padding:3px 0"><span style="${LBL}">Ausbeute</span><span style="${BIG};font-size:23px;color:#ff9d3c">${r.ausbeute}</span></div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;padding:3px 0"><span style="${LBL}">Schmelzdauer</span><span style="${BIG};font-size:23px;color:#efc04a">${r.dauer_s} s</span></div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;padding:3px 0"><span style="${LBL}">Erfahrung</span><span style="${BIG};font-size:23px;color:#68c258">${r.erfahrung}</span></div></div>`
    : `<div style="display:flex;gap:12px;margin-bottom:11px">
        <div style="display:flex;flex-direction:column;flex:1"><span style="${LBL}">Ausbeute</span><span style="${BIG};font-size:27px;color:#ff9d3c">${r.ausbeute}</span></div>
        <div style="display:flex;flex-direction:column;flex:1;align-items:center"><span style="${LBL}">Schmelzdauer</span><span style="${BIG};font-size:27px;color:#efc04a">${r.dauer_s} s</span></div>
        <div style="display:flex;flex-direction:column;flex:1;align-items:flex-end"><span style="${LBL}">Erfahrung</span><span style="${BIG};font-size:27px;color:#68c258">${r.erfahrung}</span></div></div>`;

  const resultCard = (stapel) => `<div style="background:linear-gradient(180deg,#241913,#160e09);border:2px solid #0d0805;border-radius:13px;padding:15px 17px;position:relative;overflow:hidden">
    <div style="position:absolute;inset:0;pointer-events:none;background:radial-gradient(120% 80% at 90% 0%,${schein},transparent 62%)"></div>
    <div style="display:flex;align-items:center;gap:13px;margin-bottom:11px;position:relative">
      <div style="width:56px;height:56px;flex:none;border-radius:10px;background:#120b06;border:2px solid ${mFarbe};display:flex;align-items:center;justify-content:center;box-shadow:0 0 13px ${schein}">${barrenSvg(r.metall, 40)}</div>
      <div style="min-width:0"><div style="${BIG};font-size:25px;font-weight:400;text-shadow:0 2px 0 #1a0f06;color:${mFarbe}">${r.name}</div>
        <div style="font-size:12px;font-weight:700;color:#b6a488;margin-top:4px">${r.typ}</div>
        <div style="font-size:12px;font-weight:800;margin-top:2px;color:${lvOk ? "#68c258" : "#e0574a"}">Schmelzen Lv. ${r.bedingungen.schmelzen} ${lvOk ? "✓" : "— benötigt"}</div></div></div>
    ${werte(stapel)}
    <div style="margin-bottom:11px"><div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#efc04a;text-transform:uppercase;margin-bottom:5px">Eigenschaften</div>
      ${(r.attrs ?? []).map(([k, v]) => `<div style="display:flex;justify-content:space-between;font-size:13px;padding:2px 0"><span style="color:#b6a488;font-weight:600">${k}</span><span style="color:#68c258;font-weight:800">${v}</span></div>`).join("")}</div>
    ${r.effekt ? `<div style="background:rgba(255,140,42,.08);border:1px solid rgba(255,140,42,.32);border-radius:9px;padding:9px 11px;margin-bottom:9px"><div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#ff8c2a;text-transform:uppercase;margin-bottom:3px">${r.effekt[0]}</div><div style="font-size:12px;line-height:1.4;color:#f2e6cf">${r.effekt[1]}</div></div>` : ""}
    <div style="font-size:11.5px;font-style:italic;color:#9a8a70;line-height:1.45">„${r.spruch}"</div></div>`;

  const mengeRun = `<div style="${mengeReiheStil}">
      <span style="${LBL};flex:none">Menge</span>
      <div style="display:flex;align-items:center;border:2px solid #14100b;border-radius:10px;overflow:hidden;flex:none;background:#241d18">
        <button data-act="minus" style="width:${stepG}px;height:${stepG}px;border:0;background:transparent;color:#efc04a;${BIG};font-size:${stepF}px;cursor:pointer">–</button>
        <div style="min-width:50px;text-align:center;${BIG};font-size:${stepF}px;color:#f2e6cf">${menge}</div>
        <button data-act="plus" style="width:${stepG}px;height:${stepG}px;border:0;background:transparent;color:#efc04a;${BIG};font-size:${stepF}px;cursor:pointer">+</button></div>
      <button data-act="max" style="height:${stepG}px;padding:0 12px;border-radius:9px;border:1px solid #4a3a26;background:rgba(230,188,82,.10);color:#e6bc52;font-family:'Nunito',sans-serif;font-size:11.5px;font-weight:900;cursor:pointer;flex:none">Max ${maxM}</button>
      <span style="font-size:10.5px;font-weight:700;color:#8f8069;line-height:1.35;flex:1;min-width:140px">Ergibt ${menge} × ${r.name} · ${zeitText(menge * r.dauer_s)} · +${menge * r.erfahrung} EP</span></div>
    <button id="ofRunBtn" data-act="start" style="position:relative;overflow:hidden;flex:none;width:100%;margin-top:${knopfAbstand}px;padding:${knopfPad}px;${BIG};font-size:${knopfFont}px;font-weight:400;letter-spacing:1px;border-radius:11px;cursor:pointer;color:#2a1607;background:linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c);border:2px solid #7a3d10;box-shadow:0 3px 0 #7a3d10,0 6px 15px rgba(240,135,44,.4),inset 0 2px 0 rgba(255,255,255,.3)">
      <span id="ofRunFort" style="position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ffb95c,#f0872c);opacity:.55;width:0"></span><span id="ofRunLbl" style="position:relative">Einschmelzen · ${menge}×</span></button>
    <div id="ofHinweis" style="${hinweisStil}"></div>`;

  const unterLeiste = `<div style="${unterLeisteStil}">
    <button data-utab="ofen" style="flex:1;padding:${unterPad};border:0;border-radius:999px;cursor:pointer;font-family:'Nunito',sans-serif;font-size:11.5px;font-weight:800;background:${unterTab === "ofen" ? "linear-gradient(180deg,#4a3a26,#33281a)" : "transparent"};color:${unterTab === "ofen" ? "#f0e7d6" : "#8f8069"}">Ofen &amp; Guss</button>
    <button data-utab="guss" style="flex:1;padding:${unterPad};border:0;border-radius:999px;cursor:pointer;font-family:'Nunito',sans-serif;font-size:11.5px;font-weight:800;background:${unterTab === "guss" ? "linear-gradient(180deg,#4a3a26,#33281a)" : "transparent"};color:${unterTab === "guss" ? "#f0e7d6" : "#8f8069"}">Barren-Info</button></div>`;

  const hinweisBox = `<div style="margin-top:11px;padding:9px 10px;border-radius:9px;background:rgba(230,188,82,.06);border:1px solid #3a2c1e;font-size:10.5px;line-height:1.45;color:#a99a82">Barren wandern von hier in die Schmiede, wo sie zu Waffen ausgeschlagen werden.</div>`;

  const kopf = `<div class="ofhead">
    <div style="width:40px;height:40px;flex:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 34%,#55402c,#2a1d13);border:2px solid #12100c;border-radius:9px;box-shadow:inset 0 2px 3px rgba(255,200,140,.25)">
      <svg width="24" height="24" viewBox="-12 -14 24 28"><path d="M-9 8 L9 8 L7 11 L-7 11 Z" fill="#4a453c"/><path d="M-8 8 L-6 -6 L6 -6 L8 8 Z" fill="#5b554a"/><path d="M-5 -6 L-4 -12 L4 -12 L5 -6 Z" fill="#3f3a32"/><path d="M-4 6 L-3 -2 L3 -2 L4 6 Z" fill="#f0872c" style="animation:sf-glut2 2.4s ease-in-out infinite"/><ellipse cx="0" cy="-12" rx="4.6" ry="1.8" fill="#ffb95c" opacity=".85"/></svg></div>
    <div style="flex:1;min-width:${handy ? 120 : 180}px"><h1 style="font-size:${handy ? 23 : 27}px">Schmelzofen</h1>${schmal ? "" : `<div style="font-size:11.5px;color:#b6a488;margin-top:3px">Espenhain · Kohle nachlegen, Hitze halten, Barren gießen</div>`}</div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end">
      <div style="display:flex;align-items:center;gap:6px;padding:6px 11px;background:rgba(34,31,30,.6);border:1px solid #3a332c;border-radius:999px;font-size:11.5px;font-weight:800;color:#d8cdb8"><svg width="13" height="13" viewBox="-8 -8 16 16"><path d="M-6 2 L-3 -5 L2 -6 L6 -1 L4 4 L-2 6 Z" fill="#2b2726"/><path d="M-3 -5 L2 -6 L3 -1 L-1 0 Z" fill="#454140"/><path d="M-1 -3 L1 -1" stroke="#f0872c" stroke-width="1.4" stroke-linecap="round" opacity=".8"/></svg><span id="ofKohleChip">${kohle}</span> Holzkohle</div>
      <div style="display:flex;align-items:center;gap:6px;padding:6px 11px;background:rgba(240,135,44,.10);border:1px solid #5a3a1e;border-radius:999px;font-size:11.5px;font-weight:800;color:#f0872c">Schmelzen ${skill}</div>
      <button class="ofmodal-x" data-act="zu">✕</button></div></div>`;

  const tabs = `<div class="oftabbar"><div class="oftab an">Ofen</div><div class="oftab aus" data-act="lager">Lager <span class="z">Stapel</span></div></div>`;

  const listeSpalte = `<div style="${listeStil}">${breit ? `<div style="font-family:'Jersey 15',sans-serif;font-size:16px;color:#b6a488;text-transform:uppercase;letter-spacing:1.2px;padding:4px 6px 6px">Schmelzgänge</div>` : ""}<div style="${gruppeStil}">${liste}</div>${breit ? hinweisBox : ""}</div>`;

  const mitte = `<div style="${mitteStil}">
    ${kompakt ? unterLeiste : ""}
    <div style="${scrollStil}">${zeigeOfenTeil ? (winzig ? sceneMini : kette) + (breit ? bigHeat : "") : ""}</div>
    ${kompakteHitze ? compactHeat : ""}
    ${zeigeSteuerung ? mengeRun : ""}</div>`;

  const rechts = `<div style="${rechtsStil}">${zeigeGuss ? resultCard(stapelWerte) : ""}</div>`;

  ofenWin.innerHTML = kopf + tabs + `<div class="ofbody"><div style="${koerperStil}">${listeSpalte}${mitte}${rechts}</div></div>`;
  ofenUpdate();
}

function ofenProduziere(r) {
  const gdef = gegenstaende[r.ergebnis] ?? {}; const stap = gdef.stapelbar ?? true;
  if (!Inv.kannHinzufuegen(spieler.inventar, r.ergebnis, stap, BEUTEL_KAP, r.menge)) {
    log("🎒 Beutel voll – Schmelzen gestoppt."); ofen.lauf = null; ofenRender(); return false;
  }
  Inv.hinzufuegen(spieler.inventar, r.ergebnis, r.menge, stap);
  const e = erfahrungGeben(spieler, "schmelzen", r.erfahrung);
  if (e.aufgestiegen) log(`⬆ Schmelzen ist jetzt Stufe ${e.level_nachher}!`, "auf");
  meldeAuftrag("schmelze", r.ergebnis, r.menge);
  speichern(); zeichnePanel();
  return true;
}
function ofenStartLauf() {
  if (!ofen || ofen.lauf) return;
  const r = ofenRezept(); const menge = ofenMengeWert();
  if (spieler.skillLevel("schmelzen") < r.bedingungen.schmelzen) return;
  for (const [k, n] of Object.entries(r.zutaten)) if (Inv.menge(spieler.inventar, k) < n * menge) return;
  if (ofen.temp < r.temp) return;
  for (const [k, n] of Object.entries(r.zutaten)) Inv.entfernen(spieler.inventar, k, n * menge);
  ofen.lauf = { id: ofen.sel, rest: r.dauer_s, dauer: r.dauer_s, gesamt: menge, fertig: 0 };
  speichern(); zeichnePanel(); ofenRender();
}
function ofenKohle() {
  if (!ofen) return;
  const weg = Hitze.kohleEinwerfen(ofen, Inv.menge(spieler.inventar, "kohle"), 3);
  if (weg > 0) { Inv.entfernen(spieler.inventar, "kohle", weg); speichern(); zeichnePanel(); }
}

function ofenTick() {
  if (!ofen) return;
  Hitze.hitzeTick(ofen, { ...OFEN_P, laeuft: !!ofen.lauf, abkuehlTempo: 1 });
  if (ofen.lauf) {
    const lr = schmelzDef.rezepte[ofen.lauf.id];
    if (ofen.temp >= lr.temp) {
      ofen.lauf.rest -= Hitze.TAKT;
      if (ofen.lauf.rest <= 0) {
        if (ofenProduziere(lr)) {
          ofen.lauf.fertig++;
          if (ofen.lauf.fertig >= ofen.lauf.gesamt) { log(`✅ ${ofen.lauf.gesamt}× ${gegenstaende[lr.ergebnis]?.name} gegossen.`, "gut"); ofen.lauf = null; ofenRender(); }
          else ofen.lauf.rest = ofen.lauf.dauer;
        }
      }
    }
  }
  ofenUpdate();
}

// Nur die dynamischen Teile aktualisieren (lässt die CSS-Animationen laufen).
function ofenUpdate() {
  if (!ofen) return;
  const r = ofenRezept();
  const temp = ofen.temp, glut = ofen.glut, lauf = ofen.lauf;
  const mundFarbe = temp > 1500 ? "#ffd88a" : temp > 1100 ? "#ffb95c" : "#c2611f";
  const scheinFarbe = temp > 1500 ? "#ffb95c" : "#f0872c";
  gid("ofMund")?.setAttribute("fill", mundFarbe);
  gid("ofMundE")?.setAttribute("fill", mundFarbe);
  ["ofStop0", "ofStop1", "ofStop2"].forEach((i) => gid(i)?.setAttribute("stop-color", scheinFarbe));
  gid("ofFunken")?.setAttribute("opacity", glut > 30 ? 1 : 0.15);
  gid("ofLauf")?.setAttribute("opacity", lauf ? 1 : 0);

  const spanne = 2200 - 700, heiss = temp >= r.temp;
  const hv = gid("ofHitzeVal"); if (hv) { hv.textContent = zahlDe(temp) + " °C"; hv.style.color = mundFarbe; }
  const hf = gid("ofHitzeFill"); if (hf) hf.style.width = Math.max(0, Math.min(1, (temp - 700) / spanne)) * 100 + "%";
  const mk = gid("ofMarker"); if (mk) { mk.style.left = `calc(${Math.max(0, Math.min(1, (r.temp - 700) / spanne)) * 100}% - 1.5px)`; mk.style.background = heiss ? "#68c258" : "#e0574a"; }
  const bd = gid("ofBedarf"); if (bd) { bd.textContent = `benötigt ${zahlDe(r.temp)} °C`; bd.style.color = heiss ? "#68c258" : "#e0574a"; }
  const gf = gid("ofGlutFill"); if (gf) gf.style.width = glut + "%";
  const ziel = Hitze.zielHitze(glut, OFEN_P.tMin, OFEN_P.tMax, OFEN_P.faktor);
  const gt = gid("ofGlutTrend"); if (gt) { gt.textContent = `${Math.round(glut)} % · ${Hitze.trend(temp, ziel)}`; gt.style.color = glut > 55 ? "#f0872c" : glut > 18 ? "#e6bc52" : "#e0574a"; }
  const kohle = Inv.menge(spieler.inventar, "kohle");
  const kc = gid("ofKohleChip"); if (kc) kc.textContent = kohle;
  const kb = gid("ofKohleBtn"); if (kb) { const aus = kohle < 3; kb.style.opacity = aus ? ".55" : "1"; kb.style.cursor = aus ? "not-allowed" : "pointer"; }
  const kbc = gid("ofcKohleBtn"); if (kbc) { const aus = kohle < 3; kbc.style.opacity = aus ? ".55" : "1"; kbc.style.cursor = aus ? "not-allowed" : "pointer"; }

  // Kompakte Hitzeleiste (Handy/Tablet)
  const cv = gid("ofcVal"); if (cv) { cv.textContent = zahlDe(temp) + " °C"; cv.style.color = heiss ? "#68c258" : "#ffb95c"; }
  const cf = gid("ofcFill"); if (cf) cf.style.width = Math.max(0, Math.min(1, (temp - 700) / spanne)) * 100 + "%";
  const cm = gid("ofcMarker"); if (cm) { cm.style.left = `calc(${Math.max(0, Math.min(1, (r.temp - 700) / spanne)) * 100}% - 1.5px)`; cm.style.background = heiss ? "#68c258" : "#e0574a"; }
  const cb = gid("ofcBedarf"); if (cb) { cb.textContent = `benötigt ${zahlDe(r.temp)} °C`; cb.style.color = heiss ? "#68c258" : "#e0574a"; }
  const cg = gid("ofcGlut"); if (cg) { cg.textContent = `Glut ${Math.round(glut)} % · ${Hitze.trend(temp, ziel)}`; cg.style.color = glut > 55 ? "#f0872c" : glut > 18 ? "#e6bc52" : "#e0574a"; }

  // Rezeptmarken (heiß/kalt)
  for (const [id, x] of Object.entries(schmelzDef.rezepte)) {
    const m = gid("ofmark-" + id); if (!m) continue;
    const h = temp >= x.temp; m.textContent = h ? "heiß" : "kalt"; m.style.color = h ? "#f0872c" : "#5f93b3";
  }
  const bestand = gid("ofBestand"); if (bestand) bestand.textContent = Inv.menge(spieler.inventar, r.ergebnis);

  // Start-Knopf
  const btn = gid("ofRunBtn"), lbl = gid("ofRunLbl"), fort = gid("ofRunFort");
  if (!btn) return;
  const gesperrt = () => { btn.style.background = "linear-gradient(180deg,#4a4038,#332b25)"; btn.style.borderColor = "#1c1712"; btn.style.color = "#8a7d6c"; btn.style.boxShadow = "none"; btn.dataset.aus = "1"; };
  const bereit = () => { btn.style.background = "linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c)"; btn.style.borderColor = "#7a3d10"; btn.style.color = "#2a1607"; btn.style.boxShadow = "0 3px 0 #7a3d10,0 6px 15px rgba(240,135,44,.4),inset 0 2px 0 rgba(255,255,255,.3)"; btn.dataset.aus = ""; };
  if (lauf) {
    const lr = schmelzDef.rezepte[lauf.id];
    const restZeit = lauf.rest + (lauf.gesamt - lauf.fertig - 1) * lauf.dauer;
    lbl.textContent = temp >= lr.temp ? `Schmilzt · ${lauf.fertig + 1}/${lauf.gesamt} · noch ${zeitText(restZeit)}` : `Wartet auf Hitze · ${lauf.fertig + 1}/${lauf.gesamt}`;
    fort.style.width = (lauf.fertig + (1 - lauf.rest / lauf.dauer)) / lauf.gesamt * 100 + "%";
    btn.style.cursor = "progress"; btn.dataset.aus = "1"; bereit();
  } else {
    fort.style.width = "0%"; btn.style.cursor = "pointer";
    const menge = ofenMengeWert();
    const levelok = spieler.skillLevel("schmelzen") >= r.bedingungen.schmelzen;
    let zutok = true; for (const [k, n] of Object.entries(r.zutaten)) if (Inv.menge(spieler.inventar, k) < n * menge) zutok = false;
    if (!levelok) { lbl.textContent = "Stufe zu niedrig"; gesperrt(); }
    else if (!zutok) { lbl.textContent = "Zutaten fehlen"; gesperrt(); }
    else if (temp < r.temp) { lbl.textContent = "Ofen zu kalt"; gesperrt(); }
    else { lbl.textContent = `Einschmelzen · ${menge}×`; bereit(); }
  }
}

ofenWin.addEventListener("click", (e) => {
  if (!ofen) return;
  const rezel = e.target.closest("[data-rez]");
  if (rezel) { ofen.sel = rezel.dataset.rez; ofen.menge = null; ofenRender(); return; }
  const utab = e.target.closest("[data-utab]");
  if (utab) { ofen.unterTab = utab.dataset.utab; ofenRender(); return; }
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (!act) return;
  if (act === "zu") schliesseSchmelzofen();
  else if (act === "minus") { ofen.menge = Math.max(1, ofenMengeWert() - 1); ofenRender(); }
  else if (act === "plus") { ofen.menge = Math.min(Math.max(1, ofenMaxMenge()), ofenMengeWert() + 1); ofenRender(); }
  else if (act === "max") { ofen.menge = Math.max(1, ofenMaxMenge()); ofenRender(); }
  else if (act === "kohle") ofenKohle();
  else if (act === "start") { if (gid("ofRunBtn")?.dataset.aus !== "1") ofenStartLauf(); }
  else if (act === "lager") { const h = gid("ofHinweis"); if (h) h.textContent = "Das Lager kommt als eigener Schritt."; }
});
// Layout neu aufbauen, wenn sich die Fenster-Groesse in eine andere Stufe aendert.
window.addEventListener("resize", () => {
  if (!ofen) return;
  const vw = window.innerWidth, vh = window.innerHeight;
  const handy = vw < 720, tablet = vw >= 720 && vw < 1060, eng = handy || tablet;
  const kompakt = eng && vh < 980, schmal = eng && vh < 800, winzig = vh < 660;
  const sig = `${handy}|${tablet}|${kompakt}|${schmal}|${winzig}|${ofen.unterTab ?? "ofen"}`;
  if (sig !== ofen._sig) ofenRender();
});

// ===== Schmiede-Fenster (1:1, Barren -> Waffe an der Esse) =====
const schmiedeWin = document.getElementById("schmiedewin");
const ESSE_P = { tMin: 600, tMax: 1800, faktor: 12 };
let schmiede = null;

function oeffneSchmiede() {
  if (ofen) schliesseSchmelzofen();
  schmiede = { temp: 780, glut: 16, sel: Object.keys(rezepteDef.rezepte)[0], menge: null, lauf: null, timer: null, unterTab: "ofen" };
  document.getElementById("schmiede").hidden = false;
  schmiedeRender();
  schmiede.timer = setInterval(schmiedeTick, 120);
}
function schliesseSchmiede() {
  if (schmiede?.timer) clearInterval(schmiede.timer);
  schmiede = null; document.getElementById("schmiede").hidden = true;
}
const schRezept = () => rezepteDef.rezepte[schmiede.sel];
function schMaxMenge() {
  const r = schRezept(); let m = 99;
  for (const [k, n] of Object.entries(r.zutaten)) m = Math.min(m, Math.floor(Inv.menge(spieler.inventar, k) / n));
  return Math.max(0, m);
}
function schMengeWert() { const max = Math.max(1, schMaxMenge()); return Math.max(1, Math.min(schmiede.menge ?? max, max)); }

function schmiedeRender() {
  const r = schRezept();
  const skill = spieler.skillLevel("schmieden");
  const menge = schMengeWert(), maxM = Math.max(1, schMaxMenge());
  const [, mFarbe] = MATERIAL[r.metall] ?? MATERIAL.kupfer;
  const schein = mFarbe + "59";
  const lvOk = skill >= r.bedingungen.schmieden;
  const kohle = Inv.menge(spieler.inventar, "kohle");
  const vw = window.innerWidth, vh = window.innerHeight;
  const handy = vw < 720, tablet = vw >= 720 && vw < 1060, eng = handy || tablet, breit = !eng;
  const kompakt = eng && vh < 980, schmal = eng && vh < 800, winzig = vh < 660;
  const stapelWerte = !tablet;
  const unterTab = schmiede.unterTab ?? "ofen";
  const zeigeOfenTeil = !kompakt || unterTab === "ofen";
  const zeigeGuss = !kompakt || unterTab === "guss";
  const kompakteHitze = eng && zeigeOfenTeil;
  const zeigeSteuerung = !kompakt || zeigeOfenTeil;
  schmiede._sig = `${handy}|${tablet}|${kompakt}|${schmal}|${winzig}|${unterTab}`;

  const koerperStil = "flex:1;min-height:0;" + (breit ? "display:grid;grid-template-columns:230px minmax(0,1fr) minmax(300px,340px)" : "display:flex;flex-direction:column;" + (kompakt ? "overflow:hidden" : "overflow-y:auto;overflow-x:hidden"));
  const listeStil = breit ? "min-height:0;overflow-y:auto;overflow-x:hidden;background:linear-gradient(180deg,#20160f,#180f0a);border-right:2px solid #0e0a07;padding:10px 9px 12px;display:flex;flex-direction:column;gap:4px" : "flex:none;background:linear-gradient(180deg,#20160f,#180f0a);border-bottom:2px solid #0e0a07;padding:8px 11px 9px;display:flex;flex-direction:column;gap:4px";
  const gruppeStil = breit ? "display:flex;flex-direction:column;gap:4px" : "display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;scroll-snap-type:x proximity;scrollbar-width:thin;scrollbar-color:#5a482e #16100a";
  const eintragStil = breit ? "width:100%;box-sizing:border-box" : "flex:none;white-space:nowrap;scroll-snap-align:start";
  const mitteStil = (breit ? "min-height:0;overflow-y:auto;overflow-x:hidden;" : kompakt ? "flex:" + (zeigeOfenTeil ? "1 1 auto" : "none") + ";min-height:0;overflow:hidden;" : "flex:none;") + "display:flex;flex-direction:column;padding:" + (schmal ? "8px 12px 9px" : handy ? "10px 12px 12px" : "13px 16px 14px");
  const rechtsStil = (breit ? "min-height:0;overflow-y:auto;overflow-x:hidden;" : kompakt ? "flex:" + (zeigeGuss ? "1 1 auto" : "none") + ";min-height:0;overflow-y:auto;overflow-x:hidden;" : "flex:none;") + "padding:" + (handy ? "0 12px 14px" : "13px 15px 14px") + (breit ? ";border-left:2px solid #0e0a07;background:linear-gradient(180deg,#20160f,#180f0a)" : "");
  const scrollStil = (!zeigeOfenTeil ? "flex:none;height:0;overflow:hidden;" : (breit || kompakt) ? "flex:1 1 auto;min-height:" + (winzig ? "34px" : schmal ? "108px" : "130px") + ";overflow-y:auto;overflow-x:hidden;" : "flex:none;") + "display:flex;flex-direction:column";
  const werkbankStil = "flex:none;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:" + (handy ? "9px" : "13px") + ";margin-bottom:11px";
  const pfeilStil = "display:flex;align-items:center;flex:none;" + (handy ? "transform:rotate(90deg)" : "");
  const slotG = schmal ? 50 : kompakt ? 56 : 66;
  const ergSlotG = schmal ? 56 : kompakt ? 62 : 82;
  const grafikW = breit ? 128 : schmal ? 78 : kompakt ? 92 : 116;
  const stepG = winzig ? 28 : 34, stepF = winzig ? 19 : 22, knopfPad = winzig ? 9 : 12, knopfFont = winzig ? 19 : 22, knopfAbstand = winzig ? 7 : 10;
  const unterLeisteStil = "flex:none;display:flex;gap:4px;padding:3px;margin-bottom:" + (winzig ? "7px" : "10px") + ";border-radius:999px;background:rgba(12,11,8,.6);border:1px solid #33291c";
  const unterPad = winzig ? "5px 10px" : "7px 10px";
  const schmalPanelStil = "flex:none;background:linear-gradient(180deg,#241913,#160e09);border:2px solid #0d0805;border-radius:12px;padding:" + (winzig ? "7px 10px" : "9px 11px") + ";display:flex;flex-direction:column;gap:" + (winzig ? "5px" : "7px");
  const hitzePanelStil = "flex:none;background:linear-gradient(180deg,#241913,#160e09);border:2px solid #0d0805;border-radius:13px;padding:" + (kompakt ? "10px 12px" : "13px 15px") + ";position:relative;overflow:hidden";
  const mengeReiheStil = "flex:none;display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:8px";
  const hinweisStil = "flex:none;text-align:center;font-weight:800;font-size:" + (winzig ? "10.5px" : "11.5px") + ";margin-top:8px;min-height:15px;color:#8f8069";

  const liste = Object.entries(rezepteDef.rezepte).map(([id, x]) => {
    const active = id === schmiede.sel, lock = skill < x.bedingungen.schmieden;
    const [, , mh] = MATERIAL[x.metall] ?? MATERIAL.kupfer;
    const bg = active ? "linear-gradient(180deg,#4a3524,#3a2717)" : "#2a1d14";
    const rand = active ? "#f0872c" : "#120c08";
    const sh = active ? "0 0 0 1px rgba(240,135,44,.55),0 0 13px rgba(240,135,44,.45)" : "none";
    const tf = active ? mh : "#e8ddc9";
    return `<div data-rez="${id}" style="display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:9px;cursor:pointer;background:${bg};border:2px solid ${rand};box-shadow:${sh};opacity:${lock ? .48 : 1};${eintragStil}">
      <div style="width:32px;height:32px;flex:none;border-radius:7px;background:#181009;border:1px solid #0c0805;display:flex;align-items:center;justify-content:center">${klingeSvg(x.metall, 22)}</div>
      <div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:800;line-height:1.15;color:${tf}">${x.name}</div>${winzig ? "" : `<div style="font-size:10.5px;color:#8f8069;font-weight:700">Lv. ${x.bedingungen.schmieden} · ${zahlDe(x.temp)} °C</div>`}</div>
      <span id="smmark-${id}" style="font-size:10px;font-weight:900;flex:none;color:#5f93b3">kalt</span></div>`;
  }).join("");

  const zutEintraege = Object.entries(r.zutaten);
  const zutaten = zutEintraege.map(([k, n], i) => {
    const d = gegenstaende[k] ?? {}; const hat = Inv.menge(spieler.inventar, k); const need = n * menge; const ok = hat >= need;
    const ic = Math.round(slotG * 0.6);
    const slot = `<div style="width:${slotG}px;text-align:center;position:relative">
      <div style="width:${slotG}px;height:${slotG}px;border-radius:11px;background:radial-gradient(circle at 50% 30%,#34251a,#191009);border:2px solid ${ok ? "#3a2c1e" : "#6a2c24"};display:flex;align-items:center;justify-content:center;position:relative;box-shadow:inset 0 2px 5px rgba(0,0,0,.55)">${itemSvg(k, ic) ?? d.icon ?? ""}
        <span style="position:absolute;bottom:3px;right:6px;font-size:11px;font-weight:900;color:#fff;text-shadow:0 1px 2px #000,0 0 4px #000">${hat}</span>
        <span style="position:absolute;top:-7px;right:-7px;width:21px;height:21px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:#fff;border:2px solid #0e0906;background:${ok ? "#68c258" : "#e0574a"}">${ok ? "✓" : "✕"}</span></div>
      <div style="font-size:10.5px;color:#b6a488;margin-top:5px;font-weight:700;line-height:1.15">${d.name ?? k}<br><span style="color:${ok ? "#68c258" : "#e0574a"}">${hat}/${need}</span></div></div>`;
    const plus = i < zutEintraege.length - 1 ? `<div style="font-size:22px;color:#f0872c;font-weight:900;line-height:1;padding-top:20px">+</div>` : "";
    return `<div style="display:flex;align-items:flex-start;gap:9px">${slot}${plus}</div>`;
  }).join("");

  const resultSlot = `<div style="width:${ergSlotG}px;flex:none;text-align:center">
    <div style="width:${ergSlotG}px;height:${ergSlotG}px;border-radius:13px;background:radial-gradient(circle at 50% 28%,#3a2a1a,#17100a);border:2px solid ${mFarbe};display:flex;align-items:center;justify-content:center;position:relative;box-shadow:0 0 18px ${schein},inset 0 2px 5px rgba(0,0,0,.5)">
      <div style="position:absolute;inset:0;border-radius:13px;background:radial-gradient(circle at 50% 46%,${schein},transparent 68%);animation:sf-glut 2.6s ease-in-out infinite"></div>
      <div style="animation:sf-schweben 3.4s ease-in-out infinite;position:relative">${klingeSvg(r.metall, Math.round(ergSlotG * 0.62))}</div></div>
    <div style="font-size:10.5px;color:#b6a488;margin-top:5px;font-weight:800">Ergebnis</div></div>`;

  const kette = `<div style="${werkbankStil}"><div style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:9px;justify-content:center">${zutaten}</div>
    <div style="${pfeilStil}">${PFEIL}</div>
    <div style="flex:none;text-align:center;width:${grafikW}px"><div id="smSzene">${ofEsse(mFarbe, 780, 16, false)}</div>${schmal ? "" : `<div style="font-size:10.5px;color:#b6a488;margin-top:4px;font-weight:800">Esse &amp; Amboss</div>`}</div>
    <div style="${pfeilStil}">${PFEIL}</div>${resultSlot}</div>`;

  const sceneMini = `<div style="flex:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:0 0 6px">
    ${zutEintraege.map(([k, n]) => { const d = gegenstaende[k] ?? {}; const hat = Inv.menge(spieler.inventar, k); const need = n * menge; const ok = hat >= need;
      return `<div style="display:flex;align-items:center;gap:5px;padding:3px 8px;border-radius:8px;background:#1e1610;border:1px solid ${ok ? "#3a2c1e" : "#6a2c24"}"><div style="width:20px;height:20px;display:flex;align-items:center;justify-content:center">${itemSvg(k, 20) ?? ""}</div><span style="font-size:11px;font-weight:800;color:#f2e6cf">${d.name ?? k}</span><span style="font-size:11px;font-weight:900;color:${ok ? "#68c258" : "#e0574a"}">${hat}/${need}</span><span style="font-size:11px;font-weight:900;color:${ok ? "#68c258" : "#e0574a"}">${ok ? "✓" : "✕"}</span></div>`; }).join("")}
    <div style="display:flex;align-items:center;gap:6px;min-width:0;padding:3px 8px;border-radius:8px;background:#1a120b;border:1px solid ${mFarbe}">${klingeSvg(r.metall, 20)}<span style="font-size:11px;font-weight:800;color:#f2e6cf">${r.name}</span></div></div>`;

  const bigHeat = `<div style="${hitzePanelStil}">
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:8px"><span style="${LBL}">Essehitze</span><span id="smHitzeVal" style="${BIG};font-size:23px;color:#ffb95c">–</span></div>
    <div style="position:relative;height:16px;border-radius:8px;background:#100b07;border:1px solid #0a0705;box-shadow:inset 0 2px 4px rgba(0,0,0,.6)"><div id="smHitzeFill" style="position:absolute;left:0;top:0;bottom:0;border-radius:7px;background:linear-gradient(90deg,#7a3d10,#f0872c 62%,#ffd88a);box-shadow:0 0 12px rgba(240,135,44,.5);width:0"></div><div id="smMarker" style="position:absolute;top:-5px;bottom:-5px;width:3px;border-radius:2px;background:#e0574a;box-shadow:0 0 6px rgba(0,0,0,.7);left:0"></div></div>
    <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:10.5px;font-weight:700;color:#8f8069"><span>600 °C</span><span id="smBedarf" style="font-weight:800">–</span><span>1.800 °C</span></div>
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:13px 0 6px"><span style="${LBL}">Glutbett</span><span id="smGlutTrend" style="font-size:11.5px;font-weight:800;color:#e6bc52">–</span></div>
    <div style="position:relative;height:10px;border-radius:5px;background:#100b07;border:1px solid #0a0705;box-shadow:inset 0 2px 4px rgba(0,0,0,.6)"><div id="smGlutFill" style="position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:linear-gradient(90deg,#2b2726,#7a3d10 45%,#f0872c);width:0"></div></div>
    <div style="display:flex;flex-wrap:wrap;gap:9px;margin-top:13px">${KOHLE_BTN("smKohleBtn")}</div>
    <div style="font-size:10.5px;color:#8f8069;font-weight:700;margin-top:8px;line-height:1.4">Ein Wurf = 3 Holzkohle = +33 Glut. Das Glutbett brennt langsam ab — beim Schmieden schneller.</div></div>`;

  const compactHeat = `<div style="${schmalPanelStil}">
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap"><span id="smcVal" style="${BIG};font-size:21px;color:#ffb95c">–</span><span id="smcBedarf" style="font-size:10.5px;font-weight:800;color:#e0574a">–</span><span id="smcGlut" style="font-size:10.5px;font-weight:800;color:#e6bc52">–</span></div>
    <div style="position:relative;height:12px;border-radius:6px;background:#100b07;border:1px solid #0a0705;box-shadow:inset 0 2px 4px rgba(0,0,0,.6)"><div id="smcFill" style="position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:linear-gradient(90deg,#7a3d10,#f0872c 62%,#ffd88a);width:0"></div><div id="smcMarker" style="position:absolute;top:-4px;bottom:-4px;width:3px;border-radius:2px;background:#e0574a;left:0"></div></div>
    ${KOHLE_BTN("smcKohleBtn")}</div>`;

  const werte = (stapel) => stapel
    ? `<div style="margin-bottom:11px">
        <div style="display:flex;justify-content:space-between;align-items:baseline;padding:3px 0"><span style="${LBL}">Angriff</span><span style="${BIG};font-size:23px;color:#ff9d3c">${r.angriff}</span></div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;padding:3px 0"><span style="${LBL}">Schmiedezeit</span><span style="${BIG};font-size:23px;color:#efc04a">${r.dauer_s} s</span></div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;padding:3px 0"><span style="${LBL}">Ausrüstungswert</span><span style="${BIG};font-size:23px;color:#efc04a">${r.ausruestungswert}</span></div></div>`
    : `<div style="display:flex;gap:12px;margin-bottom:11px">
        <div style="display:flex;flex-direction:column;flex:1"><span style="${LBL}">Angriff</span><span style="${BIG};font-size:27px;color:#ff9d3c">${r.angriff}</span></div>
        <div style="display:flex;flex-direction:column;flex:1;align-items:center"><span style="${LBL}">Schmiedezeit</span><span style="${BIG};font-size:27px;color:#efc04a">${r.dauer_s} s</span></div>
        <div style="display:flex;flex-direction:column;flex:1;align-items:flex-end"><span style="${LBL}">Ausrüstungswert</span><span style="${BIG};font-size:27px;color:#efc04a">${r.ausruestungswert}</span></div></div>`;

  const resultCard = (stapel) => `<div style="background:linear-gradient(180deg,#241913,#160e09);border:2px solid #0d0805;border-radius:13px;padding:15px 17px;position:relative;overflow:hidden">
    <div style="position:absolute;inset:0;pointer-events:none;background:radial-gradient(120% 80% at 90% 0%,${schein},transparent 62%)"></div>
    <div style="display:flex;align-items:center;gap:13px;margin-bottom:11px;position:relative">
      <div style="width:56px;height:56px;flex:none;border-radius:10px;background:#120b06;border:2px solid ${mFarbe};display:flex;align-items:center;justify-content:center;box-shadow:0 0 13px ${schein}">${klingeSvg(r.metall, 40)}</div>
      <div style="min-width:0"><div style="${BIG};font-size:25px;font-weight:400;text-shadow:0 2px 0 #1a0f06;color:${mFarbe}">${r.name}</div>
        <div style="font-size:12px;font-weight:700;color:#b6a488;margin-top:4px">${r.typ}</div>
        <div style="font-size:12px;font-weight:800;margin-top:2px;color:${lvOk ? "#68c258" : "#e0574a"}">Schmieden Lv. ${r.bedingungen.schmieden} ${lvOk ? "✓" : "— benötigt"}</div></div></div>
    ${werte(stapel)}
    <div style="margin-bottom:11px"><div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#efc04a;text-transform:uppercase;margin-bottom:5px">Eigenschaften</div>
      ${(r.attrs ?? []).map(([k, v]) => `<div style="display:flex;justify-content:space-between;font-size:13px;padding:2px 0"><span style="color:#b6a488;font-weight:600">${k}</span><span style="color:#68c258;font-weight:800">${v}</span></div>`).join("")}</div>
    ${r.effekt ? `<div style="background:rgba(255,140,42,.08);border:1px solid rgba(255,140,42,.32);border-radius:9px;padding:9px 11px;margin-bottom:9px"><div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#ff8c2a;text-transform:uppercase;margin-bottom:3px">${r.effekt[0]}</div><div style="font-size:12px;line-height:1.4;color:#f2e6cf">${r.effekt[1]}</div></div>` : ""}
    <div style="font-size:11.5px;font-style:italic;color:#9a8a70;line-height:1.45">„${r.spruch}"</div></div>`;

  const mengeRun = `<div style="${mengeReiheStil}">
      <span style="${LBL};flex:none">Menge</span>
      <div style="display:flex;align-items:center;border:2px solid #14100b;border-radius:10px;overflow:hidden;flex:none;background:#241d18">
        <button data-act="minus" style="width:${stepG}px;height:${stepG}px;border:0;background:transparent;color:#efc04a;${BIG};font-size:${stepF}px;cursor:pointer">–</button>
        <div style="min-width:50px;text-align:center;${BIG};font-size:${stepF}px;color:#f2e6cf">${menge}</div>
        <button data-act="plus" style="width:${stepG}px;height:${stepG}px;border:0;background:transparent;color:#efc04a;${BIG};font-size:${stepF}px;cursor:pointer">+</button></div>
      <button data-act="max" style="height:${stepG}px;padding:0 12px;border-radius:9px;border:1px solid #4a3a26;background:rgba(230,188,82,.10);color:#e6bc52;font-family:'Nunito',sans-serif;font-size:11.5px;font-weight:900;cursor:pointer;flex:none">Max ${maxM}</button>
      <span style="font-size:10.5px;font-weight:700;color:#8f8069;line-height:1.35;flex:1;min-width:140px">Ergibt ${menge} × ${r.name} · ${zeitText(menge * r.dauer_s)} Schmiedezeit</span></div>
    <button id="smRunBtn" data-act="start" style="position:relative;overflow:hidden;flex:none;width:100%;margin-top:${knopfAbstand}px;padding:${knopfPad}px;${BIG};font-size:${knopfFont}px;font-weight:400;letter-spacing:1px;border-radius:11px;cursor:pointer;color:#2a1607;background:linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c);border:2px solid #7a3d10;box-shadow:0 3px 0 #7a3d10,0 6px 15px rgba(240,135,44,.4),inset 0 2px 0 rgba(255,255,255,.3)">
      <span id="smRunFort" style="position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ffb95c,#f0872c);opacity:.55;width:0"></span><span id="smRunLbl" style="position:relative">Schmieden · ${menge}×</span></button>
    <div id="smHinweis" style="${hinweisStil}"></div>`;

  const unterLeiste = `<div style="${unterLeisteStil}">
    <button data-utab="ofen" style="flex:1;padding:${unterPad};border:0;border-radius:999px;cursor:pointer;font-family:'Nunito',sans-serif;font-size:11.5px;font-weight:800;background:${unterTab === "ofen" ? "linear-gradient(180deg,#4a3a26,#33281a)" : "transparent"};color:${unterTab === "ofen" ? "#f0e7d6" : "#8f8069"}">Esse &amp; Amboss</button>
    <button data-utab="guss" style="flex:1;padding:${unterPad};border:0;border-radius:999px;cursor:pointer;font-family:'Nunito',sans-serif;font-size:11.5px;font-weight:800;background:${unterTab === "guss" ? "linear-gradient(180deg,#4a3a26,#33281a)" : "transparent"};color:${unterTab === "guss" ? "#f0e7d6" : "#8f8069"}">Waffen-Info</button></div>`;

  const hinweisBox = `<div style="margin-top:11px;padding:9px 10px;border-radius:9px;background:rgba(230,188,82,.06);border:1px solid #3a2c1e;font-size:10.5px;line-height:1.45;color:#a99a82">Barren werden nicht hier gemacht — sie kommen aus dem Schmelzofen.</div>`;

  const kopf = `<div class="ofhead">
    <div style="width:40px;height:40px;flex:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 34%,#55402c,#2a1d13);border:2px solid #12100c;border-radius:9px;box-shadow:inset 0 2px 3px rgba(255,200,140,.25)">
      <svg width="24" height="24" viewBox="-14 -10 28 22"><path d="M-12 6 L12 6 L9 10 L-9 10 Z" fill="#3f4245"/><path d="M-4 6 L4 6 L3 -3 L-3 -3 Z" fill="#6b7175"/><path d="M-13 -6 L11 -6 L8 -1 L-11 -1 Z" fill="#9aa0a6"/><path d="M-13 -6 L-1 -6 L-1 -1 L-11 -1 Z" fill="#c3c9ce"/></svg></div>
    <div style="flex:1;min-width:${handy ? 120 : 180}px"><h1 style="font-size:${handy ? 23 : 27}px">Schmiede</h1>${schmal ? "" : `<div style="font-size:11.5px;color:#b6a488;margin-top:3px">Espenhain · Esse anheizen, Barren ausschlagen</div>`}</div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end">
      <div style="display:flex;align-items:center;gap:6px;padding:6px 11px;background:rgba(34,31,30,.6);border:1px solid #3a332c;border-radius:999px;font-size:11.5px;font-weight:800;color:#d8cdb8"><svg width="13" height="13" viewBox="-8 -8 16 16"><path d="M-6 2 L-3 -5 L2 -6 L6 -1 L4 4 L-2 6 Z" fill="#2b2726"/><path d="M-3 -5 L2 -6 L3 -1 L-1 0 Z" fill="#454140"/><path d="M-1 -3 L1 -1" stroke="#f0872c" stroke-width="1.4" stroke-linecap="round" opacity=".8"/></svg><span id="smKohleChip">${kohle}</span> Holzkohle</div>
      <div style="display:flex;align-items:center;gap:6px;padding:6px 11px;background:rgba(240,135,44,.10);border:1px solid #5a3a1e;border-radius:999px;font-size:11.5px;font-weight:800;color:#f0872c">Schmieden ${skill}</div>
      <button class="ofmodal-x" data-act="zu">✕</button></div></div>`;

  const tabs = `<div class="oftabbar"><div class="oftab an">Esse</div><div class="oftab aus" data-act="lager">Lager <span class="z">Stapel</span></div></div>`;

  const listeSpalte = `<div style="${listeStil}">${breit ? `<div style="font-family:'Jersey 15',sans-serif;font-size:16px;color:#b6a488;text-transform:uppercase;letter-spacing:1.2px;padding:4px 6px 6px">Waffen</div>` : ""}<div style="${gruppeStil}">${liste}</div>${breit ? hinweisBox : ""}</div>`;

  const mitte = `<div style="${mitteStil}">
    ${kompakt ? unterLeiste : ""}
    <div style="${scrollStil}">${zeigeOfenTeil ? (winzig ? sceneMini : kette) + (breit ? bigHeat : "") : ""}</div>
    ${kompakteHitze ? compactHeat : ""}
    ${zeigeSteuerung ? mengeRun : ""}</div>`;

  const rechts = `<div style="${rechtsStil}">${zeigeGuss ? resultCard(stapelWerte) : ""}</div>`;

  schmiedeWin.innerHTML = kopf + tabs + `<div class="ofbody"><div style="${koerperStil}">${listeSpalte}${mitte}${rechts}</div></div>`;
  schmiedeUpdate();
}

function schmiedeProduziere(r) {
  const gdef = gegenstaende[r.ergebnis] ?? {}; const stap = gdef.stapelbar ?? false;
  if (!Inv.kannHinzufuegen(spieler.inventar, r.ergebnis, stap, BEUTEL_KAP, r.menge)) {
    log("🎒 Beutel voll – Schmieden gestoppt."); schmiede.lauf = null; schmiedeRender(); return false;
  }
  Inv.hinzufuegen(spieler.inventar, r.ergebnis, r.menge, stap);
  const e = erfahrungGeben(spieler, "schmieden", r.erfahrung);
  if (e.aufgestiegen) log(`⬆ Schmieden ist jetzt Stufe ${e.level_nachher}!`, "auf");
  meldeAuftrag("schmiede", r.ergebnis, r.menge);
  speichern(); zeichnePanel();
  return true;
}
function schmiedeStartLauf() {
  if (!schmiede || schmiede.lauf) return;
  const r = schRezept(); const menge = schMengeWert();
  if (spieler.skillLevel("schmieden") < r.bedingungen.schmieden) return;
  for (const [k, n] of Object.entries(r.zutaten)) if (Inv.menge(spieler.inventar, k) < n * menge) return;
  if (schmiede.temp < r.temp) return;
  for (const [k, n] of Object.entries(r.zutaten)) Inv.entfernen(spieler.inventar, k, n * menge);
  schmiede.lauf = { id: schmiede.sel, rest: r.dauer_s, dauer: r.dauer_s, gesamt: menge, fertig: 0 };
  speichern(); zeichnePanel(); schmiedeRender();
}
function schmiedeKohle() {
  if (!schmiede) return;
  const weg = Hitze.kohleEinwerfen(schmiede, Inv.menge(spieler.inventar, "kohle"), 3);
  if (weg > 0) { Inv.entfernen(spieler.inventar, "kohle", weg); speichern(); zeichnePanel(); }
}

function schmiedeTick() {
  if (!schmiede) return;
  Hitze.hitzeTick(schmiede, { ...ESSE_P, laeuft: !!schmiede.lauf, abkuehlTempo: 1 });
  if (schmiede.lauf) {
    const lr = rezepteDef.rezepte[schmiede.lauf.id];
    if (schmiede.temp >= lr.temp) {
      schmiede.lauf.rest -= Hitze.TAKT;
      if (schmiede.lauf.rest <= 0) {
        if (schmiedeProduziere(lr)) {
          schmiede.lauf.fertig++;
          if (schmiede.lauf.fertig >= schmiede.lauf.gesamt) { log(`🔨 ${schmiede.lauf.gesamt}× ${gegenstaende[lr.ergebnis]?.name} geschmiedet.`, "gut"); schmiede.lauf = null; schmiedeRender(); }
          else schmiede.lauf.rest = schmiede.lauf.dauer;
        }
      }
    }
  }
  schmiedeUpdate();
}
function schmiedeUpdate() {
  if (!schmiede) return;
  const r = schRezept();
  const temp = schmiede.temp, glut = schmiede.glut, lauf = schmiede.lauf;
  const [, mFarbe] = MATERIAL[r.metall] ?? MATERIAL.kupfer;
  const mundFarbe = temp > 1300 ? "#ffd88a" : temp > 950 ? "#ffb95c" : "#c2611f";
  const scheinFarbe = temp > 1300 ? "#ffb95c" : "#f0872c";
  gid("smMund")?.setAttribute("fill", mundFarbe);
  ["smStop0", "smStop1", "smStop2"].forEach((i) => gid(i)?.setAttribute("stop-color", scheinFarbe));
  gid("smFunken")?.setAttribute("opacity", glut > 30 ? 1 : 0.15);
  const wk = gid("smWerk"); if (wk) { wk.setAttribute("fill", lauf ? (temp > 1300 ? "#ffd88a" : "#f0872c") : mFarbe); wk.setAttribute("opacity", lauf ? 0.95 : 0.35); }

  const spanne = ESSE_P.tMax - ESSE_P.tMin, heiss = temp >= r.temp;
  const hv = gid("smHitzeVal"); if (hv) { hv.textContent = zahlDe(temp) + " °C"; hv.style.color = mundFarbe; }
  const hf = gid("smHitzeFill"); if (hf) hf.style.width = Math.max(0, Math.min(1, (temp - ESSE_P.tMin) / spanne)) * 100 + "%";
  const mk = gid("smMarker"); if (mk) { mk.style.left = `calc(${Math.max(0, Math.min(1, (r.temp - ESSE_P.tMin) / spanne)) * 100}% - 1.5px)`; mk.style.background = heiss ? "#68c258" : "#e0574a"; }
  const bd = gid("smBedarf"); if (bd) { bd.textContent = `benötigt ${zahlDe(r.temp)} °C`; bd.style.color = heiss ? "#68c258" : "#e0574a"; }
  const gf = gid("smGlutFill"); if (gf) gf.style.width = glut + "%";
  const ziel = Hitze.zielHitze(glut, ESSE_P.tMin, ESSE_P.tMax, ESSE_P.faktor);
  const gt = gid("smGlutTrend"); if (gt) { gt.textContent = `${Math.round(glut)} % · ${Hitze.trend(temp, ziel)}`; gt.style.color = glut > 55 ? "#f0872c" : glut > 18 ? "#e6bc52" : "#e0574a"; }
  const kohle = Inv.menge(spieler.inventar, "kohle");
  const kc = gid("smKohleChip"); if (kc) kc.textContent = kohle;
  const kb = gid("smKohleBtn"); if (kb) { const aus = kohle < 3; kb.style.opacity = aus ? ".55" : "1"; kb.style.cursor = aus ? "not-allowed" : "pointer"; }
  const kbc = gid("smcKohleBtn"); if (kbc) { const aus = kohle < 3; kbc.style.opacity = aus ? ".55" : "1"; kbc.style.cursor = aus ? "not-allowed" : "pointer"; }
  const cv = gid("smcVal"); if (cv) { cv.textContent = zahlDe(temp) + " °C"; cv.style.color = heiss ? "#68c258" : "#ffb95c"; }
  const cf = gid("smcFill"); if (cf) cf.style.width = Math.max(0, Math.min(1, (temp - ESSE_P.tMin) / spanne)) * 100 + "%";
  const cm = gid("smcMarker"); if (cm) { cm.style.left = `calc(${Math.max(0, Math.min(1, (r.temp - ESSE_P.tMin) / spanne)) * 100}% - 1.5px)`; cm.style.background = heiss ? "#68c258" : "#e0574a"; }
  const cb = gid("smcBedarf"); if (cb) { cb.textContent = `benötigt ${zahlDe(r.temp)} °C`; cb.style.color = heiss ? "#68c258" : "#e0574a"; }
  const cg = gid("smcGlut"); if (cg) { cg.textContent = `Glut ${Math.round(glut)} % · ${Hitze.trend(temp, ziel)}`; cg.style.color = glut > 55 ? "#f0872c" : glut > 18 ? "#e6bc52" : "#e0574a"; }

  for (const [id, x] of Object.entries(rezepteDef.rezepte)) {
    const m = gid("smmark-" + id); if (!m) continue;
    const h = temp >= x.temp; m.textContent = h ? "heiß" : "kalt"; m.style.color = h ? "#f0872c" : "#5f93b3";
  }

  const btn = gid("smRunBtn"), lbl = gid("smRunLbl"), fort = gid("smRunFort");
  if (!btn) return;
  const gesperrt = () => { btn.style.background = "linear-gradient(180deg,#4a4038,#332b25)"; btn.style.borderColor = "#1c1712"; btn.style.color = "#8a7d6c"; btn.style.boxShadow = "none"; btn.dataset.aus = "1"; };
  const bereit = () => { btn.style.background = "linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c)"; btn.style.borderColor = "#7a3d10"; btn.style.color = "#2a1607"; btn.style.boxShadow = "0 3px 0 #7a3d10,0 6px 15px rgba(240,135,44,.4),inset 0 2px 0 rgba(255,255,255,.3)"; btn.dataset.aus = ""; };
  if (lauf) {
    const lr = rezepteDef.rezepte[lauf.id];
    const restZeit = lauf.rest + (lauf.gesamt - lauf.fertig - 1) * lauf.dauer;
    lbl.textContent = temp >= lr.temp ? `Schmiedet · ${lauf.fertig + 1}/${lauf.gesamt} · noch ${zeitText(restZeit)}` : `Wartet auf Hitze · ${lauf.fertig + 1}/${lauf.gesamt}`;
    fort.style.width = (lauf.fertig + (1 - lauf.rest / lauf.dauer)) / lauf.gesamt * 100 + "%";
    btn.style.cursor = "progress"; btn.dataset.aus = "1"; bereit();
  } else {
    fort.style.width = "0%"; btn.style.cursor = "pointer";
    const menge = schMengeWert();
    const levelok = spieler.skillLevel("schmieden") >= r.bedingungen.schmieden;
    let zutok = true; for (const [k, n] of Object.entries(r.zutaten)) if (Inv.menge(spieler.inventar, k) < n * menge) zutok = false;
    if (!levelok) { lbl.textContent = "Stufe zu niedrig"; gesperrt(); }
    else if (!zutok) { lbl.textContent = "Zutaten fehlen"; gesperrt(); }
    else if (temp < r.temp) { lbl.textContent = "Esse zu kalt"; gesperrt(); }
    else { lbl.textContent = `Schmieden · ${menge}×`; bereit(); }
  }
}

schmiedeWin.addEventListener("click", (e) => {
  if (!schmiede) return;
  const rezel = e.target.closest("[data-rez]");
  if (rezel) { schmiede.sel = rezel.dataset.rez; schmiede.menge = null; schmiedeRender(); return; }
  const utab = e.target.closest("[data-utab]");
  if (utab) { schmiede.unterTab = utab.dataset.utab; schmiedeRender(); return; }
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (!act) return;
  if (act === "zu") schliesseSchmiede();
  else if (act === "minus") { schmiede.menge = Math.max(1, schMengeWert() - 1); schmiedeRender(); }
  else if (act === "plus") { schmiede.menge = Math.min(Math.max(1, schMaxMenge()), schMengeWert() + 1); schmiedeRender(); }
  else if (act === "max") { schmiede.menge = Math.max(1, schMaxMenge()); schmiedeRender(); }
  else if (act === "kohle") schmiedeKohle();
  else if (act === "start") { if (gid("smRunBtn")?.dataset.aus !== "1") schmiedeStartLauf(); }
  else if (act === "lager") { const h = gid("smHinweis"); if (h) h.textContent = "Das Lager kommt als eigener Schritt."; }
});
window.addEventListener("resize", () => {
  if (!schmiede) return;
  const vw = window.innerWidth, vh = window.innerHeight;
  const handy = vw < 720, tablet = vw >= 720 && vw < 1060, eng = handy || tablet;
  const kompakt = eng && vh < 980, schmal = eng && vh < 800, winzig = vh < 660;
  const sig = `${handy}|${tablet}|${kompakt}|${schmal}|${winzig}|${schmiede.unterTab ?? "ofen"}`;
  if (sig !== schmiede._sig) schmiedeRender();
});

// --- Aufträge der Halle (Tagesaufträge) ---
function heute() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function sichereAuftraege() {
  const t = heute();
  if (spieler.tagesauftraege.tag !== t) {
    spieler.tagesauftraege = { tag: t, liste: Auftraege.erzeugeAuftraege(t, auftragConfig) };
    speichern();
  }
}
function meldeAuftrag(typ, objekt, menge = 1) {
  const fertig = Auftraege.fortschrittMelden(spieler.tagesauftraege.liste, typ, objekt, menge);
  for (const a of fertig) log(`✅ Auftrag erfüllt: „${a.name}" – Belohnung abholen!`, "auf");
  if (fertig.length) speichern();
  zeichneAuftraege();
}
function holeBelohnung(i) {
  const a = spieler.tagesauftraege.liste[i];
  if (!a || !a.erledigt || a.abgeholt) return;
  a.abgeholt = true;
  spieler.silber += a.belohnung.silber;
  let txt = `🪙 +${a.belohnung.silber} Silber`;
  if (a.belohnung.skill && a.belohnung.xp) {
    const e = erfahrungGeben(spieler, a.belohnung.skill, a.belohnung.xp);
    txt += `, +${a.belohnung.xp} ${a.belohnung.skill}-XP`;
    if (e.aufgestiegen) txt += ` (Stufe ${e.level_nachher}!)`;
  }
  log(`Auftrag „${a.name}" abgeschlossen — ${txt}`, "auf");
  speichern(); zeichnePanel();
}
function zeichneAuftraege() {
  const el = document.getElementById("auftraege"); if (!el) return;
  const s = document.getElementById("silber"); if (s) s.textContent = `🪙 ${spieler.silber}`;
  el.innerHTML = (spieler.tagesauftraege.liste ?? []).map((a, i) => {
    const prozent = Math.round(Math.min(1, a.fortschritt / a.ziel) * 100);
    const rechts = a.abgeholt
      ? `<span class="fertig">✓ abgeholt</span>`
      : a.erledigt
        ? `<button class="mini" data-auftrag="${i}">Abholen 🪙${a.belohnung.silber}</button>`
        : `<span class="fort">${a.fortschritt}/${a.ziel}</span>`;
    return `<div class="auftrag"><div class="azeile"><span class="aname">${a.name}</span>${rechts}</div>
      <div class="bar gold"><i style="width:${prozent}%"></i></div></div>`;
  }).join("");
  // Roter Punkt am Aufträge-Tab, wenn etwas abzuholen ist.
  const abholbar = (spieler.tagesauftraege.liste ?? []).some((a) => a.erledigt && !a.abgeholt);
  const at = document.querySelector('.tab[data-tab="auftraege"]');
  if (at) at.classList.toggle("neu", abholbar);
}
document.getElementById("auftraege").addEventListener("click", (e) => {
  const b = e.target.closest("[data-auftrag]");
  if (b) holeBelohnung(+b.dataset.auftrag);
});

// --- Abbau ---
function starteAbbau(knoten) {
  const def = ressourcen.knoten[knoten.typ];
  if (!def) return;
  if (spieler.skillLevel(def.skill) < def.skill_ab) {
    log(`${def.name}: braucht ${def.skill} ${def.skill_ab}.`);
    return;
  }
  if (!knotenVerfuegbar(knoten)) { log(`${def.name} ist erschöpft – kommt bald wieder.`); return; }
  abbau = { knoten, def, start: performance.now(), dauer: def.dauer_ms };
}
function schliesseAbbauAb() {
  const { def, knoten } = abbau;
  const gdef = gegenstaende[def.ertrag] ?? {};
  const stap = gdef.stapelbar ?? true;
  if (!Inv.kannHinzufuegen(spieler.inventar, def.ertrag, stap, BEUTEL_KAP, def.menge)) {
    log("🎒 Dein Beutel ist voll – lade erst ab, bevor du weiter sammelst.");
    abbau = null;                        // Abbau stoppen, Knoten nicht verbrauchen
    return;
  }
  Inv.hinzufuegen(spieler.inventar, def.ertrag, def.menge, stap);
  const e = erfahrungGeben(spieler, def.skill, def.erfahrung);
  log(`+${def.menge} ${gdef.name ?? def.ertrag}, +${def.erfahrung} ${def.skill}-XP`, "gut");
  if (e.aufgestiegen) log(`⬆ ${def.skill} ist jetzt Stufe ${e.level_nachher}!`, "auf");
  meldeAuftrag("sammle", def.ertrag, def.menge);

  const z = knotenZustand(knoten);
  z.rest -= 1;
  if (z.rest <= 0) {                         // erschöpft -> Respawn planen, Abbau stoppen
    const d = respawnMs(def);
    z.rest = 0; z.ab = Date.now() + d; z.dauer = d;
    abbau = null;
    log(`${def.name} ist abgebaut – kommt in ~${Math.round(d / 1000)}s wieder.`);
  } else {
    abbau = { ...abbau, start: performance.now() }; // automatisch weiter abbauen
  }
  speichern();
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
      const b = Kampf.beuteVergeben(spieler, kampf.gegner, gegenstaende, Math.random, BEUTEL_KAP);
      log(`🏆 ${kampf.gegner.name} besiegt! +${kampf.gegner.erfahrung} Kampf-XP`, "gut");
      for (const t of b.beute) log(`  Beute: +${t.menge} ${gegenstaende[t.id]?.name ?? t.id}`, "gut");
      if (b.voll) log("🎒 Beutel voll – etwas Beute ging verloren.");
      if (b.skill_ereignis.aufgestiegen) log(`⬆ Kampf ist jetzt Stufe ${b.skill_ereignis.level_nachher}!`, "auf");
      if (kampf.gegnerFeld) meldeAuftrag("besiege", kampf.gegnerFeld.typ, 1);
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
    if (p.objekt.typ === "schmiede") oeffneSchmiede();
    else if (p.objekt.typ === "schmelzofen") oeffneSchmelzofen();
    else if (p.objekt.typ === "brunnen") log("💧 Der Dorfbrunnen. Frisches Wasser aus den Bergen.");
    else if (p.objekt.typ === "markt") log("🧺 Ein Marktstand. Handel kommt später.");
    else log("🏠 Ein Haus von Espenhain.");
  }
}

// ===== TAG-NACHT-ZYKLUS =====
const TAG_MS = 300000;   // Länge eines Spieltags in ms (5 Minuten)
// Stützpunkte: [phase 0..1, [r,g,b,a]] – dazwischen wird weich interpoliert.
const HIMMEL = [
  [0.00, [10, 20, 44, 0.52]],   // Mitternacht
  [0.20, [30, 40, 72, 0.34]],   // vor Sonnenaufgang
  [0.25, [255, 170, 110, 0.16]],// Sonnenaufgang (warm)
  [0.33, [0, 0, 0, 0]],         // Morgen -> Tag
  [0.66, [0, 0, 0, 0]],         // Tag
  [0.74, [255, 140, 70, 0.18]], // Sonnenuntergang (warm)
  [0.82, [42, 44, 88, 0.34]],   // Abenddämmerung
  [1.00, [10, 20, 44, 0.52]],   // wieder Mitternacht
];
const subEl = document.querySelector(".titel .sub");
let letztePhase = "";

function tagPhase() { return (Date.now() % TAG_MS) / TAG_MS; }
function himmelFarbe(p) {
  for (let i = 0; i < HIMMEL.length - 1; i++) {
    const [p0, c0] = HIMMEL[i], [p1, c1] = HIMMEL[i + 1];
    if (p >= p0 && p <= p1) {
      const t = (p - p0) / (p1 - p0 || 1);
      return c0.map((v, k) => v + (c1[k] - v) * t);
    }
  }
  return [0, 0, 0, 0];
}
function phaseName(p) {
  if (p < 0.22 || p >= 0.86) return "Nacht 🌙";
  if (p < 0.30) return "Morgen 🌅";
  if (p < 0.70) return "Tag ☀️";
  if (p < 0.80) return "Abend 🌇";
  return "Dämmerung 🌆";
}

// Himmel-Tönung (Bildschirmraum) + warme Gebäudelichter (Weltraum).
function zeichneTagNacht() {
  const p = tagPhase();
  const [r, g, b, a] = himmelFarbe(p);
  if (a > 0.01) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a})`;
    ctx.fillRect(0, 0, cv.width / dpr, cv.height / dpr);
  }
  const glut = Math.max(0, Math.cos(p * Math.PI * 2)); // 1 = tiefe Nacht, 0 = Mittag
  if (glut > 0.12) {
    ctx.setTransform(kam.scale * dpr, 0, 0, kam.scale * dpr, kam.ox * dpr, kam.oy * dpr);
    ctx.save(); ctx.globalAlpha = Math.min(1, glut * 1.25);
    for (const o of karte.objekte ?? []) {
      const q = iso(o.x, o.y);
      G.lichtschein(ctx, q.x, q.y, o.typ, glut > 0.6);
    }
    ctx.restore();
  }
  const name = phaseName(p);
  if (subEl && name !== letztePhase) { subEl.textContent = "Skaldenfeld · " + name; letztePhase = name; }
}

// ===== ZEICHNEN =====
function zeichneBoden() {
  for (let y = 0; y < karte.hoehe; y++) {
    for (let x = 0; x < karte.breite; x++) {
      const p = iso(x, y);
      G.bodenKachel(ctx, karte.terrain[y][x], p.x, p.y, x, y);
    }
  }
}

function emoji(z, cx, cy, groesse, lift = 0) {
  ctx.font = `${groesse}px serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillText(z, cx, cy - lift);
}
function stumpf(cx, cy) {
  ctx.save(); ctx.globalAlpha = .32; ctx.fillStyle = "#0d1009";
  ctx.beginPath(); ctx.ellipse(cx, cy + 3, 8, 4, 0, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = "#5a3c22"; ctx.beginPath(); ctx.ellipse(cx, cy, 6, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#8a6a3a"; ctx.beginPath(); ctx.ellipse(cx, cy - 2, 6, 3, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#5a3c22"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy - 2, 2.3, 0, 7); ctx.stroke();
}
// Interaktions-"Blase": aufweitende, verblassende Bake (wie im Design) + ruhiger Basisring.
function blase(cx, cy, rx = 18, ry = 9, farbe = "#e6bc52") {
  const T = 1700;
  const t = ((Date.now() / T) + (cx + cy) * 0.0006) % 1;   // Versatz je Ort -> nicht alle synchron
  ctx.save();
  // ruhiger Basisring + leichter Bodenschein
  ctx.globalAlpha = 0.12; ctx.fillStyle = farbe;
  ctx.beginPath(); ctx.ellipse(cx, cy + 2, rx, ry, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = 0.3; ctx.strokeStyle = farbe; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(cx, cy + 2, rx, ry, 0, 0, 7); ctx.stroke();
  // expandierende Bake
  const s = 1 + t * 0.7;
  ctx.globalAlpha = (1 - t) * 0.55; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(cx, cy + 2, rx * s, ry * s, 0, 0, 7); ctx.stroke();
  ctx.restore();
}
function ring(cx, cy, r, anteil, farbe) {
  ctx.save(); ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,.5)";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = farbe;
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + anteil * Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function zeichneObjekt(o, jetzt) {
  const p = iso(o.x, o.y);
  if (o.typ === "haus") G.haus(ctx, p.x, p.y);
  else if (o.typ === "schmiede") G.schmiede(ctx, p.x, p.y, jetzt);
  else if (o.typ === "schmelzofen") G.schmelzofen(ctx, p.x, p.y, jetzt);
  else if (o.typ === "markt") G.markt(ctx, p.x, p.y);
  else if (o.typ === "brunnen") G.brunnen(ctx, p.x, p.y);
}

function zeichneFigur() {
  const p = iso(figur.fx, figur.fy);
  G.held(ctx, p.x, p.y);
}

// Alle stehenden Objekte tiefensortiert zeichnen (hinten zuerst).
function zeichneWelt(jetzt) {
  const ents = [];
  for (let y = 0; y < karte.hoehe; y++) {
    for (let x = 0; x < karte.breite; x++) {
      const t = karte.terrain[y][x];
      if (knotenAuf(x, y) || objektAuf(x, y)) continue; // Boden bleibt, Objekt zeichnet extra
      if (t === 1) ents.push({ d: x + y, f: () => { const p = iso(x, y); G.baumPinie(ctx, p.x, p.y); } });
      if (t === 2) ents.push({ d: x + y, f: () => { const p = iso(x, y); G.felsBrocken(ctx, p.x, p.y); } });
    }
  }
  for (const k of karte.knoten) {
    ents.push({ d: k.x + k.y, f: () => {
      const p = iso(k.x, k.y);
      const z = knotenZustand(k);
      if (z.ab) {                                   // erschöpft: Erz weg, Ader kehrt nach Ablauf von selbst zurück
        if (k.typ === "espe") stumpf(p.x, p.y);
        else G.erzAder(ctx, p.x, p.y, k.typ, false); // Fels bleibt, Erz weg
      } else {
        blase(p.x, p.y);                            // anklickbar
        if (k.typ === "espe") G.baumLaub(ctx, p.x, p.y); else G.erzAder(ctx, p.x, p.y, k.typ);
        if (abbau && abbau.knoten === k) {
          const anteil = Math.min(1, (jetzt - abbau.start) / abbau.dauer);
          ring(p.x, p.y - 22, 14, anteil, "#68c258");
        }
      }
    } });
  }
  for (const o of karte.objekte ?? []) ents.push({ d: o.x + o.y, f: () => zeichneObjekt(o, jetzt) });
  for (const g of karte.gegner ?? []) {
    if (kampf && kampf.gegnerFeld === g) continue;
    const mdef = monsterDef.monster[g.typ];
    ents.push({ d: g.x + g.y, f: () => {
      const p = iso(g.x, g.y);
      if (typeof G[g.typ] === "function") G[g.typ](ctx, p.x, p.y);   // gezeichneter Gegner (z. B. frostkriecher)
      else emoji(mdef?.icon ?? "❓", p.x, p.y + 2, 26, 10);
    } });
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

  const zahl = document.getElementById("beutelzahl");
  if (zahl) zahl.textContent = `${spieler.inventar.length}/${BEUTEL_KAP}`;
  const slots = spieler.inventar.slice(0, BEUTEL_KAP);
  while (slots.length < BEUTEL_KAP) slots.push(null);
  document.getElementById("inventar").innerHTML = slots.map((e) => {
    if (!e) return `<div class="slot leer"></div>`;
    const d = gegenstaende[e.id] ?? {};
    const waffe = d.art === "waffe";
    const angelegt = spieler.ausruestung.waffe === e.id;
    const titel = waffe ? `${d.name} – tippen zum ${angelegt ? "Ablegen" : "Ausrüsten"}` : (d.name ?? e.id);
    const ikon = itemSvg(e.id, 26) ?? d.icon ?? "❔";
    return `<div class="slot ${waffe ? "waffe" : ""} ${angelegt ? "angelegt" : ""}" title="${titel}" data-id="${e.id}">${ikon}<span class="mng">${e.menge > 1 ? e.menge : ""}</span>${angelegt ? '<span class="an">✓</span>' : ""}</div>`;
  }).join("");

  document.getElementById("log").innerHTML =
    logZeilen.map((z) => `<div class="${z.klasse}">${z.text}</div>`).join("");

  zeichneAuftraege();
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
  ctx.setTransform(kam.scale * dpr, 0, 0, kam.scale * dpr, kam.ox * dpr, kam.oy * dpr);
  zeichneBoden();
  zeichneWelt(jetzt);
  zeichneTagNacht();
  // Kampf-Overlay im Bildschirmraum (nur Pixeldichte)
  if (kampf) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); zeichneKampf(jetzt); }
  requestAnimationFrame(schleife);
}

// --- Test-/Einstellungsmenü (nur für den Testbenutzer) ---
let istTest = false;
try { const p = JSON.parse(localStorage.getItem("skaldenfeld-profil") || "null"); istTest = !!(p && p.test); } catch { }
if (istTest) BEUTEL_KAP = 999;

const testKnopf = document.createElement("button");
testKnopf.textContent = "🔧 Test";
testKnopf.style.cssText = "position:fixed;z-index:30;top:calc(10px + var(--sat));left:50%;transform:translateX(-50%);padding:7px 12px;border-radius:10px;border:2px solid #7a3d10;background:linear-gradient(180deg,#4a3a26,#33281a);color:#efc04a;font-family:'Nunito',sans-serif;font-weight:800;font-size:12px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.5)";
testKnopf.hidden = !istTest;
document.body.appendChild(testKnopf);

const testModal = document.createElement("div");
testModal.className = "modal"; testModal.hidden = true;
document.body.appendChild(testModal);
function zeichneTestmenu() {
  const skillsOpt = skillsDef.skills.map((s) => `<option value="${s.id}">${s.name}</option>`).join("");
  testModal.innerHTML = `<div style="width:100%;max-width:420px;max-height:92dvh;overflow:auto;background:linear-gradient(180deg,#3a2a1e,#2a1e16 12%,#1c1410);border:3px solid #0e0a07;border-radius:14px;box-shadow:0 18px 44px rgba(0,0,0,.65);padding:16px 18px">
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px"><span style="font-family:'Jersey 15',sans-serif;font-size:22px;color:#efc04a">🔧 Testmenü</span><button data-t="zu" style="margin-left:auto;width:30px;height:30px;border:2px solid #1a0e08;border-radius:8px;background:#2a1d13;color:#a99a82;cursor:pointer">✕</button></div>
    <div style="font-size:11px;color:#a99a82;margin-bottom:12px">Nur für den Testbenutzer. Beutel-Kapazität ist hier auf 999 gesetzt.</div>

    <div style="font-size:10px;font-weight:900;letter-spacing:1px;color:#b6a488;text-transform:uppercase;margin-bottom:6px">Fähigkeiten</div>
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:14px"><input id="t-lvl" type="number" min="1" max="99" value="50" style="width:70px;padding:7px;border-radius:8px;border:2px solid #14100b;background:#241d18;color:#f2e6cf;font-weight:800"><button data-t="skills" style="flex:1;padding:8px;border-radius:8px;border:none;background:var(--ember);color:#2a1607;font-weight:800;cursor:pointer">Alle Skills auf Level setzen</button></div>

    <div style="font-size:10px;font-weight:900;letter-spacing:1px;color:#b6a488;text-transform:uppercase;margin-bottom:6px">Gegenstände geben</div>
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
      <select id="t-item" style="flex:1;padding:7px;border-radius:8px;border:2px solid #14100b;background:#241d18;color:#f2e6cf;font-weight:700">
        <option value="holz">Espenholz</option><option value="kohle">Holzkohle</option>
        <option value="kupfererz">Kupfererz</option><option value="zinnerz">Zinnerz</option><option value="eisenerz">Eisenerz</option>
        <option value="nachtsplitter">Nachtsplitter</option><option value="sternensplitter">Sternensplitter</option>
        <option value="kupferbarren">Kupferbarren</option><option value="bronzebarren">Bronzebarren</option><option value="eisenbarren">Eisenbarren</option>
        <option value="stahlbarren">Stahlbarren</option><option value="froststahlbarren">Froststahlbarren</option><option value="glutstahlbarren">Glutstahlbarren</option>
        <option value="nachterzbarren">Nachterzbarren</option><option value="sternerzbarren">Sternerzbarren</option>
      </select>
      <input id="t-anz" type="number" min="1" value="50" style="width:70px;padding:7px;border-radius:8px;border:2px solid #14100b;background:#241d18;color:#f2e6cf;font-weight:800">
      <button data-t="give" style="padding:8px 12px;border-radius:8px;border:none;background:var(--ember);color:#2a1607;font-weight:800;cursor:pointer">Geben</button>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
      <button data-t="alleErze" style="flex:1;min-width:120px;padding:8px;border-radius:8px;border:1px solid #4a3a26;background:rgba(230,188,82,.1);color:#e6bc52;font-weight:800;cursor:pointer">+50 je Erz &amp; Barren</button>
      <button data-t="kohle" style="flex:1;min-width:120px;padding:8px;border-radius:8px;border:1px solid #4a3a26;background:rgba(230,188,82,.1);color:#e6bc52;font-weight:800;cursor:pointer">+200 Holzkohle</button>
    </div>

    <div style="font-size:10px;font-weight:900;letter-spacing:1px;color:#b6a488;text-transform:uppercase;margin-bottom:6px">Silber</div>
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:14px"><input id="t-silber" type="number" value="10000" style="flex:1;padding:7px;border-radius:8px;border:2px solid #14100b;background:#241d18;color:#f2e6cf;font-weight:800"><button data-t="silber" style="padding:8px 12px;border-radius:8px;border:none;background:var(--ember);color:#2a1607;font-weight:800;cursor:pointer">Setzen</button></div>

    <button data-t="reset" style="width:100%;padding:9px;border-radius:8px;border:1px solid #6a2c24;background:rgba(224,87,74,.12);color:#e0574a;font-weight:800;cursor:pointer">Spielstand löschen &amp; neu laden</button>
  </div>`;
}
testKnopf.addEventListener("click", () => { testModal.hidden = false; zeichneTestmenu(); });
testModal.addEventListener("click", (e) => {
  if (e.target === testModal) { testModal.hidden = true; return; }
  const t = e.target.closest("[data-t]")?.dataset.t;
  if (!t) return;
  if (t === "zu") { testModal.hidden = true; return; }
  if (t === "skills") {
    const lvl = Math.max(1, Math.min(99, +document.getElementById("t-lvl").value || 1));
    for (const s of skillsDef.skills) spieler.skills[s.id] = { erfahrung: gesamtErfahrungFuerLevel(lvl) };
    log(`🔧 Alle Fähigkeiten auf Stufe ${lvl} gesetzt.`, "auf");
  } else if (t === "give") {
    const id = document.getElementById("t-item").value, n = Math.max(1, +document.getElementById("t-anz").value || 1);
    Inv.hinzufuegen(spieler.inventar, id, n, gegenstaende[id]?.stapelbar ?? false);
    log(`🔧 +${n} ${gegenstaende[id]?.name ?? id}`, "auf");
  } else if (t === "alleErze") {
    for (const id of ["kupfererz", "zinnerz", "eisenerz", "nachtsplitter", "sternensplitter", "kupferbarren", "bronzebarren", "eisenbarren", "stahlbarren", "froststahlbarren", "glutstahlbarren", "nachterzbarren", "sternerzbarren", "holz"])
      Inv.hinzufuegen(spieler.inventar, id, 50, gegenstaende[id]?.stapelbar ?? false);
    log("🔧 +50 je Erz, Barren und Holz.", "auf");
  } else if (t === "kohle") {
    Inv.hinzufuegen(spieler.inventar, "kohle", 200, true); log("🔧 +200 Holzkohle.", "auf");
  } else if (t === "silber") {
    spieler.silber = Math.max(0, +document.getElementById("t-silber").value || 0); log(`🔧 Silber = ${spieler.silber}.`, "auf");
  } else if (t === "reset") {
    if (confirm("Spielstand wirklich löschen?")) { localStorage.removeItem(SPEICHER); location.reload(); }
    return;
  }
  speichern(); zeichnePanel();
});
window.addEventListener("skaldenfeld:eingeloggt", (e) => {
  istTest = !!e.detail?.test;
  if (istTest) BEUTEL_KAP = 999;
  testKnopf.hidden = !istTest;
  zeichnePanel();
});

document.getElementById("ortsname").textContent = karte.name;
if (!gespeichert) Inv.hinzufuegen(spieler.inventar, "kohle", 30, true);   // Startvorrat Holzkohle
sichereAuftraege();
log("Willkommen in Espenhain. Deine Saga beginnt.", "auf");
zeichnePanel();
requestAnimationFrame(schleife);
