// Wochen-Rangliste (Etappe 1: Server). Jede Woche gibt es eine Herausforderung (src/daten/herausforderungen.json); angemeldete Spieler
// schicken ihr Ergebnis, beliebig viele Versuche, der beste zählt. Wertung, Wochen-Kennung (ISO-Woche nach Wiener Zeit) und Plausibilität
// stehen in src/logik/herausforderung.js.
//
// ===== OFFENER VERMERK: Ergebnisse sind fälschbar =====
// Das Spiel läuft im Browser, der Server sieht nur das, was der Browser schickt. Ein Spieler kann also ein erfundenes Ergebnis senden.
// Für die Alpha gibt es deshalb NUR eine Plausibilitätsprüfung (kein Schutz gegen entschlossene Fälscher):
//   - angemeldetes Konto nötig (Alpha-Konto, Anmelde-Cookie wie überall), höchstens 40 Einreichungen je Konto und Tag (Wiener Tag)
//   - Wert innerhalb der Grenzen (grenzen.min / grenzen.max der Herausforderung, aus den Prüfläufen des Bots abgeleitet)
//   - gemessene Spieldauer passt zum Wert, echte Zeit (Wanduhr) passt zur Spielzeit (höchstens Tempo 8×)
//   - kompakte Ablauf-Spur ([Spielzeit, Siedler, Gebiete, Ruhm, Tempo] alle ~30 s) fehlt nicht, ist lückenlos, Ruhm sinkt nie
//   Unplausibles wird GESPEICHERT, aber als „auffällig“ markiert und nicht in der öffentlichen Tabelle gezeigt; der Spieler sieht nur
//   „wird geprüft“. Der Admin (Etappe 2) kann sie ansehen.
// Vor echten Preisen braucht es eine Replay- oder Server-Prüfung (z. B. Spielbefehle aufzeichnen und serverseitig nachrechnen).
// Belohnung heute: nur 🥇🥈🥉 am Namen in der Tabelle der Folgewoche – keine Preise.
//
// Datenschutz: gespeichert werden Kontoname, Ergebnis, Zeit, Dauer und eine Kurzform der Ablauf-Spur – keine IP, kein Gerät.
// Ablage: <Datenordner>/rangliste/<woche>.json (atomar geschrieben), Wochen älter als 1 Jahr werden täglich gelöscht.
//
// Schnittstelle:
//   GET  /api/rangliste            aktuelle Woche: Herausforderung, Restzeit, Top 10, eigener Stand (wenn angemeldet), Teilnehmer, Vorwoche (Top 3)
//   POST /api/rangliste/ergebnis   { woche, wert, dauer_s, wand_s, verlauf } (nur angemeldet, Kopf X-Skaldenfeld: 1)
// Fehlertexte: Deutsch, mit Kopf „X-Sprache: en“ Englisch.

import { readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync, unlinkSync, statSync } from "node:fs";
import { join } from "node:path";
import { sitzungPruefen, cookieWert, sende, koerper } from "./konto.js";
import * as HF from "../src/logik/herausforderung.js";

export const MAX_KOERPER = 16 * 1024;
export const MAX_JE_TAG = HF.MAX_VERSUCHE_TAG;   // 40 je Konto und Tag
export const BURST_MAX = 6;                       // höchstens 6 Einreichungen je Konto in 60 s (Bremse gegen Dauerfeuer)
export const TOP_ANZAHL = 10;
export const BEHALTEN_MS = 366 * 864e5;           // 12 Monate (+1 Tag Luft) nach Wochenende
const MAX_AUFFAELLIG = 20;                        // je Konto und Woche (Speicher schonen)

// ---------- Ablage ----------
export function ranglisteAblage(verzeichnis) {
  const ordner = join(verzeichnis, "rangliste");
  mkdirSync(ordner, { recursive: true });
  const datei = (woche) => join(ordner, woche + ".json");
  const cache = new Map();   // Woche → Objekt (der Prozess ist der einzige Schreiber)
  const gueltig = (woche) => HF.WOCHE_MUSTER.test(String(woche));
  return {
    ordner,
    lies(woche) {
      if (!gueltig(woche)) return { woche, spieler: {} };
      if (cache.has(woche)) return cache.get(woche);
      let o;
      try { o = JSON.parse(readFileSync(datei(woche), "utf8")); } catch { o = null; }
      if (!o || typeof o !== "object" || typeof o.spieler !== "object" || !o.spieler) o = { woche, spieler: {} };
      cache.set(woche, o);
      return o;
    },
    schreibe(woche, o) {
      if (!gueltig(woche)) throw new Error("Ungültige Woche");
      const tmp = datei(woche) + ".tmp";
      writeFileSync(tmp, JSON.stringify(o));
      renameSync(tmp, datei(woche));   // atomar
      cache.set(woche, o);
    },
    wochen: () => { try { return readdirSync(ordner).filter((n) => /^\d{4}-W\d{2}\.json$/.test(n)).map((n) => n.slice(0, -5)).sort(); } catch { return []; } },
    loesche(woche) { if (!gueltig(woche)) return; cache.delete(woche); try { unlinkSync(datei(woche)); } catch { /* weg ist weg */ } },
  };
}

