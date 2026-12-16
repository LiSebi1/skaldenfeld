// Heerfahrt 2: Handelsposten (Waren ↔ Silber) und Söldner (für Silber, ohne Siedler, begrenzt je Mission)
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, BODEN } from "../src/logik/gebietskarte.js";
import { kiAnlegen } from "../src/logik/ki.js";
import { laden, speichern, kannBauen, neueWirtschaft, kannHandeln, handeln, soeldnerStand, freieSiedler, bevoelkerung, lagerKapazitaet, maxStufe } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, kannAnheuern, anheuern, kannZurueckbilden, lebend } from "../src/logik/armee.js";
import { alleMissionen, freigeschaltetFuer } from "../src/logik/mission.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const KA = lies("../src/daten/kampagne.json");
const K = erzeugeKarte(M, T);

function posten(stufe, arbeiter = 1, lager = {}, mission = M) {
  const z = neueWirtschaft(K, mission, D);
  z.siedler = 6; Object.assign(z.lager, { holz: 50, stein: 20, nahrung: 50, silber: 40 }, lager);
  z.bebaut.espenwald[1] = { typ: "handelsposten", stufe, arbeiter, bezahlt: {}, bau: null };
  armeeAnlegen(K, z, E, T);
  return z;
}
const H = (z, ware, art) => handeln(z, D, "espenwald", 1, ware, art, T);
const soeldner = (z) => lebend(z).filter((u) => u.soeldner);

console.log("Handelsposten & Söldner (Heerfahrt 2):");

test("Handel: 10 Holz → 3 Silber, 8 Silber → 10 Stein; sofort, aus dem Lager", () => {
  const z = posten(1);
  wahr(H(z, "holz", "verkauf").ok);
  gleich([z.lager.holz, z.lager.silber], [40, 43]);
  wahr(H(z, "stein", "kauf").ok);
  gleich([z.lager.stein, z.lager.silber], [30, 35]);
});

test("Handel: Bronze erst ab Stufe 2, ohne Händler nichts, zu wenig Ware → Grund, volles Lager → kein Kauf", () => {
  const z = posten(1, 1, { bronze: 10 });
  wahr(kannHandeln(z, D, "espenwald", 1, "bronze", "verkauf", T).gesperrt, "Stufe 1 handelt keine Bronze");
  wahr(H(posten(2, 1, { bronze: 10 }), "bronze", "verkauf").ok, "Stufe 2: 5 Bronze → 10 Silber");
  const ohne = posten(1, 0);
  const p = kannHandeln(ohne, D, "espenwald", 1, "holz", "verkauf", T);
  wahr(!p.ok && p.haendler, "ohne Händler: " + p.grund);
  const arm = posten(1, 1, { holz: 4 });
  wahr(/Zu wenig Holz \(es fehlen 6\)/.test(kannHandeln(arm, D, "espenwald", 1, "holz", "verkauf", T).grund), "zu wenig Holz");
  const voll = posten(1, 1, { holz: lagerKapazitaet(posten(1), D) - 5 });
  wahr(kannHandeln(voll, D, "espenwald", 1, "holz", "kauf", T).voll, "kein Platz für 10 Holz");
  const eis = posten(1); eis.bebaut.espenwald[1].eingefroren = true;
  wahr(!kannHandeln(eis, D, "espenwald", 1, "holz", "verkauf", T).ok, "eingefroren: kein Handel");
});

test("Eine Mission kann eigene Preise setzen (mission.handel)", () => {
  const z = posten(1, 1, {}, { ...M, handel: { holz: { verkauf: 5 } } });
  wahr(H(z, "holz", "verkauf").ok);
  gleich(z.lager.silber, 45, "10 Holz → 5 Silber statt 3");
});

test("Söldner: ab Stufe 2, 30 Silber, sofort vor dem Posten – ohne Siedler, ohne Wohnplatz, essen nicht mit", () => {
  const st1 = posten(1, 1, { silber: 100 });
  const p1 = kannAnheuern(st1, D, E, "espenwald", 1, "krieger", T);
  wahr(p1.gesperrt && /Stufe 2/.test(p1.grund), p1.grund);
  const z = posten(2, 1, { silber: 100 });
  const frei0 = freieSiedler(z), bev0 = bevoelkerung(z), siedler0 = z.siedler;
  const r = anheuern(K, z, D, E, T, "espenwald", 1, "krieger", T);
  wahr(r.ok, JSON.stringify(r));
  gleich(z.lager.silber, 70);
  gleich(soeldner(z).length, 1);
  gleich([z.siedler, freieSiedler(z), bevoelkerung(z)], [siedler0, frei0, bev0], "Siedler und Bevölkerung unverändert");
  wahr(kannAnheuern(z, D, E, "espenwald", 1, "bogenschuetze", T).gesperrt, "Bogenschützen erst ab Stufe 3");
  const zz = posten(2, 1, { silber: 10 });
  wahr(/Zu wenig Silber \(es fehlen 20\)/.test(kannAnheuern(zz, D, E, "espenwald", 1, "krieger", T).grund), "zu wenig Silber");
});

