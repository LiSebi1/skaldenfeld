import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, BODEN } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, baue, takt, abreissen, setzeArbeiter, besetzen, gebaeudeInfo } from "../src/logik/wirtschaft.js";
import { neueBewohner, bewohnerTakt, bewohnerSichern, bewohnerLaden, findePfad, RADIUS_HOLZ, BAEUME_MIN, TIERE_JE_HUETTE, WILD, dynamischeBaumSchluessel, RABEN_MAX, FELD, feldKacheln } from "../src/logik/bewohner.js";
import { armeeAnlegen, armeeTakt, ausbilden } from "../src/logik/armee.js";
import { kiAnlegen, kiTakt } from "../src/logik/ki.js";
import { alleMissionen, missionsKarte } from "../src/logik/mission.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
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
  // eigene Uhr (unabhängig von globalThis.performance)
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

// Meldung 16.12.2026: „Wenn ich Abreißen klicke, soll sofort abgerissen werden, zumindest eine Person, dann erst soll er
// weiter gehen zum nächsten“ – ohne freien Siedler ruhte der Abriss, bis zufällig ein neuer Bürger kam.
test("Abriss ohne freien Siedler: ein Arbeiter kommt sofort von seinem Arbeitsplatz und geht danach dorthin zurück", () => {
  const D2 = JSON.parse(JSON.stringify(D)); D2.regeln.wachstum_s = 1e9;   // kein Zuwachs: kein neuer Bürger rettet den Abriss
  const z = neueWirtschaft(K, M, D2), W = neueBewohner(K, T, 7);
  const lauf2 = (s) => { for (let t = 0; t < s - 1e-9; t += 0.1) { takt(K, z, D2, 0.1, { bauAktiv: W.amBauen || new Set() }); bewohnerTakt(W, K, z, D2, 0.1); } };
  z.lager.holz = 999; z.lager.stein = 999;
  for (const [nr, typ] of [[1, "holzfaeller"], [4, "holzfaeller"], [2, "haus"]]) baue(K, z, D2, "espenwald", nr, typ, T);
  lauf2(80);
  setzeArbeiter(z, D2, "espenwald", 1, 2); setzeArbeiter(z, D2, "espenwald", 4, 2); z.siedler = 4;
  lauf2(3);
  gleich(W.figuren.filter((f) => f.job?.art === "holzfaeller").length, 4, "alle vier arbeiten, keiner frei");
  abreissen(z, D2, "espenwald", 2);
  let an = null;
  for (let t = 0; t < 40 && z.bebaut.espenwald[2]; t += 0.1) { lauf2(0.1); if (an == null && W.amBauen.has("espenwald/2")) an = t; }
  wahr(an != null && an < 12, "Abrissarbeiter kam " + (an == null ? "nie" : "erst nach " + an.toFixed(1) + " s"));
  gleich(z.bebaut.espenwald[2], null, "abgerissen");
  gleich(z.siedler, 4, "kein neuer Bürger (Prüfung ohne Zuwachs)");
  lauf2(2);
  gleich(W.figuren.filter((f) => f.job?.art === "holzfaeller").length, 4, "danach wieder alle vier beim Holzfäller");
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

// ---------- Rabenclan: sichtbare Leute der Gegner-KI (nur Anzeige) ----------
function rabenStart(vorbereiten) {
  const z = neueWirtschaft(K, M, D);
  armeeAnlegen(K, z, E, T); kiAnlegen(K, z, D, E, T, M);
  if (vorbereiten) vorbereiten(z);
  return { z, W: neueBewohner(K, T, 7), R: neueBewohner(K, T, 7, { clan: "raben" }) };
}
const rabenLand = (z, x, y) => { const k = K.gebietVon[Math.floor(y) * K.breite + Math.floor(x)]; return k >= 0 && z.besitz[K.gebiete[k].id] === "gegner"; };
const rabenGeb = (typ, bau) => ({ typ, stufe: 1, bau: bau ? { rest: 999, dauer: 999 } : null, clan: "raben" });
// Raben-Werkstätten: Steinbruch am Rabenfels, Holzfäller + Hof im Weidegrund (vom Rabenclan besetzt)
const mitWerkstaetten = (z) => {
  z.besitz.weidegrund = "gegner";
  z.ki.bebaut.rabenfels[1] = rabenGeb("steinmetz");
  z.ki.bebaut.weidegrund[0] = rabenGeb("holzfaeller"); z.ki.bebaut.weidegrund[1] = rabenGeb("hof");
  z.ki.raben.bev = 10;
};

test("Rabenclan: eine Figur je Clan-Bewohner, dunkel gekleidet, sitzen am Feuer des Raben-Langhauses", () => {
  const { z, R } = rabenStart();
  for (let t = 0; t < 12; t += 0.1) bewohnerTakt(R, K, z, D, 0.1);
  gleich(R.figuren.length, z.ki.raben.bev, "so viele Figuren wie Bevölkerung");
  wahr(R.figuren.every((f) => f.clan === "raben"), "Figuren tragen das Clan-Kennzeichen (Kleidung)");
  gleich(R.feuer.length, 1); wahr(R.feuer[0].gross, "großes Feuer am Raben-Langhaus");
  wahr(rabenLand(z, R.feuer[0].x, R.feuer[0].y), "Feuer auf Rabenland");
  for (const f of R.figuren) { gleich(f.pose, "sitzen", "Figur " + f.id); wahr(Math.hypot(f.x - R.feuer[0].x, f.y - R.feuer[0].y) < 0.8, "sitzt am Feuer"); }
  gleich(R.status.size, 0, "keine Status-Blasen für Raben-Gebäude");
});

test("Rabenclan: Arbeiter gehen zu den Raben-Gebäuden und arbeiten (Stein hacken, Holz fällen, Feld), bleiben auf Rabenland", () => {
  const { z, R } = rabenStart(mitWerkstaetten);
  const vorher = JSON.stringify(z.ki);
  const arten = new Set(), posen = new Set(), lasten = new Set();
  let raus = 0;
  for (let i = 0; i < 900; i++) {
    bewohnerTakt(R, K, z, D, 0.1);
    for (const f of R.figuren) { if (f.job) arten.add(f.job.art); posen.add(f.pose); if (f.traegt) lasten.add(f.traegt); if (!rabenLand(z, f.x, f.y)) raus++; }
  }
  for (const a of ["steinmetz", "holzfaeller", "hof"]) wahr(arten.has(a), "Arbeit " + a + " kommt vor: " + [...arten]);
  for (const p of ["hacken", "arbeiten", "gehen", "sitzen"]) wahr(posen.has(p), "Pose " + p + ": " + [...posen]);
  wahr(lasten.has("holz") && lasten.has("stein"), "Holz und Stein werden heimgetragen: " + [...lasten]);
  gleich(raus, 0, "keine Raben-Figur außerhalb des Rabenlands");
  for (const b of R.baeume.values()) wahr(rabenLand(z, b.x, b.y), "Raben-Baum außerhalb: " + b.x + "," + b.y);
  wahr(R.figuren.some((f) => !f.job), "einer bleibt am Feuer");
  gleich(JSON.stringify(z.ki), vorher, "KI-Zustand bleibt unberührt (reine Anzeige)");
});

test("Rabenclan: Bauarbeiter stehen an KI-Baustellen und hämmern, ohne den KI-Bau zu beeinflussen", () => {
  const { z, R } = rabenStart((q) => { q.ki.bebaut.rabenfels[2] = rabenGeb("haus", true); });
  let gehaemmert = false;
  for (let t = 0; t < 20; t += 0.1) {
    bewohnerTakt(R, K, z, D, 0.1);
    if (R.figuren.some((f) => f.job?.key === "rabenfels/2" && f.pose === "bauen" && f.werkzeug === "hammer")) gehaemmert = true;
  }
  gleich(R.figuren.filter((f) => f.job?.key === "rabenfels/2" && f.job.art === "bauen").length, 2, "zwei Bauarbeiter");
  wahr(gehaemmert, "es wird gehämmert");
  const p = K.gebiete[K.index.get("rabenfels")].bauplaetze[2];
  for (const f of R.figuren.filter((q) => q.job?.key === "rabenfels/2")) wahr(Math.hypot(f.x - (p.x + 0.5), f.y - (p.y + 0.5)) < 2.5, "steht an der Baustelle");
  gleich(z.ki.bebaut.rabenfels[2].bau.rest, 999, "Baufortschritt kommt nur aus der KI, nicht von den Figuren");
  // fertig (die KI setzt bau = null) → Bauarbeiter wieder frei
  z.ki.bebaut.rabenfels[2].bau = null;
  for (let t = 0; t < 1; t += 0.1) bewohnerTakt(R, K, z, D, 0.1);
  gleich(R.figuren.filter((f) => f.job?.art === "bauen").length, 0);
});

test("Rabenclan mit echter KI: baut auf, Leute folgen; KI-Verlauf ist mit und ohne Figuren identisch", () => {
  const lauf2 = (mitFiguren) => {
    const { z, R } = rabenStart((q) => { q.ki.raben.cfg = { ...q.ki.raben.cfg, erweitern_ab_s: 0 }; });
    const log = [];
    let bauarbeiterBeiBau = 0, baustellen = 0;
    for (let t = 0; t < 400; t += 0.1) {
      takt(K, z, D, 0.1);
      for (const e of [...armeeTakt(K, z, D, E, T, 0.1), ...kiTakt(K, z, D, E, T, 0.1)]) log.push(e.art + (e.typ || "") + (e.gid || ""));
      if (mitFiguren) {
        bewohnerTakt(R, K, z, D, 0.1);
        for (const g of K.gebiete) (z.ki.bebaut[g.id] || []).forEach((b, nr) => { if (b?.bau && z.besitz[g.id] === "gegner") { baustellen++; if (R.figuren.some((f) => f.job?.key === g.id + "/" + nr && f.pose === "bauen")) bauarbeiterBeiBau++; } });
      }
    }
    return { z, R, log, quote: baustellen ? bauarbeiterBeiBau / baustellen : 0, baustellen };
  };
  const mit = lauf2(true), ohne = lauf2(false);
  wahr(mit.log.some((e) => e.startsWith("kiBaut")), "der Clan baut: " + mit.log.filter((e) => e.startsWith("kiBaut")));
  gleich(mit.log, ohne.log, "gleiche KI-Ereignisse");
  gleich(JSON.stringify(mit.z.ki.raben.lager), JSON.stringify(ohne.z.ki.raben.lager), "gleiches KI-Lager");
  gleich(JSON.stringify(mit.z.ki.bebaut), JSON.stringify(ohne.z.ki.bebaut), "gleiche KI-Gebäude");
  gleich(mit.R.figuren.length, Math.min(RABEN_MAX, mit.z.ki.raben.bev), "Figuren wachsen mit der Bevölkerung");
  wahr(mit.baustellen > 0 && mit.quote > 0.5, "an KI-Baustellen wird meist gehämmert: " + (100 * mit.quote).toFixed(0) + " %");
  wahr(mit.R.figuren.every((f) => rabenLand(mit.z, f.x, f.y)), "alle auf Rabenland");
});

test("Rabenclan verliert Land oder ist besiegt: Figuren verschwinden dort bzw. ganz", () => {
  const { z, R } = rabenStart(mitWerkstaetten);
  for (let t = 0; t < 30; t += 0.1) bewohnerTakt(R, K, z, D, 0.1);
  wahr(R.figuren.some((f) => f.job?.key?.startsWith("weidegrund/")), "Leute arbeiten im Weidegrund");
  // Weidegrund geht an dich (Gebäude des Gegners zerstört, wie in armee.js)
  z.besitz.weidegrund = "spieler"; z.ki.bebaut.weidegrund = z.ki.bebaut.weidegrund.map(() => null);
  for (let t = 0; t < 1; t += 0.1) bewohnerTakt(R, K, z, D, 0.1);
  gleich(R.figuren.filter((f) => f.job?.key?.startsWith("weidegrund/")).length, 0, "keine Arbeit mehr im Weidegrund");
  for (let t = 0; t < 30; t += 0.1) bewohnerTakt(R, K, z, D, 0.1);
  wahr(R.figuren.every((f) => rabenLand(z, f.x, f.y)), "alle zurück auf dem Rabenfels");
  z.ki.raben.besiegt = true; z.ki.raben.aktiv = false;
  for (let t = 0; t < 1; t += 0.1) bewohnerTakt(R, K, z, D, 0.1);
  gleich(R.figuren.length, 0, "besiegt → keine Raben-Figuren");
});

test("Deine Siedler sind unverändert, auch wenn die Raben-Simulation daneben läuft", () => {
  const a = rabenStart(mitWerkstaetten), b = rabenStart(mitWerkstaetten);
  for (const s of [a, b]) baue(K, s.z, D, "espenwald", 1, "holzfaeller", T);
  for (let t = 0; t < 60; t += 0.1) {
    takt(K, a.z, D, 0.1, { bauAktiv: a.W.amBauen || new Set() }); bewohnerTakt(a.W, K, a.z, D, 0.1); bewohnerTakt(a.R, K, a.z, D, 0.1);
    takt(K, b.z, D, 0.1, { bauAktiv: b.W.amBauen || new Set() }); bewohnerTakt(b.W, K, b.z, D, 0.1);
  }
  gleich(a.W.figuren.map((f) => [f.x, f.y, f.pose, f.job?.art || null]), b.W.figuren.map((f) => [f.x, f.y, f.pose, f.job?.art || null]), "gleiche Bewegungen");
  gleich(a.W.figuren.length, a.z.siedler);
  wahr(a.W.figuren.every((f) => !f.clan), "deine Siedler tragen deine Kleidung");
  wahr([...a.W.amBauen].every((k) => !k.startsWith("rabenfels/") && !k.startsWith("weidegrund/")), "Raben-Baustellen zählen nicht für deine Wirtschaft");
  gleich(JSON.stringify(a.z.bebaut), JSON.stringify(b.z.bebaut), "deine Wirtschaft unverändert");
});

test("Leistung: 30 Raben-Figuren, 60 s bei 30 Schritten/s < 400 ms", () => {
  const { z, R } = rabenStart(mitWerkstaetten);
  z.ki.raben.bev = 50;   // wird auf RABEN_MAX gedeckelt
  for (let t = 0; t < 20; t += 0.1) bewohnerTakt(R, K, z, D, 0.1);
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 1800; i++) bewohnerTakt(R, K, z, D, 1 / 30);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  gleich(R.figuren.length, RABEN_MAX);
  wahr(ms < 400, "dauerte " + ms.toFixed(0) + " ms");
  console.log("      (" + RABEN_MAX + " Raben-Figuren, 1800 Schritte: " + ms.toFixed(1) + " ms)");
});

test("Kriegerhalle: ein Siedler läuft zur Halle, geht hinein und kommt als Krieger heraus", () => {
  const { z, W } = start();
  armeeAnlegen(K, z, E, T);
  z.lager.holz = 200; z.lager.nahrung = 200;
  z.bebaut.espenwald[1] = { typ: "kriegerhalle", stufe: 1, bau: null, arbeiter: 0 };
  lauf(z, W, 3);
  const n0 = W.figuren.length, s0 = z.siedler;
  wahr(ausbilden(z, D, E, "espenwald", 1, "krieger", T).ok);
  lauf(z, W, 0.3);
  const r = W.figuren.find((f) => f.job?.art === "rekrut");
  wahr(r, "ein Siedler hat den Weg zur Halle");
  gleich(W.figuren.length, n0, "noch als Figur unterwegs");
  let drin = false;
  for (let t = 0; t < 10 && !drin; t += 0.1) { takt(K, z, D, 0.1); bewohnerTakt(W, K, z, D, 0.1); drin = !!r.drin; }
  wahr(drin, "in die Halle gegangen");
  const p = K.gebiete.find((g) => g.id === "espenwald").bauplaetze[1];
  wahr(Math.hypot(r.x - p.x - 1, r.y - p.y - 1) < 1.6, "an der Tür der Halle");
  // keine Ausbildungszeit: kaum ist er drin, ist er Krieger
  armeeTakt(K, z, D, E, T, 0.5, { rekrutDa: W.rekrutDa });
  gleich(z.siedler, s0 - 1, "Siedler → Krieger (sofort bei Ankunft)");
  for (let t = 0; t < 3; t += 0.1) { takt(K, z, D, 0.1); armeeTakt(K, z, D, E, T, 0.1, { rekrutDa: W.rekrutDa }); bewohnerTakt(W, K, z, D, 0.1); }
  gleich(z.siedler, s0 - 1, "nur EIN Krieger aus EINEM Siedler");
  gleich(W.figuren.length, n0 - 1, "Figur verschwunden");
  wahr(!W.figuren.includes(r), "genau der Rekrut ist es");
  wahr(z.armee.einheiten.some((u) => u.typ === "krieger"), "Krieger da");
});

// ---------- Viehhof: Kühe und Schafe (zahm, nur Anzeige) ----------
const vieh = (W, art, key) => W.vieh.filter((v) => v.heim === key && (!art || v.art === art));
function hofStart(stufe) {
  const { z, W } = start();
  z.bebaut.espenwald[1] = { typ: "hof", stufe, bau: null, arbeiter: 2 };
  return { z, W };
}

test("Viehhof: Stufe 1 hat 2 Kühe + 2 Schafe + 1 Ziege + 1 Schwein in der Nähe, mehr je Stufe", () => {
  const p = K.gebiete[K.index.get("espenwald")].bauplaetze[1];
  for (const [st, kuehe, schafe, ziegen] of [[1, 2, 2, 1], [2, 3, 3, 2], [3, 4, 4, 3]]) {
    const { z, W } = hofStart(st);
    lauf(z, W, 2);
    gleich(vieh(W, "kuh", "espenwald/1").length, kuehe, "Kühe Stufe " + st);
    gleich(vieh(W, "schaf", "espenwald/1").length, schafe, "Schafe Stufe " + st);
    gleich(vieh(W, "ziege", "espenwald/1").length, ziegen, "Ziegen Stufe " + st);
    gleich(vieh(W, "schwein", "espenwald/1").length, ziegen, "Schweine Stufe " + st);
    for (const v of W.vieh) wahr(Math.hypot(v.x - p.x - 0.5, v.y - p.y - 0.5) < 4.6, "Tier nah am Hof");
  }
  const { z, W } = start();
  lauf(z, W, 2);
  gleich(W.vieh.length, 0, "ohne Hof keine Tiere");
});

test("Viehhof: Tiere grasen und ziehen langsam umher, bleiben auf eigenem, begehbarem Land am Hof", () => {
  const { z, W } = hofStart(2);
  const p = K.gebiete[K.index.get("espenwald")].bauplaetze[1];
  const posen = new Set(), start0 = new Map();
  let weitest = 0, bewegt = false;
  lauf(z, W, 1);
  for (const v of W.vieh) start0.set(v.id, { x: v.x, y: v.y });
  for (let i = 0; i < 1800; i++) {   // 3 Minuten
    lauf(z, W, 0.1);
    for (const v of W.vieh) {
      posen.add(v.pose);
      wahr(begehbar(v.x, v.y), "Tier steht im Wasser/Fels");
      wahr(W._eigen[K.gebietVon[Math.floor(v.y) * K.breite + Math.floor(v.x)]] === 1, "Tier auf fremdem Land");
      weitest = Math.max(weitest, Math.hypot(v.x - p.x - 0.5, v.y - p.y - 0.5));
      const s = start0.get(v.id); if (s && Math.hypot(v.x - s.x, v.y - s.y) > 0.5) bewegt = true;
    }
  }
  wahr(posen.has("grasen") && posen.has("laufen"), "grasen und laufen: " + [...posen]);
  wahr(bewegt, "Tiere ziehen weiter");
  wahr(weitest < 5, "bleiben nah am Hof, weitester Abstand " + weitest.toFixed(1));
  // die Bauern schlachten ab und zu ein Tier – höchstens eins fehlt, bis der Nachwuchs (60 s) da ist
  const n = vieh(W, null, "espenwald/1").length;
  wahr(n === 10 || n === 9, "Herde bleibt (höchstens 1 Tier fehlt), sind " + n);
});

test("Viehhof: Tiere werden nicht gejagt und laufen nicht weg (Jäger daneben) – verschwinden nur über den Stall", () => {
  const { z, W } = hofStart(2);
  baue(K, z, D, "espenwald", 2, "jaeger", T);
  lauf(z, W, 20);
  const ids = W.vieh.map((v) => v.id);
  gleich(W.vieh.length, 10, "Stufe 2: 3 Kühe + 3 Schafe + 2 Ziegen + 2 Schweine");
  let schuss = 0;
  const imStall = new Set();
  for (let i = 0; i < 1200; i++) {
    lauf(z, W, 0.1); if (W.pfeile.length) schuss++;
    for (const v of W.vieh) if (v.folgt) imStall.add(v.id);
    for (const r of W.rehe) wahr(!["kuh", "schaf", "ziege", "schwein"].includes(r.art), "Vieh unter dem Wild");
  }
  wahr(schuss > 0, "Jäger schießen tatsächlich (auf Wild)");
  const weg = ids.filter((id) => !W.vieh.some((v) => v.id === id));
  gleich(weg.filter((id) => !imStall.has(id)), [], "nur Tiere, die in den Stall geführt wurden, sind weg");
  wahr(W.vieh.every((v) => v.pose !== "tot"));
});

test("Viehhof-Arbeit: Bauern melken Kühe (sitzend, Eimer), scheren Schafe (Schere), tragen Milch/Wolle zum Hof; ab und zu Schlachten", () => {
  const { z, W } = hofStart(3);
  z.siedler = 4;
  lauf(z, W, 1);
  const gesehen = { melken: 0, kuhGemolken: 0, ziegeGemolken: 0, scheren: 0, milch: 0, wolle: 0, fleisch: 0, stall: 0, hacke: 0, hauen: 0, andereGeschlachtet: 0 };
  let stehtBeimMelken = true;
  for (let i = 0; i < 2400; i++) {
    lauf(z, W, 0.1);
    for (const f of W.figuren) {
      if (f.job?.art !== "hof") continue;
      if (f.pose === "melken") { gesehen.melken++; const t = W.vieh.find((v) => v.reserviert === f.id); if (!t || !["kuh", "ziege"].includes(t.art) || t.pose !== "stehen") stehtBeimMelken = false; else gesehen[t.art === "ziege" ? "ziegeGemolken" : "kuhGemolken"]++; }
      if (f.pose === "scheren" && f.werkzeug === "schere") gesehen.scheren++;
      if (f.pose === "arbeiten" || f.pose === "hacken") gesehen.hauen++;
      if (f.traegt === "milch") gesehen.milch++;
      if (f.traegt === "wolle") gesehen.wolle++;
      if (f.traegt === "fleisch") gesehen.fleisch++;
      if (f.werkzeug === "hacke") gesehen.hacke++;
    }
    if (W.vieh.some((v) => v.folgt)) { gesehen.stall++; if (W.vieh.some((v) => v.folgt && v.art !== "schwein")) gesehen.andereGeschlachtet++; }
  }
  for (const k of ["melken", "kuhGemolken", "ziegeGemolken", "scheren", "milch", "wolle", "fleisch", "stall"]) wahr(gesehen[k] > 0, k + ": " + JSON.stringify(gesehen));
  gleich(gesehen.hacke, 0, "keine Hacke am Viehhof");
  gleich(gesehen.hauen, 0, "Schere zwickt (Pose scheren), niemand haut zu");
  gleich(gesehen.andereGeschlachtet, 0, "geschlachtet werden nur Schweine");
  wahr(stehtBeimMelken, "die Kuh steht still, solange gemolken wird");
});

test("Viehhof: nach Abriss sind die Tiere weg; beim Ausbau bleibt die Herde, danach mehr", () => {
  const { z, W } = hofStart(1);
  lauf(z, W, 2);
  gleich(W.vieh.length, 6);
  const ids = W.vieh.map((v) => v.id);
  z.bebaut.espenwald[1].stufe = 2;   // Ausbau fertig
  lauf(z, W, 2);
  gleich(W.vieh.length, 10, "mehr Tiere nach Ausbau");
  wahr(ids.every((id) => W.vieh.some((v) => v.id === id)), "bestehende Tiere bleiben");
  abreissen(z, D, "espenwald", 1);
  lauf(z, W, 1);
  gleich(W.vieh.length, 0, "Abriss: Tiere sofort weg");
  lauf(z, W, 15);
  gleich(W.vieh.length, 0, "bleiben weg");
});

test("Viehhof: Tiere sind deterministisch (gleiche Saat → gleiche Orte)", () => {
  const a = hofStart(2), b = hofStart(2);
  lauf(a.z, a.W, 40); lauf(b.z, b.W, 40);
  const f = (W) => JSON.stringify(W.vieh.map((v) => [v.art, v.x.toFixed(3), v.y.toFixed(3), v.pose]));
  gleich(f(a.W), f(b.W));
});

test("Rabenclan-Viehhof: Kühe und Schafe auf Rabenland; Baustelle ohne Tiere, Land verloren → Tiere weg", () => {
  const { z, R } = rabenStart(mitWerkstaetten);
  lauf(z, R, 3);
  gleich(vieh(R, "kuh", "weidegrund/1").length, 2);
  gleich(vieh(R, "schaf", "weidegrund/1").length, 2);
  for (let i = 0; i < 600; i++) { lauf(z, R, 0.1); for (const v of R.vieh) if (!rabenLand(z, v.x, v.y)) wahr(false, "Raben-Tier außerhalb"); }
  z.ki.bebaut.weidegrund[1].stufe = 2;
  R._viehPause = {};   // evtl. Nachwuchs-Pause nach einem Schlachten – hier geht es nur ums Nachfüllen beim Ausbau
  lauf(z, R, 2);
  gleich(R.vieh.length, 10, "Stufe 2: 3 + 3 + 2 + 2");
  z.besitz.weidegrund = "spieler";
  lauf(z, R, 2);
  gleich(R.vieh.length, 0, "Land verloren: Tiere weg");
  const b = rabenStart((q) => { mitWerkstaetten(q); q.ki.bebaut.weidegrund[1] = rabenGeb("hof", true); });
  lauf(b.z, b.R, 3);
  gleich(b.R.vieh.length, 0, "Raben-Baustelle: noch keine Tiere");
});

test("Viehhof beeinflusst die Wirtschaft nicht und kostet kaum Zeit (60 s)", () => {
  const a = hofStart(3), b = hofStart(3);
  const t0 = Date.now();
  lauf(a.z, a.W, 60);
  const dt = Date.now() - t0;
  for (let t = 0; t < 60 - 1e-9; t += 0.1) takt(K, b.z, D, 0.1);   // ganz ohne Bewohner
  gleich(JSON.stringify(a.z.lager), JSON.stringify(b.z.lager), "Lager identisch mit und ohne Tiere");
  wahr(dt < 600, "60 s in " + dt + " ms");
});

test("Schwein wird regelmäßig geschlachtet – auch das einzige auf Stufe 1, nie zwei gleichzeitig", () => {
  const { z, W } = hofStart(1);
  z.bebaut.espenwald[1].arbeiter = 2;
  let weg = 0, maxFehlt = 0, alt = new Set();
  for (let i = 0; i < 3000; i++) {   // 5 Minuten
    lauf(z, W, 0.1);
    const jetzt = new Set(W.vieh.filter((v) => v.art === "schwein").map((v) => v.id));
    for (const id of alt) if (!jetzt.has(id)) weg++;
    alt = jetzt;
    maxFehlt = Math.max(maxFehlt, 6 - vieh(W, null, "espenwald/1").length);
  }
  wahr(weg >= 2, "in 5 min mindestens 2 Schweine geschlachtet: " + weg);
  wahr(maxFehlt <= 1, "höchstens 1 Tier fehlt gleichzeitig: " + maxFehlt);
});

test("Neuladen: Siedler, Tiere und Bäume machen dort weiter, wo sie waren (niemand kommt neu aus dem Langhaus)", () => {
  const { z, W } = start();
  z.siedler = 6; z.lager.holz = 300;
  baue(K, z, D, "espenwald", 1, "holzfaeller", T);
  z.bebaut.espenwald[2] = { typ: "hof", stufe: 1, bau: null, arbeiter: 2 };
  lauf(z, W, 90);
  setzeArbeiter(z, D, "espenwald", 1, 2);
  lauf(z, W, 60);
  const text = JSON.stringify(bewohnerSichern(W));   // so steht es im Spielstand
  const vorher = new Map(W.figuren.filter((f) => !f.drin).map((f) => [f.id, { x: f.x, y: f.y, job: f.job?.key || null }]));
  const stumpf = [...W.baeume.values()].filter((b) => b.zustand === "stumpf" || b.zustand === "faellt").length;
  const W2 = neueBewohner(K, T, 7);
  wahr(bewohnerLaden(W2, K, JSON.parse(text)), "geladen");
  lauf(z, W2, 0.2);
  gleich(W2.figuren.length, vorher.size, "gleich viele Siedler");
  for (const f of W2.figuren) {
    const v = vorher.get(f.id);
    wahr(v, "Siedler " + f.id + " bekannt");
    wahr(Math.hypot(f.x - v.x, f.y - v.y) < 0.6, "Siedler " + f.id + " steht noch an seinem Platz");
    gleich(f.job?.key || null, v.job, "Siedler " + f.id + " hat dieselbe Arbeit");
  }
  gleich(W2.vieh.length, W.vieh.filter((v) => !v.folgt).length, "Tiere");
  gleich([...W2.baeume.values()].filter((b) => b.zustand === "stumpf").length, stumpf, "gefällte Bäume bleiben Stümpfe");
  const posen = new Set();
  for (let i = 0; i < 300; i++) { lauf(z, W2, 0.1); for (const f of W2.figuren) if (f.job?.art === "hof") posen.add(f.pose); }
  wahr(posen.has("melken") || posen.has("scheren"), "Bauern arbeiten danach weiter: " + [...posen]);
  gleich(bewohnerLaden(neueBewohner(K, T, 7), K, null), false, "ohne Daten: wie bisher");
});

test("Holzfäller ohne stehenden Baum pflanzen Setzlinge (statt am Hackklotz festzustehen)", () => {
  const { z, W } = start();
  z.siedler = 4; z.lager.holz = 0;
  z.bebaut.espenwald[1] = { typ: "holzfaeller", stufe: 1, bau: null, arbeiter: 1 };
  lauf(z, W, 2);
  for (const b of W.baeume.values()) { b.zustand = "stumpf"; b.t = 999; }   // alles gefällt, wächst lange nicht nach
  const vorher = W.baeume.size;
  const orte = [];
  for (let i = 0; i < 400; i++) { lauf(z, W, 0.1); const f = W.figuren.find((q) => q.job?.art === "holzfaeller"); if (f) orte.push([f.x, f.y]); }
  wahr(W.baeume.size > vorher, "Setzlinge gepflanzt: " + vorher + " → " + W.baeume.size);
  const xs = orte.map((o) => o[0]), ys = orte.map((o) => o[1]);
  wahr(Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) > 1.5, "der Holzfäller läuft herum");
});

