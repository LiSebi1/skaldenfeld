import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, BODEN } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, baue, takt, abreissen, setzeArbeiter, besetzen, gebaeudeInfo } from "../src/logik/wirtschaft.js";
import { neueBewohner, bewohnerTakt, findePfad, RADIUS_HOLZ, BAEUME_MIN, TIERE_JE_HUETTE, WILD, dynamischeBaumSchluessel } from "../src/logik/bewohner.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const K = erzeugeKarte(M, T);

// Wirtschaft + Bewohner gemeinsam laufen lassen (wie im Spiel: kleine Schritte)
function lauf(z, W, sek, schritt = 0.1) {
  for (let t = 0; t < sek - 1e-9; t += schritt) { takt(K, z, D, schritt); bewohnerTakt(W, K, z, D, schritt); }
}
function start() {
  const z = neueWirtschaft(K, M, D), W = neueBewohner(K, T, 7);
  return { z, W };
}
const begehbar = (x, y) => K.gebietVon[Math.floor(y) * K.breite + Math.floor(x)] >= 0 && T.boeden[BODEN[K.boden[Math.floor(y) * K.breite + Math.floor(x)]]].begehbar;

console.log("Bewohner (sichtbare Siedlung):");

test("Für jeden Siedler eine Figur; Untätige sitzen bald am Lagerfeuer des Langhauses", () => {
  const { z, W } = start();
  lauf(z, W, 12);   // Sitzen dauert 15–40 s, danach schlendern sie kurz – nach 12 s sitzen alle
  gleich(W.figuren.length, 4);
  gleich(W.feuer.length, 1); wahr(W.feuer[0].gross, "großes Feuer am Langhaus");
  for (const f of W.figuren) {
    gleich(f.pose, "sitzen", "Figur " + f.id);
    wahr(Math.hypot(f.x - W.feuer[0].x, f.y - W.feuer[0].y) < 0.8, "sitzt am Feuer");
  }
});

test("Neues Gebäude: genau so viele Figuren arbeiten dort, wie die Wirtschaft sagt", () => {
  const { z, W } = start();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T);
  lauf(z, W, 5);
  gleich(W.figuren.filter((f) => f.job?.art === "bauen").length, 2, "zwei Bauhelfer an der Baustelle");
  lauf(z, W, 15);
  gleich(W.figuren.filter((f) => f.job?.art === "holzfaeller").length, 2);
  setzeArbeiter(z, D, "espenwald", 1, 1); lauf(z, W, 1);
  gleich(W.figuren.filter((f) => f.job?.art === "holzfaeller").length, 1);
  abreissen(z, D, "espenwald", 1); lauf(z, W, 1);
  gleich(W.figuren.filter((f) => f.job?.art === "holzfaeller").length, 0, "Holzfäller sofort frei");
  gleich(W.figuren.filter((f) => f.job?.art === "bauen").length, 1, "ein Abrissarbeiter");
  lauf(z, W, 10);
  gleich(W.figuren.filter((f) => f.job).length, 0, "nach dem Abriss wieder alle untätig");
});

test("Holzfäller: Wald entsteht im Umkreis, Bäume werden gefällt, Stümpfe wachsen nach", () => {
  const { z, W } = start();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T);
  lauf(z, W, 16);
  const p = K.gebiete[K.index.get("espenwald")].bauplaetze[1];
  const umkreis = [...W.baeume.values()].filter((b) => Math.hypot(b.x - p.x, b.y - p.y) <= RADIUS_HOLZ + 0.01);
  wahr(umkreis.length >= BAEUME_MIN, "mindestens " + BAEUME_MIN + " Bäume, sind " + umkreis.length);
  const zust = new Set();
  let getragen = false;
  for (let i = 0; i < 1200; i++) {
    lauf(z, W, 0.1);
    for (const b of W.baeume.values()) zust.add(b.zustand);
    if (W.figuren.some((f) => f.traegt === "holz")) getragen = true;
  }
  for (const s of ["faellt", "stumpf", "jung"]) wahr(zust.has(s), "Baumzustand " + s + " kam vor: " + [...zust]);
  wahr(getragen, "Holz wird zur Hütte getragen");
  wahr(dynamischeBaumSchluessel(W).size > 0, "Deko-Bäume werden dynamisch");
  // Bäume stehen nie auf Bauplatz-Lichtungen oder im Wasser
  for (const b of W.baeume.values()) if (!b.deko) { wahr(!W.lichtung.has(b.x + "," + b.y), "Baum auf Lichtung"); wahr(begehbar(b.x, b.y), "Baum im Wasser/Fels"); }
});

