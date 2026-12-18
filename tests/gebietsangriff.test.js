import { readFileSync } from "node:fs";
import { test, wahr } from "./pruef.js";
import { erzeugeKarte, gebietNachId, BODEN } from "../src/logik/gebietskarte.js";
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, befehl, spielerEinheiten, einheitErzeugen } from "../src/logik/armee.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const K = erzeugeKarte(M, T);
const ok = (x, y) => { const i = Math.floor(y) * K.breite + Math.floor(x); return K.gebietVon[i] >= 0 && T.boeden[BODEN[K.boden[i]]].begehbar; };
const gv = (u) => K.gebiete[K.gebietVon[Math.floor(u.y) * K.breite + Math.floor(u.x)]]?.id;
const mitte = (gid) => { const g = gebietNachId(K, gid); return { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 }; };
function kacheln(gid) {
  const g = gebietNachId(K, gid), r = [];
  for (let y = 0; y < K.hoehe; y++) for (let x = 0; x < K.breite; x++) if (K.gebietVon[y * K.breite + x] === g.index && ok(x + 0.5, y + 0.5)) r.push({ x: x + 0.5, y: y + 0.5 });
  return r;
}
function neu() {
  const z = neueWirtschaft(K, M, D); armeeAnlegen(K, z, E, T);
  const j = z.armee.einheiten.find((u) => u.typ === "jarl");
  for (let i = 0; i < 9; i++) einheitErzeugen(z, E, "krieger", { x: j.x, y: j.y });
  for (const u of z.armee.einheiten) if (u.seite === "gegner") u.lp = 0;   // keine Lagerbesatzungen
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.lp > 0);
  return z;
}
const nah = (k, p) => k.reduce((b, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? q : b));

console.log("Befehl „gehen“ ins eigene Gebiet mit Gegnern (Überfall):");

test("gehen ins eigene Gebiet: Truppen greifen die Überfall-Gegner dort an, sobald sie im Zielgebiet stehen (nicht erst am Zielpunkt)", () => {
  const z = neu(); z.besitz.weidegrund = "spieler";
  const ka = kacheln("weidegrund"), ziel = mitte("weidegrund"), j = z.armee.einheiten.find((u) => u.typ === "jarl");
  const eingang = nah(ka, j);   // Rand zur Armee hin
  const feind = einheitErzeugen(z, E, "frostkriecher", { x: eingang.x, y: eingang.y }, { clan: "wild", rolle: "ueberfall" });
  feind.lp = 5000;   // bleibt lange stehen
  befehl(z.armee ? K : K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gehen", x: ziel.x, y: ziel.y });
  let treffer = null, ankunft = null;
  for (let t = 0; t < 60 && treffer == null; t += 0.1) {
    for (const e of armeeTakt(K, z, D, E, T, 0.1)) if (e.art === "treffer" && e.zielId === feind.id && spielerEinheiten(z).some((u) => u.id === e.vonId)) treffer = t;
    if (ankunft == null && spielerEinheiten(z).some((u) => Math.hypot(u.x - ziel.x, u.y - ziel.y) < 1)) ankunft = t;
  }
  wahr(treffer != null, "die Armee greift den Gegner an");
  wahr(ankunft == null || treffer < ankunft, "erster Treffer (" + treffer + " s) vor der Ankunft am Zielpunkt (" + ankunft + " s)");
});

test("gehen durch ein fremdes Gebiet mit Gegnern: unterwegs kein Angriff, Ziel wird erreicht", () => {
  const z = neu();
  const ka = kacheln("weidegrund"), j = z.armee.einheiten.find((u) => u.typ === "jarl");
  const feind = einheitErzeugen(z, E, "frostkriecher", { x: mitte("weidegrund").x, y: mitte("weidegrund").y }, { clan: "wild", rolle: "wache", heim: "weidegrund", wache: mitte("weidegrund") });
  feind.lp = 5000;
  const ziel = nah(kacheln("rabenfels"), mitte("rabenfels"));
  befehl(K, z, E, T, spielerEinheiten(z).map((u) => u.id), { art: "gehen", x: ziel.x, y: ziel.y });
  let draussen = 0, erreicht = false;
  for (let t = 0; t < 90 && !erreicht; t += 0.1) {
    for (const e of armeeTakt(K, z, D, E, T, 0.1)) if (e.art === "treffer" && e.zielId === feind.id && spielerEinheiten(z).some((u) => u.id === e.vonId) && !spielerEinheiten(z).some((u) => gv(u) === "rabenfels")) draussen++;
    erreicht = spielerEinheiten(z).some((u) => gv(u) === "rabenfels");
  }
  wahr(ka.length > 0 && erreicht, "Armee kommt im Zielgebiet an");
  wahr(draussen === 0, "unterwegs kein Treffer auf den Gegner (" + draussen + ")");
});