test("Schmelze mit 2 Arbeitern: einer holt nur Kupfer (und nimmt den Barren), der andere nur Zinn", () => {
  const { z, W } = start();
  z.siedler = 6; z.lager.kupfererz = 40; z.lager.zinnerz = 40;
  z.bebaut.espenwald[1] = { typ: "schmelze", stufe: 1, bau: null, arbeiter: 2 };
  const traegt = new Map();
  for (let i = 0; i < 1200; i++) {
    lauf(z, W, 0.1);
    for (const f of W.figuren.filter((q) => q.job?.art === "schmelze")) {
      if (!traegt.has(f.id)) traegt.set(f.id, new Set());
      if (f.traegt) traegt.get(f.id).add(f.traegt);
    }
  }
  const listen = [...traegt.values()].map((s) => [...s].sort().join("+")).sort();
  gleich(listen.length, 2, "zwei Schmelzer");
  gleich(listen, ["bronze+kupfererz", "zinnerz"], "Aufteilung");
});

test("Schmelze: Zinn holen → in den Ofen, Kupfer holen → in den Ofen, Bronzebarren heraus und ablegen (kein Hauen)", () => {
  const { z, W } = start();
  z.siedler = 4; z.lager.kupfererz = 30; z.lager.zinnerz = 30;
  z.bebaut.espenwald[1] = { typ: "schmelze", stufe: 1, bau: null, arbeiter: 1 };
  const folge = [], posen = new Set();
  for (let i = 0; i < 900; i++) {
    lauf(z, W, 0.1);
    const f = W.figuren.find((q) => q.job?.art === "schmelze");
    if (!f) continue;
    posen.add(f.pose);
    if (f.traegt && folge[folge.length - 1] !== f.traegt) folge.push(f.traegt);
  }
  const text = folge.join(" → ");
  wahr(text.includes("zinnerz → kupfererz → bronze"), "Reihenfolge: " + text);
  wahr(posen.has("knien") && posen.has("werfen"), "bückt sich und wirft: " + [...posen]);
  wahr(!posen.has("arbeiten") && !posen.has("hacken"), "haut nicht: " + [...posen]);
});

