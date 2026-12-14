import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, gebietNachId, BODEN } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, baue } from "../src/logik/wirtschaft.js";
import { eignung, besterPlatz, standortTipp, standortBonus, nutzungsVorschlaege, platzKurzinfo, bauMenueReihenfolge, alternativen } from "../src/logik/standort.js";
import { bauOptionen } from "../src/logik/wirtschaft.js";
import * as MI from "../src/logik/mission.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const K = erzeugeKarte(M, T);

console.log("Vorkommen & Standort-Vorschlag:");

test("Jedes Gebiet mit Stein/Erz zeigt sichtbare Vorkommen (Felsgruppen/Erzbrocken)", () => {
  const ERZ = { kupfererz: "kupfer", zinnerz: "zinn", eisenerz: "eisen", gluterz: "glut" };
  for (const g of K.gebiete) {
    for (const [id, menge] of Object.entries(g.ressourcen)) {
      if (id !== "stein" && !ERZ[id]) continue;
      const vk = g.vorkommen.filter((v) => v.rohstoff === id);
      wahr(vk.length >= 1, g.id + ": kein Vorkommen für " + id);
      gleich(vk.length, menge >= 250 ? 2 : 1, g.id + " " + id + " Gruppenzahl");
      const teile = K.deko.filter((d) => d.vorkommen === id && K.gebietVon[d.y * K.breite + d.x] === g.index);
      wahr(teile.length >= 3 * vk.length, g.id + ": zu wenige sichtbare Brocken für " + id + ": " + teile.length);
      for (const d of teile) {
        if (ERZ[id]) { gleich(d.art, "erz"); gleich(d.erz, ERZ[id]); }
        else gleich(d.art, "felsen");
      }
    }
  }
  // Startgebiet hat 90 Stein → auch dort liegen Findlinge
  wahr(gebietNachId(K, "espenwald").vorkommen.some((v) => v.rohstoff === "stein"));
});

test("Vorkommen liegen nicht auf Bauplätzen/Lichtungen und nicht im Wasser", () => {
  for (const g of K.gebiete) for (const p of g.bauplaetze) for (const d of K.deko.filter((q) => q.vorkommen)) {
    wahr(Math.max(Math.abs(d.x - p.x), Math.abs(d.y - p.y)) >= 2, g.id + ": Vorkommen zu nah am Bauplatz");
  }
  for (const d of K.deko.filter((q) => q.vorkommen)) wahr(BODEN[K.boden[d.y * K.breite + d.x]] !== "wasser");
});

test("Steinbruch: der Bauplatz mit den meisten/nächsten Steinbrocken wird vorgeschlagen", () => {
  const g = gebietNachId(K, "espenwald");
  const z = neueWirtschaft(K, M, D);
  const best = besterPlatz(K, z, "espenwald", "steinmetz");
  for (let nr = 1; nr < g.bauplaetze.length; nr++) wahr(best.wert >= eignung(K, "espenwald", nr, "steinmetz").wert - 1e-9, "Platz " + nr + " wäre besser als " + best.nr);
  wahr(best.nr !== 0, "Platz 0 (Langhaus) ist belegt und darf nicht vorgeschlagen werden");
  wahr(/Steinbrocken in der Nähe|Stein \d+ Felder entfernt/.test(best.grund), best.grund);
  gleich(eignung(K, "weidegrund", 0, "steinmetz").grund, "Kein Stein in diesem Gebiet");
});

