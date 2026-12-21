// Filmszene im Spiel (Prototyp, Mission 1): Zeitplan, Kamera, Figuren, Sprechblasen, Drehbuch-Format.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import * as F from "../src/logik/filmszene.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import * as MI from "../src/logik/mission.js";
import { t, tx, spracheFestlegen } from "../src/sprache.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const DREH = lies("../src/daten/filmszenen.json");
const K = lies("../src/daten/kampagne.json");
const T = lies("../src/daten/gebietsthemen.json");
const m1 = MI.missionNach(K, "m1_ankunft");
const def = MI.missionsKarte(K, "m1_ankunft", lies("../src/daten/karten/" + m1.karte + ".json"));
const karte = erzeugeKarte(def, T);
const ids = karte.gebiete.map((g) => g.id);
const hilfen = { mitte: (id) => { const g = karte.gebiete.find((q) => q.id === id); return g ? { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 } : null; }, echt: () => ({ x: 22.5, y: 23.5 }) };
const nahe = (a, b, eps = 1e-6, w = "") => wahr(Math.abs(a - b) <= eps, w + " " + a + " ≠ " + b);

console.log("Filmszene im Spiel (Prototyp):");

test("Drehbuch: Mission 1 hat Anfang und Ende, beide ohne Fehler (Pflichtfelder, Gebiete gibt es in der Karte)", () => {
  const sz = DREH.szenen.m1_ankunft;
  wahr(sz && sz.anfang && sz.ende, "anfang + ende");
  gleich(F.pruefeSzene(sz.anfang, ids, "anfang"), []);
  gleich(F.pruefeSzene(sz.ende, ids, "ende"), []);
});

test("Drehbuch: nur bekannte Missionen, Szenen verweisen nur auf Gebiete der Karte der Mission", () => {
  for (const mid of Object.keys(DREH.szenen)) wahr(MI.missionNach(K, mid), "Mission " + mid);
  const gebiete = new Set();
  const sammle = (o) => { if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { if (k === "gebiet" && typeof v === "string") gebiete.add(v); else sammle(v); } };
  sammle(DREH.szenen);
  wahr(gebiete.size >= 2);
  for (const g of gebiete) wahr(ids.includes(g), "Gebiet " + g);
});

test("Länge: Anfang 15–40 s, Ende 10–25 s", () => {
  const a = F.zeitplan(DREH.szenen.m1_ankunft.anfang), e = F.zeitplan(DREH.szenen.m1_ankunft.ende);
  wahr(a.dauer >= 15 && a.dauer <= 40, "Anfang " + a.dauer);
  wahr(e.dauer >= 10 && e.dauer <= 25, "Ende " + e.dauer);
});

test("Texte: 2–3 Sätze am Anfang, 1–2 am Ende, jede Sprechblase zweisprachig und mit Feld stimme", () => {
  const bl = (s) => s.schritte.filter((x) => x.sprechblase).map((x) => x.sprechblase);
  const a = bl(DREH.szenen.m1_ankunft.anfang), e = bl(DREH.szenen.m1_ankunft.ende);
  wahr(a.length >= 2 && a.length <= 3, "Anfang " + a.length);
  wahr(e.length >= 1 && e.length <= 2, "Ende " + e.length);
  for (const b of [...a, ...e]) { wahr(b.text.length > 10 && b.text_en.length > 10, b.text); wahr("stimme" in b, "Feld stimme"); wahr(b.wer === "jarl"); wahr(b.text !== b.text_en); }
  spracheFestlegen("en"); gleich(tx(a[0], "text"), a[0].text_en); spracheFestlegen("de"); gleich(tx(a[0], "text"), a[0].text);
});

