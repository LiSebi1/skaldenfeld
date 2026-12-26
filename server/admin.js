// Admin-Bereich (admin.skaldenfeld.com) und Melder (/api/meldung) – ohne Abhängigkeiten (nur Node-Bordmittel).
// Schnittstelle: server/ADMIN-API.md. Oberfläche: admin/ (statisch).
//
// Zugang zum Admin-Bereich (/admin/…):
//   - Auf dem Server setzt Caddy nur für admin.skaldenfeld.com den Kopf „X-Skaldenfeld-Admin: <geheim>“
//     (geheim = SKALDENFELD_ADMIN_SCHLUESSEL aus /etc/skaldenfeld/admin.env). Alle anderen Wege (spiel.…, IP) → 404.
//   - Ohne gesetzten Schlüssel (PC) nur direkt von diesem Rechner: http://localhost:8137/admin/ (nicht über Tailscale).
// Anmeldung: Passwort + 6-stelliger Code (TOTP, RFC 6238, Google Authenticator). Admin-Konten nur auf dem Server
// anlegen (server/admin-anlegen.js) – keine Registrierung über das Netz.
//
// Ablage (im Datenordner, nicht im Web, nicht in Git):
//   admins.json          { name: { salz, hash, totp, totpNeu, letzterSchritt, erstellt } }
//   admin-sitzungen.json { sha256(token): { name, bis } }      12 h, keine Verlängerung
//   meldungen.json       [ { id, zeit, zuletzt, anzahl, art, status, statusZeit, text, stapel, name, version, seite, mission, geraet,
//                          kommentare: [ { zeit, von, text } ] } ]   Kommentare aus dem Admin oder per server/meldung-werkzeug.js
//   social-status-schluessel.json  { hash, an, erstellt }   Schlüssel für den Social-Status von Muse: NUR SHA-256, Rechte 0600 (server/social-status.js)
//   social-status.json   Tagesstand Instagram von Muse; Namen/Texte 90 Tage, Followerzahl 2 Jahre (server/social-status.js)
//   extern.json          { schluessel, an, erstellt }   Schlüssel für „Melden von außen“ (Muse/Discord), siehe server/extern.js
//   social-stand.json    { "<paket-id>": { tiktok: { zeit, von }, instagram: { zeit, von }, youtube: …, discord: … } }   Gepostet-Stand der Social-Pakete (server/social.js)
//   social-muse.json     { hash, an, erstellt }   Zugang für Muse zur Social-Seite: nur die SHA-256-Prüfsumme, nie der Schlüssel selbst
//   nutzung.json         { name: { geraete: { art: n }, tage: { JJJJ-MM-TT: n }, zuletzt, letzteArt, zuletztJe: { art: ms },
//                          sitz: [ { b: Beginn, e: letztes Lebenszeichen, a: Geräteart, s: [[von, bis], …] } ] } }
//                        sitz = Spielsitzungen (90 Tage): s = Abschnitte echter Aktivität (Lücke > 3 min = nicht gespielt), Sitzung endet nach 30 min Pause
//   mail.json            { benutzer, imapHost, imapPort, smtpHost, smtpPort, von, schalter: { … }, geaendert, geaendertVon }   Postfach-Einstellungen
//   mail-passwort.json   { passwort, geaendert }   Postfach-Passwort GETRENNT, Dateirechte 0600; wird nie über die Schnittstelle ausgegeben
//   discord.json         { an, uhrzeit, kanal, letzteVersion, letzterTag, letzterPost: { zeit, versionen[] }, letzterFehler: { zeit, text }, versuche: { tag, n }, verlauf: [ … ] }
//                        verlauf = Discord-Verlauf (neueste zuerst, höchstens 60 Einträge), Aufbau siehe server/discord.js
//   aufgaben.json        { laeufe: [ { zeit, aufgabe, ok, text } ] }   Verlauf für den Dashboard-Kasten „Aufgaben“ (höchstens 200, älteste fallen weg)
//   admin-links.json     { version, passwortManager, gruppen: [ … ], eintraege: [ { id, gruppe, name, url, symbol, benutzer, notiz } ], geaendert, geaendertVon }
//                        „🔗 Links“ im Admin: nur Adressen, Namen, Benutzernamen und Notizen – NIE Passwörter (die gehören in den Passwort-Manager)
//   discord-webhook.json { url, geaendert }   Discord-Webhook GETRENNT, Dateirechte 0600; wird nie über die Schnittstelle ausgegeben (server/discord.js)

