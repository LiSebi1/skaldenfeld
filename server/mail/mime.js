// Eingehende Mails lesen (RFC 5322 / MIME) – ohne Abhängigkeiten, nur Node-Bordmittel.
// Kann: Kopf entfalten + encoded-words (RFC 2047) dekodieren, Adressen zerlegen, multipart rekursiv, quoted-printable/base64,
//       Zeichensätze utf-8, us-ascii, iso-8859-1/-15, windows-1252 (sonst TextDecoder, sonst latin1), HTML -> einfacher Text,
//       Unzustellbar-Meldungen (art "unzustellbar"), automatische Antworten (art "automatisch"), einfache Spam-Merkmale.
// Kann bewusst NICHT: Anhänge auspacken (nur Name/Typ/Größe), S/MIME/PGP, verschachtelte message/rfc822 auswerten,
//       Kommentare in Adressen vollständig (nur einfache Klammer-Kommentare), echte HTML-Darstellung.
// Alles läuft auf „Binärstrings“ (latin1: 1 Byte = 1 Zeichen), damit nichts verloren geht, bis der Zeichensatz bekannt ist.

export const MAX_BYTES = 5 * 1024 * 1024;     // größere Mails werden nur bis hierhin gelesen (gekuerzt: true)
export const MAX_TEXT = 100000;               // Zeichen im Ergebnis-Text
const MAX_TIEFE = 8;
const MAX_TEILE = 60;

const CP1252 = { 0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…", 0x86: "†", 0x87: "‡", 0x88: "ˆ",
  0x89: "‰", 0x8a: "Š", 0x8b: "‹", 0x8c: "Œ", 0x8e: "Ž", 0x91: "‘", 0x92: "’", 0x93: "“",
  0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—", 0x98: "˜", 0x99: "™", 0x9a: "š", 0x9b: "›",
  0x9c: "œ", 0x9e: "ž", 0x9f: "Ÿ" };
const LATIN9 = { 0xa4: "€", 0xa6: "Š", 0xa8: "š", 0xb4: "Ž", 0xb8: "ž", 0xbc: "Œ", 0xbd: "œ", 0xbe: "Ÿ" };

function ersetzeBytes(buf, tabelle) {
  let s = buf.toString("latin1");
  return s.replace(/[\x80-\xff]/g, (c) => tabelle[c.charCodeAt(0)] || c);
}

// Bytes -> Text nach Zeichensatzname
export function zeichensatzDekodieren(buf, name) {
  const cs = String(name || "utf-8").toLowerCase().replace(/\*.*$/, "").replace(/["'\s]/g, "");
  if (cs === "utf-8" || cs === "utf8" || cs === "us-ascii" || cs === "ascii") return buf.toString("utf8");
  if (cs === "iso-8859-1" || cs === "latin1" || cs === "l1" || cs === "iso8859-1") return buf.toString("latin1");
  if (cs === "windows-1252" || cs === "cp1252" || cs === "x-cp1252") return ersetzeBytes(buf, CP1252);
  if (cs === "iso-8859-15" || cs === "latin9") return ersetzeBytes(buf, LATIN9);
  try { return new TextDecoder(cs).decode(buf); } catch { return buf.toString("latin1"); }
}

export function qpDekodieren(s) {            // s: Binärstring -> Buffer
  const t = s.replace(/=\r?\n/g, "");
  const aus = [];
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === "=" && /^[0-9A-Fa-f]{2}$/.test(t.substr(i + 1, 2))) { aus.push(parseInt(t.substr(i + 1, 2), 16)); i += 2; }
    else aus.push(t.charCodeAt(i) & 0xff);
  }
  return Buffer.from(aus);
}

// ---------- Kopf ----------
// Binärstring -> Text (UTF-8, wenn gültig; sonst latin1)
function kopfBytes(raw) {
  if (!/[\x80-\xff]/.test(raw)) return raw;
  const u = Buffer.from(raw, "latin1").toString("utf8");
  return u.includes("�") ? raw : u;
}

export function dekodiereKopfwert(wert) {
  let s = kopfBytes(String(wert == null ? "" : wert));
  s = s.replace(/(\?=)[ \t\r\n]+(?==\?)/g, "$1");
  return s.replace(/=\?([^?\s]+)\?([BbQq])\?([^?\s]*)\?=/g, (alles, cs, art, daten) => {
    try {
      const bytes = art.toUpperCase() === "B" ? Buffer.from(daten, "base64") : qpDekodieren(daten.replace(/_/g, " "));
      return zeichensatzDekodieren(bytes, cs);
    } catch { return alles; }
  });
}

function parseKopf(text) {                    // -> { name(klein): [rohwerte] }
  const karte = {};
  const zeilen = text.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/);
  for (const z of zeilen) {
    const i = z.indexOf(":");
    if (i < 1) continue;
    const n = z.slice(0, i).trim().toLowerCase();
    if (!/^[!-9;-~]+$/.test(n)) continue;
    (karte[n] = karte[n] || []).push(z.slice(i + 1).trim());
  }
  return karte;
}

