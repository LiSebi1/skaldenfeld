import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, lebend } from "../src/logik/armee.js";
import { kiAnlegen, kiTakt } from "../src/logik/ki.js";
import * as MI from "../src/logik/mission.js";

// Frost-Überfälle greifen auch den Rabenclan an (abwechselnd mit dir). Geprüft wird das Verhalten in der Simulation.
const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const KAMP = lies("../src/daten/kampagne.json");
const K = erzeugeKarte(M, T);

// Ausgangslage: Espenwald (dein Startgebiet) und Birkenmoor (Rabenclan) grenzen beide an Frostland (Grauer Bruch/Kupferhang).
// Der Rabenclan bleibt ruhig (kein Angriff, keine Erweiterung), damit nur der Frost Bewegung ins Spiel bringt.
function start(vorbereiten) {
  const z = neueWirtschaft(K, M, D);
  armeeAnlegen(K, z, E, T); kiAnlegen(K, z, D, E, T, M);
  z.besitz.birkenmoor = "gegner";
  z.ki.raben.naechsterAngriff = 1e9; z.ki.raben.naechsteErweiterung = 1e9;
  Object.assign(z.ki.raben.lager, { holz: 400, nahrung: 400 });
  z.lager.holz = 300; z.lager.nahrung = 300;
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.seite !== "spieler");   // niemand verteidigt dein Gebiet → Frost plündert dein Lager
  z.ki.frost.naechste = 5; z.ki.frost.cfg = { ...z.ki.frost.cfg, abstand_s: 20 };
  if (vorbereiten) vorbereiten(z);
  return z;
}
// nur Armee + KI (kein Wirtschafts-Takt): dein Lager ändert sich nur durch Plündern
function lauf(z, sek) {
  const log = [], proben = [];
  const summe = () => ({ dein: z.lager.holz + z.lager.nahrung, raben: z.ki.raben.lager.holz + z.ki.raben.lager.nahrung });
  for (let t = 0, n = 0; t < sek - 1e-9; t += 0.1, n++) {
    const vor = summe();
    for (const e of [...armeeTakt(K, z, D, E, T, 0.1), ...kiTakt(K, z, D, E, T, 0.1)]) log.push({ ...e, t: z.ki.zeit, vor, nach: summe() });
    if (n % 10 === 0) proben.push({ t: z.ki.zeit, dein: z.lager.holz + z.lager.nahrung, raben: z.ki.raben.lager.holz + z.ki.raben.lager.nahrung });
  }
  return { log, proben };
}
const FROST = ["frostWarnung", "frostAngriff", "gepluendert", "ueberfallAbgewehrt", "frostAbzug"];

console.log("Frost-Überfälle auch auf den Rabenclan:");
const Z = start();
const r = lauf(Z, 600);
const angriffe = r.log.filter((e) => e.art === "frostAngriff");

test("Überfälle treffen beide, abwechselnd (Spieler und Rabenclan)", () => {
  wahr(angriffe.length >= 4, "Überfälle: " + angriffe.length);
  const reihe = angriffe.map((e) => e.opfer);
  wahr(reihe.includes("spieler") && reihe.includes("raben"), "Opfer: " + reihe);
  for (let i = 1; i < reihe.length; i++) wahr(reihe[i] !== reihe[i - 1], "kein Wechsel an Stelle " + i + ": " + reihe);
  gleich(angriffe.filter((e) => e.opfer === "raben").every((e) => e.ziel === "birkenmoor"), true, "Raben-Ziel ist Birkenmoor");
  gleich(angriffe.filter((e) => e.opfer === "spieler").every((e) => e.ziel === "espenwald"), true, "dein Ziel ist dein Espenwald");
});

test("Alle Frost-Ereignisse tragen opfer \"spieler\" oder \"raben\"", () => {
  const ev = r.log.filter((e) => FROST.includes(e.art));
  wahr(ev.length >= 10, "Ereignisse: " + ev.length);
  for (const e of ev) wahr(e.opfer === "spieler" || e.opfer === "raben", e.art + " ohne opfer");
  for (const art of ["frostWarnung", "gepluendert"]) wahr(ev.some((e) => e.art === art && e.opfer === "raben"), art + " fehlt für den Rabenclan");
});

