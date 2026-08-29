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
import * as Schmiede from "../logik/schmieden.js";
import * as Auftraege from "../logik/auftraege.js";
import * as Hitze from "../logik/hitze.js";
import { folgeKamera } from "../logik/kamera.js";
import * as G from "./grafik.js";

const SPEICHER = "skaldenfeld-spielstand";
const TEMPO_KACHELN = 3.0;             // Bewegungstempo in Kacheln pro Sekunde
const BEUTEL_KAP = 24;                 // Beutel-Plätze (Rohstoffe stapeln nicht)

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

// --- Schmiede-Fenster ---
const schmiedeEl = document.getElementById("schmiede");
let aktivesRezept = Object.keys(rezepteDef.rezepte)[0];

function oeffneSchmiede() {
  schmiedeEl.hidden = false;
  zeichneSchmiede();
}
function schliesseSchmiede() { schmiedeEl.hidden = true; }
document.getElementById("schmiedeZu").addEventListener("click", schliesseSchmiede);

function zeichneSchmiede() {
  const rez = rezepteDef.rezepte;
  // Rezeptliste
  document.getElementById("rezeptListe").innerHTML = Object.entries(rez).map(([id, r]) => {
    const erg = gegenstaende[r.ergebnis] ?? {};
    const reqLv = r.bedingungen?.schmieden ?? 1;
    const gesperrt = spieler.skillLevel("schmieden") < reqLv;
    return `<div class="rez ${id === aktivesRezept ? "aktiv" : ""} ${gesperrt ? "gesperrt" : ""}" data-rez="${id}">
      <div class="ric">${itemSvg(r.ergebnis, 24) ?? erg.icon ?? "❔"}</div>
      <div><div class="nm">${r.name}</div><div class="lv">Schmieden Lv. ${reqLv}</div></div></div>`;
  }).join("");

  const r = rez[aktivesRezept];
  const erg = gegenstaende[r.ergebnis] ?? {};
  const rc = SELTENHEIT[erg.seltenheit] ?? SELTENHEIT.gewoehnlich;

  // Zutaten
  document.getElementById("zutatenReihe").innerHTML = Object.entries(r.zutaten ?? {}).map(([id, n]) => {
    const d = gegenstaende[id] ?? {};
    const hat = Inv.menge(spieler.inventar, id);
    const ok = hat >= n;
    return `<div class="zutat"><div class="box">${itemSvg(id, 26) ?? d.icon ?? "❔"}
      <span class="mark ${ok ? "ok" : "no"}">${ok ? "✓" : "✕"}</span></div>
      <div class="txt">${d.name ?? id}<br><span class="req">${hat}/${n}</span></div></div>`;
  }).join("");

  // Ergebnis-Karte
  const attackZeile = erg.attribute?.angriff
    ? `<div class="erg-stat"><div><div class="lbl">Angriff</div><div class="val">+${erg.attribute.angriff}</div></div></div>` : "";
  document.getElementById("ergebnisKarte").innerHTML = `
    <div class="erg-kopf">
      <div class="erg-ic" style="border-color:${rc}">${itemSvg(r.ergebnis, 40) ?? erg.icon ?? "❔"}</div>
      <div><div class="erg-nm" style="color:${rc}">${erg.name ?? r.ergebnis}${(r.menge ?? 1) > 1 ? " ×" + r.menge : ""}</div>
      <div class="erg-typ">${erg.art ?? ""} · ${erg.seltenheit ?? ""}</div></div>
    </div>
    ${attackZeile}
    ${erg.flavour ? `<div class="erg-flavor">„${erg.flavour}"</div>` : ""}`;

  // Knopf + Notiz
  const check = Schmiede.pruefen(spieler, r, gegenstaende);
  const btn = document.getElementById("schmiedeBtn");
  const notiz = document.getElementById("schmiedeNotiz");
  btn.disabled = !check.ok;
  btn.style.opacity = check.ok ? "1" : ".5";
  if (check.ok) notiz.textContent = `Gibt +${r.erfahrung ?? 0} Schmieden-XP`, notiz.className = "notiz";
  else if (check.grund === "level") notiz.textContent = `Braucht Schmieden Lv. ${check.benoetigt}`, notiz.className = "notiz no";
  else notiz.textContent = `Zutat fehlt: ${gegenstaende[check.zutat]?.name ?? check.zutat} (${check.vorhanden}/${check.benoetigt})`, notiz.className = "notiz no";
}

document.getElementById("rezeptListe").addEventListener("click", (e) => {
  const el = e.target.closest(".rez");
  if (el) { aktivesRezept = el.dataset.rez; zeichneSchmiede(); }
});
document.getElementById("schmiedeBtn").addEventListener("click", () => {
  const r = rezepteDef.rezepte[aktivesRezept];
  const res = Schmiede.herstellen(spieler, r, gegenstaende);
  if (!res.ok) { zeichneSchmiede(); return; }
  const erg = gegenstaende[r.ergebnis] ?? {};
  log(`🔨 ${res.menge}× ${erg.name ?? r.ergebnis} geschmiedet (+${r.erfahrung ?? 0} Schmieden-XP)`, "gut");
  if (res.skill_ereignis.aufgestiegen) log(`⬆ Schmieden ist jetzt Stufe ${res.skill_ereignis.level_nachher}!`, "auf");
  meldeAuftrag("schmiede", r.ergebnis, res.menge);
  speichern();
  zeichneSchmiede();
  zeichnePanel();
});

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

