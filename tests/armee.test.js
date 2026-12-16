import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, gebietNachId, BODEN } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, baue, takt, verbrauchProMin, bevoelkerung, kannBesetzen, freieSiedler } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, befehl, kannAusbilden, ausbilden, verteidiger, spielerEinheiten, armeeKoepfe, einheitErzeugen, aufgebot, lebend, kannZurueckbilden, zurueckbilden, truppenUebersicht } from "../src/logik/armee.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const K = erzeugeKarte(M, T);
const begehbar = (u) => { const i = Math.floor(u.y) * K.breite + Math.floor(u.x); return K.gebietVon[i] >= 0 && T.boeden[BODEN[K.boden[i]]].begehbar; };
function start() { const z = neueWirtschaft(K, M, D); armeeAnlegen(K, z, E, T); return z; }
function lauf(z, sek, ev = []) { for (let t = 0; t < sek - 1e-9; t += 0.1) { takt(K, z, D, 0.1); ev.push(...armeeTakt(K, z, D, E, T, 0.1)); } return ev; }
const jarl = (z) => z.armee.einheiten.find((u) => u.typ === "jarl");
const gebietVon = (u) => { const gi = K.gebietVon[Math.floor(u.y) * K.breite + Math.floor(u.x)]; return gi >= 0 ? K.gebiete[gi].id : null; };
const lagerMitteVon = (z, gid) => { const w = verteidiger(z, gid).map((u) => u.wache); return { x: w.reduce((s, p) => s + p.x, 0) / w.length, y: w.reduce((s, p) => s + p.y, 0) / w.length }; };
const mitte = (gid) => { const g = gebietNachId(K, gid); return { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 }; };

console.log("Armee & Echtzeitkampf (Etappe 3):");

test("Aufstellung: Jarl am Langhaus, Verteidiger in den ⚔️-Gebieten laut Karte", () => {
  const z = start();
  const j = jarl(z);
  wahr(j && j.seite === "spieler" && begehbar(j), "Jarl steht auf Land");
  wahr(gebietNachId(K, "espenwald").index === K.gebietVon[Math.floor(j.y) * K.breite + Math.floor(j.x)], "Jarl im Startgebiet");
  const anzahl = (gid) => verteidiger(z, gid).map((u) => u.typ).sort();
  for (const g of K.gebiete) {
    const e = g.eroberung;
    if (e && (e.art === "waechter" || e.art === "angriff")) gleich(anzahl(g.id), [...e.gegner].sort(), g.id + " laut Karte");
  }
  gleich(anzahl("weidegrund"), [], "💰-Gebiete haben keine Wächter");
  for (const u of z.armee.einheiten) wahr(begehbar(u), u.typ + " auf Land");
  // armeeAnlegen ein zweites Mal ändert nichts (alter Spielstand bleibt)
  const n = z.armee.einheiten.length; armeeAnlegen(K, z, E, T); gleich(z.armee.einheiten.length, n);
});

test("Ausbilden: nur mit Kriegerhalle, freiem Siedler und Rohstoffen; Bogenschütze erst ab Stufe 2", () => {
  const z = start(); z.lager.holz = 100; z.lager.nahrung = 100;
  gleich(kannAusbilden(z, D, E, "espenwald", 1, "krieger", T).grund, "Keine Kriegerhalle");
  wahr(baue(K, z, D, "espenwald", 1, "kriegerhalle", T).ok, "Halle baubar");
  lauf(z, 30);
  gleich(z.bebaut.espenwald[1].stufe, 1);
  const b = kannAusbilden(z, D, E, "espenwald", 1, "bogenschuetze", T);
  gleich([b.ok, b.gesperrt], [false, true]);
  const siedler = z.siedler, holz = z.lager.holz, nahrung = z.lager.nahrung;
  const frei0 = freieSiedler(z);
  wahr(ausbilden(z, D, E, "espenwald", 1, "krieger", T).ok);
  gleich(z.siedler, siedler, "noch Siedler – er geht erst in die Halle");
  gleich(freieSiedler(z), frei0 - 1, "aber reserviert (nicht mehr frei)");
  gleich(z.lager.holz, holz - 20); wahr(Math.abs(z.lager.nahrung - (nahrung - 10)) < 1e-9);
  const ev = lauf(z, 6);   // keine Ausbildungszeit: nur der Weg vom Langhaus zur Halle
  wahr(ev.some((e) => e.art === "ausgebildet" && e.typ === "krieger"), "Krieger fertig");
  gleich(z.siedler, siedler - 1, "aus dem Siedler ist der Krieger geworden");
  gleich(armeeKoepfe(z), 1);
  gleich(bevoelkerung(z), z.siedler + 1, "Krieger zählt zur Bevölkerung");
  wahr(Math.abs(verbrauchProMin(z, D) - bevoelkerung(z) * D.regeln.nahrung_je_siedler_min) < 1e-9, "Krieger essen mit");
  z.siedler = 0;
  gleich(kannAusbilden(z, D, E, "espenwald", 1, "krieger", T).grund, "Kein freier Siedler");
});

test("Kriegerhalle ohne Warteschlange: mehrere Siedler laufen gleichzeitig los und werden Krieger, sobald sie da sind", () => {
  const z = start(); z.lager.holz = 300; z.lager.nahrung = 300; z.siedler = 8;
  z.bebaut.espenwald[1] = { typ: "kriegerhalle", stufe: 2, bau: null, arbeiter: 0 };
  for (const typ of ["krieger", "krieger", "bogenschuetze", "krieger", "krieger", "krieger"]) wahr(ausbilden(z, D, E, "espenwald", 1, typ, T).ok, typ + " (keine Grenze von 5)");
  // ohne sichtbare Figuren: alle zugleich nach der Laufzeit vom Langhaus
  const ev = lauf(z, 6);
  gleich(ev.filter((e) => e.art === "ausgebildet").length, 6, "alle 6 zugleich fertig");
  gleich(z.bebaut.espenwald[1].ausbildung.length, 0);
  // mit Figuren: nur wer gemeldet ist (angekommen), wird Krieger – genau so viele, sofort
  wahr(ausbilden(z, D, E, "espenwald", 1, "krieger", T).ok && ausbilden(z, D, E, "espenwald", 1, "krieger", T).ok);
  const da = new Map();
  let n = armeeTakt(K, z, D, E, T, 10, { rekrutDa: da }).filter((e) => e.art === "ausgebildet").length;
  gleich(n, 0, "noch keiner angekommen → keiner fertig (auch nicht nach der Laufzeit)");
  da.set("espenwald/1", 1);
  n = armeeTakt(K, z, D, E, T, 0.1, { rekrutDa: da }).filter((e) => e.art === "ausgebildet").length;
  gleich([n, da.get("espenwald/1"), z.bebaut.espenwald[1].ausbildung.length], [1, 0, 1], "einer angekommen → sofort einer Krieger");
  n = armeeTakt(K, z, D, E, T, 30, { rekrutDa: da }).filter((e) => e.art === "ausgebildet").length;
  gleich(n, 1, "hängt eine Figur fest: nach der Notfallzeit trotzdem Krieger");
});

