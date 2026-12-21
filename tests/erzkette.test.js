// Erz-Kette (Etappe 5): Mine → Schmelze → Schmiede → Ausrüstung der Armee
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import {
  neueWirtschaft, takt, schmelzeStatus, kannSchmieden, schmieden, ausruestungsStufe, abreissen,
  bilanzProMinute, bauOptionen, speichern, laden, gebaeudeInfo, lagerKapazitaet, setzeErze, setzeArbeiter, erzVerteilung, verschiebeErz, erzeAutomatisch, schmelzVerteilung, verschiebeWare, warenAutomatisch,
  leistenReihen, wartezeit, leistenRohstoffe, anteilText, wechselText, aktiveZutaten,
} from "../src/logik/wirtschaft.js";
import * as MIS from "../src/logik/mission.js";
import { armeeAnlegen, armeeTakt, wirksameWerte, einheitErzeugen, ausbilden } from "../src/logik/armee.js";
import { neueBewohner, bewohnerTakt } from "../src/logik/bewohner.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const K = erzeugeKarte(M, T);

// Startstand mit fertigem Gebäude auf Bauplatz espenwald/1 (ohne Bauzeit), Lager wie angegeben
function mit(typ, stufe, arbeiter, lager = {}) {
  const z = neueWirtschaft(K, M, D);
  z.siedler = 6; z.lager.nahrung = 500;
  Object.assign(z.lager, lager);
  z.bebaut.espenwald[1] = { typ, stufe, arbeiter, bezahlt: {}, bau: null };
  return z;
}
const g1 = (z) => z.bebaut.espenwald[1];

console.log("Erz-Kette (Mine → Schmelze → Schmiede → Ausrüstung):");

test("Daten: Schmelze/Schmiede je 3 Stufen (Bronze, Eisen, Stahl), Köhlerei, Espenhain (freies Spiel) schaltet die Kette frei", () => {
  gleich(D.gebaeude.schmelze.stufen.map((s) => s.stellt_her), [["bronze"], ["bronze", "eisen"], ["bronze", "eisen", "stahl"]]);
  gleich(D.gebaeude.schmelze.rezepte, { bronze: { kupfererz: 1, zinnerz: 1 }, eisen: { eisenerz: 1 }, stahl: { eisen: 1, kohle: 1 } });
  gleich(D.gebaeude.schmiede.stufen.map((s) => s.schmiedet), [[1], [1, 2], [1, 2, 3]]);
  gleich({ ...D.gebaeude.schmiede.auftraege["3"], name_en: undefined }, { name: "Stahl-Ausrüstung", name_en: undefined, kosten: { stahl: 20, holz: 30 }, dauer: 80 });   // name_en = Englisch (19.12.2026)
  gleich(D.gebaeude.koehlerei.rezepte, { kohle: { holz: 2 } });
  wahr(T.ressourcen.kohle && T.ressourcen.stahl, "Namen/Icons für Kohle und Stahl");
  gleich(E.ausruestung.stufen["3"].angriff, 6); gleich(E.ausruestung.stufen["3"].ruestung, 3);
  gleich({ ...D.gebaeude.schmiede.auftraege["1"], name_en: undefined }, { name: "Bronze-Ausrüstung", name_en: undefined, kosten: { bronze: 20, holz: 30 }, dauer: 40 });
  gleich({ ...D.gebaeude.schmiede.auftraege["2"], name_en: undefined }, { name: "Eisen-Ausrüstung", name_en: undefined, kosten: { eisen: 20, holz: 30 }, dauer: 60 });
  wahr(T.ressourcen.bronze && T.ressourcen.eisen, "Namen/Icons für Bronze und Eisen");
  wahr(!D.regeln.ohne_lagergrenze.includes("bronze") && !D.regeln.ohne_lagergrenze.includes("eisen"), "Lagergrenze wie Holz/Stein");
  gleich([M.freigeschaltet.mine, M.freigeschaltet.schmelze, M.freigeschaltet.schmiede, M.freigeschaltet.koehlerei], [2, 3, 3, 2]);
  gleich(E.ausruestung.stufen["1"].angriff, 2); gleich(E.ausruestung.stufen["1"].ruestung, 1);
  gleich(E.ausruestung.stufen["2"].angriff, 4); gleich(E.ausruestung.stufen["2"].ruestung, 2);
});

test("Schmelze St. 1: 1 Kupfererz + 1 Zinnerz → 1 Bronze, aus dem Lager, 1,5 je Arbeiter/min", () => {
  const z = mit("schmelze", 1, 2, { kupfererz: 3, zinnerz: 2 });
  const vorrat = JSON.stringify(z.vorrat);
  takt(K, z, D, 1);
  gleich([z.lager.kupfererz, z.lager.zinnerz], [2, 1], "Zutaten kommen beim Start aus dem Lager");
  gleich(g1(z).schmelz.ware, "bronze");
  takt(K, z, D, 18);
  gleich(z.lager.bronze || 0, 0, "nach 19 s noch nicht fertig (2 Arbeiter × 1,5/min = 1 Stück je 20 s)");
  takt(K, z, D, 1);
  gleich(z.lager.bronze, 1, "nach 20 s: 1 Bronze");
  gleich([z.lager.kupfererz, z.lager.zinnerz], [1, 0], "das nächste Stück ist schon im Ofen");
  takt(K, z, D, 20);
  gleich(z.lager.bronze, 2);
  gleich(JSON.stringify(z.vorrat), vorrat, "der Gebietsvorrat bleibt unberührt");
});

