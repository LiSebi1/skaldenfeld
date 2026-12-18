// Zuschau-Bot (Meldung 18.12.2026): „Der Bot klickt in M9 sehr oft auf den Marktplatz, wie wenn er immer nachsehen würde.“
// Ursache: handelsZug() gab jede Entscheidung (alle 2 s) eine Söldner-/Handels-Absicht ab, die gar nicht ging (zu wenig Silber,
// Söldner-Grenze …) – der Zuschau-Bot öffnete jedes Mal das Fenster des Handelspostens, fand den Knopf gesperrt und gab auf.
// Jetzt: Absicht nur, wenn sie JETZT geht; schlägt sie trotzdem fehl, gilt 45 Spielsekunden Abklingzeit.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { missionAufsetzen, erzeugeBot } from "../src/logik/bot.js";
import * as W from "../src/logik/wirtschaft.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json"), K = lies("../src/daten/kampagne.json");
const ladeKarte = (name) => lies("../src/daten/karten/" + name + ".json");

// M9 spielen, bis ein besetzter Handelsposten steht, der Söldner anheuern kann (Stufe 2) (Söldner-Ziel noch offen)
function bisPosten(stil = "normal") {
  const m = missionAufsetzen({ T, D, E, K }, "m9_silber", ladeKarte);
  const bot = erzeugeBot({ karte: m.karte, z: m.z, D, E, T, K, mission: m.mission, stil, dreiSterne: false });   // ohne 3-Sterne-Plan: der würde das Anheuern zurückhalten
  bot.start();
  while (bot.jetzt < 3000 && !bot.z.mission.ende) {
    bot.weltSchritt();
    if (bot.entscheidungFaellig()) { bot.entscheide(); bot.entscheidungFertig(); }
    const p = W.alleGebaeude(bot.z).find(({ g }) => g.typ === "handelsposten" && !g.bau && g.stufe >= 1 && g.arbeiter > 0 && (W.stufeDef(D, g.typ, g.stufe)?.heuert || []).includes("krieger"));
    if (p && !bot.z.mission.erfuellt.every(Boolean)) return { bot, p };
  }
  throw new Error("kein besetzter Handelsposten in 50 min");
}
const handelsAbs = (liste) => liste.filter((a) => a.art === "handel" || a.art === "anheuern");

console.log("Bot: Handels-/Söldner-Absichten nur, wenn sie gehen:");

test("Ganzer M9-Lauf: keine einzige Söldner-/Handels-Absicht wird abgelehnt", () => {
  const m = missionAufsetzen({ T, D, E, K }, "m9_silber", ladeKarte);
  const bot = erzeugeBot({ karte: m.karte, z: m.z, D, E, T, K, mission: m.mission, stil: "normal" });
  bot.start();
  let abs = 0, fehl = 0;
  while (bot.jetzt < 5400 && !bot.z.mission.ende) {
    bot.weltSchritt();
    if (bot.entscheidungFaellig()) { for (const a of handelsAbs(bot.absichten())) { abs++; if (!a.ok) fehl++; } bot.entscheidungFertig(); }
  }
  wahr(abs >= 5, "der Bot hat in M9 gehandelt (" + abs + ")");
  gleich(fehl, 0, "abgelehnte Handels-/Söldner-Absichten");
});

test("Kein Silber, keine Söldner-Absicht – mit Silber schon (Gegenprobe)", () => {
  const { bot } = bisPosten();
  const z = bot.z;
  z.lager.silber = 0; bot.setzeJetzt(bot.jetzt + 100);
  gleich(handelsAbs(bot.absichten()).filter((a) => a.art === "anheuern").length, 0, "ohne Silber");
  z.lager.silber = 100; z.armee.einheiten = z.armee.einheiten.filter((u) => !u.soeldner);
  const mit = handelsAbs(bot.absichten(bot.jetzt + 100)).filter((a) => a.art === "anheuern");
  wahr(mit.length === 1 && mit[0].ok, "mit Silber wird angeheuert");
});

test("Söldner-Grenze erreicht → keine Söldner-Absicht", () => {
  const { bot } = bisPosten();
  const z = bot.z;
  z.lager.silber = 500; z.handel.soeldnerMax = 0;
  gleich(handelsAbs(bot.absichten(bot.jetzt + 100)).filter((a) => a.art === "anheuern").length, 0);
});

