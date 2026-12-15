// Weltkarte der Kampagne: 5 Akte, offene Akte zeigen ihre Stationen, künftige liegen im Nebel
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { weltStand, alleMissionen, missionOffen, sterneSumme } from "../src/logik/mission.js";

const K = JSON.parse(readFileSync(new URL("../src/daten/kampagne.json", import.meta.url), "utf8"));
const kamp = (fertig = {}) => ({ version: 1, clanRuhm: 0, missionen: fertig });
const K1 = { ...K, heerfahrten: K.heerfahrten.filter((h) => h.id === "espenhain") };   // nur Heerfahrt 1 – Grundlage für Test-Akte

console.log("Weltkarte der Kampagne:");

test("Die Welt hat 5 Akte, jede Mission eine Station auf der Karte (innerhalb der Welt, in ihrem Akt)", () => {
  gleich(K.welt.akte.length, 5);
  gleich(K.welt.akte.map((a) => a.nr).join(","), "1,2,3,4,5");
  for (const m of alleMissionen(K)) {
    const s = K.welt.stationen[m.id];
    wahr(!!s, "Station für " + m.id);
    wahr(s.x > 0 && s.y > 0 && s.x < K.welt.breite && s.y < K.welt.hoehe, m.id + " liegt in der Welt");
    const a = K.welt.akte.find((x) => x.heerfahrt === m.heerfahrt);
    wahr(!!a, "Akt für Heerfahrt " + m.heerfahrt);
    wahr(Math.hypot(s.x - a.mitte.x, s.y - a.mitte.y) <= a.radius, m.id + " liegt in seinem Akt");
  }
});

test("Neuer Spieler: Akt 1 offen (Mission 1 aktuell, Rest gesperrt), Akt 2–5 im Nebel ohne Stationen", () => {
  const w = weltStand(K, kamp());
  gleich(w.akte.map((a) => a.zustand).join(","), "offen,nebel,nebel,nebel,nebel");
  gleich(w.aktuell, "m1_ankunft");
  const st = Object.fromEntries(w.stationen.map((s) => [s.id, s]));
  gleich(st.m1_ankunft.zustand, "offen"); wahr(st.m1_ankunft.aktuell);
  gleich(st.m2_kupferhang.zustand, "gesperrt");
  wahr(w.stationen.every((s) => s.akt === "akt1"), "nur Stationen offener Akte");
  gleich(w.akte[0].fertig, 0); gleich(w.akte[0].gesamt, 5);
  wahr(w.akte[2].name && w.akte[2].untertitel, "Name des Nebel-Akts sichtbar");
});

test("Nach 3 Missionen: Sterne und Fortschritt stimmen, Mission 4 ist die aktuelle", () => {
  const w = weltStand(K, kamp({ m1_ankunft: { sterne: 2, ruhm: 90 }, m2_kupferhang: { sterne: 3, ruhm: 150 }, m3_rabenfels: { sterne: 1, ruhm: 60 } }));
  const st = Object.fromEntries(w.stationen.map((s) => [s.id, s]));
  gleich(st.m1_ankunft.zustand + st.m1_ankunft.sterne, "fertig2");
  gleich(st.m2_kupferhang.sterne, 3);
  gleich(st.m4_frostpass.zustand, "offen"); wahr(st.m4_frostpass.aktuell);
  gleich(st.m5_gluttal.zustand, "gesperrt");
  gleich(w.aktuell, "m4_frostpass");
  gleich(w.akte[0].fertig, 3);
});

