// Filmszene im Spiel (Akt 1: Mission 1 bis 5): Zeitplan, Kamera, Figuren, Sprechblasen, Drehbuch-Format.
// Die Drehbuch-Tests laufen generisch über ALLE Einträge in src/daten/filmszenen.json (je Mission die eigene Karte).
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import * as F from "../src/logik/filmszene.js";
import { erzeugeKarte, BODEN } from "../src/logik/gebietskarte.js";
import * as MI from "../src/logik/mission.js";
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen } from "../src/logik/armee.js";
import { t, tx, spracheFestlegen } from "../src/sprache.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const DREH = lies("../src/daten/filmszenen.json");
const K = lies("../src/daten/kampagne.json");
const T = lies("../src/daten/gebietsthemen.json");
const GD = lies("../src/daten/gebaeude.json");
const ED = lies("../src/daten/einheiten.json");
const MISSIONEN = Object.keys(DREH.szenen);
const ERWARTET = ["m1_ankunft", "m2_kupferhang", "m3_rabenfels", "m4_frostpass", "m5_gluttal"];   // Akt 1
// je Mission: Missionsdaten, zusammengeführte Karte (Gebiete mit Besitz/Gegnern), erzeugte Karte, Jarl-Startplatz
const W = {};
for (const mid of MISSIONEN) {
  const m = MI.missionNach(K, mid);
  const def = MI.missionsKarte(K, mid, lies("../src/daten/karten/" + m.karte + ".json"));
  const karte = erzeugeKarte(def, T);
  const z = neueWirtschaft(karte, def, GD); armeeAnlegen(karte, z, ED, T);
  const j = z.armee.einheiten.find((u) => u.typ === "jarl");
  const mitte = (id) => { const g = karte.gebiete.find((q) => q.id === id); return g ? { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 } : null; };
  W[mid] = { m, def, karte, ids: karte.gebiete.map((g) => g.id), jarl: { x: j.x, y: j.y }, hilfen: { mitte, echt: () => ({ x: j.x, y: j.y }) } };
}
const m1 = W.m1_ankunft.m, karte = W.m1_ankunft.karte, ids = W.m1_ankunft.ids, def = W.m1_ankunft.def;
const hilfen = { mitte: W.m1_ankunft.hilfen.mitte, echt: () => ({ x: 22.5, y: 23.5 }) };
const nahe = (a, b, eps = 1e-6, w = "") => wahr(Math.abs(a - b) <= eps, w + " " + a + " ≠ " + b);
const alleSzenen = () => MISSIONEN.flatMap((mid) => Object.entries(DREH.szenen[mid]).map(([w, sz]) => ({ mid, w, sz, name: mid + " " + w, ...W[mid] })));
const blasenVon = (sz) => sz.schritte.filter((x) => x.sprechblase).map((x) => x.sprechblase);

console.log("Filmszene im Spiel (Akt 1):");

test("Drehbuch: Akt 1 (Mission 1 bis 5) hat je Anfang und Ende, alle ohne Fehler (Pflichtfelder, Gebiete gibt es in der Karte der Mission)", () => {
  gleich(MISSIONEN, ERWARTET);
  for (const x of alleSzenen()) wahr(DREH.szenen[x.mid].anfang && DREH.szenen[x.mid].ende, x.name + ": anfang + ende");
  for (const x of alleSzenen()) gleich(F.pruefeSzene(x.sz, x.ids, x.name), []);
});

test("Drehbuch: nur bekannte Missionen, Szenen verweisen nur auf Gebiete der Karte ihrer Mission", () => {
  for (const mid of MISSIONEN) wahr(MI.missionNach(K, mid), "Mission " + mid);
  for (const x of alleSzenen()) {
    const gebiete = new Set();
    const sammle = (o) => { if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { if (k === "gebiet" && typeof v === "string") gebiete.add(v); else sammle(v); } };
    sammle(x.sz);
    wahr(gebiete.size >= 1, x.name + ": mindestens ein Gebiet");
    for (const g of gebiete) wahr(x.ids.includes(g), x.name + ": Gebiet " + g);
  }
});

test("Länge: Anfang 15–40 s, Ende 10–25 s (alle Missionen)", () => {
  for (const x of alleSzenen()) {
    const d = F.zeitplan(x.sz).dauer;
    if (x.w === "anfang") wahr(d >= 15 && d <= 40, x.name + " Anfang " + d);
    else wahr(d >= 10 && d <= 25, x.name + " Ende " + d);
  }
});

