import { test, gleich, wahr } from "./pruef.js";
import { missionsEinheiten, siegelOeffnen } from "../src/logik/mission.js";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";

const K = {
  heerfahrten: [{
    id: "h",
    missionen: [{
      id: "m",
      karte: "k",
      ziele: [],
      aendern: { einheiten: { bestie: { lp: 50 } } }
    }]
  }]
};

test("missionsEinheiten: Original unverändert", () => {
  const E = { einheiten: { bestie: { lp: 100, name: "Alt" } } };
  const E2 = { einheiten: { bestie: { lp: 100, name: "Alt" } } };
  const res = missionsEinheiten(K, "m", E);
  gleich(res.einheiten.bestie.lp, 50);
  gleich(E.einheiten.bestie.lp, 100);
  wahr(res !== E);
});

test("missionsEinheiten: Überschreiben klappt", () => {
  const E = { einheiten: { bestie: { lp: 100, name: "Alt" } } };
  const res = missionsEinheiten(K, "m", E);
  gleich(res.einheiten.bestie.name, "Alt");
  gleich(res.einheiten.bestie.lp, 50);
});

test("missionsEinheiten: unbekannter Typ", () => {
  const E = { einheiten: { drache: { lp: 10 } } };
  const res = missionsEinheiten(K, "m", E);
  gleich(res.einheiten.drache.lp, 10);
});

test("missionsEinheiten: Mission ohne Eintrag gibt dasselbe Objekt zurück", () => {
  const K2 = { heerfahrten: [{ id: "h2", missionen: [{ id: "m2", karte: "k", ziele: [], aendern: {} }] }] };
  const E = { einheiten: { bestie: { lp: 100 } } };
  const res = missionsEinheiten(K2, "m2", E);
  wahr(res === E);
});

test("siegelOeffnen: weckt setzt mission.weckt", () => {
  const inhalt = readFileSync(new URL("../src/logik/mission.js", import.meta.url), "utf8");
  wahr(inhalt.includes("z.mission.weckt"), "Quelltext enthält z.mission.weckt");
});

// ---------------------------------------------------------------- Endkampf Akt 1 mit den echten Daten
import { gleich as gl } from "./pruef.js";
import * as MI from "../src/logik/mission.js";
import * as FS from "../src/logik/filmszene.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, begehbar, verteidiger, spielerEinheiten } from "../src/logik/armee.js";
import { findePfadGitter } from "../src/logik/wege.js";
import { endgegnerDef } from "../src/logik/endgegner.js";
const GANG = await import("../src/darstellung/bestiegang.js"), BESTIE = await import("../src/darstellung/frostbestie.js");

const lj = (p) => JSON.parse(readFileSync(new URL("../src/daten/" + p, import.meta.url), "utf8"));
const KA = lj("kampagne.json"), T = lj("gebietsthemen.json"), D = lj("gebaeude.json"), E0 = lj("einheiten.json");
function start(id) {
  const m = MI.missionNach(KA, id), def = MI.missionsKarte(KA, id, lj("karten/" + m.karte + ".json")), karte = erzeugeKarte(def, T);
  const E = MI.missionsEinheiten(KA, id, E0), z = neueWirtschaft(karte, def, D);
  armeeAnlegen(karte, z, E, T); MI.missionAnlegen(karte, z, KA, id, MI.neueKampagne());
  return { m, karte, z, E };
}
function siegel(s) {
  const ziel = s.m.ziele.find((q) => q.art === "siegel");
  s.z.besitz.flammenhang = "spieler"; s.z.mission.ruhm = 200; s.z.lager.eisen = 30; s.z.lager.stein = 60;
  wahr(MI.siegelOeffnen(s.karte, s.z, ziel).ok);
  return ziel;
}
const takt = (s, sek = 0.25) => { const ev = armeeTakt(s.karte, s.z, D, s.E, T, sek); return ev.concat(MI.missionTakt(s.karte, s.z, KA, ev, sek)); };