test("Schmelze ruht ohne Zutaten (Status „zutaten“), ohne Arbeiter und bei vollem Lager", () => {
  const z = mit("schmelze", 1, 2, { kupfererz: 5, zinnerz: 0 });
  gleich(schmelzeStatus(z, D, g1(z)), { art: "zutaten", fehlt: ["zinnerz"] });
  takt(K, z, D, 60);
  gleich([z.lager.kupfererz, z.lager.bronze || 0], [5, 0], "ohne Zinn passiert nichts");
  const leer = mit("schmelze", 1, 0, { kupfererz: 5, zinnerz: 5 });
  takt(K, leer, D, 60);
  gleich([leer.lager.kupfererz, leer.lager.bronze || 0], [5, 0], "ohne Arbeiter passiert nichts");
  const voll = mit("schmelze", 1, 2, { kupfererz: 5, zinnerz: 5 });
  voll.lager.bronze = lagerKapazitaet(voll, D);
  gleich(schmelzeStatus(voll, D, g1(voll)).art, "voll");
  takt(K, voll, D, 60);
  gleich([voll.lager.kupfererz, voll.lager.zinnerz, voll.lager.bronze], [5, 5, 100], "volles Lager: kein Erz verbraucht");
  // Stück im Ofen, dann wird das Lager voll: es bleibt drin, bis wieder Platz ist
  const ofen = mit("schmelze", 1, 2, { kupfererz: 5, zinnerz: 5 });
  takt(K, ofen, D, 5); ofen.lager.bronze = 100; takt(K, ofen, D, 60);
  gleich([ofen.lager.bronze, ofen.lager.kupfererz], [100, 4], "ruht mit Stück im Ofen");
  ofen.lager.bronze = 50; takt(K, ofen, D, 20);
  gleich(ofen.lager.bronze, 51, "geht weiter, sobald Platz ist");
});

test("Bewohner zeigen „zutaten“ an der Schmelze und ruhen dort", () => {
  const z = mit("schmelze", 1, 2, { kupfererz: 5 });
  const W = neueBewohner(K, T, K.saat);
  bewohnerTakt(W, K, z, D, 1);
  gleich(W.status.get("espenwald/1")?.art, "zutaten");
  z.lager.zinnerz = 5; bewohnerTakt(W, K, z, D, 2);
  gleich(W.status.get("espenwald/1"), undefined, "mit Zutaten keine Statusblase");
});

test("Schmelze St. 2: je Ware ein Ofen – Standard 2 Arbeiter Bronze + 1 Eisen, beide laufen gleichzeitig", () => {
  const z1 = mit("schmelze", 1, 2, { eisenerz: 5 });
  gleich(schmelzeStatus(z1, D, g1(z1)).art, "zutaten", "Stufe 1 kann kein Eisen");
  const z = mit("schmelze", 2, 3, { kupfererz: 5, zinnerz: 5, eisenerz: 5 });
  gleich(schmelzVerteilung(D, g1(z), 3).je, { bronze: 2, eisen: 1 }, "Standard 3 Arbeiter");
  // Bronze: 2 × 1,5 = 3/min → 20 s je Stück; Eisen: 1 × 1,5/min → 40 s je Stück
  takt(K, z, D, 20.5);
  gleich([z.lager.bronze || 0, z.lager.eisen || 0], [1, 0], "nach 20 s: 1 Bronze, Eisen noch im Ofen");
  takt(K, z, D, 20);
  gleich([z.lager.bronze, z.lager.eisen], [2, 1], "nach 40 s: 2 Bronze, 1 Eisen");
  const bil = bilanzProMinute(K, z, D);
  gleich([bil.bronze, bil.eisen, bil.kupfererz, bil.eisenerz], [3, 1.5, -3, -1.5], "Bilanz je Ofen");
  // fehlt Zinn: der Bronze-Ofen ruht, Eisen läuft mit seinem einen Arbeiter weiter – umstellen: alle aufs Eisen
  const nurEisen = mit("schmelze", 2, 3, { eisenerz: 6 });
  takt(K, nurEisen, D, 41);
  gleich(nurEisen.lager.eisen, 1, "1 Arbeiter Eisen: 1 Stück in 40 s");
  verschiebeWare(nurEisen, D, "espenwald", 1, "eisen", +1); verschiebeWare(nurEisen, D, "espenwald", 1, "eisen", +1);
  gleich(schmelzVerteilung(D, g1(nurEisen), 3).je, { eisen: 3 }, "alle drei aufs Eisen");
  takt(K, nurEisen, D, 40);
  wahr(nurEisen.lager.eisen >= 3, "mit 3 Arbeitern schneller: " + nurEisen.lager.eisen);
});

