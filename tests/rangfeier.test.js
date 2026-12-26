// Rang-Feier „Der Schild wird geschmiedet“ und Baum am Handy „Rang für Rang“ (gewählt von Sebastian am 26.12.2026)
import { readFileSync } from "fs";
import { test, gleich, wahr } from "./pruef.js";
import { FELDER, RAENGE, HANDY_ORT } from "../src/logik/aufstiegdaten.js";
import { feld } from "../src/logik/aufstieg.js";
import { handyLage, trennbar, SPALTEN } from "../src/logik/aufstieglage.js";
import * as RF from "../src/logik/rangfeier.js";
const lies = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
console.log("Rang-Feier und Baum am Handy (tests/rangfeier.test.js):");

// Prüft eine Lage: jedes Feld hat einen Platz im Raster, nichts überdeckt sich, Vorgänger stehen darüber
function lagePruefen(rang, felder, orte) {
  const L = handyLage(rang, felder, orte), l = felder.filter((f) => f.rang === rang), belegt = new Map();
  gleich(Object.keys(L.orte).sort(), l.map((f) => f.id).sort(), "Rang " + rang);
  const lege = (id, sp, ze, breit) => { for (let s = sp; s < sp + breit; s++) { const k = s + "/" + ze; wahr(s >= 1 && s <= SPALTEN && ze >= 1 && ze <= L.zeilen, id + " außerhalb: " + k); wahr(!belegt.has(k), id + " überdeckt " + belegt.get(k)); belegt.set(k, id); } };
  for (const f of l) lege(f.id, ...L.orte[f.id], 2);
  if (L.tor) lege("Tor", L.tor.sp, L.tor.ze, L.tor.breit);
  gleich(!!L.tor, l.some((f) => f.aufstieg));
  for (const f of l) for (const v of f.braucht) if (L.orte[v]) wahr(L.orte[v][1] < L.orte[f.id][1], v + " steht nicht über " + f.id);
  return L;
}
const NEU = [...FELDER, ...[["k1", [], 0], ["k2", ["k1"], 0], ["k3", ["k1", "fernhandel"], 0], ["k4", ["k1"], 0], ["k5", ["k1"], 0], ["k6", ["k5", "k2"], 6], ["k7", [], 0]].map(([id, braucht, auf]) => ({ id, rang: 5, braucht, aufstieg: auf || undefined }))];

test("Baum am Handy: alle Felder haben einen festen Platz, nichts überdeckt sich, höchstens vier Zeilen", () => {
  gleich(Object.keys(HANDY_ORT).sort(), FELDER.map((f) => f.id).sort());
  for (const r of RAENGE) { const L = lagePruefen(r.id, FELDER, HANDY_ORT); gleich(L.zeilen, 4); for (const f of FELDER) if (f.rang === r.id) gleich(L.orte[f.id], HANDY_ORT[f.id], f.id); }
  gleich([1, 2, 3, 4].map((r) => handyLage(r).tor?.zu ?? null), [2, 3, 4, null]);
});
test("Baum am Handy: ohne Einträge und für künftige Ränge findet jedes Feld von selbst einen Platz", () => {
  for (const r of RAENGE) lagePruefen(r.id, FELDER, {});
  gleich(lagePruefen(5, NEU, HANDY_ORT).tor.zu, 6);
  // falscher oder doppelter Eintrag: das Feld wandert, statt ein anderes zu verdecken
  const L = lagePruefen(2, FELDER, { ...HANDY_ORT, turm: [1, 1], handel: [6, 2] }); gleich(L.orte.bergbau, [1, 1]); wahr(L.orte.turm[1] > L.orte.bogen[1]);
  // ein Rang mit sehr vielen Feldern bekommt mehr Zeilen
  wahr(lagePruefen(9, Array.from({ length: 16 }, (_, i) => ({ id: "x" + i, rang: 9, braucht: i ? ["x" + ((i - 1) >> 1)] : [] })), {}).zeilen >= 5);
});
test("Lange Namen trennen nur an der Fuge, kurze bleiben ganz", () => {
  gleich(["Bogenschützen", "Bronzewaffen", "Hoher Wachturm", "Eisenwaffen", "Mercenaries"].map((n) => trennbar(n, "-")), ["Bogen-schützen", "Bronze-waffen", "Hoher Wachturm", "Eisenwaffen", "Mercenaries"]);
  gleich(trennbar("Bogenschützen").replace("\u00ad", ""), "Bogenschützen");
});

