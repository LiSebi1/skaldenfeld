// Schutz gegen Bots bei Registrierung und Anmeldung (18.12.2026) – echter HTTP-Weg, Wegwerf-Ordner, eingespeiste Uhr:
// Rechenrätsel (Signatur, Ablauf, einmalig, Lösung, Mindestzeit, Schwierigkeit steigt), Wegwerf-E-Mails, Anmelde-Bremse
// je Adresse und je Konto, Warnung im Admin bei vielen Registrierungen und Massensperre. Gegenproben jeweils dabei.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, request } from "node:http";
import { createHash } from "node:crypto";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage, kontoAnlegen, apiHandler, istWegwerfMail, wegwerfDomains, anmeldeBremse, registrierBremse, passwortPruefen, RAETSEL_BITS } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler, uebersicht, neueSperren } from "../server/admin.js";
import { raetselLoesenSync, sha256Hex, nullBits } from "../src/logik/raetsel.js";

console.log("Schutz gegen Bots (Rechenrätsel, Wegwerf-Mails, Anmelde-Bremse, Admin-Warnung):");
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const aufraeumen = [];
const X = { "X-Skaldenfeld": "1" };

// Ein Wegwerf-Server mit eigener Uhr (versatz) und eigenen Bremsen
async function neuerServer(opts = {}) {
  const ordner = mkdtempSync(join(tmpdir(), "skf-schutz-")); aufraeumen.push(ordner);
  const K = kontoAblage(ordner), A = adminAblage(ordner), z = { versatz: 0 };
  const uhr = () => Date.now() + z.versatz;
  const api = apiHandler(K, { sicher: false, jetzt: uhr, raetselOptionen: { bits: 4, teile: 2 }, ...opts });
  const adm = adminHandler(K, A, { wurzel, sicher: false, regWarnSchwelle: opts.regWarnSchwelle });
  const server = createServer(async (req, res) => { if (await adm(req, res)) return; if (await api(req, res)) return; res.writeHead(404).end("?"); });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const port = server.address().port;
  const http = (methode, pfad, { kopf = {}, body, ip } = {}) => new Promise((ok, nein) => {
    const daten = body !== undefined ? JSON.stringify(body) : null;
    const k = { Host: "localhost:" + port, ...(ip ? { "X-Forwarded-For": ip } : {}), ...kopf };
    if (daten !== null) { k["Content-Type"] = "application/json"; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(t).toString("utf8")); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j, kopf: res.headers }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
  const holen = async (ip) => (await http("GET", "/api/registrieren/raetsel", { ip })).json;
  const loesen = (a) => ({ token: a.token, loesung: raetselLoesenSync(a).loesung });
  let nr = 0;
  const gut = (extra = {}) => { nr++; return { name: "Spieler" + nr + "x", passwort: "geheim-1234", email: "s" + nr + "@beispiel.test", agb: true, datenschutz: true, website: "", ...extra }; };
  const reg = (body, ip, raetsel) => http("POST", "/api/registrieren", { kopf: X, ip, body: raetsel === null ? body : { ...body, raetsel } });
  // Rätsel holen + lösen + 3,1 s vorspulen; dann senden
  const regOk = async (extra, ip) => { const a = await holen(ip), r = loesen(a); z.versatz += 3100; return reg(gut(extra), ip, r); };
  const anm = (name, passwort, ip) => http("POST", "/api/anmelden", { kopf: X, ip, body: { name, passwort } });
  return { K, A, z, uhr, http, holen, loesen, gut, reg, regOk, anm, schliessen: () => server.close() };
}

// ---------- SHA-256 (eigene Umsetzung) gegen node:crypto ----------
test("Eigene SHA-256-Umsetzung stimmt mit node:crypto überein (leer, kurz, 55 Zeichen, Rätsel-Form); Null-Bits werden richtig gezählt", () => {
  for (const t of ["", "abc", "a".repeat(55), "0123456789abcdef0123456789abcdef:7:123456"]) gleich(sha256Hex(t), createHash("sha256").update(t).digest("hex"), JSON.stringify(t));
  gleich([nullBits(0x80000000, 0), nullBits(0x00000001, 5), nullBits(0, 0x40000000), nullBits(0, 0)], [0, 31, 33, 64]);
});

// ---------- Rechenrätsel ----------
const S = await neuerServer();
const ip1 = "10.20.0.1";
const a1 = await S.holen(ip1);
const aOhne = await S.reg(S.gut(), "10.20.0.2", null);
const aLeer = await S.reg(S.gut(), "10.20.0.3", { token: a1.token, loesung: [] });
const aFalsch = (() => { const l = S.loesen(a1); return { token: a1.token, loesung: l.loesung.map((n) => n + 1) }; })();
const rFalsch = await S.reg(S.gut(), "10.20.0.4", aFalsch);
// gefälschte Aufgabe: Schwierigkeit im Token auf 0 gesetzt, Signatur bleibt alt
const gefaelscht = (() => { const [teil, sig] = a1.token.split("."); const p = JSON.parse(Buffer.from(teil, "base64url").toString()); p.b = 0; return Buffer.from(JSON.stringify(p)).toString("base64url") + "." + sig; })();
const rGefaelscht = await S.reg(S.gut(), "10.20.0.5", { token: gefaelscht, loesung: [0, 0] });
const rMuell = await S.reg(S.gut(), "10.20.0.6", { token: "quatsch", loesung: [1, 2] });
const rKeinText = await S.reg(S.gut(), "10.20.0.7", { token: 12, loesung: "x" });
const rNegativ = await S.reg(S.gut(), "10.20.0.8", { token: a1.token, loesung: [-1, 1.5] });
// Lösung eines anderen Rätsels passt nicht (Gegenprobe zur Bindung an den Zufallswert)
// Im Test ist das Rätsel leicht (4 Bits × 2 Teile): eine fremde Lösung passt mit 1/256 zufällig auch zu a1 – dann ein anderes nehmen
const passtZu = (a, loesung) => loesung.every((z, k) => { const h = createHash("sha256").update(a.zufall + ":" + k + ":" + z).digest(); let nul = 0; for (const by of h) { if (by === 0) { nul += 8; continue; } nul += Math.clz32(by) - 24; break; } return nul >= a.bits; });
let aAnderes = await S.holen("10.20.0.9"), lAnderes = S.loesen(aAnderes);
const passtEigene = passtZu(a1, S.loesen(a1).loesung);   // Gegenprobe zur Hilfsfunktion: die eigene Lösung passt immer
while (passtZu(a1, lAnderes.loesung)) { aAnderes = await S.holen("10.20.0.9"); lAnderes = S.loesen(aAnderes); }
const rFremd = await S.reg(S.gut(), "10.20.0.9", { token: a1.token, loesung: lAnderes.loesung });
// zu schnell: sofort senden (ohne Vorspulen)
const aSchnell = await S.holen("10.20.0.10"), lSchnell = S.loesen(aSchnell);
const rSchnell = await S.reg(S.gut({ name: "Schnelltest" }), "10.20.0.10", lSchnell);
S.z.versatz += 3100;
const rSchnellDanach = await S.reg(S.gut({ name: "Schnelltest" }), "10.20.0.10", lSchnell);   // dieselbe Lösung nach dem Warten: gilt (wurde nicht verbraucht)
// richtig, danach doppelt genutzt
const aEins = await S.holen("10.20.0.11"), lEins = S.loesen(aEins); S.z.versatz += 3100;
const rEins = await S.reg(S.gut({ name: "Einmalig" }), "10.20.0.11", lEins);
const rZweimal = await S.reg(S.gut({ name: "Einmalig Zwei" }), "10.20.0.12", lEins);   // andere Adresse, gleiche Lösung
const rZweimalGleich = await S.reg(S.gut({ name: "Einmalig Drei" }), "10.20.0.11", lEins);
// abgelaufen (10 min)
const aAlt = await S.holen("10.20.0.13"), lAlt = S.loesen(aAlt); S.z.versatz += 10 * 60e3 + 4000;
const rAlt = await S.reg(S.gut({ name: "Zuspaet" }), "10.20.0.13", lAlt);
const aKnapp = await S.holen("10.20.0.14"), lKnapp = S.loesen(aKnapp); S.z.versatz += 9 * 60e3;   // Gegenprobe: 9 min ist noch gültig
const rKnapp = await S.reg(S.gut({ name: "Knapp Gueltig" }), "10.20.0.14", lKnapp);

test("Registrieren ohne, mit leerer, falscher, gefälschter oder fremder Rätsel-Lösung → 400, Feld „raetsel“, nichts angelegt", () => {
  wahr(passtEigene, "Hilfsfunktion passtZu erkennt die eigene Lösung");
  for (const [n, r] of [["ohne", aOhne], ["leer", aLeer], ["falsch", rFalsch], ["gefälscht (Bits 0)", rGefaelscht], ["Müll-Token", rMuell], ["kein Text", rKeinText], ["negativ/Komma", rNegativ], ["Lösung eines anderen Rätsels", rFremd]]) {
    gleich(r.status, 400, n); gleich(r.json.feld, "raetsel", n); wahr(/Sicherheitsprüfung/.test(r.json.fehler), n + ": " + r.json.fehler);
  }
  gleich(Object.keys(S.K.konten()).filter((k) => /^spieler\d+x$/.test(k)).length, 0, "bis hierher kein Konto angelegt");
});
test("Aufgabe: signiert, 10 min gültig, Schwierigkeit und Teile genannt, jedes Mal anderer Zufallswert", () => {
  gleich([a1.bits, a1.teile], [4, 2]); wahr(/^[0-9a-f]{32}$/.test(a1.zufall) && a1.zufall !== aAnderes.zufall, "Zufallswert");
  gleich(a1.ablauf - a1.ausgestellt, 600000); wahr(a1.token.includes(".") && a1.token.length < 400);
});
test("Zu schnell (sofort nach dem Holen) → 400 „zu_schnell“ mit Wartezeit; dieselbe Lösung nach 3 s gilt dann (wurde nicht verbraucht)", () => {
  gleich(rSchnell.status, 400); gleich(rSchnell.json.grund, "zu_schnell"); gleich(rSchnell.json.feld, "raetsel"); wahr(rSchnell.json.warten > 0 && rSchnell.json.warten <= 3000, "Wartezeit " + rSchnell.json.warten);
  wahr(/zu schnell/.test(rSchnell.json.fehler), rSchnell.json.fehler);
  gleich(rSchnellDanach.status, 200);
});
test("Richtige Lösung → 200 und Cookie; dieselbe Lösung ein zweites Mal (auch von anderer Adresse) → abgelehnt „benutzt“, nichts angelegt", () => {
  gleich(rEins.status, 200); wahr(/HttpOnly/.test((rEins.kopf["set-cookie"] || [""])[0]), "Cookie");
  for (const r of [rZweimal, rZweimalGleich]) { gleich(r.status, 400); gleich(r.json.grund, "benutzt"); gleich(r.json.feld, "raetsel"); }
  wahr(S.K.konten()["einmalig"] && !S.K.konten()["einmalig zwei"] && !S.K.konten()["einmalig drei"]);
});
test("Abgelaufenes Rätsel (nach 10 min) → abgelehnt; Gegenprobe: nach 9 min noch gültig", () => {
  gleich(rAlt.status, 400); gleich(rAlt.json.grund, "abgelaufen"); wahr(!S.K.konten()["zuspaet"]);
  gleich(rKnapp.status, 200); wahr(S.K.konten()["knapp gueltig"]);
});

// Schwierigkeit steigt bei vielen Registrierungen in kurzer Zeit (ab 10 je Stunde insgesamt)
const S2 = await neuerServer({ raetselOptionen: { bits: 4, teile: 2 } });
const bitsVorher = (await S2.holen("10.21.0.1")).bits;
for (let i = 0; i < 10; i++) await S2.regOk({}, "10.21.1." + (i + 1));
const bitsNachher = (await S2.holen("10.21.0.1")).bits;
S2.z.versatz += 61 * 60e3;
const bitsSpaeter = (await S2.holen("10.21.0.1")).bits;
test("Rätsel wird schwerer, wenn in der letzten Stunde 10 Konten angelegt wurden (+2 Bits), und danach wieder leichter", () => {
  gleich([bitsVorher, bitsNachher, bitsSpaeter], [4, 6, 4]);
  wahr(RAETSEL_BITS >= 12 && RAETSEL_BITS <= 20, "Standard-Schwierigkeit sinnvoll: " + RAETSEL_BITS);
});

// Rätsel-Abruf ist je Adresse begrenzt (120 je Stunde)
const S3 = await neuerServer();
let rb429 = 0; for (let i = 0; i < 122; i++) if ((await S3.http("GET", "/api/registrieren/raetsel", { ip: "10.22.0.1" })).status === 429) rb429++;
const rbAndere = await S3.http("GET", "/api/registrieren/raetsel", { ip: "10.22.0.2" });
test("Rätsel holen: höchstens 120 je Adresse und Stunde (danach 429), andere Adresse frei", () => { gleich(rb429, 2); gleich(rbAndere.status, 200); });

// ---------- Wegwerf-E-Mails ----------
const wegMails = ["x@mailinator.com", "X@MAILINATOR.COM", "a@guerrillamail.com", "b@sub.mailinator.com", "c@10minutemail.com", "d@yopmail.com", "e@trashmail.de", "f@temp-mail.org"];
const dauerMails = ["a@gmail.com", "a@gmx.at", "a@outlook.com", "a@icloud.com", "a@proton.me", "a@web.de", "a@a1.net", "a@xmailinator.com", "a@mailinator.com.beispiel.test", "a@beispiel.test", "a@yahoo.de"];
const S4 = await neuerServer();
const wegAntw = []; for (const m of wegMails) wegAntw.push([m, await S4.regOk({ email: m }, "10.23.0." + (wegAntw.length + 1))]);
const dauerAntw = []; for (const m of dauerMails) dauerAntw.push([m, await S4.regOk({ email: m }, "10.23.1." + (dauerAntw.length + 1))]);
test("Wegwerf-E-Mails (mailinator, guerrillamail, 10minutemail, yopmail … auch Unterdomain, Großschreibung) → 400, Feld „email“, „dauerhafte E-Mail-Adresse“", () => {
  for (const [m, r] of wegAntw) { gleich(r.status, 400, m); gleich(r.json.feld, "email", m); gleich(r.json.fehler, "Bitte nutze eine dauerhafte E-Mail-Adresse.", m); }
});
test("Gegenprobe: dauerhafte Anbieter (gmail, gmx, outlook, icloud, proton, web.de, a1 …) und ähnlich klingende Domains werden angenommen", () => {
  for (const [m, r] of dauerAntw) gleich(r.status, 200, m + " " + JSON.stringify(r.json));
});
test("Liste: Datei geladen (über 100 Einträge), Unterdomains zählen, die Endung allein („com“) sperrt nie, kein dauerhafter Anbieter drin", () => {
  const l = wegwerfDomains(); wahr(l.size > 100 && l.size < 1000, "Anzahl " + l.size);
  for (const d of ["gmail.com", "gmx.at", "gmx.de", "gmx.net", "outlook.com", "hotmail.com", "icloud.com", "yahoo.com", "web.de", "t-online.de", "proton.me", "protonmail.com", "live.com", "aon.at", "chello.at", "bluewin.ch", "mail.com", "me.com"]) wahr(!l.has(d), d + " darf nicht auf der Liste stehen");
  wahr(istWegwerfMail("a@x.y.mailinator.com") && !istWegwerfMail("a@com") && !istWegwerfMail("") && !istWegwerfMail("kein-at"));
});

// ---------- Anmelde-Bremse ----------
// Je Adresse: 5 Fehlversuche in 15 min
const B1 = await neuerServer();
kontoAnlegen(B1.K, "anna", "richtiges-passwort");
const ipFehl = []; for (let i = 0; i < 6; i++) ipFehl.push(await B1.anm("anna", "falsch-falsch-" + i, "10.30.0.1"));
const ipRichtigGesperrt = await B1.anm("anna", "richtiges-passwort", "10.30.0.1");
const ipAndere = await B1.anm("anna", "richtiges-passwort", "10.30.0.2");
B1.z.versatz += 15 * 60e3 + 1000;
const ipNachher = await B1.anm("anna", "richtiges-passwort", "10.30.0.1");
test("Anmelden: 5 Fehlversuche je Adresse in 15 min, der 6. → 429 mit Wartezeit (Retry-After); auch das richtige Passwort wird dort abgewiesen; andere Adresse frei; nach 15 min wieder frei", () => {
  gleich(ipFehl.map((r) => r.status), [401, 401, 401, 401, 401, 429]);
  const r = ipFehl[5]; wahr(r.json.warten > 0 && r.json.warten <= 900, "Wartezeit " + r.json.warten); wahr(Number(r.kopf["retry-after"]) === r.json.warten, "Retry-After");
  wahr(/Minuten|Minute|Moment/.test(r.json.fehler), r.json.fehler);
  gleich(ipRichtigGesperrt.status, 429); gleich(ipAndere.status, 200); gleich(ipNachher.status, 200);
});

// Erfolg setzt die Zähler zurück (je Adresse); Gegenprobe: ohne Erfolg dazwischen wäre die Adresse gesperrt
const B2 = await neuerServer();
kontoAnlegen(B2.K, "bert", "richtiges-passwort");
for (let i = 0; i < 4; i++) await B2.anm("bert", "falsch-" + i, "10.31.0.1");
const b2Erfolg = await B2.anm("bert", "richtiges-passwort", "10.31.0.1");
const b2Nach = []; for (let i = 0; i < 4; i++) b2Nach.push((await B2.anm("bert", "falsch-x" + i, "10.31.0.1")).status);
const b2Ohne = []; for (let i = 0; i < 6; i++) b2Ohne.push((await B2.anm("bert", "falsch-y" + i, "10.31.0.9")).status);
test("Erfolgreiches Anmelden setzt den Zähler der Adresse zurück (4 + Erfolg + 4 Fehlversuche bleiben frei); Gegenprobe: 6 Fehlversuche am Stück sperren", () => {
  gleich(b2Erfolg.status, 200); gleich(b2Nach, [401, 401, 401, 401]); gleich(b2Ohne, [401, 401, 401, 401, 401, 429]);
});

// Je Konto: 10 Fehlversuche in 15 min (von verschiedenen Adressen) → 15 min Pause – auch bei einem Namen, den es nicht gibt
const B3 = await neuerServer();
kontoAnlegen(B3.K, "clara", "richtiges-passwort");
const kontoFehl = []; for (let i = 0; i < 10; i++) kontoFehl.push((await B3.anm("clara", "falsch-" + i, "10.32.0." + (i + 1))).status);
const kontoRichtig = await B3.anm("clara", "richtiges-passwort", "10.32.1.1");     // neue Adresse, richtiges Passwort – trotzdem Pause
const kontoGross = await B3.anm("CLARA", "richtiges-passwort", "10.32.1.2");       // andere Schreibweise = dasselbe Konto
const kontoAnderes = await B3.anm("clara2", "egal-egal-egal", "10.32.1.3");        // anderes Konto: nicht betroffen
kontoAnlegen(B3.K, "dora", "richtiges-passwort");
const doraOk = await B3.anm("dora", "richtiges-passwort", "10.32.1.4");
const geisterFehl = []; for (let i = 0; i < 10; i++) geisterFehl.push((await B3.anm("gibt-es-nicht", "falsch-" + i, "10.33.0." + (i + 1))).status);
const geisterGesperrt = await B3.anm("gibt-es-nicht", "falsch-x", "10.33.1.1");
const claraGesperrt = await B3.anm("clara", "falsch-x", "10.33.1.2");
B3.z.versatz += 14 * 60e3;
const kontoNoch = await B3.anm("clara", "richtiges-passwort", "10.32.1.5");
B3.z.versatz += 2 * 60e3;
const kontoNachher = await B3.anm("clara", "richtiges-passwort", "10.32.1.6");
test("Anmelden je Konto: nach 10 Fehlversuchen (von 10 verschiedenen Adressen) 15 min Pause – auch das richtige Passwort von neuer Adresse und andere Schreibweise werden abgewiesen; andere Konten nicht", () => {
  gleich(kontoFehl, [401, 401, 401, 401, 401, 401, 401, 401, 401, 401]);
  gleich(kontoRichtig.status, 429); gleich(kontoGross.status, 429); wahr(kontoRichtig.json.warten > 14 * 60 && kontoRichtig.json.warten <= 900, "Wartezeit " + kontoRichtig.json.warten);
  gleich(kontoAnderes.status, 401, "anderes Konto: ganz normal falsch"); gleich(doraOk.status, 200);
  gleich(kontoNoch.status, 429, "nach 14 min noch Pause"); gleich(kontoNachher.status, 200, "nach 16 min wieder frei");
});
test("Konto-Pause verrät nichts: ein Name, den es nicht gibt, bekommt nach 10 Fehlversuchen dieselbe 429-Antwort (gleicher Text) wie ein echtes Konto", () => {
  gleich(geisterFehl.every((s) => s === 401), true); gleich(geisterGesperrt.status, 429); gleich(claraGesperrt.status, 429);
  gleich(geisterGesperrt.json.fehler, claraGesperrt.json.fehler, "gleicher Text"); gleich(Object.keys(geisterGesperrt.json).sort(), Object.keys(claraGesperrt.json).sort(), "gleiche Felder");
  gleich(B3.K.konten()["gibt-es-nicht"], undefined, "nichts angelegt");
});

// Erfolg setzt den Zähler des Kontos zurück: 9 Fehlversuche + Erfolg + 9 Fehlversuche → keine Pause; Gegenprobe: 10 am Stück
const B4 = await neuerServer();
kontoAnlegen(B4.K, "emil", "richtiges-passwort"); kontoAnlegen(B4.K, "fritz", "richtiges-passwort");
for (let i = 0; i < 9; i++) await B4.anm("emil", "falsch-" + i, "10.34.0." + (i + 1));
const emilErfolg = await B4.anm("emil", "richtiges-passwort", "10.34.1.1");
for (let i = 0; i < 9; i++) await B4.anm("emil", "falsch-b" + i, "10.34.2." + (i + 1));
const emilWeiter = await B4.anm("emil", "richtiges-passwort", "10.34.3.1");
for (let i = 0; i < 10; i++) await B4.anm("fritz", "falsch-" + i, "10.34.4." + (i + 1));
const fritzGesperrt = await B4.anm("fritz", "richtiges-passwort", "10.34.5.1");
test("Erfolgreiches Anmelden setzt auch den Konto-Zähler zurück (9 + Erfolg + 9 bleiben frei); Gegenprobe: 10 am Stück sperren das Konto", () => {
  gleich(emilErfolg.status, 200); gleich(emilWeiter.status, 200); gleich(fritzGesperrt.status, 429);
});

test("Bremse einzeln (eingespeiste Uhr): Zähler laufen nach 15 min aus, Konto-Pause endet, Namensliste ist begrenzt (kein Speicherleck)", () => {
  let t = 0; const b = anmeldeBremse(() => t, { maxNamen: 50 });
  for (let i = 0; i < 5; i++) b.fehlversuch("a", "x");
  wahr(b.wartezeit("a") > 0 && b.wartezeit("b") === 0);
  t = 15 * 60e3 + 1; gleich(b.wartezeit("a"), 0, "nach 15 min frei");
  for (let i = 0; i < 10; i++) b.fehlversuch("ip" + i, "opfer");
  wahr(b.kontoWartezeit("opfer") > 0); t += 15 * 60e3 + 1; gleich(b.kontoWartezeit("opfer"), 0);
  for (let i = 0; i < 500; i++) b.fehlversuch("q" + i, "name" + i);
  wahr(b.kontoWartezeit("name1") === 0, "einzelne Fehlversuche sperren keinen Namen");
  gleich(b.gesperrt("ohne-fehler"), true, "500 Fehlversuche insgesamt: die Gesamtgrenze (40 in 15 min) sperrt alle kurz");
});

// Registrier-Bremse: Zähler der letzten Stunde
test("registrierBremse.anzahl() zählt die Konten der letzten Stunde (steuert die Rätsel-Schwierigkeit)", () => {
  let t = 0; const r = registrierBremse(() => t);
  gleich(r.anzahl(), 0); r.erfolg("a"); r.erfolg("b"); gleich(r.anzahl(), 2); t = 3601e3; gleich(r.anzahl(), 0);
});

// ---------- Admin: Warnung und Massensperre ----------
const C = await neuerServer({ regWarnSchwelle: 10 });
const T0 = Date.now();
// Konten direkt anlegen (ohne scrypt): 10 Selbst-Registrierungen vor 5 min, dazu Test-/Alt-/Handkonten
const iso = (ms) => new Date(ms).toISOString();
const konten = {};
for (let i = 0; i < 10; i++) konten["bot" + i] = { salz: "00", hash: "00", erstellt: iso(T0 - 5 * 60e3), registriert: iso(T0 - 5 * 60e3), alpha: true, herkunft: "registrierung" };
C.K.kontenSchreiben(konten);
const uA = uebersicht(C.K, C.A, wurzel, {}, T0);
const konten2 = C.K.konten();
konten2.bot10 = { salz: "00", hash: "00", erstellt: iso(T0 - 20 * 60e3), registriert: iso(T0 - 20 * 60e3), alpha: true, herkunft: "registrierung" };
konten2.testbot = { salz: "00", hash: "00", erstellt: iso(T0 - 60e3), registriert: iso(T0 - 60e3), alpha: true, herkunft: "registrierung", test: true };
C.K.kontenSchreiben(konten2);
const uB = uebersicht(C.K, C.A, wurzel, {}, T0);          // 11 echte (10 + bot10), Testkonto zählt nicht → Warnung
const uC = uebersicht(C.K, C.A, wurzel, { regWarnSchwelle: 20 }, T0);   // höhere Schwelle: keine Warnung
const uD = uebersicht(C.K, C.A, wurzel, {}, T0 + 3 * 3600e3);           // 3 h später: keine Registrierung mehr in der letzten Stunde
test("Dashboard-Warnung: erst ab mehr als 10 Registrierungen in 1 Stunde (10 → keine, 11 → Warnung mit Zahl); Testkonten zählen nicht; Schwelle einstellbar; nach einer Stunde weg", () => {
  gleich(uA.registrierWarnung, null, "genau 10: keine Warnung"); gleich(uA.registrierungenStunde, 10);
  gleich(uB.registrierWarnung, { anzahl: 11, schwelle: 10, stunden: 1 }); gleich(uB.registrierungenStunde, 11);
  gleich(uC.registrierWarnung, null); gleich(uD.registrierWarnung, null); gleich(uD.registrierungenStunde, 0);
});

// Massensperre
const kk = C.K.konten();
kk.alt = { salz: "00", hash: "00", erstellt: iso(T0 - 30 * 3600e3), registriert: iso(T0 - 30 * 3600e3), alpha: true, herkunft: "registrierung" };    // vor 30 h: nicht „neu“
kk.handkonto = { salz: "00", hash: "00", erstellt: iso(T0 - 3600e3) };                                                                            // lokal angelegt, nicht selbst registriert
kk.adminname = { salz: "00", hash: "00", erstellt: iso(T0 - 3600e3), registriert: iso(T0 - 3600e3), alpha: true, herkunft: "registrierung" };    // heißt wie ein Admin
C.K.kontenSchreiben(kk);
adminAnlegen(C.A, "adminname", "sehr-geheimes-pw-1");
const sMassen = neueSperren(C.K, C.A, ["bot0", "bot1", "BOT2", "bot1", "testbot", "alt", "handkonto", "adminname", "gibtsnicht", "bot10"], T0);
const sNochmal = neueSperren(C.K, C.A, ["bot0", "bot1"], T0);
const nachher = C.K.konten();
test("Massensperre: sperrt nur selbst registrierte Konten der letzten 24 h (auch andere Schreibweise, doppelte Namen einmal); Test-, Admin-, Alt-, Hand- und unbekannte Konten bleiben unberührt", () => {
  gleich([sMassen.gesperrt, sMassen.uebersprungen], [4, 5]);
  for (const n of ["bot0", "bot1", "bot2", "bot10"]) wahr(nachher[n].gesperrt === true, n + " gesperrt");
  for (const n of ["testbot", "alt", "handkonto", "adminname", "bot3"]) wahr(!nachher[n].gesperrt, n + " nicht gesperrt");
  gleich([sNochmal.gesperrt, sNochmal.uebersprungen], [0, 2], "schon gesperrt: übersprungen");
  gleich(neueSperren(C.K, C.A, "kein-array", T0), { ok: true, gesperrt: 0, uebersprungen: 0 });
});
// Echtes Konto (mit Passwort): vor der Massensperre meldet es sich an, danach nicht mehr; ein anderes echtes Konto bleibt frei
kontoAnlegen(C.K, "echt1", "richtiges-passwort"); kontoAnlegen(C.K, "echt2", "richtiges-passwort");
const e = C.K.konten(); for (const n of ["echt1", "echt2"]) { e[n].herkunft = "registrierung"; e[n].registriert = iso(Date.now() - 60e3); } C.K.kontenSchreiben(e);
const vorSperre = await C.anm("echt1", "richtiges-passwort", "10.35.0.1");
neueSperren(C.K, C.A, ["echt1"]);
const nachSperre = await C.anm("echt1", "richtiges-passwort", "10.35.0.2"), anderesFrei = await C.anm("echt2", "richtiges-passwort", "10.35.0.3");
test("Massensperre wirkt: das gesperrte Konto kommt trotz richtigem Passwort nicht mehr hinein, das andere schon (Gegenprobe)", () => {
  gleich([vorSperre.status, nachSperre.status, anderesFrei.status], [200, 401, 200]);
});

// Admin-Weg über HTTP (eingespeiste Admin-Sitzung): Route spieler/neue-sperren und Übersicht mit Warnung
const a = C.A.admins(); a.adminname.totp = "ABCDEFGH"; C.A.adminsSchreiben(a);
const tok = "schutz-admin-token";
C.A.sitzungenSchreiben({ [createHash("sha256").update(tok).digest("hex")]: { name: "adminname", bis: Date.now() + 36e5 } });
const adminKopf = { Cookie: "skaldenfeld_admin=" + tok };
const ak = C.K.konten(); ak.bot3.registriert = iso(Date.now() - 60e3); ak.bot3.erstellt = iso(Date.now() - 60e3); C.K.kontenSchreiben(ak);
const hOhne = await C.http("POST", "/admin/api/spieler/neue-sperren", { kopf: X, body: { namen: ["bot3"] } });
const hOhneKopf = await C.http("POST", "/admin/api/spieler/neue-sperren", { kopf: adminKopf, body: { namen: ["bot3"] } });
const hOk = await C.http("POST", "/admin/api/spieler/neue-sperren", { kopf: { ...adminKopf, ...X }, body: { namen: ["bot3", "testbot", "adminname"] } });
const hUebersicht = await C.http("GET", "/admin/api/uebersicht", { kopf: adminKopf });
test("Admin-Route spieler/neue-sperren: nur mit Admin-Sitzung und Kopf (401/403), sperrt nur Zulässige, Antwort mit Zahlen; Übersicht liefert die Warnfelder", () => {
  gleich(hOhne.status, 401); gleich(hOhneKopf.status, 403);
  gleich(hOk.status, 200); gleich([hOk.json.gesperrt, hOk.json.uebersprungen], [1, 2]); wahr(C.K.konten().bot3.gesperrt && !C.K.konten().testbot.gesperrt);
  gleich(hUebersicht.status, 200); wahr("registrierWarnung" in hUebersicht.json && "registrierungenStunde" in hUebersicht.json && "neu24h" in hUebersicht.json);
});

for (const s of [S, S2, S3, S4, B1, B2, B3, B4, C]) s.schliessen();
for (const o of aufraeumen) rmSync(o, { recursive: true, force: true });
