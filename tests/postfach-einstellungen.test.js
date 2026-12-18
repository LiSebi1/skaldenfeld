// Admin-Bereich „Postfach“, Etappe 2: Einstellungen, Passwort (getrennt, nie zurückgegeben) und Verbindungstest.
// Echter HTTP-Weg gegen den adminHandler; IMAP/SMTP sind lokale Fake-Server (net, unverschlüsselt – nur im Test über
// opts.mailVerbindung). Alles in einem Wegwerf-Ordner (nie kontodaten/), nie eine Verbindung nach außen.
import { mkdtempSync, rmSync, statSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import net from "node:net";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler, mailTestBremse } from "../server/admin.js";
import { pruefeAnmeldung } from "../server/mail/smtp.js";

console.log("Postfach-Einstellungen und Verbindungstest:");
const NL = "\r\n";
const GEHEIM = "Sup3r-Geheim-Wort-7731", FALSCH = "Falsch-Passwort-4242";

// ---------- Fake-Server ----------
// Spiegelt bei falschem Passwort das Passwort in der Fehlermeldung zurück (damit die Entfernung im Admin wirklich geprüft wird)
function fakeImap(pw) {
  const log = { befehle: [], echo: false };
  const server = net.createServer((s) => {
    s.write("* OK fake bereit" + NL);
    let puffer = "";
    s.on("data", (d) => {
      puffer += d;
      let i;
      while ((i = puffer.indexOf(NL)) >= 0) {
        const z = puffer.slice(0, i); puffer = puffer.slice(i + 2);
        log.befehle.push(z.replace(/^(\S+ LOGIN \S+ ).*$/, "$1…"));
        const m = /^(\S+) (\S+)(?: (.*))?$/.exec(z), tag = m[1], verb = m[2].toUpperCase(), rest = m[3] || "";
        if (verb === "CAPABILITY") { s.write("* CAPABILITY IMAP4rev1 UIDPLUS MOVE IDLE" + NL + tag + " OK fertig" + NL); }
        else if (verb === "LOGIN") {
          const l = /^"((?:[^"\\]|\\.)*)" "((?:[^"\\]|\\.)*)"$/.exec(rest);
          if (l && l[2] === pw) s.write(tag + " OK Anmeldung ok" + NL);
          else { log.echo = true; s.write(tag + " NO [AUTHENTICATIONFAILED] Passwort " + (l ? l[2] : "?") + " abgelehnt" + NL); }
        }
        else if (verb === "LIST") {
          s.write('* LIST (\\HasNoChildren) "." "INBOX"' + NL + '* LIST (\\HasNoChildren \\Sent) "." "Sent"' + NL + '* LIST (\\HasNoChildren \\Junk) "." "Spam"' + NL + tag + " OK fertig" + NL);
        }
        else if (verb === "SELECT") { s.write("* 3 EXISTS" + NL + "* OK [UIDVALIDITY 99] ok" + NL + "* OK [UIDNEXT 4] ok" + NL + tag + " OK [READ-WRITE] fertig" + NL); }
        else if (verb === "LOGOUT") { s.write("* BYE tschuess" + NL + tag + " OK fertig" + NL); s.end(); }
        else s.write(tag + " BAD unbekannt" + NL);
      }
    });
    s.on("error", () => {});
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ port: server.address().port, log, zu: () => server.close() })));
}
function fakeSmtp(pw, { still = false } = {}) {
  const log = { befehle: [], echo: false };
  const server = net.createServer((s) => {
    if (!still) s.write("220 fake ESMTP" + NL);
    let puffer = "";
    s.on("data", (d) => {
      puffer += d;
      let i;
      while ((i = puffer.indexOf(NL)) >= 0) {
        const z = puffer.slice(0, i); puffer = puffer.slice(i + 2);
        log.befehle.push(z.startsWith("AUTH PLAIN ") ? "AUTH PLAIN …" : z);
        if (/^EHLO /.test(z)) s.write("250-fake.test Hallo" + NL + "250 AUTH PLAIN LOGIN" + NL);
        else if (/^AUTH PLAIN /.test(z)) {
          const teile = Buffer.from(z.slice(11), "base64").toString().split("\u0000");
          if (teile[2] === pw) s.write("235 2.7.0 ok" + NL);
          else { log.echo = true; s.write("535 5.7.8 Passwort " + teile[2] + " falsch" + NL); }
        }
        else if (z === "QUIT") { s.write("221 tschuess" + NL); s.end(); }
        else s.write("500 ?" + NL);
      }
    });
    s.on("error", () => {});
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ port: server.address().port, log, zu: () => server.close() })));
}
const freierPort = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });

