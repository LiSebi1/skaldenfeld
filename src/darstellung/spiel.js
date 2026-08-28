// Darstellungsschicht: Canvas-Karte, Figurbewegung (A*), Abbau und Kampf.
// Nutzt ausschließlich die reine Logik aus /logik und die Daten aus /daten.
// Regel 1 (Briefing): hier lebt ALLE Darstellung, die Logik weiß nichts davon.

import { SpielerDaten } from "../logik/spielerdaten.js";
import { fortschritt } from "../logik/levelkurve.js";
import { erfahrungGeben } from "../logik/skills.js";
import * as Inv from "../logik/inventar.js";
import * as Weg from "../logik/wegfindung.js";
import * as Kampf from "../logik/kampf.js";

const SPEICHER = "skaldenfeld-spielstand";
const TEMPO = 150; // Pixel pro Sekunde

// --- Daten laden ---
async function ladeJson(pfad) {
  const r = await fetch(pfad);
  if (!r.ok) throw new Error(`Konnte ${pfad} nicht laden`);
  return r.json();
}

const [karte, ressourcen, gegenstaende, skillsDef, monsterDef] = await Promise.all([
  ladeJson("./src/daten/karte.json"),
  ladeJson("./src/daten/ressourcen.json"),
  ladeJson("./src/daten/gegenstaende.json"),
  ladeJson("./src/daten/skills.json"),
  ladeJson("./src/daten/monster.json"),
]);

const KACHEL = karte.kachel;

// --- Spielstand ---
function laden() {
  try {
    const roh = localStorage.getItem(SPEICHER);
    if (!roh) return null;
    return JSON.parse(roh);
  } catch { return null; }
}
function speichern() {
  const stand = { spieler: spieler.toJSON(), tile: { ...spielerTile } };
  localStorage.setItem(SPEICHER, JSON.stringify(stand));
}

const gespeichert = laden();
const spieler = SpielerDaten.fromJSON(gespeichert?.spieler);
const spielerTile = gespeichert?.tile ?? { ...karte.start };

// --- Canvas ---
const cv = document.getElementById("karte");
const ctx = cv.getContext("2d");
cv.width = karte.breite * KACHEL;
cv.height = karte.hoehe * KACHEL;

// --- Figurzustand ---
const figur = {
  px: spielerTile.x * KACHEL + KACHEL / 2,
  py: spielerTile.y * KACHEL + KACHEL / 2,
  pfad: [],          // Liste kommender Kachel-Wegpunkte
  pending: null,     // was nach Ankunft passiert: {art:'abbau'|'kampf', ...}
};
let abbau = null;    // {knoten, tx, ty, start, dauer}
let kampf = null;    // Kampfzustand + Animationsfelder
const logZeilen = [];

// --- Hilfen ---
const mitte = (t) => t * KACHEL + KACHEL / 2;
const knotenAuf = (x, y) => karte.knoten.find((k) => k.x === x && k.y === y);
const gegnerAuf = (x, y) => (karte.gegner ?? []).find((g) => g.x === x && g.y === y);

function log(text, klasse = "") {
  logZeilen.unshift({ text, klasse });
  if (logZeilen.length > 40) logZeilen.pop();
  zeichnePanel();
}

// Nächstes begehbares Nachbarfeld eines Ziels, das für die Figur erreichbar ist.
function anlaufFeld(zx, zy) {
  const kandidaten = [{ x: zx, y: zy }, { x: zx + 1, y: zy }, { x: zx - 1, y: zy }, { x: zx, y: zy + 1 }, { x: zx, y: zy - 1 }];
  let bestes = null, besteLaenge = Infinity;
  for (const k of kandidaten) {
    if (!Weg.begehbar(karte.terrain, k.x, k.y)) continue;
    const w = Weg.findeWeg(karte.terrain, spielerTile, k);
    if (w.length > 0 && w.length < besteLaenge) { bestes = k; besteLaenge = w.length; }
  }
  return bestes;
}

function laufeZu(ziel) {
  const w = Weg.findeWeg(karte.terrain, spielerTile, ziel);
  if (w.length === 0) return false;
  figur.pfad = w.slice(1); // erstes Feld ist der aktuelle Standort
  return true;
}

// --- Eingabe ---
cv.addEventListener("click", (e) => {
  if (kampf) return; // während des Kampfes keine Bewegung
  const rect = cv.getBoundingClientRect();
  const skala = cv.width / rect.width;
  const tx = Math.floor(((e.clientX - rect.left) * skala) / KACHEL);
  const ty = Math.floor(((e.clientY - rect.top) * skala) / KACHEL);

  abbau = null;
  const g = gegnerAuf(tx, ty);
  const k = knotenAuf(tx, ty);

  if (g) {
    const anlauf = anlaufFeld(tx, ty);
    if (anlauf && laufeZu(anlauf)) figur.pending = { art: "kampf", gegner: g };
  } else if (k) {
    const anlauf = anlaufFeld(tx, ty);
    if (anlauf && laufeZu(anlauf)) figur.pending = { art: "abbau", knoten: k };
  } else if (Weg.begehbar(karte.terrain, tx, ty)) {
    figur.pending = null;
    laufeZu({ x: tx, y: ty });
  }
});