test("Jäger: Rehe tauchen auf, werden erlegt (Pfeil), Fleisch wird heimgetragen, Rehe kommen nach", () => {
  const { z, W } = start();
  baue(K, z, D, "espenwald", 2, "jaeger", T);
  lauf(z, W, 16);
  let maxRehe = 0, tot = 0, pfeil = false, fleisch = false;
  const arten = new Set(), schuetzen = new Set();
  for (let i = 0; i < 1500; i++) {
    lauf(z, W, 0.1);
    maxRehe = Math.max(maxRehe, W.rehe.filter((r) => r.zustand !== "tot").length);
    for (const r of W.rehe) arten.add(r.art);
    for (const f of W.figuren) if (f.pose === "schiessen") schuetzen.add(f.id);
    if (W.pfeile.length) pfeil = true;
    if (W.rehe.some((r) => r.zustand === "tot")) tot++;
    if (W.figuren.some((f) => f.traegt === "fleisch")) fleisch = true;
  }
  wahr(maxRehe >= 4 && maxRehe <= TIERE_JE_HUETTE, "Wild gleichzeitig: " + maxRehe);
  wahr(arten.size >= 3, "verschiedene Wildarten: " + [...arten]);
  for (const a of arten) wahr(WILD.some((w) => w.art === a), "unbekannte Art " + a);
  gleich(schuetzen.size, 2, "beide Jäger schießen");
  wahr(pfeil, "Pfeil geflogen"); wahr(tot > 0, "Reh erlegt"); wahr(fleisch, "Fleisch getragen");
  for (const r of W.rehe) wahr(begehbar(r.x, r.y), "Reh im Wasser: " + r.x + "," + r.y);
});

test("Wohnhaus bekommt eine eigene Feuerstelle, Bewohner verteilen sich auf die Häuser", () => {
  const { z, W } = start();
  z.lager.holz = 100;
  baue(K, z, D, "espenwald", 1, "haus", T);
  z.siedler = 8;
  lauf(z, W, 45);
  gleich(W.feuer.length, 2);
  gleich(W.feuer.filter((f) => !f.gross).length, 1, "kleine Feuerstelle am Wohnhaus");
  const heime = new Map();
  for (const f of W.figuren) heime.set(f.heim, (heime.get(f.heim) || 0) + 1);
  gleich([...heime.values()].sort(), [3, 5], "5 im Langhaus, 3 im Wohnhaus");
  const amKleinen = W.figuren.filter((f) => f.pose === "sitzen" && Math.hypot(f.x - W.feuer[1].x, f.y - W.feuer[1].y) < 0.8 || f.pose === "sitzen" && Math.hypot(f.x - W.feuer[0].x, f.y - W.feuer[0].y) < 0.8);
  wahr(amKleinen.length >= 6, "die meisten sitzen an einem Feuer: " + amKleinen.length);
});

test("Figuren laufen nie durch Wasser oder Fels (stichprobenartig über 3 Minuten)", () => {
  const { z, W } = start();
  z.lager.holz = 200; z.lager.nahrung = 200;
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); baue(K, z, D, "espenwald", 2, "jaeger", T);
  besetzen(K, z, "weidegrund", T); baue(K, z, D, "weidegrund", 0, "hof", T);
  let schlecht = 0, gesamt = 0;
  for (let i = 0; i < 1800; i++) {
    lauf(z, W, 0.1);
    for (const f of W.figuren) { gesamt++; if (!begehbar(f.x, f.y)) schlecht++; }
  }
  wahr(schlecht / gesamt < 0.01, "Anteil auf unbegehbarem Boden: " + (100 * schlecht / gesamt).toFixed(2) + " %");
});

test("Wegfindung: findet Wege an Wasser vorbei, keiner ins Wasser", () => {
  const W = neueBewohner(K, T, 1);   // ohne Besitz-Abgleich: alle Gebiete begehbar
  const a = K.gebiete[K.index.get("espenwald")].mitte, b = K.gebiete[K.index.get("weidegrund")].mitte;
  const p = findePfad(W, K, { x: a.x + 0.5, y: a.y + 0.5 }, { x: b.x + 0.5, y: b.y + 0.5 });
  wahr(p && p.length > 3, "Weg gefunden");
  for (const q of p) wahr(begehbar(q.x, q.y));
  let wasser = null;
  for (let i = 0; i < K.boden.length && !wasser; i++) if (K.gebietVon[i] >= 0 && BODEN[K.boden[i]] === "wasser") wasser = { x: i % K.breite + 0.5, y: Math.floor(i / K.breite) + 0.5 };
  gleich(findePfad(W, K, { x: a.x + 0.5, y: a.y + 0.5 }, wasser), null);
});