// --- Schmelzofen (Echtzeit-Hitze) ---
const ofenEl = document.getElementById("schmelzofen");
const ofenCanvas = document.getElementById("ofenCanvas");
const ofenCtx = ofenCanvas.getContext("2d");
const OFEN_P = { tMin: 700, tMax: 2200, faktor: 15 };
let ofen = null;

function oeffneSchmelzofen() {
  ofen = { temp: 940, glut: 18, sel: Object.keys(schmelzDef.rezepte)[0], menge: null, lauf: null, timer: null };
  ofenEl.hidden = false;
  ofenStatik();
  ofen.timer = setInterval(ofenTick, 120);
}
function schliesseSchmelzofen() {
  if (ofen?.timer) clearInterval(ofen.timer);
  ofen = null; ofenEl.hidden = true;
}
document.getElementById("ofenZu").addEventListener("click", schliesseSchmelzofen);

const ofenRezept = () => schmelzDef.rezepte[ofen.sel];
function ofenMaxMenge() {
  const r = ofenRezept(); let m = 99;
  for (const [k, n] of Object.entries(r.zutaten)) m = Math.min(m, Math.floor(Inv.menge(spieler.inventar, k) / n));
  return Math.max(0, m);
}
function ofenMengeWert() { const max = Math.max(1, ofenMaxMenge()); return Math.max(1, Math.min(ofen.menge ?? max, max)); }

function ofenStatik() {
  const R = schmelzDef.rezepte;
  document.getElementById("ofenListe").innerHTML = Object.entries(R).map(([id, r]) => {
    const erg = gegenstaende[r.ergebnis] ?? {};
    const gesperrt = spieler.skillLevel("schmelzen") < (r.bedingungen?.schmelzen ?? 1);
    return `<div class="rez ${id === ofen.sel ? "aktiv" : ""} ${gesperrt ? "gesperrt" : ""}" data-rez="${id}">
      <div class="ric">${barrenSvg(r.metall, 24)}</div>
      <div><div class="nm">${r.name}</div><div class="lv">Stufe ${r.bedingungen?.schmelzen ?? 1} · ${r.temp} °C</div></div></div>`;
  }).join("");

  const r = ofenRezept(); const erg = gegenstaende[r.ergebnis] ?? {};
  const rc = SELTENHEIT[erg.seltenheit] ?? SELTENHEIT.gewoehnlich;
  const menge = ofenMengeWert();
  const zut = Object.entries(r.zutaten).map(([k, n]) => {
    const d = gegenstaende[k] ?? {}; const hat = Inv.menge(spieler.inventar, k); const ok = hat >= n * menge;
    return `<div class="zutat"><div class="box">${itemSvg(k, 26) ?? d.icon ?? "❔"}<span class="mark ${ok ? "ok" : "no"}">${ok ? "✓" : "✕"}</span></div>
      <div class="txt">${d.name ?? k}<br><span class="req">${hat}/${n * menge}</span></div></div>`;
  }).join("");
  document.getElementById("ofenErgebnis").innerHTML = `
    <div class="erg-kopf"><div class="erg-ic" style="border-color:${rc}">${barrenSvg(r.metall, 40)}</div>
      <div><div class="erg-nm" style="color:${rc}">${erg.name}</div><div class="erg-typ">Barren · ${erg.seltenheit ?? ""}</div></div></div>
    <div class="zutaten">${zut}</div>`;
  document.getElementById("ofenMenge").textContent = menge;
  document.getElementById("ofenGesamt").textContent = `Ergibt ${menge} × ${erg.name} · ${menge * r.dauer_s} s · +${menge * r.erfahrung} EP`;
}

