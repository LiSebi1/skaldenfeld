// Konto anlegen oder Passwort ändern – nur hier am PC (keine Registrierung über das Internet).
// Start: „Konto anlegen.bat“ doppelklicken oder  node server/konto-anlegen.js
// Das Passwort wird beim Tippen nicht angezeigt und nur als scrypt-Hash gespeichert (kontodaten/konten.json).
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { kontoAblage, kontoAnlegen, NAME_MUSTER, PASSWORT_MIN, nameNormal } from "./konto.js";

const verzeichnis = process.env.SKALDENFELD_DATEN || join(dirname(fileURLToPath(import.meta.url)), "..", "kontodaten");
const ablage = kontoAblage(verzeichnis);

function frage(text, verdeckt = false) {
  return new Promise((ok) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (verdeckt) rl._writeToOutput = (s) => { if (s.includes(text)) process.stdout.write(text); else if (s.includes("\n") || s.includes("\r")) process.stdout.write("\n"); else process.stdout.write("*"); };
    rl.question(text, (a) => { rl.close(); ok(a); });
  });
}

console.log("\n  Skaldenfeld – Konto anlegen / Passwort ändern\n");
const vorhanden = Object.keys(ablage.konten());
if (vorhanden.length) console.log("  Vorhandene Konten: " + vorhanden.join(", ") + "\n");
const name = nameNormal(await frage("  Name: "));
if (!NAME_MUSTER.test(name)) { console.log("\n  Name ungültig (2–32 Zeichen, nur a–z, 0–9, _ . -)."); process.exit(1); }
const pw1 = await frage("  Passwort (mind. " + PASSWORT_MIN + " Zeichen): ", true);
const pw2 = await frage("  Passwort wiederholen: ", true);
if (pw1 !== pw2) { console.log("\n  Die Passwörter stimmen nicht überein – nichts geändert."); process.exit(1); }
const r = kontoAnlegen(ablage, name, pw1);
if (!r.ok) { console.log("\n  " + r.grund + " – nichts geändert."); process.exit(1); }
console.log("\n  " + (r.neu ? "Konto „" + r.name + "“ angelegt." : "Passwort für „" + r.name + "“ geändert – alle Geräte müssen sich neu anmelden.") + "\n");
