// Englisch in der Kampagne: kampagne.json (jedes sichtbare Textfeld hat ein _en), Erzähler-Sätze (saetze-en.json)
// und die erzeugten Texte aus mission.js / erzaehler.js bei spracheFestlegen("en").
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen } from "../src/sprache.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen } from "../src/logik/armee.js";
import { kiAnlegen } from "../src/logik/ki.js";
import { zieleSzene, filmTexte } from "../src/logik/erzaehler.js";
import * as MI from "../src/logik/mission.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const K = lies("../src/daten/kampagne.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const SAETZE = lies("../werkzeuge/stimme/saetze-en.json");
const roh = (id) => lies("../src/daten/karten/" + id + ".json");

console.log("Sprache Kampagne (Englisch):");

// Felder, die der Spieler sieht (Name im Objekt). Landschaftsnamen unter „orte“ sind Eigennamen und bleiben unübersetzt.
const SICHTBAR = new Set(["name", "titel", "untertitel", "text", "vorher", "nachher"]);
const UMLAUT = /[äöüÄÖÜß]/;
// Eigennamen von Orten, die auch im englischen Text deutsch bleiben (Regel: Orts-/Personennamen nicht übersetzen)
const EIGENNAMEN = ["Eisküste"];
const ohneEigennamen = (s) => EIGENNAMEN.reduce((a, n) => a.split(n).join(""), s);
// gleicher Text in beiden Sprachen ist erlaubt (Lehnwort/Eigenname)
const GLEICH_ERLAUBT = new Set(["Berserker"]);

// Prüft ein Kampagnen-Objekt: Liste der Probleme (leer = alles gut)
function probleme(k) {
  const p = [];
  const gehe = (o, pfad) => {
    if (Array.isArray(o)) { o.forEach((x, i) => gehe(x, pfad + "[" + i + "]")); return; }
    if (!o || typeof o !== "object") return;
    for (const [feld, w] of Object.entries(o)) {
      if (feld === "orte" || feld === "_hinweis") continue;   // Landschaftsnamen = Eigennamen
      if (feld.endsWith("_en")) continue;
      const pf = pfad + "." + feld;
      const sichtbar = SICHTBAR.has(feld) && (typeof w === "string" ? /\p{L}/u.test(w) : Array.isArray(w) && w.every((x) => typeof x === "string"));
      if (sichtbar) {
        const en = o[feld + "_en"];
        if (Array.isArray(w)) {
          if (!Array.isArray(en) || en.length !== w.length) { p.push(pf + ": _en fehlt oder andere Länge"); continue; }
          en.forEach((s, i) => {
            if (typeof s !== "string" || !s.trim()) p.push(pf + "_en[" + i + "] leer");
            else if (UMLAUT.test(ohneEigennamen(s))) p.push(pf + "_en[" + i + "] enthält Umlaut: " + s);
          });
        } else if (typeof en !== "string" || !en.trim()) p.push(pf + ": _en fehlt oder leer");
        else {
          if (UMLAUT.test(ohneEigennamen(en))) p.push(pf + "_en enthält Umlaut: " + en);
          if (en === w && !GLEICH_ERLAUBT.has(w)) p.push(pf + "_en unverändert deutsch: " + en);
        }
      } else if (typeof w === "object") gehe(w, pf);
    }
  };
  gehe(k, "");
  return p;
}

test("kampagne.json: jedes sichtbare Textfeld hat ein englisches _en (Listen gleich lang), ohne Umlaute", () => {
  const p = probleme(K);
  gleich(p, [], p.join("\n"));
  // wirklich etwas geprüft: Zahl der sichtbaren Felder
  let n = 0; JSON.stringify(K, (k, w) => { if (k.endsWith("_en") && w != null) n++; return w; });
  wahr(n >= 140, "Anzahl _en-Felder: " + n);
});