test("Befehl „gehen“: Einheiten laufen hin, nur über Land, in Formation (nicht übereinander)", () => {
  const z = start();
  const j = jarl(z);
  for (let i = 0; i < 3; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  const ids = spielerEinheiten(z).map((u) => u.id);
  const ziel = mitte("ahnenhain");
  gleich(befehl(K, z, E, T, ids, { art: "gehen", ...ziel }), 4);
  let schlecht = 0;
  for (let t = 0; t < 40; t += 0.1) { armeeTakt(K, z, D, E, T, 0.1); for (const u of spielerEinheiten(z)) if (!begehbar(u)) schlecht++; }
  gleich(schlecht, 0, "nie auf Wasser/Fels");
  for (const u of spielerEinheiten(z)) wahr(Math.hypot(u.x - ziel.x, u.y - ziel.y) < 2.2, u.typ + " angekommen: " + u.x.toFixed(1) + "," + u.y.toFixed(1));
  const L = spielerEinheiten(z);
  for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) wahr(Math.hypot(L[i].x - L[k].x, L[i].y - L[k].y) > 0.3, "nicht übereinander");
});

test("Erobern: Jarl + 2 Krieger räumen den Grauen Bruch – er gehört danach dir", () => {
  const z = start();
  const j = jarl(z);
  for (let i = 0; i < 2; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gebiet", gid: "grauer_bruch" });
  const ev = lauf(z, 90);
  gleich(verteidiger(z, "grauer_bruch").length, 0, "Wächter besiegt");
  wahr(ev.some((e) => e.art === "treffer"), "es wurde gekämpft");
  wahr(ev.some((e) => e.art === "tot" && e.typ === "frostkriecher"));
  wahr(ev.some((e) => e.art === "erobert" && e.gid === "grauer_bruch"), "Ereignis erobert");
  gleich(z.besitz.grauer_bruch, "spieler");
  wahr(jarl(z), "Jarl hat überlebt");
  gleich(kannBesetzen(K, z, "grauer_bruch", T).grund, "Gehört dir schon");
});

test("Wächter an der Leine: jagen nicht quer über die Karte, kehren zum Lager zurück", () => {
  const z = start();
  const w = verteidiger(z, "frostsenke")[0];
  const k = einheitErzeugen(z, E, "krieger", { x: w.x + 2, y: w.y });
  armeeTakt(K, z, D, E, T, 1);
  wahr(Math.hypot(w.x - w.wache.x, w.y - w.wache.y) > 0.05 || k.lp < 70, "Wächter reagiert");
  // Krieger flieht weit weg
  befehl(K, z, E, T, [k.id], { art: "gehen", ...mitte("espenwald") });
  let weitesterAbstand = 0;
  for (let t = 0; t < 40; t += 0.1) { armeeTakt(K, z, D, E, T, 0.1); weitesterAbstand = Math.max(weitesterAbstand, Math.hypot(w.x - w.wache.x, w.y - w.wache.y)); }
  wahr(weitesterAbstand <= E.regeln.leine + 1.2, "max. Abstand vom Lager " + weitesterAbstand.toFixed(1));
  // zurück im Lager: im eigenen Gebiet, nahe der Lagermitte (dort streift er wieder umher)
  const lm = lagerMitteVon(z, "frostsenke");
  wahr(Math.hypot(w.x - lm.x, w.y - lm.y) < 4.2, "zurück am Lager: " + Math.hypot(w.x - lm.x, w.y - lm.y).toFixed(1));
  gleich(gebietVon(w), "frostsenke");
});

test("Umherstreifen: Wächter, Frost-Wesen und Rabenclan laufen gemächlich in IHREM Gebiet umher", () => {
  const z = start();
  const alle = z.armee.einheiten.filter((u) => u.seite === "gegner");
  const anfang = new Map(alle.map((u) => [u.id, { x: u.x, y: u.y }]));
  const bewegt = new Set(), gegangen = new Set();
  let draussen = [], weitWeg = [];
  for (let t = 0; t < 90; t += 0.1) {
    armeeTakt(K, z, D, E, T, 0.1);
    for (const u of alle) {
      if (u.pose === "gehen") gegangen.add(u.id);
      const a = anfang.get(u.id);
      if (Math.hypot(u.x - a.x, u.y - a.y) > 0.8) bewegt.add(u.id);
      if (gebietVon(u) !== u.heim) draussen.push(u.typ + "@" + gebietVon(u));
      const lm = lagerMitteVon(z, u.heim);
      if (Math.hypot(u.x - lm.x, u.y - lm.y) > E.regeln.leine) weitWeg.push(u.typ);
    }
  }
  wahr(bewegt.size >= alle.length * 0.8, "bewegt: " + bewegt.size + "/" + alle.length);
  for (const typ of ["frostkriecher", "hoehlenwicht", "fjordbestie", "gegner_jarl", "gegner_krieger"])
    wahr(alle.some((u) => u.typ === typ && gegangen.has(u.id)), typ + " streift");
  gleich(draussen.length, 0, "verlässt sein Gebiet: " + [...new Set(draussen)].slice(0, 5));
  gleich(weitWeg.length, 0, "zu weit vom Lager (Leine): " + [...new Set(weitWeg)].slice(0, 5));
  // gemächlich: langsamer als im Kampf
  const u = alle[0], x0 = u.x, y0 = u.y;
  armeeTakt(K, z, D, E, T, 1);
  wahr(Math.hypot(u.x - x0, u.y - y0) <= E.einheiten[u.typ].tempo * 0.5 + 1e-6, "Schlendertempo");
  // deterministisch
  const a = start(), b = start();
  armeeTakt(K, a, D, E, T, 30); armeeTakt(K, b, D, E, T, 30);
  gleich(JSON.stringify(a.armee), JSON.stringify(b.armee));
});

test("Umherstreifen auf allen Karten: Wächter bleiben auch auf dem WEG in ihrem Gebiet (M6: Kupferkuppe → Nebelwald)", () => {
  for (const kid of ["espenhain_tal", "nebelfjord", "eiskueste"]) {
    const Mk = lies("../src/daten/karten/" + kid + ".json"), Kk = erzeugeKarte(Mk, T);
    const z = neueWirtschaft(Kk, Mk, D); armeeAnlegen(Kk, z, E, T);
    const gv = (u) => { const gi = Kk.gebietVon[Math.floor(u.y) * Kk.breite + Math.floor(u.x)]; return gi >= 0 ? Kk.gebiete[gi].id : null; };
    const waechter = z.armee.einheiten.filter((u) => u.seite === "gegner" && u.wache);
    wahr(waechter.length > 0, kid + ": hat Wächter");
    const draussen = new Set();
    for (let t = 0; t < 120; t += 0.1) {
      armeeTakt(Kk, z, D, E, T, 0.1);
      for (const u of waechter) if (u.lp > 0 && gv(u) !== u.heim) draussen.add(u.typ + "/" + u.heim + "→" + gv(u));
    }
    gleich([...draussen], [], kid + ": Wächter außerhalb ihres Gebiets");
  }
});

test("Alter Spielstand: Wachposten außerhalb des eigenen Gebiets wird beim Laden ins Gebiet verlegt", () => {
  const Mk = lies("../src/daten/karten/nebelfjord.json"), Kk = erzeugeKarte(Mk, T);
  const z = neueWirtschaft(Kk, Mk, D); armeeAnlegen(Kk, z, E, T);
  const gv = (p) => Kk.gebiete[Kk.gebietVon[Math.floor(p.y) * Kk.breite + Math.floor(p.x)]]?.id;
  const u = z.armee.einheiten.find((v) => v.heim === "kupferkuppe" && v.typ === "frostkriecher");
  u.wache = { x: 20.5, y: 15.5 }; u.x = 20.5; u.y = 15.5;   // so stand er vor v0.7.74 (in der Nebelsenke)
  gleich(gv(u.wache), "nebelsenke");
  armeeAnlegen(Kk, z, E, T);
  gleich(gv(u.wache), "kupferkuppe", "Wachposten verlegt");
  for (let t = 0; t < 40; t += 0.1) armeeTakt(Kk, z, D, E, T, 0.1);
  gleich(gv(u), "kupferkuppe", "Wächter ist zurückgegangen");
});

test("Umherstreifen: Eindringlinge werden trotzdem vom ganzen Lager angegriffen", () => {
  const z = start();
  armeeTakt(K, z, D, E, T, 20);   // Wächter verteilt
  const lm = lagerMitteVon(z, "grauer_bruch");
  const k = einheitErzeugen(z, E, "krieger", { x: lm.x + 0.5, y: lm.y });
  const ev = lauf(z, 6);
  const angreifer = new Set(ev.filter((e) => e.art === "treffer" && e.zielId === k.id).map((e) => e.vonId));
  wahr(angreifer.size >= 3 || k.lp <= 0, "Angreifer: " + angreifer.size);
});

test("Jarl fällt → kehrt nach 45 s am Langhaus zurück", () => {
  const z = start();
  const j = jarl(z); j.lp = 1;
  const b = verteidiger(z, "eisgrat")[0];
  j.x = b.x + 0.8; j.y = b.y;
  const ev = lauf(z, 5);
  wahr(ev.some((e) => e.art === "jarlGefallen"), "Jarl gefallen");
  gleich(jarl(z), undefined);
  const ev2 = lauf(z, 45);
  wahr(ev2.some((e) => e.art === "jarlZurueck"), "zurückgekehrt");
  wahr(jarl(z) && jarl(z).lp === E.einheiten.jarl.lp, "mit vollen Lebenspunkten");
});

test("Bogenschütze schießt aus der Entfernung (Pfeil), Nahkämpfer nur aus der Nähe", () => {
  const z = start();
  const w = verteidiger(z, "kupferhang")[0];
  const bs = einheitErzeugen(z, E, "bogenschuetze", { x: w.x + 3, y: w.y });
  befehl(K, z, E, T, [bs.id], { art: "angriff", id: w.id });
  const ev = [];
  for (let t = 0; t < 3; t += 0.1) ev.push(...armeeTakt(K, z, D, E, T, 0.1));
  const pf = ev.find((e) => e.art === "pfeil");
  wahr(pf && Math.hypot(pf.x1 - pf.x0, pf.y1 - pf.y0) > 1.5, "Pfeil über Entfernung");
  for (const e of ev.filter((x) => x.art === "treffer" && !x.fern)) {
    const von = z.armee.einheiten.find((u) => u.id === e.vonId);
    if (von) wahr(Math.hypot(von.x - e.x, von.y - e.y) <= 1.6, "Nahkampf nur nah");
  }
});

test("Verwundete heilen außerhalb des Kampfes auf eigenem Land", () => {
  const z = start();
  const j = jarl(z); j.lp = 100;
  lauf(z, 10);
  wahr(j.lp > 100 + 10, "geheilt: " + j.lp.toFixed(1));
  lauf(z, 60);
  gleich(j.lp, E.einheiten.jarl.lp);
});

test("Heilanzeige: heiltBis nur solange wirklich geheilt wird", () => {
  const z = start();
  const j = jarl(z); j.lp = 100;
  lauf(z, 6);
  wahr(j.heiltBis > z.armee.zeit, "heilt sichtbar");
  lauf(z, 60);
  gleich(j.lp, E.einheiten.jarl.lp);
  lauf(z, 2);
  wahr(!(j.heiltBis > z.armee.zeit), "nach voller Heilung keine Anzeige mehr");
});

test("Balance: Der Jarl ALLEIN verliert in jedem ⚔️-Gebiet, mit 8 Kriegern ist jedes zu schaffen", () => {
  const kampf = (gid, krieger) => {
    const z = start(); const j = jarl(z); z.siedler = 0;   // nur Jarl und Krieger (kein Siedler-Aufgebot, wenn Wächter ins eigene Land nachsetzen)
    for (let i = 0; i < krieger; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
    befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gebiet", gid });
    for (let t = 0; t < 150 && verteidiger(z, gid).length; t += 0.1) armeeTakt(K, z, D, E, T, 0.1);
    return verteidiger(z, gid).length === 0;
  };
  for (const g of K.gebiete) {
    const e = g.eroberung;
    if (!e || !(e.art === "waechter" || e.art === "angriff")) continue;
    wahr(!kampf(g.id, 0), g.id + ": der Jarl darf es NICHT allein schaffen");
    wahr(kampf(g.id, 8), g.id + ": mit Jarl + 8 Kriegern muss es gehen");
  }
});

test("Speichern/Laden: Armee ist reines JSON und läuft danach identisch weiter", () => {
  const z = start();
  befehl(K, z, E, T, [jarl(z).id], { art: "gebiet", gid: "grauer_bruch" });
  lauf(z, 7);
  const z2 = JSON.parse(JSON.stringify(z));
  lauf(z, 15); lauf(z2, 15);
  gleich(JSON.stringify(z2.armee), JSON.stringify(z.armee));
});

test("Leistung: 40 Einheiten kämpfen 30 s < 600 ms", () => {
  const z = start();
  const b = verteidiger(z, "frostsenke")[0];
  for (let i = 0; i < 20; i++) einheitErzeugen(z, E, "krieger", { x: b.x + 2 + (i % 5) * 0.4, y: b.y + Math.floor(i / 5) * 0.4 });
  for (let i = 0; i < 17; i++) einheitErzeugen(z, E, "gegner_krieger", { x: b.x - 1, y: b.y + (i % 4) * 0.4 }, { heim: "frostsenke", wache: { x: b.x, y: b.y } });
  const t0 = process.hrtime.bigint();
  for (let t = 0; t < 30; t += 0.1) armeeTakt(K, z, D, E, T, 0.1);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  wahr(ms < 600, "dauerte " + ms.toFixed(0) + " ms");
  console.log("      (40 Einheiten, 30 s Kampf: " + ms.toFixed(0) + " ms)");
});

test("Krieger laufen um Gebäude herum, nicht hindurch", () => {
  const z = start(); z.lager.holz = 200;
  for (const nr of [1, 2, 3, 4]) baue(K, z, D, "espenwald", nr, "haus", T);
  lauf(z, 25);
  const haeuser = new Set(gebietNachId(K, "espenwald").bauplaetze.map((p) => p.x + "," + p.y));
  const j = jarl(z);
  for (let i = 0; i < 4; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gehen", ...mitte("weidegrund") });
  let drin = 0;
  for (let t = 0; t < 30; t += 0.1) { armeeTakt(K, z, D, E, T, 0.1); for (const u of spielerEinheiten(z)) if (haeuser.has(Math.floor(u.x) + "," + Math.floor(u.y))) drin++; }
  gleich(drin, 0, "Schritte in Gebäuden");
});

test("Angriff auf EINEN Lager-Verteidiger räumt das ganze Lager (auch Wächter außer Sichtweite)", () => {
  const z = start();
  const j = jarl(z);
  for (let i = 0; i < 3; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  const w = verteidiger(z, "grauer_bruch");
  // den anderen Wächter weit weg an den Lagerrand stellen (außerhalb der Sichtweite des ersten)
  w[1].wache = { x: w[1].x, y: w[1].y };
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "angriff", id: w[0].id });
  lauf(z, 90);
  gleich(verteidiger(z, "grauer_bruch").length, 0, "alle Verteidiger besiegt");
  gleich(z.besitz.grauer_bruch, "spieler");
});

test("Jarl erscheint NEBEN dem Langhaus – nicht auf dem Lagerfeuer der Siedler", () => {
  const z = start();
  const lh = gebietNachId(K, "espenwald").bauplaetze[0];
  const j = jarl(z);
  const kachel = [Math.floor(j.x), Math.floor(j.y)];
  for (const [dx, dy] of [[1, 1], [1, 0], [0, 1], [0, 0]]) wahr(!(kachel[0] === lh.x + dx && kachel[1] === lh.y + dy), "Jarl auf Feuer/Tür/Haus: " + kachel);
  wahr(Math.hypot(j.x - lh.x - 0.5, j.y - lh.y - 0.5) < 3.6, "trotzdem nahe am Langhaus");
});

test("Marschweg: Armee zur Fjordküste läuft um den Rabenfels herum, nicht durch das Rabenlager", () => {
  const z = start();
  const j = jarl(z);
  for (let i = 0; i < 4; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gebiet", gid: "fjordkueste" });
  const durch = new Set(), ev = [];
  for (let t = 0; t < 40; t += 0.1) { ev.push(...armeeTakt(K, z, D, E, T, 0.1)); for (const u of spielerEinheiten(z)) durch.add(gebietVon(u)); }
  wahr(!durch.has("rabenfels"), "Gebiete unterwegs: " + [...durch]);
  wahr(spielerEinheiten(z).every((u) => gebietVon(u) === "fjordkueste"), "alle angekommen");
  gleich(ev.filter((e) => e.art === "treffer").length, 0, "kein Kampf unterwegs");
  // Ziel IST ein Feindgebiet: dann geht es natürlich hinein
  befehl(K, z, E, T, [jarl(z).id], { art: "gehen", ...mitte("rabenfels") });
  for (let t = 0; t < 20 && gebietVon(jarl(z)) !== "rabenfels"; t += 0.1) armeeTakt(K, z, D, E, T, 0.1);
  gleich(gebietVon(jarl(z)), "rabenfels");
});

// ---------- Aufgebot: Siedler wehren Frost-Überfälle ab ----------
function aufgebotStart(arbeiter) {
  const z = start();
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.typ !== "jarl");   // ohne Jarl: nur die Siedler wehren sich
  z.besitz.weidegrund = "spieler";
  z.bebaut.weidegrund[1] = { typ: "holzfaeller", stufe: 1, bau: null, arbeiter: arbeiter.holz };
  z.bebaut.weidegrund[2] = { typ: "jaeger", stufe: 1, bau: null, arbeiter: arbeiter.jaeger };
  z.siedler = arbeiter.holz + arbeiter.jaeger + 2;   // + 2 freie am Langhaus (anderes Gebiet → ziehen nicht mit)
  return z;
}
const frostIn = (z, gid, n) => { const p = gebietNachId(K, gid).bauplaetze[1]; for (let i = 0; i < n; i++) einheitErzeugen(z, E, "frostkriecher", { x: p.x + 2.5 + i * 0.4, y: p.y + 0.5 }, { clan: "wild", rolle: "ueberfall" }); };

test("Aufgebot: Frostkriecher im Gebiet → die Arbeiter dort lassen alles fallen und kämpfen mit ihrem Werkzeug", () => {
  const z = aufgebotStart({ holz: 2, jaeger: 1 });
  const holz0 = z.lager.holz;
  frostIn(z, "weidegrund", 1);
  const ev = armeeTakt(K, z, D, E, T, 0.5);
  const a = ev.find((e) => e.art === "aufgebot");
  wahr(a && a.anzahl === 3, "Aufgebot: " + JSON.stringify(a));
  const lw = aufgebot(z);
  gleich(lw.filter((u) => u.werkzeug === "axt").length, 2, "Holzfäller mit Axt");
  gleich(lw.filter((u) => u.typ === "landwehr_bogen").length, 1, "Jäger mit Bogen");
  gleich(z.bebaut.weidegrund[1].weg, 2);
  // nicht befehligbar, zählen nicht doppelt zur Bevölkerung
  gleich(spielerEinheiten(z).length, 0);
  gleich(bevoelkerung(z), z.siedler);
  // Produktion ruht, solange sie kämpfen
  takt(K, z, D, 5);
  gleich(Math.round(z.lager.holz * 100), Math.round(holz0 * 100), "Holzfäller arbeitet nicht");
  // Kampf: drei Siedler gegen einen Frostkriecher
  const log = lauf(z, 20);
  wahr(log.some((e) => e.art === "tot" && e.typ === "frostkriecher"), "Frostkriecher besiegt");
  wahr(log.some((e) => e.art === "treffer" && e.fern && lw.some((u) => u.id === e.vonId)), "Jäger schießt");
  gleich(log.filter((e) => e.art === "siedlerGefallen").length, 0, "keiner gefallen");
  // danach: zurück an die Arbeit, Gebäude arbeitet wieder
  const log2 = lauf(z, 40);
  wahr([...log, ...log2].some((e) => e.art === "aufgebotZurueck"), "zurück");
  gleich(aufgebot(z).length, 0);
  gleich(z.bebaut.weidegrund[1].weg, 0);
  gleich(z.siedler, 5);
  const h = z.lager.holz; takt(K, z, D, 10);
  wahr(z.lager.holz > h, "Holzfäller arbeitet wieder");
});

test("Aufgebot: schwächer als Krieger – fällt ein Siedler, ist er tot (Siedler und Arbeiter −1)", () => {
  wahr(E.einheiten.landwehr.lp < E.einheiten.krieger.lp && E.einheiten.landwehr.angriff < E.einheiten.krieger.angriff && E.einheiten.landwehr.ruestung < E.einheiten.krieger.ruestung);
  wahr(E.einheiten.landwehr_bogen.angriff < E.einheiten.bogenschuetze.angriff && E.einheiten.landwehr_bogen.lp < E.einheiten.bogenschuetze.lp);
  const z = aufgebotStart({ holz: 1, jaeger: 0 });
  frostIn(z, "weidegrund", 3);
  const log = [];   // nur Kampf (ohne Wirtschaft – sonst wächst inzwischen ein neuer Siedler nach)
  for (let t = 0; t < 30; t += 0.1) log.push(...armeeTakt(K, z, D, E, T, 0.1));
  wahr(log.some((e) => e.art === "siedlerGefallen"), "gefallen");
  gleich(z.siedler, 2, "ein Siedler weniger");
  gleich(z.bebaut.weidegrund[1].arbeiter, 0, "Arbeitsplatz frei");
  gleich(z.bebaut.weidegrund[1].weg || 0, 0);
});

test("Aufgebot: im Langhaus-Gebiet ziehen auch die freien Siedler mit; außerhalb deines Landes kein Aufgebot", () => {
  const z = start(); z.armee.einheiten = z.armee.einheiten.filter((u) => u.typ !== "jarl");
  const p = gebietNachId(K, "espenwald").bauplaetze[0];
  einheitErzeugen(z, E, "frostkriecher", { x: p.x + 3.5, y: p.y + 0.5 }, { clan: "wild", rolle: "ueberfall" });
  const ev = armeeTakt(K, z, D, E, T, 0.2);
  gleich(ev.find((e) => e.art === "aufgebot")?.anzahl, z.siedler, "alle 4 freien Siedler");
  gleich(aufgebot(z).every((u) => u.werkzeug === "hammer"), true);
  // Wächter-Monster (kein Überfall) oder Frost außerhalb deines Landes: niemand rückt aus
  const z2 = start(); frostIn(z2, "weidegrund", 2);
  gleich(armeeTakt(K, z2, D, E, T, 0.5).filter((e) => e.art === "aufgebot").length, 0);
});

// ---------- Eroberung: 30 s halten (beide Seiten) ----------
const ERO = E.regeln.erobern_s;
function nurArmee(z, sek, ev = []) { for (let t = 0; t < sek - 1e-9; t += 0.1) ev.push(...armeeTakt(K, z, D, E, T, 0.1)); return ev; }
function geraeumt(gid) {   // Wächter-Lager ohne Verteidiger, Jarl steht in der Mitte
  const z = start();
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.heim !== gid);
  const j = jarl(z); const m = mitte(gid); j.x = m.x; j.y = m.y;
  return z;
}

test("Eroberung: Lager geräumt → erst nach 30 s Halten gehört das Gebiet dir", () => {
  const z = geraeumt("grauer_bruch");
  const ev = nurArmee(z, 1);
  wahr(ev.some((e) => e.art === "eroberungStart" && e.gid === "grauer_bruch" && e.von === "spieler"), "Zähler startet");
  nurArmee(z, ERO - 2);
  gleich(z.besitz.grauer_bruch, "neutral", "nach " + (ERO - 1) + " s noch nicht");
  wahr(z.eroberung.grauer_bruch.t > ERO - 3);
  const ev2 = nurArmee(z, 2.5);
  gleich(z.besitz.grauer_bruch, "spieler");
  wahr(ev2.some((e) => e.art === "erobert"));
  gleich(z.eroberung.grauer_bruch, undefined);
});

test("Eroberung: Gegner im Gebiet → Zähler steht; besiegt → läuft weiter", () => {
  const z = geraeumt("grauer_bruch");
  nurArmee(z, 10);
  const t0 = z.eroberung.grauer_bruch.t;
  const j = jarl(z);
  const f = einheitErzeugen(z, E, "frostkriecher", { x: j.x + 2.5, y: j.y }, { clan: "wild", rolle: "ueberfall" });
  nurArmee(z, 0.3);
  wahr(z.eroberung.grauer_bruch.pause, "pausiert");
  const tp = z.eroberung.grauer_bruch.t;
  nurArmee(z, 2);
  wahr(Math.abs(z.eroberung.grauer_bruch.t - tp) < 1e-9 || f.lp <= 0, "steht, solange der Gegner lebt");
  wahr(tp >= t0 - 1e-9);
  for (let i = 0; i < 300 && z.armee.einheiten.includes(f); i++) armeeTakt(K, z, D, E, T, 0.1);
  const t1 = z.eroberung.grauer_bruch.t;
  nurArmee(z, 3);
  wahr(z.eroberung.grauer_bruch.t > t1 + 2.5, "läuft weiter nach dem Sieg");
});

test("Eroberung: Eroberer ziehen ab (oder fallen) → Zähler läuft zurück bis 0", () => {
  const z = geraeumt("grauer_bruch");
  nurArmee(z, 12);
  befehl(K, z, E, T, [jarl(z).id], { art: "gehen", ...mitte("espenwald") });
  for (let i = 0; i < 100 && !z.eroberung.grauer_bruch?.zurueck; i++) armeeTakt(K, z, D, E, T, 0.1);   // bis er draußen ist
  wahr(z.eroberung.grauer_bruch?.zurueck, "läuft zurück");
  const t = z.eroberung.grauer_bruch.t;
  nurArmee(z, 3);
  wahr(Math.abs(z.eroberung.grauer_bruch.t - (t - 3)) < 0.05, "sinkt je Sekunde um 1: " + t.toFixed(1) + " → " + z.eroberung.grauer_bruch.t.toFixed(1));
  const ev = nurArmee(z, 15);
  gleich(z.eroberung.grauer_bruch, undefined);
  wahr(ev.some((e) => e.art === "eroberungAbgebrochen"));
  gleich(z.besitz.grauer_bruch, "neutral");
});

test("Eroberung durch den Rabenclan: 30 s ohne deine Leute; deine Einheit kommt → stoppt; Arbeit im Gebiet ruht", () => {
  const z = start();
  z.besitz.weidegrund = "spieler"; z.lager.nahrung = 500;
  z.bebaut.weidegrund[1] = { typ: "holzfaeller", stufe: 1, bau: null, arbeiter: 0 };
  z.siedler = 0;   // keine Siedler, die sich per Aufgebot wehren (das prüfen eigene Tests)
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.typ !== "jarl"); z.armee.jarlRueckkehr = 9999;
  const m = mitte("weidegrund");
  for (let i = 0; i < 2; i++) einheitErzeugen(z, E, "gegner_krieger", { x: m.x + i * 0.5, y: m.y }, { clan: "raben" });
  nurArmee(z, 1);
  gleich(z.eroberung.weidegrund?.von, "raben");
  // deine Einheit kommt ins Gebiet → Zähler steht
  const k = einheitErzeugen(z, E, "krieger", { x: m.x + 3, y: m.y });
  nurArmee(z, 0.2);
  wahr(z.eroberung.weidegrund.pause, "pausiert, solange dein Krieger dort ist");
  z.armee.einheiten = z.armee.einheiten.filter((u) => u !== k);
  nurArmee(z, ERO);
  gleich(z.besitz.weidegrund, "gegner", "nach 30 s genommen (ohne KI: direkt)");
  gleich(z.bebaut.weidegrund[1], null, "dein Holzfäller zerstört");
});

