import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, gebietNachId } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, baue, takt } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, befehl, einheitErzeugen, spielerEinheiten, lebend, verteidiger, wegDurchFremdes, wegeDurchFremdes } from "../src/logik/armee.js";
import { kiAnlegen, kiTakt } from "../src/logik/ki.js";
import * as MI from "../src/logik/mission.js";

// Grenz-Regel: Rabenclan und Frost-Überfälle ziehen nur durch ihr eigenes Land und von dort über die gemeinsame
// Grenze ins Ziel – nie quer durch dritte Gebiete. Geprüft wird das Verhalten in der Simulation, nicht die Umsetzung.
const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const K = erzeugeKarte(M, T);
const mitte = (gid) => { const g = gebietNachId(K, gid); return { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 }; };
const gebietVon = (u) => { const i = K.gebietVon[Math.floor(u.y) * K.breite + Math.floor(u.x)]; return i >= 0 ? K.gebiete[i].id : null; };

function start(vorbereiten) {
  const z = neueWirtschaft(K, M, D);
  z.besitz.weidegrund = "spieler"; z.lager.nahrung = 500;
  armeeAnlegen(K, z, E, T); kiAnlegen(K, z, D, E, T, M);
  if (vorbereiten) vorbereiten(z);
  return z;
}
const frostLand = (z) => new Set(K.gebiete.filter((g) => (z.ki.bebaut[g.id] || []).some((b) => b?.clan === "frost")).map((g) => g.id));
const verteidigt = (z) => {
  const j = lebend(z).find((u) => u.typ === "jarl");
  for (let i = 0; i < 4; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  z.lager.holz = 200; z.lager.stein = 100;
  baue(K, z, D, "weidegrund", 0, "wachturm", T);
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gehen", ...mitte("weidegrund") });
};

// Simulation in 0,1-s-Schritten; jede Sekunde wird festgehalten, wo Rabenclan und Frost-Trupps stehen
function lauf(z, sek) {
  const log = [], verstoesse = { raben: [], frost: [] }, alt = new Map();
  let eigenAlt = { raben: new Set(), frost: new Set() };
  for (let t = 0, n = 0; t < sek - 1e-9; t += 0.1, n++) {
    takt(K, z, D, 0.1);
    for (const e of [...armeeTakt(K, z, D, E, T, 0.1), ...kiTakt(K, z, D, E, T, 0.1)]) log.push({ ...e, t: z.ki.zeit });
    if (n % 10 !== 0) continue;
    const eigen = { raben: new Set(K.gebiete.filter((g) => z.besitz[g.id] === "gegner").map((g) => g.id)), frost: frostLand(z) };
    const ziele = { raben: new Set([z.ki.raben.feldzug?.gid, ...Object.keys(z.eroberung || {})].filter(Boolean)), frost: new Set([z.ki.frost.zug?.ziel].filter(Boolean)) };
    for (const u of lebend(z)) {
      const seite = u.clan === "raben" && u.seite !== "spieler" ? "raben" : u.rolle === "ueberfall" && u.seite !== "spieler" ? "frost" : null;
      if (!seite || u.lp <= 0) continue;
      const g = gebietVon(u), vor = alt.get(u.id);
      alt.set(u.id, g);
      if (!vor || vor === g || !g) continue;
      const mein = (gid) => eigen[seite].has(gid) || eigenAlt[seite].has(gid);
      // erlaubt: ins eigene Land, direkt aus dem eigenen Land über die Grenze, oder zwischen Zielgebieten der laufenden Eroberung
      const erlaubt = mein(g) || mein(vor) || (ziele[seite].has(g) && ziele[seite].has(vor));
      if (!erlaubt) verstoesse[seite].push(`${Math.round(z.ki.zeit)} s ${u.typ}#${u.id}: ${vor} -> ${g} (Ziel ${[...ziele[seite]]}, Land ${[...eigen[seite]]})`);
    }
    eigenAlt = eigen;
  }
  return { log, verstoesse };
}

console.log("Grenz-Regel (Gegner nur durchs eigene Land):");
const P = start((z) => { z.lager.holz = 100; baue(K, z, D, "weidegrund", 1, "hof", T); });   // passiv
const rP = lauf(P, 1800);
const V = start(verteidigt);                                                                   // verteidigt, Frost aktiv
const rV = lauf(V, 1200);
// reicher, früher Rabenclan (viel Lager, sofort Ausbreitung): viele Übernahmen hintereinander – hier zeigt sich die Pause
const R = start((z) => { z.ki.frost.naechste = 1e9; Object.assign(z.ki.raben.lager, { holz: 900, stein: 900, nahrung: 900, silber: 900 }); z.besitz.weidegrund = "neutral"; z.ki.raben.cfg.erweitern_ab_s = 0; z.ki.raben.naechsterAngriff = 0; });
const rR = lauf(R, 1500);
const alleLogs = [...rP.log, ...rV.log, ...rR.log];
if (process.env.GZ_DEBUG) console.log(rR.log.filter((e) => /^ki(Besetzt|Erobert|Feldzug|Angriff)|verloren/.test(e.art)).map((e) => Math.round(e.t) + " " + e.art + " " + e.gid).join(" / "));

test("Rabenclan zieht nie quer durch dritte Gebiete (passiver Spieler, 30 min)", () => {
  wahr(rP.log.some((e) => e.art === "kiFeldzug" || e.art === "kiAngriff" || e.art === "kiBesetzt"), "es gab Ausbreitung");
  gleich(rP.verstoesse.raben.length, 0, "Verstöße: " + rP.verstoesse.raben.slice(0, 5).join(" | "));
});

test("Rabenclan zieht nie quer durch dritte Gebiete (verteidigter Spieler, 20 min)", () => {
  gleich(rV.verstoesse.raben.length, 0, "Verstöße: " + rV.verstoesse.raben.slice(0, 5).join(" | "));
});

test("Rabenclan zieht nie quer durch dritte Gebiete (früh ausbreitend, 25 min)", () => {
  wahr(rR.log.filter((e) => e.art === "kiBesetzt").length >= 3, "es gab mehrere Besetzungen");
  gleich(rR.verstoesse.raben.length, 0, "Verstöße: " + rR.verstoesse.raben.slice(0, 5).join(" | "));
});

test("Frost-Trupps (Überfall) ziehen nur durch Frostland zum Ziel (beide Läufe)", () => {
  wahr(alleLogs.some((e) => e.art === "frostAngriff"), "es gab Überfälle");
  gleich(rP.verstoesse.frost.length + rV.verstoesse.frost.length, 0, "Verstöße: " + [...rP.verstoesse.frost, ...rV.verstoesse.frost].slice(0, 5).join(" | "));
});

test("Pause: nach jeder Übernahme mindestens 90 s bis zum nächsten Feldzug/Angriff/Besetzen", () => {
  for (const log of [rP.log, rV.log, rR.log]) {
    const uebern = log.filter((e) => ["kiBesetzt", "kiErobert", "verloren"].includes(e.art));
    const neu = log.filter((e) => ["kiFeldzug", "kiAngriff", "kiBesetzt"].includes(e.art));
    for (const n of neu) {
      const davor = uebern.filter((e) => e.t < n.t - 1e-6 || (e.t === n.t && e !== n)).pop();
      if (davor) wahr(n.t - davor.t >= 89.9, `${n.art} ${n.gid} nur ${Math.round(n.t - davor.t)} s nach ${davor.art} ${davor.gid}`);
    }
  }
  wahr(rR.log.filter((e) => ["kiBesetzt", "kiErobert"].includes(e.art)).length >= 3, "mehrere Übernahmen, sonst prüft das nichts");
});

test("Frost-Überfälle zielen nur auf Spielergebiete, die direkt an Frostland grenzen", () => {
  const z = start();
  const frost = frostLand(z);
  const ev = alleLogs.filter((e) => e.art === "frostWarnung" || e.art === "frostAngriff");
  wahr(ev.length >= 4, "Ereignisse: " + ev.length);
  for (const e of ev) {
    wahr((gebietNachId(K, e.ziel).nachbarn || []).some((nb) => frost.has(nb)), `${e.art}: ${e.ziel} grenzt nicht an Frostland (${[...frost]})`);
  }
});

test("Gegenprobe: deine Armee darf weiter durch dritte Gebiete marschieren", () => {
  const z = start((x) => { x.ki.frost.naechste = 1e9; x.ki.raben.aktiv = false; x.besitz.weidegrund = "neutral"; });
  const ziel = "fjordkueste";   // nicht Nachbar des Startgebiets Espenwald: der Weg führt über Dritte (Weidegrund/Kupferhang)
  const u = spielerEinheiten(z)[0];
  const start0 = gebietVon(u), besucht = new Set([start0]);
  befehl(K, z, E, T, [u.id], { art: "gehen", ...mitte(ziel) });
  for (let t = 0; t < 300; t += 0.1) { takt(K, z, D, 0.1); armeeTakt(K, z, D, E, T, 0.1); besucht.add(gebietVon(u)); }
  wahr(besucht.size >= 3, "durchquerte Gebiete: " + [...besucht]);
  wahr(besucht.has(ziel), "Ziel " + ziel + " erreicht, besucht " + [...besucht]);
});

// ---------- Mission 5 (Gluttal): Marschweg über eigenes Land, Verteidiger bleiben an der Grenze (Wunsch 14.12.2026) ----------
function m5() {
  const KA = lies("../src/daten/kampagne.json"), mid = MI.alleMissionen(KA).find((m) => m.nr === 5).id, m = MI.missionNach(KA, mid);
  const def = MI.missionsKarte(KA, mid, lies("../src/daten/karten/" + m.karte + ".json")), karte = erzeugeKarte(def, T);
  const z = neueWirtschaft(karte, def, D); armeeAnlegen(karte, z, E, T);
  const gid = (u) => { const i = karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)]; return i >= 0 ? karte.gebiete[i].id : null; };
  const mi = (id) => { const g = gebietNachId(karte, id); return { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 }; };
  return { karte, z, gid, mi };
}

