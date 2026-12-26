// Social-Pakete auf Discord (Feld „discord“, POST /admin/api/social/discord) und YouTube-Titelbild (Feld „youtube.titelbild“).
// Gesendet wird NUR über eine eingespeiste Sende-Funktion – keine echte Verbindung. Alles in einem Wegwerf-Ordner (nie kontodaten/).
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import vm from "node:vm";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler } from "../server/admin.js";
import { socialHandler, paketPruefen, paketeLesen, kanaeleFuer, discordPruefen, discordDateien, DISCORD_TRENNER, zipBauen } from "../server/social.js";
import { WEBHOOK_DATEI_MAX, NACHRICHT_MAX, verlaufNeu, discordTakt } from "../server/discord.js";

console.log("Social auf Discord (Text, Senden von Hand, Titelbild):");
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const ordner = mkdtempSync(join(tmpdir(), "skf-socialdc-")), daten = join(ordner, "daten"), social = join(ordner, "social");
mkdirSync(daten); mkdirSync(social);
const K = kontoAblage(daten), A = adminAblage(daten);
const LINK = "https://spiel.skaldenfeld.com", TOKEN = "GeheimesTestToken_123", WEBHOOK = "https://discord.com/api/webhooks/123456789/" + TOKEN;
const DC = () => ({ de: "**Zwei Endgegner** sind da!\nSpielen: <" + LINK + ">", en: "**Two bosses** are here!\nPlay: <" + LINK + ">" });
const YT = () => ({ datei: "clip-1.mp4", titel: { de: "T #Shorts", en: "T #Shorts" }, beschreibung: { de: "a", en: "b" }, tags: ["Skaldenfeld"] });
const bild = (n) => ({ name: "bild-" + n + ".jpg", art: "bild", breite: 1080, hoehe: 1350 }), clip = (n, x = {}) => ({ name: "clip-" + n + ".mp4", art: "clip", breite: 1080, hoehe: 1920, dauer_s: 20, ...x });
function anlegen(id, extra = {}, dateien = [clip(1), bild(1), { name: "vorschau-clip-1.jpg", art: "vorschau", zu: "clip-1.mp4" }], groessen = {}) {
  mkdirSync(join(social, id), { recursive: true });
  for (const d of dateien) writeFileSync(join(social, id, d.name), Buffer.alloc(groessen[d.name] || 50, d.name));
  const p = { v: 1, id, anlass: "post", zeit: "2026-12-26T12:00:00+01:00", titel: "Titel " + id, texte: { de: "a", en: "b" }, dateien, ...extra };
  writeFileSync(join(social, id, "paket.json"), JSON.stringify(p));
  return p;
}
const lies = (id) => paketeLesen(social).pakete.find((p) => p.id === id);

