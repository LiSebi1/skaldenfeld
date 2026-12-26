// Tägliche Discord-Zusammenfassung der Spieler-Neuigkeiten (src/daten/neuigkeiten.json) – nur Node-Bordmittel.
// Der Server postet jeden Tag um 18:00 (Europe/Vienna) alles, was seit dem letzten Post dazugekommen ist, per Webhook in #neuigkeiten.
// Gibt es nichts Neues, wird nichts gepostet. Die Webhook-Adresse liegt GETRENNT in der Ablage (discord-webhook.json, 0600) und
// taucht nie in Antworten, Logs oder Fehlertexten auf. Ablage und Admin-Routen: server/admin.js, Beschreibung: server/ADMIN-API.md.
//
// Neuigkeiten-Einträge dürfen ein Feld `bilder: ["web/bilder/neu/<datei>.jpg", …]` haben (Pfad relativ zum Projektordner, nur unter web/).
// Höchstens 4 Bilder (neueste zuerst) gehen als Dateianhänge mit; das erste erscheint groß im ersten Embed.

import https from "node:https";
import http from "node:http";
import { randomBytes } from "node:crypto";
import { readFileSync, statSync, realpathSync } from "node:fs";
import { join, resolve, sep, basename, extname } from "node:path";
import * as HF from "../src/logik/herausforderung.js";
import { wochenpostDaten } from "./rangliste.js";

export const SPIEL_URL = "https://spiel.skaldenfeld.com";
export const FARBE = 0xE8B04A;
export const MAX_BILDER = 4;
export const MAX_BILD_BYTES = 8 * 1024 * 1024;
export const ZEITLIMIT_MS = 15000;
// Dateigrenze für Webhooks: gilt je Datei, nicht für die ganze Nachricht. Laut Discord-Doku („Uploading Files“ und Änderungsliste vom 3. September 2026)
// 20 MiB für alle, auch für Webhooks; Server mit Boost dürfen mehr. Vorher waren es 10 MiB. Ändert Discord das wieder, nur diese Zahl anpassen.
export const WEBHOOK_DATEI_MAX = 20 * 1024 * 1024;
export const NACHRICHT_MAX = 2000;   // Zeichen im Text einer Nachricht (content)
export const STANDARD_UHRZEIT = "18:00";
const BILD_TYPEN = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };
const GESAMT_MAX = 6000, BESCHREIBUNG_MAX = 4096, TITEL_MAX = 256, EMBEDS_MAX = 10;
const PUNKT_MAX = 350;

// ---------- Webhook-Adresse ----------
// Nur https://discord.com/api/webhooks/<Zahl>/<Token> (auch discordapp.com, ptb. und canary.); alles andere (http, fremde Hosts, Anhängsel) wird abgelehnt
const WEBHOOK = /^https:\/\/(?:(?:ptb|canary)\.)?(?:discord|discordapp)\.com\/api\/webhooks\/\d{1,25}\/[A-Za-z0-9_-]{1,200}$/;
export const webhookPruefen = (url) => typeof url === "string" && url.length <= 400 && WEBHOOK.test(url);
export const uhrzeitPruefen = (u) => typeof u === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(u);

// ---------- Wiener Zeit (Sommerzeit inklusive) ----------
const WIEN = new Intl.DateTimeFormat("de-AT", { timeZone: "Europe/Vienna", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export function wienZeit(ms) {
  const t = {};
  for (const p of WIEN.formatToParts(new Date(ms))) t[p.type] = p.value;
  return { datum: t.year + "-" + t.month + "-" + t.day, std: Number(t.hour) % 24, min: Number(t.minute) };
}
// „2026-12-18“ + „21:27“ (Wiener Wanduhr) → Unix-Millisekunden; NaN bei ungültiger Eingabe
export function wienZuMs(datum, uhrzeit = "00:00") {
  const d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(datum || "")), u = /^(\d\d):(\d\d)$/.exec(String(uhrzeit || ""));
  if (!d || !u) return NaN;
  const t = Date.UTC(+d[1], +d[2] - 1, +d[3], +u[1], +u[2]);
  const versatz = (ms) => { const w = wienZeit(ms), [J, M, T] = w.datum.split("-").map(Number); return Date.UTC(J, M - 1, T, w.std, w.min) - Math.floor(ms / 60000) * 60000; };
  let r = t - versatz(t); r = t - versatz(r);
  return r;
}
const deutschesDatum = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(iso || "")); return m ? m[3] + "." + m[2] + "." + m[1] : String(iso || ""); };