test("Schmelze St. 2: Standard je Arbeiterzahl (1 → Bronze, 2 → 1 + 1, 3 → 2 + 1), −/+ verschiebt, „Automatisch“ stellt zurück", () => {
  const z = mit("schmelze", 2, 3, { kupfererz: 5, zinnerz: 5, eisenerz: 5 }), g = g1(z);
  gleich(schmelzVerteilung(D, g, 1).je, { bronze: 1 }, "1 Arbeiter");
  gleich(schmelzVerteilung(D, g, 2).je, { bronze: 1, eisen: 1 }, "2 Arbeiter");
  gleich(schmelzVerteilung(D, g, 3).je, { bronze: 2, eisen: 1 }, "3 Arbeiter");
  verschiebeWare(z, D, "espenwald", 1, "bronze", -1);
  gleich(schmelzVerteilung(D, g, 3).je, { bronze: 1, eisen: 2 }, "− Bronze → aufs Eisen");
  verschiebeWare(z, D, "espenwald", 1, "bronze", -1);
  gleich(schmelzVerteilung(D, g, 3).je, { eisen: 3 }, "− Bronze → alle aufs Eisen");
  verschiebeWare(z, D, "espenwald", 1, "bronze", +1);
  gleich(schmelzVerteilung(D, g, 3).je, { bronze: 1, eisen: 2 }, "+ Bronze holt einen zurück");
  warenAutomatisch(z, "espenwald", 1);
  gleich(schmelzVerteilung(D, g, 3).je, { bronze: 2, eisen: 1 }, "automatisch");
  // alter Spielstand mit einem Ofen: das Stück geht nicht verloren
  const alt = mit("schmelze", 2, 3, {});
  g1(alt).schmelz = { ware: "eisen", fort: 0.9 };
  takt(K, alt, D, 30);
  gleich(alt.lager.eisen, 1, "Stück aus dem alten Ofen fertig");
});

test("Ressourcenleiste: Schmelze zeigt + Bronze und − Erz je Minute; Mine 2 Arbeiter versorgt Schmelze 2 Arbeiter genau (2 zu 2)", () => {
  const z = mit("schmelze", 1, 2, { kupfererz: 10, zinnerz: 10 });
  takt(K, z, D, 1);
  const b = bilanzProMinute(K, z, D);
  gleich([b.bronze, b.kupfererz, b.zinnerz], [3, -3, -3]);
  // mit Mine (2 Arbeiter × 3/min): Ertrag gleichmäßig auf Kupfer und Zinn, also je +3 − 3 = ±0 – 2 zu 2 geht genau auf
  z.besitz.kupferhang = "spieler";
  z.bebaut.kupferhang[0] = { typ: "mine", stufe: 1, arbeiter: 2, bezahlt: {}, bau: null, lage: 0 };
  for (let i = 0; i < 4; i++) {
    takt(K, z, D, 1);
    const m = bilanzProMinute(K, z, D);
    gleich([m.kupfererz, m.zinnerz, m.bronze], [0, 0, 3], "Sekunde " + i);
  }
  // automatisch bleibt es bei 1 + 1, auch wenn mehr Kupfer im Lager liegt (Wunsch 13.12.2026; vorher ging alles ins Zinn)
  z.lager.kupfererz = 40;
  const n = bilanzProMinute(K, z, D);
  gleich([n.kupfererz, n.zinnerz], [0, 0]);
  // 1 zu 1 geht ebenfalls auf: 1 Minen-Arbeiter (3 Erz/min, wechselnd) ↔ 1 Schmelz-Arbeiter (1,5 + 1,5)
  const e = mit("schmelze", 1, 1, { kupfererz: 10, zinnerz: 10 });
  e.besitz.kupferhang = "spieler";
  e.bebaut.kupferhang[0] = { typ: "mine", stufe: 1, arbeiter: 1, bezahlt: {}, bau: null, lage: 0 };
  takt(K, e, D, 1);
  const ee = bilanzProMinute(K, e, D);
  gleich([ee.kupfererz, ee.zinnerz, ee.bronze], [0, 0, 1.5], "1 zu 1");
});

test("Ressourcenleiste: Lager fast leer – Schmelze schafft nur, was die Mine liefert (±0 Erz statt Minus, weniger Bronze)", () => {
  const z = mit("schmelze", 1, 2, { kupfererz: 3, zinnerz: 3 });
  z.besitz.kupferhang = "spieler";
  z.bebaut.kupferhang[0] = { typ: "mine", stufe: 1, arbeiter: 2, bezahlt: {}, bau: null, lage: 0 };
  const b = bilanzProMinute(K, z, D);
  gleich([b.kupfererz, b.zinnerz, b.bronze], [0, 0, 3], "Mine 3+3/min, Schmelze will 4+4 → 3 Bronze");
  // stimmt mit dem echten Ablauf überein: über 5 Minuten entstehen etwa 3 Bronze je Minute, das Erz bleibt nahe 0
  const vor = z.lager.bronze || 0;
  takt(K, z, D, 300);
  const proMin = ((z.lager.bronze || 0) - vor) / 5;
  wahr(proMin >= 2.6 && proMin <= 3.4, "Bronze je Minute im Ablauf: " + proMin);
  wahr(z.lager.kupfererz < 4 && z.lager.zinnerz < 4, "Erz bleibt knapp: " + z.lager.kupfererz + "/" + z.lager.zinnerz);
  // ohne Mine und mit leerem Lager: nichts
  const leer = mit("schmelze", 1, 2, { kupfererz: 0.5, zinnerz: 0.5 });
  const l = bilanzProMinute(K, leer, D);
  wahr(!(l.bronze > 0) && !(l.kupfererz < 0), "leer: " + JSON.stringify(l));
});

