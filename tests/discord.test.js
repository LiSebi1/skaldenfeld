// Tägliche Discord-Zusammenfassung der Neuigkeiten (server/discord.js + Admin-Routen /admin/api/discord…).
// Alles in Wegwerf-Ordnern (nie kontodaten/). Die echte senden()-Funktion spricht nur mit einem lokalen http-Server (Testoption
// { unverschluesselt: true, host, port }); eine Verbindung zu Discord gibt es nie. Der Admin-Teil nutzt eine eingespeiste Sende-Funktion.
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, statSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler, DISCORD_TEST_TEXT } from "../server/admin.js";
import {
  webhookPruefen, uhrzeitPruefen, wienZeit, wienZuMs, versionVergleich, auswahl, nachrichtBauen, nachrichtGroesse, bilderSammeln,
  multipartBauen, senden, karteLesen, karteNachricht, anzahlNeuerungen, discordTakt, discordPlanen, discordPosten, discordVorschau, SPIEL_URL, MAX_VERSUCHE, verlaufNeu, VERLAUF_MAX,
} from "../server/discord.js";

console.log("Discord-Zusammenfassung:");
const GEHEIM = "SECRETtoken_99-xyz", WH = "https://discord.com/api/webhooks/123456789/" + GEHEIM;
const wegwerf = (n) => mkdtempSync(join(tmpdir(), "skf-discord-" + n + "-"));
const E = (version, datum, uhrzeit, titel, extra = {}) => ({ version, datum, uhrzeit, titel, ...extra });
const UTC = (j, m, t, h = 0, mi = 0) => Date.UTC(j, m - 1, t, h, mi);
function projekt(eintraege) {   // Wegwerf-Projektordner mit src/daten/neuigkeiten.json und web/bilder/neu/
  const w = wegwerf("proj");
  mkdirSync(join(w, "src", "daten"), { recursive: true }); mkdirSync(join(w, "web", "bilder", "neu"), { recursive: true });
  writeFileSync(join(w, "src", "daten", "neuigkeiten.json"), JSON.stringify({ _hinweis: "x", versionen: eintraege }));
  return w;
}
const schreibeNeuigkeiten = (w, eintraege) => writeFileSync(join(w, "src", "daten", "neuigkeiten.json"), JSON.stringify({ versionen: eintraege }));
const beschreibung = (p) => p.embeds.map((e) => e.description).join("\n");

// ---------- Adresse ----------
test("Webhook-Adresse: gute Formen", () => {
  for (const u of ["https://discord.com/api/webhooks/1/abc", WH, "https://discordapp.com/api/webhooks/12/a_B-c", "https://ptb.discord.com/api/webhooks/12/abc", "https://canary.discord.com/api/webhooks/12/abc", "https://canary.discordapp.com/api/webhooks/12/abc"])
    wahr(webhookPruefen(u), u);
});
test("Webhook-Adresse: schlechte Formen", () => {
  for (const u of ["http://discord.com/api/webhooks/1/abc", "https://discord.com.evil.de/api/webhooks/1/abc", "https://evil.de/https://discord.com/api/webhooks/1/abc",
    "https://evildiscord.com/api/webhooks/1/abc", "https://discord.com@evil.de/api/webhooks/1/abc", "https://discord.com/api/webhooks/x/abc", "https://discord.com/api/webhooks/1/",
    "https://discord.com/api/webhooks/1/abc/extra", "https://discord.com/api/webhooks/1/abc?x=1", "https://discord.com/api/webhooks/1/abc#f", "https://discord.com:8080/api/webhooks/1/abc",
    "https://discord.com/api/webhooks/1/abc\n", " https://discord.com/api/webhooks/1/abc", "https://foo.discord.com/api/webhooks/1/abc", "https://discord.com/api/v9/webhooks/1/abc",
    "", "discord.com/api/webhooks/1/abc", null, undefined, 12345, {}, "https://discord.com/api/webhooks/1/" + "a".repeat(500)])
    wahr(!webhookPruefen(u), String(u));
});
test("Gegenprobe: eine naive Prüfung würde die falschen Adressen durchlassen (der Test unterscheidet also)", () => {
  const naiv = (u) => String(u).startsWith("https://discord.com");
  wahr(naiv("https://discord.com.evil.de/api/webhooks/1/abc") && !webhookPruefen("https://discord.com.evil.de/api/webhooks/1/abc"));
  wahr(naiv("https://discord.com@evil.de/x") && !webhookPruefen("https://discord.com@evil.de/x"));
});
test("Uhrzeit prüfen", () => {
  for (const u of ["00:00", "18:00", "23:59", "09:05"]) wahr(uhrzeitPruefen(u), u);
  for (const u of ["24:00", "18:60", "6:00", "18:0", "18-00", "", null, 1800, "18:00 "]) wahr(!uhrzeitPruefen(u), String(u));
});

// ---------- Wiener Zeit ----------
test("Wiener Zeit: 18:00 Wien = 16:00 UTC im Juli, 17:00 UTC im Dezember", () => {
  gleich(wienZuMs("2026-07-15", "18:00"), UTC(2026, 7, 15, 16, 0));
  gleich(wienZuMs("2026-12-19", "18:00"), UTC(2026, 12, 19, 17, 0));
  gleich(wienZeit(UTC(2026, 7, 15, 16, 0)), { datum: "2026-07-15", std: 18, min: 0 });
  gleich(wienZeit(UTC(2026, 12, 19, 17, 0)), { datum: "2026-12-19", std: 18, min: 0 });
  gleich(wienZeit(UTC(2026, 12, 19, 23, 30)), { datum: "2026-12-20", std: 0, min: 30 });   // nach Mitternacht Wien = nächster Tag
  gleich(wienZeit(UTC(2026, 7, 15, 22, 30)), { datum: "2026-07-16", std: 0, min: 30 });
  wahr(Number.isNaN(wienZuMs("kein-datum", "18:00")));
});
test("Wiener Zeit: Umstellungstage (29.3. und 25.10.2026)", () => {
  gleich(wienZuMs("2026-03-28", "18:00"), UTC(2026, 3, 28, 17, 0));   // noch Winterzeit
  gleich(wienZuMs("2026-03-29", "18:00"), UTC(2026, 3, 29, 16, 0));   // schon Sommerzeit
  gleich(wienZuMs("2026-10-24", "18:00"), UTC(2026, 10, 24, 16, 0));
  gleich(wienZuMs("2026-10-25", "18:00"), UTC(2026, 10, 25, 17, 0));
});

// ---------- Versionen und Auswahl ----------
test("Version vergleichen (semver, nicht als Text)", () => {
  gleich(versionVergleich("0.7.132", "0.7.99"), 1);
  gleich(versionVergleich("0.7.9", "0.7.10"), -1);
  gleich(versionVergleich("0.8.0", "0.7.200"), 1);
  gleich(versionVergleich("1.0.0", "0.99.99"), 1);
  gleich(versionVergleich("0.7.132", "0.7.132"), 0);
});
const LISTE = [E("0.7.132", "2026-12-18", "21:27", "Musik bleibt an", { behoben: ["Musik läuft weiter."] }), E("0.7.130", "2026-12-18", "21:15", "Handel", { verbessert: ["Handel klarer."] }),
  E("0.7.99", "2026-12-17", "10:00", "Alt", { neu: ["Etwas Altes."] })];
test("Auswahl nach Version: alles, was größer als die letzte gepostete Version ist, neueste zuerst", () => {
  gleich(auswahl(LISTE, { letzteVersion: "0.7.99", jetzt: UTC(2026, 12, 19, 17) }).map((e) => e.version), ["0.7.132", "0.7.130"]);
  gleich(auswahl(LISTE, { letzteVersion: "0.7.130", jetzt: UTC(2026, 12, 19, 17) }).map((e) => e.version), ["0.7.132"]);
  gleich(auswahl(LISTE, { letzteVersion: "0.7.132", jetzt: UTC(2026, 12, 19, 17) }), []);
  gleich(auswahl([E("0.7.9", "2026-12-18", "10:00", "a"), E("0.7.10", "2026-12-18", "11:00", "b")], { letzteVersion: "0.7.9" }).map((e) => e.version), ["0.7.10"]);   // 10 > 9
});
test("Erster Lauf (noch nie gepostet): nur die letzten 24 Stunden (Wiener Zeit)", () => {
  const l = [E("0.7.3", "2026-12-19", "10:00", "heute"), E("0.7.2", "2026-12-18", "19:00", "gestern Abend"), E("0.7.1", "2026-12-17", "16:00", "zu alt")];
  gleich(auswahl(l, { letzteVersion: null, jetzt: wienZuMs("2026-12-19", "18:00") }).map((e) => e.version), ["0.7.3", "0.7.2"]);
  gleich(auswahl(l, { letzteVersion: null, jetzt: wienZuMs("2026-12-19", "18:00") + 24 * 3600e3 }).map((e) => e.version), []);   // einen Tag später: alles älter als 24 h
  gleich(auswahl([E("0.1.0", "kaputt", "x", "t")], { letzteVersion: null, jetzt: Date.now() }), []);
});

