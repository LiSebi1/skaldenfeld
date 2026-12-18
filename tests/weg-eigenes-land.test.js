import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { missionAufsetzen, erzeugeBot } from "../src/logik/bot.js";
import * as A from "../src/logik/armee.js";

// Meldung 18.12.2026 (M8 „Kohle und Stahl“, Zuschau-Bot): „Wieso greifen meine Krieger über ein fremdes Gebiet an, um
// zurückzuerobern? Er soll den direkten Weg über meinen eigenen machen. Weiters wird auch nicht abgefragt, wenn ich über
// fremdes Gebiet gehe, ob ich das will.“
// Ursachen: (1) Wer einen Gebietsbefehl hatte, jagte jeden Gegner in Sichtweite – auch im Nachbarland – auf dem kürzesten Weg
// quer durch fremdes Land (und die Verteidiger des Zielgebiets ebenfalls), (2) der Bot nahm bei „kein Weg über eigenes Land“
// irgendeinen Weg ohne zu sagen, welchen, (3) der Knopf „Armee hinschicken“ im Info-Fenster ließ die Rückfrage aus.
const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json"), K = lies("../src/daten/kampagne.json");
const ladeKarte = (n) => lies("../src/daten/karten/" + n + ".json");

console.log("Weg über eigenes Land (Spieler und Bot):");

// M8: Nebelwald, Hafenmarkt, Grauklippe gehören dir; dazwischen liegt die Kupferkuppe (Rabenclan) – Hafenmarkt → Grauklippe
// ist über Nebelwald (eigen) länger als quer durch die Kupferkuppe
function lage(vorbereiten) {
  const m = missionAufsetzen({ T, D, E, K }, "m8_stahl", ladeKarte);
  const { karte, z } = m, B = karte.breite;
  const gv = (p) => karte.gebiete[karte.gebietVon[Math.floor(p.y) * B + Math.floor(p.x)]]?.id;
  // begehbares Feld im Gebiet, am nächsten zur Mitte (die Mitte selbst kann Fels sein)
  const ok = A.begehbar(karte, T, z);
  const mitte = (gid) => { const g = karte.gebiete[karte.index.get(gid)], k = karte.index.get(gid); let best = { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 }, bd = Infinity;
    for (let y = 0; y < karte.hoehe; y++) for (let x = 0; x < B; x++) if (karte.gebietVon[y * B + x] === k && ok(x, y)) { const d = Math.hypot(x - g.mitte.x, y - g.mitte.y); if (d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5 }; } }
    return best; };
  const tt = A.spielerEinheiten(z);
  tt.forEach((u, i) => { const p = mitte("hafenmarkt"); u.x = p.x + i * 0.4; u.y = p.y; });
  for (let i = 0; i < 4; i++) { const p = mitte("hafenmarkt"); A.einheitErzeugen(z, E, "krieger", { x: p.x + 1 + i * 0.4, y: p.y + 1 }); }
  if (vorbereiten) vorbereiten({ ...m, gv, mitte });
  return { ...m, gv, mitte };
}
const ids = (z) => A.spielerEinheiten(z).map((u) => u.id);
// laufen lassen und festhalten, in welchen Gebieten sich deine Truppen aufhielten
function laufe(L, sek) {
  const { karte, z, gv } = L, besucht = new Set();
  for (let t = 0; t < sek; t += 0.1) { A.armeeTakt(karte, z, D, E, T, 0.1); for (const u of A.spielerEinheiten(z)) if (u.lp > 0) besucht.add(gv(u)); }
  return besucht;
}
const eigen = new Set(["hafenmarkt", "nebelwald", "grauklippe"]);