test("Deterministisch: gleiche Saat → gleiche Bewegungen", () => {
  const a = start(), b = start();
  for (const s of [a, b]) baue(K, s.z, D, "espenwald", 1, "holzfaeller", T);
  lauf(a.z, a.W, 60); lauf(b.z, b.W, 60);
  gleich(a.W.figuren.map((f) => [f.x, f.y, f.pose]), b.W.figuren.map((f) => [f.x, f.y, f.pose]));
});

test("Leistung: 40 Siedler, 4 Arbeitsstätten, 60 s bei 30 Schritten/s < 400 ms", () => {
  const { z, W } = start();
  z.lager.holz = 500; z.lager.stein = 100; z.lager.nahrung = 500;
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); baue(K, z, D, "espenwald", 2, "jaeger", T); baue(K, z, D, "espenwald", 3, "steinmetz", T);
  besetzen(K, z, "weidegrund", T); baue(K, z, D, "weidegrund", 0, "hof", T);
  lauf(z, W, 30);
  z.siedler = 40;
  // eigene Uhr: spielwelt.test.js ersetzt globalThis.performance durch eine Attrappe
  const t0 = process.hrtime.bigint();
  lauf(z, W, 60, 1 / 30);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  gleich(W.figuren.length, 40);
  wahr(ms < 400, "dauerte " + ms.toFixed(0) + " ms");
  const posen = new Set(W.figuren.map((f) => f.pose));
  wahr(posen.size >= 3, "Figuren tun Verschiedenes: " + [...posen]);
  console.log("      (40 Siedler, 1800 Schritte: " + ms.toFixed(1) + " ms; Posen: " + [...posen].join(", ") + ")");
});

test("Lager voll: Holzfäller hören auf, sitzen an der Hütte und schlafen (zzz), Hütte meldet „voll“", () => {
  const { z, W } = start();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T);
  lauf(z, W, 40);
  z.lager.holz = 100;               // Lager (100 je Ware) voll
  lauf(z, W, 15);
  gleich(W.status.get("espenwald/1")?.art, "voll");
  gleich(W.status.get("espenwald/1")?.ware, "holz");
  const hf = W.figuren.filter((f) => f.job?.art === "holzfaeller");
  gleich(hf.length, 2);
  for (const f of hf) { wahr(f.zzz, "Figur " + f.id + " schläft"); gleich(f.pose, "sitzen"); }
  // während des Ruhens wird kein Baum mehr angefangen
  const vorher = [...W.baeume.values()].filter((b) => b.zustand === "faellt" || b.zustand === "stumpf").length;
  lauf(z, W, 30);
  const nachher = [...W.baeume.values()].filter((b) => b.zustand === "faellt").length;
  gleich(nachher, 0, "kein Baum fällt");
  // Platz im Lager → weiterarbeiten
  z.lager.holz = 10;
  lauf(z, W, 3);
  gleich(W.status.has("espenwald/1"), false);
  for (const f of hf) gleich(f.zzz, false);
  wahr(vorher >= 0);
});

test("Vorrat erschöpft: Steinbruch meldet „erschoepft“, Arbeiter ruhen", () => {
  const { z, W } = start();
  z.lager.holz = 100;
  baue(K, z, D, "espenwald", 1, "steinmetz", T);
  lauf(z, W, 25);
  z.vorrat.espenwald.stein = 0;
  lauf(z, W, 15);
  gleich(W.status.get("espenwald/1")?.art, "erschoepft");
  wahr(W.figuren.filter((f) => f.job?.art === "steinmetz").every((f) => f.zzz));
});

test("Gebäude-Status: niemand da → „leer“ (zzz), weniger als möglich → „platz“ mit Anzahl, voll besetzt → kein Status", () => {
  const { z, W } = start();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T);
  lauf(z, W, 16);
  gleich(W.status.has("espenwald/1"), false, "2/2 besetzt");
  setzeArbeiter(z, D, "espenwald", 1, 1); lauf(z, W, 1);
  gleich(W.status.get("espenwald/1")?.art, "platz"); gleich(W.status.get("espenwald/1")?.frei, 1);
  wahr(W.figuren.some((f) => f.job?.key === "espenwald/1" && !f.zzz), "der eine arbeitet normal weiter");
  setzeArbeiter(z, D, "espenwald", 1, 0); lauf(z, W, 1);
  gleich(W.status.get("espenwald/1")?.art, "leer");
  // niemand drin + Lager voll → „leer“ (zzz) mit Zusatz voll
  z.lager.holz = 100; lauf(z, W, 1);
  gleich([W.status.get("espenwald/1")?.art, W.status.get("espenwald/1")?.voll], ["leer", true]);
  // mit Arbeitern + Lager voll → „voll“
  setzeArbeiter(z, D, "espenwald", 1, 2); lauf(z, W, 1);
  gleich(W.status.get("espenwald/1")?.art, "voll");
  // Langhaus/Wohnhaus bekommen nie einen Arbeits-Status
  gleich(W.status.has("espenwald/0"), false);
});