// ---------- Nachricht ----------
test("Nachricht: Titel, Version, Abschnitte, Link, Farbe, keine Pings", () => {
  const p = nachrichtBauen([E("0.7.132", "2026-12-19", "10:00", "Musik bleibt an", { neu: ["Neuer Punkt."], verbessert: ["Besser."], behoben: ["Behoben @everyone."] })], { datum: "2026-12-19" });
  gleich(p.allowed_mentions, { parse: [] });
  gleich(p.embeds.length, 1);
  gleich(p.embeds[0].title, "📜 Neu in Skaldenfeld – 19.12.2026");
  gleich(p.embeds[0].color, 0xE8B04A);
  const t = p.embeds[0].description;
  wahr(t.includes("**v0.7.132 · Musik bleibt an**"), t);
  wahr(t.includes("✨ **Neu:** Neuer Punkt.") && t.includes("🔧 **Verbessert:** Besser.") && t.includes("🐞 **Behoben:** Behoben @everyone."), t);
  wahr(t.indexOf("Neu:") < t.indexOf("Verbessert:") && t.indexOf("Verbessert:") < t.indexOf("Behoben:"), "Reihenfolge");
  wahr(t.endsWith("▶ Jetzt spielen: https://spiel.skaldenfeld.com"), t);
  gleich(SPIEL_URL, "https://spiel.skaldenfeld.com");
  wahr(!p.embeds[0].image, "ohne Bilder kein image");
});
test("Nachricht: ein Embed je Tag, mehrere Versionen je Tag, Bild-Anhang als image", () => {
  const p = nachrichtBauen([E("0.7.3", "2026-12-19", "10:00", "C", { neu: ["c"] }), E("0.7.2", "2026-12-19", "09:00", "B", { neu: ["b"] }), E("0.7.1", "2026-12-18", "09:00", "A", { neu: ["a"] })], { bildNamen: ["bild.jpg", "zwei.png"] });
  gleich(p.embeds.map((e) => e.title), ["📜 Neu in Skaldenfeld – 19.12.2026", "📜 Neu in Skaldenfeld – 18.12.2026"]);
  wahr(p.embeds[0].description.indexOf("v0.7.3") < p.embeds[0].description.indexOf("v0.7.2"), "neueste zuerst");
  gleich(p.embeds[0].image, { url: "attachment://bild.jpg" });
  wahr(!p.embeds[1].image, "nur das erste Bild groß");
  wahr(p.embeds[1].description.endsWith(SPIEL_URL) && !p.embeds[0].description.includes("Jetzt spielen"), "Link nur im letzten Embed");
});
test("Nachricht: Überlänge wird sauber gekürzt (≤ 6000 gesamt, ≤ 4096 je Embed, ≤ 256 Titel, mit Hinweis)", () => {
  const text = "Wort ".repeat(60);   // 300 Zeichen je Punkt
  const gross = []; for (let v = 40; v >= 1; v--) gross.push(E("0.7." + v, "2026-12-" + String(1 + (v % 9)).padStart(2, "0"), "10:00", "Titel " + v, { neu: [text, text], behoben: [text] }));
  const p = nachrichtBauen(gross, {});
  wahr(nachrichtGroesse(p) <= 6000, "gesamt " + nachrichtGroesse(p));
  wahr(p.embeds.length <= 10);
  for (const e of p.embeds) wahr(e.description.length <= 4096 && e.title.length <= 256, "Embed zu lang");
  const t = p.embeds[p.embeds.length - 1].description;
  wahr(/… und \d+ weitere Änderungen – alles im Spiel unter 📜 Neuigkeiten/.test(t), t.slice(-200));
  wahr(t.endsWith(SPIEL_URL));
  const n = Number(/und (\d+) weitere/.exec(t)[1]), enthalten = (beschreibung(p).match(/\*\*(Neu|Verbessert|Behoben):\*\*/g) || []).length;
  gleich(n + enthalten, 40 * 3, "jede Änderung ist entweder enthalten oder in der Zahl");
  const winzig = nachrichtBauen([E("0.7.1", "2026-12-19", "10:00", "T", { neu: ["x".repeat(5000)] })], {});   // ein einzelner riesiger Punkt
  wahr(nachrichtGroesse(winzig) <= 6000 && winzig.embeds[0].description.length <= 4096);
  const einzel = nachrichtBauen([E("0.7.1", "2026-12-19", "10:00", "T", { neu: ["kurz"] })], {});
  wahr(!/weitere/.test(beschreibung(einzel)), "ohne Überlänge kein Hinweis");
});

// ---------- Bilder und Multipart ----------
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("JFIF-test\r\n--fake--\r\n"), Buffer.from([0, 1, 2, 255])]);
const wBild = projekt([]);
for (const n of ["a.jpg", "b.png", "c.webp", "d.gif", "e.jpg", "f.jpeg", "doppelt.jpg"]) writeFileSync(join(wBild, "web", "bilder", "neu", n), JPG);
writeFileSync(join(wBild, "web", "bilder", "neu", "text.txt"), "kein Bild");
writeFileSync(join(wBild, "web", "bilder", "neu", "gross.jpg"), Buffer.alloc(8 * 1024 * 1024 + 1));
writeFileSync(join(wBild, "web", "bilder", "neu", "leer.jpg"), Buffer.alloc(0));
mkdirSync(join(wBild, "kontodaten")); writeFileSync(join(wBild, "kontodaten", "x.jpg"), "GEHEIM");
mkdirSync(join(wBild, "bilder")); writeFileSync(join(wBild, "bilder", "x.jpg"), "ausserhalb web");
test("Bilder: höchstens 4, neueste zuerst, fehlende/zu große/falsche Endung übersprungen", () => {
  const l = [E("0.7.3", "2026-12-19", "10:00", "x", { bilder: ["web/bilder/neu/fehlt.jpg", "web/bilder/neu/a.jpg", "web/bilder/neu/text.txt", "web/bilder/neu/gross.jpg", "web/bilder/neu/leer.jpg"] }),
    E("0.7.2", "2026-12-19", "09:00", "y", { bilder: ["web/bilder/neu/b.png", "web/bilder/neu/a.jpg", "web/bilder/neu/c.webp"] }), E("0.7.1", "2026-12-19", "08:00", "z", { bilder: ["web/bilder/neu/d.gif", "web/bilder/neu/e.jpg"] })];
  const b = bilderSammeln(l, wBild);
  gleich(b.map((x) => x.name), ["a.jpg", "b.png", "c.webp", "d.gif"]);
  gleich(b.map((x) => x.typ), ["image/jpeg", "image/png", "image/webp", "image/gif"]);
  wahr(b[0].daten.equals(JPG));
  gleich(bilderSammeln([E("0.1.0", "2026-12-19", "1:0", "k", { bilder: ["web/bilder/neu/fehlt.jpg"] })], wBild), [], "fehlende Datei: überspringen, nicht abbrechen");
});
test("Bilder: Pfade mit .. , absolut, außerhalb von web/ oder mit Laufwerk werden abgelehnt", () => {
  for (const pfad of ["web/../kontodaten/x.jpg", "../x.jpg", "web/bilder/../../kontodaten/x.jpg", "web/bilder/neu/../../../kontodaten/x.jpg", "/etc/x.jpg", "C:/x.jpg", "C:\\x.jpg", "kontodaten/x.jpg", "bilder/x.jpg", "web\\..\\kontodaten\\x.jpg", "web//bilder/neu/a.jpg", "web/bilder/neu/a.jpg\u0000.png", 5, null, {}])
    gleich(bilderSammeln([E("0.1.0", "2026-12-19", "10:00", "k", { bilder: [pfad] })], wBild), [], String(pfad));
  gleich(bilderSammeln([E("0.1.0", "2026-12-19", "10:00", "k", { bilder: "web/bilder/neu/a.jpg" })], wBild), [], "bilder muss eine Liste sein");
});
test("Bilder: gleicher Dateiname aus zwei Ordnern bekommt einen eigenen Anhangsnamen; doppelt genannt zählt einmal", () => {
  mkdirSync(join(wBild, "web", "bilder", "zwei"), { recursive: true }); writeFileSync(join(wBild, "web", "bilder", "zwei", "a.jpg"), JPG);
  const b = bilderSammeln([E("0.1.0", "2026-12-19", "10:00", "k", { bilder: ["web/bilder/neu/a.jpg", "web/bilder/neu/a.jpg", "web/bilder/zwei/a.jpg"] })], wBild);
  gleich(b.length, 2); wahr(b[0].name !== b[1].name, b.map((x) => x.name).join());
});
test("Multipart: Grenze, payload_json und files[0..n] korrekt, Dateiinhalt unverändert", () => {
  const payload = { allowed_mentions: { parse: [] }, embeds: [{ title: "ä" }] };
  const m = multipartBauen(payload, [{ name: "a.jpg", typ: "image/jpeg", daten: JPG }, { name: "b b.png", typ: "image/png", daten: Buffer.from("PNG") }], "GRENZE123");
  gleich(m.grenze, "GRENZE123");
  const s = m.koerper.toString("latin1");
  wahr(s.startsWith("--GRENZE123\r\nContent-Disposition: form-data; name=\"payload_json\"\r\nContent-Type: application/json\r\n\r\n"), "Beginn");
  wahr(s.endsWith("\r\n--GRENZE123--\r\n"), "Ende");
  wahr(s.includes('name="files[0]"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'), "Teil 0");
  wahr(s.includes('name="files[1]"; filename="b_b.png"\r\nContent-Type: image/png\r\n\r\nPNG\r\n--GRENZE123--'), "Teil 1 (Name bereinigt)");
  const i = m.koerper.indexOf(JPG); wahr(i > 0 && m.koerper.slice(i, i + JPG.length).equals(JPG), "Bytes unverändert");
  const json = m.koerper.slice(m.koerper.indexOf("\r\n\r\n") + 4, m.koerper.indexOf("\r\n--GRENZE123", 10)).toString("utf8");
  gleich(JSON.parse(json), payload);
  gleich((s.match(/--GRENZE123\r\n/g) || []).length, 3, "drei Teile");
  const ohne = multipartBauen(payload, []).koerper.toString("latin1"); wahr(!ohne.includes("files["), "ohne Dateien keine Dateiteile");
});