function trenneKopfKoerper(s) {
  if (s.startsWith("\r\n")) return ["", s.slice(2)];
  if (s.startsWith("\n")) return ["", s.slice(1)];
  const m = /\r?\n\r?\n/.exec(s);
  if (!m) return [s, ""];
  return [s.slice(0, m.index), s.slice(m.index + m[0].length)];
}

function parseParams(rest) {                  // ; a=b; c="d e"
  const p = {};
  const re = /;\s*([^=;\s]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^;\s]*))/g;
  let m;
  while ((m = re.exec(";" + rest.replace(/^[^;]*/, "")))) p[m[1].toLowerCase()] = m[2] != null ? m[2].replace(/\\(.)/g, "$1") : m[3];
  return p;
}

function contentType(roh) {
  const typ = String(roh || "text/plain").split(";")[0].trim().toLowerCase() || "text/plain";
  return { typ, params: parseParams(String(roh || "")) };
}

// Adressliste -> [ { name, adresse } ]
export function parseAdressen(roh) {
  const s = kopfBytes(String(roh || ""));
  const stuecke = [];
  let akt = "", tiefeSpitz = 0, inAnf = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inAnf) { akt += c; if (c === "\\" && i + 1 < s.length) akt += s[++i]; else if (c === '"') inAnf = false; continue; }
    if (c === '"') { inAnf = true; akt += c; continue; }
    if (c === "<") tiefeSpitz++;
    if (c === ">") tiefeSpitz = Math.max(0, tiefeSpitz - 1);
    if ((c === "," || c === ";") && !tiefeSpitz) { stuecke.push(akt); akt = ""; continue; }
    akt += c;
  }
  stuecke.push(akt);
  const aus = [];
  for (let st of stuecke) {
    st = st.trim();
    if (!st) continue;
    let name = "", adresse = "";
    const m = /^(.*?)<\s*([^<>]*)\s*>\s*$/.exec(st);
    if (m) { name = m[1].trim(); adresse = m[2].trim(); }
    else {
      const k = /^(.*?)\(([^)]*)\)\s*$/.exec(st);              // addr (Name)
      if (k) { adresse = k[1].trim(); name = k[2].trim(); } else adresse = st;
    }
    if (name.startsWith('"') && name.endsWith('"') && name.length >= 2) name = name.slice(1, -1).replace(/\\(.)/g, "$1");
    name = dekodiereKopfwert(name).trim();
    aus.push({ name, adresse: adresse.toLowerCase() });
  }
  return aus;
}

// ---------- Teile ----------
function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function teileMultipart(body, grenze) {
  const re = new RegExp("(?:^|\\r?\\n)--" + esc(grenze) + "(--)?[ \\t]*(?:\\r?\\n|$)", "g");
  const teile = [];
  let letzter = -1, m;
  while ((m = re.exec(body))) {
    if (letzter >= 0) teile.push(body.slice(letzter, m.index));
    if (m[1]) { letzter = -1; break; }
    letzter = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (letzter >= 0) teile.push(body.slice(letzter));
  return teile;
}

function koerperBytes(body, cte) {
  const k = String(cte || "7bit").trim().toLowerCase();
  if (k === "base64") return Buffer.from(body.replace(/[^A-Za-z0-9+/=]/g, ""), "base64");
  if (k === "quoted-printable") return qpDekodieren(body);
  return Buffer.from(body, "latin1");
}

const ENTITAETEN = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä",
  Ouml: "Ö", Uuml: "Ü", szlig: "ß", euro: "€", hellip: "…", ndash: "–", mdash: "—", copy: "©" };

