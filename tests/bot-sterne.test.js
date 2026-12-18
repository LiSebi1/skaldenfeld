// 3-Sterne-Plan des Bots (src/logik/bot.js): Der Bot hält das LETZTE Missionsziel zurück, bis genug Ruhm für ★★★ da ist.
// Die Mission endet von selbst, sobald alle Ziele erfüllt sind – ohne den Plan endet sie oft mit 1–2 Sternen.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { missionAufsetzen, erzeugeBot } from "../src/logik/bot.js";
import * as MI from "../src/logik/mission.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json"), K = lies("../src/daten/kampagne.json");
const ladeKarte = (name) => lies("../src/daten/karten/" + name + ".json");

// Spielt eine Mission durch und merkt sich: Absichten, ob die Mission je endete, während Ruhm für ★★★ fehlte (vor der Zeitgrenze)
function spiele(id, stil, dreiSterne = true, max = 5400) {
  const m = missionAufsetzen({ T, D, E, K }, id, ladeKarte);
  const bot = erzeugeBot({ karte: m.karte, z: m.z, D, E, T, K, mission: m.mission, stil, dreiSterne });
  const absichten = [], schwelle = m.mission.sterne_ruhm[1];
  let fruehEnde = false, ersterPlan = null;
  bot.start();
  while (bot.jetzt < max && !bot.z.mission.ende) {
    bot.weltSchritt();
    if (bot.entscheidungFaellig()) {
      const a = bot.absichten(); absichten.push(...a); bot.entscheidungFertig();
      if (!ersterPlan && a.some((x) => x.art === "ruhm")) ersterPlan = { t: bot.jetzt, ruhm: bot.z.mission.ruhm };
    }
    bot.minutenpruefung();
  }
  const ende = bot.z.mission.ende;
  if (ende?.art === "sieg" && bot.z.mission.ruhm < schwelle && bot.jetzt < 4500) fruehEnde = true;
  return { bot, absichten, ende, schwelle, fruehEnde, ersterPlan, sterne: ende ? MI.sterne(m.mission, bot.z.mission.ruhm) : 0 };
}

console.log("Bot: 3-Sterne-Plan (tests/bot-sterne.test.js):");

test("M1 normal: Bot hält das letzte Ziel zurück, zeigt „Ruhm sammeln für ★★★ (noch …)“ und siegt mit 3 Sternen", () => {
  const r = spiele("m1_ankunft", "normal");
  wahr(r.ersterPlan, "keine Ruhm-Absicht gesehen – der Plan wurde nie aktiv");
  wahr(r.ersterPlan.ruhm < r.schwelle, "Plan aktiv, obwohl der Ruhm schon reicht");
  const a = r.absichten.find((x) => x.art === "ruhm");
  wahr(/Ruhm sammeln für ★★★ \(noch \d+\)/.test(a.text), "Text: " + a.text);
  wahr(a.grund && a.ok === true, "Absicht ohne Grund / nicht ausgeführt");
  gleich(r.fruehEnde, false, "Mission endete trotz fehlendem Ruhm vor der Zeitgrenze:");
  gleich(r.ende?.art, "sieg");
  gleich(r.sterne, 3, "Sterne:");
});

test("M1: Während des Plans erobert/besetzt der Bot weiter (Ruhm steigt), aber nie das zurückgehaltene Gebiet vor der Schwelle", () => {
  const r = spiele("m1_ankunft", "schnell");
  const spaet = r.absichten.filter((x) => x.art === "armee" && /★★★/.test(x.grund));
  wahr(spaet.length >= 1, "keine Armee-Absicht mit Ruhm-Hinweis");
  wahr(r.bot.z.mission.ruhm >= r.schwelle, "Ruhm " + r.bot.z.mission.ruhm + " < " + r.schwelle);
  gleich(r.sterne, 3);
});

test("M5 (nur Siegel-Ziel): Siegel wird bis 200 Ruhm nicht geöffnet", () => {
  const r = spiele("m5_gluttal", "normal");
  const siegel = r.absichten.filter((x) => x.art === "siegel");
  wahr(siegel.length >= 1, "Siegel nie geöffnet");
  gleich(r.fruehEnde, false, "Siegel zu früh geöffnet:");
  gleich(r.sterne, 3);
});

test("Gegenprobe: ohne 3-Sterne-Plan endet M1 normal vorzeitig mit weniger als 3 Sternen", () => {
  const r = spiele("m1_ankunft", "normal", false);
  gleich(r.ersterPlan, null, "Ruhm-Absicht trotz abgeschaltetem Plan:");
  wahr(r.sterne < 3, "auch ohne Plan 3 Sterne – Gegenprobe taugt nicht");
  wahr(r.bot.z.mission.ruhm < r.schwelle, "Ruhm reichte schon");
});

test("Zeitgrenze: Ist ★★★ unerreichbar (Schwelle künstlich hoch), gibt der Bot das Ziel frei und siegt trotzdem", () => {
  const m = missionAufsetzen({ T, D, E, K }, "m1_ankunft", ladeKarte);
  m.mission.sterne_ruhm = [30, 99999];   // unerreichbar
  const bot = erzeugeBot({ karte: m.karte, z: m.z, D, E, T, K, mission: m.mission, stil: "normal" });
  bot.spieleBis(5400);
  gleich(bot.z.mission.ende?.art, "sieg", "Mission endete nicht mit Sieg:");
  wahr(bot.jetzt <= 4800, "Freigabe zu spät: " + bot.jetzt);
  wahr(bot.sterneInfo.aufgegeben, "kein Vermerk, warum ★★★ aufgegeben wurde");
  wahr(bot.zeitleiste.some((e) => e.art === "ruhm" && /aufgegeben/.test(e.text)), "Zeitleiste ohne Vermerk");
});