test("kampagne.json Gegenprobe: fehlendes _en, leeres _en, falsche Listenlänge, Umlaut und unübersetzter Text werden erkannt", () => {
  const kopie = () => JSON.parse(JSON.stringify(K));
  let k = kopie(); delete k.heerfahrten[0].missionen[0].titel_en;
  wahr(probleme(k).some((s) => /titel: _en fehlt/.test(s)), "titel_en fehlt");
  k = kopie(); k.heerfahrten[0].missionen[0].ziele[0].text_en = "  ";
  wahr(probleme(k).some((s) => /ziele\[0\]\.text/.test(s)), "text_en leer");
  k = kopie(); k.heerfahrten[0].missionen[1].story.vorher_en.pop();
  wahr(probleme(k).some((s) => /vorher: _en fehlt oder andere Länge/.test(s)), "Listenlänge");
  k = kopie(); k.heerfahrten[0].missionen[0].film[0].text_en = "Für den Frost";
  wahr(probleme(k).some((s) => /Umlaut/.test(s)), "Umlaut");
  k = kopie(); k.welt.akte[0].vorschau.text_en = k.welt.akte[0].vorschau.text;
  wahr(probleme(k).some((s) => /unverändert deutsch/.test(s)), "Deutsch kopiert");
  k = kopie(); k.faehigkeiten[0].name_en = null;
  wahr(probleme(k).some((s) => /faehigkeiten\[0\]\.name/.test(s)), "null");
  // ein neues, nicht übersetztes Feld wird ebenfalls gefunden
  k = kopie(); k.heerfahrten[1].missionen[2].film.push({ motiv: "glut", text: "Neue Szene ohne Übersetzung." });
  wahr(probleme(k).some((s) => /film\[\d+\]\.text: _en fehlt/.test(s)), "neues Feld");
});

test("Eigennamen-Ausnahme ist eng: nur die gelistete Eisküste darf Umlaute im Englischen haben", () => {
  const roh = JSON.stringify(K);
  const alle = []; JSON.stringify(K, (k, w) => { if (k.endsWith("_en") && typeof w === "string") alle.push(w); if (k.endsWith("_en") && Array.isArray(w)) alle.push(...w); return w; });
  const mitUml = alle.filter((s) => UMLAUT.test(s));
  wahr(mitUml.every((s) => /Eisküste/.test(s) && !UMLAUT.test(ohneEigennamen(s))), "Umlaute nur in Eisküste: " + mitUml.filter((s) => UMLAUT.test(ohneEigennamen(s))).join(" | "));
  wahr(roh.length > 0);
});

test("Glossar: feste Begriffe in den englischen Texten (Heerfahrt = campaign, Ruhm = Renown, Titel)", () => {
  const alleEn = []; JSON.stringify(K, (k, w) => { if (k.endsWith("_en") && typeof w === "string") alleEn.push(w); if (k.endsWith("_en") && Array.isArray(w)) alleEn.push(...w); return w; });
  const text = alleEn.join("\n");
  wahr(!/Heerfahrt|Ruhm\b|Langhaus|Axtkrieger/.test(text), "keine deutschen Glossarwörter im Englischen");
  gleich(K.heerfahrten[0].name_en, "Campaign Espenhain");
  gleich(K.heerfahrten[1].name_en, "Hrafnkel's Revenge");
  gleich(K.welt.akte[0].untertitel_en, "Embers Beneath the Frost – Part One");
  gleich(K.faehigkeiten[0].name_en, "Battle Cry");
  gleich(K.faehigkeiten[1].name_en, "Healing");
});

// ---------- Erzähler-Sätze ----------
// Audio-ID = Dateiname ohne .mp3, wie werkzeuge/stimme/erzaehler.py sie vergibt: <mission>/film-<n> (n ab 1, inkl. der
// angehängten Zielkarte) und <mission>/nachher (alle nachher-Zeilen mit je einem Leerzeichen verbunden).
function erwartet(k) {
  const aus = {};
  for (const h of k.heerfahrten) for (const m of h.missionen) {
    filmTexte(m).forEach((x, i) => { if (x) aus[m.id + "/film-" + (i + 1)] = x; });
    if ((m.story?.nachher_en || []).length) aus[m.id + "/nachher"] = m.story.nachher_en.join(" ");
  }
  return aus;
}
function satzProbleme(saetze, soll) {
  const p = [];
  for (const [id, text] of Object.entries(soll)) {
    if (typeof saetze[id] !== "string" || !saetze[id].trim()) p.push("fehlt: " + id);
    else if (saetze[id] !== text) p.push("anderer Text: " + id);
  }
  for (const id of Object.keys(saetze)) if (!(id in soll)) p.push("überzählig: " + id);
  for (const [id, s] of Object.entries(saetze)) if (UMLAUT.test(ohneEigennamen(s))) p.push("Umlaut: " + id);
  return p;
}