test("Alarm: kommt ein Gegner in dein Gebiet, laufen ALLE deine Einheiten dort hin (auch weit weg) und danach zurück auf ihren Posten", () => {
  const z = start(); z.siedler = 0;
  const g = gebietNachId(K, "espenwald");
  // zwei weit auseinanderliegende Felder im Espenwald suchen
  const felder = [];
  for (let i = 0; i < K.gebietVon.length; i++) if (K.gebietVon[i] === g.index && begehbar({ x: i % K.breite + 0.5, y: Math.floor(i / K.breite) + 0.5 })) felder.push({ x: i % K.breite + 0.5, y: Math.floor(i / K.breite) + 0.5 });
  let a = felder[0], b = felder[0], best = 0;
  for (const p of felder) for (const q of felder) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d > best) { best = d; a = p; b = q; } }
  wahr(best > 8, "Gebiet groß genug: " + best.toFixed(1));
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.typ !== "jarl");
  const k = einheitErzeugen(z, E, "krieger", a);
  const f = einheitErzeugen(z, E, "frostkriecher", b, { clan: "wild" });   // schwächer als ein Krieger – er soll siegen und heimkehren
  const ev = [];
  for (let t = 0; t < 30 && f.lp > 0; t += 0.1) ev.push(...armeeTakt(K, z, D, E, T, 0.1));
  wahr(ev.some((e) => e.art === "treffer" && e.vonId === k.id), "der Krieger kam " + best.toFixed(0) + " Felder weit und griff an");
  wahr(k.posten && Math.hypot(k.posten.x - a.x, k.posten.y - a.y) < 0.6, "Posten gemerkt");
  if (f.lp > 0) f.lp = 0;
  for (let t = 0; t < 40 && k.posten; t += 0.1) armeeTakt(K, z, D, E, T, 0.1);
  wahr(!k.posten && Math.hypot(k.x - a.x, k.y - a.y) < 1, "zurück auf dem Posten: " + Math.hypot(k.x - a.x, k.y - a.y).toFixed(1));
});

