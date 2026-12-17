// Boss „Hrafnkel, der Frostgebundene“ (Finale Akt 2, Wunsch 17.12.2026): „um einiges stärker als in Akt 1 – er hat
// enorme Stärke aufgenommen, das soll man sehen, er soll nicht so leicht zu besiegen sein“.
// Fähigkeiten (Sebastians Wahl): Frostschlag (jeder 3. Schlag trifft alle im Umkreis), Eispanzer ab 50 % LP,
// ruft bei 75 % und 25 % LP je 3 Frostkriecher. Er flieht nicht mehr (anders als in Akt 1).
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, einheitErzeugen, wirksameWerte, lebend, spielerEinheiten, faehigkeitNutzen, faehigkeitRestS } from "../src/logik/armee.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const K = erzeugeKarte(M, T);
const B = E.einheiten.gegner_hrafnkel;
const F = Object.fromEntries(lies("../src/daten/kampagne.json").faehigkeiten.map((f) => [f.id, f]));

// leeres Schlachtfeld am Start-Langhaus: nur der Boss (+ was der Test hinstellt)
function feld() {
  const z = neueWirtschaft(K, M, D); armeeAnlegen(K, z, E, T);
  const j = z.armee.einheiten.find((u) => u.typ === "jarl"), p = { x: j.x, y: j.y };
  z.armee.einheiten = [];
  const boss = einheitErzeugen(z, E, "gegner_hrafnkel", p, { clan: "raben" });
  return { z, boss, p };
}
const lauf = (z, sek, ev = []) => { for (let t = 0; t < sek - 1e-9; t += 0.1) ev.push(...armeeTakt(K, z, D, E, T, 0.1)); return ev; };

console.log("Boss Hrafnkel (Finale Akt 2):");

test("Werte: deutlich stärker als Hrafnkel in Akt 1, groß (Speerträger wirken), mit Boss-Fähigkeiten", () => {
  const alt = E.einheiten.gegner_jarl;
  wahr(B.lp >= alt.lp * 5, "LP " + B.lp + " (Akt 1: " + alt.lp + ")");
  wahr(B.angriff >= alt.angriff * 2, "Angriff " + B.angriff + " (Akt 1: " + alt.angriff + ")");
  wahr(B.ruestung > alt.ruestung, "Rüstung " + B.ruestung + " (Akt 1: " + alt.ruestung + ")");
  gleich(B.gross, true);
  gleich([B.boss.frostschlag.jeder, B.boss.eispanzer.ab, B.boss.beschwoerung.bei.join("/"), B.boss.beschwoerung.anzahl], [3, 0.5, "0.75/0.25", 3]);
});

test("Frostschlag: jeder 3. Schlag trifft auch alle anderen Gegner im Umkreis (Eiswelle)", () => {
  const { z, boss, p } = feld();
  const ids = [[0.7, 0], [0, 0.7], [-0.7, 0], [0, -0.7]].map(([dx, dy]) => einheitErzeugen(z, E, "krieger", { x: p.x + dx, y: p.y + dy }, { lp: 5000 }).id);
  const ev = lauf(z, 12);
  const schlaege = ev.filter((e) => e.art === "treffer" && e.vonId === boss.id);
  const fs = ev.filter((e) => e.art === "frostschlag");
  wahr(fs.length >= 2, "Frostschläge in 12 s: " + fs.length);
  const haupt = boss.schlaege;
  gleich(fs.length, Math.floor(haupt / 3), "genau jeder 3. Schlag (" + haupt + " Schläge)");
  for (const f of fs) wahr(f.getroffen.length >= 2, "Eiswelle trifft mehrere (" + f.getroffen.length + ")");
  // jeder der vier Krieger hat Schaden genommen, nicht nur das Hauptziel
  const vier = lebend(z).filter((u) => ids.includes(u.id));
  wahr(vier.length === 4 && vier.every((u) => u.lp < 5000), "alle vier Krieger getroffen: " + vier.map((u) => Math.round(u.lp)).join(", "));
  wahr(schlaege.length > haupt, "Treffer-Ereignisse auch für die Eiswelle");
});

test("Eispanzer: einmal unter 50 % LP – 8 s lang +8 Rüstung, danach wieder normal; kein zweites Mal", () => {
  const { z, boss } = feld();
  boss.lp = B.lp * 0.6; let ev = lauf(z, 0.2);
  gleich(ev.filter((e) => e.art === "eispanzer").length, 0, "über 50 %: noch kein Panzer");
  boss.lp = B.lp * 0.49; ev = lauf(z, 0.2);
  gleich(ev.filter((e) => e.art === "eispanzer").length, 1, "unter 50 %: Eispanzer");
  gleich(wirksameWerte(z, E, boss).ruestung, B.ruestung + 8, "mit Panzer");
  lauf(z, 8.5);
  gleich(wirksameWerte(z, E, boss).ruestung, B.ruestung, "nach 8 s wieder normal");
  boss.lp = B.lp * 0.3; ev = lauf(z, 2);
  gleich(ev.filter((e) => e.art === "eispanzer").length, 0, "nur einmal je Kampf");
});

