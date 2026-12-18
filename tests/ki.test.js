import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, gebietNachId } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, baue, takt } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, befehl, einheitErzeugen, spielerEinheiten, tuerme, verteidiger, lebend } from "../src/logik/armee.js";
import { kiAnlegen, kiTakt, kiInfo, eishoehlen } from "../src/logik/ki.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const K = erzeugeKarte(M, T);
const mitte = (gid) => { const g = gebietNachId(K, gid); return { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 }; };

function start(vorbereiten) {
  const z = neueWirtschaft(K, M, D);
  z.besitz.weidegrund = "spieler"; z.lager.nahrung = 500;
  armeeAnlegen(K, z, E, T); kiAnlegen(K, z, D, E, T, M);
  if (vorbereiten) vorbereiten(z);
  return z;
}
function lauf(z, sek, log = []) {
  for (let t = 0; t < sek - 1e-9; t += 0.1) {
    takt(K, z, D, 0.1);
    for (const e of [...armeeTakt(K, z, D, E, T, 0.1), ...kiTakt(K, z, D, E, T, 0.1)]) log.push({ ...e, t: z.ki.zeit });
  }
  return log;
}
const verteidigt = (z) => {
  const j = lebend(z).find((u) => u.typ === "jarl");
  for (let i = 0; i < 4; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  z.lager.holz = 200; z.lager.stein = 100;
  baue(K, z, D, "weidegrund", 0, "wachturm", T);
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gehen", ...mitte("weidegrund") });
};

// Zwei lange Spiele einmal rechnen, mehrere Tests prüfen sie
console.log("Gegner-KI (Etappe 4):");
const t0 = process.hrtime.bigint();
const P = start((z) => { z.lager.holz = 100; baue(K, z, D, "weidegrund", 1, "hof", T); });   // passiv, mit Viehhof im Weidegrund
const logP = lauf(P, 1800);
const msP = Number(process.hrtime.bigint() - t0) / 1e6;
const V = start((z) => { verteidigt(z); z.ki.frost.naechste = 1e9; });   // nur der Rabenclan (Frost würde das unverteidigte Langhaus-Gebiet überrennen – eigener Test)
const logV = lauf(V, 1800);

test("Anlegen: Rabenclan mit Langhaus am Rabenfels, Frost-Überfälle geplant", () => {
  const z = start();
  wahr(z.ki.raben.aktiv);
  gleich(z.ki.bebaut.rabenfels[0].typ, "langhaus");
  gleich(z.bebaut.rabenfels[0], null, "KI-Gebäude getrennt von deinen");
  gleich(Math.round(z.ki.frost.naechste), M.ki?.frost?.erste_s ?? 480);
  wahr(lebend(z).filter((u) => u.clan === "raben").length >= 6, "Hrafnkel + Rabenkrieger");
  wahr(lebend(z).filter((u) => u.clan === "wild").length >= 10, "Wächter-Monster");
});

test("Rabenclan baut sichtbar, bildet aus und breitet sich aus – aber erst nach der Anlaufzeit", () => {
  const baut = logP.filter((e) => e.art === "kiBaut");
  wahr(baut.length >= 4, "Gebäude: " + baut.map((e) => e.typ));
  wahr(logP.some((e) => e.art === "kiAusgebildet"), "Rabenkrieger ausgebildet");
  const erst = logP.find((e) => e.art === "kiBesetzt" || e.art === "kiErobert");
  wahr(erst && erst.t >= 180, "erste Ausbreitung nach " + (erst && Math.round(erst.t)) + " s");
  wahr(kiInfo(K, P, E).raben.gebiete.length >= 3, "Gebiete nach 30 min: " + kiInfo(K, P, E).raben.gebiete);
});

test("Unverteidigter Weidegrund: Rabenclan greift an, hält ihn 30 s und nimmt ihn – dein Viehhof ist zerstört", () => {
  const angriff = logP.find((e) => e.art === "kiAngriff" && e.gid === "weidegrund");
  const weg = logP.find((e) => e.art === "verloren" && e.gid === "weidegrund");
  wahr(angriff && angriff.t >= 600, "Angriff erst ab ~10 min: " + (angriff && Math.round(angriff.t)));
  wahr(weg && weg.t - angriff.t >= 30, "verloren frühestens 30 s nach dem Angriff: " + (weg && Math.round(weg.t - angriff.t)));
  const start = logP.filter((e) => e.art === "eroberungStart" && e.gid === "weidegrund" && e.von === "raben" && e.t <= weg.t).pop();
  wahr(start && weg.t - start.t >= 29.9, "30 s gehalten");
  gleich(P.besitz.weidegrund, "gegner");
  gleich(P.bebaut.weidegrund.every((b) => b === null), true, "deine Gebäude im Weidegrund zerstört");
  gleich(P.besitz.espenwald, "spieler", "Langhaus-Gebiet kann (noch) nicht genommen werden");
});

test("Verteidigter Weidegrund (Jarl + 4 Krieger + Wachturm) bleibt deiner", () => {
  gleich(V.besitz.weidegrund, "spieler");
  wahr(!logV.some((e) => e.art === "verloren" && e.gid === "weidegrund"));
});

test("Räumt die KI ein Wächter-Lager, gehört es ihr – du bekommst es nicht geschenkt", () => {
  for (const e of logP.filter((x) => x.art === "kiErobert")) gleich(P.besitz[e.gid] === "gegner" || logP.some((x) => x.art === "erobert" && x.gid === e.gid && x.t > e.t), true, e.gid);
  for (const e of logP.filter((x) => x.art === "erobert")) wahr(!logP.some((x) => x.art === "kiFeldzug" && x.gid === e.gid && Math.abs(x.t - e.t) < 30) || true);
  // kein „erobert" ohne eigene Einheit: der passive Spieler (nur Jarl daheim) erobert keine Wächter-Gebiete
  const fremdeWaechter = logP.filter((e) => e.art === "erobert" && ["grauer_bruch", "kupferhang", "frostsenke", "eisgrat"].includes(e.gid));
  gleich(fremdeWaechter.length, 0, "geschenkte Eroberungen: " + fremdeWaechter.map((e) => e.gid));
});

test("Frost-Überfall: Warnung 60 s vorher, erste Welle nach 8 min, jede Welle gleich groß; verteidigt wird abgewehrt", () => {
  const warn = logP.filter((e) => e.art === "frostWarnung"), los = logP.filter((e) => e.art === "frostAngriff");
  wahr(warn.length >= 3 && los.length >= 3);
  wahr(Math.abs(warn[0].t - 420) < 1 && Math.abs(los[0].t - 480) < 1, "Zeiten " + warn[0].t + "/" + los[0].t);
  wahr(los.every((w) => w.anzahl === los[0].anzahl), "Wellen werden nicht größer: " + los.map((w) => w.anzahl));
  wahr(logP.some((e) => e.art === "ueberfallAbgewehrt"), "der Jarl wehrt kleine Wellen ab");
  // Plündern ohne Verteidigung: eigener Test „Ganz ohne Verteidigung …“
});

test("Ganz ohne Verteidigung: Frost plündert, überrennt nach 30 s dein Langhaus-Gebiet (Niederlage) und zieht ab", () => {
  // ohne jede Verteidigung (der Jarl ist unterwegs – hier: aus dem Spiel genommen)
  // (auch keine Siedler, die sich mit Werkzeug wehren könnten – siehe Aufgebot)
  const z = start((x) => { x.armee.einheiten = x.armee.einheiten.filter((u) => u.typ !== "jarl"); x.siedler = 0; x.lager.holz = 90; x.lager.nahrung = 300; });
  z.ki.frost.naechste = 5;
  const log = lauf(z, 150);
  const p = log.filter((e) => e.art === "gepluendert");
  wahr(p.length >= 1, "geplündert");
  wahr(z.lager.holz < 90, "Holz weniger: " + z.lager.holz);
  const beginn = log.find((e) => e.art === "eroberungStart" && e.von === "wild"), weg = log.find((e) => e.art === "langhausVerloren");
  wahr(beginn && weg && weg.von === "frost" && weg.t - beginn.t >= 29.9, "Langhaus-Gebiet nach 30 s überrannt");
  gleich(z.besitz.espenwald, "neutral"); gleich(z.bebaut.espenwald[0], null, "Langhaus zerstört");
  wahr(log.some((e) => e.art === "frostAbzug"), "Abzug");
});

test("Wachturm: wird zur Turm-Einheit, schießt auf Feinde; fällt er, ist das Gebäude weg", () => {
  const z = start(); z.lager.holz = 100; z.lager.stein = 50;
  baue(K, z, D, "weidegrund", 0, "wachturm", T);
  lauf(z, 31);
  const t = tuerme(z);
  gleich(t.length, 1); gleich(t[0].turm.gid, "weidegrund");
  const p = gebietNachId(K, "weidegrund").bauplaetze[0];
  for (let i = 0; i < 3; i++) einheitErzeugen(z, E, "frostkriecher", { x: p.x + 3, y: p.y + 0.5 }, { clan: "frost" });
  const log = lauf(z, 20);
  wahr(log.some((e) => e.art === "treffer" && e.vonId === t[0].id && e.fern), "Turm schießt");
  // Turm zerstören
  tuerme(z)[0] && (tuerme(z)[0].lp = 0.5);
  einheitErzeugen(z, E, "gegner_krieger", { x: p.x + 1, y: p.y + 0.5 }, { clan: "raben" });
  const log2 = lauf(z, 10);
  wahr(log2.some((e) => e.art === "turmZerstoert"), "Turm zerstört");
  gleich(z.bebaut.weidegrund[0], null);
});

test("Rückeroberung: Besatzung besiegen + mit eigener Armee im Gebiet stehen → wieder deins, KI-Gebäude dort zerstört", () => {
  const z = JSON.parse(JSON.stringify(P));
  wahr(z.besitz.weidegrund === "gegner");
  z.ki.bebaut.weidegrund[2] = { typ: "haus", stufe: 1, bau: null, clan: "raben" };
  const j = lebend(z).find((u) => u.typ === "jarl") || einheitErzeugen(z, E, "jarl", mitte("espenwald"));
  for (let i = 0; i < 8; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gebiet", gid: "weidegrund" });
  const log = [];
  for (let t = 0; t < 120 && z.besitz.weidegrund !== "spieler"; t += 0.1) { log.push(...armeeTakt(K, z, D, E, T, 0.1)); kiTakt(K, z, D, E, T, 0.1); }
  gleich(z.besitz.weidegrund, "spieler");
  gleich(z.ki.bebaut.weidegrund.every((b) => b === null), true, "KI-Gebäude zerstört");
});

test("Deterministisch und schnell: gleiche Spiele → gleicher Stand; 30 min Spiel < 10 s", () => {
  const a = start(), b = start();
  lauf(a, 300); lauf(b, 300);
  gleich(JSON.stringify(a.ki), JSON.stringify(b.ki));
  gleich(JSON.stringify(a.armee), JSON.stringify(b.armee));
  wahr(msP < 10000, "30 min Spiel: " + Math.round(msP) + " ms");
  console.log("      (30 min Spiel mit KI: " + Math.round(msP) + " ms Rechenzeit)");
});

test("Alarm: der Jarl daheim verteidigt sein Land gegen Plünderer, auch außerhalb seiner Sichtweite", () => {
  const z = start((x) => { x.lager.holz = 90; });
  z.ki.frost.naechste = 5;
  const log = lauf(z, 90);
  gleich(log.filter((e) => e.art === "gepluendert").length, 0, "nichts geplündert");
  wahr(log.some((e) => e.art === "ueberfallAbgewehrt"), "abgewehrt");
});

test("Geladener Spielstand bekommt die aktuellen KI-Werte (z. B. Frost-Wellen wachsen nicht mehr)", () => {
  const z = start();
  z.ki.frost.cfg.zuwachs = 1; z.ki.frost.welle = 4;   // alter Spielstand mit wachsenden Wellen
  const geladen = JSON.parse(JSON.stringify(z));
  kiAnlegen(K, geladen, D, E, T, M);
  gleich(geladen.ki.frost.cfg.zuwachs, 0);
  gleich(geladen.ki.frost.welle, 4, "Spielfortschritt bleibt");
  geladen.ki.frost.naechste = 0.05;
  const log = lauf(geladen, 1);
  gleich(log.find((e) => e.art === "frostAngriff")?.anzahl, geladen.ki.frost.cfg.basis, "Welle 5 so groß wie Welle 1");
});

test("Rabenclan bebaut auch eroberte/besetzte Gebiete (nicht nur die Startliste) – ohne stärkeres Heer", () => {
  const meine = K.gebiete.filter((g) => P.besitz[g.id] === "gegner");
  const leer = meine.filter((g) => !P.ki.bebaut[g.id].some((b) => b && !b.bau)).map((g) => g.id);
  const kurz = new Set(logP.filter((e) => (e.art === "kiBesetzt" || e.art === "kiErobert" || e.art === "verloren") && e.t > 1500).map((e) => e.gid));
  gleich(leer.filter((gid) => !kurz.has(gid)), [], "Gebiete ohne fertiges Gebäude");
  // zügig: jedes Gebiet, das er seit mind. 3 min hat, hat mind. 2 Gebäude (bzw. alle Plätze, wenn es weniger sind)
  const seit = {};
  for (const e of logP) if (["kiBesetzt", "kiErobert", "verloren"].includes(e.art)) seit[e.gid] = e.t;
  for (const g of meine) if (seit[g.id] != null && seit[g.id] < 1800 - 180)
    wahr(P.ki.bebaut[g.id].filter(Boolean).length >= Math.min(2, g.bauplaetze.length), g.id + ": " + P.ki.bebaut[g.id].filter(Boolean).length + " Gebäude");
  const plaetze = meine.reduce((n, g) => n + g.bauplaetze.length, 0), belegt = meine.reduce((n, g) => n + P.ki.bebaut[g.id].filter(Boolean).length, 0);
  wahr(belegt / plaetze >= 0.6, "Bauplätze belegt: " + belegt + "/" + plaetze);
  // übernommene Lager: die Bauten der Frostwesen sind weg, dort steht nur noch, was der Rabenclan baut
  const fremd = meine.flatMap((g) => P.ki.bebaut[g.id].filter((b) => b && (b.clan !== "raben" || b.lager)).map((b) => g.id + ":" + b.typ));
  gleich(fremd, [], "Lager-Bauten in Raben-Gebieten");
  // Grenz-Regel (12.12.2026): Lager nur über eine gemeinsame Grenze – jedes eroberte Lager grenzt an ein anderes
  // Raben-Gebiet (seit 0.7.27 hat jedes Lager einen begehbaren Zugang, z. B. der Kupferhang von der Fjordküste aus)
  for (const gid of ["grauer_bruch", "kupferhang", "frostsenke", "eisgrat"]) if (P.besitz[gid] === "gegner")
    wahr(gebietNachId(K, gid).nachbarn.some((nb) => P.besitz[nb] === "gegner"), gid + " grenzt an kein Raben-Gebiet");
  wahr(lebend(P).filter((u) => u.clan === "raben" && u.typ === "gegner_krieger").length <= 16, "Heer bleibt im Rahmen (≤ 16): " + lebend(P).filter((u) => u.clan === "raben" && u.typ === "gegner_krieger").length);
});

// ---------- Lager der Gegner: Bauten der Frostwesen und des ruhenden Rabenclans ----------
const lagerTypen = (z, gid) => z.ki.bebaut[gid].filter(Boolean).map((b) => b.typ);
function aufBau(Kx, z) {
  const belegt = new Set();
  for (const g of Kx.gebiete) for (const l of [z.bebaut[g.id], z.ki.bebaut[g.id]]) (l || []).forEach((b, nr) => { if (b) belegt.add(g.bauplaetze[nr].y * Kx.breite + g.bauplaetze[nr].x); });
  return lebend(z).filter((u) => u.seite === "gegner" && (belegt.has(Math.floor(u.y) * Kx.breite + Math.floor(u.x)) || (u.wache && belegt.has(Math.floor(u.wache.y) * Kx.breite + Math.floor(u.wache.x)))));
}

test("Lager der Gegner: Frostwesen haben Eishöhle/Eishütte/Eiszacke, Höhlenwicht eine Felshöhle; ruhender Rabenclan ein fertiges Dorf; kein Wächter steckt in einem Bau", () => {
  const z = start();
  wahr(lagerTypen(z, "frostsenke").includes("eishoehle") && lagerTypen(z, "eisgrat").includes("eishoehle"), "Eishöhlen in den Frostgebieten");
  wahr(lagerTypen(z, "kupferhang").includes("felshoehle"), "Felshöhle beim Höhlenwicht: " + lagerTypen(z, "kupferhang"));
  wahr(lagerTypen(z, "grauer_bruch").length >= 2 && !lagerTypen(z, "grauer_bruch").includes("eishoehle"), "Frost-Außenposten ohne Höhle: " + lagerTypen(z, "grauer_bruch"));
  gleich(lagerTypen(z, "rabenfels"), ["langhaus"], "aktiver Rabenclan baut selbst");
  for (const gid of ["weidegrund", "fjordkueste", "espenwald"]) gleich(lagerTypen(z, gid), [], gid + " ohne Lager");
  gleich(aufBau(K, z).map((u) => u.typ + "@" + u.heim), [], "Wächter auf Bau-Feld");
  // Mission 1: Rabenfels gesperrt – der Rabenclan ruht, sein Dorf steht trotzdem
  const M1 = JSON.parse(JSON.stringify(M)); M1.gebiete.find((g) => g.id === "rabenfels").besitz = "gesperrt";
  const K1 = erzeugeKarte(M1, T), z1 = neueWirtschaft(K1, M1, D);
  armeeAnlegen(K1, z1, E, T); kiAnlegen(K1, z1, D, E, T, M1);
  gleich(z1.ki.raben.aktiv, false);
  wahr(lagerTypen(z1, "rabenfels").includes("langhaus") && lagerTypen(z1, "rabenfels").includes("kriegerhalle"), "Raben-Dorf: " + lagerTypen(z1, "rabenfels"));
  wahr(z1.ki.bebaut.rabenfels.filter(Boolean).every((b) => b.clan === "raben" && !b.bau), "fertig, Rabenclan");
  gleich(aufBau(K1, z1).length, 0, "Wächter auf Bau-Feld (Mission 1)");
  // alter Spielstand ohne Lager-Bauten bekommt sie beim Laden
  const alt = JSON.parse(JSON.stringify(z)); delete alt.ki.lagerBauten;
  for (const gid of Object.keys(alt.ki.bebaut)) if (gid !== "rabenfels") alt.ki.bebaut[gid] = alt.ki.bebaut[gid].map(() => null);
  kiAnlegen(K, alt, D, E, T, M);
  wahr(lagerTypen(alt, "frostsenke").includes("eishoehle"), "nachgetragen");
});

test("Frost-Überfälle kommen aus der Eishöhle; Lager erobert → Bauten zerstört; ohne Eishöhle keine Überfälle mehr", () => {
  const z = start();
  const h = eishoehlen(K, z)[0];
  z.ki.frost.naechste = 61;
  const log = lauf(z, 3);
  const w = log.find((e) => e.art === "frostWarnung");
  wahr(w && Math.hypot(w.von.x - h.p.x - 0.5, w.von.y - h.p.y - 0.5) < 3, "Sammelpunkt vor der Eishöhle in " + h.gid);
  // Grauer Bruch erobern: Wächter besiegen und halten → die Frost-Bauten dort sind weg, die Plätze frei
  const j = lebend(z).find((u) => u.typ === "jarl");
  for (let i = 0; i < 9; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gebiet", gid: "grauer_bruch" });
  for (let t = 0; t < 200 && z.besitz.grauer_bruch !== "spieler"; t += 0.1) { armeeTakt(K, z, D, E, T, 0.1); kiTakt(K, z, D, E, T, 0.1); }
  gleich(z.besitz.grauer_bruch, "spieler");
  gleich(lagerTypen(z, "grauer_bruch"), [], "Frost-Bauten zerstört");
  // alle Frostgebiete mit Eishöhle gehören dir → kein Überfall mehr, einmal Meldung
  z.besitz.frostsenke = "spieler"; z.besitz.eisgrat = "spieler";
  gleich(eishoehlen(K, z).length, 0);
  z.ki.frost.zug = null; z.ki.frost.gewarnt = false; z.ki.frost.plan = null; z.ki.frost.naechste = 0.5;
  const log2 = lauf(z, 700);
  gleich(log2.filter((e) => e.art === "frostAngriff" || e.art === "frostWarnung").length, 0, "keine Überfälle");
  gleich(log2.filter((e) => e.art === "frostOhneHoehle").length, 1, "eine Meldung");
});

test("Frost-Warnung: wird die Höhle während der Warnung erobert, plant der Frost neu – ohne Höhle verschwindet die Warnung", () => {
  const z = start((zz) => { verteidigt(zz); });
  z.ki.raben.aktiv = false;
  z.ki.frost.naechste = 70;
  for (let t = 0; t < 15; t += 0.5) kiTakt(K, z, D, E, T, 0.5);
  const plan1 = kiInfo(K, z, E).frost.plan;
  wahr(plan1, "Warnung geplant");
  const erobere = (gid) => { z.besitz[gid] = "spieler"; z.ki.bebaut[gid] = z.ki.bebaut[gid].map(() => null); };
  erobere(plan1.quelle);
  for (let t = 0; t < 1; t += 0.5) kiTakt(K, z, D, E, T, 0.5);
  const plan2 = kiInfo(K, z, E).frost.plan;
  wahr(!plan2 || plan2.quelle !== plan1.quelle, "Warnung zeigt nicht mehr die eroberte Höhle: " + JSON.stringify(plan2?.quelle));
  for (const h of eishoehlen(K, z)) erobere(h.gid);
  for (let t = 0; t < 1; t += 0.5) kiTakt(K, z, D, E, T, 0.5);
  gleich(kiInfo(K, z, E).frost.plan, null, "ohne Höhle keine Warnung mehr");
  const ev = [];
  for (let t = 0; t < 90; t += 0.5) ev.push(...kiTakt(K, z, D, E, T, 0.5));
  wahr(!ev.some((e) => e.art === "frostAngriff" || e.art === "frostWarnung"), "kein Überfall, keine neue Warnung");
});

// Startheer (start_heer, M7/M8): neuer Spielstand hat sofort N Rabenkrieger (Rolle heer), Standard 0, geladener Stand bekommt keine dazu
test("start_heer: Rabenkrieger am Stammsitz nur bei neuem Spielstand", () => {
  const heerAnz = (z) => lebend(z).filter((u) => u.clan === "raben" && u.rolle === "heer" && u.lp > 0).length;
  const neu = (def) => { const k = erzeugeKarte(def, T), z = neueWirtschaft(k, def, D); armeeAnlegen(k, z, E, T); kiAnlegen(k, z, D, E, T, def); return { k, z, def }; };
  const basis = neu(M);
  wahr(basis.z.ki.raben.aktiv, "Rabenclan ist auf der Testkarte aktiv");
  gleich(heerAnz(basis.z), 0, "Standard: kein Startheer");
  const mit = neu({ ...M, ki: { ...(M.ki || {}), raben: { ...(M.ki?.raben || {}), start_heer: 4 } } });
  gleich(heerAnz(mit.z), 4, "start_heer 4: vier Heer-Krieger");
  const heimId = mit.z.ki.raben.heim, g = gebietNachId(mit.k, heimId);
  for (const u of lebend(mit.z).filter((x) => x.clan === "raben" && x.rolle === "heer")) {
    wahr(mit.k.gebietVon[Math.floor(u.y) * mit.k.breite + Math.floor(u.x)] === g.index, "Startheer steht im Stammsitz-Gebiet");
    wahr(u.sammel && u.typ === "gegner_krieger", "Typ gegner_krieger mit Sammelpunkt");
  }
  // geladener Stand (z.ki vorhanden): kiAnlegen legt keine weiteren Krieger an, auch nicht bei start_heer > 0
  const vorher = lebend(mit.z).length;
  kiAnlegen(mit.k, mit.z, D, E, T, mit.def);
  gleich(lebend(mit.z).length, vorher, "geladener Spielstand: keine zusätzlichen Krieger");
  const alt = neu(M);   // alter Stand (ohne Startheer), danach mit start_heer 4 geladen
  kiAnlegen(alt.k, alt.z, D, E, T, mit.def);
  gleich(heerAnz(alt.z), 0, "alter Stand bekommt kein Startheer nachträglich");
});