test("Mission 5: Deine Truppe läuft zu deinem Gebiet über dein Land – nicht abkürzend durch ein neutrales Gebiet (Glutweide)", () => {
  const { karte, z, gid, mi } = m5();
  // dir gehört alles außer der Glutweide (neutral, leer), dem Rabenland und der Glutspalte; keine Gegner unterwegs
  for (const g of karte.gebiete) if (g.id !== "glutweide" && z.besitz[g.id] !== "gesperrt" && z.besitz[g.id] !== "gegner") z.besitz[g.id] = "spieler";
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.seite === "spieler");
  const j = z.armee.einheiten.find((u) => u.typ === "jarl"), start = mi("aschenwald"), ziel = mi("erzschlund");
  j.x = start.x; j.y = start.y;
  befehl(karte, z, E, T, [j.id], { art: "gehen", x: ziel.x, y: ziel.y });
  const besucht = new Set();
  for (let k = 0; k < 900 && Math.hypot(j.x - ziel.x, j.y - ziel.y) > 0.3; k++) { armeeTakt(karte, z, D, E, T, 0.1); besucht.add(gid(j)); }
  wahr(Math.hypot(j.x - ziel.x, j.y - ziel.y) <= 0.3, "angekommen");
  wahr(!besucht.has("glutweide"), "nicht durch die Glutweide: " + [...besucht].join(" → "));
  wahr([...besucht].every((id) => z.besitz[id] === "spieler"), "nur eigenes Land: " + [...besucht].join(" → "));
});

