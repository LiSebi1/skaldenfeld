import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeAuftraege, fortschrittMelden, rngAus } from "../src/logik/auftraege.js";

const hier = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(readFileSync(join(hier, "..", "src", "daten", "auftraege.json"), "utf8"));

console.log("Aufträge der Halle:");

test("Erzeugt die konfigurierte Anzahl Aufträge", () => {
  gleich(erzeugeAuftraege("2026-8-29", config).length, config.anzahl);
});

test("Gleiches Datum -> gleiche Aufträge (deterministisch)", () => {
  const a = erzeugeAuftraege("2026-8-29", config);
  const b = erzeugeAuftraege("2026-8-29", config);
  gleich(a, b);
});

test("Anderes Datum -> (i.d.R.) andere Aufträge", () => {
  const a = JSON.stringify(erzeugeAuftraege("2026-8-29", config));
  const b = JSON.stringify(erzeugeAuftraege("2026-9-01", config));
  wahr(a !== b, "sollten sich unterscheiden");
});

test("Ziel liegt im erlaubten Bereich, Belohnung = Ziel × Satz", () => {
  for (const a of erzeugeAuftraege("2026-8-29", config)) {
    const v = config.vorlagen.find((x) => x.objekt === a.objekt && x.typ === a.typ);
    wahr(a.ziel >= v.min && a.ziel <= v.max, `Ziel ${a.ziel} in [${v.min},${v.max}]`);
    gleich(a.belohnung.silber, a.ziel * v.silber_pro);
  }
});

test("Fortschritt erhöht nur passende Aufträge und markiert erledigt", () => {
  const liste = [
    { typ: "sammle", objekt: "holz", ziel: 3, fortschritt: 0, erledigt: false, abgeholt: false },
    { typ: "sammle", objekt: "kupfererz", ziel: 2, fortschritt: 0, erledigt: false, abgeholt: false },
  ];
  fortschrittMelden(liste, "sammle", "holz", 1);
  gleich(liste[0].fortschritt, 1);
  gleich(liste[1].fortschritt, 0);
  const fertig = fortschrittMelden(liste, "sammle", "holz", 5); // über Ziel -> gedeckelt
  gleich(liste[0].fortschritt, 3);
  wahr(liste[0].erledigt);
  gleich(fertig.length, 1);
});

test("Abgeholte/erledigte Aufträge werden nicht weitergezählt", () => {
  const liste = [{ typ: "besiege", objekt: "frostkriecher", ziel: 2, fortschritt: 2, erledigt: true, abgeholt: true }];
  fortschrittMelden(liste, "besiege", "frostkriecher", 1);
  gleich(liste[0].fortschritt, 2);
});

test("rngAus liefert reproduzierbare Werte", () => {
  const r1 = rngAus("abc"), r2 = rngAus("abc");
  gleich(r1(), r2());
});