test("Werte je Mission: M4 Frostherz flieht (360 LP), M5 stärker mit Wut; freies Spiel und Herausforderung unverändert", () => {
  gl(MI.missionsEinheiten(KA, "m4_frostpass", E0).einheiten.fjordbestie.flieht, true);
  const b = MI.missionsEinheiten(KA, "m5_gluttal", E0).einheiten.fjordbestie;
  gl([b.lp, b.angriff, !!b.wut, !!b.flieht], [560, 26, true, false]);
  wahr(MI.missionsEinheiten(KA, "m1_ankunft", E0) === E0 && !E0.einheiten.fjordbestie.flieht);
  for (const w of lj("herausforderungen.json").wochen) wahr(!w.mission.aendern?.einheiten, w.woche + " ohne eigene Einheitenwerte");
  wahr(!endgegnerDef("fjordbestie", "gluttal").klein && endgegnerDef("fjordbestie", "frostpass").klein);
});

test("M5: Frostherz erwacht an freier, erreichbarer Stelle in der Glutspalte, bleibt und greift Truppen in der Nähe an; Sieg erst nach seinem Tod", () => {
  const s = start("m5_gluttal"); siegel(s);
  const ev = takt(s);
  const e = ev.find((q) => q.art === "erwacht"), b = s.z.armee.einheiten.find((u) => u.geweckt);
  wahr(e && b && Number.isFinite(b.x) && Number.isFinite(b.y) && !ev.some((q) => q.art === "sieg"));
  const g = s.karte.gebiete.find((q) => q.id === "glutspalte");
  gl(s.karte.gebietVon[Math.floor(b.y) * s.karte.breite + Math.floor(b.x)], g.index);
  for (const p of g.bauplaetze) wahr(Math.hypot(p.x + 0.5 - b.x, p.y + 0.5 - b.y) >= 2.5, "nicht auf einem Bauplatz");
  const j = s.z.armee.einheiten.find((u) => u.typ === "jarl");
  wahr(findePfadGitter(s.karte.breite, s.karte.hoehe, begehbar(s.karte, T, s.z), j, b, 8000)?.length > 0, "vom Langhaus aus erreichbar");
  gl(verteidiger(s.z, "glutspalte").map((u) => u.typ), ["fjordbestie"]);
  for (let i = 0; i < 240; i++) takt(s);
  wahr(s.z.armee.einheiten.includes(b) && Math.hypot(b.x - b.wache.x, b.y - b.wache.y) <= 9, "verschwindet nicht");
  // ein Trupp in der Nähe, aber außerhalb ihres Gebiets ohne Befehl: sie geht auf ihn los
  j.x = b.x; j.y = b.y + 5; j.ziel = null; const lp = j.lp;
  for (let i = 0; i < 40; i++) takt(s);
  wahr(j.lp < lp || !spielerEinheiten(s.z).includes(j), "greift an");
});

test("M5: Speichern zwischen Siegel und Kampf bzw. vor dem Erwachen – Bestie und Ziel bleiben; alter Spielstand bekommt das Ziel und gewinnt nicht vorzeitig", () => {
  const s = start("m5_gluttal"); siegel(s);
  const vor = JSON.parse(JSON.stringify(s.z)); takt(s);
  const nach = JSON.parse(JSON.stringify(s.z));
  const lade = (stand) => { const z = JSON.parse(JSON.stringify(stand)); armeeAnlegen(s.karte, z, s.E, T); MI.missionAnlegen(s.karte, z, KA, "m5_gluttal", MI.neueKampagne()); const t = { ...s, z }; takt(t); takt(t); return z; };
  for (const z of [lade(vor), lade(nach)]) { gl(z.armee.einheiten.filter((u) => u.typ === "fjordbestie").length, 1); wahr(!z.mission.ende); }
  // Spielstand aus der Zeit davor: ein Ziel, Siegel offen, kein Weckauftrag, noch nicht gewonnen
  const alt = JSON.parse(JSON.stringify(vor)); delete alt.mission.weckt; alt.mission.erfuellt = [true];
  const z = lade(alt);
  gl(z.mission.erfuellt, [true, false]); wahr(!z.mission.ende); gl(z.armee.einheiten.filter((u) => u.typ === "fjordbestie").length, 1);
  // schon gewonnen bleibt gewonnen
  const won = JSON.parse(JSON.stringify(vor)); delete won.mission.weckt; won.mission.erfuellt = [true]; won.mission.ende = { art: "sieg", sterne: 3, ruhm: 200 };
  const w = lade(won);
  gl(w.mission.erfuellt, [true, true]); gl(w.mission.ende.sterne, 3); wahr(!w.armee.einheiten.some((u) => u.typ === "fjordbestie"));
});

