// Tests für server/mail/smtp.js mit lokalem Fake-Server (net, unverschlüsselt – nur im Test).
// pruef.js prüft nur synchron: die Abläufe laufen vorab (top-level await), die Tests werten die Ergebnisse aus.
import net from "node:net";
import { test, gleich, wahr } from "./pruef.js";
import { sendeMail, baueNachricht, punktEinfuegen, qpKodieren, kopfWort, zerlegeAdresse } from "../server/mail/smtp.js";
import { liesNachricht } from "../server/mail/mime.js";

// Fake-SMTP: auth = "ok" | "falsch" | "nurLogin" | "plain504"; rcpt = 250 | 550; still = true (sendet keine Begrüßung)
function fakeSmtp({ auth = "ok", rcpt = 250, still = false } = {}) {
  const log = { befehle: [], daten: "", verbindungen: 0 };
  const server = net.createServer((s) => {
    log.verbindungen++;
    s.setEncoding("utf8");
    if (!still) s.write("220 fake ESMTP bereit\r\n");
    let puffer = "", datenModus = false, loginSchritt = 0;
    s.on("data", (d) => {
      puffer += d;
      for (;;) {
        if (datenModus) {
          const i = puffer.indexOf("\r\n.\r\n");
          if (i < 0) return;
          log.daten = puffer.slice(0, i + 2); puffer = puffer.slice(i + 5); datenModus = false;
          s.write("250 2.0.0 angenommen\r\n"); continue;
        }
        const i = puffer.indexOf("\r\n");
        if (i < 0) return;
        const z = puffer.slice(0, i); puffer = puffer.slice(i + 2);
        log.befehle.push(z);
        if (loginSchritt === 1) { loginSchritt = 2; s.write("334 UGFzc3dvcmQ6\r\n"); continue; }
        if (loginSchritt === 2) { loginSchritt = 0; s.write(Buffer.from(z, "base64").toString() === "pw" ? "235 ok\r\n" : "535 5.7.8 falsch\r\n"); continue; }
        if (/^EHLO /.test(z)) s.write("250-fake.test Hallo\r\n250-SIZE 1000000\r\n250-8BITMIME\r\n250 AUTH " + (auth === "nurLogin" ? "LOGIN" : "PLAIN LOGIN") + "\r\n");
        else if (/^AUTH PLAIN /.test(z)) {
          if (auth === "plain504") s.write("504 5.5.4 PLAIN nicht unterstuetzt\r\n");
          else s.write(auth === "falsch" || Buffer.from(z.slice(11), "base64").toString() !== "\u0000" + "u" + "\u0000" + "pw" ? "535 5.7.8 Anmeldung falsch\r\n" : "235 2.7.0 ok\r\n");
        }
        else if (z === "AUTH LOGIN") { loginSchritt = 1; s.write("334 VXNlcm5hbWU6\r\n"); }
        else if (/^MAIL FROM:/.test(z)) s.write("250 ok\r\n");
        else if (/^RCPT TO:/.test(z)) s.write(rcpt === 250 ? "250 ok\r\n" : "550 5.1.1 unbekannter Empfaenger\r\n");
        else if (z === "DATA") { datenModus = true; s.write("354 los\r\n"); }
        else if (z === "QUIT") { s.write("221 tschuess\r\n"); s.end(); }
        else s.write("500 ?\r\n");
      }
    });
    s.on("error", () => {});
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ port: server.address().port, log, zu: () => server.close() })));
}

const fang = async (p) => { try { await p; return null; } catch (e) { return e; } };
const basis = (f) => ({ host: "127.0.0.1", port: f.port, benutzer: "u", passwort: "pw", von: "Skaldenfeld <kontakt@skaldenfeld.com>", an: "spieler@example.org", betreff: "Hallo", text: "Test", ...(f.extra || {}) });
const opts = { unverschluesselt: true, zeitlimit: 3000 };

// ---------- Abläufe vorab ----------
const TEXT = "Grüße aus Äsgard\n.einsamer Punkt\n..zwei Punkte\n\nEnde";
const f1 = await fakeSmtp();
const r1 = await sendeMail({ ...basis(f1), an: ["a@example.org", "Büro <b@example.org>"], betreff: "Willkommen, Küste – Übersicht", text: TEXT,
  html: "<p>Hallo <b>Wikinger</b></p>\n.Punkt", antwortAn: "kontakt@skaldenfeld.com", kopfzeilen: { "List-Unsubscribe": "<mailto:abmelden@skaldenfeld.com>" } }, opts);
f1.zu();

const f2 = await fakeSmtp({ auth: "falsch" });
const e2 = await fang(sendeMail(basis(f2), opts)); f2.zu();

// Server kennt nur LOGIN. Der Fake-Server ist für AUTH LOGIN unten eigens eingeklinkt
const f3 = await fakeSmtp({ auth: "nurLogin" });
const e3 = await fang(sendeMail(basis(f3), opts)); f3.zu();

const f3b = await fakeSmtp({ auth: "plain504" });
const e3b = await fang(sendeMail(basis(f3b), opts)); f3b.zu();