const hell = (c) => [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0);
test("Feier: Farben für jeden Rang, auch ohne eigene Angaben und über den letzten Rang hinaus", () => {
  const alle = [...RAENGE, { id: 5, name: "Neu", farben: ["#c9a227", "#5a4410"] }];
  for (let r = 1; r <= 12; r++) {
    const F = RF.feierFarben(r, alle); for (const c of [F.hell, F.mittel, F.dunkel, F.tuch, ...F.funken]) wahr(/^#[0-9a-f]{6}$/i.test(c), r + ": " + c);
    wahr(hell(F.hell) > hell(F.mittel) && hell(F.mittel) > hell(F.dunkel), "Rang " + r + ": hell > mittel > dunkel"); wahr(F.funken.length >= 3);
  }
  gleich(RF.feierFarben(3).hell, RAENGE[2].feier.hell); gleich(RF.feierFarben(5, alle).mittel, "#c9a227");
  gleich([1, 2, 3, 4, 5, 6, 10, 40].map(RF.nieten), [4, 8, 12, 16, 20, 24, 40, 40]);
});
test("Feier: Schild, Name und neue Felder passen auf jeden Bildschirm und überdecken sich nicht", () => {
  for (const [w, h] of [[390, 844], [390, 664], [360, 640], [320, 568], [844, 390], [667, 375], [568, 320], [834, 1194], [1194, 834], [1440, 860], [2560, 1300]]) for (const rand of [{}, { oben: 47, unten: 34 }, { links: 47, rechts: 47, unten: 21 }]) for (const n of [0, 1, 4, 6, 7, 9, 14]) {
    if (rand.links && w < h || rand.oben && h < 500) continue;
    const L = RF.feierLage(w, h, n, rand), o = rand.oben || 0, li = rand.links || 0, was = [w, h, n, JSON.stringify(rand)].join(" "), S = L.schild, kasten = L.karten.map((k) => [k.x - L.kb / 2, k.y - L.kh / 2, k.x + L.kb / 2, k.y + L.kh / 2]);
    gleich(L.karten.length, n); wahr(S.r > 30 && S.x - S.r >= li && S.y - S.r >= o && L.name.y <= h - (rand.unten || 0), was + ": Schild und Name im Bild");
    for (const [a, b, c, d] of kasten) wahr(a >= li - 0.5 && c <= w - (rand.rechts || 0) + 0.5 && b >= o - 0.5 && d <= h - (rand.unten || 0) + 0.5, was + ": Karte im Bild " + [a, b, c, d].map(Math.round));
    kasten.forEach((a, i) => { for (const b of kasten.slice(i + 1)) wahr(a[2] <= b[0] + 0.01 || b[2] <= a[0] + 0.01 || a[3] <= b[1] + 0.01 || b[3] <= a[1] + 0.01, was + ": Karten überdecken sich"); if (L.quer) wahr(a[0] >= S.x + S.r, was + ": Karte rechts vom Schild"); else wahr(a[1] >= L.hinweis.y && L.hinweis.y - L.hinweis.gr > L.name.y, was + ": Reihenfolge"); });
    if (n && n <= 7 && w >= 360 && h >= 360) wahr(L.kb >= 60 && L.kh >= 60, was + ": Karten lesbar groß, " + Math.round(L.kb) + "×" + Math.round(L.kh));
  }
});
test("Feier: Teilchen begrenzt, alles endet mit der Feier, jeder Lauf gleich", () => {
  for (const [w, h] of [[390, 844], [844, 390], [1194, 834], [1440, 860]]) for (let r = 2; r <= 7; r++) {
    const T = RF.feierTeilchen(r, w, h, RF.feierLage(w, h, 7)); let hoechst = 0; for (let t = 0; t <= RF.DAUER; t += 0.02) hoechst = Math.max(hoechst, RF.sichtbar(T, t));
    wahr(hoechst > 60 && hoechst <= RF.TEILCHEN_MAX, w + "×" + h + " Rang " + r + ": " + hoechst); gleich(RF.feierTeilchen(r, w, h, RF.feierLage(w, h, 7)), T);
    for (const p of T) wahr([p.x, p.y, p.vx, p.vy, ...RF.ortVon(p, p.leben)].every(Number.isFinite) && /^#/.test(p.farbe));
  }
  wahr(RF.RAKETEN.length >= 4 && RF.RAKETEN.every(([t, x, y]) => t - RF.STEIGEN > 0 && t + 1.2 < RF.DAUER + 0.4 && x > 0 && x < 1 && y > 0 && y < 0.5), "Raketen immer dabei, neben dem Schild");
});
test("Feier: Klänge gibt es alle schon, drei Ambossschläge (der dritte tiefer), Raketen leise, ruhige Fassung ohne Schläge", () => {
  const stimmen = lies("src/darstellung/tonstimmen.js").match(/export const STIMMEN = \[([\s\S]*?)\]/)[1], K = RF.feierKlaenge(), A = K.filter((k) => k.stimme === "amboss");
  for (const k of K) wahr(stimmen.includes(`"${k.stimme}"`) && k.t >= 0 && k.t < RF.DAUER && k.laut > 0 && k.laut <= 1, k.stimme);
  gleich(A.map((k) => k.t), RF.SCHLAG); wahr(A[2].hoehe < 0.8 * A[1].hoehe && A[2].laut >= A[0].laut); wahr(K.filter((k) => k.pan != null).every((k) => k.laut <= 0.3) && K.filter((k) => k.stimme === "treffer").length === RF.RAKETEN.length);
  gleich(K.map((k) => k.t), K.map((k) => k.t).sort((a, b) => a - b)); gleich(RF.feierKlaenge(true).map((k) => k.stimme), ["ziel"]);
});
test("Einbau: Feier nur nach dem Freischalten, Tempo danach wie vorher, Ton-Schalter und „Bewegung reduzieren“ beachtet", () => {
  const h = lies("src/darstellung/heerfahrt.js"), f = lies("src/darstellung/rangfeier.js"), a = lies("src/darstellung/aufstieg.js");
  gleich(h.match(/zeigeRangfeier\(/g).length, 1, "genau eine Stelle"); wahr(/onFrei: \(id, neuerRang\) => \{ if \(neuerRang\) \{ feier = neuerRang;/.test(h) && /if \(feier\) zeigeRangfeier\(\{ rang: feier, bild: aufstiegBild, onEnde: weiter \}\); else weiter\(\);/.test(h));
  wahr(/onFrei\?\.\(id, r\.neuerRang\);\r?\n\s+if \(r\.neuerRang\) return zu\(\);/.test(a), "Baum schließt sich beim neuen Rang");
  wahr(/prefers-reduced-motion: reduce/.test(f) && /import \{ spiele \} from "\.\/ton\.js"/.test(f) && !/AudioContext/.test(f)); wahr(/if \(fertig\) return; fertig = true;[^\n]*cancelAnimationFrame\(lauf\)/.test(f) && /if \(t >= DAUER\) return ende\(\)/.test(f), "Schleife endet sicher");
});
test("Baum am Handy: gleiche Kacheln wie bisher (data-feld), Tablet und PC behalten ihre Ansicht", () => {
  const a = lies("src/darstellung/aufstieg.js"), m = lies("src/darstellung/aufstieghandy.js"), grenze = m.match(/export const HANDY = "([^"]+)"/)[1];
  gleich(grenze, "(max-width:599px), (max-height:500px) and (max-width:1020px)"); wahr(m.includes('"data-feld": f.id') && a.includes("handy.leer()") && /filter\(Boolean\)\);/.test(a), "keine doppelten Kacheln, kein „null“ in der Fußleiste");
  for (const f of FELDER) for (const v of f.braucht) wahr(feld(v).rang <= f.rang, "Hinweis „nach …“ zeigt nie auf einen späteren Rang");
});
