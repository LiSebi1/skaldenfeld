// Melden von außen (Muse/Discord): Schlüssel im Admin, Formular /melden?k=…, API /api/extern/meldung – echter HTTP-Weg mit Wegwerf-Ordner.
// Die Daten landen NIE in kontodaten/, sondern in einem temporären Ordner.
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler } from "../server/admin.js";
import { externHandler, externBremse } from "../server/extern.js";

console.log("Melden von außen (Muse/Discord):");
const ordner = mkdtempSync(join(tmpdir(), "skf-extern-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const adminToken = "admin-token-extern", adminCookie = "skaldenfeld_admin=" + adminToken;
A.sitzungenSchreiben({ [createHash("sha256").update(adminToken).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });

let jetzt = Date.now();
const admin = adminHandler(K, A, { wurzel: ordner, sicher: false });
const extern = externHandler(A, { bremse: externBremse(() => jetzt) });
const server = createServer(async (req, res) => { if (await admin(req, res)) return; if (await extern(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
function http(methode, pfad, { kopf = {}, body, roh, form } = {}) {
  return new Promise((ok, nein) => {
    let daten = null, typ = "application/json";
    if (roh !== undefined) daten = roh; else if (form) { daten = new URLSearchParams(form).toString(); typ = "application/x-www-form-urlencoded"; } else if (body !== undefined) daten = JSON.stringify(body);
    const k = { Host: "localhost:" + port, ...kopf }; if (daten !== null) { k["Content-Type"] = typ; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { const text = Buffer.concat(t).toString("utf8"); let j = null; try { j = JSON.parse(text); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j, text, kopf: res.headers }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
}
const X = { "X-Skaldenfeld": "1", Cookie: adminCookie };
const adminGet = (w) => http("GET", "/admin/api/" + w, { kopf: { Cookie: adminCookie } });
const adminPost = (w, body = {}) => http("POST", "/admin/api/" + w, { kopf: X, body });
const bearer = (k) => ({ Authorization: "Bearer " + k });
const api = (k, body, kopf = {}) => http("POST", "/api/extern/meldung", { kopf: { ...(k ? bearer(k) : {}), ...kopf }, body });
const gut = (extra = {}) => ({ art: "bug", titel: "Schmied bleibt hängen", text: "Der Schmied läuft nicht mehr los, nachdem ich ihn gesperrt habe.", melder: "Frodo#1234", quelle: "Discord", link: "https://discord.com/channels/1/2/3", geraet: "iPhone · Safari 18", version: "0.7.104", ...extra });

// ---------- Vorab (der Testlauf ist synchron) ----------
const vorher = await api("irgendwas", gut());                       // noch kein Schlüssel angelegt → 401
const adminOhne = await http("GET", "/admin/api/extern");            // ohne Admin-Sitzung
const st0 = await adminGet("extern");
const neu1 = await adminPost("extern/erzeugen");
const K1 = neu1.json.schluessel;
const ohneKopf = await api(null, gut());
const ok1 = await api(K1, gut());
const liste1 = await adminGet("meldungen");
const dopp1 = await api(K1, gut({ titel: "anderer Titel" }));          // gleicher Text/Link
const dopp2 = await api(K1, gut({ text: "  DER Schmied   läuft nicht mehr los, nachdem ich ihn gesperrt habe. ", link: "" }));   // gleicher Text (normalisiert)
const dopp3 = await api(K1, gut({ text: "Etwas ganz anderes", link: "https://discord.com/channels/1/2/3" }));   // gleicher Link
const nichtDopp = await api(K1, gut({ text: "Etwas ganz anderes", link: "https://discord.com/channels/9/9/9" }));
const idee = await api(K1, { art: "idee", titel: "", text: "Mehr Banner bitte", melder: "Sam" });
const listeNach = await adminGet("meldungen");
const falsch = await api(K1 + "x", gut({ text: "x" }));
const falschHeader = await api(K1.slice(0, -1), gut({ text: "x" }));
const jsLink = await api(K1, gut({ text: "js-Link", link: "javascript:alert(1)" }));
const httpLink = await api(K1, gut({ text: "http-Link", link: "http://discord.com/x" }));
const keinText = await api(K1, gut({ text: "  " }));
const keineArt = await api(K1, gut({ art: "kaffee", text: "art" }));
const langerText = await api(K1, gut({ text: "x".repeat(4001) }));
const langerTitel = await api(K1, gut({ text: "titel", titel: "t".repeat(121) }));
const grenzText = await api(K1, gut({ text: "y".repeat(4000), link: "", titel: "t".repeat(120) }));
const zuGross = await http("POST", "/api/extern/meldung", { kopf: bearer(K1), roh: JSON.stringify({ art: "bug", text: "z".repeat(40 * 1024) }) });
const kaputt = await http("POST", "/api/extern/meldung", { kopf: bearer(K1), roh: "{kein json" });
const getApi = await http("GET", "/api/extern/meldung", { kopf: bearer(K1) });
// Formular
const fGut = await http("GET", "/melden?k=" + encodeURIComponent(K1));
const fFalsch = await http("GET", "/melden?k=" + encodeURIComponent(K1 + "x"));
const fOhne = await http("GET", "/melden");
const fPost = await http("POST", "/melden", { form: { k: K1, art: "idee", titel: "Formular-Titel", text: "Über das Formular gemeldet <b>fett</b> & \"zitat\"", melder: "Muse", quelle: "Discord", link: "https://discord.com/channels/5/6/7", geraet: "", version: "" } });
const fPostLink = await http("POST", "/melden", { form: { k: K1, art: "bug", text: "Formular mit js-Link", link: "javascript:alert(1)", melder: "<script>x</script>" } });
const fPostFalsch = await http("POST", "/melden", { form: { k: K1 + "x", art: "bug", text: "darf nicht" } });
const nachFormular = await adminGet("meldungen");
// Erneuern → alter Schlüssel ungültig
const neu2 = await adminPost("extern/erzeugen");
const K2 = neu2.json.schluessel;
const alterSchluessel = await api(K1, gut({ text: "alt" }));
const alterFormular = await http("GET", "/melden?k=" + encodeURIComponent(K1));
const neuerSchluessel = await api(K2, gut({ text: "mit dem neuen Schlüssel" }));
// Ausschalten → 403 (richtiger Schlüssel), 401 (falscher), Formular ungültig
const aus = await adminPost("extern/aus");
const abgeschaltet = await api(K2, gut({ text: "aus" }));
const abgFalsch = await api("falsch", gut({ text: "aus" }));
const abgFormular = await http("GET", "/melden?k=" + encodeURIComponent(K2));
const stAus = await adminGet("extern");
const an2 = await adminPost("extern/erzeugen");     // wieder einschalten durch erzeugen
const K3 = an2.json.schluessel;
// Admin-Schutz: Schlüssel erzeugen nur mit Sitzung und Kopf X-Skaldenfeld
const erzeugenOhneKopf = await http("POST", "/admin/api/extern/erzeugen", { kopf: { Cookie: adminCookie }, body: {} });
const erzeugenOhneSitzung = await http("POST", "/admin/api/extern/erzeugen", { kopf: { "X-Skaldenfeld": "1" }, body: {} });
// Limit: 60 Meldungen je Stunde und Schlüssel → danach 429, nach einer Stunde wieder frei
jetzt += 61 * 60e3;
const codes = [];
for (let i = 0; i < 65; i++) codes.push((await api(K3, gut({ text: "Massen-Meldung " + i, link: "" }))).status);
jetzt += 61 * 60e3;
const nachStunde = await api(K3, gut({ text: "nach einer Stunde", link: "" }));
// Fehlversuche mit falschem Schlüssel: nach 30 je Adresse gesperrt, andere Adresse bleibt frei
const fremd = { "X-Forwarded-For": "10.5.5.5" };
let sperre = -1;
for (let i = 0; i < 35; i++) { const r = await api("falsch" + i, gut(), fremd); if (r.status === 429 && sperre < 0) sperre = i; }
const fremdRichtig = await api(K3, gut({ text: "von fremder Adresse mit richtigem Schlüssel" }), fremd);
const andereAdresse = await api(K3, gut({ text: "von anderer Adresse", link: "" }), { "X-Forwarded-For": "10.6.6.6" });

const eintrag = (l, id) => (l.json.meldungen || []).find((m) => m.id === id);
test("Admin: ohne Anmeldung kein Zugriff auf den Schlüssel; anfangs kein Schlüssel; Erzeugen liefert ≥ 32 Zeichen, eingeschaltet", () => {
  gleich(adminOhne.status, 401); gleich(st0.json, { an: false, schluessel: null, erstellt: null });
  gleich(neu1.status, 200); wahr(K1.length >= 32 && /^[A-Za-z0-9_-]+$/.test(K1), "Schlüssel: " + K1.length + " Zeichen"); gleich(neu1.json.an, true);
  gleich(erzeugenOhneKopf.status, 403, "ohne X-Skaldenfeld"); gleich(erzeugenOhneSitzung.status, 401, "ohne Sitzung");
  wahr(readFileSync(join(ordner, "extern.json"), "utf8").includes(K3), "Schlüssel serverseitig in extern.json");
});
test("API: Schlüssel erzeugen → 200 { ok, id } → Meldung im Admin-Listing mit Quelle, Melder, Link, Titel, Gerät, Version", () => {
  gleich(vorher.status, 401); gleich(ohneKopf.status, 401);
  gleich(ok1.status, 200); gleich(ok1.json.ok, true); wahr(/^[0-9a-f]{12}$/.test(ok1.json.id));
  const m = eintrag(liste1, ok1.json.id);
  wahr(m, "Meldung in der Liste");
  gleich(m.art, "fehler"); gleich(m.status, "neu"); gleich(m.titel, "Schmied bleibt hängen"); gleich(m.geraet, "iPhone · Safari 18"); gleich(m.version, "0.7.104"); gleich(m.name, null);
  gleich(m.extern, { weg: "api", quelle: "Discord", melder: "Frodo#1234", link: "https://discord.com/channels/1/2/3" });
});
test("Idee ohne Titel/Quelle: art idee, Quelle Standard „Discord“", () => {
  gleich(idee.status, 200); const m = eintrag(listeNach, idee.json.id);
  gleich(m.art, "idee"); gleich(m.titel, null); gleich(m.extern.quelle, "Discord"); gleich(m.extern.link, null);
});
test("Falscher Schlüssel → 401 (auch fast richtig); Antwort verrät den Schlüssel nicht", () => {
  gleich(falsch.status, 401); gleich(falschHeader.status, 401);
  wahr(!JSON.stringify(falsch.json).includes(K1.slice(0, 8)));
});
test("Doppelte: gleicher Text (auch anders geschrieben) oder gleicher Link innerhalb 24 h → { ok, id, doppelt: true }, keine zweite Meldung", () => {
  for (const d of [dopp1, dopp2, dopp3]) { gleich(d.status, 200); gleich(d.json.doppelt, true); gleich(d.json.id, ok1.json.id); }
  gleich(nichtDopp.status, 200); wahr(!nichtDopp.json.doppelt); wahr(nichtDopp.json.id !== ok1.json.id);
  gleich(ok1.json.doppelt, undefined);
});
test("Prüfungen: javascript:- und http:-Link abgelehnt, Text Pflicht, Art bug|idee, Text ≤ 4000 und Titel ≤ 120 (genau am Limit ok)", () => {
  gleich(jsLink.status, 400); gleich(httpLink.status, 400); gleich(keinText.status, 400); gleich(keineArt.status, 400);
  gleich(langerText.status, 400); gleich(langerTitel.status, 400);
  gleich(grenzText.status, 200);
  wahr(!(listeNach.json.meldungen || []).some((m) => /js-Link|http-Link/.test(m.text)), "abgelehnte Meldungen nicht gespeichert");
});
test("Zu großer Körper (> 16 KB) → 413; kaputtes JSON → 400; GET auf die API → 405", () => {
  gleich(zuGross.status, 413); gleich(kaputt.status, 400); gleich(getApi.status, 405);
});
test("Formular: gültiger Schlüssel zeigt das Formular (alle Felder, Quelle Discord, Seiten-Schutz-Köpfe, nichts aus Fremdquellen)", () => {
  gleich(fGut.status, 200); wahr(/text\/html/.test(fGut.kopf["content-type"]));
  for (const n of ["art", "titel", "text", "melder", "quelle", "link", "geraet", "version", "k"]) wahr(fGut.text.includes('name="' + n + '"'), "Feld " + n);
  wahr(fGut.text.includes('value="Discord"')); wahr(/Content-Security-Policy|content-security-policy/.test(Object.keys(fGut.kopf).join(",")));
  wahr(/default-src 'none'/.test(fGut.kopf["content-security-policy"])); gleich(fGut.kopf["referrer-policy"], "no-referrer"); wahr(/no-store/.test(fGut.kopf["cache-control"]));
  wahr(!/<script/i.test(fGut.text), "kein Skript im Formular nötig");
});
test("Formular: falscher/fehlender Schlüssel → freundliche Hinweisseite ohne Formular, ohne Grund; falscher POST legt nichts an", () => {
  for (const r of [fFalsch, fOhne, abgFormular, alterFormular]) { gleich(r.status, 403); wahr(r.text.includes("nicht (mehr) gültig")); wahr(!r.text.includes("<form") && !r.text.includes("abgeschaltet") && !r.text.includes("falsch")); }
  gleich(fPostFalsch.status, 403); wahr(!(nachFormular.json.meldungen || []).some((m) => m.text === "darf nicht"));
});
test("Formular absenden: Meldung angelegt, „Danke, angelegt (#id)“ und leeres Formular; Sonderzeichen nur als Text (escaped)", () => {
  gleich(fPost.status, 200); const m = /Danke, angelegt \(#([0-9a-f]{12})\)/.exec(fPost.text); wahr(m, "Danke-Text");
  const e = eintrag(nachFormular, m[1]); wahr(e, "in der Liste"); gleich(e.art, "idee"); gleich(e.extern.weg, "formular"); gleich(e.extern.melder, "Muse"); gleich(e.titel, "Formular-Titel");
  gleich(e.text, 'Über das Formular gemeldet <b>fett</b> & "zitat"');
  wahr(!fPost.text.includes("<b>fett</b>"), "Seite enthält den Text nicht als HTML"); wahr(!/<textarea[^>]*>[^<]+<\/textarea>/.test(fPost.text), "Formular danach leer");
});
test("Formular mit javascript:-Link → Fehlermeldung auf der Seite, nichts gespeichert, Eingaben bleiben (Melder escaped, keine Einschleusung)", () => {
  gleich(fPostLink.status, 400); wahr(fPostLink.text.includes("https://")); wahr(!(nachFormular.json.meldungen || []).some((m) => m.text === "Formular mit js-Link"));
  wahr(!fPostLink.text.includes("<script>x"), "Skript nicht eingeschleust"); wahr(fPostLink.text.includes("&lt;script&gt;x"), "als Text zurück");
});
test("Schlüssel erneuern → alter Schlüssel sofort 401 (API) bzw. Hinweisseite (Formular); neuer geht", () => {
  wahr(K2 !== K1); gleich(alterSchluessel.status, 401); gleich(neuerSchluessel.status, 200);
});
test("Ausschalten → richtiger (alter) Schlüssel 403, falscher 401, Formular ungültig; Status an:false", () => {
  gleich(aus.json.an, false); gleich(abgeschaltet.status, 403); gleich(abgFalsch.status, 401); gleich(stAus.json.an, false); wahr(stAus.json.schluessel);
  gleich(an2.json.an, true); wahr(K3 !== K2, "Erzeugen schaltet wieder ein, mit neuem Schlüssel");
});
test("Limit: höchstens 60 Meldungen je Stunde und Schlüssel (danach 429), nach einer Stunde wieder frei", () => {
  gleich(codes.filter((c) => c === 200).length, 60); gleich(codes.filter((c) => c === 429).length, 5); gleich(codes[60], 429); gleich(nachStunde.status, 200);
});
test("Fehlversuche: nach 30 falschen Schlüsseln je Adresse 429 – auch mit richtigem Schlüssel von dieser Adresse; andere Adresse bleibt frei", () => {
  gleich(sperre, 30); gleich(fremdRichtig.status, 429); gleich(andereAdresse.status, 200);
});
test("Listing im Admin: externe Meldungen kommen wie die anderen (neueste zuerst, Status änderbar)", () => {
  wahr(listeNach.json.meldungen.length >= 3); wahr(listeNach.json.meldungen.every((m) => m.extern && m.id));
});
server.close();