function ofenProduziere(r) {
  const gdef = gegenstaende[r.ergebnis] ?? {}; const stap = gdef.stapelbar ?? true;
  if (!Inv.kannHinzufuegen(spieler.inventar, r.ergebnis, stap, BEUTEL_KAP, r.menge)) {
    log("🎒 Beutel voll – Schmelzen gestoppt."); ofen.lauf = null; ofenStatik(); return false;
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
  if (spieler.skillLevel("schmelzen") < (r.bedingungen?.schmelzen ?? 1)) return;
  for (const [k, n] of Object.entries(r.zutaten)) if (Inv.menge(spieler.inventar, k) < n * menge) return;
  if (ofen.temp < r.temp) return;
  for (const [k, n] of Object.entries(r.zutaten)) Inv.entfernen(spieler.inventar, k, n * menge);
  ofen.lauf = { id: ofen.sel, rest: r.dauer_s, dauer: r.dauer_s, gesamt: menge, fertig: 0 };
  speichern(); zeichnePanel(); ofenStatik();
}
function ofenKohle() {
  if (!ofen) return;
  const kohle = Inv.menge(spieler.inventar, "kohle");
  const weg = Hitze.kohleEinwerfen(ofen, kohle, 3);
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
          if (ofen.lauf.fertig >= ofen.lauf.gesamt) { log(`✅ ${ofen.lauf.gesamt}× ${gegenstaende[lr.ergebnis]?.name} gegossen.`, "gut"); ofen.lauf = null; ofenStatik(); }
          else ofen.lauf.rest = ofen.lauf.dauer;
        }
      }
    }
  }
  ofenRenderDyn();
}
function ofenRenderDyn() {
  const r = ofenRezept();
  ofenCtx.clearRect(0, 0, 180, 150);
  G.zeichneSchachtofen(ofenCtx, 90, 112, 1.05, { glut: ofen.glut, temp: ofen.temp, lauf: !!ofen.lauf, jetzt: Date.now() });
  const spanne = 2200 - 700;
  document.getElementById("ofenHitze").style.width = Math.max(0, Math.min(1, (ofen.temp - 700) / spanne)) * 100 + "%";
  const heiss = ofen.temp >= r.temp;
  const mk = document.getElementById("ofenMarker");
  mk.style.left = `calc(${Math.max(0, Math.min(1, (r.temp - 700) / spanne)) * 100}% - 1.5px)`;
  mk.style.background = heiss ? "#68c258" : "#e0574a";
  const bd = document.getElementById("ofenBedarf"); bd.textContent = `benötigt ${r.temp} °C`; bd.style.color = heiss ? "#68c258" : "#e0574a";
  document.getElementById("ofenGlut").style.width = ofen.glut + "%";
  const ziel = Hitze.zielHitze(ofen.glut, OFEN_P.tMin, OFEN_P.tMax, OFEN_P.faktor);
  document.getElementById("ofenGtext").textContent = `${Math.round(ofen.glut)} % · ${Hitze.trend(ofen.temp, ziel)}`;
  const kohle = Inv.menge(spieler.inventar, "kohle");
  document.getElementById("ofenKohle").textContent = `⚫ ${kohle}`;
  document.getElementById("ofenKohleBtn").disabled = kohle < 3;

  const btn = document.getElementById("ofenStart"), lbl = document.getElementById("ofenStartLbl"), fort = document.getElementById("ofenFort");
  if (ofen.lauf) {
    const lr = schmelzDef.rezepte[ofen.lauf.id];
    const restZeit = ofen.lauf.rest + (ofen.lauf.gesamt - ofen.lauf.fertig - 1) * ofen.lauf.dauer;
    lbl.textContent = ofen.temp >= lr.temp ? `Schmilzt · ${ofen.lauf.fertig + 1}/${ofen.lauf.gesamt} · noch ${Math.ceil(restZeit)} s` : `Wartet auf Hitze · ${ofen.lauf.fertig + 1}/${ofen.lauf.gesamt}`;
    fort.style.width = (ofen.lauf.fertig + (1 - ofen.lauf.rest / ofen.lauf.dauer)) / ofen.lauf.gesamt * 100 + "%";
    btn.disabled = true;
  } else {
    fort.style.width = "0%";
    const menge = ofenMengeWert();
    const levelok = spieler.skillLevel("schmelzen") >= (r.bedingungen?.schmelzen ?? 1);
    let zutok = true; for (const [k, n] of Object.entries(r.zutaten)) if (Inv.menge(spieler.inventar, k) < n * menge) zutok = false;
    if (!levelok) { lbl.textContent = "Stufe zu niedrig"; btn.disabled = true; }
    else if (!zutok) { lbl.textContent = "Zutaten fehlen"; btn.disabled = true; }
    else if (ofen.temp < r.temp) { lbl.textContent = "Ofen zu kalt"; btn.disabled = true; }
    else { lbl.textContent = `Einschmelzen · ${menge}×`; btn.disabled = false; }
  }
}

document.getElementById("ofenListe").addEventListener("click", (e) => {
  const el = e.target.closest(".rez"); if (el && ofen) { ofen.sel = el.dataset.rez; ofen.menge = null; ofenStatik(); }
});
document.querySelector("#schmelzofen .menge-reihe").addEventListener("click", (e) => {
  const s = e.target.closest("[data-step]"); if (!s || !ofen) return;
  ofen.menge = Math.max(1, Math.min(ofenMengeWert() + (+s.dataset.step), Math.max(1, ofenMaxMenge()))); ofenStatik();
});
document.getElementById("ofenMax").addEventListener("click", () => { if (ofen) { ofen.menge = Math.max(1, ofenMaxMenge()); ofenStatik(); } });
document.getElementById("ofenKohleBtn").addEventListener("click", ofenKohle);
document.getElementById("ofenStart").addEventListener("click", ofenStartLauf);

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

document.getElementById("ortsname").textContent = karte.name;
if (!gespeichert) Inv.hinzufuegen(spieler.inventar, "kohle", 30, true);   // Startvorrat Holzkohle
sichereAuftraege();
log("Willkommen in Espenhain. Deine Saga beginnt.", "auf");
zeichnePanel();
requestAnimationFrame(schleife);
