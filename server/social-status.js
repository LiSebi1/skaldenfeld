// Social-Status von außen (Muse): POST /api/extern/social-status mit Bearer-Schlüssel, Anzeige im Admin unter „📣 Kanäle“.
// Muse schickt täglich den Tagesstand von Instagram (Followerzahl, neue Follower, neue Kommentare, neue Nachrichten)
// und von YouTube (kanal "youtube": follower = Abonnenten, aufrufe, videos, neue Kommentare).
// Schnittstelle: server/ADMIN-API.md (Abschnitt „Social-Status“), Anleitung für Muse: server/MELDEN-FUER-MUSE.md.
//
// EIGENER Schlüssel, getrennt vom Melde-Schlüssel (extern.json) und vom Muse-Link (social-muse.json), einzeln widerrufbar.
// Ablage im Datenordner (nie im Web):
//   social-status-schluessel.json  { hash, an, erstellt }   NUR die SHA-256-Prüfsumme; der Klartext steht genau einmal in der Antwort
//                                                           von „erzeugen“ und wird nie gespeichert oder geloggt. Dateirechte 0600.
//   social-status.json             { eintraege: [ { datum, kanal, follower, neueFollower[], kommentare[], nachrichten[], empfangen } ],
//                                    verlauf: [ { datum, kanal, follower } ] }
//
// DATENSCHUTZ / SPEICHERDAUER: Namen, Kommentare und Nachrichten sind personenbezogen. Tageseinträge (neueFollower, kommentare,
// nachrichten) werden nach 90 Tagen gelöscht (täglich beim Planer, außerdem bei jedem Schreiben und Lesen). Nur die reine
// Followerzahl je Tag (ohne Namen/Texte) bleibt 2 Jahre (730 Tage) für die Kurve.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sende, koerper } from "./konto.js";

export const STATUS_GRENZEN = { koerper: 256 * 1024, liste: 500, name: 80, text: 2000, link: 500, follower: 10_000_000, aufrufe: 100_000_000_000, videos: 100_000, zukunftTage: 2, tageAufbewahren: 90, verlaufTage: 730 };
export const STATUS_KANAELE = ["instagram", "youtube"];
// YouTube: „follower“ = Abonnenten (Alias „abonnenten“ erlaubt); zusätzlich „aufrufe“ (Gesamtaufrufe des Kanals) und „videos“ (Anzahl Videos), beide optional
const ZUSATZ = { youtube: ["aufrufe", "videos"] };
const FALSCH_PRO_STUNDE = 30, POSTS_PRO_STUNDE = 60, TAG_MS = 864e5;
const sha256 = (s) => createHash("sha256").update(s).digest();

// ---------- Schlüssel (nur als SHA-256 gespeichert) ----------
export function statusSchluesselStatus(A) {
  const m = A.statusSchluessel();
  return { gesetzt: !!m.hash, an: !!(m.hash && m.an), erstellt: m.erstellt || null };   // nie Hash oder Klartext
}
export function statusSchluesselErzeugen(A, jetzt = Date.now()) {   // alter Schlüssel sofort ungültig; der neue steht NUR in dieser Antwort
  const schluessel = randomBytes(32).toString("base64url");
  A.statusSchluesselSchreiben({ hash: sha256(schluessel).toString("hex"), an: true, erstellt: new Date(jetzt).toISOString() });
  return { ...statusSchluesselStatus(A), schluessel };
}
export function statusSchluesselAus(A) {
  const m = A.statusSchluessel();
  if (m.hash) { m.an = false; A.statusSchluesselSchreiben(m); }
  return statusSchluesselStatus(A);
}
// „ok“ | „abgeschaltet“ (Schlüssel stimmt, ist aber aus) | „falsch“; Vergleich zeitkonstant über gleich lange Prüfsummen
export function statusSchluesselPruefen(A, versuch) {
  const m = A.statusSchluessel();
  if (!m.hash || typeof m.hash !== "string" || typeof versuch !== "string" || !versuch || versuch.length > 200) return "falsch";
  const soll = Buffer.from(m.hash, "hex"), ist = sha256(versuch);
  if (soll.length !== ist.length || !timingSafeEqual(soll, ist)) return "falsch";
  return m.an ? "ok" : "abgeschaltet";
}

