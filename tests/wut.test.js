// Wut des Eisriesen (Wunsch Sebastian 24.12.2026): „Soll er nicht stärker werden, je mehr er verloren hat?“
// Unter einem Drittel der Lebenspunkte: Angriff +30 %, Schläge 15 % schneller (einheiten.json „wut“, allgemein in armee.js);
// Anzeige am Endgegner-Balken (Logik in src/logik/endgegner.js) und am Riesen (zeichneEisriese, o.wut).
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, speichern, laden } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, einheitErzeugen, wirksameWerte } from "../src/logik/armee.js";
import { neuerZustand, schritt, markenVon, wutInfoVon, stufeVon } from "../src/logik/endgegner.js";
import { zeichneEisriese } from "../src/darstellung/eisriese.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const text = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const M = lies("../src/daten/karten/espenhain_tal.json"), T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json");
const K = erzeugeKarte(M, T), R = E.einheiten.eisriese, W = R.wut;
console.log("Wut des Eisriesen (tests/wut.test.js):");

function feld(mitKrieger = true) {
  const z = neueWirtschaft(K, M, D); armeeAnlegen(K, z, E, T);
  const j = z.armee.einheiten.find((u) => u.typ === "jarl"), p = { x: j.x, y: j.y };
  z.armee.einheiten = [];
  const riese = einheitErzeugen(z, E, "eisriese", p, { clan: "raben" });
  const k = mitKrieger ? einheitErzeugen(z, E, "krieger", { x: p.x + 0.8, y: p.y }, { lp: 1e6 }) : null;
  return { z, riese, k, p };
}
const lauf = (z, sek, ev = [], halte) => { for (let t = 0; t < sek - 1e-9; t += 0.1) { if (halte) halte(); ev.push(...armeeTakt(K, z, D, E, T, 0.1)); } return ev; };
const wutEv = (ev) => ev.filter((e) => e.art === "wut");

test("Daten: Wut nur beim Eisriesen (Schwelle 1/3, +30 % Angriff, 15 % schneller); Hrafnkel-Boss unverändert", () => {
  gleich([W.ab, W.angriff, W.takt], [0.3333, 0.3, 0.15]);
  wahr(W.ende_ueber > W.ab && W.ende_ueber < 0.5, "Abstand zum Ende der Wut");
  for (const [id, d] of Object.entries(E.einheiten)) if (id !== "eisriese") wahr(d.wut === undefined, id + " hat unerwartet Wut");
  gleich(E.einheiten.gegner_hrafnkel.boss, { frostschlag: { jeder: 3, radius: 1.3 }, eispanzer: { ab: 0.5, dauer_s: 8, ruestung: 8 }, beschwoerung: { bei: [0.75, 0.25], anzahl: 3, typ: "frostkriecher" } });
});

test("Schwelle: bei einem Drittel noch nicht, knapp darunter beginnt die Wut (einmal, mit Ereignis)", () => {
  const { z, riese } = feld(false);
  const bei = (q, sek = 0.3, ev = []) => lauf(z, sek, ev, () => { riese.lp = R.lp * q; });   // Lebenspunkte je Schritt festhalten (andere Einheiten im Feld dürfen nicht mitzählen)
  let ev = bei(0.34);
  gleich([!!riese.wut, wutEv(ev).length], [false, 0], "34 %");
  ev = bei(0.345);
  gleich(!!riese.wut, false, "etwas über 1/3 ist noch keine Wut (nur darunter)");
  ev = bei(0.33, 0.3);
  gleich([riese.wut, wutEv(ev).length, wutEv(ev)[0]?.id], [true, 1, riese.id]);
  ev = bei(0.3, 2);
  gleich(wutEv(ev).length, 0, "kein zweites Ereignis, solange die Wut anhält");
});

