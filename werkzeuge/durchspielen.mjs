#!/usr/bin/env node
// Spieler-Bot für die Balance-Prüfung: spielt EINE Skaldenfeld-Mission ohne Oberfläche rein rechnerisch durch.
//
//   node werkzeuge/durchspielen.mjs m3_rabenfels --stil normal --max 5400 --json bericht.json
//
// Aufrufe:  <mission-id>   m1_ankunft | m2_kupferhang | m3_rabenfels | m4_frostpass | m5_gluttal
//   --stil vorsichtig|normal|schnell   (Standard normal)
//   --max <Sekunden Spielzeit>         (Standard 5400 = 90 min)
//   --json <Datei>                     ausführlicher Bericht als JSON
//   --dt <s>   Spielschritt (0,25)     --entscheid <s>  Bot-Entscheidung alle … s (2)
//   --clanruhm <n>   Clan-Ruhm aus früheren Missionen (Standard: Summe der 2-Sterne-Schwellen der Vorgänger)
//   --stau <s>  Mindestdauer für Stau-Hinweise (180)   --lang  ganze Zeitleiste auf die Konsole   --leise  nur Kurzzeile
//   --hf <woche>   statt einer Kampagnen-Mission eine Wochen-Herausforderung spielen, z. B. --hf 2026-W52 (Plan: src/daten/herausforderungen.json);
//                  Ergebnis ist der Wert der Wertung (Zeit bei „schnellster_sieg“, Ruhm bei „ruhm_in_zeit“) – steht auch im JSON-Bericht unter „herausforderung“
//   --saat <n> --koennen <0..1>   menschliche Streuung (deterministisch aus der Saat; ohne beide Optionen exakt wie bisher)
//   --debug <s>  gibt ab dieser Spielsekunde einmal Lage, Wunschliste und Bauplätze auf stderr aus (zum Fehlersuchen des Bots)
//
// Der Bot nutzt nur die öffentlichen Spielfunktionen aus src/logik (dieselben, die heerfahrt.js bei einem Knopfdruck
// aufruft) und ändert nichts am Spiel. Die Spielregeln selbst werden hier NICHT nachgebaut – er rechnet mit
// W.takt / A.armeeTakt / KI.kiTakt / MI.missionTakt, genau wie die Spielschleife.
// Das „Gehirn“ des Bots steht in src/logik/bot.js (wird auch im Browser wiederverwendet); diese Datei ist nur die Hülle:
// Argumente lesen, Mission aufsetzen, Spielschleife laufen lassen, Bericht schreiben.
// Bekannte Vereinfachungen des Bots gegenüber einem Menschen: keine Laufwege der Siedler zur Baustelle (Bau beginnt sofort,
// sobald ein freier Siedler da ist), Entscheidungen im festen Takt, kein Kartenblick (er kennt alle Gebiete).

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import * as MI from "../src/logik/mission.js";
import { STILE, zeitText, missionAufsetzen, erzeugeBot } from "../src/logik/bot.js";
import * as W from "../src/logik/wirtschaft.js";
import * as HF from "../src/logik/herausforderung.js";

const HIER = dirname(fileURLToPath(import.meta.url));
const lies = (p) => JSON.parse(readFileSync(resolve(HIER, p), "utf8"));

