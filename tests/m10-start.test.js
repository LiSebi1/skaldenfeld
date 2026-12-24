// M10 „Der Eisriese“ startet „von 0, mit Vorsprung“ (Entscheidung 20.12.2026): 1 eigenes Gebiet, nur Langhaus, mehr Siedler/Vorrat als M1.
// Gegenprobe: M8 unverändert. Außerdem: ein alter M10-Spielstand (mit Siedlung aus der früheren Fassung) lädt weiter und verliert nichts.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { missionAufsetzen } from "../src/logik/bot.js";
import * as W from "../src/logik/wirtschaft.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json"), K = lies("../src/daten/kampagne.json");
const ladeKarte = (name) => lies("../src/daten/karten/" + name + ".json");
const eigene = (m) => m.karte.gebiete.filter((g) => m.z.besitz[g.id] === "spieler").map((g) => g.id);
const gebaeude = (m) => m.karte.gebiete.flatMap((g) => (m.z.bebaut[g.id] || []).filter(Boolean).map((b) => g.id + ":" + b.typ + ":" + b.stufe));

console.log("M10-Start (tests/m10-start.test.js):");

test("M10 startet mit genau 1 eigenen Gebiet und nur dem Langhaus", () => {
  const m = missionAufsetzen({ T, D, E, K }, "m10_eisriese", ladeKarte);
  gleich(eigene(m), ["kiefernhang"]);
  gleich(gebaeude(m), ["kiefernhang:langhaus:1"]);
});

test("M10: Vorsprung bei Siedlern und Vorrat gegenüber M1, Freischaltungen weiter vorhanden", () => {
  const m = missionAufsetzen({ T, D, E, K }, "m10_eisriese", ladeKarte), m1 = missionAufsetzen({ T, D, E, K }, "m1_ankunft", ladeKarte);
  gleich(m.z.siedler, 10);
  gleich(m.z.lager, { holz: 200, stein: 140, nahrung: 160, silber: 120 });
  wahr(m.z.siedler > m1.z.siedler, "weniger Siedler als M1");
  for (const r of ["holz", "stein", "nahrung", "silber"]) wahr(m.z.lager[r] > m1.z.lager[r], "weniger " + r + " als M1");
  for (const t of ["kriegerhalle", "handelsposten", "speertraeger", "schmiede", "koehlerei"]) wahr((m.z.freigeschaltet[t] || 0) >= 1, t + " nicht freigeschaltet");
  wahr(m.z.freigeschaltet.kriegerhalle >= 2 && m.z.freigeschaltet.handelsposten >= 2, "Kriegerhalle/Handelsposten Stufe 2 fehlt");
});

test("Gegenprobe M8: Start unverändert (Siedlung vorhanden, nicht wie M10)", () => {
  const m8 = missionAufsetzen({ T, D, E, K }, "m8_stahl", ladeKarte);
  const roh = JSON.stringify(K.heerfahrten.flatMap((h) => h.missionen).find((x) => x.id === "m8_stahl").aendern);
  wahr(roh.length > 2, "M8 hat keinen aendern-Block mehr");
  wahr(m8.z.siedler >= 1, "M8 ohne Siedler");
});

test("Alter M10-Spielstand (frühere Siedlung) lädt über W.laden und verliert nichts", () => {
  const m = missionAufsetzen({ T, D, E, K }, "m10_eisriese", ladeKarte), z = m.z;
  // alten Start nachbauen (so begann M10 bis 20.12.2026)
  for (const g of ["silberhafen", "birkenweide", "rabenwacht"]) z.besitz[g] = "spieler";
  const alt = [["kiefernhang", 0, "langhaus", 2], ["kiefernhang", 1, "holzfaeller", 1], ["kiefernhang", 2, "holzfaeller", 1], ["kiefernhang", 3, "steinmetz", 1], ["kiefernhang", 4, "kriegerhalle", 2],
    ["silberhafen", 3, "handelsposten", 2], ["birkenweide", 0, "hof", 1], ["birkenweide", 1, "haus", 1], ["birkenweide", 2, "haus", 1]];
  for (const [g, p, typ, st] of alt) z.bebaut[g][p] = { typ, stufe: st, arbeiter: 0, bezahlt: {}, bau: null };
  z.siedler = 14; z.zeit = 1234;
  const vorher = gebaeude(m), besitzVor = JSON.stringify(z.besitz);
  const geladen = W.laden(W.speichern(z), m.karte);
  wahr(geladen, "alter Stand wurde verworfen (null)");
  const m2 = { karte: m.karte, z: geladen };
  gleich(gebaeude(m2), vorher, "Gebäude verändert");
  gleich(JSON.stringify(geladen.besitz), besitzVor, "Besitz verändert");
  gleich(geladen.siedler, 14);
  gleich(geladen.zeit, 1234);
  gleich(eigene(m2).length, 4);
});