test("Spieler: Rabenclan erobert Grauklippe, du stehst im Hafenmarkt – der Weg geht über Nebelwald, nicht durch die Kupferkuppe", () => {
  const L = lage(({ z, mitte }) => {
    z.eroberung = { grauklippe: { von: "raben", t: 0 } };
    for (let i = 0; i < 3; i++) { const p = mitte("grauklippe"); A.einheitErzeugen(z, E, "gegner_krieger", { x: p.x + i * 0.5, y: p.y }, { clan: "raben", heim: "grauklippe" }); }
  });
  gleich(A.wegeDurchFremdes(L.karte, T, L.z, ids(L.z), { art: "gebiet", gid: "grauklippe" }), [], "es gibt einen Weg über eigenes Land → keine Rückfrage");
  A.befehl(L.karte, L.z, E, T, ids(L.z), { art: "gebiet", gid: "grauklippe" });
  const besucht = laufe(L, 60);
  gleich([...besucht].filter((g) => !eigen.has(g)), [], "durch fremdes Land gelaufen");
});

test("Spieler: Rabenkrieger steht nebenan in der Kupferkuppe in Sichtweite – er lockt deine Truppen nicht vom eigenen Weg", () => {
  const L = lage(({ z, karte }) => {
    // Grenzfeld Hafenmarkt/Kupferkuppe suchen: deine Truppen an die Grenze, der Rabenkrieger 3 Felder dahinter
    const B = karte.breite, ok = A.begehbar(karte, T, z), h = karte.index.get("hafenmarkt"), k = karte.index.get("kupferkuppe");
    let grenze = null;
    for (let y = 1; y < karte.hoehe - 1 && !grenze; y++) for (let x = 1; x < B - 1 && !grenze; x++)
      if (karte.gebietVon[y * B + x] === h && ok(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => karte.gebietVon[(y + dy) * B + x + dx] === k && ok(x + dx, y + dy))) grenze = { x, y };
    let feind = null, bd = Infinity;
    for (let y = 0; y < karte.hoehe; y++) for (let x = 0; x < B; x++) if (karte.gebietVon[y * B + x] === k && ok(x, y)) { const d = Math.abs(Math.hypot(x - grenze.x, y - grenze.y) - 3); if (d < bd) { bd = d; feind = { x: x + 0.5, y: y + 0.5 }; } }
    for (const u of A.spielerEinheiten(z)) { u.x = grenze.x + 0.5; u.y = grenze.y + 0.5; }
    A.einheitErzeugen(z, E, "gegner_krieger", feind, { clan: "raben", heim: "kupferkuppe" });
  });
  A.befehl(L.karte, L.z, E, T, ids(L.z), { art: "gebiet", gid: "nebelwald" });
  const besucht = laufe(L, 25);
  gleich([...besucht].filter((g) => !eigen.has(g)), [], "durch fremdes Land gelaufen");
});

// Kein Weg nur über eigenes Land: Nebelwald (Langhaus-Gebiet) liegt in Rabenhand, Hafenmarkt und Grauklippe sind getrennt
const trennen = ({ z, mitte }) => {
  z.besitz.nebelwald = "gegner"; z.eroberung = { grauklippe: { von: "raben", t: 0 } };
  const p = mitte("grauklippe"); A.einheitErzeugen(z, E, "gegner_krieger", { x: p.x, y: p.y }, { clan: "raben", heim: "grauklippe" });
};

test("Keine Strecke über eigenes Land: die Rückfrage-Logik nennt den besten Weg (Nebelwald), mit Weg bleiben die Truppen darauf", () => {
  const L = lage(trennen), ziel = { art: "gebiet", gid: "grauklippe" };
  const wege = A.wegeDurchFremdes(L.karte, T, L.z, ids(L.z), ziel);
  wahr(wege.length >= 1, "Rückfrage muss kommen");
  gleich(wege[0].ueber, ["nebelwald"], "bester Weg");
  A.befehl(L.karte, L.z, E, T, ids(L.z), { ...ziel, ueber: wege[0].ueber, ankunft: wege[0].ankunft });
  const besucht = laufe(L, 60);
  gleich([...besucht].filter((g) => !eigen.has(g) && g !== "nebelwald"), [], "vom gewählten Weg abgekommen");
});