test("Aufgebot auch gegen Rabenkrieger (jeder Gegner in deinem Land), nicht aber gegen Wächter in ihrem Lager", () => {
  const z = start(); z.armee.einheiten = z.armee.einheiten.filter((u) => u.typ !== "jarl");
  const p = gebietNachId(K, "espenwald").bauplaetze[0];
  einheitErzeugen(z, E, "gegner_krieger", { x: p.x + 3.5, y: p.y + 0.5 }, { clan: "raben" });
  gleich(armeeTakt(K, z, D, E, T, 0.2).find((e) => e.art === "aufgebot")?.anzahl, z.siedler);
  const z2 = start();
  gleich(armeeTakt(K, z2, D, E, T, 2).filter((e) => e.art === "aufgebot").length, 0, "Wächter in ihren Lagern lösen nichts aus");
});

test("Grenzfrieden: ohne Befehl greift niemand über die Grenze an (Krieger an der Halle, Wächter am Lager) – Notwehr schon", () => {
  const z = start(); z.siedler = 0;
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.typ !== "jarl" && u.heim !== "grauer_bruch");
  const gE = gebietNachId(K, "espenwald").index, gB = gebietNachId(K, "grauer_bruch").index;
  // ein Feld im Espenwald und eines im Grauen Bruch, ~2,5 Felder auseinander (in Sichtweite, nicht in Reichweite)
  let paar = null;
  for (let i = 0; i < K.gebietVon.length && !paar; i++) {
    if (K.gebietVon[i] !== gE) continue;
    const a = { x: i % K.breite + 0.5, y: Math.floor(i / K.breite) + 0.5 };
    if (!begehbar(a)) continue;
    for (const [dx, dy] of [[2, 1], [1, 2], [-2, 1], [2, -1], [-1, 2], [1, -2], [-2, -1], [-1, -2]]) {
      const b = { x: a.x + dx, y: a.y + dy }, j = Math.floor(b.y) * K.breite + Math.floor(b.x);
      if (K.gebietVon[j] === gB && begehbar(b)) { paar = [a, b]; break; }
    }
  }
  wahr(paar, "Grenzstelle gefunden");
  const k = einheitErzeugen(z, E, "krieger", paar[0]);
  const w = einheitErzeugen(z, E, "frostkriecher", paar[1], { heim: "grauer_bruch", wache: { ...paar[1] }, clan: "wild", rolle: "garnison" });
  const ev = [];
  for (let t = 0; t < 8; t += 0.1) ev.push(...armeeTakt(K, z, D, E, T, 0.1));
  gleich(ev.filter((e) => e.art === "treffer").length, 0, "kein Kampf über die Grenze");
  // Betritt der Krieger das Lager-Gebiet, wird gekämpft
  befehl(K, z, E, T, [k.id], { art: "gehen", x: paar[1].x, y: paar[1].y });
  const ev2 = [];
  for (let t = 0; t < 8; t += 0.1) ev2.push(...armeeTakt(K, z, D, E, T, 0.1));
  wahr(ev2.some((e) => e.art === "treffer" && e.vonId === w.id), "Wächter verteidigt sein Lager");
});

