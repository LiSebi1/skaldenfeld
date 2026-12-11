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
import { Spielwelt } from "./spielwelt.js";
import { starteWachter } from "./wachter.js";
import { spieleIntro } from "./intro.js";
import * as Story from "../logik/story.js";

const SPEICHER = "skaldenfeld-spielstand";
const TEMPO_KACHELN = 3.0;             // Bewegungstempo in Kacheln pro Sekunde
const BEUTEL_KAP = 24;                 // Feste 24 Rucksack-Plätze (1:1 Prototyp), für alle Benutzer gleich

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
const [karte, ressourcen, gegenstaendeRoh, skillsDef, monsterDef, rezepteDef, auftragConfig, schmelzDef] = await Promise.all([
  ladeJson("./src/daten/karte.json"),
  ladeJson("./src/daten/ressourcen.json"),
  ladeJson("./src/daten/gegenstaende.json"),
  ladeJson("./src/daten/skills.json"),
  ladeJson("./src/daten/monster.json"),
  ladeJson("./src/daten/rezepte.json"),
  ladeJson("./src/daten/auftraege.json"),
  ladeJson("./src/daten/schmelzen.json"),
]);
// gegenstaende.json ist {gegenstaende:{...}} verpackt — hier auf die reine Item-Map auspacken,
// damit gegenstaende[id] überall die Definition liefert (Essen, Ausrüsten, Stapelbarkeit …).
const gegenstaende = gegenstaendeRoh.gegenstaende ?? gegenstaendeRoh;

// Farben nach Seltenheit (fürs Schmiede-Fenster / Tooltips).
const SELTENHEIT = { gewoehnlich: "#b3aa98", selten: "#4fa3e6", episch: "#b768e6", legendaer: "#ff8c2a" };

// Metallpalette (dunkel / farbe / hell) aus dem Design-Handoff.
const MATERIAL = {
  kupfer: ["#8a4718", "#c8702f", "#e89a52"], bronze: ["#7a5620", "#b5883c", "#dcb45f"],
  eisen: ["#5e646a", "#9aa0a6", "#c3c9ce"], stahl: ["#6f7c86", "#b8c4cc", "#e6eff5"],
  froststahl: ["#3f7590", "#7ec0d8", "#cdeaf4"], glutstahl: ["#9c4310", "#f0872c", "#ffc061"],
  nachterz: ["#3d2c58", "#8a6ab8", "#c0a4e2"], sternerz: ["#9a8730", "#e6d98a", "#fff6cc"],
  silber: ["#8a95a0", "#c4ccd2", "#eef2f5"],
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
// Schwert: lange, schlanke Klinge (deutlich länger als der Dolch).
function klingeSvg(metall, px) {
  const [d, f, h] = MATERIAL[metall] ?? MATERIAL.kupfer;
  return `<svg viewBox="-13 -21 26 36" width="${px}" height="${px}" style="display:block">
    <path d="M-1.5 5 L1.5 5 L1.5 12 L-1.5 12 Z" fill="#6d5a3a"/>
    <circle cx="0" cy="12.4" r="1.6" fill="#8a6a2a"/>
    <path d="M-5.4 3 L5.4 3 L5.4 5.8 L-5.4 5.8 Z" fill="#8a6a2a"/>
    <path d="M-2.4 2.6 L2.4 2.6 L1.3 -14 L0 -19 L-1.3 -14 Z" fill="${f}"/>
    <path d="M-2.4 2.6 L0 2.6 L0 -19 L-1.3 -14 Z" fill="${h}"/>
    <path d="M0 1.4 L0 -15.5" stroke="${d}" stroke-width=".8" opacity=".8"/></svg>`;
}
// Dolch: kurze, breitere Klinge (klar vom Schwert unterscheidbar).
function dolchSvg(metall, px) {
  const [d, f, h] = MATERIAL[metall] ?? MATERIAL.kupfer;
  return `<svg viewBox="-13 -15 26 30" width="${px}" height="${px}" style="display:block">
    <path d="M-1.4 5 L1.4 5 L1.4 10.5 L-1.4 10.5 Z" fill="#6d5a3a"/>
    <circle cx="0" cy="11" r="1.5" fill="#8a6a2a"/>
    <path d="M-4.2 3 L4.2 3 L4.2 5.4 L-4.2 5.4 Z" fill="#8a6a2a"/>
    <path d="M-3 2.6 L3 2.6 L1.7 -4.5 L0 -8 L-1.7 -4.5 Z" fill="${f}"/>
    <path d="M-3 2.6 L0 2.6 L0 -8 L-1.7 -4.5 Z" fill="${h}"/>
    <path d="M0 1.4 L0 -5.5" stroke="${d}" stroke-width=".8" opacity=".8"/></svg>`;
}
// Gezeichnete Warensymbole (1:1 aus Spielwelt-Prototyp WARENBILD) fuer Beute ohne eigenes Icon.
const WAREN = {
  rindfleisch: { fuell: "M8 5 Q17 3 19 10 Q21 17 14 19 Q7 21 5 14 Q4 8 8 5 Z", strich: "M9 15 L5 19", farbe: "#c96a58", hell: "#e8b0a2" },
  federn: { fuell: "M18 5 Q19 14 11 18 Q6 20 5 19 Q6 12 12 8 Q15 6 18 5 Z", strich: "M17 6 L6 19", farbe: "#d5cdb8", hell: "#f0e7d6" },
  ei: { fuell: "M12 3 C15.6 3 19 8.6 19 13.2 C19 17.9 15.9 21 12 21 C8.1 21 5 17.9 5 13.2 C5 8.6 8.4 3 12 3 Z", strich: "M9.4 8.6 C8.2 10.4 7.8 12.4 8 14", farbe: "#f3ead6", hell: "#fffaf0" },
  unkenhaut: { fuell: "M7 4 Q12 2 17 4 L19 11 L15 13 L15 20 L9 20 L9 13 L5 11 Z", strich: "M9 13 L15 13 M12 5 L12 12", farbe: "#6f9a52", hell: "#a3c47f" },
  sumpffunke: { fuell: "M12 2 L14 9 L21 11 L14 13 L12 21 L10 13 L3 11 L10 9 Z", strich: "M12 7 L12 15", farbe: "#b8cf5e", hell: "#e6f2ad" },
  moorschleie: { fuell: "M3 12 Q9 5 15 12 Q9 19 3 12 Z M15 12 L21 7 L20 12 L21 17 Z", strich: "M7 11 h.01 M6 12 Q9 14 12 12", farbe: "#6f8a52", hell: "#a7bd82" },
  sumpfhecht: { fuell: "M3 12 Q9 5 15 12 Q9 19 3 12 Z M15 12 L21 7 L20 12 L21 17 Z", strich: "M7 11 h.01 M6 12 Q9 14 12 12", farbe: "#5f8f9b", hell: "#9fc3cc" },
  schwarzaal: { fuell: "M4 17 Q6 8 12 9 Q18 10 20 5 L21 8 Q19 13 12 12 Q7 11 6 18 Z", strich: "M6 15 Q9 11 13 11", farbe: "#3b3a44", hell: "#6d6c78" },
  gebratenes_fleisch: { fuell: "M8 5 Q17 3 19 10 Q21 17 14 19 Q7 21 5 14 Q4 8 8 5 Z", strich: "M8 10 L16 8 M8 15 L16 13", farbe: "#8a5330", hell: "#c98a52" },
  gekochtes_ei: { fuell: "M12 3 C15.6 3 19 8.6 19 13.2 C19 17.9 15.9 21 12 21 C8.1 21 5 17.9 5 13.2 C5 8.6 8.4 3 12 3 Z", strich: "M12 9 a3.4 3.4 0 1 0 0.01 0", farbe: "#f5efe0", hell: "#f4b93a" },
  gebratener_fisch: { fuell: "M3 12 Q9 5 15 12 Q9 19 3 12 Z M15 12 L21 7 L20 12 L21 17 Z", strich: "M7 11 h.01 M6 12 Q9 14 12 12", farbe: "#a5713c", hell: "#d9a86a" },
  rindhaut: { fuell: "M6 6 Q4 3 7 4 Q10 5 12 4 Q14 5 17 4 Q20 3 18 6 Q21 10 18 12 Q21 16 16 16 Q14 18 12 16 Q10 18 8 16 Q3 16 6 12 Q3 10 6 6 Z", strich: "M9 9 Q12 11 15 9 M9 13 Q12 12 15 13", farbe: "#a06f42", hell: "#cfa373" },
  leder: { fuell: "M6 5 L18 5 Q19 5 19 6 L19 18 Q19 19 18 19 L6 19 Q5 19 5 18 L5 6 Q5 5 6 5 Z", strich: "M8 9 L16 9 M8 12 L16 12 M8 15 L16 15", farbe: "#7c4d29", hell: "#b5824f" },
  faden: { fuell: "M7 4 L17 4 L15 7 L15 17 L17 20 L7 20 L9 17 L9 7 Z", strich: "M9 9 L15 9 M9 12 L15 12 M9 15 L15 15", farbe: "#d9b25a", hell: "#f2d98c" },
  nadel: { fuell: "M18 4 L20 6 L7 19 L4 20 L5 17 Z", strich: "M16.6 6.4 a1.3 1.3 0 1 0 .1 0", farbe: "#b9bec6", hell: "#e9edf2" },
};
function warenSvg(w, px) {
  return `<svg viewBox="0 0 24 24" width="${px}" height="${px}" style="display:block">
    <path d="${w.fuell}" fill="${w.farbe}" stroke="rgba(10,9,7,.55)" stroke-width="1.4"/>
    <path d="${w.strich}" fill="none" stroke="${w.hell}" stroke-width="1.3" opacity=".85"/></svg>`;
}
const ERZ_METALL = { kupfererz: "kupfer", zinnerz: "stahl", eisenerz: "eisen", silbererz: "silber", nachtsplitter: "nachterz", sternensplitter: "sternerz", frostsplitter: "froststahl" };
const WAFFE_METALL = { kupferschwert: "kupfer", bronzeschwert: "bronze", silberschwert: "silber", eisenschwert: "eisen", stahlschwert: "stahl", froststahlschwert: "froststahl", glutstahlschwert: "glutstahl" };
const WAFFE_DOLCH = { kupferdolch: "kupfer" };   // Dolche nutzen die kurze Klinge
// Waffen-Icon für ein Rezept: Dolch -> kurze Klinge, sonst langes Schwert.
function rezeptWaffeSvg(r, px) { return WAFFE_DOLCH[r.ergebnis] ? dolchSvg(r.metall, px) : klingeSvg(r.metall, px); }
const BARREN_METALL = { kupferbarren: "kupfer", bronzebarren: "bronze", silberbarren: "silber", eisenbarren: "eisen", stahlbarren: "stahl", froststahlbarren: "froststahl", glutstahlbarren: "glutstahl", nachterzbarren: "nachterz", sternerzbarren: "sternerz" };
// Liefert das 1:1-SVG-Icon eines Gegenstands oder null (dann Emoji-Fallback).
function itemSvg(id, px) {
  if (id === "kohle") return kohleSvg(px);
  if (id === "holz") return holzSvg(px);
  if (ERZ_METALL[id]) return erzSvg(ERZ_METALL[id], px);
  if (BARREN_METALL[id]) return barrenSvg(BARREN_METALL[id], px);
  if (WAFFE_DOLCH[id]) return dolchSvg(WAFFE_DOLCH[id], px);
  if (WAFFE_METALL[id]) return klingeSvg(WAFFE_METALL[id], px);
  if (WAREN[id]) return warenSvg(WAREN[id], px);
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
let resetLaeuft = false;   // ab „Spielstand löschen" kein weiteres Speichern (sonst Race mit Autosave)
function speichern() {
  if (resetLaeuft) return;
  localStorage.setItem(SPEICHER, JSON.stringify({
    spieler: spieler.toJSON(),
    tile: { ...spielerTile },
    welt: welt ? welt.zustandHolen() : gespeichert?.welt,
  }));
}
// Spielstand vollständig löschen und neu laden (Autosave zuvor stilllegen).
function spielstandLoeschen() {
  resetLaeuft = true;
  try { clearInterval(_weltSpeicher); } catch { }
  localStorage.removeItem(SPEICHER);
  localStorage.removeItem("skaldenfeld-profil");   // auch abmelden -> zurueck zur Anmeldung
  localStorage.removeItem("skaldenfeld-intro-gesehen");   // neues Spiel zeigt das Intro wieder
  location.reload();
}
const gespeichert = laden();
const spieler = SpielerDaten.fromJSON(gespeichert?.spieler);
const spielerTile = gespeichert?.tile ?? { ...karte.start };
let welt = null;                        // Spielwelt-Engine (unten instanziiert)
let weltAktiv = false;                  // erst nach der Anmeldung reagiert die Welt auf Eingaben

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

// Zoom/Eingabe der alten Karte entfaellt – die neue Spielwelt-Engine bringt eigene
// Maus-/Touch-/Rad-Steuerung mit (siehe unten). Zoom wird weiter unter demselben
// localStorage-Schluessel gemerkt.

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

// --- Eingabe der Welt: uebernimmt die Spielwelt-Engine (Klick/WASD/Rad/Touch). ---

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

// HUD-Reiter-Panel: zwischen Rucksack und Fähigkeiten umschalten (1:1 Prototyp)
const reiterEl = document.getElementById("reiter");
if (reiterEl) {
  reiterEl.querySelectorAll(".rtab").forEach((b) => b.addEventListener("click", () => {
    const name = b.dataset.rtab;
    reiterEl.querySelectorAll(".rtab").forEach((x) => x.classList.toggle("aktiv", x.dataset.rtab === name));
    reiterEl.querySelectorAll(".rpane").forEach((p) => { p.hidden = p.dataset.rpane !== name; });
  }));
}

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
    spielstandLoeschen();
  }
});

// --- Schmiede-Fenster: 1:1-Controller weiter unten (nach dem Schmelzofen) ---