test("Gegner antippen (Angriff): auch hier kommt die Rückfrage, wenn der Weg durch fremdes Land führt; gewählter Weg gilt", () => {
  const L = lage(trennen), feind = L.z.armee.einheiten.find((u) => u.heim === "grauklippe" && u.seite === "gegner");
  const wege = A.wegeDurchFremdes(L.karte, T, L.z, ids(L.z), { art: "angriff", id: feind.id });
  wahr(wege.length >= 1, "keine Rückfrage beim Gegner-Angriff");
  A.befehl(L.karte, L.z, E, T, ids(L.z), { art: "angriff", id: feind.id, ueber: wege[0].ueber });
  gleich(A.spielerEinheiten(L.z)[0].korridor, wege[0].ueber, "Korridor beim Angriff");
  const besucht = laufe(L, 60);
  gleich([...besucht].filter((g) => !eigen.has(g) && g !== "nebelwald"), [], "vom gewählten Weg abgekommen");
});

test("Bot: gibt es keinen Weg über eigenes Land, nimmt er den besten Weg der Rückfrage, setzt ueber und sagt es in der Absicht", () => {
  const L = lage(trennen);
  const bot = erzeugeBot({ karte: L.karte, z: L.z, D, E, T, K, mission: L.mission, stil: "normal" });
  bot.start();
  const arm = bot.absichten(400).filter((a) => a.art === "armee");
  wahr(arm.length >= 1, "Bot schickt keine Armee");
  const a = arm[0];
  gleich(a.ziel.gid, "grauklippe"); gleich(a.ziel.ueber, ["nebelwald"], "ueber");
  wahr(/über Nebelwald/.test(a.text), "Text nennt den Weg: " + a.text);
  gleich(A.spielerEinheiten(L.z)[0].korridor, ["nebelwald"], "Korridor der Truppen");
});

test("Bot: gibt es einen Weg über eigenes Land, setzt er kein ueber und bleibt auf eigenem Land", () => {
  const L = lage(({ z, mitte }) => { z.eroberung = { grauklippe: { von: "raben", t: 0 } };
    const p = mitte("grauklippe"); A.einheitErzeugen(z, E, "gegner_krieger", { x: p.x, y: p.y }, { clan: "raben", heim: "grauklippe" }); });
  const bot = erzeugeBot({ karte: L.karte, z: L.z, D, E, T, K, mission: L.mission, stil: "normal" });
  bot.start();
  const arm = bot.absichten(400).filter((a) => a.art === "armee");
  wahr(arm.length >= 1, "Bot schickt keine Armee");
  wahr(!arm[0].ziel.ueber, "ueber gesetzt trotz eigenem Weg");
  wahr(!/über/.test(arm[0].text), "Text: " + arm[0].text);
  const besucht = laufe(L, 60);
  gleich([...besucht].filter((g) => !eigen.has(g)), [], "durch fremdes Land gelaufen");
});

test("Oberfläche: jeder Marschbefehl der Spielerin/des Spielers läuft über marschMitFrage (Karte, Gegner, „Armee hinschicken“)", () => {
  const q = readFileSync(new URL("../src/darstellung/heerfahrt.js", import.meta.url), "utf8");
  const aufrufe = q.split("A.befehl(karte, zustand").length - 1;
  gleich(aufrufe, 2, "A.befehl-Aufrufe: nur marschMitFrage und die Testschnittstelle");
  const schicke = q.slice(q.indexOf("function schickeArmee"), q.indexOf("function schickeArmee") + 700);
  wahr(schicke.includes("marschMitFrage(") && !schicke.includes("A.befehl("), "schickeArmee ohne Rückfrage");
  const tipp = q.slice(q.indexOf("function befehlsTipp"), q.indexOf("function marschMitFrage"));
  wahr(tipp.includes("marschMitFrage(") && !tipp.includes("A.befehl("), "befehlsTipp ohne Rückfrage");
});