test("Grenzfrieden auch Schulter an Schulter: Wächter und dein Krieger direkt an der Grenze nebeneinander – kein Kampf", () => {
  const z = start(); z.siedler = 0;
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.typ !== "jarl" && u.heim !== "grauer_bruch");
  const gE = gebietNachId(K, "espenwald").index, gB = gebietNachId(K, "grauer_bruch").index;
  let paar = null;
  for (let i = 0; i < K.gebietVon.length && !paar; i++) {
    if (K.gebietVon[i] !== gE) continue;
    const a = { x: i % K.breite + 0.5, y: Math.floor(i / K.breite) + 0.5 };
    if (!begehbar(a)) continue;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const b = { x: a.x + dx, y: a.y + dy }, j = Math.floor(b.y) * K.breite + Math.floor(b.x);
      if (K.gebietVon[j] === gB && begehbar(b)) { paar = [a, b]; break; }
    }
  }
  wahr(paar, "Grenze gefunden");
  einheitErzeugen(z, E, "krieger", paar[0]);
  einheitErzeugen(z, E, "frostkriecher", paar[1], { heim: "grauer_bruch", wache: { ...paar[1] }, clan: "wild", rolle: "garnison" });
  const ev = [];
  for (let t = 0; t < 20; t += 0.1) ev.push(...armeeTakt(K, z, D, E, T, 0.1));
  gleich(ev.filter((e) => e.art === "treffer").length, 0, "nebeneinander an der Grenze, aber kein Kampf");
});