// --- Ausrüsten (Waffe an-/ablegen per Klick im Beutel) ---
function ausruesten(id) {
  const d = ITEMS[id];
  if (!d || d.art !== "waffe") return;
  if (spieler.skillLevel("kampf") < (d.level_anforderung?.kampf ?? 1)) {
    log(`${d.name}: braucht Kampf ${d.level_anforderung.kampf}.`); return;
  }
  if (spieler.ausruestung.waffe === id) { spieler.ausruestung.waffe = null; log(`${d.name} abgelegt.`); }
  else { spieler.ausruestung.waffe = id; log(`⚔ ${d.name} ausgerüstet (+${d.attribute?.angriff ?? 0} Angriff)`, "auf"); }
  speichern();
  zeichnePanel();
}
// Essen: heilt Leben. Nur gekochte/heilende Nahrung (rohes muss erst ans Feuer).
function essen(id) {
  const d = ITEMS[id];
  if (!d || !d.heilung || !welt) return;
  if (welt.heldLeben >= welt.heldMax) { log("Dein Leben ist schon voll."); return; }
  if (Inv.menge(spieler.inventar, id) <= 0) return;
  Inv.entfernen(spieler.inventar, id, 1);
  const geheilt = welt.heile(d.heilung);
  log(`🍖 ${d.name} gegessen (+${geheilt} Leben)`, "gut");
  speichern(); zeichnePanel(); if (feuerOffen) zeichneFeuer();
}
function itemKlick(id) {
  const d = ITEMS[id];
  if (!d) return;
  if (d.art === "nahrung" && d.heilung) essen(id);
  else ausruesten(id);
}
// --- Rucksack-Tooltip: Marktwert, Art und Verarbeitung (Hover mit Maus/Trackpad/Pencil, Langdruck bei Touch) ---
let _ttEl = null, _ttId = null, _langdruck = false, _ttTimer = null;
const ERZE_SET = new Set(["kupfererz", "zinnerz", "eisenerz", "silbererz", "nachtsplitter", "sternensplitter"]);
function itemArtName(d) {
  return ({ rohstoff: "Rohstoff", barren: "Barren", material: "Material", waffe: "Waffe", ruestung: "Rüstung", nahrung: d.heilung ? "Speise" : "Nahrung (roh)" }[d.art]) || (d.art || "Gegenstand");
}
function verarbeitungHinweis(id) {
  const d = ITEMS[id] || {};
  if (d.heilung) return "Essen — heilt +" + d.heilung + " Leben (antippen)";
  if (KOCHEN[id]) return "Am Lagerfeuer braten/kochen";
  if (id === "holz") return "Im Meiler zu Holzkohle · Zutat beim Schmieden";
  if (id === "kohle") return "Brennstoff für Schmelzofen & Schmiede";
  if (BARREN_METALL[id]) return "In der Schmiede zu Waffen schmieden";
  if (ERZE_SET.has(id)) return "Im Schmelzofen zu Barren schmelzen";
  if (d.art === "waffe") return "Antippen zum Ausrüsten (+" + (d.attribute?.angriff ?? 0) + " Angriff)";
  return "Rohstoff · beim Händler verkaufbar";
}
function zeigeItemTooltip(id, slotEl) {
  const d = ITEMS[id] || {};
  if (!_ttEl) { _ttEl = document.createElement("div"); _ttEl.id = "itemtip"; document.body.appendChild(_ttEl); }
  _ttEl.style.cssText = "position:fixed;z-index:300;width:194px;box-sizing:border-box;padding:9px 11px;border:2px solid #4a3524;border-radius:11px;background:linear-gradient(180deg,rgba(42,31,20,.98),rgba(22,16,11,.98));box-shadow:0 8px 24px rgba(0,0,0,.6);pointer-events:none";
  _ttEl.innerHTML =
    `<div style="font-family:'Jersey 15',sans-serif;font-size:16px;color:#efc04a;line-height:1">${d.name ?? id}</div>
     <div style="font-size:9.5px;font-weight:900;letter-spacing:.06em;color:#8f8069;text-transform:uppercase;margin-top:2px">${itemArtName(d)}</div>
     <div style="display:flex;align-items:center;gap:5px;margin-top:6px;font-size:11.5px;font-weight:800;color:#e6bc52"><span style="width:14px;height:14px;border-radius:50%;background:#e6bc52;color:#2a1607;display:inline-flex;align-items:center;justify-content:center;font-size:8px;font-weight:900">S</span>Marktwert: ${verkaufswert(id)} Silber</div>
     ${d.flavour ? `<div style="font-size:10.5px;color:#a99a82;font-style:italic;margin-top:5px;line-height:1.35">„${d.flavour}"</div>` : ""}
     <div style="font-size:11px;color:#b6a488;font-weight:700;margin-top:6px;line-height:1.35"><span style="color:#7d7263;font-weight:900">Verarbeiten:</span> ${verarbeitungHinweis(id)}</div>`;
  const r = slotEl.getBoundingClientRect();
  let x = r.left - 194 - 10;                          // links vom Panel anzeigen
  if (x < 8) x = Math.min(window.innerWidth - 202, r.right + 10);
  let y = r.top;
  const h = _ttEl.offsetHeight || 130;
  if (y + h > window.innerHeight - 8) y = window.innerHeight - 8 - h;
  _ttEl.style.left = Math.max(8, x) + "px"; _ttEl.style.top = Math.max(8, y) + "px";
  _ttId = id;
}
function versteckeItemTooltip() { if (_ttEl) _ttEl.remove(); _ttEl = null; _ttId = null; }

// --- Rucksack-Aktionsmenü (Rechtsklick-Ersatz): Info + Aktionen. Öffnet per Rechtsklick (Maus)
//     oder Langdruck (Touch). Der schnelle Tipp bleibt die Standardaktion. ---
let _menuEl = null, _menuZu = null;
function itemAktionen(id) {
  const d = ITEMS[id] || {};
  const a = [];
  if (d.art === "nahrung" && d.heilung) a.push({ label: "🍖 Essen  (+" + d.heilung + " ❤)", gruen: true, fn: () => essen(id) });
  if (d.art === "waffe") a.push({ label: spieler.ausruestung.waffe === id ? "Waffe ablegen" : "⚔ Ausrüsten  (+" + (d.attribute?.angriff ?? 0) + ")", fn: () => ausruesten(id) });
  return a;
}
function versteckeItemMenu() {
  if (_menuZu) { document.removeEventListener("pointerdown", _menuZu, true); window.removeEventListener("keydown", _menuZu, true); _menuZu = null; }
  if (_menuEl) { _menuEl.remove(); _menuEl = null; }
}
function zeigeItemMenu(id, slotEl) {
  versteckeItemTooltip(); versteckeItemMenu();
  const d = ITEMS[id] || {};
  const akt = itemAktionen(id);
  _menuEl = document.createElement("div");
  _menuEl.id = "itemmenu";
  _menuEl.style.cssText = "position:fixed;z-index:320;width:212px;box-sizing:border-box;padding:10px 12px;border:2px solid #4a3524;border-radius:12px;background:linear-gradient(180deg,rgba(42,31,20,.99),rgba(22,16,11,.99));box-shadow:0 10px 30px rgba(0,0,0,.7)";
  const btns = akt.map((x, i) =>
    `<button data-akt="${i}" style="display:block;width:100%;margin-top:7px;padding:9px 10px;border-radius:9px;border:2px solid ${x.gruen ? "#2f6a2a" : "#7a3d10"};background:${x.gruen ? "linear-gradient(180deg,#7bd06a,#4e9e3f)" : "linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c)"};color:${x.gruen ? "#0e2408" : "#2a1607"};font-family:'Nunito',sans-serif;font-weight:900;font-size:13px;cursor:pointer">${x.label}</button>`).join("");
  _menuEl.innerHTML =
    `<div style="font-family:'Jersey 15',sans-serif;font-size:17px;color:#efc04a;line-height:1">${d.name ?? id}</div>
     <div style="font-size:9.5px;font-weight:900;letter-spacing:.06em;color:#8f8069;text-transform:uppercase;margin-top:2px">${itemArtName(d)}</div>
     <div style="display:flex;align-items:center;gap:5px;margin-top:6px;font-size:11.5px;font-weight:800;color:#e6bc52"><span style="width:14px;height:14px;border-radius:50%;background:#e6bc52;color:#2a1607;display:inline-flex;align-items:center;justify-content:center;font-size:8px;font-weight:900">S</span>Marktwert: ${verkaufswert(id)} Silber</div>
     <div style="font-size:11px;color:#b6a488;font-weight:700;margin-top:6px;line-height:1.35"><span style="color:#7d7263;font-weight:900">Verarbeiten:</span> ${verarbeitungHinweis(id)}</div>
     ${btns || `<div style="font-size:10.5px;color:#8f8069;font-weight:700;margin-top:7px">Keine direkte Aktion — am Händler verkaufbar.</div>`}
     <button data-akt="zu" style="display:block;width:100%;margin-top:7px;padding:7px 10px;border-radius:9px;border:1px solid #3a2f24;background:transparent;color:#9a8a70;font-family:'Nunito',sans-serif;font-weight:800;font-size:12px;cursor:pointer">Schließen</button>`;
  document.body.appendChild(_menuEl);
  const r = slotEl.getBoundingClientRect();
  const w = _menuEl.offsetWidth || 212, h = _menuEl.offsetHeight || 170;
  let x = r.left - w - 10; if (x < 8) x = Math.min(window.innerWidth - w - 8, r.right + 10);
  let y = r.top; if (y + h > window.innerHeight - 8) y = window.innerHeight - 8 - h;
  _menuEl.style.left = Math.max(8, x) + "px"; _menuEl.style.top = Math.max(8, y) + "px";
  _menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-akt]"); if (!b) return;
    e.stopPropagation();
    const k = b.dataset.akt;
    versteckeItemMenu();
    if (k === "zu") return;
    const a = itemAktionen(id)[+k]; if (a) a.fn();
  });
  _menuZu = (e) => {
    if (e.type === "keydown") { if (e.key === "Escape" || e.key === "Esc") versteckeItemMenu(); return; }
    if (_menuEl && !_menuEl.contains(e.target)) versteckeItemMenu();
  };
  setTimeout(() => { if (_menuZu) { document.addEventListener("pointerdown", _menuZu, true); window.addEventListener("keydown", _menuZu, true); } }, 0);
}
const invEl = document.getElementById("inventar");
invEl.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch" || _menuEl) return;   // Touch nutzt Langdruck; kein Hover über offenem Menü
  const slot = e.target.closest(".slot[data-id]");
  if (!slot) { if (_ttId) versteckeItemTooltip(); return; }
  if (slot.dataset.id !== _ttId) zeigeItemTooltip(slot.dataset.id, slot);
});
invEl.addEventListener("pointerleave", () => versteckeItemTooltip());
invEl.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch") return;
  const slot = e.target.closest(".slot[data-id]");
  if (!slot) return;
  _langdruck = false; clearTimeout(_ttTimer);
  // Langdruck = Rechtsklick-Ersatz: öffnet das Aktionsmenü (Info + Essen/Ausrüsten …)
  _ttTimer = setTimeout(() => { _langdruck = true; zeigeItemMenu(slot.dataset.id, slot); }, 400);
});
invEl.addEventListener("pointerup", () => { clearTimeout(_ttTimer); });
invEl.addEventListener("pointercancel", () => { clearTimeout(_ttTimer); });
// Rechtsklick (Maus/Trackpad) öffnet dasselbe Aktionsmenü.
invEl.addEventListener("contextmenu", (e) => {
  const slot = e.target.closest(".slot[data-id]");
  if (!slot) return;
  e.preventDefault();
  zeigeItemMenu(slot.dataset.id, slot);
});
invEl.addEventListener("click", (e) => {
  if (_langdruck) { _langdruck = false; return; }     // Langdruck hat schon das Menü geöffnet
  const slot = e.target.closest(".slot");
  if (slot && slot.dataset.id) itemKlick(slot.dataset.id);
});

// --- Schmelzofen (1:1-Nachbau des Design-Handoffs) ---
const ofenWin = document.getElementById("ofenwin");
const OFEN_P = { tMin: 700, tMax: 2200, faktor: 15 };
let ofen = null;
const gid = (x) => document.getElementById(x);
const zahlDe = (n) => Math.round(n).toLocaleString("de-DE");
function zeitText(sek) { const s = Math.max(0, Math.ceil(sek)); return s >= 60 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " min" : s + " s"; }

