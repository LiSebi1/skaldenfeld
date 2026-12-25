// Endgegner-Anzeige (Wunsch Sebastian 24.12.2026): reine Logik aus src/logik/endgegner.js – wann sichtbar, Nebel, Auftritt nur einmal,
// Prozent und Stufen, Sieg, unbekannte Typen nie. Dazu: Eisriese ist in der Tabelle, hat Texte in Deutsch und Englisch; DOM-Anbindung steht im Code.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { ENDGEGNER, endgegnerDef, neuerZustand, schritt, anteilVon, stufeVon, kritisch, NAEHE, NACHLAUF_S, BESIEGT_S } from "../src/logik/endgegner.js";

const E = JSON.parse(readFileSync(new URL("../src/daten/einheiten.json", import.meta.url), "utf8")).einheiten;
const lies = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
console.log("Endgegner-Anzeige (tests/endgegner.test.js):");

const riese = (extra = {}) => ({ id: 7, typ: "eisriese", seite: "gegner", x: 30, y: 30, lp: 700, imKampf: -99, getroffen: -99, ...extra });
const jarl = (x, y) => ({ id: 1, typ: "jarl", seite: "spieler", x, y, lp: 100 });
// Standard: alles sichtbar, kein Gebiet bekannt
const eing = (einheiten, extra = {}) => ({ einheiten, defs: E, meine: einheiten.filter((u) => u.seite === "spieler"), jetzt: 100, armeeZeit: 50, sichtbar: () => true, ...extra });