test("saetze-en.json: deckt alle Audio-IDs (Film-Szenen inkl. Zielkarte und Abschluss je Mission) mit dem englischen Text", () => {
  spracheFestlegen("en");
  try {
    const soll = erwartet(K), p = satzProbleme(SAETZE, soll);
    gleich(p, [], p.join("\n"));
    const nMission = K.heerfahrten.reduce((s, h) => s + h.missionen.length, 0);
    gleich(Object.keys(soll).filter((i) => i.endsWith("/nachher")).length, nMission, "ein Abschluss je Mission");
    wahr(Object.keys(soll).length >= nMission * 2, "mehr als nur Abschlüsse");
  } finally { spracheFestlegen("de"); }
});

test("saetze-en.json Gegenprobe: fehlender, geänderter, überzähliger Satz und Umlaut werden erkannt", () => {
  spracheFestlegen("en");
  try {
    const soll = erwartet(K);
    const ids = Object.keys(soll);
    let s = { ...SAETZE }; delete s[ids[0]];
    wahr(satzProbleme(s, soll).some((x) => x === "fehlt: " + ids[0]), "fehlt");
    s = { ...SAETZE, [ids[1]]: "Anderer Satz." };
    wahr(satzProbleme(s, soll).some((x) => x === "anderer Text: " + ids[1]), "anderer Text");
    s = { ...SAETZE, "m99/film-1": "Extra." };
    wahr(satzProbleme(s, soll).some((x) => x === "überzählig: m99/film-1"), "überzählig");
    s = { ...SAETZE, [ids[2]]: "Für alle" };
    wahr(satzProbleme(s, { ...soll, [ids[2]]: "Für alle" }).some((x) => x === "Umlaut: " + ids[2]), "Umlaut");
  } finally { spracheFestlegen("de"); }
});

test("Ziel-Szene am Filmende: Deutsch „Deine Ziele: …“, Englisch „Your objectives: …“ aus den englischen Zielen", () => {
  const m = MI.missionNach(K, "m2_kupferhang");
  const de = zieleSzene(m).text;
  wahr(de.startsWith("Deine Ziele: ") && de.includes("Erobere den Kupferhang"), de);
  spracheFestlegen("en");
  try {
    const en = zieleSzene(m).text;
    gleich(en, "Your objectives: Conquer the Copper Slope · Smelt 10 Bronze · Forge Bronze gear for your warriors");
    // Mission mit eigener Ziel-Karte im Film (M1): keine zusätzliche
    gleich(zieleSzene(MI.missionNach(K, "m1_ankunft")), null);
    wahr(filmTexte(MI.missionNach(K, "m1_ankunft"))[0].startsWith("At the edge of the world"), "Film-Text englisch");
  } finally { spracheFestlegen("de"); }
  wahr(filmTexte(m)[0].startsWith("Am Kupferhang"), "danach wieder Deutsch");
});

// ---------- erzeugte Texte aus mission.js ----------
function missionStart(id, kamp = MI.neueKampagne()) {
  const m = MI.missionNach(K, id), def = MI.missionsKarte(K, id, roh(m.karte)), karte = erzeugeKarte(def, T);
  const z = neueWirtschaft(karte, def, D);
  armeeAnlegen(karte, z, E, T); kiAnlegen(karte, z, D, E, T, def);
  MI.missionAnlegen(karte, z, K, id, kamp);
  return { m, def, karte, z };
}

