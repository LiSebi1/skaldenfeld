// Schlanker IMAP4rev1-Client über TLS (Port 993) – ohne Abhängigkeiten (node:tls, node:net).
// Kann: LOGIN (Passwort gequotet, sonst als Literal), CAPABILITY, LIST, CREATE (Ordner + Eltern, Trennzeichen aus LIST,
//       Ordnernamen in modified UTF-7), SELECT, UID SEARCH, UID FETCH (ganze Mail mit Größenlimit / nur Kopf + Größe),
//       UID STORE \Seen, UID MOVE (Rückfall COPY + \Deleted + [UID] EXPUNGE), APPEND, LOGOUT. Getaggte Antworten, Literale {n}.
// Kann bewusst NICHT: STARTTLS, IDLE/Push, SASL/OAuth, BODYSTRUCTURE, mehrere Befehle gleichzeitig (werden hintereinander abgearbeitet).
// Standard ist IMMER TLS mit Zertifikatsprüfung. { unverschluesselt: true } ist NUR für Tests mit lokalen Fake-Servern.

import net from "node:net";
import tls from "node:tls";

export const STANDARD_ZEITLIMIT = 30000;
const MAX_LITERAL = 64 * 1024 * 1024;

export class ImapFehler extends Error {
  constructor(nachricht, code, antwort) { super(nachricht); this.name = "ImapFehler"; this.code = code; this.antwort = antwort || ""; }
}