test("Schmelze Stufe 2 mit 3 Arbeitern: zwei machen Bronze (Kupfer/Zinn geteilt), einer Eisen", () => {
  const { z, W } = start();
  z.siedler = 8; z.lager.kupfererz = 40; z.lager.zinnerz = 40; z.lager.eisenerz = 40;
  z.bebaut.espenwald[1] = { typ: "schmelze", stufe: 2, bau: null, arbeiter: 3 };
  const traegt = new Map();
  for (let i = 0; i < 1500; i++) {
    lauf(z, W, 0.1);
    for (const f of W.figuren.filter((q) => q.job?.art === "schmelze")) {
      if (!traegt.has(f.id)) traegt.set(f.id, new Set());
      if (f.traegt) traegt.get(f.id).add(f.traegt);
    }
  }
  gleich([...traegt.values()].map((s) => [...s].sort().join("+")).sort(), ["bronze+kupfererz", "eisen+eisenerz", "zinnerz"], "Aufteilung");
  wahr((z.lager.bronze || 0) >= 5 && (z.lager.eisen || 0) >= 2, "beide Öfen liefern: " + z.lager.bronze + " Bronze, " + z.lager.eisen + " Eisen");
});

test("Fischer: jeder hat seinen eigenen Fangplatz, rudert im Boot hinaus, fängt, steigt erst am Ufer aus", () => {
  const Kp = lies("../src/daten/kampagne.json"), m4 = alleMissionen(Kp).find((x) => x.id === "m4_frostpass");
  const def = missionsKarte(Kp, m4.id, lies("../src/daten/karten/" + m4.karte + ".json"));
  const K4 = erzeugeKarte(def, T), z = neueWirtschaft(K4, def, D);
  z.siedler = 8; z.lager.nahrung = 500; z.besitz.eisfjord = "spieler";
  z.bebaut.eisfjord[0] = { typ: "fischer", stufe: 1, bau: null, arbeiter: 2, bezahlt: {}, lage: 0 };
  const W = neueBewohner(K4, T, K4.saat);
  const posen = new Set(), plaetze = new Map();
  let ohneBoot = 0, minAbstand = Infinity;
  for (let i = 0; i < 1500; i++) {
    takt(K4, z, D, 0.1); bewohnerTakt(W, K4, z, D, 0.1);
    const fs = W.figuren.filter((q) => q.job?.art === "fischer");
    for (const f of fs) {
      posen.add(f.pose + (f.boot ? "+boot" : ""));
      if (f.pose === "angeln" && f.boot) plaetze.set(f.id, Math.floor(f.x) + "," + Math.floor(f.y));
      if (BODEN[K4.boden[Math.floor(f.y) * K4.breite + Math.floor(f.x)]] === "wasser" && !f.boot) ohneBoot++;
    }
    if (fs.length === 2 && fs.every((f) => f.pose === "angeln")) minAbstand = Math.min(minAbstand, Math.hypot(fs[0].x - fs[1].x, fs[0].y - fs[1].y));
  }
  wahr(posen.has("gehen+boot") && posen.has("angeln+boot") && posen.has("fang+boot"), "rudern, angeln, fangen im Boot: " + [...posen]);
  gleich(new Set(plaetze.values()).size, 2, "zwei verschiedene Fangplätze");
  wahr(minAbstand >= 2.5, "beim Angeln mind. 2,5 Felder auseinander: " + minAbstand);
  gleich(ohneBoot, 0, "nie ohne Boot auf dem Wasser");
});

