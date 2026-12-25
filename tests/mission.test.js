import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, gebietNachId } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, takt, winterFaktor, nutzbareRohstoffe, handeln } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, einheitErzeugen, faehigkeitNutzen, faehigkeitRestS, lebend, istFrostland, verteidiger } from "../src/logik/armee.js";
import { kiAnlegen } from "../src/logik/ki.js";
import * as MI from "../src/logik/mission.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const K = lies("../src/daten/kampagne.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const roh = (id) => lies("../src/daten/karten/" + id + ".json");

function missionStart(id, kamp = MI.neueKampagne()) {
  const m = MI.missionNach(K, id), def = MI.missionsKarte(K, id, roh(m.karte)), karte = erzeugeKarte(def, T);
  const z = neueWirtschaft(karte, def, D);
  armeeAnlegen(karte, z, E, T); kiAnlegen(karte, z, D, E, T, def);
  MI.missionAnlegen(karte, z, K, id, kamp);
  return { m, def, karte, z };
}

console.log("Missionen & Kampagne (Etappe 5):");

test("Kampagne: Heerfahrt 1 mit 5 Missionen, Heerfahrt 2 beginnt mit Mission 6; jede mit Karte, Zielen, Story; Karten gibt es", () => {
  const ms = MI.alleMissionen(K);
  gleich(ms.filter((m) => m.heerfahrt === "espenhain").length, 5);
  gleich(ms.filter((m) => m.heerfahrt === "hrafnkels_rache")[0]?.nr, 6);
  for (const m of ms) {
    wahr(m.ziele.length >= 1 && m.story.vorher.length && m.story.nachher.length, m.id);
    const def = roh(m.karte);
    for (const g of Object.keys(m.aendern?.besitz || {})) wahr(def.gebiete.some((x) => x.id === g), m.id + ": Gebiet " + g);
    for (const z of m.ziele) if (z.gebiet) wahr(def.gebiete.some((x) => x.id === z.gebiet), m.id + ": Zielgebiet " + z.gebiet);
    for (const z of m.ziele) if (z.typ) wahr(z.art === "gebaeude" ? !!D.gebaeude[z.typ] : !!E.einheiten[z.typ], m.id + ": " + (z.art === "gebaeude" ? "Gebäude " : "Gegner ") + z.typ);
  }
});

test("Freischaltungen wachsen von Mission zu Mission (Basis + Belohnungen davor + neu)", () => {
  const f1 = MI.freigeschaltetFuer(K, "m1_ankunft"), f2 = MI.freigeschaltetFuer(K, "m2_kupferhang"), f4 = MI.freigeschaltetFuer(K, "m4_frostpass");
  gleich(f1.langhaus, 1); gleich(f1.wachturm || 0, 0); gleich(f1.mine || 0, 0);
  gleich(f2.langhaus, 2, "Belohnung aus Mission 1"); gleich(f2.wachturm, 1); gleich(f2.schmelze, 1, "neu in Mission 2"); gleich(f2.mine, 2);
  gleich(f4.schmelze, 2, "Eisen erst ab Mission 4"); gleich(f4.wachturm, 2);
});

test("Missionskarte: Mission 1 sperrt den Rabenfels (keine Raben-KI), Frost später; Mission 4 Winter", () => {
  const a = missionStart("m1_ankunft");
  gleich(a.z.besitz.rabenfels, "gesperrt");
  gleich(a.z.ki.raben.aktiv, false);
  gleich(Math.round(a.z.ki.frost.naechste), 600);
  gleich(a.z.freigeschaltet.wachturm || 0, 0);
  const b = missionStart("m4_frostpass");
  wahr(b.z.winter, "Winter");
  gleich(winterFaktor(b.z, D, "nahrung"), 0.6); gleich(winterFaktor(b.z, D, "holz"), 1);
  gleich(roh("espenhain_tal").gebiete.find((g) => g.id === "rabenfels").besitz, "gegner", "Original unverändert");
});

