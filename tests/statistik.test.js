// Besucher-Statistik (server/statistik.js + web/zaehler.js): echter HTTP-Weg, Wegwerf-Ordner, einspeisbare Uhr.
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, request } from "node:http";
import { createHash } from "node:crypto";
import { raetselLoesenSync } from "../src/logik/raetsel.js";
import vm from "node:vm";
import { test, gleich, wahr } from "./pruef.js";
import { statistikAblage, zaehlerHandler, quelleErmitteln, schoenQuelle, geraetVon, landVon, inAppVon, istBot, seitenName, wienZeit, tagMinusMonate, tagPlus, MAX_KOERPER, MAX_JE_MINUTE } from "../server/statistik.js";
import { kontoAblage, apiHandler } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler } from "../server/admin.js";

console.log("Besucher-Statistik (server/statistik.js, web/zaehler.js):");

const UA_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const UA_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const UA_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
const UA_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const UA_INSTA = UA_IPHONE + " Instagram 300.0.0.0";
const UA_BOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const UA_HEADLESS = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36";

// ---------- Aufbau: ein Server mit Zähler, Registrierung und Admin ----------
const ordner = mkdtempSync(join(tmpdir(), "skf-stat-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const adminToken = "admin-token-stat", adminCookie = "skaldenfeld_admin=" + adminToken;
A.sitzungenSchreiben({ [createHash("sha256").update(adminToken).digest("hex")]: { name: "chef", bis: Date.now() + 36e5 } });
const vienna = (iso) => Date.parse(iso);   // iso mit Zonenangabe
let zeit = vienna("2026-12-08T12:00:00+01:00");
const stat = statistikAblage(ordner, { jetzt: () => zeit, autoSpeichern: false });
const zaehlerApi = zaehlerHandler(stat);
const kontoApi = apiHandler(K, { sicher: false, beiRegistriert: (e) => stat.registriert(e), raetselOptionen: { bits: 4, teile: 2, minMs: 0 } });   // Rechenrätsel niedrig, ohne Mindestzeit (schneller Test)
const adminApi = adminHandler(K, A, { wurzel: ordner, statistik: stat, sicher: false });
const server = createServer(async (req, res) => {
  if (await adminApi(req, res)) return;
  if (await zaehlerApi(req, res)) return;
  if (await kontoApi(req, res)) return;
  res.writeHead(404).end("?");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
function http(methode, pfad, { kopf = {}, body, roh, ua, ip } = {}) {
  return new Promise((ok, nein) => {
    const daten = roh !== undefined ? roh : body !== undefined ? JSON.stringify(body) : null;
    const k = { Host: "localhost:" + port, ...kopf };
    if (ua) k["User-Agent"] = ua; if (ip) k["X-Forwarded-For"] = ip;
    if (daten !== null) { k["Content-Type"] = "text/plain"; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(t).toString("utf8")); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j, kopf: res.headers }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
}
// Ein Besucher meldet ein Ereignis (wie web/zaehler.js es schickt)
const melde = (ip, ua, e, kopf = {}) => http("POST", "/api/zaehler", { ip, ua, body: e, kopf });
const seite = (extra = {}) => ({ e: "seite", o: "web", s: "/", l: "de-AT", b: "klein", tp: 0, ...extra });
const auswertung = async (q) => (await http("GET", "/admin/api/statistik?" + q, { kopf: { Cookie: adminCookie } })).json;

// ===== Tag 1 (8.12.): Besucher A zweimal (einmal gezählt), B über Google, C im Instagram-Browser, Bot D =====
const a1 = await melde("10.0.0.1", UA_IPHONE, seite({ q: "TikTok", k: "Alpha-Start" }));
const a2 = await melde("10.0.0.1", UA_IPHONE, seite({ q: "TikTok", k: "Alpha-Start" }));
const b1 = await melde("10.0.0.2", UA_WIN, seite({ l: "de-DE", b: "gross", ref: "www.google.com" }));
const c1 = await melde("10.0.0.3", UA_INSTA, seite({ l: "en-US" }));
const botAntwort = await melde("10.0.0.4", UA_BOT, seite());
const headlessAntwort = await melde("10.0.0.5", UA_HEADLESS, seite());
const ohneUa = await melde("10.0.0.6", "", seite());
const tag1 = await auswertung("tage=1&bereich=beides");
const tag1Web = await auswertung("tage=1&bereich=website");
const tag1Spiel = await auswertung("tage=1&bereich=spiel");
const andereIp = await melde("10.0.0.99", UA_IPHONE, seite({ q: "TikTok", k: "Alpha-Start" }));   // Gegenprobe: gleicher Browser, andere IP = anderer Besucher
const tag1Nach = await auswertung("tage=1&bereich=web");

// ===== Tag 2 (9.12.): A kommt wieder = neu gezählt; Live-Anzeige; Mitternacht in Wien =====
zeit = vienna("2026-12-09T12:00:00+01:00");
await melde("10.0.0.1", UA_IPHONE, seite({ q: "TikTok", k: "Alpha-Start" }));
const spielOnline = await melde("10.0.0.1", UA_IPHONE, { e: "online", o: "spiel", s: "/", l: "de-AT", b: "klein" });
const aw1 = await auswertung("tage=1"), live1 = aw1.live, liveD1 = aw1.liveDetail;
zeit += 3 * 60e3;
const aw2 = await auswertung("tage=1"), live2 = aw2.live, liveD2 = aw2.liveDetail;
zeit = vienna("2026-12-09T23:59:00+01:00");
await melde("10.0.0.7", UA_ANDROID, seite({ l: "de-CH" }));
const vorMitternacht = await auswertung("tage=1&bereich=web");
zeit = vienna("2026-12-10T00:01:00+01:00");
await melde("10.0.0.7", UA_ANDROID, seite({ l: "de-CH" }));
const nachMitternacht = await auswertung("tage=1&bereich=web");
stat.flush();
const dateienNachTag2 = readdirSync(join(ordner, "statistik")).sort();

// ===== Vorwoche für den Vergleich: 15.12. und 18.12. =====
zeit = vienna("2026-12-15T10:00:00+01:00");
await melde("10.0.1.1", UA_MAC, seite({ l: "de-AT", ref: "discord.com" }));
await melde("10.0.1.2", UA_MAC, seite({ l: "fr-FR", ref: "skaldenfeld.com" }));   // eigener Referrer = direkt
zeit = vienna("2026-12-18T09:30:00+01:00");
const tagLinks = [["10.0.2.1", UA_IPHONE], ["10.0.2.2", UA_ANDROID], ["10.0.2.3", UA_WIN]];

const raetsel = async (ip, ua) => { const g = await http("GET", "/api/registrieren/raetsel", { ip, ua }); return { token: g.json.token, loesung: raetselLoesenSync(g.json).loesung }; };   // Rechenrätsel der Registrierung
// Trichter am 18.12.: Besucher F geht alle Schritte, danach Registrierung mit Quelle/Kampagne
const F = ["10.0.3.1", UA_IPHONE];
await melde(F[0], F[1], seite({ q: "tiktok", k: "reel-02" }));
await melde(F[0], F[1], { e: "jetzt_spielen", o: "web", s: "/", q: "tiktok", k: "reel-02", l: "de-AT" });
await melde(F[0], F[1], { e: "seite", o: "spiel", s: "/", q: "tiktok", k: "reel-02", l: "de-AT" });
await melde(F[0], F[1], { e: "reg_fenster", o: "spiel", s: "/", q: "tiktok", k: "reel-02", l: "de-AT" });
await melde(F[0], F[1], { e: "mission_start", o: "spiel", s: "/", m: "m2_wald", q: "tiktok", k: "reel-02", l: "de-AT" });   // zählt nicht (nur m1_ankunft)
const regF = await http("POST", "/api/registrieren", { ip: F[0], ua: F[1], kopf: { "X-Skaldenfeld": "1" }, body: { name: "Tester Eins", passwort: "geheimes-passwort", email: "eins@example.org", agb: true, datenschutz: true, quelle: "TikTok", kampagne: "Reel-02", raetsel: await raetsel(F[0], F[1]) } });
await melde(F[0], F[1], { e: "mission_start", o: "spiel", s: "/", m: "m1_ankunft", q: "tiktok", k: "reel-02", l: "de-AT" });
await melde(F[0], F[1], { e: "mission_sieg", o: "spiel", s: "/", m: "m1_ankunft", q: "tiktok", k: "reel-02", l: "de-AT" });
await melde(F[0], F[1], { e: "mission_sieg", o: "spiel", s: "/", m: "m1_ankunft", q: "tiktok", k: "reel-02", l: "de-AT" });   // doppelt: Besucher je Tag einmal
// Besucher G: ohne Quelle im Aufruf, aber schon als „instagram“ (In-App) bekannt → Registrierung ohne quelle nimmt die bekannte
const G = ["10.0.3.2", UA_INSTA];
await melde(G[0], G[1], seite({ l: "de-AT" }));
const regG = await http("POST", "/api/registrieren", { ip: G[0], ua: G[1], kopf: { "X-Skaldenfeld": "1" }, body: { name: "Tester Zwei", passwort: "geheimes-passwort", email: "zwei@example.org", agb: true, datenschutz: true, raetsel: await raetsel(G[0], G[1]) } });
const regFalsch = await http("POST", "/api/registrieren", { ip: "10.0.3.3", ua: UA_WIN, kopf: { "X-Skaldenfeld": "1" }, body: { name: "x", passwort: "kurz", email: "kaputt", agb: true, datenschutz: true, quelle: "tiktok", raetsel: await raetsel("10.0.3.3", UA_WIN) } });   // scheitert: zählt nicht
const kontenText = readFileSync(join(ordner, "konten.json"), "utf8");
// Seiten
await melde("10.0.4.1", UA_WIN, seite({ s: "/web/agb.html", l: "de-DE" }));
await melde("10.0.4.1", UA_WIN, seite({ s: "/web/zufall.html", l: "de-DE" }));
await melde("10.0.4.1", UA_WIN, seite({ o: "spiel", s: "/heerfahrt.html" }));
// Größe und Ratenbremse
const gross = await http("POST", "/api/zaehler", { ip: "10.0.5.1", ua: UA_WIN, roh: JSON.stringify(seite({ q: "x".repeat(3000) })) });
const grossOhneLaenge = await new Promise((ok) => {   // ohne Content-Length (chunked): wird trotzdem begrenzt
  const r = request({ host: "127.0.0.1", port, method: "POST", path: "/api/zaehler", headers: { Host: "localhost:" + port, "User-Agent": UA_WIN, "X-Forwarded-For": "10.0.5.2", "Content-Type": "text/plain", "Transfer-Encoding": "chunked" } }, (res) => { res.resume(); res.on("end", () => ok(res.statusCode)); });
  r.write("{\"e\":\"seite\",\"o\":\"web\",\"q\":\"" + "y".repeat(2500) + "\"}"); r.end();
});
const knappOk = await http("POST", "/api/zaehler", { ip: "10.0.5.3", ua: UA_WIN, roh: JSON.stringify(seite({ q: "z".repeat(1500) })) });
const kaputt = await http("POST", "/api/zaehler", { ip: "10.0.5.4", ua: UA_WIN, roh: "{kein json" });
const unbekannt = await http("POST", "/api/zaehler", { ip: "10.0.5.5", ua: UA_WIN, body: { e: "hacke", o: "web" } });
const ohneBereich = await http("POST", "/api/zaehler", { ip: "10.0.5.6", ua: UA_WIN, body: { e: "seite" } });
const nurPost = await http("GET", "/api/zaehler", { ip: "10.0.5.7", ua: UA_WIN });
const bremseStatus = [];
for (let i = 0; i < MAX_JE_MINUTE + 3; i++) bremseStatus.push((await http("POST", "/api/zaehler", { ip: "10.0.6.1", ua: UA_WIN, body: { e: "online", o: "web", s: "/" } })).status);
const bremseAndere = await http("POST", "/api/zaehler", { ip: "10.0.6.2", ua: UA_WIN, body: { e: "online", o: "web", s: "/" } });
zeit += 61e3;
const bremseNachMinute = await http("POST", "/api/zaehler", { ip: "10.0.6.1", ua: UA_WIN, body: { e: "online", o: "web", s: "/" } });
// CORS
const corsOk = await http("POST", "/api/zaehler", { ip: "10.0.7.1", ua: UA_WIN, body: seite(), kopf: { Origin: "https://skaldenfeld.com" } });
const corsWww = await http("POST", "/api/zaehler", { ip: "10.0.7.2", ua: UA_WIN, body: seite(), kopf: { Origin: "https://www.skaldenfeld.com" } });
const corsLokal = await http("POST", "/api/zaehler", { ip: "10.0.7.3", ua: UA_WIN, body: seite(), kopf: { Origin: "http://localhost:5173" } });
const corsFremd = await http("POST", "/api/zaehler", { ip: "10.0.7.4", ua: UA_WIN, body: seite(), kopf: { Origin: "https://evil.example" } });
const corsFalscherHost = await http("POST", "/api/zaehler", { ip: "10.0.7.5", ua: UA_WIN, body: seite(), kopf: { Origin: "https://skaldenfeld.com.evil.example" } });
const corsGleich = await http("POST", "/api/zaehler", { ip: "10.0.7.6", ua: UA_WIN, body: seite(), kopf: { Origin: "http://localhost:" + port } });
const corsVorab = await http("OPTIONS", "/api/zaehler", { kopf: { Origin: "https://skaldenfeld.com", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" } });
const corsVorabFremd = await http("OPTIONS", "/api/zaehler", { kopf: { Origin: "https://evil.example", "Access-Control-Request-Method": "POST" } });
// Admin
const adminOhne = await http("GET", "/admin/api/statistik?tage=7");
const woche = await auswertung("tage=7&bereich=beides");
const wocheWeb = await auswertung("tage=7&bereich=web");
const wocheSpiel = await auswertung("tage=7&bereich=spiel");
const heute = await auswertung("tage=1");
const tage30 = await auswertung("tage=30");
const tage90 = await auswertung("tage=90");
const kaputtParam = await auswertung("tage=999&bereich=quatsch");
const leerWoche = await (async () => { const leer = statistikAblage(mkdtempSync(join(tmpdir(), "skf-stat-leer-")), { jetzt: () => zeit, autoSpeichern: false }); return leer.auswertung({ tage: 7 }); })();
// Speicher: nur Zusammenfassungen
stat.flush();
const dateien = readdirSync(join(ordner, "statistik")).sort();
const dateiTexte = dateien.map((n) => ({ n, t: readFileSync(join(ordner, "statistik", n), "utf8") }));
const alleDateiText = dateiTexte.map((x) => x.t).join("\n");
// Aufräumen nach 25 Monaten
const altOrdner = mkdtempSync(join(tmpdir(), "skf-stat-alt-"));
zeit = vienna("2026-12-18T12:00:00+01:00");
const altStat = statistikAblage(altOrdner, { jetzt: () => zeit, autoSpeichern: false });
for (const n of ["2024-11-17", "2024-11-18", "2025-06-01", "2026-12-17"]) writeFileSync(join(altOrdner, "statistik", n + ".json"), JSON.stringify({ v: 1, tag: n, reg: 1 }));
writeFileSync(join(altOrdner, "statistik", "notizen.txt"), "bleibt");
const weg = altStat.aufraeumen();
const nachAufraeumen = readdirSync(join(altOrdner, "statistik")).sort();
server.close();

// ---------- Zähl-Skript im Nachbau des Browsers ----------
const zaehlerQuelle = readFileSync(new URL("../web/zaehler.js", import.meta.url), "utf8");
function browser({ host = "skaldenfeld.com", pfad = "/", search = "", ua = UA_IPHONE, webdriver = false, referrer = "", links = [], speicher = {}, lokal = {} } = {}) {
  const gesendet = [], klicks = [], ersetzt = [], ziele = [];
  const sb = {
    navigator: { userAgent: ua, webdriver, language: "de-AT", maxTouchPoints: 5, sendBeacon: (u, t) => { gesendet.push({ via: "beacon", u, t, d: JSON.parse(t) }); return true; } },
    location: { hostname: host, pathname: pfad, search, hash: "", replace: (u) => ziele.push(u) },
    localStorage: { getItem: (k) => (k in lokal ? lokal[k] : null), setItem: (k, v) => { lokal[k] = String(v); }, removeItem: (k) => { delete lokal[k]; } },
    document: { referrer, hidden: false, readyState: "complete", querySelectorAll: () => links, addEventListener: (n, f) => { if (n === "click") klicks.push(f); } },
    sessionStorage: { getItem: (k) => (k in speicher ? speicher[k] : null), setItem: (k, v) => { speicher[k] = String(v); } },
    history: { state: null, replaceState: (s, t, u) => ersetzt.push(u) },
    fetch: (u, o) => { gesendet.push({ via: "fetch", u, o, d: JSON.parse(o.body) }); return Promise.resolve(); },
    setInterval: () => 0, URL, URLSearchParams, JSON, Promise, window: null,
  };
  sb.window = sb; sb.window.innerWidth = 390;
  vm.createContext(sb); vm.runInContext(zaehlerQuelle, sb);
  return { gesendet, klicks, ersetzt, speicher, lokal, ziele, sb };
}
const bLand = browser({ search: "?utm_source=TikTok&utm_campaign=Alpha-Start", links: [{ href: "https://spiel.skaldenfeld.com" }, { href: "/web/agb.html" }] });
const bLandKlick = (() => { const l = { href: "https://spiel.skaldenfeld.com" }, b = browser({ search: "?utm_source=tiktok", links: [l] }); b.klicks[0]({ target: { closest: () => l } }); return { b, l }; })();
const bSpiel = browser({ host: "spiel.skaldenfeld.com", search: "?von=tiktok~alpha-start", referrer: "https://skaldenfeld.com/" });
const bSpielSpaeter = browser({ host: "spiel.skaldenfeld.com", speicher: bSpiel.speicher });
const bWd = browser({ webdriver: true });
const bWdTest = browser({ host: "localhost", pfad: "/web/index.html", search: "?zaehlen=test", webdriver: true });
const bWdEchtTest = browser({ search: "?zaehlen=test", webdriver: true });
const bZuschau = browser({ host: "spiel.skaldenfeld.com", search: "?zuschauen=ABC234" });
const bBot = browser({ ua: UA_BOT });
const bAdmin = browser({ host: "admin.skaldenfeld.com", pfad: "/admin/" });
const bTest = browser({ host: "localhost", pfad: "/", search: "?konto=pflicht" });
const bRef = browser({ referrer: "https://www.google.com/search?q=x" });
const bInApp = browser({ ua: UA_INSTA, links: [{ href: "https://spiel.skaldenfeld.com" }] });

// ---------- Hilfen (rein) ----------
test("Quelle: UTM > fremder Referrer > In-App-Browser > direkt", () => {
  gleich(quelleErmitteln({ quelle: "TikTok", ref: "www.google.com", ua: UA_INSTA }), "tiktok", "UTM schlägt alles");
  gleich(quelleErmitteln({ ref: "www.google.com", ua: UA_INSTA }), "google", "Referrer vor In-App");
  gleich(quelleErmitteln({ ref: "l.instagram.com" }), "instagram");
  gleich(quelleErmitteln({ ref: "out.reddit.com" }), "reddit");
  gleich(quelleErmitteln({ ref: "t.co" }), "x");
  gleich(quelleErmitteln({ ref: "meine-seite.example.org" }), "meine-seite.example.org");
  gleich(quelleErmitteln({ ua: UA_INSTA }), "instagram", "In-App ohne Referrer");
  gleich(quelleErmitteln({ ua: UA_IPHONE + " [FBAN/FBIOS;FBAV/400.0]" }), "facebook");
  gleich(quelleErmitteln({ ua: UA_ANDROID + " musical_ly_30.0.0" }), "tiktok");
  gleich(quelleErmitteln({ ua: UA_ANDROID + " BytedanceWebview/d8a21c6" }), "tiktok");
  gleich(quelleErmitteln({ ua: UA_ANDROID + " WhatsApp/2.23" }), "whatsapp");
  gleich(quelleErmitteln({ ref: "skaldenfeld.com", ua: UA_WIN }), "direkt", "eigener Referrer zählt nicht");
  gleich(quelleErmitteln({ ref: "spiel.skaldenfeld.com" }), "direkt");
  gleich(quelleErmitteln({ ua: UA_WIN }), "direkt");
  gleich(quelleErmitteln({ quelle: "<script>alert(1)</script>" }), "script-alert-1-script", "Sonderzeichen werden entschärft");
  gleich(schoenQuelle("www.tiktok.com"), "tiktok"); gleich(schoenQuelle("google.at"), "google"); gleich(schoenQuelle("DISCORD.GG"), "discord");
});
test("Gerät, Land, Bot, Seitenname", () => {
  gleich([UA_IPHONE, UA_ANDROID, UA_WIN, UA_MAC, "Mozilla/5.0 (X11; Linux x86_64) Firefox/120", "irgendwas"].map((u) => geraetVon(u)), ["iPhone", "Android", "Windows", "Mac", "Linux", "andere"]);
  gleich(geraetVon(UA_MAC, 5), "iPad", "iPadOS meldet sich als Mac, hat aber Touch");
  gleich(geraetVon("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), "iPad");
  gleich(["de-AT", "de-DE", "de-CH", "en-GB", "de", "fr-FR", "", "xx-ZZ"].map(landVon), ["Österreich", "Deutschland", "Schweiz", "Großbritannien", "andere", "Frankreich", "andere", "andere"]);
  gleich(inAppVon(UA_WIN), null);
  wahr(istBot(UA_BOT) && istBot(UA_HEADLESS) && istBot("") && istBot("curl/8.0") && istBot("WhatsApp/2.23 A") && !istBot(UA_IPHONE) && !istBot(UA_WIN) && !istBot(UA_INSTA), "Bot-Erkennung");
  gleich(["/", "/index.html", "/web/index.html", "/web/agb.html", "/datenschutz.html", "/web/zufall", "/bald/x"].map((p) => seitenName("web", p)), ["/", "/", "/", "/agb.html", "/datenschutz.html", "/sonstige", "/sonstige"]);
  gleich(seitenName("spiel", "/heerfahrt.html?x=1"), "/spiel");
});
test("Tag und Stunde richten sich nach Wien, nicht nach UTC", () => {
  gleich(wienZeit(vienna("2026-12-09T23:59:00+01:00")), { tag: "2026-12-09", stunde: 23 });
  gleich(wienZeit(vienna("2026-12-10T00:01:00+01:00")), { tag: "2026-12-10", stunde: 0 });
  gleich(wienZeit(vienna("2026-07-01T00:30:00+02:00")), { tag: "2026-07-01", stunde: 0 }, "Sommerzeit");
  gleich(tagPlus("2026-12-31", 1), "2027-01-01"); gleich(tagPlus("2026-03-01", -1), "2026-02-28");
  gleich(tagMinusMonate("2026-12-18", 25), "2024-11-18"); gleich(tagMinusMonate("2026-03-31", 25), "2024-02-29");
});

// ---------- Besucher ----------
test("Besucher am selben Tag einmal gezählt (Aufrufe zählen jedes Mal)", () => {
  gleich([a1.status, a2.status, b1.status, c1.status], [204, 204, 204, 204]);
  gleich(tag1.aktuell.besucher, 3, "A (zweimal), B und C = 3 Besucher");
  gleich(tag1.aktuell.aufrufe, 4, "vier Seitenaufrufe von drei Besuchern");
  gleich(tag1Web.aktuell.besucher, 3); gleich(tag1Spiel.aktuell.besucher, 0);
});
test("Gegenprobe: gleicher Browser von anderer IP ist ein anderer Besucher", () => {
  gleich(andereIp.status, 204); gleich(tag1Nach.aktuell.besucher, 4);
});
test("Am nächsten Tag wird derselbe Besucher neu gezählt (Tagessalz wechselt)", () => {
  gleich(dateienNachTag2.slice(0, 3), ["2026-12-08.json", "2026-12-09.json", "2026-12-10.json"]);
  const t1 = JSON.parse(dateiTexte.find((x) => x.n === "2026-12-08.json").t), t2 = JSON.parse(dateiTexte.find((x) => x.n === "2026-12-09.json").t);
  gleich(t1.alle.besucher, 4, "8.12.: A, B, C und der Besucher von der anderen IP"); gleich(t2.web.besucher, 2, "9.12.: A wieder da (neu gezählt) + Besucher 7 um 23:59 Wien");
});
test("Mitternacht in Wien (Europe/Vienna): 23:59 und 00:01 sind zwei Tage", () => {
  gleich(vorMitternacht.aktuell.besucher, 2, "9.12.: A (mittags) und Besucher 7 (23:59)"); gleich(nachMitternacht.aktuell.besucher, 1, "neuer Tag 10.12.: Besucher 7 zählt neu, A ist nicht dabei");
  gleich(nachMitternacht.heute, "2026-12-10"); gleich(nachMitternacht.reihe.length, 1);
});
test("Live: 2 Minuten, getrennt nach Website und Spiel", () => {
  gleich(spielOnline.status, 204);
  gleich(live1, { web: 1, spiel: 1 }, "A war gerade auf der Website und im Spiel");
  gleich(live2, { web: 0, spiel: 0 }, "nach 3 Minuten niemand mehr");
});
test("Live-Detail: anonym je Bereich nach Gerät und Land, ohne Kennungen; nach 3 Minuten leer", () => {
  const summe = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  gleich([summe(liveD1.web.geraete), summe(liveD1.spiel.geraete)], [1, 1]);
  gleich(liveD1.spiel.laender, { "Österreich": 1 }, "de-AT → Österreich");
  wahr(!JSON.stringify(liveD1).includes("10.0.0.1"), "keine IP");
  gleich(liveD2, { web: { geraete: {}, laender: {} }, spiel: { geraete: {}, laender: {} } });
});
test("Bot, leerer User-Agent und Headless-Browser werden nicht gezählt (aber still angenommen)", () => {
  gleich([botAntwort.status, headlessAntwort.status, ohneUa.status], [204, 204, 204]);
  gleich(tag1.aktuell.besucher, 3, "nur A, B, C – nicht die Bots");
});

// ---------- Datenschutz im Speicher ----------
test("Keine IP und kein User-Agent in den gespeicherten Dateien", () => {
  gleich(dateien.length >= 4, true, "mehrere Tagesdateien");
  const personenbezug = (t) => /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(t) || /Mozilla|AppleWebKit|Gecko|Chrome\/|Safari\/|Googlebot|HeadlessChrome|Instagram 300|X-Forwarded|127\.0\.0\.1/.test(t) || /\b[0-9a-f]{16}\b/.test(t);
  for (const x of dateiTexte) wahr(!personenbezug(x.t), "Datei " + x.n + " enthält IP/User-Agent/Kennung");
  wahr(!alleDateiText.includes("10.0."), "keine Test-IP");
  wahr(!alleDateiText.includes("eins@example.org") && !alleDateiText.includes("Tester Eins"), "keine Kontodaten");
  gleich(readdirSync(join(ordner, "statistik")).filter((n) => !/^\d{4}-\d{2}-\d{2}\.json$/.test(n)), [], "keine anderen Dateien (z. B. keine .tmp)");
});
test("Gegenprobe zur Prüfung: eine Datei MIT IP oder User-Agent würde auffallen", () => {
  const personenbezug = (t) => /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(t) || /Mozilla|AppleWebKit|Gecko|Chrome\/|Safari\/|Googlebot|HeadlessChrome|Instagram 300|X-Forwarded|127\.0\.0\.1/.test(t) || /\b[0-9a-f]{16}\b/.test(t);
  wahr(personenbezug('{"ip":"10.0.0.1"}'), "IP"); wahr(personenbezug('{"ua":"Mozilla/5.0 (iPhone)"}'), "User-Agent"); wahr(personenbezug('{"id":"0123456789abcdef"}'), "Kennung");
  wahr(!personenbezug('{"geraete":{"iPhone":3},"quellen":{"tiktok":2}}'), "normale Zusammenfassung ist sauber");
});
test("Gespeichert werden Zähler je Seite, Quelle, Kampagne, Gerät, Land und Trichterschritt", () => {
  const t = JSON.parse(dateiTexte.find((x) => x.n === "2026-12-18.json").t);
  wahr(t.web.seiten["/"] > 0 && t.web.seiten["/agb.html"] === 1 && t.web.seiten["/sonstige"] === 1 && t.spiel.seiten["/spiel"] >= 1, "Seiten");
  wahr(t.alle.quellen.tiktok === 1 && t.alle.quellen.instagram === 1, "Quellen");
  wahr(t.alle.kampagnen["reel-02|tiktok"] === 1, "Kampagne");
  wahr(t.alle.geraete.iPhone >= 1 && t.alle.laender["Österreich"] >= 1, "Gerät, Land");
  gleich(t.trichter, { jetzt_spielen: 1, reg_fenster: 1, registriert: 2, mission_start: 1, mission_sieg: 1 });
  gleich(t.regQuellen, { tiktok: 1, instagram: 1 }); gleich(t.regKampagnen, { "reel-02|tiktok": 1 });
});

// ---------- Herkunft ----------
test("Herkunft über den HTTP-Weg: UTM, Referrer, In-App, direkt (eigener Referrer = direkt)", () => {
  const h = Object.fromEntries(tag1Nach.herkunft.map((x) => [x.name, x.besucher]));
  gleich(h, { tiktok: 2, google: 1, instagram: 1 });
  const k = tag1Nach.kampagnen; gleich(k.length, 1); gleich(k[0].kampagne, "alpha-start"); gleich(k[0].quelle, "tiktok"); gleich(k[0].besucher, 2);
  const h2 = Object.fromEntries(woche.herkunft.map((x) => [x.name, x.besucher]));
  wahr(h2.discord === 1 && h2.direkt >= 1, "Discord-Referrer und eigener Referrer (direkt)");
});
test("Geräte und Länder (nur aus der Browser-Sprache)", () => {
  const g = Object.fromEntries(tag1Nach.geraete.map((x) => [x.name, x.n])), l = Object.fromEntries(tag1Nach.laender.map((x) => [x.name, x.n]));
  gleich(g, { iPhone: 3, Windows: 1 }); gleich(l, { "Österreich": 2, "Deutschland": 1, USA: 1 }, "en-US = USA");
  gleich(landVon("pt-BR"), "andere", "nicht aufgeführte Länder = andere");
});

// ---------- Trichter und Registrierung ----------
test("Trichter: Schritte je Besucher einmal; nur die erste Mission zählt", () => {
  const t = woche.trichter;
  gleich([t.jetzt_spielen, t.reg_fenster, t.registriert, t.mission_start, t.mission_sieg], [1, 1, 2, 1, 1]);
  wahr(t.besucher >= 5, "Website-Besucher als Basis");
});
test("Registrierung mit Quelle: der Server zählt „registriert“ und die Quelle, ohne sie ins Konto zu schreiben", () => {
  gleich([regF.status, regG.status], [200, 200]);
  gleich(regFalsch.status, 400, "fehlgeschlagene Registrierung");
  gleich(woche.aktuell.reg, 2, "nur die zwei erfolgreichen zählen");
  const h = Object.fromEntries(woche.herkunft.map((x) => [x.name, x.reg]));
  gleich([h.tiktok, h.instagram], [1, 1], "Registrierung G übernimmt die bekannte Quelle (In-App) des Besuchers");
  const k = woche.kampagnen.find((x) => x.kampagne === "reel-02"); gleich([k.quelle, k.besucher, k.reg], ["tiktok", 1, 1]);
  wahr(!/tiktok|reel-02|quelle|kampagne/i.test(kontenText), "nichts davon im Konto");
});

// ---------- Größe, Rate, Form ----------
test("Körper über 2 KB → 413 (mit und ohne Content-Length), knapp darunter geht", () => {
  gleich(MAX_KOERPER, 2048);
  gleich(gross.status, 413); gleich(grossOhneLaenge, 413); gleich(knappOk.status, 204);
});
test("Ratenbremse: 120 Ereignisse je IP und Minute, dann 429; andere IP und die nächste Minute gehen wieder", () => {
  gleich(bremseStatus.slice(0, MAX_JE_MINUTE).every((s) => s === 204), true, "die ersten 120");
  gleich(bremseStatus.slice(MAX_JE_MINUTE), [429, 429, 429]);
  gleich(bremseAndere.status, 204); gleich(bremseNachMinute.status, 204);
});
test("Falsche Eingaben: kein JSON 400, unbekanntes Ereignis 400, Bereich fehlt 400, GET 405", () => {
  gleich([kaputt.status, unbekannt.status, ohneBereich.status, nurPost.status], [400, 400, 400, 405]);
});

// ---------- CORS ----------
test("CORS: nur skaldenfeld.com, www und lokal – ohne Credentials; fremde Origins 403", () => {
  gleich(corsOk.kopf["access-control-allow-origin"], "https://skaldenfeld.com"); gleich(corsOk.status, 204);
  gleich(corsWww.kopf["access-control-allow-origin"], "https://www.skaldenfeld.com");
  gleich(corsLokal.kopf["access-control-allow-origin"], "http://localhost:5173");
  for (const r of [corsOk, corsWww, corsLokal, corsVorab]) { wahr(r.kopf["access-control-allow-credentials"] === undefined, "nie Credentials"); wahr(r.kopf["access-control-allow-origin"] !== "*", "nie *"); }
  gleich(corsFremd.status, 403); gleich(corsFremd.kopf["access-control-allow-origin"], undefined);
  gleich(corsFalscherHost.status, 403, "skaldenfeld.com.evil.example ist nicht erlaubt");
  gleich(corsGleich.status, 204, "gleiche Origin (Testserver) braucht kein CORS"); gleich(corsGleich.kopf["access-control-allow-origin"], undefined);
  gleich(corsVorab.status, 204); gleich(corsVorab.kopf["access-control-allow-methods"], "POST, OPTIONS"); gleich(corsVorab.kopf["access-control-allow-headers"], "Content-Type");
  gleich(corsVorabFremd.status, 403);
  gleich(corsOk.kopf.vary, "Origin");
});
test("Gegenprobe CORS: Ereignisse fremder Origins werden nicht gezählt", () => {
  const t = JSON.parse(dateiTexte.find((x) => x.n === "2026-12-18.json").t);
  gleich(t.web.besucher >= 1, true);
  const h = Object.fromEntries(woche.herkunft.map((x) => [x.name, x.besucher]));
  wahr(!("evil.example" in h), "kein Eintrag vom fremden Origin");
});

// ---------- Admin-Route ----------
test("Admin: ohne Anmeldung 401, mit Anmeldung Zahlen samt Vorzeitraum", () => {
  gleich(adminOhne.status, 401);
  gleich([woche.tage, woche.bereich, woche.von, woche.bis, woche.vorVon, woche.vorBis], [7, "beides", "2026-12-12", "2026-12-18", "2026-12-05", "2026-12-11"]);
  gleich(woche.vor.besucher, 4 + 2 + 1, "Vorzeitraum 5.–11.12.: 8.12. (4) + 9.12. (A und Besucher 7) + 10.12. (Besucher 7)");
  gleich(woche.reihe.length, 7); gleich(woche.reihe[0].tag, "2026-12-12");
  const d15 = woche.reihe.find((r) => r.tag === "2026-12-15"); gleich(d15.besucher, 2);
  wahr(woche.aktuell.besucher >= 2 + 4, "15.12. + 18.12."); wahr(woche.aktuell.aufrufe >= woche.aktuell.besucher);
  gleich(woche.leer, false);
  gleich(wocheWeb.bereich, "web"); wahr(wocheWeb.aktuell.besucher <= woche.aktuell.besucher && wocheWeb.aktuell.besucher > 0);
  wahr(wocheSpiel.aktuell.besucher >= 1 && wocheSpiel.aktuell.besucher < wocheWeb.aktuell.besucher, "Spiel hat weniger Besucher als die Website");
  gleich(wocheSpiel.aktuell.klicks, woche.aktuell.klicks, "Klicks und Registrierungen sind nicht bereichsabhängig im Rohwert");
});
test("Admin: Heute (je Stunde, gestern bis zur gleichen Uhrzeit), 30 und 90 Tage, ungültige Werte", () => {
  gleich(heute.tage, 1); wahr(heute.reihe.every((r) => typeof r.stunde === "number") && heute.reihe.length === heute.stunde + 1, "eine Zeile je Stunde bis jetzt");
  gleich(heute.vorName, "gestern bis zur gleichen Uhrzeit"); gleich(heute.vorVon, "2026-12-17");
  gleich(tage30.reihe.length, 30); gleich(tage90.reihe.length, 90);
  gleich(tage30.vor.besucher, 0, "vor dem 18.11. gibt es keine Daten"); gleich(tage90.von, "2026-09-20");
  gleich([kaputtParam.tage, kaputtParam.bereich], [7, "beides"]);
});
test("Admin: leere Zustände – keine Daten im Zeitraum ergeben leer:true und Nullen", () => {
  gleich(leerWoche.leer, true); gleich(leerWoche.aktuell, { besucher: 0, aufrufe: 0, klicks: 0, reg: 0, webBesucher: 0, echt: 0, klicksEcht: 0 });
  gleich([leerWoche.herkunft, leerWoche.kampagnen, leerWoche.geraete, leerWoche.laender, leerWoche.seiten], [[], [], [], [], []]);
  gleich(leerWoche.reihe.length, 7);
});
test("Seiten: Startseite, AGB, Sonstige und Spiel getrennt", () => {
  const s = Object.fromEntries(woche.seiten.map((x) => [x.name, x.n]));
  wahr(s["/"] >= 3 && s["/agb.html"] === 1 && s["/sonstige"] === 1 && s["/spiel"] >= 2, JSON.stringify(s));
});

// ---------- Aufräumen ----------
test("Aufräumen: Tagesdateien älter als 25 Monate werden gelöscht, der Rest bleibt", () => {
  gleich(weg, ["2024-11-17.json"]);
  gleich(nachAufraeumen, ["2024-11-18.json", "2025-06-01.json", "2026-12-17.json", "notizen.txt"]);
});
test("Aufräumen im laufenden Betrieb lässt die aktuellen Dateien in Ruhe", () => {
  gleich(stat.aufraeumen(), []); wahr(existsSync(join(ordner, "statistik", "2026-12-18.json")));
});

// ---------- Zähl-Skript (web/zaehler.js) ----------
test("Zähl-Skript: Landingpage meldet per fetch ohne Credentials an den Spiel-Server, mit Herkunft aus der Adresse", () => {
  gleich(bLand.gesendet.length, 1); const g = bLand.gesendet[0];
  gleich([g.via, g.u, g.o.credentials, g.o.keepalive, g.o.mode], ["fetch", "https://spiel.skaldenfeld.com/api/zaehler", "omit", true, "cors"]);
  gleich([g.d.e, g.d.o, g.d.q, g.d.k, g.d.s, g.d.b, g.d.l], ["seite", "web", "TikTok".toLowerCase(), "alpha-start", "/", "klein", "de-AT"]);
  gleich(bLand.speicher["skf-herkunft"], "tiktok~alpha-start", "Herkunft nur im sessionStorage");
  gleich(g.o.headers["Content-Type"].startsWith("text/plain"), true, "einfache Anfrage ohne Vorabprüfung");
});
test("Zähl-Skript: „Jetzt spielen“-Link bekommt ?von=, der Klick wird gezählt", () => {
  gleich(bLand.sb.document.querySelectorAll()[0].href, "https://spiel.skaldenfeld.com/?von=tiktok%7Ealpha-start");
  gleich(bLand.sb.document.querySelectorAll()[1].href, "/web/agb.html", "andere Links bleiben");
  const e = bLandKlick.b.gesendet.map((x) => x.d.e); gleich(e, ["seite", "jetzt_spielen"]);
  gleich(bLandKlick.l.href, "https://spiel.skaldenfeld.com/?von=tiktok");
});
test("Zähl-Skript: Referrer und In-App-Browser geben ohne UTM die Quelle für den Link", () => {
  gleich(bRef.gesendet[0].d.ref, "www.google.com"); gleich(bRef.gesendet[0].d.q, "");
  gleich(bInApp.sb.document.querySelectorAll()[0].href, "https://spiel.skaldenfeld.com/?von=instagram");
});
test("Zähl-Skript: im Spiel per sendBeacon (gleiche Adresse), Herkunft aus ?von=, Adresse wird bereinigt, Tab merkt sie sich", () => {
  const g = bSpiel.gesendet[0];
  gleich([g.via, g.u, g.d.o, g.d.q, g.d.k, g.d.ref], ["beacon", "/api/zaehler", "spiel", "tiktok", "alpha-start", ""], "eigener Referrer wird nicht gemeldet");
  gleich(bSpiel.ersetzt, ["/"], "von= ist aus der Adresse verschwunden");
  gleich(bSpielSpaeter.gesendet[0].d.q, "tiktok", "später im selben Tab ohne Parameter");
  gleich(bSpiel.sb.window.skaldenHerkunft(), { quelle: "tiktok", kampagne: "alpha-start" });
  bSpiel.sb.window.skaldenZaehler("mission_start", { m: "m1_ankunft" });
  gleich(bSpiel.gesendet[1].d.e, "mission_start"); gleich(bSpiel.gesendet[1].d.m, "m1_ankunft");
});
test("Zähl-Skript: kein Zählen bei webdriver, Bot-Kennung, Zuschauer-Modus und Admin-Seiten", () => {
  for (const b of [bWd, bZuschau, bBot, bAdmin]) { gleich(b.gesendet.length, 0); b.sb.window.skaldenZaehler("reg_fenster"); gleich(b.gesendet.length, 0, "auch Spiel-Ereignisse nicht"); }
  gleich(bWdEchtTest.gesendet.length, 0, "?zaehlen=test hilft auf skaldenfeld.com nicht");
});
test("Zähl-Skript: Testschalter ?zaehlen=test erlaubt das Zählen trotz webdriver – nur am Testserver", () => {
  gleich(bWdTest.gesendet.length, 1); gleich(bWdTest.gesendet[0].d.o, "web"); gleich(bWdTest.gesendet[0].u, "/api/zaehler");
  gleich(bTest.gesendet[0].d.o, "spiel");
});

// ---------- Eigene Geräte (Knopf „Das ist mein Gerät“) ----------
test("Eigenes Gerät: der Knopf geht reihum Website → Spiel → Admin, merkt sich je Adresse und zählt dabei nichts", () => {
  const w = browser({ search: "?meingeraet=1" }), s = browser({ host: "spiel.skaldenfeld.com", search: "?meingeraet=1" });
  gleich([w.ziele, s.ziele], [["https://spiel.skaldenfeld.com/?meingeraet=1"], ["https://admin.skaldenfeld.com/admin/?meingeraet=1#statistik"]]);
  gleich([w.lokal, s.lokal, w.gesendet.length + s.gesendet.length], [{ "skf-eigenes-geraet": "1" }, { "skf-eigenes-geraet": "1" }, 0]);
  const aus = browser({ search: "?meingeraet=0", lokal: w.lokal });
  gleich([aus.lokal, aus.ziele, aus.gesendet.length], [{}, ["https://spiel.skaldenfeld.com/?meingeraet=0"], 0]);
  const quatsch = browser({ search: "?meingeraet=https://boese.example" });
  gleich([quatsch.ziele, quatsch.lokal, quatsch.gesendet.length], [[], {}, 1], "nur 1 und 0 gelten, sonst normaler Besuch");
});
test("Eigenes Gerät: alle Ereignisse tragen eg: 1, fremde Geräte nie", () => {
  const b = browser({ host: "spiel.skaldenfeld.com", lokal: { "skf-eigenes-geraet": "1" } });
  b.sb.window.skaldenZaehler("reg_fenster");
  gleich(b.gesendet.map((x) => x.d.eg), [1, 1]); gleich(b.sb.window.skaldenHerkunft().eigen, true);
  const f = browser({ host: "spiel.skaldenfeld.com" }); gleich("eg" in f.gesendet[0].d, false); gleich("eigen" in f.sb.window.skaldenHerkunft(), false);
  f.sb.window.skaldenEigenesGeraet(true); f.sb.window.skaldenZaehler("online"); gleich(f.gesendet[1].d.eg, 1, "Testkonto angemeldet: ab da getrennt");
});
test("Eigenes Gerät: zählt nur im Block „eigene“ – nicht bei Besuchern, Trichter, Registrierungen und „gerade online“", () => {
  const o = mkdtempSync(join(tmpdir(), "skf-stat-eigen-")), s = statistikAblage(o, { jetzt: () => zeit, autoSpeichern: false });
  const z = (ua, e) => s.zaehlen({ ip: "1.2.3.4", ua, e });
  z(UA_IPHONE, seite({ eg: 1 })); z(UA_IPHONE, seite({ eg: 1 })); z(UA_IPHONE, { e: "seite", o: "spiel", eg: 1 }); z(UA_IPHONE, { e: "jetzt_spielen", o: "web", eg: 1 }); z(UA_IPHONE, { e: "aktiv", o: "web", s: "/", eg: 1 });
  s.registriert({ ip: "1.2.3.4", ua: UA_IPHONE, eigen: true });
  z(UA_WIN, seite());
  const pruefe = (a, wo) => {
    gleich(a.eigene, { besucher: 1, aufrufe: 3, reg: 1, geraete: [{ name: "iPhone", n: 1 }] }, wo);
    gleich([a.aktuell.besucher, a.aktuell.aufrufe, a.aktuell.klicks, a.aktuell.reg, a.aktuell.echt, a.trichter.besucher, a.trichter.jetzt_spielen, a.trichter.registriert], [1, 1, 0, 0, 0, 1, 0, 0], wo);
    gleich(a.geraete, [{ name: "Windows", n: 1 }], wo);
  };
  const a = s.auswertung({ tage: 1 }); pruefe(a, "laufend"); gleich(a.live, { web: 1, spiel: 0 });
  gleich(s.auswertung({ tage: 1, bereich: "web" }).eigene.aufrufe, 2); gleich(s.auswertung({ tage: 1, bereich: "spiel" }).eigene.aufrufe, 1);
  s.flush(); pruefe(statistikAblage(o, { jetzt: () => zeit, autoSpeichern: false }).auswertung({ tage: 1 }), "nach Neustart aus der Datei");
  z(UA_ANDROID, seite({ eg: "1" })); gleich(s.auswertung({ tage: 1 }).eigene.besucher, 1, "nur die Zahl 1 gilt");
});
test("Eigenes Gerät: alte Tagesdateien ohne den Block zählen als 0", () => {
  gleich(leerWoche.eigene, { besucher: 0, aufrufe: 0, reg: 0, geraete: [] });
  gleich(altStat.auswertung({ tage: 7 }).eigene, { besucher: 0, aufrufe: 0, reg: 0, geraete: [] });
});