test("Ausgeglichen: Rabenkrieger wie dein Axtkrieger, Hrafnkel wie dein Jarl; alte Spielstände werden auf die neuen LP gekappt", () => {
  const e = (t) => E.einheiten[t];
  gleich([e("gegner_krieger").lp, e("gegner_krieger").angriff, e("gegner_krieger").ruestung], [e("krieger").lp, e("krieger").angriff, e("krieger").ruestung]);
  gleich([e("gegner_jarl").lp, e("gegner_jarl").angriff, e("gegner_jarl").ruestung], [e("jarl").lp, e("jarl").angriff, e("jarl").ruestung]);
  const z = start();
  const alt = JSON.parse(JSON.stringify(z));
  for (const u of alt.armee.einheiten) if (u.typ === "gegner_krieger") u.lp = 95;
  armeeAnlegen(K, alt, E, T);
  wahr(alt.armee.einheiten.filter((u) => u.typ === "gegner_krieger").every((u) => u.lp === e("gegner_krieger").lp), "gekappt");
});

test("Angriff aufs Gebiet: jeder Gegner im Gebiet ist sofort Ziel (auch außer Sichtweite); der gegnerische Jarl kommt zuletzt dran", () => {
  const z = start();
  z.besitz.weidegrund = "spieler";   // Rabenfels grenzt an
  const j = jarl(z);
  for (let i = 0; i < 9; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  z.armee.ausruestung = 2;
  // Besatzung weg bis auf Jarl Hrafnkel; er steht am NAHEN Rand, ein Rabenkrieger ohne Posten am FERNEN Rand
  const rf = K.gebiete.find((g) => g.id === "rabenfels"), wg = mitte("weidegrund");
  for (const u of z.armee.einheiten) if (u.heim === "rabenfels" && u.typ !== "gegner_jarl") u.lp = 0;
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.lp > 0);
  const kacheln = [];
  for (let y = 0; y < K.hoehe; y++) for (let x = 0; x < K.breite; x++) if (K.gebietVon[y * K.breite + x] === rf.index && begehbar({ x: x + 0.5, y: y + 0.5 })) kacheln.push({ x: x + 0.5, y: y + 0.5, d: Math.hypot(x + 0.5 - wg.x, y + 0.5 - wg.y) });
  kacheln.sort((a, b) => a.d - b.d);
  const hj = z.armee.einheiten.find((u) => u.typ === "gegner_jarl");
  Object.assign(hj, { x: kacheln[0].x, y: kacheln[0].y }); hj.wache = { x: hj.x, y: hj.y };
  const fern = kacheln[kacheln.length - 1];
  const streuner = einheitErzeugen(z, E, "gegner_krieger", { x: fern.x, y: fern.y }, { clan: "raben", rolle: "heer" });
  wahr(Math.hypot(fern.x - kacheln[0].x, fern.y - kacheln[0].y) > 5, "Streuner weit weg vom Jarl");
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gebiet", gid: "rabenfels" });
  const lp0 = hj.lp;
  let streunerGetroffen = null, jarlGetroffen = null;
  for (let t = 0; t < 180 && (streunerGetroffen == null || jarlGetroffen == null); t += 0.1) {
    for (const e of armeeTakt(K, z, D, E, T, 0.1)) {
      if (e.art === "treffer" && e.zielId === streuner.id && streunerGetroffen == null) streunerGetroffen = t;
      if (e.art === "treffer" && e.zielId === hj.id && jarlGetroffen == null && spielerEinheiten(z).some((u) => u.id === e.vonId)) jarlGetroffen = t;
    }
  }
  wahr(streunerGetroffen != null, "der Streuner am fernen Rand wird angegriffen");
  wahr(jarlGetroffen == null || jarlGetroffen > streunerGetroffen, "erst der Rabenkrieger (" + streunerGetroffen + " s), dann der Jarl (" + jarlGetroffen + " s)");
});