// Wochen löschen, deren Ende länger als 12 Monate her ist; gibt die gelöschten Wochen zurück
export function ranglisteAufraeumen(ablage, jetzt = Date.now()) {
  const weg = [];
  for (const w of ablage.wochen()) {
    const g = HF.wochenGrenzen(w);
    if (!g || g.ende < jetzt - BEHALTEN_MS) { ablage.loesche(w); weg.push(w); }
  }
  return weg;
}
// Beim Start und danach einmal täglich; der Zeitgeber hält den Prozess nicht am Leben
export function ranglisteAufraeumenPlanen(ablage, { jetzt = () => Date.now(), intervallMs = 864e5 } = {}) {
  const lauf = () => { try { return ranglisteAufraeumen(ablage, jetzt()); } catch (e) { console.error("Rangliste aufräumen:", e.message); return []; } };
  lauf();
  const t = setInterval(lauf, intervallMs); t.unref?.();
  return t;
}

// ---------- Plan (aus der Datei, bei Änderung neu gelesen) ----------
export function planLader(pfad) {
  let stand = null, plan = { wochen: [] };
  return () => {
    try {
      const m = statSync(pfad).mtimeMs;
      if (m !== stand) { plan = JSON.parse(readFileSync(pfad, "utf8")); stand = m; }
    } catch { /* alter Stand bleibt */ }
    return plan;
  };
}

// ---------- Auswertung (rein) ----------
const gueltigeSpieler = (art, woche) => HF.sortiere(art, Object.entries(woche.spieler).filter(([, s]) => s.bester).map(([id, s]) => ({ id, name: s.name || id, wert: s.bester.wert, zeit: s.bester.zeit, versuche: s.versuche || 0 })));
// Top 3 der Vorwoche: [{ platz, name, id, wert }] (nur gültige Ergebnisse; Gleichstand = gleicher Platz, bei mehr als 3 Gleichplatzierten die ersten drei)
export function topDrei(art, woche) {
  const liste = gueltigeSpieler(art, woche), out = [];
  for (const s of liste) {
    const platz = HF.rangVon(art, s.wert, liste.filter((x) => x !== s).map((x) => x.wert));
    if (platz > 3) break;
    out.push({ platz, id: s.id, name: s.name, wert: s.wert });
    if (out.length >= 3) break;
  }
  return out;
}
// Hat dieser Spieler (noch) nichts Gültiges, aber etwas Auffälliges oder etwas Besseres als sein Bestes → „wird geprüft“
function wirdGeprueft(art, s) {
  const a = s?.auffaellig || [];
  if (!a.length) return false;
  if (!s.bester) return true;
  return a.some((x) => HF.besser(art, x.wert, s.bester.wert));
}
const MEDAILLE = ["🥇", "🥈", "🥉"];