test("Ziele werden erfüllt (und bleiben es), dann Sieg mit Sternen nach Ruhm", () => {
  const { karte, z } = missionStart("m1_ankunft");
  let aus = MI.missionTakt(karte, z, K, [], 1);
  gleich(aus.filter((e) => e.art === "zielErfuellt").length, 0);
  z.besitz.weidegrund = "spieler";
  aus = MI.missionTakt(karte, z, K, [], 1);
  gleich(aus.find((e) => e.art === "zielErfuellt")?.i, 1);
  z.besitz.weidegrund = "neutral";   // verloren – bleibt trotzdem erfüllt
  MI.missionTakt(karte, z, K, [], 1);
  gleich(z.mission.erfuellt[1], true);
  // Ruhm aus Ereignissen
  MI.missionTakt(karte, z, K, [{ art: "erobert", gid: "grauer_bruch" }, { art: "tot", seite: "gegner", typ: "frostkriecher" }, { art: "tot", seite: "gegner", typ: "hoehlenwicht" }, { art: "tot", seite: "spieler", typ: "krieger" }], 1);
  gleich(z.mission.ruhm, 15 + 1 + 5);
  gleich(z.mission.besiegt.frostkriecher, 1);
  z.siedler = 8; z.besitz.grauer_bruch = "spieler";
  aus = MI.missionTakt(karte, z, K, [], 1);
  const s = aus.find((e) => e.art === "sieg");
  wahr(s, "Sieg");
  gleich(s.sterne, 1, "21 Ruhm < 30 → 1 Stern");
  gleich(MI.missionTakt(karte, z, K, [], 1).length, 0, "nach dem Ende passiert nichts mehr");
});

test("Niederlage, wenn das Langhaus-Gebiet fällt", () => {
  const { karte, z } = missionStart("m1_ankunft");
  gleich(z.mission.lh, "espenwald");
  z.besitz.espenwald = "neutral"; z.verloren = { von: "frost", gid: "espenwald" };
  const aus = MI.missionTakt(karte, z, K, [], 1);
  const n = aus.find((e) => e.art === "niederlage");
  wahr(n && /Frost/.test(n.grund), JSON.stringify(n));
});

test("Ruhm: Hain der Ahnen bringt Ruhm je Minute (Frostpass: Ahnenstein)", () => {
  const { karte, z } = missionStart("m4_frostpass");
  const hain = karte.gebiete.find((g) => g.bonus?.ruhm);
  wahr(hain, "Gebiet mit Ruhm-Bonus");
  z.besitz[hain.id] = "spieler";
  for (let i = 0; i < 120; i++) MI.missionTakt(karte, z, K, [], 1);
  gleich(Math.round(z.mission.ruhm), 2 * hain.bonus.ruhm);
});

test("Kampagne: nächste Mission erst nach der vorherigen; Clan-Ruhm wächst nur um Verbesserungen; Fähigkeiten ab Clan-Ruhm", () => {
  const kamp = MI.neueKampagne();
  wahr(MI.missionOffen(K, kamp, "m1_ankunft")); wahr(!MI.missionOffen(K, kamp, "m2_kupferhang"));
  const e1 = MI.missionAbschliessen(K, kamp, "m1_ankunft", 70);
  gleich(e1.sterne, 3); gleich(kamp.clanRuhm, 70);
  wahr(MI.missionOffen(K, kamp, "m2_kupferhang"));
  MI.missionAbschliessen(K, kamp, "m1_ankunft", 40);   // schlechter wiederholt
  gleich(kamp.clanRuhm, 70); gleich(kamp.missionen.m1_ankunft.sterne, 3, "beste Sterne bleiben");
  MI.missionAbschliessen(K, kamp, "m1_ankunft", 90);
  gleich(kamp.clanRuhm, 90, "nur +20 Verbesserung");
  gleich(MI.faehigkeitenFrei(K, kamp), ["schlachtruf"]);
  const k2 = MI.kampagneLaden(JSON.stringify(kamp));
  gleich(k2.clanRuhm, 90);
  gleich(MI.kampagneLaden("kaputt").clanRuhm, 0);
});

