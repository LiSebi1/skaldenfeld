// Update-Verlauf für Spieler (src/daten/neuigkeiten.json, im Spiel „📜 Neuigkeiten“)
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { neuer, seit, kopfText } from "../src/darstellung/neuigkeiten.js";
import { VERSION } from "../src/version.js";

console.log("Neuigkeiten:");
const N = JSON.parse(readFileSync(new URL("../src/daten/neuigkeiten.json", import.meta.url), "utf8"));

test("Versionsvergleich und „seit dem letzten Besuch“", () => {
  wahr(neuer("0.7.110", "0.7.109") && neuer("0.8.0", "0.7.112") && !neuer("0.7.9", "0.7.10") && !neuer("0.7.1", "0.7.1"));
  const v = [{ version: "0.7.112" }, { version: "0.7.111" }, { version: "0.7.109" }, { version: "0.7.105" }];
  gleich(seit(v, "0.7.109", "0.7.112").map((x) => x.version), ["0.7.112", "0.7.111"]);
  gleich(seit(v, "0.7.110", "0.7.111").map((x) => x.version), ["0.7.111"], "nichts aus der Zukunft");
});

test("Kopfzeile mit Datum und Uhrzeit", () => {
  gleich(kopfText({ version: "0.7.112", datum: "2026-12-18", uhrzeit: "17:57" }), "Version 0.7.112 · 18.12.2026, 17:57 Uhr");
  gleich(kopfText({ version: "0.7.112", datum: "2026-12-18" }), "Version 0.7.112 · 18.12.2026", "ohne Uhrzeit");
  gleich(kopfText({ version: "0.7.112", datum: "2026-12-18", uhrzeit: "17 Uhr" }), "Version 0.7.112 · 18.12.2026", "kaputte Uhrzeit weglassen");
  gleich(kopfText({ version: "0.7.112" }), "Version 0.7.112", "ohne Datum");
});

test("Neuigkeiten-Datei: gültig, neueste zuerst, nicht neuer als das Spiel, nur Spielersprache", () => {
  const l = N.versionen;
  wahr(Array.isArray(l) && l.length > 0);
  for (const v of l) {
    wahr(/^\d+\.\d+\.\d+$/.test(v.version) && /^\d{4}-\d{2}-\d{2}$/.test(v.datum) && v.titel, "Kopf " + v.version);
    wahr(v.uhrzeit === undefined || /^([01]\d|2[0-3]):[0-5]\d$/.test(v.uhrzeit), "Uhrzeit " + v.version);
    wahr(["neu", "verbessert", "behoben"].some((k) => Array.isArray(v[k]) && v[k].length), "Inhalt " + v.version);
    const text = JSON.stringify(v);
    wahr(!/\b(server\/|admin|Test\b|Testserver|\.js\b|API|Commit)/.test(text), "nichts Technisches in " + v.version);   // „Alpha-Tester“ ist Spielersprache
  }
  for (let i = 1; i < l.length; i++) wahr(neuer(l[i - 1].version, l[i].version), "absteigend bei " + l[i].version);
  wahr(!neuer(l[0].version, VERSION), "neueste Neuigkeit nicht neuer als das Spiel");
});
test("Neuigkeiten-Fenster: festes ✕ oben (sticky) und Abstand zur Statusleiste – am Handy schließbar ohne bis ans Ende zu scrollen", () => {
  const q = readFileSync(new URL("../src/darstellung/neuigkeiten.js", import.meta.url), "utf8");
  wahr(/\.nk-oben\{position:sticky;top:0/.test(q), "Kopf bleibt oben");
  wahr(/className = "nk-x"/.test(q) && /x\.onclick = \(\) => box\.remove\(\)/.test(q), "✕ schließt");
  wahr(/oben\.append\(h, unter, x\)/.test(q), "✕ sitzt im festen Kopf");
  wahr(/#neuigkeiten\.k-overlay\{padding:calc\(12px \+ var\(--sat/.test(q), "Abstand oben für Statusleiste/iPad-App");
});

test("Nach einem Update öffnet sich kein Fenster von selbst (nur der Punkt an „📜 Neuigkeiten“ im Startbildschirm)", () => {
  const k = readFileSync(new URL("../src/darstellung/kampagne.js", import.meta.url), "utf8"), s = readFileSync(new URL("../src/darstellung/startseite.js", import.meta.url), "utf8");
  for (const [n, q] of [["kampagne.js", k], ["startseite.js", s]]) wahr(!/nachUpdateZeigen\s*\(/.test(q), n + " ruft nachUpdateZeigen nicht auf");
  wahr(/neuesSeitLetztemOeffnen\(\)/.test(s), "Startbildschirm zeigt weiter den Hinweis-Punkt");
});
