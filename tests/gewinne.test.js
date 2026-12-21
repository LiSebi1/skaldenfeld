// Gewinne der Wochen-Herausforderung (Platz 1–3): Preise als Daten, einmaliges Einlösen im Kampagnenstand, Server-Feld meineGewinne.
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, gleich, wahr } from "./pruef.js";
import * as HF from "../src/logik/herausforderung.js";
import * as MI from "../src/logik/mission.js";
import { ranglisteAblage, ranglisteLesen, meineGewinneLesen, topDrei } from "../server/rangliste.js";

console.log("Gewinne Wochen-Herausforderung:");

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const PLAN = lies("../src/daten/herausforderungen.json");
const T = (iso) => Date.parse(iso);

test("Preise: Standard aus dem Plan (Platz 1–3, zweisprachiger Titel für Platz 1)", () => {
  const p = HF.preiseFuer(PLAN, "2026-W52");
  gleich(p.map((x) => x.platz), [1, 2, 3]); gleich(p.map((x) => x.ruhm), [30, 20, 10]);
  gleich(p[0].titel, "Wochensieger"); gleich(p[0].titel_en, "Weekly Champion"); gleich(p[0].symbol, "🥇");
  wahr(!p[1].titel && !p[2].titel, "Platz 2/3 ohne Titel");
  gleich(HF.preiseFuer(PLAN, "2030-W01").length, 3, "Woche ohne Eintrag: Standard");
  gleich(HF.preiseFuer({ wochen: [] }, "2026-W52"), [], "Plan ohne preise");
  gleich(HF.preiseFuer(null, "2026-W52"), [], "kein Plan");
});
test("Preise: eine Woche überschreibt den Standard", () => {
  const plan = { preise: [{ platz: 1, symbol: "🥇", ruhm: 30 }], wochen: [{ woche: "2026-W52", preise: [{ platz: 3, ruhm: 5 }, { platz: 1, ruhm: 99, titel: "X", titel_en: "Y" }, { platz: 7, ruhm: 1 }] }, { woche: "2026-W51" }] };
  gleich(HF.preiseFuer(plan, "2026-W52").map((x) => [x.platz, x.ruhm]), [[1, 99], [3, 5]], "sortiert, Platz 7 verworfen");
  gleich(HF.preiseFuer(plan, "2026-W51").map((x) => x.ruhm), [30], "andere Woche: Standard");
});

