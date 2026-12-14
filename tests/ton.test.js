// Ton-Regeln (tonplan.js): Schlag-Takt, Lautstärke nach Ort, Drosseln, Ereignis → Klang, Musiknoten
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import {
  ARBEIT, arbeitsStimme, schlagFaellig, lautAmOrt, neueDrossel, darf, imBudget,
  ereignisKlaenge, umgebungsMix, musikTakt, midiHz, ACHTEL, TON_STANDARD, TON_FASSUNG, tonEinstellungLaden,
} from "../src/logik/tonplan.js";

console.log("Ton");

test("Arbeitsklang je Pose und Werkzeug (Axt, Spitzhacke, Schmiede, Bauen, Sense)", () => {
  gleich(arbeitsStimme("hacken", "axt"), "axt");
  gleich(arbeitsStimme("arbeiten", "spitzhacke"), "pickel");
  gleich(arbeitsStimme("arbeiten", "hammer"), "amboss");
  gleich(arbeitsStimme("bauen", "hammer"), "klopfen");
  gleich(arbeitsStimme("maehen", "sense"), "sense");
  gleich(arbeitsStimme("scheren", "schere"), "schere");
  gleich(arbeitsStimme("arbeiten", "bogen"), null, "Jäger hebt Wild auf: still");
  gleich(arbeitsStimme("gehen", null), null);
  gleich(arbeitsStimme("melken", null), null);
});

test("Schlag fällt genau einmal je Animationstakt (im Takt der Figur)", () => {
  const { per, schlag } = ARBEIT.hacken;
  let n = 0;
  for (let t = 0; t < per * 10; t += 33) if (schlagFaellig(t, t + 33, per, schlag)) n++;
  gleich(n, 10, "10 Takte → 10 Schläge");
  wahr(schlagFaellig(per * schlag - 1, per * schlag + 1, per, schlag), "Schlag-Phase liegt in diesem Schritt");
  wahr(!schlagFaellig(per * schlag + 1, per * schlag + 30, per, schlag), "danach nicht noch einmal");
  wahr(!schlagFaellig(500, 500, per, schlag) && !schlagFaellig(600, 500, per, schlag), "Pause/Rücksprung: kein Schlag");
});

test("Lautstärke: nah lauter als fern, außerhalb des Bildes stumm, Richtung nach Bildseite", () => {
  const nah = lautAmOrt(500, 400, 1000, 800, 1), fern = lautAmOrt(500, 400, 1000, 800, 0);
  wahr(nah.laut > fern.laut * 5, "Arbeit nah ≫ fern: " + nah.laut + " / " + fern.laut);
  gleich(lautAmOrt(-300, 400, 1000, 800, 1), null);
  gleich(lautAmOrt(500, 1200, 1000, 800, 1), null);
  wahr(lautAmOrt(950, 400, 1000, 800, 1).pan > 0.4 && lautAmOrt(50, 400, 1000, 800, 1).pan < -0.4, "rechts/links");
  wahr(lautAmOrt(500, 400, 1000, 800, 1).laut > lautAmOrt(980, 780, 1000, 800, 1).laut, "Bildmitte lauter als Ecke");
  wahr(lautAmOrt(500, 400, 1000, 800, 0, "kampf").laut > fern.laut, "Kampf hört man weiter als Arbeit");
});

test("Drossel: Mindestabstand je Schlüssel und Höchstzahl je Zeitfenster", () => {
  const d = neueDrossel();
  wahr(darf(d, "horn", 0, 9000)); wahr(!darf(d, "horn", 5000, 9000)); wahr(darf(d, "horn", 9500, 9000));
  let n = 0;
  for (let i = 0; i < 20; i++) if (imBudget(d, "kampf", i * 10, 250, 5)) n++;
  gleich(n, 5, "20 Treffer in 200 ms → nur 5 Klänge");
  wahr(imBudget(d, "kampf", 600, 250, 5), "später wieder frei");
});

test("Ereignis → Klang: Schwert, Pfeil, Frost-Zischen, Fall, Kriegshorn, Erfolg", () => {
  const typ = (id) => ({ 1: "krieger", 2: "frostkriecher" })[id];
  gleich(ereignisKlaenge({ art: "treffer", vonId: 1, x: 3, y: 4 }, typ)[0].stimme, "schwert");
  gleich(ereignisKlaenge({ art: "treffer", vonId: 1, fern: true, x: 3, y: 4 }, typ)[0].stimme, "pfeilEin");
  gleich(ereignisKlaenge({ art: "treffer", vonId: 2, x: 3, y: 4 }, typ)[0].stimme, "zischen");
  gleich(ereignisKlaenge({ art: "pfeil", x0: 1, y0: 2, x1: 3, y1: 4 })[0].x, 1, "Abschuss am Schützen");
  gleich(ereignisKlaenge({ art: "tot", x: 1, y: 1 })[0].stimme, "fall");
  for (const art of ["frostWarnung", "frostAngriff", "kiAngriff", "aufgebot"]) gleich(ereignisKlaenge({ art })[0].stimme, "horn", art);
  gleich(ereignisKlaenge({ art: "eroberungStart", von: "raben", gid: "a" }, typ, { a: "spieler" })[0].stimme, "horn", "Rabenclan greift eigenes Gebiet");
  gleich(ereignisKlaenge({ art: "eroberungStart", von: "spieler", gid: "a" }, typ, {}), [], "eigene Eroberung: kein Horn");
  gleich(ereignisKlaenge({ art: "erobert" })[0].stimme, "ziel");
  gleich(ereignisKlaenge({ art: "kiBaut" }), []);
});