// ---------------------------------------------------------------- Aufruf
function leseArgs(argv) {
  const o = { mission: null, stil: "normal", max: 5400, json: null, dt: 0.25, entscheid: 2, clanruhm: null, stau: 180, lang: false, leise: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], nimm = () => argv[++i];
    if (a === "--stil") o.stil = nimm();
    else if (a === "--max") o.max = Number(nimm());
    else if (a === "--json") o.json = nimm();
    else if (a === "--dt") o.dt = Number(nimm());
    else if (a === "--entscheid") o.entscheid = Number(nimm());
    else if (a === "--clanruhm") o.clanruhm = Number(nimm());
    else if (a === "--stau") o.stau = Number(nimm());
    else if (a === "--lang") o.lang = true;
    else if (a === "--debug") o.debug = Number(nimm());
    else if (a === "--debug-platz") o.debugPlatz = nimm();
    else if (a === "--leise") o.leise = true;
    else if (a === "--hf") o.hf = nimm();
    else if (a === "--saat") o.saat = Number(nimm());
    else if (a === "--koennen") o.koennen = Number(nimm());
    else if (a.startsWith("--")) { console.error("Unbekannte Option: " + a); process.exit(2); }
    else o.mission = a;
  }
  return o;
}
const opt = leseArgs(process.argv.slice(2));
if ((!opt.mission && !opt.hf) || !STILE[opt.stil]) {
  console.error("Aufruf: node werkzeuge/durchspielen.mjs <mission-id> [--stil vorsichtig|normal|schnell] [--max s] [--json datei]");
  process.exit(2);
}
const STIL = STILE[opt.stil];

// ---------------------------------------------------------------- Daten laden und Mission aufsetzen (wie heerfahrt.js start())
const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json");
let K = lies("../src/daten/kampagne.json");
// Wochen-Herausforderung: eigene Mini-Kampagne mit genau einer Mission (wie im Spiel, siehe src/logik/herausforderung.js)
let hfEintrag = null;
if (opt.hf) {
  hfEintrag = HF.herausforderungNach(lies("../src/daten/herausforderungen.json"), opt.hf);
  if (!hfEintrag) { console.error("Unbekannte Herausforderung: " + opt.hf); process.exit(2); }
  K = HF.herausforderungK(K, hfEintrag);
  opt.mission = HF.missionsId(hfEintrag);
  if (hfEintrag.wertung.art === "ruhm_in_zeit" && opt.max > hfEintrag.wertung.limit_s) opt.max = hfEintrag.wertung.limit_s;
}
if (!MI.missionNach(K, opt.mission)) { console.error("Unbekannte Mission: " + opt.mission + " (gültig: " + MI.alleMissionen(K).map((m) => m.id).join(", ") + ")"); process.exit(2); }
const { mission, kamp, karte, z, E: EM } = missionAufsetzen({ T, D, E, K }, opt.mission, (name) => lies("../src/daten/karten/" + name + ".json"), opt.clanruhm);
const paket = lies("../package.json");

// ---------------------------------------------------------------- Bot erzeugen und spielen
const bot = erzeugeBot({ karte, z, D, E: EM, T, K, mission, stil: opt.stil, entscheidAlle: opt.entscheid, dt: opt.dt,
  streuung: (opt.saat != null || opt.koennen != null) ? { saat: opt.saat ?? 1, koennen: opt.koennen ?? 0.5 } : null,
  debug: { ab: opt.debug, platz: opt.debugPlatz, schreibe: (t) => console.error(t) } });
const { zeitleiste, verlauf, frostRaids, botProbleme, zaehler, zielZeit, stauListe } = bot;
const DT = opt.dt;

const t0 = Date.now();
bot.spieleBis(opt.max);
if (hfEintrag) HF.fristPruefen(hfEintrag, z);   // ruhm_in_zeit: Zeit um → Ende
bot.abschluss();
const jetzt = bot.jetzt;
const laufzeitMs = Date.now() - t0;