test("Texte: Jarl 2–3 Sätze am Anfang, 1–2 am Ende; Hrafnkel höchstens einer je Szene (M2, M3, M5), ≤ 110 Zeichen; Frost-Stimme nur wo vorgesehen; zweisprachig, stimme = null", () => {
  const MIT_HRAFNKEL = ["m2_kupferhang anfang", "m2_kupferhang ende", "m3_rabenfels anfang", "m3_rabenfels ende", "m5_gluttal anfang", "m5_gluttal ende"];
  const MIT_FROST = ["m1_ankunft anfang", "m2_kupferhang anfang", "m3_rabenfels ende"];
  for (const x of alleSzenen()) {
    const bl = blasenVon(x.sz), jl = bl.filter((b) => b.wer === "jarl"), hr = bl.filter((b) => b.wer === "hrafnkel"), fr = bl.filter((b) => b.wer === "frost");
    if (x.w === "anfang") wahr(jl.length >= 2 && jl.length <= 3, x.name + " Jarl-Sätze " + jl.length);
    else wahr(jl.length >= 1 && jl.length <= 2, x.name + " Jarl-Sätze " + jl.length);
    gleich(hr.length, MIT_HRAFNKEL.includes(x.name) ? 1 : 0, x.name + " Hrafnkel-Sätze");
    gleich(fr.length, MIT_FROST.includes(x.name) ? 1 : 0, x.name + " Frost-Stimmen");
    for (const b of bl) {
      wahr(b.text.length > 10 && b.text_en.length > 10, x.name + ": " + b.text);
      wahr(b.text.length <= (b.wer === "hrafnkel" ? 110 : 120) && b.text_en.length <= (b.wer === "hrafnkel" ? 110 : 120), x.name + ": zu lang (" + b.text.length + "/" + b.text_en.length + ") " + b.text);
      wahr("stimme" in b && b.stimme === null, x.name + ": Feld stimme = null");
      wahr(F.SPRECHER.includes(b.wer)); wahr(b.text !== b.text_en);
    }
  }
  const a = blasenVon(DREH.szenen.m1_ankunft.anfang).filter((b) => b.wer === "jarl");
  spracheFestlegen("en"); gleich(tx(a[0], "text"), a[0].text_en); spracheFestlegen("de"); gleich(tx(a[0], "text"), a[0].text);
});

test("Hrafnkel wiederholt sich nicht und die Drohungen steigern sich: sechs verschiedene Sätze in der Reihenfolge M2 Anfang → M5 Ende, M1 Anfang stumm", () => {
  const reihe = [];
  for (const mid of ["m1_ankunft", "m2_kupferhang", "m3_rabenfels", "m4_frostpass", "m5_gluttal"]) for (const w of ["anfang", "ende"])
    for (const b of blasenVon(DREH.szenen[mid][w]).filter((q) => q.wer === "hrafnkel")) reihe.push(mid + " " + w + ": " + b.text);
  gleich(reihe.length, 6);
  gleich(new Set(reihe.map((q) => q.split(": ")[1])).size, 6, "alle Sätze verschieden");
  wahr(/^m2_kupferhang anfang/.test(reihe[0]) && /^m5_gluttal ende/.test(reihe[5]), "Reihenfolge");
  // M1: Hrafnkel erscheint stumm, abgedunkelt, nur kurz – und danach nicht mehr in der Szene
  const sz = DREH.szenen.m1_ankunft.anfang, st = sz.schritte.find((s) => s.figuren && s.figuren.art === "gegner_jarl");
  wahr(st && st.figuren.schatten === true && st.figuren.bleibt === false, "M1: Hrafnkel im Schatten, verschwindet wieder");
  gleich(blasenVon(sz).filter((q) => q.wer === "hrafnkel").length, 0, "M1: stumm");
  const p = F.zeitplan(sz), da = F.figurenBei(p, st.ab + 1.5, W.m1_ankunft.hilfen).find((f) => f.art === "gegner_jarl"), weg = F.figurenBei(p, st.ab + 4.5, W.m1_ankunft.hilfen).find((f) => f.art === "gegner_jarl");
  wahr(da && da.schatten === true, "M1: sichtbar und abgedunkelt"); wahr(!weg, "M1: nach 3–4 s weg"); wahr(p.dauer <= 40);
});

