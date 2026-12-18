// Spielzeiten je Spieler (18.12.2026): Sitzungen mit Beginn und Ende aus den Lebenszeichen, Minuten je Stunde und Wochentag
// (Europa/Wien inkl. Sommerzeit), Aufbewahrung 90 Tage, Admin-Route und Lebenszeichen-Route (/api/puls).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, request } from "node:http";
import { createHash } from "node:crypto";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage, kontoAnlegen, apiHandler, sitzungStarten } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler, nutzungMerken, spielzeiten, wienUhr, minutenJeStunde, sitzungenAufraeumen, SITZUNG_LUECKE } from "../server/admin.js";

console.log("Spielzeiten (Sitzungen, Wärmekarte, Wien-Zeit):");
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const ordner = mkdtempSync(join(tmpdir(), "skf-zeit-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
const M = 60e3, H = 60 * M, T = (iso) => Date.parse(iso);

// Eine Reihe Lebenszeichen: von (ms), bis (ms), alle `schritt` ms
function pulse(name, art, von, bis, schritt = M) { for (let t = von; t <= bis; t += schritt) nutzungMerken(A, name, art, t); }

// ---------- Sitzungen zusammenfassen / trennen ----------
const t0 = T("2026-12-14T18:00:00Z");   // Montag 19:00 Wien (Winterzeit)
pulse("anna", "iPhone", t0, t0 + 20 * M);                         // 20 min am Stück
nutzungMerken(A, "anna", undefined, t0 + 20 * M + 25 * M);      // 25 min später beim Speichern (undefined = Art von vorher): gleiche Sitzung, 25 min Lücke
pulse("anna", "iPhone", t0 + 46 * M, t0 + 50 * M);              // weitere 4 min
pulse("anna", "iPhone", t0 + 90 * M, t0 + 100 * M);             // 40 min Pause → neue Sitzung
pulse("anna", "iPad", t0 + 101 * M, t0 + 105 * M);              // anderes Gerät → eigene Sitzung
const sA = A.nutzung().anna.sitz;
test("Sitzungen: Lebenszeichen innerhalb von 30 min gehören zusammen, danach (oder bei anderer Geräteart) beginnt eine neue", () => {
  gleich(sA.length, 3);
  gleich([sA[0].a, sA[1].a, sA[2].a], ["iPhone", "iPhone", "iPad"]);
  gleich([sA[0].b, sA[0].e], [t0, t0 + 50 * M]);
  gleich([sA[1].b, sA[1].e], [t0 + 90 * M, t0 + 100 * M]);
  gleich([sA[2].b, sA[2].e], [t0 + 101 * M, t0 + 105 * M]);
});
test("Nur aktive Zeit zählt: Lücken über 3 min innerhalb einer Sitzung sind Pausen (Abschnitte), kein Spielen", () => {
  gleich(SITZUNG_LUECKE, 3 * M);
  // 0–20 min (aktiv), dann 25 min Pause (nichts gespielt), ein Speichern bei 45 min und Lebenszeichen bis 50 min (aktiv, zusammenhängend)
  gleich(sA[0].s, [[t0, t0 + 20 * M], [t0 + 45 * M, t0 + 50 * M]]);
  const z = spielzeiten(A, "anna", t0 + 2 * H);
  gleich(z.summeMin, 20 + 5 + 10 + 4, "20 + 5 + 10 + 4 aktive Minuten, nicht 50 + 10 + 4 (die 25 min Pause zählen nicht)");
  gleich(z.sitzungen, 3);
});
test("Bestehende Nutzungszähler bleiben unverändert (Sitzungen je Geräteart, aktive Tage)", () => {
  const n = A.nutzung().anna;
  gleich(n.geraete, { iPhone: 2, iPad: 1 }); gleich(Object.keys(n.tage), ["2026-12-14"]);
});
test("Gegenprobe: ohne bekannte Geräteart (nur Speichern, nie geöffnet) entsteht keine Sitzung; Zeit läuft nie rückwärts", () => {
  nutzungMerken(A, "ohneart", undefined, t0);
  gleich(A.nutzung().ohneart.sitz, undefined);
  nutzungMerken(A, "rueck", "Windows", t0 + 10 * M); nutzungMerken(A, "rueck", "Windows", t0);   // älteres Lebenszeichen danach
  gleich(A.nutzung().rueck.sitz.map((x) => [x.b, x.e]), [[t0 + 10 * M, t0 + 10 * M]]);
});

// ---------- Minuten je Stunde (Stundengrenzen) und Wien-Zeit ----------
test("Minuten je Stunde über Stundengrenzen hinweg: 19:50–20:20 Wien → 10 min in Stunde 19, 20 min in Stunde 20 (Montag)", () => {
  const { gitter, tage } = minutenJeStunde([[T("2026-12-14T18:50:00Z"), T("2026-12-14T19:20:00Z")]], 0, Infinity);
  gleich([gitter[0][19], gitter[0][20]], [10, 20]); gleich(gitter.flat().reduce((a, x) => a + x, 0), 30); gleich(tage, { "2026-12-14": 30 });
});
test("Über Mitternacht: Montag 23:40 – Dienstag 00:20 Wien → Montag Stunde 23 (20 min) und Dienstag Stunde 0 (20 min), zwei verschiedene Tage", () => {
  const { gitter, tage } = minutenJeStunde([[T("2026-12-14T22:40:00Z"), T("2026-12-14T23:20:00Z")]], 0, Infinity);
  gleich([gitter[0][23], gitter[1][0]], [20, 20]); gleich(tage, { "2026-12-14": 20, "2026-12-15": 20 });
});
test("Wochentag und Stunde in Wien: Winterzeit (+1) und Sommerzeit (+2), Wechsel im März und Oktober", () => {
  const w = (iso) => { const u = wienUhr(T(iso)); return [u.wt, u.std, u.min]; };
  gleich(w("2026-12-14T19:30:00Z"), [0, 20, 30], "Mo 20:30 Winter");
  gleich(w("2026-12-14T23:30:00Z"), [1, 0, 30], "Di 00:30 Winter (UTC noch Montag)");
  gleich(w("2026-06-15T20:30:00Z"), [0, 22, 30], "Mo 22:30 Sommer");
  gleich(w("2026-06-14T22:30:00Z"), [0, 0, 30], "Mo 00:30 Sommer (UTC noch Sonntag)");
  gleich(w("2026-03-29T00:30:00Z"), [6, 1, 30], "So 01:30 (kurz vor der Umstellung)");
  gleich(w("2026-03-29T01:30:00Z"), [6, 3, 30], "So 03:30 (Stunde 2 gibt es nicht)");
  gleich(w("2026-10-25T00:30:00Z"), [6, 2, 30], "So 02:30 Sommerzeit");
  gleich(w("2026-10-25T01:30:00Z"), [6, 2, 30], "So 02:30 Winterzeit (Stunde 2 gibt es zweimal)");
  gleich(w("2026-10-25T02:30:00Z"), [6, 3, 30], "So 03:30 Winter");
});
test("Umstellung auf Sommerzeit (29.3.2026): 00:30–02:30 UTC → Stunden 1 (30 min), 3 (60 min), 4 (30 min), nie Stunde 2", () => {
  const { gitter } = minutenJeStunde([[T("2026-03-29T00:30:00Z"), T("2026-03-29T02:30:00Z")]], 0, Infinity);
  gleich([gitter[6][1], gitter[6][2], gitter[6][3], gitter[6][4]], [30, 0, 60, 30]);
});
test("Abschnitt wird auf das Fenster zugeschnitten (von/bis); außerhalb zählt nichts", () => {
  const { gitter } = minutenJeStunde([[T("2026-12-14T18:00:00Z"), T("2026-12-14T20:00:00Z")]], T("2026-12-14T18:30:00Z"), T("2026-12-14T19:15:00Z"));
  gleich(gitter.flat().reduce((a, x) => a + x, 0), 45);
  gleich(minutenJeStunde([[100, 200]], 1e12, 2e12).gitter.flat().reduce((a, x) => a + x, 0), 0);
});

// ---------- Auswertung für den Admin ----------
// 30 Tage Spielen: jeden Tag 19:30–20:30 Wien (Sommerzeit gibt es hier nicht: Dez.), plus am Freitag 22:00–23:00
const jetzt = T("2026-12-18T20:00:00Z");   // Fr 18.12. 21:00 Wien
for (let d = 20; d >= 1; d--) {   // von alt nach neu (Lebenszeichen kommen immer in Zeitreihenfolge)
  const tag = new Date(jetzt - d * 864e5); const ymd = tag.toISOString().slice(0, 10);
  pulse("bert", "Windows", T(ymd + "T18:30:00Z"), T(ymd + "T19:30:00Z"), M);   // 19:30–20:30 Wien
}
pulse("bert", "iPad", T("2026-12-18T20:00:00Z") - 90 * M, T("2026-12-18T20:00:00Z") - 30 * M);   // heute 19:30–20:30 Wien
const z = spielzeiten(A, "bert", jetzt);
test("Auswertung: Wärmekarte (Mo–So × 0–23), Minuten je Feld, Gesamtzeit, Sitzungen, Ø Dauer, meist gespielte Tageszeit", () => {
  gleich(z.wochentage, ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]);
  gleich([z.waerme.length, z.waerme[0].length], [7, 24]);
  const summe = z.waerme.flat().reduce((a, x) => a + x, 0);
  gleich(summe, z.summeMin); gleich(z.summeMin, 21 * 60, "21 Sitzungen à 60 min");
  gleich(z.sitzungen, 21); gleich(z.mittelMin, 60);
  gleich(z.waerme.map((r) => r[19] + r[20]).reduce((a, x) => a + x, 0), 21 * 60, "alles in den Stunden 19 und 20");
  wahr(z.waermeMax >= 30 && z.waermeMax <= 21 * 60, "Maximum " + z.waermeMax);
  gleich(z.tageszeit, "meist abends 19–22 Uhr");
});
test("Auswertung: Balken der letzten 14 Tage (älteste zuerst, 14 Einträge), Heute eingerechnet", () => {
  gleich(z.tage14.length, 14); gleich(z.tage14[13].tag, "2026-12-18"); gleich(z.tage14[0].tag, "2026-12-05");
  gleich(z.tage14[13].min, 60, "heute 60 min"); gleich(z.tage14[12].min, 60); wahr(z.tage14.every((t) => t.min === 60), "jeder Tag 60 min");
});
test("Auswertung: letzte Sitzungen (höchstens 10, neueste zuerst) mit Wochentag, Datum, von–bis (Wien), aktive Minuten, Gerät", () => {
  gleich(z.letzte.length, 10);
  gleich(z.letzte[0], { tag: "2026-12-18", wt: "Fr", von: "19:30", bis: "20:30", min: 60, art: "iPad", b: T("2026-12-18T20:00:00Z") - 90 * M, e: T("2026-12-18T20:00:00Z") - 30 * M });
  gleich([z.letzte[1].tag, z.letzte[1].wt, z.letzte[1].art], ["2026-12-17", "Do", "Windows"]);
});
test("Gegenprobe: Spieler ohne Sitzungen → leere Karte, keine Tageszeit, keine Fehler; Sitzungen älter als 30 Tage zählen nicht in die 30-Tage-Zahlen", () => {
  const leer = spielzeiten(A, "gibtsnicht", jetzt);
  gleich([leer.summeMin, leer.sitzungen, leer.mittelMin, leer.tageszeit, leer.letzte, leer.waermeMax], [0, 0, 0, null, [], 0]);
  const spaeter = spielzeiten(A, "bert", jetzt + 40 * 864e5);
  gleich([spaeter.summeMin, spaeter.sitzungen], [0, 0], "alles älter als 30 Tage");
  gleich(spaeter.letzte.length, 10, "die Liste der letzten Sitzungen zeigt weiterhin die letzten (noch gespeicherten) Sitzungen");
});
test("Tageszeit-Text (meist gespielte Zeit): morgens, mittags, nachmittags, abends, nachts – und ein Fenster über Mitternacht", () => {
  // eine Sitzung am 17.12. (Winterzeit: Wien = UTC + 1); Beginn und Länge in Wien-Zeit
  const ein = (name, std, min, dauer) => { const b = T("2026-12-17T00:00:00Z") + (std * 60 + min - 60) * M; pulse(name, "Mac", b, b + dauer * M); return spielzeiten(A, name, b + 3 * H).tageszeit; };
  gleich(ein("t_morgens", 7, 0, 60), "meist morgens 6–9 Uhr");
  gleich(ein("t_mittags", 12, 0, 60), "meist mittags 11–14 Uhr");
  gleich(ein("t_nachmittags", 15, 0, 60), "meist nachmittags 14–17 Uhr");
  gleich(ein("t_abends", 20, 0, 60), "meist abends 19–22 Uhr");
  gleich(ein("t_nachts", 25, 0, 60), "meist nachts 0–3 Uhr");
  gleich(ein("t_mitternacht", 22, 30, 150), "meist nachts 22–1 Uhr", "22:30–01:00 (Mitte 23 Uhr = nachts)");
});

// ---------- Aufbewahrung 90 Tage ----------
const alt = T("2026-06-01T10:00:00Z");
pulse("carl", "iPhone", alt, alt + 5 * M);                                  // sehr alt
pulse("carl", "iPhone", alt + 80 * 864e5, alt + 80 * 864e5 + 5 * M);        // 80 Tage nach dem alten
pulse("carl", "iPhone", alt + 95 * 864e5, alt + 95 * 864e5 + 5 * M);        // 95 Tage nach dem alten → der sehr alte ist 95 Tage her
test("Aufbewahrung: beim Schreiben fallen Sitzungen über 90 Tage weg (95 Tage alt weg, 15 Tage alt bleibt)", () => {
  gleich(A.nutzung().carl.sitz.map((x) => x.b), [alt + 80 * 864e5, alt + 95 * 864e5]);
});
const aufr = (() => {
  const e = A.nutzung(); const jetzt2 = T("2026-12-18T12:00:00Z");
  e.dora = { geraete: {}, tage: {}, zuletzt: 0, zuletztJe: {}, sitz: [
    { b: jetzt2 - 91 * 864e5, e: jetzt2 - 91 * 864e5 + M, a: "Mac", s: [[jetzt2 - 91 * 864e5, jetzt2 - 91 * 864e5 + M]] },
    { b: jetzt2 - 89 * 864e5, e: jetzt2 - 89 * 864e5 + M, a: "Mac", s: [[jetzt2 - 89 * 864e5, jetzt2 - 89 * 864e5 + M]] }] };
  A.nutzungSchreiben(e);
  return [sitzungenAufraeumen(A, jetzt2), A.nutzung().dora.sitz.length, sitzungenAufraeumen(A, jetzt2)];
})();
test("Tägliches Aufräumen (alle Spieler): 91 Tage alte Sitzung gelöscht, 89 Tage alte bleibt; zweiter Lauf löscht nichts mehr", () => {
  wahr(aufr[0].geloescht >= 1, "mindestens die alte von dora"); gleich(aufr[1], 1); gleich(aufr[2].geloescht, 0);
});

// ---------- HTTP: Lebenszeichen und Admin-Route ----------
let uhr = T("2026-12-18T10:00:00Z");
const api = apiHandler(K, { sicher: false, jetzt: () => uhr, beiPuls: (name, art) => nutzungMerken(A, name, art, uhr) });
const adm = adminHandler(K, A, { wurzel, sicher: false });
const server = createServer(async (req, res) => { if (await adm(req, res)) return; if (await api(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
const http = (methode, pfad, { kopf = {}, body } = {}) => new Promise((ok, nein) => {
  const daten = body !== undefined ? JSON.stringify(body) : null;
  const k = { Host: "localhost:" + port, ...kopf }; if (daten !== null) { k["Content-Type"] = "application/json"; k["Content-Length"] = Buffer.byteLength(daten); }
  const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
    const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(t).toString("utf8")); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j }); });
  });
  r.on("error", nein); if (daten !== null) r.write(daten); r.end();
});
kontoAnlegen(K, "emil", "richtiges-passwort");
const token = sitzungStarten(K, "emil"), cookie = { Cookie: "skaldenfeld_sitzung=" + token, "X-Skaldenfeld": "1" };
const pOhne = await http("POST", "/api/puls", { kopf: { "X-Skaldenfeld": "1" }, body: { geraet: "geraet-12345678", art: "iPad" } });
const pOhneGeraet = await http("POST", "/api/puls", { kopf: cookie, body: { art: "iPad" } });
const pOhneKopf = await http("POST", "/api/puls", { kopf: { Cookie: cookie.Cookie }, body: { geraet: "geraet-12345678", art: "iPad" } });
const p1 = await http("POST", "/api/puls", { kopf: cookie, body: { geraet: "geraet-12345678", art: "iPad" } });
uhr += 60e3; const p2 = await http("POST", "/api/puls", { kopf: cookie, body: { geraet: "geraet-12345678", art: "iPad" } });
uhr += 60e3; await http("POST", "/api/puls", { kopf: cookie, body: { geraet: "geraet-12345678", art: "iPad" } });
test("Lebenszeichen /api/puls: nur angemeldet und mit Kopf (401/403), Gerät nötig (400); jedes Zeichen verlängert die Sitzung", () => {
  gleich(pOhne.status, 401); gleich(pOhneGeraet.status, 400); gleich(pOhneKopf.status, 403); gleich([p1.status, p2.status], [200, 200]);
  const s = A.nutzung().emil.sitz; gleich(s.length, 1); gleich([s[0].a, s[0].e - s[0].b], ["iPad", 120e3]);
});
// Admin
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
const ad = A.admins(); ad.chef.totp = "ABCDEFGH"; A.adminsSchreiben(ad);
A.sitzungenSchreiben({ [createHash("sha256").update("zeit-token").digest("hex")]: { name: "chef", bis: Date.now() + 36e5 } });
const aKopf = { Cookie: "skaldenfeld_admin=zeit-token" };
const rOhne = await http("GET", "/admin/api/spielzeiten?name=anna");
const rOk = await http("GET", "/admin/api/spielzeiten?name=Anna", { kopf: aKopf });
const rUnbekannt = await http("GET", "/admin/api/spielzeiten?name=gibtsnicht", { kopf: aKopf });
const rOhneName = await http("GET", "/admin/api/spielzeiten", { kopf: aKopf });
kontoAnlegen(K, "anna", "richtiges-passwort");
const rKonto = await http("GET", "/admin/api/spielzeiten?name=anna", { kopf: aKopf });
test("Admin-Route /admin/api/spielzeiten?name=…: nur mit Admin-Sitzung (401); unbekannter Spieler oder fehlender Name → 404; bekannter Spieler → Auswertung", () => {
  gleich(rOhne.status, 401); gleich([rOk.status, rUnbekannt.status, rOhneName.status], [404, 404, 404], "anna hat noch kein Konto in K");
  gleich(rKonto.status, 200); gleich(rKonto.json.name, "anna");
  gleich([rKonto.json.waerme.length, rKonto.json.tage14.length, rKonto.json.wochentage.length], [7, 14, 7]);
  gleich(rKonto.json.sitzungen >= 0, true); wahr("summeMin" in rKonto.json && "mittelMin" in rKonto.json && "tageszeit" in rKonto.json && Array.isArray(rKonto.json.letzte));
});

server.close();
rmSync(ordner, { recursive: true, force: true });