// ---------- Hrafnkel in der Rabenwacht (nur M10) ----------
const MI = await import("../src/logik/mission.js"), A = await import("../src/logik/armee.js"), KI = await import("../src/logik/ki.js");
const gegnerVon = (karte, gid) => karte.gebiete.find((g) => g.id === gid).eroberung.gegner;
const start10 = (KK = K) => missionAufsetzen({ T, D, E, K: KK }, "m10_eisriese", ladeKarte);
const lauf10 = (s, sek, ev = []) => { for (let t = 0; t < sek - 1e-9; t += 0.1) { const e = A.armeeTakt(s.karte, s.z, D, E, T, 0.1); ev.push(...e); MI.missionTakt(s.karte, s.z, K, e, 0.1); } return ev; };
const hr = (z) => A.lebend(z).find((u) => u.typ === "gegner_jarl");

test("Hrafnkel (gegner_jarl) steht nur in M10 in der Rabenwacht – neben den 5 Kriegern; M9 und alle anderen Missionen bleiben unverändert", () => {
  const m10 = start10();
  gleich(gegnerVon(m10.def, "rabenwacht"), ["gegner_krieger", "gegner_krieger", "gegner_krieger", "gegner_krieger", "gegner_krieger", "gegner_jarl"]);
  const lebendIn = (z, typ) => A.lebend(z).filter((u) => u.typ === typ && u.heim === "rabenwacht").length;
  gleich([lebendIn(m10.z, "gegner_krieger"), lebendIn(m10.z, "gegner_jarl"), A.lebend(m10.z).filter((u) => u.typ === "gegner_jarl").length], [5, 1, 1]);
  gleich(m10.def.ki.raben.erster_angriff_s, 999999, "die Raben greifen weiter nicht an");
  // alle anderen Missionen: Karte genau wie ohne den neuen Eintrag (auch M9 auf derselben Karte)
  const ohne = JSON.parse(JSON.stringify(K)); delete MI.missionNach(ohne, "m10_eisriese").aendern.gegner;
  for (const m of MI.alleMissionen(K)) {
    const roh = ladeKarte(m.karte), mit = MI.missionsKarte(K, m.id, roh), vorher = MI.missionsKarte(ohne, m.id, roh);
    if (m.id === "m10_eisriese") { wahr(JSON.stringify(mit) !== JSON.stringify(vorher), "M10 muss sich ändern"); continue; }
    wahr(JSON.stringify(mit) === JSON.stringify(vorher), m.id + ": Karte verändert");
  }
  wahr(JSON.stringify(MI.missionNach(K, "m9_silber").aendern.gegner) === undefined, "M9 hat keinen gegner-Eintrag");
  const m9 = missionAufsetzen({ T, D, E, K }, "m9_silber", ladeKarte);
  gleich(gegnerVon(m9.def, "rabenwacht"), ["gegner_krieger", "gegner_krieger", "gegner_krieger", "gegner_krieger", "gegner_krieger"]);
  gleich(A.lebend(m9.z).filter((u) => u.typ === "gegner_jarl").length, 0, "M9: kein Hrafnkel");
});

test("Rohkarte eiskueste bleibt unangetastet (missionsKarte arbeitet auf einer Kopie)", () => {
  const roh = ladeKarte("eiskueste");
  start10();
  gleich(roh.gebiete.find((g) => g.id === "rabenwacht").eroberung.gegner.length, 5);
});

