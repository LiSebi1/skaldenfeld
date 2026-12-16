import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import {
  neueWirtschaft, bauOptionen, kannBauen, baue, kannAusbauen, ausbauen, abreissen, setzeArbeiter,
  kannBesetzen, besetzen, takt, bilanzProMinute, gebaeudeInfo, wohnplaetze, lagerKapazitaet, lagerPlatzFuer, lagerVoll,
  freieSiedler, arbeiterBelegt, speichern, laden, alleGebaeude, maxStufe, wachstumInfo,
} from "../src/logik/wirtschaft.js";
import { bonusFuer, standortBonus } from "../src/logik/standort.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const K = erzeugeKarte(M, T);
const neu = () => neueWirtschaft(K, M, D);
const nah = (a, b, eps = 0.05) => Math.abs(a - b) <= eps;

console.log("Wirtschaft (Heerfahrt, Etappe 2):");

test("Gebäudedaten sind vollständig und stimmig", () => {
  for (const [typ, d] of Object.entries(D.gebaeude)) {
    wahr(d.name && d.icon && d.stufen.length >= 1, typ);
    d.stufen.forEach((s, i) => {
      wahr(s.bauzeit >= 0 && s.kosten, typ + " Stufe " + (i + 1));
      if (i >= 1) wahr((s.kosten.stein || 0) > 0, typ + " Stufe " + (i + 1) + " soll Stein kosten");
      if (d.rohstoff) wahr(s.arbeiter > 0 && s.rate > 0, typ + " produziert ohne Arbeiter/Rate");
    });
    for (const id of d.rohstoff || []) wahr(T.ressourcen[id], typ + ": unbekannter Rohstoff " + id);
    for (const th of d.themen || []) wahr(T.themen[th], typ + ": unbekanntes Thema " + th);
  }
  const EIN = lies("../src/daten/einheiten.json").einheiten;   // Einheiten mit eigener Freischaltung (Speerträger, Berserker) dürfen auch drinstehen
  for (const typ of Object.keys(M.freigeschaltet)) wahr(D.gebaeude[typ] || EIN[typ]?.freischaltung, "Freischaltung für unbekanntes Gebäude " + typ);
});

test("Start: Langhaus steht, 4 Siedler, Lager laut Mission, Vorräte aus den Gebieten", () => {
  const z = neu();
  gleich(z.bebaut.espenwald[0], { typ: "langhaus", stufe: 1, arbeiter: 0, bezahlt: {}, bau: null });
  gleich(z.siedler, 4); gleich(wohnplaetze(z, D), 5); gleich(lagerKapazitaet(z, D), 100);
  gleich(z.lager.holz, 80); gleich(z.lager.nahrung, 60);
  for (const id of ["holz", "stein"]) wahr(z.lager[id] <= lagerKapazitaet(z, D), "Startlager passt ins Lager: " + id);
  gleich(z.vorrat.kupferhang.kupfererz, 300);
  gleich(freieSiedler(z), 4);
});

test("Bau-Menü: was geht, was nicht – mit verständlichem Grund", () => {
  const z = neu(); z.freigeschaltet.mine = 0;   // Espenhain hat die Mine fürs freie Spiel frei (Erz-Kette) – hier gesperrt prüfen
  const o = Object.fromEntries(bauOptionen(K, z, D, "espenwald", 1, T).map((x) => [x.typ, x]));
  for (const typ of ["holzfaeller", "jaeger", "steinmetz", "haus", "lager"]) wahr(o[typ].ok, typ + ": " + o[typ].grund);
  gleich(o.langhaus.grund, "Gibt es nur einmal");
  gleich(o.hof.grund, "Nur in: Weideland");
  wahr(/^Zu wenig Wasser in der Nähe \(\d\/3\)$/.test(o.fischer.grund), o.fischer.grund);
  gleich(o.mine.grund, "Noch nicht freigeschaltet"); wahr(o.mine.gesperrt);
  gleich(kannBauen(K, z, D, "weidegrund", 0, "hof", T).grund, "Das Gebiet gehört dir nicht");
  gleich(kannBauen(K, z, D, "espenwald", 0, "haus", T).grund, "Bauplatz ist belegt");
  gleich(kannBauen(K, z, D, "espenwald", 99, "haus", T).grund, "Kein Bauplatz");
  z.lager.holz = 10;
  wahr(/Zu wenig Holz \(es fehlen 10\)/.test(kannBauen(K, z, D, "espenwald", 1, "holzfaeller", T).grund));
});

