// Admin-Bereich „🔗 Links“: Speichern der Link-Sammlung (server/admin.js, /admin/api/links) – echter HTTP-Weg gegen den adminHandler.
// Alles in einem Wegwerf-Ordner (nie kontodaten/). Keine Passwörter in dieser Datei, nur öffentliche Beispieladressen.
import { mkdtempSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage, kontoAnlegen, sitzungStarten } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler, linkAdresse, linksStandard, LINKS_MAX } from "../server/admin.js";
import { museErzeugen } from "../server/social.js";
import { externErzeugen } from "../server/extern.js";

console.log("Admin „Links“ (Link-Sammlung):");
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const ordner = mkdtempSync(join(tmpdir(), "skf-links-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const sha = (t) => createHash("sha256").update(t).digest("hex");
const adminCookie = "skaldenfeld_admin=admin-token-links";
A.sitzungenSchreiben({ [sha("admin-token-links")]: { name: "chef", bis: Date.now() + 3600e3 }, [sha("abgelaufen")]: { name: "chef", bis: Date.now() - 1000 } });
kontoAnlegen(K, "spieler1", "spieler-geheim-1");
const spielerToken = sitzungStarten(K, "spieler1");

let uhr = Date.now();
const admin = adminHandler(K, A, { wurzel: ordner, sicher: false, linksBremse: (() => { let z = []; return { erlaubt() { z = z.filter((t) => uhr - t < 600e3); if (z.length >= 60) return false; z.push(uhr); return true; } }; })() });
const SCHLUESSEL = "b".repeat(64);
const adminGeschuetzt = adminHandler(K, A, { wurzel: ordner, sicher: false, schluessel: SCHLUESSEL });   // wie auf dem Server: nur mit Caddy-Kopf
const server = createServer(async (req, res) => {
  if (req.headers["x-test-geschuetzt"] === "1") { if (await adminGeschuetzt(req, res)) return; }
  else if (await admin(req, res)) return;
  res.writeHead(404).end("?");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
function http(methode, pfad, { kopf = {}, body, roh } = {}) {
  return new Promise((ok, nein) => {
    const daten = roh !== undefined ? roh : body !== undefined ? JSON.stringify(body) : null;
    const k = { Host: "localhost:" + port, ...kopf }; if (daten !== null) { k["Content-Type"] = "application/json"; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { const text = Buffer.concat(t).toString("utf8"); let j = null; try { j = JSON.parse(text); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j, text, kopf: res.headers }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
}
const X = { "X-Skaldenfeld": "1", Cookie: adminCookie };
const lesen = () => http("GET", "/admin/api/links", { kopf: { Cookie: adminCookie } });
let schritt = 20e3;   // jede Anfrage lässt die Test-Uhr 20 s weiterlaufen (die Bremse soll nur im eigenen Test zuschlagen)
const speichern = (body, kopf = X) => (uhr += schritt, http("POST", "/admin/api/links", { kopf, body }));
const dateiPfad = join(ordner, "admin-links.json");
const eintrag = (n, extra = {}) => ({ gruppe: "Technik", name: "Eintrag " + n, url: "https://example.org/" + n, symbol: "🔗", benutzer: "", notiz: "", ...extra });

// ---------- Vorab (der Testlauf ist synchron) ----------
const ohneGet = await http("GET", "/admin/api/links");
const ohnePost = await http("POST", "/admin/api/links", { kopf: { "X-Skaldenfeld": "1" }, body: { version: 0, eintraege: [] } });
const abgelaufen = await http("GET", "/admin/api/links", { kopf: { Cookie: "skaldenfeld_admin=abgelaufen" } });
const spielerCookie = await http("POST", "/admin/api/links", { kopf: { "X-Skaldenfeld": "1", Cookie: "skaldenfeld_session=" + spielerToken + "; skaldenfeld_admin=" + spielerToken }, body: { version: 0, eintraege: [] } });
const spielerGet = await http("GET", "/admin/api/links", { kopf: { Cookie: "skaldenfeld_session=" + spielerToken } });
const museKey = museErzeugen(A).schluessel, externKey = externErzeugen(A).schluessel;
const muse1 = await http("GET", "/admin/api/links?k=" + museKey), muse2 = await http("GET", "/admin/api/links", { kopf: { Authorization: "Bearer " + museKey } });
const muse3 = await http("POST", "/admin/api/links?k=" + museKey, { kopf: { "X-Skaldenfeld": "1", Authorization: "Bearer " + museKey, Cookie: "skaldenfeld_admin=" + museKey }, body: { version: 0, eintraege: [] } });
const extern1 = await http("POST", "/admin/api/links", { kopf: { "X-Skaldenfeld": "1", Authorization: "Bearer " + externKey }, body: { version: 0, eintraege: [] } });
const ohneKopf = await http("POST", "/admin/api/links", { kopf: { Cookie: adminCookie }, body: { version: 0, eintraege: [] } });
const ohneSchluessel = await http("GET", "/admin/api/links", { kopf: { Cookie: adminCookie, "x-test-geschuetzt": "1" } });
const mitSchluessel = await http("GET", "/admin/api/links", { kopf: { Cookie: adminCookie, "x-test-geschuetzt": "1", "x-skaldenfeld-admin": SCHLUESSEL } });
const dateiNachAblehnung = existsSync(dateiPfad);

const start = await lesen();
const startDoc = start.json;
const dateiVorSpeichern = existsSync(dateiPfad);

// Anlegen (auf der Startbelegung aufbauen)
const neuEintrag = eintrag(1, { gruppe: "Eigene Gruppe", name: "Mein <b>Link</b>", symbol: "🧪", benutzer: "kontakt@example.org", notiz: "Notiz mit \"Anführungen\" & <script>x</script>" });
const s1 = await speichern({ version: 0, passwortManager: "https://passwoerter.example.org/", eintraege: [...startDoc.eintraege, neuEintrag] });
const nachS1 = await lesen();
const idNeu = s1.json && s1.json.eintraege && s1.json.eintraege[s1.json.eintraege.length - 1].id;
const dateiS1 = JSON.parse(readFileSync(dateiPfad, "utf8"));
// Ändern
const geaendert = nachS1.json.eintraege.map((e) => (e.id === idNeu ? { ...e, name: "Umbenannt", notiz: "" } : e));
const s2 = await speichern({ version: s1.json.version, passwortManager: s1.json.passwortManager, eintraege: geaendert });
// Sortieren: letzten Eintrag der Gruppe „Soziales“ nach oben tauschen
const soz = s2.json.eintraege.filter((e) => e.gruppe === "Soziales").map((e) => e.id);
const tausch = s2.json.eintraege.slice(); { const i = tausch.findIndex((e) => e.id === soz[0]), j = tausch.findIndex((e) => e.id === soz[1]); [tausch[i], tausch[j]] = [tausch[j], tausch[i]]; }
const s3 = await speichern({ version: s2.json.version, passwortManager: s2.json.passwortManager, eintraege: tausch });
// Löschen
const s4 = await speichern({ version: s3.json.version, passwortManager: s3.json.passwortManager, eintraege: s3.json.eintraege.filter((e) => e.id !== idNeu) });
const nachS4 = await lesen();
const uebrigeTmp = readdirSync(ordner).filter((n) => n.endsWith(".tmp"));
// Passwort-Manager entfernen (leer erlaubt)
const s5 = await speichern({ version: s4.json.version, passwortManager: "", eintraege: s4.json.eintraege });
const basis = s5.json;

// Gefährliche Adressen (alle müssen abgelehnt werden, gespeichert bleibt unverändert)
const BOESE = ["javascript:alert(1)", "  javascript:alert(1)", "\tjavascript:alert(1)", "\njavascript:alert(1)", "\u0000javascript:alert(1)", "​javascript:alert(1)", " javascript:alert(1)", "﻿javascript:alert(1)",
  "JaVaScRiPt:alert(1)", "java\nscript:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:msgbox(1)", "file:///etc/hosts", "ftp://example.org/", "//example.org/x", "/relativ", "example.org", "https://", "https:///x", "http:example.org",
  "https://user:geheim@example.org/", "https://exa mple.org/", "https://example.org/ x", "https://example.org/\u0007", "mailto:", "mailto:kein-at", "mailto:%zz@example.org", "blob:https://example.org/x", "https:\\\\example.org", "https://example.org/" + "a".repeat(500), 42, null, { toString: "x" }, ["https://example.org"]];
const boese = [];
for (const u of BOESE) boese.push({ u, r: await speichern({ version: basis.version, passwortManager: "", eintraege: [eintrag(1, { url: u })] }) });
const boesePm = [];
for (const u of ["http://passwoerter.example.org/", "javascript:alert(1)", " https://passwoerter.example.org/", "mailto:a@example.org", "https://" + "a".repeat(500)]) boesePm.push({ u, r: await speichern({ version: basis.version, passwortManager: u, eintraege: basis.eintraege }) });
const gute = [];
for (const u of ["https://example.org", "http://example.org:8080/pfad?q=1#x", "HTTPS://EXAMPLE.ORG/", "mailto:kontakt@example.org", "https://www.servercontrolpanel.de/scp-ui/"]) gute.push({ u, ok: linkAdresse(u) === u });
const nachBoese = await lesen();

// Obergrenzen
const viele = (n) => Array.from({ length: n }, (_, i) => eintrag(i));
const hundert = await speichern({ version: basis.version, passwortManager: "", eintraege: viele(100) });
const hunderteins = await speichern({ version: hundert.json.version, passwortManager: "", eintraege: viele(101) });
const langName = await speichern({ version: hundert.json.version, passwortManager: "", eintraege: [eintrag(1, { name: "n".repeat(61) })] });
const grenzName = await speichern({ version: hundert.json.version, passwortManager: "", eintraege: [eintrag(1, { name: "n".repeat(60), benutzer: "b".repeat(100), notiz: "t".repeat(200), gruppe: "g".repeat(40) })] });
const langBenutzer = await speichern({ version: grenzName.json.version, passwortManager: "", eintraege: [eintrag(1, { benutzer: "b".repeat(101) })] });
const langNotiz = await speichern({ version: grenzName.json.version, passwortManager: "", eintraege: [eintrag(1, { notiz: "t".repeat(201) })] });
const langGruppe = await speichern({ version: grenzName.json.version, passwortManager: "", eintraege: [eintrag(1, { gruppe: "g".repeat(41) })] });
const leerName = await speichern({ version: grenzName.json.version, passwortManager: "", eintraege: [eintrag(1, { name: "   " })] });
const steuerName = await speichern({ version: grenzName.json.version, passwortManager: "", eintraege: [eintrag(1, { name: "a\u0000b" })] });
const zahlName = await speichern({ version: grenzName.json.version, passwortManager: "", eintraege: [eintrag(1, { name: 5 })] });
const gruppen21 = await speichern({ version: grenzName.json.version, passwortManager: "", eintraege: Array.from({ length: 21 }, (_, i) => eintrag(i, { gruppe: "G" + i })) });
const gruppen20 = await speichern({ version: grenzName.json.version, passwortManager: "", eintraege: Array.from({ length: 20 }, (_, i) => eintrag(i, { gruppe: "G" + i })) });
const keineListe = await speichern({ version: gruppen20.json.version, eintraege: "nein" });
const keineVersion = await speichern({ eintraege: [] });
const doppelteId = await speichern({ version: gruppen20.json.version, eintraege: [eintrag(1, { id: "0123456789ab" }), eintrag(2, { id: "0123456789ab" })] });
const schlechteId = await speichern({ version: gruppen20.json.version, eintraege: [eintrag(1, { id: "../../etc/x" })] });
const zuGross = await http("POST", "/admin/api/links", { kopf: X, roh: JSON.stringify({ version: 0, eintraege: [], x: "z".repeat(300 * 1024) }) });
const kaputt = await http("POST", "/admin/api/links", { kopf: X, roh: "{kein json" });
const symbolZwj = await speichern({ version: gruppen20.json.version, eintraege: [eintrag(1, { symbol: "🧑‍💻" })] });

// Gleichzeitig auf zwei Geräten
const stand = (await lesen()).json;
const geraetB = await speichern({ version: stand.version, passwortManager: "", eintraege: [eintrag("B")] });
const geraetA = await speichern({ version: stand.version, passwortManager: "", eintraege: [eintrag("A")] });   // hatte noch die alte Version
const nachKonflikt = (await lesen()).json;
const geraetA2 = await speichern({ version: nachKonflikt.version, passwortManager: "", eintraege: [eintrag("A")] });   // nach Neuladen klappt es
const zuNeueVersion = await speichern({ version: geraetA2.json.version + 5, passwortManager: "", eintraege: [] });

// Bremse
schritt = 0; uhr += 11 * 60e3;
let bremse429 = 0, bremseOk = 0; { const v = geraetA2.json.version; for (let i = 0; i < 70; i++) { const r = await speichern({ version: -1, eintraege: [] }); if (r.status === 429) bremse429++; else bremseOk++; } void v; }
uhr += 11 * 60e3;
const nachBremse = await speichern({ version: -1, eintraege: [] });
server.close();

// ---------- Prüfungen ----------
test("Ohne Anmeldung, mit abgelaufener Sitzung oder ohne Schutzkopf: abgelehnt, nichts geschrieben", () => {
  gleich(ohneGet.status, 401); gleich(ohnePost.status, 401); gleich(abgelaufen.status, 401); gleich(ohneKopf.status, 403);
  wahr(!dateiNachAblehnung, "keine Datei durch abgelehnte Anfragen");
});
test("Eingeschränkte Zugänge (Spieler-Konto, Muse-Schlüssel, Melde-Schlüssel von außen) erreichen die Link-Schnittstelle nicht", () => {
  gleich([spielerCookie.status, spielerGet.status], [401, 401], "Spieler-Sitzung");
  gleich([muse1.status, muse2.status, muse3.status], [401, 401, 401], "Muse-Schlüssel (Abfrage, Bearer, als Cookie)");
  gleich(extern1.status, 401, "Schlüssel „Melden von außen“");
  wahr(!dateiNachAblehnung, "nichts gespeichert");
});
test("Wie auf dem Server: ohne den Caddy-Schlüsselkopf 404 (Adresse nicht auffindbar), mit ihm geht es", () => {
  gleich(ohneSchluessel.status, 404); gleich(mitSchluessel.status, 200);
});
test("Startbelegung (noch nichts gespeichert): alle elf öffentlichen Adressen, Gruppen, Webmail-Benutzer, Instagram- und YouTube-Benutzername; nur https; keine Datei", () => {
  gleich(start.status, 200); gleich(startDoc.vorgabe, true); gleich(startDoc.version, 0); gleich(startDoc.passwortManager, "");
  gleich(startDoc.eintraege.length, 11); gleich(startDoc.gruppen, ["Post & Kontakt", "Soziales", "Technik", "Spiel"]);
  const urls = startDoc.eintraege.map((e) => e.url);
  for (const u of ["https://webmail01.webhosting.systems", "https://discord.gg/DJ2pAPMkG8", "https://discord.com/app", "https://www.instagram.com/skaldenfeld/", "https://www.youtube.com/@skaldenfeld", "https://studio.youtube.com",
    "https://ccp.netcup.net", "https://www.servercontrolpanel.de/scp-ui/", "https://github.com/LiSebi1/skaldenfeld", "https://skaldenfeld.com", "https://spiel.skaldenfeld.com"]) wahr(urls.includes(u), u);
  wahr(urls.every((u) => linkAdresse(u) === u && u.startsWith("https://")), "alle gültig und https");
  const web = startDoc.eintraege.find((e) => e.name === "Webmail"); gleich([web.gruppe, web.benutzer], ["Post & Kontakt", "kontakt@skaldenfeld.com"]);
  gleich(startDoc.eintraege.find((e) => e.name === "Instagram").benutzer, "@skaldenfeld"); gleich(startDoc.eintraege.find((e) => e.name === "YouTube-Kanal").benutzer, "@skaldenfeld"); wahr(startDoc.eintraege.every((e) => !/Profil-Link/.test(e.notiz)), "keine Platzhalter-Notiz");
  wahr(startDoc.eintraege.every((e) => /^[0-9a-f]{12}$/.test(e.id)) && new Set(startDoc.eintraege.map((e) => e.id)).size === 11, "feste, verschiedene Kennungen");
  wahr(!dateiVorSpeichern, "Lesen legt keine Datei an");
  gleich(JSON.stringify(linksStandard().eintraege), JSON.stringify(linksStandard().eintraege), "stabil");
  wahr(!/passwort|geheim/i.test(JSON.stringify(startDoc.eintraege.map((e) => [e.name, e.benutzer, e.notiz]))), "kein Passwort in der Vorgabe");
});
test("Anlegen: Startbelegung wird beim ersten Speichern übernommen (Version 1), Passwort-Manager-Adresse, neue Gruppe, Datei ohne .tmp-Rest", () => {
  gleich(s1.status, 200); gleich(s1.json.version, 1); gleich(s1.json.vorgabe, false); gleich(s1.json.passwortManager, "https://passwoerter.example.org/");
  gleich(s1.json.eintraege.length, 12); wahr(/^[0-9a-f]{12}$/.test(idNeu), "Kennung vom Server");
  gleich(s1.json.gruppen, ["Post & Kontakt", "Soziales", "Technik", "Spiel", "Eigene Gruppe"]);
  gleich(nachS1.json.vorgabe, false); gleich(nachS1.json.eintraege.length, 12);
  gleich(dateiS1.version, 1); gleich(dateiS1.geaendertVon, "chef"); wahr(dateiS1.geaendert);
  gleich(uebrigeTmp, [], "keine liegengebliebene .tmp-Datei");
});
test("Texte bleiben Text: Sonderzeichen werden unverändert gespeichert (die Oberfläche setzt sie nur per textContent ein)", () => {
  const e = nachS1.json.eintraege.find((x) => x.id === idNeu);
  gleich(e.name, "Mein <b>Link</b>"); gleich(e.notiz, 'Notiz mit "Anführungen" & <script>x</script>');
  wahr((nachS1.kopf["content-type"] || "").startsWith("application/json"), "nur JSON");
  const js = readFileSync(join(wurzel, "admin", "admin.js"), "utf8"), a = js.indexOf("// ---------- Links"), b = js.indexOf("// ---------- Navigation");
  wahr(a > 0 && b > a, "Links-Block gefunden");
  const block = js.slice(a, b);
  wahr(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(block), "kein HTML-Einfügen im Links-Block der Oberfläche");
  wahr(block.includes('rel = "noopener noreferrer"') && block.includes('target = "_blank"'), "neuer Tab mit noopener noreferrer");
});
test("Ändern, Sortieren (Reihenfolge bleibt), Löschen, Passwort-Manager-Adresse entfernen", () => {
  gleich(s2.status, 200); gleich(s2.json.version, 2); const e = s2.json.eintraege.find((x) => x.id === idNeu); gleich([e.name, e.notiz], ["Umbenannt", ""]);
  gleich(s3.json.version, 3); gleich(s3.json.eintraege.filter((x) => x.gruppe === "Soziales").map((x) => x.id), [soz[1], soz[0], ...soz.slice(2)], "getauscht");
  gleich(s3.json.eintraege.map((x) => x.id).sort(), s2.json.eintraege.map((x) => x.id).sort(), "nichts verloren");
  gleich(s4.json.version, 4); gleich(nachS4.json.eintraege.length, 11); wahr(!nachS4.json.eintraege.some((x) => x.id === idNeu), "gelöscht");
  gleich(nachS4.json.gruppen, ["Post & Kontakt", "Soziales", "Technik", "Spiel"], "leere Gruppe verschwindet");
  gleich(s5.json.passwortManager, "", "leer entfernt die Adresse");
});
test("Gefährliche Adressen werden abgelehnt (javascript:, data:, file:, mit Leer-/Steuerzeichen davor, Zugangsdaten, zu lang, falscher Typ) – nichts gespeichert", () => {
  for (const { u, r } of boese) { gleich(r.status, 400, "Adresse " + JSON.stringify(u)); wahr(r.json && r.json.fehler, "Fehlertext"); }
  for (const { u, r } of boesePm) gleich(r.status, 400, "Passwort-Manager " + JSON.stringify(u));
  wahr(boesePm.every(({ r }) => /https/.test(r.json.fehler) && /chrome:\/\/|edge:\/\//.test(r.json.fehler)), "Fehlertext nennt https und chrome://");
  gleich(nachBoese.json.version, basis.version, "Version unverändert"); gleich(nachBoese.json.eintraege.length, basis.eintraege.length);
  for (const g of gute) wahr(g.ok, "muss erlaubt sein: " + g.u);
});
test("Gegenprobe: ohne die Prüfung wäre „  javascript:…“ durchgegangen (Prüfer ist wirksam, nicht nur der Test)", () => {
  // Ein bloßes „trim + new URL“ würde die Adresse als javascript: erkennen, aber ein Präfix-Test auf „https?://“ ohne Zeichenprüfung
  // hätte „​javascript:“ und „java\nscript:“ nicht gefangen – hier wird gezeigt, dass new URL() das Skriptschema tatsächlich liefert.
  for (const u of ["\tjavascript:alert(1)", "java\nscript:alert(1)", "  JaVaScRiPt:alert(1)"]) gleich(new URL(u.trim().replace(/[\t\n\r]/g, "")).protocol, "javascript:", "Browser würde es als Skript lesen: " + JSON.stringify(u));
  gleich(linkAdresse("\tjavascript:alert(1)"), null); gleich(linkAdresse("java\nscript:alert(1)"), null); gleich(linkAdresse("  JaVaScRiPt:alert(1)"), null);
  gleich(linkAdresse("https://example.org"), "https://example.org", "und eine gute Adresse geht");
});
test("Obergrenzen: 100 Einträge gehen, 101 nicht; Feldlängen genau an der Grenze gehen, eins mehr nicht; höchstens 20 Gruppen; Pflichtfelder; Steuerzeichen; Typen", () => {
  gleich(LINKS_MAX, 100); gleich(hundert.status, 200); gleich(hundert.json.eintraege.length, 100);
  gleich(hunderteins.status, 400); gleich(grenzName.status, 200);
  for (const r of [langName, langBenutzer, langNotiz, langGruppe, leerName, steuerName, zahlName, gruppen21, keineListe, keineVersion, doppelteId, schlechteId]) gleich(r.status, 400, r.text);
  gleich(gruppen20.status, 200);
  gleich(zuGross.status, 413); gleich(kaputt.status, 400);
  gleich(symbolZwj.status, 200, "Emoji mit Zero-Width-Joiner ist als Symbol erlaubt");
});
test("Gleichzeitig auf zwei Geräten: das langsamere bekommt 409 mit dem aktuellen Stand, nichts wird still überschrieben; nach Neuladen klappt es", () => {
  gleich(geraetB.status, 200); gleich(geraetA.status, 409);
  gleich(geraetA.json.aktuell.version, geraetB.json.version); gleich(geraetA.json.aktuell.eintraege[0].name, "Eintrag B");
  gleich(nachKonflikt.eintraege.length, 1); gleich(nachKonflikt.eintraege[0].name, "Eintrag B", "Stand von Gerät B blieb erhalten");
  gleich(geraetA2.status, 200); gleich(geraetA2.json.eintraege[0].name, "Eintrag A");
  gleich(zuNeueVersion.status, 409, "auch eine „zu neue“ Version ist ein Konflikt");
});
test("Bremse: höchstens 60 Speichervorgänge je 10 Minuten (danach 429), später wieder frei", () => {
  gleich(bremseOk, 60); gleich(bremse429, 10); wahr(nachBremse.status !== 429, "nach 11 Minuten wieder frei");
});
test("Sicherung: die Datei liegt im selben Datenordner wie die Konten und wird von server/sichern.sh (tar des Ordners kontodaten) mitgenommen", () => {
  const sichern = readFileSync(join(wurzel, "server", "sichern.sh"), "utf8");
  wahr(/tar -czf "\$DATEI\.teil" -C "\$DATEN" kontodaten\b/.test(sichern), "sichert den ganzen Ordner kontodaten");
  wahr(!/--exclude|--files-from/.test(sichern), "keine Ausnahmen");
  const statisch = readFileSync(join(wurzel, "tests", "statischer-server.js"), "utf8");
  wahr(/kontoAbl = kontoAblage\(DATEN\), adminAbl = adminAblage\(DATEN\)/.test(statisch), "Konten und Admin-Dateien im selben Ordner (DATEN)");
  wahr(existsSync(dateiPfad) && dirname(dateiPfad) === ordner, "die Datei liegt im Datenordner");
});