test("Der Gegner flieht in Mission 1 aus einem Gebiet, in dem es Gegner gibt (Grauer Bruch: Frostkriecher)", () => {
  const g = DREH.szenen.m1_ankunft.ende.schritte.find((s) => s.gegner).gegner;
  const gb = def.gebiete.find((x) => x.id === g.gebiet);
  wahr(gb.eroberung.gegner.includes(g.art), "Gegnerart passt zum Gebiet");
  wahr(m1.ziele.some((z) => z.gebiet === g.gebiet), "Gebiet ist Missionsziel");
});

test("Zeitplan: nacheinander, mit = gleichzeitig, ab = absolut; Dauer = Ende des letzten Schritts", () => {
  const p = F.zeitplan({ schritte: [{ warte: 2 }, { warte: 3 }, { warte: 1, mit: true }, { warte: 1, ab: 10 }] });
  gleich(p.schritte.map((s) => [s.start, s.ende]), [[0, 2], [2, 5], [2, 3], [10, 11]]);
  gleich(p.dauer, 11);
  gleich(F.zeitplan({ schritte: [] }).dauer, 0);
  // der Schritt nach einem Schritt „mit“ wartet auf ALLE bisherigen Schritte
  const q = F.zeitplan({ schritte: [{ warte: 4 }, { warte: 1, mit: true }, { warte: 1 }] });
  gleich(q.schritte[2].start, 4);
});

test("Schrittdauer: kamera = dauer + halte, figuren = dauer + (n−1)·versatz, gegner = zögern + dauer + …", () => {
  gleich(F.schrittDauer({ kamera: { dauer: 3, halte: 1 } }), 4);
  nahe(F.schrittDauer({ figuren: { anzahl: 5, dauer: 5, versatz: 0.5 } }), 7);
  nahe(F.schrittDauer({ figuren: { anzahl: 1, dauer: 5 } }), 5);
  nahe(F.schrittDauer({ gegner: { anzahl: 5, zoegern: 1, dauer: 4 } }), 5.48);
  gleich(F.schrittDauer({ sprechblase: { dauer: 3.5 } }), 3.5);
});

test("Interpolation: weich(0)=0, weich(1)=1, in der Mitte 0,5, nie außerhalb 0..1", () => {
  gleich(F.weich(0), 0); gleich(F.weich(1), 1); nahe(F.weich(0.5), 0.5); gleich(F.weich(-3), 0); gleich(F.weich(7), 1);
  let vor = -1; for (let i = 0; i <= 20; i++) { const w = F.weich(i / 20); wahr(w >= vor); vor = w; }
});

test("Kamera: Start, Fahrt mit weichem Verlauf (Zoom logarithmisch), Halten, sofortiger Sprung bei dauer 0", () => {
  const p = F.zeitplan({ schritte: [{ kamera: { punkt: [10, 10], zoom: 2, dauer: 0 } }, { kamera: { punkt: [20, 30], zoom: 4, dauer: 4 } }] });
  const start = { x: 0, y: 0, zoom: 1 };
  gleich(F.kameraBei(p, -1, start, hilfen), start);
  const a = F.kameraBei(p, 0, start, hilfen); gleich([a.x, a.y, a.zoom], [10, 10, 2]);
  const m = F.kameraBei(p, 2, start, hilfen); nahe(m.x, 15); nahe(m.y, 20); nahe(m.zoom, Math.sqrt(8), 1e-9, "Zoom in der Mitte = geometrisches Mittel");
  const e = F.kameraBei(p, 4, start, hilfen); gleich([e.x, e.y, e.zoom], [20, 30, 4]);
  gleich(F.kameraBei(p, 99, start, hilfen), { x: 20, y: 30, zoom: 4 });
  for (let t = 0; t < 4; t += 0.25) { const k = F.kameraBei(p, t, start, hilfen), k2 = F.kameraBei(p, t + 0.25, start, hilfen); wahr(k2.x >= k.x && k2.zoom >= k.zoom, "monoton bei " + t); }
});