test("Eisriese steht in der Tabelle mit Name, Unterzeile (DE/EN) und Farbe; Typ existiert in einheiten.json", () => {
  const d = endgegnerDef("eisriese");
  wahr(d && d.name && d.name_en && d.unter && d.unter_en && /^#[0-9a-f]{6}$/i.test(d.farbe), "Eintrag unvollständig");
  gleich(d.name, "Der Eisriese"); gleich(d.name_en, "The Ice Giant");
  wahr(E.eisriese && E.eisriese.lp > 0, "eisriese fehlt in einheiten.json");
  gleich(Object.keys(ENDGEGNER), ["eisriese", "fjordbestie"]);
  for (const x of Object.values(ENDGEGNER)) wahr(x.name && x.name_en && x.unter && x.unter_en && /^#[0-9a-f]{6}$/i.test(x.farbe), "Eintrag unvollständig: " + x.name);
});

test("unbekannte Typen sind nie Endgegner (auch nicht über Objekt-Eigenschaften)", () => {
  for (const t of ["frostkriecher", "jarl", "", null, undefined, "toString", "constructor", "__proto__", "hasOwnProperty"]) gleich(endgegnerDef(t), null, String(t));
  const st = neuerZustand(), h = { id: 3, typ: "frostkriecher", seite: "gegner", x: 31, y: 30, lp: 5, imKampf: 50 };
  gleich(schritt(st, eing([jarl(30, 31), h])).phase, "aus");
});

test("Frostherz (Fjordbestie): kleiner Boss, nur auf der Karte „frostpass“; auf anderen Karten kein Balken", () => {
  const d = endgegnerDef("fjordbestie", "frostpass");
  gleich([d.name, d.name_en, d.klein], ["Das Frostherz", "The Frostheart", true]);
  wahr(!endgegnerDef("eisriese", "eiskueste").klein, "der Eisriese bleibt groß");
  const b = { id: 9, typ: "fjordbestie", seite: "gegner", x: 30, y: 30, lp: 180, getroffen: 49 }, l = [b, jarl(30, 31)];
  for (const karte of ["espenhain_tal", undefined]) gleich(schritt(neuerZustand(), eing(l, { karte })).phase, "aus", String(karte));
  const st = neuerZustand(), r = schritt(st, eing(l, { karte: "frostpass" }));
  gleich([r.phase, r.lp, r.max, r.anteil, r.wut, r.wutInfo], ["an", 180, 360, 0.5, false, null]);
  const s = schritt(st, eing([jarl(30, 31)], { karte: "frostpass", jetzt: 101 }));
  gleich([s.phase, s.def.name], ["besiegt", "Das Frostherz"]);
  // Karte, Mission und Ziel passen zusammen: Mission 4 spielt dort, und genau eine Fjordbestie wartet im Gebiet „frostherz“
  const k = JSON.parse(lies("../src/daten/karten/frostpass.json")), g = k.gebiete.filter((x) => (x.eroberung?.gegner || []).includes("fjordbestie"));
  gleich(g.map((x) => x.id), ["frostherz"]); gleich(k.id, "frostpass");
  wahr(/karte: karte\.id/.test(lies("../src/darstellung/endgegner.js")), "die Anzeige gibt die Karte nicht weiter");
});

test("weit weg und ohne Kampf: unsichtbar; Nähe (≤ NAEHE) blendet ein", () => {
  const st = neuerZustand();
  gleich(schritt(st, eing([riese(), jarl(30 - NAEHE - 5, 30)])).phase, "aus", "weit weg");
  const r = schritt(st, eing([riese(), jarl(30 - NAEHE + 1, 30)]));
  gleich(r.phase, "an"); gleich(r.typ, "eisriese");
});

test("Kampf (er greift an oder wird getroffen) zeigt ihn auch ohne Nähe; derselbe Gebiets-Wert zählt als Nähe", () => {
  let st = neuerZustand();
  gleich(schritt(st, eing([riese({ getroffen: 49 }), jarl(0, 0)])).phase, "an", "getroffen");
  st = neuerZustand();
  gleich(schritt(st, eing([riese({ imKampf: 49 }), jarl(0, 0)])).phase, "an", "imKampf");
  st = neuerZustand();
  gleich(schritt(st, eing([riese({ imKampf: 10 }), jarl(0, 0)])).phase, "aus", "Kampf lange her");
  st = neuerZustand();
  gleich(schritt(st, eing([riese(), jarl(0, 0)], { gebiet: (u) => (u.id === 7 || u.id === 1 ? "grab" : "x") })).phase, "an", "selbes Gebiet");
  st = neuerZustand();
  gleich(schritt(st, eing([riese(), jarl(0, 0)], { gebiet: (u) => (u.id === 7 ? "grab" : "x") })).phase, "aus", "anderes Gebiet");
});

test("Nebel verrät nichts: im Nebel nie sichtbar, auch nicht bei Kampf oder Nähe; mittendrin sofort weg", () => {
  const st = neuerZustand();
  gleich(schritt(st, eing([riese({ getroffen: 49 }), jarl(30, 31)], { sichtbar: () => false })).phase, "aus");
  gleich(schritt(st, eing([riese(), jarl(30, 31)])).phase, "an");
  gleich(schritt(st, eing([riese(), jarl(30, 31)], { sichtbar: () => false, jetzt: 101 })).phase, "aus", "fällt im Nebel sofort weg");
});

test("bleibt nach dem Kampf NACHLAUF_S stehen, dann weg (auch wenn die Einheit noch weiter weg steht)", () => {
  const st = neuerZustand();
  gleich(schritt(st, eing([riese({ getroffen: 49 }), jarl(0, 0)])).phase, "an");
  gleich(schritt(st, eing([riese({ getroffen: 49 }), jarl(0, 0)], { jetzt: 100 + NACHLAUF_S - 1, armeeZeit: 80 })).phase, "an", "kurz danach noch da");
  gleich(schritt(st, eing([riese({ getroffen: 49 }), jarl(0, 0)], { jetzt: 100 + NACHLAUF_S + 1, armeeZeit: 90 })).phase, "aus", "später weg");
});

test("Auftritt nur einmal je Mission (und nur beim ersten Erscheinen), neue Mission = neuer Zustand", () => {
  const st = neuerZustand(), l = [riese(), jarl(30, 31)];
  gleich(schritt(st, eing(l)).auftritt, true);
  gleich(schritt(st, eing(l, { jetzt: 100.2 })).auftritt, false);
  const fern = [riese(), jarl(0, 0)];
  gleich(schritt(st, eing(fern, { jetzt: 200 })).phase, "aus", "ausgeblendet");
  gleich(schritt(st, eing(l, { jetzt: 300 })).auftritt, false, "wieder da: kein zweiter Auftritt");
  gleich(schritt(neuerZustand(), eing(l)).auftritt, true, "neue Mission");
});

test("Filmszene/Besprechung (aus) blendet aus und verbraucht den Auftritt nicht", () => {
  const st = neuerZustand(), l = [riese(), jarl(30, 31)];
  gleich(schritt(st, eing(l, { aus: true })).phase, "aus");
  gleich(schritt(st, eing(l)).auftritt, true);
});

test("Prozent, Stufen (75/50/25 %), kritisch unter 25 %", () => {
  gleich(anteilVon(700, 700), 1); gleich(anteilVon(350, 700), 0.5); gleich(anteilVon(-5, 700), 0); gleich(anteilVon(999, 700), 1); gleich(anteilVon(5, 0), 0); gleich(anteilVon(NaN, 700), 0);
  gleich([1, 0.75, 0.74, 0.5, 0.49, 0.25, 0.24, 0].map(stufeVon), [0, 0, 1, 1, 2, 2, 3, 3]);
  gleich([0.26, 0.25, 0.24].map(kritisch), [false, false, true]);
  const r = schritt(neuerZustand(), eing([riese({ lp: 280 }), jarl(30, 31)]));
  gleich([r.lp, r.max, r.anteil, r.stufe, r.kritisch], [280, 700, 0.4, 2, false]);
  const k = schritt(neuerZustand(), eing([riese({ lp: 100.2 }), jarl(30, 31)]));
  gleich([k.lp, k.stufe, k.kritisch], [101, 3, true], "LP aufgerundet");
});

test("Sieg: fällt er, kommt „besiegt“ (Balken leer), nach BESIEGT_S ist die Anzeige weg", () => {
  const st = neuerZustand();
  gleich(schritt(st, eing([riese({ lp: 20 }), jarl(30, 31)])).phase, "an");
  const b = schritt(st, eing([jarl(30, 31)], { jetzt: 101 }));   // Riese ist aus der Armee entfernt
  gleich([b.phase, b.typ, b.anteil, b.lp], ["besiegt", "eisriese", 0, 0]);
  gleich(schritt(st, eing([jarl(30, 31)], { jetzt: 101 + BESIEGT_S - 0.5 })).phase, "besiegt");
  gleich(schritt(st, eing([jarl(30, 31)], { jetzt: 101 + BESIEGT_S + 0.5 })).phase, "aus");
  gleich(schritt(st, eing([jarl(30, 31)], { jetzt: 200 })).phase, "aus", "bleibt weg");
  // auch lp ≤ 0 (noch nicht entfernt) zählt als gefallen
  const s2 = neuerZustand(); schritt(s2, eing([riese({ lp: 20 }), jarl(30, 31)]));
  gleich(schritt(s2, eing([riese({ lp: 0 }), jarl(30, 31)], { jetzt: 100.3 })).phase, "besiegt");
});

test("Sieg gleichzeitig mit Missionsende: „besiegt“ läuft noch, sonst zeigt das Ende nichts mehr", () => {
  const st = neuerZustand();
  schritt(st, eing([riese({ lp: 20 }), jarl(30, 31)]));
  gleich(schritt(st, eing([jarl(30, 31)], { jetzt: 101, ende: true })).phase, "besiegt");
  const s2 = neuerZustand();
  gleich(schritt(s2, eing([riese(), jarl(30, 31)], { ende: true })).phase, "aus", "Ende ohne Sieg-Moment");
});

test("kein „besiegt“, wenn man ihn nie gesehen hat (Nebel) oder er nur im Nebel/weit weg verschwand", () => {
  const st = neuerZustand();
  gleich(schritt(st, eing([jarl(30, 31)])).phase, "aus", "nie gesehen");
  const s2 = neuerZustand();
  schritt(s2, eing([riese(), jarl(30, 31)]));
  gleich(schritt(s2, eing([riese(), jarl(30, 31)], { sichtbar: () => false, jetzt: 101 })).phase, "aus");   // Nebel
  gleich(schritt(s2, eing([jarl(30, 31)], { jetzt: 102 })).phase, "aus", "stirbt unbeobachtet: kein Verrat");
});

test("Fliehender Gegner (flucht) und tote eigene Einheiten lösen nichts aus", () => {
  const st = neuerZustand();
  gleich(schritt(st, eing([riese({ flucht: true }), jarl(30, 31)])).phase, "aus");
  gleich(schritt(neuerZustand(), eing([riese(), { ...jarl(30, 31), lp: 0 }], { meine: [{ ...jarl(30, 31), lp: 0 }].filter((u) => u.lp > 0) })).phase, "aus");
});

test("Anbindung: heerfahrt.js hängt den Balken ein, Texte über t()/tx() (DE+EN), Tabelle ohne Spielregeln", () => {
  const hf = lies("../src/darstellung/heerfahrt.js"), dar = lies("../src/darstellung/endgegner.js"), logik = lies("../src/logik/endgegner.js"), html = lies("../heerfahrt.html");
  wahr(/endgegnerEinrichten\(/.test(hf) && /endgegner\.schritt\(/.test(hf) && /endgegner\.zuruecksetzen\(/.test(hf), "nicht eingehängt");
  wahr(/t\("Besiegt", "Defeated"\)/.test(dar) && /tx\(r\.def, "unter"\)/.test(dar), "Texte nicht über t()/tx()");
  wahr(!/localStorage|sessionStorage|speicher\./.test(dar + logik), "darf nichts speichern");
  wahr(/id="endgegner"/.test(html) && /role="progressbar"/.test(html) && /\.eg\{[^}]*pointer-events:none/.test(html) && /\.eg-auftritt\{[^}]*pointer-events:none/.test(html), "HTML/CSS: nicht anklickbar");
  wahr(/r\.bottom \+ 8 \+ hoehe < window\.innerHeight/.test(dar), "Balken darf mit offenem Ziele-Fenster nicht unter den Bildrand rutschen (Handy quer)");
  wahr(/prefers-reduced-motion:reduce\)\{\s*\.eg,/.test(html), "reduced-motion fehlt");
  wahr(!/aria-live/.test(html.match(/<div id="endgegner"[\s\S]*?<div id="eg-auftritt"[^>]*>/)[0]), "kein aria-live am Balken");
});