import { createHmac, createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, statSync, readdirSync, mkdirSync, rmSync, chmodSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { imapVerbinden } from "./mail/imap.js";
import { pruefeAnmeldung, zerlegeAdresse } from "./mail/smtp.js";
import { statusAnsicht, statusSchluesselErzeugen, statusSchluesselAus } from "./social-status.js";
import { externStatus, externErzeugen, externAusschalten } from "./extern.js";
import { webhookPruefen, uhrzeitPruefen, wienZeit, wienZuMs, karteLesen, KARTE_MUSTER, discordVorschau, discordPosten, wochenpostAnsicht, wochenpostPosten, senden as discordSenden } from "./discord.js";
import { ranglisteAdminAnsicht, entscheidungSetzen } from "./rangliste.js";
import { nameNormal, NAME_MUSTER, PASSWORT_MIN, kontoAnlegen, alleAbmelden, kontoSperren, geschenkSetzen, testKontoSetzen, alphaSetzen,
  sitzungPruefen, cookieWert, sende, koerper, bremse, kontoLandWert, KEIN_LAND } from "./konto.js";

const SCRYPT = { N: 16384, r: 8, p: 1 };
const ADMIN_STUNDEN = 12;
const ADMIN_COOKIE = "skaldenfeld_admin";
const sha256 = (s) => createHash("sha256").update(s).digest("hex");
export const REG_WARN_SCHWELLE = 10;     // Registrierungen in 1 Stunde, ab denen das Dashboard warnt (einstellbar: opts.regWarnSchwelle / SKALDENFELD_REG_WARNUNG)
export const SPIELZEIT_AUFBEWAHREN_TAGE = 90;
export const SITZUNG_LUECKE = 3 * 60e3;  // Lebenszeichen kommen jede Minute; länger still = in dieser Zeit nicht gespielt (nur aktive Zeit zählt)
export const GERAETE_ARTEN = ["iPhone", "iPad", "Android-Handy", "Android-Tablet", "Windows", "Mac", "Linux", "Sonstiges"];
export const MELDUNG_STATUS = ["neu", "in_arbeit", "erledigt", "verworfen"];
const MAX_MELDUNGEN = 3000;
const SITZUNGS_PAUSE = 30 * 60e3;
const ANHANG_ID = /^[0-9a-f]{12}$/;
const SPUR_ARTEN = ["aktion", "ereignis", "lage", "fehler"];
const MAX_ANHAENGE = 300;              // nur die neuesten 300 Meldungen behalten ihren Anhang (Platte schonen)
const MAX_ABBILD = 1.6e6;              // Zeichen (Base64 von ~1,2 MB gzip bzw. 1,6 MB Text)   // nach 30 min ohne Lebenszeichen zählt das nächste Öffnen als neue Spielsitzung

// ---------- Ablage ----------
const MAIL_STANDARD = { benutzer: "kontakt@skaldenfeld.com", imapHost: "mx9849.netcup.net", imapPort: 993, smtpHost: "mx9849.netcup.net", smtpPort: 465,
  von: "Skaldenfeld <kontakt@skaldenfeld.com>", geaendert: null, geaendertVon: null };
const MAIL_SCHALTER = { eingangsbestaetigung: false, passwortVergessen: false, spamAussortieren: false };   // alles aus, bis es ausdrücklich eingeschaltet wird
const DISCORD_STANDARD = { an: false, uhrzeit: "18:00", kanal: "#neuigkeiten", letzteVersion: null, letzterTag: null, letzterPost: null, letzterFehler: null, versuche: null, verlauf: [] };
export function adminAblage(verzeichnis) {
  mkdirSync(verzeichnis, { recursive: true });
  const pfad = (n) => join(verzeichnis, n);
  const lies = (n, std) => { try { return JSON.parse(readFileSync(pfad(n), "utf8")); } catch { return std; } };
  const schreib = (n, obj) => { const tmp = pfad(n) + ".tmp"; writeFileSync(tmp, JSON.stringify(obj)); renameSync(tmp, pfad(n)); };
  return {
    admins: () => lies("admins.json", {}), adminsSchreiben: (a) => schreib("admins.json", a),
    sitzungen: () => lies("admin-sitzungen.json", {}), sitzungenSchreiben: (s) => schreib("admin-sitzungen.json", s),
    meldungen: () => lies("meldungen.json", []), meldungenSchreiben: (m) => schreib("meldungen.json", m),
    socialStand: () => { const s = lies("social-stand.json", {}); return s && typeof s === "object" && !Array.isArray(s) ? s : {}; }, socialStandSchreiben: (s) => schreib("social-stand.json", s),   // Gepostet-Stand der Social-Pakete (server/social.js)
    socialMuse: () => { const m = lies("social-muse.json", {}); return m && typeof m === "object" && !Array.isArray(m) ? m : {}; }, socialMuseSchreiben: (m) => schreib("social-muse.json", m),   // Zugang für Muse: nur die SHA-256-Prüfsumme des Schlüssels
    // Social-Status von Muse (server/social-status.js): Schlüssel nur als SHA-256 (0600), Tageswerte getrennt
    statusSchluessel: () => { const m = lies("social-status-schluessel.json", {}); return m && typeof m === "object" && !Array.isArray(m) ? m : {}; },
    statusSchluesselSchreiben: (m) => {
      const tmp = pfad("social-status-schluessel.json") + ".tmp";
      writeFileSync(tmp, JSON.stringify(m), { mode: 0o600 }); renameSync(tmp, pfad("social-status-schluessel.json"));
      try { chmodSync(pfad("social-status-schluessel.json"), 0o600); } catch { /* Windows: wirkungslos */ }
    },
    socialStatus: () => { const s = lies("social-status.json", {}); return s && typeof s === "object" && !Array.isArray(s) ? s : {}; }, socialStatusSchreiben: (s) => schreib("social-status.json", s),
    // Lokale KI (server/ki-status.js): Schlüssel nur als SHA-256, dazu die Liste fertiger Aufträge
    kiSchluessel: () => { const m = lies("ki-status-schluessel.json", {}); return m && typeof m === "object" && !Array.isArray(m) ? m : {}; },
    kiListe: () => { const m = lies("ki-status.json", {}); return Array.isArray(m?.liste) ? m.liste : []; }, kiListeSchreiben: (l) => schreib("ki-status.json", { liste: l }),
    extern: () => lies("extern.json", {}), externSchreiben: (e) => schreib("extern.json", e),   // Schlüssel „Melden von außen“ (server/extern.js)
    nutzung: () => lies("nutzung.json", {}), nutzungSchreiben: (n) => schreib("nutzung.json", n),
    // Postfach: Einstellungen (ohne Passwort) und Passwort getrennt; das Passwort liest nur der Server selbst (mailPasswortLesen)
    mail: () => { const m = lies("mail.json", {}); return { ...MAIL_STANDARD, ...m, schalter: { ...MAIL_SCHALTER, ...(m && typeof m.schalter === "object" ? m.schalter : {}) } }; },
    mailSchreiben: (m) => schreib("mail.json", m),
    mailPasswortGesetzt: () => { const p = lies("mail-passwort.json", null)?.passwort; return typeof p === "string" && p.length > 0; },
    mailPasswortLesen: () => { const p = lies("mail-passwort.json", null)?.passwort; return typeof p === "string" && p.length > 0 ? p : null; },
    mailPasswortSetzen: (pw) => {
      if (!pw) { rmSync(pfad("mail-passwort.json"), { force: true }); return; }
      const tmp = pfad("mail-passwort.json") + ".tmp";
      writeFileSync(tmp, JSON.stringify({ passwort: String(pw), geaendert: new Date().toISOString() }), { mode: 0o600 });
      renameSync(tmp, pfad("mail-passwort.json"));
      try { chmodSync(pfad("mail-passwort.json"), 0o600); } catch { /* Windows: wirkungslos */ }
    },
    // Discord-Zusammenfassung: Einstellungen/Stand und Webhook getrennt; die Adresse liest nur der Server selbst (discordWebhookLesen)
    discord: () => { const d = lies("discord.json", {}); return { ...DISCORD_STANDARD, ...(d && typeof d === "object" && !Array.isArray(d) ? d : {}) }; },
    discordSchreiben: (d) => schreib("discord.json", d),
    aufgaben: () => { const a = lies("aufgaben.json", {}); return { laeufe: Array.isArray(a && a.laeufe) ? a.laeufe.filter((x) => x && typeof x === "object") : [] }; },
    aufgabenSchreiben: (a) => schreib("aufgaben.json", a),
    links: () => lies("admin-links.json", null), linksSchreiben: (l) => schreib("admin-links.json", l),   // Link-Sammlung („🔗 Links“); null = noch nichts gespeichert → Startbelegung
    discordWebhookGesetzt: () => { const u = lies("discord-webhook.json", null)?.url; return webhookPruefen(u); },
    discordWebhookLesen: () => { const u = lies("discord-webhook.json", null)?.url; return webhookPruefen(u) ? u : null; },
    discordWebhookSetzen: (url) => {
      if (!url) { rmSync(pfad("discord-webhook.json"), { force: true }); return; }
      const tmp = pfad("discord-webhook.json") + ".tmp";
      writeFileSync(tmp, JSON.stringify({ url: String(url), geaendert: new Date().toISOString() }), { mode: 0o600 });
      renameSync(tmp, pfad("discord-webhook.json"));
      try { chmodSync(pfad("discord-webhook.json"), 0o600); } catch { /* Windows: wirkungslos */ }
    },
    // Anhänge der Meldungen („Was ist davor passiert?“): je Meldung eine Datei, getrennt von der Liste
    anhang: (id) => (ANHANG_ID.test(id) ? lies(join("meldungen-anhang", id + ".json"), null) : null),
    anhangSchreiben: (id, obj) => { mkdirSync(pfad("meldungen-anhang"), { recursive: true }); schreib(join("meldungen-anhang", id + ".json"), obj); },
    anhangLoeschen: (id) => { if (ANHANG_ID.test(id)) rmSync(pfad(join("meldungen-anhang", id + ".json")), { force: true }); },
  };
}

// ---------- TOTP (RFC 6238: HMAC-SHA1, 30 s, 6 Ziffern) ----------
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(buf) {
  let bits = 0, wert = 0, aus = "";
  for (const b of buf) { wert = (wert << 8) | b; bits += 8; while (bits >= 5) { aus += B32[(wert >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) aus += B32[(wert << (5 - bits)) & 31];
  return aus;
}
export function base32Bytes(text) {
  const s = String(text).toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0, wert = 0; const aus = [];
  for (const z of s) { const i = B32.indexOf(z); if (i < 0) throw new Error("kein Base32"); wert = (wert << 5) | i; bits += 5; if (bits >= 8) { aus.push((wert >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(aus);
}
export function totpCode(geheimnisBytes, schritt, stellen = 6) {
  const zaehler = Buffer.alloc(8);
  zaehler.writeUInt32BE(Math.floor(schritt / 2 ** 32), 0); zaehler.writeUInt32BE(schritt >>> 0, 4);
  const h = createHmac("sha1", geheimnisBytes).update(zaehler).digest();
  const o = h[h.length - 1] & 15;
  const zahl = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(zahl % 10 ** stellen).padStart(stellen, "0");
}
// Liefert den passenden Zeitschritt (±1 Schritt Toleranz für ungenaue Uhren) oder null. Ein Schritt ≤ letzterSchritt
// gilt nicht (derselbe Code kann nicht zweimal benutzt werden).
export function totpPruefen(geheimnisBase32, code, jetzt = Date.now(), letzterSchritt = -1) {
  code = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return null;
  const g = base32Bytes(geheimnisBase32), t = Math.floor(jetzt / 30000);
  for (const s of [t - 1, t, t + 1]) {
    if (s <= letzterSchritt) continue;
    if (timingSafeEqual(Buffer.from(totpCode(g, s)), Buffer.from(code))) return s;
  }
  return null;
}
export const otpauthUrl = (name, geheimnis) =>
  "otpauth://totp/" + encodeURIComponent("Skaldenfeld Admin:" + name) + "?secret=" + geheimnis + "&issuer=" + encodeURIComponent("Skaldenfeld Admin") + "&algorithm=SHA1&digits=6&period=30";

// ---------- Admin-Konten ----------
export function adminAnlegen(A, name, passwort, { zweiFaktorNeu = false } = {}) {
  name = nameNormal(name);
  if (!NAME_MUSTER.test(name)) return { ok: false, grund: "Name: 2–32 Zeichen, nur a–z, 0–9, _ . -" };
  if (String(passwort || "").length < 12) return { ok: false, grund: "Admin-Passwort: mindestens 12 Zeichen" };
  const a = A.admins(), alt = a[name];
  const salz = randomBytes(16).toString("hex");
  const hash = scryptSync(String(passwort), salz, 64, SCRYPT).toString("hex");
  a[name] = { salz, hash, erstellt: alt?.erstellt || new Date().toISOString(),
    totp: zweiFaktorNeu ? null : alt?.totp || null, totpNeu: null, letzterSchritt: zweiFaktorNeu ? -1 : alt?.letzterSchritt ?? -1 };
  A.adminsSchreiben(a);
  const s = A.sitzungen();   // Passwort neu → alle Admin-Sitzungen dieses Admins beenden
  for (const [t, v] of Object.entries(s)) if (v.name === name) delete s[t];
  A.sitzungenSchreiben(s);
  return { ok: true, neu: !alt, name };
}
function adminPasswortOk(A, name, passwort) {
  const k = A.admins()[nameNormal(name)];
  const salz = k?.salz || "0".repeat(32), soll = Buffer.from(k?.hash || "0".repeat(128), "hex");
  const ist = scryptSync(String(passwort || ""), salz, 64, SCRYPT);
  return !!k && soll.length === ist.length && timingSafeEqual(soll, ist);
}
function adminSitzungStarten(A, name, jetzt = Date.now()) {
  const token = randomBytes(32).toString("base64url"), s = A.sitzungen();
  for (const [t, v] of Object.entries(s)) if (v.bis < jetzt) delete s[t];
  s[sha256(token)] = { name, bis: jetzt + ADMIN_STUNDEN * 3600e3 };
  A.sitzungenSchreiben(s);
  return token;
}
function adminSitzung(A, token, jetzt = Date.now()) {
  if (!token) return null;
  const e = A.sitzungen()[sha256(token)];
  if (!e || e.bis < jetzt || !A.admins()[e.name]?.totp) return null;
  return e.name;
}
export function adminCookie(token, { sicher = false, loeschen = false } = {}) {
  return ADMIN_COOKIE + "=" + (loeschen ? "" : token) + "; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=" + (loeschen ? 0 : ADMIN_STUNDEN * 3600) + (sicher ? "; Secure" : "");
}

// ---------- Zugang ----------
const LOKAL = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
export function adminZugang(req, schluessel) {
  if (schluessel) {
    const h = Buffer.from(String(req.headers["x-skaldenfeld-admin"] || "")), s = Buffer.from(schluessel);
    return h.length === s.length && timingSafeEqual(h, s);
  }
  // Ohne Schlüssel (PC): nur direkt von diesem Rechner, nicht über einen Weiterleiter (Tailscale Serve/Funnel o. ä.)
  const host = String(req.headers.host || "").replace(/:\d+$/, "");
  const weitergeleitet = Object.keys(req.headers).some((k) => k.startsWith("x-forwarded") || k.startsWith("tailscale-") || k === "forwarded" || k === "via");
  return LOKAL.has(req.socket?.remoteAddress) && (host === "localhost" || host === "127.0.0.1" || host === "[::1]") && !weitergeleitet;
}

// ---------- Nutzung (Spielsitzungen je Gerätetyp, aktive Tage) ----------
const tagWien = (ms) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Vienna" }).format(new Date(ms));
export function nutzungMerken(A, name, art, jetzt = Date.now(), { neueSitzung = true } = {}) {
  const n = A.nutzung(), e = n[name] || (n[name] = { geraete: {}, tage: {}, zuletzt: 0, zuletztJe: {} });
  e.zuletztJe = e.zuletztJe || {};
  if (art !== undefined) {
    const a = GERAETE_ARTEN.includes(art) ? art : "Sonstiges";
    if (neueSitzung && jetzt - (e.zuletztJe[a] || 0) > SITZUNGS_PAUSE) e.geraete[a] = (e.geraete[a] || 0) + 1;
    e.zuletztJe[a] = jetzt; e.letzteArt = a;
  } else if (e.letzteArt) e.zuletztJe[e.letzteArt] = jetzt;   // Lebenszeichen beim Speichern: Sitzung läuft weiter
  e.zuletzt = jetzt;
  if (e.letzteArt) sitzungMerken(e, e.letzteArt, jetzt);
  const tag = tagWien(jetzt);
  e.tage[tag] = (e.tage[tag] || 0) + 1;
  const grenze = tagWien(jetzt - 400 * 864e5);
  for (const t of Object.keys(e.tage)) if (t < grenze) delete e.tage[t];
  A.nutzungSchreiben(n);
}

// ---------- Spielzeiten (Sitzungen mit Beginn und Ende) ----------
// Eine Sitzung läuft, solange höchstens 30 min zwischen zwei Lebenszeichen liegen (und die Geräteart gleich bleibt). Innerhalb der Sitzung
// zählt nur „aktive“ Zeit: Abschnitte, in denen höchstens 3 min zwischen zwei Lebenszeichen liegen.
function sitzungMerken(e, a, jetzt) {
  const l = e.sitz || (e.sitz = []), l1 = l[l.length - 1];
  if (l1 && jetzt < l1.e) return;   // aus der Reihe (Uhr/Reihenfolge): nicht zurückschreiben
  if (l1 && l1.a === a && jetzt - l1.e <= SITZUNGS_PAUSE) {
    if (jetzt - l1.e <= SITZUNG_LUECKE) l1.s[l1.s.length - 1][1] = jetzt; else l1.s.push([jetzt, jetzt]);
    l1.e = jetzt;
  } else l.push({ b: jetzt, e: jetzt, a, s: [[jetzt, jetzt]] });
  const grenze = jetzt - SPIELZEIT_AUFBEWAHREN_TAGE * 864e5;
  if (l[0] && l[0].e < grenze) e.sitz = l.filter((x) => x.e >= grenze);
}
// Älteres als 90 Tage löschen (alle Spieler). Beim Start und täglich; `jetzt` für Tests einspeisbar.
export function sitzungenAufraeumen(A, jetzt = Date.now()) {
  const n = A.nutzung(), grenze = jetzt - SPIELZEIT_AUFBEWAHREN_TAGE * 864e5; let geloescht = 0, geaendert = false;
  for (const e of Object.values(n)) {
    if (!Array.isArray(e.sitz)) continue;
    const neu = e.sitz.filter((x) => x.e >= grenze);
    if (neu.length !== e.sitz.length) { geloescht += e.sitz.length - neu.length; e.sitz = neu; geaendert = true; }
  }
  if (geaendert) A.nutzungSchreiben(n);
  return { geloescht };
}
export function sitzungenAufraeumenPlanen(A, { jetzt = () => Date.now(), intervallMs = 864e5 } = {}) {
  const lauf = () => { try { return sitzungenAufraeumen(A, jetzt()); } catch (e) { console.error("Spielzeiten aufräumen:", e.message); return null; } };
  lauf();
  const t = setInterval(lauf, intervallMs); t.unref?.();
  return t;
}
const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const WT_NR = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
const wienTeile = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Vienna", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
// Wochentag (0 = Montag), Stunde und Minute in Wien für einen Zeitpunkt (Sommerzeit inklusive)
export function wienUhr(ms) {
  const t = {}; for (const p of wienTeile.formatToParts(new Date(ms))) t[p.type] = p.value;
  return { wt: WT_NR[t.weekday], std: Number(t.hour) % 24, min: Number(t.minute) };
}
const hhmm = (ms) => { const u = wienUhr(ms); return String(u.std).padStart(2, "0") + ":" + String(u.min).padStart(2, "0"); };
// Minuten je Wochentag × Stunde (Wien) für Abschnitte zwischen von und bis; dazu Minuten je Tag
export function minutenJeStunde(abschnitte, von, bis) {
  const gitter = WOCHENTAGE.map(() => new Array(24).fill(0)), tage = {}, H = 3600e3;
  for (const [b0, e0] of abschnitte) {
    const b = Math.max(b0, von), e = Math.min(e0, bis);
    for (let h = Math.floor(b / H) * H; h < e; h += H) {   // volle Stunden in Wien beginnen immer auf einer vollen UTC-Stunde
      const ms = (Math.min(e, h + H) - Math.max(b, h)) / 60e3; if (ms <= 0) continue;
      const u = wienUhr(h); gitter[u.wt][u.std] += ms;
      const tag = tagWien(h); tage[tag] = (tage[tag] || 0) + ms;
    }
  }
  return { gitter, tage };
}
const TAGESZEIT = (std) => (std >= 5 && std < 11 ? "morgens" : std >= 11 && std < 14 ? "mittags" : std >= 14 && std < 18 ? "nachmittags" : std >= 18 && std < 23 ? "abends" : "nachts");
export function spielzeiten(A, name, jetzt = Date.now(), tageZurueck = 30) {
  const e = A.nutzung()[name] || {}, sitz = Array.isArray(e.sitz) ? e.sitz : [];
  const von = jetzt - tageZurueck * 864e5, bis = jetzt;
  const innen = sitz.filter((x) => x.e >= von && x.b <= bis);
  const { gitter, tage } = minutenJeStunde(innen.flatMap((x) => x.s), von, bis);
  const summeMin = Object.values(tage).reduce((a, x) => a + x, 0);
  const stunden = new Array(24).fill(0); for (const z of gitter) z.forEach((m, i) => { stunden[i] += m; });
  let tageszeit = null;
  if (summeMin > 0) {   // das 3-Stunden-Fenster (rund um die Uhr) mit den meisten Minuten
    // Gleichstand: das Fenster, dessen mittlere Stunde mehr Minuten hat; sonst das spätere (Abendspieler: „19–22“ statt „18–21“)
    let best = 0, bestMitte = -1, bestS = 0;
    for (let s = 0; s < 24; s++) {
      const mitte = stunden[(s + 1) % 24], m = stunden[s] + mitte + stunden[(s + 2) % 24];
      if (m > best || (m === best && mitte >= bestMitte)) { best = m; bestMitte = mitte; bestS = s; }
    }
    tageszeit = { text: "meist " + TAGESZEIT((bestS + 1) % 24) + " " + bestS + "–" + ((bestS + 3) % 24) + " Uhr", von: bestS, bis: (bestS + 3) % 24 };
  }
  const t14 = []; for (let i = 13; i >= 0; i--) { const tag = tagWien(jetzt - i * 864e5); t14.push({ tag, min: Math.round((tage[tag] || 0) * 10) / 10 }); }
  const letzte = [...sitz].reverse().slice(0, 10).map((x) => ({ tag: tagWien(x.b), wt: WOCHENTAGE[wienUhr(x.b).wt], von: hhmm(x.b), bis: hhmm(x.e),
    min: Math.round(x.s.reduce((a, [b, c]) => a + (c - b), 0) / 60e3), art: x.a, b: x.b, e: x.e }));
  return {
    name, tage: tageZurueck, wochentage: WOCHENTAGE,
    waerme: gitter.map((z) => z.map((m) => Math.round(m))), waermeMax: Math.round(Math.max(0, ...gitter.flat())),
    tage14: t14, summeMin: Math.round(summeMin), sitzungen: innen.length,
    mittelMin: innen.length ? Math.round(summeMin / innen.length) : 0, tageszeit: tageszeit ? tageszeit.text : null,
    letzte,
  };
}

// ---------- Meldungen ----------
const kurz = (s, max) => (s == null ? null : String(s).slice(0, max));
export function meldungAufnehmen(A, b, name, jetzt = Date.now()) {
  const art = b.art === "fehler" ? "fehler" : b.art === "idee" ? "idee" : null;
  const text = String(b.text || "").trim().slice(0, 2000);
  if (!art) return { ok: false, code: 400, grund: "Art fehlt (fehler oder idee)" };
  if (!text) return { ok: false, code: 400, grund: "Text fehlt" };
  const m = { art, text, stapel: kurz(b.stapel, 4000), version: kurz(b.version, 20), seite: kurz(b.seite, 200),
    mission: kurz(b.mission, 60), geraet: kurz(b.geraet, 200), name: name || null };
  const liste = A.meldungen(), zeit = new Date(jetzt).toISOString(), anhang = anhangAus(b);
  if (art === "fehler") {   // gleicher offener Fehler (Text, 1. Stapelzeile, Version) → zusammenfassen
    const zeile1 = (s) => String(s || "").split("\n").find((z) => z.trim().startsWith("at ")) || "";
    const gleich = liste.find((x) => x.art === "fehler" && (x.status === "neu" || x.status === "in_arbeit") && x.text === m.text && x.version === m.version && zeile1(x.stapel) === zeile1(m.stapel));
    if (gleich) {
      gleich.anzahl = (gleich.anzahl || 1) + 1; gleich.zuletzt = zeit;
      if (!gleich.anhang && anhang) { A.anhangSchreiben(gleich.id, anhang); gleich.anhang = anhangKurz(anhang); }   // erster Anhang bleibt
      A.meldungenSchreiben(liste); return { ok: true, id: gleich.id };
    }
  }
  const neu = { id: randomBytes(6).toString("hex"), zeit, zuletzt: zeit, anzahl: 1, status: "neu", ...m, anhang: anhangKurz(anhang) };
  if (anhang) A.anhangSchreiben(neu.id, anhang);
  liste.push(neu);
  if (liste.length > MAX_MELDUNGEN) for (const alt of liste.splice(0, liste.length - MAX_MELDUNGEN)) A.anhangLoeschen(alt.id);
  const mitAnhang = liste.filter((x) => x.anhang);   // älteste Anhänge über der Grenze löschen (Meldung selbst bleibt)
  for (const alt of mitAnhang.slice(0, Math.max(0, mitAnhang.length - MAX_ANHAENGE))) { A.anhangLoeschen(alt.id); alt.anhang = null; alt.anhangEntfernt = true; }
  A.meldungenSchreiben(liste);
  return { ok: true, id: neu.id };
}
// Automatisches Löschen: Meldungen, die seit mehr als 365 Tagen „erledigt“ oder „verworfen“ sind, verschwinden samt Anhang.
// Die Zeit steht in `statusZeit` (wird beim Setzen des Status im Admin gemerkt). Ältere fertige Meldungen ohne `statusZeit`
// bekommen sie beim ersten Aufräumen auf „jetzt“ – gelöscht wird nie sofort. Offene Meldungen (neu, in_arbeit) bleiben immer.
const FERTIG = ["erledigt", "verworfen"];
export const MELDUNG_AUFBEWAHREN_TAGE = 365;
export const MAX_KOMMENTARE = 50;
export const KOMMENTAR_MAX = 2000;
// Status setzen (Admin-Knopf und server/meldung-werkzeug.js). statusZeit merkt, seit wann eine Meldung fertig ist (Aufräumen nach 365 Tagen).
export function meldungStatusSetzen(A, id, status, jetzt = Date.now()) {
  if (!MELDUNG_STATUS.includes(status)) return { ok: false, code: 400, grund: "Status unbekannt" };
  const l = A.meldungen(), m = l.find((x) => x.id === id);
  if (!m) return { ok: false, code: 404, grund: "Meldung nicht gefunden" };
  if (m.status !== status || (FERTIG.includes(status) && !m.statusZeit)) {
    if (FERTIG.includes(status)) m.statusZeit = new Date(jetzt).toISOString(); else delete m.statusZeit;
  }
  m.status = status; A.meldungenSchreiben(l);
  return { ok: true };
}
// Kommentar anhängen (z. B. „Behoben in v0.7.135“). von = Admin-Name oder „Claude“. Nur Text, wird im Admin escaped angezeigt.
export function meldungKommentieren(A, id, text, von, jetzt = Date.now()) {
  const t = String(text || "").trim().slice(0, KOMMENTAR_MAX);
  if (!t) return { ok: false, code: 400, grund: "Kommentar fehlt" };
  const l = A.meldungen(), m = l.find((x) => x.id === id);
  if (!m) return { ok: false, code: 404, grund: "Meldung nicht gefunden" };
  const k = { zeit: new Date(jetzt).toISOString(), von: String(von || "Admin").slice(0, 40), text: t };
  m.kommentare = [...(Array.isArray(m.kommentare) ? m.kommentare : []), k].slice(-MAX_KOMMENTARE);
  A.meldungenSchreiben(l);
  return { ok: true, kommentar: k };
}
export function meldungenAufraeumen(A, jetzt = Date.now()) {
  const liste = A.meldungen(), behalten = [];
  let geloescht = 0, gesetzt = 0, geaendert = false;
  for (const m of liste) {
    if (!FERTIG.includes(m.status)) { if (m.statusZeit) { delete m.statusZeit; geaendert = true; } behalten.push(m); continue; }
    const t = Date.parse(m.statusZeit);
    if (!(t > 0)) { m.statusZeit = new Date(jetzt).toISOString(); gesetzt++; geaendert = true; behalten.push(m); continue; }
    if (jetzt - t > MELDUNG_AUFBEWAHREN_TAGE * 864e5) { A.anhangLoeschen(m.id); geloescht++; geaendert = true; continue; }
    behalten.push(m);
  }
  if (geaendert) A.meldungenSchreiben(behalten);
  return { geloescht, gesetzt };
}
// Beim Start und danach einmal täglich; der Zeitgeber hält den Prozess nicht am Leben. `jetzt` ist für Tests einspeisbar.
export function meldungenAufraeumenPlanen(A, { jetzt = () => Date.now(), intervallMs = 864e5 } = {}) {
  const lauf = () => {
    try { const r = meldungenAufraeumen(A, jetzt()); aufgabeLaufStumm(A, "meldungen-aufraeumen", true, r.geloescht + " gelöscht", jetzt()); return r; }
    catch (e) { console.error("Meldungen aufräumen:", e.message); aufgabeLaufStumm(A, "meldungen-aufraeumen", false, e.message, jetzt()); return null; }
  };
  lauf();
  const t = setInterval(lauf, intervallMs); t.unref?.();
  return t;
}

// Meldungen je Adresse: 20 pro Stunde, insgesamt 300 pro Stunde
export function meldeBremse(jetzt = () => Date.now()) {
  const je = new Map(); let alle = [];
  const frisch = (l) => l.filter((t) => jetzt() - t < 3600e3);
  return { erlaubt(ip) { alle = frisch(alle); const l = frisch(je.get(ip) || []); if (l.length >= 20 || alle.length >= 300) { je.set(ip, l); return false; } l.push(jetzt()); alle.push(jetzt()); je.set(ip, l); return true; } };
}
const ipVon = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?";

// Anhang einer Meldung prüfen und zuschneiden: Spur (≤ 400 Einträge), Lage (≤ 4 KB), Abbild (≤ 1,6 Mio. Zeichen)
export function anhangAus(b) {
  const spur = Array.isArray(b.spur) ? b.spur.slice(-400).filter((e) => e && typeof e === "object").map((e) => ({
    s: Math.max(0, Math.round((Number(e.s) || 0) * 10) / 10), art: SPUR_ARTEN.includes(e.art) ? e.art : "aktion", text: String(e.text ?? "").slice(0, 200),
  })).filter((e) => e.text) : [];
  let lage = null;
  if (b.lage && typeof b.lage === "object" && !Array.isArray(b.lage)) { const t = JSON.stringify(b.lage); if (t.length <= 4096) lage = JSON.parse(t); }
  let abbild = null;
  if (b.abbild && typeof b.abbild.daten === "string" && b.abbild.daten.length <= MAX_ABBILD && ["gzip-base64", "text"].includes(b.abbild.kodierung)
    && (b.abbild.kodierung !== "gzip-base64" || /^[A-Za-z0-9+/=]*$/.test(b.abbild.daten))) abbild = { kodierung: b.abbild.kodierung, daten: b.abbild.daten };
  if (!spur.length && !lage && !abbild) return null;
  return { spur, lage, abbild };
}
const anhangKurz = (a) => (a ? { spur: a.spur.length, abbildKB: a.abbild ? Math.max(1, Math.round(a.abbild.daten.length / 1024)) : 0 } : null);

// /api/meldung – für alle Spieler (angemeldet oder nicht)
export function meldeHandler(kontoAbl, A, opts = {}) {
  const br = opts.bremse || meldeBremse();
  return async function melde(req, res) {
    if (req.url.split("?")[0] !== "/api/meldung") return false;
    if (req.method !== "POST") return sende(res, 405, { fehler: "Nur POST" }), true;
    if (req.headers["x-skaldenfeld"] !== "1") return sende(res, 403, { fehler: "Nicht erlaubt" }), true;
    if (!br.erlaubt(ipVon(req))) return sende(res, 429, { fehler: "Zu viele Meldungen – bitte später nochmal." }), true;
    try {
      const b = await koerper(req, 2 * 1024 * 1024);   // mit Anhang (Spur + Spielstand-Abbild)
      const name = sitzungPruefen(kontoAbl, cookieWert(req, "skaldenfeld_sitzung"));
      const r = meldungAufnehmen(A, b, name);
      return sende(res, r.ok ? 200 : r.code, r.ok ? { ok: true, id: r.id } : { fehler: r.grund }), true;
    } catch (e) {
      return sende(res, e.code === 413 ? 413 : 400, { fehler: e.code === 413 ? "Zu groß" : "Fehlerhafte Anfrage" }), true;
    }
  };
}

// ---------- Aufgaben (Dashboard-Kasten „⚙️ Aufgaben“) ----------
// Zeigt, ob die regelmäßigen Aufgaben laufen: Spiel aktualisieren und Sicherung (systemd, nur am Linux-Server), Discord-Post,
// Meldungen aufräumen, Ticket-Prüfung (Claude meldet sich per server/aufgabe-melden.js) und das letzte Release.
// Verlauf in aufgaben.json (höchstens 200 Läufe). Es gibt hier nie Pfade, Adressen oder Geheimnisse – nur kurze Texte.
export const AUFGABEN_MAX = 200;
export const AUFGABEN_TEXT_MAX = 200;
export const AUFGABEN_MELDBAR = ["ticket-pruefung", "release"];   // nur diese IDs darf server/aufgabe-melden.js eintragen
export const TICKET_UHRZEIT = "08:12";
export const TICKET_UEBERFAELLIG_MS = 26 * 3600e3;
export const AKTUALISIEREN_UEBERFAELLIG_MS = 20 * 60e3;
const AUFGABEN_NAMEN = { aktualisieren: "Spiel aktualisieren", sicherung: "Sicherung", "ticket-pruefung": "Ticket-Prüfung", discord: "Discord-Post",
  "meldungen-aufraeumen": "Meldungen aufräumen", release: "Letztes Release" };
const aufgabeText = (t) => String(t == null ? "" : t).replace(/\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/g, "/api/webhooks/***").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, AUFGABEN_TEXT_MAX);
// Einen Lauf eintragen (atomar wie alle Ablagen). Gibt den Eintrag zurück.
export function aufgabeLauf(A, aufgabe, ok, text, jetzt = Date.now()) {
  const e = { zeit: new Date(jetzt).toISOString(), aufgabe: String(aufgabe).slice(0, 40), ok: ok === true, text: aufgabeText(text) };
  A.aufgabenSchreiben({ laeufe: [...A.aufgaben().laeufe, e].slice(-AUFGABEN_MAX) });
  return e;
}
export function aufgabeLaufStumm(A, aufgabe, ok, text, jetzt = Date.now()) {   // für Planer: das Protokoll darf nie etwas stören
  try { return aufgabeLauf(A, aufgabe, ok, text, jetzt); } catch (e) { console.error("Aufgaben-Verlauf:", e.message); return null; }
}
const ZONEN = { UTC: 0, GMT: 0, Z: 0, CET: 60, MEZ: 60, CEST: 120, MESZ: 120 };
const z2 = (n) => String(n).padStart(2, "0");
// „Sat 2026-12-19 01:30:00 CET“ (englisch), „Sa 2026-12-19 01:30:00 CET“, „19.12.2026 01:30:00 MEZ“ → Unix-ms; sonst null („n/a“, leer, 0)
export function systemdZeit(text) {
  const t = String(text == null ? "" : text).trim();
  let J, M, T, h, mi, sek, rest;
  let m = /(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)(?:\.\d+)?\s*([A-Za-z]{1,5}|[+-]\d\d:?\d\d)?/.exec(t);
  if (m) { J = +m[1]; M = +m[2]; T = +m[3]; h = +m[4]; mi = +m[5]; sek = +m[6]; rest = m[7]; }
  else {
    m = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})[ ,]+(\d\d):(\d\d):(\d\d)\s*([A-Za-z]{1,5}|[+-]\d\d:?\d\d)?/.exec(t);
    if (!m) return null;
    J = +m[3]; M = +m[2]; T = +m[1]; h = +m[4]; mi = +m[5]; sek = +m[6]; rest = m[7];
  }
  if (J < 2000 || M < 1 || M > 12 || T < 1 || T > 31 || h > 23 || mi > 59 || sek > 60) return null;
  if (rest && Object.hasOwn(ZONEN, rest.toUpperCase())) return Date.UTC(J, M - 1, T, h, mi, sek) - ZONEN[rest.toUpperCase()] * 60e3;
  const v = rest && /^([+-])(\d\d):?(\d\d)$/.exec(rest);
  if (v) return Date.UTC(J, M - 1, T, h, mi, sek) - (v[1] === "-" ? -1 : 1) * (+v[2] * 60 + +v[3]) * 60e3;
  const w = wienZuMs(J + "-" + z2(M) + "-" + z2(T), z2(h) + ":" + z2(mi));   // keine/unbekannte Zone: Wiener Wanduhr (der Server läuft in Wien)
  return Number.isNaN(w) ? null : w + sek * 1000;
}
// Ausgabe von „systemctl show“ (Zeilen Name=Wert) → Objekt
export function systemdAuswerten(text) {
  const o = {};
  for (const z of String(text == null ? "" : text).split(/\r?\n/)) { const i = z.indexOf("="); if (i > 0) o[z.slice(0, i)] = z.slice(i + 1).trim(); }
  return o;
}
function systemctlStandard(unit, eigenschaften) {
  return new Promise((fertig) => {
    if (process.platform !== "linux") return fertig(null);   // Windows/Mac: gibt es nicht
    try {
      execFile("systemctl", ["show", "--no-pager", unit, "-p", eigenschaften.join(",")],
        { timeout: 3000, windowsHide: true, maxBuffer: 64 * 1024, env: { ...process.env, LC_ALL: "C" } }, (e, aus) => fertig(e ? null : String(aus)));
    } catch { fertig(null); }
  });
}
const DIENST_FELDER = ["LoadState", "ActiveState", "Result", "ExecMainStatus", "ExecMainStartTimestamp", "ExecMainExitTimestamp"];
const TIMER_FELDER = ["LoadState", "ActiveState", "LastTriggerUSec", "NextElapseUSecRealtime"];
// Liest die vier Einheiten parallel; `sys(einheit, felder)` liefert den Text von systemctl oder null (nicht vorhanden/Fehler/Zeitlimit)
export async function systemdLesen(sys = systemctlStandard) {
  const lies = async (einheit, felder) => { try { const t = await sys(einheit, felder); return typeof t === "string" && t.trim() ? systemdAuswerten(t) : null; } catch { return null; } };
  const [aD, aT, sD, sT] = await Promise.all([lies("skaldenfeld-aktualisieren.service", DIENST_FELDER), lies("skaldenfeld-aktualisieren.timer", TIMER_FELDER),
    lies("skaldenfeld-sichern.service", DIENST_FELDER), lies("skaldenfeld-sichern.timer", TIMER_FELDER)]);
  return { aktualisieren: { dienst: aD, timer: aT }, sicherung: { dienst: sD, timer: sT } };
}
// nächster Zeitpunkt „HH:MM“ (Wiener Zeit) nach `jetzt` in ms
export function naechsteWien(jetzt, uhrzeit) {
  const heute = wienZeit(jetzt).datum;
  const t = wienZuMs(heute, uhrzeit);
  if (t > jetzt) return t;
  return wienZuMs(wienZeit(wienZuMs(heute, "12:00") + 24 * 3600e3).datum, uhrzeit);
}
const groesse = (kb) => (kb >= 1024 ? (Math.round(kb / 102.4) / 10).toString().replace(".", ",") + " MB" : Math.round(kb) + " KB");
function systemdFehlerText(d) {
  const r = String(d.Result || "").replace(/[^a-z-]/g, "").slice(0, 30);
  if (r === "exit-code") return "Exit-Code " + (/^\d{1,3}$/.test(d.ExecMainStatus || "") ? d.ExecMainStatus : "?");
  if (r === "timeout") return "Zeitüberschreitung";
  if (r === "signal" || r === "core-dump") return "abgebrochen (Signal)";
  return "fehlgeschlagen" + (r ? " (" + r + ")" : "");
}
// Eine systemd-Aufgabe (Dienst + Timer) → Status. d = Dienst (oder null = nicht lesbar), t = Timer (oder null)
function systemdAufgabe(basis, d, t, jetzt, { naechste, ueberfaellig = null }) {
  if (!d) return { ...basis, status: "unbekannt", text: "nur am Server" };
  if (d.LoadState === "not-found") return { ...basis, status: "aus", text: "nicht eingerichtet" };
  const start = systemdZeit(d.ExecMainStartTimestamp), ende = systemdZeit(d.ExecMainExitTimestamp), letzt = systemdZeit(t && t.LastTriggerUSec);
  const zuletzt = ende || start || letzt || null;
  let next = systemdZeit(t && t.NextElapseUSecRealtime);
  if (!next || next < jetzt - 60e3) next = naechste(zuletzt, jetzt);
  const a = { ...basis, zuletzt: zuletzt ? new Date(zuletzt).toISOString() : null, naechste: next ? new Date(next).toISOString() : null, text: "" };
  if (d.Result && d.Result !== "success") return { ...a, status: "fehler", text: systemdFehlerText(d) };
  if (!zuletzt) return { ...a, status: "wartet", text: "noch nicht gelaufen" };
  if (t && t.ActiveState && t.ActiveState !== "active" && t.LoadState !== "not-found") return { ...a, status: "aus", text: "Timer nicht aktiv" };
  if (ueberfaellig && jetzt - zuletzt > ueberfaellig) return { ...a, status: "wartet", text: "überfällig" };
  return { ...a, status: "ok" };
}
// Die ganze Liste für den Kasten. `sysd` kommt aus systemdLesen (oder null = kein systemd). Wirft nie wegen fehlender Dateien.
export function aufgabenAnsicht(A, wurzel, opts = {}, jetzt = Date.now(), sysd = null) {
  const iso = (ms) => (ms ? new Date(ms).toISOString() : null);
  const laeufe = A.aufgaben().laeufe;
  const letzter = (id) => { for (let i = laeufe.length - 1; i >= 0; i--) if (laeufe[i].aufgabe === id) return laeufe[i]; return null; };
  const mk = (id, wer, plan) => ({ id, name: AUFGABEN_NAMEN[id], wer, plan, status: "unbekannt", zuletzt: null, naechste: null, text: "" });
  let sv = null; try { sv = serverStatus(wurzel, opts); } catch { /* ohne Versionsdatei: keine Angaben */ }
  const liste = [];

  // 1 + 2: systemd
  const sa = sysd && sysd.aktualisieren || {}, ss = sysd && sysd.sicherung || {};
  liste.push(systemdAufgabe(mk("aktualisieren", "server", "alle 2 min"), sa.dienst || null, sa.timer || null, jetzt,
    { naechste: (z) => (z ? z + 2 * 60e3 : null), ueberfaellig: AKTUALISIEREN_UEBERFAELLIG_MS }));
  const sich = systemdAufgabe(mk("sicherung", "server", "01:30"), ss.dienst || null, ss.timer || null, jetzt, { naechste: (z, j) => naechsteWien(j, "01:30") });
  const letzteSicherung = sv && Array.isArray(sv.sicherungen) ? [...sv.sicherungen].sort((x, y) => (Date.parse(y.zeit) || 0) - (Date.parse(x.zeit) || 0))[0] : null;
  if (sich.status === "ok" && letzteSicherung && Number(letzteSicherung.kb) > 0) sich.text = groesse(Number(letzteSicherung.kb));
  liste.push(sich);

  // 3: Discord
  const c = A.discord(), uhr = uhrzeitPruefen(c.uhrzeit) ? c.uhrzeit : "18:00", dc = mk("discord", "server", "täglich " + uhr);
  const heute = wienZeit(jetzt).datum;
  const letzterPostMs = Date.parse(c.letzterPost && c.letzterPost.zeit) || 0, tagZeit = c.letzterTag ? wienZuMs(c.letzterTag, uhr) : 0;
  const dcZuletzt = Math.max(letzterPostMs, Number.isNaN(tagZeit) ? 0 : tagZeit) || null;
  if (c.an !== true || !A.discordWebhookGesetzt()) liste.push({ ...dc, status: "aus", zuletzt: iso(dcZuletzt), text: c.an === true ? "kein Webhook hinterlegt" : "ausgeschaltet" });
  else {
    const naechste = c.letzterTag === heute ? wienZuMs(wienZeit(wienZuMs(heute, "12:00") + 24 * 3600e3).datum, uhr) : wienZuMs(heute, uhr);
    if (c.letzterFehler && c.letzterFehler.zeit) liste.push({ ...dc, status: "fehler", zuletzt: iso(Date.parse(c.letzterFehler.zeit) || null), naechste: iso(naechste), text: aufgabeText(c.letzterFehler.text) });
    else if (c.letzterTag === heute) liste.push({ ...dc, status: "ok", zuletzt: iso(dcZuletzt), naechste: iso(naechste), text: letzterPostMs && wienZeit(letzterPostMs).datum === heute ? "gepostet" : "nichts Neues" });
    else liste.push({ ...dc, status: "wartet", zuletzt: iso(dcZuletzt), naechste: iso(naechste), text: "" });
  }

  // 4: Meldungen aufräumen (täglich im Server-Prozess)
  const ma = mk("meldungen-aufraeumen", "server", "täglich"), l4 = letzter("meldungen-aufraeumen"), z4 = l4 ? Date.parse(l4.zeit) : null;
  liste.push(l4 ? { ...ma, status: l4.ok ? "ok" : "fehler", zuletzt: l4.zeit, naechste: iso(z4 + 864e5), text: l4.text || "" } : { ...ma, text: "noch kein Lauf" });

  // 5: Ticket-Prüfung (Claude meldet sich selbst)
  const tp = mk("ticket-pruefung", "claude", "täglich " + TICKET_UHRZEIT), l5 = letzter("ticket-pruefung"), z5 = l5 ? Date.parse(l5.zeit) : null;
  const n5 = iso(naechsteWien(jetzt, TICKET_UHRZEIT));
  if (!l5) liste.push({ ...tp, status: "wartet", naechste: n5, text: "noch nie gemeldet" });
  else if (!l5.ok) liste.push({ ...tp, status: "fehler", zuletzt: l5.zeit, naechste: n5, text: l5.text || "Fehler" });
  else if (jetzt - z5 > TICKET_UEBERFAELLIG_MS) liste.push({ ...tp, status: "wartet", zuletzt: l5.zeit, naechste: n5, text: "überfällig" });
  else liste.push({ ...tp, status: "ok", zuletzt: l5.zeit, naechste: n5, text: l5.text || "" });

  // 6: letztes Release (kein Zeitplan)
  const rel = mk("release", "claude", sv && sv.version ? "v" + sv.version : "–"), l6 = letzter("release"), cz = sv && sv.commitZeit ? Date.parse(sv.commitZeit) : NaN;
  if (l6 && !l6.ok && (!(cz > 0) || Date.parse(l6.zeit) >= cz)) liste.push({ ...rel, status: "fehler", zuletzt: l6.zeit, text: l6.text || "Fehler" });
  else if (cz > 0) liste.push({ ...rel, status: "ok", zuletzt: iso(cz), text: aufgabeText(sv.commitText) });
  else if (l6) liste.push({ ...rel, status: "ok", zuletzt: l6.zeit, text: l6.text || "" });   // PC ohne Server-Angaben: die gemeldete Veröffentlichung zählt
  else liste.push({ ...rel, status: "unbekannt", text: "keine Angaben" });

  const aktiv = liste.filter((x) => x.status !== "aus" && x.status !== "unbekannt"), fehler = liste.filter((x) => x.status === "fehler");
  const kommend = liste.filter((x) => x.id !== "aktualisieren" && x.naechste && x.status !== "aus" && Date.parse(x.naechste) >= jetzt).sort((x, y) => Date.parse(x.naechste) - Date.parse(y.naechste))[0];
  return {
    aufgaben: liste,
    verlauf: laeufe.slice(-20).reverse().map((x) => ({ zeit: x.zeit, aufgabe: x.aufgabe, name: AUFGABEN_NAMEN[x.aufgabe] || String(x.aufgabe), ok: x.ok === true, text: aufgabeText(x.text) })),
    naechste: kommend ? { name: kommend.name, zeit: kommend.naechste } : null,
    zusammenfassung: { ok: fehler.length === 0, anzahl: aktiv.length, aus: liste.length - aktiv.length, fehler: fehler.map((x) => ({ id: x.id, name: x.name, text: x.text, seit: x.zuletzt })) },
  };
}

// Land eines Kontos (Feld `land` in konten.json) für die Rangliste; liest die Konten einmal
// Land eines Kontos für die Admin-Listen: Code oder null (auch bei „Kein Land zeigen“)
const landAnzeige = (k) => { const l = kontoLandWert(k); return l === KEIN_LAND ? null : l; };
const kontoLandFunktion = (K) => { const k = K.konten(); return (id) => (Object.hasOwn(k, id) ? kontoLandWert(k[id]) : null); };

// ---------- Daten für die Oberfläche ----------
function lesJson(p, std) { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return std; } }
function missionsListe(wurzel) {
  const K = lesJson(join(wurzel, "src", "daten", "kampagne.json"), { heerfahrten: [] });
  return (K.heerfahrten || []).flatMap((h) => (h.missionen || []).map((m) => m.id));
}
// „Gerade im Spiel“ für den Admin: angemeldete Spieler mit Lebenszeichen (Puls jede Minute) in den letzten 3 Minuten; Konten mit Merkmal `intern` nicht
export const IM_SPIEL_MS = 3 * 60e3;
export function imSpielListe(K, A, jetzt = Date.now()) {
  const konten = K.konten(), nutz = A.nutzung();
  return Object.entries(nutz).filter(([name, n]) => n && jetzt - (n.zuletzt || 0) <= IM_SPIEL_MS && konten[name] && !konten[name].intern)
    .map(([name, n]) => { const k = konten[name], s = Array.isArray(n.sitz) && n.sitz.length ? n.sitz[n.sitz.length - 1] : null;
      return { name, anzeige: k.anzeige || name, geraet: n.letzteArt || null, land: landAnzeige(k), test: !!k.test, seit: s && Number.isFinite(s.b) ? s.b : null }; })
    .sort((a, b) => a.name.localeCompare(b.name));
}
export function spielerListe(K, A, wurzel, jetzt = Date.now()) {
  const konten = K.konten(), sitz = K.sitzungen(), nutz = A.nutzung(), ids = missionsListe(wurzel);
  const geraeteJe = {};
  for (const v of Object.values(sitz)) if (v.bis >= jetzt) geraeteJe[v.name] = (geraeteJe[v.name] || 0) + 1;
  const spieler = Object.entries(konten).map(([name, k]) => {
    let st = { eintraege: {} }, kb = 0;
    try { const p = join(K.verzeichnis, "spielstaende", name + ".json"); kb = Math.round(statSync(p).size / 1024); st = JSON.parse(readFileSync(p, "utf8")); } catch { /* noch kein Spielstand */ }
    let kamp = null; try { kamp = JSON.parse(st.eintraege?.["skaldenfeld-kampagne"]?.wert || "null"); } catch { /* kaputt */ }
    const ms = {};
    for (const id of ids) { const e = kamp?.missionen?.[id]; if (e && e.sterne > 0) ms[id] = { sterne: e.sterne | 0, ruhm: Math.round(e.ruhm || 0) }; }
    const geschafft = Object.keys(ms).length;
    const n = nutz[name] || {};
    const zuletzt = Math.max(n.zuletzt || 0, st.aktiv?.seit || 0) || null;
    return {
      name, erstellt: k.erstellt || null, gesperrt: !!k.gesperrt, test: !!k.test, gruppe: k.intern ? String(k.intern.gruppe || "intern").slice(0, 30) : "echt", kennzeichen: k.intern && k.intern.kennzeichen ? String(k.intern.kennzeichen).slice(0, 8) : null, land: landAnzeige(k),
      anzeige: k.anzeige || name, alpha: !!k.alpha, registriert: k.registriert || null, alphaSeit: k.alphaSeit || null, email: k.email || null, neuigkeiten: !!k.neuigkeiten, herkunft: k.herkunft || null,
      zuletztAktiv: zuletzt, geraet: n.letzteArt || null, angemeldeteGeraete: geraeteJe[name] || 0,
      fortschritt: { geschafft, sterne: Object.values(ms).reduce((a, e) => a + e.sterne, 0), clanRuhm: Math.round(kamp?.clanRuhm || 0),
        letzteMission: [...ids].reverse().find((id) => ms[id]) || null, missionen: ms },
      standKB: kb, geschenkt: k.geschenkt ? { bis: k.geschenkt.bis, grund: k.geschenkt.grund || "" } : null,
      abo: null, umsatz: 0, nutzung: { ...(n.geraete || {}) },
    };
  });
  return { spieler, missionen: ids.length };
}
// Massensperre für die Liste „neu (24 h)“: sperrt nur selbst registrierte Konten der letzten 24 Stunden; Test-Konten, Admin-Namen,
// schon gesperrte und alles andere werden übersprungen (und gezählt). Die Namen kommen aus der Oberfläche, geprüft wird hier noch einmal.
export function neueSperren(K, A, namen, jetzt = Date.now()) {
  const konten = K.konten(), admins = new Set(Object.keys(A.admins()).map(nameNormal));
  let gesperrt = 0, uebersprungen = 0;
  for (const n of [...new Set((Array.isArray(namen) ? namen : []).slice(0, 1000).map((x) => nameNormal(x)))]) {
    const k = Object.hasOwn(konten, n) ? konten[n] : null, t = Date.parse((k && (k.registriert || k.erstellt)) || "");
    if (!k || k.herkunft !== "registrierung" || k.test || k.gesperrt || admins.has(n) || !(jetzt - t < 24 * 3600e3)) { uebersprungen++; continue; }
    kontoSperren(K, n, true); gesperrt++;
  }
  return { ok: true, gesperrt, uebersprungen };
}
export const geschenkAktiv = (g, jetzt = Date.now()) => !!g && tagWien(jetzt) <= g.bis;

const START = Date.now();
export function serverStatus(wurzel, opts = {}) {
  const ver = (readFileSync(join(wurzel, "src", "version.js"), "utf8").match(/VERSION\s*=\s*"([^"]+)"/) || [])[1] || null;
  const status = opts.statusOrdner ? (n, std) => lesJson(join(opts.statusOrdner, n), std) : (n, std) => std;
  const akt = status("aktualisierung.json", null);
  let commit = akt?.commit || null;
  if (!commit) try {   // PC: aus .git lesen (nur Kennung)
    const head = readFileSync(join(wurzel, ".git", "HEAD"), "utf8").trim();
    commit = head.startsWith("ref: ") ? readFileSync(join(wurzel, ".git", head.slice(5)), "utf8").trim().slice(0, 7) : head.slice(0, 7);
  } catch { /* kein git */ }
  let platte = status("platte.json", null);
  return {
    version: ver, commit, commitText: akt?.text || null, commitZeit: akt?.zeit || null, laeuftSeit: START,
    platte: platte && platte.gesamtGB ? platte : null,
    sicherungen: status("sicherungen.json", []),
    aktualisierungen: status("aktualisierungen.json", []),
  };
}
export function uebersicht(K, A, wurzel, opts = {}, jetzt = Date.now()) {
  // Testkonten und Konten mit Merkmal `intern` zählen in der Statistik nicht mit (Spieler, aktive Spieler, Abos, Registrierungen)
  const voll = spielerListe(K, A, wurzel, jetzt).spieler, alle = voll.filter((s) => !s.kennzeichen && s.gruppe === "echt"), spieler = alle.filter((s) => !s.test);
  const test = new Set(alle.filter((s) => s.test).map((s) => s.name)), ohneZaehlung = new Set(voll.filter((s) => s.test || s.gruppe !== "echt").map((s) => s.name));
  const nutz = Object.fromEntries(Object.entries(A.nutzung()).filter(([n]) => !ohneZaehlung.has(n))), meld = A.meldungen();
  const tage = [];
  for (let i = 13; i >= 0; i--) {
    const tag = tagWien(jetzt - i * 864e5);
    tage.push({ tag, aktiv: Object.values(nutz).filter((n) => n.tage?.[tag]).length, einnahmen: 0 });
  }
  const heute = tagWien(jetzt), vor7 = tagWien(jetzt - 6 * 864e5);
  // Warnung bei vielen Registrierungen in kurzer Zeit (Bots): mehr als `schwelle` Selbst-Registrierungen in der letzten Stunde
  const schwelle = Number(opts.regWarnSchwelle) > 0 ? Number(opts.regWarnSchwelle) : REG_WARN_SCHWELLE;
  const neu = (s, ms) => s.herkunft === "registrierung" && (s.registriert || s.erstellt) && jetzt - Date.parse(s.registriert || s.erstellt) < ms;
  const regStunde = spieler.filter((s) => neu(s, 3600e3)).length;
  const offen = meld.filter((m) => m.status === "neu");
  return {
    spieler: spieler.length, testKonten: test.size,
    neuDieseWoche: spieler.filter((s) => s.erstellt && jetzt - Date.parse(s.erstellt) < 7 * 864e5).length,
    alphaGesamt: spieler.filter((s) => s.alpha).length,
    neueAlpha7Tage: spieler.filter((s) => s.alpha && s.registriert && jetzt - Date.parse(s.registriert) < 7 * 864e5).length,
    heuteAktiv: Object.values(nutz).filter((n) => n.tage?.[heute]).length,
    aktiv7Tage: Object.values(nutz).filter((n) => Object.keys(n.tage || {}).some((t) => t >= vor7)).length,
    offen: { fehler: offen.filter((m) => m.art === "fehler").length, idee: offen.filter((m) => m.art === "idee").length },
    einnahmenMonat: 0, abosBezahlt: 0, abosGeschenkt: spieler.filter((s) => geschenkAktiv(s.geschenkt, jetzt)).length,
    registrierungenStunde: regStunde, neu24h: alle.filter((s) => (s.erstellt && jetzt - Date.parse(s.erstellt) < 864e5)).length,
    registrierWarnung: regStunde > schwelle ? { anzahl: regStunde, schwelle, stunden: 1 } : null,
    tage, neueMeldungen: [...meld].sort((a, b) => (a.zuletzt < b.zuletzt ? 1 : -1)).filter((m) => m.status === "neu").slice(0, 5),
    server: serverStatus(wurzel, opts),
  };
}

// ---------- Postfach: Einstellungen und Verbindungstest ----------
const HOST_MUSTER = /^(?=.{1,253}$)[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;
const MAILADRESSE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
export const MAIL_PASSWORT_MAX = 200;
export const MAIL_TEST_ZEITLIMIT = 15000;
// Ansicht für die Oberfläche: nur bekannte Felder, NIE das Passwort (nur ob eines hinterlegt ist)
export function mailEinstellungenAnsicht(A) {
  const m = A.mail();
  return { benutzer: m.benutzer, imapHost: m.imapHost, imapPort: m.imapPort, smtpHost: m.smtpHost, smtpPort: m.smtpPort, von: m.von,
    schalter: Object.fromEntries(Object.keys(MAIL_SCHALTER).map((k) => [k, m.schalter[k] === true])),
    geaendert: m.geaendert || null, geaendertVon: m.geaendertVon || null, passwortGesetzt: A.mailPasswortGesetzt() };
}
// Übernimmt nur bekannte Felder (fehlende bleiben, wie sie sind) und prüft sie. Bei einem Fehler wird nichts gespeichert.
export function mailEinstellungenSetzen(A, b, admin, jetzt = Date.now()) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return { ok: false, code: 400, grund: "Fehlerhafte Anfrage" };
  const neu = {};
  for (const f of ["imapHost", "smtpHost"]) if (b[f] !== undefined) {
    const h = typeof b[f] === "string" ? b[f].trim() : "";
    if (!HOST_MUSTER.test(h)) return { ok: false, code: 400, grund: (f === "imapHost" ? "IMAP-Server" : "SMTP-Server") + ": nur ein Rechnername (Buchstaben, Ziffern, Punkt, Bindestrich)" };
    neu[f] = h.toLowerCase();
  }
  for (const f of ["imapPort", "smtpPort"]) if (b[f] !== undefined) {
    const p = typeof b[f] === "number" ? b[f] : typeof b[f] === "string" && /^\d{1,5}$/.test(b[f].trim()) ? Number(b[f]) : NaN;
    if (!Number.isInteger(p) || p < 1 || p > 65535) return { ok: false, code: 400, grund: (f === "imapPort" ? "IMAP-Port" : "SMTP-Port") + ": Zahl von 1 bis 65535" };
    neu[f] = p;
  }
  if (b.benutzer !== undefined) {
    const u = typeof b.benutzer === "string" ? b.benutzer.trim() : "";
    if (!MAILADRESSE.test(u)) return { ok: false, code: 400, grund: "Benutzer: bitte eine E-Mail-Adresse" };
    neu.benutzer = u;
  }
  if (b.von !== undefined) {
    try {
      if (typeof b.von !== "string" || b.von.length > 200) throw new Error();
      zerlegeAdresse(b.von.trim());   // prüft Adresse und Zeilenumbrüche
    } catch { return { ok: false, code: 400, grund: "Absender: z. B. Skaldenfeld <kontakt@skaldenfeld.com>" }; }
    neu.von = b.von.trim();
  }
  if (b.schalter !== undefined) {
    if (!b.schalter || typeof b.schalter !== "object" || Array.isArray(b.schalter)) return { ok: false, code: 400, grund: "Schalter: Fehlerhafte Anfrage" };
    const alt = A.mail().schalter;
    neu.schalter = { ...MAIL_SCHALTER, ...alt };
    for (const [k, w] of Object.entries(b.schalter)) {
      if (!Object.hasOwn(MAIL_SCHALTER, k)) continue;   // unbekannte Schalter ignorieren
      if (typeof w !== "boolean") return { ok: false, code: 400, grund: "Schalter " + k + ": ein oder aus" };
      neu.schalter[k] = w;
    }
  }
  const m = { ...A.mail(), ...neu, geaendert: new Date(jetzt).toISOString(), geaendertVon: String(admin || "").slice(0, 40) };
  delete m.passwort;   // falls jemand eines in mail.json geschrieben hat: nie weiterreichen
  A.mailSchreiben(m);
  return { ok: true, einstellungen: mailEinstellungenAnsicht(A) };
}
// Leeres Passwort (Text "") = löschen. Gibt nie das Passwort zurück.
export function mailPasswortAendern(A, pw) {
  if (typeof pw !== "string") return { ok: false, code: 400, grund: "Passwort fehlt" };
  if (pw.length > MAIL_PASSWORT_MAX) return { ok: false, code: 400, grund: "Passwort: höchstens " + MAIL_PASSWORT_MAX + " Zeichen" };
  if (/[\r\n\u0000]/.test(pw)) return { ok: false, code: 400, grund: "Passwort: keine Zeilenumbrüche" };
  A.mailPasswortSetzen(pw);
  return { ok: true, passwortGesetzt: A.mailPasswortGesetzt() };
}
// Fehlertext kurz halten und das Passwort daraus entfernen (der Server könnte es zurückspiegeln)
function mailFehlerText(e, pw, teil) {
  let t = String((e && e.message) || e || "Unbekannter Fehler");
  if (pw) t = t.split(pw).join("***");
  if (teil === "imap" && e && e.code === "NO" && /AUTH|LOGIN|credential|password|passwort/i.test(t)) t = "Anmeldung abgelehnt (Benutzer oder Passwort falsch?) – " + t;
  if (teil === "smtp" && e && e.code === 535) t = "Anmeldung abgelehnt (Benutzer oder Passwort falsch?) – " + t;
  return t.replace(/[\r\n\u0000]+/g, " ").slice(0, 240);
}
// Prüft IMAP (LOGIN, CAPABILITY, LIST, SELECT INBOX) und SMTP (Verbindung, EHLO, AUTH, QUIT – ohne Mail zu senden). Jeder Teil höchstens ~15 s.
// `verb` = Verbindungsoptionen für beide Clients (nur Tests: { unverschluesselt: true }).
export async function postfachTesten(A, verb = {}) {
  const t0 = Date.now(), m = A.mail(), pw = A.mailPasswortLesen();
  if (!pw) return { ok: false, code: 400, grund: "Kein Passwort hinterlegt" };
  const zl = MAIL_TEST_ZEITLIMIT;
  const imap = { ok: false }, smtp = { ok: false };
  let c = null, abgelaufen = false, uhr;
  try {
    await Promise.race([
      (async () => {
        c = await imapVerbinden({ host: m.imapHost, port: m.imapPort, benutzer: m.benutzer, passwort: pw, zeitlimit: zl }, { ...verb, zeitlimit: zl });
        if (abgelaufen) { c.schliesse(); return; }
        imap.faehigkeiten = [...c.faehigkeiten];
        imap.move = c.kann("MOVE"); imap.uidplus = c.kann("UIDPLUS");
        imap.ordner = (await c.liste("*")).slice(0, 300).map((o) => ({ name: o.name, trenner: o.trenner, flags: o.flags }));
        const w = await c.waehle("INBOX");
        imap.inbox = { anzahl: w.existiert, uidNext: w.uidNext, uidValidity: w.uidValidity };
        imap.ok = true;
      })(),
      new Promise((_, n) => { uhr = setTimeout(() => { abgelaufen = true; n(new Error("Zeitlimit (" + zl / 1000 + " s)")); }, zl + 500); }),
    ]);
  } catch (e) { imap.ok = false; imap.fehler = mailFehlerText(e, pw, "imap"); }
  finally { clearTimeout(uhr); if (c) { try { await Promise.race([c.abmelden(), new Promise((r) => setTimeout(r, 1500))]); } catch { /* egal */ } c.schliesse(); } }
  try {
    const r = await pruefeAnmeldung({ host: m.smtpHost, port: m.smtpPort, benutzer: m.benutzer, passwort: pw, zeitlimit: zl }, { ...verb, zeitlimit: zl });
    smtp.ok = true; smtp.verfahren = r.verfahren;
  } catch (e) { smtp.ok = false; smtp.fehler = mailFehlerText(e, pw, "smtp"); }
  return { ok: true, imap, smtp, dauerMs: Date.now() - t0 };
}
// Bremse für den Verbindungstest: höchstens 1 gleichzeitig, höchstens 10 je 10 Minuten
export function mailTestBremse(jetzt = () => Date.now()) {
  let laeuft = false, zeiten = [];
  return {
    beginn() {
      zeiten = zeiten.filter((t) => jetzt() - t < 600e3);
      if (laeuft) return { ok: false, grund: "Es läuft schon ein Test – bitte kurz warten." };
      if (zeiten.length >= 10) return { ok: false, grund: "Zu viele Tests – bitte ein paar Minuten warten (höchstens 10 je 10 Minuten)." };
      laeuft = true; zeiten.push(jetzt()); return { ok: true };
    },
    ende() { laeuft = false; },
  };
}

// ---------- Discord: tägliche Zusammenfassung (server/discord.js) ----------
export const DISCORD_TEST_TEXT = "🧪 Testnachricht aus dem Skaldenfeld-Admin – die tägliche Zusammenfassung kommt um 18:00.";
// Einstellungen + Stand + Vorschau für die Oberfläche: NIE die Webhook-Adresse (nur webhookGesetzt)
// rl = { ablage, plan, jetzt? } der Wochen-Rangliste (opts.rangliste); ohne rl gibt es keinen Wochenpost-Teil
// Verlauf für die Oberfläche: wie gespeichert, nur die Tageskarte bleibt nur, wenn die Bilddatei noch da ist (sonst entfällt das Bild).
// Angezeigt wird sie über denselben Weg wie die heutige Karte: GET discord/karte?tag=JJJJ-MM-TT
export function discordVerlaufAnsicht(A, wurzel) {
  const v = A.discord().verlauf;
  return (Array.isArray(v) ? v : []).filter((e) => e && typeof e === "object" && !Array.isArray(e)).map((e) => {
    if (e.art !== "tag" || e.ok !== true) return e;
    const da = typeof e.karte === "string" && KARTE_MUSTER.test(e.karte) && existsSync(join(wurzel, "web", "bilder", "neu", e.karte));
    return { ...e, karte: da ? e.karte : null };
  });
}
export function discordAnsicht(A, wurzel, jetzt = Date.now(), rl = null) {
  const c = A.discord();
  return { an: c.an === true, uhrzeit: uhrzeitPruefen(c.uhrzeit) ? c.uhrzeit : "18:00", kanal: typeof c.kanal === "string" ? c.kanal : "#neuigkeiten",
    letzteVersion: c.letzteVersion || null, letzterTag: c.letzterTag || null, letzterPost: c.letzterPost || null, letzterFehler: c.letzterFehler || null,
    webhookGesetzt: A.discordWebhookGesetzt(), vorschau: discordVorschau(A, { wurzel, jetzt }),
    verlauf: discordVerlaufAnsicht(A, wurzel),
    wochenpost: rl ? wochenpostAnsicht(A, rl, rl.jetzt ? rl.jetzt() : jetzt) : null };
}
export function discordEinstellungenSetzen(A, b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return { ok: false, code: 400, grund: "Fehlerhafte Anfrage" };
  const neu = {};
  if (b.an !== undefined) { if (typeof b.an !== "boolean") return { ok: false, code: 400, grund: "Schalter: ein oder aus" }; neu.an = b.an; }
  if (b.uhrzeit !== undefined) { if (!uhrzeitPruefen(b.uhrzeit)) return { ok: false, code: 400, grund: "Uhrzeit: bitte HH:MM, z. B. 18:00" }; neu.uhrzeit = b.uhrzeit; }
  if (b.kanal !== undefined) {
    const k = typeof b.kanal === "string" ? b.kanal.replace(/[\u0000-\u001f]/g, "").trim() : null;
    if (k === null || k.length > 40) return { ok: false, code: 400, grund: "Kanal: Text bis 40 Zeichen" };
    neu.kanal = k || "#neuigkeiten";
  }
  A.discordSchreiben({ ...A.discord(), ...neu });
  return { ok: true };
}
// Leerer Text = löschen. Die Adresse wird nie zurückgegeben und nie in einem Fehlertext wiederholt.
export function discordWebhookAendern(A, url) {
  if (typeof url !== "string") return { ok: false, code: 400, grund: "Webhook-Adresse fehlt" };
  const u = url.trim();
  if (u && !webhookPruefen(u)) return { ok: false, code: 400, grund: "Webhook-Adresse ungültig – erwartet wird https://discord.com/api/webhooks/<Zahl>/<Token>" };
  A.discordWebhookSetzen(u);
  return { ok: true, webhookGesetzt: A.discordWebhookGesetzt() };
}
// Fehlertext für die Antwort: nie die Adresse/der Token (auch nicht aus einer eingespeisten Sende-Funktion)
function discordFehler(r, url) {
  let t = String((r && (r.grund || r.fehler)) || "Senden fehlgeschlagen").replace(/\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/g, "/api/webhooks/***");
  if (url) { t = t.split(url).join("***"); const tok = url.split("/").pop(); if (tok && tok.length > 3) t = t.split(tok).join("***"); }
  return t.replace(/[\r\n\u0000]+/g, " ").slice(0, 240);
}
// Bremse für die Testnachricht: höchstens 5 je 10 Minuten
export function discordTestBremse(jetzt = () => Date.now()) {
  let zeiten = [];
  return { erlaubt() { zeiten = zeiten.filter((t) => jetzt() - t < 600e3); if (zeiten.length >= 5) return false; zeiten.push(jetzt()); return true; } };
}

// ---------- Links (🔗 Links: alle wichtigen Adressen an einem Ort; Passwörter werden bewusst NICHT gespeichert) ----------
export const LINKS_MAX = 100, LINKS_GRUPPEN_MAX = 20, LINKS_URL_MAX = 500, LINKS_NAME_MAX = 60, LINKS_GRUPPE_MAX = 40, LINKS_BENUTZER_MAX = 100, LINKS_NOTIZ_MAX = 200, LINKS_SYMBOL_MAX = 16;
export const LINKS_KOERPER_MAX = 256 * 1024;
const LINKS_STEUER = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200c\u200e\u200f\u202a-\u202e\u2060\ufeff]/;   // Steuer-, Zeilentrenner- und unsichtbare Formatzeichen
const LINKS_ID = /^[0-9a-f]{12}$/;
export const LINKS_STANDARD_GRUPPEN = ["Post & Kontakt", "Soziales", "Technik", "Spiel"];
const LINKS_START = [   // nur öffentliche Adressen
  ["Post & Kontakt", "Webmail", "https://webmail01.webhosting.systems", "✉️", "kontakt@skaldenfeld.com", ""],
  ["Soziales", "Discord-Einladung", "https://discord.gg/DJ2pAPMkG8", "💬", "", "Einladungslink zum Weitergeben"],
  ["Soziales", "Discord", "https://discord.com/app", "💬", "", ""],
  ["Soziales", "Instagram", "https://www.instagram.com/skaldenfeld/", "📸", "@skaldenfeld", ""],
  ["Soziales", "YouTube-Kanal", "https://www.youtube.com/@skaldenfeld", "▶️", "@skaldenfeld", ""],
  ["Soziales", "YouTube Studio", "https://studio.youtube.com", "🎬", "", ""],
  ["Technik", "netcup Kundenbereich", "https://ccp.netcup.net", "🧾", "", ""],
  ["Technik", "netcup Server", "https://www.servercontrolpanel.de/scp-ui/", "🖥️", "", ""],
  ["Technik", "GitHub", "https://github.com/LiSebi1/skaldenfeld", "🐙", "", ""],
  ["Spiel", "Webseite", "https://skaldenfeld.com", "🌐", "", ""],
  ["Spiel", "Spiel", "https://spiel.skaldenfeld.com", "🎮", "", ""],
];
export function linksStandard() {
  return { version: 0, passwortManager: "", gruppen: [...LINKS_STANDARD_GRUPPEN],
    eintraege: LINKS_START.map(([gruppe, name, url, symbol, benutzer, notiz], i) => ({ id: createHash("sha256").update("start-" + i).digest("hex").slice(0, 12), gruppe, name, url, symbol, benutzer, notiz })),
    geaendert: null, geaendertVon: null };
}
export function linksAnsicht(A) {   // noch nichts gespeichert → Startbelegung (vorgabe: true, Version 0); gespeichert wird erst beim ersten Speichern
  const l = A.links();
  if (!l || typeof l !== "object" || !Array.isArray(l.eintraege)) return { ...linksStandard(), vorgabe: true };
  return { version: Number.isInteger(l.version) ? l.version : 0, passwortManager: typeof l.passwortManager === "string" ? l.passwortManager : "", gruppen: Array.isArray(l.gruppen) ? l.gruppen : [], eintraege: l.eintraege, geaendert: l.geaendert || null, geaendertVon: l.geaendertVon || null, vorgabe: false };
}
// Adresse prüfen: nur https:, http:, mailto:. Kein Leer-/Steuerzeichen irgendwo (auch nicht davor), keine Zugangsdaten in der Adresse.
export function linkAdresse(u, { nurHttps = false } = {}) {
  if (typeof u !== "string") return null;
  if (u.length === 0 || u.length > LINKS_URL_MAX || /\s/.test(u) || LINKS_STEUER.test(u) || u.includes("\u200d")) return null;
  const muster = nurHttps ? /^https:\/\/[^/?#]/i : /^(https?:\/\/[^/?#]|mailto:[^?#\s])/i;
  if (!muster.test(u)) return null;
  let x; try { x = new URL(u); } catch { return null; }
  if (!["https:", "http:", "mailto:"].includes(x.protocol) || (nurHttps && x.protocol !== "https:")) return null;
  if (x.protocol !== "mailto:" && (x.username || x.password || !x.hostname)) return null;
  if (x.protocol === "mailto:") { try { if (!/^[^@\s]+@[^@\s]+$/.test(decodeURIComponent(x.pathname))) return null; } catch { return null; } }   // kaputte %-Folgen: ungültig statt Fehler
  return u;
}
const linkText = (t, max, pflicht, name) => {
  if (t == null) t = "";
  if (typeof t !== "string") return { fehler: name + ": nur Text erlaubt" };
  t = t.trim();
  if (LINKS_STEUER.test(t)) return { fehler: name + ": keine Steuerzeichen erlaubt" };
  if (pflicht && !t) return { fehler: name + " fehlt" };
  if (t.length > max) return { fehler: name + ": höchstens " + max + " Zeichen" };
  return { wert: t };
};
// Ganze Sammlung speichern. b = { version, passwortManager, eintraege: [ { id?, gruppe, name, url, symbol, benutzer, notiz } ] }.
// Konflikt: stimmt die Version nicht mit der gespeicherten überein (anderes Gerät war schneller), wird NICHTS geschrieben (409 + aktueller Stand).
export function linksSpeichern(A, b, admin, jetzt = Date.now()) {
  const fehl = (grund, code = 400) => ({ ok: false, code, grund });
  if (!b || typeof b !== "object" || Array.isArray(b)) return fehl("Fehlerhafte Anfrage");
  if (!Number.isInteger(b.version) || b.version < 0) return fehl("Version fehlt");
  const alt = linksAnsicht(A);
  if (b.version !== alt.version) return { ok: false, code: 409, grund: "Die Links wurden inzwischen auf einem anderen Gerät geändert – der aktuelle Stand ist geladen, bitte noch einmal versuchen.", aktuell: alt };
  if (!Array.isArray(b.eintraege)) return fehl("Einträge fehlen");
  if (b.eintraege.length > LINKS_MAX) return fehl("Höchstens " + LINKS_MAX + " Einträge");
  let pm = "";
  if (b.passwortManager != null && b.passwortManager !== "") {
    pm = linkAdresse(b.passwortManager, { nurHttps: true });
    if (!pm) return fehl("Passwort-Manager: bitte eine https-Adresse eintragen (chrome:// oder edge:// lassen sich aus einer Webseite nicht öffnen)");
  }
  const ids = new Set(), gruppen = [], eintraege = [];
  for (const e of b.eintraege) {
    if (!e || typeof e !== "object" || Array.isArray(e)) return fehl("Fehlerhafter Eintrag");
    const g = linkText(e.gruppe, LINKS_GRUPPE_MAX, true, "Gruppe"), n = linkText(e.name, LINKS_NAME_MAX, true, "Name"),
      bn = linkText(e.benutzer, LINKS_BENUTZER_MAX, false, "Benutzername"), no = linkText(e.notiz, LINKS_NOTIZ_MAX, false, "Notiz"), sy = linkText(e.symbol, LINKS_SYMBOL_MAX, false, "Symbol");
    for (const t of [g, n, bn, no, sy]) if (t.fehler) return fehl(t.fehler);
    const url = linkAdresse(e.url);
    if (!url) return fehl("Adresse ungültig bei „" + n.wert + "“: erlaubt sind nur https://, http:// und mailto: (ohne Leerzeichen)");
    let id = typeof e.id === "string" && LINKS_ID.test(e.id) ? e.id : null;
    if (e.id != null && e.id !== "" && !id) return fehl("Fehlerhafte Kennung");
    if (!id) do { id = randomBytes(6).toString("hex"); } while (ids.has(id));
    if (ids.has(id)) return fehl("Doppelte Kennung");
    ids.add(id);
    if (!gruppen.includes(g.wert)) gruppen.push(g.wert);
    eintraege.push({ id, gruppe: g.wert, name: n.wert, url, symbol: sy.wert, benutzer: bn.wert, notiz: no.wert });
  }
  if (gruppen.length > LINKS_GRUPPEN_MAX) return fehl("Höchstens " + LINKS_GRUPPEN_MAX + " Gruppen");
  const neu = { version: alt.version + 1, passwortManager: pm, gruppen, eintraege, geaendert: new Date(jetzt).toISOString(), geaendertVon: admin || null };
  A.linksSchreiben(neu);
  return { ok: true, links: { ...neu, vorgabe: false } };
}
export function linksBremse(jetzt = () => Date.now()) {   // höchstens 60 Speichervorgänge je 10 Minuten
  let zeiten = [];
  return { erlaubt() { zeiten = zeiten.filter((t) => jetzt() - t < 600e3); if (zeiten.length >= 60) return false; zeiten.push(jetzt()); return true; } };
}

// ---------- HTTP: /admin/… ----------
export function adminHandler(kontoAbl, A, opts = {}) {
  const br = opts.bremse || bremse();
  const wurzel = opts.wurzel;
  const mailBremse = opts.mailBremse || mailTestBremse();
  const dcBremse = opts.discordBremse || discordTestBremse();
  const lkBremse = opts.linksBremse || linksBremse();
  const dcSende = opts.discordSende || discordSenden;   // nur Tests speisen eine eigene Funktion ein
  const rl = opts.rangliste || null;   // { ablage, plan (Objekt oder Funktion), jetzt? } – Wochen-Rangliste (server/rangliste.js)
  const rlPlan = () => (rl && typeof rl.plan === "function" ? rl.plan() : rl && rl.plan), rlJetzt = () => (rl && rl.jetzt ? rl.jetzt() : Date.now());
  let dcLaeuft = false;
  const sysAbfrage = opts.systemctl || systemctlStandard, sysCacheMs = opts.aufgabenCacheMs ?? 30000;   // systemctl höchstens alle 30 s fragen
  let sysCache = null;
  const sysd = async (j) => { if (sysCache && j - sysCache.t < sysCacheMs) return sysCache.w; const w = await systemdLesen(sysAbfrage); sysCache = { t: j, w }; return w; };
  const sicher = !!opts.sicher, schluessel = opts.schluessel || "";
  const KOPF = { "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };
  const antw = (res, code, obj, kopf = {}) => sende(res, code, obj, { ...KOPF, ...kopf });
  return async function admin(req, res) {
    const url = req.url.split("?")[0];
    if (url !== "/admin" && !url.startsWith("/admin/")) return false;
    if (!adminZugang(req, schluessel)) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Nicht gefunden"); return true; }
    if (url === "/admin") { res.writeHead(301, { Location: "/admin/", ...KOPF }).end(); return true; }
    if (!url.startsWith("/admin/api/")) { opts.beiStatisch?.(res, KOPF); return false; }   // Oberfläche: statische Dateien
    const ip = ipVon(req), weg = url.slice("/admin/api/".length);
    try {
      if (req.method !== "GET" && req.headers["x-skaldenfeld"] !== "1") return antw(res, 403, { fehler: "Nicht erlaubt" }), true;
      const token = cookieWert(req, ADMIN_COOKIE);
      // --- Anmelden: Passwort + Code ---
      if ((weg === "anmelden" || weg === "einrichten") && req.method === "POST") {
        if (br.gesperrt(ip)) return antw(res, 429, { fehler: "Zu viele Fehlversuche – bitte 15 Minuten warten." }), true;
        const b = await koerper(req, 16 * 1024), name = nameNormal(b.name);
        if (!adminPasswortOk(A, name, b.passwort)) { br.fehlversuch(ip); return antw(res, 401, { fehler: "Name oder Passwort falsch." }), true; }
        const admins = A.admins(), a = admins[name];
        if (weg === "anmelden" && !a.totp) {   // Zwei-Faktor noch nicht eingerichtet: Geheimnis vorschlagen
          if (!a.totpNeu) { a.totpNeu = base32(randomBytes(20)); A.adminsSchreiben(admins); }
          return antw(res, 200, { einrichten: true, geheimnis: a.totpNeu, otpauth: otpauthUrl(name, a.totpNeu) }), true;
        }
        const geheim = weg === "einrichten" ? a.totpNeu : a.totp;
        if (weg === "einrichten" && (!geheim || a.totp)) return antw(res, 409, { fehler: "Zwei-Faktor ist schon eingerichtet – bitte normal anmelden." }), true;
        if (!b.code) return antw(res, 401, { fehler: "Bitte den 6-stelligen Code aus Google Authenticator eingeben.", codeNoetig: true }), true;
        const schritt = totpPruefen(geheim, b.code, Date.now(), a.letzterSchritt ?? -1);
        if (schritt === null) { br.fehlversuch(ip); return antw(res, 401, { fehler: "Code falsch oder abgelaufen.", codeNoetig: true }), true; }
        br.erfolg(ip);
        if (weg === "einrichten") { a.totp = a.totpNeu; a.totpNeu = null; }
        a.letzterSchritt = schritt; a.zuletzt = new Date().toISOString();
        A.adminsSchreiben(admins);
        return antw(res, 200, { name }, { "Set-Cookie": adminCookie(adminSitzungStarten(A, name), { sicher }) }), true;
      }
      if (weg === "abmelden" && req.method === "POST") {
        const s = A.sitzungen(); delete s[sha256(token || "")]; A.sitzungenSchreiben(s);
        return antw(res, 200, { ok: true }, { "Set-Cookie": adminCookie("", { sicher, loeschen: true }) }), true;
      }
      const admin = adminSitzung(A, token);
      if (weg === "ich" && req.method === "GET") return antw(res, admin ? 200 : 401, admin ? { name: admin } : { fehler: "Nicht angemeldet" }), true;
      if (!admin) return antw(res, 401, { fehler: "Nicht angemeldet" }), true;

      // --- Lesen ---
      if (req.method === "GET") {
        if (weg === "uebersicht") return antw(res, 200, uebersicht(kontoAbl, A, wurzel, opts)), true;
        if (weg === "spieler") return antw(res, 200, spielerListe(kontoAbl, A, wurzel)), true;
        if (weg === "meldungen") return antw(res, 200, { meldungen: [...A.meldungen()].sort((a, b) => (a.zuletzt < b.zuletzt ? 1 : -1)) }), true;
        if (weg === "meldungen/anhang" || weg === "meldungen/abbild") {
          const id = new URL(req.url, "http://x").searchParams.get("id") || "", a = A.anhang(id);
          if (!a) return antw(res, 404, { fehler: "Kein Anhang" }), true;
          if (weg === "meldungen/anhang") return antw(res, 200, { spur: a.spur || [], lage: a.lage || null, abbild: a.abbild ? { kodierung: a.abbild.kodierung, kb: Math.max(1, Math.round(a.abbild.daten.length / 1024)) } : null }), true;
          if (!a.abbild) return antw(res, 404, { fehler: "Kein Spielstand-Abbild" }), true;
          return antw(res, 200, a.abbild, { "Content-Disposition": 'attachment; filename="skaldenfeld-abbild-' + id + '.json"' }), true;
        }
        if (weg === "extern") return antw(res, 200, externStatus(A)), true;   // Schlüssel nur für angemeldete Admins
        if (weg === "social-status") return antw(res, 200, statusAnsicht(A)), true;   // Tagesstand von Muse; nie der Schlüssel
        if (weg.startsWith("social") && opts.social) { if (await opts.social.admin(req, res, weg, admin, null, KOPF)) return true; }   // Social-Pakete (server/social.js)
        if (weg === "lokale-ki") return antw(res, 200, opts.lokaleKi ? opts.lokaleKi() : { leer: true }), true;   // Auslastung der KI-Rechner (server/ki-status.js)
        if (weg === "server") return antw(res, 200, serverStatus(wurzel, opts)), true;
        if (weg === "laeufe") return antw(res, 200, { laeufe: opts.laeufe ? opts.laeufe.liste() : [] }), true;   // Testläufe zum Mitschauen (server/lauf.js)
        if (weg === "statistik") {   // Besucher-Statistik (server/statistik.js), Beschreibung in ADMIN-API.md
          const q = new URL(req.url, "http://x").searchParams;
          return antw(res, 200, opts.statistik ? { ...opts.statistik.auswertung({ tage: q.get("tage"), bereich: q.get("bereich") }), imSpiel: imSpielListe(kontoAbl, A) } : { leer: true, fehler: "Statistik nicht aktiv" }), true;
        }
        if (weg === "spielzeiten") {   // Spielzeiten eines Spielers (Wärmekarte, Tage, Sitzungen), siehe ADMIN-API.md
          const q = new URL(req.url, "http://x").searchParams, n = nameNormal(q.get("name"));
          if (!Object.hasOwn(kontoAbl.konten(), n)) return antw(res, 404, { fehler: "Spieler nicht gefunden" }), true;
          return antw(res, 200, spielzeiten(A, n, Date.now())), true;
        }
        if (weg === "aufgaben") { const j = Date.now(); return antw(res, 200, aufgabenAnsicht(A, wurzel, opts, j, await sysd(j))), true; }   // Kasten „Aufgaben“
        if (weg === "discord/karte") {   // Tageskarte als Bild für die Vorschau: nur web/bilder/neu/tag-JJJJ-MM-TT.(jpg|png)
          const k = karteLesen(wurzel, new URL(req.url, "http://x").searchParams.get("tag") || "");
          if (!k) return antw(res, 404, { fehler: "Keine Tageskarte" }), true;
          res.writeHead(200, { "Content-Type": k.typ, "Content-Length": k.daten.length, "Cache-Control": "no-store", ...KOPF }).end(k.daten);
          return true;
        }
        if (weg === "discord") return antw(res, 200, discordAnsicht(A, wurzel, Date.now(), rl)), true;   // nie die Webhook-Adresse, nur webhookGesetzt
        if (weg === "rangliste") return rl ? antw(res, 200, ranglisteAdminAnsicht(rl.ablage, rlPlan(), rlJetzt(), kontoLandFunktion(kontoAbl))) : antw(res, 404, { fehler: "Rangliste nicht aktiv" }), true;
        if (weg === "rechnungen") return antw(res, 200, { rechnungen: [] }), true;
        if (weg === "links") return antw(res, 200, linksAnsicht(A)), true;   // Link-Sammlung (nur Adressen, nie Passwörter)
        if (weg === "postfach/einstellungen") return antw(res, 200, mailEinstellungenAnsicht(A)), true;   // nie das Passwort, nur passwortGesetzt
        return antw(res, 404, { fehler: "Unbekannt" }), true;
      }
      // --- Ändern ---
      if (req.method !== "POST") return antw(res, 405, { fehler: "Nicht erlaubt" }), true;
      if (weg === "links") {   // ganze Sammlung speichern (Version gegen stilles Überschreiben), größerer Körper als sonst
        if (!lkBremse.erlaubt()) return antw(res, 429, { fehler: "Zu viele Änderungen – bitte ein paar Minuten warten." }), true;
        const r = linksSpeichern(A, await koerper(req, LINKS_KOERPER_MAX), admin);
        return r.ok ? antw(res, 200, r.links) : antw(res, r.code, { fehler: r.grund, ...(r.aktuell ? { aktuell: r.aktuell } : {}) }), true;
      }
      const b = await koerper(req, 16 * 1024);
      const gibt = () => !!kontoAbl.konten()[nameNormal(b.name)];
      const ergebnis = (r) => antw(res, r.ok ? 200 : r.code || 400, r.ok ? r : { fehler: r.grund });
      if (weg === "spieler/anlegen") {
        if (gibt()) return antw(res, 409, { fehler: "Den Namen gibt es schon." }), true;
        const r = kontoAnlegen(kontoAbl, b.name, b.passwort);
        return ergebnis(r.ok ? { ok: true, name: r.name } : { ok: false, code: 400, grund: r.grund }), true;
      }
      if (weg === "spieler/passwort") {
        if (!gibt()) return antw(res, 404, { fehler: "Spieler nicht gefunden" }), true;
        if (String(b.passwort || "").length < PASSWORT_MIN) return antw(res, 400, { fehler: "Passwort: mindestens " + PASSWORT_MIN + " Zeichen" }), true;
        const r = kontoAnlegen(kontoAbl, b.name, b.passwort);
        return ergebnis(r.ok ? { ok: true } : { ok: false, code: 400, grund: r.grund }), true;
      }
      if (weg === "spieler/sperren") return ergebnis(kontoSperren(kontoAbl, b.name, !!b.gesperrt)), true;
      if (weg === "spieler/abmelden") {
        if (!gibt()) return antw(res, 404, { fehler: "Spieler nicht gefunden" }), true;
        return ergebnis({ ok: true, abgemeldet: alleAbmelden(kontoAbl, b.name) }), true;
      }
      if (weg === "spieler/neue-sperren") return antw(res, 200, neueSperren(kontoAbl, A, b.namen)), true;
      if (weg === "spieler/test") return ergebnis(testKontoSetzen(kontoAbl, b.name, !!b.test)), true;
      if (weg === "spieler/alpha") return ergebnis(alphaSetzen(kontoAbl, b.name, !!b.alpha)), true;
      if (weg === "spieler/schenken") return ergebnis(geschenkSetzen(kontoAbl, b.name, b.bis === null ? null : b.bis, b.grund, admin)), true;
      if (weg === "social/discord" && opts.social) {   // Social-Paket über den Webhook posten: nur hier (angemeldeter Admin), nur auf Knopfdruck, kein Zeitplan
        if (dcLaeuft) return antw(res, 429, { fehler: "Es läuft schon ein Versand – bitte kurz warten." }), true;
        dcLaeuft = true;
        try {
          const wh = A.discordWebhookLesen(), r = await opts.social.discordPosten(b, admin, dcSende);
          if (r.ok) { aufgabeLaufStumm(A, "discord", true, "Beitrag „" + r.titel + "“ gepostet (von Hand, " + admin + ")"); return antw(res, 200, { ok: true, dateien: r.dateien, ...opts.social.ansicht() }), true; }
          if (r.code === 502) aufgabeLaufStumm(A, "discord", false, "Beitrag: " + discordFehler(r, wh));
          return antw(res, r.code, { fehler: discordFehler(r, wh), ...(r.retryAfter ? { retryAfter: r.retryAfter } : {}) }), true;
        } finally { dcLaeuft = false; }
      }
      if (weg.startsWith("social/") && opts.social) { if (await opts.social.admin(req, res, weg, admin, b, KOPF)) return true; }   // Social-Pakete (server/social.js)
      if (weg === "social-status/schluessel") return antw(res, 200, statusSchluesselErzeugen(A)), true;   // Klartext nur in dieser Antwort; der alte ist sofort ungültig
      if (weg === "social-status/schluessel/aus") return antw(res, 200, statusSchluesselAus(A)), true;
      if (weg === "extern/erzeugen") return antw(res, 200, externErzeugen(A)), true;   // neuer Schlüssel, der alte ist sofort ungültig
      if (weg === "extern/aus") return antw(res, 200, externAusschalten(A)), true;
      if (weg === "postfach/einstellungen") {
        const r = mailEinstellungenSetzen(A, b, admin);
        return r.ok ? antw(res, 200, r.einstellungen) : antw(res, r.code, { fehler: r.grund }), true;
      }
      if (weg === "postfach/passwort") {
        const r = mailPasswortAendern(A, b.passwort);
        return r.ok ? antw(res, 200, { ok: true, passwortGesetzt: r.passwortGesetzt }) : antw(res, r.code, { fehler: r.grund }), true;
      }
      if (weg === "postfach/test") {
        if (!A.mailPasswortGesetzt()) return antw(res, 400, { fehler: "Kein Passwort hinterlegt" }), true;
        const bm = mailBremse.beginn();
        if (!bm.ok) return antw(res, 429, { fehler: bm.grund }), true;
        try {
          const r = await postfachTesten(A, opts.mailVerbindung || {});
          return r.ok ? antw(res, 200, { imap: r.imap, smtp: r.smtp, dauerMs: r.dauerMs }) : antw(res, r.code, { fehler: r.grund }), true;
        } finally { mailBremse.ende(); }
      }
      if (weg === "discord/einstellungen") {
        const r = discordEinstellungenSetzen(A, b);
        return r.ok ? antw(res, 200, discordAnsicht(A, wurzel, Date.now(), rl)) : antw(res, r.code, { fehler: r.grund }), true;
      }
      if (weg === "discord/webhook") {
        const r = discordWebhookAendern(A, b.url);
        return r.ok ? antw(res, 200, { ok: true, webhookGesetzt: r.webhookGesetzt }) : antw(res, r.code, { fehler: r.grund }), true;
      }
      if (weg === "discord/test" || weg === "discord/jetzt") {
        const url = A.discordWebhookLesen();
        if (!url) return antw(res, 400, { fehler: "Kein Webhook hinterlegt" }), true;
        if (weg === "discord/test" && !dcBremse.erlaubt()) return antw(res, 429, { fehler: "Zu viele Testnachrichten – bitte ein paar Minuten warten (höchstens 5 je 10 Minuten)." }), true;
        if (dcLaeuft) return antw(res, 429, { fehler: "Es läuft schon ein Versand – bitte kurz warten." }), true;
        dcLaeuft = true;
        try {
          if (weg === "discord/test") {
            const r = await dcSende(url, { content: DISCORD_TEST_TEXT, allowed_mentions: { parse: [] } }, []);
            return r && r.ok ? antw(res, 200, { ok: true }) : antw(res, 502, { fehler: discordFehler(r, url), retryAfter: (r && r.retryAfter) || 0 }), true;
          }
          const r = await discordPosten(A, { wurzel, sende: dcSende });   // setzt letzteVersion, aber NICHT letzterTag: 18:00 läuft trotzdem
          return r.ok ? antw(res, 200, { ok: true, gepostet: r.gepostet, versionen: r.versionen || [], ...discordAnsicht(A, wurzel, Date.now(), rl) }) : antw(res, 502, { fehler: discordFehler(r, url), retryAfter: r.retryAfter || 0 }), true;
        } finally { dcLaeuft = false; }
      }
      if (weg === "discord/wochenpost") {   // Wochen-Rangliste jetzt posten (setzt den Merker dieser Woche: der Montags-Lauf postet dann nicht noch einmal)
        if (!rl) return antw(res, 404, { fehler: "Rangliste nicht aktiv" }), true;
        const url = A.discordWebhookLesen();
        if (!url) return antw(res, 400, { fehler: "Kein Webhook hinterlegt" }), true;
        if (dcLaeuft) return antw(res, 429, { fehler: "Es läuft schon ein Versand – bitte kurz warten." }), true;
        dcLaeuft = true;
        try {
          const r = await wochenpostPosten(A, { quelle: rl, jetzt: rlJetzt(), sende: dcSende });
          if (!r.ok) { aufgabeLaufStumm(A, "discord", false, "Wochenpost: " + discordFehler(r, url)); return antw(res, 502, { fehler: discordFehler(r, url), retryAfter: r.retryAfter || 0 }), true; }
          if (!r.gepostet) return antw(res, 409, { fehler: "Die Vorwoche hatte keine Teilnehmer – es gibt nichts zu posten." }), true;
          aufgabeLaufStumm(A, "discord", true, "Wochenpost KW " + r.kw + " gepostet (von Hand, " + admin + ")");
          return antw(res, 200, { ok: true, gepostet: true, ...discordAnsicht(A, wurzel, Date.now(), rl) }), true;
        } finally { dcLaeuft = false; }
      }
      if (weg === "rangliste/entscheidung") {   // freigeben | sperren | zuruecksetzen, je Konto und Woche
        if (!rl) return antw(res, 404, { fehler: "Rangliste nicht aktiv" }), true;
        const r = entscheidungSetzen(rl.ablage, rlPlan(), b, admin, rlJetzt());
        return r.ok ? antw(res, 200, { ok: true, entscheidung: r.entscheidung, ...ranglisteAdminAnsicht(rl.ablage, rlPlan(), rlJetzt(), kontoLandFunktion(kontoAbl)) }) : antw(res, r.code, { fehler: r.grund }), true;
      }
      if (weg === "meldungen/status") {
        const r = meldungStatusSetzen(A, b.id, b.status);
        return r.ok ? antw(res, 200, { ok: true }) : antw(res, r.code, { fehler: r.grund }), true;
      }
      if (weg === "meldungen/kommentar") {
        const r = meldungKommentieren(A, b.id, b.text, admin);
        return r.ok ? antw(res, 200, { ok: true, kommentar: r.kommentar }) : antw(res, r.code, { fehler: r.grund }), true;
      }
      return antw(res, 404, { fehler: "Unbekannt" }), true;
    } catch (e) {
      return antw(res, e.code === 413 ? 413 : 400, { fehler: e.code === 413 ? "Zu groß" : "Fehlerhafte Anfrage" }), true;
    }
  };
}
