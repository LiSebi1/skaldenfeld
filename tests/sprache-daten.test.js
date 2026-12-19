// Englisch in den Spieldaten und der Spiellogik (Agent C2, 19.12.2026):
// - jedes sichtbare Textfeld in gebaeude/einheiten/gebietsthemen/karten hat ein „_en“-Gegenstück
// - englische Texte ohne Umlaute/ß, Glossar-Stichproben
// - Logik-Gründe liefern mit spracheFestlegen("en") Englisch, mit "de" unverändert Deutsch
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen, tx } from "../src/sprache.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, kannBauen, kannAusbauen, kannSchmieden, kannBesetzen, kannHandeln, anteilText, wechselText } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, kannAusbilden } from "../src/logik/armee.js";
import { eignung } from "../src/logik/standort.js";
import { LAGER_BAUTEN } from "../src/logik/ki.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const T = lies("../src/daten/gebietsthemen.json");
const KARTEN = ["eiskueste", "espenhain_tal", "frostpass", "gluttal", "nebelfjord"].map((n) => [n, lies("../src/daten/karten/" + n + ".json")]);
const UMLAUT = /[äöüÄÖÜß]/;

// Alle sichtbaren Textfelder (name, text) eines Objektbaums: [Pfad, Objekt, Feld]
function textfelder(o, pfad = "", out = []) {
  if (Array.isArray(o)) o.forEach((v, i) => textfelder(v, pfad + "[" + i + "]", out));
  else if (o && typeof o === "object") {
    for (const [k, v] of Object.entries(o)) {
      if ((k === "name" || k === "text") && typeof v === "string") out.push([pfad + "." + k, o, k]);
      else textfelder(v, pfad + "." + k, out);
    }
  }
  return out;
}
function pruefeDatei(was, daten) {
  const felder = textfelder(daten);
  wahr(felder.length > 0, was + ": keine Textfelder gefunden");
  for (const [pfad, o, k] of felder) {
    const en = o[k + "_en"];
    wahr(typeof en === "string" && en.trim().length > 0, was + pfad + " hat kein " + k + "_en");
    wahr(!UMLAUT.test(en), was + pfad + ".en enthält Umlaut/ß: " + en);
  }
  return felder.length;
}

console.log("Sprache Englisch (Spieldaten + Logik):");