const f4 = await fakeSmtp({ rcpt: 550 });
const e4 = await fang(sendeMail(basis(f4), opts)); f4.zu();

const f5 = await fakeSmtp({ still: true });
const t0 = Date.now();
const e5 = await fang(sendeMail(basis(f5), { unverschluesselt: true, zeitlimit: 250 })); f5.zu();
const dauer5 = Date.now() - t0;

const f6 = await fakeSmtp();
const e6 = await Promise.all([
  fang(sendeMail({ ...basis(f6), betreff: "a\r\nBcc: boese@example.org" }, opts)),
  fang(sendeMail({ ...basis(f6), an: "x@example.org\r\nRCPT TO:<y@example.org>" }, opts)),
  fang(sendeMail({ ...basis(f6), von: "a@example.org\nBcc: z@example.org" }, opts)),
  fang(sendeMail({ ...basis(f6), kopfzeilen: { "X-A": "1\r\nBcc: q@example.org" } }, opts)),
  fang(sendeMail({ ...basis(f6), kopfzeilen: { "X-A\r\nBcc": "1" } }, opts)),
  fang(sendeMail({ ...basis(f6), an: "ohne-at" }, opts)),
]);
f6.zu();

const f7 = await fakeSmtp();
const e7 = await fang(sendeMail({ ...basis(f7), port: 1 }, opts)); f7.zu();   // Port 1: nichts da

// ---------- Tests ----------
test("SMTP: Mail wird angenommen, Befehlsfolge stimmt (EHLO, AUTH PLAIN, MAIL, RCPT x2, DATA, QUIT)", () => {
  wahr(r1.angenommen, "nicht angenommen");
  const b = f1.log.befehle;
  gleich(b[0], "EHLO skaldenfeld.com");
  wahr(/^AUTH PLAIN /.test(b[1]), b[1]);
  gleich(b.slice(2), ["MAIL FROM:<kontakt@skaldenfeld.com>", "RCPT TO:<a@example.org>", "RCPT TO:<b@example.org>", "DATA", "QUIT"]);
});

test("SMTP: Dot-Stuffing – Zeilen mit führendem Punkt kommen verdoppelt an, Rückweg ergibt Original", () => {
  const d = f1.log.daten;
  wahr(/\r\n\.\.einsamer Punkt/.test(d) || /=\r\n\.\.einsamer/.test(d) || /\r\n\.\.einsamer/.test(d), "kein ..einsamer");
  wahr(/\r\n\.\.\.zwei Punkte/.test(d), "kein ...zwei");
  const zurueck = d.replace(/\r\n\.\./g, "\r\n.");
  const m = liesNachricht(Buffer.from(zurueck, "utf8"));
  wahr(m.text.includes("\n.einsamer Punkt\n..zwei Punkte\n"), "Text nach Rückweg: " + JSON.stringify(m.text));
});

test("SMTP: Gegenprobe Dot-Stuffing – eine kaputte Funktion (nichts tun) wird erkannt", () => {
  const ok = (fn) => fn("a\r\n.b\r\n..c").includes("\r\n..b\r\n...c");
  wahr(ok(punktEinfuegen), "echte Funktion fällt durch");
  wahr(!ok((s) => s + "\r\n.\r\n"), "kaputte Funktion nicht erkannt");
  gleich(punktEinfuegen("x"), "x\r\n.\r\n");
  gleich(punktEinfuegen(".x\n.y"), "..x\r\n..y\r\n.\r\n");
});

test("SMTP: Umlaute im Betreff als encoded-word, Gegenstelle liest sie zurück, Kopf ist reines ASCII", () => {
  const d = f1.log.daten;
  const kopf = d.slice(0, d.indexOf("\r\n\r\n"));
  wahr(/^[\x00-\x7f]*$/.test(kopf), "Nicht-ASCII im Kopf");
  wahr(kopf.includes("Subject: =?UTF-8?B?"), "kein encoded-word");
  const m = liesNachricht(Buffer.from(d.replace(/\r\n\.\./g, "\r\n."), "utf8"));
  gleich(m.betreff, "Willkommen, Küste – Übersicht");
  gleich(m.an.map((x) => x.adresse), ["a@example.org", "b@example.org"]);
  gleich(m.an[1].name, "Büro");
  gleich(m.von.name, "Skaldenfeld");
});