test("Überfall auf den Rabenclan: sein Vorrat sinkt, deiner bleibt", () => {
  const pl = (opfer) => r.log.filter((e) => e.art === "gepluendert" && e.opfer === opfer && e.menge > 0);
  // Überfälle auf dich enden geplündert ODER abgewehrt: Seit sich Frostkriecher auf verschiedene Gegner verteilen
  // (v0.7.49), halten deine Siedler (Aufgebot) kleine Überfälle oft ganz auf – dann wird dein Lager gar nicht geplündert
  const abgewehrtDu = r.log.filter((e) => e.art === "ueberfallAbgewehrt" && e.opfer === "spieler").length;
  wahr(pl("raben").length >= 2 && pl("spieler").length + abgewehrtDu >= 2, "geplündert: Rabenclan " + pl("raben").length + ", du " + pl("spieler").length + " (abgewehrt " + abgewehrtDu + ")");
  // genau in dem Takt, in dem der Rabenclan geplündert wird: sein Lager sinkt, deins bleibt gleich
  for (const e of pl("raben")) {
    wahr(e.nach.raben < e.vor.raben, "Raben-Lager sank nicht beim Plündern (" + e.vor.raben + " -> " + e.nach.raben + ")");
    gleich(e.nach.dein, e.vor.dein, "dein Lager änderte sich beim Plündern des Rabenclans");
  }
  // umgekehrt: wird dein Lager geplündert, sinkt deins
  for (const e of pl("spieler")) wahr(e.nach.dein < e.vor.dein, "dein Lager sank nicht beim Plündern (" + e.vor.dein + " -> " + e.nach.dein + ")");
  // insgesamt: dein Lager verliert genau die Beute der Überfälle auf dich – nichts von denen auf den Rabenclan
  const beuteDu = pl("spieler").reduce((x, e) => x + e.menge, 0);
  wahr(Math.abs(600 - (Z.lager.holz + Z.lager.nahrung) - beuteDu) <= pl("spieler").length, "dein Verlust " + (600 - Z.lager.holz - Z.lager.nahrung) + " vs. Beute " + beuteDu);
});

test("Ruhm „Überfall abgewehrt“ nur bei Überfällen auf dich, nicht auf den Rabenclan", () => {
  const abgewehrt = r.log.filter((e) => e.art === "ueberfallAbgewehrt" || e.art === "frostAbzug");
  wahr(abgewehrt.some((e) => e.opfer === "raben") && abgewehrt.some((e) => e.opfer === "spieler"), "beide Enden: " + abgewehrt.map((e) => e.art + ":" + e.opfer));
  const Q = KAMP.ruhm_quellen.ueberfallAbgewehrt;
  wahr(Q > 0, "Ruhm-Quelle konfiguriert");
  const ruhm = (ev) => {
    const z = neueWirtschaft(K, M, D);
    armeeAnlegen(K, z, E, T); kiAnlegen(K, z, D, E, T, M);
    MI.missionAnlegen(K, z, KAMP, "m1_ankunft", MI.neueKampagne());
    MI.missionTakt(K, z, KAMP, ev, 1);
    return z.mission.ruhm;
  };
  const ab = (opfer) => ({ art: "ueberfallAbgewehrt", beute: 0, opfer, gid: "x" });
  gleich(ruhm([ab("raben")]), 0, "Überfall auf den Rabenclan: kein Ruhm");
  gleich(ruhm([ab("spieler")]), Q, "Überfall auf dich: Ruhm");
  gleich(ruhm([{ art: "ueberfallAbgewehrt", beute: 0, gid: "x" }]), Q, "altes Ereignis ohne opfer zählt als dein Überfall");
  // die echten Ereignisse aus dem Lauf
  gleich(ruhm(r.log.filter((e) => e.art === "ueberfallAbgewehrt" && e.opfer === "raben")), 0, "echte Raben-Ereignisse: kein Ruhm");
});

