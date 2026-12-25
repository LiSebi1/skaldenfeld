// Filmszene im Spiel (Akt 1: Mission 1 bis 5, Akt 2: Mission 6 bis 10): Zeitplan, Kamera, Figuren, Sprechblasen, Drehbuch-Format.
// Die Drehbuch-Tests laufen generisch über ALLE Einträge in src/daten/filmszenen.json (je Mission die eigene Karte).
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { test, gleich, wahr } from "./pruef.js";
import * as F from "../src/logik/filmszene.js";
import { erzeugeKarte, BODEN } from "../src/logik/gebietskarte.js";
import * as MI from "../src/logik/mission.js";
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt } from "../src/logik/armee.js";
import { kiAnlegen } from "../src/logik/ki.js";
import { t, tx, spracheFestlegen } from "../src/sprache.js";

const quelle = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const DREH = lies("../src/daten/filmszenen.json");
const K = lies("../src/daten/kampagne.json");
const T = lies("../src/daten/gebietsthemen.json");
const GD = lies("../src/daten/gebaeude.json");
const ED = lies("../src/daten/einheiten.json");
const MISSIONEN = Object.keys(DREH.szenen);
const AKT1 = ["m1_ankunft", "m2_kupferhang", "m3_rabenfels", "m4_frostpass", "m5_gluttal"];   // Akt 1
const AKT2 = ["m6_nebelfjord", "m7_eis", "m8_stahl", "m9_silber", "m10_eisriese"];            // Akt 2 „Hrafnkels Rache“
const ERWARTET = [...AKT1, ...AKT2];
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

console.log("Filmszene im Spiel (Akt 1 und 2):");

test("Drehbuch: Akt 1 und 2 (Mission 1 bis 10) haben je Anfang und Ende, alle ohne Fehler (Pflichtfelder, Gebiete gibt es in der Karte der Mission)", () => {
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
    else wahr(d >= 10 && d <= (x.name === "m5_gluttal ende" ? 29 : 25), x.name + " " + x.w + " " + d);   // M5 Ende: davor zerspringt das Frostherz
  }
});