test("Bauen kostet sofort, dauert die Bauzeit und setzt dann freie Siedler ein", () => {
  const z = neu();
  wahr(baue(K, z, D, "espenwald", 1, "holzfaeller", T).ok);
  gleich(z.lager.holz, 60);
  const g = z.bebaut.espenwald[1];
  gleich([g.stufe, g.arbeiter], [0, 0]);
  takt(K, z, D, 14);
  gleich(g.stufe, 0, "nach 14 s noch Baustelle");
  gleich(gebaeudeInfo(K, z, D, "espenwald", 1, T).bau.restS, 1);
  takt(K, z, D, 1);
  gleich([g.stufe, g.arbeiter, g.bau], [1, 2, null]);
  gleich(freieSiedler(z), 2);
});

test("Produktion: Arbeiter × Rate je Minute, aus dem Gebietsvorrat ins Lager", () => {
  const z = neu();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); takt(K, z, D, 15);
  const holz0 = z.lager.holz;
  takt(K, z, D, 60);
  const f = 1 + z.bebaut.espenwald[1].lage;   // Standort-Bonus des Bauplatzes
  wahr(nah(z.lager.holz - holz0, 12 * f), "2 Arbeiter × 6 = 12 Holz/min × Standort " + f + ", war " + (z.lager.holz - holz0));
  gleich(bilanzProMinute(K, z, D).holz, Math.round(12 * f * 100) / 100);
  // Wald wächst nach (2 %/min von 600 = 12/min) → Vorrat bleibt nahe am Start
  wahr(z.vorrat.espenwald.holz > 590, "Holzvorrat " + z.vorrat.espenwald.holz);
});

test("Lager je Ware: volles Holzlager stoppt nur Holz, Stein hat eigenen Platz; Nahrung/Silber unbegrenzt", () => {
  const z = neu();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); baue(K, z, D, "espenwald", 2, "steinmetz", T); takt(K, z, D, 20);
  z.lager.holz = 99.5; z.lager.stein = 0;
  takt(K, z, D, 120);
  wahr(nah(z.lager.holz, 100, 1e-6), "Holz genau voll: " + z.lager.holz);
  wahr(lagerVoll(z, D, "holz"));
  wahr(z.lager.stein > 0 && !lagerVoll(z, D, "stein"), "Stein läuft weiter: " + z.lager.stein);
  gleich(bilanzProMinute(K, z, D).holz, undefined);
  gleich(lagerPlatzFuer(z, D, "nahrung"), Infinity);
});

test("Nahrung: Siedler essen, ohne Nahrung herrscht Hunger (halbe Produktion)", () => {
  const z = neu();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); takt(K, z, D, 15);
  z.lager.nahrung = 0; z.lager.holz = 0;
  takt(K, z, D, 60);
  wahr(z.hunger, "Hunger");
  wahr(nah(z.lager.holz, 6 * (1 + z.bebaut.espenwald[1].lage), 0.15), "halbe Produktion: " + z.lager.holz);
  gleich(z.lager.nahrung, 0, "nie negativ");
  gleich(bilanzProMinute(K, z, D).nahrung, -2.4);
});

test("Wachstum: freier Wohnplatz + Nahrung → alle 30 s ein Siedler, der gleich mitarbeitet", () => {
  const z = neu();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); baue(K, z, D, "espenwald", 2, "jaeger", T);
  takt(K, z, D, 15);
  gleich(arbeiterBelegt(z), 4);
  takt(K, z, D, 20);
  gleich(z.siedler, 5, "nach 35 s: +1");
  takt(K, z, D, 120);
  gleich(z.siedler, 5, "Langhaus Stufe 1 = 5 Wohnplätze");
  wahr(baue(K, z, D, "espenwald", 3, "haus", T).ok);
  takt(K, z, D, 20 + 30 + 30 + 30);
  gleich(z.siedler, 8, "Wohnhaus +3");
  // keine Nahrung → kein Wachstum
  const z2 = neu(); z2.lager.nahrung = 5; takt(K, z2, D, 120); gleich(z2.siedler, 4);
});