test("Ohne aktiven Rabenclan nur Überfälle auf dich", () => {
  const z = start((x) => { x.ki.raben.aktiv = false; });
  const rr = lauf(z, 300);
  const a = rr.log.filter((e) => e.art === "frostAngriff");
  wahr(a.length >= 3, "Überfälle: " + a.length);
  gleich(rr.log.filter((e) => FROST.includes(e.art) && e.opfer !== "spieler").length, 0, "nur Opfer spieler");
});

// Pakt (Heerfahrt 2, Meldung 15.12.2026: „wieso überfällt Frost den Rabenclan, sind die nicht verbündet?“)
console.log("Pakt Hrafnkels mit dem Frost (Heerfahrt 2):");
test("Pakt gilt für alle Missionen der Heerfahrt 2, nicht für Heerfahrt 1", () => {
  for (const m of MI.alleMissionen(KAMP)) {
    const def = MI.missionsKarte(KAMP, m.id, M);
    gleich(!!def.ki?.frost?.pakt_raben, m.heerfahrt === "hrafnkels_rache", m.id);
  }
  // Missionswerte bleiben erhalten (M6: erste Welle nach 600 s)
  gleich(MI.missionsKarte(KAMP, "m6_nebelfjord", M).ki.frost.erste_s, 600);
});
test("Im Pakt überfällt der Frost nur dich, nie den Rabenclan", () => {
  const Zp = start((z) => { z.ki.frost.cfg = { ...z.ki.frost.cfg, pakt_raben: true }; });
  const a = lauf(Zp, 600).log.filter((e) => e.art === "frostAngriff");
  wahr(a.length >= 4, "Überfälle: " + a.length);
  gleich([...new Set(a.map((e) => e.opfer))], ["spieler"]);
});
test("Im Pakt kämpfen Frostwesen und Rabenkrieger nicht gegeneinander (ohne Pakt schon)", () => {
  for (const pakt of [false, true]) {
    const z = start((zz) => { zz.ki.frost.naechste = 1e9; zz.ki.frost.cfg = { ...zz.ki.frost.cfg, pakt_raben: pakt }; });
    const rk = lebend(z).find((u) => u.clan === "raben" && u.typ === "gegner_krieger");
    const fk = lebend(z).find((u) => u.clan === "wild" && u.typ === "frostkriecher");
    fk.x = rk.x + 1; fk.y = rk.y; fk.wache = null; fk.heim = null;   // Frostkriecher steht direkt neben dem Rabenkrieger
    const lp = [rk.lp, fk.lp];
    for (let t = 0; t < 15; t += 0.1) armeeTakt(K, z, D, E, T, 0.1);
    const getroffen = rk.lp < lp[0] || fk.lp < lp[1];
    gleich(getroffen, !pakt, pakt ? "Pakt: kein Kampf" : "ohne Pakt: Kampf");
  }
});
test("Alter Spielstand: ein schon geplanter Überfall auf den Rabenclan wird im Pakt neu geplant (gegen dich)", () => {
  const z = start((zz) => { zz.ki.frost.cfg = { ...zz.ki.frost.cfg, abstand_s: 1e9 }; zz.ki.frost.letztesOpfer = "spieler"; });   // Rabenclan ist an der Reihe
  let plan = null;
  for (let t = 0; t < 600 && !plan; t += 0.1) { kiTakt(K, z, D, E, T, 0.1); armeeTakt(K, z, D, E, T, 0.1); if (z.ki.frost.plan?.opfer === "raben") plan = z.ki.frost.plan; }
  wahr(plan, "ohne Pakt gab es einen Plan gegen den Rabenclan");
  z.ki.frost.cfg = { ...z.ki.frost.cfg, pakt_raben: true };   // Spiel mit neuer Version geladen
  const ev = [];
  for (let t = 0; t < 2; t += 0.1) ev.push(...kiTakt(K, z, D, E, T, 0.1));
  gleich(z.ki.frost.plan?.opfer || "spieler", "spieler");
  wahr(ev.some((e) => e.art === "frostWarnung" && e.opfer === "spieler"), "neue Warnung gegen dich");
});
