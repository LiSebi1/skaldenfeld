// Eigene Besucher-Statistik („Statistik-Website“ im Admin) – statt Google Analytics. Ohne Cookies, ohne Daten an Dritte.
//
// Was der Server tut:
//   - POST /api/zaehler nimmt kleine Ereignisse von web/zaehler.js an (Website und Spiel).
//   - Besucher werden mit sha256(Tagessalz + IP + Browser-Kennung) gekürzt unterschieden. Das Tagessalz ist zufällig, liegt NUR im
//     Arbeitsspeicher und wechselt um Mitternacht (Europe/Vienna). Die Menge der Kennungen lebt nur bis Tagesende im Speicher.
//   - Auf die Platte kommen nur Tages-Zusammenfassungen (<Datenordner>/statistik/JJJJ-MM-TT.json): Zähler je Seite, Quelle,
//     Kampagne, Gerät, Land, Stunde und Trichterschritt. KEINE IP, KEIN User-Agent, keine Kennungen.
//   - Eigene Geräte des Betreibers und Testkonten (Ereignis mit eg: 1, siehe web/zaehler.js) zählen NUR im getrennten Block „eigene“,
//     in keiner anderen Zahl.
//   - Tagesdateien werden nach 25 Monaten gelöscht (täglich aufräumen).
//   - Admin: GET /admin/api/statistik (server/admin.js ruft auswertung() auf), Beschreibung in server/ADMIN-API.md.
//
// Ohne Abhängigkeiten (nur Node-Bordmittel). Die Uhr ist einspeisbar (`jetzt`), damit Tests Tageswechsel simulieren können.

import { randomBytes, createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { koerper } from "./konto.js";

export const MAX_KOERPER = 2048;            // Byte je Ereignis
export const MAX_JE_MINUTE = 120;           // Ereignisse je IP und Minute (danach 429)
export const LIVE_MS = 2 * 60e3;            // „gerade online“ = Ereignis in den letzten 2 Minuten
export const AUFBEWAHREN_MONATE = 25;
export const ARTEN = ["seite", "jetzt_spielen", "reg_fenster", "mission_start", "mission_sieg", "online", "aktiv", "tiefe", "dauer"];
export const ECHT_ARTEN = ["aktiv", "tiefe", "dauer"];   // nur Website: „echte Besucher“ (gescrollt/getippt und ≥ 5 s da), Scrolltiefe, Verweildauer
export const TIEFEN = [25, 50, 75, 100];
export const MAX_DAUER = 3600;                          // Sekunden
// Eimer der Verweildauer: unter 10 s, 10–29 s, 30–119 s, ab 120 s
export const dauerEimer = (d) => (d < 10 ? "u10" : d < 30 ? "u30" : d < 120 ? "u120" : "ue120");
export const TRICHTER_SCHRITTE = ["jetzt_spielen", "reg_fenster", "registriert", "mission_start", "mission_sieg"];
export const TRICHTER_MISSION = "m1_ankunft";   // nur die erste Mission zählt im Trichter
export const ERLAUBTE_ORIGINS = ["https://skaldenfeld.com", "https://www.skaldenfeld.com"];
const LOKAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;
const MAX_SCHLUESSEL = 80;                  // verschiedene Quellen/Kampagnen je Tag und Bereich (Rest: „andere“) – hält die Dateien klein
const WEB_SEITEN = ["/", "/agb.html", "/datenschutz.html", "/impressum.html", "/en.html", "/agb-en.html", "/datenschutz-en.html", "/impressum-en.html"];   // englische Seiten seit 19.12.2026
const LAENDER = { AT: "Österreich", DE: "Deutschland", CH: "Schweiz", LI: "Liechtenstein", IT: "Italien", US: "USA", GB: "Großbritannien", NL: "Niederlande", FR: "Frankreich", PL: "Polen", CZ: "Tschechien", HU: "Ungarn", SI: "Slowenien" };
const BOT_MUSTER = /bot\b|bot[\/;)\s]|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|facebot|preview|python-requests|aiohttp|curl\/|wget|httpclient|okhttp|node-fetch|undici|monitor|uptime|pingdom|embedly|telegrambot|discordbot|gptbot|claudebot|ahrefs|semrush|^whatsapp\/|java\/|libwww|scrapy/i;