test("Steinbruch-Gebiet (Grauer Bruch): viele Steinbrocken → Steinbruch +20 %; Feld zählt dort nur Gras (Geröllboden)", () => {
  const g = gebietNachId(K, "grauer_bruch");
  gleich(g.thema, "steinbruch");
  const z = neueWirtschaft(K, M, D);
  z.freigeschaltet = Object.fromEntries(Object.keys(D.gebaeude).map((t) => [t, 3]));
  let steinVorn = 0;
  g.bauplaetze.forEach((_, nr) => {
    const st = eignung(K, "grauer_bruch", nr, "steinmetz"), fe = eignung(K, "grauer_bruch", nr, "getreidefarm");
    wahr(/steiniger Boden/.test(fe.grund), "Feld-Grund nennt steinigen Boden: " + fe.grund);
    if (st.wert >= fe.wert) steinVorn++;
    const vor = nutzungsVorschlaege(K, z, D, "grauer_bruch", nr);
    if (vor.length) wahr(vor[0].typ === "steinmetz", "Platz " + (nr + 1) + ": zuerst " + vor[0].typ + " (" + vor[0].grund + ")");
  });
  gleich(steinVorn, g.bauplaetze.length, "überall Steinbruch mindestens so gut wie Feld");
  wahr(g.bauplaetze.some((_, nr) => standortBonus(eignung(K, "grauer_bruch", nr, "steinmetz").wert) === 0.2), "mindestens ein Platz mit +20 %");
});

test("Holzfäller/Jäger: mehr Bäume = besserer Platz; Fischer nur am Wasser gut", () => {
  const z = neueWirtschaft(K, M, D);
  const g = gebietNachId(K, "espenwald");
  const werte = g.bauplaetze.map((_, nr) => eignung(K, "espenwald", nr, "holzfaeller"));
  const best = besterPlatz(K, z, "espenwald", "holzfaeller");
  for (let nr = 1; nr < werte.length; nr++) wahr(werte[best.nr].anzahl >= werte[nr].anzahl);
  wahr(werte[best.nr].anzahl > 0, "im Wald stehen Bäume");
  const fj = gebietNachId(K, "fjordkueste");
  const fisch = fj.bauplaetze.map((_, nr) => eignung(K, "fjordkueste", nr, "fischer").anzahl);
  wahr(Math.max(...fisch) > 0, "an der Fjordküste gibt es Wasser in der Nähe: " + fisch);
  gleich(eignung(K, "espenwald", 1, "haus"), null, "Wohnhaus: Ort egal");
});

test("Tipp: sagt „passt besser“ mit Nummer, wenn ein anderer Platz deutlich besser ist", () => {
  const z = neueWirtschaft(K, M, D);
  const g = gebietNachId(K, "espenwald");
  const best = besterPlatz(K, z, "espenwald", "steinmetz");
  const tBest = standortTipp(K, z, "espenwald", best.nr, "steinmetz");
  wahr(tBest.art !== "besser", "am besten Platz kein Verweis: " + JSON.stringify(tBest));
  let schlechtester = null;
  for (let nr = 1; nr < g.bauplaetze.length; nr++) { const e = eignung(K, "espenwald", nr, "steinmetz"); if (!schlechtester || e.wert < schlechtester.wert) schlechtester = { nr, ...e }; }
  const t = standortTipp(K, z, "espenwald", schlechtester.nr, "steinmetz");
  if (standortBonus(best.wert) > standortBonus(schlechtester.wert)) {
    gleich(t.art, "besser"); gleich(t.besserNr, best.nr);
    wahr(t.text.includes("Bauplatz " + (best.nr + 1) + " passt besser"), t.text);
  }
  gleich(standortTipp(K, z, "espenwald", 1, "lager"), null);
});