// ---------- Versionen und Auswahl ----------
export function versionVergleich(a, b) {
  const x = String(a || "").split(".").map((n) => parseInt(n, 10) || 0), y = String(b || "").split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length, 3); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; }
  return 0;
}
// Frisch von der Platte (die Datei wird per git aktualisiert); bei Fehler leer
export function neuigkeitenLesen(wurzel) {
  try {
    const j = JSON.parse(readFileSync(join(wurzel, "src", "daten", "neuigkeiten.json"), "utf8"));
    return (Array.isArray(j.versionen) ? j.versionen : []).filter((e) => e && typeof e === "object" && typeof e.version === "string");
  } catch { return []; }
}
// Was ist neu? Mit letzteVersion: alle Einträge mit größerer Version. Noch nie gepostet: alles der letzten 24 Stunden (Wiener Zeit aus datum + uhrzeit).
// Ergebnis neueste Version zuerst.
export function auswahl(eintraege, { letzteVersion = null, jetzt = Date.now() } = {}) {
  const treffer = eintraege.filter((e) => {
    if (letzteVersion) return versionVergleich(e.version, letzteVersion) > 0;
    const ms = wienZuMs(e.datum, e.uhrzeit || "00:00");
    return ms >= jetzt - 24 * 3600e3 && ms <= jetzt + 3600e3;
  });
  return treffer.sort((a, b) => versionVergleich(b.version, a.version));
}

// ---------- Nachricht ----------
const ARTEN = [["neu", "✨ Neu"], ["verbessert", "🔧 Verbessert"], ["behoben", "🐞 Behoben"]];
const kuerzen = (t, max) => { t = String(t == null ? "" : t).replace(/\s+/g, " ").trim(); return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t; };
// eintraege: neueste Version zuerst. Ein Embed je Tag. bildNamen: Dateinamen der Anhänge (das erste wird als großes Bild im ersten Embed gezeigt).
export function nachrichtBauen(eintraege, { datum = null, bildNamen = [] } = {}) {
  const tage = [];
  for (const e of eintraege) {
    const schluessel = typeof e.datum === "string" && e.datum ? e.datum : datum || "";
    let tag = tage.find((t) => t.schluessel === schluessel);
    if (!tag) tage.push(tag = { schluessel, bloecke: [] });
    const punkte = [];
    for (const [feld, marke] of ARTEN) if (Array.isArray(e[feld])) for (const t of e[feld]) { const k = kuerzen(t, PUNKT_MAX); if (k) punkte.push(marke.replace(/^(\S+) (.*)$/, "$1 **$2:**") + " " + k); }
    tag.bloecke.push({ kopf: "**v" + kuerzen(e.version, 20) + (e.titel ? " · " + kuerzen(e.titel, 120) : "") + "**", punkte });
  }
  const NOTIZ_MAX = 100, LINK = "🧪 Alpha-Test · ▶ Jetzt spielen: " + SPIEL_URL;
  const reserve = NOTIZ_MAX + LINK.length + 8, budget = GESAMT_MAX - 100 - reserve;
  let verbraucht = 0, weggelassen = 0, voll = false;
  const embeds = [];
  for (const tag of tage) {
    const titel = kuerzen("📜 Neu in Skaldenfeld" + (tag.schluessel ? " – " + deutschesDatum(tag.schluessel) : ""), TITEL_MAX);
    const zeilen = []; let laenge = 0;
    for (const b of tag.bloecke) {
      let kopfDrin = false;
      for (const p of b.punkte.length ? b.punkte : [null]) {
        if (voll || embeds.length >= EMBEDS_MAX) { if (p !== null) weggelassen++; voll = true; continue; }
        const kopf = kopfDrin ? "" : (zeilen.length ? "\n" : "") + b.kopf + "\n";
        const dazu = kopf.length + (p === null ? 0 : p.length + 1);
        if (laenge + dazu > BESCHREIBUNG_MAX - reserve || verbraucht + (zeilen.length ? 0 : titel.length) + dazu > budget) { voll = true; if (p !== null) weggelassen++; continue; }
        if (!zeilen.length) verbraucht += titel.length;
        if (!kopfDrin) { zeilen.push(kopf.replace(/\n$/, "")); kopfDrin = true; laenge += kopf.length; verbraucht += kopf.length; }
        if (p !== null) { zeilen.push(p); laenge += p.length + 1; verbraucht += p.length + 1; }
      }
    }
    if (zeilen.length) embeds.push({ title: titel, description: zeilen.join("\n"), color: FARBE });
    if (voll && embeds.length >= EMBEDS_MAX) break;
  }
  if (!embeds.length) embeds.push({ title: "📜 Neu in Skaldenfeld", description: "", color: FARBE });
  const letztes = embeds[embeds.length - 1];
  const notiz = weggelassen > 0 ? "… und " + weggelassen + (weggelassen === 1 ? " weitere Änderung" : " weitere Änderungen") + " – alles im Spiel unter 📜 Neuigkeiten" : "";
  letztes.description = (letztes.description ? letztes.description + "\n\n" : "") + (notiz ? notiz + "\n\n" : "") + LINK;
  if (bildNamen[0]) embeds[0].image = { url: "attachment://" + bildNamen[0] };
  return { allowed_mentions: { parse: [] }, embeds };
}
export const nachrichtGroesse = (payload) => (payload.embeds || []).reduce((s, e) => s + String(e.title || "").length + String(e.description || "").length, 0);