// ---------- senden() gegen einen lokalen http-Server ----------
function fakeDiscord(antwort) {
  const log = [];
  const s = createServer((req, res) => {
    const c = []; req.on("data", (d) => c.push(d));
    req.on("end", () => { log.push({ url: req.url, headers: req.headers, body: Buffer.concat(c), methode: req.method }); antwort(req, res, log.length); });
  });
  return new Promise((ok) => s.listen(0, "127.0.0.1", () => ok({ port: s.address().port, log, zu: () => s.close() })));
}
const fd = await fakeDiscord((req, res, n) => {
  if (n === 1 || n === 2) return res.writeHead(204).end();
  if (n === 3) return res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "3" }).end(JSON.stringify({ message: "You are being rate limited.", retry_after: 1.5, global: false }));
  if (n === 4) return res.writeHead(400, { "Content-Type": "application/json" }).end(JSON.stringify({ message: "Ungültig bei " + req.url + " und Token " + GEHEIM }));
  if (n === 5) return;   // hängt → Zeitlimit
  res.writeHead(200).end("{}");
});
const lokal = { unverschluesselt: true, host: "127.0.0.1", port: fd.port };
const sPlain = await senden(WH, { content: "hallo" }, [], lokal);
const sMulti = await senden(WH, { content: "bild", embeds: [{ image: { url: "attachment://a.jpg" } }] }, [{ name: "a.jpg", typ: "image/jpeg", daten: JPG }], lokal);
const s429 = await senden(WH, { content: "x" }, [], lokal);
const s400 = await senden(WH, { content: "x" }, [], lokal);
const t0 = Date.now(), sZeit = await senden(WH, { content: "x" }, [], { ...lokal, zeitlimit: 250 }), dauerZeit = Date.now() - t0;
const sSchlecht = await senden("http://discord.com/api/webhooks/1/abc", { content: "x" }, [], lokal);
const sEvil = await senden("https://discord.com.evil.de/api/webhooks/1/abc", { content: "x" }, [], lokal);
const nachSchlecht = fd.log.length;
const tot = await freierPortTot();
const sTot = await senden(WH, { content: "x" }, [], { unverschluesselt: true, host: "127.0.0.1", port: tot });
function freierPortTot() { return new Promise((ok) => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); }); }
fd.zu();
test("senden: einfache JSON-Nachricht (204 = ok), Weg und Kopf stimmen", () => {
  gleich(sPlain, { ok: true, status: 204 });
  const a = fd.log[0];
  gleich(a.methode, "POST"); gleich(a.url, "/api/webhooks/123456789/" + GEHEIM);
  wahr(/^application\/json/.test(a.headers["content-type"]));
  gleich(JSON.parse(a.body.toString()), { content: "hallo" });
  gleich(a.headers.host, "discord.com");
});
test("senden: mit Bildern als multipart/form-data (payload_json + files[0])", () => {
  gleich(sMulti.ok, true);
  const a = fd.log[1], m = /^multipart\/form-data; boundary=(.+)$/.exec(a.headers["content-type"]);
  wahr(m, a.headers["content-type"]);
  const s = a.body.toString("latin1");
  wahr(s.startsWith("--" + m[1] + "\r\n") && s.endsWith("--" + m[1] + "--\r\n"));
  wahr(s.includes('name="payload_json"') && s.includes('name="files[0]"; filename="a.jpg"'));
  wahr(a.body.indexOf(JPG) > 0, "Bytes angekommen");
  gleich(a.headers["content-length"], String(a.body.length));
});
test("senden: 429 liefert Fehler mit retry_after", () => { gleich(s429.ok, false); gleich(s429.status, 429); gleich(s429.retryAfter, 1.5); wahr(/429/.test(s429.grund) && /2 s/.test(s429.grund), s429.grund); });
test("senden: Fehlertexte enthalten nie Webhook-Adresse oder Token (auch wenn der Server sie zurückspiegelt)", () => {
  gleich(s400.ok, false); gleich(s400.status, 400);
  wahr(s400.grund.includes("400"), s400.grund);
  for (const r of [s400, s429, sZeit, sTot, sSchlecht, sEvil]) wahr(!JSON.stringify(r).includes(GEHEIM) && !JSON.stringify(r).includes("123456789"), JSON.stringify(r));
  wahr(s400.grund.includes("***"), "Token ersetzt: " + s400.grund);
});
test("senden: Zeitlimit und nicht erreichbarer Server", () => {
  gleich(sZeit.ok, false); wahr(/Zeitlimit/.test(sZeit.grund) && dauerZeit < 3000, sZeit.grund + " " + dauerZeit);
  gleich(sTot.ok, false); wahr(/fehlgeschlagen/.test(sTot.grund), sTot.grund);
});
test("senden: auch mit Testoption bleibt die Adressprüfung streng (nichts geht raus)", () => {
  gleich(sSchlecht, { ok: false, grund: "Webhook-Adresse ungültig" }); gleich(sEvil, { ok: false, grund: "Webhook-Adresse ungültig" });
  gleich(nachSchlecht, 5, "keine zusätzliche Anfrage beim Fake-Server");
});