test("Schmiede: Bronze-Ausrüstung (für die Axtkrieger) kostet 20 Bronze + 30 Holz, dauert 40 s, setzt Stufe 1 nur für sie", () => {
  const z = mit("schmiede", 1, 1, { holz: 100, bronze: 5 });
  armeeAnlegen(K, z, E, T);
  const p0 = kannSchmieden(z, D, "espenwald", 1, 1, T);
  wahr(!p0.ok && /Zu wenig Bronze \(es fehlen 15\)/.test(p0.grund), p0.grund);
  wahr(kannSchmieden(z, D, "espenwald", 1, 2, T).gesperrt, "Eisen braucht Schmiede Stufe 2");
  z.lager.bronze = 25;
  wahr(schmieden(z, D, "espenwald", 1, 1, T).ok);
  gleich([z.lager.bronze, z.lager.holz], [5, 70], "Kosten sofort bezahlt");
  wahr(!kannSchmieden(z, D, "espenwald", 1, 1, T).ok, "nur ein Auftrag zugleich");
  takt(K, z, D, 39);
  gleich(ausruestungsStufe(z, "krieger"), 0, "nach 39 s noch nicht fertig");
  gleich(gebaeudeInfo(K, z, D, "espenwald", 1, T).schmiede.auftrag.restS, 1);
  takt(K, z, D, 1);
  gleich([ausruestungsStufe(z, "krieger"), ausruestungsStufe(z, "bogenschuetze"), ausruestungsStufe(z, "jarl"), g1(z).schmieden], [1, 0, 0, null], "nur die Axtkrieger");
  gleich(kannSchmieden(z, D, "espenwald", 1, 1, T).erledigt, true);
  gleich(kannSchmieden(z, D, "espenwald", 1, 1, T, "bogenschuetze").erledigt, undefined, "Bogenschützen noch nicht");
  z.lager.bronze = 20;
  wahr(schmieden(z, D, "espenwald", 1, 1, T, "bogenschuetze").ok, "jetzt die Bogenschützen");
  takt(K, z, D, 40);
  gleich([ausruestungsStufe(z, "krieger"), ausruestungsStufe(z, "bogenschuetze"), ausruestungsStufe(z, "jarl")], [1, 1, 0]);
});

test("Schmiede: ohne Schmied ruht der Auftrag; Eisen-Ausrüstung (St. 2) 20 Eisen + 30 Holz, 60 s → Stufe 2", () => {
  const z = mit("schmiede", 2, 0, { holz: 100, eisen: 20 });
  armeeAnlegen(K, z, E, T);
  const ohne = kannSchmieden(z, D, "espenwald", 1, 2, T);   // seit 18.12.2026: Stufe für Stufe (Bronze → Eisen → Stahl)
  wahr(!ohne.ok && ohne.vorher && ohne.grund === "Erst Bronze-Ausrüstung schmieden", "Eisen erst nach Bronze: " + ohne.grund);
  z.armee.ausruestung = { ...z.armee.ausruestung, krieger: 1 };
  wahr(schmieden(z, D, "espenwald", 1, 2, T).ok, "mit Bronze geht Eisen");
  gleich([z.lager.eisen, z.lager.holz], [0, 70]);
  takt(K, z, D, 120);
  gleich(ausruestungsStufe(z, "krieger"), 1, "kein Schmied – nichts passiert (bleibt Bronze)");
  g1(z).arbeiter = 1;
  takt(K, z, D, 60);
  gleich(ausruestungsStufe(z, "krieger"), 2);
  gleich(kannSchmieden(z, D, "espenwald", 1, 1, T).grund, "Haben sie schon", "Bronze lohnt für die Axtkrieger nicht mehr");
  // alter Spielstand: eine Zahl für alle Arten gilt weiter für alle
  z.armee.ausruestung = 1;
  gleich([ausruestungsStufe(z, "krieger"), ausruestungsStufe(z, "bogenschuetze"), ausruestungsStufe(z, "jarl")], [1, 1, 1]);
});

test("Abriss: Erz im Ofen und Kosten eines laufenden Auftrags kommen zurück", () => {
  const z = mit("schmelze", 1, 2, { kupfererz: 1, zinnerz: 1 });
  takt(K, z, D, 2);
  gleich([z.lager.kupfererz, z.lager.zinnerz], [0, 0]);
  wahr(abreissen(z, D, "espenwald", 1).ok);
  gleich([z.lager.kupfererz, z.lager.zinnerz], [1, 1]);
  const s = mit("schmiede", 1, 1, { holz: 30, bronze: 20 });
  schmieden(s, D, "espenwald", 1, 1, T);
  abreissen(s, D, "espenwald", 1);
  gleich([s.lager.bronze, s.lager.holz], [20, 30]);
});

test("Wirksame Werte: +2/+1 (Bronze) und +4/+2 (Eisen) nur für Krieger, Bogenschützen und Jarl", () => {
  const z = mit("haus", 1, 0); armeeAnlegen(K, z, E, T);
  const u = (typ, seite = "spieler") => ({ typ, seite });
  const werte = (typ, seite) => { const w = wirksameWerte(z, E, u(typ, seite)); return [w.angriff, w.ruestung]; };
  const basis = (typ) => [E.einheiten[typ].angriff, E.einheiten[typ].ruestung];
  for (const st of [0, 1, 2]) {
    z.armee.ausruestung = st;
    const plus = [[0, 0], [2, 1], [4, 2]][st];
    for (const typ of ["krieger", "bogenschuetze", "jarl"]) gleich(werte(typ), [basis(typ)[0] + plus[0], basis(typ)[1] + plus[1]], typ + " Stufe " + st);
    for (const typ of ["landwehr", "turm", "turm2"]) gleich(werte(typ), basis(typ), typ + " bleibt");
    for (const typ of ["gegner_krieger", "gegner_jarl", "frostkriecher", "fjordbestie"]) gleich(werte(typ, "gegner"), basis(typ), typ + " (Gegner) bleibt");
  }
  gleich(wirksameWerte(z, E, u("krieger")).lp, E.einheiten.krieger.lp, "Lebenspunkte unverändert");
});