// ---------- Bilder ----------
// Bis zu MAX_BILDER Dateien aus den Einträgen (neueste zuerst). Pfade nur unter web/, ohne „..“, nicht absolut, nur bekannte Endungen,
// höchstens 8 MB, innerhalb des Projektordners (auch nach Auflösen von Verknüpfungen). Fehlende/ungültige Dateien werden übersprungen.
export function bilderSammeln(eintraege, wurzel, max = MAX_BILDER) {
  const aus = [], gesehen = new Set(), namen = new Set();
  let basis; try { basis = realpathSync(resolve(wurzel)); } catch { return aus; }
  for (const e of eintraege) {
    for (const rel of Array.isArray(e.bilder) ? e.bilder : []) {
      if (aus.length >= max) return aus;
      if (typeof rel !== "string" || gesehen.has(rel)) continue;
      gesehen.add(rel);
      const teile = rel.replace(/\\/g, "/").split("/");
      if (teile.includes("..") || teile.includes("") || /^[A-Za-z]:|^\//.test(rel) || teile[0] !== "web" || rel.includes("\u0000")) continue;
      const typ = BILD_TYPEN[extname(rel).toLowerCase()];
      if (!typ) continue;
      try {
        const echt = realpathSync(join(basis, ...teile));
        if (!echt.startsWith(basis + sep)) continue;
        const st = statSync(echt);
        if (!st.isFile() || st.size > MAX_BILD_BYTES || st.size === 0) continue;
        let name = basename(rel).replace(/[^A-Za-z0-9._-]/g, "_");
        for (let n = 2; namen.has(name); n++) name = n + "-" + basename(rel).replace(/[^A-Za-z0-9._-]/g, "_");
        namen.add(name);
        aus.push({ name, pfad: rel, typ, daten: readFileSync(echt) });
      } catch { /* Datei fehlt: überspringen */ }
    }
  }
  return aus;
}

// ---------- Senden ----------
export function multipartBauen(payload, dateien, grenze = "----skaldenfeld" + randomBytes(12).toString("hex")) {
  const teile = [Buffer.from("--" + grenze + '\r\nContent-Disposition: form-data; name="payload_json"\r\nContent-Type: application/json\r\n\r\n' + JSON.stringify(payload) + "\r\n")];
  dateien.forEach((d, i) => {
    const name = String(d.name).replace(/[^A-Za-z0-9._-]/g, "_");
    teile.push(Buffer.from("--" + grenze + '\r\nContent-Disposition: form-data; name="files[' + i + ']"; filename="' + name + '"\r\nContent-Type: ' + (d.typ || "application/octet-stream") + "\r\n\r\n"));
    teile.push(d.daten, Buffer.from("\r\n"));
  });
  teile.push(Buffer.from("--" + grenze + "--\r\n"));
  return { grenze, koerper: Buffer.concat(teile) };
}
// Entfernt Webhook-Adresse und Token aus einem Text
function sauber(text, url) {
  let t = String(text == null ? "" : text).replace(/\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/g, "/api/webhooks/***");
  if (url) { t = t.split(url).join("***"); const tok = String(url).split("/").pop(); if (tok && tok.length > 3) t = t.split(tok).join("***"); }
  return t.replace(/\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/g, "/api/webhooks/***").replace(/[\r\n\u0000]+/g, " ").slice(0, 240);
}
// opts nur für Tests: { unverschluesselt: true, host, port, zeitlimit } – spricht dann per http mit einem lokalen Server; die Adressprüfung bleibt streng.
// Ergebnis (wirft nie): { ok: true } | { ok: false, status?, retryAfter?, grund }
export function senden(url, payload, dateien = [], opts = {}) {
  return new Promise((fertig) => {
    if (!webhookPruefen(url)) return fertig({ ok: false, grund: "Webhook-Adresse ungültig" });
    let aus = false, uhr = null;
    const ende = (r) => { if (aus) return; aus = true; clearTimeout(uhr); fertig(r); };
    try {
      const u = new URL(url), roh = dateien && dateien.length ? multipartBauen(payload, dateien) : null;
      const body = roh ? roh.koerper : Buffer.from(JSON.stringify(payload));
      const unv = opts.unverschluesselt === true, zl = opts.zeitlimit || ZEITLIMIT_MS;
      const req = (unv ? http : https).request({
        method: "POST", host: unv ? opts.host || "127.0.0.1" : u.hostname, port: unv ? opts.port : 443, path: u.pathname,
        headers: { Host: u.hostname, "Content-Type": roh ? "multipart/form-data; boundary=" + roh.grenze : "application/json", "Content-Length": body.length, "User-Agent": "Skaldenfeld-Neuigkeiten (https://skaldenfeld.com)" },
      }, (res) => {
        let s = ""; res.setEncoding("utf8");
        res.on("data", (c) => { if (s.length < 4096) s += c; });
        res.on("end", () => {
          let j = null; try { j = s ? JSON.parse(s) : null; } catch { /* kein JSON */ }
          if (res.statusCode >= 200 && res.statusCode < 300) return ende({ ok: true, status: res.statusCode });
          if (res.statusCode === 429) {
            const ra = Number(j && j.retry_after) || Number(res.headers["retry-after"]) || 0;
            return ende({ ok: false, status: 429, retryAfter: ra, grund: "Discord bremst (429)" + (ra ? " – bitte in " + Math.ceil(ra) + " s erneut versuchen" : "") });
          }
          ende({ ok: false, status: res.statusCode, grund: sauber("Discord hat abgelehnt (" + res.statusCode + ")" + (j && j.message ? ": " + j.message : ""), url) });
        });
        res.on("error", (e) => ende({ ok: false, grund: sauber(e.message, url) }));
      });
      uhr = setTimeout(() => { req.destroy(); ende({ ok: false, grund: "Zeitlimit (" + Math.round(zl / 1000) + " s)" }); }, zl);
      req.on("error", (e) => ende({ ok: false, grund: sauber("Verbindung fehlgeschlagen: " + e.message, url) }));
      req.end(body);
    } catch (e) { ende({ ok: false, grund: sauber(e.message, url) }); }
  });
}

// ---------- Tageskarte ----------
// Fertig gestaltetes Bild je Tag: web/bilder/neu/tag-JJJJ-MM-TT.jpg (oder .png), Datum = Wiener Datum des Posts.
export const KARTE_MUSTER = /^tag-\d{4}-\d{2}-\d{2}\.(jpg|png)$/;
export const KARTE_TAG = /^\d{4}-\d{2}-\d{2}$/;
export function karteLesen(wurzel, tag) {
  if (!KARTE_TAG.test(String(tag || ""))) return null;
  for (const ext of ["jpg", "png"]) {
    const rel = "web/bilder/neu/tag-" + tag + "." + ext;
    if (!KARTE_MUSTER.test(basename(rel))) continue;
    const b = bilderSammeln([{ bilder: [rel] }], wurzel, 1);
    if (b.length) return b[0];
  }
  return null;
}
export const anzahlNeuerungen = (eintraege) => eintraege.reduce((s, e) => s + ARTEN.reduce((t, [f]) => t + (Array.isArray(e[f]) ? e[f].filter((x) => kuerzen(x, 5)).length : 0), 0), 0);
// Mit Tageskarte: nur eine kurze Textzeile, die Karte kommt als erster Anhang (ohne Embed); Discord zeigt die Anhänge als Galerie
export function karteNachricht(eintraege) {
  const n = anzahlNeuerungen(eintraege);
  return { content: "📜 **Neu im Tal** – " + n + (n === 1 ? " Neuerung" : " Neuerungen") + " seit gestern · 🧪 Alpha-Test · ▶ " + SPIEL_URL, allowed_mentions: { parse: [] } };
}
export const KARTE_MAX_ANHAENGE = 3;   // Tageskarte + höchstens 2 weitere Bilder

// ---------- Verlauf (Admin „Kanäle“ → Vergangen) ----------
// discord.json → verlauf: Array, neueste zuerst, höchstens VERLAUF_MAX Einträge (der älteste fällt weg). Nie mit Webhook-Adresse; Fehlertexte kommen aus sauber().
//   { zeit, art: "tag", ok: true, versionen: [..], titel: [..], karte: "tag-JJJJ-MM-TT.jpg" | null, text }
//   { zeit, art: "tag", ok: false, fehler, versuche, zuletzt }      mehrere Fehlversuche desselben Tages = ein Eintrag
//   { zeit, art: "tag", ok: null, uebersprungen: true }              „nichts Neues“, höchstens einmal je Tag
//   { zeit, art: "woche", ok, kw, woche, text | fehler, versuche, zuletzt }
//   { zeit, art: "social", ok, paket, titel, von, text, dateien: [..], nochmals? | fehler, versuche, zuletzt }   Beitrag aus einem Social-Paket (von Hand)
// Testnachrichten gehören nicht hinein (sie laufen gar nicht durch discordPosten).
export const VERLAUF_MAX = 60;
export const VERLAUF_TEXT_MAX = 1500;
const textKurz = (t, max = VERLAUF_TEXT_MAX) => { t = String(t == null ? "" : t).replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim(); return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t; };
// Der Text, den Discord zeigt: Textzeile (mit Tageskarte) bzw. Titel + Beschreibung der Embeds
export const payloadText = (p) => textKurz(p && p.content ? p.content : ((p && p.embeds) || []).map((e) => [e.title, e.description].filter(Boolean).join("\n")).join("\n\n"));
// Fehlertext für den Verlauf: auch der Rest „/api/webhooks/***“ entfällt, damit in discord.json nie ein Webhook-Pfad steht
const fehlerVerlauf = (g) => String(g).replace(/\/api\/webhooks\/\*\*\*/g, "(Webhook-Adresse)");
const verlaufTag = (iso) => { const ms = Date.parse(iso); return Number.isFinite(ms) ? wienZeit(ms).datum : ""; };
// Reine Funktion: liefert die neue Liste (ändert die alte nicht)
export function verlaufNeu(liste, eintrag) {
  const alt = Array.isArray(liste) ? liste.slice() : [], tag = verlaufTag(eintrag.zeit);
  const gleiche = (e) => e && e.art === eintrag.art && verlaufTag(e.zeit) === tag && (eintrag.art !== "woche" || e.woche === eintrag.woche) && (eintrag.art !== "social" || e.paket === eintrag.paket);
  if (eintrag.ok === false) {
    const i = alt.findIndex((e) => gleiche(e) && e.ok === false);
    if (i >= 0) { alt[i] = { ...alt[i], fehler: eintrag.fehler, versuche: (Number(alt[i].versuche) || 1) + 1, zuletzt: eintrag.zeit }; return alt; }
    eintrag = { ...eintrag, versuche: 1 };
  } else if (eintrag.uebersprungen) {
    if (alt.some((e) => gleiche(e) && e.uebersprungen)) return alt;
  }
  return [eintrag, ...alt].slice(0, VERLAUF_MAX);
}
const mitVerlauf = (c, eintrag) => ({ ...c, verlauf: verlaufNeu(c.verlauf, eintrag) });

// ---------- Zusammenstellen, Vorschau, Posten ----------
// Alles, was jetzt gepostet würde (ohne zu senden): { eintraege, payload, bilder, karte, tag }
export function zusammenstellen(A, { wurzel, jetzt = Date.now() }) {
  const c = A.discord(), tag = wienZeit(jetzt).datum;
  const eintraege = auswahl(neuigkeitenLesen(wurzel), { letzteVersion: c.letzteVersion, jetzt });
  if (!eintraege.length) return { eintraege, payload: null, bilder: [], karte: karteLesen(wurzel, tag) ? true : false, tag };
  const karte = karteLesen(wurzel, tag);
  if (karte) {
    const weitere = bilderSammeln(eintraege, wurzel, KARTE_MAX_ANHAENGE).filter((b) => b.pfad !== karte.pfad).slice(0, KARTE_MAX_ANHAENGE - 1);
    const namen = new Set([karte.name]);
    for (const b of weitere) { while (namen.has(b.name)) b.name = "x-" + b.name; namen.add(b.name); }
    return { eintraege, payload: karteNachricht(eintraege), bilder: [karte, ...weitere], karte: true, tag };
  }
  const bilder = bilderSammeln(eintraege, wurzel);
  return { eintraege, payload: nachrichtBauen(eintraege, { datum: tag, bildNamen: bilder.map((b) => b.name) }), bilder, karte: false, tag };
}
export function discordVorschau(A, { wurzel, jetzt = Date.now() }) {
  const z = zusammenstellen(A, { wurzel, jetzt });
  const alleBilder = [...new Set(z.eintraege.flatMap((e) => (Array.isArray(e.bilder) ? e.bilder.filter((b) => typeof b === "string") : [])))];
  const max = z.karte ? KARTE_MAX_ANHAENGE - 1 : MAX_BILDER, genutzt = z.bilder.length - (z.karte ? 1 : 0);
  const k = karteLesen(wurzel, z.tag);
  return {
    anzahl: z.eintraege.length,
    versionen: z.eintraege.map((e) => ({ version: e.version, titel: e.titel || "", datum: e.datum || "" })),
    karte: { tag: z.tag, da: !!k, name: "tag-" + z.tag + (k ? k.name.slice(-4) : ".jpg") },
    content: z.payload && z.payload.content ? z.payload.content : "",
    embeds: z.payload && z.payload.embeds ? z.payload.embeds : [],
    bilder: z.bilder.filter((b) => !(z.karte && b === z.bilder[0])).map((b) => b.pfad),
    bilderFehlen: Math.min(alleBilder.length, max) - genutzt > 0 ? Math.min(alleBilder.length, max) - genutzt : 0,
  };
}
// Postet die Zusammenfassung und merkt sich Version (und bei tag = Wiener Datum auch den Tag). Wirft nie.
// Ergebnis: { ok: true, gepostet: false } wenn nichts Neues | { ok: true, gepostet: true, versionen } | { ok: false, grund, retryAfter? }
export async function discordPosten(A, { wurzel, jetzt = Date.now(), sende = senden, tag = null }) {
  const c = A.discord(), url = A.discordWebhookLesen();
  if (!url) return { ok: false, grund: "Kein Webhook hinterlegt" };
  const z = zusammenstellen(A, { wurzel, jetzt });
  if (!z.payload) {
    if (tag) A.discordSchreiben(mitVerlauf({ ...c, letzterTag: tag, letzterFehler: null, versuche: null }, { zeit: new Date(jetzt).toISOString(), art: "tag", ok: null, uebersprungen: true }));
    return { ok: true, gepostet: false };
  }
  let r;
  try { r = await sende(url, z.payload, z.bilder.map((b) => ({ name: b.name, typ: b.typ, daten: b.daten }))); } catch (e) { r = { ok: false, grund: sauber(e && e.message, url) }; }
  const neu = A.discord();   // während des Sendens könnte der Admin etwas geändert haben
  if (!r || !r.ok) {
    const grund = sauber((r && r.grund) || "Unbekannter Fehler", url);
    const v = neu.versuche && neu.versuche.tag === (tag || wienZeit(jetzt).datum) ? neu.versuche.n : 0;
    A.discordSchreiben(mitVerlauf({ ...neu, letzterFehler: { zeit: new Date(jetzt).toISOString(), text: grund }, versuche: { tag: tag || wienZeit(jetzt).datum, n: v + 1 } },
      { zeit: new Date(jetzt).toISOString(), art: "tag", ok: false, fehler: fehlerVerlauf(grund) }));
    return { ok: false, grund, retryAfter: (r && r.retryAfter) || 0 };
  }
  const versionen = z.eintraege.map((e) => e.version);
  A.discordSchreiben(mitVerlauf({ ...neu, letzteVersion: versionen[0], ...(tag ? { letzterTag: tag } : {}), letzterPost: { zeit: new Date(jetzt).toISOString(), versionen }, letzterFehler: null, versuche: null },
    { zeit: new Date(jetzt).toISOString(), art: "tag", ok: true, versionen, titel: z.eintraege.map((e) => String(e.titel || "")), karte: z.karte === true && z.bilder[0] ? z.bilder[0].name : null, text: payloadText(z.payload) }));
  return { ok: true, gepostet: true, versionen };
}
export const MAX_VERSUCHE = 4;   // erster Versuch + höchstens 3 weitere am selben Tag
// Ein Takt des Planers: ist es Zeit (Wien ≥ Uhrzeit, heute noch nicht gepostet, eingeschaltet, Webhook da), dann posten.
// beiLauf(ok, text): optional, protokolliert jeden echten Post und jeden Fehler (Aufgaben-Verlauf im Admin); nie mit der Webhook-Adresse
export async function discordTakt(A, { wurzel, jetzt = () => Date.now(), sende = senden, beiLauf = null }) {
  const c = A.discord();
  if (c.an !== true) return { aktion: "aus" };
  if (!A.discordWebhookGesetzt()) return { aktion: "kein-webhook" };
  const t = jetzt(), w = wienZeit(t);
  if (c.letzterTag === w.datum) return { aktion: "schon-heute" };
  const [hh, mm] = (uhrzeitPruefen(c.uhrzeit) ? c.uhrzeit : STANDARD_UHRZEIT).split(":").map(Number);
  if (w.std * 60 + w.min < hh * 60 + mm) return { aktion: "zu-frueh" };
  if (c.versuche && c.versuche.tag === w.datum && c.versuche.n >= MAX_VERSUCHE) return { aktion: "aufgegeben" };
  const r = await discordPosten(A, { wurzel, jetzt: t, sende, tag: w.datum });
  if (beiLauf) { try { if (!r.ok) beiLauf(false, r.grund); else if (r.gepostet) beiLauf(true, r.versionen.length + (r.versionen.length === 1 ? " Version" : " Versionen") + " gepostet"); } catch { /* Protokoll darf den Planer nie stören */ } }
  return { aktion: r.ok ? (r.gepostet ? "gepostet" : "nichts-neues") : "fehler", ...r };
}
// Zeitgeber: jede Minute (unref – hält den Prozess nicht am Leben), auch einmal gleich beim Start (Nachholen nach Neustart)
export function discordPlanen(A, { wurzel, jetzt = () => Date.now(), intervallMs = 60e3, sende = senden, beiLauf = null, rangliste = null } = {}) {
  let laeuft = false;
  const lauf = async () => {
    if (laeuft) return null;
    laeuft = true;
    try { const r = await discordTakt(A, { wurzel, jetzt, sende, beiLauf }); if (rangliste) { try { await wochenpostTakt(A, { quelle: rangliste, jetzt, sende, beiLauf }); } catch (e) { console.error("Discord-Wochenpost:", String((e && e.message) || e).replace(/\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/g, "/api/webhooks/***")); } } return r; } catch (e) { console.error("Discord-Zusammenfassung:", String((e && e.message) || e).replace(/\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/g, "/api/webhooks/***")); return null; } finally { laeuft = false; }
  };
  lauf();
  const t = setInterval(lauf, intervallMs); t.unref?.();
  t.takt = lauf;
  return t;
}

// ---------- Wochenpost: Wochen-Rangliste (Etappe 2) ----------
// Montags beim Lauf um die eingestellte Uhrzeit (Standard 18:00, Wien) – zusätzlich zur Tages-Zusammenfassung, als eigene Nachricht:
// Top 3 der Vorwoche und die Herausforderung dieser Woche. Nur wenn Discord eingeschaltet ist, ein Webhook da ist und die Vorwoche gültige
// Teilnehmer hatte. Einmal je Woche (Merker `wochenpost { woche, zeit }` in discord.json), höchstens 4 Versuche je Woche bei Fehlern
// (`wochenpostFehler`). `quelle` = { ablage, plan } der Rangliste (plan: Objekt oder Funktion).
const MEDAILLEN = ["🥇", "🥈", "🥉"];
// Spielernamen für Discord unschädlich machen: Markdown-Zeichen mit Rückstrich entschärfen, „@“ mit unsichtbarem Trenner (kein @everyone/@here),
// „<“ (Erwähnungen/Emojis) und „:“ (https://… wird sonst zum Link) ebenfalls. Zusätzlich verbietet allowed_mentions jede Erwähnung.
export function discordEscape(t) {
  return String(t == null ? "" : t).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ").replace(/\s+/g, " ").trim()
    .replace(/@/g, "@" + String.fromCharCode(0x200b)).replace(/([\\*_~`|>#\[\]()<:!-])/g, "\\$1").slice(0, 80);
}
const planVon = (q) => (typeof q.plan === "function" ? q.plan() : q.plan);
const wertungKurz = (art, limit_s) => (art === "ruhm_in_zeit" ? "der meiste Ruhm in " + Math.round((limit_s || 0) / 60) + " Minuten" : "der schnellste Sieg");
export function wochenpostNachricht(d) {
  const zeilen = ["🏆 **Wochen-Rangliste KW " + d.kw + "** · " + discordEscape(d.titel)];
  zeilen.push(d.top.map((x) => (MEDAILLEN[x.platz - 1] || "🏅") + " " + discordEscape(x.name) + " (" + String(x.text).replace(/[^0-9:.]/g, "") + (d.art === "ruhm_in_zeit" ? " Ruhm" : "") + ")").join(" · "));
  zeilen.push("👥 " + d.teilnehmer + (d.teilnehmer === 1 ? " Teilnehmer" : " Teilnehmer"));
  if (d.diese) zeilen.push("", "⚔️ **Diese Woche:** " + discordEscape(d.diese.titel) + " – Es zählt: " + wertungKurz(d.diese.art, d.diese.limit_s) + ".");
  zeilen.push("▶ Jetzt mitspielen: " + SPIEL_URL);
  return { content: zeilen.join("\n").slice(0, 1900), allowed_mentions: { parse: [] } };
}
// Sonntag/Montag-Rechnung in Wiener Zeit: ist `ms` ein Montag?
const istMontag = (ms) => { const g = HF.wochenGrenzen(HF.wochenKennung(ms)); return !!g && HF.wienTag(ms) === HF.wienTag(g.beginn + 12 * 3600e3); };
// Was würde jetzt gepostet? { daten, payload } (beides null, wenn die Vorwoche keine Teilnehmer hatte)
export function wochenpostZusammenstellen(quelle, jetzt = Date.now()) {
  const daten = wochenpostDaten(quelle.ablage, planVon(quelle), jetzt);
  return { daten, payload: daten ? wochenpostNachricht(daten) : null };
}
// Für die Admin-Oberfläche: Vorschau, Stand und nächster automatischer Termin (nie die Webhook-Adresse)
export function wochenpostAnsicht(A, quelle, jetzt = Date.now()) {
  const c = A.discord(), z = wochenpostZusammenstellen(quelle, jetzt), woche = HF.wochenKennung(jetzt);
  const uhr = uhrzeitPruefen(c.uhrzeit) ? c.uhrzeit : STANDARD_UHRZEIT;
  const schon = !!(c.wochenpost && c.wochenpost.woche === woche);
  const w = wienZeit(jetzt), g = HF.wochenGrenzen(woche);
  let tag = HF.wienTag(g.ende + 12 * 3600e3);   // nächster Montag
  if (istMontag(jetzt) && !schon && w.std * 60 + w.min < Number(uhr.slice(0, 2)) * 60 + Number(uhr.slice(3))) tag = HF.wienTag(jetzt);   // heute noch
  return { content: z.payload ? z.payload.content : "", keineTeilnehmer: !z.payload, vorwoche: HF.vorWoche(woche), woche, schonDieseWoche: schon,
    letzter: c.wochenpost || null, fehler: c.wochenpostFehler || null, naechster: { tag, uhrzeit: uhr } };
}
// Postet den Wochenpost. Wirft nie. Ergebnis: { ok: false, grund } | { ok: true, gepostet: false } (keine Teilnehmer) | { ok: true, gepostet: true, woche, kw }
export async function wochenpostPosten(A, { quelle, jetzt = Date.now(), sende = senden }) {
  const url = A.discordWebhookLesen();
  if (!url) return { ok: false, grund: "Kein Webhook hinterlegt" };
  const z = wochenpostZusammenstellen(quelle, jetzt);
  if (!z.payload) return { ok: true, gepostet: false };
  let r;
  try { r = await sende(url, z.payload, []); } catch (e) { r = { ok: false, grund: sauber(e && e.message, url) }; }
  const neu = A.discord(), woche = z.daten.woche;
  if (!r || !r.ok) {
    const grund = sauber((r && r.grund) || "Unbekannter Fehler", url);
    const n = neu.wochenpostVersuche && neu.wochenpostVersuche.woche === woche ? neu.wochenpostVersuche.n : 0;
    A.discordSchreiben(mitVerlauf({ ...neu, wochenpostFehler: { zeit: new Date(jetzt).toISOString(), text: grund }, wochenpostVersuche: { woche, n: n + 1 } },
      { zeit: new Date(jetzt).toISOString(), art: "woche", ok: false, kw: z.daten.kw, woche, fehler: fehlerVerlauf(grund) }));
    return { ok: false, grund, retryAfter: (r && r.retryAfter) || 0 };
  }
  A.discordSchreiben(mitVerlauf({ ...neu, wochenpost: { woche, zeit: new Date(jetzt).toISOString(), vorwoche: z.daten.vorwoche }, wochenpostFehler: null, wochenpostVersuche: null },
    { zeit: new Date(jetzt).toISOString(), art: "woche", ok: true, kw: z.daten.kw, woche, text: payloadText(z.payload) }));
  return { ok: true, gepostet: true, woche, kw: z.daten.kw };
}
// Ein Takt des Planers für den Wochenpost (ruft discordPlanen nach der Tages-Zusammenfassung auf)
export async function wochenpostTakt(A, { quelle, jetzt = () => Date.now(), sende = senden, beiLauf = null }) {
  const c = A.discord();
  if (c.an !== true) return { aktion: "aus" };
  if (!A.discordWebhookGesetzt()) return { aktion: "kein-webhook" };
  const t = jetzt(), w = wienZeit(t), woche = HF.wochenKennung(t);
  if (!istMontag(t)) return { aktion: "kein-montag" };
  if (c.wochenpost && c.wochenpost.woche === woche) return { aktion: "schon-diese-woche" };
  const [hh, mm] = (uhrzeitPruefen(c.uhrzeit) ? c.uhrzeit : STANDARD_UHRZEIT).split(":").map(Number);
  if (w.std * 60 + w.min < hh * 60 + mm) return { aktion: "zu-frueh" };
  if (c.wochenpostVersuche && c.wochenpostVersuche.woche === woche && c.wochenpostVersuche.n >= MAX_VERSUCHE) return { aktion: "aufgegeben" };
  const r = await wochenpostPosten(A, { quelle, jetzt: t, sende });
  if (beiLauf) { try { if (!r.ok) beiLauf(false, "Wochenpost: " + r.grund); else if (r.gepostet) beiLauf(true, "Wochenpost KW " + r.kw + " gepostet"); } catch { /* Protokoll darf den Planer nie stören */ } }
  return { aktion: r.ok ? (r.gepostet ? "gepostet" : "keine-teilnehmer") : "fehler", ...r };
}

// ---------- Beitrag aus einem Social-Paket (nur von Hand im Admin, nie im Planer) ----------
// Sendet Text und Dateien ([{ name, typ, daten }]) und ergänzt den Verlauf. Wirft nie. „letzterFehler“ bleibt unberührt: das ist der Stand der
// Tages-Zusammenfassung. Zeitlimit unter den üblichen 60 s eines vorgeschalteten Webservers, damit der Admin immer eine Antwort bekommt.
// Ergebnis: { ok: true } | { ok: false, grund, retryAfter }
export const BEITRAG_ZEITLIMIT_MS = 50000;
export async function beitragPosten(A, { paket, titel, text, dateien = [], von = "", nochmals = false, jetzt = Date.now(), sende = senden }) {
  const url = A.discordWebhookLesen();
  if (!url) return { ok: false, grund: "Kein Webhook hinterlegt" };
  let r;
  try { r = await sende(url, { content: text, allowed_mentions: { parse: [] } }, dateien, { zeitlimit: BEITRAG_ZEITLIMIT_MS }); } catch (e) { r = { ok: false, grund: e && e.message }; }
  const eintrag = { zeit: new Date(jetzt).toISOString(), art: "social", paket, titel, von: String(von).slice(0, 60) };
  if (r && r.ok) {
    A.discordSchreiben(mitVerlauf(A.discord(), { ...eintrag, ok: true, text: textKurz(text, NACHRICHT_MAX), dateien: dateien.map((d) => d.name), ...(nochmals ? { nochmals: true } : {}) }));
    return { ok: true };
  }
  // Ohne Antwort von Discord (Zeitlimit, Abbruch) ist offen, ob der Beitrag angekommen ist
  const grund = sauber((r && r.grund) || "Unbekannter Fehler", url) + (r && r.status ? "" : " – bitte zuerst in Discord nachsehen, ob der Beitrag schon da ist");
  A.discordSchreiben(mitVerlauf(A.discord(), { ...eintrag, ok: false, fehler: fehlerVerlauf(grund) }));
  return { ok: false, grund, retryAfter: (r && r.retryAfter) || 0 };
}
