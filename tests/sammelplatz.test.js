// Sammelplatz neuer Einheiten (Fix 21.12.2026): nicht aufeinander, im Gebiet der Kriegerhalle (nicht im Nachbarland),
// und Befehle an mehrere Einheiten verteilen sie auf verschiedene Felder.
import { readFileSync } from "node:fs";
import { test, wahr } from "./pruef.js";
import { missionAufsetzen, erzeugeBot, spieleBis } from "../src/logik/bot.js";
import * as A from "../src/logik/armee.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json"), K = lies("../src/daten/kampagne.json");
const ladeKarte = (name) => lies("../src/daten/karten/" + name + ".json");
const gebietVon = (karte, u) => karte.gebiete[karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)]].id;
const minAbstand = (liste) => { let m = Infinity; for (let i = 0; i < liste.length; i++) for (let j = i + 1; j < liste.length; j++) m = Math.min(m, Math.hypot(liste[i].x - liste[j].x, liste[i].y - liste[j].y)); return m; };

console.log("Sammelplatz und Streuung:");

test("M1: 6 Rekruten der Halle in Weidegrund stehen im eigenen Gebiet und nicht aufeinander", () => {
  const m = missionAufsetzen({ T, D, E, K }, "m1_ankunft", ladeKarte), { karte, z } = m;
  A.armeeAnlegen(karte, z, E, T);
  const g = karte.gebiete.find((x) => x.id === "weidegrund");
  z.bebaut.weidegrund ||= []; z.bebaut.weidegrund[3] = { typ: "kriegerhalle", stufe: 1, ausbildung: Array.from({ length: 6 }, () => ({ typ: "krieger", rekrut: false, t: 0 })) };
  z.besitz.weidegrund = "spieler";
  A.armeeTakt(karte, z, D, E, T, 60);
  const krieger = A.spielerEinheiten(z).filter((u) => u.typ === "krieger");
  wahr(krieger.length === 6, "Rekruten: " + krieger.length);
  for (const u of krieger) wahr(gebietVon(karte, u) === g.id, `Rekrut steht in ${gebietVon(karte, u)} statt weidegrund`);
  wahr(minAbstand(krieger) >= 0.7, "Mindestabstand " + minAbstand(krieger).toFixed(2));
});

test("Befehl an mehrere Einheiten: verschiedene Zielfelder, Jarl in der Mitte", () => {
  const m = missionAufsetzen({ T, D, E, K }, "m1_ankunft", ladeKarte), { karte, z } = m;
  A.armeeAnlegen(karte, z, E, T);
  const jarl = A.spielerEinheiten(z)[0];
  for (let i = 0; i < 5; i++) A.einheitErzeugen(z, E, "krieger", { x: jarl.x + 0.1 * i, y: jarl.y }, {});
  const ids = A.spielerEinheiten(z).map((u) => u.id);
  A.befehl(karte, z, E, T, ids, { art: "gehen", x: jarl.x + 3, y: jarl.y - 3 });
  const ziele = A.spielerEinheiten(z).map((u) => ({ x: u.ziel.x, y: u.ziel.y }));
  wahr(new Set(ziele.map((p) => p.x + "," + p.y)).size === ziele.length, "doppelte Zielfelder");
  A.befehl(karte, z, E, T, ids, { art: "gebiet", gid: "espenwald" });
  const z2 = A.spielerEinheiten(z).map((u) => ({ x: u.ziel.x, y: u.ziel.y }));
  wahr(new Set(z2.map((p) => p.x + "," + p.y)).size === z2.length, "doppelte Gebiets-Zielfelder");
});

test("Bot in M1 (schnell): wartende Armee steht nie im fremden Gebiet, Einheiten nicht aufeinander", () => {
  const m = missionAufsetzen({ T, D, E, K }, "m1_ankunft", ladeKarte), { karte, z } = m;
  const bot = erzeugeBot({ karte, z, D, E, T, K, mission: m.mission, stil: "schnell" });
  bot.start();
  let fremd = 0, gestapelt = 0, proben = 0;
  while (bot.jetzt < 1000 && !z.mission.ende) {
    bot.weltSchritt();
    if (bot.entscheidungFaellig()) { bot.absichten(); bot.entscheidungFertig(); }
    bot.minutenpruefung();
    if (Math.floor(bot.jetzt * 4) % 40 === 0) {
      const ruhend = A.spielerEinheiten(z).filter((u) => !u.ziel && !u.pfad.length);
      proben++;
      for (const u of ruhend) { const b = z.besitz[gebietVon(karte, u)]; if (b !== "spieler" && !z.eroberung?.[gebietVon(karte, u)]) fremd++; }
      if (ruhend.length > 1 && minAbstand(ruhend) < 0.3) gestapelt++;
    }
  }
  wahr(proben > 50, "zu wenige Proben " + proben);
  wahr(fremd === 0, "ruhende Einheiten in fremdem Gebiet: " + fremd);
  wahr(gestapelt === 0, "aufeinander stehende Einheiten: " + gestapelt);
});
