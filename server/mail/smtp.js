// Schlanker SMTP-Client (implizites TLS, Port 465) und Nachrichtenbau – ohne Abhängigkeiten (node:tls, node:net, node:crypto).
// Kann: EHLO, AUTH PLAIN (Rückfall AUTH LOGIN), MAIL FROM, RCPT TO (mehrere), DATA mit Dot-Stuffing, QUIT; mehrzeilige Antworten;
//       Zeitlimit; Betreff/Namen als RFC-2047-Wort; Text (+ optional HTML) als quoted-printable, multipart/alternative.
// Kann bewusst NICHT: STARTTLS (Port 587), Anhänge, Zustell-Wiederholung/Warteschlange, DKIM-Signatur, 8BITMIME/SMTPUTF8
//       (Adressen müssen ASCII sein), Bcc.
// Standard ist IMMER TLS mit Zertifikatsprüfung. { unverschluesselt: true } (net statt tls) ist NUR für Tests mit lokalen Fake-Servern.

import net from "node:net";
import tls from "node:tls";
import { randomBytes } from "node:crypto";

export const STANDARD_ZEITLIMIT = 30000;
const MAILDOMAENE = "skaldenfeld.com";

export class SmtpFehler extends Error {
  constructor(nachricht, code, antwort) { super(nachricht); this.name = "SmtpFehler"; this.code = code; this.antwort = antwort || ""; }
}

// ---------- Nachricht bauen ----------
function pruefeOhneUmbruch(wert, feld) {
  if (typeof wert !== "string") throw new SmtpFehler(`${feld}: Text erwartet`, "UNGUELTIG");
  if (/[\r\n\u0000]/.test(wert)) throw new SmtpFehler(`${feld}: Zeilenumbruch nicht erlaubt (Header-Injection)`, "INJECTION");
  return wert;
}

const NUR_ASCII = /^[\x20-\x7e]*$/;

// RFC 2047: Text -> encoded-word(s) (base64, UTF-8), je Wort <= 75 Zeichen, mehrere durch Faltung getrennt
export function kopfWort(text) {
  if (NUR_ASCII.test(text)) return text;
  const teile = [];
  let akt = [], bytes = 0;
  for (const z of Array.from(text)) {
    const b = Buffer.byteLength(z);
    if (bytes + b > 36) { teile.push(Buffer.concat(akt)); akt = []; bytes = 0; }
    akt.push(Buffer.from(z)); bytes += b;
  }
  if (akt.length) teile.push(Buffer.concat(akt));
  return teile.map((t) => "=?UTF-8?B?" + t.toString("base64") + "?=").join("\r\n ");
}

// "Name <a@b>" | "a@b" -> { name, adresse }
export function zerlegeAdresse(s) {
  pruefeOhneUmbruch(s, "Adresse");
  const m = /^\s*(.*?)\s*<([^<>]+)>\s*$/.exec(s);
  const adresse = (m ? m[2] : s).trim();
  let name = m ? m[1].trim() : "";
  if (name.startsWith('"') && name.endsWith('"') && name.length >= 2) name = name.slice(1, -1).replace(/\\(.)/g, "$1");
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+$/.test(adresse)) throw new SmtpFehler(`Ungültige Adresse: ${adresse.slice(0, 80)}`, "ADRESSE");
  return { name, adresse };
}