test("Söldner: höchstens 4 gleichzeitig im Dienst – fällt einer, gibt es für Silber einen neuen (Mission kann die Zahl ändern); nie Siedler", () => {
  const z = posten(3, 1, { silber: 500 });
  for (let i = 0; i < 4; i++) wahr(anheuern(K, z, D, E, T, "espenwald", 1, i % 2 ? "bogenschuetze" : "krieger", T).ok, "Söldner " + (i + 1));
  const p = kannAnheuern(z, D, E, "espenwald", 1, "krieger", T);
  wahr(!p.ok && p.grenze, "der fünfte nicht: " + p.grund);
  gleich(soeldnerStand(z, D), { n: 4, max: 4, frei: 0, gesamt: 4 });
  // einer fällt → wieder Platz für einen (kostet erneut Silber)
  soeldner(z)[0].lp = 0;
  gleich(soeldnerStand(z, D).frei, 1, "nach einem Gefallenen: 1 frei");
  const silber = z.lager.silber;
  wahr(anheuern(K, z, D, E, T, "espenwald", 1, "krieger", T).ok, "Ersatz angeheuert");
  gleich(z.lager.silber, silber - 30, "der Ersatz kostet wieder 30 Silber");
  gleich(soeldnerStand(z, D), { n: 4, max: 4, frei: 0, gesamt: 5 });
  wahr(!kannAnheuern(z, D, E, "espenwald", 1, "krieger", T).ok, "wieder voll");
  const zwei = posten(2, 1, { silber: 500 }, { ...M, soeldner_max: 2 });
  wahr(anheuern(K, zwei, D, E, T, "espenwald", 1, "krieger", T).ok && anheuern(K, zwei, D, E, T, "espenwald", 1, "krieger", T).ok);
  wahr(kannAnheuern(zwei, D, E, "espenwald", 1, "krieger", T).grenze, "Mission erlaubt nur 2");
  const zr = posten(2, 1, { silber: 100 });
  anheuern(K, zr, D, E, T, "espenwald", 1, "krieger", T);
  wahr(!kannZurueckbilden(zr, E, "krieger").ok, "ein Söldner kann nicht zurück zu den Bürgern");
});

test("Heerfahrt 1 bleibt wie sie war; das freie Spiel schaltet den Handelsposten frei", () => {
  for (const m of alleMissionen(KA).filter((m) => m.heerfahrt === "espenhain")) wahr(!(freigeschaltetFuer(KA, m.id).handelsposten > 0), m.id);
  gleich(maxStufe(neueWirtschaft(K, M, D), D, "handelsposten"), 3);
});

// Wunsch 16.12.2026: Hafen-Gebiete (Hafenmarkt M6, Silberhafen M9) bekommen einen echten Bonus – bessere Preise
console.log("Hafen-Bonus:");
test("Hafen: Handelsposten im Hafen verkauft 50 % teurer und kauft 25 % billiger (gerundet), anderswo normal", () => {
  const MN = lies("../src/daten/karten/nebelfjord.json"), KN = erzeugeKarte(MN, T);
  const z = neueWirtschaft(KN, MN, D);
  z.siedler = 6; Object.assign(z.lager, { holz: 50, stein: 20, silber: 40 });
  // Bonus nur auf dem Kai (Wunsch 16.12.2026); derselbe Posten auf einem anderen Platz bekommt Grundpreise
  const nr = KN.gebiete[KN.index.get("hafenmarkt")].bauplaetze.findIndex((p) => p.kai);
  wahr(nr >= 0, "Hafenmarkt hat einen Kai");
  z.besitz.hafenmarkt = "spieler";
  z.bebaut.hafenmarkt[0] = { typ: "handelsposten", stufe: 1, arbeiter: 1, bezahlt: {}, bau: null };
  gleich(kannHandeln(z, D, "hafenmarkt", 0, "holz", "verkauf", T, KN).erhalt.silber, 3, "Platz 1 (kein Kai): kein Bonus");
  z.bebaut.hafenmarkt[0] = null;
  z.bebaut.hafenmarkt[nr] = { typ: "handelsposten", stufe: 1, arbeiter: 1, bezahlt: {}, bau: null };
  const v = kannHandeln(z, D, "hafenmarkt", nr, "holz", "verkauf", T, KN), k = kannHandeln(z, D, "hafenmarkt", nr, "stein", "kauf", T, KN);
  gleich([v.erhalt.silber, k.kosten.silber], [5, 6], "Hafen: 3 → 5 Silber (4,5 gerundet), 8 → 6 Silber");
  wahr(handeln(z, D, "hafenmarkt", nr, "holz", "verkauf", T, KN).ok);
  gleich([z.lager.holz, z.lager.silber], [40, 45]);
  // ohne Karte (alte Aufrufe) bzw. in einem Gebiet ohne Hafen: Grundpreise
  gleich(kannHandeln(z, D, "hafenmarkt", nr, "holz", "verkauf", T).erhalt.silber, 3);
  const z2 = posten(1);
  gleich(kannHandeln(z2, D, "espenwald", 1, "holz", "verkauf", T, K).erhalt.silber, 3, "Espenwald ist kein Hafen");
  // beide Häfen haben den Bonus, der Text nennt ihn
  for (const [datei, gid] of [["nebelfjord", "hafenmarkt"], ["eiskueste", "silberhafen"]]) {
    const g = lies("../src/daten/karten/" + datei + ".json").gebiete.find((x) => x.id === gid);
    gleich(g.bonus.handel, { verkauf: 1.5, kauf: 0.75 }, gid);
    wahr(/50 %/.test(g.bonus.text) && /25 %/.test(g.bonus.text), gid + ": Text nennt den Bonus");
  }
});