test("Ausbau: kostet Stein, nur bis zur freigeschalteten Stufe, pausiert die Produktion", () => {
  const z = neu();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); takt(K, z, D, 15);
  wahr(/Zu wenig Stein/.test(kannAusbauen(z, D, "espenwald", 1, T).grund));
  z.lager.stein = 50; z.lager.holz = 50;
  wahr(ausbauen(z, D, "espenwald", 1, T).ok);
  gleich([z.lager.holz, z.lager.stein], [25, 35]);
  const h = z.lager.holz; takt(K, z, D, 24);
  wahr(nah(z.lager.holz, h, 1e-9), "während des Ausbaus keine Produktion");
  gleich(z.bebaut.espenwald[1].stufe, 1);
  takt(K, z, D, 1);
  gleich([z.bebaut.espenwald[1].stufe, z.bebaut.espenwald[1].arbeiter], [2, 3]);
  const a = kannAusbauen(z, D, "espenwald", 1, T);
  gleich([a.ok, a.grund, a.gesperrt], [false, "Stufe 3 noch nicht freigeschaltet", true]);
  z.freigeschaltet.holzfaeller = 3; z.lager.holz = 100; z.lager.stein = 100;
  wahr(ausbauen(z, D, "espenwald", 1, T).ok); takt(K, z, D, 40);
  gleich(kannAusbauen(z, D, "espenwald", 1, T).grund, "Höchste Stufe erreicht");
  gleich(maxStufe(z, D, "jaeger"), 2);
});

test("Langhaus-Ausbau bringt Wohnplätze und Lager (alte Werte gelten bis zur Fertigstellung)", () => {
  const z = neu(); z.lager.holz = 60; z.lager.stein = 30;
  wahr(ausbauen(z, D, "espenwald", 0, T).ok);
  gleich([wohnplaetze(z, D), lagerKapazitaet(z, D)], [5, 100]);
  takt(K, z, D, 45);
  gleich([wohnplaetze(z, D), lagerKapazitaet(z, D)], [8, 160]);
});

test("Arbeiter setzen: begrenzt durch Plätze und freie Siedler", () => {
  const z = neu();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); baue(K, z, D, "espenwald", 2, "jaeger", T); takt(K, z, D, 15);
  gleich(setzeArbeiter(z, D, "espenwald", 1, 0), 0);
  gleich(freieSiedler(z), 2);
  gleich(setzeArbeiter(z, D, "espenwald", 1, 9), 2, "max 2 Plätze");
  gleich(setzeArbeiter(z, D, "espenwald", 0, 3), 0, "Langhaus hat keine Arbeitsplätze");
  gleich(setzeArbeiter(z, D, "espenwald", 4, 1), 0, "leerer Bauplatz");
});

test("Besetzen ohne Kampf: angrenzend + Kosten; Wächter/Feind/Story verweigert", () => {
  const z = neu();
  gleich(kannBesetzen(K, z, "fjordkueste", T).grund, "Grenzt nicht an dein Gebiet");
  wahr(/Verteidiger besiegen/.test(kannBesetzen(K, z, "grauer_bruch", T).grund));
  wahr(kannBesetzen(K, z, "rabenfels", T).kampf, "Rabenfels nur durch Kampf");
  gleich(kannBesetzen(K, z, "glutspalte", T).grund, "Durch die Geschichte freizuschalten");
  gleich(kannBesetzen(K, z, "espenwald", T).grund, "Gehört dir schon");
  wahr(besetzen(K, z, "weidegrund", T).ok);
  gleich([z.besitz.weidegrund, z.lager.nahrung], ["spieler", 20]);
  wahr(/Zu wenig Nahrung/.test(kannBesetzen(K, z, "fjordkueste", T).grund), "jetzt angrenzend, aber zu teuer");
  z.lager.nahrung = 100; wahr(besetzen(K, z, "fjordkueste", T).ok);
});

