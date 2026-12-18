// Mitschauen (server/lauf.js): Läufe, Rechte, Ablauf, Größengrenze, Zuschauer – reine Logik und echter HTTP-Weg mit Wegwerf-Ordner
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, request } from "node:http";
import { createHash } from "node:crypto";
import { test, gleich, wahr } from "./pruef.js";
import { laufVerwaltung, laufHandler, darfLaufAnlegen, echteSpielseite, CODE_ALPHABET, CODE_MUSTER, ABLAUF_MS, MAX_STAND, MAX_EREIGNISSE, STAND_BEHALTEN_MS } from "../server/lauf.js";
import { kontoAblage, kontoAnlegen, sitzungStarten, testKontoSetzen } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler } from "../server/admin.js";

console.log("Mitschauen (server/lauf.js):");

const GERAET_A = "geraet-iphone-0001", GERAET_B = "geraet-ipad-00002";
const stand = (n = 1, extra = {}) => ({ spielzeit: 12.34, stand: "{\"zeit\":" + n + "}", kamera: { x: 10, y: 20, zoom: 1.5, rel: 2 }, tempo: 4, absicht: "Schmiede bauen", ...extra });

// ---------- Vorab (der Testlauf ist synchron): echter Server mit dem Handler ----------
const ordner = mkdtempSync(join(tmpdir(), "skf-lauf-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
kontoAnlegen(K, "normal", "passwort-normal"); kontoAnlegen(K, "tester", "passwort-tester"); testKontoSetzen(K, "tester", true);
const cookieNormal = "skaldenfeld_sitzung=" + sitzungStarten(K, "normal"), cookieTester = "skaldenfeld_sitzung=" + sitzungStarten(K, "tester");
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const adminToken = "admin-token-test", adminCookie = "skaldenfeld_admin=" + adminToken;
A.sitzungenSchreiben({ [createHash("sha256").update(adminToken).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });

let zeit = Date.now();
const verw = laufVerwaltung({ jetzt: () => zeit });
const verwEcht = laufVerwaltung({ jetzt: () => zeit });
const testApi = laufHandler(K, verw, { sicher: false });
const echtApi = laufHandler(K, verwEcht, { sicher: true });
const adminApi = adminHandler(K, A, { wurzel: ordner, laeufe: verw, sicher: false });
const server = createServer(async (req, res) => {
  if (req.url.startsWith("/echt/")) { req.url = req.url.slice(5); if (await echtApi(req, res)) return; }
  else { if (await testApi(req, res)) return; if (await adminApi(req, res)) return; }
  res.writeHead(404).end("?");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
function http(methode, pfad, { kopf = {}, body, roh } = {}) {
  return new Promise((ok, nein) => {
    const daten = roh !== undefined ? roh : body !== undefined ? JSON.stringify(body) : null;
    const k = { Host: "localhost:" + port, ...kopf }; if (daten !== null) { k["Content-Type"] = "application/json"; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(t).toString("utf8")); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
}
const X = { "X-Skaldenfeld": "1" };
const anlegen = await http("POST", "/api/lauf", { kopf: X, body: { mission: "m1_ankunft" } });
const code = anlegen.json?.code, schluessel = anlegen.json?.schreibschluessel;
const ohneKopf = await http("POST", "/api/lauf", { body: { mission: "m1_ankunft" } });
const ohneSchluessel = await http("PUT", "/api/lauf/" + code + "/stand", { kopf: X, body: stand() });
const falscherSchluessel = await http("PUT", "/api/lauf/" + code + "/stand", { kopf: { ...X, "X-Lauf-Schluessel": "falsch" }, body: stand() });
const ersterStand = await http("PUT", "/api/lauf/" + code + "/stand", { kopf: { ...X, "X-Lauf-Schluessel": schluessel }, body: stand(1) });
const ereignis = await http("POST", "/api/lauf/" + code + "/ereignis", { kopf: { ...X, "X-Lauf-Schluessel": schluessel }, body: { ereignisse: [{ art: "zeiger", fx: 0.5, fy: 0.25, kx: 3, ky: 4 }, { art: "absicht", text: "Mine bauen" }, { art: "boese", x: 1 }] } });
const ereignisOhne = await http("POST", "/api/lauf/" + code + "/ereignis", { kopf: X, body: { ereignisse: [{ art: "klick", fx: 0.1, fy: 0.1 }] } });
const lesen1 = await http("GET", "/api/lauf/" + code + "?geraet=" + GERAET_A + "&art=iPhone");
const lesen2 = await http("GET", "/api/lauf/" + code + "?seit=0&stand=" + lesen1.json?.standNr + "&geraet=" + GERAET_B + "&art=iPad");
const lesenKlein = await http("GET", "/api/lauf/" + code.toLowerCase() + "?seit=1&stand=0&geraet=" + GERAET_A + "&art=iPhone");
const lesenFalsch = await http("GET", "/api/lauf/ABC0O1");
const diag = await http("POST", "/api/lauf/" + code + "/diagnose", { kopf: X, body: { geraet: GERAET_A, art: "iPhone", dSpielzeit: -3.5, dEinheiten: 2, dGebaeude: 1 } });
// zu große Körper: der Server leert den Körper und antwortet sauber mit 413 (nicht mit Verbindungsabbruch)
const gross = await http("PUT", "/api/lauf/" + code + "/stand", { kopf: { ...X, "X-Lauf-Schluessel": schluessel }, body: stand(2, { stand: "x".repeat(MAX_STAND + 10) }) });
const grossKoerper = await http("PUT", "/api/lauf/" + code + "/stand", { kopf: { ...X, "X-Lauf-Schluessel": schluessel }, body: stand(2, { stand: "x".repeat(MAX_STAND + 200 * 1024) }) });
const grossGrenze = await http("PUT", "/api/lauf/" + code + "/stand", { kopf: { ...X, "X-Lauf-Schluessel": schluessel }, body: stand(3, { stand: "y".repeat(MAX_STAND - 100) }) });
const nachGross = await http("GET", "/api/lauf/" + code + "?stand=0");
const adminOhne = await http("GET", "/admin/api/laeufe");
const adminListe = await http("GET", "/admin/api/laeufe", { kopf: { Cookie: adminCookie } });
// echter Server (Secure-Cookie): nur Testkonten, der Host-Kopf zählt dort nicht
const echtAnonym = await http("POST", "/echt/api/lauf", { kopf: X, body: { mission: "m1_ankunft" } });
const echtNormal = await http("POST", "/echt/api/lauf", { kopf: { ...X, Cookie: cookieNormal }, body: { mission: "m1_ankunft" } });
const echtTester = await http("POST", "/echt/api/lauf", { kopf: { ...X, Cookie: cookieTester }, body: { mission: "m1_ankunft" } });
const echtHostGefaelscht = await http("POST", "/echt/api/lauf", { kopf: { ...X, Host: "localhost" }, body: { mission: "m1_ankunft" } });
const beenden = await http("POST", "/api/lauf/" + code + "/ende", { kopf: { ...X, "X-Lauf-Schluessel": schluessel }, body: {} });
const nachEnde = await http("PUT", "/api/lauf/" + code + "/stand", { kopf: { ...X, "X-Lauf-Schluessel": schluessel }, body: stand(4) });
const lesenEnde = await http("GET", "/api/lauf/" + code);
server.close();

// ---------- Codes ----------
test("Code: 6 Zeichen aus einem Alphabet ohne 0/O/1/I, zufällig und eindeutig", () => {
  wahr(!/[01OI]/.test(CODE_ALPHABET), "kein 0 O 1 I im Alphabet");
  gleich(CODE_ALPHABET.length, 32);
  const alle = new Set();
  for (let r = 0; r < 12; r++) {   // je Verwaltung höchstens 20 gleichzeitige Läufe
    const v = laufVerwaltung({ jetzt: () => 1 });
    for (let i = 0; i < 20; i++) { const x = v.anlegen({ mission: "m1_ankunft", konto: "k" + (i % 5) + "x" }); wahr(x.ok, "angelegt"); wahr(CODE_MUSTER.test(x.code), "Format " + x.code); alle.add(x.code); }
  }
  wahr(alle.size >= 238, "praktisch keine Doppelten (" + alle.size + " von 240)");
  wahr(!/[01OI]/.test([...alle].join("")), "nie 0/O/1/I");
  const a = laufVerwaltung().anlegen({ mission: "m1_ankunft" }), b = laufVerwaltung().anlegen({ mission: "m1_ankunft" });
  wahr(a.schreibschluessel.length >= 24 && a.schreibschluessel !== b.schreibschluessel, "geheimer Schreibschlüssel, je Lauf anders");
  gleich(laufVerwaltung().anlegen({ mission: "../x" }).code, 400, "ungültige Mission");
});
test("HTTP: Lauf anlegen gibt { code, schreibschluessel }; ohne Kopf X-Skaldenfeld 403", () => {
  gleich(anlegen.status, 200); wahr(CODE_MUSTER.test(code), "Code " + code); wahr(typeof schluessel === "string" && schluessel.length >= 24);
  gleich(ohneKopf.status, 403);
});

// ---------- Rechte ----------
test("Anlegen: Testserver jeder; echte Seite nur angemeldetes Testkonto (Server prüft selbst, Host-Kopf zählt auf dem echten Server nicht)", () => {
  wahr(echteSpielseite("spiel.skaldenfeld.com") && echteSpielseite("SkaldenFeld.com:443") && !echteSpielseite("localhost:8137") && !echteSpielseite("meinskaldenfeld.org"));
  wahr(darfLaufAnlegen({ host: "localhost:8137" }).ok, "localhost");
  wahr(darfLaufAnlegen({ host: "pc.tail1234.ts.net" }).ok, "Tailscale");
  gleich(darfLaufAnlegen({ host: "spiel.skaldenfeld.com" }).code, 401, "echte Seite ohne Anmeldung");
  gleich(darfLaufAnlegen({ host: "spiel.skaldenfeld.com", konto: "x", test: false }).code, 403, "normales Konto");
  gleich(darfLaufAnlegen({ host: "spiel.skaldenfeld.com", konto: "x", test: "ja" }).code, 403, "nur echtes true");
  wahr(darfLaufAnlegen({ host: "spiel.skaldenfeld.com", konto: "x", test: true }).ok, "Testkonto");
  gleich(darfLaufAnlegen({ host: "localhost", sicher: true }).code, 401, "Server mit Secure-Cookie: Host-Kopf egal");
  wahr(darfLaufAnlegen({ host: "localhost", sicher: true, konto: "x", test: true }).ok);
  gleich(echtAnonym.status, 401); gleich(echtNormal.status, 403); gleich(echtTester.status, 200, "Testkonto über HTTP");
  gleich(echtHostGefaelscht.status, 401, "gefälschter Host-Kopf hilft auf dem echten Server nicht");
});
test("Schreiben nur mit Schreibschlüssel: ohne oder falsch 403, richtig 200", () => {
  gleich(ohneSchluessel.status, 403, "Stand ohne Schlüssel"); gleich(falscherSchluessel.status, 403, "Stand mit falschem Schlüssel");
  gleich(ereignisOhne.status, 403, "Ereignis ohne Schlüssel");
  gleich(ersterStand.status, 200); gleich(ersterStand.json.nr, 1);
  gleich(ereignis.status, 200); gleich(ereignis.json.angenommen, 2, "unbekannte Art wird verworfen");
  const v = laufVerwaltung();
  const { code: c, schreibschluessel: s } = v.anlegen({ mission: "m1_ankunft" });
  gleich(v.schreibeStand(c, "", stand()).code, 403); gleich(v.schreibeStand(c, "x", stand()).code, 403);
  gleich(v.schreibeEreignisse(c, "x", []).code, 403); gleich(v.beenden(c, "x").code, 403, "Beenden nur mit Schlüssel");
  gleich(v.schreibeStand("ZZZZZZ", s, stand()).code, 404, "unbekannter Lauf");
  wahr(v.schreibeStand(c, s, stand()).ok);
});

// ---------- Ablauf ----------
test("Ablauf: nach 30 min ohne Lebenszeichen endet der Lauf; Stand/Ereignisse des Leiters verlängern ihn", () => {
  let t = 1000000; const v = laufVerwaltung({ jetzt: () => t });
  const a = v.anlegen({ mission: "m1_ankunft", konto: "k" }), b = v.anlegen({ mission: "m2", konto: "k" });
  gleich(v.anzahl(), 2);
  t += 29 * 60e3; wahr(v.schreibeStand(a.code, a.schreibschluessel, stand()).ok, "nach 29 min noch da");
  t += 29 * 60e3;   // a hat vor 29 min ein Lebenszeichen gegeben, b seit 58 min nicht
  gleich(v.lesen(a.code).ende, null, "a lebt"); wahr(v.lesen(b.code).ende !== null, "b ist abgelaufen");
  gleich(v.lesen(b.code).ende.grund.startsWith("Zeit abgelaufen"), true);
  gleich(v.schreibeStand(b.code, b.schreibschluessel, stand()).code, 410, "abgelaufener Lauf nimmt nichts mehr an");
  wahr(v.schreibeEreignisse(a.code, a.schreibschluessel, [{ art: "tempo", tempo: 2 }]).ok);
  t += ABLAUF_MS - 1000; gleich(v.lesen(a.code).ende, null, "knapp unter 30 min nach dem letzten Ereignis");
  t += 2000; wahr(v.lesen(a.code).ende, "über 30 min");
  wahr(v.lesen(a.code).stand, "der Endstand liegt für Nachzügler noch bereit");
  t += STAND_BEHALTEN_MS; gleich(v.lesen(a.code).stand, null, "nach 10 min wird der Spielstand-Text freigegeben (Speicher)");
  t += 3 * 3600e3; gleich(v.lesen(a.code).code, 404, "beendete Läufe verschwinden nach einigen Stunden ganz");
  gleich(v.liste().length, 0);
  // Zuschauer-Anfragen allein halten einen verwaisten Lauf nicht am Leben
  const c = v.anlegen({ mission: "m1" }); for (let i = 0; i < 8; i++) { t += 5 * 60e3; v.lesen(c.code, { geraet: GERAET_A }); }
  wahr(v.liste()[0].ende, "trotz Zuschauer nach 40 min beendet");
});

// ---------- Größe ----------
test("Größengrenze: Schnappschuss über 3 MB → 413 (Text und Körper), der Lauf bleibt benutzbar", () => {
  const v = laufVerwaltung(), { code: c, schreibschluessel: s } = v.anlegen({ mission: "m1_ankunft" });
  gleich(v.schreibeStand(c, s, stand(1, { stand: "x".repeat(MAX_STAND + 1) })).code, 413);
  wahr(v.schreibeStand(c, s, stand(1, { stand: "x".repeat(MAX_STAND) })).ok, "genau 3 MB geht");
  gleich(v.schreibeStand(c, s, stand(1, { stand: "" })).code, 400, "leer"); gleich(v.schreibeStand(c, s, stand(1, { spielzeit: "abc" })).code, 400, "Spielzeit fehlt");
  gleich(gross.status, 413, "über HTTP: 413 statt Verbindungsabbruch"); gleich(grossKoerper.status, 413, "Körper über der Grenze: 413 statt Verbindungsabbruch");
  gleich(grossGrenze.status, 200, "knapp unter 3 MB geht über HTTP");
  gleich(nachGross.status, 200, "Server lebt weiter");
});

// ---------- Lesen / Zuschauer ----------
test("Lesen: Schnappschuss nur wenn neuer als der eigene, Ereignisse seit Nr, beim ersten Mal keine alten Ereignisse", () => {
  gleich(lesen1.status, 200); gleich(lesen1.json.mission, "m1_ankunft"); gleich(lesen1.json.stand.stand, "{\"zeit\":1}"); gleich(lesen1.json.stand.tempo, 4);
  gleich(lesen1.json.stand.absicht, "Schmiede bauen"); gleich(lesen1.json.stand.kamera.rel, 2); gleich(lesen1.json.ereignisse, [], "erster Abruf ohne seit: keine alten Ereignisse");
  gleich(lesen1.json.ereignisNr, 2);
  gleich(lesen2.json.stand, null, "eigener Stand ist schon aktuell"); gleich(lesen2.json.ereignisse.map((e) => e.art), ["zeiger", "absicht"]);
  gleich(lesen2.json.ereignisse[0], { nr: 1, zeit: lesen2.json.ereignisse[0].zeit, art: "zeiger", fx: 0.5, fy: 0.25, kx: 3, ky: 4 });
  gleich(lesenKlein.json.ereignisse.map((e) => e.nr), [2], "nur Ereignisse nach Nr 1; Code auch klein geschrieben"); wahr(lesenKlein.json.stand, "Stand 0 < 1 → neuer Stand kommt mit");
  gleich(lesenFalsch.status, 404);
  gleich(JSON.stringify(lesen1.json).includes(schluessel), false, "der Schreibschlüssel kommt nie bei Zuschauern an");
  const v = laufVerwaltung(), { code: c, schreibschluessel: s } = v.anlegen({ mission: "m1_ankunft" });
  for (let i = 0; i < MAX_EREIGNISSE + 50; i++) v.schreibeEreignisse(c, s, [{ art: "tempo", tempo: i % 5 }]);
  gleich(v.lesen(c, { seit: 0 }).ereignisse.length, MAX_EREIGNISSE, "nur die letzten 200 bleiben"); gleich(v.lesen(c, { seit: 0 }).ereignisse[0].nr, 51);
  gleich(v.lesen(c, { seit: MAX_EREIGNISSE + 49 }).ereignisse.map((e) => e.nr), [MAX_EREIGNISSE + 50]);
  gleich(v.schreibeEreignisse(c, s, Array.from({ length: 100 }, () => ({ art: "tempo", tempo: 1 }))).angenommen, 40, "höchstens 40 je Anfrage");
  wahr(v.schreibeEreignisse(c, s, [{ art: "kamera", x: 1, y: 2, rel: 3 }, { art: "bot", an: true, stil: "schnell" }, { art: "klick", fx: 2, fy: 0 }, { art: "tempo", tempo: 99 }, { art: "absicht", text: "a\nb".repeat(400) }]).angenommen === 3, "Wertebereiche werden geprüft");
  gleich(v.lesen(c, { seit: v.lesen(c).ereignisNr - 3 }).ereignisse.pop().text.length, 200, "Absicht-Text gekürzt");
  // Fenster spiegeln + Knopf-Anker (18.12.2026): „platz“ (nicht „nr“ – das ist die Ereignisnummer)
  const vor = v.lesen(c).ereignisNr;
  gleich(v.schreibeEreignisse(c, s, [{ art: "auswahl", typ: "bauplatz", id: "espenwald", platz: 2 }, { art: "auswahl", typ: null },
    { art: "auswahl", typ: "boese", id: "x" }, { art: "klick", fx: 0.5, fy: 0.5, knopf: "bauen:haus", ort: "b-neu" }]).angenommen, 4);
  const neu = v.lesen(c, { seit: vor }).ereignisse;
  gleich([neu[0].typ, neu[0].id, neu[0].platz, neu[0].nr], ["bauplatz", "espenwald", 2, vor + 1], "Auswahl mit Platz, eigene Ereignisnummer bleibt");
  gleich([neu[1].typ, neu[2].typ], [null, null], "Schließen bzw. unbekannte Art → kein Fenster");
  gleich([neu[3].knopf, neu[3].ort], ["bauen:haus", "b-neu"], "Knopf-Anker beim Klick");
});
test("Zuschauer: je Gerät gezählt (zuletzt gesehen), Gerätearten, Prüfwert-Diagnose; Admin-Liste", () => {
  let t = 5000000; const v = laufVerwaltung({ jetzt: () => t });
  const { code: c, schreibschluessel: s } = v.anlegen({ mission: "m7_eis", konto: "tester" });
  v.schreibeStand(c, s, stand());
  v.lesen(c, { geraet: GERAET_A, art: "iPhone" }); v.lesen(c, { geraet: GERAET_A, art: "iPhone" }); v.lesen(c, { geraet: GERAET_B, art: "iPad" }); v.lesen(c, { art: "iPad" });
  let e = v.liste()[0];
  gleich(e.zuschauer, 2, "zwei Geräte, auch bei vielen Abfragen; ohne Kennung zählt keiner"); gleich(e.geraete, { iPhone: 1, iPad: 1 });
  gleich([e.code, e.mission, e.konto, e.beginn, e.letzterStand, e.spielzeit, e.tempo, e.absicht], [c, "m7_eis", "tester", 5000000, 5000000, 12.3, 4, "Schmiede bauen"]);
  gleich(e.abweichung, null);
  wahr(v.diagnose(c, { geraet: GERAET_A, art: "iPhone", dSpielzeit: -3.5, dEinheiten: 2, dGebaeude: 1 }).ok);
  v.diagnose(c, { geraet: GERAET_B, art: "iPad", dSpielzeit: 1, dEinheiten: -5, dGebaeude: 0 });
  gleich(v.liste()[0].abweichung, { n: 2, maxSpielzeit: 3.5, maxEinheiten: 5, maxGebaeude: 1, mittelSpielzeit: 2.3 });
  gleich(v.diagnose(c, { geraet: "kurz", dSpielzeit: 0, dEinheiten: 0, dGebaeude: 0 }).code, 400); gleich(v.diagnose("ZZZZZZ", { geraet: GERAET_A, dSpielzeit: 0, dEinheiten: 0, dGebaeude: 0 }).code, 404);
  t += 16e3; gleich(v.liste()[0].zuschauer, 0, "nach 15 s ohne Abfrage schaut keiner mehr zu");
  gleich(diag.status, 200); gleich(lesen2.status, 200);
});
test("Beenden: nur mit Schlüssel; danach 410 beim Schreiben, Zuschauer sehen ende; bleibt kurz in der Admin-Liste", () => {
  gleich(beenden.status, 200); gleich(nachEnde.status, 410); gleich(lesenEnde.json.ende.grund, "Vom Leiter beendet"); wahr(lesenEnde.json.stand, "Endstand noch da");
  const v = laufVerwaltung(), a = v.anlegen({ mission: "m1" });
  wahr(v.beenden(a.code, a.schreibschluessel, "Missionsende").ok);
  gleich(v.liste()[0].ende.grund, "Missionsende"); gleich(v.anzahl(), 0);
});
test("Grenzen: höchstens 20 Läufe gleichzeitig, 5 je Konto", () => {
  const v = laufVerwaltung();
  for (let i = 0; i < 5; i++) wahr(v.anlegen({ mission: "m1", konto: "a" }).ok);
  gleich(v.anlegen({ mission: "m1", konto: "a" }).code, 429, "6. Lauf desselben Kontos");
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) wahr(v.anlegen({ mission: "m1", konto: "k" + i }).ok);
  gleich(v.anlegen({ mission: "m1", konto: "neu" }).code, 429, "21. Lauf insgesamt");
});

// ---------- Admin ----------
test("Admin-Route GET /admin/api/laeufe: nur angemeldet; Liste mit Code, Mission, Konto, Beginn, letztem Stand, Zuschauern, Abweichung", () => {
  gleich(adminOhne.status, 401);
  gleich(adminListe.status, 200);
  const e = adminListe.json.laeufe.find((x) => x.code === code);
  wahr(e, "Lauf in der Liste");
  gleich(e.mission, "m1_ankunft"); gleich(e.konto, null, "Testserver ohne Anmeldung"); wahr(e.beginn > 0 && e.letzterStand > 0);
  gleich(e.zuschauer, 2); gleich(e.geraete, { iPhone: 1, iPad: 1 }); gleich(e.abweichung.maxEinheiten, 2); gleich(e.abweichung.maxSpielzeit, 3.5);
  gleich(JSON.stringify(adminListe.json).includes(schluessel), false, "Schreibschlüssel nie in der Admin-Liste");
  wahr(!("stand" in e && typeof e.stand === "string"), "kein Spielstand-Text in der Liste");
});