let ofenStand = null;   // gemerkter Zustand (Glut/Hitze/Lauf) über das Schließen hinweg
function oeffneSchmelzofen() {
  if (typeof schmiede !== "undefined" && schmiede) schliesseSchmiede();
  ofen = ofenStand
    ? { ...ofenStand, timer: null }
    : { temp: 940, glut: 18, sel: Object.keys(schmelzDef.rezepte)[0], menge: null, lauf: null, timer: null, unterTab: "ofen" };
  document.getElementById("schmelzofen").hidden = false;
  ofenRender();
  ofen.timer = setInterval(ofenTick, 120);
}
function schliesseSchmelzofen() {
  if (ofen?.timer) clearInterval(ofen.timer);
  // Zustand merken, damit Glut/Hitze/Lauf beim Wiederöffnen weiterlaufen.
  if (ofen) ofenStand = { temp: ofen.temp, glut: ofen.glut, lauf: ofen.lauf, sel: ofen.sel, menge: ofen.menge, unterTab: ofen.unterTab };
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

let schmiedeStand = null;   // gemerkter Zustand (Glut/Hitze/Lauf) über das Schließen hinweg
function oeffneSchmiede() {
  if (ofen) schliesseSchmelzofen();
  schmiede = schmiedeStand
    ? { ...schmiedeStand, timer: null }
    : { temp: 780, glut: 16, sel: Object.keys(rezepteDef.rezepte)[0], menge: null, lauf: null, timer: null, unterTab: "ofen" };
  document.getElementById("schmiede").hidden = false;
  schmiedeRender();
  schmiede.timer = setInterval(schmiedeTick, 120);
}
function schliesseSchmiede() {
  if (schmiede?.timer) clearInterval(schmiede.timer);
  if (schmiede) schmiedeStand = { temp: schmiede.temp, glut: schmiede.glut, lauf: schmiede.lauf, sel: schmiede.sel, menge: schmiede.menge, unterTab: schmiede.unterTab };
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
      <div style="width:32px;height:32px;flex:none;border-radius:7px;background:#181009;border:1px solid #0c0805;display:flex;align-items:center;justify-content:center">${rezeptWaffeSvg(x, 22)}</div>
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
      <div style="animation:sf-schweben 3.4s ease-in-out infinite;position:relative">${rezeptWaffeSvg(r, Math.round(ergSlotG * 0.62))}</div></div>
    <div style="font-size:10.5px;color:#b6a488;margin-top:5px;font-weight:800">Ergebnis</div></div>`;

  const kette = `<div style="${werkbankStil}"><div style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:9px;justify-content:center">${zutaten}</div>
    <div style="${pfeilStil}">${PFEIL}</div>
    <div style="flex:none;text-align:center;width:${grafikW}px"><div id="smSzene">${ofEsse(mFarbe, 780, 16, false)}</div>${schmal ? "" : `<div style="font-size:10.5px;color:#b6a488;margin-top:4px;font-weight:800">Esse &amp; Amboss</div>`}</div>
    <div style="${pfeilStil}">${PFEIL}</div>${resultSlot}</div>`;

  const sceneMini = `<div style="flex:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:0 0 6px">
    ${zutEintraege.map(([k, n]) => { const d = gegenstaende[k] ?? {}; const hat = Inv.menge(spieler.inventar, k); const need = n * menge; const ok = hat >= need;
      return `<div style="display:flex;align-items:center;gap:5px;padding:3px 8px;border-radius:8px;background:#1e1610;border:1px solid ${ok ? "#3a2c1e" : "#6a2c24"}"><div style="width:20px;height:20px;display:flex;align-items:center;justify-content:center">${itemSvg(k, 20) ?? ""}</div><span style="font-size:11px;font-weight:800;color:#f2e6cf">${d.name ?? k}</span><span style="font-size:11px;font-weight:900;color:${ok ? "#68c258" : "#e0574a"}">${hat}/${need}</span><span style="font-size:11px;font-weight:900;color:${ok ? "#68c258" : "#e0574a"}">${ok ? "✓" : "✕"}</span></div>`; }).join("")}
    <div style="display:flex;align-items:center;gap:6px;min-width:0;padding:3px 8px;border-radius:8px;background:#1a120b;border:1px solid ${mFarbe}">${rezeptWaffeSvg(r, 20)}<span style="font-size:11px;font-weight:800;color:#f2e6cf">${r.name}</span></div></div>`;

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
      <div style="width:56px;height:56px;flex:none;border-radius:10px;background:#120b06;border:2px solid ${mFarbe};display:flex;align-items:center;justify-content:center;box-shadow:0 0 13px ${schein}">${rezeptWaffeSvg(r, 40)}</div>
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
  spieler.fortschritt.auftraege = (spieler.fortschritt.auftraege || 0) + 1;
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

// --- Story „Glut unter dem Frost": Fortschritt automatisch erkennen + im Saga-Reiter anzeigen ---
function storyZustand() {
  const b = spieler.fortschritt?.besiegt || {};
  return {
    koehlern: spieler.skillErfahrung("koehlern"),
    schmelzen: spieler.skillErfahrung("schmelzen"),
    schmieden: spieler.skillErfahrung("schmieden"),
    grauklamm: welt ? welt.entdeckt.has("grauklamm") : false,
    mooswehr: welt ? welt.entdeckt.has("mooswehr") : false,
    gluttalFrei: welt ? welt.frei.has("gluttal") : false,
    frostkriecher: b.frostkriecher || 0,
    glutgeist: b.glutgeist || 0,
  };
}
let _storyZeit = 0;
function pruefeStory(jetzt) {
  if (jetzt && jetzt - _storyZeit < 800) return;   // nicht jeden Frame
  _storyZeit = jetzt || 0;
  const alt = spieler.fortschritt.story || 0;
  const neu = Story.naechsterStand(storyZustand(), alt);
  if (neu > alt) {
    for (let i = alt; i < neu; i++) { const k = Story.KAPITEL[i]; log(`✅ Story · Akt ${k.akt}: „${k.titel}" abgeschlossen`, "auf"); }
    spieler.fortschritt.story = neu;
    const jetztK = Story.aktuelles(neu);
    if (jetztK) log(`📖 Neues Ziel: ${jetztK.ziel}`, "auf");
    else log("📖 Alle Kapitel abgeschlossen — die Glut brennt wieder.", "auf");
    speichern(); renderStory();
  }
}
function renderStory() {
  const el = document.getElementById("storybox"); if (!el) return;
  const done = spieler.fortschritt.story || 0;
  if (Story.fertig(done)) { el.innerHTML = `<div style="font-size:13px;font-weight:800;color:#efc04a">Alle Kapitel abgeschlossen. 🔥</div>`; return; }
  const k = Story.aktuelles(done);
  el.innerHTML = `<div style="font-size:10.5px;font-weight:900;letter-spacing:.06em;color:#8f8069;text-transform:uppercase">Akt ${k.akt} · Kapitel ${done + 1}/${Story.KAPITEL.length}</div>
    <div style="font-size:15px;font-weight:900;color:#efc04a;margin-top:2px">${k.titel}</div>
    <div style="font-size:12.5px;color:#f2e6cf;margin-top:4px;line-height:1.4">🎯 ${k.ziel}</div>
    <div class="bar gold" style="margin-top:8px"><i style="width:${Math.round(done / Story.KAPITEL.length * 100)}%"></i></div>`;
}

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
  let stufenSumme = 0;
  document.getElementById("skills").innerHTML = skillsDef.skills.map((s) => {
    const f = fortschritt(spieler.skillErfahrung(s.id));
    stufenSumme += f.level;
    return `<div class="skill"><div class="sic">${s.icon}</div><div class="body">
      <div class="zeile"><span>${s.name}</span><span class="lv">Stufe ${f.level}</span></div>
      <div class="bar"><i style="width:${Math.round(f.anteil * 100)}%"></i></div></div></div>`;
  }).join("");
  const summe = document.getElementById("skillsumme");
  if (summe) summe.textContent = "Σ " + stufenSumme;

  const belegt = spieler.inventar.length;
  const zahl = document.getElementById("beutelzahl");
  if (zahl) {
    zahl.textContent = `${belegt} / ${BEUTEL_KAP}`;
    zahl.style.color = belegt >= BEUTEL_KAP ? "#e0574a" : belegt > BEUTEL_KAP - 5 ? "#efc04a" : "#a99a82";
  }
  const silberEl = document.getElementById("silberWert");
  if (silberEl) silberEl.textContent = (spieler.silber || 0).toLocaleString("de-DE");
  const ANZEIGE = Math.min(BEUTEL_KAP, 24);   // Rucksack-Gitter bleibt 4×6, auch beim Testbenutzer
  const slots = spieler.inventar.slice(0, ANZEIGE);
  while (slots.length < ANZEIGE) slots.push(null);
  document.getElementById("inventar").innerHTML = slots.map((e) => {
    if (!e) return `<div class="slot leer"></div>`;
    const d = gegenstaende[e.id] ?? {};
    const waffe = d.art === "waffe";
    const angelegt = spieler.ausruestung.waffe === e.id;
    const ikon = itemSvg(e.id, 26) ?? d.icon ?? "❔";
    return `<div class="slot ${waffe ? "waffe" : ""} ${angelegt ? "angelegt" : ""}" data-id="${e.id}">${ikon}<span class="mng">${e.menge > 1 ? e.menge : ""}</span>${angelegt ? '<span class="an">✓</span>' : ""}</div>`;
  }).join("");

  document.getElementById("log").innerHTML =
    logZeilen.map((z) => `<div class="${z.klasse}">${z.text}</div>`).join("");

  zeichneAuftraege();
  passeRucksackAn();
}

// Rucksack-Panel 1:1 aus v4: quadratische Plaetze, Groesse aus der freien Spaltenhoehe.
function passeRucksackAn() {
  const reiter = document.getElementById("reiter");
  const hud = document.getElementById("hud");
  const minip = document.getElementById("minipanel");
  const inv = document.getElementById("inventar");
  if (!reiter || !hud || !inv) return;
  const vw = window.innerWidth;
  // Spalten + Slotgröße je Gerät. Slots sind IMMER quadratisch (Zeilen = Spalten in px).
  let spalten, slot, gap;
  if (vw < 720) { spalten = 4; slot = 22; gap = 4; }        // Handy: 4×6
  else if (vw < 1060) { spalten = 4; slot = 30; gap = 5; }  // Tablet: 4×6, größer
  else {                                                    // Desktop: Prototyp-Slotgrößen nach freier Höhe
    const cv = document.getElementById("karte");
    const H = (cv && cv.clientHeight) || hud.clientHeight || window.innerHeight;
    const frei = Math.max(200, H - 20 - (minip.offsetHeight || 158) - 8);
    const fest = 90; gap = 5;
    spalten = 8; slot = 22;
    for (const [sp, sl] of [[4, 40], [4, 36], [6, 32], [6, 28], [8, 26], [8, 22]]) {
      const reihen = 24 / sp;
      if (fest + reihen * sl + (reihen - 1) * gap + 6 <= frei) { spalten = sp; slot = sl; break; }
    }
  }
  const reihen = 24 / spalten;
  reiter.style.width = (spalten * slot + (spalten - 1) * gap + 22) + "px";
  reiter.style.height = "auto";                              // wächst mit den quadratischen Slots
  // Mindesthöhe = Rucksack-Höhe (inkl. Reiter-Tabs + Silber-Zeile), damit nichts geklippt wird
  // und die Fähigkeiten-Seite gleich hoch bleibt (kein Springen).
  reiter.style.minHeight = (reihen * slot + (reihen - 1) * gap + (vw < 720 ? 100 : 112)) + "px";
  inv.style.flex = "none";
  inv.style.gridTemplateColumns = `repeat(${spalten},${slot}px)`;
  inv.style.gridTemplateRows = `repeat(${reihen},${slot}px)`;  // <- quadratisch: Zeilen = Slotgröße
  inv.style.gridAutoRows = slot + "px";
  inv.style.gap = gap + "px";
}
window.addEventListener("resize", passeRucksackAn);
window.addEventListener("orientationchange", passeRucksackAn);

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
try {
  const p = JSON.parse(localStorage.getItem("skaldenfeld-profil") || "null");
  istTest = !!(p && p.test);
  // Auto-Login (Test-Konto oder „Angemeldet bleiben"): Welt sofort aktiv — unabhängig davon,
  // ob das eingeloggt-Event vor dem Listener feuert (Timing durch top-level await).
  if (p && (p.merken || p.test)) weltAktiv = true;
} catch { }
// Rucksack hat immer feste 24 Plaetze (1:1 Prototyp) — auch fuer den Testbenutzer.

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
    <div style="font-size:11px;color:#a99a82;margin-bottom:12px">Nur für den Testbenutzer. Der Rucksack hat wie immer 24 Plätze.</div>

    <div style="font-size:10px;font-weight:900;letter-spacing:1px;color:#b6a488;text-transform:uppercase;margin-bottom:6px">Fähigkeiten</div>
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:14px"><input id="t-lvl" type="number" min="1" max="99" value="50" style="width:70px;padding:7px;border-radius:8px;border:2px solid #14100b;background:#241d18;color:#f2e6cf;font-weight:800"><button data-t="skills" style="flex:1;padding:8px;border-radius:8px;border:none;background:var(--ember);color:#2a1607;font-weight:800;cursor:pointer">Alle Skills auf Level setzen</button></div>

    <div style="font-size:10px;font-weight:900;letter-spacing:1px;color:#b6a488;text-transform:uppercase;margin-bottom:6px">Gegenstände geben</div>
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
      <select id="t-item" style="flex:1;padding:7px;border-radius:8px;border:2px solid #14100b;background:#241d18;color:#f2e6cf;font-weight:700">
        <option value="holz">Espenholz</option><option value="kohle">Holzkohle</option>
        <option value="kupfererz">Kupfererz</option><option value="zinnerz">Zinnerz</option><option value="eisenerz">Eisenerz</option><option value="silbererz">Silbererz</option>
        <option value="nachtsplitter">Nachtsplitter</option><option value="sternensplitter">Sternensplitter</option><option value="frostsplitter">Frostsplitter</option>
        <option value="gluterz">Gluterz</option><option value="glutkern">Glutkern</option>
        <option value="rindfleisch">Rindfleisch</option><option value="federn">Federn</option><option value="ei">Ei</option>
        <option value="kupferbarren">Kupferbarren</option><option value="bronzebarren">Bronzebarren</option><option value="silberbarren">Silberbarren</option><option value="eisenbarren">Eisenbarren</option>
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

    <div style="font-size:10px;font-weight:900;letter-spacing:1px;color:#b6a488;text-transform:uppercase;margin-bottom:6px">Gebiete &amp; Story</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
      <button data-t="gluttal" style="flex:1;min-width:150px;padding:8px;border-radius:8px;border:2px solid #7a3d10;background:linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c);color:#2a1607;font-weight:900;cursor:pointer">🔥 Gluttal freischalten &amp; hin</button>
      <button data-t="intro" style="flex:1;min-width:150px;padding:8px;border-radius:8px;border:1px solid #4a3a26;background:rgba(230,188,82,.1);color:#e6bc52;font-weight:800;cursor:pointer">🎬 Intro abspielen</button>
    </div>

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
    for (const id of ["kupfererz", "zinnerz", "eisenerz", "silbererz", "nachtsplitter", "sternensplitter", "frostsplitter", "kupferbarren", "bronzebarren", "eisenbarren", "stahlbarren", "froststahlbarren", "glutstahlbarren", "nachterzbarren", "sternerzbarren", "holz"])
      Inv.hinzufuegen(spieler.inventar, id, 50, gegenstaende[id]?.stapelbar ?? false);
    log("🔧 +50 je Erz, Barren und Holz.", "auf");
  } else if (t === "kohle") {
    Inv.hinzufuegen(spieler.inventar, "kohle", 200, true); log("🔧 +200 Holzkohle.", "auf");
  } else if (t === "silber") {
    spieler.silber = Math.max(0, +document.getElementById("t-silber").value || 0); log(`🔧 Silber = ${spieler.silber}.`, "auf");
  } else if (t === "gluttal") {
    welt.freischalten("gluttal"); welt.reise("gluttal");
    testModal.hidden = true;
    log("🔧 Gluttal freigeschaltet & betreten.", "auf");
    speichern(); zeichnePanel();
    return;
  } else if (t === "intro") {
    testModal.hidden = true; evtlIntro(true); return;
  } else if (t === "reset") {
    if (confirm("Spielstand wirklich löschen?")) spielstandLoeschen();
    return;
  }
  speichern(); zeichnePanel();
});
// Animiertes Intro einmal je Gerät (Flag), oder erzwungen über das Testmenü.
let introLaeuft = false;
async function evtlIntro(force) {
  if (introLaeuft) return;
  if (!force && localStorage.getItem("skaldenfeld-intro-gesehen")) return;
  introLaeuft = true;
  if (welt) welt.pausiert = true;
  try { await spieleIntro(); } catch { }
  localStorage.setItem("skaldenfeld-intro-gesehen", "1");
  introLaeuft = false;
  if (welt) welt.pausiert = !weltAktiv || welt.karteAn;
}
window.addEventListener("skaldenfeld:eingeloggt", (e) => {
  istTest = !!e.detail?.test;
  testKnopf.hidden = !istTest;
  weltAktiv = true;                     // Welt reagiert jetzt auf Tasten/Klicks
  if (welt) welt.pausiert = false;
  document.getElementById("feedbackBtn")?.style.setProperty("display", "flex");
  document.getElementById("bauBtn")?.style.setProperty("display", "flex");
  zeichnePanel();
  evtlIntro();
});

if (!gespeichert) Inv.hinzufuegen(spieler.inventar, "kohle", 30, true);   // Startvorrat Holzkohle
// Einmal-Migration: frueher gestapelte, jetzt nicht-stapelbare Waren (Barren, Frostsplitter)
// in Einzelfelder aufteilen. Verlustfrei und idempotent (Einzelstuecke bleiben unberuehrt).
(() => {
  const defs = gegenstaende.gegenstaende ?? gegenstaende;
  const inv = spieler.inventar;
  for (let i = inv.length - 1; i >= 0; i--) {
    const e = inv[i];
    if ((defs[e.id]?.stapelbar ?? false) || e.menge <= 1) continue;
    const n = e.menge; inv.splice(i, 1);
    for (let k = 0; k < n; k++) inv.push({ id: e.id, menge: 1 });
  }
})();
sichereAuftraege();
log("Willkommen in Espenhain. Deine Saga beginnt.", "auf");
zeichnePanel();