test("Mission 5: Verteidiger (Frostgrat) laufen dir nicht in dein Land nach – sie bleiben an ihrer Grenze stehen", () => {
  const { karte, z, gid, mi } = m5();
  z.besitz.flammenhang = "spieler";
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.seite === "spieler" || u.heim === "frostgrat");
  const v = verteidiger(z, "frostgrat");
  wahr(v.length >= 3, "Verteidiger am Frostgrat: " + v.length);
  // ein Krieger geht ins Lager, wird angegriffen, zieht sich dann tief in dein Land (Flammenhang) zurück
  const lm = { x: v.reduce((n, u) => n + u.wache.x, 0) / v.length, y: v.reduce((n, u) => n + u.wache.y, 0) / v.length };
  const k = einheitErzeugen(z, E, "krieger", { x: lm.x, y: lm.y + 0.6 });
  k.lp = 5000;   // hält durch
  for (let i = 0; i < 30; i++) armeeTakt(karte, z, D, E, T, 0.1);
  wahr(v.some((u) => z.armee.zeit - (u.imKampf ?? -99) < 2), "Verteidiger kämpfen");
  const rueck = mi("flammenhang");
  befehl(karte, z, E, T, [k.id], { art: "gehen", x: rueck.x, y: rueck.y });
  let draussen = 0, maxRaus = 0;
  for (let i = 0; i < 300; i++) {
    armeeTakt(karte, z, D, E, T, 0.1);
    for (const u of v) if (u.lp > 0 && gid(u) !== "frostgrat") { draussen++; }
  }
  gleich(draussen, 0, "Verteidiger außerhalb ihres Gebiets (Takte)");
  wahr(gid(k) === "flammenhang", "Krieger ist im Flammenhang");
});