// ================================================================ Bericht
const ende = z.mission.ende;
const ergebnisArt = ende ? (ende.art === "sieg" ? "Sieg" : ende.art === "ablauf" ? "Zeit abgelaufen" : "Niederlage") : "Zeitlimit";
const sternAnz = MI.sterne(mission, z.mission.ruhm);
const bericht = {
  mission: mission.id, titel: mission.titel, stil: opt.stil, version: paket.version, einstellungen: { max_s: opt.max, dt: DT, entscheid_s: opt.entscheid, clanruhm: kamp.clanRuhm, stil: STIL, jarlFaehigkeiten: z.mission.faehigkeiten },
  ergebnis: { art: ergebnisArt, grund: ende?.grund || (ende ? "" : `nach ${zeitText(opt.max)} nicht beendet`), spielzeit_s: Math.round(jetzt), spielzeit: zeitText(jetzt), ruhm: Math.floor(z.mission.ruhm), sterne: ende?.art === "sieg" ? ende.sterne : (ende ? 0 : sternAnz), sterne_hinweis: ende?.art === "sieg" ? "" : "bei Sieg gäbe es jetzt " + sternAnz, sterne_plan: bot.sterneInfo.aufgegeben ? "★★★ aufgegeben: " + bot.sterneInfo.aufgegeben : (ende?.art === "sieg" && ende.sterne < 3 ? "★★★ nicht erreicht (Plan war nie aktiv)" : ""),
    ziele: mission.ziele.map((zl, i) => ({ text: zl.text, erfuellt: !!z.mission.erfuellt[i], zeit_s: zielZeit[i], zeit: zielZeit[i] != null ? zeitText(zielZeit[i]) : null })) },
  laufzeit_ms: laufzeitMs,
  herausforderung: hfEintrag ? { woche: hfEintrag.woche, art: hfEintrag.wertung.art, ergebnis: HF.ergebnisWert(hfEintrag, z) } : undefined,
  zeitleiste, verlauf, frostUeberfaelle: frostRaids,
  stauHinweise: stauListe.filter((s) => s.dauer_s >= opt.stau).sort((a, b) => a.von - b.von),
  stauKurz: stauListe.filter((s) => s.dauer_s < opt.stau).sort((a, b) => a.von - b.von),
  statistik: { ...zaehler, ruhmLog: z.mission.ruhmLog, besiegt: z.mission.besiegt, ausruestung: W.ausruestungObjekt(z), endbesitz: Object.fromEntries(Object.entries(z.besitz)) },
  botHinweise: { abgelehnteAktionen: botProbleme, bekannteVereinfachungen: ["keine Laufwege zur Baustelle (Bau startet sofort, sobald ein freier Siedler da ist)", "Entscheidungen alle " + opt.entscheid + " s", "Bot kennt alle Gebiete (kein Nebel)", "Armee marschiert immer geschlossen; keine Einzelbefehle/Fokusfeuer", "keine Abrisse/Umbauten"] },
};
if (opt.json) writeFileSync(resolve(process.cwd(), opt.json), JSON.stringify(bericht, null, 1), "utf8");

