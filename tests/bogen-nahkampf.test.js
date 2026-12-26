// Bogenschützen (Wunsch Sebastian 25.12.2026): aus der Ferne mit dem Bogen, direkt vor dem Gegner mit dem Kurzschwert.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import * as W from "../src/logik/wirtschaft.js";
import * as A from "../src/logik/armee.js";
import { karteVorbereiten } from "../src/logik/freiesspiel.js";
console.log("Bogenschützen im Nahkampf (tests/bogen-nahkampf.test.js):");
const j = (f) => JSON.parse(readFileSync(new URL("../src/daten/" + f, import.meta.url), "utf8"));
const T = j("gebietsthemen.json"), D = j("gebaeude.json");
function aufbau() {
  const E = j("einheiten.json"); 
  const def = karteVorbereiten(j("karten/zwillingsufer.json"), { karte: "zwillingsufer", platz: 0, vorrat: "normal" }), k = erzeugeKarte(def, T), z = W.neueWirtschaft(k, def, D);
  A.armeeAnlegen(k, z, E, T); z.armee.einheiten = [];
  const m = k.gebiete.find((g) => g.id === "westufer").mitte;
  const setze = (typ, dx) => { const u = A.einheitErzeugen(z, E, typ, { x: m.x + dx, y: m.y }, typ === "gegner_krieger" ? { clan: "raben", rolle: "heer" } : {}); return u; };
  return { E, k, z, m, setze, takt: (s) => A.armeeTakt(k, z, D, E, T, s) };
}

test("nahkampf() an der Grenze", () => {
  const { E } = aufbau();
  const defBogenschuetze = E.einheiten.bogenschuetze;
  const defOhneNah = E.einheiten.krieger;
  
  wahr(A.nahkampf(defBogenschuetze, 1.35), "Abstand 1.35 ist Nahkampf");
  wahr(!A.nahkampf(defBogenschuetze, 1.36), "Abstand 1.36 ist kein Nahkampf");
  wahr(!A.nahkampf(defOhneNah, 1.0), "Einheit ohne nah-Feld ist nie im Nahkampf");
  wahr(!A.nahkampf(undefined, 1.0), "Undefined Einheit ist nie im Nahkampf");
});

test("Fernkampf: Pfeil und fern=true", () => {
  const { m, setze, takt } = aufbau();
  const bogen = setze("bogenschuetze", 0);
  const gegner = setze("gegner_krieger", 3);
  bogen.ziel = { art: "angriff", id: gegner.id };
  
  let pfeilGesehen = false;
  let fernGesehen = false;
  let trefferGesehen = false;
  
  for (let t = 0; t <= 5.0; t += 0.1) {
    const evs = takt(0.1);
    gegner.x = m.x + 3; gegner.y = m.y; bogen.x = m.x; bogen.y = m.y; // Gegner festhalten
    
    for (const ev of evs) {
      if (ev.art === "pfeil" && ev.vonId === bogen.id) pfeilGesehen = true;
      if (ev.art === "treffer" && ev.vonId === bogen.id) {
        trefferGesehen = true;
        if (ev.fern === true) fernGesehen = true;
      }
    }
    if (trefferGesehen) break;
  }
  
  wahr(pfeilGesehen, "Pfeil-Ereignis wurde erzeugt");
  wahr(fernGesehen, "Treffer-Ereignis hat fern=true");
});

test("Nahkampf: Kein Pfeil, fern=false, Schaden korrekt", () => {
  const { m, setze, takt, E } = aufbau();
  const bogen = setze("bogenschuetze", 0);
  const gegner = setze("gegner_krieger", 1);
  bogen.ziel = { art: "angriff", id: gegner.id };
  
  const gegnerRuestung = E.einheiten.gegner_krieger.ruestung || 0;
  const erwarteterSchaden = Math.max(1, 8 - gegnerRuestung);
  
  let pfeilGesehen = false;
  let fernGesehen = false;
  let trefferSchaden = null;
  
  for (let t = 0; t <= 5.0; t += 0.1) {
    const evs = takt(0.1);
    gegner.x = m.x + 1; gegner.y = m.y; // Gegner festhalten
    
    for (const ev of evs) {
      if (ev.art === "pfeil" && ev.vonId === bogen.id) pfeilGesehen = true;
      if (ev.art === "treffer" && ev.vonId === bogen.id) {
        if (ev.fern === true) fernGesehen = true;
        trefferSchaden = ev.schaden;
      }
    }
    if (trefferSchaden !== null) break;
  }
  
  wahr(!pfeilGesehen, "Kein Pfeil-Ereignis im Nahkampf");
  wahr(!fernGesehen, "Treffer-Ereignis hat fern=false");
  gleich(trefferSchaden, erwarteterSchaden, "Schaden ist korrekt (max(1, 8 - Rüstung))");
});