test("Umgebung: Wind weit draußen stärker, Schneesturm im Frost, Vögel nur nah und nicht im Frost", () => {
  const weit = umgebungsMix({ naehe: 0 }), nah = umgebungsMix({ naehe: 1 }), frost = umgebungsMix({ naehe: 1, anteilFrost: 1 });
  wahr(weit.wind > nah.wind, "Wind");
  gleich(weit.sturm, 0); wahr(frost.sturm > 0.4, "Sturm im Frost");
  gleich(weit.voegelJeMinute, 0); wahr(nah.voegelJeMinute > 5, "Vögel nah"); gleich(frost.voegelJeMinute, 0);
});

test("Musik: fester Ablauf (gleiche Saat → gleiche Noten), Trommel jeden Takt, Leier und Flöte wechseln", () => {
  gleich(musikTakt(5, 42), musikTakt(5, 42), "deterministisch");
  wahr(JSON.stringify(musikTakt(5, 42)) !== JSON.stringify(musikTakt(5, 43)), "andere Saat, andere Melodie");
  for (let nr = 0; nr < 32; nr++) {
    const ev = musikTakt(nr, 7);
    wahr(ev.some((e) => e.art === "trommel" && e.schritt === 0), "Takt " + nr + ": Trommel auf der Eins");
    wahr(ev.every((e) => e.schritt >= 0 && e.schritt < 8), "Takt " + nr + ": Schritte im Takt");
    const harfe = ev.some((e) => e.art === "harfe"), floete = ev.some((e) => e.art === "floete");
    wahr(!(harfe && floete), "Takt " + nr + ": nie Leier und Flöte zugleich");
    if ([0, 1, 2, 3, 8, 9, 10, 11].includes(nr % 16)) wahr(harfe, "Takt " + nr + ": Leier");
  }
  const kampf = musikTakt(0, 7, "kampf").filter((e) => e.art === "trommel").length, ruhe = musikTakt(0, 7).filter((e) => e.art === "trommel").length;
  wahr(kampf > ruhe, "Kampf: dichtere Trommel");
  // Flöte bleibt in D-dorisch (D E F G A H C)
  const erlaubt = new Set([2, 4, 5, 7, 9, 11, 0]);
  for (let nr = 0; nr < 64; nr++) for (const e of musikTakt(nr, 3)) if (e.art !== "trommel") wahr(erlaubt.has(e.ton % 12), "Ton " + e.ton + " in D-dorisch");
  wahr(Math.abs(midiHz(69) - 440) < 1e-9 && ACHTEL > 0.3 && ACHTEL < 0.5, "Stimmung/Tempo");
});

test("Ton-Einstellungen: Standard 50/40/5 %, Erzähler 90 %, alte Fassung behält nur „stumm“, eigene Werte bleiben", () => {
  gleich(TON_STANDARD, { aus: false, musik: 0.5, effekte: 0.4, umgebung: 0.05, erzaehler: 0.9 });
  gleich(tonEinstellungLaden(null), TON_STANDARD, "nichts gespeichert");
  gleich(tonEinstellungLaden("kaputt{"), TON_STANDARD, "unlesbar");
  gleich(tonEinstellungLaden(JSON.stringify({ aus: false, musik: 0.5, effekte: 0.8, umgebung: 0.6 })), TON_STANDARD, "alte Standardwerte → neuer Standard");
  gleich(tonEinstellungLaden({ aus: true, musik: 0.5, effekte: 0.8, umgebung: 0.6 }).aus, true, "stumm bleibt");
  gleich(tonEinstellungLaden({ v: TON_FASSUNG, aus: false, musik: 0.2, effekte: 0.9, umgebung: 0 }), { aus: false, musik: 0.2, effekte: 0.9, umgebung: 0, erzaehler: 0.9 }, "eigene Werte bleiben, neuer Erzähler-Regler → Standard");
  gleich(tonEinstellungLaden({ v: TON_FASSUNG, musik: 0.3, erzaehler: 0.5 }).erzaehler, 0.5, "gespeicherter Erzähler-Wert");
  gleich(tonEinstellungLaden({ v: TON_FASSUNG, musik: 7, effekte: "x" }).effekte, 0.4, "Unsinn → Standard");
});

test("Klang-Stimmen: jede Stimme aus den Regeln gibt es in tonstimmen.js", () => {
  const quelle = readFileSync(new URL("../src/darstellung/tonstimmen.js", import.meta.url), "utf8");
  const liste = JSON.parse(quelle.match(/export const STIMMEN = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, "]"));
  const gebraucht = new Set(["klick", "meldung", "warnung", "bauStart", "bauFertig", "ziel", "sieg", "niederlage", "vogel", "knistern", "muh", "maeh", "meck", "grunz", "horn", "schwert", "pfeilAb", "pfeilEin", "zischen", "fall", "treffer"]);
  for (const a of Object.values(ARBEIT)) { for (const s of Object.values(a.werkzeug)) gebraucht.add(s); if (a.sonst) gebraucht.add(a.sonst); }
  for (const s of gebraucht) wahr(liste.includes(s), "Stimme fehlt: " + s);
  for (const s of liste) wahr(new RegExp("\\b" + s + "\\(aus, t").test(quelle), "Stimme " + s + " ist nicht umgesetzt");
});
