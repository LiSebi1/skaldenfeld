// Meldungen (Features/Bugs) direkt auf dem Server kommentieren und den Status setzen – für die tägliche Ticket-Prüfung.
// Braucht keinen Admin-Schlüssel und keine Anmeldung: läuft nur auf dem Server selbst, als Benutzer „skaldenfeld“
// (sonst gehört meldungen.json danach root und der Spiel-Server kann nicht mehr schreiben).
//
//   sudo -u skaldenfeld SKALDENFELD_DATEN=/var/lib/skaldenfeld/kontodaten node /opt/skaldenfeld/server/meldung-werkzeug.js <befehl> …
//
//   kommentar <id> <text|->              Kommentar anhängen (Text „-“ = von der Standardeingabe lesen, gut für Umlaute über SSH)
//   status <id> <status> [text|-]        Status setzen (neu, in_arbeit, erledigt, verworfen), optional mit Kommentar
//   zeigen <id>                          Meldung samt Kommentaren ausgeben (ohne Anhang)
//
// Zusatz  --von <name>   wer kommentiert (Standard: Claude)
// Ausgabe: eine JSON-Zeile { ok, … }; Fehler → Exit-Code 1.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { adminAblage, meldungKommentieren, meldungStatusSetzen, MELDUNG_STATUS } from "./admin.js";

export function werkzeug(argv, A, { stdin = () => readFileSync(0, "utf8"), jetzt = Date.now() } = {}) {
  const args = [...argv];
  let von = "Claude";
  const vi = args.indexOf("--von");
  if (vi >= 0) { von = args[vi + 1] || von; args.splice(vi, 2); }
  const [befehl, id, ...rest] = args;
  const text = (t) => (t === "-" ? stdin() : t);
  if (!befehl || !id) return { ok: false, grund: "Aufruf: kommentar <id> <text|-> | status <id> <" + MELDUNG_STATUS.join("|") + "> [text|-] | zeigen <id>" };
  if (befehl === "zeigen") {
    const m = A.meldungen().find((x) => x.id === id);
    if (!m) return { ok: false, grund: "Meldung nicht gefunden" };
    const { anhang, ...ohne } = m;
    return { ok: true, meldung: ohne };
  }
  if (befehl === "kommentar") return meldungKommentieren(A, id, text(rest.join(" ")), von, jetzt);
  if (befehl === "status") {
    const [status, ...t] = rest;
    if (!MELDUNG_STATUS.includes(status)) return { ok: false, grund: "Status unbekannt: " + status + " (erlaubt: " + MELDUNG_STATUS.join(", ") + ")" };
    if (!A.meldungen().some((x) => x.id === id)) return { ok: false, grund: "Meldung nicht gefunden" };
    let kommentar = null;
    if (t.length) {   // erst den Kommentar, damit ein leerer Text nichts halb erledigt
      const k = meldungKommentieren(A, id, text(t.join(" ")), von, jetzt);
      if (!k.ok) return k;
      kommentar = k.kommentar;
    }
    const r = meldungStatusSetzen(A, id, status, jetzt);
    return r.ok ? { ok: true, status, kommentar } : r;
  }
  return { ok: false, grund: "Befehl unbekannt: " + befehl };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const verzeichnis = process.env.SKALDENFELD_DATEN || join(dirname(fileURLToPath(import.meta.url)), "..", "kontodaten");
  const r = werkzeug(process.argv.slice(2), adminAblage(verzeichnis));
  console.log(JSON.stringify(r));
  if (!r.ok) process.exitCode = 1;
}
