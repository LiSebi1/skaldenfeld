// Social-Pakete (Admin-Bereich „📣 Kanäle → Social“ und Zugang für Muse).
// Pakete liegen als Ordner <id>/ im Social-Ordner (Umgebungsvariable SKALDENFELD_SOCIAL, Standard: Geschwister-Ordner „social“ neben dem
// Datenordner; live /var/lib/skaldenfeld/social). Ein Paket = paket.json + die dort aufgeführten Dateien (MP4-Clips, JPG-Bilder, Vorschaubilder).
// Der Server liest sie nur; erzeugt werden sie am PC vom Werkzeug. Schnittstelle: siehe Abschnitt „Social“ in server/ADMIN-API.md.
//
// Ablage im Datenordner (über die Admin-Ablage):
//   social-stand.json  { "<paket-id>": { tiktok: { zeit, von }, instagram: { zeit, von }, youtube: { zeit, von }, discord: { zeit, von } } }   Gepostet-Stand (atomar geschrieben)
//   social-muse.json   { hash, an, erstellt }   Zugang für Muse: NUR die SHA-256-Prüfsumme des Schlüssels; der Link steht nur direkt nach
//                      dem Erzeugen in der Antwort (danach nirgends mehr)
//
// Wege:
//   Admin (nur angemeldet, über adminHandler): GET social, POST social/gepostet, POST social/schluessel(/aus), GET social/datei, GET social/zip;
//         POST social/discord (server/admin.js) sendet ein Paket über den Webhook nach Discord – nur dort und nur von Hand, Muse kann das nicht
//   Muse (öffentlich, nur mit gültigem Schlüssel ?k=): /social/ (Seite), /api/social, /api/social/datei, /api/social/zip, /api/social/gepostet
//   Falscher/fehlender Schlüssel = 404 (verrät nicht, dass es die Seite gibt); nach 20 Fehlversuchen je Adresse und Stunde 429.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync, readdirSync, lstatSync, createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { sende, koerper } from "./konto.js";
import { beitragPosten, WEBHOOK_DATEI_MAX, NACHRICHT_MAX, MAX_BILDER } from "./discord.js";

export const SOCIAL_GRENZEN = { datei: 60 * 1024 * 1024, paket: 80 * 1024 * 1024, dateien: 30, text: 4000, titel: 120, json: 64 * 1024 };
export const KANAELE = ["tiktok", "instagram", "youtube", "discord"];   // bekannte Kanäle (Stand bleibt gespeichert)
export const AKTIVE_KANAELE = ["instagram", "youtube", "discord"];   // TikTok vorerst aus (Sebastian 21.12.2026) – zum Einschalten hier ergänzen
// YouTube zählt je Paket nur, wenn das Paket einen YouTube-Teil hat (alte Pakete ohne „youtube“ bleiben, wie sie waren); Discord genauso nur mit Discord-Text
export const kanaeleFuer = (p, aktiv = AKTIVE_KANAELE) => aktiv.filter((k) => (k === "youtube" || k === "discord" ? !!(p && p[k]) : !(p && p.youtube && p.youtube.art === "video")));   // ein langes Video (Querformat) zählt nicht für Instagram/TikTok
export const YOUTUBE_GRENZEN = { titel: 100, beschreibung: 4000, kommentar: 500, tags: 15, tag: 30, tagsSumme: 400, shortSekunden: 60, breite: 1080, hoehe: 1920, videoSekunden: 600, videoBreite: 1920, videoHoehe: 1080,
  titelbild: { bytes: 2 * 1024 * 1024, short: { verhaeltnis: [9, 16], breite: 1080, hoehe: 1920 }, video: { verhaeltnis: [16, 9], breite: 1280, hoehe: 720 } } };   // Titelbild (Thumbnail): Mindestmaße je Art, höchstens 2 MB
// Schlagwörter dürfen nicht nach anderen Spielen klingen (verglichen ohne Groß-/Kleinschreibung, Leer- und Satzzeichen)
export const FREMDE_SPIELE = ["northgard", "stronghold", "runescape", "ageofempires", "warcraft", "starcraft", "civilization", "clashofclans", "minecraft", "factorio", "rimworld", "banished", "settlers", "totalwar", "anno1800", "valheim", "diablo", "skyrim", "pokemon"];
export const fremderSpielname = (s) => { const n = String(s).toLowerCase().replace(/[^a-z0-9]/g, ""); return FREMDE_SPIELE.some((x) => n.includes(x)); };
export const MUSE_FEHLVERSUCHE_PRO_STUNDE = 20;
const ID_MUSTER = /^[a-z0-9][a-z0-9.-]{0,63}$/, NAME_MUSTER = /^[a-z0-9][a-z0-9.-]{0,79}$/;
const TYPEN = { mp4: "video/mp4", jpg: "image/jpeg" };
const ERLAUBT_PAKET = ["v", "id", "anlass", "version", "zeit", "titel", "titel_en", "texte", "dateien", "youtube", "discord"];
const ERLAUBT_YOUTUBE = ["art", "vorschaubild", "titelbild", "datei", "titel", "beschreibung", "tags", "kommentar"];
// { de, en }: nur diese Sprachen, jede ein Text bis „max“ Zeichen (bei „pflicht“ beide und nicht leer)
const jeSprache = (o, max, pflicht) => ist(o) && nurBekannt(o, ["de", "en"]) && ["de", "en"].every((s) => (o[s] === undefined ? !pflicht : kette(o[s], max) && (!pflicht || o[s].trim() !== "")));
const ERLAUBT_DATEI = ["name", "art", "breite", "hoehe", "dauer_s", "beschriftung", "zu"];
const sha256 = (s) => createHash("sha256").update(s).digest();
const ist = (x) => x && typeof x === "object" && !Array.isArray(x);
const nurBekannt = (o, erlaubt) => Object.keys(o).every((k) => erlaubt.includes(k));
const ganz = (n, max) => Number.isInteger(n) && n >= 1 && n <= max;
const kette = (s, max) => typeof s === "string" && s.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s);