const gew = (woche, platz, titel, titel_en) => ({ woche, kw: Number(woche.slice(-2)), platz, titel: titel || null, titel_en: titel_en || null });
test("Einlösen: einmalig, Clan-Ruhm und Merker je Woche", () => {
  const kamp = MI.neueKampagne(); kamp.clanRuhm = 5;
  const preise = HF.preiseFuer(PLAN, "x");
  const neu = HF.gewinneEinloesen(kamp, [gew("2026-W51", 1, "Wochensieger", "Weekly Champion")], preise, 1000);
  gleich(neu, [{ woche: "2026-W51", kw: 51, platz: 1, ruhm: 30, titel: "Wochensieger", titel_en: "Weekly Champion" }]);
  gleich(kamp.clanRuhm, 35); gleich(kamp.wochenGewinne["2026-W51"].platz, 1); gleich(kamp.wochenGewinne["2026-W51"].ruhm, 30); gleich(kamp.wochenGewinne["2026-W51"].am, 1000);
  gleich(HF.gewinneEinloesen(kamp, [gew("2026-W51", 1, "Wochensieger")], preise, 2000), [], "zweiter Aufruf: nichts");
  gleich(kamp.clanRuhm, 35, "nicht doppelt"); gleich(kamp.wochenGewinne["2026-W51"].am, 1000);
  // auch nach Speichern/Laden (anderes Gerät)
  const andere = MI.kampagneLaden(JSON.stringify(kamp));
  gleich(HF.gewinneEinloesen(andere, [gew("2026-W51", 1)], preise, 3000), [], "auch dort nur einmal"); gleich(andere.clanRuhm, 35);
});
test("Einlösen: mehrere Wochen, älteste zuerst; Platz 2/3 ohne Titel; ungültiges wird ignoriert", () => {
  const kamp = MI.neueKampagne();
  const neu = HF.gewinneEinloesen(kamp, [gew("2026-W52", 3), gew("2026-W50", 2), gew("2026-W51", 1, "Wochensieger"), { woche: "kaputt", platz: 1 }, gew("2026-W49", 4), null], (w) => HF.preiseFuer(PLAN, w), 7);
  gleich(neu.map((x) => [x.woche, x.platz, x.ruhm]), [["2026-W50", 2, 20], ["2026-W51", 1, 30], ["2026-W52", 3, 10]]);
  gleich(kamp.clanRuhm, 60); gleich(Object.keys(kamp.wochenGewinne).length, 3);
  gleich(neu[0].titel, null, "Platz 2 ohne Titel");
  const spaeter = HF.gewinneEinloesen(kamp, [gew("2026-W50", 2), gew("2026-W53", 1, "Wochensieger")], HF.preiseFuer(PLAN, ""), 8);
  gleich(spaeter.map((x) => x.woche), ["2026-W53"], "nur die neue Woche"); gleich(kamp.clanRuhm, 90);
});
test("Einlösen: alter Spielstand ohne wochenGewinne lädt und funktioniert; leere Eingaben ändern nichts", () => {
  const alt = MI.kampagneLaden(JSON.stringify({ version: 1, missionen: { m1_ankunft: { sterne: 2, ruhm: 50 } }, clanRuhm: 50, einfuehrung: { fertig: true, am: 1 } }));
  gleich(alt.wochenGewinne, undefined); gleich(HF.neuesterTitel(alt), null);
  gleich(HF.gewinneEinloesen(alt, [], HF.preiseFuer(PLAN, "")), []); gleich(alt.wochenGewinne, undefined, "ohne Gewinne kein Feld");
  gleich(HF.gewinneEinloesen(alt, undefined, []), []); gleich(HF.gewinneEinloesen(null, [gew("2026-W51", 1)], []), []);
  const neu = HF.gewinneEinloesen(alt, [gew("2026-W51", 1, "Wochensieger", "Weekly Champion")], HF.preiseFuer(PLAN, ""), 5);
  gleich(neu.length, 1); gleich(alt.clanRuhm, 80); gleich(alt.missionen.m1_ankunft.sterne, 2, "Missionen unverändert"); wahr(alt.einfuehrung.fertig);
  const frisch = MI.kampagneLaden(JSON.stringify(alt)); gleich(frisch.wochenGewinne["2026-W51"].platz, 1, "übersteht Speichern/Laden");
  gleich(HF.gewinneEinloesen(MI.neueKampagne(), [gew("2026-W51", 2)], [], 1)[0].ruhm, 0, "ohne Preis: 0 Ruhm, aber vermerkt");
});
test("Titel: neuester Wochensieger-Titel fürs Konto-Menü", () => {
  const kamp = MI.neueKampagne();
  gleich(HF.neuesterTitel(kamp), null);
  HF.gewinneEinloesen(kamp, [gew("2026-W50", 1, "Wochensieger", "Weekly Champion"), gew("2026-W51", 2), gew("2026-W52", 1, "Wochensieger", "Weekly Champion")], (w) => HF.preiseFuer(PLAN, w), 1);
  gleich(HF.neuesterTitel(kamp), { woche: "2026-W52", kw: 52, titel: "Wochensieger", titel_en: "Weekly Champion" });
  const nurZwei = MI.neueKampagne(); HF.gewinneEinloesen(nurZwei, [gew("2026-W51", 2)], (w) => HF.preiseFuer(PLAN, w), 1);
  gleich(HF.neuesterTitel(nurZwei), null, "Platz 2 hat keinen Titel");
});

// ---------- Server ----------
const ordner = mkdtempSync(join(tmpdir(), "gewinne-"));
const abl = ranglisteAblage(ordner);
const plan = { preise: PLAN.preise, wochen: ["2026-W44", "2026-W45", "2026-W46", "2026-W47", "2026-W48", "2026-W49", "2026-W50", "2026-W51", "2026-W52", "2026-W53"].map((woche) => ({ woche, id: "x" + woche, titel: "T", titel_en: "T", regel: "r", regel_en: "r", wertung: { art: "schnellster_sieg" }, mission: {} })) };
const sp = (name, wert, extra = {}) => ({ name, versuche: 1, tage: {}, bester: { wert, zeit: 1000 + wert }, auffaellig: [], ...extra });
const jetzt = T("2026-12-29T10:00:00+01:00");   // Woche 2026-W53 läuft; abgeschlossen: W52, W51, …
abl.schreibe("2026-W52", { woche: "2026-W52", spieler: { anna: sp("Anna", 100), bert: sp("Bert", 200), cora: sp("Cora", 300), dora: sp("Dora", 400) } });
abl.schreibe("2026-W51", { woche: "2026-W51", spieler: { bert: sp("Bert", 90), anna: sp("Anna", 95), cora: sp("Cora", 99, { entscheidung: { aktion: "gesperrt", zeit: 5 } }), dora: sp("Dora", 120), emil: sp("Emil", 130) } });
abl.schreibe("2026-W50", { woche: "2026-W50", spieler: { anna: sp("Anna", 50, { bester: null, auffaellig: [{ wert: 50, zeit: 1, grund: "zu schnell" }] }), bert: sp("Bert", 70) } });
abl.schreibe("2026-W45", { woche: "2026-W45", spieler: { anna: sp("Anna", 10) } });   // 8 Wochen zurück: W52..W45 zählt noch
abl.schreibe("2026-W44", { woche: "2026-W44", spieler: { anna: sp("Anna", 10) } });   // 9. Woche zurück: nicht mehr