test("Frost spricht (M1 Anfang, M2 Anfang, M3 Ende): Runen (Elder Futhark) + Übersetzung DE/EN, schwebt über einem Ort im Frost, keine Figur nötig; Lesezeit = Übersetzung + 1 s für die Runen", () => {
  let n = 0;
  for (const x of alleSzenen()) for (const s of x.sz.schritte.filter((q) => q.sprechblase && q.sprechblase.wer === "frost")) {
    n++; const b = s.sprechblase;
    wahr(F.RUNEN_ZEICHEN.test(b.runen) && b.runen.length >= 8, x.name + ": Runen " + b.runen);
    wahr(typeof b.altnordisch === "string" && b.altnordisch.length > 5, x.name + ": altnordisch dokumentiert");
    wahr(b.text && b.text_en && b.text !== b.text_en && "stimme" in b && b.stimme === null);
    wahr(b.ort && (b.ort.gebiet || b.ort.punkt), x.name + ": ort");
    const nn = Math.max(b.text.length, b.text_en.length), noetig = nn * 0.028 + nn / 18 + 1.5 + 1;
    wahr(b.dauer >= noetig, x.name + ": Frost steht " + b.dauer + " s, braucht " + noetig.toFixed(1));
    // Der Ort liegt im Frost: Frost-Gebiet (thema frost) oder Eis/Schnee-Boden bzw. beim fliehenden Feind
    const o = F.ort(b.ort, x.hilfen); wahr(o && o.x >= 0 && o.y >= 0 && o.x < x.karte.breite && o.y < x.karte.hoehe, x.name + ": Ort in der Karte");
    const p = F.zeitplan(x.sz), blase = p.schritte.find((q) => q.sprechblase === b), mitte = blase.start + blase.d / 2, bb = F.sprechblaseBei(p, mitte);
    gleich(bb.wer, "frost"); gleich(bb.runen, b.runen); wahr(bb.ort);
  }
  gleich(n, 3);
  wahr(F.pruefeSzene({ schritte: [{ sprechblase: { wer: "frost", text: "A", text_en: "B", dauer: 5, runen: "abc" } }] }, []).some((q) => /runen/.test(q)), "Latein statt Runen wird abgelehnt");
  gleich(F.pruefeSzene({ schritte: [{ sprechblase: { wer: "frost", text: "A", text_en: "B", dauer: 5, runen: "ᚲᚢᛚᛞᛁ ᚲᛖᛗᚱ", ort: { punkt: [3, 4] } } }] }, []), [], "ohne Figur gültig");
  wahr(F.pruefeSzene({ schritte: [{ sprechblase: { wer: "frost", text: "A", text_en: "B", dauer: 5, runen: "ᚲᚢᛚ", ort: { gebiet: "gibtsnicht" } } }] }, []).length > 0);
  const q = readFileSync(new URL("../src/darstellung/filmszene.js", import.meta.url), "utf8");
  wahr(/Segoe UI Historic/.test(q) && /Noto Sans Runic/.test(q) && /Apple Symbols/.test(q), "Schriftkette für Runen (Windows, Android, iOS/macOS)");
  wahr(/fs-blase\.frost/.test(q) && /"❄"/.test(q) && /font-style:italic/.test(q), "eisblaue Blase, ❄ statt Name, kursive Übersetzung");
});