test("Gegner trifft nahen Bogenschützen: Rüstung Bonus", () => {
  const { m, setze, takt, E } = aufbau();
  const bogen = setze("bogenschuetze", 0);
  const gegner = setze("gegner_krieger", 1);
  gegner.ziel = { art: "angriff", id: bogen.id };
  
  const gegnerAngriff = E.einheiten.gegner_krieger.angriff;
  const bogenRuestung = E.einheiten.bogenschuetze.ruestung || 0;
  const nahRuestungBonus = E.einheiten.bogenschuetze.nah.ruestung;
  const erwarteterSchaden = Math.max(1, gegnerAngriff - (bogenRuestung + nahRuestungBonus));
  
  let trefferSchaden = null;
  
  for (let t = 0; t <= 5.0; t += 0.1) {
    const evs = takt(0.1);
    bogen.x = m.x; bogen.y = m.y;
    gegner.x = m.x + 1; gegner.y = m.y;
    
    for (const ev of evs) {
      if (ev.art === "treffer" && ev.vonId === gegner.id && ev.zielId === bogen.id) {
        trefferSchaden = ev.schaden;
      }
    }
    if (trefferSchaden !== null) break;
  }
  
  gleich(trefferSchaden, erwarteterSchaden, "Schaden des Gegners berücksichtigt Nahkampf-Rüstung");
});

test("Axtkrieger bekommt kein 'nah'-Feld", () => {
  const { m, setze, takt, E } = aufbau();
  const krieger = setze("krieger", 0);
  const gegner = setze("gegner_krieger", 1);
  krieger.ziel = { art: "angriff", id: gegner.id };
  
  for (let t = 0; t <= 5.0; t += 0.1) {
    const evs = takt(0.1);
    gegner.x = m.x + 1; gegner.y = m.y;
    if (evs.length > 0) break; // Nach dem ersten Takt prüfen
  }
  
  wahr(!("nah" in krieger), "Axtkrieger hat kein 'nah'-Feld");
});

// Gemeldet 26.12.2026: „die Speerträger stechen extrem schnell zu“ – die Figur stach alle 0,8 s, getroffen wird alle 1,4 s
const { angriffPhase } = await import("../src/darstellung/einheitengrafik.js");
test("Stich, Hieb und Schuss laufen im Takt der Logik: genau eine Bewegung je Treffer, der Treffer liegt an der richtigen Stelle", () => {
  for (const [art, ph] of [["speer", 0.52], ["bogen", 0.7], ["doppelaxt", 0.65], ["axt", 0.65]]) {
    wahr(Math.abs(angriffPhase(art, 0, 1) - ph) < 0.001 && Math.abs(angriffPhase(art, 0, 0) - ph) < 0.001, art + ": Treffer bei " + ph);
    let runden = 0, weg = 0, vor = angriffPhase(art, 0, 0); for (let i = 1; i <= 200; i++) { const p = angriffPhase(art, i * 7, i / 200); if (p < vor) runden++; weg += (p - vor + 1) % 1; vor = p; }
    gleich(runden, 1, art + ": eine Runde je Treffer"); wahr(Math.abs(weg - 1) < 0.01, art + ": kein Sprung");
  }
  gleich([angriffPhase("speer", 700), angriffPhase("speer", 1400)], [0.5, 0], "ohne Logik (Vorschau): im normalen Takt des Speerträgers");
  gleich(JSON.parse(readFileSync(new URL("../src/daten/einheiten.json", import.meta.url), "utf8")).einheiten.speertraeger.takt, 1.4);
});
