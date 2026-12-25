// Lokale KI: HTTP-Weg (POST /api/extern/ki-status mit eigenem Schlüssel, Admin-Ansicht) und Admin-Seite
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminHandler } from "../server/admin.js";
import { kiHandler, kiPruefen } from "../server/ki-status.js";

console.log("Lokale KI, HTTP und Admin (tests/ki-status-http.test.js):");
const ordner = mkdtempSync(join(tmpdir(), "skf-ki-")), K = kontoAblage(ordner), A = adminAblage(ordner), SCHL = "nur-ein-testschluessel";
A.adminsSchreiben({ chef: { totp: "ABCDEFGH" } });
A.sitzungenSchreiben({ [createHash("sha256").update("tok").digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });
let jetzt = Date.parse("2026-12-25T18:00:00Z");
const ki = kiHandler(A, { jetzt: () => jetzt }), admin = adminHandler(K, A, { wurzel: ordner, sicher: false, lokaleKi: ki.ansicht });
const server = createServer(async (q, a) => { if (await admin(q, a)) return; if (await ki(q, a)) return; a.writeHead(404).end("{}"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const http = (methode, pfad, kopf = {}, body) => new Promise((ok, nein) => {
  const d = body === undefined ? null : typeof body === "string" ? body : JSON.stringify(body);
  const r = request({ host: "127.0.0.1", port: server.address().port, method: methode, path: pfad, headers: { Host: "localhost:" + server.address().port, "Content-Type": "application/json", ...(d ? { "Content-Length": Buffer.byteLength(d) } : {}), ...kopf } },
    (a) => { let t = ""; a.on("data", (c) => (t += c)); a.on("end", () => { let j = null; try { j = JSON.parse(t); } catch { /* kein JSON */ } ok({ status: a.statusCode, json: j, text: t }); }); });
  r.on("error", nein); if (d) r.write(d); r.end();
});
const senden = (body, schl = SCHL) => http("POST", "/api/extern/ki-status", { Authorization: "Bearer " + schl }, body);
const ansehen = (cookie = "skaldenfeld_admin=tok") => http("GET", "/admin/api/lokale-ki", { Cookie: cookie });
const auftrag = (x = {}) => ({ id: "ki3-1", titel: "Probe", rechner: "ki3", start: jetzt - 60000, fertig: null, ergebnis: null, verlauf: [{ art: "sagt", text: "Geheimer Satz" }], ...x });
const meldung = (...auftraege) => ({ rechner: [{ id: "ki3", zustand: "arbeitet", modell: "M", gruppen: [{ name: "G", karten: [{ name: "RX", last: 50, belegt: 5, gesamt: 8, temperatur: 60, benutzt: true, fehler: null }] }] }], auftraege });

const ohne = await senden(meldung());
A.kiSchluessel();   // Datei fehlt noch: leer, kein Absturz
writeFileSync(join(ordner, "ki-status-schluessel.json"), JSON.stringify({ hash: createHash("sha256").update(SCHL).digest("hex"), an: true }));
const falsch = await senden(meldung(), "falsch"), get = await http("GET", "/api/extern/ki-status"), kaputt = await senden("{kaputt"), gross = await senden(JSON.stringify({ x: "x".repeat(200000) }));
const zwei = await senden(meldung(auftrag(), auftrag({ id: "ki3-2" })));
const lauf = await senden(meldung(auftrag())), sicht1 = await ansehen(), fremd = await ansehen("skaldenfeld_admin=falsch");
const vorher = existsSync(join(ordner, "ki-status.json"));
const fertig = await senden(meldung(auftrag({ fertig: jetzt, verlauf: [] }))); await senden(meldung(auftrag({ fertig: jetzt, ergebnis: "uebernommen", verlauf: [] })));
const sicht2 = await ansehen(), datei = readFileSync(join(ordner, "ki-status.json"), "utf8");
jetzt += 120000; const alt = await ansehen();
const neuStart = kiHandler(A, { jetzt: () => jetzt }).ansicht();
let letzte = 200; for (let i = 0; i < 61; i++) letzte = (await senden(meldung())).status;
writeFileSync(join(ordner, "ki-status-schluessel.json"), JSON.stringify({ hash: createHash("sha256").update(SCHL).digest("hex"), an: false }));
const aus = await senden(meldung());
await new Promise((ok) => server.close(ok));

test("Zugang: ohne oder mit falschem Schlüssel 401, abgeschaltet 403, nur POST, Unsinn 400/413, Bremse 429", () => {
  gleich([ohne.status, falsch.status, get.status, kaputt.status, gross.status, aus.status, letzte].join(), "401,401,405,400,413,403,429");
});
test("Nur ein laufender Auftrag je Rechner", () => gleich(zwei.status, 400));
test("Admin sieht Rechner, laufenden Auftrag mit Text; Fremde nicht", () => {
  gleich(lauf.status, 200); gleich(sicht1.json.laufend[0].verlauf[0].text, "Geheimer Satz"); gleich(sicht1.json.rechner[0].gruppen[0].karten[0].last, 50); gleich(fremd.status, 401);
});
test("Fertige Aufträge mit späterer Bewertung stehen einmal in der Liste und überstehen einen Neustart; Texte nie auf der Platte", () => {
  gleich(fertig.status, 200); wahr(!vorher, "laufende Aufträge schreiben nichts"); gleich(sicht2.json.liste.length, 1); gleich(sicht2.json.liste[0].ergebnis, "uebernommen"); gleich(sicht2.json.heute.uebernommen, 1);
  wahr(!datei.includes("Geheim")); gleich(neuStart.liste.length, 1); gleich(neuStart.laufend.length, 0);
});
test("Nach 90 Sekunden ohne Meldung gilt nichts mehr als laufend", () => { gleich(alt.json.alterS, 120); gleich(alt.json.laufend.length, 0); });
test("Einzelheiten zum laufenden Auftrag: Geprüftes kommt an, Unsinn fällt weg, bei fertigen Aufträgen entfällt alles", () => {
  const d = kiPruefen(meldung(auftrag({ auftrag: "Baue etwas", details: { phase: "schreibt", zeichen: 1200, tempo: 12.5, schaetzung: 600, gerade: "waehlePlatz", code: "a\nb", dateien: [{ name: "src/a.js", zeilen: 84 }, "x"], boese: 1 } })), jetzt).stand.auftraege[0];
  gleich(d.auftrag, "Baue etwas"); gleich(JSON.stringify(d.details), JSON.stringify({ phase: "schreibt", zeichen: 1200, tempo: 12.5, schaetzung: 600, gerade: "waehlePlatz", code: "a\nb", dateien: [{ name: "src/a.js", zeilen: 84 }] }));
  const u = kiPruefen(meldung(auftrag({ details: { phase: "tanzt", schaetzung: -5, dateien: "x", code: 7 } })), jetzt).stand.auftraege[0].details;
  gleich(u.phase, null); gleich(u.schaetzung, null); gleich(u.dateien.length, 0); gleich(u.code, null);
  wahr(!("details" in kiPruefen(meldung(auftrag({ fertig: jetzt, details: { phase: "liest" } })), jetzt).stand.auftraege[0]), "fertige ohne Einzelheiten");
});
test("Admin-Seite: Menüpunkt, Ansicht und Skript passen zusammen, keine lokalen Adressen im öffentlichen Code", () => {
  const h = readFileSync(new URL("../admin/index.html", import.meta.url), "utf8"), j = readFileSync(new URL("../admin/lokale-ki.js", import.meta.url), "utf8"), s = readFileSync(new URL("../server/ki-status.js", import.meta.url), "utf8");
  wahr(h.includes('href="#lokale-ki"') && h.includes('id="ansicht-lokale-ki"') && h.includes('src="lokale-ki.js"'));
  for (const m of j.matchAll(/\$\("([\w-]+)"\)/g)) wahr(h.includes('id="' + m[1] + '"'), "id fehlt: " + m[1]);
  wahr(!/192\.168\.|127\.0\.0\.1/.test(h + j + s));
});