test("Werte in Wut: Angriff +30 % (30 → 39), erster Schlag trifft härter; ohne Wut unverändert", () => {
  const { z, riese } = feld();
  gleich(wirksameWerte(z, E, riese), R, "ohne Wut genau die Grundwerte (selbes Objekt-Inhalt)");
  riese.wut = true;
  const w = wirksameWerte(z, E, riese);
  gleich([w.angriff, w.ruestung, w.lp, w.takt], [39, 6, 700, 1.8], "nur der Angriff steigt");
  const hit = (mitWut) => { const f = feld(), rue = new Map(f.z.armee.einheiten.map((u) => [u.id, wirksameWerte(f.z, E, u).ruestung || 0]));
    const ev = lauf(f.z, 3, [], () => { f.riese.lp = R.lp * (mitWut ? 0.2 : 0.6); for (const u of f.z.armee.einheiten) if (!rue.has(u.id)) rue.set(u.id, wirksameWerte(f.z, E, u).ruestung || 0); });
    const e = ev.find((x) => x.art === "treffer" && x.vonId === f.riese.id); return { ev: e, r: rue.get(e.zielId) }; };
  const h0 = hit(false), h1 = hit(true);
  gleich([h0.ev.schaden, h1.ev.schaden], [Math.max(1, 30 - h0.r), Math.max(1, 39 - h1.r)], "30 gegen 39 Angriff, abzüglich Rüstung des Ziels");
});

test("Schläge 15 % schneller: Schlagabstand 1,8 s → 1,53 s (mehr Schläge in 40 s)", () => {
  const zaehle = (wut) => { const f = feld(); return lauf(f.z, 40, [], () => { f.riese.lp = R.lp * (wut ? 0.2 : 0.6); }).filter((e) => e.art === "treffer" && e.vonId === f.riese.id).length; };
  const a = zaehle(false), b = zaehle(true);
  wahr(b > a, "Wut " + b + " vs. " + a);
  wahr(Math.abs(b / a - 1 / 0.85) < 0.12, "Verhältnis " + (b / a).toFixed(2) + " statt ≈ 1,18");
});

test("Ende mit Abstand: erst über 38 % endet die Wut (kein Flackern an der Grenze); unter 1/3 wieder Wut", () => {
  const { z, riese } = feld(false);
  riese.lp = R.lp * 0.3; lauf(z, 0.3); gleich(riese.wut, true);
  const zustand = [];
  for (const q of [0.32, 0.334, 0.34, 0.36, 0.379]) { riese.lp = R.lp * q; lauf(z, 0.2); zustand.push(!!riese.wut); }
  gleich(zustand, [true, true, true, true, true], "knapp über der Schwelle bleibt die Wut");
  riese.lp = R.lp * 0.39; lauf(z, 0.2); gleich(!!riese.wut, false, "deutlich geheilt: Wut vorbei");
  riese.lp = R.lp * 0.3; const ev = lauf(z, 0.2);
  gleich([riese.wut, wutEv(ev).length], [true, 1], "wieder darunter: neue Wut");
  // Grenze flackert ±1 % um 1/3: höchstens ein Wechsel
  riese.lp = R.lp * 0.4; lauf(z, 0.2); let wechsel = 0, vor = !!riese.wut;
  for (let i = 0; i < 20; i++) { riese.lp = R.lp * (i % 2 ? 0.325 : 0.345); lauf(z, 0.1); if (!!riese.wut !== vor) { wechsel++; vor = !!riese.wut; } }
  wahr(wechsel <= 1, "Wechsel an der Grenze: " + wechsel);
});

test("Andere Einheiten bleiben gleich: ohne „wut“ in den Daten ändert u.wut nichts, nie ein Wut-Ereignis", () => {
  const { z, p } = feld(false);
  const alle = ["jarl", "krieger", "bogenschuetze", "speertraeger", "berserker", "gegner_jarl", "gegner_hrafnkel", "gegner_krieger", "frostkriecher", "hoehlenwicht", "fjordbestie"];
  const mit = alle.map((t) => einheitErzeugen(z, E, t, { x: p.x + 5, y: p.y + 5 }, { lp: 1 }));
  const ev = lauf(z, 1);
  gleich(wutEv(ev).length, 0, "kein Wut-Ereignis für andere Typen (auch bei 1 LP)");
  for (const u of mit) { u.wut = true; u.eispanzer = null; gleich(wirksameWerte(z, E, u), E.einheiten[u.typ], u.typ + ": Werte unverändert (auch mit gesetztem Merker)"); }
  const h = einheitErzeugen(z, E, "gegner_hrafnkel", { x: p.x + 9, y: p.y }, { clan: "raben" });
  h.lp = E.einheiten.gegner_hrafnkel.lp * 0.1; const ev2 = lauf(z, 0.3);
  gleich([!!h.wut, wutEv(ev2).length], [false, 0], "Hrafnkel: keine Wut, seine Boss-Regeln gelten wie bisher (Eispanzer unten)");
  wahr(ev2.some((e) => e.art === "eispanzer") || h.eispanzerGenutzt, "Hrafnkel-Eispanzer läuft weiter");
});