test("Frostherz zerbricht: Herz pulsiert immer schneller, Risse wachsen, Blitz, Figur weg, Splitter fliegen nach außen und fallen, Glitzer verweht, am Ende leer", () => {
  const dauer = 6.2, { tBruch, nach } = F.bruchZeiten(dauer);
  nahe(tBruch + nach, dauer, 1e-9); wahr(tBruch > 3);
  const z0 = F.bruchZustand(-1, dauer, 5), zA = F.bruchZustand(tBruch * 0.2, dauer, 5), zB = F.bruchZustand(tBruch * 0.7, dauer, 5);
  gleich(z0.sichtbar, true); gleich(z0.risse, 0); gleich(z0.blitz, 0); gleich(z0.splitter.length, 0);
  const rate = (t) => (F.bruchZustand(t + 0.05, dauer, 5).pulsWinkel - F.bruchZustand(t, dauer, 5).pulsWinkel) / 0.05;
  wahr(rate(0.2) < rate(tBruch * 0.4) && rate(tBruch * 0.4) < rate(tBruch * 0.75), "Puls wird schneller: " + [rate(0.2), rate(tBruch * 0.4), rate(tBruch * 0.75)].map((v) => v.toFixed(1)));
  gleich(zA.risse, 0); wahr(zB.risse > 0.3 && zB.risse < 1, "Risse wachsen " + zB.risse);
  wahr(F.bruchZustand(tBruch - 0.01, dauer, 5).risse >= 0.99, "Risse fast ganz vor dem Bruch");
  gleich(F.bruchZustand(tBruch - 0.01, dauer, 5).sichtbar, true);
  wahr(F.bruchZustand(tBruch - 0.01, dauer, 5).blitz > 0.9, "Blitz setzt vor dem Bruch ein");
  const nb = F.bruchZustand(tBruch + 0.05, dauer, 5);
  gleich(nb.sichtbar, false); wahr(nb.blitz > 0.8 && nb.wackel > 0.8, "Blitz + Wackeln beim Bruch");
  gleich(nb.splitter.length, 28);
  const s1 = F.bruchZustand(tBruch + 0.4, dauer, 5), s2 = F.bruchZustand(tBruch + 1.4, dauer, 5);
  wahr(s1.blitz < 0.2 && s1.wackel < 0.6, "Blitz verklungen");
  const ab = (z) => z.splitter.reduce((m, q) => m + Math.hypot(q.x, q.y), 0) / z.splitter.length;
  wahr(ab(s2) > ab(s1) && ab(s1) > 0.05, "Splitter fliegen nach außen");
  wahr(s1.splitter.some((q) => q.z > 15), "Splitter fliegen hoch"); wahr(s2.splitter.every((q) => q.z >= 0), "nie unter dem Boden");
  wahr(F.bruchZustand(tBruch + 1.9, dauer, 5).splitter.every((q) => q.z < 12), "Splitter fallen herunter");
  wahr(s1.glitzer.length + s2.glitzer.length > 0, "Eisglitzer");
  gleich(F.bruchZustand(tBruch + 0.05, dauer, 5).splitter.map((q) => q.x), nb.splitter.map((q) => q.x), "feste Saat: gleiche Bahnen");
  const e = F.bruchZustand(dauer, dauer, 5); gleich([e.leer, e.sichtbar, e.splitter.length, e.glitzer.length], [true, false, 0, 0], "Ende = leer");
  gleich(F.bruchZustand(dauer + 3, dauer, 5).leer, true);
  // im Schritt: Frostherz, Splitter, Wackeln, Blitz, leer
  const sz = DREH.szenen.m4_frostpass.ende, p = F.zeitplan(sz), st = p.schritte.find((q) => q.gegner), g = st.gegner, tb = st.start + g.zoegern + F.bruchZeiten(g.dauer).tBruch;
  wahr(g.verhalten === "zerbricht" && g.groesse >= 2.5 && g.art === "fjordbestie", "Frostherz groß");
  const hH = W.m4_frostpass.hilfen;
  let f = F.figurenBei(p, tb - 1, hH).find((q) => q.art === "fjordbestie"); wahr(f && f.groesse === g.groesse && f.bruch && f.bruch.risse > 0.4, "groß + Risse");
  f = F.figurenBei(p, tb + 0.8, hH); wahr(!f.some((q) => q.art === "fjordbestie") && f.filter((q) => q.art === "splitter").length === 28, "Figur zerspringt in 28 Splitter");
  wahr(F.wackelBei(p, tb + 0.1).x !== 0 && F.blitzBei(p, tb + 0.05) > 0.8, "Kamerawackeln + Blitz"); gleich(F.blitzBei(p, 0.5), 0); gleich(F.wackelBei(p, 0.5), { x: 0, y: 0 });
  gleich(F.figurenBei(p, st.ende + 0.01, hH).filter((q) => q.art !== "jarl").length, 0, "danach leer");
  // Danach dreht die Kamera zum Jarl, der Jarl spricht erst nach dem Bruch; Ende ≤ 25 s
  const jb = p.schritte.find((q) => q.sprechblase); wahr(jb.start >= st.ende, "Jarl spricht nach dem Bruch"); wahr(p.dauer <= 25);
  wahr(F.pruefeSzene({ schritte: [{ gegner: { verhalten: "zerbricht", gebiet: "espenwald", art: "fjordbestie", anzahl: 1, dauer: 5, groesse: 3 } }] }, ["espenwald"]).length === 0);
  const g1 = readFileSync(new URL("../src/darstellung/gebietskarte.js", import.meta.url), "utf8");
  wahr(/zeichneFrostherz/.test(g1) && /kameraMax: this\.kamera\.max/.test(g1) && /Math\.max\(this\.kamera\.max, 7\)/.test(g1), "Zeichner eingebaut, Zoom in der Szene höher erlaubt, danach zurück");
  const q = readFileSync(new URL("../src/darstellung/filmszene.js", import.meta.url), "utf8");
  wahr(/wackelBei\(plan, t\)/.test(q) && /blitzBei\(plan, t\)/.test(q) && /fs-blitz/.test(q), "Abspieler: Wackeln + Blitz");
});

