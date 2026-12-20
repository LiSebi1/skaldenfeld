#!/usr/bin/env node
// Prüft die Wochen-Herausforderungen mit dem Durchspiel-Bot in allen drei Stilen und trägt die Ergebnisse ein:
//   node werkzeuge/herausforderungen-pruefen.mjs [woche …]      (ohne Angabe: alle Wochen des Plans)
// Schreibt in src/daten/herausforderungen.json:
//   bot     { vorsichtig|normal|schnell: { wert, spielzeit_s, sieg } }   Ergebnis je Stil (wert = null: nicht gelöst)
//   grenzen { min, max }  Plausibilitätsgrenzen für den Server (server/rangliste.js)
//     schnellster_sieg: min = 50 % der schnellsten Bot-Zeit, max = das Dreifache der langsamsten
//     ruhm_in_zeit:     min = 0, max = das Vierfache des besten Bot-Ruhms (mindestens 100)
// Der Bot rechnet ohne Oberfläche (siehe werkzeuge/durchspielen.mjs). Menschen sind meist schlechter als der Bot, können aber
// mit Tricks besser sein – die Grenzen sind deshalb großzügig.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HIER = dirname(fileURLToPath(import.meta.url));
const pfad = join(HIER, "../src/daten/herausforderungen.json");
const plan = JSON.parse(readFileSync(pfad, "utf8"));
const wahl = process.argv.slice(2);
const tmp = mkdtempSync(join(tmpdir(), "skf-hf-"));
try {
  for (const h of plan.wochen) {
    if (wahl.length && !wahl.includes(h.woche)) continue;
    h.bot = {};
    for (const stil of ["vorsichtig", "normal", "schnell"]) {
      const datei = join(tmp, h.woche + "-" + stil + ".json");
      execFileSync(process.execPath, [join(HIER, "durchspielen.mjs"), "--hf", h.woche, "--stil", stil, "--leise", "--max", "7200", "--json", datei], { cwd: tmp, stdio: "pipe" });
      const b = JSON.parse(readFileSync(datei, "utf8")), erg = b.herausforderung?.ergebnis;
      h.bot[stil] = { wert: erg ? erg.wert : null, spielzeit_s: b.ergebnis.spielzeit_s, sieg: !!erg?.sieg };
      console.log(h.woche, stil, JSON.stringify(h.bot[stil]));
    }
    const werte = Object.values(h.bot).map((x) => x.wert).filter((w) => w != null);
    if (!werte.length) { console.log(h.woche, "KEIN Stil hat gelöst – Grenzen unverändert"); continue; }
    if (h.wertung.art === "schnellster_sieg") h.grenzen = { min: Math.round(Math.min(...werte) * 0.5), max: Math.round(Math.max(...werte) * 3) };
    else h.grenzen = { min: 0, max: Math.max(100, Math.round(Math.max(...werte) * 4)) };
    console.log(h.woche, "Grenzen", JSON.stringify(h.grenzen));
  }
  writeFileSync(pfad, JSON.stringify(plan, null, 1) + "\n", "utf8");
} finally { rmSync(tmp, { recursive: true, force: true }); }