export function htmlZuText(html) {
  let s = String(html || "");
  s = s.replace(/<(script|style|head)[\s\S]*?<\/\1\s*>/gi, "");
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|tr|h[1-6]|table|ul|ol|blockquote)\s*>/gi, "\n").replace(/<(li)[^>]*>/gi, "- ");
  s = s.replace(/<[^>]*>/g, "");
  s = s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (a, e) => {
    if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return String.fromCodePoint(n); } catch { return a; } }
    return Object.prototype.hasOwnProperty.call(ENTITAETEN, e) ? ENTITAETEN[e] : a;
  });
  return s.replace(/[ \t ]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function sammle(roh, ziel, tiefe) {
  if (ziel.zaehler++ > MAX_TEILE) return;
  const [kopfText, body] = trenneKopfKoerper(roh);
  const kopf = parseKopf(kopfText);
  const ct = contentType((kopf["content-type"] || [])[0]);
  const dispo = String((kopf["content-disposition"] || [""])[0]);
  const dispoP = parseParams(dispo);
  const dateiname = dekodiereKopfwert(dispoP.filename || ct.params.name || "");
  if (ct.typ.startsWith("multipart/") && ct.params.boundary && tiefe < MAX_TIEFE) {
    if (ct.typ === "multipart/report") ziel.berichtArt = String(ct.params["report-type"] || "").toLowerCase() || "?";
    for (const t of teileMultipart(body, ct.params.boundary)) sammle(t, ziel, tiefe + 1);
    return;
  }
  const bytes = koerperBytes(body, (kopf["content-transfer-encoding"] || [])[0]);
  if (ct.typ === "message/delivery-status") {
    ziel.status = (ziel.status || "") + bytes.toString("latin1") + "\n";
    return;
  }
  const istAnhang = /^\s*attachment/i.test(dispo) || (!!dateiname && !ct.typ.startsWith("text/html")) || /^message\/|^application\/|^image\/|^audio\/|^video\//.test(ct.typ);
  if (istAnhang) { ziel.anhaenge.push({ name: dateiname, typ: ct.typ, groesse: bytes.length }); return; }
  if (ct.typ === "text/plain" || ct.typ === "text/html" || ct.typ.startsWith("multipart/")) {   // multipart ohne Grenze: als Text behandeln
    const text = zeichensatzDekodieren(bytes, ct.params.charset);
    (ct.typ === "text/html" ? ziel.html : ziel.plain).push(text);
    return;
  }
  ziel.anhaenge.push({ name: dateiname, typ: ct.typ, groesse: bytes.length });
}

function statusFelder(status) {
  const f = {};
  const r = /^(Final-Recipient|Original-Recipient|Status|Action|Diagnostic-Code):\s*(.*)$/gim;
  let m;
  while ((m = r.exec(status))) { const k = m[1].toLowerCase(); if (!(k in f)) f[k] = m[2].trim(); }
  return f;
}

const LOKALTEIL_BOUNCE = /^(mailer-daemon|postmaster|mail-daemon)$/;

// Hauptfunktion: Buffer oder String (RFC-822-Quelltext) -> Objekt
export function liesNachricht(quelle, { maxBytes = MAX_BYTES, maxText = MAX_TEXT } = {}) {
  let buf = Buffer.isBuffer(quelle) ? quelle : Buffer.from(String(quelle), "utf8");
  let gekuerzt = false;
  if (buf.length > maxBytes) { buf = buf.slice(0, maxBytes); gekuerzt = true; }
  const roh = buf.toString("latin1");
  const [kopfText, body] = trenneKopfKoerper(roh);
  const kopf = parseKopf(kopfText);
  const erst = (n) => (kopf[n] && kopf[n][0] != null ? dekodiereKopfwert(kopf[n][0]) : "");

  const ziel = { plain: [], html: [], anhaenge: [], zaehler: 0, status: "", berichtArt: "" };
  sammle(roh, ziel, 0);

  let text = ziel.plain.length ? ziel.plain.join("\n\n") : ziel.html.length ? htmlZuText(ziel.html.join("\n")) : "";
  text = text.replace(/\r\n?/g, "\n").replace(/\u0000/g, "").trim();
  if (text.length > maxText) { text = text.slice(0, maxText); gekuerzt = true; }

  const von = parseAdressen(kopf["from"] && kopf["from"][0])[0] || { name: "", adresse: "" };
  const an = parseAdressen((kopf["to"] || []).join(", "));
  const cc = parseAdressen((kopf["cc"] || []).join(", "));
  const datumRoh = erst("date");
  const d = datumRoh ? new Date(datumRoh) : null;
  const autoSubmitted = erst("auto-submitted").toLowerCase();
  const returnPath = erst("return-path");
  const lokal = von.adresse.split("@")[0];
  const berichtZustellung = ziel.berichtArt === "delivery-status" || (ziel.berichtArt && ziel.status);
  const bounce = !!berichtZustellung
    || (LOKALTEIL_BOUNCE.test(lokal) && (!!ziel.status || (autoSubmitted && autoSubmitted !== "no") || /^<\s*>$/.test(returnPath)));
  let art = "normal";
  if (bounce) art = "unzustellbar";
  else if (autoSubmitted && autoSubmitted !== "no") art = "automatisch";

  const spamFlag = erst("x-spam-flag").toLowerCase();
  const spamStatus = erst("x-spam-status").toLowerCase();
  const spam = /^yes\b/.test(spamFlag) || /^yes\b/.test(spamStatus);

  const ergebnis = {
    von, an, cc,
    betreff: erst("subject"),
    datum: d && !isNaN(d) ? d.toISOString() : null,
    datumRoh,
    messageId: erst("message-id"),
    inReplyTo: erst("in-reply-to"),
    references: erst("references"),
    autoSubmitted, returnPath,
    text,
    hatHtml: ziel.html.length > 0,
    anhaenge: ziel.anhaenge,
    art, spam, gekuerzt,
  };
  if (bounce) {
    const f = statusFelder(ziel.status);
    ergebnis.unzustellbar = {
      empfaenger: String(f["final-recipient"] || f["original-recipient"] || "").replace(/^[a-z0-9-]+;\s*/i, "").toLowerCase(),
      status: f.status || "", aktion: f.action || "", diagnose: f["diagnostic-code"] || "",
    };
  }
  return ergebnis;
}