// ============================================================================
//  Spielwelt-Engine: nahtlose Welt (Espenhain · Grauklamm · Mooswehr + Mine)
//  ersetzt die alte 20x14-Karte. Rohstoffe/Beute fliessen in dein Inventar +
//  Skills + Tagesauftraege; Schmiede/Schmelzofen oeffnen deine bestehenden Menues.
// ============================================================================
const ITEMS = gegenstaende.gegenstaende ?? gegenstaende;   // echte Item-Definitionen
// Ader-Typ -> Gegenstand + Skill-Erfahrung
const ADER_ITEM = {
  kupfer: { id: "kupfererz", xp: 18 }, zinn: { id: "zinnerz", xp: 22 },
  eisen: { id: "eisenerz", xp: 35 }, silber: { id: "silbererz", xp: 50 },
  glut: { id: "gluterz", xp: 70 },
};

function beutelVoll(id, stap, menge = 1) {
  return !Inv.kannHinzufuegen(spieler.inventar, id, stap, BEUTEL_KAP, menge);
}
// Beute aus der Welt (Abbau + Kampf + Eier) in das bestehende System einspeisen.
// Rueckgabe: true = ins Inventar uebernommen, false = Beutel voll (Engine stoppt dann den Abbau).
const skillName = (id) => ({ bergbau: "Bergbau", holzfaellen: "Holzfällen", kampf: "Kampf", sammeln: "Sammeln", fischen: "Fischen", koehlern: "Köhlern" }[id] || id);
const FISCH_ITEM = { schleie: "moorschleie", hecht: "sumpfhecht", aal: "schwarzaal" };
function weltBeute(art, ertrag, objekt, ep) {
  ep = ep || 0;
  if (art === "erz") {
    const m = ADER_ITEM[objekt?.erz] || ADER_ITEM.kupfer;
    const stap = ITEMS[m.id]?.stapelbar ?? false;
    if (beutelVoll(m.id, stap)) return false;
    Inv.hinzufuegen(spieler.inventar, m.id, 1, stap);
    const xp = ep || m.xp, e = erfahrungGeben(spieler, "bergbau", xp);
    log(`+1 ${ITEMS[m.id]?.name ?? ertrag}, +${xp} Bergbau-XP`, "gut");
    if (e.aufgestiegen) log(`⬆ Bergbau ist jetzt Stufe ${e.level_nachher}!`, "auf");
    meldeAuftrag("sammle", m.id, 1);
    speichern(); zeichnePanel();
    return true;
  }
  if (art === "holz") {
    const stap = ITEMS.holz?.stapelbar ?? false;
    if (beutelVoll("holz", stap)) return false;
    Inv.hinzufuegen(spieler.inventar, "holz", 1, stap);
    const xp = ep || 15, e = erfahrungGeben(spieler, "holzfaellen", xp);
    log(`+1 Holz, +${xp} Holzfällen-XP`, "gut");
    if (e.aufgestiegen) log(`⬆ Holzfällen ist jetzt Stufe ${e.level_nachher}!`, "auf");
    meldeAuftrag("sammle", "holz", 1);
    speichern(); zeichnePanel();
    return true;
  }
  if (art === "stein") {
    const stap = ITEMS.stein?.stapelbar ?? false;
    if (beutelVoll("stein", stap)) return false;
    Inv.hinzufuegen(spieler.inventar, "stein", 1, stap);
    const xp = ep || 15, e = erfahrungGeben(spieler, "bergbau", xp);
    log(`+1 Stein, +${xp} Bergbau-XP`, "gut");
    if (e.aufgestiegen) log(`⬆ Bergbau ist jetzt Stufe ${e.level_nachher}!`, "auf");
    meldeAuftrag("sammle", "stein", 1);
    speichern(); zeichnePanel();
    return true;
  }
  if (art === "eier") {
    const stap = ITEMS.ei?.stapelbar ?? false;
    if (beutelVoll("ei", stap)) return false;
    Inv.hinzufuegen(spieler.inventar, "ei", 1, stap);
    const xp = ep || 8, e = erfahrungGeben(spieler, "sammeln", xp);
    log(`+1 Ei, +${xp} Sammeln-XP`, "gut");
    if (e.aufgestiegen) log(`⬆ Sammeln ist jetzt Stufe ${e.level_nachher}!`, "auf");
    meldeAuftrag("sammle", "ei", 1);
    speichern(); zeichnePanel();
    return true;
  }
  if (art === "kohle") {
    const stap = ITEMS.kohle?.stapelbar ?? true;
    if (beutelVoll("kohle", stap)) return false;
    Inv.hinzufuegen(spieler.inventar, "kohle", 1, stap);
    const xp = ep || 20, e = erfahrungGeben(spieler, "koehlern", xp);
    log(`+1 Holzkohle, +${xp} Köhlern-XP`, "gut");
    if (e.aufgestiegen) log(`⬆ Köhlern ist jetzt Stufe ${e.level_nachher}!`, "auf");
    meldeAuftrag("sammle", "kohle", 1);
    speichern(); zeichnePanel();
    return true;
  }
  if (FISCH_ITEM[art]) {
    const id = FISCH_ITEM[art];
    const stap = ITEMS[id]?.stapelbar ?? false;
    if (beutelVoll(id, stap)) return false;
    Inv.hinzufuegen(spieler.inventar, id, 1, stap);
    const xp = ep || 14, e = erfahrungGeben(spieler, "fischen", xp);
    log(`+1 ${ITEMS[id]?.name ?? ertrag}, +${xp} Fischen-XP`, "gut");
    if (e.aufgestiegen) log(`⬆ Fischen ist jetzt Stufe ${e.level_nachher}!`, "auf");
    meldeAuftrag("sammle", id, 1);
    speichern(); zeichnePanel();
    return true;
  }
  // Kampf-/Tierbeute: Vieh -> Sammeln, Wild -> Kampf.
  const LOOT = { splitter: "frostsplitter", fleisch: "rindfleisch", federn: "federn", haut: "unkenhaut", funke: "sumpffunke", rindhaut: "rindhaut", glutkern: "glutkern" };
  const id = LOOT[art];
  const skill = objekt?.zahm ? "sammeln" : "kampf";
  const xp = ep || 6, e = erfahrungGeben(spieler, skill, xp);
  if (e.aufgestiegen) log(`⬆ ${skillName(skill)} ist jetzt Stufe ${e.level_nachher}!`, "auf");
  let angenommen = true;
  if (id) {
    const stap = ITEMS[id]?.stapelbar ?? true;
    if (beutelVoll(id, stap)) angenommen = false;
    else Inv.hinzufuegen(spieler.inventar, id, 1, stap);
  }
  // "besiege" nur einmal je Kill: Hauptbeute je Wesen
  const haupt = art === "splitter" || art === "haut" || art === "funke" || art === "federn" || art === "glutkern" || (art === "fleisch" && objekt?.art === "kuh");
  if (haupt && objekt?.art) {
    meldeAuftrag("besiege", objekt.art, 1);
    if (!objekt.zahm) spieler.fortschritt.besiegt[objekt.art] = (spieler.fortschritt.besiegt[objekt.art] || 0) + 1;
  }
  log(angenommen ? `🏆 +1 ${ITEMS[id]?.name ?? ertrag}, +${xp} ${skillName(skill)}-XP` : `🏆 +${xp} ${skillName(skill)}-XP (Beutel voll)`, "gut");
  speichern(); zeichnePanel();
  return angenommen;
}

// Inventar-Bruecke fuer die Engine (Koehlerei verbraucht/gibt Holz aus dem echten Rucksack).
function weltBestand(id) { return Inv.menge(spieler.inventar, id); }
function weltVerbrauch(id, n) {
  if (n < 0) { Inv.hinzufuegen(spieler.inventar, id, -n, ITEMS[id]?.stapelbar ?? false); speichern(); zeichnePanel(); return true; }
  if (Inv.menge(spieler.inventar, id) < n) return false;
  Inv.entfernen(spieler.inventar, id, n); speichern(); zeichnePanel(); return true;
}

