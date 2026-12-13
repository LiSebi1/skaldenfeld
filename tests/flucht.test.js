import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, takt, speichern, laden } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, einheitErzeugen, lebend } from "../src/logik/armee.js";
import { kiAnlegen } from "../src/logik/ki.js";
import * as MI from "../src/logik/mission.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const K = lies("../src/daten/kampagne.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const roh = (id) => lies("../src/daten/karten/" + id + ".json");

function missionStart(id) {
  const m = MI.missionNach(K, id), def = MI.missionsKarte(K, id, roh(m.karte)), karte = erzeugeKarte(def, T);
  const z = neueWirtschaft(karte, def, D);
  armeeAnlegen(karte, z, E, T); kiAnlegen(karte, z, D, E, T, def);
  MI.missionAnlegen(karte, z, K, id, MI.neueKampagne());
  return { m, def, karte, z };
}
// ein Takt: Armee + Mission; Ereignisse sammeln
function lauf(karte, z, sek, ev) {
  const aus = [];
  for (let t = 0; t < sek - 1e-9; t += 0.1) {
    const e = armeeTakt(karte, z, D, E, T, 0.1); ev.push(...e);
    aus.push(...MI.missionTakt(karte, z, K, e, 0.1));
  }
  return aus;
}
const hrafnkel = (z) => lebend(z).find((u) => u.typ === "gegner_jarl");
// Hrafnkel auf 1 LP, drei Axtkrieger daneben
function aufbau(id) {
  const s = missionStart(id), h = hrafnkel(s.z);
  h.lp = 1; h.wache = null;
  for (let i = 0; i < 3; i++) einheitErzeugen(s.z, E, "krieger", { x: h.x - 0.6 - i * 0.3, y: h.y + 0.2 * i }, { ziel: { art: "angriff", id: h.id } });
  return { ...s, h };
}
const zielNr = (m) => m.ziele.findIndex((q) => q.art === "besiegen" && q.typ === "gegner_jarl");

console.log("Flucht von Jarl Hrafnkel:");

for (const [id, name] of [["m3_rabenfels", "Mission 3 (Espenhain)"], ["m5_gluttal", "Mission 5 (Gluttal)"]]) {
  test(name + ": Hrafnkel flieht statt zu sterben, wird unverwundbar, verschwindet; Ziel erfüllt, +25 Ruhm", () => {
    const { m, karte, z, h } = aufbau(id);
    const i = zielNr(m);
    if (id === "m3_rabenfels") wahr(i >= 0, "Mission 3 hat das Ziel „Jarl besiegen“");   // Mission 5 hat kein solches Ziel (nur Ruhm)
    const ev = [], ruhm0 = z.mission.ruhm;
    lauf(karte, z, 1.5, ev);
    wahr(!ev.some((e) => e.art === "tot" && e.typ === "gegner_jarl"), "kein Ereignis tot für den Jarl");
    const fl = ev.filter((e) => e.art === "geflohen");
    gleich(fl.length, 1); gleich(fl[0].typ, "gegner_jarl");
    wahr(lebend(z).includes(h) && h.flucht, "läuft noch (flucht)");
    if (i >= 0) wahr(z.mission.erfuellt[i], "Ziel erfüllt");
    gleich(z.mission.besiegt.gegner_jarl, 1, "zählt als besiegt");
    const vertrieben = () => z.mission.ruhmLog.filter((l) => /vertrieben/.test(l.grund)).reduce((n, l) => n + l.n, 0);
    gleich(vertrieben(), 25, "Ruhm +25");
    wahr(z.mission.ruhm - ruhm0 >= 25);
    wahr(z.mission.ruhmLog.some((l) => /vertrieben/.test(l.grund)), "Ruhm-Grund „vertrieben“");
    // läuft sichtbar weg und ist kein Ziel mehr
    const x0 = h.x, y0 = h.y, k = lebend(z).find((u) => u.typ === "krieger");
    lauf(karte, z, 1, ev);
    wahr(Math.hypot(h.x - x0, h.y - y0) > 0.8, "läuft weg");
    gleich(h.pose, "gehen");
    const lp = h.lp; h.lp = lp;
    for (const u of lebend(z).filter((q) => q.typ === "krieger")) { u.ziel = { art: "angriff", id: h.id }; }
    lauf(karte, z, 0.5, ev);
    gleich(h.lp, 1, "kein Schaden mehr");
    // nach spätestens ~15 s weg, nie als gefallen gemeldet
    lauf(karte, z, 15, ev);
    wahr(!lebend(z).some((u) => u.typ === "gegner_jarl"), "Hrafnkel ist verschwunden");
    wahr(!ev.some((e) => e.art === "tot" && e.typ === "gegner_jarl"), "nie tot gemeldet");
    gleich(ev.filter((e) => e.art === "geflohen").length, 1, "nur einmal geflohen");
    gleich(vertrieben(), 25, "Ruhm nicht doppelt");
  });
}

test("Andere Rabenkrieger sterben ganz normal (Ereignis tot, Ruhm, Ziel zählt)", () => {
  const { karte, z } = missionStart("m3_rabenfels");
  const g = lebend(z).find((u) => u.typ === "gegner_krieger");
  g.lp = 1;
  for (let i = 0; i < 3; i++) einheitErzeugen(z, E, "krieger", { x: g.x - 0.6 - i * 0.3, y: g.y });
  const ev = []; lauf(karte, z, 3, ev);
  wahr(ev.some((e) => e.art === "tot" && e.id === g.id && e.typ === "gegner_krieger"), "tot gemeldet");
  wahr(!ev.some((e) => e.art === "geflohen" && e.id === g.id), "nicht geflohen");
  wahr(!lebend(z).includes(g), "weg");
  wahr((z.mission.besiegt.gegner_krieger || 0) >= 1, "zählt als besiegt");
});

test("Speichern/Laden mitten in der Flucht: läuft nach dem Laden weiter und verschwindet", () => {
  const { karte, z, h } = aufbau("m3_rabenfels");
  const ev = []; lauf(karte, z, 2, ev);
  wahr(h.flucht, "mitten in der Flucht");
  const z2 = laden(speichern(z), karte);
  wahr(z2, "Spielstand lässt sich laden");
  armeeAnlegen(karte, z2, E, T);
  const h2 = hrafnkel(z2);
  wahr(h2 && h2.flucht, "Flucht bleibt erhalten");
  const x0 = h2.x, y0 = h2.y;
  const ev2 = []; lauf(karte, z2, 1, ev2);
  wahr(Math.hypot(h2.x - x0, h2.y - y0) > 0.5, "läuft nach dem Laden weiter");
  lauf(karte, z2, 15, ev2);
  wahr(!hrafnkel(z2), "verschwindet");
  wahr(!ev2.some((e) => e.art === "tot" && e.typ === "gegner_jarl"));
});