test("Siegel (Mission 5): erst mit Nachbargebiet, Ruhm und Eisen/Stein – dann gehört die Glutspalte dir", () => {
  const { m, karte, z } = missionStart("m5_gluttal");
  const ziel = m.ziele[0];
  wahr(/Erobere/.test(MI.kannSiegelOeffnen(karte, z, ziel).grund), "nicht angrenzend");
  const nb = gebietNachId(karte, ziel.gebiet).nachbarn[0];
  z.besitz[nb] = "spieler";
  wahr(/Ruhm/.test(MI.kannSiegelOeffnen(karte, z, ziel).grund));
  z.mission.ruhm = 120;
  wahr(/fehlen/.test(MI.kannSiegelOeffnen(karte, z, ziel).grund));
  z.lager.eisen = 25; z.lager.stein = 50;
  wahr(MI.siegelOeffnen(karte, z, ziel).ok);
  gleich(z.besitz[ziel.gebiet], "spieler"); gleich(z.lager.eisen, 5); gleich(z.lager.stein, 10);
  // das Siegel allein reicht nicht mehr: erst wenn das Frostherz erschlagen ist, ist Akt 1 geschafft
  wahr(!MI.missionTakt(karte, z, K, [], 1).some((e) => e.art === "sieg"));
  gleich(z.mission.weckt, { typ: "fjordbestie", gebiet: "glutspalte", versatz: [0, 4] });
  wahr(MI.missionTakt(karte, z, K, [{ art: "tot", typ: "fjordbestie", seite: "gegner" }], 1).some((e) => e.art === "sieg"));
});

test("Jarl-Fähigkeiten: Schlachtruf +30 % Schaden in der Nähe, Heilung heilt, Abklingzeit", () => {
  const { karte, z } = missionStart("m1_ankunft");
  const j = lebend(z).find((u) => u.typ === "jarl");
  const k = einheitErzeugen(z, E, "krieger", { x: j.x + 1, y: j.y }), weit = einheitErzeugen(z, E, "krieger", { x: j.x + 9, y: j.y });
  const ruf = K.faehigkeiten.find((f) => f.id === "schlachtruf"), heil = K.faehigkeiten.find((f) => f.id === "heilung");
  const r = faehigkeitNutzen(z, E, ruf);
  wahr(r.ok && r.anzahl >= 2, JSON.stringify(r));
  wahr(k.schlachtruf && !weit.schlachtruf, "nur in der Nähe");
  wahr(!faehigkeitNutzen(z, E, ruf).ok, "Abklingzeit");
  gleich(Math.round(faehigkeitRestS(z, ruf)), ruf.abklingen_s);
  // Schaden: Krieger trifft einen Frostkriecher
  const f = einheitErzeugen(z, E, "frostkriecher", { x: k.x + 0.6, y: k.y }, { clan: "wild" });
  const ev = [];
  for (let t = 0; t < 3; t += 0.1) ev.push(...armeeTakt(karte, z, D, E, T, 0.1));
  const treffer = ev.find((e) => e.art === "treffer" && e.vonId === k.id);
  const grund = E.einheiten.krieger.angriff - E.einheiten.frostkriecher.ruestung;
  wahr(treffer && Math.abs(treffer.schaden - grund * 1.3) < 0.11, "Schaden " + (treffer && treffer.schaden) + " statt " + grund);
  // Heilung
  weit.lp = 20; j.x = weit.x - 1; j.y = weit.y;
  wahr(faehigkeitNutzen(z, E, heil).ok);
  for (let t = 0; t < 8.05; t += 0.1) armeeTakt(karte, z, D, E, T, 0.1);
  wahr(weit.lp >= 20 + E.einheiten.krieger.lp * 0.5 - 1, "geheilt: " + Math.round(weit.lp));
});