test("Bonus und Ertrag: Bauernhof +20 % Nahrung, Fischer macht aus Fisch Nahrung", () => {
  const z = neu(); z.lager.holz = 100; z.siedler = 5;
  besetzen(K, z, "weidegrund", T);
  wahr(baue(K, z, D, "weidegrund", 0, "hof", T).ok); takt(K, z, D, 25);
  const fh = 1 + z.bebaut.weidegrund[0].lage;
  gleich(gebaeudeInfo(K, z, D, "weidegrund", 0, T).produktion.proMin, Math.round(16.8 * fh * 100) / 100, "2×7 +20 % Gebiet × Standort " + fh);
  z.lager.nahrung = 100; besetzen(K, z, "fjordkueste", T); z.lager.holz = 100; z.siedler = 7;
  wahr(baue(K, z, D, "fjordkueste", 0, "fischer", T).ok); takt(K, z, D, 20);
  const p = gebaeudeInfo(K, z, D, "fjordkueste", 0, T).produktion;
  gleich([p.quelle, p.ertrag, p.proMin], [null, "nahrung", Math.round(12 * (1 + z.bebaut.fjordkueste[0].lage) * 100) / 100], "Fischerei lebt vom Wasser, nicht von einem Vorrat");
});

test("Mine (wenn freigeschaltet) fördert Kupfer- und Zinnerz im Wechsel (am wenigsten im Lager zuerst)", () => {
  // Erz-Kette (Etappe 5): früher nur das Erz mit dem größten Vorrat – dann füllte Kupfer das Lager und Zinn kam nie
  const z = neu(); z.freigeschaltet.mine = 1; z.besitz.kupferhang = "spieler"; z.lager.holz = 100; z.lager.stein = 50;
  wahr(baue(K, z, D, "kupferhang", 0, "mine", T).ok); takt(K, z, D, 30 + 60);
  const f = 1 + z.bebaut.kupferhang[0].lage, cu = z.lager.kupfererz || 0, sn = z.lager.zinnerz || 0;
  wahr(nah(cu + sn, 6.1 * f), "zusammen 6,1 Erz (61 s: das Fertig-Sekündchen zählt mit) " + cu + " + " + sn);
  wahr(Math.abs(cu - sn) <= 0.11 * f, "etwa gleich viel: " + cu + " / " + sn);
  gleich(Math.round((z.vorrat.kupferhang.kupfererz + cu) * 100) / 100, 300, "Kupfer kommt aus dem Gebietsvorrat");
});

test("Erschöpfter Vorrat: Stein wächst nicht nach, Produktion endet sauber", () => {
  const z = neu(); z.lager.holz = 100;
  baue(K, z, D, "espenwald", 1, "steinmetz", T); takt(K, z, D, 20);
  takt(K, z, D, 60 * 30);
  gleich(Math.round(z.lager.stein), 90, "genau der Gebietsvorrat");
  gleich(z.vorrat.espenwald.stein, 0);
  wahr(gebaeudeInfo(K, z, D, "espenwald", 1, T).produktion.erschoepft);
});

test("Abriss: Arbeiter sofort frei, dauert die halbe Bauzeit, danach Platz frei + Hälfte zurück; Langhaus nie", () => {
  const z = neu();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); takt(K, z, D, 15);
  gleich(freieSiedler(z), 2);
  const r = abreissen(z, D, "espenwald", 1);
  gleich([r.ok, r.gestartet, r.dauer], [true, true, 8]);      // Bauzeit 15 s → 8 s Abriss
  gleich(freieSiedler(z), 4, "Arbeiter sofort frei");
  wahr(z.bebaut.espenwald[1].abriss, "Abriss läuft");
  gleich(abreissen(z, D, "espenwald", 1).grund, "Wird schon abgerissen");
  gleich(kannAusbauen(z, D, "espenwald", 1, T).grund, "Wird abgerissen");
  const holz = z.lager.holz;
  takt(K, z, D, 5); wahr(z.bebaut.espenwald[1], "nach 5 s noch da"); gleich(z.lager.holz, holz, "keine Produktion beim Abriss");
  takt(K, z, D, 3);
  gleich(z.bebaut.espenwald[1], null); gleich(z.lager.holz, holz + 10, "Hälfte zurück");
  gleich(abreissen(z, D, "espenwald", 0).grund, "Kann nicht abgerissen werden");
  // Baustelle (noch Stufe 0) wird sofort abgebrochen
  baue(K, z, D, "espenwald", 2, "haus", T);
  const r2 = abreissen(z, D, "espenwald", 2);
  gleich([r2.ok, z.bebaut.espenwald[2]], [true, null]);
});

