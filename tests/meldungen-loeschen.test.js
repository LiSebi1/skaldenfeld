// Automatisches Löschen von Meldungen: 365 Tage nach „erledigt“/„verworfen“ (server/admin.js: meldungenAufraeumen).
// Echter HTTP-Weg für den Status im Admin, sonst reine Funktionen – alles in einem Wegwerf-Ordner (nie kontodaten/).
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler, meldungAufnehmen, meldungenAufraeumen, meldungenAufraeumenPlanen } from "../server/admin.js";

console.log("Meldungen automatisch löschen:");
const ordner = mkdtempSync(join(tmpdir(), "skf-meld-weg-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const token = "admin-token-meldweg", cookie = "skaldenfeld_admin=" + token;
A.sitzungenSchreiben({ [createHash("sha256").update(token).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });
const admin = adminHandler(K, A, { wurzel: ordner, sicher: false });
const server = createServer(async (req, res) => { if (await admin(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
const status = (id, st) => new Promise((ok, nein) => {
  const d = JSON.stringify({ id, status: st });
  const r = request({ host: "127.0.0.1", port, method: "POST", path: "/admin/api/meldungen/status", headers: { Host: "localhost:" + port, Cookie: cookie, "X-Skaldenfeld": "1", "Content-Type": "application/json", "Content-Length": Buffer.byteLength(d) } },
    (res) => { res.resume(); res.on("end", () => ok(res.statusCode)); });
  r.on("error", nein); r.end(d);
});
const TAG = 864e5, JETZT = Date.parse("2027-06-01T12:00:00Z");
const anhang = { spur: [{ s: 1, art: "aktion", text: "Knopf" }] };
const neu = (text, st, statusZeit) => {
  const r = meldungAufnehmen(A, { art: "idee", text, ...anhang }, null, JETZT - 400 * TAG);
  const l = A.meldungen(), m = l.find((x) => x.id === r.id);
  m.status = st; if (statusZeit !== undefined) m.statusZeit = statusZeit; A.meldungenSchreiben(l);
  return r.id;
};
const iso = (tageZurueck) => new Date(JETZT - tageZurueck * TAG).toISOString();

// ---------- Vorab (der Testlauf ist synchron) ----------
const alt = neu("erledigt vor 366 Tagen", "erledigt", iso(366));
const altVerworfen = neu("verworfen vor 400 Tagen", "verworfen", iso(400));
const jung = neu("erledigt vor 364 Tagen", "erledigt", iso(364));
const offen = neu("offen und uralt", "neu");
const inArbeit = neu("in Arbeit und uralt", "in_arbeit");
const ohneZeit = neu("erledigt, Zeitpunkt unbekannt", "erledigt");
const anhangVorher = { alt: !!A.anhang(alt), jung: !!A.anhang(jung), offen: !!A.anhang(offen), ohneZeit: !!A.anhang(ohneZeit) };
const r1 = meldungenAufraeumen(A, JETZT);
const nach1 = A.meldungen(); const finde = (id) => nach1.find((x) => x.id === id);
const jungNach1 = { meldung: !!finde(jung), anhang: !!A.anhang(jung), offenAnhang: !!A.anhang(offen) };
const r2 = meldungenAufraeumen(A, JETZT + 364 * TAG);   // fast ein Jahr später: ohneZeit zählt ab „jetzt“, noch nicht fällig
const nach2 = A.meldungen();
const r3 = meldungenAufraeumen(A, JETZT + 366 * TAG);   // jetzt ist ohneZeit fällig, offene bleiben
const nach3 = A.meldungen();
// Status im Admin setzen und wieder öffnen
const stAdmin = neu("per Admin", "neu");
const s1 = await status(stAdmin, "erledigt");
const zeitErledigt = A.meldungen().find((x) => x.id === stAdmin).statusZeit;
const s2 = await status(stAdmin, "in_arbeit");
const zeitWieder = A.meldungen().find((x) => x.id === stAdmin).statusZeit;
const s3 = await status(stAdmin, "verworfen");
const zeitVerworfen = A.meldungen().find((x) => x.id === stAdmin).statusZeit;
// Planen: läuft sofort einmal, Zeitgeber hält den Prozess nicht am Leben
const planId = neu("Planer", "erledigt", iso(500));
const zg = meldungenAufraeumenPlanen(A, { jetzt: () => JETZT, intervallMs: 3600e3 });
const planWeg = !A.meldungen().some((x) => x.id === planId);
clearInterval(zg);
await new Promise((ok) => server.close(ok));

test("Erledigt vor 366 Tagen (und verworfen vor 400) → gelöscht, Anhang-Datei ebenfalls weg", () => {
  wahr(anhangVorher.alt && anhangVorher.jung && anhangVorher.offen, "Anhänge waren vorher da");
  wahr(!finde(alt) && !finde(altVerworfen), "Meldungen weg");
  wahr(!A.anhang(alt) && !A.anhang(altVerworfen), "Anhänge weg");
  wahr(!existsSync(join(ordner, "meldungen-anhang", alt + ".json")), "Datei weg");
  gleich(r1.geloescht, 2);
});
test("Erledigt vor 364 Tagen → bleibt samt Anhang", () => { wahr(jungNach1.meldung, "Meldung da"); wahr(jungNach1.anhang, "Anhang da"); });
test("Offene Meldungen (neu, in Arbeit) bleiben immer, auch uralt; sie bekommen keine statusZeit", () => {
  wahr(!!finde(offen) && !!finde(inArbeit), "da"); gleich(finde(offen).statusZeit, undefined); wahr(jungNach1.offenAnhang, "Anhang da");
  wahr(nach3.some((x) => x.id === offen) && nach3.some((x) => x.id === inArbeit), "auch nach 2 Jahren");
});
test("Erledigt ohne statusZeit → bekommt „jetzt“, wird nicht sofort gelöscht; zählt erst ab dann", () => {
  gleich(r1.gesetzt, 1); gleich(finde(ohneZeit).statusZeit, new Date(JETZT).toISOString());
  wahr(nach2.some((x) => x.id === ohneZeit), "nach 364 Tagen noch da"); gleich(r2.geloescht, 1, "nur „jung“ (dann 728 Tage alt) fällig");
  wahr(!nach3.some((x) => x.id === ohneZeit), "nach 366 Tagen weg"); gleich(r3.geloescht, 1);
});
test("Status im Admin: erledigt/verworfen merkt die Zeit, jeder andere Status setzt sie zurück", () => {
  gleich([s1, s2, s3], [200, 200, 200]);
  wahr(Math.abs(Date.parse(zeitErledigt) - Date.now()) < 60e3, "erledigt → jetzt");
  gleich(zeitWieder, undefined, "wieder in Arbeit → zurückgesetzt");
  wahr(Math.abs(Date.parse(zeitVerworfen) - Date.now()) < 60e3, "verworfen → jetzt");
});
test("Planer: läuft sofort einmal (löscht Fälliges), Zeitgeber ist unref-fähig", () => { wahr(planWeg, "beim Start aufgeräumt"); wahr(typeof zg.unref === "function"); });

rmSync(ordner, { recursive: true, force: true });
