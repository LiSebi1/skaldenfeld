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
