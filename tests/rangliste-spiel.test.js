// Wochen-Rangliste im Spiel (Etappe 1): Texte der Startkarte (Deutsch/Englisch), Mehrspieler-Liste, Bot-Probelauf einer Herausforderung
// durch die echte Missions-Logik, Kampagnen-Stand bleibt unberührt (alter Stand lädt weiter) und Quelltext-Wächter für den Spiel-Weg.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen } from "../src/sprache.js";
import * as HF from "../src/logik/herausforderung.js";
import * as MI from "../src/logik/mission.js";
import * as W from "../src/logik/wirtschaft.js";
import { startTexte, ranglisteKarte, mehrspielerArten } from "../src/logik/startseite.js";
import { kartenZeile, restText, wertungText, wertungKurz } from "../src/darstellung/rangliste.js";
import { missionAufsetzen, erzeugeBot } from "../src/logik/bot.js";
import { plausibel } from "../src/logik/herausforderung.js";

console.log("Wochen-Rangliste im Spiel:");

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const K = lies("../src/daten/kampagne.json"), PLAN = lies("../src/daten/herausforderungen.json");
const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json");
const quelle = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const T0 = Date.parse("2026-12-20T12:00:00+01:00"), T1 = Date.parse("2026-12-22T10:00:00+01:00");
const rlLaeuft = (ms) => { const a = HF.aktuell(PLAN, ms); return { zustand: a.zustand, titel: a.h.titel, titel_en: a.h.titel_en, restMs: a.restMs, woche: a.woche }; };