// ---------- Planer ----------
const URL_OK = WH;
function ablage(an = true, extra = {}) {
  const A = adminAblage(wegwerf("abl")); A.discordSchreiben({ ...A.discord(), an, ...extra }); A.discordWebhookSetzen(URL_OK); return A;
}
function fakeSende(ergebnisse = []) { const f = async (url, payload, dateien) => { f.aufrufe.push({ url, payload, dateien }); const r = ergebnisse.length ? ergebnisse.shift() : { ok: true }; return typeof r === "function" ? r() : r; }; f.aufrufe = []; return f; }
const W = (datum, uhr) => wienZuMs(datum, uhr);   // Wiener Wanduhr → ms
const PL = [E("0.7.132", "2026-12-19", "10:00", "Neu heute", { neu: ["Heute neu."] }), E("0.7.131", "2026-12-18", "20:00", "Gestern", { behoben: ["Gestern behoben."] }), E("0.7.100", "2026-12-10", "10:00", "Alt", { neu: ["Alt."] })];
const wP = projekt(PL);
const L1 = {};   // Ergebnisse je Szenario (alles vorab, der Test-Runner ist synchron)
{ // 1) Schalter aus / kein Webhook
  const aus = ablage(false), s = fakeSende();
  L1.aus = await discordTakt(aus, { wurzel: wP, jetzt: () => W("2026-12-19", "18:30"), sende: s }); L1.ausAufrufe = s.aufrufe.length;
  const ohneWh = ablage(true); ohneWh.discordWebhookSetzen(""); const s2 = fakeSende();
  L1.ohneWh = await discordTakt(ohneWh, { wurzel: wP, jetzt: () => W("2026-12-19", "18:30"), sende: s2 }); L1.ohneWhAufrufe = s2.aufrufe.length;
}
{ // 2) vor 18:00 nichts, 18:00 genau einmal pro Tag, erster Lauf = 24 h
  const A = ablage(true), s = fakeSende(); const lauf = (ms) => discordTakt(A, { wurzel: wP, jetzt: () => ms, sende: s });
  L1.v1759 = await lauf(W("2026-12-19", "17:59")); L1.v1759Aufrufe = s.aufrufe.length;
  L1.v1800 = await lauf(W("2026-12-19", "18:00")); L1.v1800Aufrufe = s.aufrufe.length; L1.erstePayload = s.aufrufe[0] && s.aufrufe[0].payload; L1.erstUrl = s.aufrufe[0] && s.aufrufe[0].url;
  L1.nach1 = A.discord();
  L1.v1801 = await lauf(W("2026-12-19", "18:01")); L1.v2359 = await lauf(W("2026-12-19", "23:59")); L1.spaetAufrufe = s.aufrufe.length;
  L1.naechsterMorgen = await lauf(W("2026-12-20", "08:00")); L1.morgenAufrufe = s.aufrufe.length;
  schreibeNeuigkeiten(wP, [E("0.7.133", "2026-12-20", "12:00", "Nachlieferung", { neu: ["Neuer Tag."] }), ...PL]);
  L1.tag2 = await lauf(W("2026-12-20", "18:00")); L1.tag2Aufrufe = s.aufrufe.length; L1.tag2Payload = s.aufrufe[1] && s.aufrufe[1].payload; L1.nach2 = A.discord();
  schreibeNeuigkeiten(wP, PL);
}
{ // 3) Nachholen am Abend (Server war um 18:00 aus), Sommerzeit-Schwelle
  const A = ablage(true), s = fakeSende(); const lauf = (ms) => discordTakt(A, { wurzel: wP, jetzt: () => ms, sende: s });
  L1.nachholen = await lauf(W("2026-12-19", "21:40")); L1.nachholenAufrufe = s.aufrufe.length;
  const B = ablage(true), s2 = fakeSende(); const lauf2 = (ms) => discordTakt(B, { wurzel: wP, jetzt: () => ms, sende: s2 });
  L1.winter1659 = await lauf2(UTC(2026, 12, 19, 16, 59)); L1.winter1700 = await lauf2(UTC(2026, 12, 19, 17, 0));
  // Sommer: Einträge relativ zum Juli
  const wJ = projekt([E("0.9.1", "2026-07-15", "09:00", "Sommer", { neu: ["Sonne."] })]), C = ablage(true), s3 = fakeSende(); const lauf3 = (ms) => discordTakt(C, { wurzel: wJ, jetzt: () => ms, sende: s3 });
  L1.sommer1559 = await lauf3(UTC(2026, 7, 15, 15, 59)); L1.sommer1600 = await lauf3(UTC(2026, 7, 15, 16, 0)); L1.sommerAufrufe = s3.aufrufe.length;
  // Eigene Uhrzeit
  const D = ablage(true, { uhrzeit: "07:30" }), s4 = fakeSende();
  L1.uhr0729 = await discordTakt(D, { wurzel: wP, jetzt: () => W("2026-12-19", "07:29"), sende: s4 }); L1.uhr0730 = await discordTakt(D, { wurzel: wP, jetzt: () => W("2026-12-19", "07:30"), sende: s4 });
}
{ // 4) nichts Neues → kein Post, letzterTag gesetzt
  const A = ablage(true, { letzteVersion: "0.7.132" }), s = fakeSende();
  L1.leer = await discordTakt(A, { wurzel: wP, jetzt: () => W("2026-12-19", "18:00"), sende: s }); L1.leerAufrufe = s.aufrufe.length; L1.leerAblage = A.discord();
  L1.leer2 = await discordTakt(A, { wurzel: wP, jetzt: () => W("2026-12-19", "18:05"), sende: s });
}
{ // 5) Fehler: letzterFehler, höchstens 4 Versuche (1 + 3) am selben Tag, am nächsten Tag wieder
  const A = ablage(true), s = fakeSende([{ ok: false, grund: "kaputt bei " + URL_OK }, { ok: false, grund: "kaputt 2" }, { ok: false, grund: "kaputt 3" }, { ok: false, grund: "kaputt 4" }]);
  const lauf = (ms) => discordTakt(A, { wurzel: wP, jetzt: () => ms, sende: s });
  L1.f = []; for (let i = 0; i < 6; i++) L1.f.push((await lauf(W("2026-12-19", "18:0" + i))).aktion);
  L1.fAufrufe = s.aufrufe.length; L1.fAblage = A.discord();
  schreibeNeuigkeiten(wP, [E("0.7.140", "2026-12-20", "12:00", "Neuer Tag", { neu: ["x"] }), ...PL]);
  L1.fTag2 = (await lauf(W("2026-12-20", "18:00"))).aktion; L1.fTag2Aufrufe = s.aufrufe.length;   // Folgetag: neuer Versuch (Fake liefert jetzt ok)
  L1.fNach = A.discord(); schreibeNeuigkeiten(wP, PL);
  const B = ablage(true), s2 = fakeSende([{ ok: false, grund: "einmal" }, { ok: true }]);
  await discordTakt(B, { wurzel: wP, jetzt: () => W("2026-12-19", "18:00"), sende: s2 }); const fehlerDa = !!B.discord().letzterFehler;
  const r = await discordTakt(B, { wurzel: wP, jetzt: () => W("2026-12-19", "18:01"), sende: s2 });
  L1.erholt = { fehlerDa, aktion: r.aktion, ablage: B.discord() };
  const C = ablage(true), s3 = fakeSende([() => { throw new Error("Absturz " + URL_OK); }]);
  L1.wirft = await discordTakt(C, { wurzel: wP, jetzt: () => W("2026-12-19", "18:00"), sende: s3 }); L1.wirftAblage = C.discord();
}
{ // 6) Zeitgeber (echte Minuten-Schleife verkürzt auf 15 ms)
  const A = ablage(true), s = fakeSende(); let ms = W("2026-12-19", "17:58");
  const t = discordPlanen(A, { wurzel: wP, jetzt: () => ms, intervallMs: 15, sende: s });
  await new Promise((ok) => setTimeout(ok, 80)); L1.planerVor = s.aufrufe.length;
  ms = W("2026-12-19", "18:00"); await new Promise((ok) => setTimeout(ok, 120)); L1.planerNach = s.aufrufe.length;
  clearInterval(t); L1.planerUnref = typeof t.hasRef === "function" ? t.hasRef() : null;
}
test("Planer: Schalter aus oder kein Webhook → nichts", () => {
  gleich(L1.aus.aktion, "aus"); gleich(L1.ausAufrufe, 0); gleich(L1.ohneWh.aktion, "kein-webhook"); gleich(L1.ohneWhAufrufe, 0);
});
test("Planer: vor 18:00 nichts, ab 18:00 genau ein Post pro Tag", () => {
  gleich(L1.v1759.aktion, "zu-frueh"); gleich(L1.v1759Aufrufe, 0);
  gleich(L1.v1800.aktion, "gepostet"); gleich(L1.v1800Aufrufe, 1);
  gleich(L1.v1801.aktion, "schon-heute"); gleich(L1.v2359.aktion, "schon-heute"); gleich(L1.spaetAufrufe, 1);
  gleich(L1.nach1.letzterTag, "2026-12-19"); gleich(L1.nach1.letzteVersion, "0.7.132");
  gleich(L1.nach1.letzterPost.versionen, ["0.7.132", "0.7.131"]); wahr(!L1.nach1.letzterFehler);
  gleich(L1.erstUrl, URL_OK, "der Planer sendet an die gespeicherte Adresse");
  gleich(L1.naechsterMorgen.aktion, "zu-frueh", "am nächsten Morgen wird nicht nachgeholt"); gleich(L1.morgenAufrufe, 1);
});
test("Planer: erster Lauf nimmt nur die letzten 24 h; der Post enthält diese Versionen", () => {
  const t = beschreibung(L1.erstePayload);
  wahr(t.includes("v0.7.132") && t.includes("v0.7.131") && !t.includes("v0.7.100"), t);
  gleich(L1.erstePayload.allowed_mentions, { parse: [] });
});
test("Planer: nächster Tag postet nur, was seit der letzten gepostet Version dazukam (Datei wird frisch gelesen)", () => {
  gleich(L1.tag2.aktion, "gepostet"); gleich(L1.tag2Aufrufe, 2);
  const t = beschreibung(L1.tag2Payload);
  wahr(t.includes("v0.7.133") && !t.includes("v0.7.132") && !t.includes("v0.7.131"), t);
  gleich(L1.nach2.letzteVersion, "0.7.133"); gleich(L1.nach2.letzterTag, "2026-12-20");
});
test("Planer: war der Server um 18:00 aus, wird am selben Abend nachgeholt", () => { gleich(L1.nachholen.aktion, "gepostet"); gleich(L1.nachholenAufrufe, 1); });
test("Planer: Sommer-/Winterzeit (Dezember 17:00 UTC, Juli 16:00 UTC)", () => {
  gleich(L1.winter1659.aktion, "zu-frueh"); gleich(L1.winter1700.aktion, "gepostet");
  gleich(L1.sommer1559.aktion, "zu-frueh"); gleich(L1.sommer1600.aktion, "gepostet"); gleich(L1.sommerAufrufe, 1);
});
test("Planer: eigene Uhrzeit aus den Einstellungen", () => { gleich(L1.uhr0729.aktion, "zu-frueh"); gleich(L1.uhr0730.aktion, "gepostet"); });
test("Planer: nichts Neues → kein Post, aber letzterTag gesetzt (und dann Ruhe)", () => {
  gleich(L1.leer.aktion, "nichts-neues"); gleich(L1.leerAufrufe, 0); gleich(L1.leerAblage.letzterTag, "2026-12-19"); gleich(L1.leerAblage.letzteVersion, "0.7.132");
  gleich(L1.leer2.aktion, "schon-heute");
});
test("Planer: Fehler → letzterFehler (ohne Adresse), höchstens 4 Versuche am Tag, am nächsten Tag wieder", () => {
  gleich(L1.f, ["fehler", "fehler", "fehler", "fehler", "aufgegeben", "aufgegeben"]); gleich(L1.fAufrufe, MAX_VERSUCHE); gleich(MAX_VERSUCHE, 4);
  wahr(L1.fAblage.letzterFehler && L1.fAblage.letzterFehler.text, "letzterFehler da");
  wahr(!JSON.stringify(L1.fAblage).includes(GEHEIM), "Token nicht in der Ablage");
  gleich(L1.fAblage.letzterTag, null, "Tag bleibt offen"); gleich(L1.fAblage.versuche.n, 4);
  gleich(L1.fTag2, "gepostet"); gleich(L1.fTag2Aufrufe, 5); gleich(L1.fNach.letzterFehler, null); gleich(L1.fNach.versuche, null);
});
test("Planer: nach einem Fehler klappt der nächste Takt und löscht den Fehler", () => {
  gleich(L1.erholt.fehlerDa, true); gleich(L1.erholt.aktion, "gepostet"); gleich(L1.erholt.ablage.letzterFehler, null); gleich(L1.erholt.ablage.letzterTag, "2026-12-19");
});
test("Planer: eine werfende Sende-Funktion wird zum Fehler (ohne Adresse im Text)", () => {
  gleich(L1.wirft.aktion, "fehler"); wahr(!JSON.stringify(L1.wirft).includes(GEHEIM) && !JSON.stringify(L1.wirftAblage).includes(GEHEIM));
});
test("Planer: Zeitgeber prüft laufend, postet erst ab 18:00 und nur einmal; hält den Prozess nicht am Leben", () => {
  gleich(L1.planerVor, 0); gleich(L1.planerNach, 1); gleich(L1.planerUnref, false);
});
// ---------- Vorschau ----------
test("Vorschau ohne zu senden: Versionen und Embeds, Bildhinweis", () => {
  const w = projekt([E("0.7.5", "2026-12-19", "10:00", "Mit Bild", { neu: ["Bild."], bilder: ["web/bilder/neu/a.jpg", "web/bilder/neu/fehlt.jpg"] })]);
  writeFileSync(join(w, "web", "bilder", "neu", "a.jpg"), JPG);
  const A = ablage(true), v = discordVorschau(A, { wurzel: w, jetzt: wienZuMs("2026-12-19", "12:00") });
  gleich(v.versionen.map((x) => x.version), ["0.7.5"]); gleich(v.bilder, ["web/bilder/neu/a.jpg"]); gleich(v.bilderFehlen, 1);
  gleich(v.embeds[0].image, { url: "attachment://a.jpg" });
  const leer = discordVorschau(ablage(true, { letzteVersion: "0.7.5" }), { wurzel: w, jetzt: wienZuMs("2026-12-19", "12:00") });
  gleich(leer.anzahl, 0); gleich(leer.embeds, []);
});

