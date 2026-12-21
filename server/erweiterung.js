// Optionale Erweiterung: beim Start wird, falls vorhanden, eine zusätzliche Datei geladen (Umgebungsvariable SKALDENFELD_ERWEITERUNG,
// sonst /var/lib/skaldenfeld/erweiterung/index.js). Fehlt sie oder wirft sie einen Fehler, läuft der Server ganz normal weiter.
//
// Die Datei exportiert `default async function (api)`. Die kleine API:
//   api.konten            Konto-Ablage (kontoAblage aus konto.js: konten(), kontenSchreiben(), …)
//   api.rangliste         { ablage, plan (Funktion), jetzt (Uhr), eintragen(woche, art, spieler, wert, zeit), wirksamerBester }
//   api.jetzt()           die Uhr des Servers (in Tests einspeisbar)
//   api.takt(fn, ms)      periodischer Zeitgeber (unref, hält den Prozess nicht am Leben); gibt den Timer zurück
//   api.durchspielen      Pfad zu werkzeuge/durchspielen.mjs
//   api.wurzel, api.daten Projektordner und Datenordner
//   api.herausforderung   Wochen-Logik (src/logik/herausforderung.js: aktuell, wienTag, wienZuMs, besser …)
//   api.zufall            { zufallMulberry, saatVon } (deterministischer Zufall)
//   api.nameNormal(n)     Namen wie bei Konten normalisieren
//   api.log(...)          Protokoll auf stderr
// Neutrales Konto-Merkmal `intern` (siehe konto.js): { ohneAnmeldung, gruppe, kennzeichen } – nur der Admin zeigt Kennzeichen und Gruppe.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ergebnisEintragen, wirksamerBester } from "./rangliste.js";
import { nameNormal } from "./konto.js";
import * as HF from "../src/logik/herausforderung.js";
import { zufallMulberry, saatVon } from "../src/logik/zufall.js";

export const STANDARD_PFAD = "/var/lib/skaldenfeld/erweiterung/index.js";

export function erweiterungApi({ kontoAbl, ranglisteAbl, ranglistePlan, jetzt = () => Date.now(), wurzel, daten, log = (...a) => console.error(...a) }) {
  return {
    konten: kontoAbl, wurzel, daten, jetzt, log, herausforderung: HF, zufall: { zufallMulberry, saatVon }, nameNormal,
    rangliste: { ablage: ranglisteAbl, plan: ranglistePlan, jetzt, eintragen: (woche, art, spieler, wert, zeit = jetzt()) => ergebnisEintragen(ranglisteAbl, woche, art, spieler, wert, zeit), wirksamerBester },
    takt(fn, ms = 60e3) { const t = setInterval(() => { Promise.resolve().then(fn).catch((e) => log("Erweiterung:", e && e.message)); }, ms); t.unref?.(); return t; },
    durchspielen: join(wurzel, "werkzeuge", "durchspielen.mjs"),
  };
}

// Lädt und startet die Erweiterung. Gibt { geladen: true, ergebnis } oder { geladen: false, grund } zurück; wirft nie.
export async function erweiterungLaden(api, pfad = process.env.SKALDENFELD_ERWEITERUNG || STANDARD_PFAD) {
  try {
    if (!pfad || !existsSync(pfad)) return { geladen: false, grund: "keine Erweiterung" };
    const m = await import(pathToFileURL(pfad).href);
    if (typeof m.default !== "function") return { geladen: false, grund: "kein default-Export" };
    const ergebnis = await m.default(api);
    return { geladen: true, ergebnis };
  } catch (e) {
    try { api.log("Erweiterung nicht geladen:", e && e.message); } catch { /* egal */ }
    return { geladen: false, grund: String((e && e.message) || e) };
  }
}
