import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { VERSION } from "../src/version.js";

const lies = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
console.log("Version & Changelog:");

test("Versionsnummer: Format MAJOR.MINOR.PATCH, gleich in src/version.js und package.json", () => {
  wahr(/^\d+\.\d+\.\d+$/.test(VERSION), VERSION);
  gleich(JSON.parse(lies("../package.json")).version, VERSION);
});

test("CHANGELOG: oberster Eintrag ist die aktuelle Version, jeder Eintrag mit Hinzugefügt/Bugs/Getestet", () => {
  const c = lies("../CHANGELOG.md");
  const eintraege = [...c.matchAll(/^## (\d+\.\d+\.\d+) — \d\d\.\d\d\.\d{4}$/gm)].map((m) => m[1]);
  wahr(eintraege.length >= 1, "keine Einträge");
  gleich(eintraege[0], VERSION, "oberster Eintrag");
  const teile = c.split(/^## /m).slice(1);
  for (const t of teile) for (const abschnitt of ["### Hinzugefügt", "### Bugs", "### Getestet"]) wahr(t.includes(abschnitt), t.split("\n")[0] + ": fehlt " + abschnitt);
  // absteigend sortiert
  const zahl = (v) => v.split(".").reduce((s, n) => s * 1000 + Number(n), 0);
  for (let i = 1; i < eintraege.length; i++) wahr(zahl(eintraege[i - 1]) > zahl(eintraege[i]), "Reihenfolge " + eintraege[i - 1] + " > " + eintraege[i]);
});