// Kampf: ein Krieger gegen einen Frostkriecher, Schaden der ersten Treffer beider Seiten
function kampf(stufe) {
  const z = mit("haus", 1, 0); armeeAnlegen(K, z, E, T);
  const j = z.armee.einheiten.find((v) => v.typ === "jarl");
  z.armee.einheiten = [];
  if (stufe != null) z.armee.ausruestung = stufe;
  const k = einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  const f = einheitErzeugen(z, E, "frostkriecher", { x: j.x + 0.6, y: j.y }, { clan: "wild" });
  const ev = [];
  // nur Krieger gegen Frostkriecher: Landwehr, die am Sammelplatz entsteht, wird jeden Takt entfernt (reiner Schadenstest)
  for (let t = 0; t < 4; t += 0.1) { ev.push(...armeeTakt(K, z, D, E, T, 0.1)); z.armee.einheiten = z.armee.einheiten.filter((u) => u === k || u === f); }
  const aus = ev.find((e) => e.art === "treffer" && e.vonId === k.id && e.zielId === f.id), ein = ev.find((e) => e.art === "treffer" && e.vonId === f.id && e.zielId === k.id);   // gezielt Krieger ↔ Frostkriecher (Landwehr am Sammelplatz kann zuerst getroffen werden)
  return [aus?.schaden, ein?.schaden];
}

test("Kampf: Schaden steigt um genau +2/+4, erlittener Schaden sinkt um 1/2 (Rüstung); Gegner unverändert", () => {
  const [a0, e0] = kampf(null), [a1, e1] = kampf(1), [a2, e2] = kampf(2);
  gleich([a0, e0], [E.einheiten.krieger.angriff - E.einheiten.frostkriecher.ruestung, E.einheiten.frostkriecher.angriff - E.einheiten.krieger.ruestung], "ohne Ausrüstung (alter Stand)");
  gleich([a1 - a0, a2 - a0], [2, 4], "Schaden des Kriegers");
  gleich([e0 - e1, e0 - e2], [1, 2], "Schaden, den der Krieger nimmt");
});

test("Ausrüstung gilt auch für später ausgebildete Krieger", () => {
  const z = mit("kriegerhalle", 1, 0, { holz: 100 });
  armeeAnlegen(K, z, E, T);
  z.armee.ausruestung = 1;
  wahr(ausbilden(z, D, E, "espenwald", 1, "krieger", T).ok);
  for (let t = 0; t < 20 && !z.armee.einheiten.some((v) => v.typ === "krieger"); t += 0.1) armeeTakt(K, z, D, E, T, 0.1);
  const k = z.armee.einheiten.find((v) => v.typ === "krieger");
  wahr(k, "Krieger ausgebildet");
  gleich([wirksameWerte(z, E, k).angriff, wirksameWerte(z, E, k).ruestung], [E.einheiten.krieger.angriff + 2, E.einheiten.krieger.ruestung + 1]);
});

test("Alter Spielstand ohne Ausrüstung/Schmelze läuft weiter (Stufe 0, Schmelze im Bau-Menü gesperrt)", () => {
  const z = neueWirtschaft(K, M, D); armeeAnlegen(K, z, E, T);
  delete z.armee.ausruestung;
  z.freigeschaltet = { ...z.freigeschaltet }; delete z.freigeschaltet.schmelze; delete z.freigeschaltet.schmiede; z.freigeschaltet.mine = 0;
  const alt = laden(speichern(z), K);
  wahr(alt, "lädt");
  gleich(ausruestungsStufe(alt), 0);
  armeeAnlegen(K, alt, E, T);
  takt(K, alt, D, 30); armeeTakt(K, alt, D, E, T, 3);
  const j = alt.armee.einheiten.find((v) => v.typ === "jarl");
  gleich(wirksameWerte(alt, E, j).angriff, E.einheiten.jarl.angriff);
  const o = Object.fromEntries(bauOptionen(K, alt, D, "espenwald", 1, T).map((x) => [x.typ, x]));
  wahr(o.schmelze.gesperrt && o.schmiede.gesperrt, "gesperrt statt Absturz");
  // mit Ausrüstung gespeichert → bleibt nach dem Laden erhalten
  alt.armee.ausruestung = 2;
  gleich(ausruestungsStufe(laden(speichern(alt), K)), 2);
});