test("Rückfrage vor dem Marsch: kein Weg über dein Land → welche fremden Gebiete (mit Verteidigern/Rabenland) auf dem Weg liegen", () => {
  // Aschenküste und Flammenhang gehören dir, verbunden nur über die Schwarzwacht (Rabenclan) → Rückfrage nennt sie
  const a = m5();
  a.z.besitz.aschenkueste = "spieler"; a.z.besitz.flammenhang = "spieler";
  const j = a.z.armee.einheiten.find((u) => u.typ === "jarl"), s = a.mi("aschenkueste"), ziel = a.mi("flammenhang");
  j.x = s.x; j.y = s.y;
  // seit den Pässen (v0.7.79) gibt es zwei Wege: über das Rabenmoor (frei) und über die Schwarzwacht (Rabenland)
  const wege = wegeDurchFremdes(a.karte, T, a.z, [j.id], { art: "gehen", x: ziel.x, y: ziel.y });
  gleich(wege.map((w) => w.ueber), [["rabenmoor"], ["schwarzwacht"]], "freier Weg zuerst");
  const d = wege.flatMap((w) => w.durch);
  gleich(wegDurchFremdes(a.karte, T, a.z, [j.id], { art: "gehen", x: ziel.x, y: ziel.y }), wege[0].durch, "alte Abfrage = bester Weg");
  const sw = d.find((x) => x.gid === "schwarzwacht");
  wahr(!!sw, "Schwarzwacht genannt: " + JSON.stringify(d.map((x) => x.gid)));
  wahr(sw.raben && sw.verteidiger > 0, "als Rabenland mit Verteidigern: " + JSON.stringify(sw));
  wahr(!d.some((x) => x.gid === "aschenkueste" || x.gid === "flammenhang"), "Start und Ziel werden nicht genannt");
  // Gebiets-Angriff auf die Schwarzwacht selbst: das Ziel wird nicht nachgefragt
  gleich(wegDurchFremdes(a.karte, T, a.z, [j.id], { art: "gebiet", gid: "schwarzwacht" }).some((x) => x.gid === "schwarzwacht"), false);
  // Weg über dein Land vorhanden (Aschenwald → Erzschlund, alles deins außer der Glutweide) → keine Rückfrage
  const b = m5();
  for (const g of b.karte.gebiete) if (g.id !== "glutweide" && b.z.besitz[g.id] !== "gesperrt" && b.z.besitz[g.id] !== "gegner") b.z.besitz[g.id] = "spieler";
  const j2 = b.z.armee.einheiten.find((u) => u.typ === "jarl"), s2 = b.mi("aschenwald"), z2 = b.mi("erzschlund");
  j2.x = s2.x; j2.y = s2.y;
  gleich(wegDurchFremdes(b.karte, T, b.z, [j2.id], { art: "gehen", x: z2.x, y: z2.y }), [], "eigener Weg → keine Rückfrage");
  // Angriff auf eine Einheit: nie Rückfrage
  gleich(wegDurchFremdes(a.karte, T, a.z, [j.id], { art: "angriff", id: 1 }), []);
});