test("Hrafnkel spricht über einer Figur gegner_jarl (steht per figuren-Schritt da oder flieht per gegner-Schritt); in M3 Ende spricht er erst, dann flieht er", () => {
  for (const x of alleSzenen()) {
    const hr = x.sz.schritte.filter((s) => s.sprechblase && s.sprechblase.wer === "hrafnkel");
    if (!hr.length) continue;
    const p = F.zeitplan(x.sz), blase = p.schritte.find((s) => s.sprechblase && s.sprechblase.wer === "hrafnkel");
    const mitte = blase.start + blase.d / 2;
    wahr(F.figurenBei(p, mitte, x.hilfen).some((f) => f.art === F.SPRECHER_ART.hrafnkel), x.name + ": Hrafnkel-Figur fehlt, wenn er spricht");
    wahr(F.sprechblaseBei(p, mitte).wer === "hrafnkel");
  }
  const p = F.zeitplan(DREH.szenen.m3_rabenfels.ende), b = p.schritte.find((s) => s.sprechblase && s.sprechblase.wer === "hrafnkel");
  const g = p.schritte.find((s) => s.gegner && s.gegner.art === "gegner_jarl");
  wahr(g.start + g.gegner.zoegern >= b.start + b.d * 0.7, "er flieht erst, wenn (fast) ausgesprochen");
  const fr = F.figurenBei(p, b.start + 1, W.m3_rabenfels.hilfen).find((f) => f.art === "gegner_jarl");
  wahr(fr && fr.pose === "stehen", "steht beim Sprechen");
  // Prüfung: hrafnkel ohne Figur wird erkannt
  wahr(F.pruefeSzene({ schritte: [{ sprechblase: { wer: "hrafnkel", text: "A", text_en: "B", dauer: 3 } }] }, []).some((q) => /keinem figuren/.test(q)));
});

test("Zahlen an Erz/Stein werden in der Filmszene ausgeblendet (Quelltext: szeneAn-Zustand), im Spiel nicht; Hrafnkel-Blase feindlich gefärbt", () => {
  const g = readFileSync(new URL("../src/darstellung/gebietskarte.js", import.meta.url), "utf8");
  wahr(/if \(detail && !this\._szene\) this\._plaketten\.push/.test(g), "Plaketten nur ohne Szene");
  wahr(/verbergeTypen/.test(g), "echte Einheit wird verborgen");
  const f = readFileSync(new URL("../src/darstellung/filmszene.js", import.meta.url), "utf8");
  wahr(/fs-blase\.feind/.test(f) && /"hrafnkel" \? " feind"/.test(f), "feindliche Blase");
  wahr(/verbergeTypen: \[\.\.\.eigene\]/.test(f));
});

test("Anfang: Einlauf nie aus oder durch Gegner-/gesperrtes Gebiet (Startpunkte und gesamter Weg der eigenen Figuren)", () => {
  let n = 0;
  for (const x of alleSzenen().filter((q) => q.w === "anfang")) {
    const feind = (gi) => { if (gi < 0) return false; const gb = x.def.gebiete.find((q) => q.id === x.karte.gebiete[gi].id); return gb.besitz === "gegner" || gb.besitz === "gesperrt" || (gb.eroberung?.gegner || []).length > 0; };
    const aufl = (o) => { const p = x.hilfen.mitte; if (o.punkt) return { x: o.punkt[0], y: o.punkt[1] }; if (o.echt) return { x: x.jarl.x + (o.versatz?.[0] || 0), y: x.jarl.y + (o.versatz?.[1] || 0) }; const m = p(o.gebiet); return { x: m.x + (o.versatz?.[0] || 0), y: m.y + (o.versatz?.[1] || 0) }; };
    for (const s of x.sz.schritte.filter((q) => q.figuren && ["jarl", "siedler", "krieger"].includes(q.figuren.art))) {
      const von = aufl(s.figuren.von), nach = aufl(s.figuren.nach);
      for (let i = 0; i <= 40; i++) {
        const px = von.x + (nach.x - von.x) * i / 40, py = von.y + (nach.y - von.y) * i / 40;
        const gi = x.karte.gebietVon[Math.floor(py) * x.karte.breite + Math.floor(px)];
        wahr(!feind(gi), x.name + ": Weg " + s.figuren.art + " von " + JSON.stringify(s.figuren.von) + " führt bei " + px.toFixed(1) + "," + py.toFixed(1) + " durch Feind-/gesperrtes Gebiet " + (gi >= 0 ? x.karte.gebiete[gi].id : "?"));
      }
      n++;
    }
  }
  wahr(n >= 12, "Einläufe geprüft: " + n);
});