// ---------- Pakete lesen und streng prüfen ----------
// Gibt { paket } oder { grund } zurück. „ordnerName“ muss zur id in paket.json passen. Es werden nur Dateien zugelassen, die in „dateien“ stehen,
// als einfache Datei (kein Link, kein Ordner) existieren und nicht zu groß sind.
export function paketPruefen(ordnerName, roh, ordner, grenzen = SOCIAL_GRENZEN) {
  const p = roh;
  if (!ist(p)) return { grund: "paket.json ist kein Objekt" };
  if (!nurBekannt(p, ERLAUBT_PAKET)) return { grund: "unbekanntes Feld in paket.json: " + Object.keys(p).find((k) => !ERLAUBT_PAKET.includes(k)) };
  if (p.v !== 1) return { grund: "v muss 1 sein" };
  if (typeof p.id !== "string" || !ID_MUSTER.test(p.id)) return { grund: "id ungültig (nur a-z, 0-9, Punkt, Bindestrich)" };
  if (p.id !== ordnerName) return { grund: "id passt nicht zum Ordnernamen" };
  if (p.anlass !== "release" && p.anlass !== "rangliste" && p.anlass !== "post") return { grund: "anlass muss release, rangliste oder post sein" };
  if (p.version !== undefined && (typeof p.version !== "string" || !/^[0-9a-z.-]{1,20}$/.test(p.version))) return { grund: "version ungültig" };
  if (typeof p.zeit !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(p.zeit) || !Number.isFinite(Date.parse(p.zeit))) return { grund: "zeit ist kein ISO-Zeitpunkt" };
  if (!kette(p.titel, grenzen.titel) || !p.titel.trim()) return { grund: "titel fehlt oder ist zu lang" };
  if (p.titel_en !== undefined && !kette(p.titel_en, grenzen.titel)) return { grund: "titel_en ungültig" };
  if (!ist(p.texte) || !nurBekannt(p.texte, ["de", "en"]) || !kette(p.texte.de, grenzen.text) || !kette(p.texte.en, grenzen.text)) return { grund: "texte.de/texte.en fehlen oder sind zu lang" };
  if (!Array.isArray(p.dateien) || !p.dateien.length || p.dateien.length > grenzen.dateien) return { grund: "dateien fehlt, ist leer oder hat zu viele Einträge" };
  const namen = new Set(), dateien = []; let summe = 0;
  for (const d of p.dateien) {
    if (!ist(d) || !nurBekannt(d, ERLAUBT_DATEI)) return { grund: "Dateieintrag ungültig oder mit unbekanntem Feld" };
    if (typeof d.name !== "string" || !NAME_MUSTER.test(d.name)) return { grund: "Dateiname ungültig: " + String(d.name).slice(0, 40) };
    if (namen.has(d.name)) return { grund: "Dateiname doppelt: " + d.name };
    namen.add(d.name);
    const endung = d.name.split(".").pop();
    if (d.art !== "clip" && d.art !== "bild" && d.art !== "vorschau" && d.art !== "titelbild") return { grund: "art ungültig bei " + d.name };
    if ((d.art === "clip") !== (endung === "mp4") || !TYPEN[endung]) return { grund: "Dateityp passt nicht zur Art bei " + d.name + " (Clip = .mp4, Bild/Vorschau/Titelbild = .jpg)" };
    if (d.breite !== undefined && !ganz(d.breite, 10000)) return { grund: "breite ungültig bei " + d.name };
    if (d.hoehe !== undefined && !ganz(d.hoehe, 10000)) return { grund: "hoehe ungültig bei " + d.name };
    if (d.dauer_s !== undefined && !(typeof d.dauer_s === "number" && d.dauer_s >= 0 && d.dauer_s <= 600)) return { grund: "dauer_s ungültig bei " + d.name };
    if (d.beschriftung !== undefined && !kette(d.beschriftung, 80)) return { grund: "beschriftung ungültig bei " + d.name };
    if (d.zu !== undefined && (d.art !== "vorschau" || typeof d.zu !== "string")) return { grund: "zu nur bei Vorschaubildern erlaubt" };
    let s;
    try { s = lstatSync(join(ordner, ordnerName, d.name)); } catch { return { grund: "Datei fehlt: " + d.name }; }
    if (!s.isFile()) return { grund: "keine einfache Datei: " + d.name };
    if (s.size > grenzen.datei) return { grund: "Datei zu groß: " + d.name };
    summe += s.size;
    dateien.push({ name: d.name, art: d.art, ...(d.breite ? { breite: d.breite } : {}), ...(d.hoehe ? { hoehe: d.hoehe } : {}), ...(d.dauer_s !== undefined ? { dauer_s: d.dauer_s } : {}),
      ...(d.beschriftung ? { beschriftung: d.beschriftung } : {}), ...(d.zu ? { zu: d.zu } : {}), groesse: s.size });
  }
  if (summe > grenzen.paket) return { grund: "Paket zu groß" };
  for (const d of dateien) if (d.zu !== undefined && !dateien.some((c) => c.name === d.zu && c.art === "clip")) return { grund: "Vorschau verweist auf keinen Clip: " + d.name };
  let youtube;
  if (p.youtube !== undefined) {
    const y = youtubePruefen(p.youtube, dateien);
    if (y.grund) return { grund: y.grund };
    youtube = y.youtube;
  }
  const lose = dateien.find((d) => d.art === "titelbild" && !(youtube && youtube.titelbild === d.name));
  if (lose) return { grund: "Titelbild wird im YouTube-Teil nicht genannt: " + lose.name };
  let discord;
  if (p.discord !== undefined) {
    const d = discordPruefen(p.discord);
    if (d.grund) return { grund: d.grund };
    discord = d.discord;
  }
  return { paket: { id: p.id, anlass: p.anlass, version: p.version || null, zeit: p.zeit, titel: p.titel.trim(), titel_en: p.titel_en || null, texte: { de: p.texte.de, en: p.texte.en }, dateien, ...(youtube ? { youtube } : {}), ...(discord ? { discord } : {}), groesse: summe } };
}

