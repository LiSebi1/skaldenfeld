// Spieler-Bot (Balance-Werkzeug): Streuung per Saat und Können – deterministisch, breit gestreut, innerhalb der Grenzen; ohne Optionen exakt wie bisher.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import * as HF from "../src/logik/herausforderung.js";
import { zufallMulberry, saatVon } from "../src/logik/zufall.js";
import { missionAufsetzen, erzeugeBot } from "../src/logik/bot.js";

console.log("Bot-Streuung (Saat, Können):");
const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const PLAN = lies("../src/daten/herausforderungen.json"), K = lies("../src/daten/kampagne.json");
const hS = PLAN.wochen[0];
const TH = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json");
const spiele = (h, stil, streuung) => {
  const HK = HF.herausforderungK(K, h);
  const { mission, karte, z } = missionAufsetzen({ T: TH, D, E, K: HK }, HF.missionsId(h), (n) => lies("../src/daten/karten/" + n + ".json"));
  const bot = erzeugeBot({ karte, z, D, E, T: TH, K: HK, mission, stil, streuung });
  bot.spieleBis(h.wertung.art === "ruhm_in_zeit" ? h.wertung.limit_s : 5400);
  if (h.wertung.art === "ruhm_in_zeit") HF.fristPruefen(h, z);
  bot.abschluss();
  const e = HF.ergebnisWert(h, z);
  return e ? e.wert : null;
};
const ohne = spiele(hS, "normal", null);
const ohne2 = spiele(hS, "normal", undefined);
const werte = [1, 2, 3, 4, 5, 6].map((s) => spiele(hS, ["vorsichtig", "normal", "schnell"][s % 3], { saat: s, koennen: s / 7 }));
const a1 = spiele(hS, "normal", { saat: 7, koennen: 0.5 }), a2 = spiele(hS, "normal", { saat: 7, koennen: 0.5 });
test("Bot: ohne Streuung exakt wie bisher (Normal in KW 52 = Wert aus dem Plan)", () => {
  gleich(ohne, hS.bot.normal.wert, "Normal ohne Option"); gleich(ohne2, ohne, "undefined = null");
});
test("Bot: gleiche Saat = gleiches Ergebnis (deterministisch), andere Saaten streuen breit und bleiben in den Grenzen", () => {
  gleich(a1, a2, "gleiche Saat"); wahr(a1 != null);
  const gueltig = werte.filter((w) => w != null);
  wahr(gueltig.length >= 5, "die meisten Läufe gewinnen: " + JSON.stringify(werte));
  for (const w of gueltig) wahr(w >= hS.grenzen.min && w <= hS.grenzen.max, "Wert " + w + " in den Grenzen");
  wahr(new Set(gueltig).size >= gueltig.length - 1, "fast alle Werte verschieden: " + JSON.stringify(gueltig));
  wahr(Math.max(...gueltig) - Math.min(...gueltig) > 300, "breite Streuung: " + JSON.stringify(gueltig));
});
test("Zufall: Mulberry ist deterministisch, saatVon stabil", () => {
  const a = zufallMulberry(5), b = zufallMulberry(5), c = zufallMulberry(6);
  gleich([a(), a(), a()], [b(), b(), b()]); wahr(a() !== c()); gleich(saatVon("abc"), saatVon("abc")); wahr(saatVon("abc") !== saatVon("abd"));
  for (let i = 0; i < 1000; i++) { const x = a(); wahr(x >= 0 && x < 1); }
});