test("Gegner im Ende: fliehen/zerfallen nur aus einem Gebiet, das zum Missionsziel gehört und dort wirklich solche Gegner hat (Art und Anzahl), nicht aus dem eigenen Land", () => {
  let n = 0;
  for (const x of alleSzenen().filter((q) => q.w === "ende")) {
    const gs = x.sz.schritte.filter((s) => s.gegner).map((s) => s.gegner);
    for (const g of gs) {
      n++;
      const gb = x.def.gebiete.find((q) => q.id === g.gebiet);
      wahr(gb.besitz !== "spieler", x.name + ": " + g.gebiet + " ist Startgebiet");
      const da = (gb.eroberung.gegner || []).filter((a) => a === g.art).length;
      wahr(da >= 1, x.name + ": " + g.art + " nicht in " + g.gebiet);
      wahr(g.anzahl <= da, x.name + ": " + g.anzahl + " " + g.art + " aus " + g.gebiet + ", dort gibt es nur " + da);
      const istZiel = x.m.ziele.some((z) => z.gebiet === g.gebiet || (z.typ && z.typ === g.art)) || g.art === "gegner_jarl";   // Hrafnkel flieht aus seinem Gebiet, auch wenn es kein Missionsziel ist (M5)
      wahr(istZiel, x.name + ": " + g.gebiet + " ist kein Missionsziel");
    }
  }
  wahr(n >= 7, "mindestens sieben Gegner-Schritte in Akt 1: " + n);
  // M3: Hrafnkel selbst flieht, M4: das Frostherz zerfällt
  const art = (mid, v) => DREH.szenen[mid].ende.schritte.filter((s) => s.gegner && s.gegner.verhalten === v).map((s) => s.gegner.art);
  wahr(art("m3_rabenfels", "flieht").includes("gegner_jarl"), "Hrafnkel flieht in M3");
  wahr(art("m4_frostpass", "zerbricht").includes("fjordbestie"), "Frostherz zerbricht in M4");
});

test("Orte: Laufwege (Figuren/Gegner) liegen innerhalb der Karte und nicht im Wasser; der Jarl kommt aus der Nähe seines echten Startplatzes", () => {
  const boden = (karte, x, y) => BODEN[karte.boden[Math.floor(y) * karte.breite + Math.floor(x)]];
  for (const x of alleSzenen()) {
    const orte = [];
    for (const s of x.sz.schritte) {
      if (s.figuren) orte.push(s.figuren.von, s.figuren.nach);
      if (s.gegner && s.gegner.nach) orte.push(s.gegner.nach);
    }
    for (const o of orte.filter((q) => q.punkt)) {
      const [px, py] = o.punkt;
      wahr(px >= 0 && py >= 0 && px < x.karte.breite && py < x.karte.hoehe, x.name + ": Punkt " + o.punkt + " außerhalb der Karte");
      wahr(boden(x.karte, px, py) !== "wasser", x.name + ": Punkt " + o.punkt + " liegt im Wasser");
    }
    for (const s of x.sz.schritte.filter((q) => q.figuren && q.figuren.art === "jarl" && q.figuren.von.punkt)) {
      const [px, py] = s.figuren.von.punkt;
      wahr(Math.hypot(px - x.jarl.x, py - x.jarl.y) <= 14, x.name + ": Jarl kommt zu weit weg her");
    }
  }
});

test("Anfang: der Jarl läuft zu seinem echten Startplatz (echt) und spricht dort; Siedler/Krieger enden in seiner Nähe; nichts bleibt doppelt", () => {
  for (const x of alleSzenen().filter((q) => q.w === "anfang")) {
    const p = F.zeitplan(x.sz);
    const ende = F.figurenBei(p, p.dauer - 0.01, x.hilfen);
    const j = ende.filter((f) => f.art === "jarl");
    gleich(j.length, 1, x.name + ": genau ein Jarl");
    nahe(j[0].x, x.jarl.x, 1e-6, x.name + " Jarl x"); nahe(j[0].y, x.jarl.y, 1e-6, x.name + " Jarl y");
    for (const f of ende.filter((q) => q.art !== "gegner_jarl")) wahr(Math.hypot(f.x - x.jarl.x, f.y - x.jarl.y) <= 3.5, x.name + ": " + f.art + " steht zu weit vom Jarl");
    gleich(ende.filter((f) => !["jarl", "siedler", "krieger", "gegner_jarl"].includes(f.art)).length, 0, x.name + ": keine Gegner im Anfang außer Hrafnkel (nur als Sprecher)");
    // Der Jarl ist da, bevor die erste Sprechblase beginnt
    const erste = Math.min(...p.schritte.filter((s) => s.art === "sprechblase" && s.sprechblase.wer === "jarl").map((s) => s.start));
    wahr(F.figurenBei(p, erste + 0.1, x.hilfen).some((f) => f.art === "jarl"), x.name + ": Jarl fehlt bei der ersten Sprechblase");
  }
});

