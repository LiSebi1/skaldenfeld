// Tests für server/mail/mime.js – Beispielmails als Text/Bytes.
import { test, gleich, wahr } from "./pruef.js";
import { liesNachricht, dekodiereKopfwert, parseAdressen, htmlZuText, qpDekodieren, zeichensatzDekodieren } from "../server/mail/mime.js";

const crlf = (s) => s.replace(/\r?\n/g, "\r\n");
const lies = (s, o) => liesNachricht(Buffer.isBuffer(s) ? s : Buffer.from(crlf(s), "latin1"), o);

test("Kopf: entfalten, encoded-word B und Q (utf-8 und latin1), benachbarte Wörter ohne Leerraum", () => {
  const m = lies(`From: =?UTF-8?B?SsO8cmdlbiBNw7xsbGVy?= <Juergen@Example.org>
To: "Meier, Anna" <anna@example.org>,
 bob@example.org
Subject: =?ISO-8859-1?Q?K=FCste_und?= =?UTF-8?Q?_=C3=84sgard?=
Date: Fri, 18 Dec 2026 09:15:00 +0100
Message-ID: <abc@example.org>
In-Reply-To: <vorher@skaldenfeld.com>

Hallo
`);
  gleich(m.von, { name: "Jürgen Müller", adresse: "juergen@example.org" });
  gleich(m.an, [{ name: "Meier, Anna", adresse: "anna@example.org" }, { name: "", adresse: "bob@example.org" }]);
  gleich(m.betreff, "Küste und Äsgard");
  gleich(m.datum, "2026-12-18T08:15:00.000Z");
  gleich(m.messageId, "<abc@example.org>");
  gleich(m.inReplyTo, "<vorher@skaldenfeld.com>");
  gleich(m.text, "Hallo");
  gleich(m.art, "normal");
});

test("Kopf: gefalteter Betreff wird zu einer Zeile", () => {
  const m = lies("Subject: Eins\n zwei\n\tdrei\nFrom: a@b.de\n\nx");
  gleich(m.betreff, "Eins zwei drei");
});

test("Text: iso-8859-1 mit quoted-printable", () => {
  const m = lies(`From: a@example.org
Subject: x
Content-Type: text/plain; charset=iso-8859-1
Content-Transfer-Encoding: quoted-printable

Gr=FC=DFe aus K=F6ln, lange Zeile die weit=
ergeht =3D ok
`);
  gleich(m.text, "Grüße aus Köln, lange Zeile die weitergeht = ok");
});

test("Text: windows-1252 (Euro, typografische Anführungszeichen) und utf-8 base64", () => {
  const w = Buffer.concat([Buffer.from("From: a@example.org\r\nContent-Type: text/plain; charset=windows-1252\r\nContent-Transfer-Encoding: 8bit\r\n\r\n", "latin1"),
    Buffer.from([0x80, 0x20, 0x93, 0x68, 0x69, 0x94, 0x20, 0xe4])]);
  gleich(lies(w).text, "€ “hi” ä");
  const b = lies(`From: a@example.org
Content-Type: text/plain; charset=utf-8
Content-Transfer-Encoding: base64

${Buffer.from("Zählt Äpfel – ✓", "utf8").toString("base64")}
`);
  gleich(b.text, "Zählt Äpfel – ✓");
});

test("Gegenprobe Zeichensatz: latin1-Bytes als UTF-8 gelesen wäre falsch, mit Zeichensatz richtig", () => {
  const bytes = Buffer.from([0x4b, 0xfc, 0x73, 0x74, 0x65]);
  wahr(bytes.toString("utf8") !== "Küste", "Gegenprobe unsinnig");
  gleich(zeichensatzDekodieren(bytes, "ISO-8859-1"), "Küste");
  gleich(zeichensatzDekodieren(bytes, "unbekannt-xyz"), "Küste");   // Rückfall latin1
});

test("multipart/alternative: text/plain wird bevorzugt, HTML nur gemerkt", () => {
  const m = lies(`From: a@example.org
Subject: Alt
Content-Type: multipart/alternative; boundary="GRENZE"

--GRENZE
Content-Type: text/plain; charset=utf-8
Content-Transfer-Encoding: quoted-printable

Nur Text =C3=BCber alles
--GRENZE
Content-Type: text/html; charset=utf-8

<p>Nur <b>HTML</b></p>
--GRENZE--
`);
  gleich(m.text, "Nur Text über alles");
  gleich(m.hatHtml, true);
});

test("multipart/mixed verschachtelt mit Anhang: Text gefunden, Anhang nur als Name/Typ/Größe", () => {
  const m = lies(`From: a@example.org
Content-Type: multipart/mixed; boundary=aussen

--aussen
Content-Type: multipart/alternative; boundary=innen

--innen
Content-Type: text/plain

Hier der Text.
--innen--
--aussen
Content-Type: application/pdf; name="Rechnung.pdf"
Content-Disposition: attachment; filename="Rechnung.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjQK
--aussen--
`);
  gleich(m.text, "Hier der Text.");
  gleich(m.anhaenge, [{ name: "Rechnung.pdf", typ: "application/pdf", groesse: 9 }]);
});