const wichtige = zeitleiste.filter((e) => e.wichtig);
const hfErg = hfEintrag ? HF.ergebnisWert(hfEintrag, z) : null;
const kurz = (hfEintrag ? `[Herausforderung ${hfEintrag.woche}, ${hfEintrag.wertung.art}] WERT=${hfErg ? hfErg.wert : "keiner"} ` : "") + `${mission.id} [${opt.stil}]: ${ergebnisArt}${ende?.art === "sieg" ? ` (${ende.sterne} Sterne)` : ""} nach ${zeitText(jetzt)}, Ruhm ${Math.floor(z.mission.ruhm)}, Ziele ${z.mission.erfuellt.filter(Boolean).length}/${mission.ziele.length}${bericht.ergebnis.sterne_plan ? " [" + bericht.ergebnis.sterne_plan + "]" : ""}, Laufzeit ${(laufzeitMs / 1000).toFixed(1)} s`;
if (opt.leise) { console.log(kurz); process.exit(0); }
console.log("=".repeat(78));
console.log(`Skaldenfeld-Durchspiel-Bot v${paket.version} – ${mission.nr}. ${mission.titel} (${mission.id}), Stil: ${opt.stil}`);
console.log("=".repeat(78));
console.log(`Ergebnis: ${ergebnisArt}${ende?.grund ? " – " + ende.grund : ""}`);
console.log(`Spielzeit: ${zeitText(jetzt)} (${Math.round(jetzt)} s), Ruhm ${Math.floor(z.mission.ruhm)}, Sterne ${ende?.art === "sieg" ? ende.sterne : "– (bei Sieg: " + sternAnz + ")"}, Rechenzeit ${(laufzeitMs / 1000).toFixed(1)} s`);
console.log("Ziele:");
mission.ziele.forEach((zl, i) => console.log(`  [${z.mission.erfuellt[i] ? "x" : " "}] ${zl.text}${zielZeit[i] != null ? "  → " + zeitText(zielZeit[i]) : ""}`));
console.log(`Bilanz: ${zaehler.gebaut} gebaut, ${zaehler.ausgebaut} ausgebaut, ${zaehler.besetzt} besetzt, ${zaehler.ausgebildet} ausgebildet, ${zaehler.geschmiedet} geschmiedet, ${zaehler.angriffe} Angriffe, ${zaehler.rueckzuege} Rückzüge`);
console.log(`Eigene Verluste: ${JSON.stringify(zaehler.eigeneVerluste)}, Siedler gefallen: ${zaehler.siedlerGefallen}; besiegte Gegner: ${JSON.stringify(zaehler.gegnerBesiegt)}`);
console.log("\nZeitleiste (wichtige Ereignisse" + (opt.lang ? ", alle" : "") + "):");
for (const e of (opt.lang ? zeitleiste : wichtige).slice(0, opt.lang ? 9999 : 100)) console.log(`  ${e.zeit}  ${e.text}`);
if (!opt.lang && wichtige.length > 100) console.log(`  … (${wichtige.length - 100} weitere – siehe --json / --lang)`);
console.log("\nVerlauf (alle 5 min):  min | Holz Stein Nahr Silb | Kup Zinn Eisenerz Bronze Eisen | Siedler/Plätze | Armee | Besitz | Ruhm");
for (const v of verlauf.filter((x, i) => x.min % 5 === 0 || i === verlauf.length - 1)) console.log(`  ${String(v.min).padStart(3)} | ${[v.holz, v.stein, v.nahrung, v.silber].map((x) => String(x).padStart(4)).join(" ")} | ${[v.kupfererz, v.zinnerz, v.eisenerz, v.bronze, v.eisen].map((x) => String(x).padStart(4)).join(" ")} | ${String(v.siedler).padStart(3)}/${String(v.wohnplaetze).padEnd(3)} | ${String(v.armee).padStart(3)}${v.jarl ? "+J" : "  "} | ${String(v.besitz).padStart(2)} | ${String(v.ruhm).padStart(4)}${v.hunger ? "  HUNGER" : ""}`);
console.log("\nStau-Hinweise (≥ " + opt.stau + " s):");
if (!bericht.stauHinweise.length) console.log("  keine");
for (const s of bericht.stauHinweise) console.log(`  ${zeitText(s.von)}–${zeitText(s.bis)} (${Math.round(s.dauer_s / 60 * 10) / 10} min) [${s.art}] ${s.text}`);
if (Object.keys(botProbleme).length) { console.log("\nAbgelehnte Bot-Aktionen (Hinweis auf Bot-Schwäche):"); for (const [k, n] of Object.entries(botProbleme).sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`  ${n}×  ${k}`); }
if (frostRaids.length) { console.log("\nFrost-Überfälle:"); for (const r of frostRaids) console.log(`  ${zeitText(r.start)} → ${r.zielName} (${r.anzahl} Frostkriecher, Opfer ${r.opfer === "raben" ? "Rabenclan" : "du"}): ${r.ausgang || "läuft noch"}, Beute ${r.beute}, Siedler tot ${r.siedlerTot}, eigene Einheiten tot ${r.eigeneTot}`); }
console.log("\n" + kurz);