test("Ende: am Schluss steht nur der Jarl in der Szene; alle Gegner sind weg (fliehen/zerfallen vollständig)", () => {
  for (const x of alleSzenen().filter((q) => q.w === "ende")) {
    const p = F.zeitplan(x.sz);
    const f = F.figurenBei(p, p.dauer - 0.01, x.hilfen);
    gleich(f.map((q) => q.art).filter((a) => a !== "gegner_jarl"), ["jarl"], x.name);   // nur Hrafnkel darf (als Sprecher, per figuren-Schritt) stehen bleiben
    if (x.name !== "m2_kupferhang ende") gleich(f.length, 1, x.name + ": nur der Jarl");
    // und die Gegner waren zwischendurch wirklich zu sehen
    const sicht = F.figurenBei(p, 0.8, x.hilfen);
    wahr(sicht.some((q) => q.art !== "jarl") || !x.sz.schritte.some((s) => s.gegner), x.name + ": Gegner bei 0,8 s sichtbar");
  }
});

test("Mission 5 (Ende von Akt 1): warmes Licht, Hrafnkel flieht nach Westen (rote Blase, erst sprechen dann fliehen), Jarl-Satz doppelt ihn nicht, Akt 2 beginnt mit Hrafnkels Flucht", () => {
  const e = DREH.szenen.m5_gluttal.ende;
  wahr(e.schritte.some((s) => s.licht), "Licht im Ende von M5");
  const fl = e.schritte.find((s) => s.gegner && s.gegner.art === "gegner_jarl").gegner, gb = W.m5_gluttal.karte.gebiete.find((q) => q.id === fl.gebiet), ziel = fl.nach.punkt;
  wahr(fl.gebiet === "schwarzwacht" && ziel[0] < gb.mitte.x - 4, "flieht von der Schwarzwacht nach Westen");
  const p = F.zeitplan(e), h = p.schritte.find((s) => s.sprechblase && s.sprechblase.wer === "hrafnkel"), g = p.schritte.find((s) => s.gegner);
  wahr(g.start + fl.zoegern >= h.ende - 0.5, "erst sprechen, dann fliehen");
  const jarlBlasen = blasenVon(e).filter((b) => b.wer === "jarl");
  wahr(jarlBlasen.every((b) => !/entkam|entkommen/.test(b.text)), "Jarl wiederholt die Flucht nicht wörtlich");
  wahr(K.heerfahrten[1].missionen[0].story.vorher[0].includes("Hrafnkel ist entkommen"), "Akt 2 beginnt mit Hrafnkels Flucht");
  for (const x of alleSzenen().filter((q) => q.mid !== "m5_gluttal")) wahr(!x.sz.schritte.some((s) => s.licht), x.name + ": Licht nur am Ende von Akt 1");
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

test("Die Szenen ändern die Spieldaten nicht (Kampagne und Karten unverändert geladen, gezeichneter Film bleibt, Mission 6+ ohne Szene)", () => {
  gleich(Object.keys(DREH.szenen), ERWARTET);
  gleich(m1.id, "m1_ankunft");
  for (const mid of MISSIONEN) { wahr(W[mid].m.film.length > 0, mid + ": gezeichneter Film bleibt"); wahr(W[mid].m.story.vorher.length > 0); }
  for (const h of K.heerfahrten) for (const m of h.missionen) if (!ERWARTET.includes(m.id)) wahr(!DREH.szenen[m.id], m.id + " hat noch keine Szene");
});

test("Neue Figurenarten und Verhalten: Gegnerarten sind Szenenfiguren, zerfaellt braucht kein nach, Prüfung lehnt Unsinn ab", () => {
  for (const a of ["fjordbestie", "gegner_krieger", "gegner_jarl"]) wahr(F.FIGUREN_ARTEN.includes(a) && F.GEGNER_ARTEN.includes(a), a);
  wahr(!F.GEGNER_ARTEN.includes("jarl") && !F.GEGNER_ARTEN.includes("siedler") && !F.GEGNER_ARTEN.includes("krieger"));
  const g = (o) => F.pruefeSzene({ schritte: [{ gegner: { gebiet: "espenwald", art: "fjordbestie", anzahl: 1, dauer: 3, ...o } }] }, ["espenwald"]);
  gleich(g({ verhalten: "zerfaellt" }), []);
  wahr(g({ verhalten: "flieht" }).some((x) => /nach/.test(x)), "flieht braucht nach");
  wahr(g({ verhalten: "tanzt" }).length > 0);
  wahr(g({ verhalten: "zerfaellt", art: "siedler" }).some((x) => /unbekannt/.test(x)));
  wahr(F.pruefeSzene({ schritte: [{ licht: { dauer: 3, staerke: 2 } }] }, []).length > 0);
  gleich(F.pruefeSzene({ schritte: [{ licht: { dauer: 3, staerke: 0.5 } }] }, []), []);
});

test("Gegner zerfallen: stehen erst da, wanken, blenden aus (ohne zu laufen), sind am Ende weg; Mitte des Gebiets", () => {
  const p = F.zeitplan({ schritte: [{ gegner: { verhalten: "zerfaellt", gebiet: "grauer_bruch", art: "fjordbestie", anzahl: 1, zoegern: 1, dauer: 4 } }] });
  const mitte = hilfen.mitte("grauer_bruch");
  let f = F.figurenBei(p, 0.8, hilfen); gleich(f.length, 1); gleich(f[0].art, "fjordbestie"); gleich(f[0].pose, "stehen"); gleich(f[0].flucht, false);
  wahr(Math.hypot(f[0].x - mitte.x, f[0].y - mitte.y) < 1.2, "bleibt am Ort");
  f = F.figurenBei(p, 3, hilfen); gleich(f[0].pose, "stehen"); wahr(f[0].alpha < 1 && f[0].alpha > 0, "blendet aus " + f[0].alpha);
  wahr(Math.hypot(f[0].x - mitte.x, f[0].y - mitte.y) < 1.2, "läuft nicht weg");
  gleich(F.figurenBei(p, 6, hilfen).length, 0, "am Ende weg");
  gleich(F.schrittDauer({ gegner: { verhalten: "zerfaellt", anzahl: 1, zoegern: 1, dauer: 4 } }), 5);
});

test("Licht: aus vor/nach dem Schritt, blendet ein, hält die Stärke, blendet aus; Dauer zählt zur Szene", () => {
  const p = F.zeitplan({ schritte: [{ warte: 1 }, { licht: { dauer: 10, staerke: 0.6 } }] });
  gleich(F.lichtBei(p, 0.5), 0); nahe(F.lichtBei(p, 1), 0); gleich(F.lichtBei(p, 11), 0);
  nahe(F.lichtBei(p, 6), 0.6); wahr(F.lichtBei(p, 2) > 0 && F.lichtBei(p, 2) < 0.6, "blendet ein"); wahr(F.lichtBei(p, 10.5) > 0 && F.lichtBei(p, 10.5) < 0.6, "blendet aus");
  gleich(p.dauer, 11);
  nahe(F.lichtBei(F.zeitplan({ schritte: [{ licht: { dauer: 4 } }] }), 2), 0.8, 1e-9, "Standardstärke");
});

test("Quelltext: Abspieler kennt das Licht (Ebene .fs-licht, Deckkraft aus lichtBei)", () => {
  const q = readFileSync(new URL("../src/darstellung/filmszene.js", import.meta.url), "utf8");
  wahr(/fs-licht/.test(q) && /lichtBei\(plan, t\)/.test(q));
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
      const noetig = n * 0.028 + n / 18 + 1.5 + (b.wer === "frost" ? 1 : 0);
      wahr(b.dauer >= noetig, mid + " " + w + ": „" + b.text.slice(0, 30) + "…“ steht " + b.dauer + " s, braucht " + noetig.toFixed(1) + " s");
    }
    // Blasen überlappen sich nicht
    const z = sz.schritte.filter((x) => x.sprechblase && typeof x.ab === "number").map((x) => [x.ab, x.ab + x.sprechblase.dauer]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < z.length; i++) wahr(z[i][0] >= z[i - 1][1], mid + " " + w + ": Blase " + (i + 1) + " beginnt vor dem Ende der vorigen");
  }
});