test("nur HTML: wird zu einfachem Text (Absätze, Entitäten, ohne Skripte)", () => {
  const m = lies(`From: a@example.org
Content-Type: text/html; charset=utf-8

<html><head><style>p{color:red}</style></head><body><p>Hallo&nbsp;Welt &amp; Co &uuml;</p><script>alert(1)</script><ul><li>Eins</li><li>Zwei</li></ul>A<br>B &#8364;</body></html>
`);
  wahr(!m.text.includes("alert") && !m.text.includes("color"), m.text);
  wahr(m.text.includes("Hallo Welt & Co ü"), m.text);
  wahr(m.text.includes("- Eins\n- Zwei"), JSON.stringify(m.text));
  wahr(m.text.includes("A\nB €"), JSON.stringify(m.text));
  gleich(htmlZuText("<p>a</p><p>b</p>"), "a\nb");
});

test("Unzustellbar-Meldung (multipart/report, MAILER-DAEMON) -> art unzustellbar + Empfänger/Status", () => {
  const m = lies(`From: MAILER-DAEMON@mx.example.org (Mail Delivery System)
To: kontakt@skaldenfeld.com
Subject: Undelivered Mail Returned to Sender
Auto-Submitted: auto-replied
Return-Path: <>
Content-Type: multipart/report; report-type=delivery-status; boundary="BB"

--BB
Content-Type: text/plain; charset=us-ascii

This is the mail system. I'm sorry to have to inform you...
--BB
Content-Type: message/delivery-status

Reporting-MTA: dns; mx.example.org

Final-Recipient: rfc822; Tot@Example.net
Action: failed
Status: 5.1.1
Diagnostic-Code: smtp; 550 5.1.1 User unknown
--BB
Content-Type: message/rfc822

From: kontakt@skaldenfeld.com
Subject: Willkommen

x
--BB--
`);
  gleich(m.art, "unzustellbar");
  gleich(m.unzustellbar.empfaenger, "tot@example.net");
  gleich(m.unzustellbar.status, "5.1.1");
  gleich(m.unzustellbar.aktion, "failed");
  wahr(m.text.includes("mail system"), m.text);
});

test("Abwesenheitsnotiz (Auto-Submitted: auto-replied, normaler Absender) -> automatisch, nicht unzustellbar", () => {
  const m = lies("From: Anna <anna@example.org>\nAuto-Submitted: auto-replied\nSubject: Abwesend\n\nBin weg");
  gleich(m.art, "automatisch");
  gleich(lies("From: a@example.org\nAuto-Submitted: no\n\nx").art, "normal");
});

test("Gegenprobe Bounce: gewöhnliche Mail von MAILER-DAEMON-ähnlichem Namen im Text ist normal", () => {
  gleich(lies("From: Hans <hans@example.org>\nSubject: MAILER-DAEMON erklärt\n\nmailer-daemon").art, "normal");
  gleich(lies("From: mailer-daemon@x.org\nSubject: Hallo\n\nnur ein Text").art, "normal");   // ohne Auto-Submitted/Status/Return-Path <>
});

test("Spam-Merkmale: X-Spam-Flag YES und X-Spam-Status Yes; sonst false", () => {
  gleich(lies("From: a@b.de\nX-Spam-Flag: YES\n\nx").spam, true);
  gleich(lies("From: a@b.de\nX-Spam-Status: Yes, score=9.1 required=5.0\n\nx").spam, true);
  gleich(lies("From: a@b.de\nX-Spam-Status: No, score=0.1\nX-Spam-Flag: NO\n\nx").spam, false);
  gleich(lies("From: a@b.de\n\nx").spam, false);
});

test("Größenbegrenzung: zu große Mail wird gekürzt gelesen, Text begrenzt", () => {
  const groß = Buffer.from("From: a@b.de\r\nSubject: gross\r\n\r\n" + "x".repeat(5000), "latin1");
  const m = liesNachricht(groß, { maxBytes: 1000, maxText: 200 });
  gleich(m.gekuerzt, true);
  wahr(m.text.length <= 200);
  gleich(liesNachricht(groß).gekuerzt, false);
});

test("Hilfen: dekodiereKopfwert, parseAdressen, qpDekodieren", () => {
  gleich(dekodiereKopfwert("=?utf-8?q?Gr=C3=BC=C3=9Fe?="), "Grüße");
  gleich(dekodiereKopfwert("kein Kodierter"), "kein Kodierter");
  gleich(dekodiereKopfwert("=?UTF-8?B?w4Q=?=  =?UTF-8?B?w4Q=?="), "ÄÄ");
  gleich(parseAdressen("a@b.de (Anna), \"X, Y\" <xy@b.de>"), [{ name: "Anna", adresse: "a@b.de" }, { name: "X, Y", adresse: "xy@b.de" }]);
  gleich(qpDekodieren("a=3Db=\r\nc").toString(), "a=bc");
});

test("Robustheit: leere Mail, kaputte Grenze, Binärmüll werfen nicht", () => {
  gleich(lies("").text, "");
  wahr(typeof lies("Content-Type: multipart/mixed; boundary=\"nie\"\n\nhallo").text === "string");
  wahr(lies(Buffer.from([0, 1, 2, 255, 254, 10, 10, 200])).art === "normal");
});
