// Englisch – Rahmen des Spiels (Konto, Neuigkeiten, Kampagnenkarte): Server-Fehlertexte je nach Kopf „X-Sprache“,
// neuigkeiten.json mit englischen Feldern, sprache.js (t, tx, spracheFestlegen), Anzeige-Funktionen auf Englisch.
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage, kontoAnlegen, apiHandler, fehlerEnglisch } from "../server/konto.js";
import { t, tx, zahl, SPRACHE, spracheFestlegen, istEnglisch } from "../src/sprache.js";
import { kopfText } from "../src/darstellung/neuigkeiten.js";
import { registrierungPruefen } from "../src/darstellung/konto.js";
import { neueFreischaltungen } from "../src/darstellung/kampagne.js";
import { teilenOrt } from "../src/darstellung/installieren.js";

console.log("Sprache (Rahmen):");

// ---------- sprache.js ----------
test("sprache.js: in Node Deutsch; t/tx/zahl folgen spracheFestlegen", () => {
  gleich(SPRACHE, "de"); wahr(!istEnglisch());
  gleich(t("Bauen", "Build"), "Bauen"); gleich(tx({ name: "Langhaus", name_en: "Longhouse" }, "name"), "Langhaus");
  spracheFestlegen("en");
  try {
    wahr(istEnglisch());
    gleich(t("Bauen", "Build"), "Build"); gleich(t("Bauen"), "Bauen", "ohne Englisch: Deutsch");
    gleich(tx({ name: "Langhaus", name_en: "Longhouse" }, "name"), "Longhouse"); gleich(tx({ name: "Mine" }, "name"), "Mine", "ohne _en: Deutsch");
    gleich(tx({ vorher: ["a"], vorher_en: ["b"] }, "vorher"), ["b"]); gleich(tx(null, "x"), undefined);
    gleich(zahl(1234.5), "1,234.5");
  } finally { spracheFestlegen("de"); }
  gleich(zahl(1234.5).includes(","), true, "Deutsch: Komma als Dezimalzeichen"); gleich(t("Bauen", "Build"), "Bauen");
});

// ---------- neuigkeiten.json ----------
const N = JSON.parse(readFileSync(new URL("../src/daten/neuigkeiten.json", import.meta.url), "utf8"));
test("neuigkeiten.json: jeder Eintrag hat titel_en und gleich lange _en-Listen (nicht leer, nicht Deutsch kopiert)", () => {
  wahr(N.versionen.length > 0); wahr(/englisch/i.test(N._hinweis), "Hinweis zur Pflege der englischen Felder");
  for (const v of N.versionen) {
    wahr(typeof v.titel_en === "string" && v.titel_en.length > 2 && v.titel_en !== v.titel, "titel_en " + v.version);
    for (const k of ["neu", "verbessert", "behoben"]) {
      if (!v[k]) { wahr(!v[k + "_en"], "kein " + k + "_en ohne " + k); continue; }
      wahr(Array.isArray(v[k + "_en"]) && v[k + "_en"].length === v[k].length, k + "_en gleich lang " + v.version);
      v[k + "_en"].forEach((x, i) => wahr(typeof x === "string" && x.length > 10 && x !== v[k][i] && !/[äöüß]/.test(x), k + "_en[" + i + "] " + v.version));
    }
  }
});
test("Neuigkeiten-Kopf: Deutsch unverändert, Englisch „18 Dec 2026, 21:27“", () => {
  const v = { version: "0.7.132", datum: "2026-12-18", uhrzeit: "21:27" };
  gleich(kopfText(v), "Version 0.7.132 · 18.12.2026, 21:27 Uhr");
  spracheFestlegen("en");
  try {
    gleich(kopfText(v), "Version 0.7.132 · 18 Dec 2026, 21:27");
    gleich(kopfText({ version: "1.0.0", datum: "2027-03-05" }), "Version 1.0.0 · 5 Mar 2027", "ohne Uhrzeit");
    gleich(tx(N.versionen[0], "titel"), N.versionen[0].titel_en);
    const mitBehoben = N.versionen.find((x) => (x.behoben || []).length);   // nicht jede Version hat „behoben“
    gleich(tx(mitBehoben, "behoben")[0], mitBehoben.behoben_en[0]);
  } finally { spracheFestlegen("de"); }
});

// ---------- Anzeige-Funktionen ----------
test("Registrierung prüfen: Deutsch wie bisher, Englisch auf Englisch (Gegenprobe)", () => {
  const d = registrierungPruefen({ name: "ab", email: "x", passwort: "1", agb: false });
  gleich(d.text, "Der Spielername braucht 3 bis 20 Zeichen.");
  spracheFestlegen("en");
  try {
    gleich(registrierungPruefen({ name: "ab" }).text, "Your player name needs 3 to 20 characters.");
    gleich(registrierungPruefen({ name: "Jörg", email: "kaputt", passwort: "x" }).text, "Please enter a valid email address.");
    gleich(registrierungPruefen({ name: "Jörg", email: "a@b.de", passwort: "x" }).text, "Your password needs at least 8 characters.");
    gleich(registrierungPruefen({ name: "Jörg", email: "a@b.de", passwort: "12345678" }).feld, "agb");
  } finally { spracheFestlegen("de"); }
});
test("Freischaltungen und Teilen-Ort: Deutsch unverändert, Englisch mit tx()/t()", () => {
  const D = { gebaeude: { langhaus: { icon: "🏠", name: "Langhaus", name_en: "Longhouse" } } };
  gleich(neueFreischaltungen(D, {}, { langhaus: 1 })[0].name, "Langhaus");
  gleich(teilenOrt("", true, false), "oben rechts (Safari)");
  spracheFestlegen("en");
  try {
    gleich(neueFreischaltungen(D, {}, { langhaus: 1 })[0].name, "Longhouse");
    gleich(teilenOrt("", true, false), "top right (Safari)"); gleich(teilenOrt("", false, true), "in the bar at the bottom");
  } finally { spracheFestlegen("de"); }
});

