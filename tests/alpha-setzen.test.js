// Alpha-Tester von Hand setzen/aufheben im Admin (Wunsch 18.12.2026: „wie Test, nur halt Alpha-Tester“)
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage, kontoAnlegen, alphaSetzen } from "../server/konto.js";

console.log("Alpha-Tester im Admin:");
const abl = kontoAblage(mkdtempSync(join(tmpdir(), "skf-alpha-")));
kontoAnlegen(abl, "Ragnar", "geheim1234");
test("Altes Konto als Alpha-Tester markieren und wieder aufheben; unbekannt → 404", () => {
  const r = alphaSetzen(abl, "ragnar", true, Date.UTC(2026, 11, 18));
  wahr(r.ok && r.alpha, "gesetzt");
  gleich([abl.konten().ragnar?.alpha ?? abl.konten().Ragnar?.alpha, (abl.konten().ragnar || abl.konten().Ragnar).alphaSeit], [true, "2026-12-18T00:00:00.000Z"]);
  alphaSetzen(abl, "Ragnar", true, Date.UTC(2027, 0, 1));
  gleich((abl.konten().ragnar || abl.konten().Ragnar).alphaSeit, "2026-12-18T00:00:00.000Z", "erneutes Setzen ändert das Datum nicht");
  wahr(alphaSetzen(abl, "Ragnar", false).ok);
  const k = abl.konten().ragnar || abl.konten().Ragnar;
  gleich([k.alpha, k.alphaSeit], [undefined, undefined], "aufgehoben");
  gleich(alphaSetzen(abl, "Niemand", true).code, 404);
});