// GET /api/rangliste
export function ranglisteLesen(ablage, plan, name, jetzt = Date.now()) {
  const a = HF.aktuell(plan, jetzt);
  if (a.zustand === "keine") return { zustand: "keine" };
  const h = a.h;
  const grund = { zustand: a.zustand, woche: a.woche, id: h.id, titel: h.titel, titel_en: h.titel_en, regel: h.regel, regel_en: h.regel_en,
    wertung: { art: h.wertung.art, limit_s: h.wertung.limit_s || null }, bild: h.bild || null };
  if (a.zustand === "startet") return { ...grund, beginn: a.beginn, bisStartMs: a.bisStartMs };
  const art = h.wertung.art, wo = ablage.lies(a.woche), liste = gueltigeSpieler(art, wo);
  // Vorwoche: Top 3 mit Medaillen am Namen
  const vw = HF.vorWoche(a.woche), vh = vw ? HF.herausforderungNach(plan, vw) : null;
  let vorwoche = null, medaille = new Map();
  if (vh) {
    const top = topDrei(vh.wertung.art, ablage.lies(vw));
    vorwoche = { woche: vw, titel: vh.titel, titel_en: vh.titel_en, art: vh.wertung.art, top: top.map((x) => ({ platz: x.platz, name: x.name, wert: x.wert })) };
    for (const x of top) medaille.set(x.id, MEDAILLE[x.platz - 1]);
  }
  const zeile = (s) => ({ platz: HF.rangVon(art, s.wert, liste.filter((x) => x !== s).map((x) => x.wert)), name: s.name, wert: s.wert, versuche: s.versuche, abzeichen: medaille.get(s.id) || null });
  const top = liste.slice(0, TOP_ANZAHL).map(zeile);
  let ich = null;
  if (name) {
    const s = wo.spieler[name], m = liste.find((x) => x.id === name);
    ich = { name: s?.name || name, bestwert: m ? m.wert : null, platz: m ? zeile(m).platz : null, versuche: s?.versuche || 0, wirdGeprueft: wirdGeprueft(art, s), abzeichen: medaille.get(name) || null };
  }
  return { ...grund, beginn: a.beginn, ende: a.ende, restMs: a.restMs, teilnehmer: liste.length, top, ich, vorwoche };
}

// Burst-Bremse im Arbeitsspeicher (nur Kontoname, keine Adresse)
export function einreichBremse(jetzt = () => Date.now(), { max = BURST_MAX, fenster = 60e3 } = {}) {
  const je = new Map();
  return {
    erlaubt(name) {
      const t = jetzt(), l = (je.get(name) || []).filter((x) => t - x < fenster);
      if (l.length >= max) { je.set(name, l); return false; }
      l.push(t); je.set(name, l);
      if (je.size > 20000) for (const [k, v] of je) if (!v.some((x) => t - x < fenster)) je.delete(k);
      return true;
    },
  };
}

// Kurzform der Ablauf-Spur fürs Speichern: Anzahl Punkte, letzter Punkt, größtes Tempo
function spurKurz(verlauf, version) {
  const v = Array.isArray(verlauf) ? verlauf : [];
  const letzter = v.length ? v[v.length - 1].slice(0, 5).map((x) => Math.round(Number(x) * 10) / 10) : null;
  const tempo = v.reduce((m, p) => Math.max(m, Number(p[4]) || 0), 0);
  return { n: v.length, letzter, tempo, v: typeof version === "string" ? version.slice(0, 20) : null };
}

// POST /api/rangliste/ergebnis – ein Ergebnis eintragen. konto = { name (normalisiert), anzeige }.
// Ergebnis: { ok: true, … } oder { ok: false, code, grund: [de, en] }
export function ergebnisAnnehmen(ablage, plan, konto, eingabe, jetzt = Date.now()) {
  const b = eingabe && typeof eingabe === "object" ? eingabe : {};
  const a = HF.aktuell(plan, jetzt);
  if (a.zustand !== "laeuft") return { ok: false, code: 409, grund: ["Gerade läuft keine Herausforderung.", "There is no challenge running right now."] };
  if (b.woche !== a.woche) return { ok: false, code: 409, grund: ["Diese Herausforderung ist schon vorbei – die neue startet am Montag.", "This challenge is already over – the new one starts on Monday."] };
  const h = a.h, art = h.wertung.art, num = (v) => typeof v === "number" && Number.isFinite(v);
  if (!num(b.wert) || !num(b.dauer_s) || !num(b.wand_s) || b.wert < 0 || b.dauer_s < 0 || b.wand_s < 0 || b.wert > 1e7 || b.dauer_s > 1e7 || b.wand_s > 1e8)
    return { ok: false, code: 400, grund: ["Das Ergebnis ist unvollständig.", "The result is incomplete."] };
  const wo = ablage.lies(a.woche), heute = HF.wienTag(jetzt);
  let s = wo.spieler[konto.name];
  if (s && (s.tage?.[heute] || 0) >= MAX_JE_TAG) return { ok: false, code: 429, grund: ["Für heute sind genug Ergebnisse eingereicht (höchstens " + MAX_JE_TAG + " am Tag) – versuch es morgen wieder.", "That is enough results for today (at most " + MAX_JE_TAG + " per day) – try again tomorrow."] };
  if (!s) s = wo.spieler[konto.name] = { name: konto.anzeige || konto.name, versuche: 0, tage: {}, bester: null, auffaellig: [] };
  s.name = konto.anzeige || s.name || konto.name;
  const liste0 = gueltigeSpieler(art, wo), andere = liste0.filter((x) => x.id !== konto.name).map((x) => x.wert);
  const vorher = s.bester ? HF.rangVon(art, s.bester.wert, andere) : null, vorherWert = s.bester ? s.bester.wert : null;
  // Verlauf zuschneiden: nur Zahlen-Tupel, höchstens 400
  const verlauf = Array.isArray(b.verlauf) ? b.verlauf.slice(0, 401).map((p) => (Array.isArray(p) ? p.slice(0, 5).map(Number) : null)) : null;
  const wert = Math.round(b.wert * 10) / 10;
  const pr = HF.plausibel(h, { wert, dauer_s: b.dauer_s, wand_s: b.wand_s, verlauf: verlauf && verlauf.every(Boolean) ? verlauf : null });
  s.versuche = (s.versuche || 0) + 1;
  s.tage = s.tage || {}; s.tage[heute] = (s.tage[heute] || 0) + 1;
  const eintrag = { wert, zeit: jetzt, dauer_s: Math.round(b.dauer_s * 10) / 10, wand_s: Math.round(b.wand_s), spur: spurKurz(verlauf && verlauf.every(Boolean) ? verlauf : [], b.v) };
  let neuer = false;
  if (pr.ok) {
    if (HF.besser(art, wert, s.bester ? s.bester.wert : null)) { s.bester = eintrag; neuer = true; }
  } else {
    (s.auffaellig ||= []).push({ ...eintrag, grund: pr.grund });
    if (s.auffaellig.length > MAX_AUFFAELLIG) s.auffaellig.shift();
  }
  ablage.schreibe(a.woche, wo);
  const liste = gueltigeSpieler(art, wo);
  const nachher = s.bester ? HF.rangVon(art, s.bester.wert, liste.filter((x) => x.id !== konto.name).map((x) => x.wert)) : null;
  return { ok: true, wert, neuerBestwert: neuer, bestwert: s.bester ? s.bester.wert : null, vorherWert, platzVorher: vorher, platzNachher: nachher, teilnehmer: liste.length,
    versuche: s.versuche, wirdGeprueft: wirdGeprueft(art, s), auffaellig: !pr.ok };
}