test("Mine: Arbeiter auf Erze verteilen – 2 Kupfer, 1 Kupfer + 1 Zinn, 2 Zinn; Rest automatisch; Abzug kürzt die Aufteilung", () => {
  const z = mit("lager", 1, 0, {});
  z.besitz.kupferhang = "spieler"; z.siedler = 6;
  z.bebaut.kupferhang[0] = { typ: "mine", stufe: 1, arbeiter: 2, bezahlt: {}, bau: null, lage: 0 };
  const foerdern = () => { const k0 = z.lager.kupfererz || 0, n0 = z.lager.zinnerz || 0; for (let i = 0; i < 60; i++) takt(K, z, D, 1); return [Math.round((z.lager.kupfererz || 0) - k0), Math.round((z.lager.zinnerz || 0) - n0)]; };
  const leeren = () => { z.lager.kupfererz = 0; z.lager.zinnerz = 0; };
  gleich(setzeErze(z, D, "kupferhang", 0, "kupfererz", 2), { kupfererz: 2 });
  leeren(); const a = foerdern(); wahr(a[0] > 0 && a[1] === 0, "2 Kupfer: nur Kupfer " + a);
  setzeErze(z, D, "kupferhang", 0, "kupfererz", 1); setzeErze(z, D, "kupferhang", 0, "zinnerz", 1);
  leeren(); const b = foerdern(); wahr(b[0] > 0 && b[0] === b[1], "1 + 1: gleich viel " + b);
  setzeErze(z, D, "kupferhang", 0, "kupfererz", 0); setzeErze(z, D, "kupferhang", 0, "zinnerz", 2);
  leeren(); const c = foerdern(); wahr(c[0] === 0 && c[1] > 0, "2 Zinn: nur Zinn " + c);
  gleich(setzeErze(z, D, "kupferhang", 0, "kupfererz", 1), { zinnerz: 2 }, "nicht mehr zuteilen als Arbeiter da sind");
  const info = gebaeudeInfo(K, z, D, "kupferhang", 0, T);
  gleich(info.erzWahl.erze.map((e) => [e.id, e.arbeiter]), [["kupfererz", 0], ["zinnerz", 2]]);
  setzeArbeiter(z, D, "kupferhang", 0, 1);
  gleich(z.bebaut.kupferhang[0].erze, { zinnerz: 1 }, "1 Arbeiter weniger → Aufteilung schrumpft");
  setzeErze(z, D, "kupferhang", 0, "zinnerz", 0);
  wahr(!("erze" in z.bebaut.kupferhang[0]), "ohne Zuteilung: wieder automatisch");
  leeren(); const d = foerdern(); wahr(d[0] + d[1] > 0, "automatisch fördert weiter " + d);
});

test("Anzeige der Erz-Anteile: ½, ⅓, ⅔ statt immer ½; Erklärung passt zur Zahl der Erze (Sebastian, 18.12.)", () => {
  gleich([anteilText(0.5), anteilText(1 / 3), anteilText(2 / 3), anteilText(1.5), anteilText(2), anteilText(0.25), anteilText(0.37)],
    ["½", "⅓", "⅔", "1½", "2", "¼", "0,4"]);
  gleich(wechselText(1, 1 / 2), "der Arbeiter wechselt zwischen den Erzen ab – je die Hälfte.");
  gleich(wechselText(1, 1 / 3), "der Arbeiter wechselt zwischen den Erzen ab – je ein Drittel.");
  gleich(wechselText(2, 2 / 3), "2 Arbeiter teilen sich auf 3 Erze auf – je ⅔ Arbeiter pro Erz (zusammen 2).");
  // Sebastians Fall: 1 Arbeiter, Kupfer + Zinn + Eisen → je ⅓ (nicht ½)
  const z = mit("haus", 1, 0, { kupfererz: 0, zinnerz: 0, eisenerz: 0 });
  z.besitz.kupferhang = "spieler";
  z.bebaut.kupferhang[0] = { typ: "mine", stufe: 1, arbeiter: 1, bezahlt: {}, bau: null, lage: 0 };
  z.vorrat.kupferhang.eisenerz = 118;
  const v = erzVerteilung(z, D, "kupferhang", z.bebaut.kupferhang[0]);
  gleich([v.je.kupfererz, v.je.zinnerz, v.je.eisenerz].map(anteilText), ["⅓", "⅓", "⅓"], "3 Erze, 1 Arbeiter");
  const info = gebaeudeInfo(K, z, D, "kupferhang", 0, T);
  const wechselnd = info.erzWahl.teile.filter((t) => t.auto > 0 && t.auto < 1);
  gleich(wechselnd.length, 3);
  gleich(wechselText(Math.round(wechselnd.reduce((n, t) => n + t.auto, 0)), wechselnd[0].auto), "der Arbeiter wechselt zwischen den Erzen ab – je ein Drittel.");
});
test("Mine automatisch: 2 Arbeiter → 1 Kupfer + 1 Zinn (Regler zeigen 1/1), 1 Arbeiter → abwechselnd je ½, 3 → 2 + 1", () => {
  const mine = (arbeiter, lager = {}) => {
    const z = mit("haus", 1, 0, { kupfererz: 0, zinnerz: 0, ...lager });
    z.besitz.kupferhang = "spieler";
    z.bebaut.kupferhang[0] = { typ: "mine", stufe: 1, arbeiter, bezahlt: {}, bau: null, lage: 0 };
    return z;
  };
  const z2 = mine(2), v2 = erzVerteilung(z2, D, "kupferhang", z2.bebaut.kupferhang[0]);
  gleich([v2.je.kupfererz, v2.je.zinnerz, v2.wechsel], [1, 1, false], "2 Arbeiter");
  const info = gebaeudeInfo(K, z2, D, "kupferhang", 0, T);
  gleich(info.erzWahl.erze.filter((e) => e.id !== "stein").map((e) => [e.id, e.arbeiter]), [["kupfererz", 1], ["zinnerz", 1]], "Regler zeigen 1/1");
  const b2 = bilanzProMinute(K, z2, D);
  gleich([b2.kupfererz, b2.zinnerz], [3, 3], "je 3/min");
  const z1 = mine(1), v1 = erzVerteilung(z1, D, "kupferhang", z1.bebaut.kupferhang[0]);
  gleich([v1.je.kupfererz, v1.je.zinnerz, v1.wechsel], [0.5, 0.5, true], "1 Arbeiter wechselt ab");
  const b1 = bilanzProMinute(K, z1, D);
  gleich([b1.kupfererz, b1.zinnerz], [1.5, 1.5], "beide angezeigt, je die Hälfte");
  // im Ablauf wachsen Kupfer und Zinn gleichmäßig (nicht erst alles Kupfer, dann alles Zinn). Freie Siedler kommen
  // im Takt als 2. Arbeiter dazu – dann 1 + 1; so oder so bleibt es gleich verteilt.
  for (let i = 0; i < 4; i++) {
    takt(K, z1, D, 30);
    wahr(z1.lager.kupfererz > 0 && Math.abs(z1.lager.kupfererz - z1.lager.zinnerz) < 0.01, "nach " + (i + 1) * 30 + " s: " + z1.lager.kupfererz + "/" + z1.lager.zinnerz);
  }
  const z3 = mine(3, { kupfererz: 20 }), v3 = erzVerteilung(z3, D, "kupferhang", z3.bebaut.kupferhang[0]);
  gleich([v3.je.kupfererz, v3.je.zinnerz], [1, 2], "3 Arbeiter: der dritte aufs Erz mit weniger im Lager");
  // eigene Einstellung gilt weiter: beide aufs Zinn
  setzeErze(z2, D, "kupferhang", 0, "zinnerz", 2);
  gleich(bilanzProMinute(K, z2, D).zinnerz, 6, "manuell 2 × Zinn");
});

