// Eine Aufgabe als erledigt oder fehlgeschlagen melden (Dashboard-Kasten „⚙️ Aufgaben“ im Admin) – z. B. die tägliche Ticket-Prüfung.
// Braucht keinen Admin-Schlüssel und keine Anmeldung: läuft nur auf dem Server selbst, als Benutzer „skaldenfeld“
// (sonst gehört aufgaben.json danach root und der Spiel-Server kann nicht mehr schreiben).
//
//   sudo -u skaldenfeld SKALDENFELD_DATEN=/var/lib/skaldenfeld/kontodaten node /opt/skaldenfeld/server/aufgabe-melden.js <aufgabe-id> ok|fehler [text|-]
//
//   Erlaubte IDs: ticket-pruefung, release
//   Text: höchstens 200 Zeichen (länger wird gekürzt); „-“ = von der Standardeingabe lesen (gut für Umlaute über SSH)
// Ausgabe: eine JSON-Zeile { ok, … }; Fehler → Exit-Code 1.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { adminAblage, aufgabeLauf, AUFGABEN_MELDBAR } from "./admin.js";

export function aufgabeMelden(argv, A, { stdin = () => readFileSync(0, "utf8"), jetzt = Date.now() } = {}) {
  const [id, ergebnis, ...rest] = argv;
  if (!id || !ergebnis) return { ok: false, grund: "Aufruf: <aufgabe-id> ok|fehler [text|-]   (erlaubt: " + AUFGABEN_MELDBAR.join(", ") + ")" };
  if (!AUFGABEN_MELDBAR.includes(id)) return { ok: false, grund: "Aufgabe unbekannt: " + String(id).slice(0, 40) + " (erlaubt: " + AUFGABEN_MELDBAR.join(", ") + ")" };
  if (ergebnis !== "ok" && ergebnis !== "fehler") return { ok: false, grund: "Ergebnis muss „ok“ oder „fehler“ sein" };
  let text = rest.join(" ");
  if (text === "-") { try { text = stdin(); } catch { text = ""; } }
  const e = aufgabeLauf(A, id, ergebnis === "ok", text.trim() || (ergebnis === "fehler" ? "Fehler" : ""), jetzt);
  return { ok: true, lauf: e };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const verzeichnis = process.env.SKALDENFELD_DATEN || join(dirname(fileURLToPath(import.meta.url)), "..", "kontodaten");
  const r = aufgabeMelden(process.argv.slice(2), adminAblage(verzeichnis));
  console.log(JSON.stringify(r));
  if (!r.ok) process.exitCode = 1;
}