test("Bauplatz-Kurzinfo: Symbol je Bonus, ⓘ-Hinweis auf ein Gebäude mit mehr Bonus", () => {
  const z = neueWirtschaft(K, M, D);
  // Freier Platz: Vorschläge sortiert, nur Erlaubtes (keine Mine: gesperrt; kein Hof: falsches Thema)
  const v = nutzungsVorschlaege(K, z, D, "espenwald", 3);
  wahr(v.length >= 3, "Vorschläge: " + v.map((x) => x.typ));
  for (let i = 1; i < v.length; i++) wahr(v[i - 1].bonus >= v[i].bonus);
  wahr(!v.some((x) => x.typ === "mine" || x.typ === "hof" || x.typ === "fischer"), "nur Erlaubtes: " + v.map((x) => x.typ));
  const frei = platzKurzinfo(K, z, D, "espenwald", 3);
  gleich(frei.symbol, null); gleich(frei.besser.typ, v[0].typ);
  // Gebaut an schlechtem Ort: ○ und Hinweis auf Besseres
  z.lager.holz = 100;
  let schlecht = null;
  for (let nr = 1; nr < 5; nr++) if (bonusFuerTest(nr) === 0) { schlecht = nr; break; }
  function bonusFuerTest(nr) { return nutzungsVorschlaege(K, z, D, "espenwald", nr).find((x) => x.typ === "steinmetz").bonus; }
  wahr(schlecht != null, "es gibt einen Platz ohne Steinbruch-Bonus");
  wahr(baue(K, z, D, "espenwald", schlecht, "steinmetz", T).ok);
  const k = platzKurzinfo(K, z, D, "espenwald", schlecht);
  gleich(k.symbol, "○");
  wahr(k.besser && k.besser.bonus > 0 && k.besser.typ !== "steinmetz", "Hinweis auf Besseres: " + JSON.stringify(k.besser));
  // am besten Steinbruch-Platz: ⭐
  const best = besterPlatz(K, z, "espenwald", "steinmetz");
  z.lager.holz = 100; wahr(baue(K, z, D, "espenwald", best.nr, "steinmetz", T).ok);
  gleich(platzKurzinfo(K, z, D, "espenwald", best.nr).symbol, "⭐");
  // Langhaus: kein Standort-Symbol (produziert nichts)
  gleich(platzKurzinfo(K, z, D, "espenwald", 0).symbol, null);
  gleich(platzKurzinfo(K, z, D, "espenwald", 0).besser, null, "Langhaus: kein Umbau-Hinweis");
});

test("Vorschläge: aufgebrauchter Stein wird nicht mehr vorgeschlagen", () => {
  const z = neueWirtschaft(K, M, D);
  wahr(nutzungsVorschlaege(K, z, D, "espenwald", 3).some((v) => v.typ === "steinmetz"));
  z.vorrat.espenwald.stein = 0;
  wahr(!nutzungsVorschlaege(K, z, D, "espenwald", 3).some((v) => v.typ === "steinmetz"), "kein Steinbruch-Vorschlag mehr");
});

test("Jedes Gebiet, das Holz anzeigt, hat einen Bauplatz mit Holzfäller-Bonus (Birkenmoor = Birken!)", () => {
  for (const g of K.gebiete) {
    if (!(g.ressourcen.holz >= 100)) continue;
    const boni = g.bauplaetze.map((_, nr) => standortBonus(eignung(K, g.id, nr, "holzfaeller").wert));
    wahr(boni.some((b) => b > 0), g.id + ": kein Bauplatz mit Holz-Bonus (" + g.bauplaetze.map((_, nr) => eignung(K, g.id, nr, "holzfaeller").anzahl) + " Bäume)");
  }
});