test("Kamera: Gebiet = Mitte des Gebiets, echt = wo der Jarl steht, versatz verschiebt", () => {
  const p = F.zeitplan({ schritte: [{ kamera: { gebiet: "espenwald", zoom: 2, dauer: 0 } }, { kamera: { echt: "jarl", versatz: [1, -1], zoom: 3, dauer: 0 }, ab: 1 }] });
  const g = karte.gebiete.find((q) => q.id === "espenwald");
  const a = F.kameraBei(p, 0.5, { x: 0, y: 0, zoom: 1 }, hilfen); gleich([a.x, a.y], [g.mitte.x + 0.5, g.mitte.y + 0.5]);
  const b = F.kameraBei(p, 1.5, { x: 0, y: 0, zoom: 1 }, hilfen); gleich([b.x, b.y, b.zoom], [23.5, 22.5, 3]);
  // unbekanntes Ziel: Kamera bleibt stehen statt zu springen
  const u = F.zeitplan({ schritte: [{ kamera: { gebiet: "gibtsnicht", zoom: 2, dauer: 0 } }] });
  gleich(F.kameraBei(u, 1, { x: 5, y: 6, zoom: 1 }, hilfen), { x: 5, y: 6, zoom: 2 });
});

test("Figuren: erscheinen gestaffelt, laufen von A nach B (gehen), bleiben dort stehen; Jarl genau am Ziel", () => {
  const p = F.zeitplan({ schritte: [
    { figuren: { art: "jarl", anzahl: 1, von: { punkt: [0, 0] }, nach: { punkt: [10, 4] }, dauer: 5 } },
    { figuren: { art: "siedler", anzahl: 3, von: { punkt: [0, 0] }, nach: { punkt: [10, 4] }, dauer: 5, versatz: 1, streuung: 1.5 }, mit: true },
  ] });
  gleich(F.figurenBei(p, -0.1, hilfen).length, 0);
  let f = F.figurenBei(p, 0.1, hilfen); gleich(f.length, 2, "Jarl + erster Siedler da"); gleich(f.every((q) => q.pose === "gehen"), true);
  f = F.figurenBei(p, 2.5, hilfen); gleich(f.length, 4);
  const jarl2 = f.find((q) => q.art === "jarl"); nahe(jarl2.x, 5); nahe(jarl2.y, 2);
  f = F.figurenBei(p, 20, hilfen); gleich(f.length, 4); gleich(f.every((q) => q.pose === "stehen"), true);
  const j = f.find((q) => q.art === "jarl"); gleich([j.x, j.y], [10, 4]);
  for (const s of f.filter((q) => q.art === "siedler")) wahr(Math.hypot(s.x - 10, s.y - 4) <= 1.5 + 1e-9, "Siedler im Ring um das Ziel");
  gleich(new Set(f.map((q) => q.id)).size, 4, "ids eindeutig");
  gleich(f.find((q) => q.art === "jarl").blick, "rechts", "Blick nach rechts (Iso: x−y wächst)");
});

test("Figuren: Blickrichtung folgt dem Weg auf dem Bildschirm (Iso: x−y)", () => {
  const nach = (von, ziel) => F.figurenBei(F.zeitplan({ schritte: [{ figuren: { art: "jarl", anzahl: 1, von: { punkt: von }, nach: { punkt: ziel }, dauer: 2 } }] }), 1, hilfen)[0].blick;
  gleich(nach([0, 0], [10, 0]), "rechts"); gleich(nach([10, 0], [0, 0]), "links"); gleich(nach([0, 0], [0, 10]), "links");
});

test("Figuren: dieselbe Szene ergibt auf jedem Gerät dieselben Positionen (fester Zufall)", () => {
  const sz = DREH.szenen.m1_ankunft.anfang, p = F.zeitplan(sz);
  gleich(F.figurenBei(p, 12, hilfen), F.figurenBei(F.zeitplan(JSON.parse(JSON.stringify(sz))), 12, hilfen));
});