test("Kriegerhalle: Krieger zurückbilden – er geht zur Halle und ist danach wieder Siedler (kein Gefallener)", () => {
  const z = start();
  z.lager.holz = 200; z.lager.nahrung = 300; z.siedler = 6;
  const r0 = baue(K, z, D, "espenwald", 1, "kriegerhalle", T);
  wahr(r0.ok, "Halle gebaut: " + r0.grund);
  lauf(z, 120);
  const j = jarl(z);
  for (let i = 0; i < 2; i++) einheitErzeugen(z, E, "krieger", { x: j.x + 3, y: j.y + 1 });
  const vorher = { siedler: z.siedler, krieger: spielerEinheiten(z).filter((u) => u.typ === "krieger").length, bev: bevoelkerung(z) };
  wahr(kannZurueckbilden(z, E, "krieger").ok, "geht");
  gleich(kannZurueckbilden(z, E, "jarl").ok, false, "Jarl nicht");
  const r = zurueckbilden(K, z, E, T, "espenwald", 1, "krieger");
  wahr(r.ok, "zurückbilden: " + r.grund);
  const ev = lauf(z, 60);
  wahr(ev.some((e) => e.art === "zurueckgebildet" && e.typ === "krieger"), "Meldung „zurückgebildet“");
  wahr(!ev.some((e) => e.art === "tot"), "kein Gefallener");
  gleich(spielerEinheiten(z).filter((u) => u.typ === "krieger").length, vorher.krieger - 1, "ein Krieger weniger");
  gleich(z.siedler, vorher.siedler + 1, "ein Siedler mehr");
  gleich(bevoelkerung(z), vorher.bev, "Bevölkerung gleich");
  // ohne Krieger: nicht möglich
  zurueckbilden(K, z, E, T, "espenwald", 1, "krieger"); lauf(z, 60);
  gleich(kannZurueckbilden(z, E, "krieger").ok, false, "keiner mehr da");
});

test("Kriegerhalle: mehrere auf einmal zurückbilden (Anzahl per −/+), höchstens so viele, wie frei sind", () => {
  const z = start();
  z.lager.holz = 200; z.lager.nahrung = 300; z.siedler = 6;
  wahr(baue(K, z, D, "espenwald", 1, "kriegerhalle", T).ok, "Halle gebaut");
  lauf(z, 120);
  const j = jarl(z);
  for (let i = 0; i < 4; i++) einheitErzeugen(z, E, "krieger", { x: j.x + 3, y: j.y + 1 + i * 0.3 });
  const krieger = () => spielerEinheiten(z).filter((u) => u.typ === "krieger").length;
  const vorher = { siedler: z.siedler, krieger: krieger(), bev: bevoelkerung(z) };
  gleich(kannZurueckbilden(z, E, "krieger").frei.length, 4, "4 frei");
  const r = zurueckbilden(K, z, E, T, "espenwald", 1, "krieger", 3);
  wahr(r.ok, "zurückbilden: " + r.grund);
  gleich(r.n, 3, "drei geschickt");
  gleich(new Set(r.ids).size, 3, "drei verschiedene");
  gleich(kannZurueckbilden(z, E, "krieger").frei.length, 1, "einer bleibt frei");
  lauf(z, 60);
  gleich(krieger(), vorher.krieger - 3, "drei Krieger weniger");
  gleich(z.siedler, vorher.siedler + 3, "drei Siedler mehr");
  gleich(bevoelkerung(z), vorher.bev, "Bevölkerung gleich");
  // mehr gewählt als da: nur der eine verbliebene geht
  const r2 = zurueckbilden(K, z, E, T, "espenwald", 1, "krieger", 5);
  gleich(r2.n, 1, "nur so viele, wie frei sind");
});