document.getElementById("reset").addEventListener("click", () => {
  if (confirm("Spielstand wirklich löschen und neu beginnen?")) {
    localStorage.removeItem(SPEICHER);
    location.reload();
  }
});

// --- Abbau starten/abschließen ---
function starteAbbau(knoten) {
  const def = ressourcen.knoten[knoten.typ];
  if (!def) return;
  if (spieler.skillLevel(def.skill) < def.skill_ab) {
    log(`${def.name}: braucht ${def.skill} ${def.skill_ab}.`);
    figur.pending = null;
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
  // Automatisch weiter abbauen (Kernschleife), bis der Spieler wegklickt.
  abbau = { ...abbau, start: performance.now() };
}

// --- Kampf ---
function starteKampf(gegnerFeld) {
  const mdef = monsterDef.monster[gegnerFeld.typ];
  if (!mdef) return;
  kampf = Kampf.neuerKampf(spieler, mdef, gegenstaende);
  kampf.gegnerFeld = gegnerFeld;
  kampf.naechsteRunde = performance.now() + 700;
  kampf.stoss = 0;      // Animations-Ausschlag
  kampf.stossWer = null;
  log(`⚔ Ein ${mdef.name} stellt sich dir!`, "auf");
}
function kampfSchritt(jetzt) {
  if (jetzt < kampf.naechsteRunde) return;
  const vorherGegnerHp = kampf.gegner_hp;
  Kampf.angreifen(kampf);
  const letzte = kampf.log[kampf.log.length - 1];
  kampf.stoss = 1;
  kampf.stossWer = kampf.gegner_hp < vorherGegnerHp && letzte?.wer === "spieler" ? "spieler" : letzte?.wer;
  kampf.naechsteRunde = jetzt + 700;

  if (kampf.vorbei) {
    if (kampf.sieg) {
      const b = Kampf.beuteVergeben(spieler, kampf.gegner, gegenstaende);
      log(`🏆 ${kampf.gegner.name} besiegt! +${kampf.gegner.erfahrung} Kampf-XP`, "gut");
      for (const t of b.beute) log(`  Beute: +${t.menge} ${gegenstaende[t.id]?.name ?? t.id}`, "gut");
      if (b.skill_ereignis.aufgestiegen) log(`⬆ Kampf ist jetzt Stufe ${b.skill_ereignis.level_nachher}!`, "auf");
    } else {
      log(`💀 Du wurdest bezwungen. Ruh dich in Espenhain aus.`);
    }
    speichern();
    setTimeout(() => { kampf = null; zeichnePanel(); }, 1100);
  }
}

// --- Aktualisierung (dt in Sekunden) ---
function aktualisiere(dt, jetzt) {
  if (kampf) { kampfSchritt(jetzt); return; }

  // Bewegung entlang des Pfades
  if (figur.pfad.length > 0) {
    const ziel = figur.pfad[0];
    const zx = mitte(ziel.x), zy = mitte(ziel.y);
    const dx = zx - figur.px, dy = zy - figur.py;
    const dist = Math.hypot(dx, dy);
    const schritt = TEMPO * dt;
    if (dist <= schritt) {
      figur.px = zx; figur.py = zy;
      spielerTile.x = ziel.x; spielerTile.y = ziel.y;
      figur.pfad.shift();
      if (figur.pfad.length === 0) ankunft();
    } else {
      figur.px += (dx / dist) * schritt;
      figur.py += (dy / dist) * schritt;
    }
    return;
  }

  // Am Ziel: laufender Abbau?
  if (abbau && jetzt - abbau.start >= abbau.dauer) schliesseAbbauAb();
}

function ankunft() {
  if (!figur.pending) return;
  const p = figur.pending;
  figur.pending = null;
  if (p.art === "abbau") starteAbbau(p.knoten);
  else if (p.art === "kampf") starteKampf(p.gegner);
}

// --- Zeichnen der Karte ---
const FARBE = { 0: "#3a4a2a", 1: "#2f4024", 2: "#4a4a52", 3: "#274a5e" };
function zeichneKarte(jetzt) {
  for (let y = 0; y < karte.hoehe; y++) {
    for (let x = 0; x < karte.breite; x++) {
      const t = karte.terrain[y][x];
      ctx.fillStyle = FARBE[t] ?? "#000";
      ctx.fillRect(x * KACHEL, y * KACHEL, KACHEL, KACHEL);
      ctx.strokeStyle = "rgba(0,0,0,.18)";
      ctx.strokeRect(x * KACHEL + .5, y * KACHEL + .5, KACHEL, KACHEL);
      if (t === 1) zeichneEmoji("🌲", x, y, 26, .9);
      if (t === 2) zeichneEmoji("⛰️", x, y, 24, .8);
    }
  }
  // Rohstoffknoten
  for (const k of karte.knoten) {
    const def = ressourcen.knoten[k.typ];
    zeichneEmoji(def?.icon ?? "❓", k.x, k.y, 26, 1);
  }
  // Gegner
  for (const g of karte.gegner ?? []) {
    if (kampf && kampf.gegnerFeld === g) continue;
    const mdef = monsterDef.monster[g.typ];
    zeichneEmoji(mdef?.icon ?? "❓", g.x, g.y, 26, 1);
  }
  // laufender Abbau: Fortschrittsring am Knoten
  if (abbau) {
    const anteil = Math.min(1, (jetzt - abbau.start) / abbau.dauer);
    ring(mitte(abbau.knoten.x), mitte(abbau.knoten.y) - 4, 16, anteil, "#68c258");
  }
}

function zeichneEmoji(z, tx, ty, groesse, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${groesse}px serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(z, mitte(tx), mitte(ty) + 1);
  ctx.restore();
}

function ring(cx, cy, r, anteil, farbe) {
  ctx.save();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,.5)";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = farbe;
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + anteil * Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function zeichneFigur() {
  // Schatten
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(figur.px, figur.py + 12, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Körper
  ctx.font = "28px serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("🧑‍🌾", figur.px, figur.py);
}

function zeichneKampf(jetzt) {
  // abklingender Stoß
  kampf.stoss = Math.max(0, kampf.stoss - 0.06);
  const versatz = kampf.stoss * 14;
  ctx.fillStyle = "rgba(10,8,6,.72)";
  ctx.fillRect(0, 0, cv.width, cv.height);

  const gy = cv.height / 2;
  const sx = cv.width * 0.30 + (kampf.stossWer === "spieler" ? versatz : 0);
  const gx = cv.width * 0.70 - (kampf.stossWer === "gegner" ? versatz : 0);

  // Spieler
  zeichneKaempfer("🧑‍🌾", sx, gy, kampf.spieler_hp, kampf.spieler_max, "Du", "#e05a4a");
  // Gegner
  zeichneKaempfer(kampf.gegner.icon ?? "👹", gx, gy, kampf.gegner_hp, kampf.gegner_max, kampf.gegner.name, "#e05a4a");

  // Trefferblitz
  if (kampf.stoss > 0.5 && kampf.stossWer) {
    const tx = kampf.stossWer === "spieler" ? gx : sx;
    ctx.fillStyle = `rgba(255,157,60,${kampf.stoss})`;
    zeichneEmojiAbs("💥", tx, gy - 30, 26);
  }
}
function zeichneKaempfer(icon, x, y, hp, max, name, farbe) {
  zeichneEmojiAbs(icon, x, y, 54);
  const bw = 90, bh = 9, bx = x - bw / 2, by = y - 52;
  ctx.fillStyle = "#100d0b"; ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = farbe; ctx.fillRect(bx, by, bw * Math.max(0, hp / max), bh);
  ctx.strokeStyle = "#000"; ctx.strokeRect(bx + .5, by + .5, bw, bh);
  ctx.fillStyle = "#f0e7d6"; ctx.font = "bold 12px Nunito"; ctx.textAlign = "center";
  ctx.fillText(`${name}  ${Math.max(0, hp)}/${max}`, x, by - 6);
}
function zeichneEmojiAbs(z, x, y, groesse) {
  ctx.font = `${groesse}px serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(z, x, y);
}

// --- Panel (Skills, Inventar, Log) ---
function zeichnePanel() {
  const skillsEl = document.getElementById("skills");
  skillsEl.innerHTML = skillsDef.skills.map((s) => {
    const f = fortschritt(spieler.skillErfahrung(s.id));
    const prozent = Math.round(f.anteil * 100);
    return `<div class="skill">
      <div class="sic">${s.icon}</div>
      <div class="body">
        <div class="zeile"><span>${s.name}</span><span class="lv">Stufe ${f.level}</span></div>
        <div class="bar"><i style="width:${prozent}%"></i></div>
      </div></div>`;
  }).join("");

  const invEl = document.getElementById("inventar");
  const slots = [...spieler.inventar];
  while (slots.length < 8) slots.push(null);
  invEl.innerHTML = slots.map((e) => {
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
  ctx.clearRect(0, 0, cv.width, cv.height);
  zeichneKarte(jetzt);
  zeichneFigur();
  if (kampf) zeichneKampf(jetzt);
  requestAnimationFrame(schleife);
}

document.getElementById("ortsname").textContent = karte.name;
log("Willkommen in Espenhain. Deine Saga beginnt.", "auf");
zeichnePanel();
requestAnimationFrame(schleife);