// ---------- Hilfen (rein, testbar) ----------
const fmtWien = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
export function wienZeit(ms) {
  const t = {}; for (const p of fmtWien.formatToParts(new Date(ms))) t[p.type] = p.value;
  return { tag: t.year + "-" + t.month + "-" + t.day, stunde: Number(t.hour) % 24 };
}
export function tagPlus(tag, n) { const [y, m, d] = tag.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
export function tagMinusMonate(tag, n) {
  const [y, m, d] = tag.split("-").map(Number), z = (y * 12 + (m - 1)) - n, jahr = Math.floor(z / 12), monat = z % 12;
  const letzter = new Date(Date.UTC(jahr, monat + 1, 0)).getUTCDate();
  return new Date(Date.UTC(jahr, monat, Math.min(d, letzter))).toISOString().slice(0, 10);
}
const MUSTER_TAG = /^\d{4}-\d{2}-\d{2}$/;
const z24 = () => new Array(24).fill(0);
const slug = (s, max = 40) => String(s == null ? "" : s).toLowerCase().trim().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max);
const hostSauber = (s) => String(s == null ? "" : s).toLowerCase().trim().replace(/[^a-z0-9.-]/g, "").replace(/^\.+|\.+$/g, "").slice(0, 60);
export const istBot = (ua) => !ua || BOT_MUSTER.test(ua);
export function geraetVon(ua, beruehrung = 0) {
  ua = String(ua || "");
  if (/iPhone|iPod/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Windows/.test(ua)) return "Windows";
  if (/Macintosh|Mac OS X/.test(ua)) return beruehrung > 1 ? "iPad" : "Mac";   // iPadOS meldet sich als Mac, hat aber Touch
  if (/Linux|X11|CrOS/.test(ua)) return "Linux";
  return "andere";
}
export function landVon(sprache) {
  const m = /^[A-Za-z]{2,3}[-_]([A-Za-z]{2})(?:$|[-_])/.exec(String(sprache || "").trim());
  return (m && LAENDER[m[1].toUpperCase()]) || "andere";
}
export function inAppVon(ua) {
  ua = String(ua || "");
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV/.test(ua)) return "facebook";
  if (/musical_ly|TikTok|Bytedance/i.test(ua)) return "tiktok";
  if (/WhatsApp/i.test(ua)) return "whatsapp";
  return null;
}
const eigeneAdresse = (h) => /(^|\.)skaldenfeld\.com$/.test(h) || h === "localhost" || h === "127.0.0.1";
// Namen vereinheitlichen: utm_source=TikTok, ref=www.tiktok.com und vm.tiktok.com zählen alle als „tiktok“
export function schoenQuelle(roh) {
  let t = hostSauber(roh) || slug(roh);
  t = t.replace(/^(www|m|mobile|l|lm|out|away|vm|vt|web)\./, "");
  if (/^google\./.test(t)) return "google";
  if (/^(bing\.com|duckduckgo\.com|ecosia\.org|startpage\.com)$/.test(t)) return t.split(".")[0];
  if (/^yahoo\./.test(t) || t === "search.yahoo.com") return "yahoo";
  if (t === "t.co" || t === "twitter.com" || t === "x.com") return "x";
  if (t === "facebook.com" || t === "fb.com" || t === "fb" || t === "l.facebook.com") return "facebook";
  if (t === "instagram.com" || t === "ig") return "instagram";
  if (t === "tiktok.com") return "tiktok";
  if (t === "discord.com" || t === "discordapp.com" || t === "discord.gg") return "discord";
  if (t === "youtube.com" || t === "youtu.be") return "youtube";
  if (t === "reddit.com") return "reddit";
  if (t === "whatsapp.com" || t === "wa.me") return "whatsapp";
  if (t === "t.me" || t === "telegram.org") return "telegram";
  return t || "direkt";
}
// Reihenfolge: ausdrückliche Quelle (utm_source bzw. von der Landingpage mitgegeben) → fremder Referrer → In-App-Browser → direkt
export function quelleErmitteln({ quelle, ref, ua } = {}) {
  const q = slug(quelle);
  if (q) return schoenQuelle(q);
  const r = hostSauber(ref);
  if (r && !eigeneAdresse(r)) return schoenQuelle(r);
  return inAppVon(ua) || "direkt";
}
export function seitenName(ort, pfad) {
  if (ort === "spiel") return "/spiel";
  let p = String(pfad || "/").split("?")[0].split("#")[0].toLowerCase();
  p = p.replace(/^\/web(?=\/|$)/, "") || "/";
  if (p === "/index.html") p = "/";
  return WEB_SEITEN.includes(p) ? p : "/sonstige";
}
function origin(req) {   // Same-Origin oder erlaubter fremder Origin? → { ok, fremd }
  const o = String(req.headers.origin || "");
  if (!o) return { ok: true, fremd: false };
  if (ERLAUBTE_ORIGINS.includes(o) || LOKAL_ORIGIN.test(o)) {
    let gleich = false; try { gleich = new URL(o).host === String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim(); } catch (_) { /* fremd */ }
    return { ok: true, fremd: !gleich, origin: o };
  }
  try { if (new URL(o).host === String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim()) return { ok: true, fremd: false }; } catch (_) { /* unten */ }
  return { ok: false };
}