test("Deterministisch: zweimal derselbe Ablauf ergibt dieselben Ereignisse und Lebenspunkte", () => {
  const lauf1 = () => { const f = feld(); f.riese.lp = R.lp * 0.5; const ev = lauf(f.z, 30, [], () => {}); return JSON.stringify([ev.filter((e) => e.art === "treffer" || e.art === "wut"), f.riese.lp, f.k.lp, f.riese.wut]); };
  gleich(lauf1(), lauf1());
});

test("Speichern/Laden: Wut bleibt über den Spielstand; alter Stand ohne Merker rechnet sie beim nächsten Schritt nach", () => {
  const { z, riese } = feld();
  riese.lp = R.lp * 0.25; lauf(z, 0.3); gleich(riese.wut, true);
  const z2 = laden(speichern(z), K), r2 = z2.armee.einheiten.find((u) => u.typ === "eisriese");
  gleich([r2.wut, wirksameWerte(z2, E, r2).angriff], [true, 39], "geladen: noch in Wut");
  // alter Stand: Merker fehlt ganz
  const alt = JSON.parse(speichern(z)); delete alt.armee.einheiten.find((u) => u.typ === "eisriese").wut;
  const z3 = laden(JSON.stringify(alt), K), r3 = z3.armee.einheiten.find((u) => u.typ === "eisriese");
  gleich([r3.wut, wirksameWerte(z3, E, r3).angriff], [undefined, 30], "ohne Merker: keine Wut, Grundwerte");
  const ev = lauf(z3, 0.3);
  gleich([r3.wut, wutEv(ev).length], [true, 1], "unter einem Drittel: Wut wird nachgezogen");
  // alter Stand mit vollem Riesen: nichts ändert sich
  const z4 = laden(speichern(feld().z), K); lauf(z4, 1);
  gleich(!!z4.armee.einheiten.find((u) => u.typ === "eisriese").wut, false);
});

test("Anzeige-Logik: Marke bei 1/3 statt 25 %, Wut-Zahlen aus den Daten, Eintritt nur einmal und nur vor den Augen", () => {
  gleich(markenVon(R), [0.75, 0.5, 0.3333]); gleich(markenVon(E.einheiten.jarl), [0.75, 0.5, 0.25]);
  gleich(wutInfoVon(R), { angriff: 30, takt: 15 }); gleich(wutInfoVon(E.einheiten.jarl), null);
  gleich(wutInfoVon({ wut: { ab: 0.3, angriff: 0.5, takt: 0.2 } }), { angriff: 50, takt: 20 }, "andere Zahlen → andere Anzeige");
  gleich([stufeVon(0.3, markenVon(R)), stufeVon(0.34, markenVon(R)), stufeVon(0.3)], [3, 2, 2], "bei 30 %: 1/3-Marke unterschritten, die alte 25-%-Marke nicht");
  const riese = (extra) => ({ id: 7, typ: "eisriese", seite: "gegner", x: 30, y: 30, lp: 600, imKampf: 50, getroffen: -99, ...extra });
  const jarl = { id: 1, typ: "jarl", seite: "spieler", x: 30, y: 31, lp: 100 };
  const eing = (u, jetzt) => ({ einheiten: [u, jarl], defs: E.einheiten, meine: [jarl], jetzt, armeeZeit: 50, sichtbar: () => true });
  const st = neuerZustand(), a = schritt(st, eing(riese(), 100));
  gleich([a.wut, a.wutEintritt, a.wutInfo], [false, false, { angriff: 30, takt: 15 }]);
  const b = schritt(st, eing(riese({ lp: 200, wut: true }), 100.2));
  gleich([b.wut, b.wutEintritt, b.kritisch, b.stufe], [true, true, true, 3]);
  const c = schritt(st, eing(riese({ lp: 190, wut: true }), 100.4));
  gleich([c.wut, c.wutEintritt], [true, false], "Hinweis nur im ersten Schritt");
  const st2 = neuerZustand(), d = schritt(st2, eing(riese({ lp: 200, wut: true }), 100));
  gleich([d.wut, d.wutEintritt], [true, false], "Stand, der schon in Wut ist: kein „gerät in Wut“-Hinweis");
  const j = schritt(neuerZustand(), { ...eing(riese(), 100), einheiten: [riese({ typ: "jarl" }), jarl] });
  gleich(j.phase, "aus", "Jarl ist kein Endgegner");
});

