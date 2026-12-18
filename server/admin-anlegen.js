// Admin-Konto für den Admin-Bereich (admin.skaldenfeld.com) anlegen, Passwort ändern oder Zwei-Faktor neu einrichten.
// Nur direkt auf dem Server (bzw. am PC für den lokalen Admin-Bereich) – keine Registrierung über das Internet.
//   Server: „Admin anlegen.bat“ am PC doppelklicken (verbindet sich per SSH) oder auf dem Server:
//           sudo -u skaldenfeld SKALDENFELD_DATEN=/var/lib/skaldenfeld/kontodaten node /opt/skaldenfeld/server/admin-anlegen.js
//   PC:     node server/admin-anlegen.js
//   Zusatz  --2fa-neu   Google Authenticator neu einrichten (z. B. neues Handy): bei der nächsten Anmeldung kommt ein neuer Schlüssel.
// Das Passwort wird beim Tippen nicht angezeigt und nur als scrypt-Hash gespeichert (admins.json im Datenordner).
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { adminAblage, adminAnlegen } from "./admin.js";
import { NAME_MUSTER, nameNormal } from "./konto.js";

const verzeichnis = process.env.SKALDENFELD_DATEN || join(dirname(fileURLToPath(import.meta.url)), "..", "kontodaten");
const ablage = adminAblage(verzeichnis);
const zweiFaktorNeu = process.argv.includes("--2fa-neu");

function frage(text, verdeckt = false) {
  return new Promise((ok) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (verdeckt) rl._writeToOutput = (s) => { if (s.includes(text)) process.stdout.write(text); else if (s.includes("\n") || s.includes("\r")) process.stdout.write("\n"); else process.stdout.write("*"); };
    rl.question(text, (a) => { rl.close(); ok(a); });
  });
}

console.log("\n  Skaldenfeld – Admin anlegen / Passwort ändern" + (zweiFaktorNeu ? " / Google Authenticator neu" : "") + "\n");
const vorhanden = Object.keys(ablage.admins());
if (vorhanden.length) console.log("  Vorhandene Admins: " + vorhanden.join(", ") + "\n");
const name = nameNormal(await frage("  Admin-Name: "));
if (!NAME_MUSTER.test(name)) { console.log("\n  Name ungültig (2–32 Zeichen, nur a–z, 0–9, _ . -)."); process.exit(1); }
const pw1 = await frage("  Passwort (mind. 12 Zeichen): ", true);
const pw2 = await frage("  Passwort wiederholen: ", true);
if (pw1 !== pw2) { console.log("\n  Die Passwörter stimmen nicht überein – nichts geändert."); process.exit(1); }
const r = adminAnlegen(ablage, name, pw1, { zweiFaktorNeu });
if (!r.ok) { console.log("\n  " + r.grund + " – nichts geändert."); process.exit(1); }
const zweiFa = ablage.admins()[r.name].totp;
console.log("\n  " + (r.neu ? "Admin „" + r.name + "“ angelegt." : "Admin „" + r.name + "“ geändert, alle Admin-Sitzungen beendet.") +
  (zweiFa ? "" : "\n  Bei der ersten Anmeldung richtest du Google Authenticator ein (Schlüssel wird angezeigt).") + "\n");