test("Texte: Jarl 2–3 Sätze am Anfang, 1–2 am Ende; Hrafnkel (Akt 1: höchstens einer je Szene in M2, M3, M5 – Akt 2: genau einer je Szene), ≤ 110 Zeichen; Frost-Stimme nur wo vorgesehen; zweisprachig, stimme = null", () => {
  const MIT_HRAFNKEL = ["m2_kupferhang anfang", "m2_kupferhang ende", "m3_rabenfels anfang", "m3_rabenfels ende", "m5_gluttal anfang", "m5_gluttal ende"];
  const MIT_FROST = ["m1_ankunft anfang", "m2_kupferhang anfang", "m3_rabenfels ende", "m5_gluttal mitte"];
  // Akt 2: Hrafnkel und der Frost treten öfter und enger auf – M7 und M10 Anfang haben zwei Frost-Stimmen (Frost spricht durch Hrafnkel und antwortet ihm)
  const FROST2 = { "m6_nebelfjord anfang": 1, "m6_nebelfjord ende": 1, "m7_eis anfang": 2, "m7_eis ende": 1, "m8_stahl anfang": 1, "m8_stahl ende": 1, "m9_silber anfang": 1, "m9_silber ende": 1, "m10_eisriese anfang": 2, "m10_eisriese ende": 1 };
  for (const x of alleSzenen()) {
    const bl = blasenVon(x.sz), jl = bl.filter((b) => b.wer === "jarl"), hr = bl.filter((b) => b.wer === "hrafnkel"), fr = bl.filter((b) => b.wer === "frost");
    if (x.w === "anfang") wahr(jl.length >= 2 && jl.length <= 3, x.name + " Jarl-Sätze " + jl.length);
    else wahr(jl.length >= 1 && jl.length <= 2, x.name + " Jarl-Sätze " + jl.length);
    if (AKT2.includes(x.mid)) { gleich(hr.length, 1, x.name + " Hrafnkel-Sätze (Akt 2)"); gleich(fr.length, FROST2[x.name], x.name + " Frost-Stimmen (Akt 2)"); }
    else { gleich(hr.length, MIT_HRAFNKEL.includes(x.name) ? 1 : 0, x.name + " Hrafnkel-Sätze"); gleich(fr.length, MIT_FROST.includes(x.name) ? 1 : 0, x.name + " Frost-Stimmen"); }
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

test("Frost spricht (Akt 1: M1 Anfang, M2 Anfang, M3 Ende; Akt 2: in jeder Szene): Runen (Elder Futhark) + Übersetzung DE/EN, schwebt über einem Ort im Frost, keine Figur nötig; Lesezeit = Übersetzung + 1 s für die Runen", () => {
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
  gleich(n, 4 + 12, "Frost-Stimmen insgesamt: 4 in Akt 1, 12 in Akt 2");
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
  const sz = DREH.szenen.m5_gluttal.ende, p = F.zeitplan(sz), st = p.schritte.find((q) => q.gegner), g = st.gegner, tb = st.start + g.zoegern + F.bruchZeiten(g.dauer).tBruch;
  wahr(g.verhalten === "zerbricht" && g.groesse >= 2.5 && g.art === "fjordbestie", "Frostherz groß");
  const hH = W.m5_gluttal.hilfen;
  let f = F.figurenBei(p, tb - 1, hH).find((q) => q.art === "fjordbestie"); wahr(f && f.groesse === g.groesse && f.bruch && f.bruch.risse > 0.4, "groß + Risse");
  f = F.figurenBei(p, tb + 0.8, hH); wahr(!f.some((q) => q.art === "fjordbestie") && f.filter((q) => q.art === "splitter").length === 28, "Figur zerspringt in 28 Splitter");
  wahr(F.wackelBei(p, tb + 0.1).x !== 0 && F.blitzBei(p, tb + 0.05) > 0.8, "Kamerawackeln + Blitz"); gleich(F.blitzBei(p, 0.5), 0); gleich(F.wackelBei(p, 0.5), { x: 0, y: 0 });
  { const rest = F.figurenBei(p, st.ende + 0.01, hH).filter((q) => !["jarl", "rabenschiff", "gegner_jarl"].includes(q.art)); gleich(rest.map((q) => q.art), ["truemmer"], "danach bleibt nur ein Haufen Eistrümmer liegen (kein leerer Platz)"); }
  // Danach dreht die Kamera zum Jarl, der Jarl spricht erst nach dem Bruch; Ende ≤ 29 s
  const jb = p.schritte.find((q) => q.sprechblase); wahr(jb.start >= st.ende - 1e-9, "Jarl spricht nach dem Bruch"); wahr(p.dauer <= 29);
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
    wahr(F.figurenBei(p, mitte, x.hilfen).filter((f) => f.art === F.SPRECHER_ART.hrafnkel).length === 1, x.name + ": Hrafnkel steht nicht doppelt da (nur eine Szenenfigur)");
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
    for (const s of x.sz.schritte.filter((q) => q.figuren && ["jarl", "siedler", "krieger", "speertraeger", "berserker"].includes(q.figuren.art))) {
      const von = aufl(s.figuren.von), nach = aufl(s.figuren.nach);
      for (let i = 0; i <= 40; i++) {
        const px = von.x + (nach.x - von.x) * i / 40, py = von.y + (nach.y - von.y) * i / 40;
        const gi = x.karte.gebietVon[Math.floor(py) * x.karte.breite + Math.floor(px)];
        wahr(!feind(gi), x.name + ": Weg " + s.figuren.art + " von " + JSON.stringify(s.figuren.von) + " führt bei " + px.toFixed(1) + "," + py.toFixed(1) + " durch Feind-/gesperrtes Gebiet " + (gi >= 0 ? x.karte.gebiete[gi].id : "?"));
      }
      n++;
    }
  }
  wahr(n >= 12 + 15, "Einläufe geprüft: " + n);
});

test("Gegner im Ende: fliehen/zerfallen nur aus einem Gebiet, das zum Missionsziel gehört und dort wirklich solche Gegner hat (Art und Anzahl), nicht aus dem eigenen Land", () => {
  let n = 0;
  for (const x of alleSzenen().filter((q) => q.w === "ende")) {
    const gs = x.sz.schritte.filter((s) => s.gegner).map((s) => s.gegner);
    for (const g of gs) {
      n++;
      const gb = x.def.gebiete.find((q) => q.id === g.gebiet);
      wahr(gb.besitz !== "spieler", x.name + ": " + g.gebiet + " ist Startgebiet");
      const da = (gb.eroberung?.gegner || []).filter((a) => a === g.art).length;
      if (g.art === "frostnest") wahr(g.verhalten === "zerbricht" && g.anzahl === 1 && x.m.ziele.some((z) => z.gebiet === g.gebiet), x.name + ": das Frost-Nest zerbricht im Zielgebiet");   // Bauwerk der Szene, kein Gegner-Eintrag der Karte
      else if (g.art === "gegner_jarl") wahr(g.anzahl === 1, x.name + ": Hrafnkel gibt es nur einmal");   // Erzählfigur: steht in seinem Gebiet (Akt 2: auch außerhalb der Gegnerliste)
      else if (x.m.ziele.some((z) => z.weckt === g.art && z.gebiet === g.gebiet)) wahr(g.anzahl === 1, x.name + ": das beim Siegel geweckte Frostherz gibt es nur einmal");
      else {
        wahr(da >= 1, x.name + ": " + g.art + " nicht in " + g.gebiet);
        wahr(g.anzahl <= da, x.name + ": " + g.anzahl + " " + g.art + " aus " + g.gebiet + ", dort gibt es nur " + da);
      }
      const istZiel = x.m.ziele.some((z) => z.gebiet === g.gebiet || (z.typ && z.typ === g.art)) || g.art === "gegner_jarl";   // Hrafnkel flieht aus seinem Gebiet, auch wenn es kein Missionsziel ist (M5)
      wahr(istZiel, x.name + ": " + g.gebiet + " ist kein Missionsziel");
    }
  }
  wahr(n >= 7 + 6, "mindestens 13 Gegner-Schritte in Akt 1 und 2: " + n);
  // M3: Hrafnkel selbst flieht, M4: das Frostherz zerfällt
  const art = (mid, v) => DREH.szenen[mid].ende.schritte.filter((s) => s.gegner && s.gegner.verhalten === v).map((s) => s.gegner.art);
  wahr(art("m3_rabenfels", "flieht").includes("gegner_jarl"), "Hrafnkel flieht in M3");
  wahr(art("m4_frostpass", "flieht").includes("fjordbestie"), "Frostherz flieht in M4");
  wahr(art("m5_gluttal", "zerbricht").includes("fjordbestie"), "Frostherz zerbricht erst in M5");
});

test("Orte: Laufwege (Figuren/Gegner) liegen innerhalb der Karte und nicht im Wasser (nur das Händlerschiff fährt im Wasser); der Jarl kommt aus der Nähe seines echten Startplatzes", () => {
  const boden = (karte, x, y) => BODEN[karte.boden[Math.floor(y) * karte.breite + Math.floor(x)]];
  let schiffe = 0, wege = 0;
  for (const x of alleSzenen()) {
    const orte = [];
    for (const s of x.sz.schritte) {
      if (s.figuren) { const schiff = /schiff$/.test(s.figuren.art); orte.push({ o: s.figuren.von, schiff }, { o: s.figuren.nach, schiff }); }
      if (s.gegner && s.gegner.nach) orte.push({ o: s.gegner.nach, schiff: false });
    }
    for (const { o, schiff } of orte.filter((q) => q.o.punkt)) {
      const [px, py] = o.punkt;
      wahr(px >= 0 && py >= 0 && px < x.karte.breite && py < x.karte.hoehe, x.name + ": Punkt " + o.punkt + " außerhalb der Karte");
      if (schiff) wahr(boden(x.karte, px, py) === "wasser", x.name + ": Händlerschiff bei " + o.punkt + " muss im Wasser liegen");
      else wahr(boden(x.karte, px, py) !== "wasser", x.name + ": Punkt " + o.punkt + " liegt im Wasser");
    }
    // der ganze Weg: Figuren gehen nie durchs Wasser, das Schiff fährt nie über Land
    for (const s of x.sz.schritte.filter((q) => q.figuren && q.figuren.von.punkt && q.figuren.nach.punkt)) {
      const schiff = /schiff$/.test(s.figuren.art), [ax, ay] = s.figuren.von.punkt, [bx, by] = s.figuren.nach.punkt;
      if (schiff) schiffe++; else wege++;
      for (let i = 0; i <= 40; i++) {
        const px = ax + (bx - ax) * i / 40, py = ay + (by - ay) * i / 40, b = boden(x.karte, px, py);
        if (schiff) wahr(b === "wasser" || py > x.karte.hoehe - 1, x.name + ": Schiff fährt bei " + px.toFixed(1) + "," + py.toFixed(1) + " über Land");
        else wahr(b !== "wasser", x.name + ": " + s.figuren.art + " geht bei " + px.toFixed(1) + "," + py.toFixed(1) + " durchs Wasser");
      }
    }
    for (const s of x.sz.schritte.filter((q) => q.figuren && q.figuren.art === "jarl" && q.figuren.von.punkt)) {
      const [px, py] = s.figuren.von.punkt;
      wahr(Math.hypot(px - x.jarl.x, py - x.jarl.y) <= 14, x.name + ": Jarl kommt zu weit weg her");
    }
  }
  wahr(schiffe >= 1 && wege >= 15, "Wege geprüft: " + wege + ", Schiffe " + schiffe);
});

test("Anfang: der Jarl läuft zu seinem echten Startplatz (echt) und spricht dort; Siedler/Krieger enden in seiner Nähe; nichts bleibt doppelt", () => {
  for (const x of alleSzenen().filter((q) => q.w === "anfang")) {
    const p = F.zeitplan(x.sz);
    const ende = F.figurenBei(p, p.dauer - 0.01, x.hilfen);
    const j = ende.filter((f) => f.art === "jarl");
    gleich(j.length, 1, x.name + ": genau ein Jarl");
    nahe(j[0].x, x.jarl.x, 1e-6, x.name + " Jarl x"); nahe(j[0].y, x.jarl.y, 1e-6, x.name + " Jarl y");
    for (const f of ende.filter((q) => q.art !== "gegner_jarl")) wahr(Math.hypot(f.x - x.jarl.x, f.y - x.jarl.y) <= 3.5, x.name + ": " + f.art + " steht zu weit vom Jarl");
    gleich(ende.filter((f) => !["jarl", "siedler", "krieger", "speertraeger", "berserker", "gegner_jarl"].includes(f.art)).length, 0, x.name + ": keine Gegner im Anfang außer Hrafnkel (nur als Sprecher); Händlerschiff und Eisriese sind am Schluss weg");
    // Der Jarl ist da, bevor die erste Sprechblase beginnt
    const erste = Math.min(...p.schritte.filter((s) => s.art === "sprechblase" && s.sprechblase.wer === "jarl").map((s) => s.start));
    wahr(F.figurenBei(p, erste + 0.1, x.hilfen).some((f) => f.art === "jarl"), x.name + ": Jarl fehlt bei der ersten Sprechblase");
  }
});

test("Ende: am Schluss steht nur der Jarl in der Szene; alle Gegner sind weg (fliehen/zerfallen vollständig)", () => {
  for (const x of alleSzenen().filter((q) => q.w === "ende")) {
    const p = F.zeitplan(x.sz);
    const f = F.figurenBei(p, p.dauer - 0.01, x.hilfen);
    const dabei = { "m8_stahl ende": ["krieger", "krieger", "krieger"] }[x.name] || [];   // M8: drei Krieger mit Stahl-Ausrüstung stehen beim Jarl
    const TRUEMMER = ["truemmer", "stueck", "keule"];   // Frostherz (M4), Frost-Nest (M7) und Eisriese (M10) lassen Eistrümmer liegen – kein leerer Platz
    const trm = f.filter((q) => TRUEMMER.includes(q.art)), rest = f.filter((q) => !TRUEMMER.includes(q.art));
    gleich(rest.map((q) => q.art).filter((a) => a !== "gegner_jarl").sort(), ["jarl", ...dabei].sort(), x.name);   // nur Hrafnkel darf (als Sprecher, per figuren-Schritt) stehen bleiben
    gleich(rest.filter((q) => q.art !== "gegner_jarl").length, 1 + dabei.length, x.name + ": nur der Jarl" + (dabei.length ? " und seine Krieger" : ""));
    gleich(trm.length > 0, ["m5_gluttal ende", "m7_eis ende", "m10_eisriese ende"].includes(x.name), x.name + ": Trümmer bleiben nur nach dem Bruch von Frostherz, Nest und Riese liegen");
    // und die Gegner waren zwischendurch wirklich zu sehen
    const sicht = F.figurenBei(p, 0.8, x.hilfen);
    wahr(sicht.some((q) => q.art !== "jarl") || !x.sz.schritte.some((s) => s.gegner), x.name + ": Gegner bei 0,8 s sichtbar");
  }
});

test("Mission 5 (Ende von Akt 1): warmes Licht, Hrafnkel flieht zu Fuß zur Aschenküste und per Rabenschiff übers Meer (nicht durch Spielerland), Nebel vom Meer verschluckt das Schiff, Jarl: „… zum Nebelfjord“", () => {
  const e = DREH.szenen.m5_gluttal.ende, x = W.m5_gluttal, p = F.zeitplan(e);
  wahr(e.schritte.some((s) => s.licht), "Licht im Ende von M5"); wahr(p.dauer <= 29, "≤ 29 s: " + p.dauer);
  const lauf = e.schritte.find((s) => s.figuren && s.figuren.art === "gegner_jarl").figuren, schiffe = e.schritte.filter((s) => s.figuren && s.figuren.art === "rabenschiff").map((s) => s.figuren);
  const boden = (px, py) => BODEN[x.karte.boden[Math.floor(py) * x.karte.breite + Math.floor(px)]], gebietVon = (px, py) => x.karte.gebiete[x.karte.gebietVon[Math.floor(py) * x.karte.breite + Math.floor(px)]]?.id;
  const besitz = (id) => x.def.gebiete.find((q) => q.id === id)?.besitz;
  // Weg: Schwarzwacht, dann nur Schwarzwacht bzw. neutrale Küste (Aschenküste), nie Spielergebiet, nie Wasser
  const [ax, ay] = lauf.von.punkt, [bx, by] = lauf.nach.punkt, ids = new Set();
  for (let i = 0; i <= 60; i++) { const px = ax + (bx - ax) * i / 60, py = ay + (by - ay) * i / 60; wahr(boden(px, py) !== "wasser", "Weg im Wasser bei " + px.toFixed(1) + "," + py.toFixed(1)); const id = gebietVon(px, py); ids.add(id); wahr(besitz(id) !== "spieler", "Weg durch Spielerland " + id); }
  wahr(ids.has("schwarzwacht") && [...ids].every((id) => ["schwarzwacht", "aschenkueste"].includes(id)), "nur Schwarzwacht und Aschenküste: " + [...ids]);
  wahr(gebietVon(bx, by) === "aschenkueste" && x.karte.gebiete.find((q) => q.id === "aschenkueste").mitte.x > 40, "endet an der Aschenküste im Osten");
  // Schiff: nur im Wasser, kommt zur Küste, legt mit Hrafnkel ab und fährt hinaus (vom Land weg), verschwindet im Nebel
  gleich(schiffe.length, 2, "ankommen + ablegen");
  for (const sc of schiffe) for (let i = 0; i <= 40; i++) { const px = sc.von.punkt[0] + (sc.nach.punkt[0] - sc.von.punkt[0]) * i / 40, py = sc.von.punkt[1] + (sc.nach.punkt[1] - sc.von.punkt[1]) * i / 40; wahr(boden(px, py) === "wasser", "Rabenschiff über Land bei " + px.toFixed(1) + "," + py.toFixed(1)); }
  wahr(Math.hypot(schiffe[0].nach.punkt[0] - bx, schiffe[0].nach.punkt[1] - by) < 3.5, "das Schiff liegt neben Hrafnkel am Ufer");
  wahr(schiffe[1].nach.punkt[1] > schiffe[1].von.punkt[1] + 6, "legt ab und fährt hinaus aufs Meer");
  const stp = p.schritte.filter((s) => s.figuren && s.figuren.art === "rabenschiff"), hr = p.schritte.find((s) => s.sprechblase && s.sprechblase.wer === "hrafnkel"), hrf = p.schritte.find((s) => s.figuren && s.figuren.art === "gegner_jarl");
  wahr(hr.start >= hrf.start + lauf.dauer - 0.4, "er ruft vom Steg, nachdem er angekommen ist"); wahr(stp[1].start >= hr.ende - 0.5, "das Schiff legt erst ab, wenn er ausgesprochen hat");
  const am = (t) => F.figurenBei(p, t, x.hilfen); wahr(am(hr.start + 1).filter((q) => q.art === "gegner_jarl").length === 1 && am(hr.start + 1).some((q) => q.art === "rabenschiff"), "beim Ruf stehen Hrafnkel und das Schiff am Ufer");
  gleich(am(p.dauer - 0.01).filter((q) => ["rabenschiff", "gegner_jarl"].includes(q.art)).length, 0, "am Ende sind Schiff und Hrafnkel weg (im Nebel)");
  // Nebel vom Meer (Osten), mäßig dicht, schluckt das Schiff
  const nb = e.schritte.find((q) => q.nebel).nebel; gleich([nb.rand, nb.richtung], ["ost", "west"]); wahr(nb.dichte <= 0.5 && nb.dichte >= 0.4, "Dichte ca. 0,45");
  const tw = stp[1].start + stp[1].figuren.dauer * 0.8; wahr(F.nebelBei(p, tw).front >= 0.99 && F.nebelBei(p, tw).dichte >= 0.35, "das Schiff fährt in dichten Nebel");
  wahr(am(stp[1].start + stp[1].figuren.dauer + 0.1).filter((q) => q.art === "rabenschiff").every((q) => q.alpha < 0.6), "blendet im Nebel aus");
  // Texte: Hrafnkels Satz bleibt, Jarl nennt den Nebelfjord (Name aus M6 / Karte nebelfjord)
  const bl = blasenVon(e); wahr(bl.some((b) => b.wer === "hrafnkel" && b.text === "Behaltet euer Feuer! Im Westen erstickt jede Glut."));
  const jl = bl.filter((b) => b.wer === "jarl").at(-1); wahr(/Nebelfjord/.test(jl.text) && /Nebelfjord/.test(jl.text_en) && !/entkam|entkommen/.test(jl.text), "Jarl: " + jl.text);
  gleich(MI.missionNach(K, "m6_nebelfjord").karte, "nebelfjord"); wahr(lies("../src/daten/karten/nebelfjord.json").name === "Nebelfjord", "Nebelfjord ist der Name der Karte von M6");
  wahr(K.heerfahrten[1].missionen[0].story.vorher[0].includes("Hrafnkel ist entkommen"), "Akt 2 beginnt mit Hrafnkels Flucht");
  for (const q of alleSzenen().filter((q) => !["m5_gluttal ende", "m5_gluttal mitte", "m7_eis ende"].includes(q.name))) wahr(!q.sz.schritte.some((s) => s.licht), q.name + ": warmes Licht nur am Ende von M5 (Siegel) und M7 (Frost-Nest: der Boden taut)");
});

test("Fluchten: jeder Gegner, der flieht oder abfährt, läuft von uns weg – nicht in Gebiete des Spielers und weiter weg vom Jarl-Startplatz als er begann (alle Szenen)", () => {
  let n = 0;
  for (const x of alleSzenen()) {
    const gebietVon = (px, py) => x.karte.gebiete[x.karte.gebietVon[Math.floor(py) * x.karte.breite + Math.floor(px)]]?.id, besitz = (id) => x.def.gebiete.find((q) => q.id === id)?.besitz;
    const FEIND = ["gegner_jarl", "gegner_krieger", "frostkriecher", "hoehlenwicht", "fjordbestie", "rabenschiff"];
    const wege = [];
    for (const s of x.sz.schritte) {
      if (s.gegner && s.gegner.verhalten === "flieht") { const m = x.hilfen.mitte(s.gegner.gebiet), nach = F.ort(s.gegner.nach, x.hilfen); wege.push({ von: m, nach, was: s.gegner.art + " aus " + s.gegner.gebiet }); }
      if (s.figuren && ["gegner_jarl", "rabenschiff"].includes(s.figuren.art) && s.figuren.von.punkt && s.figuren.nach.punkt && (s.figuren.von.punkt[0] !== s.figuren.nach.punkt[0] || s.figuren.von.punkt[1] !== s.figuren.nach.punkt[1])) wege.push({ von: { x: s.figuren.von.punkt[0], y: s.figuren.von.punkt[1] }, nach: { x: s.figuren.nach.punkt[0], y: s.figuren.nach.punkt[1] }, was: s.figuren.art + " (figuren)" });
    }
    for (const w of wege) {
      n++;
      for (let i = 0; i <= 50; i++) { const px = w.von.x + (w.nach.x - w.von.x) * i / 50, py = w.von.y + (w.nach.y - w.von.y) * i / 50, id = gebietVon(px, py); if (id) wahr(besitz(id) !== "spieler", x.name + ": " + w.was + " flieht durch Spielerland (" + id + ")"); }
      const vorher = Math.hypot(w.von.x - x.jarl.x, w.von.y - x.jarl.y), nachher = Math.hypot(w.nach.x - x.jarl.x, w.nach.y - x.jarl.y);
      wahr(nachher > vorher, x.name + ": " + w.was + " läuft auf den Jarl zu (" + vorher.toFixed(1) + " → " + nachher.toFixed(1) + ")");
    }
  }
  wahr(n >= 12, "Fluchtwege geprüft: " + n);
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

test("Fliehende stehen beim Zögern ruhig: nur EIN kurzes Zucken vor dem Loslaufen, Weg stetig, Blickrichtung wechselt höchstens einmal", () => {
  const p = F.zeitplan(DREH.szenen.m3_rabenfels.ende), x = W.m3_rabenfels;
  for (const s of p.schritte.filter((q) => q.gegner && q.gegner.verhalten === "flieht")) {
    for (let i = 0; i < s.gegner.anzahl; i++) {
      const id = s.nr * 100 + i, los = s.start + i * 0.12 + s.gegner.zoegern, figur = (t) => F.figurenBei(p, t, x.hilfen).find((f) => f.id === id);
      const ruhe = figur(s.start + i * 0.12 + 0.5);
      let vorher = ruhe, wechsel = 0, maxSchritt = 0, maxAus = 0, spitzen = 0, steigt = false, wegVorher = 0;
      for (let t = s.start + i * 0.12 + 0.5; t < los + 1; t += 1 / 120) {
        const f = figur(t), ab = Math.hypot(f.x - ruhe.x, f.y - ruhe.y);
        if (t < los - F.ZUCK_S - 1e-9) wahr(ab < 1e-9, s.gegner.art + " " + i + ": bewegt sich beim Zögern (t=" + t.toFixed(2) + ")");
        if (t <= los) {
          maxAus = Math.max(maxAus, ab);
          if (ab > wegVorher + 1e-9) steigt = true; else if (steigt && ab < wegVorher - 1e-9) { spitzen++; steigt = false; }
          wegVorher = ab;
        }
        if (f.blick !== vorher.blick) wechsel++;
        maxSchritt = Math.max(maxSchritt, Math.hypot(f.x - vorher.x, f.y - vorher.y));
        vorher = f;
      }
      wahr(maxAus > 0.02 && maxAus < 0.15, "zuckt sichtbar, aber klein: " + maxAus);
      gleich(spitzen, 1, "genau ein Zucken (kein Hin- und Herzittern)");
      wahr(maxSchritt < 0.06, "Position stetig, größter Schritt je 1/120 s: " + maxSchritt);
      wahr(wechsel <= 1, "Blick wechselt höchstens einmal: " + wechsel);
      const amStart = figur(los);
      wahr(Math.hypot(amStart.x - ruhe.x, amStart.y - ruhe.y) < 1e-6, "kein Sprung beim Loslaufen");
    }
  }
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

// =====================================================================================================================
// Akt 2 „Hrafnkels Rache“ (Mission 6 bis 10)
// =====================================================================================================================
console.log("Filmszene im Spiel (Akt 2):");
const sz2 = (mid, w) => DREH.szenen[mid][w];
const blasen2 = () => AKT2.flatMap((mid) => ["anfang", "ende"].map((w) => ({ mid, w, name: mid + " " + w, bl: blasenVon(sz2(mid, w)) })));

test("Akt 1 bleibt unverändert (Drehbuch-Prüfsumme der Missionen 1 bis 5), Akt 2 hat je Mission Anfang und Ende", () => {
  // Bewusste Anpassung (Akt 2b/2c): Das Ende von M5 ist neu (Nebel vom Meer, Hrafnkel flieht per Rabenschiff). Alles andere in Akt 1 – M1 bis M4 und M5 Anfang, mit allen Texten, Zeiten und
  // Figuren – ist unverändert: Prüfsumme dieser Szenen wie vor Akt 2 (fdc6…af1a). In M5 Ende bleiben alle Texte bis auf den letzten Jarl-Satz („Nach Westen also. Wir folgen ihm!“ → „… zum Nebelfjord …“).
  // Bewusste Anpassung (Endkampf Akt 1, 25.12.2026): M4 Ende (Frostherz flieht), M5 mitte (neu) und M5 Ende (es zerspringt) sind neu.
  const d1 = DREH.szenen, teil = { m1: d1.m1_ankunft, m2: d1.m2_kupferhang, m3: d1.m3_rabenfels, m4: d1.m4_frostpass.anfang, m5a: d1.m5_gluttal.anfang };
  gleich(createHash("sha256").update(JSON.stringify(teil)).digest("hex"), "0920947a3a4ca9c0e800e2087a191d24257fb94281994803e352cdf8a21c4efb");
  gleich(blasenVon(d1.m5_gluttal.ende).map((b) => b.text), ["Das Frostherz ist zersprungen! Die Urglut lebt.", "Behaltet euer Feuer! Im Westen erstickt jede Glut.", "Übers Meer nach Westen, zum Nebelfjord. Wir folgen ihm!"]);
  gleich(AKT1.flatMap((m) => ["anfang", "ende"].map((w) => [m + " " + w, DREH.szenen[m][w].schritte.filter((q) => q.nebel).length])).filter((q) => q[1]), [["m5_gluttal ende", 1]], "Nebel in Akt 1 nur am Ende von M5");
  for (const m of AKT2) { wahr(sz2(m, "anfang") && sz2(m, "ende"), m + ": anfang + ende"); gleich(MI.missionNach(K, m).heerfahrt || "hrafnkels_rache", "hrafnkels_rache"); }
  gleich(K.heerfahrten[1].missionen.map((m) => m.id), AKT2, "Akt 2 hat in den Daten genau diese fünf Missionen");
});

test("Akt 2: Sprecher und Steigerung – Hrafnkel (rot) in jeder Szene genau einmal, der Frost tritt enger auf, kein Satz kommt zweimal vor (auch nicht aus Akt 1)", () => {
  const alle = alleSzenen().flatMap((x) => blasenVon(x.sz).map((b) => b.text));
  gleich(new Set(alle).size, alle.length, "alle Blasentexte der 20 Szenen verschieden");
  const hr = blasen2().flatMap((x) => x.bl.filter((b) => b.wer === "hrafnkel").map((b) => b.text));
  gleich(hr.length, 10); gleich(new Set(hr).size, 10);
  wahr(hr.every((t) => t.length <= 110), "Hrafnkel ≤ 110 Zeichen");
  // Hrafnkel und der Frost sprechen nacheinander: in M7, M8, M9 Anfang und in M10 Anfang antwortet der Frost sofort auf Hrafnkel (an seiner Figur)
  for (const [mid, w] of [["m7_eis", "anfang"], ["m8_stahl", "anfang"], ["m9_silber", "anfang"], ["m10_eisriese", "anfang"], ["m6_nebelfjord", "ende"], ["m7_eis", "ende"], ["m8_stahl", "ende"]]) {
    const p = F.zeitplan(sz2(mid, w)), h = p.schritte.find((s) => s.sprechblase && s.sprechblase.wer === "hrafnkel"), f = p.schritte.find((s) => s.sprechblase && s.sprechblase.wer === "frost" && s.start >= h.ende - 1e-9);
    wahr(f && f.start - h.ende <= 0.6, mid + " " + w + ": der Frost antwortet gleich nach Hrafnkel");
    const hf = F.figurenBei(p, h.start + h.d / 2, W[mid].hilfen).find((q) => q.art === "gegner_jarl") || F.figurenBei(p, f.start + 0.5, W[mid].hilfen).find((q) => q.art === "gegner_jarl");
    const o = F.ort(f.sprechblase.ort, W[mid].hilfen);
    wahr(hf && Math.hypot(o.x - hf.x, o.y - hf.y) <= 3.2, mid + " " + w + ": die Frost-Blase schwebt über Hrafnkel (spricht durch ihn)");
  }
  // Hrafnkel steigert sich: M6 noch im Schatten (Nebel), M10 Ende verliert er die Fassung („Nein!“) und flieht in den Schwarzen Horst
  const schatten = (mid, w) => sz2(mid, w).schritte.some((s) => s.figuren && s.figuren.art === "gegner_jarl" && s.figuren.schatten === true);
  wahr(schatten("m6_nebelfjord", "anfang") && schatten("m6_nebelfjord", "ende") && !schatten("m7_eis", "anfang"), "M6 im Schatten, ab M7 offen");
  const h10 = blasenVon(sz2("m10_eisriese", "ende")).find((b) => b.wer === "hrafnkel");
  wahr(/^Nein!/.test(h10.text) && /Schwarzen Horst/.test(h10.text), "M10 Ende: Hrafnkel außer sich");
  wahr(sz2("m10_eisriese", "ende").schritte.some((s) => s.gegner && s.gegner.art === "gegner_jarl" && s.gegner.verhalten === "flieht" && s.gegner.nach.punkt[0] < 8), "M10 Ende: er flieht nach Westen");
  // Namen wie in den Spieldaten
  const namen = { "Hafenmarkt": "Harbour Market", "Nebelsenke": "Mist Hollow", "Kupferkuppe": "Copper Knoll", "Eisenrinne": "Iron Gully", "Rabenwacht": "Ravenwatch", "Riesengrab": "Giant's Grave", "Kaltwald": "Cold Wood", "Eisriese": "Ice Giant", "Frost-Nest": "Frost Nest", "Schwarzen Horst": "Schwarzer Horst", "Köhlerei": "Charcoal Kiln", "Handelsposten": "Trading Post", "Speerträger": "Spearmen" };
  for (const x of blasen2()) for (const b of x.bl) for (const [de, en] of Object.entries(namen)) if (b.text.includes(de)) wahr(b.text_en.includes(en) || (de === "Speerträger" && /Spearm/.test(b.text_en)) || (de === "Eisriese" && /Ice Giant/.test(b.text_en)), x.name + ": " + de + " ≠ " + en + " in EN: " + b.text_en);
});

test("Akt 2: Seefahrt (und Rabenschiff in M5) – nur das gecharterte Händlerschiff am Kai von Mission 6 (neutrale Segel, nie ein eigenes Kriegsschiff), sonst kein Schiff und kein Wort davon", () => {
  const mitSchiff = [];
  for (const x of alleSzenen()) for (const s of x.sz.schritte) if (s.figuren && /schiff|boot/i.test(s.figuren.art)) mitSchiff.push(x.name + ":" + s.figuren.art);
  gleich(mitSchiff, ["m5_gluttal ende:rabenschiff", "m5_gluttal ende:rabenschiff", "m6_nebelfjord anfang:haendlerschiff"], "nur das Rabenschiff (M5 Ende, Feind) und der gecharterte Händler (M6 Anfang); kein eigenes Schiff");
  for (const x of alleSzenen().filter((q) => AKT2.includes(q.mid))) for (const b of blasenVon(x.sz)) wahr(!/Kriegsschiff|Langschiff|Drachenboot|Flotte|Schiffe|longship|warship|fleet|dragon ?ship/i.test(b.text + " " + b.text_en), x.name + ": kein eigenes Schiff im Text: " + b.text);
  // Das Schiff fährt im Wasser zum Kai von Hafenmarkt (Steg am Kai), bremst vor dem Anlegen, zeigt mit dem Bug in Fahrtrichtung, verschwindet vor dem Szenenende
  const sz = sz2("m6_nebelfjord", "anfang"), p = F.zeitplan(sz), st = p.schritte.find((s) => s.figuren && s.figuren.art === "haendlerschiff"), hH = W.m6_nebelfjord.hilfen;
  const f0 = F.figurenBei(p, st.start + 0.5, hH).find((q) => q.art === "haendlerschiff"), f1 = F.figurenBei(p, st.start + st.figuren.dauer * 0.5, hH).find((q) => q.art === "haendlerschiff"), f2 = F.figurenBei(p, st.start + st.figuren.dauer + 0.1, hH).find((q) => q.art === "haendlerschiff");
  wahr(f0 && f0.fahrt === true && f2 && f2.fahrt === false && f2.pose === "stehen", "fährt, dann liegt es");
  wahr(Math.abs(f0.kurs + Math.PI / 2) < 0.15, "Kurs nach Norden (−π/2): " + f0.kurs.toFixed(2));
  wahr((f1.y - f0.y) < 0 && (f2.y - f1.y) < 0 && Math.abs(f2.y - f1.y) < Math.abs(f1.y - f0.y), "kommt voran und wird langsamer (bremst)");
  const kai = W.m6_nebelfjord.karte.gebiete.find((q) => q.id === "hafenmarkt").bauplaetze.find((q) => q.kai);
  wahr(Math.hypot(f2.x - kai.x, f2.y - kai.y) <= 3, "liegt am Kai des Hafenmarkts");
  gleich(F.figurenBei(p, p.dauer - 0.01, hH).filter((q) => q.art === "haendlerschiff").length, 0, "am Szenenende weg");
  // Zeichner: neutrale Segel (stil frei), nie das blau-goldene Spielerschiff
  const g = readFileSync(new URL("../src/darstellung/gebietskarte.js", import.meta.url), "utf8"), i = g.indexOf('f.art === "haendlerschiff"');
  wahr(i > 0 && /stil: "frei"/.test(g.slice(i, i + 400)) && /eigen: false/.test(g.slice(i, i + 400)), "Zeichner: stil frei, eigen false");
  wahr(F.pruefeSzene({ schritte: [{ figuren: { art: "haendlerschiff", anzahl: 5, von: { punkt: [1, 1] }, nach: { punkt: [2, 2] }, dauer: 3 } }] }, []).some((q) => /Händlerschiff/.test(q)), "höchstens drei Händlerschiffe");
});

test("Neue Figurenarten (Speerträger, Berserker, Eisriese), Ausrüstung, Größe, Ausblenden: Format, Prüfung und Zeichner", () => {
  for (const a of ["speertraeger", "berserker", "eisriese", "haendlerschiff"]) wahr(F.FIGUREN_ARTEN.includes(a), a);
  wahr(F.GEGNER_ARTEN.includes("eisriese") && F.VERHALTEN.includes("faellt") && F.ARTEN.includes("beben"));
  wahr(!F.SPRECHER.includes("eisriese") && !F.SPRECHER.includes("haendlerschiff"), "kein Sprecher");
  // Speerträger/Berserker kommen in den Szenen vor und laufen von der Seite in eigenes Land (der Einlauf-Test prüft den Weg)
  const arten = new Set(alleSzenen().flatMap((x) => x.sz.schritte.filter((s) => s.figuren).map((s) => s.figuren.art)));
  for (const a of ["speertraeger", "berserker", "eisriese", "haendlerschiff"]) wahr(arten.has(a), a + " kommt in einer Szene vor");
  const f = (o) => F.pruefeSzene({ schritte: [{ figuren: { art: "krieger", anzahl: 1, von: { punkt: [1, 1] }, nach: { punkt: [2, 2] }, dauer: 2, ...o } }] }, []);
  gleich(f({ ausruestung: 3 }), []); wahr(f({ ausruestung: 4 }).length > 0 && f({ ausruestung: 1.5 }).length > 0, "Ausrüstung 0..3, ganzzahlig");
  wahr(F.pruefeSzene({ schritte: [{ figuren: { art: "siedler", anzahl: 1, von: { punkt: [1, 1] }, nach: { punkt: [2, 2] }, dauer: 2, ausruestung: 2 } }] }, []).some((q) => /ausruestung nur für/.test(q)), "Siedler tragen keine Ausrüstung");
  gleich(f({ groesse: 2 }), []); wahr(f({ groesse: 9 }).length > 0 && f({ groesse: 0.1 }).length > 0, "Größe 0,5..4");
  wahr(f({ ausblenden: 1 }).some((q) => /bleibt: false/.test(q)), "ausblenden nur mit bleibt: false"); gleich(f({ ausblenden: 1, bleibt: false }), []);
  // Figuren: Größe und Ausrüstung kommen am Zeichner an, Ausblenden läuft in den letzten Sekunden (bleibt: false)
  const p = F.zeitplan({ schritte: [{ figuren: { art: "krieger", anzahl: 1, von: { punkt: [5, 5] }, nach: { punkt: [5, 5] }, dauer: 0.1, streuung: 0, bleibt: false, zeigen: 3, ausblenden: 1, groesse: 2, ausruestung: 3 } }] });
  const a = F.figurenBei(p, 1, hilfen)[0]; gleich([a.groesse, a.ausruestung, a.alpha], [2, 3, 1]);
  const b = F.figurenBei(p, 2.6, hilfen)[0]; wahr(b.alpha > 0.1 && b.alpha < 0.9, "blendet aus " + b.alpha); wahr(F.figurenBei(p, 2.0, hilfen)[0].alpha === 1, "vorher voll da"); gleich(F.figurenBei(p, 3.3, hilfen).length, 0, "danach weg");
  // Ohne die neuen Felder bleibt die Figur wie in Akt 1 (keine zusätzlichen Schlüssel)
  gleich(Object.keys(F.figurenBei(F.zeitplan({ schritte: [{ figuren: { art: "jarl", anzahl: 1, von: { punkt: [1, 1] }, nach: { punkt: [2, 2] }, dauer: 2 } }] }), 1, hilfen)[0]).sort(), ["alpha", "art", "blick", "flucht", "id", "kleid", "pose", "schatten", "x", "y"]);
  // Zeichner und Abspieler
  const g = readFileSync(new URL("../src/darstellung/gebietskarte.js", import.meta.url), "utf8");
  wahr(/ausruestung: f\.ausruestung \|\| 0/.test(g) && /ctx\.scale\(grp, grp\)/.test(g) && /\["jarl", "krieger", "speertraeger", "berserker"\]/.test(g), "Zeichner: Ausrüstung, Größe, eigene Seite für Speerträger/Berserker");
  const q = readFileSync(new URL("../src/darstellung/filmszene.js", import.meta.url), "utf8");
  wahr(/st\.figuren\.art === "eisriese"/.test(q) && /verbergeTypen: \[\.\.\.eigene\]/.test(q), "echter Eisriese wird in der Szene verborgen");
});

test("Beben: Kamera wackelt sanft ein und aus, ohne Beben ruhig; Dauer zählt zur Szene; Prüfung", () => {
  const p = F.zeitplan({ schritte: [{ warte: 1 }, { beben: { dauer: 4, staerke: 0.8 } }] });
  gleich(F.wackelBei(p, 0.5), { x: 0, y: 0 }); gleich(F.wackelBei(p, 5.2), { x: 0, y: 0 }); gleich(p.dauer, 5);
  const amp = (t) => { let m = 0; for (let i = 0; i < 40; i++) { const w = F.wackelBei(p, t + i * 0.0025); m = Math.max(m, Math.abs(w.x), Math.abs(w.y)); } return m; };
  wahr(amp(1.05) < amp(2.5) && amp(4.9) < amp(2.5) && amp(2.5) > 0.05, "sanft ein, voll, sanft aus: " + [amp(1.05), amp(2.5), amp(4.9)].map((v) => v.toFixed(3)).join("/"));
  const pst = (s) => F.pruefeSzene({ schritte: [{ beben: s }] }, []);
  gleich(pst({ dauer: 3 }), []); gleich(pst({ dauer: 3, staerke: 1 }), []); wahr(pst({ dauer: 0.1 }).length > 0 && pst({ dauer: 3, staerke: 2 }).length > 0 && pst({ dauer: 3, staerke: -1 }).length > 0);
  for (const [mid, w] of [["m9_silber", "ende"], ["m10_eisriese", "anfang"]]) wahr(sz2(mid, w).schritte.some((s) => s.beben), mid + " " + w + ": Boden bebt");
});

test("Eisriese fällt (M10 Ende), neu aus Körperteilen: wankt (Drehung um den Fußpunkt), knickt ein, Keule fällt, leuchtende Risse, Blitz, zerfällt in eigene Bruchstücke mit Schwerkraft, Staub, Trümmerhaufen bleibt; nie gestaucht, kein Ring im Fall", () => {
  const dauer = 6.8, { tBruch, nach } = F.fallZeiten(dauer);
  nahe(tBruch + nach, dauer, 1e-9); wahr(F.FALL_NACHSPIEL_S >= F.BRUCH_NACHSPIEL_S && tBruch > 3.5 && dauer >= 6 && dauer <= 7.5, "Fall dauert ca. 6–7 s");
  const z = (q) => F.fallZustand(q * tBruch, dauer, 7);
  const k = [0, 0.2, 0.4, 0.6, 0.8, 0.95].map((q) => z(q).knie);
  gleich(k[0], 0); wahr(k.every((v, i) => i === 0 || v >= k[i - 1]) && k[5] > 0.99, "ein Bein knickt immer tiefer ein: " + k.map((v) => v.toFixed(2)).join(" "));
  const amp = (q) => { let m = 0; for (let i = 0; i < 40; i++) m = Math.max(m, Math.abs(F.fallZustand(q * tBruch + i * 0.02, dauer, 7).wank - F.RIESE_LEAN * F.fallZustand(q * tBruch + i * 0.02, dauer, 7).knie)); return m; };
  wahr(amp(0.05) < amp(0.3) && amp(0.3) < amp(0.6), "wankt immer stärker: " + [amp(0.05), amp(0.3), amp(0.6)].map((v) => v.toFixed(3)).join(" < "));
  nahe(F.fallZustand(tBruch - 1e-6, dauer, 7).wank, F.RIESE_LEAN, 0.003, "kurz vor dem Bruch genau in der Haltung, in der das Bild geschnitten wird");
  wahr(z(0.2).risse < z(0.5).risse && z(0.5).risse < z(0.95).risse && z(0.99).risse > 0.95, "Risse wachsen");
  const k0 = F.fallZustand(-1, dauer, 7); wahr(k0.sichtbar === true && k0.risse === 0 && k0.knie === 0 && k0.ring === true && k0.keule.frei === false && k0.stuecke.length === 0, "vorher: steht unversehrt, mit rotem Gegner-Ring");
  wahr(z(0.1).ring === false && z(0.5).ring === false && z(0.99).ring === false, "der rote Ring ist weg, sobald der Fall beginnt");
  // Keule: bleibt in der Hand, fällt dann mit Schwerkraft, schlägt auf, bleibt liegen; Staub beim Aufschlag
  wahr(z(0.5).keule.frei === false && z(0.6).keule.frei === true, "Keule fällt ab ca. 55 %");
  const kt = []; for (let u = tBruch * 0.55; u < tBruch; u += 0.05) kt.push(F.fallZustand(u, dauer, 7).keule.y); wahr(kt.every((v, i) => i === 0 || v >= kt[i - 1] - 1e-9) && kt.at(-1) === -0.1 && F.fallZustand(tBruch - 0.01, dauer, 7).keule.aufgeschlagen, "Keule fällt und schlägt auf");
  wahr(F.fallZustand(z(0.5).tKeuleAuf + 0.3, dauer, 7).staub.length > 0 && F.fallZustand(0.1, dauer, 7).staub.length === 0, "Schneestaub beim Aufschlag der Keule");
  // Bruch: Blitz, Splitter, Wackeln; der Körper wird zu eigenen Stücken
  const nb = F.fallZustand(tBruch + 0.05, dauer, 7);
  gleich(nb.sichtbar, false); wahr(nb.blitz > 0.8 && nb.wackel > 0.8, "Blitz + Wackeln beim Zerbersten"); gleich(nb.splitter.length, 28); gleich(nb.stuecke.length, 24, "24 Bruchstücke");
  wahr(nb.staub.length >= 10, "Staubwolke beim Bruch " + nb.staub.length);
  // Voronoi-Bruchstücke: überdecken das Bild lückenlos (Flächen ergeben 1), feste Saat
  const st = F.bruchStuecke(7); wahr(Math.abs(st.reduce((a, q) => a + q.flaeche, 0) - 1) < 1e-6 && st.length === 24 && st.every((q) => q.poly.length >= 3), "Bruchkanten decken das Bild ab");
  gleich(JSON.stringify(F.bruchStuecke(7).map((q) => q.poly)), JSON.stringify(st.map((q) => q.poly)), "feste Saat"); wahr(JSON.stringify(F.bruchStuecke(8)[0].poly) !== JSON.stringify(st[0].poly), "andere Saat, andere Kanten");
  // Schwerkraft: Stücke fallen (y wächst), schlagen auf (schrumpfen), bleiben liegen; Anfangshaltung = Schwerpunkt im Körper
  const s0 = F.stueckBei(st[10], 0, 7); nahe(s0.x, st[10].hx, 1e-9); nahe(s0.y, st[10].hy, 1e-9); gleich(s0.rot, 0);
  let hoeher = 0, gelandet = 0, ruhend = 0;
  for (const q of st) { const a = F.stueckBei(q, 0.15, 7), b = F.stueckBei(q, 0.3, 7), c = F.stueckBei(q, 4.9, 7), c2 = F.stueckBei(q, 5.5, 7); if (b.y > a.y - 1e-9 || b.aufgeschlagen) hoeher++; if (c.aufgeschlagen && c.skala < 1) gelandet++; if (c.ruht && c.y === c2.y && c.x === c2.x && c.rot === c2.rot) ruhend++; }
  wahr(hoeher === 24 && gelandet === 24 && ruhend === 24, "alle 24 Stücke fallen, schlagen auf, schrumpfen und bleiben liegen: " + [hoeher, gelandet, ruhend]);
  wahr(st.every((q) => F.stueckBei(q, 4.9, 7).y > -(0.06 + 0.04 + F.HAUFEN_HOEHE) - 1e-9), "liegen am Boden (höchstens Haufenhöhe)");
  // Haufen statt langer Reihe: schmal, in der Mitte höher als am Rand, mit Tiefe (Brocken davor und dahinter), feste Saat
  const ruh = st.map((q) => ({ q, r: F.stueckBei(q, 4.9, 7) })), brt = Math.max(...ruh.map((a) => a.r.x)) - Math.min(...ruh.map((a) => a.r.x)), brtVor = Math.max(...st.map((q) => q.hx)) - Math.min(...st.map((q) => q.hx));
  wahr(brt < 0.62 * brtVor && brt < 0.85, "Haufen ist schmal: " + brt.toFixed(2) + " statt " + brtVor.toFixed(2) + " Körperhöhen");
  const mitte = ruh.filter((a) => Math.abs(a.r.x) < 0.15), rand = ruh.filter((a) => Math.abs(a.r.x) > 0.3), mw = (l) => l.reduce((s, a) => s + a.r.y, 0) / l.length;
  wahr(mitte.length >= 3 && rand.length >= 3 && mw(mitte) < mw(rand) - 0.05, "Mitte höher als der Rand: " + mw(mitte).toFixed(2) + " < " + mw(rand).toFixed(2));
  wahr(ruh.filter((a) => a.r.d > 0.08).length >= 3 && ruh.filter((a) => a.r.d < -0.08).length >= 3, "einzelne Brocken liegen davor und dahinter");
  gleich(JSON.stringify(ruh.map((a) => a.r)), JSON.stringify(st.map((q) => F.stueckBei(q, 4.9, 7))), "feste Saat: derselbe Haufen"); wahr(JSON.stringify(st.map((q) => F.stueckBei(q, 4.9, 8).d)) !== JSON.stringify(ruh.map((a) => a.r.d)), "andere Saat, andere Tiefen");
  gleich(F.stueckBei(st[10], 0, 7).d, 0, "am Anfang keine Tiefe, sie wächst mit dem Zusammensacken");
  const e = F.fallZustand(dauer, dauer, 7); gleich([e.leer, e.truemmer, e.sichtbar, e.splitter.length, e.glitzer.length], [false, true, false, 0, 0], "am Ende bleiben die Trümmer liegen");
  // Zeitlupe um den Bruch
  const sz = sz2("m10_eisriese", "ende"), p = F.zeitplan(sz), stp = p.schritte.find((s) => s.gegner && s.gegner.verhalten === "faellt"), g = stp.gegner, hH = W.m10_eisriese.hilfen;
  const tb = stp.start + g.zoegern + F.fallZeiten(g.dauer).tBruch;
  gleich([F.tempoBei(p, tb - 1), F.tempoBei(p, tb), F.tempoBei(p, tb + 0.05), F.tempoBei(p, tb + 0.5)], [1, F.ZEITLUPE_RATE, F.ZEITLUPE_RATE, 1], "Zeitlupe nur kurz um den Bruch");
  nahe((F.ZEITLUPE_VOR + F.ZEITLUPE_NACH) / F.ZEITLUPE_RATE, 0.6, 1e-9, "echte Dauer ca. 0,6 s");
  // im Drehbuch: M10 Ende
  wahr(g.art === "eisriese" && g.gebiet === "riesengrab" && g.groesse >= 2 && g.dauer >= 6 && g.dauer <= 7.5, "großer Eisriese im Riesengrab");
  wahr(F.kameraBei(p, 1, { x: 0, y: 0, zoom: 1 }, hH).zoom >= 4, "Kamera nah: Zoom");
  let f = F.figurenBei(p, tb - 1.2, hH).find((q) => q.art === "eisriese");
  wahr(f && f.groesse === g.groesse && f.bruch.knie > 0.6 && f.bruch.risse > 0.6 && f.bruch.ring === false && f.bruch.keule.frei === true, "kurz vor dem Bruch: tief im Knie, Risse, Keule am Boden, kein Ring");
  gleich(F.figurenBei(p, stp.start + 0.1, hH).find((q) => q.art === "eisriese").bruch.ring, true, "vor dem Fall noch der Ring");
  f = F.figurenBei(p, tb + 0.9, hH); wahr(!f.some((q) => q.art === "eisriese") && f.filter((q) => q.art === "splitter").length >= 28 && f.filter((q) => q.art === "stueck").length === 24 && f.some((q) => q.art === "staub"), "zerfällt in 24 eigene Stücke, Splitter und Staub");
  // Seitenverhältnis: nie gestaucht – die Figur hat in jedem Bild Größe grp (keine Skalierung), die Bewegung steckt nur in Drehung/Beinen
  const grs = new Set(); for (let t = stp.start; t < tb; t += 0.1) { const q = F.figurenBei(p, t, hH).find((x) => x.art === "eisriese"); if (q) grs.add(q.groesse); } gleich([...grs], [g.groesse], "gleiche Größe in jedem Bild");
  wahr(F.wackelBei(p, tb + 0.1).x !== 0 && F.blitzBei(p, tb + 0.05) > 0.8, "Kamerawackeln + Blitz"); wahr(F.blitzBei(p, 0.5) === 0);
  const ende = F.figurenBei(p, stp.ende + 0.01, hH).filter((q) => !["jarl", "gegner_jarl"].includes(q.art));
  wahr(ende.filter((q) => q.art === "stueck").length === 24 && ende.some((q) => q.art === "keule") && ende.every((q) => ["stueck", "keule", "staub", "splitter"].includes(q.art)), "danach: Haufen Eistrümmer (24 Stücke) und die Keule liegen am Boden");
  wahr(F.wackelBei(p, 3).x !== 0 || F.wackelBei(p, 3).y !== 0, "Der ganze Fall grollt");
  const jb = p.schritte.find((s) => s.sprechblase && s.sprechblase.wer === "jarl"); wahr(jb.start >= tb + 3, "Jarl spricht nach dem Fall"); wahr(/Schwarzen Horst/.test(jb.sprechblase.text) && /Schwarzer Horst/.test(jb.sprechblase.text_en));
  wahr(p.dauer <= 25 && p.dauer + 0.4 <= 25, "Ende ≤ 25 s (auch mit Zeitlupe): " + p.dauer);
  gleich(F.pruefeSzene({ schritte: [{ gegner: { verhalten: "faellt", gebiet: "espenwald", art: "eisriese", anzahl: 1, dauer: 7, groesse: 2.4 } }] }, ["espenwald"]), []);
  wahr(F.pruefeSzene({ schritte: [{ gegner: { verhalten: "faellt", gebiet: "espenwald", art: "fjordbestie", anzahl: 1, dauer: 8 } }] }, ["espenwald"]).some((q) => /eisriese/.test(q)), "faellt gibt es nur für den Eisriesen");
  const bf = F.figurenBei(F.zeitplan(DREH.szenen.m5_gluttal.ende), 2, W.m5_gluttal.hilfen).find((q) => q.bruch); wahr(bf && bf.bruch.knie === undefined && bf.bruch.wank === undefined, "Frostherz ohne Knie");
  // Zeichner: aus Körperteilen, Drehung statt Stauchung, Bruchstücke aus einem einmal vorbereiteten Bild
  const gk = quelle("src/darstellung/gebietskarte.js"), fh = quelle("src/darstellung/frostherz.js"), fa = quelle("src/darstellung/filmszene.js"), er = quelle("src/darstellung/eisriese.js");
  wahr(/zeichneEisriese\(ctx, it\.mx, it\.my, RIESE_FILM_H \* grp/.test(gk) && /zeichneRieseStueck\(ctx/.test(gk) && /art === "truemmer"/.test(gk), "Zeichner eingebaut");
  wahr(/export function zeichneEisriese/.test(er) && !/function zeichneEisriese/.test(fh) && /c\.rotate\(o\.wank \|\| 0\)/.test(er) && /function bein\(/.test(er) && !/c\.scale\(1, stauch\)|stauch =/.test(er), "Riese aus Körperteilen, Wanken = Drehung, Knie per Gelenk – keine Stauchung");
  wahr(/const _bilder = new Map\(\)/.test(fh) && /const _stuecke = new Map\(\)/.test(fh) && (fh.match(/createElement\("canvas"\)/g) || []).length === 2 && (er.match(/createElement/g) || []).length === 0 && /riesenBild\(hpx\)/.test(fh), "Bild des Riesen und jedes Bruchstück nur einmal vorbereitet (Zwischenspeicher), nie je Bild");
  wahr(/if \(_stuecke\.has\(key\)\) return _stuecke\.get\(key\)/.test(fh) && /g\.clip\(\)/.test(fh) && /"source-atop"/.test(fh), "Bruchkante nur, wo Eis ist (keine schwebenden Linien)");
  wahr(/tempoBei\(plan, ts\)/.test(fa), "Abspieler: Zeitlupe");
});

test("Akt 2 Anfang/Ende: Einläufe nur von der Seite in eigenes/neutrales Land (nie durch Frost-/Rabenland), Jarl läuft zu seinem echten Startplatz; M10 Ende leitet in den Schwarzen Horst (Mission 11/12 gibt es in den Daten noch nicht)", () => {
  for (const mid of AKT2) {
    const a = F.zeitplan(sz2(mid, "anfang")), x = W[mid], j = F.figurenBei(a, a.dauer - 0.01, x.hilfen).find((f) => f.art === "jarl");
    nahe(j.x, x.jarl.x, 1e-6, mid + " Jarl x"); nahe(j.y, x.jarl.y, 1e-6, mid + " Jarl y");
    const sieht = F.figurenBei(a, 0.6, x.hilfen);
    wahr(!sieht.some((f) => f.art === "jarl"), mid + ": der Jarl läuft erst später ein (nicht schon beim ersten Bild im Feindland)");
  }
  gleich(MI.missionNach(K, "m10_eisriese").story.nachher.at(-1).includes("Schwarzen Horst"), true);
  gleich(K.heerfahrten[1].missionen.length, 5, "nach M10 folgen in den Daten (noch) keine Missionen 11 und 12 – das Ende leitet über");
  const q = readFileSync(new URL("../src/darstellung/heerfahrt.js", import.meta.url), "utf8");
  wahr(/q\.art === "besiegen" && q\.typ/.test(q) && /q\.art === "gebaeude" && q\.typ/.test(q) && /p\.kai/.test(q), "Vorschau ?filmszene=ende kennt „besiege …“ (Eisriese) und „baue …“ (Handelsposten am Kai); „zerstöre Frost-Nest“ = besitzen");
});

// =====================================================================================================================
// Akt 2b: Nebel, größerer Hrafnkel, Frost-Nest, Stahlglanz, Händlerschiff, feste Frost-Blase
// =====================================================================================================================
console.log("Filmszene im Spiel (Akt 2b):");
import * as ATMO from "../src/logik/atmosphaere.js";

test("Nebel-Schritt: blendet ein, hält, blendet aus, Wogen schwanken sanft, Rand rollt heran, Drift mit festen Bahnen und ohne Zufall; Prüfung", () => {
  const p = F.zeitplan({ schritte: [{ warte: 1 }, { nebel: { dauer: 10, dichte: 0.8, richtung: "ost" } }] });
  gleich(F.nebelBei(p, 0.5).dichte, 0); gleich(F.nebelBei(p, 11.2).dichte, 0);
  const d = (t) => F.nebelBei(p, t).dichte;
  wahr(d(1.5) > 0 && d(1.5) < 0.8 && d(4) > 0.7 && d(6) > 0.79 && d(10.2) < 0.5 && d(10.2) > 0, "ein, voll, aus: " + [d(1.5), d(4), d(6), d(10.2)].map((v) => v.toFixed(2)));
  gleich(p.dauer, 11, "Nebel zählt zur Szenendauer");
  const w = F.zeitplan({ schritte: [{ nebel: { dauer: 12, dichte: 0.6, wogen: 3 } }] }), werte = []; for (let t = 4; t < 8; t += 0.05) werte.push(F.nebelBei(w, t).dichte);
  wahr(Math.min(...werte) >= 0.6 * 0.55 - 1e-9 && Math.max(...werte) > Math.min(...werte) + 0.05, "Wogen: nie unter 55 % der Dichte, aber spürbar schwankend");
  const r = F.zeitplan({ schritte: [{ nebel: { dauer: 10, dichte: 0.8, rand: "west" } }] });
  wahr(F.nebelBei(r, 1).front < F.nebelBei(r, 3).front && F.nebelBei(r, 5).front >= 0.99 && F.nebelBei(r, 5).rand === "west", "rollt vom Rand heran");
  gleich(F.nebelBei(p, 5).front, 1, "ohne rand liegt er gleich über dem ganzen Bild");
  const a = F.nebelDrift(12.5, "ost", 1), b = F.nebelDrift(12.5, "ost", 1);
  gleich(a, b, "feste Bahnen"); wahr(F.nebelDrift(20, "ost")[0].x > a[0].x && F.nebelDrift(20, "west")[0].x < F.nebelDrift(12.5, "west")[0].x, "driftet in die Richtung");
  gleich(F.nebelDrift(0, "ost", 1, true), F.nebelDrift(99, "ost", 1, true), "reduced-motion: steht still");
  gleich(F.nebelDrift(5, "ost", 0), F.nebelDrift(50, "ost", 0), "tempo 0 steht still");
  const pn = (n) => F.pruefeSzene({ schritte: [{ nebel: n }] }, []);
  gleich(pn({ dauer: 5 }), []); gleich(pn({ dauer: 5, dichte: 0.5, richtung: "west", rand: "nord", wogen: 2 }), []);
  wahr(pn({ dauer: 0.2 }).length && pn({ dauer: 5, dichte: 2 }).length && pn({ dauer: 5, richtung: "oben" }).length && pn({ dauer: 5, rand: "x" }).length, "Prüfung lehnt Unsinn ab");
});

test("Nebel M6: beide Szenen haben Nebel über die ganze Länge, Blasen liegen darüber (Nebel-Ebene unter der Blase, unter den Balken), Längen bleiben; M5 Ende: Nebel rollt von Westen heran, Hrafnkel flieht hinein; Akt-1-Texte gleich", () => {
  for (const w of ["anfang", "ende"]) {
    const sz = sz2("m6_nebelfjord", w), p = F.zeitplan(sz), n = sz.schritte.filter((q) => q.nebel);
    gleich(n.length, 1, "m6 " + w + ": ein Nebel-Schritt"); wahr(n[0].ab <= 0.3 && n[0].ab + n[0].nebel.dauer >= p.dauer - 0.6, "Nebel fast über die ganze Szene");
    const dichten = []; for (let t = p.dauer * 0.32; t < p.dauer * 0.74; t += 0.5) dichten.push(F.nebelBei(p, t).dichte);
    wahr(Math.min(...dichten) > 0.15 && Math.max(...dichten) >= 0.4, "m6 " + w + ": Nebel dicht aber nie 100 %: " + Math.max(...dichten).toFixed(2)); wahr(Math.max(...dichten) <= 0.8);
  }
  const m5 = DREH.szenen.m5_gluttal.ende, p5 = F.zeitplan(m5), nb = m5.schritte.find((q) => q.nebel).nebel, st = p5.schritte.find((q) => q.nebel);
  gleich(nb.rand, "ost", "der Nebel kommt vom Meer (Osten)"); wahr(p5.dauer <= 29, "M5 Ende ≤ 29 s: " + p5.dauer);
  wahr(F.nebelBei(p5, st.start + 1).front < F.nebelBei(p5, st.start + 6).front && F.nebelBei(p5, st.start + 1).rand === "ost", "rollt heran");
  const q = quelle("src/darstellung/filmszene.js"); wahr(/\.fs-nebel \{[^}]*z-index:0/.test(q) && /nebelBei\(plan, t\)/.test(q) && /prefers-reduced-motion: reduce\)"\)\.matches/.test(q) && /szene\.schritte\.some\(\(st\) => st\.nebel\)/.test(q), "Abspieler: Nebel-Ebene (nur bei Nebel-Szenen, reduced-motion beachtet)");
});

test("Nebel im Spiel (Atmosphäre M6): aus den Missionsdaten, nur in M6, dünner mit Hafenmarkt, nie dichter als NEBEL_MAX; reduced-motion; keine Spielregel berührt", () => {
  const m6 = MI.missionNach(K, "m6_nebelfjord"), cfg = ATMO.nebelEinstellung(m6);
  wahr(cfg && cfg.dichte > cfg.duenn && cfg.duenn > 0 && cfg.duenn_bei === "hafenmarkt", "M6 hat Nebel mit duenn_bei");
  wahr(W.m6_nebelfjord.ids.includes(cfg.duenn_bei) && W.m6_nebelfjord.karte.gebiete.find((g) => g.id === "hafenmarkt"), "das Gebiet heißt wirklich hafenmarkt (Hafenmarkt)");
  for (const m of K.heerfahrten.flatMap((h) => h.missionen)) if (m.id !== "m6_nebelfjord") gleich(ATMO.nebelEinstellung(m), null, m.id + ": kein Nebel");
  gleich(ATMO.nebelEinstellung({}), null); gleich(ATMO.nebelEinstellung({ atmosphaere: { nebel: "viel" } }), null);
  gleich(ATMO.nebelZiel(cfg, { besitz: { hafenmarkt: "neutral" } }), cfg.dichte); gleich(ATMO.nebelZiel(cfg, { besitz: { hafenmarkt: "gegner" } }), cfg.dichte);
  gleich(ATMO.nebelZiel(cfg, { besitz: { hafenmarkt: "spieler" } }), cfg.duenn, "dünner, sobald der Spieler den Hafenmarkt besitzt"); gleich(ATMO.nebelZiel(null, {}), 0);
  const gross = ATMO.nebelEinstellung({ atmosphaere: { nebel: { dichte: 5, duenn: -1, tempo: 99, richtung: "quer" } } });
  gleich([gross.dichte, gross.duenn, gross.tempo, gross.richtung], [ATMO.NEBEL_MAX, 0, 3, "ost"], "Werte werden begrenzt");
  let j = cfg.dichte; for (let i = 0; i < 400; i++) j = ATMO.nebelAngleichen(j, cfg.duenn, 0.1, 6);
  nahe(j, cfg.duenn, 1e-9, "wird sanft dünner"); wahr(ATMO.nebelAngleichen(0.4, 0.1, 0.1, 6) < 0.4 && ATMO.nebelAngleichen(0.4, 0.1, 0.1, 6) > 0.1, "kein Sprung");
  const h = quelle("src/darstellung/heerfahrt.js");
  wahr(/nebelEinstellung\(mission\)/.test(h) && /nebelOverlay\(\)/.test(h) && /prefers-reduced-motion: reduce\)"\)\.matches/.test(h) && /document\.hidden/.test(h) && /jetzt - letzte < 48/.test(h) && /cv\.width = w; cv\.height = h/.test(h), "Spiel: Overlay, halbe Auflösung, gedrosselt, Tab im Hintergrund pausiert, reduced-motion");
  const n = quelle("src/darstellung/nebel.js"); wahr(/pointer-events:none/.test(n) && (n.match(/createElement\("canvas"\)/g) || []).length === 2 && /TEX = c/.test(n), "Overlay nicht anklickbar; nur Textur (einmal) und Overlay-Canvas, keine Hilfs-Canvas pro Bild");
  // Reiner Nebel: Mission, Karte und Regeln unverändert (nur das Feld atmosphaere kam dazu)
  const ohne = { ...m6 }; delete ohne.atmosphaere; wahr(!("atmosphaere" in ohne) && ohne.ziele.length === 4 && ohne.sterne_ruhm.join() === "60,120" && JSON.stringify(ohne.aendern).includes('"erste_s":600'), "Ziele, Sterne, KI-Werte von M6 wie zuvor");
});

test("Hrafnkel groß und unverwechselbar: Szenenfigur etwa 1,4-fach (Zeichnung 1,25 + Szene 1,12), rotes Rabenbanner und roter Umhang in der Zeichnung; Spielwerte unverändert", () => {
  let n = 0;
  for (const x of alleSzenen()) {
    const p = F.zeitplan(x.sz);
    for (let t = 0; t < p.dauer; t += 1.3) for (const f of F.figurenBei(p, t, x.hilfen).filter((q) => q.art === "gegner_jarl")) { n++; nahe(f.groesse, F.HRAFNKEL_SZENE, 1e-9, x.name + ": Hrafnkel groesse"); }
  }
  wahr(n > 30, "Hrafnkel-Figuren geprüft: " + n); nahe(F.HRAFNKEL_SZENE * 1.25, 1.4, 1e-9);
  const e = quelle("src/darstellung/einheitengrafik.js");
  wahr(/HRAFNKEL_GROESSE = 1\.25/.test(e) && /gegner_jarl: \{ s: 1\.22 \* HRAFNKEL_GROESSE/.test(e) && /cape: "#c4281c"/.test(e) && /banner: true/.test(e) && /if \(D\.banner && !tot\)/.test(e), "Zeichnung: 1,25, roter Umhang, Rabenbanner");
  wahr(ED.einheiten.gegner_jarl.lp > 0 && ED.einheiten.gegner_jarl.reichweite > 0, "Spieldaten von gegner_jarl bleiben (Optik ändert keine Werte)");
  gleich(JSON.stringify(ED.einheiten.gegner_jarl), JSON.stringify(lies("../src/daten/einheiten.json").einheiten.gegner_jarl));
});

test("Frost-Nest (M7 Ende): zerbricht wie das Frostherz (Risse, Blitz, 28 Splitter, Wackeln, danach leer), groß und nah; die Frostkriecher fliehen danach, warmes Licht nach dem Bruch; Ende ≤ 25 s", () => {
  const sz = sz2("m7_eis", "ende"), p = F.zeitplan(sz), st = p.schritte.find((s) => s.gegner && s.gegner.art === "frostnest"), g = st.gegner, hH = W.m7_eis.hilfen;
  gleich([g.verhalten, g.gebiet], ["zerbricht", "nebelsenke"]); wahr(g.groesse >= 3, "groß");
  wahr(F.kameraBei(p, 1, { x: 0, y: 0, zoom: 1 }, hH).zoom >= 3, "Kamera nah");
  const tb = st.start + g.zoegern + F.bruchZeiten(g.dauer).tBruch;
  let f = F.figurenBei(p, tb - 1, hH).find((q) => q.art === "frostnest"); wahr(f && f.bruch.risse > 0.4 && f.groesse === g.groesse && f.bruch.knie === undefined, "vor dem Bruch: groß, Risse");
  f = F.figurenBei(p, tb + 0.8, hH); wahr(!f.some((q) => q.art === "frostnest") && f.filter((q) => q.art === "splitter").length === 28, "zerspringt in 28 Splitter");
  wahr(F.wackelBei(p, tb + 0.1).x !== 0 && F.blitzBei(p, tb + 0.05) > 0.8, "Wackeln + Blitz");
  const kr = p.schritte.find((s) => s.gegner && s.gegner.art === "frostkriecher"); wahr(kr.start + kr.gegner.zoegern >= tb - 0.3 && kr.gegner.verhalten === "flieht", "die Frostkriecher fliehen nach dem Bruch");
  const li = p.schritte.find((s) => s.licht); wahr(li.start >= tb - 0.5, "warmes Licht kommt nach dem Bruch");
  gleich(F.figurenBei(p, p.dauer - 0.01, hH).filter((q) => !["jarl", "gegner_jarl"].includes(q.art)).map((q) => q.art), ["truemmer"], "danach liegt ein Haufen Eistrümmer da"); wahr(p.dauer <= 25, "≤ 25 s: " + p.dauer);
  wahr(F.GEGNER_ARTEN.includes("frostnest") && F.pruefeSzene({ schritte: [{ gegner: { verhalten: "zerbricht", gebiet: "espenwald", art: "frostnest", anzahl: 1, dauer: 5, groesse: 3 } }] }, ["espenwald"]).length === 0);
  const g1 = quelle("src/darstellung/gebietskarte.js"), fh = quelle("src/darstellung/frostherz.js");
  wahr(/f\.art === "frostnest"\) zeichneFrostNest/.test(g1) && /export function zeichneFrostNest/.test(fh) && /Eisstacheln/.test(fh) && /Eisgeflecht/.test(fh), "eigene Form: Eisstachel-Hügel mit Geflecht und Kern");
});

test("Stahlglanz (M8 Ende): Lichtstreif zieht einmal über jeden Krieger und den Jarl (versetzt), Funkel-Sterne, der Jarl hebt kurz die Waffe; Krieger nah im Bild; nur im Fenster des Glanz-Schritts", () => {
  const sz = sz2("m8_stahl", "ende"), p = F.zeitplan(sz), st = p.schritte.find((s) => s.glanz), hH = W.m8_stahl.hilfen;
  wahr(st.glanz.heben === true && st.glanz.arten.includes("krieger") && st.glanz.arten.includes("jarl"));
  wahr(F.kameraBei(p, 0.5, { x: 0, y: 0, zoom: 1 }, hH).zoom >= 4, "Kamera nah");
  const vor = F.figurenBei(p, st.start - 0.1, hH), nach = F.figurenBei(p, st.ende + 0.2, hH);
  wahr(vor.every((f) => !f.glanz) && nach.every((f) => !f.glanz), "außerhalb kein Glanz");
  const kr = (t) => F.figurenBei(p, t, hH).filter((f) => f.art === "krieger");
  gleich(kr(st.start + 1).length, 3); wahr(kr(st.start + 1.2).every((f) => f.ausruestung === 3), "Stahl-Ausrüstung");
  const pos = []; for (let t = st.start; t < st.ende; t += 0.1) { const f = kr(t)[0]; if (f.glanz.streif != null) pos.push(f.glanz.streif); }
  wahr(pos.length > 5 && pos.every((v, i) => i === 0 || v >= pos[i - 1]) && pos[0] < 0.2 && pos.at(-1) > 0.85, "Streif zieht einmal von links nach rechts über die Figur");
  const start = (id) => { for (let t = st.start; t < st.ende; t += 0.05) { const f = F.figurenBei(p, t, hH).find((q) => q.id === id); if (f.glanz.streif != null) return t; } };
  wahr(new Set(kr(st.start + 1).map((f) => start(f.id).toFixed(2))).size >= 2, "die Figuren glänzen leicht versetzt");
  let sterne = 0; for (let t = st.start; t < st.ende; t += 0.1) sterne = Math.max(sterne, kr(t)[0].glanz.sterne.length); wahr(sterne >= 2, "Funkel-Sterne");
  const posen = new Set(); for (let t = 0; t < p.dauer; t += 0.1) posen.add(F.figurenBei(p, t, hH).find((f) => f.art === "jarl").pose);
  wahr(posen.has("angriff") && posen.has("stehen"), "Jarl hebt die Waffe kurz");
  let hebt = 0; for (let t = 0; t < p.dauer; t += 0.1) if (F.figurenBei(p, t, hH).find((f) => f.art === "jarl").pose === "angriff") hebt += 0.1; wahr(hebt > 0.8 && hebt < 2, "kurz: " + hebt.toFixed(1) + " s");
  wahr(F.pruefeSzene({ schritte: [{ glanz: { dauer: 3, arten: ["siedler"] } }] }, []).length > 0 && F.pruefeSzene({ schritte: [{ glanz: { dauer: 0.1 } }] }, []).length > 0, "Prüfung");
  gleich(F.pruefeSzene({ schritte: [{ glanz: { dauer: 3, arten: ["krieger"], heben: true } }] }, []), []);
  const g1 = quelle("src/darstellung/gebietskarte.js"); wahr(/f\.glanz\.streif != null/.test(g1) && /globalCompositeOperation = "lighter"/.test(g1) && /zeichneGlitzer\(ctx, x0 \+ q\.dx/.test(g1), "Zeichner: Lichtstreif + Sterne");
  wahr(p.dauer <= 25);
});

test("Händlerschiff: Knarr (bauchig, ohne Schilde, erdfarbenes Streifensegel, Kisten und Fässer) – eigene Schiffe (eigen) bleiben Langschiffe; das Kai-Schiff in Akt 2 ist ein Händler", () => {
  const h = quelle("src/darstellung/hafengrafik.js");
  wahr(/const knarr = !o\.eigen/.test(h) && /L_KNARR = 21, B_KNARR = 7\.8/.test(h) && L_KNARR_OK(h), "Knarr: kürzer und breiter als das Langschiff");
  wahr(/ERDE = \[\["#b8402e", "#efe3c4"\], \["#8a5a32", "#e6d3a8"\]/.test(h) && !/ERDE[^\n]*#3f6aa0/.test(h), "Segel in Erdtönen, kein Blau");
  wahr(/if \(o\.eigen \|\| o\.krieg\) for \(let i = 1; i < pts\.length - 1; i \+= 2\)/.test(h) && /knarr = !o\.eigen && !o\.krieg/.test(h), "Schilde nur bei eigenen Schiffen und beim Rabenschiff, nie beim Händler");
  wahr(/faesser = knarr/.test(h) && /for \(const \[a, b, h\] of faesser\)/.test(h), "Fässer an Deck");
  wahr(/o\.eigen\) f = \(i === 0/.test(h) && /SPIELERBLAU/.test(h), "eigene Schiffe behalten blau-gold");
  const g = quelle("src/darstellung/gebietskarte.js"), hf = quelle("src/darstellung/heerfahrt.js");
  wahr(/eigen: tag === "\/kai" && !haendlerKai/.test(g) && /stil: haendlerKai \? "frei" : stil/.test(g), "Kai-Schiff: eigen nur ohne Händler-Schalter");
  wahr(/kaiSchiffAlsHaendler = mission\?\.heerfahrt === "hrafnkels_rache"/.test(hf), "in Akt 2 ist das Kai-Schiff ein Händler");
});
function L_KNARR_OK(h) { return /L_RUMPF = 25, B_RUMPF = 5\.6/.test(h) && 21 < 25 && 7.8 > 5.6; }

test("Frost-Blase steht fest im Bild (oben mittig unter dem Balken, Handy volle Breite minus Rand), unabhängig von der Kamera; nur Opacity 0,4 s; Jarl-/Hrafnkel-Blasen folgen gedämpft", () => {
  const a = F.festePosition(1280, 470, 0, 64), b = F.festePosition(1280, 470, 0, 64);
  gleich(a, b); gleich(a, { x: 405, y: 74 }, "mittig, 10 px unter dem Balken");
  gleich(F.festePosition(390, 366, 0, 40), { x: 12, y: 50 }, "Handy: volle Breite minus 12 px Rand");
  gleich(F.festePosition(820, 470, 36, 64).y, 110, "iPad-App: --sat addiert sich");
  wahr(F.festePosition.length === 4, "Eingaben: nur Fenster, Blasenbreite, sat, Balkenhöhe – keine Kamera");
  const p = F.zeitplan({ schritte: [{ sprechblase: { wer: "frost", runen: "ᚲᚢᛚ", text: "Eis kommt und bleibt hier.", text_en: "Ice comes.", dauer: 8, ort: { punkt: [3, 4] } } }] });
  nahe(F.sprechblaseBei(p, 0.2).alpha, 0.5, 1e-9); gleich(F.sprechblaseBei(p, 0.4).alpha, 1); nahe(F.sprechblaseBei(p, 7.8).alpha, 0.5, 1e-9, "blendet in 0,4 s aus");
  wahr(F.FROST_BLENDE_S === 0.4 && F.BLASE_BLENDE_S === 0.25, "Jarl/Hrafnkel blenden wie vorher");
  const q = quelle("src/darstellung/filmszene.js");
  wahr(/if \(frost\) \{[^}]*festePosition\(vw, bw, sat, balkenH\)/.test(q) && !/frost && b\.ort/.test(q), "Abspieler: Frost-Blase fest, ort nicht mehr für die Position");
  wahr(/fs-blase\.fest::after \{ display:none/.test(q) && /fs-blase\.frost \{ width:calc\(100vw - 24px\)/.test(q), "kein Pfeil, Handy volle Breite");
  wahr(/Math\.exp\(-Math\.min\(0\.1, \(jetzt - glatt\.t\) \/ 1000\) \* 14\)/.test(q) && /Math\.round\(links\)/.test(q), "Figuren-Blasen: Dämpfung + ganze Pixel");
  wahr(/fs-frost 2\.6s/.test(q) && /@keyframes fs-frost \{[^}]*box-shadow/.test(q) && !/@keyframes fs-frost[^\n]*transform/.test(q), "Schimmern nur als Leuchten (box-shadow), kein Positionswackeln");
});

test("„7 Missionen“ in Akt 2 war falsch: Anzahl kommt aus den Daten (5), nicht aus der Werbezahl der Vorschau", () => {
  const akt2 = K.welt.akte.find((a) => a.id === "akt2"); gleich(akt2.vorschau.missionen, K.heerfahrten[1].missionen.length);
  const k = quelle("src/darstellung/kampagne.js"); wahr(!/akt\.vorschau\?\.missionen/.test(k) && /ms\.filter\(\(m\) => m\.heerfahrt === a\.heerfahrt\)\.length/.test(k), "Kampagnenseite rechnet aus den Daten");
});

import * as PR from "../src/logik/probe.js";
test("Aufnahme-Hook ?probe=bilder (window.__probe) existiert nur auf localhost/127.0.0.1 – live (jeder andere Host) gar nicht", () => {
  wahr(PR.probeErlaubt("localhost", "?mission=m6_nebelfjord&probe=bilder") && PR.probeErlaubt("127.0.0.1", "?probe=bilder") && PR.probeErlaubt("LOCALHOST", "?probe=bilder"), "lokal erlaubt");
  for (const host of ["skaldenfeld.com", "www.skaldenfeld.com", "admin.skaldenfeld.com", "62.83.185.217", "localhost.evil.com", "evil-localhost", "", undefined, "192.168.1.5"]) wahr(!PR.probeErlaubt(host, "?probe=bilder"), "nicht erlaubt: " + host);
  wahr(!PR.probeErlaubt("localhost", "") && !PR.probeErlaubt("localhost", "?probe=hrafnkel") && !PR.probeErlaubt("localhost", "?x=probe=bilder"), "ohne den Parameter gibt es ihn auch lokal nicht");
  const h = quelle("src/darstellung/heerfahrt.js"), zeilen = h.split("\n").filter((q) => /__probe/.test(q));
  wahr(zeilen.length === 1 && /if \(probeErlaubt\(location\.hostname, location\.search\)\) window\.__probe =/.test(zeilen[0]), "im Code genau eine Stelle, abgesichert durch probeErlaubt");
  wahr(!/q\.get\("probe"\) === "bilder"/.test(h), "kein ungeschützter Weg");
});

test("Frost-Sätze, die an Hrafnkel gerichtet sind, nennen ihn beim Namen (die Blase hängt nicht mehr über ihm): M7 Anfang, M10 Anfang (Runen enthalten ᚺᚱᚨᚠᚾᚲᛖᛚᛚ)", () => {
  const f = (mid) => blasenVon(sz2(mid, "anfang")).filter((b) => b.wer === "frost");
  const m7 = f("m7_eis")[1], m10 = f("m10_eisriese")[1];
  gleich(m7.text, "Hrafnkel muss nicht. Wir tun es für ihn."); gleich(m7.text_en, "Hrafnkel does not need to. We do it for him."); wahr(m7.runen.includes("ᚺᚱᚨᚠᚾᚲᛖᛚᛚ"));
  gleich(m10.text, "Dein Riese, Hrafnkel? Er gehört dem Winter. Bald auch du."); gleich(m10.text_en, "Your giant, Hrafnkel? He belongs to the winter. Soon so will you."); wahr(m10.runen.includes("ᚺᚱᚨᚠᚾᚲᛖᛚᛚ") && /Hrafnkell/.test(m10.altnordisch), "Runen/Altnordisch mit Namen");
  wahr(F.RUNEN_ZEICHEN.test(m10.runen) && F.RUNEN_ZEICHEN.test(m7.runen));
  const p = F.zeitplan(sz2("m10_eisriese", "anfang")); wahr(p.dauer <= 40, "M10 Anfang ≤ 40 s: " + p.dauer);
  wahr(F.zeitplan(sz2("m7_eis", "anfang")).dauer <= 40);
});

test("Große Szenenfiguren (groesse > 1,5, Eisriese, Frostherz, Frost-Nest) stehen nicht auf Gebäuden/Lagern/Bauplatz-Zeichen: Abstand zu jedem Bauplatz der Karte; Frostherz und Nest ersetzen ihr Lager (es wird in der Szene verborgen)", () => {
  let n = 0, ersetzt = 0;
  for (const x of alleSzenen()) {
    const plaetze = x.karte.gebiete.flatMap((g) => g.bauplaetze.map((p) => ({ g: g.id, nr: p.nr, x: p.x + 0.5, y: p.y + 0.5 })));
    const gross = [];
    for (const s of x.sz.schritte) {
      if (s.figuren && s.figuren.von.punkt && (s.figuren.groesse > 1.5 || s.figuren.art === "eisriese") && !/schiff$/.test(s.figuren.art)) gross.push({ art: s.figuren.art, g: s.figuren.groesse || 2, x: s.figuren.nach.punkt[0], y: s.figuren.nach.punkt[1] });
      if (s.gegner && ["faellt", "zerbricht"].includes(s.gegner.verhalten)) { const m = F.ort({ gebiet: s.gegner.gebiet, versatz: s.gegner.versatz }, x.hilfen); gross.push({ art: s.gegner.art, g: s.gegner.groesse || 1, x: m.x, y: m.y, boss: true, zerbricht: s.gegner.verhalten === "zerbricht" }); }
    }
    for (const b of gross) {
      n++;
      const nah = plaetze.reduce((m, p) => (Math.hypot(p.x - b.x, p.y - b.y) < m.d ? { d: Math.hypot(p.x - b.x, p.y - b.y), p } : m), { d: 1e9, p: null });
      if (b.zerbricht && !x.m.ziele.some((z) => z.weckt === b.art)) { ersetzt++; wahr(nah.d < 1.5, x.name + ": " + b.art + " steht an der Stelle seines Lagers (" + nah.d.toFixed(1) + ")"); }   // Frostherz / Nest sind das Lager selbst
      else {   // im Bild (Iso: Bildschirm-x = (x−y)·16, -y = (x+y)·8): kein Bauplatz/Lager darf unter der Figur liegen oder sie überdecken
        const H = 22 * b.g;   // Körperhöhe in Bildpunkten bei Zoom 1; Gebäude sind etwa 45 Punkte hoch und 40 breit
        for (const p of plaetze) {
          const dxs = Math.abs(((p.x - p.y) - (b.x - b.y)) * 16), gy = (b.x + b.y) * 8, by = (p.x + p.y) * 8;
          const frei = dxs >= 0.45 * H + 20 || gy - H > by + 10 || gy < by - 50;
          wahr(frei && Math.hypot(p.x - b.x, p.y - b.y) >= 2.5, x.name + ": " + b.art + " überdeckt Bauplatz/Lager " + p.g + "/" + p.nr + " (Abstand im Bild " + dxs.toFixed(0) + " px, nötig " + (0.45 * H + 20).toFixed(0) + ")");
        }
      }
      const boden = BODEN[x.karte.boden[Math.floor(b.y) * x.karte.breite + Math.floor(b.x)]]; wahr(boden !== "wasser" && boden !== undefined, x.name + ": " + b.art + " steht auf festem Boden");
    }
  }
  wahr(n >= 5 && ersetzt >= 1, "geprüfte große Figuren: " + n + ", davon Lager-Ersatz: " + ersetzt);
  // der Riese steht im Riesengrab 7 Kacheln neben dem Lager (Anfang, Ende, M9-Teaser)
  for (const [m, w] of [["m10_eisriese", "anfang"], ["m10_eisriese", "ende"], ["m9_silber", "ende"]]) { const g = W[m].karte.gebiete.find((q) => q.id === "riesengrab"), lager = g.bauplaetze[0]; const st = sz2(m, w).schritte.find((q) => (q.figuren && q.figuren.art === "eisriese") || (q.gegner && q.gegner.art === "eisriese")); const pos = st.figuren ? { x: st.figuren.nach.punkt[0], y: st.figuren.nach.punkt[1] } : F.ort({ gebiet: "riesengrab", versatz: st.gegner.versatz }, W[m].hilfen); wahr(Math.hypot(pos.x - lager.x - 0.5, pos.y - lager.y - 0.5) >= 6, m + " " + w + ": Riese neben dem Lager"); }
  const q = quelle("src/darstellung/filmszene.js"), g1 = quelle("src/darstellung/gebietskarte.js");
  wahr(/verbergeLager\.push/.test(q) && /verbergeLager: o\.verbergeLager/.test(g1) && /_szene\?\.verbergeLager\?\.some/.test(g1), "Abspieler verbirgt das echte Lager unter Frostherz und Nest");
});

test("Rabenschiff in M5 Ende ist etwa 1,7-fach gezeichnet; auch der vergrößerte Rumpf liegt ganz im Wasser (Rand um jeden Wegpunkt) und die Kamera ist näher", () => {
  const e = DREH.szenen.m5_gluttal.ende, x = W.m5_gluttal, boden = (px, py) => BODEN[x.karte.boden[Math.floor(py) * x.karte.breite + Math.floor(px)]];
  const schiffe = e.schritte.filter((s) => s.figuren && s.figuren.art === "rabenschiff").map((s) => s.figuren);
  for (const sc of schiffe) {
    wahr(sc.groesse >= 1.5 && sc.groesse <= 1.8, "Größe " + sc.groesse);
    const r = 0.55 * sc.groesse;   // halbe Rumpfbreite/-länge in Kacheln (Rumpf ≈ 25 Bildpunkte lang bei 32 Bildpunkten je Kachel)
    for (let i = 0; i <= 40; i++) { const px = sc.von.punkt[0] + (sc.nach.punkt[0] - sc.von.punkt[0]) * i / 40, py = sc.von.punkt[1] + (sc.nach.punkt[1] - sc.von.punkt[1]) * i / 40; for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, -r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, r * 0.7]]) { const qx = px + dx, qy = py + dy; wahr(qx < x.karte.breite && qy < x.karte.hoehe && boden(qx, qy) === "wasser", "Rumpf berührt Land bei " + qx.toFixed(1) + "," + qy.toFixed(1)); } }
  }
  const p = F.zeitplan(e), k = F.kameraBei(p, 13, { x: 0, y: 0, zoom: 1 }, x.hilfen); wahr(k.zoom >= 2.7, "Kamera näher: Zoom " + k.zoom);
  wahr(/ctx\.scale\(grp, grp\);   \/\/ größer gezeichnet/.test(quelle("src/darstellung/gebietskarte.js")), "Zeichner skaliert das Schiff");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Eisriese: eine Zeichnung für Karte und Filmszene, Größe, Gang, Streifen im Riesengrab
console.log("Eisriese (eine Zeichnung, Größe, Gang, Streifen):");
const ERM = await import("../src/darstellung/eisriese.js"), ERG = await import("../src/darstellung/einheitengrafik.js");   // vorab laden: pruef.js prüft nur synchron
test("Eisriese: eine gemeinsame Zeichnung (eisriese.js), alte Zeichnungen weg, Größe 58–66 auf der Karte, Film ≈ 79, kein Path2D/document beim Import", () => {
  const er = quelle("src/darstellung/eisriese.js"), eg = quelle("src/darstellung/einheitengrafik.js"), fh = quelle("src/darstellung/frostherz.js"), gk = quelle("src/darstellung/gebietskarte.js");
  wahr(/zeichneEisriese/.test(eg) && /from "\.\/eisriese\.js"/.test(eg) && !/function eisriese\(/.test(eg), "Spielkarte benutzt eisriese.js, alte Zeichnung entfernt");
  wahr(/from "\.\/eisriese\.js"/.test(fh) && !/export function zeichneEisriese/.test(fh) && !/kniePunkt|RISS_TORSO/.test(fh), "Filmszene (frostherz.js) benutzt eisriese.js, alte Zeichnung entfernt");
  wahr(/from "\.\/eisriese\.js"/.test(gk), "Karte importiert die gemeinsame Zeichnung");
  const code = er.replace(/\/\/.*$/gm, ""); wahr(!/\.filter\s*=|shadowBlur/.test(code) && (code.match(/new Path2D\(/g) || []).length === 1 && (code.match(/createLinearGradient|createRadialGradient/g) || []).length === 2, "kein ctx.filter, kein shadowBlur, Path2D und Verläufe nur über den Zwischenspeicher");
  const M = ERM, EG = ERG;
  wahr(typeof globalThis.Path2D === "undefined" && typeof globalThis.document === "undefined", "Testlauf ohne DOM");
  const h = EG.einheitHoehe("eisriese"), ganz = h * 1.12;
  wahr(h >= 58 && ganz <= 70 && h === M.RIESE_HOEHE, "Körperhöhe " + h + " (mit Kristallen " + ganz.toFixed(0) + ") – ein Riese, Halle 25–40, Krieger 15");
  wahr(h >= 3.5 * EG.einheitHoehe("krieger"), "mindestens 3,5 Krieger hoch");
  const film = M.RIESE_FILM_H * 3.6; wahr(Math.abs(film - 79) < 1, "Film: 22 × 3,6 = " + film + " (wie bisher ≈ 79)");
  const g = DREH.szenen.m10_eisriese.ende.schritte.find((x) => x.gegner && x.gegner.verhalten === "faellt").gegner;
  wahr(g.groesse >= 2 && M.RIESE_FILM_H * g.groesse >= 60 && M.RIESE_FILM_H * g.groesse <= 100, "Szene: groesse " + g.groesse + " → " + (M.RIESE_FILM_H * g.groesse).toFixed(0) + " Bildpunkte");
  wahr(F.RIESE_BB.x1 >= 0.66 && F.RIESE_BB.y0 <= -1.12, "Bildausschnitt des Bruchs passt zu Breite samt Armen und Kristallen (die Keule fällt aus der Faust und gehört nicht zum Bruchbild)");
  const [rx, ry] = M.RIESE_RING; wahr(Math.abs(rx - 55 * M.RIESE_HOEHE / 100) < 0.5 && ry < rx / 3, "Boden-Ring so breit wie der Körper samt Armen (55 Einheiten)");
  wahr(/h >= 40/.test(eg) && /riese \? einheitHoehe\(u\.typ\) \* 0\.56/.test(gk) && /innen\(mx, my, hr\)/.test(gk), "Lebensbalken, Antippfläche und Bildrand-Grenze richten sich nach der Größe");
});

test("Eisriese: Gang ist rutschfest (Stand-Fuß wandert gleichmäßig so schnell wie der Körper), Füße wechseln sich ab, Schlagfolge landet beim Takt, Bodenspuren begrenzt", () => {
  const M = ERM;
  // Stand-Fuß: Geschwindigkeit relativ zum Körper = Strecke pro Gang / Standanteil – gleichmäßig
  let v0 = null;
  for (let u = 0.01; u < 0.5; u += 0.04) { const a = M.fussBei(u), b = M.fussBei(u + 0.001), v = (a.x - b.x) / 0.001; if (v0 == null) v0 = v; wahr(Math.abs(v - v0) < 1e-6 && a.hoch === 0, "Standphase gleichmäßig u=" + u.toFixed(2)); }
  wahr(Math.abs(v0 * 0.525 - M.GANG_LAENGE) < 1e-6, "Standgeschwindigkeit (gezeichnete Schrittlänge) = Gang-Länge pro Gang (" + (v0 * 0.525).toFixed(2) + ")");
  let beideLuft = 0, wechsel = 0; for (let u = 0; u < 1; u += 0.01) { const a = M.fussBei(u), b = M.fussBei(u + 0.5); if (a.hoch > 0 && b.hoch > 0) beideLuft++; if ((a.hoch > 0) !== (b.hoch > 0)) wechsel++; }
  gleich(beideLuft, 0, "nie beide Füße gleichzeitig in der Luft"); wahr(wechsel > 50, "Beine wechseln sich ab");
  wahr(M.fussBei(0.8).hoch > 5, "Fuß hebt sich im Schwung");
  // Schlagfolge: auf dem Boden bei p = 1 und 0, in der Mitte (p = 0,5) Ruhelage, Ausholen hebt den Arm
  const w = M.schlagHaltung(0.9), ruh = M.schlagHaltung(0.5), hit = M.schlagHaltung(1);
  wahr(Math.abs(M.schlagHaltung(0).ar - hit.ar) < 1e-9 && Math.abs(M.schlagHaltung(0).A - hit.A) < 1e-9, "Hieb liegt am Ende des Takts und am Anfang des nächsten an derselben Stelle");
  wahr(ruh.ar > -0.5 && ruh.ar < 0 && w.ar < -2 && hit.ar < -1 && hit.ar > -2, "Ruhe – Ausholen über Kopf nach vorn oben – Hieb nach vorn unten");
  // kürzester Weg: kein Durchdrehen – zwischen zwei Takt-Stellen (0,5 % des Takts) springen Arm und Keule höchstens beim Zuschlagen schnell, nie um eine halbe Umdrehung, und alles bleibt im Bereich der Eckwerte
  let sprung = 0, lo = 9, hi = -9, alo = 9, ahi = -9; for (let p = 0; p < 1; p += 0.005) { const a = M.schlagHaltung(p), b = M.schlagHaltung(p + 0.005); sprung = Math.max(sprung, Math.abs(b.ar - a.ar), Math.abs(b.A - a.A)); lo = Math.min(lo, a.ar); hi = Math.max(hi, a.ar); alo = Math.min(alo, a.A); ahi = Math.max(ahi, a.A); }
  wahr(sprung < 1.0 && lo >= -2.7 - 1e-9 && hi <= 0 && alo >= -0.75 - 1e-9 && ahi <= 2.3, "Winkel auf dem kürzesten Weg, kein Durchdrehen (größter Schritt " + sprung.toFixed(3) + " rad)");
  // Keule: in Ruhe, im Gehen und beim Knien höchstens knapp vor der Fußlinie (die Karte ist schräg von oben gesehen)
  const Z = M.keuleTiefsterPunkt; let tiefst = -99; for (let ph = 0; ph < 1; ph += 0.02) for (const kn of [0, 0.5, 1]) tiefst = Math.max(tiefst, Z({ pose: "gehen", t: ph * 1700, gang: { phase: ph, amp: 1 }, knie: kn }), Z({ pose: "stehen", t: ph * 5000, knie: kn }));
  wahr(tiefst <= 6.5, "Keulenspitze bleibt am Boden vor ihm (tiefster Punkt " + tiefst.toFixed(1) + ")");
  wahr(Z({ pose: "angriff", schlag: 1, t: 0 }) > 4 && Z({ pose: "angriff", schlag: 1, t: 0 }) < 13, "beim Hieb trifft die Spitze den Boden knapp vor ihm");
  // Bodenkontakt: Schrittphase aus der Strecke, Auftritte, Spuren nur auf Schnee, begrenzte Anzahl
  const rg = new M.RiesenGang(); let x = 0, now = 1000, st;
  for (let i = 0; i < 4000; i++) { x += 0.4; now += 16; st = rg.schritt(7, x, 0, 60, "rechts", now, true); }
  wahr(rg.spuren.length > 0 && rg.spuren.length <= M.SPUR_MAX && rg.staub.length <= M.STAUB_MAX, "Spuren " + rg.spuren.length + " ≤ " + M.SPUR_MAX + ", Staub " + rg.staub.length);
  wahr(Math.abs(st.phase - (x - 0.4 * 0) / (M.GANG_LAENGE * 0.6)) < 0.05, "Phase = Strecke / Gang-Länge");
  const rb = new M.RiesenGang(); x = 0; for (let i = 0; i < 400; i++) { x += 0.4; now += 16; rb.schritt(8, x, 0, 60, "links", now, false); }
  gleich(rb.spuren.length, 0, "ohne Schnee keine Fußspuren"); wahr(rb.staub.length > 0, "Staub auch ohne Schnee");
  const rs = new M.RiesenGang(); for (let i = 0; i < 50; i++) { now += 16; rs.schritt(9, 5, 5, 60, "rechts", now, true); }
  gleich([rs.spuren.length, rs.staub.length], [0, 0], "wer steht, hinterlässt nichts");
  now += 20000; rg.schritt(7, x + 0.4, 0, 60, "rechts", now, true); gleich(rg.spuren.length, 0, "Spuren verblassen und verschwinden");
});

test("Eisriese streift über Minuten durch das Riesengrab: bewegt sich, bleibt im Gebiet, nie auf Lager, Höhle oder Bauplatz; Werte unverändert", () => {
  const m = MI.missionNach(K, "m10_eisriese"), def = MI.missionsKarte(K, "m10_eisriese", lies("../src/daten/karten/" + m.karte + ".json")), karte = erzeugeKarte(def, T);
  const z = neueWirtschaft(karte, def, GD); armeeAnlegen(karte, z, ED, T); kiAnlegen(karte, z, GD, ED, T, def); MI.missionAnlegen(karte, z, K, "m10_eisriese", MI.neueKampagne());
  const r = z.armee.einheiten.find((u) => u.typ === "eisriese"), gi = karte.index.get("riesengrab"), g = karte.gebiete[gi], B = karte.breite;
  gleich([ED.einheiten.eisriese.lp, ED.einheiten.eisriese.angriff, ED.einheiten.eisriese.tempo, ED.einheiten.eisriese.reichweite, ED.einheiten.eisriese.takt], [700, 30, 1, 1.2, 1.8], "Werte unverändert");
  gleich(r.heim, "riesengrab"); const x0 = r.x, y0 = r.y; let weg = 0, px = r.x, py = r.y, gehen = 0, raus = 0, aufPlatz = 0, n = 0, vmax = 0;
  for (let t = 0; t < 360; t += 0.1) {   // 6 Minuten Spielzeit
    armeeTakt(karte, z, GD, ED, T, 0.1); n++;
    const d = Math.hypot(r.x - px, r.y - py); weg += d; vmax = Math.max(vmax, d / 0.1); px = r.x; py = r.y;
    if (r.pose === "gehen") gehen++;
    if (karte.gebietVon[Math.floor(r.y) * B + Math.floor(r.x)] !== gi) raus++;
    for (const p of g.bauplaetze) if (Math.floor(r.x) === p.x && Math.floor(r.y) === p.y) aufPlatz++;   // Lager (Eishöhle, Eishütte) und Bauplätze sind begehbar gesperrt
  }
  wahr(weg > 10 && gehen > 300, "bewegt sich: Weg " + weg.toFixed(1) + " Felder, " + gehen + " Schritte im Gehen");
  gleich(raus, 0, "bleibt immer in riesengrab"); gleich(aufPlatz, 0, "steht nie auf Lager, Höhle oder Bauplatz (6 Minuten, Kachel für Kachel geprüft)");
  wahr(vmax <= ED.einheiten.eisriese.tempo * 0.8, "langsamer Gang (deutlich unter Laufgeschwindigkeit 1,0, gemessen " + vmax.toFixed(2) + ")");
  wahr(Math.hypot(r.x - x0, r.y - y0) < 8, "bleibt nahe seinem Lager");
  gleich(r.lp, ED.einheiten.eisriese.lp, "Lebenspunkte unverändert");
});