test("Sterne sichtbar machen: Stand zum nächsten Stern; Ruhm-Quellen nur mit Gegnern, die es in der Mission gibt", () => {
  const m1 = MI.missionNach(K, "m1_ankunft");
  gleich(MI.sternStand(m1, 0), { sterne: 1, naechster: 2, fehlt: 30, schwellen: [30, 60] });
  gleich(MI.sternStand(m1, 32), { sterne: 2, naechster: 3, fehlt: 28, schwellen: [30, 60] });
  gleich(MI.sternStand(m1, 60).naechster, null, "alle drei");
  // Mission 1: Rabenfels gesperrt → kein Rabenclan in der Liste; Frostkriecher, Höhlenwicht, Fjordbestie schon
  const { karte, z } = missionStart("m1_ankunft");
  const q1 = MI.ruhmQuellen(K, E, karte.gebiete, (g) => z.besitz[g.id]), typen = q1.filter((q) => q.art === "besiegt").map((q) => q.typ);
  wahr(typen.includes("frostkriecher") && typen.includes("hoehlenwicht") && typen.includes("fjordbestie"), "Monster: " + typen);
  wahr(!typen.includes("gegner_krieger") && !typen.includes("gegner_jarl") && !q1.some((q) => q.art === "gehalten"), "kein Rabenclan in Mission 1");
  gleich(q1.find((q) => q.art === "erobert").n, K.ruhm_quellen.erobert);
  gleich(q1.find((q) => q.typ === "frostkriecher").text, "Frostkriecher besiegt");
  // Mission 3: Rabenclan dabei; Mission 4: Ahnenstein gibt Ruhm je Minute
  const { karte: k3, z: z3 } = missionStart("m3_rabenfels");
  const q3 = MI.ruhmQuellen(K, E, k3.gebiete, (g) => z3.besitz[g.id]);
  wahr(q3.some((q) => q.typ === "gegner_jarl") && q3.some((q) => q.art === "gehalten"), "Rabenclan in Mission 3");
  const { karte: k4, z: z4 } = missionStart("m4_frostpass");
  const hain = MI.ruhmQuellen(K, E, k4.gebiete, (g) => z4.besitz[g.id]).find((q) => q.art === "gebiet");
  wahr(hain && hain.proMin && hain.n === 1, "Ahnenstein +1/min");
  // Kampagnenkarte ohne geladene Karte: alle Quellen
  gleich(MI.ruhmQuellen(K, E).filter((q) => q.art === "besiegt").length, Object.keys(K.ruhm_quellen.besiegt).length);
});

test("Steinbruch erst ab Mission 2 (in Mission 1 kostet nichts Stein)", () => {
  const frei1 = MI.freigeschaltetFuer(K, "m1_ankunft");
  gleich(frei1.steinmetz || 0, 0, "kein Steinbruch in Mission 1");
  for (const [typ, st] of Object.entries(frei1)) for (let s = 0; s < st; s++) wahr(!(D.gebaeude[typ].stufen[s].kosten.stein > 0), typ + " Stufe " + (s + 1) + " kostet in Mission 1 Stein");
  wahr((MI.freigeschaltetFuer(K, "m2_kupferhang").steinmetz || 0) >= 1, "ab Mission 2 da");
});

test("Nutzbare Rohstoffe: Mission 1 nur Holz/Nahrung/Silber/Fisch, ab Mission 2 Stein und Erze, Mission 4 Eisen", () => {
  const n = (id) => { const { z } = missionStart(id); return nutzbareRohstoffe(z, D); };
  const m1 = n("m1_ankunft");
  gleich([...m1].sort(), ["fisch", "holz", "nahrung", "silber"]);
  const m2 = n("m2_kupferhang");
  for (const id of ["stein", "kupfererz", "zinnerz", "bronze"]) wahr(m2.has(id), "Mission 2: " + id);
  wahr(n("m4_frostpass").has("eisen"), "Mission 4: Eisen");
  const { z } = missionStart("m1_ankunft"); z.lager.stein = 5;
  wahr(nutzbareRohstoffe(z, D).has("stein"), "was schon im Lager liegt, bleibt sichtbar");
});

