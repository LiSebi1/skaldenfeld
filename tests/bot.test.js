import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { STILE, missionAufsetzen, erzeugeBot, spieleBis } from "../src/logik/bot.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json"), K = lies("../src/daten/kampagne.json");
const ladeKarte = (name) => lies("../src/daten/karten/" + name + ".json");

// Mission m1 wie im Durchspiel-Skript aufsetzen und einen Bot (Stil normal) dazu erzeugen
function neuerBot() {
  const m = missionAufsetzen({ T, D, E, K }, "m1_ankunft", ladeKarte);
  return erzeugeBot({ karte: m.karte, z: m.z, D, E, T, K, mission: m.mission, stil: "normal" });
}
const gebautes = (z) => Object.values(z.bebaut).reduce((n, liste) => n + liste.filter(Boolean).length, 0);

console.log("Spieler-Bot (src/logik/bot.js):");

test("Bot spielt 300 s: Absichten mit art/grund, Gebäude entstehen", () => {
  const bot = neuerBot(), alle = [];
  bot.start();
  while (bot.jetzt < 300 && !bot.z.mission.ende) {
    bot.weltSchritt();
    if (bot.entscheidungFaellig()) { alle.push(...bot.absichten()); bot.entscheidungFertig(); }
    bot.minutenpruefung();
  }
  wahr(alle.length > 0, "keine Absichten");
  wahr(alle.every((a) => typeof a.art === "string" && typeof a.grund === "string" && a.grund && typeof a.text === "string"), "Absicht ohne art/grund/text");
  const arten = new Set(alle.map((a) => a.art));
  wahr(arten.has("bauen"), "keine Bau-Absicht");
  wahr(alle.some((a) => a.art === "bauen" && a.ok), "kein Bau gelungen");
  wahr(bot.zaehler.gebaut >= 1, "Zähler gebaut = 0");
  wahr(gebautes(bot.z) >= 2, "weniger als 2 Gebäude (Langhaus + mind. eines)");
  wahr(bot.zeitleiste.some((e) => e.art === "bau"), "Zeitleiste ohne Bau");
});

test("Bot ist deterministisch und spieleBis = Schleife von Hand", () => {
  const a = neuerBot(), b = neuerBot();
  spieleBis(a, 300); spieleBis(b, 300);
  gleich(a.z.bebaut, b.z.bebaut, "bebaut:");
  gleich(a.zaehler, b.zaehler, "Zähler:");
  gleich(a.zeitleiste, b.zeitleiste, "Zeitleiste:");
  wahr(a.jetzt >= 300 && a.jetzt < 301, "Spielzeit " + a.jetzt);
  wahr(gebautes(a.z) >= 2);
});

test("Entscheidung als Generator: Absicht holen, ausführen, nächste – gleiches Ergebnis wie entscheide()", () => {
  const a = neuerBot(), b = neuerBot();
  for (const bot of [a, b]) { bot.start(); for (let i = 0; i < 40; i++) bot.weltSchritt(); }   // 10 s: erste Holzfällerhütte steht an
  a.entscheide();
  const it = b.entscheidung(), gesehen = [];
  let r = it.next();
  while (!r.done) { gesehen.push(r.value.art); r = it.next(b.ausfuehren(r.value)); }
  gleich(a.z.bebaut, b.z.bebaut, "bebaut:");
  wahr(gesehen.includes("bauen"), "erste Entscheidung baut nichts: " + gesehen.join(","));
});

test("Stile sind bekannt, unbekannter Stil wirft", () => {
  gleich(Object.keys(STILE), ["vorsichtig", "normal", "schnell"]);
  let fehler = null;
  try { const m = missionAufsetzen({ T, D, E, K }, "m1_ankunft", ladeKarte); erzeugeBot({ karte: m.karte, z: m.z, D, E, T, K, mission: m.mission, stil: "wild" }); } catch (e) { fehler = e; }
  wahr(fehler, "kein Fehler");
  gleich(missionAufsetzen({ T, D, E, K }, "gibt_es_nicht", ladeKarte), null);
});