function kopfAdresse(s) {
  const { name, adresse } = zerlegeAdresse(s);
  if (!name) return adresse;
  const anzeige = !NUR_ASCII.test(name) ? kopfWort(name) : /^[A-Za-z0-9 ]+$/.test(name) ? name : '"' + name.replace(/(["\\])/g, "\\$1") + '"';
  return `${anzeige} <${adresse}>`;
}

// Text -> quoted-printable (UTF-8), Zeilen <= 76 Zeichen
export function qpKodieren(text) {
  const zeilen = String(text).replace(/\r\n?/g, "\n").split("\n");
  const aus = [];
  for (const zeile of zeilen) {
    const bytes = Buffer.from(zeile, "utf8");
    let zeileAus = "", aktuell = "";
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      const letztes = i === bytes.length - 1;
      let tok;
      if (((b >= 33 && b <= 126) && b !== 61) || ((b === 32 || b === 9) && !letztes)) tok = String.fromCharCode(b);
      else tok = "=" + b.toString(16).toUpperCase().padStart(2, "0");
      if (aktuell.length + tok.length > 75) { zeileAus += aktuell + "=\r\n"; aktuell = ""; }
      aktuell += tok;
    }
    aus.push(zeileAus + aktuell);
  }
  return aus.join("\r\n");
}

const ZEILE_MAX = 998;
function erzeugeGrenze() { return "=_skf_" + randomBytes(12).toString("hex"); }

export function baueNachricht({ von, an, betreff, text, html, antwortAn, kopfzeilen } = {}, { datum = new Date(), messageId, grenze } = {}) {
  pruefeOhneUmbruch(von, "von"); pruefeOhneUmbruch(betreff == null ? "" : betreff, "betreff");
  const empf = (Array.isArray(an) ? an : [an]);
  if (!empf.length || empf.some((x) => !x)) throw new SmtpFehler("Kein Empfänger", "ADRESSE");
  empf.forEach((x) => pruefeOhneUmbruch(x, "an"));
  if (antwortAn != null) pruefeOhneUmbruch(antwortAn, "antwortAn");
  if (typeof text !== "string") throw new SmtpFehler("text fehlt", "UNGUELTIG");
  if (html != null && typeof html !== "string") throw new SmtpFehler("html: Text erwartet", "UNGUELTIG");

  const k = [];
  k.push("From: " + kopfAdresse(von));
  k.push("To: " + empf.map(kopfAdresse).join(", "));
  if (antwortAn) k.push("Reply-To: " + kopfAdresse(antwortAn));
  k.push("Subject: " + kopfWort(betreff || ""));
  k.push("Date: " + datum.toUTCString().replace("GMT", "+0000"));
  k.push("Message-ID: " + (messageId || `<${randomBytes(12).toString("hex")}@${MAILDOMAENE}>`));
  k.push("MIME-Version: 1.0");
  for (const [n, w] of Object.entries(kopfzeilen || {})) {
    if (!/^[A-Za-z0-9-]+$/.test(n)) throw new SmtpFehler(`Kopfzeile: ungültiger Name „${String(n).slice(0, 40)}“`, "INJECTION");
    pruefeOhneUmbruch(String(w), "Kopfzeile " + n);
    k.push(`${n}: ${NUR_ASCII.test(String(w)) ? w : kopfWort(String(w))}`);
  }
  let koerper;
  if (html) {
    const g = grenze || erzeugeGrenze();
    k.push(`Content-Type: multipart/alternative; boundary="${g}"`);
    koerper = [
      `--${g}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: quoted-printable", "", qpKodieren(text),
      `--${g}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: quoted-printable", "", qpKodieren(html),
      `--${g}--`, "",
    ].join("\r\n");
  } else {
    k.push("Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: quoted-printable");
    koerper = qpKodieren(text) + "\r\n";
  }
  const alles = k.join("\r\n") + "\r\n\r\n" + koerper;
  if (alles.split("\r\n").some((z) => z.length > ZEILE_MAX)) throw new SmtpFehler("Zeile länger als 998 Zeichen (Kopfzeile)", "ZEILE");
  return alles;
}

// Dot-Stuffing (RFC 5321 4.5.2) + Abschluss <CRLF>.<CRLF>
export function punktEinfuegen(nachricht) {
  let s = String(nachricht).replace(/\r\n|\r|\n/g, "\r\n");
  if (!s.endsWith("\r\n")) s += "\r\n";
  return ("\r\n" + s).replace(/\r\n\./g, "\r\n..").slice(2) + ".\r\n";
}

// ---------- Verbindung ----------
function verbinde(host, port, { unverschluesselt, tlsOptionen }) {
  return new Promise((ok, fehler) => {
    const s = unverschluesselt ? net.connect({ host, port }) : tls.connect({ host, port, servername: host, ...(tlsOptionen || {}) });
    const bereit = unverschluesselt ? "connect" : "secureConnect";
    s.once(bereit, () => { s.removeListener("error", fehler); ok(s); });
    s.once("error", fehler);
  });
}

class Leser {
  constructor(socket, zeitlimit) {
    this.socket = socket; this.zeitlimit = zeitlimit; this.puffer = ""; this.zeilen = []; this.warte = null; this.ende = null;
    socket.setEncoding("utf8");
    socket.on("data", (d) => { this.puffer += d; this.zerlege(); });
    const aus = (e) => { this.ende = this.ende || e || new SmtpFehler("Verbindung geschlossen", "VERBINDUNG"); this.weiter(); };
    socket.on("error", aus); socket.on("close", () => aus()); socket.on("end", () => aus());
  }
  zerlege() {
    let i;
    while ((i = this.puffer.indexOf("\n")) >= 0) { this.zeilen.push(this.puffer.slice(0, i).replace(/\r$/, "")); this.puffer = this.puffer.slice(i + 1); }
    this.weiter();
  }
  weiter() {
    if (!this.warte) return;
    const a = this.antwortAusZeilen();
    if (a) { const w = this.warte; this.warte = null; clearTimeout(w.t); w.ok(a); }
    else if (this.ende) { const w = this.warte; this.warte = null; clearTimeout(w.t); w.fehler(this.ende); }
  }
  antwortAusZeilen() {                         // „250-…“ Fortsetzung, „250 …“ Ende
    const z = this.zeilen;
    for (let i = 0; i < z.length; i++) {
      const m = /^(\d{3})([ -])(.*)$/.exec(z[i]);
      if (!m) continue;
      if (m[2] === " ") {
        const teile = z.splice(0, i + 1);
        return { code: Number(m[1]), zeilen: teile.map((x) => x.replace(/^\d{3}[ -]?/, "")), roh: teile.join("\n") };
      }
    }
    return null;
  }
  antwort() {
    return new Promise((ok, fehler) => {
      const t = setTimeout(() => { this.warte = null; fehler(new SmtpFehler("Zeitlimit", "ZEITLIMIT")); this.socket.destroy(); }, this.zeitlimit);
      this.warte = { ok, fehler, t };
      this.weiter();
    });
  }
}

const b64 = (s) => Buffer.from(s, "utf8").toString("base64");

// Nur prüfen, ob Verbindung + EHLO + Anmeldung (AUTH PLAIN, Rückfall AUTH LOGIN) klappen – danach QUIT. Es wird KEINE Mail gesendet
// (kein MAIL FROM). Gibt { ok: true, verfahren: ["PLAIN", …] } zurück; wirft SmtpFehler wie sendeMail. Das Zeitlimit gilt auch für das Ganze.
export async function pruefeAnmeldung(p, opts = {}) {
  const { host, port = 465, benutzer, passwort } = p;
  const zeitlimit = opts.zeitlimit || p.zeitlimit || STANDARD_ZEITLIMIT;
  if (!host || !benutzer || !passwort) throw new SmtpFehler("host, benutzer und passwort nötig", "UNGUELTIG");
  if (/[\r\n\u0000]/.test(benutzer)) throw new SmtpFehler("benutzer: Zeilenumbruch nicht erlaubt", "INJECTION");
  let socket;
  try { socket = await Promise.race([verbinde(host, port, opts), new Promise((_, n) => setTimeout(() => n(new SmtpFehler("Zeitlimit beim Verbinden", "ZEITLIMIT")), zeitlimit))]); }
  catch (e) { throw e instanceof SmtpFehler ? e : new SmtpFehler("Verbindung fehlgeschlagen: " + e.message, e.code || "VERBINDUNG"); }
  const leser = new Leser(socket, zeitlimit);
  const frist = setTimeout(() => socket.destroy(), zeitlimit);   // Gesamtfrist: danach bricht die Verbindung ab
  const sende = (z) => socket.write(z + "\r\n");
  const erwarte = async (erlaubt, was) => {
    const a = await leser.antwort();
    if (!erlaubt.includes(a.code)) throw new SmtpFehler(`${was}: ${a.roh.slice(0, 200)}`, a.code, a.roh);
    return a;
  };
  const befehl = async (z, erlaubt, was) => { sende(z); return erwarte(erlaubt, was); };
  try {
    await erwarte([220], "Begrüßung");
    const ehlo = await befehl("EHLO " + MAILDOMAENE, [250], "EHLO");
    const authZeile = ehlo.zeilen.find((z) => /^AUTH[ =]/i.test(z)) || "";
    const verfahren = authZeile.toUpperCase().split(/[ =]/).slice(1).filter(Boolean);
    const plain = !verfahren.length || verfahren.includes("PLAIN");
    let angemeldet = false;
    if (plain) {
      sende("AUTH PLAIN " + Buffer.from(`\u0000${benutzer}\u0000${passwort}`, "utf8").toString("base64"));
      const a = await leser.antwort();
      if (a.code === 235) angemeldet = true;
      else if (![502, 504, 534].includes(a.code) || (verfahren.length && !verfahren.includes("LOGIN"))) throw new SmtpFehler("Anmeldung fehlgeschlagen: " + a.roh.slice(0, 200), a.code, a.roh);
    }
    if (!angemeldet) {
      await befehl("AUTH LOGIN", [334], "AUTH LOGIN");
      await befehl(b64(benutzer), [334], "AUTH LOGIN Benutzer");
      await befehl(b64(passwort), [235], "Anmeldung fehlgeschlagen");
    }
    try { sende("QUIT"); await Promise.race([leser.antwort(), new Promise((r) => setTimeout(r, 2000))]); } catch { /* egal */ }
    return { ok: true, verfahren };
  } finally {
    clearTimeout(frist);
    socket.destroy();
  }
}

// Hauptfunktion. Wirft SmtpFehler (code = SMTP-Zahl wie 535/550 oder Text wie ZEITLIMIT/VERBINDUNG/INJECTION).
export async function sendeMail(p, opts = {}) {
  const { host, port = 465, benutzer, passwort, von, an, betreff, text, html, antwortAn, kopfzeilen } = p;
  const zeitlimit = opts.zeitlimit || p.zeitlimit || STANDARD_ZEITLIMIT;
  const nachricht = baueNachricht({ von, an, betreff, text, html, antwortAn, kopfzeilen }, opts.nachrichtOpts || {});   // prüft Injection vor jeder Verbindung
  const absender = zerlegeAdresse(von).adresse;
  const empfaenger = (Array.isArray(an) ? an : [an]).map((x) => zerlegeAdresse(x).adresse);
  if (!host || !benutzer || !passwort) throw new SmtpFehler("host, benutzer und passwort nötig", "UNGUELTIG");

  let socket;
  try { socket = await Promise.race([verbinde(host, port, opts), new Promise((_, n) => setTimeout(() => n(new SmtpFehler("Zeitlimit beim Verbinden", "ZEITLIMIT")), zeitlimit))]); }
  catch (e) { throw e instanceof SmtpFehler ? e : new SmtpFehler("Verbindung fehlgeschlagen: " + e.message, e.code || "VERBINDUNG"); }
  const leser = new Leser(socket, zeitlimit);
  const sende = (z) => socket.write(z + "\r\n");
  const erwarte = async (erlaubt, was) => {
    const a = await leser.antwort();
    if (!erlaubt.includes(a.code)) throw new SmtpFehler(`${was}: ${a.roh.slice(0, 200)}`, a.code, a.roh);
    return a;
  };
  const befehl = async (z, erlaubt, was) => { sende(z); return erwarte(erlaubt, was); };
  try {
    await erwarte([220], "Begrüßung");
    const ehlo = await befehl("EHLO " + MAILDOMAENE, [250], "EHLO");
    const authZeile = ehlo.zeilen.find((z) => /^AUTH[ =]/i.test(z)) || "";
    const verfahren = authZeile.toUpperCase().split(/[ =]/).slice(1);
    const plain = !verfahren.length || verfahren.includes("PLAIN");
    let angemeldet = false;
    if (plain) {
      sende("AUTH PLAIN " + Buffer.from(`\u0000${benutzer}\u0000${passwort}`, "utf8").toString("base64"));
      const a = await leser.antwort();
      if (a.code === 235) angemeldet = true;
      else if (![502, 504, 534].includes(a.code) || (verfahren.length && !verfahren.includes("LOGIN"))) throw new SmtpFehler("Anmeldung fehlgeschlagen: " + a.roh.slice(0, 200), a.code, a.roh);
    }
    if (!angemeldet) {
      await befehl("AUTH LOGIN", [334], "AUTH LOGIN");
      await befehl(b64(benutzer), [334], "AUTH LOGIN Benutzer");
      await befehl(b64(passwort), [235], "Anmeldung fehlgeschlagen");
    }
    await befehl(`MAIL FROM:<${absender}>`, [250], "MAIL FROM");
    for (const r of empfaenger) await befehl(`RCPT TO:<${r}>`, [250, 251], "RCPT TO " + r);
    await befehl("DATA", [354], "DATA");
    socket.write(punktEinfuegen(nachricht));
    const ende = await erwarte([250], "Nachricht abgelehnt");
    try { sende("QUIT"); await Promise.race([leser.antwort(), new Promise((r) => setTimeout(r, 2000))]); } catch { /* egal */ }
    return { angenommen: true, antwort: ende.roh, empfaenger };
  } finally {
    socket.destroy();
  }
}