// ---------- Tagesdaten ----------
const leerBereich = () => ({ besucher: 0, aufrufe: 0, seiten: {}, geraete: {}, laender: {}, bildschirme: {}, quellen: {}, kampagnen: {}, stdB: z24(), stdA: z24() });
const leerEcht = () => ({ echt: 0, echtSeiten: {}, echtGeraete: {}, echtLaender: {}, echtQuellen: {}, tiefe: { 25: 0, 50: 0, 75: 0, 100: 0 }, dauer: { u10: 0, u30: 0, u120: 0, ue120: 0 }, klicksEcht: 0, klicksLaender: {} });
const leerEigen = () => ({ besucher: 0, aufrufe: 0, geraete: {} });
const leerEigene = () => ({ web: leerEigen(), spiel: leerEigen(), alle: leerEigen(), reg: 0 });
const leerTag = (tag) => ({ v: 1, tag, eigene: leerEigene(), web: { ...leerBereich(), ...leerEcht() }, spiel: leerBereich(), alle: leerBereich(), klicks: 0, stdK: z24(), reg: 0, stdR: z24(), regQuellen: {}, regKampagnen: {},
  trichter: { jetzt_spielen: 0, reg_fenster: 0, registriert: 0, mission_start: 0, mission_sieg: 0 } });
const zahlOk = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
function zuTag(roh, tag) {   // Datei einlesen: fehlende/kaputte Teile mit Standardwerten auffüllen
  const t = leerTag(tag), r = roh && typeof roh === "object" ? roh : {};
  const dict = (x) => { const o = {}; if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) o[k] = zahlOk(Number(v)); return o; };
  const dictQ = (x) => { const o = {}; if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) o[k] = zahlOk(Number(v)); return o; };
  const reihe = (x) => { const a = z24(); if (Array.isArray(x)) for (let i = 0; i < 24; i++) a[i] = zahlOk(Number(x[i])); return a; };
  for (const b of ["web", "spiel", "alle"]) {
    const q = r[b] || {};
    t[b] = { besucher: zahlOk(Number(q.besucher)), aufrufe: zahlOk(Number(q.aufrufe)), seiten: dict(q.seiten), geraete: dict(q.geraete), laender: dict(q.laender), bildschirme: dict(q.bildschirme),
      quellen: dictQ(q.quellen), kampagnen: dictQ(q.kampagnen), stdB: reihe(q.stdB), stdA: reihe(q.stdA) };
  }
  {   // „echte Besucher“ – nur im Bereich web; alte Dateien ohne diese Felder → 0
    const q = r.web || {}, td = q.tiefe && typeof q.tiefe === "object" ? q.tiefe : {}, da = q.dauer && typeof q.dauer === "object" ? q.dauer : {};
    t.web = { ...t.web, ...leerEcht() };
    t.web.echt = zahlOk(Number(q.echt)); t.web.echtSeiten = dict(q.echtSeiten); t.web.echtGeraete = dict(q.echtGeraete); t.web.echtLaender = dict(q.echtLaender); t.web.echtQuellen = dict(q.echtQuellen);
    for (const s of TIEFEN) t.web.tiefe[s] = zahlOk(Number(td[s]));
    for (const s of ["u10", "u30", "u120", "ue120"]) t.web.dauer[s] = zahlOk(Number(da[s]));
    t.web.klicksEcht = zahlOk(Number(q.klicksEcht)); t.web.klicksLaender = dict(q.klicksLaender);
  }
  for (const b of ["web", "spiel", "alle"]) { const q = (r.eigene && r.eigene[b]) || {}; t.eigene[b] = { besucher: zahlOk(Number(q.besucher)), aufrufe: zahlOk(Number(q.aufrufe)), geraete: dict(q.geraete) }; }   // alte Dateien ohne „eigene“ → 0
  t.eigene.reg = zahlOk(Number(r.eigene && r.eigene.reg));
  t.klicks = zahlOk(Number(r.klicks)); t.stdK = reihe(r.stdK); t.reg = zahlOk(Number(r.reg)); t.stdR = reihe(r.stdR);
  t.regQuellen = dictQ(r.regQuellen); t.regKampagnen = dictQ(r.regKampagnen);
  for (const s of TRICHTER_SCHRITTE) t.trichter[s] = zahlOk(Number(r.trichter && r.trichter[s]));
  return t;
}
const mehr = (obj, schluessel, n = 1) => {   // Zähler erhöhen; zu viele verschiedene Schlüssel → „andere“
  if (!Object.hasOwn(obj, schluessel) && Object.keys(obj).length >= MAX_SCHLUESSEL) schluessel = "andere";
  obj[schluessel] = (obj[schluessel] || 0) + n;
};