test("Startkarte: „Wochen-Rangliste · Titel · noch n Tage“ (Deutsch), ohne „bald“", () => {
  spracheFestlegen("de");
  const n = startTexte(K, MI.neueKampagne(), rlLaeuft(T1));
  gleich(n.rangliste.klein, "🏆 Wochen-Rangliste"); gleich(n.rangliste.titel, PLAN.wochen[0].titel); gleich(n.rangliste.zeile, "noch 5 Tage");
  wahr(!("bald" in n.rangliste), "keine „bald“-Marke an der Rangliste-Karte");
  gleich(startTexte(K, MI.neueKampagne(), { ...rlLaeuft(T1), restMs: 20 * 3600e3 }).rangliste.zeile, "noch 20 Std."); gleich(startTexte(K, MI.neueKampagne(), { ...rlLaeuft(T1), restMs: 24 * 3600e3 }).rangliste.zeile, "noch 1 Tag");
});
test("Startkarte: vor dem Start „Startet Montag“, ohne Daten neutral – Englisch übersetzt", () => {
  spracheFestlegen("de");
  gleich(ranglisteKarte(HF.aktuell(PLAN, T0)).zeile, "Startet Montag"); gleich(ranglisteKarte(null).zeile, "Jede Woche neu"); gleich(ranglisteKarte({ zustand: "keine" }).zeile, "Jede Woche neu");
  spracheFestlegen("en");
  try {
    const n = startTexte(K, MI.neueKampagne(), rlLaeuft(T1)).rangliste;
    gleich(n.klein, "🏆 Weekly leaderboard"); gleich(n.titel, PLAN.wochen[0].titel_en); gleich(n.zeile, "5 days left");
    gleich(ranglisteKarte(HF.aktuell(PLAN, T0)).zeile, "Starts Monday"); gleich(ranglisteKarte(null).zeile, "New every week");
    gleich(kartenZeile(rlLaeuft(T1)), "5 days left"); gleich(kartenZeile({ zustand: "startet" }), "Starts Monday");
    gleich(restText(4 * 864e5 + 6 * 3600e3), "4 d 6 h left"); wahr(/Scored by: fastest victory/.test(wertungText({ art: "schnellster_sieg" })));
    gleich(wertungText({ art: "ruhm_in_zeit", limit_s: 1800 }), "⭐ Scored by: most Renown after 30 minutes"); gleich(wertungKurz({ art: "ruhm_in_zeit", limit_s: 1800 }), "most Renown after 30 min");
    for (const h of PLAN.wochen) wahr(!/[äöüß]/.test(h.titel_en + h.regel_en + JSON.stringify(h.mission.ziele.map((z) => z.text_en))), h.woche + ": Englisch ohne Umlaute");
  } finally { spracheFestlegen("de"); }
});
test("Deutsch bleibt unverändert: Wertungs- und Restzeit-Texte", () => {
  spracheFestlegen("de");
  gleich(wertungText({ art: "schnellster_sieg" }), "⏱ Es zählt: schnellster Sieg"); gleich(wertungText({ art: "ruhm_in_zeit", limit_s: 1500 }), "⭐ Es zählt: möglichst viel Ruhm nach 25 Minuten");
  gleich(restText(4 * 864e5 + 6 * 3600e3), "noch 4 T 6 h"); gleich(restText(5 * 3600e3), "noch 5 h");
});
test("Mehrspieler-Fenster: die Rangliste ist verfügbar, die anderen drei bleiben „bald“ (Karte „Mehrspieler“ unverändert)", () => {
  const arten = mehrspielerArten();
  gleich(arten.filter((a) => a.verfuegbar).map((a) => a.name), ["Rangliste"]); gleich(arten.filter((a) => !a.verfuegbar).length, 3);
  gleich(startTexte(K, MI.neueKampagne()).mehrspieler.bald, "bald", "die alten Texte bleiben");
  const q = quelle("../src/darstellung/startseite.js");
  wahr(/a\.verfuegbar \? el\("span", \{ class: "st-da" \}/.test(q) && /class: "st-bald"/.test(q), "Anzeige unterscheidet verfügbar/bald");
});

// ---------- Probelauf mit der echten Missions-Logik ----------
const hS = PLAN.wochen[0], hR = PLAN.wochen[1];
const lauf = (h, stil) => {
  const HK = HF.herausforderungK(K, h);
  const { mission, kamp, karte, z } = missionAufsetzen({ T, D, E, K: HK }, HF.missionsId(h), (n) => lies("../src/daten/karten/" + n + ".json"));
  const bot = erzeugeBot({ karte, z, D, E, T, K: HK, mission, stil });
  const verlauf = []; let letzt = -1;
  // die Herausforderung wird wie im Spiel Schritt für Schritt gerechnet; alle 30 Spielsekunden eine Spur-Probe (wie heerfahrt.js hfProbe)
  const probe = (ende) => { const zeit = Math.round(z.zeit * 10) / 10; if (zeit > letzt && (ende || !verlauf.length || zeit - letzt >= HF.VERLAUF_SCHRITT_S)) { verlauf.push([zeit, z.siedler || 0, Object.values(z.besitz).filter((b) => b === "spieler").length, Math.floor(z.mission.ruhm), 1]); letzt = zeit; } };
  for (let t = 0; t < 7200 && !z.mission.ende; t += 20) { bot.spieleBis(t + 20); probe(false); HF.fristPruefen(h, z); }
  probe(true);
  return { z, kamp, erg: HF.ergebnisWert(h, z), verlauf, bot };
};
const lN = lauf(hS, "normal");
test("Probelauf „schnellster Sieg“ (W52): Bot gewinnt in der Mini-Kampagne, Wert liegt in den Grenzen und ist plausibel", () => {
  wahr(lN.erg && lN.erg.sieg, "gewonnen"); gleich(lN.erg.wert, hS.bot.normal.wert, "gleiches Ergebnis wie im Plan eingetragen (Bot ist deterministisch)");
  wahr(lN.erg.wert >= hS.grenzen.min && lN.erg.wert <= hS.grenzen.max, "in den Grenzen");
  gleich(plausibel(hS, { wert: lN.erg.wert, dauer_s: lN.z.zeit, wand_s: lN.z.zeit / 4, verlauf: lN.verlauf }), { ok: true });
  gleich(plausibel(hS, { wert: lN.erg.wert, dauer_s: lN.z.zeit, wand_s: lN.z.zeit / 4, verlauf: null }).ok, false, "Gegenprobe: ohne Spur auffällig");
});
const lR = lauf(hR, "vorsichtig");
test("Probelauf „Ruhm in Zeit“ (W53): endet genau mit der Frist, Ruhm zählt, plausibel", () => {
  gleich(lR.z.mission.ende.art, "ablauf"); wahr(lR.z.zeit >= hR.wertung.limit_s && lR.z.zeit < hR.wertung.limit_s + 25, "Ende bei " + lR.z.zeit);
  gleich(lR.erg.wert, hR.bot.vorsichtig.wert); wahr(lR.erg.wert > 0 && lR.erg.wert <= hR.grenzen.max);
  gleich(plausibel(hR, { wert: lR.erg.wert, dauer_s: lR.z.zeit, wand_s: lR.z.zeit / 2, verlauf: lR.verlauf }), { ok: true });
});

// ---------- Kampagnen-Stand bleibt unberührt ----------
test("Alter Kampagnen-Stand lädt weiter und wird von der Herausforderung nicht verändert", () => {
  const kamp = MI.neueKampagne(); const ms = MI.alleMissionen(K);
  ms.slice(0, 6).forEach((m) => MI.missionAbschliessen(K, kamp, m.id, m.sterne_ruhm[1])); kamp.zuletzt = { mission: ms[6].id };
  const text = JSON.stringify(kamp);
  // Herausforderung aufbauen und „spielen“ (eigene Mini-Kampagne, eigener Zustand) – der gespeicherte Text bleibt gleich
  const HK = HF.herausforderungK(K, hS), frisch = MI.neueKampagne();
  gleich(MI.missionOffen(HK, frisch, HF.missionsId(hS)), true); MI.zuletztSetzen(frisch, { mission: HF.missionsId(hS) });
  gleich(JSON.stringify(kamp), text, "echte Kampagne unverändert"); const neu = MI.kampagneLaden(text); gleich(neu.missionen, kamp.missionen, "alter Stand lädt unverändert"); gleich(neu.zuletzt, kamp.zuletzt); gleich(neu.clanRuhm, kamp.clanRuhm);
  gleich(MI.missionOffen(K, MI.kampagneLaden(text), ms[6].id), true, "nächste Kampagnen-Mission bleibt offen");
  wahr(!MI.alleMissionen(HK).some((m) => ms.some((x) => x.id === m.id)), "Mini-Kampagne enthält keine Kampagnen-Mission");
  // ein Missions-Spielstand der Kampagne lädt weiter (Speichern/Laden der Wirtschaft)
  const { karte, z } = missionAufsetzen({ T, D, E, K }, ms[2].id, (n) => lies("../src/daten/karten/" + n + ".json"));
  const geladen = W.laden(W.speichern(z), karte); wahr(geladen && geladen.mission && geladen.mission.id === ms[2].id, "Missions-Spielstand lädt");
});

// ---------- Quelltext-Wächter: der Spiel-Weg fasst die Kampagne nicht an ----------
test("heerfahrt.js: Herausforderung speichert/hochlädt nichts, setzt „zuletzt“ nicht, nutzt eigene Mini-Kampagne, Bot-Knopf aus", () => {
  const q = quelle("../src/darstellung/heerfahrt.js");
  wahr(/function speichereKampagne\(k\) \{ if \(hfModus\) return;/.test(q), "Kampagnen-Speichern gesperrt");
  wahr(/if \(!zuschauLauf && !hfEintrag && !freiWahl && MI\.zuletztSetzen/.test(q), "„zuletzt“ bleibt aus");
  wahr(/const ladeStand = \(\) => \{ if \(hfEintrag\) return null;/.test(q), "Herausforderung beginnt immer neu");
  wahr(/if \(zuschauLauf \|\| hfEintrag \|\| zustand\?\.mission\?\.ende\) return;/.test(q), "kein Spielstand-Speichern");
  wahr(/K = HF\.herausforderungK\(K0, hfEintrag\);[^\n]*kamp = MI\.neueKampagne\(\)/.test(q), "Mini-Kampagne + leerer Kampagnen-Stand");
  wahr(/if \(hfEintrag\) \{ hfEnde\(\); return; \}/.test(q), "eigenes Ende ohne missionAbschliessen");
  wahr(/if \(mission && !zuschauLauf && !hfEintrag\) zuschauBotAn/.test(q), "Zuschau-Bot nicht in der Herausforderung");
  wahr(/umleiten = zuschauLauf \|\| hfWoche \|\| freiWahl \|\| q\.has\("kriegsrat"\) \? null/.test(q), "keine Weiterleitung auf eine andere Mission");
  wahr(/abgleichBeiRueckkehr\(hfEintrag \? \[\]/.test(q), "kein Neuladen durch fremde Geräte während des Versuchs");
});
test("Ablauf-Spur im Spiel: Proben alle 30 s, Server-Grenze passt zur Spielseite", () => {
  gleich(HF.VERLAUF_SCHRITT_S, 30); gleich(HF.MAX_TEMPO, 8);
  const tempoMax = Math.max(...[...quelle("../heerfahrt.html").matchAll(/data-t="(\d+)"/g)].map((m) => Number(m[1])));
  wahr(tempoMax <= HF.MAX_TEMPO, "größtes Tempo im Spiel (" + tempoMax + "×) ≤ Wanduhr-Grenze " + HF.MAX_TEMPO);
});