// ---- Prüfung des Feldes ----
const roh = anlegen("alt");
anlegen("neu", { discord: DC(), youtube: YT() });
test("Discord-Feld: Paket mit Feld wird gelesen (Text = Deutsch, Trenner, Englisch); altes Paket bleibt gültig und bekommt weder Feld noch Kanal", () => {
  const p = lies("neu"), alt = lies("alt");
  gleich(p.discord.text, DC().de + DISCORD_TRENNER + DC().en); gleich(kanaeleFuer(p), ["instagram", "youtube", "discord"]);
  wahr(alt && !("discord" in alt), "altes Paket ohne Feld"); gleich(kanaeleFuer(alt), ["instagram"]);
});
test("Discord-Feld: streng geprüft – Sprache fehlt/leer, fremdes Feld, Hashtags, kein Link, fremder Link, Erwähnungen, Steuerzeichen", () => {
  const g = (d) => discordPruefen(d).grund || "", mit = (de) => g({ ...DC(), de });
  gleich(g(DC()), "", "Gegenprobe gültig");
  for (const [n, d] of [["Text", "x"], ["null", null], ["Liste", []], ["ohne en", { de: DC().de }], ["en leer", { ...DC(), en: "  " }], ["Fremdfeld", { ...DC(), fr: "x" }], ["Zahl", { ...DC(), de: 5 }]]) wahr(g(d).startsWith("discord: "), "abgelehnt: " + n);
  wahr(mit("Los " + LINK + "\n#skaldenfeld").includes("Hashtags") && mit("(#indiegame) " + LINK).includes("Hashtags"), "Hashtags");
  gleich(mit("# Überschrift\nPlatz #1 " + LINK), "", "Überschrift und „#1“ sind keine Hashtags"); gleich(mit(LINK + "/seite#oben"), "", "Sprungmarke im Link ist kein Hashtag");
  wahr(mit("ohne Link").includes("ohne Link") && mit(LINK + ".boese.example").includes("ohne Link") && mit("http://spiel.skaldenfeld.com").includes("ohne Link"), "Link zum Spiel nötig");
  gleich(mit("Spielt auf https://skaldenfeld.com."), "", "Startseite zählt auch, Satzpunkt stört nicht");
  for (const e of ["@everyone", "@here", "<@&123>", "<@123>", "<#123>"]) wahr(mit(e + " " + LINK).includes("Erwähnung"), "Erwähnung: " + e);
  wahr(mit("a\u0007 " + LINK) !== "", "Steuerzeichen");
  wahr(!paketPruefen("alt", { ...roh, discord: { de: "x" } }, social).paket, "kaputtes Feld macht das ganze Paket ungültig");
});
test("Discord-Feld: beide Texte samt Trenner höchstens 2000 Zeichen (genau 2000 geht, 2001 nicht)", () => {
  const rest = NACHRICHT_MAX - DISCORD_TRENNER.length - DC().en.length, de = (n) => (LINK + " ").padEnd(n, "x");
  gleich(discordPruefen({ de: de(rest), en: DC().en }).discord.text.length, 2000);
  wahr(discordPruefen({ de: de(rest + 1), en: DC().en }).grund.includes("2001"), "2001 abgelehnt");
});
const D = (liste, grenze) => discordDateien({ dateien: liste.map(([name, art, groesse]) => ({ name, art, groesse })) }, grenze);
test("Dateiwahl: höchstens 4 Bilder und ein Clip; Grenze 20 MiB je Datei; zu großer Clip bleibt weg (mit Grund), eine kleinere Fassung springt ein; Vorschau- und Titelbild nie", () => {
  gleich(WEBHOOK_DATEI_MAX, 20 * 1024 * 1024);
  const v = D([["c1", "clip", 100], ["b1", "bild", 1], ["b2", "bild", 1], ["b3", "bild", 1], ["b4", "bild", 1], ["b5", "bild", 1], ["v", "vorschau", 1], ["t", "titelbild", 1]], 100);
  gleich([v.bilder, v.clip, v.weggelassen], [["b1", "b2", "b3", "b4"], "c1", [{ name: "b5", art: "bild", groesse: 1, grund: "höchstens 4 Bilder" }]], "genau an der Grenze geht mit");
  const z = D([["c1", "clip", 101], ["b1", "bild", 1]], 100); gleich([z.clip, z.bilder, z.weggelassen[0].grund], [null, ["b1"], "zu groß"]);
  const k = D([["c1", "clip", 101], ["c2", "clip", 60], ["c3", "clip", 50]], 100); gleich([k.clip, k.weggelassen.map((x) => [x.name, x.grund])], ["c2", [["c1", "zu groß"], ["c3", "nur ein Clip je Beitrag"]]]);
});