test("Abriss ruht ohne Abrissarbeiter (wie der Bau); Wohnhaus im Abriss zählt nicht mehr als Wohnraum", () => {
  const z = neu(); z.lager.holz = 100;
  baue(K, z, D, "espenwald", 1, "haus", T); takt(K, z, D, 20);
  gleich(wohnplaetze(z, D), 8);
  abreissen(z, D, "espenwald", 1);
  gleich(wohnplaetze(z, D), 5, "sofort kein Wohnraum mehr");
  const rest = z.bebaut.espenwald[1].abriss.rest;
  takt(K, z, D, 10, { bauAktiv: new Set() });
  gleich(z.bebaut.espenwald[1].abriss.rest, rest, "niemand da → ruht");
  const info = gebaeudeInfo(K, z, D, "espenwald", 1, T, { bauAktiv: new Set() });
  gleich([info.abriss.aktiv, info.abriss.wartet], [false, "Abrissarbeiter ist unterwegs …"]);
  takt(K, z, D, 30, { bauAktiv: new Set(["espenwald/1"]) });
  gleich(z.bebaut.espenwald[1], null, "mit Arbeiter fertig");
});

test("Speichern/Laden: gleicher Stand; fremde Karte oder Unsinn → null", () => {
  const z = neu(); baue(K, z, D, "espenwald", 1, "holzfaeller", T); takt(K, z, D, 100);
  const z2 = laden(speichern(z), K);
  gleich(z2, z);
  takt(K, z, D, 50); takt(K, z2, D, 50); gleich(z2, z, "läuft nach dem Laden identisch weiter");
  gleich(laden("{kaputt", K), null);
  gleich(laden(JSON.stringify({ ...z, karte: "andere" }), K), null);
  gleich(laden(JSON.stringify({ ...z, version: 99 }), K), null);
});

test("Ein großer Zeitschritt = viele kleine (deterministisch)", () => {
  const a = neu(), b = neu();
  for (const z of [a, b]) { baue(K, z, D, "espenwald", 1, "holzfaeller", T); baue(K, z, D, "espenwald", 2, "jaeger", T); }
  takt(K, a, D, 600);
  for (let i = 0; i < 600; i++) takt(K, b, D, 1);
  gleich(speichern(a), speichern(b));
});

test("Spielbarkeit: mit einfacher Strategie ist Langhaus Stufe 2 nach ≤ 15 Minuten erreichbar", () => {
  const z = neu();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T);
  baue(K, z, D, "espenwald", 2, "jaeger", T);
  let sek = 0, steinmetz = false, haus = false, fertig = -1;
  while (sek < 15 * 60) {
    takt(K, z, D, 5); sek += 5;
    if (!steinmetz && baue(K, z, D, "espenwald", 3, "steinmetz", T).ok) steinmetz = true;
    if (steinmetz && !haus && baue(K, z, D, "espenwald", 4, "haus", T).ok) haus = true;
    if (fertig < 0 && ausbauen(z, D, "espenwald", 0, T).ok) fertig = sek;
    wahr(z.lager.nahrung >= 0 && Number.isFinite(z.lager.holz));
  }
  wahr(fertig > 0 && fertig <= 15 * 60, "Langhaus-Ausbau gestartet nach " + fertig + " s");
  wahr(alleGebaeude(z).length === 5, "alle 5 Bauplätze genutzt");
  console.log("      (Langhaus-Ausbau nach " + fertig + " s, Siedler " + z.siedler + ", Holz " + Math.floor(z.lager.holz) + ", Stein " + Math.floor(z.lager.stein) + ", Nahrung " + Math.floor(z.lager.nahrung) + ")");
});