test("Server meineGewinne: Top 3 der letzten abgeschlossenen Wochen, neueste zuerst, mit Titel nur für Platz 1", () => {
  const a = meineGewinneLesen(abl, plan, "anna", jetzt);
  gleich(a.map((x) => [x.woche, x.platz]), [["2026-W52", 1], ["2026-W51", 2], ["2026-W45", 1]], "Anna: W50 auffällig, W44 zu alt");
  gleich(a[0], { woche: "2026-W52", kw: 52, platz: 1, titel: "Wochensieger", titel_en: "Weekly Champion" });
  gleich(a[1].titel, null, "Platz 2 ohne Titel");
  const b = meineGewinneLesen(abl, plan, "bert", jetzt);
  gleich(b.map((x) => [x.woche, x.platz]), [["2026-W52", 2], ["2026-W51", 1], ["2026-W50", 1]], "Bert: in W50 allein gültig = Platz 1");
});
test("Server meineGewinne: Platz 4 und gesperrte/auffällige Einträge zählen nicht", () => {
  gleich(meineGewinneLesen(abl, plan, "cora", jetzt).map((x) => [x.woche, x.platz]), [["2026-W52", 3]], "Cora: W51 gesperrt");
  gleich(meineGewinneLesen(abl, plan, "dora", jetzt).map((x) => [x.woche, x.platz]), [["2026-W51", 3]], "Dora: W52 Platz 4 nein, W51 ohne Cora Platz 3");
  gleich(meineGewinneLesen(abl, plan, "emil", jetzt), [], "Emil: W51 Platz 5");
  gleich(meineGewinneLesen(abl, plan, "unbekannt", jetzt), []);
  const t3 = topDrei("schnellster_sieg", abl.lies("2026-W50")); gleich(t3.map((x) => x.id), ["bert"], "dieselbe Regel wie die Abzeichen");
});
test("Server GET: meineGewinne nur für Angemeldete; Preise stehen in der Antwort", () => {
  const ohne = ranglisteLesen(abl, plan, null, jetzt);
  gleich(ohne.meineGewinne, undefined, "nicht angemeldet: kein Feld"); gleich(ohne.preise.map((p) => p.platz), [1, 2, 3]);
  const mit = ranglisteLesen(abl, plan, "anna", jetzt);
  gleich(mit.meineGewinne.length, 3); gleich(mit.zustand, "laeuft");
  gleich(ranglisteLesen(abl, plan, "emil", jetzt).meineGewinne, [], "angemeldet ohne Gewinn: leere Liste");
  // Woche ohne Herausforderung im Plan (nach dem Plan): Gewinne gibt es trotzdem
  const spaet = T("2027-01-12T10:00:00+01:00");
  const r = ranglisteLesen(abl, { ...plan, wochen: plan.wochen }, "anna", spaet);
  gleich(r.zustand, "keine"); wahr(Array.isArray(r.meineGewinne), "auch ohne laufende Herausforderung");
});
test("Server: Wochen-Überschreibung der Preise gilt auch für den Titel", () => {
  const p2 = { ...plan, wochen: plan.wochen.map((h) => (h.woche === "2026-W52" ? { ...h, preise: [{ platz: 1, ruhm: 50, titel: "Meister", titel_en: "Master" }] } : h)) };
  const a = meineGewinneLesen(abl, p2, "anna", jetzt);
  gleich(a[0].titel, "Meister"); gleich(a[1].titel, null);
});

rmSync(ordner, { recursive: true, force: true });