test("Pflichtziele von M10 unverändert (Eisriese besiegen, Eisfjord besitzen); Hrafnkel ist kein Ziel", () => {
  const m = MI.missionNach(K, "m10_eisriese");
  gleich(m.ziele.map((z) => [z.art, z.typ || z.gebiet, z.anzahl || 0]), [["besiegen", "eisriese", 1], ["besitzen", "eisfjord", 0]]);
  gleich(m.sterne_ruhm, [90, 160]);
  gleich(m.aendern.gegner, { rabenwacht: ["gegner_jarl"] });
});

test("aendern.gegner: nur für Gebiete mit Wächter-/Angriffs-Eroberung, unbekannte Gebiete und falsche Typen werden geprüft", () => {
  for (const m of MI.alleMissionen(K)) for (const [gid, liste] of Object.entries(m.aendern?.gegner || {})) {
    const g = ladeKarte(m.karte).gebiete.find((q) => q.id === gid);
    wahr(g, m.id + ": Gebiet " + gid + " gibt es nicht");
    wahr(g.eroberung?.art === "waechter" || g.eroberung?.art === "angriff", m.id + ": " + gid + " hat keine Verteidiger-Eroberung");
    for (const typ of liste) wahr(E.einheiten[typ], m.id + ": unbekannte Einheit " + typ);
  }
  const K2 = JSON.parse(JSON.stringify(K)), m2 = MI.missionNach(K2, "m10_eisriese");
  m2.aendern.gegner = { moosmoor: ["gegner_jarl"], gibtesnicht: ["gegner_jarl"] };   // moosmoor = „besetzen“, kein Verteidiger-Gebiet
  const def = MI.missionsKarte(K2, "m10_eisriese", ladeKarte("eiskueste"));
  gleich(def.gebiete.find((g) => g.id === "moosmoor").eroberung.gegner, undefined, "kein Hrafnkel in einem Besetzen-Gebiet");
});

test("Missions-Anzeige: „Ruhm bekommst du für“ nennt Jarl Hrafnkel vertrieben (+25) in M10, in M9 nicht", () => {
  const q10 = (id) => { const s = missionAufsetzen({ T, D, E, K }, id, ladeKarte); return MI.ruhmQuellen(K, E, s.def.gebiete, (g) => s.z.besitz[g.id]); };
  const hrQ = q10("m10_eisriese").find((q) => q.typ === "gegner_jarl");
  wahr(hrQ && hrQ.n === 25 && /vertrieben/.test(hrQ.text), "M10: " + JSON.stringify(hrQ));
  wahr(!q10("m9_silber").some((q) => q.typ === "gegner_jarl"), "M9: kein Hrafnkel-Ruhm");
});

test("Hrafnkel flieht bei 0 LP (nie tot), Ruhm +25 genau einmal, Pflichtziele bleiben offen, danach lässt sich die Rabenwacht erobern", () => {
  const s = start10(), { karte, z } = s, h = hr(z);
  for (const g of karte.gebiete) if (g.id !== "rabenwacht" && z.besitz[g.id] !== "spieler" && g.id !== "riesengrab" && g.id !== "eisfjord") z.besitz[g.id] = "spieler";   // angrenzendes eigenes Land (nur für den Test)
  for (const u of A.verteidiger(z, "rabenwacht")) u.lp = 0;   // Hrafnkel und die Krieger fallen auf 0 LP
  const ruhm0 = z.mission.ruhm, ev = lauf10(s, 1.5);
  gleich(ev.filter((e) => e.art === "geflohen" && e.typ === "gegner_jarl").length, 1, "genau ein geflohen-Ereignis");
  gleich(ev.filter((e) => e.art === "tot" && e.typ === "gegner_jarl").length, 0, "nie tot");
  gleich(ev.filter((e) => e.art === "tot" && e.typ === "gegner_krieger").length, 5, "die 5 Krieger fallen ganz normal");
  wahr(h.flucht, "er läuft weg");
  gleich(z.mission.ruhmLog.filter((l) => /vertrieben/.test(l.grund)).reduce((n, l) => n + l.n, 0), 25);
  gleich(z.mission.ruhm - ruhm0, 25 + 5 * 2, "25 für Hrafnkel + 5 × 2 für die Krieger");
  gleich(z.mission.erfuellt, [false, false], "Pflichtziele unverändert offen");
  gleich(A.verteidiger(z, "rabenwacht").length, 0, "kein Verteidiger mehr (Flüchtender zählt nicht)");
  // er läuft aus dem Bild; deine Truppe erobert währenddessen die Rabenwacht
  const mi = karte.gebiete.find((g) => g.id === "rabenwacht").mitte;
  for (let i = 0; i < 4; i++) A.einheitErzeugen(z, E, "krieger", { x: mi.x + 0.5 + i * 0.3, y: mi.y + 0.5 });
  const ev2 = lauf10(s, 45);
  gleich(z.besitz.rabenwacht, "spieler", "Rabenwacht erobert");
  wahr(!hr(z), "Hrafnkel ist verschwunden");
  gleich(ev2.filter((e) => e.art === "geflohen").length, 0, "nicht ein zweites Mal geflohen");
  gleich(z.mission.ruhmLog.filter((l) => /vertrieben/.test(l.grund)).reduce((n, l) => n + l.n, 0), 25, "Ruhm für Hrafnkel nur einmal");
  gleich(z.mission.besiegt.gegner_jarl, 1);
});

