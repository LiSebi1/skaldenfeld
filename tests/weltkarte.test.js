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
// Entscheidung 17.12.2026 (Sebastian): Schiffe gibt es erst ab Akt 3 (Werft) – nach Akt 2 marschiert das Heer über Land durch
// eine schmale Klamm im Gebirgsriegel. Der Seeweg („anreise: see“) bleibt für später (Akt 3 → Insel in Akt 4).
const { seeweg } = await import("../src/darstellung/weltkarte.js");
test("Übergang zwischen Akten: zum Ziel (erster Ort bzw. Nebel), über Land; nach Akt 2 nur durch die Klamm im Gebirge", () => {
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
  const pruefe = (x) => {
    for (const t of x.abschnitte) {
      // an der Anlegestelle (Uferkante, geteilt mit dem Nachbarabschnitt) darf die Kurve das Wasser berühren
      const kanten = x.abschnitte.length > 1 ? x.abschnitte.flatMap((q, i) => [i ? q.punkte[0] : null, i < x.abschnitte.length - 1 ? q.punkte.at(-1) : null]).filter(Boolean) : [];
      const k = kurve(t.punkte).filter(([px, py]) => !kanten.some((e) => Math.hypot(px - e.x, py - e.y) <= 0.6)), nass = k.filter(([px, py]) => !land(px, py)).length;
      if (t.art === "land") gleich(nass, 0, x.von + " → " + x.nach + ": Landstück mit Punkten im Wasser");
      else wahr(nass >= k.length * 0.8, x.von + " → " + x.nach + ": Seestrecke liegt nur zu " + Math.round(100 * nass / k.length) + " % auf dem Meer");
    }
  };
  u.forEach(pruefe);
  for (const x of u) wahr(x.abschnitte.every((t) => t.art === "land"), x.von + " → " + x.nach + ": Landweg (noch keine Schiffe)");
  // Gebirgsriegel über die Landenge mit schmalem Pass: der Weg führt durch die Klamm, sonst gibt es keinen Landweg
  const riegel = K.welt.akte.find((a) => a.id === "akt2").gebirge[0], pass = riegel.pass;
  wahr(a12.punkte.some((p) => Math.hypot(p.x - pass.x, p.y - pass.y) <= 2), "der Weg führt durch die Klamm");
  const verbunden = (sx, sy, zx, zy, zu = () => false) => {
    const seen = new Uint8Array(gel.W * gel.H), q = [sy * gel.W + sx]; seen[q[0]] = 1;
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % gel.W, y = (i / gel.W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * gel.W + nx;
        if (nx < 0 || ny < 0 || nx >= gel.W || ny >= gel.H || seen[j] || gel.f[j] < 0.12 || gel.sperre[j] || zu(nx, ny)) continue;
        seen[j] = 1; q.push(j);
      }
    }
    return !!seen[zy * gel.W + zx];
  };
  gleich(verbunden(Math.floor(m5.x), Math.floor(m5.y), Math.floor(m6.x), Math.floor(m6.y)), true, "durch die Klamm kommt man nach Akt 2");
  const passZu = (x, y) => Math.hypot(x + 0.5 - pass.x, y + 0.5 - pass.y) <= pass.breite + 2.5;
  gleich(verbunden(Math.floor(m5.x), Math.floor(m5.y), Math.floor(m6.x), Math.floor(m6.y), passZu), false, "ohne die Klamm: kein Landweg (Gebirge geschlossen)");
  const passKacheln = [];
  for (let y = Math.floor(pass.y) - 3; y <= Math.floor(pass.y) + 3; y++) for (let x = Math.floor(pass.x) - 3; x <= Math.floor(pass.x) + 3; x++) if (gel.f[y * gel.W + x] >= 0.12 && !gel.sperre[y * gel.W + x] && Math.abs(y + 0.5 - riegel.von.y) < 1) passKacheln.push(x);
  wahr(passKacheln.length >= 1 && passKacheln.length <= 4, "die Klamm ist schmal (" + passKacheln.length + " Kacheln breit im Kamm)");
  for (const t of a12.abschnitte) if (t.art === "land") for (const p of t.punkte) wahr(!gel.sperre[Math.floor(p.y) * gel.W + Math.floor(p.x)], "Landstück läuft nicht übers Gebirge");
  // Akt 2 noch im Nebel: der Weg führt verblassend über Land Richtung seiner Mitte
  const w1 = weltStand(K, kamp(Object.fromEntries(alle.slice(0, 5).map((m) => [m.id, { sterne: 1, ruhm: 10 }]))));
  const n12 = aktUebergaenge(K.welt, gel, w1).find((x) => x.von === "akt1");
  gleich(w1.akte[1].zustand, "nebel"); gleich(n12?.nebel, true, "in den Nebel");
  pruefe(n12); gleich(n12.abschnitte.map((t) => t.art).join(","), "land", "auch in den Nebel über Land");
  // Seeweg für später (Akt 3 → 4): an Land zur Küste, übers Meer, an Land weiter – hier am Beispiel Gluttal → Nebelfjord
  const sw = seeweg(gel, { x: m5.x, y: m5.y }, { x: m6.x, y: m6.y });
  gleich(sw.map((t) => t.art).join(","), "land,see,land", "Seeweg: Land, See, Land");
  pruefe({ von: "Gluttal", nach: "Nebelfjord (Seeweg)", abschnitte: sw });
  // kein Weg in den Nebel, solange der letzte Ort des Akts noch gesperrt ist (Akt 2 mit nur M6 geschafft: Eisriese gesperrt)
  gleich(u.some((x) => x.von === "akt2"), false, "kein Nebelweg quer durch Akt 2");
  const w2 = weltStand(K, kamp(Object.fromEntries(alle.map((m) => [m.id, { sterne: 3, ruhm: 80 }]))));
  if (w2.akte[2].zustand === "nebel") { const n23 = aktUebergaenge(K.welt, gel, w2).find((x) => x.von === "akt2" && x.nebel); wahr(!!n23, "Akt 2 fertig: Weg in den Nebel von Akt 3"); pruefe(n23); wahr(n23.abschnitte.every((t) => t.art === "land"), "Akt 3: Landweg"); }
});

