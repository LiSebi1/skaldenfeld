// Social-Status von Muse (server/social-status.js): eigener Schlüssel, POST /api/extern/social-status, Admin-Ansicht, Aufräumen nach 90 Tagen.
// Echter HTTP-Weg mit Wegwerf-Ordner; Daten landen nie in kontodaten/.
import { mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import vm from "node:vm";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler } from "../server/admin.js";
import { externHandler } from "../server/extern.js";
import { statusHandler, statusBremse, statusAufraeumen, statusAufnehmen, statusPruefen, statusAnsicht, statusSchluesselPruefen, statusSchluesselErzeugen } from "../server/social-status.js";

console.log("Social-Status von Muse (server/social-status.js):");
const ordner = mkdtempSync(join(tmpdir(), "skf-sstatus-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const adminToken = "admin-token-sstatus", adminCookie = "skaldenfeld_admin=" + adminToken;
A.sitzungenSchreiben({ [createHash("sha256").update(adminToken).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });

let jetzt = Date.parse("2026-12-21T10:00:00Z");
const admin = adminHandler(K, A, { wurzel: ordner, sicher: false });
const status = statusHandler(A, { bremse: statusBremse(() => jetzt), jetzt: () => jetzt });
const extern = externHandler(A);
const server = createServer(async (req, res) => { if (await admin(req, res)) return; if (await status(req, res)) return; if (await extern(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
function http(methode, pfad, { kopf = {}, body, roh } = {}) {
  return new Promise((ok, nein) => {
    const daten = roh !== undefined ? roh : body !== undefined ? JSON.stringify(body) : null;
    const k = { Host: "localhost:" + port, ...kopf };
    if (daten !== null) { k["Content-Type"] = "application/json"; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { const text = Buffer.concat(t).toString("utf8"); let j = null; try { j = JSON.parse(text); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j, text }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
}
const X = { "X-Skaldenfeld": "1", Cookie: adminCookie };
const adminGet = (w) => http("GET", "/admin/api/" + w, { kopf: { Cookie: adminCookie } });
const adminPost = (w, body = {}) => http("POST", "/admin/api/" + w, { kopf: X, body });
const senden = (schluessel, body, kopf = {}) => http("POST", "/api/extern/social-status", { body, kopf: { Authorization: "Bearer " + schluessel, ...kopf } });
const gut = { datum: "2026-12-21", follower: 1234, neueFollower: [{ name: "frodo" }, { name: "sam" }],
  kommentare: [{ name: "frodo", text: "Super!", link: "https://www.instagram.com/p/ABC123/" }], nachrichten: [{ name: "sam", text: "Wann Android?" }] };

// ---------- Vorab (alles Asynchrone, die Tests unten sind synchron) ----------
const ohneSchluessel = await senden("irgendwas", gut);
const e0 = await adminPost("social-status/schluessel");
const SCHL = e0.json.schluessel;
const ansichtNachErzeugen = await adminGet("social-status");
const dateiSchluessel = readFileSync(join(ordner, "social-status-schluessel.json"), "utf8");
const meldeSchluesselGeht = await http("POST", "/api/extern/social-status", { body: gut, kopf: { Authorization: "Bearer " + (await adminGet("extern")).json.schluessel } });
const r1 = await senden(SCHL, gut);
const r2 = await senden(SCHL, { ...gut, follower: 1300, neueFollower: [{ name: "gandalf" }] });
await senden(SCHL, { datum: "2026-12-20", follower: 1222, neueFollower: [{ name: "x" }] });
const ansichtMitDaten = await adminGet("social-status");
const ohneBearer = await http("POST", "/api/extern/social-status", { body: gut });
const falscherKopf = await http("POST", "/api/extern/social-status", { body: gut, kopf: { Authorization: "Basic " + SCHL } });
const getAnfrage = await http("GET", "/api/extern/social-status");
const kaputt = await http("POST", "/api/extern/social-status", { roh: "{kaputt", kopf: { Authorization: "Bearer " + SCHL } });
const zuGross = await http("POST", "/api/extern/social-status", { roh: JSON.stringify({ ...gut, nachrichten: [{ name: "a", text: "x".repeat(300 * 1024) }] }), kopf: { Authorization: "Bearer " + SCHL } });
const fall = async (aenderung) => (await senden(SCHL, { ...gut, ...aenderung })).json;
const F = {
  datumFehlt: await fall({ datum: undefined }), datumKaputt: await fall({ datum: "2026-02-30" }), datumFormat: await fall({ datum: "21.12.2026" }),
  datumZukunft: await fall({ datum: "2026-12-24" }), datumZweiTage: await senden(SCHL, { ...gut, datum: "2026-12-23" }),
  followerText: await fall({ follower: "12" }), followerKomma: await fall({ follower: 1.5 }), followerNeg: await fall({ follower: -1 }), followerGross: await fall({ follower: 10000001 }), followerFehlt: await fall({ follower: undefined }),
  followerZehnMio: await senden(SCHL, { ...gut, datum: "2026-12-19", follower: 10000000 }),
  kanal: await fall({ kanal: "tiktok" }),
  listeKeine: await fall({ kommentare: "x" }), listeZuLang: await fall({ neueFollower: Array.from({ length: 501 }, (_, i) => ({ name: "n" + i })) }),
  nameLang: await fall({ neueFollower: [{ name: "n".repeat(81) }] }), nameLeer: await fall({ neueFollower: [{ name: "  " }] }), nameZahl: await fall({ neueFollower: [{ name: 5 }] }), eintragKeinObjekt: await fall({ neueFollower: ["frodo"] }),
  textLang: await fall({ nachrichten: [{ name: "a", text: "t".repeat(2001) }] }), textFehlt: await fall({ nachrichten: [{ name: "a" }] }),
  linkHttp: await fall({ kommentare: [{ name: "a", text: "t", link: "http://www.instagram.com/p/1/" }] }),
  linkFremd: await fall({ kommentare: [{ name: "a", text: "t", link: "https://evil.example/instagram.com/p/1/" }] }),
  linkTrick: await fall({ kommentare: [{ name: "a", text: "t", link: "https://instagram.com.evil.example/p/1/" }] }),
  linkJs: await fall({ kommentare: [{ name: "a", text: "t", link: "javascript:alert(1)" }] }),
  linkLogin: await fall({ kommentare: [{ name: "a", text: "t", link: "https://user:pw@www.instagram.com/p/1/" }] }),
};
const randfall = await senden(SCHL, { datum: "2026-12-22", kanal: "instagram", follower: 0, neueFollower: [], kommentare: [{ name: "a\u0007b‮c", text: "zeile1\r\nzeile2\u0000​", link: "https://instagram.com/p/9/?utm=1" }], nachrichten: [] });
const ansichtRand = await adminGet("social-status");
const ausEin = await adminPost("social-status/schluessel/aus");
const nachAus = await senden(SCHL, gut);
const altAnsicht = await adminGet("social-status");
const e1 = await adminPost("social-status/schluessel");
const SCHL2 = e1.json.schluessel;
const alterSchluessel = await senden(SCHL, gut);
const neuerSchluessel = await senden(SCHL2, { ...gut, datum: "2026-12-18" });
// Bremse: 30 falsche Schlüssel -> 429, auch mit dem richtigen danach (gleiche Adresse)
let bremseLetzte = null; const bremseCodes = [];
for (let i = 0; i < 32; i++) { bremseLetzte = await senden("falsch" + i, gut); bremseCodes.push(bremseLetzte.status); }
const richtigGesperrt = await senden(SCHL2, gut);
jetzt += 3601e3;
const richtigNachStunde = await senden(SCHL2, { ...gut, datum: "2026-12-17" });

test("Schlüssel: ohne Schlüssel vorher 401, erzeugen liefert Klartext genau in dieser Antwort", () => {
  gleich(ohneSchluessel.status, 401);
  wahr(typeof SCHL === "string" && SCHL.length >= 40, "Schlüssel zu kurz");
  wahr(e0.json.gesetzt && e0.json.an && e0.json.erstellt, "Status fehlt");
});
test("Schlüssel: Datei enthält nur den SHA-256-Hash, nie den Klartext; Rechte nur für den Besitzer", () => {
  const d = JSON.parse(dateiSchluessel);
  gleich(d.hash, createHash("sha256").update(SCHL).digest("hex"));
  wahr(!dateiSchluessel.includes(SCHL), "Klartext in der Datei");
  gleich(Object.keys(d).sort(), ["an", "erstellt", "hash"]);
  if (process.platform !== "win32") gleich(statSync(join(ordner, "social-status-schluessel.json")).mode & 0o077, 0, "Rechte zu offen");
});
test("Schlüssel: Admin-Ansicht und alle Antworten enthalten nie Schlüssel oder Hash", () => {
  for (const a of [ansichtNachErzeugen, ansichtMitDaten, ansichtRand, altAnsicht, ausEin]) {
    wahr(!a.text.includes(SCHL) && !a.text.includes(SCHL2), "Schlüssel in Ansicht");
    wahr(!/hash/i.test(a.text), "Hash in Ansicht");
  }
  gleich(Object.keys(ansichtNachErzeugen.json.schluessel).sort(), ["an", "erstellt", "gesetzt"]);
  for (const r of [r1, r2, nachAus, alterSchluessel]) wahr(!r.text.includes(SCHL), "Schlüssel in API-Antwort");
  wahr(!readFileSync(join(ordner, "social-status.json"), "utf8").includes(SCHL), "Schlüssel in der Datendatei");
});
test("Schlüssel: der Melde-Schlüssel gilt hier nicht (eigener Schlüssel)", () => { gleich(meldeSchluesselGeht.status, 401); });
test("Schlüssel: ausschalten -> 403 mit richtigem Schlüssel, Ansicht zeigt aus; neu erzeugen macht den alten ungültig", () => {
  gleich(ausEin.json.an, false); gleich(ausEin.json.gesetzt, true);
  gleich(nachAus.status, 403); gleich(altAnsicht.json.schluessel.an, false);
  gleich(alterSchluessel.status, 401, "alter Schlüssel muss sofort ungültig sein");
  gleich(neuerSchluessel.status, 200);
  wahr(SCHL !== SCHL2);
});
test("Schlüssel: Prüfung ist zeitkonstant gebaut (timingSafeEqual) und lehnt Unfug ab", () => {
  const q = readFileSync(new URL("../server/social-status.js", import.meta.url), "utf8");
  wahr(q.includes("timingSafeEqual"), "timingSafeEqual fehlt");
  gleich(statusSchluesselPruefen(A, SCHL2), "ok"); gleich(statusSchluesselPruefen(A, ""), "falsch"); gleich(statusSchluesselPruefen(A, 5), "falsch"); gleich(statusSchluesselPruefen(A, "x".repeat(500)), "falsch");
});
test("401: fehlender, falscher und anders geformter Kopf", () => {
  gleich(ohneBearer.status, 401); gleich(falscherKopf.status, 401);
  gleich(getAnfrage.status, 405);
});
test("429: nach 30 Fehlversuchen je Adresse gesperrt, auch mit richtigem Schlüssel; nach einer Stunde wieder frei", () => {
  const erste = bremseCodes.indexOf(429);   // einige Fehlversuche der Tests oben zählen schon mit
  wahr(erste > 15 && erste <= 30, "Sperre ab Fehlversuch " + (erste + 5));
  wahr(bremseCodes.slice(0, erste).every((c) => c === 401), "vorher nur 401"); wahr(bremseCodes.slice(erste).every((c) => c === 429), "danach nur 429");
  gleich(richtigGesperrt.status, 429);
  gleich(richtigNachStunde.status, 200);
});
test("429: höchstens 60 Meldungen je Stunde", () => {
  const b = statusBremse(() => jetzt); let n = 0; while (b.erlaubt()) n++;
  gleich(n, 60);
});
test("Annahme: Erfolgsantwort { ok, datum, kanal, ersetzt } und Standardkanal instagram", () => {
  gleich(r1.status, 200); gleich(r1.json, { ok: true, datum: "2026-12-21", kanal: "instagram", ersetzt: false });
});
test("Ersetzen: gleicher Tag + Kanal wird überschrieben (ersetzt: true), kein Doppeleintrag, Kurve ohne Doppelpunkt", () => {
  gleich(r2.status, 200); gleich(r2.json.ersetzt, true);
  const ig = ansichtMitDaten.json.kanaele.instagram, tag = ig.tage.filter((t) => t.datum === "2026-12-21");
  gleich(tag.length, 1); gleich(tag[0].follower, 1300); gleich(tag[0].neueFollower, [{ name: "gandalf" }]);
  gleich(ig.kurve.filter((k) => k.datum === "2026-12-21").length, 1);
  gleich(ig.kurve.map((k) => k.datum), ["2026-12-20", "2026-12-21"], "Kurve aufsteigend");
  gleich(ig.tage.map((t) => t.datum), ["2026-12-21", "2026-12-20"], "Tage neueste zuerst");
});
test("Prüfung Datum: fehlt/kaputt/falsches Format/mehr als 2 Tage in der Zukunft -> 400 mit deutschem Grund; 2 Tage gehen", () => {
  for (const k of ["datumFehlt", "datumKaputt", "datumFormat"]) { wahr(typeof F[k].fehler === "string" && /datum/i.test(F[k].fehler), k + ": " + JSON.stringify(F[k])); }
  wahr(/Zukunft/.test(F.datumZukunft.fehler)); gleich(F.datumZweiTage.status, 200);
});
test("Prüfung follower: nur ganze Zahl 0 bis 10 Mio.", () => {
  for (const k of ["followerText", "followerKomma", "followerNeg", "followerGross", "followerFehlt"]) wahr(/follower/.test(F[k].fehler || ""), k + ": " + JSON.stringify(F[k]));
  gleich(F.followerZehnMio.status, 200);
});
test("Prüfung Kanal, Listen, Namen, Texte", () => {
  wahr(/kanal/.test(F.kanal.fehler)); wahr(/Liste/.test(F.listeKeine.fehler)); wahr(/zu viele/.test(F.listeZuLang.fehler));
  wahr(/name.*zu lang/.test(F.nameLang.fehler)); wahr(/leer/.test(F.nameLeer.fehler)); wahr(/name/.test(F.nameZahl.fehler)); wahr(/Objekt/.test(F.eintragKeinObjekt.fehler));
  wahr(/text.*zu lang/.test(F.textLang.fehler)); wahr(/text/.test(F.textFehlt.fehler));
});
test("Prüfung Link: nur https und nur instagram.com / www.instagram.com", () => {
  for (const k of ["linkHttp", "linkFremd", "linkTrick", "linkJs", "linkLogin"]) wahr(/link/.test(F[k].fehler || ""), k + ": " + JSON.stringify(F[k]));
});
test("Prüfung Körper: kein JSON -> 400, über 256 KB -> 413", () => { gleich(kaputt.status, 400); wahr(/JSON/.test(kaputt.json.fehler)); gleich(zuGross.status, 413); });
test("Prüfung genau an der Grenze: 500 Einträge, 80/2000 Zeichen gehen (direkt geprüft)", () => {
  const b = { datum: "2026-12-21", follower: 0, neueFollower: Array.from({ length: 500 }, (_, i) => ({ name: "n".repeat(80) })), nachrichten: [{ name: "a", text: "t".repeat(2000) }] };
  gleich(statusPruefen(b, jetzt).ok, true);
});
test("Steuerzeichen werden entfernt, Umbrüche im Text bleiben, Link wird normalisiert", () => {
  gleich(randfall.status, 200);
  const t = ansichtRand.json.kanaele.instagram.tage.find((x) => x.datum === "2026-12-22");
  gleich(t.kommentare[0].name, "abc"); gleich(t.kommentare[0].text, "zeile1\nzeile2"); gleich(t.kommentare[0].link, "https://instagram.com/p/9/?utm=1");
});
test("Aufräumen: Namen/Kommentare/Nachrichten nach 90 Tagen weg, Followerzahl bleibt (2 Jahre)", () => {
  const o = mkdtempSync(join(tmpdir(), "skf-sstatus-auf-")), B = adminAblage(o), t0 = Date.parse("2026-12-21T10:00:00Z");
  const eintrag = (d, f) => ({ datum: d, kanal: "instagram", follower: f, neueFollower: [{ name: "x" }], kommentare: [{ name: "x", text: "t", link: null }], nachrichten: [{ name: "x", text: "t" }] });
  statusAufnehmen(B, eintrag("2026-12-20", 500), t0);
  statusAufnehmen(B, eintrag("2026-09-22", 400), t0);   // genau 90 Tage alt: bleibt
  statusAufnehmen(B, eintrag("2026-09-21", 390), t0);   // 91 Tage alt: Details sofort weg
  let s = B.socialStatus();
  gleich(s.eintraege.map((e) => e.datum), ["2026-12-20", "2026-09-22"]);
  gleich(s.verlauf.map((e) => e.datum), ["2026-09-21", "2026-09-22", "2026-12-20"], "Followerzahl bleibt");
  gleich(s.verlauf[0].follower, 390); gleich(Object.keys(s.verlauf[0]).sort(), ["datum", "follower", "kanal"], "im Verlauf keine Namen");
  const spaeter = t0 + 30 * 864e5;
  gleich(statusAufraeumen(B, spaeter).geloescht, 1);   // 22.09. ist jetzt 120 Tage alt
  s = B.socialStatus();
  gleich(s.eintraege.map((e) => e.datum), ["2026-12-20"]); gleich(s.verlauf.length, 3);
  statusAufraeumen(B, t0 + 800 * 864e5);
  s = B.socialStatus(); gleich(s.eintraege.length, 0); gleich(s.verlauf.length, 0, "nach 2 Jahren auch die Zahlen weg");
  gleich(statusAnsicht(B, t0).kanaele.instagram.tage.length, 0);
});
test("Datei: social-status.json existiert im Datenordner, atomar (keine .tmp-Reste)", () => {
  wahr(readdirSync(ordner).includes("social-status.json")); wahr(!readdirSync(ordner).some((n) => n.endsWith(".tmp")), "tmp-Rest");
});
test("Neuer Schlüssel gilt, Ansicht direkt geprüft", () => {
  const o = mkdtempSync(join(tmpdir(), "skf-sstatus-k-")), B = adminAblage(o), e = statusSchluesselErzeugen(B);
  gleich(statusSchluesselPruefen(B, e.schluessel), "ok"); wahr(!JSON.stringify(statusAnsicht(B)).includes(e.schluessel));
});

// ---------- Admin-Darstellung: XSS ----------
const quelle = readFileSync(new URL("../admin/admin.js", import.meta.url), "utf8");
const von = quelle.indexOf("// ---------- Social-Status von Muse"), bis = quelle.indexOf("// ---------- Dialoge, Hilfen");
const block = quelle.slice(von, bis);
const escFn = /function esc\(s\) \{[\s\S]*?\r?\n  \}\r?\n/.exec(quelle)[0], numFn = /function num\(x\) \{[^\n]*\}/.exec(quelle)[0], kurzFn = /function kaKurzdatum\(tag\) \{[^\n]*\}/.exec(quelle)[0];
const ctx = { Date, Number, String, JSON, Math, isFinite, Infinity };
vm.createContext(ctx);
vm.runInContext(escFn + numFn + kurzFn + "function wienTagJetzt() { return '2026-12-21'; }\nvar $ = function () { return null; }; var api = null;\n" + block + "\nthis.SS = SS; this.statusHtml = statusHtml; this.ssTagHtml = ssTagHtml; this.ssLink = ssLink; this.ssKurve = ssKurve;", ctx);
const BOESE = '<img src=x onerror=alert(1)>', BOES_LINK = 'javascript:alert(1)';
const tagMitBoesem = { datum: "2026-12-21", kanal: "instagram", follower: 77, neueFollower: [{ name: BOESE }],
  kommentare: [{ name: '"><script>alert(2)</script>', text: BOESE + "'\"&", link: BOES_LINK }, { name: "ok", text: "t", link: 'https://www.instagram.com/p/1/"onmouseover="alert(3)' }, { name: "gut", text: "t", link: "https://www.instagram.com/p/OK/" }],
  nachrichten: [{ name: BOESE, text: "<svg onload=alert(4)>" }] };
ctx.SS.d = { schluessel: { gesetzt: true, an: true }, tageAufbewahren: 90, kanaele: { instagram: { tage: [tagMitBoesem, { ...tagMitBoesem, datum: "2026-12-20" }], kurve: [{ datum: "2026-12-20", follower: 70 }, { datum: "2026-12-21", follower: 77 }] } } };
const html = ctx.statusHtml();
test("XSS: Texte fremder Instagram-Nutzer werden in der Admin-Darstellung escaped (Funktionstest)", () => {
  wahr(!/<img|<script|<svg onload/i.test(html), "ungeschützte Tags: " + html.slice(0, 200));
  wahr(html.includes("&lt;img src=x onerror=alert(1)&gt;"), "Name nicht escaped");
  wahr(html.includes("&lt;svg onload=alert(4)&gt;"), "Text nicht escaped");
  wahr(!/\s(onerror|onload|onmouseover)=/i.test(html.replace(/&lt;[^&]*&gt;/g, "")), "Ereignis-Attribut im Markup");
});
test("XSS: Links nur https auf instagram.com, mit target=_blank rel=noopener; böse Links werden nicht verlinkt", () => {
  wahr(!html.includes("javascript:"), "javascript: im Markup");
  wahr(!html.includes('"onmouseover'), "Attribut-Ausbruch");
  const treffer = html.match(/<a [^>]*>/g) || [];
  gleich(treffer.length, 2, "nur der gute Link je Tag");   // zwei Tage, je ein guter Link
  for (const a of treffer) wahr(/href="https:\/\/www\.instagram\.com\/p\/OK\/"/.test(a) && /target="_blank"/.test(a) && /rel="noopener/.test(a), a);
  gleich(ctx.ssLink("http://instagram.com/p/1/"), ""); gleich(ctx.ssLink("https://instagram.com.evil.de/x"), ""); gleich(ctx.ssLink("https://www.instagram.com/p/1/"), "https://www.instagram.com/p/1/");
});
test("Admin-Darstellung: Zeile, Kurve (SVG), ältere Tage aufklappbar, ohne Bibliothek", () => {
  wahr(html.includes("77 Follower") && html.includes("<svg") && html.includes("<polyline") && html.includes("Ältere Tage (1)") && html.includes("neuer Kommentar") === false);
  wahr(html.includes("+1 heute") && html.includes("3 neue Kommentare") && html.includes("1 Nachricht"), "Kurzzeile: " + html.slice(0, 600));
  wahr(!/<script|src="http/i.test(quelle.slice(von, bis)), "keine Bibliothek");
});
test("Admin-Quelltext: Schlüssel steht nie in data-Attributen, Klartext nur im Speicher (SS.key)", () => {
  wahr(!/data-wert="[^"]*SS\.key/.test(block) && !/data-[a-z-]+="'\s*\+\s*esc\(SS\.key/.test(block));
  wahr(/case "ss-kopieren": if \(SS\.key\)/.test(quelle));
  const index = readFileSync(new URL("../admin/index.html", import.meta.url), "utf8");
  wahr(index.includes('id="ka-status"') && index.includes('id="ss-zugang"') && index.indexOf('id="ss-zugang"') > index.indexOf('id="ka-einst"'), "Bereiche fehlen / Schlüssel nicht in Einstellungen");
});
// ---------- YouTube-Tagesstand (kanal "youtube": Abonnenten = follower, aufrufe, videos) ----------
const ytGut = { datum: "2026-12-21", kanal: "youtube", follower: 321, aufrufe: 45678, videos: 12, neueFollower: [{ name: "Frodo" }],
  kommentare: [{ name: "sam", text: "Tolles Short!", link: "https://www.youtube.com/watch?v=abc123&lc=xyz" }], nachrichten: [] };
const SCHL_YT = (await adminPost("social-status/schluessel")).json.schluessel;   // frischer Schlüssel (die oberen Tests haben SCHL ausgeschaltet/ersetzt)
const yR1 = await senden(SCHL_YT, ytGut);
const yR2 = await senden(SCHL_YT, { datum: "2026-12-20", kanal: "youtube", abonnenten: 300 });
const yR3 = await senden(SCHL_YT, { datum: "2026-12-19", kanal: "youtube", follower: 290, aufrufe: 100, videos: 3, kommentare: [{ name: "x", text: "t", link: "https://youtu.be/abc" }] });
const yBad = {
  aufrufeText: await senden(SCHL_YT, { ...ytGut, aufrufe: "viel" }), aufrufeNeg: await senden(SCHL_YT, { ...ytGut, aufrufe: -1 }), aufrufeKomma: await senden(SCHL_YT, { ...ytGut, aufrufe: 1.5 }),
  aufrufeGross: await senden(SCHL_YT, { ...ytGut, aufrufe: 100_000_000_001 }), videosGross: await senden(SCHL_YT, { ...ytGut, videos: 100_001 }),
  abosGross: await senden(SCHL_YT, { ...ytGut, follower: 10_000_001 }), abosFehlen: await senden(SCHL_YT, { ...ytGut, follower: undefined }),
  linkInsta: await senden(SCHL_YT, { ...ytGut, kommentare: [{ name: "a", text: "t", link: "https://www.instagram.com/p/1/" }] }),
  linkFremd: await senden(SCHL_YT, { ...ytGut, kommentare: [{ name: "a", text: "t", link: "https://youtube.com.boese.example/x" }] }),
  linkHttp: await senden(SCHL_YT, { ...ytGut, kommentare: [{ name: "a", text: "t", link: "http://www.youtube.com/watch?v=1" }] }),
  kanalFacebook: await senden(SCHL_YT, { ...ytGut, kanal: "facebook" }), kanalTiktok: await senden(SCHL_YT, { ...ytGut, kanal: "tiktok" }),
  instaMitYtLink: await senden(SCHL_YT, { ...gut, kommentare: [{ name: "a", text: "t", link: "https://www.youtube.com/watch?v=1" }] }),
};
const ytAnsicht = await adminGet("social-status");
test("YouTube-Status: Abonnenten, Aufrufe, Videos werden angenommen; Alias „abonnenten“; Antwort nennt den Kanal", () => {
  gleich([yR1.status, yR1.json.kanal, yR1.json.datum, yR2.status, yR3.status], [200, "youtube", "2026-12-21", 200, 200]);
  const k = ytAnsicht.json.kanaele.youtube;
  gleich(k.tage.map((t) => [t.datum, t.follower, t.aufrufe, t.videos]), [["2026-12-21", 321, 45678, 12], ["2026-12-20", 300, undefined, undefined], ["2026-12-19", 290, 100, 3]]);
  gleich(k.kurve.map((p) => p.follower), [290, 300, 321], "Kurve nach Datum");
  gleich(k.kurve[2].aufrufe, 45678);
});
test("YouTube-Status: Instagram bleibt unverändert (Tage, Kurve, Felder; Zusatzfelder aufrufe/videos werden dort nicht gespeichert)", () => {
  const i = ytAnsicht.json.kanaele.instagram;
  wahr(i.tage.length >= 1 && i.tage.every((t) => t.kanal === "instagram" && !("aufrufe" in t) && !("videos" in t)), "Instagram-Tage ohne YouTube-Felder");
  const p = statusPruefen({ ...gut, aufrufe: 5, videos: 5 }, jetzt);
  wahr(p.ok && !("aufrufe" in p.eintrag) && !("videos" in p.eintrag), "bei Instagram ignoriert");
  gleich(p.eintrag.kanal, "instagram");
  const alt = statusPruefen(gut, jetzt);
  gleich(Object.keys(alt.eintrag), ["datum", "kanal", "follower", "neueFollower", "kommentare", "nachrichten"], "Form für Instagram wie bisher");
});
test("YouTube-Status: ungültige Werte -> 400 mit deutschem Grund; YouTube-Links nur https://(www.|m.)youtube.com oder youtu.be, Instagram-Link dort abgelehnt und umgekehrt", () => {
  for (const n of ["aufrufeText", "aufrufeNeg", "aufrufeKomma", "aufrufeGross", "videosGross", "abosGross", "abosFehlen", "linkInsta", "linkFremd", "linkHttp", "kanalFacebook", "kanalTiktok", "instaMitYtLink"])
    wahr(yBad[n].status === 400 && /[a-zäöü]/i.test(yBad[n].json.fehler), n + ": " + yBad[n].status + " " + JSON.stringify(yBad[n].json));
  wahr(/youtube/.test(yBad.linkInsta.json.fehler) && /instagram/.test(yBad.instaMitYtLink.json.fehler), "Fehlertext nennt die richtigen Adressen");
  wahr(/follower|Abonnenten/.test(yBad.abosGross.json.fehler), "Abonnenten");
  wahr(/erlaubt: instagram, youtube/.test(yBad.kanalFacebook.json.fehler), "erlaubte Kanäle genannt");
});
test("YouTube-Status: gleicher Schutz wie Instagram (Schlüssel nötig, 401 ohne, 403 wenn aus – siehe oben; Namen/Texte 90 Tage, Zahl 2 Jahre)", () => {
  const o = mkdtempSync(join(tmpdir(), "skf-sstatus-yt-")), B = adminAblage(o), t0 = Date.parse("2026-12-21T10:00:00Z");
  statusAufnehmen(B, statusPruefen({ ...ytGut, datum: "2026-09-01" }, t0).eintrag, t0);
  statusAufnehmen(B, statusPruefen(ytGut, t0).eintrag, t0);
  const a = statusAnsicht(B, t0).kanaele.youtube;
  gleich(a.tage.map((x) => x.datum), ["2026-12-21"], "der alte Tag (> 90 Tage) ist als Eintrag weg");
  wahr(a.kurve.length === 1 || a.kurve.every((k) => !("name" in k)), "Kurve hat keine Namen");
  const s = JSON.parse(readFileSync(join(o, "social-status.json"), "utf8"));
  wahr(s.verlauf.some((v) => v.datum === "2026-09-01" && v.kanal === "youtube" && v.follower === 321 && v.aufrufe === 45678), "Zahlen bleiben im Verlauf");
  wahr(!JSON.stringify(s.verlauf).includes("Frodo"), "Namen nicht im Verlauf");
});
{
  ctx.SS.d = { schluessel: { gesetzt: true, an: true }, tageAufbewahren: 90, kanaele: { instagram: { tage: [], kurve: [] },
    youtube: { tage: [{ ...ytGut, neueFollower: [{ name: BOESE }], kommentare: [{ name: "x", text: BOESE, link: "https://www.youtube.com/watch?v=1" }, { name: "y", text: "t", link: BOES_LINK }] }, { ...ytGut, datum: "2026-12-20", follower: 300 }], kurve: [{ datum: "2026-12-20", follower: 300 }, { datum: "2026-12-21", follower: 321 }] } } };
  const h = ctx.statusHtml();
  test("YouTube-Darstellung: ▶️ YouTube, Abonnenten, Aufrufe, Videos; Texte escaped; nur YouTube-Links verlinkt; Instagram-Block entfällt ohne Daten", () => {
    wahr(h.includes("▶️ YouTube") && h.includes("321 Abonnenten") && h.includes("45.678 Aufrufe") || h.includes("45,678 Aufrufe") || /45\D678 Aufrufe/.test(h), "Kopfzeile: " + h.slice(0, 500));
    wahr(h.includes("12 Videos") && h.includes("Neue Abonnenten (1)") && h.includes("Ältere Tage (1)") && h.includes("<svg"), "Videos/Abonnenten/Kurve");
    wahr(!/<img|<script|<svg onload/i.test(h.replace(/<svg[^>]*>[\s\S]*?<\/svg>/g, "")), "ungeschützte Tags");
    wahr(h.includes("https://www.youtube.com/watch?v=1") && !h.includes("javascript:"), "Links");
    wahr(!h.includes("📸 Instagram"), "kein leerer Instagram-Block");
  });
}
server.close();