test("Geräte-Wechsel: Handy war in Mission 3, iPad spielt Mission 4 → das Handy öffnet danach Mission 4", () => {
  const ids = MI.alleMissionen(K).map((m) => m.id), [m1, m2, m3, m4] = ids;
  // Kampagnen-Stand wie auf dem Server: 1–3 geschafft
  const kamp = MI.neueKampagne();
  for (const id of [m1, m2, m3]) MI.missionAbschliessen(K, kamp, id, 50);
  // Handy spielte Mission 3
  wahr(MI.zuletztSetzen(kamp, { mission: m3 }), "geändert");
  gleich(MI.zuletztSetzen(kamp, { mission: m3 }), false, "nochmal gleich → nichts zu speichern");
  gleich(MI.weiterleitung(K, kamp, { mission: m3 }), null, "Handy in Mission 3 bleibt dort");
  // iPad startet Mission 4 (Kampagne wird abgeglichen, als JSON übertragen)
  MI.zuletztSetzen(kamp, { mission: m4 });
  const amHandy = MI.kampagneLaden(JSON.stringify(kamp));
  gleich(MI.weiterleitung(K, amHandy, { mission: m3 }), "./?mission=" + m4, "Handy springt zu Mission 4");
  gleich(MI.weiterleitung(K, amHandy, { mission: m4 }), null, "in Mission 4 angekommen: keine Schleife");
  gleich(MI.weiterleitung(K, amHandy, {}), null, "Kampagnenkarte bleibt Kampagnenkarte");
  // Mission beendet → andere Geräte öffnen die Kampagnenkarte
  MI.zuletztSetzen(amHandy, { kampagne: true });
  gleich(MI.weiterleitung(K, amHandy, { mission: m3 }), "./", "nach Missionsende → Kampagne");
  // freies Spiel
  MI.zuletztSetzen(amHandy, { karte: "espenhain_tal" });
  gleich(MI.weiterleitung(K, amHandy, { mission: m4 }), "./?karte=espenhain_tal", "freies Spiel");
  gleich(MI.weiterleitung(K, amHandy, { karte: "espenhain_tal" }), null, "freies Spiel: bleibt");
  // nie in eine gesperrte Mission, alter Stand ohne „zuletzt“ → nichts
  const neu = MI.neueKampagne(); neu.zuletzt = { mission: m4 };
  gleich(MI.weiterleitung(K, neu, { mission: m1 }), null, "gesperrte Mission wird nicht angesprungen");
  gleich(MI.weiterleitung(K, MI.neueKampagne(), { mission: m1 }), null, "alter Stand: bleibt");
});

test("Angeklickter Link gilt (Wunsch 15.12.2026): ?karte=nebelfjord wird nicht zur zuletzt gespielten Mission umgeleitet", () => {
  const [m1, m2, m3] = MI.alleMissionen(K).map((m) => m.id);
  const kamp = MI.neueKampagne();
  for (const id of [m1, m2]) MI.missionAbschliessen(K, kamp, id, 50);
  MI.zuletztSetzen(kamp, { mission: m3 });   // zuletzt: Rabenfels
  gleich(MI.weiterleitungBeimStart(K, kamp, { karte: "nebelfjord" }, null, "?karte=nebelfjord"), null, "frischer Tab mit Link: bleibt");
  gleich(MI.weiterleitungBeimStart(K, kamp, { karte: "nebelfjord" }, "?mission=" + m3, "?karte=nebelfjord"), null, "Link im selben Tab: bleibt");
  gleich(MI.weiterleitungBeimStart(K, kamp, { karte: "nebelfjord" }, "?karte=nebelfjord", "?karte=nebelfjord"), "./?mission=" + m3, "Neuladen derselben Adresse: folgt „zuletzt“ (anderes Gerät)");
  gleich(MI.weiterleitungBeimStart(K, kamp, {}, null, ""), null, "Kampagnenkarte: bleibt");
});

test("Ziel-Fortschritt fürs Siegel (Mission 5): Ruhm, Eisen, Stein je ist/soll; bereit erst, wenn alles da und ein Nachbargebiet deins ist", () => {
  const ids = MI.alleMissionen(K).map((m) => m.id), m5 = ids.find((id) => MI.missionNach(K, id).nr === 5);
  const { karte, z } = missionStart(m5);
  const ziel = MI.missionNach(K, m5).ziele.find((q) => q.art === "siegel");
  z.mission.ruhm = 89.6; z.lager.eisen = 18; z.lager.stein = 98;
  let f = MI.zielFortschritt(karte, z, ziel);
  gleich(f.teile.map((t) => (t.id || t.art) + ":" + t.ist + "/" + t.soll), ["ruhm:89/100", "eisen:18/20", "stein:98/40"]);
  gleich(f.bereit, false);
  wahr(/Erobere zuerst/.test(f.grund), "Grund: " + f.grund);
  // Nachbargebiet deins, aber noch zu wenig Ruhm → Grund nennt den Ruhm
  z.besitz.flammenhang = "spieler";
  f = MI.zielFortschritt(karte, z, ziel);
  wahr(/Zu wenig Ruhm/.test(f.grund), "Grund: " + f.grund);
  // alles erfüllt → bereit
  z.mission.ruhm = 100; z.lager.eisen = 20;
  f = MI.zielFortschritt(karte, z, ziel);
  gleich(f.bereit, true);
});