test("Spielstand: Hrafnkel (noch da) und der Zustand „geflohen“ bleiben nach Speichern und Laden erhalten", () => {
  const s = start10(), { karte, z } = s;
  // 1) noch nicht geflohen: steht nach dem Laden weiter in der Rabenwacht
  let z2 = W.laden(W.speichern(z), karte);
  wahr(z2, "lädt");
  A.armeeAnlegen(karte, z2, E, T);
  gleich(A.lebend(z2).filter((u) => u.typ === "gegner_jarl" && u.heim === "rabenwacht").length, 1);
  // 2) mitten in der Flucht und danach
  hr(z).lp = 0; lauf10(s, 1.5);
  z2 = W.laden(W.speichern(z), karte); A.armeeAnlegen(karte, z2, E, T);
  wahr(hr(z2)?.flucht, "Flucht läuft nach dem Laden weiter");
  const s2 = { karte, z: z2 }; lauf10(s2, 20);
  wahr(!hr(z2), "weg");
  const z3 = W.laden(W.speichern(z2), karte); A.armeeAnlegen(karte, z3, E, T);
  wahr(!hr(z3), "nach dem Laden kommt er nicht zurück");
  gleich(z3.mission.besiegt.gegner_jarl, 1);
  const ruhm = z3.mission.ruhm; lauf10({ karte, z: z3 }, 10);
  gleich(z3.mission.ruhm, ruhm, "kein zweites Mal Ruhm");
});

test("Alter M10-Spielstand (ohne Hrafnkel) lädt über W.laden unverändert weiter – ohne Hrafnkel, ohne Fehler", () => {
  const alt = JSON.parse(JSON.stringify(K));
  delete MI.missionNach(alt, "m10_eisriese").aendern.gegner;   // so begann M10 vor der Änderung
  const sa = start10(alt);
  gleich(A.lebend(sa.z).filter((u) => u.typ === "gegner_jarl").length, 0, "alter Stand hat keinen Hrafnkel");
  lauf10(sa, 20);
  const text = W.speichern(sa.z), neu = start10();   // geladen wird gegen die neue Karte
  const z2 = W.laden(text, neu.karte);
  wahr(z2, "alter Stand wurde verworfen (null)");
  A.armeeAnlegen(neu.karte, z2, E, T);
  gleich(A.lebend(z2).filter((u) => u.typ === "gegner_jarl").length, 0, "kein Hrafnkel nachträglich");
  gleich(A.lebend(z2).filter((u) => u.typ === "gegner_krieger").length, 5, "die 5 Krieger wie gespeichert");
  gleich(z2.armee.zeit, sa.z.armee.zeit);
  lauf10({ karte: neu.karte, z: z2 }, 30);   // läuft ohne Fehler weiter
});