// ---------- Admin-Server ----------
const ordner = mkdtempSync(join(tmpdir(), "skf-postfach-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const token = "admin-token-postfach", cookie = "skaldenfeld_admin=" + token;
A.sitzungenSchreiben({ [createHash("sha256").update(token).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });
const echteBremse = mailTestBremse();
let bremseVoll = false;
const bremse = { beginn: () => (bremseVoll ? { ok: false, grund: "Zu viele Tests (Fake)" } : echteBremse.beginn()), ende: () => echteBremse.ende() };
const admin = adminHandler(K, A, { wurzel: ordner, sicher: false, mailVerbindung: { unverschluesselt: true }, mailBremse: bremse });
const server = createServer(async (req, res) => { if (await admin(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
const roh = [];   // alle Antworttexte des Servers (zum Durchsuchen nach dem Passwort)
const anfrage = (methode, pfad, body, { mitCookie = true, mitKopf = true } = {}) => new Promise((ok, nein) => {
  const d = body === undefined ? "" : JSON.stringify(body);
  const kopf = { Host: "localhost:" + port, ...(mitCookie ? { Cookie: cookie } : {}), ...(methode === "POST" && mitKopf ? { "X-Skaldenfeld": "1" } : {}), "Content-Type": "application/json", "Content-Length": Buffer.byteLength(d) };
  const r = request({ host: "127.0.0.1", port, method: methode, path: "/admin/api/" + pfad, headers: kopf },
    (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => { roh.push(s); ok({ code: res.statusCode, daten: s ? JSON.parse(s) : null, text: s }); }); });
  r.on("error", nein); r.end(d);
});
const get = (p, o) => anfrage("GET", p, undefined, o);
const post = (p, b, o) => anfrage("POST", p, b, o);

// ---------- Abläufe vorab ----------
const g0 = await get("postfach/einstellungen");
const g0ohne = await get("postfach/einstellungen", { mitCookie: false });
const t0 = await post("postfach/test", {});                                   // noch kein Passwort
const p1 = await post("postfach/passwort", { passwort: GEHEIM });
const g1 = await get("postfach/einstellungen");
const dateiPw = join(ordner, "mail-passwort.json"), dateiMail = join(ordner, "mail.json");
const rechte = existsSync(dateiPw) ? statSync(dateiPw).mode & 0o777 : null;
const pwDateiText = existsSync(dateiPw) ? readFileSync(dateiPw, "utf8") : "";

const imap = await fakeImap(GEHEIM), smtp = await fakeSmtp(GEHEIM);
const e1 = await post("postfach/einstellungen", { imapHost: "127.0.0.1", imapPort: imap.port, smtpHost: "127.0.0.1", smtpPort: String(smtp.port),
  benutzer: "kontakt@skaldenfeld.com", schalter: { eingangsbestaetigung: true, gibtsNicht: true }, passwort: "wird-ignoriert", unbekannt: 1 });
const mailText = existsSync(dateiMail) ? readFileSync(dateiMail, "utf8") : "";
const vorUngueltig = JSON.stringify(A.mail());
const ungueltig = [];
for (const b of [{ imapPort: 0 }, { imapPort: 70000 }, { smtpPort: "abc" }, { smtpPort: 25.5 }, { imapPort: -1 }, { imapHost: "a b" }, { imapHost: "evil.com/x" }, { smtpHost: "host;rm" },
  { smtpHost: "" }, { imapHost: 5 }, { benutzer: "kein-mail" }, { benutzer: "a@b" }, { von: "x\r\nBcc: boese@example.org" }, { von: "Ohne Adresse" }, { schalter: { eingangsbestaetigung: "ja" } }, { schalter: [] }]) {
  ungueltig.push((await post("postfach/einstellungen", b)).code);
}
const nachUngueltig = JSON.stringify(A.mail());
const e1ohne = await post("postfach/einstellungen", { imapPort: 1000 }, { mitCookie: false });
const e1kopf = await post("postfach/einstellungen", { imapPort: 1000 }, { mitKopf: false });
const e2 = await post("postfach/einstellungen", { von: "Skaldenfeld Team <kontakt@skaldenfeld.com>" });   // Teil-Änderung, Rest bleibt

const test1 = await post("postfach/test", {});
const test1ohne = await post("postfach/test", {}, { mitCookie: false });

const pwFalsch = await post("postfach/passwort", { passwort: FALSCH });
const test2 = await post("postfach/test", {});
const pwLang = await post("postfach/passwort", { passwort: "x".repeat(201) });
const pwZahl = await post("postfach/passwort", { passwort: 12345 });
const pwFehlt = await post("postfach/passwort", {});
const pwUmbruch = await post("postfach/passwort", { passwort: "ab\ncd" });
const pwOhne = await post("postfach/passwort", { passwort: "neu-ohne-anmeldung" }, { mitCookie: false });
const test2nochmal = await post("postfach/test", {});   // Passwort ist immer noch FALSCH (die Versuche oben haben nichts geändert)

bremseVoll = true;
const test429 = await post("postfach/test", {});
bremseVoll = false;

// Server nicht erreichbar
const tot = await freierPort();
await post("postfach/passwort", { passwort: GEHEIM });
await post("postfach/einstellungen", { imapPort: tot, smtpPort: tot });
const tTot = await post("postfach/test", {});

// Passwort löschen
const pwWeg = await post("postfach/passwort", { passwort: "" });
const g2 = await get("postfach/einstellungen");
const test3 = await post("postfach/test", {});
const dateiWeg = !existsSync(dateiPw);

// pruefeAnmeldung direkt (ohne HTTP)
const smtpA = await fakeSmtp("pw-a"), smtpB = await fakeSmtp("pw-a");
const direktOk = await pruefeAnmeldung({ host: "127.0.0.1", port: smtpA.port, benutzer: "u", passwort: "pw-a" }, { unverschluesselt: true, zeitlimit: 3000 });
let direktFehler = null; try { await pruefeAnmeldung({ host: "127.0.0.1", port: smtpB.port, benutzer: "u", passwort: "falsch" }, { unverschluesselt: true, zeitlimit: 3000 }); } catch (e) { direktFehler = e; }
let direktOhne = null; try { await pruefeAnmeldung({ host: "127.0.0.1", port: smtpB.port, benutzer: "u" }, { unverschluesselt: true }); } catch (e) { direktOhne = e; }
const smtpStill = await fakeSmtp("x", { still: true });
const tStill0 = Date.now();
let direktStill = null; try { await pruefeAnmeldung({ host: "127.0.0.1", port: smtpStill.port, benutzer: "u", passwort: "pw" }, { unverschluesselt: true, zeitlimit: 300 }); } catch (e) { direktStill = e; }
const stillDauer = Date.now() - tStill0;

// Bremse mit eigener Uhr
let jetzt = 1e6;
const br = mailTestBremse(() => jetzt);
const b1 = br.beginn(), b2 = br.beginn(); br.ende();
const reihe = [];
for (let i = 0; i < 10; i++) { const r = br.beginn(); reihe.push(r.ok); br.ende(); }   // b1 zählt als 1. Test, danach 9 weitere erlaubt, der 10. nicht
jetzt += 601e3;
const bSpaeter = br.beginn(); br.ende();

await new Promise((ok) => server.close(ok));
for (const f of [imap, smtp, smtpA, smtpB, smtpStill]) f.zu();
const alleRoh = roh.join("\n");
const dateiKonto = JSON.stringify(A.mail());
rmSync(ordner, { recursive: true, force: true });

// ---------- Tests ----------
test("Ohne Anmeldung 401 (Lesen, Einstellungen, Passwort, Test); ohne X-Skaldenfeld-Kopf 403", () => {
  gleich([g0ohne.code, e1ohne.code, test1ohne.code, pwOhne.code], [401, 401, 401, 401]);
  gleich(e1kopf.code, 403);
});
test("Standard-Einstellungen: netcup-Server, kein Passwort, alle Schalter aus", () => {
  gleich(g0.code, 200);
  gleich([g0.daten.benutzer, g0.daten.imapHost, g0.daten.imapPort, g0.daten.smtpHost, g0.daten.smtpPort], ["kontakt@skaldenfeld.com", "mx9849.netcup.net", 993, "mx9849.netcup.net", 465]);
  gleich(g0.daten.von, "Skaldenfeld <kontakt@skaldenfeld.com>");
  gleich(g0.daten.passwortGesetzt, false);
  gleich(Object.values(g0.daten.schalter), [false, false, false]);
});
test("Test ohne Passwort → 400 „Kein Passwort hinterlegt“", () => { gleich(t0.code, 400); gleich(t0.daten.fehler, "Kein Passwort hinterlegt"); });
test("Passwort speichern: Antwort nur { ok, passwortGesetzt }, GET zeigt passwortGesetzt: true", () => {
  gleich(p1.code, 200); gleich(p1.daten, { ok: true, passwortGesetzt: true });
  gleich(g1.daten.passwortGesetzt, true);
  wahr(!("passwort" in g1.daten), "kein Passwort-Feld");
});
test("Das Passwort steht in KEINER Antwort (weder ganz noch teilweise), nie in mail.json", () => {
  wahr(roh.length > 20, "es wurden Antworten gesammelt");
  wahr(!alleRoh.includes(GEHEIM) && !alleRoh.includes(FALSCH), "Passwort in einer Antwort");
  for (const teil of ["Sup3r", "Geheim-Wort", "Falsch-Pass"]) wahr(!alleRoh.includes(teil), "Teil in Antwort: " + teil);
  wahr(!mailText.includes(GEHEIM) && !dateiKonto.includes(GEHEIM) && !dateiKonto.includes(FALSCH), "Passwort in mail.json");
  wahr(pwDateiText.includes(GEHEIM), "Gegenprobe: in mail-passwort.json liegt es (getrennt)");
});
test("mail-passwort.json hat Dateirechte 0600 (nur außerhalb von Windows geprüft)", () => {
  wahr(rechte !== null, "Datei existiert");
  if (process.platform !== "win32") gleich(rechte, 0o600);
});
test("Einstellungen speichern: bekannte Felder übernommen, Port als Text akzeptiert, unbekannte und „passwort“ ignoriert", () => {
  gleich(e1.code, 200);
  gleich([e1.daten.imapHost, e1.daten.imapPort, e1.daten.smtpPort], ["127.0.0.1", imap.port, smtp.port]);
  gleich(e1.daten.schalter, { eingangsbestaetigung: true, passwortVergessen: false, spamAussortieren: false });
  gleich(e1.daten.geaendertVon, "chef"); wahr(Math.abs(Date.parse(e1.daten.geaendert) - Date.now()) < 60e3, "Zeit = jetzt");
  wahr(!("passwort" in e1.daten) && !("unbekannt" in e1.daten) && !mailText.includes("wird-ignoriert") && !mailText.includes("unbekannt"), "nichts Unbekanntes gespeichert");
});
test("Ungültige Ports, Hosts, Benutzer, Absender, Schalter → 400 und nichts geändert", () => {
  gleich(ungueltig, ungueltig.map(() => 400));
  gleich(nachUngueltig, vorUngueltig);
});
test("Teil-Änderung (nur Absender) lässt die übrigen Felder stehen", () => {
  gleich(e2.code, 200); gleich(e2.daten.von, "Skaldenfeld Team <kontakt@skaldenfeld.com>");
  gleich([e2.daten.imapHost, e2.daten.imapPort, e2.daten.schalter.eingangsbestaetigung], ["127.0.0.1", imap.port, true]);
});
test("Verbindungstest mit richtigem Passwort: IMAP und SMTP ok, Ordner, Fähigkeiten, INBOX", () => {
  gleich(test1.code, 200);
  const i = test1.daten.imap, s = test1.daten.smtp;
  gleich([i.ok, s.ok], [true, true]);
  wahr(i.faehigkeiten.includes("MOVE") && i.faehigkeiten.includes("UIDPLUS") && i.move === true && i.uidplus === true, "Fähigkeiten " + JSON.stringify(i.faehigkeiten));
  gleich(i.ordner.map((o) => o.name), ["INBOX", "Sent", "Spam"]);
  gleich(i.ordner[1], { name: "Sent", trenner: ".", flags: ["\\HasNoChildren", "\\Sent"] });
  gleich(i.inbox, { anzahl: 3, uidNext: 4, uidValidity: 99 });
  wahr(i.fehler === undefined && s.fehler === undefined, "keine Fehler"); wahr(test1.daten.dauerMs >= 0 && test1.daten.dauerMs < 10000, "dauerMs");
});
test("SMTP-Test sendet KEINE Mail (kein MAIL FROM/RCPT/DATA), meldet sich mit QUIT ab; IMAP sendet LOGOUT", () => {
  wahr(smtp.log.befehle.some((z) => z === "QUIT") && smtp.log.befehle.some((z) => z === "AUTH PLAIN …"), JSON.stringify(smtp.log.befehle));
  wahr(!smtp.log.befehle.some((z) => /^(MAIL|RCPT|DATA)/.test(z)), "keine Mail: " + JSON.stringify(smtp.log.befehle));
  wahr(imap.log.befehle.some((z) => /LOGOUT/.test(z)) && imap.log.befehle.some((z) => /SELECT "INBOX"/.test(z)), JSON.stringify(imap.log.befehle));
});
test("Falsches Passwort: imap.ok und smtp.ok false, Fehlertext da – aber ohne Passwort, obwohl der Server es zurückspiegelt", () => {
  gleich(pwFalsch.code, 200); gleich(test2.code, 200);
  wahr(imap.log.echo && smtp.log.echo, "Gegenprobe: die Fake-Server haben das Passwort wirklich zurückgespiegelt");
  gleich([test2.daten.imap.ok, test2.daten.smtp.ok], [false, false]);
  wahr(test2.daten.imap.fehler.length > 5 && test2.daten.smtp.fehler.length > 5, "Fehlertexte");
  wahr(/Anmeldung abgelehnt/.test(test2.daten.imap.fehler) && /Anmeldung abgelehnt/.test(test2.daten.smtp.fehler), "verständlich: " + test2.daten.imap.fehler + " | " + test2.daten.smtp.fehler);
  wahr(!test2.text.includes(FALSCH) && !test2.text.includes(GEHEIM) && test2.text.includes("***"), "Passwort entfernt: " + test2.text);
  wahr(test2.daten.imap.ordner === undefined, "keine Ordnerliste bei Fehler");
  gleich(test2nochmal.daten.imap.ok, false);
});
test("Ungültiges Passwort (zu lang, keine Zeichenkette, fehlt, Zeilenumbruch) → 400, gespeichertes bleibt", () => {
  gleich([pwLang.code, pwZahl.code, pwFehlt.code, pwUmbruch.code], [400, 400, 400, 400]);
  gleich(pwOhne.code, 401);
});
test("Bremse über HTTP: voll → 429 mit Text", () => { gleich(test429.code, 429); wahr(/Zu viele Tests/.test(test429.daten.fehler)); });
test("Server nicht erreichbar → beide ok:false mit kurzem Fehlertext, schnell", () => {
  gleich(tTot.code, 200); gleich([tTot.daten.imap.ok, tTot.daten.smtp.ok], [false, false]);
  wahr(/Verbindung|ECONNREFUSED/i.test(tTot.daten.imap.fehler) && /Verbindung|ECONNREFUSED/i.test(tTot.daten.smtp.fehler), tTot.daten.imap.fehler);
  wahr(tTot.daten.imap.fehler.length <= 240 && tTot.daten.dauerMs < 5000, "kurz und schnell");
});
test("Passwort löschen (leer): passwortGesetzt false, Datei weg, Test danach wieder „Kein Passwort hinterlegt“", () => {
  gleich(pwWeg.daten, { ok: true, passwortGesetzt: false }); gleich(g2.daten.passwortGesetzt, false); wahr(dateiWeg, "Datei gelöscht");
  gleich(test3.code, 400); gleich(test3.daten.fehler, "Kein Passwort hinterlegt");
});
test("pruefeAnmeldung: ok liefert Verfahren; falsches Passwort wirft 535; fehlendes Passwort wirft; stiller Server → Zeitlimit", () => {
  gleich(direktOk.ok, true); gleich(direktOk.verfahren, ["PLAIN", "LOGIN"]);
  wahr(direktFehler && direktFehler.code === 535 && /Anmeldung fehlgeschlagen/.test(direktFehler.message), String(direktFehler));
  wahr(direktOhne && direktOhne.code === "UNGUELTIG", String(direktOhne));
  wahr(direktStill && direktStill.code === "ZEITLIMIT" && stillDauer < 2000, String(direktStill) + " " + stillDauer + " ms");
  wahr(!smtpA.log.befehle.some((z) => /^(MAIL|RCPT|DATA)/.test(z)), "keine Mail");
});
test("Test-Bremse: 1 gleichzeitig, 10 je 10 Minuten, danach wieder frei", () => {
  gleich([b1.ok, b2.ok], [true, false]);
  gleich(reihe, [true, true, true, true, true, true, true, true, true, false]);
  gleich(bSpaeter.ok, true);
});