test("Ziel-Fortschritt für Zähl-Ziele: Bürger (Mission 1) und Ware im Lager (Mission 2); andere Ziele ohne Balken", () => {
  const ids = MI.alleMissionen(K).map((m) => m.id);
  const a = missionStart(ids[0]); a.z.siedler = 5;
  gleich(MI.zielFortschritt(a.karte, a.z, MI.missionNach(K, ids[0]).ziele.find((q) => q.art === "buerger")).teile, [{ art: "buerger", ist: 5, soll: 8 }]);
  const b = missionStart(ids[1]); b.z.lager.bronze = 3.7;
  gleich(MI.zielFortschritt(b.karte, b.z, MI.missionNach(K, ids[1]).ziele.find((q) => q.art === "lager")).teile, [{ art: "ware", id: "bronze", ist: 3, soll: 10 }]);
  gleich(MI.zielFortschritt(b.karte, b.z, { art: "besitzen", gebiet: "kupferhang" }).teile, []);
});

test("Ruhm je Minute aus eigenen Ruhm-Gebieten (Leiste): ohne 0, mit Ahnenfeuer +1/min – und die Mission zahlt ihn wirklich", () => {
  const ids = MI.alleMissionen(K).map((m) => m.id), m5 = ids.find((id) => MI.missionNach(K, id).nr === 5);
  const { karte, z } = missionStart(m5);
  const g = karte.gebiete.find((q) => q.bonus?.ruhm);
  wahr(!!g, "Mission 5 hat ein Ruhm-Gebiet");
  gleich(MI.ruhmProMinute(karte, z), 0, "ohne Ruhm-Gebiet");
  z.besitz[g.id] = "spieler";
  gleich(MI.ruhmProMinute(karte, z), g.bonus.ruhm, g.name);
  const r0 = z.mission.ruhm;
  for (let i = 0; i < 600; i++) MI.missionTakt(karte, z, K, [], 0.1);   // 60 s
  gleich(z.mission.ruhm - r0, g.bonus.ruhm, "in einer Minute");
});

test("Mission 6 „Spuren im Nebel“: Nebelfjord, Handelsposten frei, Rabenclan wartet, Frost später; Ziel Handel zählt Geschäfte", () => {
  const { m, karte, z } = missionStart("m6_nebelfjord");
  gleich(karte.id, "nebelfjord");
  gleich(z.freigeschaltet.handelsposten, 1, "neu in Mission 6");
  gleich(z.freigeschaltet.schmelze, 2, "aus Heerfahrt 1");
  wahr(!(z.freigeschaltet.koehlerei > 0) && !(z.freigeschaltet.speertraeger > 0), "Köhlerei/Speerträger erst später");
  gleich(z.besitz.hafenmarkt, "neutral"); gleich(z.besitz.rabenschanze, "gegner");
  wahr(z.ki.raben.naechsterAngriff > 100000, "Rabenclan greift in Mission 6 nicht an");
  gleich(Math.round(z.ki.frost.naechste), 600);
  const ziel = m.ziele.find((x) => x.art === "handel");
  gleich(MI.zielStatus(karte, z, ziel), { ok: false, stand: "0/3" });
  // Handelsposten hinstellen und dreimal handeln
  z.bebaut.nebelwald[1] = { typ: "handelsposten", stufe: 1, arbeiter: 1, bezahlt: {}, bau: null };
  z.lager.holz = 60;
  for (let i = 0; i < 3; i++) wahr(handeln(z, D, "nebelwald", 1, "holz", "verkauf", T).ok, "Geschäft " + (i + 1));
  gleich(MI.zielStatus(karte, z, ziel), { ok: true, stand: "3/3" });
  gleich(MI.zielStatus(karte, z, m.ziele.find((x) => x.art === "gebaeude")).ok, true, "Handelsposten steht");
});

