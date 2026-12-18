// Selbst-Registrierung als Alpha-Tester (server/konto.js: POST /api/registrieren) – echter HTTP-Weg mit Wegwerf-Ordner,
// dazu die Prüfungen im Browser-Teil (src/darstellung/konto.js) und die Anzeige im Admin (server/admin.js).
// Die Konten landen NIE in kontodaten/, sondern in einem temporären Ordner.
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage, kontoAnlegen, apiHandler, registrierBremse, kontoSperren, passwortPruefen } from "../server/konto.js";
import { adminAblage, spielerListe, uebersicht } from "../server/admin.js";
import { raetselLoesenSync } from "../src/logik/raetsel.js";

console.log("Registrierung (Alpha-Tester):");
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const ordner = mkdtempSync(join(tmpdir(), "skf-reg-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
kontoAnlegen(K, "vorhanden", "passwort-vorhanden");

// Uhr des Servers: echte Zeit plus ein einstellbarer Versatz (Test-Sprünge). Echt läuft sie mit, weil der Browser-Teil unten
// wirklich 3 s auf die Mindestzeit des Rechenrätsels wartet. Das Rätsel läuft hier mit niedriger Schwierigkeit (schnelle Tests).
let versatz = 0;
const uhr = () => Date.now() + versatz;
const api = apiHandler(K, { sicher: false, jetzt: uhr, registrierBremse: registrierBremse(uhr), raetselOptionen: { bits: 4, teile: 2 } });
const server = createServer(async (req, res) => { if (await api(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
function http(methode, pfad, { kopf = {}, body, roh } = {}) {
  return new Promise((ok, nein) => {
    const daten = roh !== undefined ? roh : body !== undefined ? JSON.stringify(body) : null;
    const k = { Host: "localhost:" + port, ...kopf }; if (daten !== null) { k["Content-Type"] = "application/json"; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(t).toString("utf8")); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j, cookie: (res.headers["set-cookie"] || [])[0] || "" }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
}
const X = { "X-Skaldenfeld": "1" };
let ipNr = 0;
const neueIp = () => "10.1.0." + (++ipNr);
const gut = (extra = {}) => ({ name: "Jörg Eisen", passwort: "geheim-1234", email: "Joerg@Beispiel.test", agb: true, datenschutz: true, neuigkeiten: false, website: "", ...extra });
// Rätsel holen, lösen (niedrige Schwierigkeit), 3,1 s Server-Uhr vorspulen (Mindestzeit) – wie ein echter Browser nach dem Ausfüllen
export async function raetselHolenUndLoesen(ip) {
  const g = await http("GET", "/api/registrieren/raetsel", { kopf: { "X-Forwarded-For": ip } });
  const l = raetselLoesenSync(g.json); versatz += 3100;
  return { token: g.json.token, loesung: l.loesung };
}
// raetsel: "auto" = frisch holen und lösen, null = ohne Rätsel senden, Objekt = genau das senden
const reg = async (body, ip = neueIp(), kopf = {}, raetsel = "auto") => {
  const r = raetsel === "auto" ? await raetselHolenUndLoesen(ip) : raetsel;
  return http("POST", "/api/registrieren", { kopf: { ...X, "X-Forwarded-For": ip, ...kopf }, body: r ? { ...body, raetsel: r } : body });
};

// Browser-Ersatz für src/darstellung/konto.js (localStorage, fetch mit Cookie-Topf), siehe unten „Lokaler Spielstand“
// Browser-Ersatz: localStorage und fetch (mit Cookie-Topf) für src/darstellung/konto.js
const ls = new Map();
globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k), key: (i) => [...ls.keys()][i] ?? null, get length() { return ls.size; } };
let topf = "";
globalThis.fetch = async (url, o = {}) => {
  const r = await http(o.method || "GET", url, { kopf: { ...(o.headers || {}), "X-Forwarded-For": "10.7.7.7", Cookie: topf }, roh: o.body });
  if (r.cookie) topf = r.cookie.split(";")[0];
  return { ok: r.status < 400, status: r.status, json: async () => r.json || {} };
};
Object.defineProperty(globalThis, "crypto", { value: (await import("node:crypto")).webcrypto, configurable: true });
const { registrieren, angemeldet, angemeldetAnzeige, abmelden, speicher, kontoStart, registrierungPruefen, kontoPflicht } = await import("../src/darstellung/konto.js");
// ---------- Vorab (der Testlauf ist synchron) ----------
const ok1 = await reg(gut());
const cookie1 = ok1.cookie.split(";")[0];
const ich1 = await http("GET", "/api/ich", { kopf: { Cookie: cookie1 } });
const doppelt = await reg(gut({ email: "anders@beispiel.test" }));
const doppeltGross = await reg(gut({ name: "JÖRG EISEN", email: "anders2@beispiel.test" }));
const doppeltAlt = await reg(gut({ name: "Vorhanden", email: "anders3@beispiel.test" }));
const doppeltMail = await reg(gut({ name: "Anderer Name", email: "JOERG@beispiel.test" }));
const kurzPw = await reg(gut({ name: "Kurzpass", email: "k1@beispiel.test", passwort: "kurz123" }));
const ohneDs = await reg(gut({ name: "Ohneds", email: "k2@beispiel.test", datenschutz: false }));
const dsText = await reg(gut({ name: "Dstext", email: "k3@beispiel.test", datenschutz: "true" }));
const ohneAgb = await reg(gut({ name: "Ohneagb", email: "a1@beispiel.test", agb: false }));
const agbText = await reg(gut({ name: "Agbtext", email: "a2@beispiel.test", agb: "true" }));
const agbFehlt = await reg((({ agb, ...rest }) => rest)(gut({ name: "Agbfehlt", email: "a3@beispiel.test" })));   // Feld ganz weggelassen (alter Client)
const ohneKopf = await http("POST", "/api/registrieren", { kopf: { "X-Forwarded-For": neueIp() }, body: gut({ name: "Ohnekopf", email: "k4@beispiel.test" }) });
const schlechteNamen = [];
for (const [i, n] of ["ab", "x".repeat(21), "a/b/c", "../etc", "Ein  Leerzeichen", "Ein_ -Mix", "Ende-", "-Anfang", "Emoji😀", "Admin", "Sys tem", "CON", "constructor", "Кирилл"].entries())
  schlechteNamen.push([n, await reg(gut({ name: n, email: "n" + i + "@beispiel.test" }))]);
const schlechteMails = [];
for (const [i, m] of ["", "ohne-at.de", "a@b", "a b@c.de", "a@b.c", "a@@b.de", "x".repeat(250) + "@b.de"].entries())
  schlechteMails.push([m, await reg(gut({ name: "Mailtest" + i, email: m }))]);
const vorHoney = Object.keys(K.konten()).length;
const honig = await reg(gut({ name: "Honigtopf", email: "bot@beispiel.test", website: "http://spam.example" }));
const nachHoney = Object.keys(K.konten()).length;
const grossKoerper = await reg({ ...gut({ name: "Riesig", email: "r@beispiel.test" }), fuell: "x".repeat(20 * 1024) });
const grossMaessig = await reg({ ...gut({ name: "Riesig2", email: "r2@beispiel.test" }), fuell: "x".repeat(50 * 1024) });
const kaputt = await http("POST", "/api/registrieren", { kopf: { ...X, "X-Forwarded-For": neueIp() }, roh: "{kein json" });
const grenzeIp = "10.9.9.9", grenzeAntw = [];
for (let i = 0; i < 6; i++) grenzeAntw.push((await reg(gut({ name: "Grenze" + i, email: "g" + i + "@beispiel.test" }), grenzeIp)).status);
const andereIp = await reg(gut({ name: "Andere Ip", email: "ip@beispiel.test" }), "10.9.9.10");
versatz += 61 * 60e3;
const nachStunde = await reg(gut({ name: "Grenze Spaet", email: "gs@beispiel.test" }), grenzeIp);
// Fehleingaben zählen nicht gegen die 5 (Tippfehler sperren nie aus), aber nach 40 in der Stunde ist Schluss
const tippIp = "10.8.8.8"; let tipp429 = 0;
for (let i = 0; i < 41; i++) if ((await reg(gut({ passwort: "x" }), tippIp)).status === 429) tipp429++;
// Anmelden mit dem neuen Konto (andere Schreibweise), gesperrtes Konto, Abmelden
const login = await http("POST", "/api/anmelden", { kopf: { ...X, "X-Forwarded-For": neueIp() }, body: { name: "jörg eisen", passwort: "geheim-1234" } });
const loginFalsch = await http("POST", "/api/anmelden", { kopf: { ...X, "X-Forwarded-For": neueIp() }, body: { name: "jörg eisen", passwort: "falsch-falsch" } });
kontoSperren(K, "jörg eisen", true);
const ichGesperrt = await http("GET", "/api/ich", { kopf: { Cookie: cookie1 } });
const loginGesperrt = await http("POST", "/api/anmelden", { kopf: { ...X, "X-Forwarded-For": neueIp() }, body: { name: "jörg eisen", passwort: "geheim-1234" } });
kontoSperren(K, "jörg eisen", false);

test("Registrieren klappt: Cookie (HttpOnly, SameSite=Strict), sofort angemeldet, /api/ich liefert Namen (mit Umlaut und Schreibweise) und alpha", () => {
  gleich(ok1.status, 200); gleich(ok1.json.name, "jörg eisen"); gleich(ok1.json.anzeige, "Jörg Eisen"); wahr(ok1.json.alpha === true);
  wahr(/HttpOnly/.test(ok1.cookie) && /SameSite=Strict/.test(ok1.cookie) && /^skaldenfeld_sitzung=\S+/.test(ok1.cookie), "Cookie: " + ok1.cookie.replace(/=[^;]+/, "=…"));
  gleich(ich1.status, 200); gleich(ich1.json.name, "jörg eisen"); gleich(ich1.json.anzeige, "Jörg Eisen"); gleich(ich1.json.alpha, true); gleich(ich1.json.test, false);
});
test("Konto gespeichert wie die anderen (scrypt-Hash, kein Klartext) plus E-Mail, neuigkeiten, alpha, registriert, herkunft", () => {
  const k = K.konten()["jörg eisen"];
  wahr(k.salz && k.hash && k.hash.length === 128, "Hash");
  wahr(!readFileSync(join(ordner, "konten.json"), "utf8").includes("geheim-1234"), "Klartext-Passwort nicht in der Datei");
  gleich(k.email, "joerg@beispiel.test", "E-Mail klein gespeichert"); gleich(k.neuigkeiten, false, "ohne Häkchen = nein"); gleich(k.alpha, true);
  gleich(k.herkunft, "registrierung"); wahr(!isNaN(Date.parse(k.registriert)) && !isNaN(Date.parse(k.datenschutz)), "Datum der Registrierung und Zustimmung");
  wahr(!isNaN(Date.parse(k.agb)), "Zeitpunkt der AGB-Zustimmung gespeichert"); gleich(k.agbStand, "2026-12", "Stand der AGB gespeichert");
  wahr(passwortPruefen(K, "Jörg Eisen", "geheim-1234"));
});
test("AGB-Häkchen fehlt, ist „false“, ist nur Text oder fehlt ganz → 400, Feld „agb“, freundlicher Text, nichts angelegt", () => {
  for (const r of [ohneAgb, agbText, agbFehlt]) { gleich(r.status, 400); gleich(r.json.feld, "agb"); wahr(/AGB/.test(r.json.fehler) && /Datenschutzerklärung/.test(r.json.fehler), "Text nennt AGB und Datenschutz"); }
  wahr(!K.konten()["ohneagb"] && !K.konten()["agbtext"] && !K.konten()["agbfehlt"], "nichts angelegt");
});
test("Doppelter Name (auch mit anderer Groß-/Kleinschreibung, auch ein altes Konto) → 409, freundlicher Text", () => {
  for (const r of [doppelt, doppeltGross, doppeltAlt]) { gleich(r.status, 409); gleich(r.json.fehler, "Der Name ist schon vergeben."); gleich(r.json.feld, "name"); }
});
test("Doppelte E-Mail (auch andere Schreibweise) → 409", () => {
  gleich(doppeltMail.status, 409); wahr(/E-Mail gibt es schon ein Konto/.test(doppeltMail.json.fehler)); gleich(doppeltMail.json.feld, "email");
});
test("Zu kurzes Passwort → 400; Datenschutz fehlt (oder nicht echtes true) → 400; ohne Kopf X-Skaldenfeld → 403", () => {
  gleich(kurzPw.status, 400); gleich(kurzPw.json.feld, "passwort"); wahr(/mindestens 8/.test(kurzPw.json.fehler));
  gleich(ohneDs.status, 400); gleich(ohneDs.json.feld, "agb"); gleich(dsText.status, 400, "„true“ als Text zählt nicht");
  gleich(ohneKopf.status, 403);
  wahr(!K.konten()["kurzpass"] && !K.konten()["ohneds"] && !K.konten()["dstext"] && !K.konten()["ohnekopf"], "nichts angelegt");
});
test("Ungültige Namen (zu kurz/lang, Pfadzeichen, doppelte Leerzeichen, reserviert, Emoji, kyrillisch …) werden abgelehnt", () => {
  for (const [n, r] of schlechteNamen) { gleich(r.status, 400, JSON.stringify(n)); gleich(r.json.feld, "name", JSON.stringify(n)); }
  for (const [n] of schlechteNamen) wahr(!Object.hasOwn(K.konten(), n.trim().toLowerCase()), "nicht angelegt: " + n);
});
test("Ungültige E-Mail-Adressen werden abgelehnt (leer, ohne @, ohne Punkt, Leerzeichen, zu lang)", () => {
  for (const [m, r] of schlechteMails) { gleich(r.status, 400, JSON.stringify(m.slice(0, 20))); gleich(r.json.feld, "email"); }
});
test("Honeypot gefüllt: scheinbar Erfolg (200, ohne Cookie), aber kein Konto", () => {
  gleich(honig.status, 200); gleich(honig.cookie, ""); gleich(nachHoney, vorHoney, "Kontenzahl gleich"); wahr(!K.konten()["honigtopf"]);
});
test("Körpergröße begrenzt: 20 KB → 413, 50 KB → 413 (Rest verworfen; über 80 KB trennt der Server die Verbindung), kaputtes JSON → 400", () => {
  gleich(grossKoerper.status, 413); gleich(grossMaessig.status, 413); gleich(kaputt.status, 400);
});
test("Höchstens 5 Registrierungen je Adresse und Stunde: die 6. → 429; andere Adresse frei; nach einer Stunde wieder frei", () => {
  gleich(grenzeAntw, [200, 200, 200, 200, 200, 429]); gleich(andereIp.status, 200); gleich(nachStunde.status, 200);
  wahr(!K.konten()["grenze5"], "die 6. wurde nicht angelegt");
});
test("Tippfehler sperren nicht gleich aus: 40 Fehleingaben pro Stunde erlaubt, danach 429", () => {
  gleich(tipp429, 1, "41. Versuch gesperrt");
});
test("Anmelden mit neuem Konto klappt (Schreibweise egal); gesperrtes Konto: keine Anmeldung, bestehende Sitzung ungültig; danach wieder frei", () => {
  gleich(login.status, 200); gleich(login.json.anzeige, "Jörg Eisen"); gleich(loginFalsch.status, 401);
  gleich(ichGesperrt.status, 401, "Sitzung eines gesperrten Kontos zählt nicht"); gleich(loginGesperrt.status, 401, "gesperrt: keine Anmeldung");
});
test("Passwort zurücksetzen (Admin-Weg kontoAnlegen) funktioniert auch bei Namen mit Umlaut und Leerzeichen, behält E-Mail und Alpha", () => {
  const r = kontoAnlegen(K, "jörg eisen", "neues-passwort-1"); wahr(r.ok && !r.neu, JSON.stringify(r));
  wahr(passwortPruefen(K, "Jörg Eisen", "neues-passwort-1")); wahr(!passwortPruefen(K, "Jörg Eisen", "geheim-1234"));
  gleich(K.konten()["jörg eisen"].email, "joerg@beispiel.test"); gleich(K.konten()["jörg eisen"].alpha, true);
});
test("Registrierung: Name, Passwort und E-Mail werden vor dem Absenden im Browser geprüft (gleiche Regeln wie der Server)", () => {
  const g = { name: "Jörg", email: "a@b.de", passwort: "12345678", agb: true, datenschutz: true };
  gleich(registrierungPruefen(g), null);
  gleich(registrierungPruefen({ ...g, name: "ab" }).feld, "name"); gleich(registrierungPruefen({ ...g, name: "a--b" }).feld, "name");
  gleich(registrierungPruefen({ ...g, email: "a@b" }).feld, "email"); gleich(registrierungPruefen({ ...g, passwort: "1234567" }).feld, "passwort");
  gleich(registrierungPruefen({ ...g, datenschutz: false }).feld, "agb"); gleich(registrierungPruefen({ ...g, agb: false }).feld, "agb");
  wahr(/AGB/.test(registrierungPruefen({ ...g, agb: false }).text) && /Datenschutz/.test(registrierungPruefen({ ...g, agb: false }).text), "freundlicher Text nennt beides");
});
test("Konto-Pflicht: live (skaldenfeld.com, spiel.skaldenfeld.com) immer; Testserver nur mit ?konto=pflicht", () => {
  wahr(kontoPflicht("skaldenfeld.com", "")); wahr(kontoPflicht("spiel.skaldenfeld.com", "?mission=m1_ankunft")); wahr(kontoPflicht("SPIEL.skaldenfeld.com.", ""));
  wahr(!kontoPflicht("localhost", "")); wahr(!kontoPflicht("desktop-x.tail1234.ts.net", "?bot=normal")); wahr(!kontoPflicht("192.168.1.5", "?zuschauen=ABC234"));
  wahr(kontoPflicht("localhost", "?konto=pflicht")); wahr(kontoPflicht("localhost", "?mission=m1_ankunft&konto=pflicht")); wahr(!kontoPflicht("localhost", "?konto=nein"));
  wahr(!kontoPflicht("evilskaldenfeld.com", ""), "fremde Adresse zählt nicht als echte Spielseite");
});

// ---------- Lokaler Spielstand wandert ins neue Konto (echter Client-Code gegen den echten Server) ----------
speicher.setze("skaldenfeld-kampagne", JSON.stringify({ clanRuhm: 42 }));           // gespielt ohne Konto (nur localStorage)
speicher.setze("skaldenfeld-mission-m1_ankunft", JSON.stringify({ zeit: 99 }));
const clientFalsch = await registrieren({ name: "Lokal Held", email: "lokal@beispiel.test", passwort: "kurz", agb: true, datenschutz: true });
const clientOk = await registrieren({ name: "Lokal Held", email: "lokal@beispiel.test", passwort: "lokal-passwort-1", agb: true, datenschutz: true, neuigkeiten: true });
const serverStand = K.stand("lokal held");
const clientDoppelt = await registrieren({ name: "lokal held", email: "x@beispiel.test", passwort: "lokal-passwort-1", agb: true, datenschutz: true });
await abmelden();
const nachAbmelden = angemeldet();
test("Spielstand ohne Konto (localStorage) wird beim Registrieren ins neue Konto übernommen; Neuigkeiten-Häkchen gespeichert", () => {
  gleich(clientFalsch.ok, false); gleich(clientFalsch.feld, "passwort", "Prüfung schon im Browser, nichts gesendet");
  wahr(clientOk.ok, JSON.stringify(clientOk));
  gleich(JSON.parse(serverStand.eintraege["skaldenfeld-kampagne"].wert), { clanRuhm: 42 });
  gleich(JSON.parse(serverStand.eintraege["skaldenfeld-mission-m1_ankunft"].wert), { zeit: 99 });
  gleich(K.konten()["lokal held"].neuigkeiten, true); gleich(K.konten()["lokal held"].anzeige, "Lokal Held");
  gleich(clientDoppelt.ok, false); gleich(clientDoppelt.grund, "Der Name ist schon vergeben.");
  gleich(nachAbmelden, null, "abgemeldet");
});

// ---------- Admin: Alpha-Tester sichtbar ----------
const liste = spielerListe(K, A, wurzel).spieler, joerg = liste.find((s) => s.name === "jörg eisen"), alt = liste.find((s) => s.name === "vorhanden");
const uebr = uebersicht(K, A, wurzel, {});
test("Admin: Spielerliste kennzeichnet Alpha-Tester (alpha, registriert, E-Mail, Neuigkeiten), alte Konten nicht; Übersicht zählt neue Alpha-Tester", () => {
  gleich(joerg.alpha, true); gleich(joerg.email, "joerg@beispiel.test"); gleich(joerg.neuigkeiten, false); gleich(joerg.herkunft, "registrierung"); wahr(joerg.registriert);
  gleich(alt.alpha, false); gleich(alt.email, null);
  gleich(uebr.alphaGesamt, liste.filter((s) => s.alpha).length); wahr(uebr.alphaGesamt >= 7, "mindestens die 7 Konten dieses Tests: " + uebr.alphaGesamt);
  gleich(uebr.neueAlpha7Tage, uebr.alphaGesamt, "alle gerade registriert");
});
server.close();