test("Anzeige-Code: Texte Deutsch/Englisch über t(), Zahlen aus den Daten, Hinweis-Element, Glutfarbe, Marke", () => {
  const dg = text("../src/darstellung/endgegner.js"), h = text("../heerfahrt.html");
  wahr(/Wut: \+" \+ r\.wutInfo\.angriff \+ " % Angriff, schlägt " \+ r\.wutInfo\.takt \+ " % schneller/.test(dg) && /Fury: \+" \+ r\.wutInfo\.angriff \+ " % attack, strikes " \+ r\.wutInfo\.takt \+ " % faster/.test(dg), "Unterzeile");
  wahr(/gerät in Wut!", " flies into a fury!/.test(dg), "Hinweis DE/EN");
  wahr(!/30 %|15 %/.test(dg), "keine festen Zahlen im Anzeige-Code");
  wahr(h.includes('id="eg-wut"') && h.includes(".eg.wut .eg-fuell") && h.includes(".eg.wut .eg-box"), "Hinweis-Element und Glut-Stile in heerfahrt.html");
  const gk = text("../src/darstellung/gebietskarte.js"), eg = text("../src/darstellung/einheitengrafik.js");
  wahr(/riesenWut/.test(gk) && /wut: o\.riesenWut/.test(eg), "Wut wird an den Riesen übergeben");
  wahr(/wut: !!\(max && u\.lp \/ max < 0\.5\)/.test(gk), "Hrafnkel behält seine 0,5-Schwelle");
});

test("Zeichnung: zeichneEisriese mit o.wut läuft durch, zeichnet mehr (Glut, Funken, Nebel), ohne shadowBlur/filter/neue Canvas", () => {
  const GL = globalThis; const alt = GL.Path2D; GL.Path2D = class { constructor(d) { this.d = d; } };
  try {
    const messe = (wut) => {
      let n = 0, verboten = [];
      const ctx = new Proxy({}, { get: (_, k) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : (...a) => { n++; }), set: (_, k, v) => { if (k === "shadowBlur" || k === "filter") verboten.push(k); return true; } });
      zeichneEisriese(ctx, 100, 100, 60, { pose: "angriff", schlag: 0.4, takt: 1.5, blick: "rechts", t: 1234, wut });
      return { n, verboten };
    };
    const a = messe(0), b = messe(1);
    wahr(b.n > a.n, "mehr Zeichenaufrufe in Wut: " + b.n + " vs. " + a.n);
    gleich([a.verboten, b.verboten], [[], []]);
  } finally { GL.Path2D = alt; }
});

test("Zeichnung: Rumpf wird nach dem Neigen zurückgeschoben (Oberkörper sitzt auf den Beinen), kein kleiner Balken vor dem Gesicht des Riesen", () => {
  const lies = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\/\/.*$/gm, "");   // ohne Kommentare: genau dort war die Zeile versehentlich gelandet
  wahr(/c\.translate\(0, -34\); c\.rotate\(H\.leanGes\); c\.translate\(0, 34\);/.test(lies("../src/darstellung/eisriese.js")), "Neigen um die Hüfte vollständig");
  wahr(/u\.typ !== "eisriese"\) zeichneLebensbalken/.test(lies("../src/darstellung/gebietskarte.js")), "Leben steht am Endgegner-Balken");
});