// ---------- Tageskarte ----------
const KE = [E("0.7.9", "2026-12-19", "10:00", "Neun", { neu: ["Eins.", "Zwei."], bilder: ["web/bilder/neu/a.jpg", "web/bilder/neu/b.png"] }),
  E("0.7.8", "2026-12-19", "09:00", "Acht", { behoben: ["Drei."], verbessert: [], bilder: ["web/bilder/neu/c.webp", "web/bilder/neu/d.gif", "web/bilder/neu/tag-2026-12-19.jpg"] })];
const wK = projekt(KE), wK0 = projekt(KE), wK1 = projekt([E("0.7.9", "2026-12-19", "10:00", "Neun", { neu: ["Eins."] })]);
const KARTEBYTES = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from("TAGESKARTE")]);
for (const w of [wK, wK0, wK1]) for (const n of ["a.jpg", "b.png", "c.webp", "d.gif"]) writeFileSync(join(w, "web", "bilder", "neu", n), JPG);
writeFileSync(join(wK, "web", "bilder", "neu", "tag-2026-12-19.jpg"), KARTEBYTES);
writeFileSync(join(wK1, "web", "bilder", "neu", "tag-2026-12-19.png"), KARTEBYTES);
writeFileSync(join(wK0, "web", "bilder", "neu", "tag-2026-12-18.jpg"), KARTEBYTES);   // falscher Tag
const K1 = {};
{
  const A = ablage(true), s = fakeSende();
  K1.mit = await discordTakt(A, { wurzel: wK, jetzt: () => W("2026-12-19", "18:00"), sende: s }); K1.mitCall = s.aufrufe[0];
  K1.vorMit = discordVorschau(ablage(true), { wurzel: wK, jetzt: W("2026-12-19", "12:00") });
  const B = ablage(true), s2 = fakeSende();
  K1.ohne = await discordTakt(B, { wurzel: wK0, jetzt: () => W("2026-12-19", "18:00"), sende: s2 }); K1.ohneCall = s2.aufrufe[0];
  K1.vorOhne = discordVorschau(ablage(true), { wurzel: wK0, jetzt: W("2026-12-19", "12:00") });
  const C = ablage(true), s3 = fakeSende();
  await discordTakt(C, { wurzel: wK1, jetzt: () => W("2026-12-19", "18:00"), sende: s3 }); K1.einsCall = s3.aufrufe[0];
}
test("Tageskarte: Textzeile mit Anzahl der Neuerungen, kein Embed, Karte zuerst, höchstens 3 Anhänge", () => {
  gleich(K1.mit.aktion, "gepostet");
  const p = K1.mitCall.payload;
  gleich(p.content, "📜 **Neu im Tal** – 3 Neuerungen seit gestern · 🧪 Alpha-Test · ▶ https://spiel.skaldenfeld.com");
  wahr(!p.embeds, "kein Embed"); gleich(p.allowed_mentions, { parse: [] });
  gleich(K1.mitCall.dateien.map((d) => d.name), ["tag-2026-12-19.jpg", "a.jpg", "b.png"]);
  wahr(K1.mitCall.dateien[0].daten.equals(KARTEBYTES), "Karte unverändert"); gleich(K1.mitCall.dateien[0].typ, "image/jpeg");
});
test("Tageskarte: eine Neuerung = Einzahl; .png wird auch erkannt", () => {
  wahr(K1.einsCall.payload.content.includes("– 1 Neuerung seit gestern"), K1.einsCall.payload.content);
  gleich(K1.einsCall.dateien.map((d) => d.name), ["tag-2026-12-19.png"]); gleich(K1.einsCall.dateien[0].typ, "image/png");
  gleich(anzahlNeuerungen(KE), 3); gleich(karteNachricht(KE).content.includes("3 Neuerungen"), true);
});
test("Ohne Tageskarte (oder nur für einen anderen Tag): Rückfall auf das Embed mit bis zu 4 Bildern", () => {
  gleich(K1.ohne.aktion, "gepostet");
  const p = K1.ohneCall.payload;
  wahr(Array.isArray(p.embeds) && p.embeds.length === 1 && !p.content, JSON.stringify(Object.keys(p)));
  gleich(K1.ohneCall.dateien.map((d) => d.name), ["a.jpg", "b.png", "c.webp", "d.gif"]);
  gleich(p.embeds[0].image, { url: "attachment://a.jpg" });
});
test("Vorschau zeigt, ob die Tageskarte für den Post-Tag da ist", () => {
  gleich([K1.vorMit.karte.da, K1.vorMit.karte.tag, K1.vorMit.karte.name], [true, "2026-12-19", "tag-2026-12-19.jpg"]);
  gleich(K1.vorMit.embeds, []); wahr(K1.vorMit.content.includes("3 Neuerungen")); gleich(K1.vorMit.bilder, ["web/bilder/neu/a.jpg", "web/bilder/neu/b.png"]);
  gleich(K1.vorOhne.karte.da, false); gleich(K1.vorOhne.karte.name, "tag-2026-12-19.jpg"); wahr(K1.vorOhne.embeds.length === 1);
});
test("karteLesen: nur tag-JJJJ-MM-TT unter web/bilder/neu/, Pfad-Tricks und fremde Tage liefern nichts", () => {
  wahr(karteLesen(wK, "2026-12-19")); gleich(karteLesen(wK, "2026-12-18"), null);
  for (const t of ["../x", "2026-12-19.jpg", "2026-12-19/../../x", "a", "", null, "2026-1-1", "../../kontodaten/x"]) gleich(karteLesen(wK, t), null, String(t));
});