test("Abbau verteilen: −/+ schiebt Arbeiter zwischen den Erzen, ↺ Automatisch stellt zurück", () => {
  const mine = (arbeiter) => {
    const z = mit("haus", 1, 0, { kupfererz: 0, zinnerz: 0 });
    z.siedler = arbeiter;
    z.besitz.kupferhang = "spieler";
    z.bebaut.kupferhang[0] = { typ: "mine", stufe: 1, arbeiter, bezahlt: {}, bau: null, lage: 0 };
    return z;
  };
  const z = mine(2), g = z.bebaut.kupferhang[0], je = () => { const v = erzVerteilung(z, D, "kupferhang", g, g.arbeiter); return [v.je.kupfererz || 0, v.je.zinnerz || 0]; };
  gleich(je(), [1, 1], "automatisch 1/1");
  verschiebeErz(z, D, "kupferhang", 0, "kupfererz", -1);
  gleich(je(), [0, 2], "− Kupfer → beide aufs Zinn");
  verschiebeErz(z, D, "kupferhang", 0, "kupfererz", +1);
  gleich(je(), [1, 1], "+ Kupfer → einer zurück");
  verschiebeErz(z, D, "kupferhang", 0, "kupfererz", +1);
  gleich(je(), [2, 0], "+ Kupfer → beide aufs Kupfer");
  erzeAutomatisch(z, "kupferhang", 0);
  gleich(je(), [1, 1], "↺ automatisch");
  const e = mine(1), ge = e.bebaut.kupferhang[0], je1 = () => { const v = erzVerteilung(e, D, "kupferhang", ge, 1); return [v.je.kupfererz || 0, v.je.zinnerz || 0]; };
  gleich(je1(), [0.5, 0.5], "1 Arbeiter im Wechsel");
  verschiebeErz(e, D, "kupferhang", 0, "zinnerz", +1);
  gleich(je1(), [0, 1], "+ Zinn → ganz aufs Zinn");
  erzeAutomatisch(e, "kupferhang", 0);
  verschiebeErz(e, D, "kupferhang", 0, "zinnerz", -1);
  gleich(je1(), [1, 0], "− Zinn → ganz aufs Kupfer");
});

test("Rohstoffleiste: Kupfererz + Zinnerz → Bronze und Eisenerz → Eisen stehen als Gruppe beieinander", () => {
  const reihe = (ids) => leistenReihen(D, ids).map((r) => r.ids.join("+") + (r.ziel ? "→" + r.ziel : ""));
  // wie auf Sebastians Bild
  gleich(reihe(["holz", "stein", "nahrung", "silber", "kupfererz", "zinnerz", "bronze", "eisenerz", "eisen"]),
    ["holz", "stein", "nahrung", "silber", "kupfererz+zinnerz+bronze→bronze", "eisenerz+eisen→eisen"]);
  // durcheinander im Lager → trotzdem zusammen, an der Stelle des ersten Mitglieds; Zutaten vor dem Ergebnis
  gleich(reihe(["holz", "bronze", "eisen", "nahrung", "zinnerz", "kupfererz", "eisenerz"]),
    ["holz", "kupfererz+zinnerz+bronze→bronze", "eisenerz+eisen→eisen", "nahrung"]);
  // nur Erze, noch kein Barren: Kupfer + Zinn trotzdem zusammen (ohne Ergebnis); ein einzelnes Mitglied bleibt einzeln
  gleich(reihe(["holz", "kupfererz", "zinnerz", "eisenerz"]), ["holz", "kupfererz+zinnerz", "eisenerz"]);
  gleich(reihe(["holz", "nahrung"]), ["holz", "nahrung"]);
  // Stahl braucht Eisen UND Kohle (Wunsch 18.12.2026): als Kette in einer Gruppe – Eisenerz → Eisen + Kohle → Stahl
  gleich(leistenReihen(D, ["holz", "eisenerz", "eisen", "kohle", "stahl"]).map((r) => r.ids.join("+") + " | Ergebnisse " + r.ziele.join(",")),
    ["holz | Ergebnisse ", "eisenerz+eisen+kohle+stahl | Ergebnisse eisen,stahl"]);
  // nichts geht verloren, nichts doppelt
  const alle = ["holz", "stein", "kupfererz", "gluterz", "zinnerz", "bronze", "eisenerz", "eisen", "kohle", "stahl", "silber"];
  gleich(leistenReihen(D, alle).flatMap((r) => r.ids).sort(), [...alle].sort());
});