// Nachtrag 17.12.2026: „Alle Gebiete muss der Frost haben, nur eins oder zwei hat der (verbündete) Rabenclan – und der
// Rabenclan kann genauso überfallen wie der Frost“ → auch der Hafenmarkt ist Frostland; Rabenclan: Rabenschanze + Kohlwald
test("Mission 7: alles Frostland mit Frost-Wachen – frei nur die Fjordweide (ohne Kampf); dein ist nur der Nebelwald; Rabenclan: Rabenschanze + Kohlwald, er greift an", () => {
  const { karte, z } = missionStart("m7_eis");
  for (const g of karte.gebiete) {
    if (g.id === "nebelwald") { gleich(z.besitz[g.id], "spieler", g.id + " gehört dir"); continue; }
    if (g.id === "fjordweide") { gleich([z.besitz[g.id], istFrostland(z, g.id), verteidiger(z, g.id).length, g.eroberung?.art], ["neutral", false, 0, "besetzen"], "Fjordweide frei, ohne Kampf zu besetzen"); continue; }
    if (["rabenschanze", "kohlwald"].includes(g.id)) { gleich([z.besitz[g.id], istFrostland(z, g.id)], ["gegner", false], g.id + ": Rabenclan"); wahr(verteidiger(z, g.id).length >= 3, g.id + ": Rabenkrieger"); continue; }
    wahr(istFrostland(z, g.id), g.id + " ist Frostland");
    const w = verteidiger(z, g.id);
    wahr(w.length >= 3, g.id + ": Frost-Wachen (" + w.length + ") – zurückholen heißt kämpfen");
  }
  wahr(z.ki.raben.aktiv, "Rabenclan aktiv");
  wahr(z.ki.raben.cfg.erster_angriff_s <= 900, "Rabenclan überfällt dich (erster Angriff nach " + z.ki.raben.cfg.erster_angriff_s + " s)");
  wahr(z.ki.frost.cfg.pakt_raben, "Pakt: Frost und Rabenclan verbündet");
});

test("Mission 7 „Das Eis wächst“: startet mit Frostland; zurückholen zählt, Halten läuft 10 min und beginnt bei Verlust neu", () => {
  const { m, karte, z } = missionStart("m7_eis");
  // Wunsch 17.12.2026: „fast alles vom Frost erobert bis auf die Fjordweide, die hole ich mir ohne Krieg“
  gleich([...z.ki.frost.land].sort().join(","), "eisenrinne,eisfeld,grauklippe,hafenmarkt,kupferkuppe,nebelmoor,nebelsenke,nordstrand,ostbucht,runenhain", "Frostland zu Beginn");
  wahr(z.ki.frost.cfg.besetzen, "Frost-Vormarsch an");
  gleich(istFrostland(z, "hafenmarkt"), true, "auch der Hafenmarkt liegt unter Eis");
  z.ki.frost.eNaechste = 1e9; z.ki.frost.naechste = 1e9;   // im Test kein neuer Vormarsch/Überfall
  const [auf, halt] = [m.ziele.find((x) => x.art === "auftauen"), m.ziele.find((x) => x.art === "halten")];
  const zurueck = (gid) => {   // Wächter weg, ein Krieger ins Gebiet, Eroberung laufen lassen
    for (const u of lebend(z)) if (u.heim === gid) u.lp = 0;
    armeeTakt(karte, z, D, E, T, 0.1);
    const g = gebietNachId(karte, gid);
    einheitErzeugen(z, E, "krieger", { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 });
    for (let t = 0; t < 60 && z.besitz[gid] !== "spieler"; t += 0.25) MI.missionTakt(karte, z, K, armeeTakt(karte, z, D, E, T, 0.25), 0.25);
  };
  zurueck("grauklippe");
  gleich(z.besitz.grauklippe, "spieler");
  gleich(MI.zielStatus(karte, z, auf), { ok: false, stand: "1/2" });
  zurueck("kupferkuppe");
  gleich(MI.zielStatus(karte, z, auf).ok, true, "2 zurückgeholt");
  for (let t = 0; t < 300; t += 1) MI.missionTakt(karte, z, K, [], 1);
  gleich(MI.zielStatus(karte, z, halt).stand, "5:00 / 10:00");
  z.besitz.kupferkuppe = "neutral";   // eins geht verloren → Uhr beginnt neu
  MI.missionTakt(karte, z, K, [], 1);
  gleich(MI.zielStatus(karte, z, halt).stand, "0:00 / 10:00");
  z.besitz.kupferkuppe = "spieler";
  for (let t = 0; t < 600; t += 1) MI.missionTakt(karte, z, K, [], 1);
  gleich(MI.zielStatus(karte, z, halt).ok, true, "10 Minuten gehalten");
});