// YouTube-Teil eines Pakets: Short (Standard; ein vorhandener Clip, höchstens 60 s, 1080x1920) oder mit art „video“ ein normales Video (1920x1080, höchstens 10 min, mit Vorschaubild), Titel/Beschreibung DE+EN, Schlagwörter, Kommentar-Vorschlag.
// Gibt { youtube } oder { grund } zurück; „dateien“ sind die schon geprüften Dateieinträge des Pakets.
export function youtubePruefen(y, dateien) {
  const G = YOUTUBE_GRENZEN, f = (grund) => ({ grund: "youtube: " + grund });
  if (!ist(y) || !nurBekannt(y, ERLAUBT_YOUTUBE)) return f("kein Objekt oder unbekanntes Feld");
  const clip = typeof y.datei === "string" ? dateien.find((d) => d.name === y.datei && d.art === "clip") : null;
  if (!clip) return f("datei verweist auf keinen Clip des Pakets");
  if (y.art !== undefined && y.art !== "short" && y.art !== "video") return f("art muss short oder video sein");
  const video = y.art === "video", bild = y.vorschaubild;
  if (bild !== undefined && (!video || typeof bild !== "string" || !dateien.some((d) => d.name === bild && d.art === "bild"))) return f("vorschaubild gibt es nur bei art video und muss ein Bild des Pakets sein");
  if (y.titelbild !== undefined) {   // eigenes Titelbild: eigene Art „titelbild“, zählt damit weder für Instagram noch für Discord als Bild
    const T = G.titelbild[video ? "video" : "short"], [vb, vh] = T.verhaeltnis, tb = typeof y.titelbild === "string" ? dateien.find((d) => d.name === y.titelbild && d.art === "titelbild") : null;
    if (!tb) return f("titelbild verweist auf keine Datei der Art titelbild");
    if (!(tb.breite >= T.breite && tb.hoehe >= T.hoehe && tb.breite * vh === tb.hoehe * vb)) return f("das Titelbild muss " + vb + ":" + vh + " sein, mindestens " + T.breite + "x" + T.hoehe);
    if (tb.groesse > G.titelbild.bytes) return f("das Titelbild darf höchstens 2 MB haben");
  }
  if (video && !(clip.dauer_s <= G.videoSekunden && clip.breite === G.videoBreite && clip.hoehe === G.videoHoehe)) return f("das Video muss " + G.videoBreite + "x" + G.videoHoehe + " (16:9) sein und darf höchstens " + G.videoSekunden + " Sekunden dauern");
  if (!video && (typeof clip.dauer_s !== "number" || clip.dauer_s > G.shortSekunden)) return f("der Short darf höchstens " + G.shortSekunden + " Sekunden lang sein (dauer_s fehlt oder ist zu groß)");
  if (!video && (clip.breite !== G.breite || clip.hoehe !== G.hoehe)) return f("der Short muss " + G.breite + "x" + G.hoehe + " (9:16) sein");
  if (!jeSprache(y.titel, G.titel, true) || /[\r\n\t]/.test(y.titel.de + y.titel.en)) return f("titel.de/titel.en fehlen, sind leer, zu lang (höchstens " + G.titel + " Zeichen) oder mehrzeilig");
  if (!video && (!/#shorts/i.test(y.titel.de) || !/#shorts/i.test(y.titel.en))) return f("titel muss #Shorts enthalten");
  if (video && /#shorts/i.test(y.titel.de + y.titel.en)) return f("ein normales Video darf nicht #Shorts im Titel haben");
  if (!jeSprache(y.beschreibung, G.beschreibung, true)) return f("beschreibung.de/beschreibung.en fehlen oder sind zu lang (höchstens " + G.beschreibung + " Zeichen)");
  if (!Array.isArray(y.tags) || !y.tags.length || y.tags.length > G.tags) return f("tags fehlt oder hat zu viele Einträge (höchstens " + G.tags + ")");
  let summe = 0;
  for (const t of y.tags) {
    if (typeof t !== "string" || !t.trim() || t.length > G.tag || /[#,\r\n\t]/.test(t) || !kette(t, G.tag)) return f("ein Schlagwort ist ungültig (nicht leer, höchstens " + G.tag + " Zeichen, ohne #, Komma und Zeilenumbruch)");
    if (fremderSpielname(t)) return f("Schlagwort nennt ein anderes Spiel: " + t.slice(0, 30));
    summe += t.length + 1;
  }
  if (new Set(y.tags.map((t) => t.toLowerCase())).size !== y.tags.length) return f("Schlagwörter doppelt");
  if (summe > G.tagsSumme) return f("Schlagwörter zusammen zu lang (höchstens " + G.tagsSumme + " Zeichen)");
  if (y.kommentar !== undefined && !jeSprache(y.kommentar, G.kommentar, false)) return f("kommentar ungültig (höchstens " + G.kommentar + " Zeichen je Sprache)");
  const sp = (o) => ({ de: o.de.trim(), en: o.en.trim() });
  return { youtube: { ...(video ? { art: "video" } : {}), ...(bild ? { vorschaubild: bild } : {}), ...(y.titelbild ? { titelbild: y.titelbild } : {}), datei: y.datei, titel: sp(y.titel), beschreibung: { de: y.beschreibung.de.trim(), en: y.beschreibung.en.trim() }, tags: y.tags.map((t) => t.trim()), ...(y.kommentar ? { kommentar: { de: (y.kommentar.de || "").trim(), en: (y.kommentar.en || "").trim() } } : {}) } };
}

// Discord-Teil eines Pakets: { de, en } in Discord-Schreibweise. Beide Texte gehen in EINER Nachricht hinaus (Deutsch, Trenner, Englisch) und müssen
// zusammen in deren Zeichengrenze passen. Ohne Hashtags, mit Link zum Spiel, ohne Erwähnungen (der Text wird auch von Hand kopiert, dort schützt allowed_mentions nicht).
// Gibt { discord: { de, en, text } } oder { grund } zurück; „text“ ist genau das, was gesendet wird.
export const DISCORD_TRENNER = "\n\n🇬🇧 **English**\n";
const SPIEL_LINK = /https:\/\/(?:spiel\.)?skaldenfeld\.com(?![\w.-]*\w)/i;
const HASHTAG = /(?:^|[^\p{L}\p{N}_&/])#[\p{N}_]*\p{L}/u;   // „# Überschrift“ und „Platz #1“ sind erlaubt
export function discordPruefen(d) {
  const f = (grund) => ({ grund: "discord: " + grund });
  if (!ist(d) || !nurBekannt(d, ["de", "en"])) return f("kein Objekt oder unbekanntes Feld");
  if (!jeSprache(d, NACHRICHT_MAX, true)) return f("de/en fehlen, sind leer oder zu lang (zusammen höchstens " + NACHRICHT_MAX + " Zeichen)");
  const [de, en] = [d.de, d.en].map((t) => t.replace(/\r\n?/g, "\n").trim());
  for (const [s, t] of [["de", de], ["en", en]]) {
    if (HASHTAG.test(t)) return f(s + " enthält Hashtags (in Discord ohne Wirkung)");
    if (/@(?:everyone|here)\b|<@|<#\d/i.test(t)) return f(s + " enthält eine Erwähnung (@everyone, @here, Person, Rolle oder Kanal)");
    if (!SPIEL_LINK.test(t)) return f(s + " ohne Link zum Spiel (https://spiel.skaldenfeld.com)");
  }
  const text = de + DISCORD_TRENNER + en;
  if (text.length > NACHRICHT_MAX) return f("Texte zusammen zu lang: " + text.length + " von höchstens " + NACHRICHT_MAX + " Zeichen (mit Trenner)");
  return { discord: { de, en, text } };
}
// Welche Dateien gehen nach Discord mit? Höchstens MAX_BILDER Bilder und EIN Clip (der erste, der unter die Dateigrenze passt; so kann ein Paket
// zusätzlich eine kleinere Fassung mitbringen). „weggelassen“ nennt den Rest mit Grund, damit die Vorschau es sagen kann.
export function discordDateien(paket, grenze = WEBHOOK_DATEI_MAX) {
  const bilder = [], weggelassen = []; let clip = null;
  const weg = (d, grund) => weggelassen.push({ name: d.name, art: d.art, groesse: d.groesse, grund });
  for (const d of paket.dateien) {
    if (d.art !== "bild" && d.art !== "clip") continue;   // Vorschau- und Titelbilder gehören nicht in den Beitrag
    if (d.groesse > grenze) weg(d, "zu groß");
    else if (d.art === "clip") { if (clip) weg(d, "nur ein Clip je Beitrag"); else clip = d.name; }
    else if (bilder.length >= MAX_BILDER) weg(d, "höchstens " + MAX_BILDER + " Bilder");
    else bilder.push(d.name);
  }
  return { bilder, clip, weggelassen, grenze };
}

const GEMELDET = new Set();
// Liest alle Pakete, neueste zuerst. Kaputte werden übersprungen und in „uebersprungen“ genannt (id + Grund).
export function paketeLesen(ordner, grenzen = SOCIAL_GRENZEN) {
  const pakete = [], uebersprungen = [];
  let eintraege = [];
  try { eintraege = readdirSync(ordner, { withFileTypes: true }); } catch { return { pakete, uebersprungen }; }
  for (const e of eintraege) {
    if (!e.isDirectory() || e.name.startsWith(".")) continue;
    let r;
    try {
      const pj = join(ordner, e.name, "paket.json"), s = lstatSync(pj);
      if (!s.isFile() || s.size > grenzen.json) throw new Error("paket.json fehlt oder ist zu groß");
      r = paketPruefen(e.name, JSON.parse(readFileSync(pj, "utf8")), ordner, grenzen);
    } catch (f) { r = { grund: f instanceof SyntaxError ? "paket.json ist kein gültiges JSON" : (f && f.code === "ENOENT" ? "paket.json fehlt" : String(f && f.message || f).slice(0, 80)) }; }
    if (r.paket) pakete.push(r.paket);
    else {
      uebersprungen.push({ id: e.name.slice(0, 64), grund: r.grund });
      const m = e.name.slice(0, 64) + "|" + r.grund;
      if (!GEMELDET.has(m) && GEMELDET.size < 500) { GEMELDET.add(m); console.warn("Social-Paket übersprungen:", e.name.slice(0, 64), "-", r.grund); }   // je Grund nur einmal ins Log
    }
  }
  pakete.sort((a, b) => Date.parse(b.zeit) - Date.parse(a.zeit) || (a.id < b.id ? 1 : -1));
  return { pakete, uebersprungen };
}

// „aktiv“ = die Kanäle, die für dieses Paket zählen (siehe kanaeleFuer: YouTube nur bei Paketen mit YouTube-Teil)
export const paketStatus = (stand, aktiv = AKTIVE_KANAELE) => { const n = aktiv.filter((k) => stand && stand[k]).length; return n === 0 ? "neu" : n === aktiv.length ? "fertig" : "halb"; };

// Ansicht für Admin und Muse (Muse bekommt keine „uebersprungen“-Liste und keine Schlüssel-Angaben)
export function socialAnsicht(A, ordner, { admin = false } = {}) {
  const { pakete, uebersprungen } = paketeLesen(ordner), stand = A.socialStand();
  const liste = pakete.map((p) => {
    const st = ist(stand[p.id]) ? stand[p.id] : {};
    const kanaele = kanaeleFuer(p);   // je Paket: alte Pakete ohne YouTube-Teil kennen nur Instagram
    return { ...p, ...(admin && p.discord ? { discordVorschau: discordDateien(p) } : {}), kanaele, stand: Object.fromEntries(KANAELE.filter((k) => ist(st[k])).map((k) => [k, { zeit: String(st[k].zeit || ""), von: String(st[k].von || "") }])), status: paketStatus(st, kanaele) };
  });
  const r = { pakete: liste, neu: liste.filter((p) => p.status === "neu").length, kanaele: AKTIVE_KANAELE.slice() };
  if (admin) { r.uebersprungen = uebersprungen; r.muse = museStatus(A); }
  return r;
}

// ---------- Gepostet-Stand ----------
export function gepostetSetzen(A, ordner, b, von, jetzt = Date.now()) {
  if (!ist(b) || typeof b.id !== "string" || !KANAELE.includes(b.kanal) || typeof b.gepostet !== "boolean") return { ok: false, code: 400, grund: "id, kanal (tiktok|instagram|youtube|discord) und gepostet (true|false) nötig" };
  const paket = paketeLesen(ordner).pakete.find((p) => p.id === b.id);
  if (!paket) return { ok: false, code: 404, grund: "Paket nicht gefunden" };
  if (b.kanal === "youtube" && !paket.youtube) return { ok: false, code: 400, grund: "Dieses Paket hat keinen YouTube-Teil" };
  if (b.kanal === "discord" && !paket.discord) return { ok: false, code: 400, grund: "Dieses Paket hat keinen Discord-Text" };
  const stand = A.socialStand(), e = ist(stand[b.id]) ? stand[b.id] : {};
  if (b.gepostet) e[b.kanal] = { zeit: new Date(jetzt).toISOString(), von: String(von).slice(0, 60) }; else delete e[b.kanal];
  if (Object.keys(e).length) stand[b.id] = e; else delete stand[b.id];
  A.socialStandSchreiben(stand);
  return { ok: true };
}

// ---------- Auf Discord posten (nur Admin, nur von Hand) ----------
// b = { id, nochmals? }. Schon gepostet (egal ob gesendet oder abgehakt) → 409, außer mit nochmals: true. Nach Erfolg: Haken gesetzt, Verlauf ergänzt.
// Der Aufrufer (server/admin.js) sorgt dafür, dass nie zwei Sendungen gleichzeitig laufen.
export async function socialDiscordPosten(A, ordner, b, von, { sende: sendeFn, jetzt = Date.now() } = {}) {
  if (!ist(b) || typeof b.id !== "string" || (b.nochmals !== undefined && typeof b.nochmals !== "boolean")) return { ok: false, code: 400, grund: "id nötig, nochmals nur true oder false" };
  const paket = paketeLesen(ordner).pakete.find((p) => p.id === b.id);
  if (!paket) return { ok: false, code: 404, grund: "Paket nicht gefunden" };
  if (!paket.discord) return { ok: false, code: 400, grund: "Dieses Paket hat keinen Discord-Text" };
  const alt = A.socialStand()[paket.id], schon = ist(alt) && ist(alt.discord);
  if (schon && b.nochmals !== true) return { ok: false, code: 409, grund: "Dieses Paket ist auf Discord schon gepostet" };
  if (!A.discordWebhookGesetzt()) return { ok: false, code: 400, grund: "Kein Webhook hinterlegt" };
  const wahl = discordDateien(paket), dateien = [];
  try {
    for (const name of [...wahl.bilder, ...(wahl.clip ? [wahl.clip] : [])]) dateien.push({ name, typ: TYPEN[name.split(".").pop()], daten: await readFile(join(ordner, paket.id, name)) });
  } catch { return { ok: false, code: 500, grund: "Eine Datei des Pakets ist nicht lesbar – es wurde nichts gesendet" }; }
  const r = await beitragPosten(A, { paket: paket.id, titel: paket.titel, text: paket.discord.text, dateien, von, nochmals: schon, jetzt, ...(sendeFn ? { sende: sendeFn } : {}) });
  if (!r.ok) return { ok: false, code: 502, grund: r.grund, retryAfter: r.retryAfter };
  const stand = A.socialStand();   // frisch lesen: während des Sendens könnte jemand einen anderen Haken gesetzt haben
  stand[paket.id] = { ...(ist(stand[paket.id]) ? stand[paket.id] : {}), discord: { zeit: new Date(jetzt).toISOString(), von: String(von).slice(0, 60) } };
  A.socialStandSchreiben(stand);
  return { ok: true, titel: paket.titel, dateien: dateien.map((d) => d.name) };
}

// ---------- Zugang für Muse (Schlüssel nur als SHA-256 gespeichert) ----------
export function museStatus(A) {
  const m = A.socialMuse();
  return { gesetzt: !!m.hash, an: !!(m.hash && m.an), erstellt: m.erstellt || null };
}
export function museErzeugen(A, jetzt = Date.now()) {   // alter Schlüssel ist sofort ungültig; der neue steht NUR in dieser Antwort
  const schluessel = randomBytes(32).toString("base64url");
  A.socialMuseSchreiben({ hash: sha256(schluessel).toString("hex"), an: true, erstellt: new Date(jetzt).toISOString() });
  return { ...museStatus(A), schluessel, pfad: "/social/?k=" + schluessel };
}
export function museAusschalten(A) {
  const m = A.socialMuse();
  if (m.hash) { m.an = false; A.socialMuseSchreiben(m); }
  return museStatus(A);
}
export function musePruefen(A, versuch) {   // zeitkonstant: gleich lange Prüfsummen
  const m = A.socialMuse();
  if (!m.hash || typeof m.hash !== "string" || !m.an || typeof versuch !== "string" || !versuch || versuch.length > 200) return false;
  const soll = Buffer.from(m.hash, "hex"), ist2 = sha256(versuch);
  return soll.length === ist2.length && timingSafeEqual(soll, ist2);
}
export function museBremse(jetzt = () => Date.now()) {
  const falsch = new Map();
  const frisch = (l) => l.filter((t) => jetzt() - t < 3600e3);
  return {
    gesperrt(ip) { const l = frisch(falsch.get(ip) || []); falsch.set(ip, l); return l.length >= MUSE_FEHLVERSUCHE_PRO_STUNDE; },
    fehlversuch(ip) { const l = frisch(falsch.get(ip) || []); l.push(jetzt()); falsch.set(ip, l); },
  };
}
const ipVon = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?";

// ---------- ZIP (gespeichert, ohne Kompression) ----------
let CRC_TABELLE = null;
export function crc32(buf, start = 0) {
  if (!CRC_TABELLE) { CRC_TABELLE = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_TABELLE[n] = c >>> 0; } }
  let c = (start ^ 0xFFFFFFFF) >>> 0;
  for (let i = 0; i < buf.length; i++) c = CRC_TABELLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
// Bauen aus [{ name, daten: Buffer }]; Zeitstempel = DOS-Format aus „zeit“ (UTC), Namen als UTF-8 (Bit 11)
export function zipAusEintraegen(eintraege, zeit = Date.now()) {
  const d = new Date(zeit), dosZeit = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1);
  const dosDatum = (Math.max(0, d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  const teile = [], zentral = []; let pos = 0;
  for (const e of eintraege) {
    const name = Buffer.from(e.name, "utf8"), crc = crc32(e.daten), kopf = Buffer.alloc(30);
    kopf.writeUInt32LE(0x04034b50, 0); kopf.writeUInt16LE(20, 4); kopf.writeUInt16LE(0x0800, 6); kopf.writeUInt16LE(0, 8);
    kopf.writeUInt16LE(dosZeit, 10); kopf.writeUInt16LE(dosDatum, 12); kopf.writeUInt32LE(crc, 14); kopf.writeUInt32LE(e.daten.length, 18); kopf.writeUInt32LE(e.daten.length, 22);
    kopf.writeUInt16LE(name.length, 26); kopf.writeUInt16LE(0, 28);
    const z = Buffer.alloc(46);
    z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(20, 4); z.writeUInt16LE(20, 6); z.writeUInt16LE(0x0800, 8); z.writeUInt16LE(0, 10);
    z.writeUInt16LE(dosZeit, 12); z.writeUInt16LE(dosDatum, 14); z.writeUInt32LE(crc, 16); z.writeUInt32LE(e.daten.length, 20); z.writeUInt32LE(e.daten.length, 24);
    z.writeUInt16LE(name.length, 28); z.writeUInt32LE(pos, 42);
    zentral.push(z, name);
    teile.push(kopf, name, e.daten); pos += 30 + name.length + e.daten.length;
  }
  const zBytes = Buffer.concat(zentral), ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0); ende.writeUInt16LE(eintraege.length, 8); ende.writeUInt16LE(eintraege.length, 10); ende.writeUInt32LE(zBytes.length, 12); ende.writeUInt32LE(pos, 16);
  return Buffer.concat([...teile, zBytes, ende]);
}
// ZIP eines geprüften Pakets: Clips und Bilder (ohne Vorschaubilder) + text-de.txt und text-en.txt
export async function zipBauen(paket, ordner) {
  const eintraege = [];
  for (const d of paket.dateien) if (d.art !== "vorschau") eintraege.push({ name: d.name, daten: await readFile(join(ordner, paket.id, d.name)) });
  eintraege.push({ name: "text-de.txt", daten: Buffer.from(paket.texte.de + "\n", "utf8") }, { name: "text-en.txt", daten: Buffer.from(paket.texte.en + "\n", "utf8") });
  if (paket.youtube) {   // YouTube-Short: Titel, Beschreibung, Schlagwörter, Kommentar als Textdatei je Sprache (der Short selbst liegt schon als Clip im ZIP)
    const y = paket.youtube;
    for (const sp of ["de", "en"]) {
      const t = [(y.art === "video" ? "Video-Datei (normales Video, kein Short): " : "Short-Datei: ") + y.datei, ...(y.titelbild ? ["Titelbild: " + y.titelbild] : y.vorschaubild ? ["Vorschaubild: " + y.vorschaubild] : []), "", "TITEL", y.titel[sp], "", "BESCHREIBUNG", y.beschreibung[sp], "", "SCHLAGWÖRTER", y.tags.join(", ")];
      if (y.kommentar && y.kommentar[sp]) t.push("", "ANGEPINNTER KOMMENTAR (Vorschlag)", y.kommentar[sp]);
      eintraege.push({ name: "youtube-" + sp + ".txt", daten: Buffer.from(t.join("\n") + "\n", "utf8") });
    }
  }
  if (paket.discord) eintraege.push({ name: "discord.txt", daten: Buffer.from(paket.discord.text + "\n", "utf8") });   // fertig zum Einfügen: Deutsch, dann Englisch
  return zipAusEintraegen(eintraege, Date.parse(paket.zeit));
}

// ---------- Einzeldatei mit Range ----------
// „bytes=a-b“, „a-“, „-n“; ungültig → 416. Gibt { start, ende } oder null (keine Range) oder "falsch".
export function rangeLesen(kopf, groesse) {
  if (kopf === undefined || kopf === "") return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(kopf).trim());
  if (!m || (m[1] === "" && m[2] === "")) return "falsch";
  let start, ende;
  if (m[1] === "") { const n = Number(m[2]); if (!n) return "falsch"; start = Math.max(0, groesse - n); ende = groesse - 1; }
  else { start = Number(m[1]); ende = m[2] === "" ? groesse - 1 : Math.min(Number(m[2]), groesse - 1); }
  if (!(start <= ende) || start >= groesse) return "falsch";
  return { start, ende };
}
function dateiSenden(req, res, paket, name, ordner, kopf, herunterladen) {
  const d = paket.dateien.find((x) => x.name === name);
  if (!d) return false;
  const pfad = join(ordner, paket.id, d.name);
  let s; try { s = lstatSync(pfad); } catch { return false; }
  if (!s.isFile()) return false;
  const typ = TYPEN[d.name.split(".").pop()], r = rangeLesen(req.headers.range, s.size);
  const k = { "Content-Type": typ, "Accept-Ranges": "bytes", "Cache-Control": "private, no-cache", "X-Content-Type-Options": "nosniff", "Content-Disposition": (herunterladen ? "attachment" : "inline") + '; filename="' + d.name + '"', ...kopf };
  if (r === "falsch") { res.writeHead(416, { ...k, "Content-Range": "bytes */" + s.size }).end(); return true; }
  const von = r ? r.start : 0, bis = r ? r.ende : s.size - 1;
  res.writeHead(r ? 206 : 200, { ...k, "Content-Length": bis - von + 1, ...(r ? { "Content-Range": "bytes " + von + "-" + bis + "/" + s.size } : {}) });
  if (req.method === "HEAD" || s.size === 0) { res.end(); return true; }
  const strom = createReadStream(pfad, { start: von, end: bis });
  strom.on("error", () => res.destroy());
  res.on("close", () => strom.destroy());
  strom.pipe(res);
  return true;
}

// ---------- Muse-Seite ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SEITEN_KOPF = {
  "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow",
  "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self'; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const API_KOPF = { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
export const MUSE_SEITE = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer"><meta name="color-scheme" content="dark"><title>Skaldenfeld Social</title>
<style>
:root{--grund:#141110;--flaeche:#1d1815;--flaeche2:#262019;--linie:#332a22;--text:#f0e7d6;--dim:#a99a82;--gold:#e6bc52;--frost:#7fb4d4;--gut:#6fbf73;--schlecht:#f08a76;color-scheme:dark}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--grund);color:var(--text);font:15px/1.5 system-ui,"Segoe UI",sans-serif}
main{max-width:1000px;margin:0 auto;padding-block:20px 40px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
h1{font-family:Georgia,serif;color:var(--gold);font-size:28px;margin:0 0 4px}.unter{color:var(--dim);margin:0 0 16px;font-size:14px}
.paket{background:var(--flaeche);border:1px solid var(--linie);border-radius:14px;padding:14px 16px;margin-bottom:14px}
.paket.neu{border-color:rgba(230,188,82,.55)}
.pk{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin-bottom:10px}.pk b{font-size:17px;overflow-wrap:anywhere}.pk .dim{color:var(--dim);font-size:13px}
.marke{font-size:11px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;border-radius:999px;padding:2px 9px}
.marke.neu{background:var(--gold);color:#1a0f05}.marke.halb{border:1px solid var(--frost);color:var(--frost)}.marke.fertig{border:1px solid var(--gut);color:var(--gut)}
.medien{display:flex;gap:10px;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch}
.clip,.bild{flex:none;border-radius:10px;overflow:hidden;border:1px solid var(--linie);background:#0b1626 center/cover;position:relative;padding:0;color:inherit;font:inherit;cursor:pointer}
.clip{width:120px;aspect-ratio:9/16}.bild{width:160px;aspect-ratio:1/1;cursor:default}
.clip::after{content:"▶";position:absolute;inset:0;display:grid;place-items:center;font-size:30px;color:rgba(255,255,255,.85);text-shadow:0 2px 10px rgba(0,0,0,.8)}
.clip span,.bild span{position:absolute;left:6px;bottom:6px;font-size:11px;font-weight:800;background:rgba(11,9,8,.75);border-radius:6px;padding:1px 6px;z-index:1;text-align:left}
.texte{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:10px}
.text{background:var(--grund);border:1px solid var(--linie);border-radius:10px;padding:10px 12px;font-size:13.5px;min-width:0}
.text .k{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:12px;color:var(--dim);font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.text p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
.knopf{background:var(--flaeche2);border:1px solid var(--linie);color:var(--text);border-radius:9px;padding:7px 12px;font:700 13.5px system-ui,sans-serif;cursor:pointer;white-space:nowrap;text-decoration:none;display:inline-block;min-height:36px}
.knopf.gold{background:var(--gold);color:#1a0f05;border-color:var(--gold)}
.aktionen{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
.haken{display:inline-flex;align-items:center;gap:6px;font-size:13.5px;font-weight:700;border:1px solid var(--linie);border-radius:9px;padding:6px 10px;min-height:44px}
.haken.ok{border-color:rgba(111,191,115,.55);color:var(--gut)}.haken input{accent-color:var(--gut);width:18px;height:18px}
.fehler{color:var(--schlecht);font-weight:700}
.fenster{position:fixed;inset:0;background:rgba(0,0,0,.85);display:grid;place-items:center;z-index:5;padding:12px}
.fenster[hidden]{display:none}.fenster video{max-height:86vh;max-width:100%;border-radius:10px;background:#000}
.fenster .knopf{position:absolute;top:max(10px,env(safe-area-inset-top,0px));right:10px}
.yt{margin-top:12px;border:1px solid var(--linie);border-radius:12px;padding:8px 12px 12px;background:var(--flaeche2)}
.yt>summary{cursor:pointer;font-weight:800;min-height:36px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.yt>summary .dim{color:var(--dim);font-weight:500;font-size:13px}
.tb{display:block;width:auto;max-width:100%;max-height:260px;border-radius:10px;border:1px solid var(--linie);margin-top:10px}.yt .unter{margin:6px 0 0}
.dc .knopf,.dc>summary,.yt .aktionen .knopf{min-height:44px}.yt .aktionen .knopf{display:inline-flex;align-items:center}.dc .text{background:#2b2d31}
.yt .k .dim{font-weight:500;text-transform:none;letter-spacing:0}
@media (max-width:700px){.texte{grid-template-columns:minmax(0,1fr)}}
</style></head><body><main>
<h1>📣 Skaldenfeld Social</h1><p class="unter">Pakete ansehen, herunterladen und „gepostet“ abhaken.</p>
<div id="liste"><p class="unter">Wird geladen …</p></div>
</main>
<div class="fenster" id="fenster" hidden><button class="knopf" id="zu" type="button">Schließen</button><video id="video" controls playsinline></video></div>
<script>
(function(){"use strict";
var K=new URLSearchParams(location.search).get("k")||"",$=function(i){return document.getElementById(i)};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function url(w,p){var q="k="+encodeURIComponent(K);for(var n in p)q+="&"+n+"="+encodeURIComponent(p[n]);return "/api/social"+w+"?"+q}
function zeit(z){var d=new Date(z);return isNaN(d)?"":d.toLocaleString("de-AT",{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"})}
function tag(z){var d=new Date(z);return isNaN(d)?"":d.toLocaleDateString("de-AT",{day:"numeric",month:"numeric"})}
var D=null,KA={tiktok:"TikTok",instagram:"Instagram",youtube:"▶️ YouTube",discord:"💬 Discord"};
function ytFeld(p,name,feld,o,zaehler){var h='<div class="texte">';[["de","Deutsch","Kopieren"],["en","English","Copy"]].forEach(function(s){var t=o[s[0]]||"";h+='<div class="text"><div class="k">'+name+" "+s[1]+(zaehler?' <span class="dim">'+t.length+"/"+zaehler+"</span>":"")+' <button type="button" class="knopf" data-kop="yt:'+feld+":"+s[0]+'" data-p="'+esc(p.id)+'">'+s[2]+"</button></div><p>"+esc(t)+"</p></div>"});return h+"</div>"}
function ytBlock(p){var y=p.youtube;if(!y)return "";var vi=y.art==="video",W=vi?"Video":"Short";var vd=p.dateien.filter(function(d){return d.name===y.datei})[0]||{};
 return '<details class="yt" open><summary>▶️ YouTube-'+W+' <span class="dim">· '+(vd.dauer_s?Math.round(vd.dauer_s)+" s · ":"")+esc(y.datei)+"</span></summary>"+(vi?'<p class="unter">Als normales Video hochladen (Querformat, kein Short)'+(y.titelbild?' und das Titelbild dazu setzen':y.vorschaubild?' und das Vorschaubild dazu setzen':'')+'.</p>':'')+
 '<div class="aktionen"><button type="button" class="knopf" data-clip="'+esc(y.datei)+'" data-p="'+esc(p.id)+'">▶ '+W+' ansehen</button><a class="knopf" href="'+url("/datei",{id:p.id,name:y.datei,dl:"1"})+'" download>⬇ '+W+' herunterladen</a>'+(y.titelbild?'<a class="knopf" href="'+url("/datei",{id:p.id,name:y.titelbild,dl:"1"})+'" download>⬇ Titelbild</a>':y.vorschaubild?'<a class="knopf" href="'+url("/datei",{id:p.id,name:y.vorschaubild,dl:"1"})+'" download>⬇ Vorschaubild</a>':'')+'</div>'+
 (y.titelbild?'<img class="tb" alt="Titelbild für YouTube" src="'+url("/datei",{id:p.id,name:y.titelbild})+'">'+(vi?"":'<p class="unter">Eigenes Titelbild hochladen geht nur, wenn YouTube es für den Kanal anbietet, sonst ein Einzelbild aus dem Video wählen.</p>'):"")+
 ytFeld(p,"Titel","titel",y.titel,100)+ytFeld(p,"Beschreibung","beschreibung",y.beschreibung)+
 '<div class="texte"><div class="text"><div class="k">Schlagwörter <button type="button" class="knopf" data-kop="yt:tags" data-p="'+esc(p.id)+'">Kopieren</button></div><p>'+esc(y.tags.join(", "))+"</p></div></div>"+
 (y.kommentar?ytFeld(p,"Angepinnter Kommentar","kommentar",y.kommentar):"")+"</details>"}
function dcBlock(p){var d=p.discord;if(!d)return "";var h='<details class="yt dc" open><summary>💬 Discord <span class="dim">· Deutsch und Englisch in einer Nachricht · '+d.text.length+' von 2000 Zeichen</span></summary><div class="aktionen"><button type="button" class="knopf" data-kop="dc:text" data-p="'+esc(p.id)+'">Ganze Nachricht kopieren</button></div><div class="texte">';
 [["de","Deutsch","Kopieren"],["en","English","Copy"]].forEach(function(s){h+='<div class="text"><div class="k">'+s[1]+' <button type="button" class="knopf" data-kop="dc:'+s[0]+'" data-p="'+esc(p.id)+'">'+s[2]+"</button></div><p>"+esc(d[s[0]])+"</p></div>"});return h+"</div></details>"}
function kopWert(p,k){var t=k.split(":");if(t[0]==="dc")return(p.discord||{})[t[1]]||"";if(t[0]!=="yt")return p.texte[k];if(t[1]==="tags")return p.youtube.tags.join(", ");return(p.youtube[t[1]]||{})[t[2]]||""}
function laden(){fetch(url("",{}),{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){D=d;zeigen()},function(){$("liste").innerHTML='<p class="fehler">Konnte nicht geladen werden. Ist der Link noch gültig?</p>'})}
function zeigen(){var h="";D.pakete.forEach(function(p){
 var vor={};p.dateien.forEach(function(d){if(d.art==="vorschau"&&d.zu)vor[d.zu]=d.name});
 var m="";p.dateien.forEach(function(d){if(d.art==="clip")m+='<button type="button" class="clip" data-clip="'+esc(d.name)+'" data-p="'+esc(p.id)+'" aria-label="Clip abspielen"'+(vor[d.name]?' style="background-image:url(\\''+url("/datei",{id:p.id,name:vor[d.name]})+'\\')"':"")+'><span>'+(d.dauer_s?Math.round(d.dauer_s)+" s · ":"")+esc(d.beschriftung||d.name)+'</span></button>';else if(d.art==="bild")m+='<div class="bild" style="background-image:url(\\''+url("/datei",{id:p.id,name:d.name})+'\\')"><span>'+esc(d.beschriftung||d.name)+'</span></div>'});
 var ka=p.kanaele||D.kanaele||["instagram"];
 var st=p.status,mk=st==="neu"?'<span class="marke neu">neu</span>':st==="halb"?'<span class="marke halb">'+ka.filter(function(k){return p.stand[k]}).length+" von "+ka.length+"</span>":'<span class="marke fertig">gepostet</span>';
 h+='<div class="paket'+(st==="neu"?" neu":"")+'"><div class="pk">'+mk+"<b>"+esc(p.titel)+'</b><span class="dim">· '+(p.anlass==="release"?"Release"+(p.version?" v"+esc(p.version):""):p.anlass==="post"?"Beitrag":"Rangliste")+" · "+esc(tag(p.zeit))+"</span></div>"+(m?'<div class="medien">'+m+"</div>":"")+
 '<div class="texte"><div class="text"><div class="k">Deutsch <button type="button" class="knopf" data-kop="de" data-p="'+esc(p.id)+'">Kopieren</button></div><p>'+esc(p.texte.de)+'</p></div><div class="text"><div class="k">English <button type="button" class="knopf" data-kop="en" data-p="'+esc(p.id)+'">Copy</button></div><p>'+esc(p.texte.en)+"</p></div></div>"+ytBlock(p)+dcBlock(p)+
 '<div class="aktionen"><a class="knopf gold" href="'+url("/zip",{id:p.id})+'" download>⬇ Paket herunterladen (ZIP)</a>';
 ka.forEach(function(k){var s=p.stand[k];h+='<label class="haken'+(s?" ok":"")+'"><input type="checkbox" data-k="'+k+'" data-p="'+esc(p.id)+'"'+(s?" checked":"")+"> "+KA[k]+" gepostet"+(s?" · "+esc(zeit(s.zeit)):"")+"</label>"});
 h+="</div></div>"});
 $("liste").innerHTML=h||'<p class="unter">Noch keine Pakete.</p>'}
function kopieren(t,knopf){var alt=knopf.textContent;function ok(){knopf.textContent="✓";setTimeout(function(){knopf.textContent=alt},1500)}
 function weg(){var a=document.createElement("textarea");a.value=t;a.style.cssText="position:fixed;opacity:0";document.body.appendChild(a);a.select();try{document.execCommand("copy");ok()}catch(e){}a.remove()}
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,weg);else weg()}
document.addEventListener("click",function(e){var t=e.target.closest("[data-clip],[data-kop],#zu");if(!t)return;
 if(t.id==="zu"){$("video").pause();$("fenster").hidden=true;return}
 var p=D&&D.pakete.filter(function(x){return x.id===t.dataset.p})[0];
 if(t.dataset.clip){var v=$("video");v.src=url("/datei",{id:t.dataset.p,name:t.dataset.clip});$("fenster").hidden=false;v.play&&v.play().catch(function(){})}
 else if(p)kopieren(kopWert(p,t.dataset.kop),t)});
document.addEventListener("change",function(e){var c=e.target;if(!c.dataset||!c.dataset.k)return;
 fetch(url("/gepostet",{}),{method:"POST",headers:{"X-Skaldenfeld":"1","Content-Type":"application/json"},body:JSON.stringify({id:c.dataset.p,kanal:c.dataset.k,gepostet:c.checked})}).then(function(r){return r.ok?laden():(c.checked=!c.checked)},function(){c.checked=!c.checked})});
laden();
})();
</script></body></html>`;

// ---------- HTTP ----------
export function socialHandler(A, opts = {}) {
  const ordner = opts.ordner, br = opts.bremse || museBremse(), jetzt = opts.jetzt || (() => Date.now());
  const finde = (id) => paketeLesen(ordner).pakete.find((p) => p.id === String(id || ""));
  const lies = (req) => new URL(req.url, "http://x").searchParams;
  const nicht = (res) => { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" }).end("Nicht gefunden"); return true; };
  async function zipSenden(req, res, p, kopf) {
    let z; try { z = await zipBauen(p, ordner); } catch { res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }).end("Fehler"); return; }
    res.writeHead(200, { "Content-Type": "application/zip", "Content-Length": z.length, "Content-Disposition": 'attachment; filename="skaldenfeld-' + p.id + '.zip"', "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", ...kopf });
    res.end(req.method === "HEAD" ? undefined : z);
  }

  // Angemeldeter Admin (adminHandler ruft das für alle Wege „social…“ auf); gibt true zurück, wenn die Anfrage behandelt wurde
  async function admin(req, res, weg, name, b, kopf = {}) {
    const antw = (code, obj) => sende(res, code, obj, kopf);
    if (req.method === "GET") {
      if (weg === "social") return antw(200, socialAnsicht(A, ordner, { admin: true })), true;
      if (weg === "social/datei") {
        const q = lies(req), p = finde(q.get("id"));
        return (p && dateiSenden(req, res, p, q.get("name"), ordner, kopf, q.get("dl") === "1")) || antw(404, { fehler: "Nicht gefunden" }), true;
      }
      if (weg === "social/zip") {
        const p = finde(lies(req).get("id"));
        return p ? (await zipSenden(req, res, p, kopf), true) : (antw(404, { fehler: "Nicht gefunden" }), true);
      }
      return false;
    }
    if (weg === "social/gepostet") { const r = gepostetSetzen(A, ordner, b, name, jetzt()); return r.ok ? antw(200, { ok: true, ...socialAnsicht(A, ordner, { admin: true }) }) : antw(r.code, { fehler: r.grund }), true; }
    if (weg === "social/schluessel") return antw(200, museErzeugen(A, jetzt())), true;
    if (weg === "social/schluessel/aus") return antw(200, museAusschalten(A)), true;
    return false;
  }

  // Muse: öffentlich, nur mit Schlüssel
  async function muse(req, res) {
    const [pfad] = req.url.split("?");
    const seite = pfad === "/social" || pfad === "/social/", api = pfad.startsWith("/api/social") && (pfad === "/api/social" || pfad.startsWith("/api/social/"));
    if (!seite && !api) return false;
    const ip = ipVon(req);
    if (br.gesperrt(ip)) { res.writeHead(429, { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "3600", "X-Robots-Tag": "noindex, nofollow" }).end("Zu viele Versuche"); return true; }
    const q = lies(req);
    if (!musePruefen(A, q.get("k") || "")) { br.fehlversuch(ip); return nicht(res); }
    if (seite) {
      if (req.method !== "GET" && req.method !== "HEAD") return nicht(res);
      res.writeHead(200, SEITEN_KOPF).end(req.method === "HEAD" ? undefined : MUSE_SEITE);
      return true;
    }
    const weg = pfad.slice("/api/social".length);
    if (req.method === "GET") {
      if (weg === "") return sende(res, 200, socialAnsicht(A, ordner), API_KOPF), true;
      if (weg === "/datei") { const p = finde(q.get("id")); return (p && dateiSenden(req, res, p, q.get("name"), ordner, API_KOPF, q.get("dl") === "1")) || nicht(res); }
      if (weg === "/zip") { const p = finde(q.get("id")); return p ? (await zipSenden(req, res, p, API_KOPF), true) : nicht(res); }
      return nicht(res);
    }
    if (req.method === "POST" && weg === "/gepostet") {
      if (req.headers["x-skaldenfeld"] !== "1") return sende(res, 403, { fehler: "Nicht erlaubt" }, API_KOPF), true;
      let b; try { b = await koerper(req, 4 * 1024); } catch (e) { return sende(res, e.code === 413 ? 413 : 400, { fehler: "Fehlerhafte Anfrage" }, API_KOPF), true; }
      const r = gepostetSetzen(A, ordner, b, "Muse", jetzt());
      return r.ok ? sende(res, 200, { ok: true, ...socialAnsicht(A, ordner) }, API_KOPF) : sende(res, r.code, { fehler: r.grund }, API_KOPF), true;
    }
    return nicht(res);
  }
  // Senden nach Discord: eigener Aufruf statt Weg in admin(), weil Sende-Funktion und Sperre bei den Discord-Wegen in server/admin.js liegen
  const discordPosten = (b, von, sendeFn) => socialDiscordPosten(A, ordner, b, von, { sende: sendeFn, jetzt: jetzt() });
  return { admin, muse, discordPosten, ansicht: () => socialAnsicht(A, ordner, { admin: true }) };
}