test("Gegner fliehen: stehen erst da (zögern), rennen dann zum Ziel, blenden aus, sind am Ende weg", () => {
  const p = F.zeitplan({ schritte: [{ gegner: { verhalten: "flieht", gebiet: "grauer_bruch", nach: { gebiet: "frostsenke" }, art: "frostkriecher", anzahl: 4, zoegern: 1, dauer: 4 } }] });
  let f = F.figurenBei(p, 0.5, hilfen); gleich(f.length, 4); gleich(f.every((q) => q.pose === "stehen" && !q.flucht), true);
  const mitte = hilfen.mitte("grauer_bruch");
  for (const q of f) wahr(Math.hypot(q.x - mitte.x, q.y - mitte.y) < 2.5, "am Bruch");
  f = F.figurenBei(p, 3, hilfen); wahr(f.some((q) => q.flucht && q.pose === "gehen"), "rennen");
  const ziel = hilfen.mitte("frostsenke");
  const d0 = Math.hypot(mitte.x - ziel.x, mitte.y - ziel.y), d3 = Math.hypot(f[0].x - ziel.x, f[0].y - ziel.y); wahr(d3 < d0, "näher am Ziel");
  gleich(F.figurenBei(p, 20, hilfen).length, 0, "am Ende weg");
  wahr(F.figurenBei(p, 5.3, hilfen).every((q) => q.alpha < 1), "blenden aus");
});

test("Sprechblase: nur im Zeitfenster, blendet ein/aus, Text wird getippt", () => {
  const p = F.zeitplan({ schritte: [{ warte: 2 }, { sprechblase: { wer: "jarl", text: "Hallo Welt, wir bauen hier.", text_en: "Hello", dauer: 4 } }] });
  gleich(F.sprechblaseBei(p, 1.9), null); gleich(F.sprechblaseBei(p, 6.1), null);
  nahe(F.sprechblaseBei(p, 2.0).alpha, 0); gleich(F.sprechblaseBei(p, 3.5).alpha, 1); wahr(F.sprechblaseBei(p, 5.95).alpha < 0.5);
  wahr(F.sprechblaseBei(p, 2.2).anteil < 1, "noch am Tippen"); gleich(F.sprechblaseBei(p, 4).anteil, 1); gleich(F.sprechblaseBei(p, 4).wer, "jarl");
  gleich(F.sprechblaseBei(p, 4).stimme, null);
});

test("Letterbox: fährt am Anfang ein, am Ende aus, dazwischen voll", () => {
  const p = F.zeitplan({ schritte: [{ warte: 10 }] });
  gleich(F.letterboxBei(p, 0), 0); gleich(F.letterboxBei(p, 5), 1); gleich(F.letterboxBei(p, 10), 0); nahe(F.letterboxBei(p, F.BLENDE_S / 2), 0.5);
  wahr(F.letterboxBei(p, 9.5) < 1 && F.letterboxBei(p, 9.5) > 0);
  gleich(F.istFertig(p, 9.99), false); gleich(F.istFertig(p, 10), true);
});

test("Prüfung erkennt Fehler: fehlendes Gebiet, fehlender englischer Text, zwei Arten in einem Schritt, Sprecher ohne Figur", () => {
  const f = (schritte) => F.pruefeSzene({ schritte }, ids);
  wahr(f([{ kamera: { gebiet: "nirgendwo", zoom: 2, dauer: 1 } }]).some((x) => /nirgendwo/.test(x)));
  wahr(f([{ sprechblase: { wer: "jarl", text: "Hallo", dauer: 2 } }]).some((x) => /text_en/.test(x)));
  wahr(f([{ warte: 1, kamera: { punkt: [1, 1], zoom: 1, dauer: 1 } }]).length > 0);
  wahr(f([{ sprechblase: { wer: "jarl", text: "A", text_en: "B", dauer: 2 } }]).some((x) => /keinem figuren/.test(x)));
  wahr(f([{ figuren: { art: "drache", anzahl: 1, von: { punkt: [1, 1] }, nach: { punkt: [2, 2] }, dauer: 1 } }]).some((x) => /unbekannt/.test(x)));
  wahr(f([{ kamera: { punkt: [1], zoom: 1, dauer: 1 } }]).length > 0);
  wahr(F.pruefeSzene({ schritte: [] }, ids).length > 0);
});