test("SMTP: HTML + Text als multipart/alternative, List-Unsubscribe und Reply-To gesetzt", () => {
  const d = f1.log.daten;
  wahr(/Content-Type: multipart\/alternative; boundary="/.test(d), "kein multipart");
  wahr(d.includes("List-Unsubscribe: <mailto:abmelden@skaldenfeld.com>"), "kein List-Unsubscribe");
  wahr(d.includes("Reply-To: kontakt@skaldenfeld.com"), "kein Reply-To");
  wahr(/Message-ID: <[0-9a-f]{24}@skaldenfeld\.com>/.test(d), "Message-ID");
  wahr(/MIME-Version: 1\.0/.test(d) && /Date: \w{3}, \d+ \w{3} \d{4} \d\d:\d\d:\d\d \+0000/.test(d), "Date/MIME");
  const m = liesNachricht(Buffer.from(d.replace(/\r\n\.\./g, "\r\n."), "utf8"));
  wahr(m.hatHtml, "HTML nicht erkannt");
});

test("SMTP: falsches Passwort -> Error mit Code 535", () => {
  wahr(e2 instanceof Error, "kein Error");
  gleich(e2.code, 535);
  wahr(!f2.log.befehle.includes("DATA"), "DATA trotz Fehler gesendet");
});

test("SMTP: Server nur mit AUTH LOGIN (nicht PLAIN) -> LOGIN wird benutzt", () => {
  // Kein AUTH PLAIN beim Server angekündigt; der Fake antwortet auf AUTH LOGIN mit 334 und erwartet danach Benutzer/Passwort
  gleich(e3, null);
  wahr(f3.log.befehle.includes("AUTH LOGIN"), "kein AUTH LOGIN: " + JSON.stringify(f3.log.befehle));
  wahr(!f3.log.befehle.some((x) => x.startsWith("AUTH PLAIN")), "PLAIN trotz Nur-LOGIN");
});

test("SMTP: PLAIN mit 504 beantwortet -> Rückfall auf LOGIN, Mail geht durch", () => {
  gleich(e3b, null);
  wahr(f3b.log.befehle.some((x) => x.startsWith("AUTH PLAIN")) && f3b.log.befehle.includes("AUTH LOGIN") && f3b.log.befehle.includes("DATA"));
});

test("SMTP: RCPT abgelehnt (550) -> Error mit Code 550, keine Daten gesendet", () => {
  wahr(e4 instanceof Error); gleich(e4.code, 550);
  wahr(!f4.log.befehle.includes("DATA"));
});

test("SMTP: Zeitlimit – Server schweigt -> ZEITLIMIT in kurzer Zeit", () => {
  wahr(e5 instanceof Error); gleich(e5.code, "ZEITLIMIT");
  wahr(dauer5 < 2000, "dauerte " + dauer5);
});

test("SMTP: Header-Injection (CR/LF in betreff, an, von, Kopfzeile) wird abgelehnt, ohne Verbindung", () => {
  wahr(e6.slice(0, 5).every((e) => e instanceof Error && e.code === "INJECTION"), JSON.stringify(e6.map((e) => e && e.code)));
  gleich(e6[5].code, "ADRESSE");
  gleich(f6.log.verbindungen, 0);
});

test("SMTP: Gegenprobe Injection – ohne Prüfung käme der Bcc-Kopf in die Nachricht", () => {
  // Beweis, dass der Test etwas misst: ein String mit CRLF würde als eigener Kopf landen, wenn man ihn ungeprüft einsetzt
  const ungeprueft = "Subject: " + "a\r\nBcc: boese@example.org";
  wahr(/\r\nBcc: /.test(ungeprueft));
  let fehler = null;
  try { baueNachricht({ von: "a@example.org", an: "b@example.org", betreff: "a\nBcc: x", text: "t" }); } catch (e) { fehler = e; }
  wahr(fehler && fehler.code === "INJECTION");
  const n = baueNachricht({ von: "a@example.org", an: "b@example.org", betreff: "sauber", text: "t" });
  wahr(!/\r\nBcc:/.test(n));
});

test("SMTP: Verbindung nicht möglich -> Error (kein Hängenbleiben)", () => {
  wahr(e7 instanceof Error);
  wahr(typeof e7.code === "string", String(e7.code));
});

test("baueNachricht: Zeilen <= 998, lange Umlaut-Betreffs in mehrere encoded-words <= 75 Zeichen", () => {
  const lang = "Ä".repeat(120);
  const n = baueNachricht({ von: "a@example.org", an: "b@example.org", betreff: lang, text: "x".repeat(5000) + "ä".repeat(3000) });
  wahr(n.split("\r\n").every((z) => z.length <= 998), "Zeile zu lang");
  wahr(n.split("\r\n").every((z) => z.length <= 76), "QP/Kopf-Zeile > 76");
  const worte = n.match(/=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=/g);
  wahr(worte.length >= 5 && worte.every((w) => w.length <= 75), "encoded-words: " + worte.map((w) => w.length));
  gleich(liesNachricht(Buffer.from(n)).betreff, lang);
});

test("qpKodieren: Umlaute, = und Leerzeichen am Zeilenende", () => {
  gleich(qpKodieren("ä=b "), "=C3=A4=3Db=20");
  gleich(qpKodieren("a\nb"), "a\r\nb");
});

test("kopfWort / zerlegeAdresse", () => {
  gleich(kopfWort("Hallo"), "Hallo");
  wahr(kopfWort("Äpfel").startsWith("=?UTF-8?B?"));
  gleich(zerlegeAdresse('"Müller, Hans" <h@example.org>'), { name: "Müller, Hans", adresse: "h@example.org" });
  gleich(zerlegeAdresse("x@example.org"), { name: "", adresse: "x@example.org" });
});