// Wunsch 17.12.2026: „Akt 4 als Insel, Akt 5 auch eine separate Insel – von 3 auf 4 und von 4 auf 5 mit dem Schiff“
test("Akt 4 und Akt 5 sind eigene Inseln (nur per Schiff): Festland 1–3, Seeweg 3 → 4 und 4 → 5", () => {
  const gel = weltGelaende(K.welt), W = gel.W, H = gel.H, land = (i) => gel.f[i] >= 0.12;
  const masse = new Int32Array(W * H).fill(-1);
  let n = 0;
  for (let s = 0; s < W * H; s++) {
    if (masse[s] >= 0 || !land(s)) continue;
    const q = [s]; masse[s] = n;
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * W + nx;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && masse[j] < 0 && land(j)) { masse[j] = n; q.push(j); }
      }
    }
    n++;
  }
  const akt = (id) => K.welt.akte.find((a) => a.id === id), von = (a) => masse[Math.floor(a.mitte.y) * W + Math.floor(a.mitte.x)];
  const [m1, m2, m3, m4, m5] = ["akt1", "akt2", "akt3", "akt4", "akt5"].map((id) => von(akt(id)));
  wahr([m1, m2, m3, m4, m5].every((x) => x >= 0), "jede Akt-Mitte liegt auf Land");
  wahr(m1 === m2 && m2 === m3, "Akt 1–3: ein Festland");
  wahr(m4 !== m3 && m4 !== m5 && m5 !== m3, "Akt 4 und Akt 5: je eine eigene Insel");
  gleich([akt("akt4").anreise, akt("akt5").anreise], ["see", "see"]);
  for (const a of K.welt.akte) for (const o of a.orte || []) wahr(land(Math.floor(o.y) * W + Math.floor(o.x)), a.id + ": Ort „" + o.name + "“ liegt auf Land");
  for (const [a, b] of [["akt3", "akt4"], ["akt4", "akt5"]]) {
    const sw = seeweg(gel, akt(a).mitte, akt(b).mitte);
    gleich(sw?.map((t) => t.art).join(","), "land,see,land", a + " → " + b + ": an Land zur Küste, übers Meer, an Land weiter");
  }
});