test("Kai: jeder Hafen hat genau einen Kai am offenen Wasser, nur für den Handelsposten; alte Spielstände bekommen den Platz dazu", () => {
  for (const [datei, gid] of [["nebelfjord", "hafenmarkt"], ["eiskueste", "silberhafen"]]) {
    const Mk = lies("../src/daten/karten/" + datei + ".json"), Kk = erzeugeKarte(Mk, T), g = Kk.gebiete[Kk.index.get(gid)];
    const kais = g.bauplaetze.filter((p) => p.kai);
    gleich(kais.length, 1, gid + ": ein Kai");
    const k = kais[0], W = Kk.breite, wasser = (x, y) => Kk.boden[y * W + x] === BODEN.indexOf("wasser");
    wahr([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => wasser(k.x + dx, k.y + dy)), gid + ": Kai liegt am Wasser");
    gleich(Kk.gebiete.filter((x) => !x.bonus?.hafen).flatMap((x) => x.bauplaetze.filter((p) => p.kai)).length, 0, datei + ": Kais nur in Häfen");
    const z = neueWirtschaft(Kk, Mk, D); z.besitz[gid] = "spieler"; Object.assign(z.lager, { holz: 500, stein: 500, nahrung: 500 }); z.siedler = 10;
    const kb = (typ) => kannBauen(Kk, z, D, gid, k.nr, typ, T);
    wahr(kb("haus").kai && kb("haus").ort, "kein Wohnhaus auf dem Kai");
    wahr(!kb("handelsposten").kai, "Handelsposten darf auf den Kai: " + kb("handelsposten").grund);
    // alter Spielstand (vor v0.7.80): nur 3 Plätze → beim Laden kommt der Kai dazu
    z.bebaut[gid].length = g.bauplaetze.length - 1;
    armeeAnlegen(Kk, z, E, T); kiAnlegen(Kk, z, D, E, T, Mk); kiAnlegen(Kk, z, D, E, T, Mk);
    gleich(z.bebaut[gid].length, g.bauplaetze.length, gid + ": Platz ergänzt");
  }
});

// Meldung 16.12.2026: Am iPad begann M6 neu (Intro), weil laden() einen Spielstand mit 3 statt 4 Hafen-Plätzen verwarf
test("Laden: ein Spielstand von vor dem Kai (3 Plätze im Hafen) wird geladen und ergänzt, nicht verworfen", () => {
  const MN = lies("../src/daten/karten/nebelfjord.json"), KN = erzeugeKarte(MN, T);
  const z = neueWirtschaft(KN, MN, D); armeeAnlegen(KN, z, E, T); kiAnlegen(KN, z, D, E, T, MN);
  z.lager.holz = 77; z.besitz.hafenmarkt = "spieler";
  z.bebaut.hafenmarkt[0] = { typ: "haus", stufe: 1, arbeiter: 0, bezahlt: {}, bau: null };
  z.bebaut.hafenmarkt.length = 3; z.ki.bebaut.hafenmarkt.length = 3;   // so sah der Stand bis v0.7.79 aus
  const g = laden(speichern(z), KN);
  wahr(g !== null, "Spielstand geladen");
  gleich([g.bebaut.hafenmarkt.length, g.ki.bebaut.hafenmarkt.length], [4, 4], "Kai-Platz ergänzt");
  gleich([g.lager.holz, g.bebaut.hafenmarkt[0].typ, g.besitz.hafenmarkt], [77, "haus", "spieler"], "Fortschritt bleibt");
  // zu viele Plätze oder fremde Karte bleiben ungültig
  const zuviel = JSON.parse(speichern(z)); zuviel.bebaut.hafenmarkt = [null, null, null, null, null];
  gleich(laden(JSON.stringify(zuviel), KN), null, "mehr Plätze als die Karte: ungültig");
});