// ---------- Ordnernamen: modified UTF-7 (RFC 3501 5.1.3) ----------
export function ordnerKodieren(name) {
  let aus = "", lauf = "";
  const leere = () => {
    if (!lauf) return;
    const b = Buffer.alloc(lauf.length * 2);
    for (let i = 0; i < lauf.length; i++) b.writeUInt16BE(lauf.charCodeAt(i), i * 2);
    aus += "&" + b.toString("base64").replace(/=+$/, "").replace(/\//g, ",") + "-";
    lauf = "";
  };
  for (const z of String(name)) {
    const c = z.codePointAt(0);
    if (c >= 0x20 && c <= 0x7e) { leere(); aus += z === "&" ? "&-" : z; }
    else lauf += z;
  }
  leere();
  return aus;
}

export function ordnerDekodieren(kodiert) {
  return String(kodiert).replace(/&([^-]*)-/g, (a, b64) => {
    if (b64 === "") return "&";
    const buf = Buffer.from(b64.replace(/,/g, "/"), "base64");
    let s = "";
    for (let i = 0; i + 1 < buf.length; i += 2) s += String.fromCharCode(buf.readUInt16BE(i));
    return s;
  });
}

// ---------- Hilfen ----------
const quote = (s) => {
  if (/[\r\n\u0000]/.test(s)) throw new ImapFehler("Steuerzeichen im Wert", "UNGUELTIG");
  return '"' + s.replace(/(["\\])/g, "\\$1") + '"';
};
const ordnerArg = (name) => quote(ordnerKodieren(name));
const MONATE = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const imapDatum = (d) => `${String(d.getUTCDate()).padStart(2, "0")}-${MONATE[d.getUTCMonth()]}-${d.getUTCFullYear()}`;

function verbinde(host, port, { unverschluesselt, tlsOptionen }) {
  return new Promise((ok, fehler) => {
    const s = unverschluesselt ? net.connect({ host, port }) : tls.connect({ host, port, servername: host, ...(tlsOptionen || {}) });
    s.once(unverschluesselt ? "connect" : "secureConnect", () => { s.removeListener("error", fehler); ok(s); });
    s.once("error", fehler);
  });
}

// Liest Antworten: jede Antwort = { tag, text, literale }. Literale {n} werden im Text durch \u0001<i>\u0001 ersetzt.
class Leser {
  constructor(socket, zeitlimit) {
    this.socket = socket; this.zeitlimit = zeitlimit;
    this.puffer = Buffer.alloc(0); this.fertig = []; this.warte = null; this.ende = null;
    this.akt = { text: "", literale: [] }; this.erwartet = null;
    socket.on("data", (d) => { this.puffer = Buffer.concat([this.puffer, d]); try { this.zerlege(); } catch (e) { this.ende = e; } this.weiter(); });
    const aus = (e) => { this.ende = this.ende || e || new ImapFehler("Verbindung geschlossen", "VERBINDUNG"); this.weiter(); };
    socket.on("error", aus); socket.on("close", () => aus()); socket.on("end", () => aus());
  }
  zerlege() {
    for (;;) {
      if (this.erwartet != null) {
        if (this.puffer.length < this.erwartet) return;
        this.akt.literale.push(this.puffer.slice(0, this.erwartet));
        this.akt.text += `\u0001${this.akt.literale.length - 1}\u0001`;
        this.puffer = this.puffer.slice(this.erwartet); this.erwartet = null;
        continue;
      }
      const i = this.puffer.indexOf("\r\n");
      if (i < 0) return;
      const zeile = this.puffer.slice(0, i).toString("utf8");
      this.puffer = this.puffer.slice(i + 2);
      const m = /\{(\d+)\+?\}$/.exec(zeile);
      if (m) {
        if (Number(m[1]) > MAX_LITERAL) throw new ImapFehler("Literal zu groß", "ZU_GROSS");
        this.akt.text += zeile.slice(0, m.index); this.erwartet = Number(m[1]); continue;
      }
      this.akt.text += zeile;
      const t = /^(\S+) ?([\s\S]*)$/.exec(this.akt.text);
      this.fertig.push({ tag: t[1], text: t[2], literale: this.akt.literale });
      this.akt = { text: "", literale: [] };
    }
  }
  weiter() {
    if (!this.warte) return;
    const w = this.warte;
    if (this.fertig.length) { this.warte = null; clearTimeout(w.t); w.ok(this.fertig.shift()); }
    else if (this.ende) { this.warte = null; clearTimeout(w.t); w.fehler(this.ende); }
  }
  naechste() {
    return new Promise((ok, fehler) => {
      const t = setTimeout(() => { this.warte = null; fehler(new ImapFehler("Zeitlimit", "ZEITLIMIT")); this.socket.destroy(); }, this.zeitlimit);
      this.warte = { ok, fehler, t };
      this.weiter();
    });
  }
}

// Wert aus einer Antwortzeile: "…" | {literal} | atom | NIL -> Text; liefert [wert, rest]
function liesWert(s, literale) {
  s = s.replace(/^\s+/, "");
  if (s[0] === '"') {
    let i = 1, w = "";
    for (; i < s.length && s[i] !== '"'; i++) { if (s[i] === "\\") i++; w += s[i]; }
    return [w, s.slice(i + 1)];
  }
  const l = /^\u0001(\d+)\u0001/.exec(s);
  if (l) return [literale[Number(l[1])].toString("utf8"), s.slice(l[0].length)];
  const a = /^[^\s()]*/.exec(s)[0];
  return [a === "NIL" ? "" : a, s.slice(a.length)];
}

// ---------- Client ----------
class ImapClient {
  constructor(socket, leser) {
    this.socket = socket; this.leser = leser; this.zaehler = 0; this.kette = Promise.resolve();
    this.faehigkeiten = []; this.trenner = null; this.gewaehlt = null;
  }

  // Führt einen Befehl aus. teile: Text oder Liste aus Text und { literal: Buffer }. Gibt { status, text, unmarkiert: [antworten] } zurück.
  befehl(teile) {
    const lauf = this.kette.then(() => this._befehl(Array.isArray(teile) ? teile : [teile]));
    this.kette = lauf.catch(() => {});
    return lauf;
  }
  async _befehl(teile) {
    const tag = "A" + String(++this.zaehler).padStart(4, "0");
    const unmarkiert = [];
    const bisFortsetzung = async () => {
      for (;;) {
        const a = await this.leser.naechste();
        if (a.tag === "+") return;
        if (a.tag === "*") { unmarkiert.push(a); continue; }
        if (a.tag === tag) throw new ImapFehler(`${a.text}`.slice(0, 200), (a.text.split(" ")[0] || "NO"), a.text);
      }
    };
    let aus = tag + " ";
    for (const t of teile) {
      if (typeof t === "string") aus += t;
      else { aus += `{${t.literal.length}}`; this.socket.write(aus + "\r\n"); await bisFortsetzung(); this.socket.write(t.literal); aus = ""; }
    }
    this.socket.write(aus + "\r\n");
    for (;;) {
      const a = await this.leser.naechste();
      if (a.tag === "*") { unmarkiert.push(a); continue; }
      if (a.tag === "+") continue;
      if (a.tag !== tag) continue;
      const status = a.text.split(" ")[0].toUpperCase();
      if (status !== "OK") throw new ImapFehler(`${tag}: ${a.text.slice(0, 200)}`, status, a.text);
      return { status, text: a.text, unmarkiert };
    }
  }

  async faehigkeitenLesen() {
    const r = await this.befehl("CAPABILITY");
    const z = r.unmarkiert.find((u) => /^CAPABILITY /i.test(u.text));
    this.faehigkeiten = z ? z.text.split(/\s+/).slice(1).map((x) => x.toUpperCase()) : [];
    return this.faehigkeiten;
  }
  kann(name) { return this.faehigkeiten.includes(name.toUpperCase()); }

  async anmelden(benutzer, passwort) {
    const arg = (w) => (/^[\x20-\x7e]*$/.test(w) ? [quote(w)] : null);
    const b = arg(benutzer), p = arg(passwort);
    // Nicht-druckbare Zeichen im Passwort -> Literal (synchronisierend)
    const teile = ["LOGIN ", b ? b[0] : { literal: Buffer.from(benutzer, "utf8") }, " ", p ? p[0] : { literal: Buffer.from(passwort, "utf8") }];
    await this.befehl(teile);
    await this.faehigkeitenLesen();
  }

  // -> [ { name, roh, trenner, flags } ]
  async liste(muster = "*", bezug = "") {
    const r = await this.befehl(`LIST ${quote(bezug)} ${quote(ordnerKodieren(muster))}`);
    const aus = [];
    for (const u of r.unmarkiert) {
      const m = /^LIST \(([^)]*)\) /i.exec(u.text);
      if (!m) continue;
      const [tr, rest] = liesWert(u.text.slice(m[0].length), u.literale);
      const [roh] = liesWert(rest, u.literale);
      if (tr) this.trenner = tr;
      aus.push({ name: ordnerDekodieren(roh), roh, trenner: tr, flags: m[1].split(/\s+/).filter(Boolean) });
    }
    return aus;
  }

  // Ordnerpfad mit „/“ als logischem Trenner -> Name mit dem Trennzeichen des Servers
  serverName(pfad, praefix = "") {
    const tr = this.trenner || "/";
    return [praefix, ...String(pfad).split("/")].filter(Boolean).join(tr);
  }

  // Legt Ordner samt Eltern an, falls sie fehlen. Gibt den Servernamen (dekodiert) zurück.
  async ordnerSicherstellen(pfad, { praefix = "" } = {}) {
    if (!this.trenner) await this.liste("", ""); // Trennzeichen erfragen (LIST "" "")
    if (!this.trenner) this.trenner = "/";
    const vorhanden = new Set((await this.liste("*")).map((o) => o.name));
    const teile = String(pfad).split("/").filter(Boolean);
    if (!teile.length || teile.some((t) => t.includes(this.trenner) && t !== "")) throw new ImapFehler("Ungültiger Ordnerpfad", "UNGUELTIG");
    let name = praefix;
    for (const t of teile) {
      name = name ? name + this.trenner + t : t;
      if (!vorhanden.has(name)) { await this.befehl(`CREATE ${ordnerArg(name)}`); vorhanden.add(name); }
    }
    return name;
  }

  async waehle(ordner) {
    const r = await this.befehl(`SELECT ${ordnerArg(ordner)}`);
    const z = (re) => { for (const u of r.unmarkiert) { const m = re.exec(u.text); if (m) return Number(m[1]); } return null; };
    this.gewaehlt = ordner;
    return { existiert: z(/^(\d+) EXISTS/i) || 0, uidValidity: z(/UIDVALIDITY (\d+)/i), uidNext: z(/UIDNEXT (\d+)/i) };
  }

  // kriterium nur aus Großbuchstaben/Ziffern/Leerzeichen/Bindestrich (z. B. "UNSEEN", "ALL SINCE 01-Dec-2026")
  async suche(kriterium) {
    if (!/^[A-Za-z0-9 -]+$/.test(kriterium)) throw new ImapFehler("Ungültiges Suchkriterium", "UNGUELTIG");
    const r = await this.befehl("UID SEARCH " + kriterium);
    const uids = [];
    for (const u of r.unmarkiert) if (/^SEARCH\b/i.test(u.text)) for (const n of u.text.split(/\s+/).slice(1)) if (/^\d+$/.test(n)) uids.push(Number(n));
    return uids;
  }
  sucheUngelesen() { return this.suche("UNSEEN"); }
  sucheSeit(datum) { return this.suche("ALL SINCE " + imapDatum(datum)); }

  _uidMenge(uids) {
    const l = (Array.isArray(uids) ? uids : [uids]);
    if (!l.length || !l.every((n) => Number.isInteger(n) && n > 0)) throw new ImapFehler("Ungültige UID", "UNGUELTIG");
    return l.join(",");
  }

  // Ganze Mail(s). maxBytes begrenzt je Mail (Teilabruf <0.n>). -> [ { uid, flags, groesse, quelle: Buffer } ]
  async hole(uids, { maxBytes } = {}) {
    const teil = maxBytes ? `<0.${Math.floor(maxBytes)}>` : "";
    const r = await this.befehl(`UID FETCH ${this._uidMenge(uids)} (UID FLAGS RFC822.SIZE BODY.PEEK[]${teil})`);
    return this._fetchAuswerten(r, /BODY\[\](?:<\d+>)? \u0001(\d+)\u0001/, "quelle");
  }
  // Nur Kopf + Größe. -> [ { uid, flags, groesse, kopf: Buffer } ]
  async holeKoepfe(uids) {
    const r = await this.befehl(`UID FETCH ${this._uidMenge(uids)} (UID FLAGS RFC822.SIZE BODY.PEEK[HEADER])`);
    return this._fetchAuswerten(r, /BODY\[HEADER\](?:<\d+>)? \u0001(\d+)\u0001/, "kopf");
  }
  _fetchAuswerten(r, re, feld) {
    const aus = [];
    for (const u of r.unmarkiert) {
      if (!/^\d+ FETCH /i.test(u.text)) continue;
      const m = re.exec(u.text);
      const uid = /UID (\d+)/.exec(u.text.replace(re, ""));
      if (!uid) continue;
      const g = /RFC822\.SIZE (\d+)/.exec(u.text);
      const f = /FLAGS \(([^)]*)\)/.exec(u.text);
      aus.push({ uid: Number(uid[1]), flags: f ? f[1].split(/\s+/).filter(Boolean) : [], groesse: g ? Number(g[1]) : null, [feld]: m ? u.literale[Number(m[1])] : Buffer.alloc(0) });
    }
    return aus;
  }

  markiereGelesen(uids) { return this.befehl(`UID STORE ${this._uidMenge(uids)} +FLAGS.SILENT (\\Seen)`); }

  // Verschiebt aus dem gewählten Ordner. Gibt "MOVE" oder "COPY" zurück (welcher Weg genommen wurde).
  async verschiebe(uids, ziel) {
    const menge = this._uidMenge(uids);
    if (this.kann("MOVE")) { await this.befehl(`UID MOVE ${menge} ${ordnerArg(ziel)}`); return "MOVE"; }
    await this.befehl(`UID COPY ${menge} ${ordnerArg(ziel)}`);
    await this.befehl(`UID STORE ${menge} +FLAGS.SILENT (\\Deleted)`);
    await this.befehl(this.kann("UIDPLUS") ? `UID EXPUNGE ${menge}` : "EXPUNGE");
    return "COPY";
  }

  // Legt eine Mail in einem Ordner ab (z. B. „Gesendet“). nachricht: String oder Buffer (CRLF).
  async anhaengen(ordner, nachricht, { flags = ["\\Seen"] } = {}) {
    const buf = Buffer.isBuffer(nachricht) ? nachricht : Buffer.from(String(nachricht), "utf8");
    if (flags.some((f) => !/^\\?[A-Za-z0-9$_-]+$/.test(f))) throw new ImapFehler("Ungültige Markierung", "UNGUELTIG");
    await this.befehl([`APPEND ${ordnerArg(ordner)} (${flags.join(" ")}) `, { literal: buf }]);
  }

  async abmelden() {
    try { await this.befehl("LOGOUT"); } catch { /* Server schließt oft sofort */ }
    this.socket.destroy();
  }
  schliesse() { this.socket.destroy(); }
}

// Verbindet, wartet auf die Begrüßung und meldet an. Wirft ImapFehler (code: NO/BAD/ZEITLIMIT/VERBINDUNG …).
export async function imapVerbinden({ host, port = 993, benutzer, passwort, zeitlimit } = {}, opts = {}) {
  if (!host || !benutzer || !passwort) throw new ImapFehler("host, benutzer und passwort nötig", "UNGUELTIG");
  const zl = zeitlimit || opts.zeitlimit || STANDARD_ZEITLIMIT;
  let socket;
  try { socket = await Promise.race([verbinde(host, port, opts), new Promise((_, n) => setTimeout(() => n(new ImapFehler("Zeitlimit beim Verbinden", "ZEITLIMIT")), zl))]); }
  catch (e) { throw e instanceof ImapFehler ? e : new ImapFehler("Verbindung fehlgeschlagen: " + e.message, e.code || "VERBINDUNG"); }
  const c = new ImapClient(socket, new Leser(socket, zl));
  try {
    const gruss = await c.leser.naechste();
    if (gruss.tag !== "*" || !/^OK/i.test(gruss.text)) throw new ImapFehler("Unerwartete Begrüßung: " + gruss.text.slice(0, 100), "BEGRUESSUNG");
    await c.anmelden(benutzer, passwort);
  } catch (e) { socket.destroy(); throw e; }
  return c;
}