// Meldung 17.12.2026: „Was ist das? Ein Fluss ins Meer?“ – ein Fjord-Arm wurde nach innen breiter und reichte zwischen die
// Orte von Akt 2; der Weg „Silber für Speere“ → „Der Eisriese“ lief übers Wasser.
test("Wege zwischen den Orten eines Akts laufen nie übers Wasser; Fjorde laufen nach innen schmal aus", () => {
  const gel = weltGelaende(K.welt), land = (x, y) => gel.f[Math.floor(y) * gel.W + Math.floor(x)] >= 0.12;
  const w = weltStand(K, kamp(Object.fromEntries(alleMissionen(K).map((m) => [m.id, { sterne: 3, ruhm: 80 }]))));
  let wege = 0;
  for (const a of w.akte) {
    const st = w.stationen.filter((s) => s.akt === a.id).sort((x, y) => x.nr - y.nr);
    for (let i = 0; i + 1 < st.length; i++) {
      const p0 = st[Math.max(0, i - 1)], p1 = st[i], p2 = st[i + 1], p3 = st[Math.min(st.length - 1, i + 2)];
      let nass = 0;
      for (let j = 0; j <= 14; j++) {
        const q = j / 14, q2 = q * q, q3 = q2 * q, c = (k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * q + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * q2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * q3);
        if (!land(c("x"), c("y"))) nass++;
      }
      gleich(nass, 0, p1.id + " → " + p2.id + ": Punkte im Wasser");
      wege++;
    }
  }
  wahr(wege >= 8, "alle Wege geprüft: " + wege);
});

// Meldung 17.12.2026: „Die Fjorde sollen ins Land gehen – jetzt sieht es aus, als wäre im Meer ein Fluss“: der Fjord-Arm zog
// draußen im offenen Meer eine tiefe, dunkle Rinne. Messung: tiefste Stelle quer zur Fjord-Linie gegen das Wasser daneben.
test("Fjorde schneiden nur ins Land: im offenen Meer keine Rinne entlang der Fjord-Linie", () => {
  const gel = weltGelaende(K.welt), W = gel.W, f = (x, y) => gel.f[Math.floor(y) * W + Math.floor(x)];
  let groesste = 0, gemessen = 0;
  for (const a of K.welt.akte) if (a.biom === "fjord") for (const ang of [0.0, 0.85, 4.0, 5.2]) {
    const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
    for (let t = 0.75; t <= 1.9; t += 0.05) {
      const cx = a.mitte.x + dx * a.radius * t, cy = a.mitte.y + dy * a.radius * t;
      if (cx < 2 || cy < 2 || cx > W - 3 || cy > W - 3) continue;
      let tief = 9; const rand = [];
      for (let o = -7; o <= 7; o += 0.5) tief = Math.min(tief, f(cx + nx * o, cy + ny * o));
      for (const o of [-12, -11, -10, 10, 11, 12]) rand.push(f(cx + nx * o, cy + ny * o));
      if (rand.some((v) => v >= 0.12) || tief >= 0.12) continue;   // nur offenes Meer
      groesste = Math.max(groesste, rand.reduce((s, v) => s + v, 0) / rand.length - tief); gemessen++;
    }
  }
  wahr(gemessen >= 20, "genug Messpunkte im offenen Meer: " + gemessen);
  wahr(groesste < 0.3, "keine Rinne: " + groesste.toFixed(2) + " (natürliche Unebenheit ohne Fjord ≈ 0,37; vorher 1,15)");
});

// Meldung 26.12.2026: Der weiße Weg vom Eisriesen in den Nebel lag auf dem gelben Weg 9 → 10 und lief durch Schild 9
test("Weg zum nächsten Akt läuft nicht durch andere Orte und nicht auf den Wegen dazwischen; Akt 1 → 2 bleibt wie er war", () => {
  const gel = weltGelaende(K.welt), alle = alleMissionen(K), S = K.welt.stationen, w = weltStand(K, kamp(Object.fromEntries(alle.map((m) => [m.id, { sterne: 3, ruhm: 80 }])))), u = aktUebergaenge(K.welt, gel, w);
  const strecke = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k); };
  const n = u.find((x) => x.von === "akt2"), start = n.punkte[0]; gleich([start.x, start.y], [S.m10_eisriese.x, S.m10_eisriese.y]);
  const orte = w.stationen.filter((s) => s.id !== "m10_eisriese");
  for (const p of n.punkte) for (const o of orte) wahr(Math.hypot(p.x - o.x, p.y - o.y) >= 6, "zu nah an " + o.id + " bei " + p.x + "/" + p.y);
  for (const p of n.punkte.filter((q) => Math.hypot(q.x - start.x, q.y - start.y) > 6)) wahr(strecke(p, S.m9_silber, S.m10_eisriese) >= 3, "auf dem gelben Weg bei " + p.x + "/" + p.y);
  gleich(u.find((x) => x.von === "akt1").punkte.map((p) => Math.round(p.x) + "," + Math.round(p.y)).slice(0, 4), ["99,129", "102,126", "105,123", "108,120"]);
});
