// Kommentare an Meldungen + Werkzeug für die tägliche Ticket-Prüfung (server/meldung-werkzeug.js).
// Echter HTTP-Weg für den Admin (Kommentar speichern), sonst reine Funktionen – alles in einem Wegwerf-Ordner (nie kontodaten/).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler, meldungAufnehmen, meldungKommentieren, MAX_KOMMENTARE, KOMMENTAR_MAX } from "../server/admin.js";
import { werkzeug } from "../server/meldung-werkzeug.js";

console.log("Meldungen kommentieren:");
const ordner = mkdtempSync(join(tmpdir(), "skf-meld-komm-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const token = "admin-token-komm", cookie = "skaldenfeld_admin=" + token;
A.sitzungenSchreiben({ [createHash("sha256").update(token).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });
const admin = adminHandler(K, A, { wurzel: ordner, sicher: false });
const server = createServer(async (req, res) => { if (await admin(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
const post = (pfad, body, mitCookie = true) => new Promise((ok, nein) => {
  const d = JSON.stringify(body);
  const r = request({ host: "127.0.0.1", port, method: "POST", path: "/admin/api/" + pfad, headers: { Host: "localhost:" + port, ...(mitCookie ? { Cookie: cookie } : {}), "X-Skaldenfeld": "1", "Content-Type": "application/json", "Content-Length": Buffer.byteLength(d) } },
    (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => ok({ code: res.statusCode, daten: s ? JSON.parse(s) : null })); });
  r.on("error", nein); r.end(d);
});
const finde = (id) => A.meldungen().find((x) => x.id === id);
const JETZT = Date.parse("2026-12-19T08:12:00Z");

const id = meldungAufnehmen(A, { art: "fehler", text: "Musik geht nach Neuladen nicht" }, "Rudi", JETZT - 864e5).id;
const idee = meldungAufnehmen(A, { art: "idee", text: "Mehr Schafe" }, "Rudi", JETZT - 864e5).id;

// Admin über HTTP
const h1 = await post("meldungen/kommentar", { id, text: "  Kann ich nachstellen.  " });
const h2 = await post("meldungen/kommentar", { id, text: "   " });
const h3 = await post("meldungen/kommentar", { id: "000000000000", text: "x" });
const h4 = await post("meldungen/kommentar", { id, text: "ohne Anmeldung" }, false);
const h5 = await post("meldungen/status", { id: idee, status: "gibtsnicht" });
const nachHttp = JSON.parse(JSON.stringify(finde(id)));
await new Promise((ok) => server.close(ok));

// Werkzeug (wie per SSH auf dem Server)
const w1 = werkzeug(["status", id, "erledigt", "Behoben", "in", "v0.7.135"], A, { jetzt: JETZT });
const nachW1 = JSON.parse(JSON.stringify(finde(id)));
const w2 = werkzeug(["kommentar", idee, "-", "--von", "Sebastian"], A, { jetzt: JETZT, stdin: () => "Idee: größer – später (Umlaute: äöü)\n" });
const w3 = werkzeug(["status", idee, "fertig"], A, { jetzt: JETZT });
const w4 = werkzeug(["status", "000000000000", "erledigt"], A, { jetzt: JETZT });
const w5 = werkzeug(["status", idee, "verworfen", "-"], A, { jetzt: JETZT, stdin: () => "  " });
const ideeNachW5 = JSON.parse(JSON.stringify(finde(idee)));
const w6 = werkzeug(["zeigen", id], A);
const w7 = werkzeug(["loeschen", id], A);
const w8 = werkzeug([], A);
for (let i = 0; i < MAX_KOMMENTARE + 5; i++) meldungKommentieren(A, idee, "k" + i, "Claude", JETZT + i);
const ideeVoll = finde(idee);
const lang = meldungKommentieren(A, idee, "x".repeat(KOMMENTAR_MAX + 500), "Claude", JETZT);

test("Admin: Kommentar wird gespeichert (getrimmt, mit Admin-Name und Zeit)", () => {
  gleich(h1.code, 200); gleich(h1.daten.kommentar.text, "Kann ich nachstellen."); gleich(h1.daten.kommentar.von, "chef");
  gleich(nachHttp.kommentare.length, 1); wahr(Math.abs(Date.parse(nachHttp.kommentare[0].zeit) - Date.now()) < 60e3, "Zeit = jetzt");
});
test("Admin: leerer Kommentar 400, unbekannte Meldung 404, ohne Anmeldung 401, falscher Status 400", () => {
  gleich([h2.code, h3.code, h4.code, h5.code], [400, 404, 401, 400]);
});
test("Werkzeug: Status erledigt mit Kommentar → Kommentar von „Claude“, statusZeit gesetzt", () => {
  wahr(w1.ok, JSON.stringify(w1)); gleich(nachW1.status, "erledigt"); gleich(nachW1.statusZeit, new Date(JETZT).toISOString());
  gleich(nachW1.kommentare.map((k) => [k.von, k.text]), [["chef", "Kann ich nachstellen."], ["Claude", "Behoben in v0.7.135"]]);
});
test("Werkzeug: Kommentar von der Standardeingabe (Umlaute) mit --von", () => {
  wahr(w2.ok); gleich(w2.kommentar.von, "Sebastian"); gleich(w2.kommentar.text, "Idee: größer – später (Umlaute: äöü)");
});
test("Werkzeug: unbekannter Status/Meldung/Befehl → Fehler, nichts geändert; leerer Kommentar setzt auch den Status nicht", () => {
  wahr(!w3.ok && !w4.ok && !w5.ok && !w7.ok && !w8.ok, "alle abgelehnt");
  gleich(ideeNachW5.status, "neu"); gleich(ideeNachW5.kommentare.length, 1);
});
test("Werkzeug: zeigen liefert Meldung samt Kommentaren", () => { wahr(w6.ok); gleich(w6.meldung.kommentare.length, 2); });
test("Höchstens " + MAX_KOMMENTARE + " Kommentare (älteste fallen weg), Text auf " + KOMMENTAR_MAX + " Zeichen gekürzt", () => {
  gleich(ideeVoll.kommentare.length, MAX_KOMMENTARE); gleich(ideeVoll.kommentare.at(-1).text, "k" + (MAX_KOMMENTARE + 4));
  gleich(lang.kommentar.text.length, KOMMENTAR_MAX);
});

rmSync(ordner, { recursive: true, force: true });