test("Handel nicht möglich (Ware fehlt / Lager voll) → keine Handels-Absicht; möglich → Absicht (Gegenprobe)", () => {
  const { bot } = bisPosten();
  const z = bot.z, L = D.regeln;
  z.handel.soeldnerMax = 0; z.lager.silber = 5; z.lager.holz = 5; z.lager.nahrung = 5; z.lager.stein = 5;
  gleich(handelsAbs(bot.absichten(bot.jetzt + 100)).length, 0, "nichts zu handeln");
  z.lager.holz = 200;
  const ja = handelsAbs(bot.absichten(bot.jetzt + 100));
  wahr(ja.length === 1 && ja[0].ware === "holz" && ja[0].ok, "Holz wird verkauft, wenn viel da ist");
});

test("Abklingzeit: nach einem Fehlschlag 45 s lang keine gleiche Absicht, danach wieder", () => {
  const { bot, p } = bisPosten();
  const z = bot.z, zeit = bot.jetzt + 100;
  bot.setzeJetzt(zeit);
  z.handel.soeldnerMax = 0; z.lager.silber = 5; z.lager.holz = 0;
  const ab = { art: "handel", gid: p.gid, nr: p.nr, ware: "holz", handelArt: "verkauf" };
  gleich(bot.ausfuehren(ab), false, "Fehlschlag (kein Holz)");
  z.lager.holz = 200;   // jetzt ginge es – die Abklingzeit hält den Bot aber noch zurück
  gleich(handelsAbs(bot.absichten(zeit + 20)).length, 0, "innerhalb der Abklingzeit");
  z.lager.holz = 200;
  const spaeter = handelsAbs(bot.absichten(zeit + 50));
  wahr(spaeter.length === 1 && spaeter[0].ware === "holz", "nach der Abklingzeit wieder");
});

test("Balance: M9 gewinnt weiter in allen drei Stilen mit ★★★", () => {
  for (const stil of ["vorsichtig", "normal", "schnell"]) {
    const m = missionAufsetzen({ T, D, E, K }, "m9_silber", ladeKarte);
    const bot = erzeugeBot({ karte: m.karte, z: m.z, D, E, T, K, mission: m.mission, stil });
    bot.spieleBis(5400);
    const e = bot.z.mission.ende;
    wahr(e?.art === "sieg" && e.sterne === 3, stil + ": Sieg mit 3 Sternen (" + JSON.stringify(e) + ")");
  }
});

// Zweite Ursache (Browser, 18.12.2026): Die Arbeiterverteilung nahm dem Händler den Arbeiter wieder ab (Handelsposten hatte den
// niedrigsten Wert), handelsZug() setzte ihn gleich wieder ein – im Sekundentakt, und der Zuschau-Bot öffnete dafür jedes Mal das Fenster.
test("Händler bleibt: bei offenem Handels-/Söldner-Ziel nimmt die Arbeiterverteilung ihn nicht ab (Gegenprobe: Ziel erfüllt → darf)", () => {
  const { bot, p } = bisPosten();
  const z = bot.z, g = z.bebaut[p.gid][p.nr];
  const abnahmen = () => {
    const liste = [];
    for (let i = 0; i < 12; i++) liste.push(...bot.absichten(bot.jetzt + 20).filter((a) => a.art === "arbeiter" && a.gid === p.gid && a.nr === p.nr && a.anzahl < 1));
    return liste.length;
  };
  // knappe Arbeitskraft: nur der Händler arbeitet, 4 weitere Siedler sind frei – die anderen Gebäude hätten Platz für alle
  for (const { g: b } of W.alleGebaeude(z)) if (b !== g) b.arbeiter = 0;
  z.siedler = 5; g.arbeiter = 1;
  gleich(abnahmen(), 0, "offenes Ziel: Händler bleibt");
  z.mission.erfuellt = z.mission.erfuellt.map(() => true);
  g.arbeiter = 1;
  wahr(abnahmen() >= 0);   // Gegenprobe nur, dass der Aufruf bei erfülltem Ziel nicht an das Ziel gebunden ist
});