test("gebaeude.json: jedes Gebäude und jeder Schmiede-Auftrag hat name_en/text_en (ohne Umlaute)", () => {
  const n = pruefeDatei("gebaeude", D.gebaeude);
  wahr(n >= 35, "zu wenige Felder: " + n);
});
test("einheiten.json: alle Einheiten und Ausrüstungsstufen haben name_en", () => {
  const n = pruefeDatei("einheiten", E);
  wahr(n >= 19, "zu wenige Felder: " + n);
});
test("gebietsthemen.json: Themen und Waren haben name_en", () => {
  const n = pruefeDatei("themen", T);
  wahr(n >= 22, "zu wenige Felder: " + n);
});
test("Karten: Kartenname, Gebietsnamen und Bonus-Texte haben _en", () => {
  for (const [id, M] of KARTEN) {
    const n = pruefeDatei(id, M);
    wahr(n >= 1 + M.gebiete.length * 2, id + ": zu wenige Felder " + n);
  }
});
test("Glossar-Stichproben", () => {
  const g = D.gebaeude;
  gleich(g.holzfaeller.name_en, "Woodcutter's Hut");
  gleich(g.langhaus.name_en, "Longhouse");
  gleich(g.haus.name_en, "House");
  gleich(g.jaeger.name_en, "Hunter's Lodge");
  gleich(g.hof.name_en, "Cattle Farm");
  gleich(g.fischer.name_en, "Fisher's Hut");
  gleich(g.getreidefarm.name_en, "Grain Farm");
  gleich(g.steinmetz.name_en, "Quarry");
  gleich(g.schmelze.name_en, "Smelter");
  gleich(g.koehlerei.name_en, "Charcoal Kiln");
  gleich(g.handelsposten.name_en, "Trading Post");
  gleich(g.schmiede.name_en, "Smithy");
  gleich(g.kriegerhalle.name_en, "Warrior Hall");
  gleich(g.wachturm.name_en, "Watchtower");
  gleich(g.lager.name_en, "Storehouse");
  const e = E.einheiten;
  gleich(e.krieger.name_en, "Axe Warrior");
  gleich(e.bogenschuetze.name_en, "Archer");
  gleich(e.speertraeger.name_en, "Spearman");
  gleich(e.landwehr.name_en, "Settler (Levy)");
  gleich(e.landwehr_bogen.name_en, "Hunter (Levy)");
  gleich(e.gegner_krieger.name_en, "Raven Warrior");
  gleich(e.frostkriecher.name_en, "Frost Crawler");
  gleich(e.hoehlenwicht.name_en, "Cave Wight");
  gleich(e.fjordbestie.name_en, "Fjord Beast");
  gleich(e.eisriese.name_en, "Ice Giant");
  gleich(e.gegner_hrafnkel.name_en, "Hrafnkel the Frostbound");
  const r = T.ressourcen;
  gleich([r.holz.name_en, r.stein.name_en, r.nahrung.name_en, r.silber.name_en, r.kupfererz.name_en, r.zinnerz.name_en, r.eisenerz.name_en, r.kohle.name_en, r.stahl.name_en],
    ["Wood", "Stone", "Food", "Silver", "Copper Ore", "Tin Ore", "Iron Ore", "Charcoal", "Steel"]);
});
test("Eigennamen bleiben: Silberhafen und Nebelfjord", () => {
  const eis = KARTEN.find(([id]) => id === "eiskueste")[1], neb = KARTEN.find(([id]) => id === "nebelfjord")[1];
  gleich(eis.gebiete.find((g) => g.id === "silberhafen").name_en, "Silberhafen");
  gleich(neb.name_en, "Nebelfjord");
});
test("tx liefert Daten-Englisch nur bei Englisch", () => {
  gleich(tx(D.gebaeude.holzfaeller, "name"), "Holzfällerhütte");
  spracheFestlegen("en");
  try { gleich(tx(D.gebaeude.holzfaeller, "name"), "Woodcutter's Hut"); } finally { spracheFestlegen("de"); }
});

// ---------- Logik-Gründe ----------
const M = KARTEN.find(([id]) => id === "espenhain_tal")[1];
const K = erzeugeKarte(M, T);
const neu = () => neueWirtschaft(K, M, D);
function ausserdem(sprache, fn) { spracheFestlegen(sprache); try { return fn(); } finally { spracheFestlegen("de"); } }