// ---------- HTTP ----------
// kontoAbl = kontoAblage (Anmeldung); plan = Objekt oder Funktion, die den Plan liefert
export function ranglisteHandler(kontoAbl, ablage, plan, opts = {}) {
  const jetzt = opts.jetzt || (() => Date.now());
  const bremse = opts.bremse || einreichBremse(jetzt);
  const holePlan = typeof plan === "function" ? plan : () => plan;
  return async function rangliste(req, res) {
    const url = req.url.split("?")[0];
    if (url !== "/api/rangliste" && url !== "/api/rangliste/ergebnis") return false;
    const en = /^en/i.test(String(req.headers["x-sprache"] || ""));
    const fehler = (code, grund) => sende(res, code, { fehler: en ? grund[1] : grund[0] });
    try {
      const name = sitzungPruefen(kontoAbl, cookieWert(req, "skaldenfeld_sitzung"));   // Sitzung gegen die echte Uhr (die Test-Uhr betrifft nur die Wochen)
      if (url === "/api/rangliste") {
        if (req.method !== "GET") return fehler(405, ["Nur GET", "GET only"]), true;
        return sende(res, 200, ranglisteLesen(ablage, holePlan(), name, jetzt())), true;
      }
      if (req.method !== "POST") return fehler(405, ["Nur POST", "POST only"]), true;
      if (req.headers["x-skaldenfeld"] !== "1") return fehler(403, ["Nicht erlaubt", "Not allowed"]), true;   // gegen fremde Seiten
      if (!name) return fehler(401, ["Nicht angemeldet", "Not logged in"]), true;
      if (!bremse.erlaubt(name)) return fehler(429, ["Zu viele Ergebnisse auf einmal – bitte kurz warten.", "Too many results at once – please wait a moment."]), true;
      const b = await koerper(req, MAX_KOERPER);
      const konto = { name, anzeige: kontoAbl.konten()[name]?.anzeige || name };
      const r = ergebnisAnnehmen(ablage, holePlan(), konto, b, jetzt());
      if (!r.ok) return fehler(r.code, r.grund), true;
      const { ok, auffaellig, ...rest } = r;   // „auffaellig“ bleibt intern (der Spieler sieht nur „wird geprüft“)
      return sende(res, 200, rest), true;
    } catch (e) {
      return fehler(e.code === 413 ? 413 : 400, e.code === 413 ? ["Zu groß", "Too large"] : ["Fehlerhafte Anfrage", "Bad request"]), true;
    }
  };
}