// ---------- Kern ----------
export function statistikAblage(verzeichnis, { jetzt = () => Date.now(), autoSpeichern = true, verzoegerungMs = 5000 } = {}) {
  const ordner = join(verzeichnis, "statistik");
  mkdirSync(ordner, { recursive: true });
  const pfad = (tag) => join(ordner, tag + ".json");
  const lies = (tag) => { try { return zuTag(JSON.parse(readFileSync(pfad(tag), "utf8")), tag); } catch (_) { return null; } };
  const vergangen = new Map();   // abgeschlossene Tage (ändern sich nicht mehr) – nur Zwischenspeicher fürs Auswerten

  // Zustand des laufenden Tages. salz, ids und live liegen NUR im Arbeitsspeicher.
  let heute = null, salz = null, ids = null, sperre = null, schmutzig = false, zeitgeber = null;
  const raten = new Map();   // IP → Zeitpunkte (nur im Arbeitsspeicher, für die Ratenbremse)
  const live = new Map();    // Besucher-Kennung → { t, ort }

  function speichern() {
    zeitgeber = null;
    if (!heute || !schmutzig) return;
    const tmp = pfad(heute.tag) + ".tmp";
    writeFileSync(tmp, JSON.stringify(heute)); renameSync(tmp, pfad(heute.tag)); schmutzig = false;
  }
  function vormerken() {
    schmutzig = true;
    if (autoSpeichern && !zeitgeber) { zeitgeber = setTimeout(() => { try { speichern(); } catch (_) { /* nächstes Mal */ } }, verzoegerungMs); zeitgeber.unref?.(); }
  }
  function tagWechsel(t) {   // neuer Tag (oder erster Aufruf): alten Stand sichern, neues Salz, Kennungen vergessen
    const w = wienZeit(t);
    if (heute && heute.tag === w.tag) return w;
    if (heute) { try { speichern(); } catch (_) { /* ignorieren */ } vergangen.set(heute.tag, heute); }
    heute = lies(w.tag) || leerTag(w.tag);   // nach einem Neustart am selben Tag: gespeicherte Zahlen weiterführen
    salz = randomBytes(24).toString("hex");
    // aktiv = Kennungen echter Besucher; aktivSeite/tiefe/dauer/klickEcht verhindern Doppelzählung (alles nur im Arbeitsspeicher, bis Mitternacht)
    ids = { alle: new Map(), web: new Set(), spiel: new Set(), aktiv: new Set(), aktivSeite: new Set(), tiefe: new Set(), dauer: new Set(), klickEcht: new Set(), eigen: { web: new Set(), spiel: new Set(), alle: new Set() }, schritt: Object.fromEntries(TRICHTER_SCHRITTE.map((s) => [s, new Set()])) };
    live.clear(); schmutzig = false;
    return w;
  }
  const kennung = (ip, ua) => createHash("sha256").update(salz + "|" + ip + "|" + ua).digest("hex").slice(0, 16);

  function besucherZaehlen(b, ctx, std) {
    b.besucher++; b.stdB[std]++;
    mehr(b.geraete, ctx.geraet); mehr(b.laender, ctx.land); mehr(b.bildschirme, ctx.bildschirm); mehr(b.quellen, ctx.quelle);
    if (ctx.kampagne) mehr(b.kampagnen, ctx.kampagne + "|" + ctx.quelle);
  }

  const api = {
    ordner,
    // Ratenbremse je IP: true = zu viele
    gebremst(ip, t = jetzt()) {
      const l = (raten.get(ip) || []).filter((x) => t - x < 60e3);
      if (l.length >= MAX_JE_MINUTE) { raten.set(ip, l); return true; }
      l.push(t); raten.set(ip, l);
      if (raten.size > 20000) for (const [k, v] of raten) if (!v.length || t - v[v.length - 1] > 60e3) raten.delete(k);
      return false;
    },
    // Ein Ereignis zählen. ip und ua werden nur zum Bilden der Tageskennung benutzt und nicht aufgehoben.
    zaehlen({ ip, ua, e }) {
      const t = jetzt();
      if (istBot(ua)) return { ok: true, gezaehlt: false, grund: "bot" };
      if (!e || typeof e !== "object" || !ARTEN.includes(e.e)) return { ok: false, code: 400, grund: "Unbekanntes Ereignis" };
      const ort = e.o === "spiel" ? "spiel" : e.o === "web" ? "web" : null;
      if (!ort) return { ok: false, code: 400, grund: "Bereich fehlt" };
      if (ECHT_ARTEN.includes(e.e)) {   // nur Website, Werte streng prüfen
        if (ort !== "web") return { ok: false, code: 400, grund: "Nur Website" };
        if (e.e === "tiefe" && !(typeof e.t === "number" && TIEFEN.includes(e.t))) return { ok: false, code: 400, grund: "Ungültige Tiefe" };
        if (e.e === "dauer" && !(typeof e.d === "number" && Number.isFinite(e.d) && e.d >= 0 && e.d <= MAX_DAUER)) return { ok: false, code: 400, grund: "Ungültige Dauer" };
      }
      const w = tagWechsel(t), id = kennung(String(ip || "?"), String(ua || ""));
      if (e.eg === 1) {   // eigenes Gerät: nur im Block „eigene“ zählen, sonst nirgends
        const g = geraetVon(ua, Number(e.tp) || 0);
        for (const b of [ort, "alle"]) {
          if (!ids.eigen[b].has(id)) { ids.eigen[b].add(id); heute.eigene[b].besucher++; mehr(heute.eigene[b].geraete, g); }
          if (e.e === "seite") heute.eigene[b].aufrufe++;
        }
        vormerken();
        return { ok: true, gezaehlt: true, eigen: true };
      }
      const ctx = { geraet: geraetVon(ua, Number(e.tp) || 0), land: landVon(e.l), bildschirm: ["klein", "mittel", "gross"].includes(e.b) ? e.b : "unbekannt",
        quelle: quelleErmitteln({ quelle: e.q, ref: e.ref, ua }), kampagne: slug(e.k) };
      const neu = !ids[ort].has(id);
      if (!ids.alle.has(id)) { ids.alle.set(id, { q: ctx.quelle, k: ctx.kampagne }); besucherZaehlen(heute.alle, ctx, w.stunde); }
      else { const alt = ids.alle.get(id); if (alt.q === "direkt" && ctx.quelle !== "direkt") { alt.q = ctx.quelle; alt.k = ctx.kampagne; } }
      if (neu) { ids[ort].add(id); besucherZaehlen(heute[ort], ctx, w.stunde); }
      const b = heute[ort];
      if (e.e === "seite") { b.aufrufe++; b.stdA[w.stunde]++; mehr(b.seiten, seitenName(ort, e.s)); }
      else if (e.e === "jetzt_spielen") {
        heute.klicks++; heute.stdK[w.stunde]++; schritt("jetzt_spielen", id);
        if (ort === "web" && ids.aktiv.has(id) && !ids.klickEcht.has(id)) { ids.klickEcht.add(id); b.klicksEcht++; mehr(b.klicksLaender, ctx.land); }   // Klick NACH „aktiv“ derselben Kennung
      }
      else if (e.e === "aktiv") {
        const sn = seitenName(ort, e.s);
        if (!ids.aktiv.has(id)) { ids.aktiv.add(id); b.echt++; mehr(b.echtGeraete, ctx.geraet); mehr(b.echtLaender, ctx.land); mehr(b.echtQuellen, ctx.quelle); }
        if (!ids.aktivSeite.has(id + "|" + sn)) { ids.aktivSeite.add(id + "|" + sn); mehr(b.echtSeiten, sn); }
      }
      else if (e.e === "tiefe") {   // nur für Seiten, auf denen diese Kennung „aktiv“ war; je Kennung, Seite und Schwelle einmal
        const sn = seitenName(ort, e.s), k = id + "|" + sn + "|" + e.t;
        if (ids.aktivSeite.has(id + "|" + sn) && !ids.tiefe.has(k)) { ids.tiefe.add(k); b.tiefe[e.t]++; }
      }
      else if (e.e === "dauer") {   // einmal je Kennung und Seite
        const sn = seitenName(ort, e.s), k = id + "|" + sn;
        if (ids.aktivSeite.has(k) && !ids.dauer.has(k)) { ids.dauer.add(k); b.dauer[dauerEimer(e.d)]++; }
      }
      else if (e.e === "reg_fenster") schritt("reg_fenster", id);
      else if (e.e === "mission_start" || e.e === "mission_sieg") { if (slug(e.m, 60) === TRICHTER_MISSION) schritt(e.e, id); }
      if (e.e === "seite" || e.e === "online") live.set(ort + id, { t, ort, geraet: ctx.geraet, land: ctx.land });   // Gerät/Land nur im Arbeitsspeicher, für „gerade online“ im Admin   // je Bereich getrennt: wer Website und Spiel offen hat, zählt in beiden
      if (live.size > 5000) for (const [k, v] of live) if (t - v.t > LIVE_MS) live.delete(k);
      vormerken();
      return { ok: true, gezaehlt: true };
    },
    // Erfolgreiche Registrierung (aus /api/registrieren): Quelle/Kampagne vom Client, sonst die, die dieser Besucher heute hatte
    registriert({ ip, ua, quelle, kampagne, eigen }) {
      const t = jetzt(), w = tagWechsel(t);
      if (eigen === true) { heute.eigene.reg++; vormerken(); return; }   // vom eigenen Gerät aus angelegt: kein neuer Alpha-Tester
      const id = kennung(String(ip || "?"), String(ua || ""));
      const bekannt = ids.alle.get(id) || {};
      const q = slug(quelle) ? schoenQuelle(quelle) : (bekannt.q || "direkt"), k = slug(kampagne) || (slug(quelle) ? "" : bekannt.k || "");
      heute.reg++; heute.stdR[w.stunde]++; mehr(heute.regQuellen, q); if (k) mehr(heute.regKampagnen, k + "|" + q);
      schritt("registriert", id);
      vormerken();
    },
    liveZahlen() {
      const t = jetzt(); tagWechsel(t);
      const n = { web: 0, spiel: 0 };
      for (const [k, v] of live) { if (t - v.t > LIVE_MS) live.delete(k); else n[v.ort]++; }
      return n;
    },
    // Wer gerade online ist, grob: je Bereich Anzahl nach Gerät und Land (anonym, keine Kennungen)
    liveDetail() {
      const t = jetzt(), d = { web: { geraete: {}, laender: {} }, spiel: { geraete: {}, laender: {} } };
      for (const v of live.values()) if (t - v.t <= LIVE_MS) { mehr(d[v.ort].geraete, v.geraet || "unbekannt"); mehr(d[v.ort].laender, v.land || "unbekannt"); }
      return d;
    },
    flush() { if (zeitgeber) { clearTimeout(zeitgeber); zeitgeber = null; } speichern(); },
    // Tagesdateien älter als 25 Monate löschen. Liefert die gelöschten Namen.
    aufraeumen() {
      const grenze = tagMinusMonate(wienZeit(jetzt()).tag, AUFBEWAHREN_MONATE), weg = [];
      let namen = []; try { namen = readdirSync(ordner); } catch (_) { /* leer */ }
      for (const n of namen) {
        const m = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(n);
        if (m && m[1] < grenze) { try { rmSync(join(ordner, n)); weg.push(n); vergangen.delete(m[1]); } catch (_) { /* nächstes Mal */ } }
      }
      return weg;
    },
    tagDaten(tag) {   // lesen (laufender Tag aus dem Speicher, sonst Datei); null = keine Daten
      const w = tagWechsel(jetzt());
      if (tag === w.tag) return heute;
      if (vergangen.has(tag)) return vergangen.get(tag);
      const d = lies(tag); if (d && tag < w.tag) { vergangen.set(tag, d); if (vergangen.size > 400) vergangen.delete(vergangen.keys().next().value); }
      return d;
    },
    // Alles, was die Admin-Seite braucht. tage = 1|7|30|90, bereich = web|spiel|beides
    auswertung({ tage = 7, bereich = "beides" } = {}) {
      tage = [1, 7, 30, 90].includes(Number(tage)) ? Number(tage) : 7;
      if (bereich === "website") bereich = "web";
      bereich = ["web", "spiel", "beides"].includes(bereich) ? bereich : "beides";
      const t = jetzt(), w = tagWechsel(t), z = tage;
      const bk = bereich === "web" ? "web" : bereich === "spiel" ? "spiel" : "alle";
      const tageVon = (von, bis) => { const l = []; for (let d = von; d <= bis; d = tagPlus(d, 1)) l.push(d); return l; };
      const jetztTage = tageVon(tagPlus(w.tag, -(z - 1)), w.tag), vorTage = z === 1 ? [tagPlus(w.tag, -1)] : tageVon(tagPlus(w.tag, -(2 * z - 1)), tagPlus(w.tag, -z));
      const bis = (arr, h) => { let s = 0; for (let i = 0; i <= h; i++) s += arr[i]; return s; };   // Summe der Stunden 0..h
      const aufrufeVon = (d, h) => (bereich === "web" ? (h == null ? d.web.aufrufe : bis(d.web.stdA, h)) : bereich === "spiel" ? (h == null ? d.spiel.aufrufe : bis(d.spiel.stdA, h))
        : (h == null ? d.web.aufrufe + d.spiel.aufrufe : bis(d.web.stdA, h) + bis(d.spiel.stdA, h)));
      const summe = (liste, h) => {   // h: nur bis zu dieser Stunde (für „gestern bis zur gleichen Uhrzeit“)
        const s = { besucher: 0, aufrufe: 0, klicks: 0, reg: 0, webBesucher: 0, echt: 0, klicksEcht: 0 };
        for (const tag of liste) {
          const d = api.tagDaten(tag); if (!d) continue;
          s.besucher += h == null ? d[bk].besucher : bis(d[bk].stdB, h);
          s.aufrufe += aufrufeVon(d, h);
          s.klicks += h == null ? d.klicks : bis(d.stdK, h);
          s.reg += h == null ? d.reg : bis(d.stdR, h);
          if (h == null) { s.webBesucher += d.web.besucher; s.echt += d.web.echt; s.klicksEcht += d.web.klicksEcht; }   // „echt“ gibt es nur je ganzem Tag
        }
        return s;
      };
      const reihe = [];
      if (z === 1) { const d = api.tagDaten(w.tag); for (let h = 0; h <= w.stunde; h++) reihe.push({ stunde: h, besucher: d ? d[bk].stdB[h] : 0, reg: d ? d.stdR[h] : 0 }); }
      else for (const tag of jetztTage) { const d = api.tagDaten(tag); reihe.push({ tag, besucher: d ? d[bk].besucher : 0, reg: d ? d.reg : 0 }); }
      // Verteilungen über den Zeitraum
      const verteil = (feld) => { const o = {}; for (const tag of jetztTage) { const d = api.tagDaten(tag); if (d) for (const [k, v] of Object.entries(d[bk][feld])) o[k] = (o[k] || 0) + v; } return o; };
      const liste = (o) => Object.entries(o).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
      const regQ = {}, regK = {}, tri = { besucher: 0, jetzt_spielen: 0, reg_fenster: 0, registriert: 0, mission_start: 0, mission_sieg: 0 }, seiten = {};
      for (const tag of jetztTage) { const d = api.tagDaten(tag); if (d) for (const b of bereich === "web" ? ["web"] : bereich === "spiel" ? ["spiel"] : ["web", "spiel"]) for (const [k, v] of Object.entries(d[b].seiten)) seiten[k] = (seiten[k] || 0) + v; }
      for (const tag of jetztTage) {
        const d = api.tagDaten(tag); if (!d) continue;
        for (const [k, v] of Object.entries(d.regQuellen)) regQ[k] = (regQ[k] || 0) + v;
        for (const [k, v] of Object.entries(d.regKampagnen)) regK[k] = (regK[k] || 0) + v;
        tri.besucher += d.web.besucher; for (const s of TRICHTER_SCHRITTE) tri[s] += d.trichter[s];
      }
      const quellen = verteil("quellen"), kamp = verteil("kampagnen");
      const herkunft = [...new Set([...Object.keys(quellen), ...Object.keys(regQ)])].map((name) => ({ name, besucher: quellen[name] || 0, reg: regQ[name] || 0 }))
        .sort((a, b) => b.besucher - a.besucher || b.reg - a.reg || (a.name < b.name ? -1 : 1));
      const kampagnen = [...new Set([...Object.keys(kamp), ...Object.keys(regK)])].map((k) => { const [kampagne, quelle] = k.split("|"); return { kampagne, quelle: quelle || "", besucher: kamp[k] || 0, reg: regK[k] || 0 }; })
        .sort((a, b) => b.besucher - a.besucher || b.reg - a.reg);
      // „Echte Besucher“ (nur Website): Summen über den Zeitraum. basisSeiten = Summe der echten Seitenaufrufe (Bezug für die Scrolltiefe)
      const echt = { besucher: 0, basisSeiten: 0, tiefe: { 25: 0, 50: 0, 75: 0, 100: 0 }, dauer: { u10: 0, u30: 0, u120: 0, ue120: 0 }, klicks: 0 };
      const eV = { seiten: {}, geraete: {}, laender: {}, quellen: {}, klicksLaender: {} };
      for (const tag of jetztTage) {
        const d = api.tagDaten(tag); if (!d) continue;
        const wb = d.web;
        echt.besucher += wb.echt; echt.klicks += wb.klicksEcht;
        for (const x of TIEFEN) echt.tiefe[x] += wb.tiefe[x];
        for (const x of Object.keys(echt.dauer)) echt.dauer[x] += wb.dauer[x];
        for (const [k, v] of Object.entries(wb.echtSeiten)) { eV.seiten[k] = (eV.seiten[k] || 0) + v; echt.basisSeiten += v; }
        for (const [f, q] of [["geraete", wb.echtGeraete], ["laender", wb.echtLaender], ["quellen", wb.echtQuellen], ["klicksLaender", wb.klicksLaender]]) for (const [k, v] of Object.entries(q)) eV[f][k] = (eV[f][k] || 0) + v;
      }
      echt.seiten = liste(eV.seiten); echt.geraete = liste(eV.geraete); echt.laender = liste(eV.laender); echt.quellen = liste(eV.quellen); echt.klicksLaender = liste(eV.klicksLaender);
      // Eigene Geräte (getrennt gezählt): Besuche je Tag und Gerät einmal, Aufrufe, Registrierungen
      const eigene = { besucher: 0, aufrufe: 0, reg: 0 }, egG = {};
      for (const tag of jetztTage) {
        const d = api.tagDaten(tag); if (!d) continue;
        const x = d.eigene[bk]; eigene.besucher += x.besucher; eigene.aufrufe += x.aufrufe; eigene.reg += d.eigene.reg;
        for (const [k, v] of Object.entries(x.geraete)) egG[k] = (egG[k] || 0) + v;
      }
      eigene.geraete = liste(egG);
      const aktuell = summe(jetztTage), vor = z === 1 ? summe(vorTage, w.stunde) : summe(vorTage);
      const hatDaten = (tag) => { const d = api.tagDaten(tag); return !!d && (d.alle.besucher > 0 || d.reg > 0 || d.web.aufrufe > 0 || d.spiel.aufrufe > 0); };
      const leer = !jetztTage.some(hatDaten) && !vorTage.some(hatDaten);
      return { stand: t, heute: w.tag, stunde: w.stunde, tage: z, bereich, live: api.liveZahlen(), liveDetail: api.liveDetail(), von: jetztTage[0], bis: w.tag, vorVon: vorTage[0], vorBis: vorTage[vorTage.length - 1],
        vorName: z === 1 ? "gestern bis zur gleichen Uhrzeit" : "Vorzeitraum", leer, aktuell, vor, echt, eigene, reihe, trichter: tri, herkunft, kampagnen,
        geraete: liste(verteil("geraete")), laender: liste(verteil("laender")), seiten: liste(seiten) };
    },
  };
  function schritt(name, id) { if (!ids.schritt[name].has(id)) { ids.schritt[name].add(id); heute.trichter[name]++; } }
  return api;
}