test("Leiste: Zutaten einer arbeitenden Schmelze bleiben sichtbar, auch bei leerem Lager, und gelten als knapp (Meldung 18.12.2026)", () => {
  // 4 Arbeiter schmelzen Bronze, Kupfer- und Zinnerz werden sofort verbraucht (Lager 0) – vorher verschwanden beide aus der Leiste
  const z = mit("schmelze", 1, 4, { kupfererz: 0, zinnerz: 0, bronze: 20 });
  z.freigeschaltet = { ...(z.freigeschaltet || {}), mine: 1, schmelze: 1 };
  const ids = leistenRohstoffe(z, D, { bronze: 1.5 });
  wahr(ids.includes("kupfererz") && ids.includes("zinnerz"), "Erze sichtbar: " + ids.join(","));
  gleich([...aktiveZutaten(z, D).knapp].sort(), ["kupfererz", "zinnerz"]);
  z.lager.kupfererz = 5; z.lager.zinnerz = 5;
  gleich([...aktiveZutaten(z, D).knapp], [], "genug im Lager → nicht knapp");
  g1(z).arbeiter = 0;
  gleich([...aktiveZutaten(z, D).alle], [], "ohne Arbeiter: keine aktiven Zutaten");
});

test("Wartezeit bis fehlende Rohstoffe da sind: fehlende Menge ÷ Zuwachs, längste zählt; nichts nach → Hinweis", () => {
  const z = neueWirtschaft(K, M, D);   // Langhaus Stufe 1: Lager 100 je Ware
  // wie auf Sebastians Bild: 1 Stein fehlt, +9,6 Stein/min → 60/9,6 = 6,25 s → 7 s
  gleich(wartezeit(z, D, { stein: 1 }, { stein: 9.6 }), { sek: 7 });
  // mehrere fehlen: die längste Wartezeit zählt (10 Holz bei 6/min = 100 s, 2 Stein bei 12/min = 10 s)
  gleich(wartezeit(z, D, { holz: 10, stein: 2 }, { holz: 6, stein: 12 }), { sek: 100 });
  // wächst nicht nach (0 oder negativ)
  gleich(wartezeit(z, D, { stein: 5 }, { stein: 0 }), { sek: null, ohne: ["stein"] });
  gleich(wartezeit(z, D, { nahrung: 5, holz: 1 }, { nahrung: -3, holz: 6 }), { sek: null, ohne: ["nahrung"] });
  // Lager zu klein: 90 Stein + 20 fehlend > 100 Platz; Nahrung/Silber sind unbegrenzt
  z.lager.stein = 90;
  gleich(wartezeit(z, D, { stein: 20 }, { stein: 10 }), { sek: null, zuKlein: ["stein"] });
  z.lager.nahrung = 90;
  gleich(wartezeit(z, D, { nahrung: 200 }, { nahrung: 60 }), { sek: 200 });
  // nichts fehlt
  gleich(wartezeit(z, D, {}, {}), { sek: 0 });
  // genaue Restmenge aus den Kosten: 14,24 Stein im Lager, Ausbau kostet 15 → 0,76 fehlen (gemeldet aufgerundet 1)
  // → 0,76 / 9,6 × 60 = 4,75 s → 5 s; bei 14,76 Stein → 1,5 s → 2 s (die Anzeige zählt herunter)
  z.lager.stein = 14.24;
  gleich(wartezeit(z, D, { stein: 1 }, { stein: 9.6 }, { holz: 25, stein: 15 }), { sek: 5 });
  z.lager.stein = 14.76;
  gleich(wartezeit(z, D, { stein: 1 }, { stein: 9.6 }, { holz: 25, stein: 15 }), { sek: 2 });
});

test("Leiste: Sobald die Mine fördert, stehen alle ihre Erze oben – auch bevor ein ganzes Stück im Lager liegt", () => {
  const KA = lies("../src/daten/kampagne.json"), mid = MIS.alleMissionen(KA).find((m) => m.nr === 5).id, m = MIS.missionNach(KA, mid);
  const def = MIS.missionsKarte(KA, mid, lies("../src/daten/karten/" + m.karte + ".json")), karte = erzeugeKarte(def, T);
  const z = neueWirtschaft(karte, def, D), g = karte.gebiete.find((q) => q.name === "Erzschlund");
  z.besitz[g.id] = "spieler"; z.siedler = 10;
  for (const e of ["kupfererz", "zinnerz", "eisenerz"]) z.lager[e] = 0;
  const vorher = leistenRohstoffe(z, D, bilanzProMinute(karte, z, D));
  wahr(!vorher.includes("eisenerz"), "ohne Mine kein Eisenerz: " + vorher);
  z.bebaut[g.id][0] = { typ: "mine", stufe: 1, arbeiter: 2, bezahlt: {}, bau: null, lage: 0 };
  const bil = bilanzProMinute(karte, z, D);
  for (const e of ["kupfererz", "zinnerz", "eisenerz"]) wahr(bil[e] > 0, e + " wird gefördert: " + bil[e]);
  const ids = leistenRohstoffe(z, D, bil);
  for (const e of ["kupfererz", "zinnerz", "eisenerz"]) wahr(ids.includes(e), e + " steht oben (Lager 0): " + ids);
  // nichts doppelt; ohne Förderung und mit leerem Lager verschwindet ein Erz wieder
  gleich(new Set(ids).size, ids.length);
  gleich(leistenRohstoffe(z, D, { ...bil, eisenerz: 0 }).includes("eisenerz"), false);
});