test("Alles geschafft: letzte Mission bleibt die aktuelle; ein Akt ohne Missionen bleibt im Nebel", () => {
  const alle = Object.fromEntries(alleMissionen(K).map((m) => [m.id, { sterne: 3, ruhm: 200 }]));
  const w = weltStand(K, kamp(alle));
  gleich(w.aktuell, alleMissionen(K).at(-1).id);
  gleich(w.akte[0].fertig, w.akte[0].gesamt);
  // Akt 2 bekommt eine Heerfahrt mit einer Mission → offen, sobald Akt 1 fertig ist; vorher Nebel
  const K2 = { ...K, heerfahrten: [...K1.heerfahrten, { id: "hrafnkels_rache", name: "Hrafnkels Rache", missionen: [{ id: "m6_test", nr: 6, titel: "Test", karte: "x", ziele: [] }] }],
    welt: { ...K.welt, stationen: { ...K.welt.stationen, m6_test: { x: K.welt.akte[1].mitte.x, y: K.welt.akte[1].mitte.y, gepraege: "fjord" } } } };
  const w2 = weltStand(K2, kamp(alle));
  gleich(w2.akte[1].zustand, "offen");
  gleich(w2.aktuell, "m6_test");
  wahr(w2.stationen.some((s) => s.id === "m6_test" && s.akt === "akt2" && s.zustand === "offen"), "Station in Akt 2");
  const w3 = weltStand(K2, kamp({}));
  gleich(w3.akte[1].zustand, "nebel");
  wahr(!w3.stationen.some((s) => s.id === "m6_test"), "gesperrter Akt zeigt keine Stationen");
});

test("Jeder Akt im Nebel wirbt mit einer Vorschau (Text + Neuerungen), Ortsnamen haben eine feste Lage", () => {
  for (const a of K.welt.akte.filter((x) => x.nr > 1)) {
    wahr(a.vorschau?.text?.length > 10, a.id + " hat Vorschau-Text");
    wahr(a.vorschau.neu?.length >= 1, a.id + " zeigt Neuerungen");
    for (const n of a.vorschau.neu) wahr(n.icon && n.name && n.text, a.id + ": " + JSON.stringify(n));
    for (const o of a.orte || []) wahr(typeof o.name === "string" && o.x > 0 && o.y > 0, a.id + " Ort " + JSON.stringify(o));
  }
});

// Kampagne mit einem zweiten Akt (Hrafnkels Rache) zum Testen der Sterne-Bedingung
const mitAkt2 = () => ({ ...K, heerfahrten: [...K1.heerfahrten, { id: "hrafnkels_rache", name: "Hrafnkels Rache", missionen: [
    { id: "m6_test", nr: 6, titel: "Test 6", karte: "x", ziele: [] }, { id: "m7_test", nr: 7, titel: "Test 7", karte: "x", ziele: [] }] }],
  welt: { ...K.welt, stationen: { ...K.welt.stationen, m6_test: { x: K.welt.akte[1].mitte.x, y: K.welt.akte[1].mitte.y }, m7_test: { x: K.welt.akte[1].mitte.x + 2, y: K.welt.akte[1].mitte.y } } } });
const akt1 = (sterne) => Object.fromEntries(alleMissionen(K1).map((m, i) => [m.id, { sterne: sterne[i], ruhm: 100 }]));

test("Sterne: Akt 1 fertig, aber zu wenig Sterne → Akt 2 bleibt zu; mit genug Sternen startet seine erste Mission", () => {
  const K2 = mitAkt2(), noetig = K2.welt.akte[1].sterne_noetig;
  wahr(noetig > 5 && noetig <= 15, "Akt 2 verlangt Sterne aus Akt 1 (1–15): " + noetig);
  const wenig = kamp(akt1([1, 1, 1, 1, 1]));
  gleich(sterneSumme(wenig), 5);
  gleich(missionOffen(K2, wenig, "m6_test"), false, "5 Sterne reichen nicht");
  const w = weltStand(K2, wenig);
  gleich(w.akte[1].zustand, "nebel");
  gleich(w.akte[1].sterneOk, false);
  gleich(w.aktuell, alleMissionen(K1).at(-1).id, "aktuell bleibt die letzte offene Mission (zum Sterne-Sammeln)");
  const genug = kamp(akt1([3, 2, 1, 1, 1]));
  gleich(missionOffen(K2, genug, "m6_test"), noetig <= 8, "8 Sterne");
  const voll = kamp(akt1([3, 3, 3, 3, 3]));
  gleich(missionOffen(K2, voll, "m6_test"), true);
  gleich(missionOffen(K2, voll, "m7_test"), false, "innerhalb des Akts: nur nach der Mission davor");
  const w2 = weltStand(K2, voll);
  gleich(w2.akte[0].sterne + "/" + w2.akte[0].sterneMax, "15/15");
  gleich(w2.akte[1].zustand, "offen"); gleich(w2.aktuell, "m6_test"); gleich(w2.sterne, 15);
});