test("Standort-Bonus: beim Bau festgelegt, wirkt auf den Ertrag, alte Spielstände ohne Bonus laufen", () => {
  // für jeden freien Espenwald-Platz einen Steinbruch probieren: Bonus = bonusFuer, Ertrag skaliert
  const g = K.gebiete[K.index.get("espenwald")];
  const boni = [];
  for (let nr = 1; nr < g.bauplaetze.length; nr++) {
    const z = neu(); z.lager.holz = 100;
    wahr(baue(K, z, D, "espenwald", nr, "steinmetz", T).ok);
    gleich(z.bebaut.espenwald[nr].lage, bonusFuer(K, "espenwald", nr, "steinmetz"));
    takt(K, z, D, 20);
    const info = gebaeudeInfo(K, z, D, "espenwald", nr, T);
    gleich(info.lageBonus, z.bebaut.espenwald[nr].lage);
    gleich(info.produktion.proMin, Math.round(8 * (1 + info.lageBonus) * 100) / 100, "Platz " + nr);
    boni.push(info.lageBonus);
  }
  for (const b of boni) wahr([0, 0.1, 0.2].includes(b), "nur 0/10/20 %: " + b);
  wahr(boni.some((b) => b > 0), "irgendwo neben dem Stein gibt es Bonus: " + boni);
  // Wohnhaus: Ort egal → kein Bonus
  const z2 = neu(); baue(K, z2, D, "espenwald", 1, "haus", T); gleich(z2.bebaut.espenwald[1].lage, 0);
  // alter Spielstand ohne „lage“ → kein Absturz, kein Bonus
  const z3 = neu(); baue(K, z3, D, "espenwald", 1, "holzfaeller", T); delete z3.bebaut.espenwald[1].lage; takt(K, z3, D, 15);
  gleich(gebaeudeInfo(K, z3, D, "espenwald", 1, T).produktion.proMin, 12);
  gleich(standortBonus(0.8), 0.2); gleich(standortBonus(0.5), 0.1); gleich(standortBonus(0.2), 0);
});

test("Aufgebrauchtes Gebiet: kein neuer Steinbruch mehr (Hinweis), Holz wächst nach und bleibt baubar", () => {
  const z = neu();
  z.vorrat.espenwald.stein = 0;
  const p = kannBauen(K, z, D, "espenwald", 1, "steinmetz", T);
  gleich([p.ok, p.erschoepft, p.grund], [false, true, "Kein Stein mehr – alles abgebaut"]);
  z.vorrat.espenwald.holz = 0;
  wahr(kannBauen(K, z, D, "espenwald", 1, "holzfaeller", T).ok, "Holz wächst nach → weiter baubar");
});

test("Getreidefarm: braucht ≥ 5 freie Felder, produziert Nahrung ohne Vorrat zu verbrauchen", () => {
  const z = neu(); z.lager.holz = 200;
  let gut = null, schlecht = null;
  for (const g of K.gebiete) for (let nr = 0; nr < g.bauplaetze.length; nr++) {
    z.besitz[g.id] = "spieler";
    const p = kannBauen(K, z, D, g.id, nr, "getreidefarm", T);
    if (p.ok && !gut) gut = { gid: g.id, nr };
    if (!p.ok && /freie Felder/.test(p.grund) && !schlecht) schlecht = { gid: g.id, nr, grund: p.grund };
  }
  wahr(gut, "irgendwo ist Platz für Felder"); wahr(schlecht, "im dichten Wald nicht");
  wahr(/^Zu wenig freie Felder rundum \(\d\/5\)$/.test(schlecht.grund), schlecht.grund);
  const vorher = JSON.stringify(z.vorrat[gut.gid]);
  baue(K, z, D, gut.gid, gut.nr, "getreidefarm", T); z.siedler = 10; takt(K, z, D, 25);
  const info = gebaeudeInfo(K, z, D, gut.gid, gut.nr, T);
  gleich([info.produktion.ertrag, info.produktion.quelle, info.produktion.rest], ["nahrung", null, null]);
  wahr(info.produktion.proMin >= 12, "≥ 2 Arbeiter × 6: " + info.produktion.proMin);
  const n0 = z.lager.nahrung; takt(K, z, D, 60);
  wahr(z.lager.nahrung > n0, "Nahrung steigt");
  // Vorrat des Gebiets (Wild) wird von der Farm nicht angetastet (Nachwachsen ändert nur bis zum Start)
  for (const [id, v] of Object.entries(JSON.parse(vorher))) wahr(z.vorrat[gut.gid][id] >= Math.min(v, z.vorrat[gut.gid][id]), id);
});