test("Truppenleiste: Jarl zuerst, dann Axtkrieger, dann Bogenschützen (feste Reihenfolge); LP-Anteil, getroffen, im Kampf; gefallener Jarl grau mit Rückkehr", () => {
  const z = start(), j = jarl(z);
  const b = einheitErzeugen(z, E, "bogenschuetze", { x: j.x + 1, y: j.y });
  const k2 = einheitErzeugen(z, E, "krieger", { x: j.x + 2, y: j.y });
  const k1 = einheitErzeugen(z, E, "krieger", { x: j.x + 3, y: j.y });
  let l = truppenUebersicht(z, E);
  gleich(l.map((e) => e.typ), ["jarl", "krieger", "krieger", "bogenschuetze"]);
  wahr(l[1].id < l[2].id, "gleiche Art nach Nummer");
  // LP-Anteil, getroffen (letzte 1 s), im Kampf (letzte 3 s)
  k1.lp = E.einheiten.krieger.lp / 2; k1.getroffen = z.armee.zeit; k1.imKampf = z.armee.zeit;
  b.imKampf = z.armee.zeit - 2;
  l = truppenUebersicht(z, E);
  const e1 = l.find((e) => e.id === k1.id), eb = l.find((e) => e.id === b.id), e2 = l.find((e) => e.id === k2.id);
  gleich(e1.anteil, 0.5); wahr(e1.getroffen && e1.kampf, "k1 wird angegriffen");
  wahr(!eb.getroffen && eb.kampf, "Bogenschütze kämpft, nicht getroffen");
  wahr(!e2.getroffen && !e2.kampf, "k2 ruhig");
  gleich(l.map((e) => e.id), truppenUebersicht(z, E).map((e) => e.id), "Reihenfolge springt nicht");
  // Jarl gefallen → grau vorne mit Rückkehr
  z.armee.einheiten = z.armee.einheiten.filter((u) => u !== j); z.armee.jarlRueckkehr = 23.4;
  l = truppenUebersicht(z, E);
  gleich(l[0].typ, "jarl"); wahr(l[0].tot, "tot"); gleich(l[0].rueckkehr, 24);
  gleich(l.length, 4);
});

test("Gegner verteilen sich: 3 Frostkriecher greifen 3 verschiedene deiner Krieger an, nicht alle denselben", () => {
  const z = start(), j = jarl(z);
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.seite === "spieler");   // nur diese Szene
  const ort = mitte("espenwald");
  const k = [0, 1, 2].map((i) => einheitErzeugen(z, E, "krieger", { x: ort.x + 1 + i * 0.6, y: ort.y + 0.4 * i }));
  for (const u of k) u.lp = 500;   // halten durch, damit die Zielwahl lange genug sichtbar ist
  j.x = ort.x - 8; j.y = ort.y - 8;
  const f = [0, 1, 2].map((i) => einheitErzeugen(z, E, "frostkriecher", { x: ort.x - 0.2, y: ort.y + 0.1 * i }, { ziel: { art: "gebiet", gid: "espenwald" } }));
  const ids = new Set(f.map((u) => u.id)), ziele = new Map();
  for (let t = 0; t < 4; t += 0.1) {
    for (const e of armeeTakt(K, z, D, E, T, 0.1)) if (e.art === "treffer" && ids.has(e.vonId)) ziele.set(e.vonId, e.zielId);
  }
  gleich(ziele.size, 3, "alle 3 Frostkriecher haben zugeschlagen");
  gleich(new Set(ziele.values()).size, 3, "3 verschiedene Ziele (nicht alle auf einen): " + [...ziele.values()]);
});

test("Truppenleiste: Ausrüstung je Soldat (Bronze/Eisen aus der Schmiede, je Truppenart)", () => {
  const z = start();
  einheitErzeugen(z, E, "krieger", { x: jarl(z).x + 1, y: jarl(z).y }); einheitErzeugen(z, E, "bogenschuetze", { x: jarl(z).x + 2, y: jarl(z).y });
  gleich(truppenUebersicht(z, E).map((e) => e.ausruestung), [0, 0, 0], "ohne Schmiede keine Ausrüstung");
  z.armee.ausruestung = { jarl: 2, krieger: 1 };   // Jarl Eisen, Axtkrieger Bronze, Bogenschützen nichts
  gleich(truppenUebersicht(z, E).map((e) => e.typ + ":" + e.ausruestung), ["jarl:2", "krieger:1", "bogenschuetze:0"]);
});

// Meldung 16.12.2026 (M6): „wenn ich Kupferkuppe angreife, kommt ein Gegner von Grauklippe über Nebelwald und Hafenmarkt“ –
// die Kupferkuppe ist durch Fels geteilt, der Verteidiger lief außen herum durch fremdes Land (auch deins)
test("Verteidigen auf allen Karten: Wächter verlassen ihr Gebiet auch im Kampf nicht (auch bei geteilten Gebieten)", () => {
  for (const kid of ["espenhain_tal", "nebelfjord", "eiskueste"]) {
    const Mk = lies("../src/daten/karten/" + kid + ".json"), Kk = erzeugeKarte(Mk, T);
    const gv = (u) => { const gi = Kk.gebietVon[Math.floor(u.y) * Kk.breite + Math.floor(u.x)]; return gi >= 0 ? Kk.gebiete[gi].id : null; };
    const z0 = neueWirtschaft(Kk, Mk, D); armeeAnlegen(Kk, z0, E, T);
    const heime = [...new Set(z0.armee.einheiten.filter((u) => u.wache).map((u) => u.heim))];
    const draussen = new Set();
    for (const heim of heime) {
      const z = neueWirtschaft(Kk, Mk, D); armeeAnlegen(Kk, z, E, T);
      const w = z.armee.einheiten.filter((u) => u.heim === heim && u.wache);
      // Angreifer direkt neben dem ersten Wächter – das ganze Lager wehrt sich
      for (let i = 0; i < 3; i++) einheitErzeugen(z, E, "krieger", { x: w[0].x + 0.4 * i, y: w[0].y + 0.3 }, { seite: "spieler" });
      for (let t = 0; t < 300; t++) {
        armeeTakt(Kk, z, D, E, T, 0.1);
        for (const u of w) if (u.lp > 0 && gv(u) !== heim) draussen.add(u.typ + "/" + heim + "→" + gv(u));
      }
    }
    gleich([...draussen], [], kid);
  }
});