// ---- YouTube-Titelbild ----
const tb = (t = {}, y = {}, c = {}, groesse = 1000) => {
  const yt = { ...YT(), titelbild: "titelbild-1.jpg", ...y };
  anlegen("tb", { youtube: yt }, [clip(1, c), bild(1), { name: "titelbild-1.jpg", art: "titelbild", breite: 1080, hoehe: 1920, ...t }], { "titelbild-1.jpg": groesse });
  return paketPruefen("tb", JSON.parse(readFileSync(join(social, "tb", "paket.json"), "utf8")), social);
};
test("Titelbild Short: 9:16 ab 1080x1920, höchstens 2 MB, JPG der Art „titelbild“; alles andere wird abgelehnt; ohne das Feld bleibt ein Paket gültig", () => {
  gleich(tb().paket.youtube.titelbild, "titelbild-1.jpg"); wahr(tb({ breite: 2160, hoehe: 3840 }).paket, "größer geht");
  for (const [n, t] of [["zu klein", { breite: 720, hoehe: 1280 }], ["quer", { breite: 1920, hoehe: 1080 }], ["4:5", { breite: 1080, hoehe: 1350 }], ["knapp daneben", { breite: 1081, hoehe: 1920 }], ["ohne Maße", { breite: undefined }]]) wahr((tb(t).grund || "").includes("9:16"), n);
  wahr(tb({}, {}, {}, 2 * 1024 * 1024).paket, "genau 2 MB geht"); wahr(tb({}, {}, {}, 2 * 1024 * 1024 + 1).grund.includes("2 MB"), "ein Byte mehr nicht");
  wahr(tb({}, { titelbild: "bild-1.jpg" }).grund.includes("titelbild"), "gewöhnliches Bild taugt nicht"); wahr(tb({}, { titelbild: "fehlt.jpg" }).grund && tb({}, { titelbild: 5 }).grund, "unbekannt/kein Text");
  wahr(tb({}, { titelbild: undefined }).grund.includes("nicht genannt"), "Titelbild-Datei ohne Verweis");
  wahr(!("titelbild" in lies("neu").youtube), "Paket ohne das Feld unverändert");
});
test("Titelbild Video: 16:9 ab 1280x720", () => {
  const v = (t) => tb(t, { art: "video", titel: { de: "T", en: "T" } }, { breite: 1920, hoehe: 1080 });
  wahr(v({ breite: 1280, hoehe: 720 }).paket, v({ breite: 1280, hoehe: 720 }).grund); wahr(v({ breite: 1920, hoehe: 1080 }).paket);
  wahr(v({ breite: 1080, hoehe: 1920 }).grund.includes("16:9") && v({ breite: 640, hoehe: 360 }).grund.includes("1280x720"), "hochkant/zu klein");
});
tb();
writeFileSync(join(social, "tb", "paket.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(social, "tb", "paket.json"), "utf8")), discord: DC() }));
const zipNamen = async (id) => { const z = (await zipBauen(lies(id), social)).toString("latin1"); return ["discord.txt", "titelbild-1.jpg", "vorschau-clip-1.jpg"].filter((n) => z.includes(n)); };
const zipTb = await zipNamen("tb"), zipAlt = await zipNamen("alt");
test("Titelbild zählt für Discord nicht als Bild; das ZIP enthält Titelbild und discord.txt (altes Paket nicht)", () => {
  gleich(discordDateien(lies("tb")).bilder, ["bild-1.jpg"]); gleich([zipTb, zipAlt], [["discord.txt", "titelbild-1.jpg"], []]);
});

// ---- Senden über HTTP (eingespeiste Sende-Funktion) ----
anlegen("viel", { discord: DC() }, [clip(1), bild(1), bild(2), bild(3), bild(4), bild(5)]);
anlegen("gross", { discord: DC() }, [clip(1), bild(1)], { "clip-1.mp4": WEBHOOK_DATEI_MAX + 1 });
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
A.sitzungenSchreiben({ [createHash("sha256").update("tok-dc").digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });
const gesendet = []; let antwort = async () => ({ ok: true, status: 200 });
const soc = socialHandler(A, { ordner: social });
const admin = adminHandler(K, A, { wurzel, sicher: false, social: soc, discordSende: async (...a) => { gesendet.push(a); return antwort(); } });
const server = createServer(async (req, res) => { try { if (await admin(req, res)) return; if (await soc.muse(req, res)) return; res.writeHead(404).end("?"); } catch { res.writeHead(500).end("x"); } });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
const hole = (pfad, body, cookie = true) => new Promise((ok, nein) => {
  const r = request({ host: "127.0.0.1", port, method: body ? "POST" : "GET", path: pfad, headers: { Host: "localhost:" + port, ...(cookie ? { Cookie: "skaldenfeld_admin=tok-dc" } : {}), ...(body ? { "X-Skaldenfeld": "1", "Content-Type": "application/json" } : {}) } },
    (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => { let j = null; try { j = JSON.parse(s); } catch { /* kein JSON */ } ok({ code: res.statusCode, text: s, daten: j }); }); });
  r.on("error", nein); r.end(body ? JSON.stringify(body) : undefined);
});
const post = (b, cookie) => hole("/admin/api/social/discord", b, cookie), paketIn = (r, id) => r.daten.pakete.find((p) => p.id === id);
const texte = [];   // alle Antworten für die Geheimnis-Prüfung
const merke = (r) => { texte.push(r.text); return r; };

const ohneWh = merke(await post({ id: "neu" })), vorher = gesendet.length;
A.discordWebhookSetzen(WEBHOOK);
const ansicht0 = merke(await hole("/admin/api/social"));
const ohneAnm = await post({ id: "neu" }, false);
const falsch = [await post({ id: "gibts-nicht" }), await post({ id: "alt" }), await post({}), await post({ id: "neu", nochmals: "ja" }), await post({ id: "__proto__" })].map(merke);
const nachFalsch = gesendet.length;
test("Senden: ohne Webhook 400, ohne Anmeldung 401, unbekannt 404, Paket ohne Discord-Text 400, falsche Angaben 400 – dabei geht nie etwas hinaus", () => {
  gleich([ohneWh.code, ohneAnm.code, falsch.map((r) => r.code)], [400, 401, [404, 400, 400, 400, 404]]);
  gleich([vorher, nachFalsch], [0, 0], "nichts gesendet");
});
test("Ansicht: Admin bekommt die Vorschau (Bilder, Clip, Weggelassenes mit Größe); zu großer Clip wird dort genannt", () => {
  gleich(paketIn(ansicht0, "viel").discordVorschau.weggelassen.map((x) => x.name), ["bild-5.jpg"]);
  const g = paketIn(ansicht0, "gross").discordVorschau; gleich([g.clip, g.weggelassen[0].name, g.weggelassen[0].grund, g.grenze], [null, "clip-1.mp4", "zu groß", WEBHOOK_DATEI_MAX]);
  wahr(!("discordVorschau" in paketIn(ansicht0, "alt")), "altes Paket ohne Vorschau");
});

// Erfolg, Doppelsenden, nochmals
const s1 = merke(await post({ id: "viel" })), n1 = gesendet.length, s2 = merke(await post({ id: "viel" })), n2 = gesendet.length;
const s3 = merke(await post({ id: "viel", nochmals: true })), n3 = gesendet.length, verlauf1 = A.discord().verlauf.slice();
test("Senden: Text Deutsch dann Englisch, 4 Bilder und 1 Clip als JPG/MP4, allowed_mentions leer; danach ist „gepostet“ gesetzt und der Verlauf ergänzt", () => {
  const [url, payload, dateien, opts] = gesendet[0];
  gleich([s1.code, n1, url, payload], [200, 1, WEBHOOK, { content: DC().de + DISCORD_TRENNER + DC().en, allowed_mentions: { parse: [] } }]);
  gleich(dateien.map((d) => [d.name, d.typ, Buffer.isBuffer(d.daten) && d.daten.length]), [...[1, 2, 3, 4].map((n) => ["bild-" + n + ".jpg", "image/jpeg", 50]), ["clip-1.mp4", "video/mp4", 50]]);
  wahr(opts.zeitlimit > 15000 && opts.zeitlimit < 60000, "längeres Zeitlimit, aber unter 60 s");
  gleich(paketIn(s1, "viel").stand.discord.von, "chef");
  const v = verlauf1[1]; gleich([v.art, v.ok, v.paket, v.titel, v.von, v.dateien.length, v.text], ["social", true, "viel", "Titel viel", "chef", 5, DC().de + DISCORD_TRENNER + DC().en]);
  gleich([A.discord().letzteVersion, A.discord().letzterTag, A.discord().letzterPost], [null, null, null], "die Tages-Zusammenfassung bleibt unberührt");
});
test("Doppelt senden: schon gepostet → 409 und nichts geht hinaus; ausdrücklich nochmals → gesendet, im Verlauf vermerkt", () => {
  gleich([s2.code, n2, s3.code, n3], [409, 1, 200, 2]); gleich([verlauf1.length, verlauf1[0].nochmals, "nochmals" in verlauf1[1]], [2, true, false]);
});
const hak = await hole("/admin/api/social/gepostet", { id: "neu", kanal: "discord", gepostet: true }), nachHak = await post({ id: "neu" });
const hakAlt = await hole("/admin/api/social/gepostet", { id: "alt", kanal: "discord", gepostet: true });
await hole("/admin/api/social/gepostet", { id: "neu", kanal: "discord", gepostet: false });
test("Haken von Hand sperrt das Senden ebenso (409); Haken bei einem Paket ohne Discord-Text → 400", () => {
  gleich([hak.code, paketIn(hak, "neu").status, nachHak.code, hakAlt.code, gesendet.length], [200, "halb", 409, 400, 2]);
});

// Zwei gleichzeitig
let frei; antwort = () => new Promise((ok) => (frei = () => ok({ ok: true })));
const p1 = post({ id: "neu" }); while (gesendet.length < 3) await new Promise((ok) => setTimeout(ok, 5));
const p2 = await post({ id: "neu" }), p2n = await post({ id: "neu", nochmals: true }), pJetzt = await hole("/admin/api/discord/jetzt", {});
await hole("/admin/api/social/gepostet", { id: "neu", kanal: "instagram", gepostet: true });   // Haken während des Sendens darf nicht verloren gehen
frei(); const p1r = await p1;
test("Gleichzeitig: solange ein Versand läuft, wird jeder weitere abgewiesen (429); ein Haken, der währenddessen gesetzt wird, bleibt erhalten", () => {
  gleich([p2.code, p2n.code, pJetzt.code, p1r.code, gesendet.length], [429, 429, 429, 200, 3]);
  gleich(Object.keys(paketIn(p1r, "neu").stand).sort(), ["discord", "instagram"]);
});

// Fehler
antwort = async () => ({ ok: false, status: 413, grund: "zu groß " + WEBHOOK }); const f1 = merke(await post({ id: "gross" })), dGross = gesendet[gesendet.length - 1][2].map((d) => d.name);
antwort = async () => { throw new Error("kaputt bei " + WEBHOOK + " und " + TOKEN); }; const f2 = merke(await post({ id: "gross" })); texte.push(readFileSync(join(daten, "discord.json"), "utf8"));   // auch der Verlauf direkt nach diesem Fehler
antwort = async () => ({ ok: false, status: 429, retryAfter: 7, grund: "Discord bremst (429)" }); const f3 = merke(await post({ id: "gross" }));
const nachFehler = merke(await hole("/admin/api/social")), dcAnsicht = merke(await hole("/admin/api/discord"));
antwort = async () => ({ ok: true }); const f4 = merke(await post({ id: "gross" }));
test("Fehler: 502, kein Haken, ein Verlaufseintrag mit Zahl der Versuche; danach geht es wieder; zu großer Clip wird nicht mitgeschickt", () => {
  gleich([f1.code, f2.code, f3.code, f3.daten.retryAfter, f4.code], [502, 502, 502, 7, 200]); gleich(dGross, ["bild-1.jpg"]);
  wahr(!paketIn(nachFehler, "gross").stand.discord, "kein Haken nach Fehler");
  const v = dcAnsicht.daten.verlauf[0]; gleich([v.art, v.ok, v.paket, v.versuche], ["social", false, "gross", 3]);
  wahr(/in Discord nachsehen/.test(f2.daten.fehler) && !/in Discord nachsehen/.test(f1.daten.fehler), "ohne Antwort von Discord: Hinweis, erst nachzusehen");
  gleich(dcAnsicht.daten.letzterFehler, null, "die Tages-Zusammenfassung gilt nicht als fehlerhaft");
});
test("Verlauf: Fehlversuche verschiedener Pakete am selben Tag bleiben getrennte Einträge", () => {
  const e = (paket) => ({ zeit: "2026-12-26T10:00:00Z", art: "social", ok: false, paket, fehler: "x" });
  gleich(verlaufNeu(verlaufNeu(verlaufNeu([], e("a")), e("b")), e("a")).map((x) => [x.paket, x.versuche]), [["b", 1], ["a", 2]]);
});

// Muse
const { schluessel } = (await hole("/admin/api/social/schluessel", {})).daten, vorMuse = gesendet.length;
const mWege = [await hole("/api/social/discord?k=" + schluessel, { id: "tb" }, false), await hole("/admin/api/social/discord?k=" + schluessel, { id: "tb" }, false), await hole("/api/social/discord?k=" + schluessel, undefined, false)];
const mApi = merke(await hole("/api/social?k=" + schluessel, undefined, false)), mSeite = merke(await hole("/social/?k=" + schluessel, undefined, false));
const mHaken = await hole("/api/social/gepostet?k=" + schluessel, { id: "tb", kanal: "discord", gepostet: true }, false);
test("Muse: kann nicht senden (404/401), sieht aber den Text zum Kopieren und kann abhaken; keine Admin-Vorschau; Titelbild mit Hinweis auf der Seite", () => {
  gleich([mWege.map((r) => r.code), gesendet.length], [[404, 401, 404], vorMuse]);
  gleich([mApi.daten.pakete.find((p) => p.id === "tb").discord.text, "discordVorschau" in mApi.daten.pakete.find((p) => p.id === "tb")], [DC().de + DISCORD_TRENNER + DC().en, false]);
  gleich([mHaken.code, mHaken.daten.pakete.find((p) => p.id === "tb").stand.discord.von], [200, "Muse"]);
  wahr(mSeite.text.includes("dc:text") && mSeite.text.includes("Titelbild") && mSeite.text.includes("nur, wenn YouTube es für den Kanal anbietet"), "Muse-Seite");
  new vm.Script(/<script>([\s\S]*)<\/script>/.exec(mSeite.text)[1]);   // wirft bei Syntaxfehler
});
test("Geheimnis: Webhook-Adresse und Token stehen in keiner Antwort, nicht im Verlauf, nicht im Stand und nicht im Aufgaben-Protokoll", () => {
  for (const t of [...texte, ...["discord.json", "social-stand.json", "aufgaben.json"].map((n) => { wahr(existsSync(join(daten, n)), n + " vorhanden"); return readFileSync(join(daten, n), "utf8"); })]) wahr(!t.includes(TOKEN) && !t.includes("/api/webhooks/123"), "Adresse gefunden in: " + t.slice(0, 80));
  wahr(readFileSync(join(daten, "discord-webhook.json"), "utf8").includes(TOKEN), "Gegenprobe: in der getrennten Ablage steht sie");
});
anlegen("offen", { discord: { de: "OFFENES-PAKET " + LINK, en: "OPEN " + LINK } });
A.discordSchreiben({ ...A.discord(), an: true });
const planer = [], takt = await discordTakt(A, { wurzel, jetzt: () => Date.parse("2026-12-26T18:30:00+01:00"), sende: async (...a) => { planer.push(JSON.stringify(a[1])); return { ok: true }; } });
test("Kein Zeitplan: der tägliche Planer läuft um 18:30 wirklich, sendet aber nie ein offenes Social-Paket und setzt dort keinen Haken", () => {
  gleich([takt.aktion, planer.length], ["gepostet", 1]); wahr(!planer[0].includes("OFFENES-PAKET")); wahr(!A.socialStand().offen, "kein Haken");
});
await new Promise((ok) => server.close(ok));

// ---- Knopf im Admin: Rückfrage im Knopf, Doppeltipp ist keine Bestätigung ----
const js = readFileSync(join(wurzel, "admin", "admin.js"), "utf8"), von = js.indexOf("  // Discord-Teil eines Pakets: Vorschau"), bis = js.indexOf("  function soLabel(p)");
let uhr = 1000; const rufe = [], uhren = [];
const ctx = vm.createContext({ Date: { now: () => uhr }, setTimeout: (f) => uhren.push(f), clearTimeout() {}, document: { querySelectorAll: () => [] }, DC: { e: { webhookGesetzt: true, kanal: "#neuigkeiten" } },
  SO: { d: { pakete: [{ id: "a", stand: {}, discord: { text: "t" } }] } }, num: Number, esc: (s) => String(s).replace(/</g, "&lt;").replace(/>/g, "&gt;"), dcText: (s) => String(s).replace(/</g, "&lt;").replace(/>/g, "&gt;"), soZeit: () => "26.12.", soDatei: () => "", hinweis() {}, fehlerText: () => "", socialZeigen() {}, ladeDiscord() {}, ladeSocial() {},
  api: (w, b) => { rufe.push([w, JSON.stringify(b)]); return { then() {} }; } });
test("Admin-Knopf: erster Tipp fragt nach, Doppeltipp sendet nicht, zweiter Tipp sendet einmal; ohne Antwort geht die Frage weg; Schon-Gepostet braucht „nochmals“", () => {
  wahr(von > 0 && bis > von, "Abschnitt gefunden");
  vm.runInContext(js.slice(von, bis) + "\nthis.posten = soDcPosten; this.knopf = soDcSenden; this.SD = SD; this.text = soDcText;", ctx);
  const p = ctx.SO.d.pakete[0];
  wahr(ctx.knopf(p).includes(">Auf Discord posten<")); ctx.posten("a"); wahr(ctx.knopf(p).includes("Wirklich in #neuigkeiten posten?") && ctx.knopf(p).includes("Abbrechen")); gleich(rufe.length, 0);
  uhr += 100; ctx.posten("a"); gleich(rufe.length, 0, "Doppeltipp"); uhr += 1000; ctx.posten("a"); ctx.posten("a"); gleich(rufe, [["social/discord", '{"id":"a"}']]);
  ctx.SD.laeuft = ""; ctx.posten("a"); uhren[uhren.length - 1](); wahr(ctx.knopf(p).includes(">Auf Discord posten<"), "Frage läuft ab");
  p.stand.discord = { zeit: "x", von: "chef" }; wahr(ctx.knopf(p).includes("Nochmals auf Discord posten")); ctx.posten("a"); uhr += 1000; ctx.posten("a"); gleich(rufe[1], ["social/discord", '{"id":"a","nochmals":true}']);
  delete p.stand.discord; ctx.SD.laeuft = ""; ctx.posten("a"); p.stand.discord = { zeit: "x", von: "Muse" }; uhr += 1000; ctx.posten("a"); gleich(rufe[2], ["social/discord", '{"id":"a"}'], "Haken kam erst während der Rückfrage: kein nochmals (Server antwortet 409)");
  ctx.SD.laeuft = ""; ctx.DC.e = { webhookGesetzt: false }; wahr(ctx.knopf(p).includes("disabled"), "ohne Webhook gesperrt");
  gleich(ctx.text("<https://spiel.skaldenfeld.com> <b>"), "https://spiel.skaldenfeld.com &lt;b&gt;");
});
rmSync(ordner, { recursive: true, force: true });