// --- Köhlerei-Dialog (1:1 aus Spielwelt v5): fragt, wie viele Stapel schwelen sollen ---
let koehlerOffen = false;
let koehlerState = null;   // { gx, gy, moeglich, anzahl }
const KOEHLER_HOLZ = 2, KOEHLER_KOHLE = 1;
function zeigeKoehlerDialog(info) {
  const alt = document.getElementById("koehlerdlg");
  if (!info) { koehlerOffen = false; koehlerState = null; if (alt) alt.remove(); return; }
  koehlerOffen = true;
  koehlerState = { gx: info.gx, gy: info.gy, moeglich: info.moeglich, holz: info.holz, anzahl: 1 };
  const el = alt || document.createElement("div");
  el.id = "koehlerdlg";
  el.style.cssText = "position:fixed;inset:0;z-index:150;display:flex;align-items:center;justify-content:center;background:rgba(6,7,8,.62)";
  el.innerHTML = `
    <div style="width:min(300px,86%);box-sizing:border-box;padding:15px 16px 14px;border:3px solid #0e0a07;border-radius:14px;background:linear-gradient(180deg,rgba(58,42,30,.98),rgba(28,20,16,.98));box-shadow:0 0 0 2px #4a3524,0 16px 38px rgba(0,0,0,.7),inset 0 2px 0 rgba(255,220,170,.12)">
      <div style="font-family:'Jersey 15',sans-serif;font-size:21px;line-height:1;color:#efc04a">Köhlerei</div>
      <div id="kd-text" style="font-size:11px;font-weight:800;color:#b6a488;margin-top:5px;line-height:1.4"></div>
      <div style="display:flex;align-items:center;gap:8px;margin-top:13px">
        <button data-kd="minus" style="flex:none;width:38px;height:38px;border-radius:9px;border:2px solid #3a2f24;background:#191108;color:#e6bc52;font-family:'Nunito',sans-serif;font-size:19px;font-weight:900;line-height:1;cursor:pointer">−</button>
        <div style="flex:1;min-width:0;text-align:center;padding:7px 6px;border-radius:9px;border:2px solid #2c2018;background:#191108">
          <div id="kd-zahl" style="font-family:'Jersey 15',sans-serif;font-size:26px;line-height:1;color:#efc04a">1</div>
          <div id="kd-kosten" style="font-size:9.5px;font-weight:800;letter-spacing:.06em;color:#8f8069;text-transform:uppercase;margin-top:3px"></div>
        </div>
        <button data-kd="plus" style="flex:none;width:38px;height:38px;border-radius:9px;border:2px solid #3a2f24;background:#191108;color:#e6bc52;font-family:'Nunito',sans-serif;font-size:19px;font-weight:900;line-height:1;cursor:pointer">+</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-top:10px">
        <button data-kd="start" style="padding:10px 12px;border-radius:9px;border:2px solid #7a3d10;cursor:pointer;font-family:'Jersey 15',sans-serif;font-size:19px;letter-spacing:.5px;color:#2a1607;background:linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c);box-shadow:0 2px 0 #7a3d10">Schwelen</button>
        ${info.moeglich > 1 ? `<button data-kd="alles" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;border-radius:9px;border:1px solid #5a482e;background:rgba(230,188,82,.07);cursor:pointer;font-family:'Nunito',sans-serif;font-size:11px;font-weight:900;color:#e6bc52">Alles · ${info.moeglich} Stapel<span style="font-size:10px;font-weight:800;color:#9a8a70">${info.moeglich * KOEHLER_HOLZ} Holz → ${info.moeglich * KOEHLER_KOHLE} Kohle</span></button>` : ""}
        <button data-kd="zu" style="padding:8px 12px;border-radius:9px;border:1px solid #3a2f24;background:transparent;cursor:pointer;font-family:'Nunito',sans-serif;font-size:11px;font-weight:800;color:#9a8a70">Abbrechen · Esc</button>
      </div>
    </div>`;
  if (!alt) document.body.appendChild(el);
  const aktualisiere = () => {
    const s = koehlerState;
    document.getElementById("kd-text").textContent =
      `Wie viele Stapel schwelen? Ein Stapel sind ${KOEHLER_HOLZ} Holz und ergibt ${KOEHLER_KOHLE} Holzkohle. Im Rucksack: ${s.holz} Holz.`;
    document.getElementById("kd-zahl").textContent = String(s.anzahl);
    document.getElementById("kd-kosten").textContent = `${s.anzahl * KOEHLER_HOLZ} Holz → ${s.anzahl * KOEHLER_KOHLE} Kohle`;
  };
  el.onclick = (e) => {
    if (e.target === el) { zeigeKoehlerDialog(null); return; }
    const k = e.target.closest("[data-kd]")?.dataset.kd;
    if (!k) return;
    const s = koehlerState;
    if (k === "minus") { s.anzahl = Math.max(1, s.anzahl - 1); aktualisiere(); }
    else if (k === "plus") { s.anzahl = Math.min(s.moeglich, s.anzahl + 1); aktualisiere(); }
    else if (k === "start") welt.koehlerStarten(s.gx, s.gy, Math.min(s.moeglich, Math.max(1, s.anzahl)));
    else if (k === "alles") welt.koehlerStarten(s.gx, s.gy, s.moeglich);
    else if (k === "zu") zeigeKoehlerDialog(null);
  };
  aktualisiere();
}
// Esc schliesst den Koehler-Dialog (vor der Engine, damit nicht zugleich die Karte togglet).
window.addEventListener("keydown", (e) => {
  if (koehlerOffen && (e.key === "Escape" || e.key === "Esc")) { e.stopPropagation(); zeigeKoehlerDialog(null); }
}, true);

// ============================================================================
//  Fahrender Händler — Kaufen/Verkaufen gegen Silber
// ============================================================================
let haendlerOffen = false;
let haendlerTab = "verkaufen";
const SELT_WERT = { gewoehnlich: 3, selten: 14, episch: 45, legendaer: 160 };
const ART_MULT = { rohstoff: 1, material: 1, barren: 3, waffe: 7, ruestung: 5, nahrung: 1.3, werkzeug: 3, handwerk: 4 };
function verkaufswert(id) { const d = ITEMS[id] || {}; return Math.max(1, Math.round((SELT_WERT[d.seltenheit] || 3) * (ART_MULT[d.art] || 1))); }
function kaufpreis(id) { return Math.max(2, Math.round(verkaufswert(id) * 1.8)); }
const KAUF_ANGEBOT = ["kohle", "holz", "kupferbarren", "ei", "nadel"];   // was der Händler anbietet

function haendlerVerkaufen(id, alle) {
  const habe = Inv.menge(spieler.inventar, id);
  if (habe <= 0) return;
  const n = alle ? habe : 1;
  const preis = verkaufswert(id) * n;
  Inv.entfernen(spieler.inventar, id, n);
  spieler.silber = (spieler.silber || 0) + preis;
  if (spieler.ausruestung.waffe === id && Inv.menge(spieler.inventar, id) === 0) spieler.ausruestung.waffe = null;
  log(`💰 ${n}× ${ITEMS[id]?.name ?? id} verkauft (+${preis} Silber)`, "gut");
  speichern(); zeichnePanel(); zeichneHaendler();
}
function haendlerKaufen(id) {
  const preis = kaufpreis(id);
  if ((spieler.silber || 0) < preis) { log("Zu wenig Silber."); return; }
  const stap = ITEMS[id]?.stapelbar ?? false;
  if (!Inv.kannHinzufuegen(spieler.inventar, id, stap, BEUTEL_KAP, 1)) { log("Rucksack voll — kein Platz."); return; }
  spieler.silber -= preis;
  Inv.hinzufuegen(spieler.inventar, id, 1, stap);
  log(`🛒 ${ITEMS[id]?.name ?? id} gekauft (−${preis} Silber)`, "gut");
  speichern(); zeichnePanel(); zeichneHaendler();
}
function oeffneHaendler() {
  haendlerOffen = true; haendlerTab = "verkaufen";
  let el = document.getElementById("haendler");
  if (!el) { el = document.createElement("div"); el.id = "haendler"; document.body.appendChild(el); }
  el.style.cssText = "position:fixed;inset:0;z-index:150;display:flex;align-items:center;justify-content:center;background:rgba(6,7,8,.66);padding:14px;box-sizing:border-box";
  el.onclick = (e) => {
    if (e.target === el) { schliesseHaendler(); return; }
    const b = e.target.closest("[data-h]"); if (!b) return;
    const k = b.dataset.h;
    if (k === "zu") schliesseHaendler();
    else if (k === "tab") { haendlerTab = b.dataset.tab; zeichneHaendler(); }
    else if (k === "sell") haendlerVerkaufen(b.dataset.id, false);
    else if (k === "sellAll") haendlerVerkaufen(b.dataset.id, true);
    else if (k === "buy") haendlerKaufen(b.dataset.id);
  };
  zeichneHaendler();
}
function schliesseHaendler() {
  haendlerOffen = false;
  const el = document.getElementById("haendler"); if (el) el.remove();
  if (typeof welt !== "undefined" && welt) welt.menu = null;
}
function zeichneHaendler() {
  const el = document.getElementById("haendler"); if (!el) return;
  const silber = spieler.silber || 0;
  const tab = (id, name) => `<button data-h="tab" data-tab="${id}" style="flex:1;padding:9px;border:0;border-radius:9px;cursor:pointer;font-family:'Nunito',sans-serif;font-size:13px;font-weight:800;background:${haendlerTab === id ? "linear-gradient(180deg,#4a3a26,#33281a)" : "transparent"};color:${haendlerTab === id ? "#f0e7d6" : "#8f8069"}">${name}</button>`;
  const zeile = (id, rechts) => {
    const d = ITEMS[id] || {};
    return `<div style="display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:9px;background:#1e1610;border:1px solid #3a2c1e">
      <div style="width:30px;height:30px;flex:none;display:flex;align-items:center;justify-content:center">${itemSvg(id, 26) ?? d.icon ?? ""}</div>
      <div style="flex:1;min-width:0">${rechts.text}</div>${rechts.knoepfe}</div>`;
  };
  let inhalt = "";
  if (haendlerTab === "verkaufen") {
    const grp = {};
    for (const e of spieler.inventar) grp[e.id] = (grp[e.id] || 0) + e.menge;
    const ids = Object.keys(grp);
    inhalt = ids.length ? ids.map((id) => {
      const d = ITEMS[id] || {}; const n = grp[id]; const w = verkaufswert(id);
      return zeile(id, {
        text: `<div style="font-size:12.5px;font-weight:800;color:#f2e6cf">${d.name ?? id}</div><div style="font-size:10.5px;color:#8f8069;font-weight:700">${n}× · je ${w} Silber</div>`,
        knoepfe: `<button data-h="sell" data-id="${id}" style="flex:none;padding:7px 11px;border-radius:8px;border:2px solid #7a3d10;background:linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c);color:#2a1607;font-family:'Nunito',sans-serif;font-weight:900;font-size:12px;cursor:pointer">Verkaufen</button>${n > 1 ? `<button data-h="sellAll" data-id="${id}" style="flex:none;padding:7px 9px;border-radius:8px;border:1px solid #5a482e;background:rgba(230,188,82,.08);color:#e6bc52;font-family:'Nunito',sans-serif;font-weight:900;font-size:11px;cursor:pointer">Alle · ${w * n}</button>` : ""}`,
      });
    }).join("") : `<div style="text-align:center;color:#8f8069;font-weight:700;padding:24px">Dein Rucksack ist leer.</div>`;
  } else {
    inhalt = KAUF_ANGEBOT.map((id) => {
      const d = ITEMS[id] || {}; const p = kaufpreis(id); const leistbar = silber >= p;
      return zeile(id, {
        text: `<div style="font-size:12.5px;font-weight:800;color:#f2e6cf">${d.name ?? id}</div><div style="font-size:10.5px;color:#8f8069;font-weight:700">${p} Silber</div>`,
        knoepfe: `<button data-h="buy" data-id="${id}" style="flex:none;padding:7px 13px;border-radius:8px;border:2px solid ${leistbar ? "#7a3d10" : "#3a2f24"};background:${leistbar ? "linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c)" : "#241813"};color:${leistbar ? "#2a1607" : "#8a7d6c"};font-family:'Nunito',sans-serif;font-weight:900;font-size:12px;cursor:${leistbar ? "pointer" : "not-allowed"}">Kaufen</button>`,
      });
    }).join("");
  }
  el.innerHTML = `<div style="width:min(460px,100%);max-height:100%;box-sizing:border-box;display:flex;flex-direction:column;border:3px solid #0e0a07;border-radius:15px;background:linear-gradient(180deg,rgba(58,42,30,.98),rgba(28,20,16,.98));box-shadow:0 0 0 2px #4a3524,0 18px 44px rgba(0,0,0,.7);overflow:hidden">
    <div style="flex:none;display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #3a2c1e">
      <div style="width:36px;height:36px;flex:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 34%,#55402c,#2a1d13);border:2px solid #12100c;border-radius:9px;font-size:18px">🛒</div>
      <div style="flex:1;min-width:0"><h1 style="font-family:'Jersey 15',sans-serif;font-weight:400;font-size:24px;color:#efc04a;margin:0;line-height:1">Fahrender Händler</h1><div style="font-size:11px;color:#b6a488;margin-top:2px">Espenhain · kaufen &amp; verkaufen</div></div>
      <div style="flex:none;display:flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;background:rgba(230,188,82,.1);border:1px solid #4a3a26"><span style="width:16px;height:16px;border-radius:50%;background:#e6bc52;display:flex;align-items:center;justify-content:center;color:#2a1607;font-size:9px;font-weight:900">S</span><span id="hSilber" style="font-family:'Jersey 15',sans-serif;font-size:19px;color:#e6bc52">${silber}</span></div>
      <button data-h="zu" style="flex:none;width:34px;height:34px;border-radius:8px;border:2px solid #7a3d10;background:linear-gradient(180deg,#4a3a26,#33281a);color:#efc04a;font-weight:900;font-size:15px;cursor:pointer">✕</button>
    </div>
    <div style="flex:none;display:flex;gap:4px;padding:10px 14px 0">${tab("verkaufen", "Verkaufen")}${tab("kaufen", "Kaufen")}</div>
    <div style="flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:12px 14px 16px">${inhalt}</div>
  </div>`;
}
window.addEventListener("keydown", (e) => {
  if (haendlerOffen && (e.key === "Escape" || e.key === "Esc")) { e.stopPropagation(); schliesseHaendler(); }
}, true);

// ============================================================================
//  Lagerfeuer — Fleisch/Eier/Fisch braten und essen (heilt Leben)
// ============================================================================
let feuerOffen = false;
const KOCHEN = { rindfleisch: "gebratenes_fleisch", ei: "gekochtes_ei", moorschleie: "gebratener_fisch", sumpfhecht: "gebratener_fisch", schwarzaal: "gebratener_fisch" };
function kochen(rohId, alle) {
  const zielId = KOCHEN[rohId]; if (!zielId) return;
  const habe = Inv.menge(spieler.inventar, rohId); if (habe <= 0) return;
  const n = alle ? habe : 1;
  const stap = ITEMS[zielId]?.stapelbar ?? false;
  Inv.entfernen(spieler.inventar, rohId, n);           // 1:1 roh -> gekocht, kein Platzproblem
  for (let i = 0; i < n; i++) Inv.hinzufuegen(spieler.inventar, zielId, 1, stap);
  log(`🔥 ${n}× ${ITEMS[zielId]?.name ?? zielId} zubereitet`, "gut");
  speichern(); zeichnePanel(); zeichneFeuer();
}
function oeffneFeuer() {
  feuerOffen = true;
  let el = document.getElementById("feuer");
  if (!el) { el = document.createElement("div"); el.id = "feuer"; document.body.appendChild(el); }
  el.style.cssText = "position:fixed;inset:0;z-index:150;display:flex;align-items:center;justify-content:center;background:rgba(6,7,8,.66);padding:14px;box-sizing:border-box";
  el.onclick = (e) => {
    if (e.target === el) { schliesseFeuer(); return; }
    const b = e.target.closest("[data-f]"); if (!b) return;
    const k = b.dataset.f;
    if (k === "zu") schliesseFeuer();
    else if (k === "kochen") kochen(b.dataset.id, false);
    else if (k === "kochenAll") kochen(b.dataset.id, true);
    else if (k === "essen") essen(b.dataset.id);
  };
  zeichneFeuer();
}
function schliesseFeuer() {
  feuerOffen = false;
  const el = document.getElementById("feuer"); if (el) el.remove();
}
function zeichneFeuer() {
  const el = document.getElementById("feuer"); if (!el) return;
  const leben = welt ? welt.heldLeben : 0, lebenMax = welt ? welt.heldMax : 40;
  const zeile = (id, textHtml, knoepfe) => {
    const d = ITEMS[id] || {};
    return `<div style="display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:9px;background:#1e1610;border:1px solid #3a2c1e">
      <div style="width:30px;height:30px;flex:none;display:flex;align-items:center;justify-content:center">${itemSvg(id, 26) ?? d.icon ?? ""}</div>
      <div style="flex:1;min-width:0">${textHtml}</div>${knoepfe}</div>`;
  };
  // Rohes, das gekocht werden kann
  const roh = Object.keys(KOCHEN).filter((id) => Inv.menge(spieler.inventar, id) > 0);
  const brat = roh.length ? roh.map((id) => {
    const d = ITEMS[id] || {}, n = Inv.menge(spieler.inventar, id), z = ITEMS[KOCHEN[id]] || {};
    return zeile(id,
      `<div style="font-size:12.5px;font-weight:800;color:#f2e6cf">${d.name ?? id}</div><div style="font-size:10.5px;color:#8f8069;font-weight:700">${n}× · wird zu ${z.name ?? ""} (+${z.heilung ?? 0} ❤)</div>`,
      `<button data-f="kochen" data-id="${id}" style="flex:none;padding:7px 11px;border-radius:8px;border:2px solid #7a3d10;background:linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c);color:#2a1607;font-family:'Nunito',sans-serif;font-weight:900;font-size:12px;cursor:pointer">Zubereiten</button>${n > 1 ? `<button data-f="kochenAll" data-id="${id}" style="flex:none;padding:7px 9px;border-radius:8px;border:1px solid #5a482e;background:rgba(230,188,82,.08);color:#e6bc52;font-family:'Nunito',sans-serif;font-weight:900;font-size:11px;cursor:pointer">Alle</button>` : ""}`);
  }).join("") : `<div style="color:#8f8069;font-weight:700;padding:12px 4px">Kein rohes Fleisch, Ei oder Fisch dabei.</div>`;
  // Gekochtes zum Essen
  const gekocht = spieler.inventar.map((e) => e.id).filter((id, i, a) => a.indexOf(id) === i)
    .filter((id) => (ITEMS[id]?.heilung || 0) > 0);
  const essbar = gekocht.length ? gekocht.map((id) => {
    const d = ITEMS[id] || {}, n = Inv.menge(spieler.inventar, id);
    return zeile(id,
      `<div style="font-size:12.5px;font-weight:800;color:#f2e6cf">${d.name ?? id}</div><div style="font-size:10.5px;color:#8f8069;font-weight:700">${n}× · heilt +${d.heilung} Leben</div>`,
      `<button data-f="essen" data-id="${id}" style="flex:none;padding:7px 13px;border-radius:8px;border:2px solid #2f6a2a;background:linear-gradient(180deg,#7bd06a,#4e9e3f);color:#0e2408;font-family:'Nunito',sans-serif;font-weight:900;font-size:12px;cursor:pointer">Essen</button>`);
  }).join("") : `<div style="color:#8f8069;font-weight:700;padding:12px 4px">Noch nichts Gekochtes zum Essen.</div>`;
  el.innerHTML = `<div style="width:min(460px,100%);max-height:100%;box-sizing:border-box;display:flex;flex-direction:column;border:3px solid #0e0a07;border-radius:15px;background:linear-gradient(180deg,rgba(58,42,30,.98),rgba(28,20,16,.98));box-shadow:0 0 0 2px #4a3524,0 18px 44px rgba(0,0,0,.7);overflow:hidden">
    <div style="flex:none;display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #3a2c1e">
      <div style="width:36px;height:36px;flex:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 34%,#55402c,#2a1d13);border:2px solid #12100c;border-radius:9px;font-size:18px">🔥</div>
      <div style="flex:1;min-width:0"><h1 style="font-family:'Jersey 15',sans-serif;font-weight:400;font-size:24px;color:#efc04a;margin:0;line-height:1">Lagerfeuer</h1><div style="font-size:11px;color:#b6a488;margin-top:2px">braten &amp; essen — heilt dein Leben</div></div>
      <div style="flex:none;display:flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;background:rgba(104,194,88,.12);border:1px solid #2f6a2a"><span style="color:#68c258;font-size:13px;font-weight:900">❤</span><span id="fLeben" style="font-family:'Jersey 15',sans-serif;font-size:18px;color:#68c258">${leben}/${lebenMax}</span></div>
      <button data-f="zu" style="flex:none;width:34px;height:34px;border-radius:8px;border:2px solid #7a3d10;background:linear-gradient(180deg,#4a3a26,#33281a);color:#efc04a;font-weight:900;font-size:15px;cursor:pointer">✕</button>
    </div>
    <div style="flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:12px 14px 16px">
      <div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#efc04a;text-transform:uppercase;margin:2px 0 2px">Braten &amp; Kochen</div>${brat}
      <div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#68c258;text-transform:uppercase;margin:8px 0 2px">Essen</div>${essbar}
    </div>
  </div>`;
}
window.addEventListener("keydown", (e) => {
  if (feuerOffen && (e.key === "Escape" || e.key === "Esc")) { e.stopPropagation(); schliesseFeuer(); }
}, true);

// ============================================================================
//  Handwerkshaus — Häute gerben, Faden spinnen, Leder vernähen (Handwerk-Skill)
// ============================================================================
let werkstattOffen = false;
// Vorbereiten: Rohstoff -> Zwischenmaterial (kein Werkzeug nötig)
const WERK_VORBEREITEN = [
  { ausId: "leder", kosten: { rindhaut: 1 }, xp: 8, name: "Haut gerben", txt: "Rohe Haut → Leder" },
  { ausId: "faden", kosten: { federn: 3 }, xp: 6, name: "Faden spinnen", txt: "3 Federn → 1 Faden" },
];
// Nähen: braucht die Nähnadel (Werkzeug, wird nicht verbraucht) + Leder & Faden
const WERK_NAEHEN = [
  { ausId: "lederbeutel", kosten: { leder: 2, faden: 1 }, minLevel: 1, xp: 30 },
  { ausId: "lederwams", kosten: { leder: 4, faden: 2 }, minLevel: 3, xp: 60 },
];
const WERK_NADEL = "nadel";
// Wie oft lässt sich ein Rezept mit dem aktuellen Bestand herstellen?
function werkMachbar(kosten) {
  let n = Infinity;
  for (const [k, need] of Object.entries(kosten)) n = Math.min(n, Math.floor(Inv.menge(spieler.inventar, k) / need));
  return Number.isFinite(n) ? n : 0;
}
function werkVorbereiten(ausId, alle) {
  const r = WERK_VORBEREITEN.find((x) => x.ausId === ausId); if (!r) return;
  const moeglich = werkMachbar(r.kosten); if (moeglich <= 0) return;
  const n = alle ? moeglich : 1;
  const stap = ITEMS[ausId]?.stapelbar ?? false;
  if (!Inv.kannHinzufuegen(spieler.inventar, ausId, stap, BEUTEL_KAP, n)) { log("🎒 Rucksack voll — kein Platz."); return; }
  for (const [k, need] of Object.entries(r.kosten)) Inv.entfernen(spieler.inventar, k, need * n);
  Inv.hinzufuegen(spieler.inventar, ausId, n, stap);
  const e = erfahrungGeben(spieler, "handwerk", r.xp * n);
  log(`🧵 ${n}× ${ITEMS[ausId]?.name ?? ausId} hergestellt (+${r.xp * n} Handwerk-XP)`, "gut");
  if (e.aufgestiegen) log(`⬆ Handwerk ist jetzt Stufe ${e.level_nachher}!`, "auf");
  speichern(); zeichnePanel(); zeichneWerkstatt();
}
function werkNaehen(ausId) {
  const r = WERK_NAEHEN.find((x) => x.ausId === ausId); if (!r) return;
  if (spieler.skillLevel("handwerk") < r.minLevel) { log(`Braucht Handwerk Stufe ${r.minLevel}.`); return; }
  if (Inv.menge(spieler.inventar, WERK_NADEL) < 1) { log("Du brauchst eine 🪡 Nähnadel (beim Händler)."); return; }
  if (werkMachbar(r.kosten) <= 0) { log("Nicht genug Material."); return; }
  const stap = ITEMS[ausId]?.stapelbar ?? false;
  if (!Inv.kannHinzufuegen(spieler.inventar, ausId, stap, BEUTEL_KAP, 1)) { log("🎒 Rucksack voll — kein Platz."); return; }
  for (const [k, need] of Object.entries(r.kosten)) Inv.entfernen(spieler.inventar, k, need);
  Inv.hinzufuegen(spieler.inventar, ausId, 1, stap);
  const e = erfahrungGeben(spieler, "handwerk", r.xp);
  meldeAuftrag("handwerk", ausId, 1);
  log(`🪡 ${ITEMS[ausId]?.name ?? ausId} genäht (+${r.xp} Handwerk-XP)`, "gut");
  if (e.aufgestiegen) log(`⬆ Handwerk ist jetzt Stufe ${e.level_nachher}!`, "auf");
  speichern(); zeichnePanel(); zeichneWerkstatt();
}
function oeffneWerkstatt() {
  werkstattOffen = true;
  let el = document.getElementById("werkstatt");
  if (!el) { el = document.createElement("div"); el.id = "werkstatt"; document.body.appendChild(el); }
  el.style.cssText = "position:fixed;inset:0;z-index:150;display:flex;align-items:center;justify-content:center;background:rgba(6,7,8,.66);padding:14px;box-sizing:border-box";
  el.onclick = (e) => {
    if (e.target === el) { schliesseWerkstatt(); return; }
    const b = e.target.closest("[data-w]"); if (!b) return;
    const k = b.dataset.w;
    if (k === "zu") schliesseWerkstatt();
    else if (k === "mach") werkVorbereiten(b.dataset.id, false);
    else if (k === "machAll") werkVorbereiten(b.dataset.id, true);
    else if (k === "naeh") werkNaehen(b.dataset.id);
  };
  zeichneWerkstatt();
}
function schliesseWerkstatt() {
  werkstattOffen = false;
  const el = document.getElementById("werkstatt"); if (el) el.remove();
  if (typeof welt !== "undefined" && welt) welt.menu = null;
}
function zeichneWerkstatt() {
  const el = document.getElementById("werkstatt"); if (!el) return;
  const level = spieler.skillLevel("handwerk");
  const hatNadel = Inv.menge(spieler.inventar, WERK_NADEL) >= 1;
  const zeile = (id, textHtml, knoepfe) => {
    const d = ITEMS[id] || {};
    return `<div style="display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:9px;background:#1e1610;border:1px solid #3a2c1e">
      <div style="width:30px;height:30px;flex:none;display:flex;align-items:center;justify-content:center">${itemSvg(id, 26) ?? d.icon ?? ""}</div>
      <div style="flex:1;min-width:0">${textHtml}</div>${knoepfe}</div>`;
  };
  const knopf = (aktiv, data, label, gruen) => `<button ${data} style="flex:none;padding:7px 11px;border-radius:8px;border:2px solid ${aktiv ? (gruen ? "#2f6a2a" : "#7a3d10") : "#3a2f24"};background:${aktiv ? (gruen ? "linear-gradient(180deg,#7bd06a,#4e9e3f)" : "linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c)") : "#241813"};color:${aktiv ? (gruen ? "#0e2408" : "#2a1607") : "#8a7d6c"};font-family:'Nunito',sans-serif;font-weight:900;font-size:12px;cursor:${aktiv ? "pointer" : "not-allowed"}">${label}</button>`;
  const vor = WERK_VORBEREITEN.map((r) => {
    const moeglich = werkMachbar(r.kosten);
    const kostenTxt = Object.entries(r.kosten).map(([k, n]) => `${n}× ${ITEMS[k]?.name ?? k} (${Inv.menge(spieler.inventar, k)})`).join(" + ");
    return zeile(r.ausId,
      `<div style="font-size:12.5px;font-weight:800;color:#f2e6cf">${r.name}</div><div style="font-size:10.5px;color:#8f8069;font-weight:700">${kostenTxt}</div>`,
      knopf(moeglich > 0, `data-w="mach" data-id="${r.ausId}"`, "Herstellen") + (moeglich > 1 ? knopf(true, `data-w="machAll" data-id="${r.ausId}"`, `Alle · ${moeglich}`) : ""));
  }).join("");
  const naeh = WERK_NAEHEN.map((r) => {
    const d = ITEMS[r.ausId] || {};
    const lvOk = level >= r.minLevel, matOk = werkMachbar(r.kosten) > 0, machbar = lvOk && matOk && hatNadel;
    const kostenTxt = Object.entries(r.kosten).map(([k, n]) => { const ok = Inv.menge(spieler.inventar, k) >= n; return `<span style="color:${ok ? "#b6a488" : "#e0574a"}">${n}× ${ITEMS[k]?.name ?? k}</span>`; }).join(" + ");
    return zeile(r.ausId,
      `<div style="font-size:12.5px;font-weight:800;color:#f2e6cf">${d.name ?? r.ausId}</div><div style="font-size:10.5px;font-weight:700;margin-top:1px">${kostenTxt}</div><div style="font-size:10px;font-weight:800;margin-top:1px;color:${lvOk ? "#68c258" : "#e0574a"}">Handwerk Lv. ${r.minLevel} ${lvOk ? "✓" : "— fehlt"} · 🪡 ${hatNadel ? "Nadel ✓" : "Nadel fehlt"}</div>`,
      knopf(machbar, `data-w="naeh" data-id="${r.ausId}"`, "Nähen", true));
  }).join("");
  el.innerHTML = `<div style="width:min(460px,100%);max-height:100%;box-sizing:border-box;display:flex;flex-direction:column;border:3px solid #0e0a07;border-radius:15px;background:linear-gradient(180deg,rgba(58,42,30,.98),rgba(28,20,16,.98));box-shadow:0 0 0 2px #4a3524,0 18px 44px rgba(0,0,0,.7);overflow:hidden">
    <div style="flex:none;display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #3a2c1e">
      <div style="width:36px;height:36px;flex:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 34%,#55402c,#2a1d13);border:2px solid #12100c;border-radius:9px;font-size:18px">🧵</div>
      <div style="flex:1;min-width:0"><h1 style="font-family:'Jersey 15',sans-serif;font-weight:400;font-size:24px;color:#efc04a;margin:0;line-height:1">Handwerkshaus</h1><div style="font-size:11px;color:#b6a488;margin-top:2px">gerben · spinnen · vernähen</div></div>
      <div style="flex:none;display:flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;background:rgba(230,188,82,.1);border:1px solid #4a3a26"><span style="color:#efc04a;font-size:13px">🧵</span><span style="font-family:'Jersey 15',sans-serif;font-size:18px;color:#efc04a">Lv ${level}</span></div>
      <button data-w="zu" style="flex:none;width:34px;height:34px;border-radius:8px;border:2px solid #7a3d10;background:linear-gradient(180deg,#4a3a26,#33281a);color:#efc04a;font-weight:900;font-size:15px;cursor:pointer">✕</button>
    </div>
    <div style="flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:12px 14px 16px">
      <div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#efc04a;text-transform:uppercase;margin:2px 0 2px">Vorbereiten</div>${vor}
      <div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#68c258;text-transform:uppercase;margin:8px 0 2px">Nähen</div>${naeh}
      ${!hatNadel ? `<div style="font-size:10.5px;color:#9a8a70;font-weight:700;line-height:1.4;padding:4px 2px">Zum Nähen brauchst du eine 🪡 Nähnadel — die gibt es beim fahrenden Händler.</div>` : ""}
    </div>
  </div>`;
}
window.addEventListener("keydown", (e) => {
  if (werkstattOffen && (e.key === "Escape" || e.key === "Esc")) { e.stopPropagation(); schliesseWerkstatt(); }
}, true);

// ============================================================================
//  Tester-Feedback — Ideen/Fehler im Spiel melden -> Server-Protokoll (logs/tester-feedback.jsonl)
// ============================================================================
let feedbackOffen = false;
function sendeFeedback(art, text) {
  let name = "?"; try { name = (JSON.parse(localStorage.getItem("skaldenfeld-profil") || "null") || {}).name || "?"; } catch { }
  const eintrag = {
    zeit: new Date().toISOString(), art, text: String(text || "").slice(0, 2000), tester: name,
    gebiet: document.getElementById("ortsname")?.textContent || "",
    pos: welt && welt.held ? { x: Math.round(welt.held.x), y: Math.round(welt.held.y) } : { ...spielerTile },
    leben: welt ? welt.heldLeben : null, silber: spieler.silber || 0,
    geraet: (typeof navigator !== "undefined" && navigator.userAgent) || "",
  };
  try { fetch("/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(eintrag), keepalive: true }).catch(() => { }); } catch { }
}
function schliesseFeedback() {
  feedbackOffen = false;
  const el = document.getElementById("feedbackwin"); if (el) el.remove();
}
function oeffneFeedback() {
  feedbackOffen = true;
  let el = document.getElementById("feedbackwin");
  if (!el) { el = document.createElement("div"); el.id = "feedbackwin"; document.body.appendChild(el); }
  el.style.cssText = "position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;background:rgba(6,7,8,.66);padding:14px;box-sizing:border-box";
  let art = "idee";
  const artBtn = (k, label) => `<button data-fbart="${k}" style="flex:1;padding:8px;border-radius:9px;border:2px solid ${k === art ? "#7a3d10" : "#3a2f24"};background:${k === art ? "linear-gradient(180deg,#4a3a26,#33281a)" : "transparent"};color:${k === art ? "#f0e7d6" : "#8f8069"};font-family:'Nunito',sans-serif;font-weight:800;font-size:12.5px;cursor:pointer">${label}</button>`;
  el.innerHTML = `<div style="width:min(440px,100%);box-sizing:border-box;display:flex;flex-direction:column;gap:10px;border:3px solid #0e0a07;border-radius:15px;background:linear-gradient(180deg,rgba(58,42,30,.98),rgba(28,20,16,.98));box-shadow:0 0 0 2px #4a3524,0 18px 44px rgba(0,0,0,.7);padding:16px">
      <div style="display:flex;align-items:center;gap:10px">
        <div style="width:34px;height:34px;flex:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 34%,#55402c,#2a1d13);border:2px solid #12100c;border-radius:9px;font-size:17px">💡</div>
        <div style="flex:1;min-width:0"><h1 style="font-family:'Jersey 15',sans-serif;font-weight:400;font-size:22px;color:#efc04a;margin:0;line-height:1">Feedback melden</h1><div style="font-size:11px;color:#b6a488;margin-top:2px">Idee oder Fehler — wird protokolliert</div></div>
        <button data-fb="zu" style="flex:none;width:32px;height:32px;border-radius:8px;border:2px solid #7a3d10;background:linear-gradient(180deg,#4a3a26,#33281a);color:#efc04a;font-weight:900;font-size:14px;cursor:pointer">✕</button>
      </div>
      <div id="fbArten" style="display:flex;gap:6px">${artBtn("idee", "💡 Idee")}${artBtn("fehler", "🐞 Fehler")}${artBtn("sonstiges", "✎ Sonstiges")}</div>
      <textarea id="fbText" rows="5" placeholder="Beschreibe deine Idee oder was nicht funktioniert…" style="width:100%;box-sizing:border-box;resize:vertical;border-radius:9px;border:2px solid #3a2c1e;background:#191108;color:#f2e6cf;font-family:'Nunito',sans-serif;font-size:14px;padding:10px;line-height:1.4"></textarea>
      <button data-fb="senden" style="padding:11px;border-radius:10px;border:2px solid #2f6a2a;background:linear-gradient(180deg,#7bd06a,#4e9e3f);color:#0e2408;font-family:'Nunito',sans-serif;font-weight:900;font-size:14px;cursor:pointer">Absenden</button>
      <div id="fbHinweis" style="font-size:11px;font-weight:700;color:#8f8069;text-align:center;min-height:14px"></div>
    </div>`;
  const setzeArt = (k) => { art = k; [...el.querySelectorAll("[data-fbart]")].forEach((b) => { const on = b.dataset.fbart === art; b.style.border = "2px solid " + (on ? "#7a3d10" : "#3a2f24"); b.style.background = on ? "linear-gradient(180deg,#4a3a26,#33281a)" : "transparent"; b.style.color = on ? "#f0e7d6" : "#8f8069"; }); };
  el.onclick = (e) => {
    if (e.target === el) { schliesseFeedback(); return; }
    const ab = e.target.closest("[data-fbart]"); if (ab) { setzeArt(ab.dataset.fbart); return; }
    const b = e.target.closest("[data-fb]"); if (!b) return;
    if (b.dataset.fb === "zu") { schliesseFeedback(); return; }
    if (b.dataset.fb === "senden") {
      const t = document.getElementById("fbText").value.trim();
      if (!t) { document.getElementById("fbHinweis").textContent = "Bitte etwas eintippen."; return; }
      sendeFeedback(art, t);
      document.getElementById("fbHinweis").textContent = "Danke! Notiert. 🙏";
      setTimeout(schliesseFeedback, 900);
    }
  };
}
window.addEventListener("keydown", (e) => { if (feedbackOffen && (e.key === "Escape" || e.key === "Esc")) { e.stopPropagation(); schliesseFeedback(); } }, true);
// Schwebender Melde-Knopf (💡) unten links über der Zoom-Steuerung; erst nach Anmeldung sichtbar.
const feedbackBtn = document.createElement("button");
feedbackBtn.id = "feedbackBtn";
feedbackBtn.title = "Idee / Fehler melden";
feedbackBtn.textContent = "💡";
feedbackBtn.style.cssText = "position:fixed;z-index:16;left:calc(10px + var(--sal,0px));bottom:calc(56px + var(--sab,0px));width:40px;height:40px;border-radius:50%;border:1px solid #4a3a26;background:rgba(12,11,8,.82);color:#e6bc52;font-size:20px;line-height:1;cursor:pointer;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,.5);display:" + (weltAktiv ? "flex" : "none");
document.body.appendChild(feedbackBtn);
feedbackBtn.addEventListener("click", oeffneFeedback);

// ============================================================================
//  Gesperrtes Gebiet — Anforderungs-Dialog am Sperrtor, Freischalten gegen Zoll
// ============================================================================
let sperrOffen = false, sperrGebiet = null;
const GEGNER_NAME = { frostkriecher: "Frostkriecher", moorunke: "Moorunke", irrlicht: "Irrlicht", glutgeist: "Glutgeist", aschling: "Aschling", kuh: "Kuh", huhn: "Huhn" };
function sperrStatus(id) {
  const anf = (welt && welt.anforderungVon(id)) || {};
  const zeilen = []; let alle = true;
  if (anf.storySchritt) {
    const idx = Story.schrittIndex(anf.storySchritt);
    const ok = Story.erledigtSchritt(anf.storySchritt, spieler.fortschritt.story || 0);
    const k = Story.KAPITEL[idx];
    zeilen.push({ text: 'Story: „' + (k ? k.titel : anf.storySchritt) + '" abschließen', ok });
    if (!ok) alle = false;
  }
  for (const [k, v] of Object.entries(anf.skills || {})) {
    const lv = spieler.skillLevel(k), ok = lv >= v;
    zeilen.push({ text: skillName(k) + " Stufe " + v, ok, fort: lv + "/" + v });
    if (!ok) alle = false;
  }
  for (const [k, n] of Object.entries(anf.besiegt || {})) {
    const c = (spieler.fortschritt?.besiegt?.[k]) || 0, ok = c >= n;
    zeilen.push({ text: (GEGNER_NAME[k] || k) + " besiegen", ok, fort: Math.min(c, n) + "/" + n });
    if (!ok) alle = false;
  }
  if (anf.auftraege) {
    const c = spieler.fortschritt?.auftraege || 0, ok = c >= anf.auftraege;
    zeilen.push({ text: "Hallen-Aufträge abschließen", ok, fort: Math.min(c, anf.auftraege) + "/" + anf.auftraege });
    if (!ok) alle = false;
  }
  const zoll = []; let zollOk = true;
  for (const [k, n] of Object.entries(anf.zoll || {})) {
    const habe = k === "silber" ? (spieler.silber || 0) : Inv.menge(spieler.inventar, k);
    const ok = habe >= n;
    zoll.push({ id: k, need: n, habe, ok, name: k === "silber" ? "Silber" : (ITEMS[k]?.name || k) });
    if (!ok) zollOk = false;
  }
  return { anf, zeilen, alle, zoll, zollOk };
}
function sperrOeffnenAktion(id) {
  const st = sperrStatus(id);
  if (!st.alle) { log("Noch nicht alle Anforderungen erfüllt."); return; }
  if (!st.zollOk) { log("Zoll kann nicht bezahlt werden — es fehlt etwas."); return; }
  for (const z of st.zoll) { if (z.id === "silber") spieler.silber -= z.need; else Inv.entfernen(spieler.inventar, z.id, z.need); }
  welt.freischalten(id);
  log("🔥 " + (welt.gebiete.get(id)?.def.name || id) + " freigeschaltet — der Weg nach Norden ist offen!", "auf");
  speichern(); zeichnePanel();
  schliesseSperrDialog();
}
function schliesseSperrDialog() {
  sperrOffen = false; sperrGebiet = null;
  const el = document.getElementById("sperrwin"); if (el) el.remove();
  if (typeof welt !== "undefined" && welt) welt.menu = null;
}
function oeffneSperrDialog(id) {
  sperrOffen = true; sperrGebiet = id;
  let el = document.getElementById("sperrwin");
  if (!el) { el = document.createElement("div"); el.id = "sperrwin"; document.body.appendChild(el); }
  el.style.cssText = "position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;background:rgba(6,7,8,.66);padding:14px;box-sizing:border-box";
  el.onclick = (e) => {
    if (e.target === el) { schliesseSperrDialog(); return; }
    const b = e.target.closest("[data-sp]"); if (!b) return;
    if (b.dataset.sp === "zu") schliesseSperrDialog();
    else if (b.dataset.sp === "oeffnen") sperrOeffnenAktion(sperrGebiet);
  };
  zeichneSperrDialog();
}
function zeichneSperrDialog() {
  const el = document.getElementById("sperrwin"); if (!el || !sperrGebiet) return;
  const g = welt.gebiete.get(sperrGebiet);
  const st = sperrStatus(sperrGebiet);
  const zeile = (text, ok, fort) => `<div style="display:flex;align-items:center;gap:9px;padding:7px 10px;border-radius:9px;background:#1e1610;border:1px solid ${ok ? "#2f6a2a" : "#3a2c1e"}">
      <span style="flex:none;width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:#fff;background:${ok ? "#4e9e3f" : "#6a2c24"}">${ok ? "✓" : "!"}</span>
      <span style="flex:1;min-width:0;font-size:12.5px;font-weight:700;color:#f2e6cf">${text}</span>
      ${fort ? `<span style="flex:none;font-size:11.5px;font-weight:900;color:${ok ? "#68c258" : "#e0a24a"}">${fort}</span>` : ""}</div>`;
  const bedingungen = st.zeilen.map((z) => zeile(z.text, z.ok, z.fort)).join("");
  const zollZeilen = st.zoll.map((z) => zeile(`${z.name}: ${z.need}`, z.ok, `${z.habe}/${z.need}`)).join("");
  const bereit = st.alle && st.zollOk;
  const btn = st.alle
    ? `<button data-sp="oeffnen" style="padding:12px;border-radius:10px;border:2px solid ${bereit ? "#7a3d10" : "#3a2f24"};background:${bereit ? "linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c)" : "#241813"};color:${bereit ? "#2a1607" : "#8a7d6c"};font-family:'Nunito',sans-serif;font-weight:900;font-size:14px;cursor:${bereit ? "pointer" : "not-allowed"}">Zoll zahlen &amp; öffnen</button>`
    : `<div style="text-align:center;font-size:11.5px;font-weight:800;color:#e0a24a;padding:6px">Erfülle zuerst alle Anforderungen oben.</div>`;
  el.innerHTML = `<div style="width:min(440px,100%);max-height:100%;box-sizing:border-box;display:flex;flex-direction:column;border:3px solid #0e0a07;border-radius:15px;background:linear-gradient(180deg,rgba(58,42,30,.98),rgba(28,20,16,.98));box-shadow:0 0 0 2px #4a3524,0 18px 44px rgba(0,0,0,.7);overflow:hidden">
      <div style="flex:none;display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #3a2c1e">
        <div style="width:36px;height:36px;flex:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 34%,#7a3d10,#2a1d13);border:2px solid #12100c;border-radius:9px;font-size:18px">🔒</div>
        <div style="flex:1;min-width:0"><h1 style="font-family:'Jersey 15',sans-serif;font-weight:400;font-size:23px;color:#efc04a;margin:0;line-height:1">${g?.def.name || sperrGebiet}</h1><div style="font-size:11px;color:#b6a488;margin-top:2px">${g?.def.art || ""} · gesperrt</div></div>
        <button data-sp="zu" style="flex:none;width:34px;height:34px;border-radius:8px;border:2px solid #7a3d10;background:linear-gradient(180deg,#4a3a26,#33281a);color:#efc04a;font-weight:900;font-size:15px;cursor:pointer">✕</button>
      </div>
      <div style="flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:12px 14px 14px">
        <div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#efc04a;text-transform:uppercase;margin:2px 0 2px">Anforderungen</div>${bedingungen}
        <div style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#e0a24a;text-transform:uppercase;margin:8px 0 2px">Zoll am Tor</div>${zollZeilen}
        <div style="margin-top:10px">${btn}</div>
        <div style="font-size:10.5px;color:#8f8069;font-weight:700;line-height:1.4;margin-top:6px">Jenseits des Tors: Glutgeister, Glut- und Erzadern und die Glutfeste — ein besser ausgestattetes Dorf.</div>
      </div>
    </div>`;
}
window.addEventListener("keydown", (e) => { if (sperrOffen && (e.key === "Escape" || e.key === "Esc")) { e.stopPropagation(); schliesseSperrDialog(); } }, true);

// ============================================================================
//  Kolonie (Stufe 1) — Gebäude bauen, Siedler holen automatisch Holz
// ============================================================================
const BAU_LISTE = [
  { typ: "haus", name: "Haus", info: "Ein Siedler zieht ein.", kosten: { holz: 8 }, emoji: "🏠" },
  { typ: "holzhuette", name: "Holzfällerhütte", info: "Ein Siedler holt automatisch Holz.", kosten: { holz: 12 }, emoji: "🪓" },
  { typ: "lagerplatz", name: "Lagerplatz", info: "Ablage der Bewohner (+40 Kapazität).", kosten: { holz: 10, stein: 6 }, emoji: "📦" },
  { typ: "feuerstelle", name: "Lagerfeuer", info: "Fleisch & Eier braten.", kosten: { holz: 4, stein: 3 }, emoji: "🔥" },
  { typ: "koehlerei", name: "Köhlerei", info: "Holz zu Holzkohle schwelen.", kosten: { holz: 8, stein: 4 }, emoji: "🌫️" },
  { typ: "werkstatt", name: "Handwerkshaus", info: "Leder, Faden & Näharbeit.", kosten: { holz: 14 }, emoji: "🧵" },
  { typ: "haendler", name: "Handelsposten", info: "Kaufen & verkaufen.", kosten: { holz: 12 }, emoji: "🛒" },
  { typ: "schmelze", name: "Schmelzofen", info: "Erz zu Barren schmelzen.", kosten: { holz: 10, stein: 12 }, emoji: "🌡️" },
  { typ: "schmiede", name: "Schmiede", info: "Barren zu Werkzeug & Waffen.", kosten: { holz: 12, stein: 16 }, emoji: "⚒️" },
];
const ROH_ICON = { holz: "🪵", stein: "🪨" };
// Arbeit von Siedlern zählt dem Helden auf die Skills — aber nur ein Bruchteil (Mithelfen lohnt sich).
const ARBEITER_ANTEIL = 1 / 3;
const ARBEITER_XP = { holz: { skill: "holzfaellen", basis: 15 } };
// Verfügbar = Held-Rucksack + Kolonie-Lager, je Rohstoff.
function lagerBestand(id) { return Inv.menge(spieler.inventar, id) + (welt ? (welt.lager[id] || 0) : 0); }
function kostenOk(b) { return Object.entries(b.kosten).every(([id, n]) => lagerBestand(id) >= n); }
function kostenBadges(b) {
  return Object.entries(b.kosten).map(([id, n]) => {
    const ok = lagerBestand(id) >= n;
    return `<span style="font-weight:900;color:${ok ? "#68c258" : "#e0574a"}">${ROH_ICON[id] || "•"} ${n}</span>`;
  }).join('<span style="opacity:.4;margin:0 2px">·</span>');
}
function bauHinweis(an) {
  let el = document.getElementById("bauhinweis");
  if (!an) { el?.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "bauhinweis"; document.body.appendChild(el); }
  el.style.cssText = "position:fixed;left:50%;top:calc(58px + var(--sat,0px));transform:translateX(-50%);z-index:30;padding:8px 12px;border-radius:10px;border:2px solid #7a3d10;background:rgba(12,11,8,.92);color:#e6bc52;font-family:'Nunito',sans-serif;font-weight:800;font-size:13px;display:flex;gap:10px;align-items:center;box-shadow:0 4px 14px rgba(0,0,0,.5)";
  el.innerHTML = `🔨 Tippe eine freie Kachel zum Bauen <button data-bau="abbruch" style="padding:5px 10px;border-radius:8px;border:1px solid #6a2c24;background:rgba(224,87,74,.14);color:#e0574a;font-weight:800;cursor:pointer">Abbrechen</button>`;
  el.onclick = (e) => { if (e.target.closest('[data-bau="abbruch"]')) { if (welt) welt.bauModus = null; bauHinweis(false); } };
}
let bauMenuOffen = false;
function schliesseBauMenu() { bauMenuOffen = false; const el = document.getElementById("bauwin"); if (el) el.remove(); }
function oeffneBauMenu() {
  bauMenuOffen = true;
  let el = document.getElementById("bauwin");
  if (!el) { el = document.createElement("div"); el.id = "bauwin"; document.body.appendChild(el); }
  el.style.cssText = "position:fixed;inset:0;z-index:160;display:flex;align-items:center;justify-content:center;background:rgba(6,7,8,.66);padding:14px;box-sizing:border-box";
  const holz = lagerBestand("holz"), stein = lagerBestand("stein");
  const zeilen = BAU_LISTE.map((b) => {
    const ok = kostenOk(b);
    return `<button data-baut="${ok ? b.typ : ''}" style="display:flex;align-items:center;gap:10px;text-align:left;padding:9px 11px;border-radius:10px;border:1px solid ${ok ? "#3a2c1e" : "#2c2018"};background:#1e1610;cursor:${ok ? "pointer" : "not-allowed"};opacity:${ok ? 1 : .55}">
      <span style="font-size:22px;flex:none">${b.emoji}</span>
      <span style="flex:1;min-width:0"><span style="display:block;font-size:13.5px;font-weight:900;color:#f2e6cf">${b.name}</span><span style="display:block;font-size:11px;color:#8f8069;font-weight:700">${b.info}</span></span>
      <span style="flex:none;font-size:12px;white-space:nowrap">${kostenBadges(b)}</span></button>`;
  }).join("");
  el.innerHTML = `<div style="width:min(420px,100%);box-sizing:border-box;display:flex;flex-direction:column;gap:8px;border:3px solid #0e0a07;border-radius:15px;background:linear-gradient(180deg,rgba(58,42,30,.98),rgba(28,20,16,.98));box-shadow:0 0 0 2px #4a3524,0 18px 44px rgba(0,0,0,.7);padding:16px">
      <div style="display:flex;align-items:center;gap:10px">
        <div style="width:34px;height:34px;flex:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 34%,#55402c,#2a1d13);border:2px solid #12100c;border-radius:9px;font-size:17px">🔨</div>
        <div style="flex:1;min-width:0"><h1 style="font-family:'Jersey 15',sans-serif;font-weight:400;font-size:22px;color:#efc04a;margin:0;line-height:1">Bauen</h1><div style="font-size:11px;color:#b6a488;margin-top:2px">Verfügbar: 🪵 ${holz} Holz <span style="opacity:.5">·</span> 🪨 ${stein} Stein (Rucksack + Lager)</div></div>
        <button data-baut="zu" style="flex:none;width:32px;height:32px;border-radius:8px;border:2px solid #7a3d10;background:linear-gradient(180deg,#4a3a26,#33281a);color:#efc04a;font-weight:900;font-size:14px;cursor:pointer">✕</button>
      </div>
      ${zeilen}
      <div style="font-size:10.5px;color:#8f8069;font-weight:700;line-height:1.4;margin-top:2px">Die Welt ist Wildnis — dein Held sammelt 🪵 Holz (Bäume) und 🪨 Stein (Felsen), dann errichtet er Werkbänke. Öfen und Schmieden brauchen viel Stein. Ein Haus bringt einen Siedler; freie Siedler helfen beim Bauen und schaffen an Hütten automatisch Holz ins Lager.</div>
    </div>`;
  el.onclick = (e) => {
    if (e.target === el) { schliesseBauMenu(); return; }
    const b = e.target.closest("[data-baut]"); if (!b) return;
    const t = b.dataset.baut;
    if (t === "zu" || t === "") { if (t === "zu") schliesseBauMenu(); return; }
    schliesseBauMenu(); welt.starteBauModus(t); bauHinweis(true);
  };
}
window.addEventListener("keydown", (e) => { if ((bauMenuOffen || welt?.bauModus) && (e.key === "Escape" || e.key === "Esc")) { e.stopPropagation(); schliesseBauMenu(); if (welt) welt.bauModus = null; bauHinweis(false); } }, true);
const bauBtn = document.createElement("button");
bauBtn.id = "bauBtn"; bauBtn.title = "Bauen"; bauBtn.textContent = "🔨";
bauBtn.style.cssText = "position:fixed;z-index:16;left:calc(10px + var(--sal,0px));bottom:calc(102px + var(--sab,0px));width:40px;height:40px;border-radius:50%;border:1px solid #4a3a26;background:rgba(12,11,8,.82);color:#e6bc52;font-size:19px;line-height:1;cursor:pointer;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,.5);display:" + (weltAktiv ? "flex" : "none");
document.body.appendChild(bauBtn);
bauBtn.addEventListener("click", oeffneBauMenu);
// Kolonie-HUD (Lager Holz + Bevölkerung) unter dem Ortsnamen
const kolonieHud = document.createElement("div");
kolonieHud.id = "koloniehud";
// Rechts NEBEN dem ☰-Menüknopf (der liegt auf 10..50px, z-index 20) — sonst verdeckt er das Holz.
kolonieHud.style.cssText = "position:fixed;z-index:14;left:calc(58px + var(--sal,0px));top:calc(72px + var(--sat,0px));padding:5px 10px;border-radius:9px;border:1px solid #4a3a26;background:rgba(12,11,8,.7);color:#e6bc52;font-family:'Nunito',sans-serif;font-weight:800;font-size:12.5px;display:none;gap:8px;align-items:center;box-shadow:0 3px 10px rgba(0,0,0,.45)";
document.body.appendChild(kolonieHud);

const weltkarteEl = document.getElementById("weltkarte");
const hinweisEl = document.querySelector(".hinweis");
// macOS: Magic Mouse/Trackpad feuert staendig Wheel-Events -> Auto-Zoom. Dort per +/- steuern.
const _ua = (typeof navigator !== "undefined" && navigator.userAgent) || "";
const istMac = /Macintosh|Mac OS X/i.test(_ua);

welt = new Spielwelt({
  leinwand: cv,
  minikarte: document.getElementById("minikarte"),
  weltLeinwand: document.getElementById("weltLeinwand"),
  laufTempo: 4.8,
  radZoom: !istMac,
  zustand: gespeichert?.welt,
  onBeute: weltBeute,
  onBestand: weltBestand,
  onVerbrauch: weltVerbrauch,
  onKoehler: (info) => zeigeKoehlerDialog(info),
  onFeuer: () => oeffneFeuer(),
  onGesperrt: (id) => { oeffneSperrDialog(id); welt.pausiert = true; },
  onGebaut: (ok, typ, txt) => {
    if (ok) { log(`🔨 Baustelle „${txt}" abgesteckt — geh hin und bau sie (oder freie Arbeiter helfen).`, "auf"); speichern(); }
    else log(`⚒ Bau nicht möglich: ${txt}`);
    bauHinweis(false); zeichnePanel();
  },
  onArbeit: (job) => {
    const def = ARBEITER_XP[job]; if (!def) return;
    const xp = Math.max(1, Math.round(def.basis * ARBEITER_ANTEIL));   // z. B. 15 -> 5 (1/3)
    const e = erfahrungGeben(spieler, def.skill, xp);
    if (e.aufgestiegen) log(`⬆ ${skillName(def.skill)} ist jetzt Stufe ${e.level_nachher}! (deine Arbeiter helfen mit)`, "auf");
    zeichnePanel();
  },
  onMeldung: (txt) => {
    if (!hinweisEl) return;
    hinweisEl.textContent = txt; hinweisEl.style.color = "#e6bc52"; hinweisEl.style.fontWeight = "800";
    clearTimeout(hinweisEl._t); hinweisEl._t = setTimeout(() => { hinweisEl.textContent = ""; }, 2400);
  },
  onKarte: (an) => { if (weltkarteEl) weltkarteEl.classList.toggle("an", an); welt.pausiert = an || !document.getElementById("schmelzofen").hidden || !document.getElementById("schmiede").hidden; },
  onMenu: (art) => {
    if (art === "schmiede") { oeffneSchmiede(); welt.pausiert = true; }
    else if (art === "schmelze") { oeffneSchmelzofen(); welt.pausiert = true; }
    else if (art === "haendler") { oeffneHaendler(); welt.pausiert = true; }
    else if (art === "werkstatt") { oeffneWerkstatt(); welt.pausiert = true; }
    else { if (ofen) schliesseSchmelzofen(); if (schmiede) schliesseSchmiede(); if (haendlerOffen) schliesseHaendler(); if (werkstattOffen) schliesseWerkstatt(); welt.pausiert = welt.karteAn; }
  },
  onHud: (d) => {
    const on = document.getElementById("ortsname"); if (on) on.textContent = d.gebiet;
    if (subEl) { const zeit = d.tageszeit || d.gebietArt || ""; subEl.textContent = "Skaldenfeld" + (zeit ? " · " + zeit : ""); }
    // Leben/Kraft-Leiste (1:1 Prototyp; auf Handy Kurzform)
    const maxL = d.maxLeben || 40;
    const handy = window.innerWidth < 720;
    const lb = document.getElementById("lebenBar"); if (lb) lb.style.width = Math.round((d.leben || 0) / maxL * 100) + "%";
    const lw = document.getElementById("lebenWert"); if (lw) lw.textContent = handy ? String(d.leben || 0) : (d.leben || 0) + " / " + maxL;
    const kb = document.getElementById("kraftBar"); if (kb) kb.style.width = Math.max(0, Math.min(100, d.kraft || 0)) + "%";
    const kw = document.getElementById("kraftWert"); if (kw) kw.textContent = handy ? String(d.kraft || 0) : (d.kraft || 0) + " / 100";
    const kn = document.getElementById("kraftName"); if (kn) kn.textContent = handy ? "Þrek" : "Þrek · Kraft";
    localStorage.setItem(ZOOM_SPEICHER, welt.kam.zoom.toFixed(3));
    // Pause solange nicht angemeldet, ein Menue/Dialog oder die Weltkarte offen ist (faengt auch das Schliessen per X ab).
    welt.pausiert = !weltAktiv || welt.karteAn || koehlerOffen || haendlerOffen || feuerOffen || werkstattOffen || feedbackOffen || sperrOffen || bauMenuOffen || !document.getElementById("schmelzofen").hidden || !document.getElementById("schmiede").hidden;
    if (weltAktiv) pruefeStory(performance.now());
    const kh = document.getElementById("koloniehud");
    if (kh && d.kolonie) {
      if (d.kolonie.bevoelkerung > 0 || (welt.bauten && welt.bauten.length)) {
        kh.style.display = "flex";
        const voll = d.kolonie.lager >= d.kolonie.kapazitaet;
        kh.innerHTML = `🪵 ${d.kolonie.holz} <span style="opacity:.5">·</span> 🪨 ${d.kolonie.stein || 0} <span style="opacity:.5">·</span> <span style="color:${voll ? "#e0574a" : "#e6bc52"}">📦 ${d.kolonie.lager}/${d.kolonie.kapazitaet}</span> <span style="opacity:.5">·</span> 👥 ${d.kolonie.bevoelkerung}`;
      }
      else kh.style.display = "none";
    }
    if (welt.karteAn) weltkarteListen(d);
  },
});
welt.kam.zoom = zoom;   // gemerkten Zoom uebernehmen
welt.pausiert = !weltAktiv;   // bis zur Anmeldung ruht die Eingabe

// Weltkarten-Listen (entdeckte Orte + Auftraege) fuellen.
function weltkarteListen(d) {
  const ol = document.getElementById("wk-orte");
  if (ol) ol.innerHTML = d.orte.map((o) =>
    `<button class="ort" data-reise="${o.entdeckt ? o.id : ""}"><span class="p" style="background:${o.entdeckt ? o.farbe : "#2c2418"}"></span><span><span class="n" style="color:${o.entdeckt ? "#f0e7d6" : "#5c5347"}">${o.entdeckt ? o.name : "Unerforscht"}</span><span class="a">${o.entdeckt ? o.art : "erst betreten, dann reisebar"}</span></span></button>`).join("");
  const ql = document.getElementById("wk-quests");
  if (ql) ql.innerHTML = d.quests.map((q) =>
    `<button class="qb" data-quest="${q.id}"><span class="t">${q.titel}</span><span class="x">${q.text}</span></button>`).join("");
}
document.getElementById("zoomEin")?.addEventListener("click", () => welt.zoomen(1.18));
document.getElementById("zoomAus")?.addEventListener("click", () => welt.zoomen(1 / 1.18));
document.getElementById("weltkartebtn")?.addEventListener("click", () => welt.toggleKarte());
// Klick auf die Minikarte -> Spieler läuft zur angetippten Stelle.
document.getElementById("minikarte")?.addEventListener("click", (e) => {
  if (!welt) return;
  const r = e.currentTarget.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const px = (e.clientX - r.left) / r.width * 300;    // 300 = interne Canvasgröße
  const py = (e.clientY - r.top) / r.height * 300;
  welt.miniGeheZu(px, py);
});
document.getElementById("weltkarteZu")?.addEventListener("click", () => welt.schliesseKarte());
document.getElementById("weltLeinwand")?.addEventListener("click", (e) => welt.weltKlick(e));
document.getElementById("wkZoomEin")?.addEventListener("click", () => welt.karteZoomEin());
document.getElementById("wkZoomAus")?.addEventListener("click", () => welt.karteZoomAus());
document.getElementById("wkZoomAll")?.addEventListener("click", () => welt.karteZoomWeg());
document.getElementById("wk-orte")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-reise]"); if (b && b.dataset.reise) welt.reise(b.dataset.reise);
});
document.getElementById("wk-quests")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-quest]"); if (b) welt.waehleQuest(b.dataset.quest);
});
// Zustand regelmaessig sichern (Position/entdeckte Gebiete ueberleben den Reload).
const _weltSpeicher = setInterval(() => { if (welt) speichern(); }, 8000);
if (_weltSpeicher && typeof _weltSpeicher.unref === "function") _weltSpeicher.unref();

// Laufzeit-Wächter: erkennt Fehler + Zustandsverletzungen sofort beim Spielen und
// meldet sie an das Dev-Log (logs/laufzeitfehler.log) sowie ans Käfer-Abzeichen (Test).
const STAPELBAR = new Set(Object.keys(gegenstaende).filter((id) => gegenstaende[id] && gegenstaende[id].stapelbar));
starteWachter({
  test: istTest,
  schnappschuss: () => {
    if (!welt || !weltAktiv) return null;
    const hx = Math.round(welt.held.x), hy = Math.round(welt.held.y);
    return {
      inventar: spieler.inventar,
      kapazitaet: BEUTEL_KAP,
      stapelbar: STAPELBAR,
      leben: welt.heldLeben, maxLeben: welt.heldMax,
      kraft: welt.kraft, maxKraft: 100,
      tileGueltig: welt.pausiert ? true : welt.begehbar(hx, hy),
    };
  },
});

welt.start();
renderStory();   // Saga-Reiter: aktuelles Kapitel/Ziel anzeigen
// Auto-Login (Test/„angemeldet bleiben"): Intro ggf. gleich nach dem Start zeigen.
if (weltAktiv) evtlIntro();