test("Schmiede: der Schmied hämmert nur, solange ein Ausrüstungs-Auftrag läuft – sonst steht er ruhig da", () => {
  const { z, W } = start();
  z.siedler = 4;
  z.bebaut.espenwald[1] = { typ: "schmiede", stufe: 1, bau: null, arbeiter: 1 };
  const beobachte = (sek) => {
    const posen = new Set(), werkzeuge = new Set();
    for (let i = 0; i < sek * 10; i++) {
      lauf(z, W, 0.1);
      const f = W.figuren.find((q) => q.job?.art === "schmiede");
      if (f && f.zustand === "tut") { posen.add(f.pose); werkzeuge.add(f.werkzeug); }
    }
    return { posen, werkzeuge };
  };
  const ohne = beobachte(40);
  wahr(ohne.posen.size > 0, "Schmied ist an der Schmiede");
  wahr(!ohne.posen.has("arbeiten"), "ohne Auftrag kein Hämmern: " + [...ohne.posen]);
  wahr(!ohne.werkzeuge.has("hammer"), "ohne Auftrag kein Hammer in der Hand");
  z.bebaut.espenwald[1].schmieden = { stufe: 1, typ: "krieger", rest: 9999, dauer: 9999 };   // ohne Armee läuft er im Test nicht ab
  const mit = beobachte(20);
  wahr(mit.posen.has("arbeiten") && mit.werkzeuge.has("hammer"), "mit Auftrag hämmert er: " + [...mit.posen]);
  z.bebaut.espenwald[1].schmieden = null;
  beobachte(6);   // aktuelle Hammerrunde zu Ende
  const danach = beobachte(20);
  wahr(!danach.posen.has("arbeiten"), "Auftrag fertig → hört auf: " + [...danach.posen]);
});

