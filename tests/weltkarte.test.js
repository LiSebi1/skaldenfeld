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

// Meldung 17.12.2026 (iPhone, Weltkarte): „Dieser Weg/Übergang passt nicht“ – vom letzten Ort eines Akts lief eine gerade Kurve
// quer über das Meer Richtung Mitte des nächsten Akts und endete dort im Nichts.
const { weltGelaende, aktUebergaenge } = await import("../src/darstellung/weltkarte.js");   // pruef.js ist synchron → vorab laden
test("Übergang zwischen Akten: Landweg vom letzten Ort zum ersten Ort des offenen Akts (bzw. in den Nebel), nie übers Wasser", () => {
  const gel = weltGelaende(K.welt), land = (x, y) => gel.f[Math.floor(y) * gel.W + Math.floor(x)] >= 0.12;
  const kurve = (P) => {   // wie Weltkarte._kurve (Catmull-Rom), in Weltkoordinaten
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let j = 0; j < 14; j++) {
        const u = j / 14, u2 = u * u, u3 = u2 * u, c = (k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
        out.push([c("x"), c("y")]);
      }
    }
    return out;
  };
  const alle = alleMissionen(K), m5 = K.welt.stationen.m5_gluttal, m6 = K.welt.stationen.m6_nebelfjord;
  // Sebastians Stand: Akt 1 fertig, Akt 2 offen
  const w = weltStand(K, kamp(Object.fromEntries(alle.slice(0, 6).map((m) => [m.id, { sterne: 3, ruhm: 80 }]))));
  const u = aktUebergaenge(K.welt, gel, w);
  const a12 = u.find((x) => x.von === "akt1" && x.nach === "akt2");
  wahr(!!a12, "Übergang Akt 1 → Akt 2 vorhanden");
  gleich(a12.nebel, false, "Akt 2 ist offen: durchgehender Weg");
  gleich([a12.punkte[0].x, a12.punkte[0].y], [m5.x, m5.y], "beginnt am letzten Ort von Akt 1 (Gluttal)");
  gleich([a12.punkte.at(-1).x, a12.punkte.at(-1).y], [m6.x, m6.y], "endet am ersten Ort von Akt 2 (Nebelfjord)");
  gleich(a12.fertig, true, "Akt 1 geschafft: Weg in Gold");
  for (const x of u) {
    const nass = kurve(x.punkte).filter(([px, py]) => !land(px, py)).length;
    gleich(nass, 0, x.von + " → " + x.nach + ": Punkte der gezeichneten Kurve im Wasser");
  }
  // Akt 2 noch im Nebel: der Weg führt verblassend über Land Richtung seiner Mitte
  const w1 = weltStand(K, kamp(Object.fromEntries(alle.slice(0, 5).map((m) => [m.id, { sterne: 1, ruhm: 10 }]))));
  const n12 = aktUebergaenge(K.welt, gel, w1).find((x) => x.von === "akt1");
  gleich(w1.akte[1].zustand, "nebel"); gleich(n12?.nebel, true, "in den Nebel");
  gleich(kurve(n12.punkte).filter(([px, py]) => !land(px, py)).length, 0, "auch der Nebelweg nicht übers Wasser");
  // kein Weg in den Nebel, solange der letzte Ort des Akts noch gesperrt ist (Akt 2 mit nur M6 geschafft: Eisriese gesperrt)
  gleich(u.some((x) => x.von === "akt2"), false, "kein Nebelweg quer durch Akt 2");
  const w2 = weltStand(K, kamp(Object.fromEntries(alle.map((m) => [m.id, { sterne: 3, ruhm: 80 }]))));
  if (w2.akte[2].zustand === "nebel") wahr(aktUebergaenge(K.welt, gel, w2).some((x) => x.von === "akt2" && x.nebel), "Akt 2 fertig: Weg in den Nebel von Akt 3");
  // so sah es vorher aus: die gerade Linie vom Gluttal Richtung Akt-2-Mitte lief übers Meer
  let nassAlt = 0; const A2 = K.welt.akte[1].mitte;
  for (let t = 0; t <= 0.62; t += 0.01) if (!land(m5.x + (A2.x - m5.x) * t, m5.y + (A2.y - m5.y) * t)) nassAlt++;
  wahr(nassAlt > 5, "die alte Gerade kreuzt Wasser (" + nassAlt + " Punkte)");
});
