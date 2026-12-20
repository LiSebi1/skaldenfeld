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