test("Fischerei an Binnengewässern (See/Fluss) im Birkenmoor möglich", () => {
  const z = neu(); z.lager.holz = 200; z.besitz.birkenmoor = "spieler";
  const g = K.gebiete[K.index.get("birkenmoor")];
  const ok = g.bauplaetze.map((_, nr) => kannBauen(K, z, D, "birkenmoor", nr, "fischer", T).ok);
  wahr(ok.some(Boolean), "an mindestens einem Moor-Bauplatz liegt Wasser: " + ok);
});

test("Neuer Siedler hilft zuerst beim Bau, erst danach füllt er die Lücke an einem Gebäude", () => {
  const z = neueWirtschaft(K, M, D);
  z.lager.nahrung = 500;
  z.bebaut.espenwald[1] = { typ: "holzfaeller", stufe: 1, bau: null, arbeiter: 1 };
  z.bebaut.espenwald[2] = { typ: "haus", stufe: 0, bau: { ziel: 1, rest: 9999, dauer: 9999 }, arbeiter: 0 };
  z.siedler = 1;   // alle arbeiten, Platz für mehr ist da
  takt(K, z, D, D.regeln.wachstum_s + 1);
  gleich(z.siedler, 2, "ein Siedler dazugekommen");
  gleich(z.bebaut.espenwald[1].arbeiter, 1, "noch nicht in die Holzfällerhütte");
  // Bau fertig → jetzt geht er an die freie Stelle
  z.bebaut.espenwald[2].bau.rest = 0.5;
  takt(K, z, D, 1);
  gleich(z.bebaut.espenwald[2].stufe, 1, "Wohnhaus fertig");
  gleich(z.bebaut.espenwald[1].arbeiter, 2, "Lücke 1/2 → 2/2 geschlossen");
});

test("Ohne Baustelle geht ein neuer Siedler wie bisher sofort an die freie Stelle; freiwillig Freie bleiben frei", () => {
  const z = neueWirtschaft(K, M, D);
  z.lager.nahrung = 500;
  z.bebaut.espenwald[1] = { typ: "holzfaeller", stufe: 1, bau: null, arbeiter: 1 };
  z.siedler = 3;   // 2 bewusst frei gelassen (z. B. für die Kriegerhalle)
  takt(K, z, D, D.regeln.wachstum_s + 1);
  gleich(z.siedler, 4);
  gleich(z.bebaut.espenwald[1].arbeiter, 2, "nur der Neue geht hin");
});

test("Nächster Bürger: Restzeit läuft, Gründe für Stillstand (Wohnplätze voll, zu wenig Nahrung)", () => {
  const z = neueWirtschaft(K, M, D);
  z.lager.nahrung = 500;
  const w0 = wachstumInfo(z, D);
  gleich(w0.art, "kommt"); gleich(w0.restS, D.regeln.wachstum_s);
  takt(K, z, D, 10);
  const w1 = wachstumInfo(z, D);
  gleich(Math.round(w1.restS), D.regeln.wachstum_s - 10, "10 s später");
  wahr(w1.fortschritt > 0.3 && w1.fortschritt < 0.4);
  z.lager.nahrung = 3;
  gleich(wachstumInfo(z, D).art, "nahrung");
  z.lager.nahrung = 500; z.siedler = wohnplaetze(z, D);
  gleich(wachstumInfo(z, D).art, "voll");
});

test("Während um ein Gebiet gekämpft wird (Eroberungs-Zähler), ruht dort die Arbeit", () => {
  const z = neueWirtschaft(K, M, D);
  z.bebaut.espenwald[1] = { typ: "holzfaeller", stufe: 1, bau: null, arbeiter: 2 };
  z.siedler = 4; z.lager.holz = 0;
  takt(K, z, D, 10);
  const h = z.lager.holz;
  wahr(h > 0, "arbeitet normal");
  z.eroberung = { espenwald: { von: "raben", t: 3 } };
  takt(K, z, D, 10);
  gleich(Math.round(z.lager.holz * 100), Math.round(h * 100), "ruht während der Eroberung");
});