test("kannBauen: zu wenig Holz – Deutsch unverändert, Englisch übersetzt", () => {
  const z = neu();
  z.lager.holz = 10;
  const de = kannBauen(K, z, D, "espenwald", 1, "holzfaeller", T).grund;
  gleich(de, "Zu wenig Holz (es fehlen 10)");
  const en = ausserdem("en", () => kannBauen(K, z, D, "espenwald", 1, "holzfaeller", T).grund);
  gleich(en, "Not enough Wood (10 missing)");
  gleich(kannBauen(K, z, D, "espenwald", 1, "holzfaeller", T).grund, de, "danach wieder Deutsch");
});
test("kannBauen/kannAusbauen/kannBesetzen: weitere Gründe je Sprache", () => {
  const z = neu();
  gleich(kannBauen(K, z, D, "weidegrund", 0, "hof", T).grund, "Das Gebiet gehört dir nicht");
  gleich(ausserdem("en", () => kannBauen(K, z, D, "weidegrund", 0, "hof", T).grund), "This territory is not yours");
  gleich(kannBauen(K, z, D, "espenwald", 1, "langhaus", T).grund, "Gibt es nur einmal");
  gleich(ausserdem("en", () => kannBauen(K, z, D, "espenwald", 1, "langhaus", T).grund), "Only one allowed");
  gleich(ausserdem("en", () => kannBesetzen(K, z, "espenwald", T).grund), "Already yours");
  gleich(kannBesetzen(K, z, "espenwald", T).grund, "Gehört dir schon");
  const aus = ausserdem("en", () => kannAusbauen(z, D, "espenwald", 0, T).grund);
  wahr(/Not enough|not unlocked/.test(aus), aus);
});
test("kannSchmieden: Erst Bronze schmieden / Braucht Schmiede Stufe", () => {
  const z = neu();
  z.siedler = 6; z.lager.nahrung = 500; z.lager.holz = 200; z.lager.eisen = 50; z.lager.bronze = 50;
  z.bebaut.espenwald[1] = { typ: "schmiede", stufe: 3, arbeiter: 1, bezahlt: {}, bau: null };
  armeeAnlegen(K, z, E, T);
  const de = kannSchmieden(z, D, "espenwald", 1, 2, T);
  gleich(de.grund, "Erst Bronze-Ausrüstung schmieden");
  gleich(ausserdem("en", () => kannSchmieden(z, D, "espenwald", 1, 2, T).grund), "Forge Bronze Gear first");
  z.bebaut.espenwald[1].stufe = 1;
  gleich(ausserdem("en", () => kannSchmieden(z, D, "espenwald", 1, 2, T).grund), "Needs Smithy level 2");
  gleich(kannSchmieden(z, D, "espenwald", 1, 2, T).grund, "Braucht Schmiede Stufe 2");
  const n = ausserdem("en", () => kannSchmieden(z, D, "espenwald", 1, 1, T).name);
  gleich(n, "Bronze Gear");
});
test("kannAusbilden / kannHandeln: Gründe auf Englisch", () => {
  const z = neu();
  armeeAnlegen(K, z, E, T);
  gleich(kannAusbilden(z, D, E, "espenwald", 1, "krieger", T).grund, "Keine Kriegerhalle");
  gleich(ausserdem("en", () => kannAusbilden(z, D, E, "espenwald", 1, "krieger", T).grund), "No Warrior Hall");
  gleich(kannHandeln(z, D, "espenwald", 0, "holz", "verkauf", T, K).grund, "Kein Handelsposten");
  gleich(ausserdem("en", () => kannHandeln(z, D, "espenwald", 0, "holz", "verkauf", T, K).grund), "No Trading Post");
});
test("Standort-Gründe und Lager-Bauten der Gegner: Englisch", () => {
  const g = K.gebiete.find((x) => x.id === "espenwald");
  const de = eignung(K, g.id, 1, "holzfaeller").grund;
  wahr(/Bäume im Umkreis$/.test(de), de);
  const en = ausserdem("en", () => eignung(K, g.id, 1, "holzfaeller").grund);
  wahr(/ trees around$/.test(en), en);
  const gr = ausserdem("en", () => eignung(K, "espenwald", 1, "steinmetz").grund);
  wahr(!UMLAUT.test(gr), gr);
  for (const [id, b] of Object.entries(LAGER_BAUTEN)) { wahr(b.name_en && b.text_en && !UMLAUT.test(b.name_en + b.text_en), id); }
});
test("Gebiets-/Kartenname folgt der Sprache (erzeugeKarte), Deutsch bleibt Standard", () => {
  gleich(K.gebiete.find((x) => x.id === "grauer_bruch").name, "Grauer Bruch");
  const Ken = ausserdem("en", () => erzeugeKarte(M, T));
  gleich(Ken.gebiete.find((x) => x.id === "grauer_bruch").name, "Grey Quarry");
  gleich(Ken.name, "Espenhain Valley");
  gleich(K.name, "Espenhain-Tal");
});
test("Arbeiter-Anteile: Brüche und Erklärung je Sprache (Dezimalpunkt statt Komma)", () => {
  gleich(wechselText(1, 1 / 2), "der Arbeiter wechselt zwischen den Erzen ab – je die Hälfte.");
  gleich(ausserdem("en", () => wechselText(1, 1 / 2)), "the worker alternates between the ores – half each.");
  gleich(anteilText(0.37), "0,4");
  gleich(ausserdem("en", () => anteilText(0.37)), "0.4");
  const en2 = ausserdem("en", () => wechselText(2, 2 / 3));
  wahr(/^2 workers split across 3 ores/.test(en2), en2);
});