// ---------- HTTP: POST /api/zaehler ----------
// Der Zähler läuft auch von skaldenfeld.com (andere Adresse als spiel.skaldenfeld.com). CORS ist eng gehalten: nur die Origins
// https://skaldenfeld.com, https://www.skaldenfeld.com und lokal (localhost/127.0.0.1); ohne Cookies/Credentials. Fremde Origins → 403.
// Das Zähl-Skript schickt „text/plain“ (einfache Anfrage ohne Vorabprüfung); der Körper ist trotzdem JSON.
export function zaehlerHandler(stat) {
  return async function zaehler(req, res) {
    const url = req.url.split("?")[0];
    if (url !== "/api/zaehler") return false;
    const o = origin(req);
    const kopf = { "Cache-Control": "no-store", Vary: "Origin" };
    if (o.ok && o.fremd) { kopf["Access-Control-Allow-Origin"] = o.origin; }
    const ende = (code, text) => { res.writeHead(code, text ? { ...kopf, "Content-Type": "application/json; charset=utf-8" } : kopf); res.end(text ? JSON.stringify({ fehler: text }) : undefined); return true; };
    if (!o.ok) return ende(403, "Nicht erlaubt");
    if (req.method === "OPTIONS") {
      if (o.fremd) { kopf["Access-Control-Allow-Methods"] = "POST, OPTIONS"; kopf["Access-Control-Allow-Headers"] = "Content-Type"; kopf["Access-Control-Max-Age"] = "86400"; }
      return ende(204);
    }
    if (req.method !== "POST") return ende(405, "Nur POST");
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?";
    try {
      if (stat.gebremst(ip)) { req.resume(); return ende(429, "Zu viele Ereignisse"); }
      if (Number(req.headers["content-length"]) > MAX_KOERPER) { req.resume(); return ende(413, "Zu groß"); }
      const b = await koerper(req, MAX_KOERPER);
      const r = stat.zaehlen({ ip, ua: String(req.headers["user-agent"] || ""), e: b });
      return r.ok ? ende(204) : ende(r.code || 400, r.grund);
    } catch (e) {
      return ende(e.code === 413 ? 413 : 400, e.code === 413 ? "Zu groß" : "Fehlerhafte Anfrage");
    }
  };
}

// Beim Start und danach einmal täglich alte Tagesdateien löschen; der Zeitgeber hält den Prozess nicht am Leben.
export function statistikAufraeumenPlanen(stat, { intervallMs = 864e5 } = {}) {
  const lauf = () => { try { return stat.aufraeumen(); } catch (e) { console.error("Statistik aufräumen:", e.message); return []; } };
  lauf();
  const t = setInterval(lauf, intervallMs); t.unref?.();
  return t;
}