test("mission.js auf Englisch: erfülltes Ziel meldet den englischen Text, Deutsch bleibt Deutsch", () => {
  for (const [sprache, soll] of [["de", "Lass dein Dorf auf 8 Bürger wachsen"], ["en", "Grow your village to 8 citizens"]]) {
    spracheFestlegen(sprache);
    try {
      const { karte, z } = missionStart("m1_ankunft");
      z.siedler = 8;
      const aus = MI.missionTakt(karte, z, K, [], 1);
      const e = aus.find((x) => x.art === "zielErfuellt");
      gleich(e && e.text, soll, sprache);
    } finally { spracheFestlegen("de"); }
  }
});

test("mission.js auf Englisch: Siegel-Gründe, Ruhm-Gründe, Niederlage und Ruhm-Quellen", () => {
  spracheFestlegen("en");
  try {
    const { karte, z, def } = missionStart("m5_gluttal");
    const ziel = MI.missionNach(K, "m5_gluttal").ziele.find((q) => q.art === "siegel");
    let f = MI.kannSiegelOeffnen(karte, z, ziel);
    wahr(/^First conquer a territory/.test(f.grund), f.grund);
    z.besitz.flammenhang = "spieler";
    f = MI.kannSiegelOeffnen(karte, z, ziel);
    wahr(/^Not enough Renown \(0\/100\)$/.test(f.grund), f.grund);
    z.mission.ruhm = 100; z.lager.eisen = 5; z.lager.stein = 0;
    f = MI.kannSiegelOeffnen(karte, z, ziel);
    gleich(f.grund, "Missing: 15 Iron, 40 Stone");
    gleich(MI.zielStatus(karte, z, ziel).stand, "100/100 Renown");
    // Ruhm-Grund im Protokoll
    MI.missionTakt(karte, z, K, [{ art: "erobert", gid: "x" }], 1);
    gleich(z.mission.ruhmLog.map((l) => l.grund), ["Territory conquered"]);
    // Quellen für die Ruhm-Chips
    const q = MI.ruhmQuellen(K, E, undefined);
    wahr(q.some((x) => x.text === "Territory conquered"), "erobert");
    wahr(q.some((x) => x.text === "Frost raid repelled"), "Überfall");
    wahr(q.some((x) => x.art === "besiegt" && x.typ === "gegner_jarl" && / driven off$/.test(x.text)), "Jarl vertrieben");
    wahr(q.some((x) => x.art === "besiegt" && x.typ === "frostkriecher" && / defeated$/.test(x.text)), "besiegt");
    // Niederlage
    z.besitz[z.mission.lh] = "frost"; z.verloren = { von: "frost" };
    const aus = MI.missionTakt(karte, z, K, [], 1);
    gleich(aus.find((x) => x.art === "niederlage").grund, "The Frost has overrun your Longhouse territory.");
    wahr(def && true);
  } finally { spracheFestlegen("de"); }
  // Deutsch unverändert
  const { karte, z } = missionStart("m5_gluttal");
  const ziel = MI.missionNach(K, "m5_gluttal").ziele.find((q) => q.art === "siegel");
  wahr(/^Erobere zuerst/.test(MI.kannSiegelOeffnen(karte, z, ziel).grund), "Deutsch bleibt");
});

test("Weltkarte: Stationen tragen den Missionstitel in der gewählten Sprache", () => {
  const kamp = MI.neueKampagne();
  gleich(MI.weltStand(K, kamp).stationen[0].titel, "Ankunft im Espenhain");
  gleich(MI.weltStand(K, kamp).akte[0].name, "Heerfahrt Espenhain");
  spracheFestlegen("en");
  try { gleich(MI.weltStand(K, kamp).stationen[0].titel, "Arrival in Espenhain"); gleich(MI.weltStand(K, kamp).akte[0].name, "Campaign Espenhain"); gleich(MI.weltStand(K, kamp).akte[1].untertitel, "Embers Beneath the Frost – Part Two"); } finally { spracheFestlegen("de"); }
});