test("Mission 1: die Szene ändert die Spieldaten nicht (Kampagne und Karte unverändert geladen, keine Szene in anderen Missionen)", () => {
  gleich(Object.keys(DREH.szenen), ["m1_ankunft"]);
  gleich(m1.id, "m1_ankunft");
  wahr(m1.film.length > 0, "gezeichneter Film bleibt");
});

test("Quelltext: Filmszene standardmäßig an, abschaltbar mit ?filmszene=0 bzw. localStorage 0", () => {
  const q = readFileSync(new URL("../src/darstellung/heerfahrt.js", import.meta.url), "utf8");
  wahr(/if \(!filmszeneModus \|\| !mission/.test(q), "filmszeneSpielen prüft den Schalter");
  wahr(/ende\.art === "sieg" && filmszeneModus && !endeSzeneGezeigt/.test(q), "Ende nur mit Schalter");
  wahr(/if \(!filmszeneModus\) filmszeneModus = "1";/.test(q), "Standard: an");
  wahr(/if \(filmszeneModus === "0"\) filmszeneModus = "";/.test(q), "0 schaltet ab");
  wahr(/g === "0" \|\| g === "1"/.test(q), "gemerkte Wahl im Browser wird beachtet");
});
test("Reihenfolge: gezeichneter Film → Filmszene → Einsatzbesprechung → Los (Filmszene vor der Besprechung)", () => {
  const q = readFileSync(new URL("../src/darstellung/heerfahrt.js", import.meta.url), "utf8");
  const i = q.indexOf("const besprechung = async () => {");
  wahr(i > 0, "besprechung ist async");
  const teil = q.slice(i, i + 600);
  wahr(teil.indexOf('await filmszeneSpielen("anfang")') >= 0 && teil.indexOf('await filmszeneSpielen("anfang")') < teil.indexOf("zeigeEinsatz("), "Filmszene vor zeigeEinsatz");
  wahr(!/onLos: async/.test(teil), "Los startet direkt das Spiel");
});

test("Sprechblasen bleiben lange genug stehen: Eintippen + Lesezeit (ca. 18 Zeichen/s) + 1,5 s, in DE und EN (Sebastian: Texte zu schnell weg)", () => {
  const D = JSON.parse(readFileSync(new URL("../src/daten/filmszenen.json", import.meta.url), "utf8"));
  for (const [mid, szenen] of Object.entries(D.szenen)) for (const [w, sz] of Object.entries(szenen)) {
    const plan = F.zeitplan(sz);
    const blasen = plan.schritte.filter((s) => s.schritt && s.schritt.sprechblase || s.sprechblase);
    for (const s of sz.schritte.filter((x) => x.sprechblase)) {
      const b = s.sprechblase, n = Math.max((b.text || "").length, (b.text_en || "").length);
      const noetig = n * 0.028 + n / 18 + 1.5;
      wahr(b.dauer >= noetig, mid + " " + w + ": „" + b.text.slice(0, 30) + "…“ steht " + b.dauer + " s, braucht " + noetig.toFixed(1) + " s");
    }
    // Blasen überlappen sich nicht
    const z = sz.schritte.filter((x) => x.sprechblase && typeof x.ab === "number").map((x) => [x.ab, x.ab + x.sprechblase.dauer]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < z.length; i++) wahr(z[i][0] >= z[i - 1][1], mid + " " + w + ": Blase " + (i + 1) + " beginnt vor dem Ende der vorigen");
  }
});