// Wunsch 16.12.2026 (M6): „Hier gibt es 2 Wege – bitte klicken lassen, über welches Gebiet er laufen soll“
test("Mehrere Wege (M6 Nebelwald → Nebelsenke): über Grauklippe oder Kupferkuppe; die Truppen bleiben auf dem gewählten Weg", () => {
  const M6 = MI.missionsKarte(lies("../src/daten/kampagne.json"), "m6_nebelfjord", lies("../src/daten/karten/nebelfjord.json")), K6 = erzeugeKarte(M6, T);
  const neu = () => { const z = neueWirtschaft(K6, M6, D); armeeAnlegen(K6, z, E, T); return z; };
  const gv = (u) => K6.gebiete[K6.gebietVon[Math.floor(u.y) * K6.breite + Math.floor(u.x)]]?.id;
  const z = neu(), j = z.armee.einheiten.find((u) => u.typ === "jarl");
  // Seit den Pässen (v0.7.79) geht es zur Kupferkuppe direkt (keine Rückfrage); zur Nebelsenke gibt es zwei Wege
  gleich(wegeDurchFremdes(K6, T, z, [j.id], { art: "gebiet", gid: "kupferkuppe" }), [], "Kupferkuppe direkt erreichbar");
  const wege = wegeDurchFremdes(K6, T, z, [j.id], { art: "gebiet", gid: "nebelsenke" });
  gleich(wege.map((w) => w.ueber).sort(), [["grauklippe"], ["kupferkuppe"]]);
  wahr(!wege.some((w) => w.ueber.includes("nebelsenke")), "das Ziel selbst ist kein Durchgangsgebiet");
  for (const w of wege) {
    const zz = neu(), jj = zz.armee.einheiten.find((u) => u.typ === "jarl"), anders = w.ueber[0] === "kupferkuppe" ? "grauklippe" : "kupferkuppe";
    jj.lp = 1e6;   // nur der Weg wird geprüft, nicht der Kampf
    befehl(K6, zz, E, T, [jj.id], { art: "gebiet", gid: "nebelsenke", ueber: w.ueber, ankunft: w.ankunft });
    // bis zur Ankunft im Zielgebiet (danach kämpft er dort wie gewohnt)
    const gesehen = new Set();
    for (let i = 0; i < 900 && !gesehen.has("nebelsenke"); i++) { armeeTakt(K6, zz, D, E, T, 0.1); gesehen.add(gv(jj)); }
    wahr(gesehen.has("nebelsenke"), "kommt in der Nebelsenke an: " + [...gesehen]);
    wahr(gesehen.has(w.ueber[0]), "zieht über " + w.ueber[0] + ": " + [...gesehen]);
    wahr(!gesehen.has(anders), "nicht über " + anders + ": " + [...gesehen]);
  }
  // Befehl ohne gewählten Weg setzt den Korridor zurück
  const z3 = neu(), j3 = z3.armee.einheiten.find((u) => u.typ === "jarl");
  befehl(K6, z3, E, T, [j3.id], { art: "gebiet", gid: "kupferkuppe", ueber: ["grauklippe"] });
  gleich(j3.korridor, ["grauklippe"]);
  befehl(K6, z3, E, T, [j3.id], { art: "gebiet", gid: "kupferkuppe" });
  gleich(j3.korridor, null);
});
