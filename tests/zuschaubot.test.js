import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { darfBot, echteSpielseite, botParam, zeigerDauer, zeigerPunkt, darfHandeln, entscheidungErlaubt, oberflaechenWeg, absichtText, tempoFaktorBot } from "../src/darstellung/zuschaubot.js";
import { missionAufsetzen, erzeugeBot } from "../src/logik/bot.js";

console.log("Zuschau-Bot (src/darstellung/zuschaubot.js):");

test("Berechtigung: Testserver (nicht skaldenfeld.com) immer, echte Seite nur mit Testkonto", () => {
  wahr(darfBot("localhost", null), "localhost");
  wahr(darfBot("192.168.1.20", null), "IP");
  wahr(darfBot("pc.tail1234.ts.net", { name: "x" }), "Tailscale");
  wahr(!darfBot("skaldenfeld.com", null), "nicht angemeldet");
  wahr(!darfBot("www.skaldenfeld.com", { name: "spieler" }), "normales Konto");
  wahr(!darfBot("skaldenfeld.com", { name: "spieler", test: false }), "test:false");
  wahr(!darfBot("skaldenfeld.com", { name: "spieler", test: "ja" }), "nur echtes true");
  wahr(darfBot("skaldenfeld.com", { name: "tester", test: true }), "Testkonto");
  wahr(darfBot("TEST.Skaldenfeld.com.", { test: true }), "Großschreibung/Punkt am Ende");
  wahr(echteSpielseite("beta.skaldenfeld.com") && !echteSpielseite("localhost") && !echteSpielseite("meinskaldenfeld.org"));
});
test("?bot=… liest den Stil; ohne/ungültig → nicht starten", () => {
  gleich(botParam("?mission=m1_ankunft&bot=schnell"), "schnell");
  gleich(botParam("?bot=Vorsichtig"), "vorsichtig");
  gleich(botParam("?bot=normal"), "normal");
  gleich(botParam("?bot"), "normal");
  gleich(botParam("?bot=1"), "normal");
  gleich(botParam("?mission=m1_ankunft"), null);
  gleich(botParam("?bot=wild"), null);
  gleich(botParam(""), null);
});
test("Zeigerdauer: 300–700 ms, mit Tempo schneller, nie unter 110 ms", () => {
  gleich(zeigerDauer(0, 1), 300); gleich(zeigerDauer(100, 1), 350); gleich(zeigerDauer(5000, 1), 700);
  wahr(zeigerDauer(400, 4) < zeigerDauer(400, 2) && zeigerDauer(400, 2) < zeigerDauer(400, 1), "Tempo macht schneller");
  gleich(zeigerDauer(0, 4), 120); wahr(zeigerDauer(0, 4) >= 110);
  gleich(tempoFaktorBot(1), 1); gleich(tempoFaktorBot(0), 1);
});
test("Zeigerbahn: Start/Ziel exakt, sanft (langsam an/aus), Bogen nach oben, Werte begrenzt", () => {
  const von = { x: 10, y: 400 }, nach = { x: 410, y: 400 };
  gleich(zeigerPunkt(von, nach, 0), { x: 10, y: 400 }); gleich(zeigerPunkt(von, nach, 1), { x: 410, y: 400 });
  gleich(zeigerPunkt(von, nach, -3), { x: 10, y: 400 }); gleich(zeigerPunkt(von, nach, 9), { x: 410, y: 400 });
  const m = zeigerPunkt(von, nach, 0.5);
  wahr(Math.abs(m.x - 210) < 1e-9, "Mitte in der Mitte"); wahr(m.y < 400, "Bogen nach oben");
  wahr(zeigerPunkt(von, nach, 0.1).x - 10 < 0.1 * 400, "langsamer Start");
  let letzte = -1; for (let i = 0; i <= 20; i++) { const x = zeigerPunkt(von, nach, i / 20).x; wahr(x >= letzte - 1e-9, "x wächst"); letzte = x; }
});
test("Takt: nur bei laufendem Spiel, ohne Dialog/Ende, wenn fällig; Pause und Dialog halten den Bot an", () => {
  const ok = { an: true, ende: false, dialog: false, tempo: 2, beschaeftigt: false, faellig: true };
  wahr(entscheidungErlaubt(ok)); wahr(darfHandeln(ok));
  wahr(!entscheidungErlaubt({ ...ok, faellig: false }), "nicht fällig");
  wahr(!entscheidungErlaubt({ ...ok, tempo: 0 }), "Pause");
  wahr(!entscheidungErlaubt({ ...ok, dialog: true }), "Dialog (Einsatz/Abschluss/Melder)");
  wahr(!entscheidungErlaubt({ ...ok, ende: true }), "Missionsende");
  wahr(!entscheidungErlaubt({ ...ok, an: false }), "Bot aus");
  wahr(!entscheidungErlaubt({ ...ok, beschaeftigt: true }), "Aktion läuft");
  wahr(!darfHandeln(null));
});
test("Oberflächenweg je Absicht-Art (echter Klick oder direkt)", () => {
  gleich(oberflaechenWeg({ art: "bauen", typ: "schmiede" }), { art: "platz", knopf: "bauen:schmiede" });
  gleich(oberflaechenWeg({ art: "ausbauen" }), { art: "platz", knopf: "ausbauen" });
  gleich(oberflaechenWeg({ art: "ausbilden", typ: "krieger" }), { art: "platz", knopf: "ausbilden:krieger" });
  gleich(oberflaechenWeg({ art: "schmieden", typ: "krieger", stufe: 2 }), { art: "platz", knopf: "schmieden:krieger:2" });
  gleich(oberflaechenWeg({ art: "anheuern", typ: "krieger" }), { art: "platz", knopf: "anheuern:krieger" });
  gleich(oberflaechenWeg({ art: "handel", ware: "holz", handelArt: "verkauf" }), { art: "platz", knopf: "handel:holz:verkauf" });
  gleich(oberflaechenWeg({ art: "besetzen" }), { art: "gebiet", knopf: "besetzen" });
  gleich(oberflaechenWeg({ art: "siegel" }), { art: "gebiet", knopf: "siegel" });
  gleich(oberflaechenWeg({ art: "armee" }), { art: "armee" });
  gleich(oberflaechenWeg({ art: "faehigkeit" }), { art: "faehigkeit" });
  gleich(oberflaechenWeg({ art: "arbeiter", leise: true }), { art: "direkt" }, "leise = ohne Zeigerfahrt");
  gleich(oberflaechenWeg({ art: "arbeiter" }), { art: "platz", knopf: "arbeiter" });
  gleich(oberflaechenWeg({ art: "erze", leise: true }), { art: "direkt" });
  gleich(oberflaechenWeg({ art: "schmelzwaren" }), { art: "direkt" });
  gleich(oberflaechenWeg(null), { art: "direkt" });
});
test("Absicht-Text: Text und Grund, gekürzt", () => {
  gleich(absichtText({ text: "Schmiede", grund: "Eisen fehlt" }), "Schmiede – Eisen fehlt");
  gleich(absichtText({ text: "Schmiede – Eisen fehlt", grund: "Eisen fehlt" }), "Schmiede – Eisen fehlt");
  gleich(absichtText(null), "");
  wahr(absichtText({ text: "x".repeat(300) }).length <= 140);
});
test("Bot-Hilfe setzeJetzt: Spielzeit von außen, Entscheidungen nur wenn fällig, kein Nachholen", () => {
  const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
  const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json"), K = lies("../src/daten/kampagne.json");
  const m = missionAufsetzen({ T, D, E, K }, "m1_ankunft", (n) => lies("../src/daten/karten/" + n + ".json"));
  const bot = erzeugeBot({ karte: m.karte, z: m.z, D, E, T, K, mission: m.mission, stil: "normal" });
  bot.setzeJetzt(0); wahr(bot.entscheidungFaellig(), "zu Beginn fällig");
  bot.entscheide(); bot.entscheidungFertig();
  bot.setzeJetzt(1); wahr(!bot.entscheidungFaellig(), "1 s später noch nicht");
  bot.setzeJetzt(2); wahr(bot.entscheidungFaellig(), "nach 2 s wieder");
  bot.entscheidungFertig(); bot.setzeJetzt(600); wahr(bot.entscheidungFaellig());
  bot.entscheidungFertig(); wahr(!bot.entscheidungFaellig(), "nach langer Pause nur eine Entscheidung, nicht 300 nachholen");
  gleich(bot.jetzt, 600);
});