test("Bewohner bleiben im eigenen Gebiet: Schlendern, Wild und Bäume nur auf eigenem Land; fremdes Land erst nach Besetzen", () => {
  const { z, W } = start();
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); baue(K, z, D, "espenwald", 2, "jaeger", T);
  const eigen = (x, y) => K.gebiete[K.gebietVon[Math.floor(y) * K.breite + Math.floor(x)]]?.id === "espenwald";
  let raus = 0;
  for (let i = 0; i < 1800; i++) {
    lauf(z, W, 0.1);
    for (const f of W.figuren) if (!eigen(f.x, f.y)) raus++;
    for (const r of W.rehe) if (!eigen(r.x, r.y)) raus++;
  }
  gleich(raus, 0, "niemand verlässt Espenwald");
  for (const b of W.baeume.values()) wahr(eigen(b.x, b.y), "Baum außerhalb: " + b.x + "," + b.y);
  // Wege in ein fremdes Gebiet gibt es nicht – nach dem Besetzen schon
  const wm = K.gebiete[K.index.get("weidegrund")].mitte, em = K.gebiete[K.index.get("espenwald")].mitte;
  gleich(findePfad(W, K, { x: em.x + 0.5, y: em.y + 0.5 }, { x: wm.x + 0.5, y: wm.y + 0.5 }), null);
  besetzen(K, z, "weidegrund", T); lauf(z, W, 1);
  wahr(findePfad(W, K, { x: em.x + 0.5, y: em.y + 0.5 }, { x: wm.x + 0.5, y: wm.y + 0.5 }), "nach dem Besetzen erreichbar");
});

test("Bau startet erst, wenn ein Siedler an der Baustelle hämmert", () => {
  const { z, W } = start();
  const opts = () => ({ bauAktiv: W.amBauen || new Set() });   // wie im Spiel: notfalls leere Liste
  baue(K, z, D, "espenwald", 4, "holzfaeller", T);
  const g = z.bebaut.espenwald[4];
  let ersteArbeit = null;
  for (let t = 0; t < 60 && g.bau; t += 0.1) {
    takt(K, z, D, 0.1, opts()); bewohnerTakt(W, K, z, D, 0.1);
    if (ersteArbeit == null && W.amBauen.has("espenwald/4")) ersteArbeit = t;
    if (ersteArbeit == null) gleich(g.bau.rest, g.bau.dauer, "kein Fortschritt, bevor jemand baut (t=" + t.toFixed(1) + ")");
  }
  wahr(ersteArbeit > 0.5, "die Bauarbeiter müssen erst hinlaufen: " + ersteArbeit);
  gleich(g.bau, null, "nach Ankunft + Bauzeit fertig");
  // Keine freien Siedler → Bau ruht, Info sagt warum
  const z2 = neueWirtschaft(K, M, D), W2 = neueBewohner(K, T, 3);
  z2.lager.holz = 100;
  baue(K, z2, D, "espenwald", 1, "holzfaeller", T); takt(K, z2, D, 15);           // fertig (ohne Figuren), 2 Arbeiter
  baue(K, z2, D, "espenwald", 2, "jaeger", T); takt(K, z2, D, 15);                // fertig, 2 Arbeiter → 0 frei
  z2.siedler = 4; z2.lager.nahrung = 5;   // alle 4 arbeiten, wenig Nahrung → kein Zuwachs (sonst käme ein freier Bauarbeiter)
  baue(K, z2, D, "espenwald", 3, "haus", T);
  for (let t = 0; t < 20; t += 0.1) { takt(K, z2, D, 0.1, { bauAktiv: W2.amBauen || new Set() }); bewohnerTakt(W2, K, z2, D, 0.1); }
  gleich(z2.bebaut.espenwald[3].bau.rest, z2.bebaut.espenwald[3].bau.dauer, "ruht ohne freie Siedler");
  const info = gebaeudeInfo(K, z2, D, "espenwald", 3, T, { bauAktiv: W2.amBauen });
  gleich([info.bau.aktiv, info.bau.wartet], [false, "Keine freien Siedler – der Bau ruht"]);
});

