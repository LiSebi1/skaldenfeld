// Frostherz (Fjordbestie) – neue Zeichnung (src/darstellung/frostbestie.js): eine Zeichnung für Karte und Film, Größe, alle Haltungen laufen durch, Canvas-Zustand bleibt sauber.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
const B = await import("../src/darstellung/frostbestie.js"), EG = await import("../src/darstellung/einheitengrafik.js"), F = await import("../src/darstellung/frostherz.js"), FS = await import("../src/logik/filmszene.js");
const lies = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
console.log("Frostherz-Zeichnung (tests/frostbestie.test.js):");

// Zeichenfläche, die nur mitzählt: save/restore ausgeglichen, keine ungültigen Zahlen
function flaeche() {
  const z = { tiefe: 0, fuell: 0, min: 0, schlecht: 0 };
  const c = new Proxy({ globalAlpha: 1 }, { set: (o, k, v) => { if (typeof v === "string" && /NaN|undefined/.test(v)) z.schlecht++; if (typeof v === "number" && !Number.isFinite(v)) z.schlecht++; o[k] = v; return true; },
    get: (o, k) => k in o ? o[k] : (...a) => { if (a.some((v) => typeof v === "number" && !Number.isFinite(v))) z.schlecht++; if (k === "save") z.tiefe++; if (k === "restore") { z.tiefe--; z.min = Math.min(z.min, z.tiefe); } if (k === "fill") z.fuell++; if (/Gradient/.test(k)) return { addColorStop() {} }; } });
  return { c, z };
}
function mitPath2D(fn) { const alt = globalThis.Path2D; globalThis.Path2D = class { constructor(d) { if (/NaN|undefined/.test(d)) throw new Error("Pfad ungültig: " + d); } }; try { fn(); } finally { if (alt) globalThis.Path2D = alt; else delete globalThis.Path2D; } }

test("alle Haltungen (stehen, gehen, angriff, tot, zerbrechen) zeichnen sauber: keine ungültigen Werte, save/restore ausgeglichen", () => mitPath2D(() => {
  const faelle = [{}, { pose: "gehen", t: 333, blick: "links" }, { pose: "angriff" }, ...[0, 0.3, 0.45, 0.5, 0.56, 0.8, 1].map((schlag) => ({ pose: "angriff", schlag })), { pose: "tot" }, { getroffen: 1, ring: true }, { puls: 1, glut: 1, risse: 1, blitz: 1, seed: 7, t: 99 }];
  for (const o of faelle) { const { c, z } = flaeche(); B.zeichneFrostbestie(c, 10, 20, 32, o); gleich([z.tiefe, z.min, z.schlecht], [0, 0, 0], JSON.stringify(o)); wahr(z.fuell > 5, "nichts gezeichnet: " + JSON.stringify(o)); }
  for (const f of [(c) => EG.zeichneEinheit(c, 0, 0, { typ: "fjordbestie", pose: "stehen", t: 5 }), (c) => F.zeichneFrostherz(c, 0, 0, 42, { puls: 0.4, risse: 0.5 })]) { const { c, z } = flaeche(); f(c); gleich([z.tiefe, z.schlecht], [0, 0]); wahr(z.fuell > 30, "Karte und Film benutzen die neue Zeichnung"); }
}));

test("Größe: gut doppelt so hoch wie ein Krieger, aber deutlich kleiner als der Eisriese; Film bleibt bei 42", () => {
  const h = EG.einheitHoehe("fjordbestie"), k = EG.einheitHoehe("krieger");
  gleich(h, B.BESTIE_HOEHE); wahr(h >= 2 * k && h <= 2.5 * k && h < 0.6 * EG.einheitHoehe("eisriese"), "Höhe " + h); gleich(B.BESTIE_FILM_H * 3, 42);
});

test("Karte: Antippen, Verdecken und Hieb im Takt sind angebunden; alte Zeichnung ist weg", () => {
  const gk = lies("../src/darstellung/gebietskarte.js"), eg = lies("../src/darstellung/einheitengrafik.js");
  wahr(!/function fjordbestie\(/.test(eg), "alte Zeichnung noch da");
  wahr(/bestie && u\.pose === "angriff"/.test(gk) && /einheitHoehe\(r\.o\.typ\)/.test(gk) && /BESTIE_FILM_H \* grp/.test(gk), "Karte nicht angebunden");
  wahr(!/\.filter\s*=|shadowBlur/.test(lies("../src/darstellung/frostbestie.js").replace(/\/\/.*$/gm, "")), "kein filter/shadowBlur (WebKit)");
});

test("Bosse bleiben im Kampf erkennbar: das Aufblitzen bei Treffern ist nur schwach (Frostherz und Eisriese)", () => {
  const f = +lies("../src/darstellung/frostbestie.js").match(/([\d.]+) \* FL/)[1], r = +lies("../src/darstellung/eisriese.js").match(/const BLITZ = ([\d.]+)/)[1];
  wahr(f > 0.1 && f <= 0.3 && r > 0.1 && r <= 0.3, "Stärke " + f + " / " + r);
});

test("Eisriese „Nachteis“: Bruchbild der Filmszene ist groß genug für Hörner und Schulterzacken", () => {
  const { RIESE_BB } = FS; wahr(RIESE_BB.y0 <= -1.38 && RIESE_BB.x0 <= -0.82 && RIESE_BB.x1 >= 0.82, JSON.stringify(RIESE_BB));
});