// ---------- Eingabe prüfen ----------
// Steuerzeichen (außer Zeilenumbruch/Tab bei Texten) und Richtungs-/Zeilentrenner-Zeichen entfernen
const STEUER = new RegExp("[" + [[0, 8], [11, 12], [14, 31], [127, 159], [0x2028, 0x2029], [0x202A, 0x202E], [0x2066, 0x2069], [0x200B, 0x200F], [0xFEFF, 0xFEFF]].map(([a, b]) => String.fromCharCode(a) + "-" + String.fromCharCode(b)).join("") + "]", "g");
const einzeilig = (s) => s.replace(/[\r\n\t]+/g, " ").replace(STEUER, "").replace(/ {2,}/g, " ").trim();
const mehrzeilig = (s) => s.replace(/\r\n?/g, "\n").replace(STEUER, "").trim();
const tagGueltig = (t) => { if (typeof t !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return NaN; const ms = Date.parse(t + "T00:00:00Z"); return !isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === t ? ms : NaN; };
const heuteTag = (jetzt) => new Date(jetzt).toISOString().slice(0, 10);
export function instagramLink(roh) {
  if (typeof roh !== "string") return null;
  const s = roh.replace(STEUER, "").trim();
  if (!s || s.length > STATUS_GRENZEN.link) return null;
  let u; try { u = new URL(s); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  if (u.hostname !== "instagram.com" && u.hostname !== "www.instagram.com") return null;
  return u.href;
}
// Links zu YouTube-Kommentaren/Videos: nur https://(www.|m.)youtube.com oder https://youtu.be
export function youtubeLink(roh) {
  if (typeof roh !== "string") return null;
  const s = roh.replace(STEUER, "").trim();
  if (!s || s.length > STATUS_GRENZEN.link) return null;
  let u; try { u = new URL(s); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  if (!["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(u.hostname)) return null;
  return u.href;
}
export function statusPruefen(b, jetzt = Date.now()) {
  const G = STATUS_GRENZEN, f = (grund) => ({ ok: false, code: 400, grund });
  if (!b || typeof b !== "object" || Array.isArray(b)) return f("Anfrage fehlerhaft (JSON-Objekt erwartet)");
  const ms = tagGueltig(b.datum);
  if (isNaN(ms)) return f("datum fehlt oder ist ungültig (Format JJJJ-MM-TT, echtes Datum)");
  if (ms > Date.parse(heuteTag(jetzt) + "T00:00:00Z") + G.zukunftTage * TAG_MS) return f("datum liegt zu weit in der Zukunft (höchstens " + G.zukunftTage + " Tage)");
  if (ms < jetzt - G.verlaufTage * TAG_MS) return f("datum ist zu alt (höchstens 2 Jahre)");
  const kanal = b.kanal === undefined || b.kanal === null ? "instagram" : b.kanal;
  if (typeof kanal !== "string" || !STATUS_KANAELE.includes(kanal)) return f("kanal ist unbekannt (erlaubt: " + STATUS_KANAELE.join(", ") + ")");
  const zahl = kanal === "youtube" && b.follower === undefined && b.abonnenten !== undefined ? b.abonnenten : b.follower;
  if (typeof zahl !== "number" || !Number.isInteger(zahl) || zahl < 0 || zahl > G.follower) return f((kanal === "youtube" ? "follower (Abonnenten)" : "follower") + " muss eine ganze Zahl von 0 bis " + G.follower + " sein");
  const zusatz = {};
  for (const feld of ZUSATZ[kanal] || []) {
    if (b[feld] === undefined || b[feld] === null) continue;
    if (typeof b[feld] !== "number" || !Number.isInteger(b[feld]) || b[feld] < 0 || b[feld] > G[feld]) return f(feld + " muss eine ganze Zahl von 0 bis " + G[feld] + " sein");
    zusatz[feld] = b[feld];
  }
  const liste = (feld, felder) => {
    const roh = b[feld] === undefined || b[feld] === null ? [] : b[feld];
    if (!Array.isArray(roh)) return { fehler: feld + " muss eine Liste sein" };
    if (roh.length > G.liste) return { fehler: feld + " hat zu viele Einträge (höchstens " + G.liste + ")" };
    const aus = [];
    for (let i = 0; i < roh.length; i++) {
      const x = roh[i], wo = feld + "[" + i + "]";
      if (!x || typeof x !== "object" || Array.isArray(x)) return { fehler: wo + " muss ein Objekt sein" };
      const e = {};
      if (typeof x.name !== "string") return { fehler: wo + ".name fehlt (Text)" };
      e.name = einzeilig(x.name);
      if (!e.name) return { fehler: wo + ".name ist leer" };
      if (e.name.length > G.name) return { fehler: wo + ".name ist zu lang (höchstens " + G.name + " Zeichen)" };
      if (felder.includes("text")) {
        if (typeof x.text !== "string") return { fehler: wo + ".text fehlt (Text)" };
        e.text = mehrzeilig(x.text);
        if (e.text.length > G.text) return { fehler: wo + ".text ist zu lang (höchstens " + G.text + " Zeichen)" };
      }
      if (felder.includes("link")) {
        if (x.link === undefined || x.link === null || x.link === "") e.link = null;
        else {
          e.link = kanal === "youtube" ? youtubeLink(x.link) : instagramLink(x.link);
          if (!e.link) return { fehler: wo + ".link muss eine https://-Adresse auf " + (kanal === "youtube" ? "youtube.com, www.youtube.com, m.youtube.com oder youtu.be" : "instagram.com oder www.instagram.com") + " sein (höchstens " + G.link + " Zeichen)" };
        }
      }
      aus.push(e);
    }
    return { liste: aus };
  };
  const nf = liste("neueFollower", ["name"]); if (nf.fehler) return f(nf.fehler);
  const ko = liste("kommentare", ["name", "text", "link"]); if (ko.fehler) return f(ko.fehler);
  const na = liste("nachrichten", ["name", "text"]); if (na.fehler) return f(na.fehler);
  return { ok: true, eintrag: { datum: b.datum, kanal, follower: zahl, ...zusatz, neueFollower: nf.liste, kommentare: ko.liste, nachrichten: na.liste } };
}

// ---------- Ablage ----------
function lesen(A) {
  const s = A.socialStatus();
  return { eintraege: Array.isArray(s.eintraege) ? s.eintraege : [], verlauf: Array.isArray(s.verlauf) ? s.verlauf : [] };
}
// Löscht personenbezogene Tageseinträge nach 90 Tagen und Verlaufspunkte nach 730 Tagen; true, wenn etwas gelöscht wurde
export function statusAufraeumen(A, jetzt = Date.now()) {
  const s = lesen(A), G = STATUS_GRENZEN;
  const grenzeE = heuteTag(jetzt - G.tageAufbewahren * TAG_MS), grenzeV = heuteTag(jetzt - G.verlaufTage * TAG_MS);
  const e = s.eintraege.filter((x) => x && typeof x.datum === "string" && x.datum >= grenzeE);
  const v = s.verlauf.filter((x) => x && typeof x.datum === "string" && x.datum >= grenzeV);
  const geloescht = s.eintraege.length - e.length;
  if (geloescht || v.length !== s.verlauf.length) A.socialStatusSchreiben({ eintraege: e, verlauf: v });
  return { geloescht };
}
export function statusAufnehmen(A, eintrag, jetzt = Date.now()) {
  const s = lesen(A), gleich = (x) => x.datum === eintrag.datum && x.kanal === eintrag.kanal;
  const ersetzt = s.eintraege.some(gleich) || s.verlauf.some(gleich);
  s.eintraege = s.eintraege.filter((x) => !gleich(x)); s.verlauf = s.verlauf.filter((x) => !gleich(x));
  s.eintraege.push({ ...eintrag, empfangen: new Date(jetzt).toISOString() });
  s.verlauf.push({ datum: eintrag.datum, kanal: eintrag.kanal, follower: eintrag.follower, ...(eintrag.aufrufe !== undefined ? { aufrufe: eintrag.aufrufe } : {}), ...(eintrag.videos !== undefined ? { videos: eintrag.videos } : {}) });
  s.eintraege.sort((a, b) => (a.datum < b.datum ? 1 : -1)); s.verlauf.sort((a, b) => (a.datum < b.datum ? -1 : 1));
  A.socialStatusSchreiben(s);
  statusAufraeumen(A, jetzt);   // ein zu alter Tag behält so höchstens seine Followerzahl
  return { ok: true, datum: eintrag.datum, kanal: eintrag.kanal, ersetzt };
}
// Ansicht für den Admin: Schlüssel-Stand (ohne Schlüssel!), je Kanal die Tage (neueste zuerst) und die Kurve der letzten 30 Tage
export function statusAnsicht(A, jetzt = Date.now()) {
  statusAufraeumen(A, jetzt);
  const s = lesen(A), von = heuteTag(jetzt - 29 * TAG_MS), kanaele = {};
  for (const k of STATUS_KANAELE) {
    const tage = s.eintraege.filter((x) => x.kanal === k);
    kanaele[k] = { tage, kurve: s.verlauf.filter((x) => x.kanal === k && x.datum >= von).map((x) => ({ datum: x.datum, follower: x.follower, ...(x.aufrufe !== undefined ? { aufrufe: x.aufrufe } : {}), ...(x.videos !== undefined ? { videos: x.videos } : {}) })) };
  }
  return { schluessel: statusSchluesselStatus(A), kanaele, tageAufbewahren: STATUS_GRENZEN.tageAufbewahren };
}
// Beim Start und danach einmal täglich; der Zeitgeber hält den Prozess nicht am Leben
export function statusAufraeumenPlanen(A, { jetzt = () => Date.now(), intervallMs = TAG_MS } = {}) {
  const lauf = () => { try { return statusAufraeumen(A, jetzt()); } catch (e) { console.error("Social-Status aufräumen:", e.message); return null; } };
  lauf();
  const t = setInterval(lauf, intervallMs); t.unref?.();
  return t;
}

// ---------- Bremse ----------
// Falsche Schlüssel: höchstens 30 je Adresse und Stunde; Meldungen: höchstens 60 je Stunde
export function statusBremse(jetzt = () => Date.now()) {
  let treffer = []; const falsch = new Map();
  const frisch = (l) => l.filter((t) => jetzt() - t < 3600e3);
  return {
    erlaubt() { treffer = frisch(treffer); if (treffer.length >= POSTS_PRO_STUNDE) return false; treffer.push(jetzt()); return true; },
    gesperrt(ip) { const l = frisch(falsch.get(ip) || []); falsch.set(ip, l); return l.length >= FALSCH_PRO_STUNDE; },
    fehlversuch(ip) { const l = frisch(falsch.get(ip) || []); l.push(jetzt()); falsch.set(ip, l); },
  };
}
const ipVon = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?";

// ---------- HTTP: POST /api/extern/social-status ----------
export function statusHandler(A, opts = {}) {
  const br = opts.bremse || statusBremse(), jetzt = opts.jetzt || (() => Date.now());
  return async function status(req, res) {
    if (req.url.split("?")[0] !== "/api/extern/social-status") return false;
    if (req.method !== "POST") return sende(res, 405, { fehler: "Nur POST" }), true;
    const ip = ipVon(req);
    if (br.gesperrt(ip)) return sende(res, 429, { fehler: "Zu viele Fehlversuche – bitte später nochmal." }), true;
    const m = /^Bearer\s+(\S+)\s*$/i.exec(String(req.headers.authorization || ""));
    const stand = statusSchluesselPruefen(A, m ? m[1] : "");
    if (stand === "falsch") { br.fehlversuch(ip); return sende(res, 401, { fehler: "Schlüssel fehlt oder ist falsch" }), true; }
    if (stand === "abgeschaltet") return sende(res, 403, { fehler: "Der Social-Status ist ausgeschaltet" }), true;
    try {
      const b = await koerper(req, STATUS_GRENZEN.koerper);
      if (!br.erlaubt()) return sende(res, 429, { fehler: "Zu viele Meldungen (höchstens " + POSTS_PRO_STUNDE + " je Stunde)" }), true;
      const p = statusPruefen(b, jetzt());
      if (!p.ok) return sende(res, p.code, { fehler: p.grund }), true;
      return sende(res, 200, statusAufnehmen(A, p.eintrag, jetzt())), true;
    } catch (e) {
      return sende(res, e.code === 413 ? 413 : 400, { fehler: e.code === 413 ? "Zu groß (höchstens 256 KB)" : "Fehlerhafte Anfrage (JSON erwartet)" }), true;
    }
  };
}