test("Beschwörung: bei 75 % und 25 % LP je 3 Frostkriecher, die zu ihm halten – jede Schwelle nur einmal", () => {
  const { z, boss } = feld();
  boss.lp = B.lp * 0.74; let ev = lauf(z, 0.3);
  const k1 = lebend(z).filter((u) => u.typ === "frostkriecher");
  gleich(k1.length, 3, "bei 75 %: 3 Frostkriecher");
  wahr(k1.every((u) => u.clan === "raben" && u.rolle === "beschworen"), "sie gehören zu Hrafnkels Seite");
  gleich(ev.filter((e) => e.art === "beschwoerung").length, 1);
  ev = lauf(z, 3);
  gleich(ev.filter((e) => e.art === "beschwoerung").length, 0, "nicht wiederholt");
  const kIds = new Set(k1.map((u) => u.id));
  gleich(ev.filter((e) => e.art === "treffer" && e.zielId === boss.id && kIds.has(e.vonId)).length, 0, "die Kriecher greifen ihn nicht an");
  boss.lp = B.lp * 0.24; ev = lauf(z, 0.3);
  gleich(lebend(z).filter((u) => u.typ === "frostkriecher").length, 6, "bei 25 %: 3 weitere");
  lauf(z, 3);
  gleich(lebend(z).filter((u) => u.typ === "frostkriecher").length, 6, "nicht mehr");
});

test("Er flieht nicht mehr: bei 0 LP fällt er (anders als Hrafnkel in Akt 1)", () => {
  const { z, boss } = feld();
  boss.beschworen = [0.75, 0.25]; boss.eispanzerGenutzt = true;   // nur das Fallen prüfen
  boss.lp = 0; const ev = lauf(z, 0.2);
  wahr(ev.some((e) => e.art === "tot" && e.typ === "gegner_hrafnkel"), "„tot“-Ereignis");
  wahr(!ev.some((e) => e.art === "geflohen" || e.art === "flucht"), "keine Flucht");
  gleich(lebend(z).some((u) => u.typ === "gegner_hrafnkel"), false);
});

test("Speerträger machen gegen ihn den vielfachen Schaden (er zählt als groß)", () => {
  const { z, boss, p } = feld();
  boss.beschworen = [0.75, 0.25]; boss.eispanzerGenutzt = true; boss.lp = 1e6;
  einheitErzeugen(z, E, "speertraeger", { x: p.x + 0.8, y: p.y }, { lp: 1e6 });
  const ev = lauf(z, 4), t = ev.find((e) => e.art === "treffer" && e.zielId === boss.id);
  const s = E.einheiten.speertraeger;
  gleich(t?.schaden, Math.max(1, s.angriff * s.gegen_gross - B.ruestung), "Schaden je Stich");
});

// Wunsch 17.12.2026: „Es soll natürlich für mich machbar sein – vermutlich mit mehr Kriegern, vielleicht auch mit
// Kriegsruf, Heilung …“ → Kampfsimulation mit Stahl-Ausrüstung (Finale Akt 2), alle Truppen um ihn herum.
function kampf(armee, { ruf = false, heil = false } = {}) {
  const z = neueWirtschaft(K, M, D); armeeAnlegen(K, z, E, T);
  const j = z.armee.einheiten.find((u) => u.typ === "jarl"), p = { x: j.x, y: j.y };
  z.siedler = 0; z.armee.einheiten = [];   // ohne Siedler kein Aufgebot
  z.armee.ausruestung = { krieger: 3, bogenschuetze: 3, jarl: 3, speertraeger: 3, berserker: 3 };
  const boss = einheitErzeugen(z, E, "gegner_hrafnkel", p, { clan: "raben" });
  let i = 0;
  for (const [typ, n] of Object.entries(armee)) for (let k = 0; k < n; k++, i++) {
    const w = i * 2.399, r = 1.5 + (i % 3) * 0.5;
    einheitErzeugen(z, E, typ, { x: p.x + Math.cos(w) * r, y: p.y + Math.sin(w) * r });
  }
  for (let t = 0; t < 180 && boss.lp > 0 && spielerEinheiten(z).length; t += 0.1) {
    if (ruf && faehigkeitRestS(z, F.schlachtruf) === 0) faehigkeitNutzen(z, E, F.schlachtruf);
    if (heil && faehigkeitRestS(z, F.heilung) === 0 && spielerEinheiten(z).some((u) => u.lp < E.einheiten[u.typ].lp * 0.5)) faehigkeitNutzen(z, E, F.heilung);
    armeeTakt(K, z, D, E, T, 0.1);
  }
  return { sieg: !lebend(z).some((u) => u.typ === "gegner_hrafnkel"), rest: spielerEinheiten(z).length, boss: Math.max(0, Math.round(boss.lp)) };
}
test("Machbar, aber nicht leicht: kleine Armee chancenlos; 14 Einheiten nur mit Schlachtruf + Heilung; 16 Einheiten schaffen es", () => {
  const klein = kampf({ jarl: 1, krieger: 5 }, { ruf: true, heil: true });
  gleich(klein.sieg, false, "Jarl + 5 Krieger (auch mit Fähigkeiten) – Boss übrig: " + klein.boss);
  const v14 = { jarl: 1, krieger: 7, speertraeger: 3, berserker: 1, bogenschuetze: 2 };
  const ohne = kampf(v14), mit = kampf(v14, { ruf: true, heil: true });
  gleich(ohne.sieg, false, "14 Einheiten ohne Fähigkeiten – Boss übrig: " + ohne.boss);
  gleich(mit.sieg, true, "14 Einheiten mit Schlachtruf + Heilung – Boss übrig: " + mit.boss);
  const stark = kampf({ jarl: 1, krieger: 6, speertraeger: 4, berserker: 2, bogenschuetze: 3 });
  wahr(stark.sieg && stark.rest < 16, "16 Einheiten: Sieg, aber mit Verlusten (übrig " + stark.rest + "/16)");
});