// ---------- Server: Fehlertexte je nach Kopf ----------
const ordner = mkdtempSync(join(tmpdir(), "skf-sprache-"));
const K = kontoAblage(ordner);
kontoAnlegen(K, "vorhanden", "passwort-vorhanden");
const api = apiHandler(K, { sicher: false });
const server = createServer(async (req, res) => { if (await api(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
function http(methode, pfad, { kopf = {}, body } = {}) {
  return new Promise((ok, nein) => {
    const daten = body !== undefined ? JSON.stringify(body) : null;
    const k = { ...kopf }; if (daten !== null) { k["Content-Type"] = "application/json"; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const teile = []; res.on("data", (c) => teile.push(c));
      res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(teile).toString("utf8")); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
}
const X = { "X-Skaldenfeld": "1" }, XE = { ...X, "X-Sprache": "en" }, XD = { ...X, "X-Sprache": "de" };
const anm = (kopf, ip, passwort = "falsch-falsch") => http("POST", "/api/anmelden", { kopf: { ...kopf, "X-Forwarded-For": ip }, body: { name: "vorhanden", passwort } });
const a1 = await anm(XE, "10.9.0.1"), a2 = await anm(X, "10.9.0.2"), a3 = await anm(XD, "10.9.0.3");
const ich1 = await http("GET", "/api/ich", { kopf: { "X-Sprache": "en-GB" } }), ich2 = await http("GET", "/api/ich");
const reg = (kopf, extra) => http("POST", "/api/registrieren", { kopf: { ...kopf, "X-Forwarded-For": "10.9.1." + Math.floor(Math.random() * 200) }, body: { name: "Jörg", passwort: "geheim-1234", email: "j@beispiel.test", agb: true, datenschutz: true, website: "", ...extra } });
// ohne Rätsel kommt zuerst die Sicherheitsprüfung – deren Text ist ebenfalls zweisprachig
const r1 = await reg(XE), r2 = await reg(X);
test("Server: Fehlertexte mit „X-Sprache: en“ englisch, ohne Kopf oder mit „de“ deutsch (Feld-Codes bleiben)", () => {
  gleich(a1.status, 401); gleich(a1.json.fehler, "Wrong name or password.");
  gleich(a2.json.fehler, "Name oder Passwort falsch."); gleich(a3.json.fehler, "Name oder Passwort falsch.");
  gleich(ich1.json.fehler, "Not logged in", "en-GB zählt als Englisch"); gleich(ich2.json.fehler, "Nicht angemeldet");
  gleich(a2.status, 401);
  gleich(r1.status, 400); gleich(r1.json.feld, "raetsel"); wahr(/security check/.test(r1.json.fehler), r1.json.fehler);
  gleich(r2.json.feld, "raetsel"); gleich(r2.json.fehler, "Die Sicherheitsprüfung ist abgelaufen oder fehlgeschlagen – bitte versuch es noch einmal.");
  gleich(r1.json.grund, r2.json.grund, "grund-Code unabhängig von der Sprache");
});
const verboten = await http("POST", "/api/anmelden", { kopf: { "X-Sprache": "en" }, body: {} }), verbotenDe = await http("POST", "/api/anmelden", { body: {} });
test("Server: Anfrage ohne X-Skaldenfeld wird weiter abgelehnt, „Nicht erlaubt“ zweisprachig", () => { gleich(verboten.status, 403); gleich(verboten.json.fehler, "Not allowed"); gleich(verbotenDe.status, 403); gleich(verbotenDe.json.fehler, "Nicht erlaubt"); });
test("fehlerEnglisch: Texte mit Zahlen, unbekannte Texte bleiben", () => {
  gleich(fehlerEnglisch("Das Passwort braucht mindestens 8 Zeichen."), "Your password needs at least 8 characters.");
  gleich(fehlerEnglisch("Zu viele Fehlversuche – bitte in 15 Minuten noch einmal versuchen."), "Too many failed attempts – please try again in 15 minutes.");
  gleich(fehlerEnglisch("Zu viele Fehlversuche – bitte in 1 Minute noch einmal versuchen."), "Too many failed attempts – please try again in 1 minute.");
  gleich(fehlerEnglisch("Zu viele Fehlversuche – bitte in einem Moment noch einmal versuchen."), "Too many failed attempts – please try again in a moment.");
  gleich(fehlerEnglisch("Der Name ist schon vergeben."), "That name is already taken.");
  gleich(fehlerEnglisch("Irgendwas Neues"), "Irgendwas Neues");
});
server.close();