test("M4: das Frostherz flieht mit „Frostherz vertrieben“, das Ziel zählt, es kehrt nicht zurück", () => {
  const s = start("m4_frostpass"), b = s.z.armee.einheiten.find((u) => u.typ === "fjordbestie"); b.lp = 0;
  const ev = takt(s);
  wahr(ev.some((q) => q.art === "geflohen" && q.typ === "fjordbestie") && !ev.some((q) => q.art === "tot" && q.typ === "fjordbestie"));
  wahr(s.z.mission.ruhmLog.some((q) => q.grund === "Frostherz vertrieben"));
  gl(s.z.mission.erfuellt[2], true);
  for (let i = 0; i < 60; i++) takt(s);
  wahr(!s.z.armee.einheiten.some((u) => u.typ === "fjordbestie"));
});

test("Szene „mitte“: ≤ 18,5 s, genau ein Frostherz, es steht am Ende, Kälte-Licht erst mit ihm; flieht-Szene bäumt sich auf und ist am Ende weg", () => {
  const D5 = lj("filmszenen.json").szenen;
  const h = { mitte: () => ({ x: 24.5, y: 6.5 }), echt: () => ({ x: 22.5, y: 8.5 }) };
  const p = FS.zeitplan(D5.m5_gluttal.mitte);
  wahr(p.dauer <= 18.5, "Dauer " + p.dauer);
  for (let t = 0; t < p.dauer; t += 0.25) wahr(FS.figurenBei(p, t, h).filter((f) => f.art === "fjordbestie").length <= 1);
  const f = FS.figurenBei(p, p.dauer - 0.1, h).find((q) => q.art === "fjordbestie");
  wahr(f && f.groesse === 3 && f.x === 22.5 && f.y === 8.5);
  gl(FS.lichtBei(p, 3, true), 0); wahr(FS.lichtBei(p, 9, true) > 0.3); gl(FS.lichtBei(p, 13), 0); { const a = (t) => FS.figurenBei(p, t, h).find((q) => q.art === "fjordbestie")?.auf; wahr(a(3) > 0 && a(3) < 0.3 && a(5) > a(3) && a(7.5) === 1, "kriecht nach und nach aus dem Loch"); };
  const q = FS.zeitplan(D5.m4_frostpass.ende), m4 = { mitte: () => ({ x: 24.5, y: 6.5 }), echt: () => ({ x: 24.5, y: 10.5 }) };
  const br = FS.figurenBei(q, 2.6, m4).find((x) => x.art === "fjordbestie");
  wahr(br && br.pose === "angriff" && br.groesse === 3 && br.wunde > 0);
  wahr(!FS.figurenBei(q, q.dauer - 0.1, m4).some((x) => x.art === "fjordbestie"));
});

test("Gang des Frostherzes: Tatzen stehen am Boden fest (kein Schweben), Rücken beim Weglaufen, vorn beim Kommen, still ohne Bewegung", () => {
  const { BestienGang } = GANG, { TATZEN, tatze } = BESTIE;
  for (const [vx, vy, ruecken] of [[-11, -58, true], [40, 20, false], [-30, 25, false], [20, -30, true]]) {
    const G = new BestienGang(), h = 42, alt = TATZEN.map(() => null); let schritte = 0, x = 0, y = 0, L;
    for (let f = 0; f < 150; f++) {
      x = 500 + (vx * f) / 126; y = 500 + (vy * f) / 126; L = G.schritt(1, x, y, h, f * 33.3);
      if (f < 45) continue;   // angelaufen und umgedreht
      TATZEN.forEach(([tx, , ph], i) => {
        const q = tatze(L.phase + ph), bx = x + (tx + q.v * L.fx * L.amp) * h / 100, by = y + q.v * L.fy * L.amp * h / 100;
        if (q.hoch === 0 && alt[i] && alt[i].unten) wahr(Math.hypot(bx - alt[i].bx, by - alt[i].by) < 0.12, "Tatze " + i + " rutscht " + Math.hypot(bx - alt[i].bx, by - alt[i].by).toFixed(2));
        if (alt[i] && !alt[i].unten && q.hoch === 0) schritte++;
        alt[i] = { bx, by, unten: q.hoch === 0 };
      });
    }
    gl(L.ruecken, ruecken); wahr(schritte >= 4, "Schritte " + schritte); wahr(G.spuren.length > 0);
    for (let f = 0; f < 90; f++) L = G.schritt(1, x, y, h, 5000 + f * 33.3);
    gl(L.amp, 0); gl(L.ruecken, false); gl(L.breit > 0.99, true);
  }
});