test("Abrissarbeiter: ein Siedler geht hin, erst dann läuft der Abriss", () => {
  const { z, W } = start();
  baue(K, z, D, "espenwald", 4, "holzfaeller", T);
  for (let t = 0; t < 40; t += 0.1) { takt(K, z, D, 0.1, { bauAktiv: W.amBauen || new Set() }); bewohnerTakt(W, K, z, D, 0.1); }
  gleich(z.bebaut.espenwald[4].stufe, 1, "fertig gebaut");
  abreissen(z, D, "espenwald", 4);
  const g = z.bebaut.espenwald[4], dauer = g.abriss.dauer;
  let ersteArbeit = null;
  for (let t = 0; t < 40 && z.bebaut.espenwald[4]; t += 0.1) {
    takt(K, z, D, 0.1, { bauAktiv: W.amBauen || new Set() }); bewohnerTakt(W, K, z, D, 0.1);
    if (ersteArbeit == null && W.amBauen.has("espenwald/4")) ersteArbeit = t;
    if (ersteArbeit == null && z.bebaut.espenwald[4]) gleich(z.bebaut.espenwald[4].abriss.rest, dauer, "kein Fortschritt vor Ankunft");
  }
  wahr(ersteArbeit != null, "ein Abrissarbeiter kam");
  gleich(z.bebaut.espenwald[4], null, "abgerissen");
  lauf(z, W, 1);   // Bewohner gleichen sich alle 0,5 s mit der Wirtschaft ab
  gleich(W.figuren.filter((f) => f.job?.art === "bauen").length, 0, "Abrissarbeiter ist danach wieder frei");
});

test("Niemand läuft durch Gebäude (Lager, Hütten …) – Wege führen außen herum", () => {
  const { z, W } = start();
  z.lager.holz = 300; z.lager.stein = 100; z.lager.nahrung = 200;
  baue(K, z, D, "espenwald", 1, "holzfaeller", T); baue(K, z, D, "espenwald", 2, "jaeger", T);
  baue(K, z, D, "espenwald", 3, "lager", T); baue(K, z, D, "espenwald", 4, "haus", T);
  lauf(z, 30);   // fertig bauen
  const haeuser = new Set();
  for (const g of K.gebiete) (z.bebaut[g.id] || []).forEach((b, nr) => { if (b) { const p = g.bauplaetze[nr]; haeuser.add(p.x + "," + p.y); } });
  let drin = 0, gesamt = 0;
  for (let i = 0; i < 1500; i++) {
    lauf(z, 0.1);
    for (const f of W.figuren) { gesamt++; if (haeuser.has(Math.floor(f.x) + "," + Math.floor(f.y))) drin++; }
  }
  gleich(drin, 0, "Figuren-Schritte in Gebäuden (von " + gesamt + ")");
});

test("Zwei Baustellen: die Bauarbeiter teilen sich auf – an jeder Baustelle einer, beide kommen voran", () => {
  const { z, W } = start();
  z.lager.holz = 200;
  // 4 freie Siedler: eine Baustelle bekommt 2 Helfer; kommt eine zweite dazu, teilen sie sich auf
  baue(K, z, D, "espenwald", 1, "haus", T);
  lauf(z, W, 3);
  gleich(W.figuren.filter((f) => f.job?.key === "espenwald/1").length, 2, "eine Baustelle: zwei Helfer");
  baue(K, z, D, "espenwald", 2, "lager", T);
  lauf(z, W, 2);
  const a = W.figuren.filter((f) => f.job?.key === "espenwald/1").length, b = W.figuren.filter((f) => f.job?.key === "espenwald/2").length;
  wahr(a >= 1 && b >= 1, "beide Baustellen besetzt: " + a + "/" + b);
  // mit 4 Siedlern: je Baustelle 2 – bei nur 2 freien Siedlern je 1
  z.siedler = 2; lauf(z, W, 2);
  gleich([W.figuren.filter((f) => f.job?.key === "espenwald/1").length, W.figuren.filter((f) => f.job?.key === "espenwald/2").length], [1, 1], "aufgeteilt");
  // beide kommen voran
  const r1 = z.bebaut.espenwald[1].bau.rest, r2 = z.bebaut.espenwald[2].bau.rest;
  for (let t = 0; t < 15; t += 0.1) { takt(K, z, D, 0.1, { bauAktiv: W.amBauen || new Set() }); bewohnerTakt(W, K, z, D, 0.1); }
  wahr(z.bebaut.espenwald[1].bau?.rest < r1 || !z.bebaut.espenwald[1].bau, "Baustelle 1 kommt voran");
  wahr(z.bebaut.espenwald[2].bau?.rest < r2 || !z.bebaut.espenwald[2].bau, "Baustelle 2 kommt voran");
});
