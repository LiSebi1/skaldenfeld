// Jarl-Fähigkeiten sichtbar (Schlachtruf/Heilung): reine Hilfsfunktionen und Zeichenfunktionen mit Attrappen-Leinwand
import { test, gleich, wahr } from "./pruef.js";
import { faehigStaerke, welleFortschritt, faehigBlitz, FAEHIG_DAUER, WELLE_S, FAEHIG_RADIUS, zeichneFaehigkeitBoden, zeichneFaehigkeitOben, zeichneFaehigkeitWelle, zeichneLebensbalken } from "../src/darstellung/einheitengrafik.js";

console.log("Jarl-Fähigkeiten: Grafik");

// Attrappe: zählt Aufrufe, wirft bei unbekannten Methoden nicht
function attrappe() {
  const n = { aufrufe: 0, alpha: [] };
  const c = new Proxy({}, { get: (_, k) => (k in n ? n[k] : (...a) => { n.aufrufe++; }), set: (_, k, v) => { if (k === "fillStyle" || k === "strokeStyle") { const m = /,([0-9.eE-]+)\)$/.exec(String(v)); if (m) n.alpha.push(+m[1]); } return true; } });
  return { c, n };
}

test("Stärke: erst nach der Welle, volle Wirkung, in den letzten 2 s ausblenden", () => {
  gleich(faehigStaerke(0, 15), 0, "direkt beim Einsatz noch nichts");
  wahr(faehigStaerke(WELLE_S * 0.5 + 0.2, 14) > 0 && faehigStaerke(WELLE_S * 0.5 + 0.2, 14) < 1, "Einblenden");
  gleich(faehigStaerke(5, 10), 1, "mittendrin voll");
  gleich(faehigStaerke(13.5, 1.5) , 0.75, "1,5 s vor Ablauf");
  gleich(faehigStaerke(14.5, 0.5), 0.25, "0,5 s vor Ablauf");
  gleich(faehigStaerke(15, 0), 0, "abgelaufen");
  gleich(faehigStaerke(3, -1), 0, "negativ");
  wahr(FAEHIG_DAUER.schlachtruf === 15 && FAEHIG_DAUER.heilung === 8, "Dauern wie in kampagne.json");
});

test("Wellenradius wächst bis zum Ende der Welle monoton auf 1", () => {
  gleich(welleFortschritt(0), 0); gleich(welleFortschritt(WELLE_S), 1); gleich(welleFortschritt(5), 1);
  let v = -1; for (let a = 0; a <= WELLE_S; a += 0.05) { const w = welleFortschritt(a); wahr(w >= v, "monoton"); v = w; }
  gleich(FAEHIG_RADIUS, 4, "Wirkradius 4 Felder");
});

test("Aufblitzen beginnt, wenn die Welle die Einheit erreicht", () => {
  gleich(faehigBlitz(0.1, 4), 0, "Welle noch nicht da");
  wahr(faehigBlitz(WELLE_S + 0.05, 4) > 0.8, "Rand: gleich nach Ankunft hell");
  wahr(faehigBlitz(0.05, 0) > 0.8, "direkt am Jarl sofort");
  gleich(faehigBlitz(WELLE_S + 1, 4), 0, "später vorbei");
});

test("Zeichenfunktionen laufen mit beiden Effekten gleichzeitig, und ohne Effekt wird nichts gezeichnet", () => {
  for (const typ of ["krieger", "jarl", "bogenschuetze", "berserker", "speertraeger"]) {
    const { c, n } = attrappe();
    zeichneFaehigkeitBoden(c, 10, 10, { typ, id: 3, t: 1234, ruf: 1, heil: 0.6 });
    zeichneFaehigkeitOben(c, 10, 10, { typ, id: 3, t: 1234, ruf: 1, heil: 0.6, blitzRuf: 0.5, blitzHeil: 0.3 });
    wahr(n.aufrufe > 20, typ + ": zeichnet");
    wahr(n.alpha.every((a) => a >= 0 && a <= 1), typ + ": Deckkraft 0..1 (" + Math.max(...n.alpha) + ")");
  }
  const leer = attrappe();
  zeichneFaehigkeitBoden(leer.c, 0, 0, { typ: "krieger", ruf: 0, heil: 0 });
  gleich(leer.n.aufrufe, 3, "Boden ohne Effekt: nur save/translate/restore");
});

test("Welle: am Boden und als Schall-Bogen, nur Schlachtruf hat Bögen, danach nichts mehr", () => {
  for (const art of ["ruf", "heil"]) for (const alter of [0, 0.2, 0.5, 0.8, 1.1]) {
    const { c, n } = attrappe();
    zeichneFaehigkeitWelle(c, 0, 0, { art, alter, teil: "boden" });
    wahr(n.alpha.every((a) => a >= 0 && a <= 1), art + " " + alter + ": Deckkraft");
  }
  const h = attrappe(); zeichneFaehigkeitWelle(h.c, 0, 0, { art: "heil", alter: 0.3, teil: "horn", hoehe: 20 });
  wahr(h.n.aufrufe <= 4, "Heilung hat keine Schall-Bögen");
  const r = attrappe(); zeichneFaehigkeitWelle(r.c, 0, 0, { art: "ruf", alter: 0.3, teil: "horn", hoehe: 20 });
  wahr(r.n.aufrufe > 10, "Schlachtruf hat Bögen");
  const f = attrappe(); zeichneFaehigkeitWelle(f.c, 0, 0, { art: "ruf", alter: 3, teil: "boden" });
  gleich(f.n.aufrufe, 0, "lange nach der Welle: nichts");
});

test("Lebensbalken: grünes Leuchten nur mit faehigHeil", () => {
  const a = attrappe(); zeichneLebensbalken(a.c, 0, 0, 0.5, { typ: "krieger", t: 100 });
  const b = attrappe(); zeichneLebensbalken(b.c, 0, 0, 0.5, { typ: "krieger", t: 100, faehigHeil: 1 });
  wahr(b.n.aufrufe > a.n.aufrufe, "mehr Zeichenaufrufe mit Leuchten");
});
