// Zugänge: Jeder Bauplatz (auch die Lager der Wächter) ist vom Land aus begehbar erreichbar – Armeen müssen
// nicht durch Fels laufen (seit 0.7.27 schlägt der Kartenbau fehlende Zugänge frei)
import { readFileSync } from "node:fs";
import { test, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { findePfadGitter } from "../src/logik/wege.js";
import { alleMissionen, missionsKarte } from "../src/logik/mission.js";
import { BODEN } from "../src/logik/gebietskarte.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json"), K = lies("../src/daten/kampagne.json");

console.log("Zugänge zu Bauplätzen und Lagern");

for (const m of alleMissionen(K)) {
  test(m.id + ": jeder Bauplatz ist vom Startgebiet aus begehbar erreichbar (ohne über andere Bauplätze zu laufen)", () => {
    const def = missionsKarte(K, m.id, lies("../src/daten/karten/" + m.karte + ".json"));
    const karte = erzeugeKarte(def, T), B = karte.breite;
    const plaetze = new Set(karte.gebiete.flatMap((g) => g.bauplaetze.map((p) => p.y * B + p.x)));
    const ok = (x, y) => karte.gebietVon[y * B + x] >= 0 && !!T.boeden[BODEN[karte.boden[y * B + x]]]?.begehbar && !plaetze.has(y * B + x);
    // Start: freie Kachel neben dem ersten Bauplatz des Startgebiets
    const start = karte.gebiete.find((g) => g.besitz === "spieler") || karte.gebiete[0], s0 = start.bauplaetze[0];
    const nachbarn = (p) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => ok(p.x + dx, p.y + dy)).map(([dx, dy]) => ({ x: p.x + dx + 0.5, y: p.y + dy + 0.5 }));
    const von = nachbarn(s0)[0];
    wahr(von, "Startplatz hat keine freie Nachbarkachel");
    const fehlt = [];
    // erreichbar = mindestens eine Seite des Bauplatzes ist vom Start aus begehbar zu erreichen
    for (const g of karte.gebiete) for (const p of g.bauplaetze) {
      if (!nachbarn(p).some((n) => findePfadGitter(B, karte.hoehe, ok, von, n, 60000))) fehlt.push(g.id + "/" + (p.nr + 1));
    }
    wahr(!fehlt.length, "nicht begehbar erreichbar: " + fehlt.join(", "));
  });
}

// Wächter der Lager: vom Jarl aus über begehbare Kacheln erreichbar – mit den echten Gebäuden (Lager, Langhaus) als Hindernis
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, lebend, begehbar } from "../src/logik/armee.js";
import { kiAnlegen } from "../src/logik/ki.js";
const D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json");
for (const m of alleMissionen(K)) {
  test(m.id + ": jeder Wächter ist für deine Armee begehbar erreichbar (Lagergebäude als Hindernis)", () => {
    const def = missionsKarte(K, m.id, lies("../src/daten/karten/" + m.karte + ".json"));
    const karte = erzeugeKarte(def, T), z = neueWirtschaft(karte, def, D);
    armeeAnlegen(karte, z, E, T); kiAnlegen(karte, z, D, E, T, def);
    const ok = begehbar(karte, T, z), jarl = lebend(z).find((u) => u.typ === "jarl");
    const fehlt = [];
    for (const u of lebend(z).filter((v) => v.wache)) {
      const B = karte.breite, fx = Math.floor(u.x), fy = Math.floor(u.y);
      let ziel = null;
      for (let r = 0; r <= 2 && !ziel; r++) for (let y = fy - r; y <= fy + r && !ziel; y++) for (let x = fx - r; x <= fx + r && !ziel; x++) if (ok(x, y)) ziel = { x: x + 0.5, y: y + 0.5 };
      if (!ziel || !findePfadGitter(B, karte.hoehe, ok, jarl, ziel, 60000)) fehlt.push(karte.gebiete[karte.gebietVon[fy * B + fx]]?.id + ":" + u.typ);
    }
    wahr(!fehlt.length, "nicht erreichbar: " + fehlt.join(", "));
  });
}