test("Getreidefarm: säen → düngen → wachsen → reif → mähen; gemäht wird NUR, wo reifes Korn steht", () => {
  const { z, W } = start();
  z.siedler = 6; z.lager.nahrung = 200;
  z.bebaut.espenwald[1] = { typ: "getreidefarm", stufe: 1, bau: null, arbeiter: 2 };
  wahr(feldKacheln(K, "espenwald", 1).length >= 4, "Feldkacheln: " + feldKacheln(K, "espenwald", 1).length);
  const posen = new Set(), falsch = [], verlauf = new Map();
  let vorher = new Map();
  for (let i = 0; i < 1500; i++) {   // 150 s
    lauf(z, W, 0.1);
    const fd = W.felder.get("espenwald/1");
    if (!fd) continue;
    for (const f of W.figuren.filter((q) => q.job?.art === "getreidefarm" && q.zustand === "tut")) {
      posen.add(f.pose);
      if (f.pose === "maehen" && !vorher.get(f.id)) {   // Beginn des Mähens: die Kachel unter ihm muss reif sein
        const k = fd.kacheln.find((q) => q.x === Math.floor(f.x) && q.y === Math.floor(f.y));
        if (!k || k.phase !== "reif") falsch.push(k ? k.phase : "keine Feldkachel");
      }
    }
    vorher = new Map(W.figuren.map((f) => [f.id, f.pose === "maehen" && f.zustand === "tut"]));
    for (const k of fd.kacheln) { const l = verlauf.get(k.x + "," + k.y) || []; if (l[l.length - 1] !== k.phase) l.push(k.phase); verlauf.set(k.x + "," + k.y, l); }
  }
  wahr(posen.has("saeen") && posen.has("duengen") && posen.has("maehen"), "säen, düngen, mähen: " + [...posen]);
  gleich(falsch, [], "gemäht, wo nichts reif war");
  // mindestens eine Kachel hat den ganzen Kreislauf durchlaufen
  const kreis = [...verlauf.values()].some((l) => l.join(">").includes("leer>gesaet>geduengt>waechst>reif"));
  wahr(kreis, "voller Kreislauf: " + [...verlauf.values()].map((l) => l.join(">")).slice(0, 3).join(" | "));
});

test("Getreidefelder: Phasen bleiben beim Speichern/Laden erhalten; mit 1 Arbeiter nur jede zweite Kachel", () => {
  const { z, W } = start();
  z.siedler = 6; z.lager.nahrung = 200;
  z.bebaut.espenwald[1] = { typ: "getreidefarm", stufe: 1, bau: null, arbeiter: 1 };
  lauf(z, W, 20);
  const fd = W.felder.get("espenwald/1");
  wahr(fd.kacheln.some((k) => !k.aktiv) && fd.kacheln.some((k) => k.aktiv), "1 Arbeiter: teils aktiv");
  const s = JSON.parse(JSON.stringify(bewohnerSichern(W)));
  const W2 = neueBewohner(K, T, 7); bewohnerLaden(W2, K, s);
  gleich(W2.felder.get("espenwald/1").kacheln.map((k) => k.phase), fd.kacheln.map((k) => k.phase), "Phasen gleich");
  lauf(z, W2, 1);   // nach dem Abgleich wieder richtig aktiv
  gleich(W2.felder.get("espenwald/1").kacheln.map((k) => k.aktiv), fd.kacheln.map((k) => k.aktiv), "aktiv gleich");
});