test("Bau-Menü: Reihenfolge bleibt gleich, wenn ein Gebäude bezahlbar wird (nichts springt nach oben)", () => {
  const bonus = { getreidefarm: 0.1, steinmetz: 0.1, haus: 0.05, schmelze: 0 };
  const teuer = [
    { typ: "getreidefarm", ok: false, fehlt: { holz: 25 } },
    { typ: "steinmetz", ok: false, fehlt: { holz: 25 } },
    { typ: "haus", ok: false, fehlt: { holz: 20 } },
    { typ: "schmelze", ok: false, fehlt: { holz: 30 } },
    { typ: "mine", ok: false, grund: "Kein Erz in diesem Gebiet" },
  ];
  const vorher = bauMenueReihenfolge(teuer, (o) => bonus[o.typ]).map((o) => o.typ);
  gleich(vorher, ["getreidefarm", "steinmetz", "haus", "schmelze", "mine"]);
  // Holz kommt: Wohnhaus wird zuerst bezahlbar, dann alle – die Reihenfolge bleibt
  const haus = teuer.map((o) => (o.typ === "haus" ? { typ: "haus", ok: true } : o));
  gleich(bauMenueReihenfolge(haus, (o) => bonus[o.typ]).map((o) => o.typ), vorher, "nur Wohnhaus bezahlbar");
  const stein = teuer.map((o) => (o.typ === "steinmetz" ? { typ: "steinmetz", ok: true } : o));
  gleich(bauMenueReihenfolge(stein, (o) => bonus[o.typ]).map((o) => o.typ), vorher, "nur Steinbruch bezahlbar (gleicher Bonus wie Getreidefarm)");
  const alle = teuer.map((o) => (o.fehlt ? { typ: o.typ, ok: true } : o));
  gleich(bauMenueReihenfolge(alle, (o) => bonus[o.typ]).map((o) => o.typ), vorher, "alle bezahlbar");
  // Bester Standort-Bonus zuerst, unpassende zuletzt
  gleich(bauMenueReihenfolge([{ typ: "a", ok: false, grund: "x" }, { typ: "b", ok: true }, { typ: "c", ok: true }], (o) => ({ b: 0, c: 0.2 })[o.typ]).map((o) => o.typ), ["c", "b", "a"]);
});

test("Mission 5, Aschenwald Bauplatz 2: Felsen 3–5 Felder daneben → Steinbruch +20 % und im Bau-Menü ganz oben (Holz geht dort überall)", () => {
  const KA = lies("../src/daten/kampagne.json"), mid = MI.alleMissionen(KA).find((m) => m.nr === 5).id, m = MI.missionNach(KA, mid);
  const def = MI.missionsKarte(KA, mid, lies("../src/daten/karten/" + m.karte + ".json")), karte = erzeugeKarte(def, T);
  const z = neueWirtschaft(karte, def, D), g = karte.gebiete.find((q) => q.name === "Aschenwald"), nr = 1;
  gleich(standortBonus(eignung(karte, g.id, nr, "steinmetz").wert), 0.2, "Steinbruch +20 % (" + eignung(karte, g.id, nr, "steinmetz").grund + ")");
  gleich(standortBonus(eignung(karte, g.id, nr, "holzfaeller").wert), 0.2, "Holzfäller auch +20 %");
  wahr(alternativen(karte, z, g.id, nr, "steinmetz") < alternativen(karte, z, g.id, nr, "holzfaeller"), "Stein ist hier seltener als Holz");
  const opts = bauOptionen(karte, z, D, g.id, nr, T);
  const bonus = (o) => { const t = standortTipp(karte, z, g.id, nr, o.typ); return t ? t.bonus : 0.05; };
  const reihe = bauMenueReihenfolge(opts, bonus, (o) => alternativen(karte, z, g.id, nr, o.typ)).map((o) => o.typ);
  gleich(reihe[0], "steinmetz", "zuerst: " + reihe.slice(0, 4).join(", "));
});

test("Bau-Menü: bei gleichem Bonus zuerst, was im Gebiet die wenigsten gleich guten Plätze hat; Bonus geht vor Seltenheit", () => {
  const o = (typ) => ({ typ, ok: true }), b = { holz: 0.2, stein: 0.2, feld: 0.1, haus: 0.05 }, alt = { holz: 4, stein: 1, feld: 0, haus: Infinity };
  gleich(bauMenueReihenfolge([o("holz"), o("feld"), o("stein"), o("haus")], (x) => b[x.typ], (x) => alt[x.typ]).map((x) => x.typ), ["stein", "holz", "feld", "haus"]);
  // ohne Seltenheits-Angabe wie bisher (Grundreihenfolge bei Gleichstand)
  gleich(bauMenueReihenfolge([o("holz"), o("stein")], (x) => b[x.typ]).map((x) => x.typ), ["holz", "stein"]);
});