test("Mission 8 „Kohle und Stahl“: Startsiedlung aus den Vormissionen, Köhlerei/Schmelze 3/Schmiede 3 frei, Rabenclan greift an", () => {
  const { m, z } = missionStart("m8_stahl");
  gleich([z.freigeschaltet.koehlerei, z.freigeschaltet.schmelze, z.freigeschaltet.schmiede], [3, 3, 3]);
  for (const gid of ["nebelwald", "hafenmarkt", "grauklippe"]) gleich(z.besitz[gid], "spieler", gid);
  for (const gid of ["kupferkuppe", "nebelsenke", "eisenrinne"]) gleich(z.besitz[gid], "gegner", gid + " gehört dem Rabenclan");
  for (const gid of ["kupferkuppe", "nebelsenke", "eisenrinne"]) gleich(verteidiger(z, gid).filter((u) => u.typ === "gegner_krieger").length, 3, gid + ": Raben-Besatzung");
  const typen = Object.values(z.bebaut).flat().filter(Boolean).map((b) => b.typ + b.stufe).sort().join(",");
  for (const t of ["langhaus2", "schmelze2", "schmiede2", "steinmetz1"]) wahr(typen.includes(t), "Startgebäude " + t + ": " + typen);
  wahr(z.ki.raben.aktiv && z.ki.raben.naechsterAngriff <= 400, "Rabenclan wird aktiv");
  gleich(lebend(z).filter((u) => u.clan === "raben" && u.rolle === "heer").length, z.ki.raben.cfg.start_heer, "Startheer steht");
  wahr(z.ki.raben.cfg.start_heer > 0, "M8: Rabenclan hat ein Startheer");
  wahr(z.ki.frost.cfg.besetzen, "Frost-Vormarsch weiter an");
  // neue Ziele (18.12.2026) hinten angehängt – die ersten vier bleiben an ihrer Stelle (alte Spielstände speichern erfuellt[] je Index)
  gleich(m.ziele.map((x) => x.art).join(","), "gebaeude,besitzen,lager,ausruestung,besitzen,besiegen");
});

test("Alter Spielstand mit weniger Zielen: neue Ziele bekommen einen Eintrag, nichts gilt fälschlich als erfüllt", () => {
  const { karte, z, m } = missionStart("m8_stahl");
  z.mission.erfuellt = [true, true, false, false];   // Stand von vor dem Update (4 Ziele)
  MI.missionAnlegen(karte, z, K, "m8_stahl", null);
  gleich(z.mission.erfuellt, [true, true, false, false, false, false], "aufgefüllt");
  gleich(z.mission.erfuellt.length, m.ziele.length);
});

test("Mission 9 „Silber für Speere“ und 10 „Der Eisriese“: Söldner-Ziel zählt, Eisriese wacht im Riesengrab, Speerträger frei", () => {
  const a = missionStart("m9_silber");
  gleich(a.karte.id, "eiskueste");
  gleich([a.z.freigeschaltet.handelsposten, a.z.freigeschaltet.speertraeger], [2, 1], "Söldner (Posten 2) und Speerträger neu");
  gleich(a.z.besitz.silberhafen, "spieler", "die Schiffe legen im Silberhafen an");
  const zs = a.m.ziele.find((x) => x.art === "soeldner");
  gleich(MI.zielStatus(a.karte, a.z, zs), { ok: false, stand: "0/3" });
  a.z.handel.soeldner = 3;
  gleich(MI.zielStatus(a.karte, a.z, zs).ok, true);
  const b = missionStart("m10_eisriese");
  const riese = lebend(b.z).find((u) => u.typ === "eisriese");
  wahr(riese && riese.heim === "riesengrab", "Eisriese wacht im Riesengrab");
  wahr(b.z.freigeschaltet.speertraeger >= 1, "Speerträger aus Mission 9");
  wahr(!Object.values(b.z.bebaut).flat().some((x) => x?.typ === "handelsposten"), "M10 beginnt von 0 (keine Startsiedlung mehr, seit 20.12.2026)");
  gleich(b.z.freigeschaltet.handelsposten, 2, "Handelsposten Stufe 2 bleibt freigeschaltet");
  gleich(b.z.besitz.rabenwacht, "gegner", "Rabenwacht gehört wieder dem Rabenclan (kein Startbesitz)");
  const zb = b.m.ziele.find((x) => x.art === "besiegen");
  b.z.mission.besiegt.eisriese = 1;
  gleich(MI.zielStatus(b.karte, b.z, zb).ok, true);
});