// ---------- Admin-HTTP ----------
const jetztWien = wienZeit(Date.now() - 3600e3);
const wA = projekt([E("0.7.200", jetztWien.datum, String(jetztWien.std).padStart(2, "0") + ":" + String(jetztWien.min).padStart(2, "0"), "Frisch", { neu: ["Ganz frisch."] })]);
const ordner = wegwerf("admin"), K = kontoAblage(ordner), AA = adminAblage(ordner);
adminAnlegen(AA, "chef", "sehr-geheimes-pw-1"); { const a = AA.admins(); a.chef.totp = "ABCDEFGH"; AA.adminsSchreiben(a); }
const token = "admin-token-discord", cookie = "skaldenfeld_admin=" + token;
AA.sitzungenSchreiben({ [createHash("sha256").update(token).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });
const fake = fakeSende();
const adm = adminHandler(K, AA, { wurzel: wA, sicher: false, discordSende: fake });
const srv = createServer(async (req, res) => { if (await adm(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
const port = srv.address().port, roh = [];
const anfrage = (methode, pfad, body, { mitCookie = true } = {}) => new Promise((ok, nein) => {
  const d = body === undefined ? "" : JSON.stringify(body);
  const kopf = { Host: "localhost:" + port, ...(mitCookie ? { Cookie: cookie } : {}), ...(methode === "POST" ? { "X-Skaldenfeld": "1" } : {}), "Content-Type": "application/json", "Content-Length": Buffer.byteLength(d) };
  const r = request({ host: "127.0.0.1", port, method: methode, path: "/admin/api/" + pfad, headers: kopf },
    (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => { roh.push(s); ok({ code: res.statusCode, daten: s ? JSON.parse(s) : null }); }); });
  r.on("error", nein); r.end(d);
});
const get = (p, o) => anfrage("GET", p, undefined, o), post = (p, b, o) => anfrage("POST", p, b, o);
const H = {};
H.ohne = [await get("discord", { mitCookie: false }), ...(await Promise.all(["discord/einstellungen", "discord/webhook", "discord/test", "discord/jetzt"].map((p) => post(p, { url: WH, an: true }, { mitCookie: false }))))];
H.g0 = await get("discord");
H.testOhne = await post("discord/test", {}); H.jetztOhne = await post("discord/jetzt", {});
H.schlecht = [];
for (const u of ["http://discord.com/api/webhooks/1/abc", "https://discord.com.evil.de/api/webhooks/1/" + GEHEIM, "https://evil.de/" + GEHEIM, 12345, "kein-url"]) H.schlecht.push(await post("discord/webhook", { url: u }));
H.schlechtOhneFeld = await post("discord/webhook", {});
H.nachSchlecht = A_discordDateien();
function A_discordDateien() { return { webhook: existsSync(join(ordner, "discord-webhook.json")) }; }
H.wh = await post("discord/webhook", { url: WH });
H.dateien = { webhookText: readFileSync(join(ordner, "discord-webhook.json"), "utf8"), rechte: statSync(join(ordner, "discord-webhook.json")).mode & 0o777 };
H.g1 = await get("discord");
H.ein = [await post("discord/einstellungen", { an: "ja" }), await post("discord/einstellungen", { uhrzeit: "25:00" }), await post("discord/einstellungen", { uhrzeit: "18:60" }), await post("discord/einstellungen", { uhrzeit: "6pm" }),
  await post("discord/einstellungen", { kanal: 5 }), await post("discord/einstellungen", { kanal: "x".repeat(41) })];
H.nachEinSchlecht = AA.discord();
H.einOk = await post("discord/einstellungen", { an: true, uhrzeit: "19:30", kanal: "#news" });
H.einTeil = await post("discord/einstellungen", { an: false });
H.test1 = await post("discord/test", {});
H.verlaufNachTest = AA.discord().verlauf;
H.testAufrufe = fake.aufrufe.slice();
const testFehlerFake = fakeSende([{ ok: false, grund: "Discord hat abgelehnt: " + WH, retryAfter: 2 }, { ok: false, grund: "nochmal " + WH }]);
fake.aufrufe.length = 0;
// Fehlerfall über eine zweite Handler-Instanz (eigene Bremse), gleiche Ablage
const adm2 = adminHandler(K, AA, { wurzel: wA, sicher: false, discordSende: testFehlerFake });
const srv2 = createServer(async (req, res) => { if (await adm2(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => srv2.listen(0, "127.0.0.1", ok));
const port2 = srv2.address().port;
const anfrage2 = (pfad, body) => new Promise((ok, nein) => {
  const d = JSON.stringify(body);
  const r = request({ host: "127.0.0.1", port: port2, method: "POST", path: "/admin/api/" + pfad, headers: { Host: "localhost:" + port2, Cookie: cookie, "X-Skaldenfeld": "1", "Content-Type": "application/json", "Content-Length": Buffer.byteLength(d) } },
    (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => { roh.push(s); ok({ code: res.statusCode, daten: JSON.parse(s) }); }); });
  r.on("error", nein); r.end(d);
});
H.testFehler = await anfrage2("discord/test", {});
H.jetztFehler = await anfrage2("discord/jetzt", {});
H.nachJetztFehler = AA.discord();
H.verlaufFehler = AA.discord().verlauf;
srv2.close();
H.jetzt1 = await post("discord/jetzt", {});
H.jetztAufrufe = fake.aufrufe.slice(); H.nachJetzt = AA.discord();
H.jetzt2 = await post("discord/jetzt", {});   // nichts Neues mehr
H.jetztAufrufe2 = fake.aufrufe.length;
H.g2 = await get("discord");
const heuteTag = wienZeit(Date.now()).datum;
H.karteVorher = await get("discord/karte?tag=" + heuteTag);
writeFileSync(join(wA, "web", "bilder", "neu", "tag-" + heuteTag + ".jpg"), KARTEBYTES);
writeFileSync(join(wA, "web", "bilder", "neu", "geheim.jpg"), "NICHT AUSLIEFERN");
H.karteRoh = await new Promise((ok, nein) => { const r = request({ host: "127.0.0.1", port, method: "GET", path: "/admin/api/discord/karte?tag=" + heuteTag, headers: { Host: "localhost:" + port, Cookie: cookie } },
  (res) => { const c = []; res.on("data", (d) => c.push(d)); res.on("end", () => ok({ code: res.statusCode, typ: res.headers["content-type"], body: Buffer.concat(c) })); }); r.on("error", nein); r.end(); });
H.karteSchlecht = []; for (const t of ["../x", "geheim", "2026-12-19.jpg", "", "..%2F..%2Fkontodaten", "2020-01-01"]) H.karteSchlecht.push((await get("discord/karte?tag=" + t)).code);
H.karteOhne = (await get("discord/karte?tag=" + heuteTag, { mitCookie: false })).code;
H.g3 = await get("discord");
{ // Verlauf in der Ansicht: Tageskarte nur, wenn die Bilddatei noch da ist
  const alt = AA.discord(), karteDa = "tag-" + heuteTag + ".jpg", karteWeg = "tag-2020-01-01.jpg";
  AA.discordSchreiben({ ...alt, verlauf: [
    { zeit: "2026-12-19T17:00:00.000Z", art: "tag", ok: true, versionen: ["1.0.1"], titel: ["A"], karte: karteDa, text: "mit Karte" },
    { zeit: "2026-12-18T17:00:00.000Z", art: "tag", ok: true, versionen: ["1.0.0"], titel: ["B"], karte: karteWeg, text: "Karte fehlt" },
    { zeit: "2026-12-17T17:00:00.000Z", art: "tag", ok: true, versionen: ["0.9.9"], titel: [""], karte: "../../geheim.jpg", text: "Pfad-Trick" },
    { zeit: "2026-12-16T17:00:00.000Z", art: "tag", ok: null, uebersprungen: true }, ...(alt.verlauf || []) ] });
  H.ansichtVerlauf = (await get("discord")).daten.verlauf; H.karteDaName = karteDa;
  AA.discordSchreiben({ ...AA.discord(), verlauf: alt.verlauf || [] });
}
// Bremse: bisher 1 Test (test1) über srv; bis zu 5 erlaubt, der 6. gibt 429
H.bremse = []; for (let i = 0; i < 6; i++) H.bremse.push((await post("discord/test", {})).code);
H.entfernt = await post("discord/webhook", { url: "" });
H.dateiWeg = !existsSync(join(ordner, "discord-webhook.json"));
H.testNachEntfernen = await post("discord/test", {});
srv.close();
const alleAntworten = roh.join("\n");
const dateiDiscordJson = readFileSync(join(ordner, "discord.json"), "utf8");

test("Admin: ohne Anmeldung überall 401", () => { for (const r of H.ohne) gleich(r.code, 401); });
test("Admin: GET discord – Standardwerte, Webhook nicht gesetzt, Vorschau der frischen Neuigkeit", () => {
  const d = H.g0.daten; gleich(H.g0.code, 200);
  gleich([d.an, d.uhrzeit, d.kanal, d.webhookGesetzt, d.letzteVersion, d.letzterTag], [false, "18:00", "#neuigkeiten", false, null, null]);
  gleich(d.vorschau.versionen.map((v) => v.version), ["0.7.200"]); wahr(d.vorschau.embeds.length === 1 && /Ganz frisch/.test(d.vorschau.embeds[0].description));
});
test("Admin: Test und Jetzt ohne Webhook → 400", () => { gleich(H.testOhne.code, 400); gleich(H.jetztOhne.code, 400); });
test("Admin: schlechte Webhook-Adressen → 400, Adresse wird nicht wiederholt, nichts gespeichert", () => {
  for (const r of H.schlecht) { gleich(r.code, 400); wahr(!JSON.stringify(r.daten).includes(GEHEIM) && !JSON.stringify(r.daten).includes("evil"), JSON.stringify(r.daten)); }
  gleich(H.schlechtOhneFeld.code, 400); gleich(H.nachSchlecht.webhook, false);
});
test("Admin: Webhook speichern – getrennte Datei (Rechte 600), Antwort ohne Adresse, discord.json ohne Adresse", () => {
  gleich(H.wh.code, 200); gleich(H.wh.daten, { ok: true, webhookGesetzt: true });
  gleich(JSON.parse(H.dateien.webhookText).url, WH);
  if (process.platform !== "win32") gleich(H.dateien.rechte, 0o600);
  wahr(!dateiDiscordJson.includes(GEHEIM) && !dateiDiscordJson.includes("webhooks"), "discord.json enthält die Adresse nicht");
  gleich(H.g1.daten.webhookGesetzt, true);
});
test("Admin: Einstellungen werden geprüft (400) und ändern bei Fehler nichts", () => {
  for (const r of H.ein) gleich(r.code, 400);
  gleich([H.nachEinSchlecht.an, H.nachEinSchlecht.uhrzeit, H.nachEinSchlecht.kanal], [false, "18:00", "#neuigkeiten"]);
  gleich(H.einOk.code, 200); gleich([H.einOk.daten.an, H.einOk.daten.uhrzeit, H.einOk.daten.kanal], [true, "19:30", "#news"]);
  gleich(H.einTeil.daten.an, false); gleich(H.einTeil.daten.uhrzeit, "19:30", "Teiländerung lässt den Rest");
});
test("Admin: Testnachricht geht über die eingespeiste Sende-Funktion, mit festem Text und ohne Pings", () => {
  gleich(H.test1.code, 200); gleich(H.testAufrufe.length, 1);
  gleich(H.testAufrufe[0].url, WH); gleich(H.testAufrufe[0].payload.content, DISCORD_TEST_TEXT); gleich(H.testAufrufe[0].payload.allowed_mentions, { parse: [] });
  wahr(DISCORD_TEST_TEXT.includes("🧪 Testnachricht aus dem Skaldenfeld-Admin – die tägliche Zusammenfassung kommt um 18:00."));
});
test("Admin: Sende-Fehler → 502 mit Text ohne Adresse; Jetzt-Fehler merkt letzterFehler", () => {
  gleich(H.testFehler.code, 502); wahr(!JSON.stringify(H.testFehler.daten).includes(GEHEIM) && H.testFehler.daten.fehler.includes("***"), JSON.stringify(H.testFehler.daten)); gleich(H.testFehler.daten.retryAfter, 2);
  gleich(H.jetztFehler.code, 502);
  wahr(H.nachJetztFehler.letzterFehler && !JSON.stringify(H.nachJetztFehler).includes(GEHEIM) && H.nachJetztFehler.letzteVersion === null, "Fehler gemerkt, Version nicht gesetzt");
});
test("Admin: Jetzt posten sendet die Zusammenfassung, setzt letzteVersion, aber NICHT letzterTag", () => {
  gleich(H.jetzt1.code, 200); gleich(H.jetzt1.daten.gepostet, true); gleich(H.jetzt1.daten.versionen, ["0.7.200"]);
  gleich(H.jetztAufrufe.length, 1); wahr(/Ganz frisch/.test(beschreibung(H.jetztAufrufe[0].payload)));
  gleich(H.nachJetzt.letzteVersion, "0.7.200"); gleich(H.nachJetzt.letzterTag, null, "18:00 läuft trotzdem"); gleich(H.nachJetzt.letzterPost.versionen, ["0.7.200"]); gleich(H.nachJetzt.letzterFehler, null);
  gleich(H.jetzt2.code, 200); gleich(H.jetzt2.daten.gepostet, false); gleich(H.jetztAufrufe2, 1, "zweites Mal nichts Neues → nichts gesendet");
  gleich(H.g2.daten.letzterPost.versionen, ["0.7.200"]); gleich(H.g2.daten.vorschau.anzahl, 0);
});
test("Admin: Tageskarte als Bild (nur Admin, nur tag-Dateien) und Anzeige in der Vorschau", () => {
  gleich(H.karteVorher.code, 404);
  gleich(H.karteRoh.code, 200); gleich(H.karteRoh.typ, "image/jpeg"); wahr(H.karteRoh.body.equals(KARTEBYTES));
  for (const c of H.karteSchlecht) gleich(c, 404); gleich(H.karteOhne, 401);
  gleich(H.g3.daten.vorschau.karte.da, true); gleich(H.g3.daten.vorschau.karte.tag, heuteTag);
});
test("Admin: Testnachricht-Bremse – höchstens 5 je 10 Minuten", () => { gleich(H.bremse, [200, 200, 200, 200, 429, 429]); });
test("Admin: Webhook entfernen (leer) löscht die Datei", () => { gleich(H.entfernt.code, 200); gleich(H.entfernt.daten.webhookGesetzt, false); wahr(H.dateiWeg); gleich(H.testNachEntfernen.code, 400); });
test("Admin: die Webhook-Adresse steht in KEINER Antwort des Servers", () => { wahr(!alleAntworten.includes(GEHEIM) && !alleAntworten.includes("123456789"), "Adresse in einer Antwort gefunden"); });
test("Gegenprobe: die Leck-Prüfung schlägt an, wenn eine Antwort die Adresse enthielte", () => {
  const leck = JSON.stringify({ fehler: "Discord hat abgelehnt: " + WH });
  wahr(leck.includes(GEHEIM), "der Prüfer erkennt ein Leck");
  const sauberer = JSON.stringify(H.testFehler.daten); wahr(!sauberer.includes(GEHEIM));
});
test("Gegenprobe: Auswahl nach Textvergleich würde 0.7.10 falsch einsortieren – die Versionsprüfung nicht", () => {
  wahr("0.7.10" < "0.7.9", "Textvergleich ist falsch herum");
  gleich(versionVergleich("0.7.10", "0.7.9"), 1);
});
// ---------- Verlauf (Admin „Kanäle“ → Vergangen) ----------
const V = {};
{ // ok (ohne Tageskarte), automatisch
  const A = ablage(true), s = fakeSende(); await discordTakt(A, { wurzel: wP, jetzt: () => W("2026-12-19", "18:00"), sende: s });
  V.ok = A.discord().verlauf;
  // mit Tageskarte
  const wk = projekt(PL); writeFileSync(join(wk, "web", "bilder", "neu", "tag-2026-12-19.jpg"), KARTEBYTES);
  const B = ablage(true); await discordTakt(B, { wurzel: wk, jetzt: () => W("2026-12-19", "18:00"), sende: fakeSende() }); V.karte = B.discord().verlauf;
}
{ // „Jetzt posten“ (ohne tag) kommt auch in den Verlauf; nichts Neues dabei nicht
  const A = ablage(true), s = fakeSende(); await discordPosten(A, { wurzel: wP, jetzt: W("2026-12-19", "12:00"), sende: s });
  V.jetzt1 = A.discord().verlauf; await discordPosten(A, { wurzel: wP, jetzt: W("2026-12-19", "12:05"), sende: s }); V.jetzt2 = A.discord().verlauf;
}
{ // Fehler am selben Tag = ein Eintrag; später klappt es: Fehler bleibt stehen, ok kommt dazu
  const A = ablage(true), s = fakeSende([{ ok: false, grund: "kaputt bei " + URL_OK }, { ok: false, grund: "kaputt 2" }, { ok: false, grund: "kaputt 3 " + GEHEIM }]);
  for (let i = 0; i < 4; i++) await discordTakt(A, { wurzel: wP, jetzt: () => W("2026-12-19", "18:0" + i), sende: s });
  V.fehler = A.discord().verlauf;
  // Folgetag: neuer Fehler = neuer Eintrag
  schreibeNeuigkeiten(wP, [E("0.7.150", "2026-12-20", "12:00", "Morgen", { neu: ["x"] }), ...PL]);
  const s2 = fakeSende([{ ok: false, grund: "wieder kaputt" }]); await discordTakt(A, { wurzel: wP, jetzt: () => W("2026-12-20", "18:00"), sende: s2 }); V.fehlerTag2 = A.discord().verlauf; schreibeNeuigkeiten(wP, PL);
}
{ // übersprungen: nur einmal pro Tag
  const A = ablage(true, { letzteVersion: "0.7.132" }), s = fakeSende();
  await discordTakt(A, { wurzel: wP, jetzt: () => W("2026-12-19", "18:00"), sende: s }); await discordTakt(A, { wurzel: wP, jetzt: () => W("2026-12-19", "18:05"), sende: s });
  V.skip = A.discord().verlauf; V.skipAufrufe = s.aufrufe.length;
  await discordTakt(A, { wurzel: wP, jetzt: () => W("2026-12-20", "18:00"), sende: s }); V.skipTag2 = A.discord().verlauf;
  await discordPosten(A, { wurzel: wP, jetzt: W("2026-12-21", "12:00"), sende: s }); V.skipOhneTag = A.discord().verlauf;   // „Jetzt“ ohne Neues: kein Eintrag
}
{ // Begrenzung, Webhook-Adresse nie in discord.json
  let l = []; for (let i = 0; i < 75; i++) l = verlaufNeu(l, { zeit: new Date(UTC(2026, 11, 1, 12, 0) + i * 86400e3).toISOString(), art: "tag", ok: true, versionen: ["1." + i], titel: [""], karte: null, text: "t" + i });
  V.grenze = l;
  const dir = wegwerf("verl"), A = adminAblage(dir); A.discordSchreiben({ ...A.discord(), an: true, verlauf: l }); A.discordWebhookSetzen(URL_OK);
  await discordPosten(A, { wurzel: wP, jetzt: W("2026-12-19", "12:00"), sende: fakeSende([{ ok: false, grund: "Fehler " + URL_OK }]) });   // Fehler mit Adresse im Text
  await discordPosten(A, { wurzel: wP, jetzt: W("2026-12-19", "12:10"), sende: fakeSende() });
  V.begrenztNachPost = A.discord().verlauf; V.discordJson = readFileSync(join(dir, "discord.json"), "utf8");
}
test("Verlauf: erfolgreicher Post (automatisch) – Zeit, Versionen, Titel, Text; ohne Tageskarte karte = null", () => {
  gleich(V.ok.length, 1); const e = V.ok[0];
  gleich([e.art, e.ok, e.versionen, e.titel, e.karte], ["tag", true, ["0.7.132", "0.7.131"], ["Neu heute", "Gestern"], null]);
  gleich(e.zeit, new Date(W("2026-12-19", "18:00")).toISOString());
  wahr(/Heute neu/.test(e.text) && /Gestern behoben/.test(e.text), "Text enthält die Einträge: " + e.text);
});
test("Verlauf: mit Tageskarte – Dateiname der Karte und Textzeile (nicht das ganze Embed)", () => {
  gleich(V.karte[0].karte, "tag-2026-12-19.jpg"); wahr(/Neu im Tal/.test(V.karte[0].text), V.karte[0].text); wahr(V.karte[0].text.length < 300);
});
test("Verlauf: auch „Jetzt posten“ steht drin; ‚nichts Neues‘ bei „Jetzt“ erzeugt keinen Eintrag", () => {
  gleich(V.jetzt1.length, 1); gleich(V.jetzt1[0].ok, true); gleich(V.jetzt2.length, 1);
});
test("Verlauf: Fehlversuche desselben Tages sind ein Eintrag (Zähler, letzter Text); danach ok → Fehler bleibt, ok kommt oben dazu", () => {
  gleich(V.fehler.length, 2); const [ok, f] = V.fehler;
  gleich(ok.ok, true); gleich(f.ok, false); gleich(f.art, "tag"); gleich(f.versuche, 3, "3 Fehlversuche, 4. klappt"); wahr(/kaputt 3/.test(f.fehler), f.fehler);
  wahr(!f.fehler.includes(GEHEIM) && !JSON.stringify(V.fehler).includes(GEHEIM) && !JSON.stringify(V.fehler).includes("123456789"), "keine Webhook-Adresse im Verlauf");
  wahr(Date.parse(ok.zeit) > Date.parse(f.zeit), "neueste zuerst");
});
test("Verlauf: Fehler am nächsten Tag ist ein neuer Eintrag", () => {
  gleich(V.fehlerTag2.length, 3); gleich([V.fehlerTag2[0].ok, V.fehlerTag2[0].versuche, V.fehlerTag2[1].ok, V.fehlerTag2[2].ok], [false, 1, true, false]);
});
test("Verlauf: ‚nichts Neues‘ wird je Tag nur einmal eingetragen (Takt und reine Funktion), am nächsten Tag wieder", () => {
  gleich(V.skip.length, 1); gleich([V.skip[0].art, V.skip[0].ok, V.skip[0].uebersprungen], ["tag", null, true]); gleich(V.skipAufrufe, 0);
  gleich(V.skipTag2.length, 2); gleich(V.skipOhneTag.length, 2);
  const z = new Date(W("2026-12-19", "09:00")).toISOString(), z2 = new Date(W("2026-12-19", "18:00")).toISOString();
  const l1 = verlaufNeu([], { zeit: z, art: "tag", ok: null, uebersprungen: true }), l2 = verlaufNeu(l1, { zeit: z2, art: "tag", ok: null, uebersprungen: true });
  gleich(l2.length, 1, "zweiter Eintrag am selben Tag wird verworfen");
});
test("Verlauf: höchstens 60 Einträge, neueste zuerst, der älteste fällt weg (auch beim echten Post)", () => {
  gleich(VERLAUF_MAX, 60); gleich(V.grenze.length, 60); gleich(V.grenze[0].versionen, ["1.74"]); gleich(V.grenze[59].versionen, ["1.15"]);
  gleich(V.begrenztNachPost.length, 60, "Fehler-Eintrag + ok-Eintrag, aber nicht über 60"); gleich(V.begrenztNachPost[0].ok, true);
});
test("Verlauf: discord.json enthält nie die Webhook-Adresse oder den Token, auch nicht nach Fehlern mit Adresse im Text", () => {
  wahr(!V.discordJson.includes(GEHEIM) && !V.discordJson.includes("123456789") && !V.discordJson.includes("webhooks"), "Adresse in discord.json");
  wahr(V.begrenztNachPost.some((e) => e.ok === false && /Fehler/.test(e.fehler)), "Fehlertext ist da, nur ohne Adresse");
});
test("Verlauf: Testnachrichten kommen nicht in den Verlauf (Admin „Testnachricht“), Jetzt-Fehler schon", () => {
  gleich(H.testAufrufe.length, 1, "es wurde wirklich eine Testnachricht gesendet"); wahr(!H.verlaufNachTest || H.verlaufNachTest.length === 0, "Verlauf nach Test leer");
  gleich(H.verlaufFehler.length, 1); gleich([H.verlaufFehler[0].ok, H.verlaufFehler[0].versuche], [false, 1]); wahr(!JSON.stringify(H.verlaufFehler).includes(GEHEIM));
});
test("Admin: GET discord liefert den Verlauf; die Tageskarte nur, wenn die Datei da ist (sonst null, Pfad-Tricks ebenfalls)", () => {
  const v = H.ansichtVerlauf.slice(0, 4); gleich(v.map((e) => e.karte === undefined ? "-" : e.karte), [H.karteDaName, null, null, "-"]);
  gleich(v[3].uebersprungen, true); wahr(Array.isArray(H.g3.daten.verlauf) && H.g3.daten.verlauf.length >= 1, "Verlauf in der Ansicht");
  wahr(!JSON.stringify(v).includes("geheim.jpg"));
});
test("Aufräumen: Wegwerf-Ordner liegen im Temp-Ordner, nicht in kontodaten/", () => {
  wahr(ordner.startsWith(tmpdir()) && wP.startsWith(tmpdir()) && !ordner.includes("kontodaten"));
  wahr(readdirSync(ordner).includes("discord.json"));
});
