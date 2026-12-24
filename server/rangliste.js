// Wochen-Rangliste (Etappe 1: Server). Jede Woche gibt es eine Herausforderung (src/daten/herausforderungen.json); angemeldete Spieler
// schicken ihr Ergebnis, beliebig viele Versuche, der beste zählt. Wertung, Wochen-Kennung (ISO-Woche nach Wiener Zeit) und Plausibilität
// stehen in src/logik/herausforderung.js.
//
// ===== OFFENER VERMERK: Ergebnisse sind fälschbar =====
// Das Spiel läuft im Browser, der Server sieht nur das, was der Browser schickt. Ein Spieler kann also ein erfundenes Ergebnis senden.
// Für die Alpha gibt es deshalb NUR eine Plausibilitätsprüfung (kein Schutz gegen entschlossene Fälscher):
//   - angemeldetes Konto nötig (Alpha-Konto, Anmelde-Cookie wie überall), höchstens 40 Einreichungen je Konto und Tag (Wiener Tag)
//   - Wert innerhalb der Grenzen (grenzen.min / grenzen.max der Herausforderung, aus den Prüfläufen des Spieler-Bots (werkzeuge/durchspielen.mjs) abgeleitet)
//   - gemessene Spieldauer passt zum Wert, echte Zeit (Wanduhr) passt zur Spielzeit (höchstens Tempo 8×)
//   - kompakte Ablauf-Spur ([Spielzeit, Siedler, Gebiete, Ruhm, Tempo] alle ~30 s) fehlt nicht, ist lückenlos, Ruhm sinkt nie
//   Unplausibles wird GESPEICHERT, aber als „auffällig“ markiert und nicht in der öffentlichen Tabelle gezeigt; der Spieler sieht nur
//   „wird geprüft“. Der Admin (Etappe 2, server/admin.js, Bereich „🏆 Rangliste“) sieht sie und entscheidet je Konto und Woche:
//   „freigeben“ (die bis dahin eingereichten auffälligen Ergebnisse zählen normal; spätere neue bleiben „wird geprüft“),
//   „sperren“ (das Konto ist für diese Woche aus der Rangliste, alle seine Einträge sind verborgen) oder „zurücksetzen“.
//   Wer entschieden hat und wann, steht in spieler.<name>.entscheidung (aktuell) und .entscheidungen (Verlauf, höchstens 30).
// Vor echten Preisen braucht es eine Replay- oder Server-Prüfung (z. B. Spielbefehle aufzeichnen und serverseitig nachrechnen).
// Belohnung heute: 🥇🥈🥉 am Namen in der Tabelle der Folgewoche und Spiel-Belohnungen ohne Geldwert für Platz 1–3 (src/daten/herausforderungen.json „preise“,
// einmal je Woche beim nächsten Spielstart im Spiel gutgeschrieben, GET /api/rangliste liefert dafür „meineGewinne“).
//
// Datenschutz: gespeichert werden Kontoname, Ergebnis, Zeit, Dauer, eine Kurzform der Ablauf-Spur und das LAND (Zwei-Buchstaben-Code,
// vom Spiel aus der Spracheinstellung des Browsers abgeleitet, z. B. de-AT → AT; der erste Wert bleibt, gespeichert am Konto: Feld `land` in
// konten.json, siehe kontoLandSetzen in konto.js) – keine IP, kein Gerät. Das Land wird in der Rangliste als Flagge vor dem Namen gezeigt (öffentlich: land oder null).
// Ablage: <Datenordner>/rangliste/<woche>.json (atomar geschrieben), Wochen älter als 1 Jahr werden täglich gelöscht.
// Einträge, die eine Erweiterung direkt einträgt (ergebnisEintragen), tragen das Merkmal `intern` ({ kennzeichen }); öffentlich ist daran nichts
// erkennbar, nur die Admin-Ansicht zeigt das Kennzeichen.
//
// Schnittstelle:
//   GET  /api/rangliste            aktuelle Woche: Herausforderung, Restzeit, Top 10, eigener Stand (wenn angemeldet), Teilnehmer, Vorwoche (Top 3)
//   POST /api/rangliste/ergebnis   { woche, wert, dauer_s, wand_s, verlauf, land? } (nur angemeldet, Kopf X-Skaldenfeld: 1)
//   POST /api/rangliste/land       { art: "raten", land } (erratenes Land beim Öffnen; nur wenn das Konto noch keins hat) oder
//                                  { art: "wahl", land } (ausdrücklich gewählt; land null/"" = „Kein Land zeigen“, hält und wird nie wieder überraten)
//                                  gleiche Schutzprüfungen wie das Ergebnis (angemeldet, Kopf X-Skaldenfeld: 1, Größe, eigene Bremse); Antwort { ok, land, kein }
// Fehlertexte: Deutsch, mit Kopf „X-Sprache: en“ Englisch.

import { readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync, unlinkSync, statSync } from "node:fs";
import { join } from "node:path";
import { sitzungPruefen, cookieWert, sende, koerper, kontoLandSetzen, kontoLandWaehlen, kontoLandWert, KEIN_LAND } from "./konto.js";
import * as HF from "../src/logik/herausforderung.js";
import { LAENDER } from "../src/logik/laender.js";

export const MAX_KOERPER = 16 * 1024;
const MAX_KOERPER_LAND = 512;
export const MAX_JE_TAG = HF.MAX_VERSUCHE_TAG;   // 40 je Konto und Tag
export const BURST_MAX = 6;                       // höchstens 6 Einreichungen je Konto in 60 s (Bremse gegen Dauerfeuer)
export const TOP_ANZAHL = 10;
export const BEHALTEN_MS = 366 * 864e5;           // 12 Monate (+1 Tag Luft) nach Wochenende
const MAX_AUFFAELLIG = 20;                        // je Konto und Woche (Speicher schonen)

// ---------- Land ----------
export { LAENDER };
// Prüft einen vom Spiel geschickten Wert: gültiger Code (Großbuchstaben) oder null
export function landPruefen(v) {
  if (typeof v !== "string") return null;
  const c = v.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) && LAENDER.has(c) ? c : null;
}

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
// Das Ergebnis, das für den Spieler in der Tabelle zählt: gesperrt → keines; freigegeben → auch die bis zur Freigabe eingereichten
// auffälligen Ergebnisse (das beste von allen); sonst der beste unauffällige Versuch
export function wirksamerBester(art, s) {
  const e = s && s.entscheidung;
  if (e && e.aktion === "gesperrt") return null;
  let b = (s && s.bester) || null;
  if (e && e.aktion === "freigegeben") for (const x of s.auffaellig || []) if (x.zeit <= e.zeit && HF.besser(art, x.wert, b ? b.wert : null)) b = x;
  return b;
}
const gueltigeSpieler = (art, woche) => HF.sortiere(art, Object.entries(woche.spieler).map(([id, s]) => [id, s, wirksamerBester(art, s)]).filter(([, , b]) => b).map(([id, s, b]) => ({ id, name: s.name || id, wert: b.wert, zeit: b.zeit, versuche: s.versuche || 0, intern: s.intern || null, landEintrag: s.land || null })));
// Top 3 der Vorwoche: [{ platz, name, id, wert }] (nur gültige Ergebnisse; Gleichstand = gleicher Platz, bei mehr als 3 Gleichplatzierten die ersten drei)
export function topDrei(art, woche) {
  const liste = gueltigeSpieler(art, woche), out = [];
  for (const s of liste) {
    const platz = HF.rangVon(art, s.wert, liste.filter((x) => x !== s).map((x) => x.wert));
    if (platz > 3) break;
    out.push({ platz, id: s.id, name: s.name, wert: s.wert, intern: s.intern || null, landEintrag: s.landEintrag });
    if (out.length >= 3) break;
  }
  return out;
}
// Hat dieser Spieler (noch) nichts Gültiges, aber etwas Auffälliges oder etwas Besseres als sein Bestes → „wird geprüft“
function wirdGeprueft(art, s) {
  const e = s?.entscheidung;
  if (e && e.aktion === "gesperrt") return true;
  const a = (s?.auffaellig || []).filter((x) => !(e && e.aktion === "freigegeben" && x.zeit <= e.zeit));   // Freigegebenes ist erledigt
  if (!a.length) return false;
  const b = wirksamerBester(art, s);
  if (!b) return true;
  return a.some((x) => HF.besser(art, x.wert, b.wert));
}
const MEDAILLE = ["🥇", "🥈", "🥉"];

// GET /api/rangliste
// Land eines Eintrags: festes Land im Eintrag bzw. gemerktes Land des Kontos, sonst null (öffentlich: kein Unterschied zwischen beiden)
// kontoLand(id) → Land aus dem Konto (Feld `land`) oder null; ohne diese Funktion zählt nur das Land im Eintrag
// „Kein Land zeigen“ (KEIN_LAND) am Konto: auch der Eintrag in der Woche springt dann nicht ein
const landVon = (kontoLand, id, eintragLand) => { const l = kontoLand ? kontoLand(id) : null; if (l === KEIN_LAND) return null; return LAENDER.has(l) ? l : eintragLand && LAENDER.has(eintragLand) ? eintragLand : null; };
function ranglisteGrundLesen(ablage, plan, name, jetzt, kontoLand) {
  const a = HF.aktuell(plan, jetzt);
  if (a.zustand === "keine") return { zustand: "keine" };
  const h = a.h;
  const grund = { zustand: a.zustand, woche: a.woche, id: h.id, titel: h.titel, titel_en: h.titel_en, regel: h.regel, regel_en: h.regel_en,
    wertung: { art: h.wertung.art, limit_s: h.wertung.limit_s || null }, bild: h.bild || null, preise: HF.preiseFuer(plan, a.woche) };
  if (a.zustand === "startet") return { ...grund, beginn: a.beginn, bisStartMs: a.bisStartMs };
  const art = h.wertung.art, wo = ablage.lies(a.woche), liste = gueltigeSpieler(art, wo);
  // Vorwoche: Top 3 mit Medaillen am Namen
  const vw = HF.vorWoche(a.woche), vh = vw ? HF.herausforderungNach(plan, vw) : null;
  let vorwoche = null, medaille = new Map();
  if (vh) {
    const top = topDrei(vh.wertung.art, ablage.lies(vw));
    vorwoche = { woche: vw, titel: vh.titel, titel_en: vh.titel_en, art: vh.wertung.art, top: top.map((x) => ({ platz: x.platz, name: x.name, wert: x.wert, land: landVon(kontoLand, x.id, x.landEintrag) })) };
    for (const x of top) medaille.set(x.id, MEDAILLE[x.platz - 1]);
  }
  const zeile = (s) => ({ platz: HF.rangVon(art, s.wert, liste.filter((x) => x !== s).map((x) => x.wert)), name: s.name, wert: s.wert, versuche: s.versuche, abzeichen: medaille.get(s.id) || null, land: landVon(kontoLand, s.id, s.landEintrag) });
  const top = liste.slice(0, TOP_ANZAHL).map(zeile);
  let ich = null;
  if (name) {
    const s = wo.spieler[name], m = liste.find((x) => x.id === name);
    ich = { name: s?.name || name, bestwert: m ? m.wert : null, platz: m ? zeile(m).platz : null, versuche: s?.versuche || 0, wirdGeprueft: wirdGeprueft(art, s), abzeichen: medaille.get(name) || null, land: landVon(kontoLand, name, s?.land), ...(kontoLand && kontoLand(name) === KEIN_LAND ? { landKein: true } : {}) };
  }
  return { ...grund, beginn: a.beginn, ende: a.ende, restMs: a.restMs, teilnehmer: liste.length, top, ich, vorwoche };
}

// Platzierungen 1–3 dieses Spielers in den letzten 8 abgeschlossenen Wochen (dieselbe Top-3-Regel wie Abzeichen und Vorwoche: auffällige
// und gesperrte Ergebnisse zählen nicht): [{ woche, kw, platz, titel, titel_en }]. titel = Titel des Preises (null bei Platz 2/3).
export function meineGewinneLesen(ablage, plan, name, jetzt = Date.now()) {
  const out = [];
  if (!name) return out;
  let w = HF.wochenKennung(jetzt);
  for (let i = 0; i < HF.MAX_GEWINN_WOCHEN; i++) {
    w = HF.vorWoche(w);
    if (!w) break;
    const h = HF.herausforderungNach(plan, w);
    if (!h) continue;
    const x = topDrei(h.wertung.art, ablage.lies(w)).find((t) => t.id === name);
    if (!x) continue;
    const p = HF.preisFuerPlatz(HF.preiseFuer(plan, w), x.platz);
    out.push({ woche: w, kw: kwNummer(w), platz: x.platz, titel: (p && p.titel) || null, titel_en: (p && p.titel_en) || null });
  }
  return out;
}
// GET /api/rangliste: Herausforderung/Tabelle + (nur angemeldet) meineGewinne
export function ranglisteLesen(ablage, plan, name, jetzt = Date.now(), kontoLand = null) {
  const r = ranglisteGrundLesen(ablage, plan, name, jetzt, kontoLand);
  if (name) r.meineGewinne = meineGewinneLesen(ablage, plan, name, jetzt);
  return r;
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
  const bVor = wirksamerBester(art, s);
  const vorher = bVor ? HF.rangVon(art, bVor.wert, andere) : null, vorherWert = bVor ? bVor.wert : null;
  // Verlauf zuschneiden: nur Zahlen-Tupel, höchstens 400
  const verlauf = Array.isArray(b.verlauf) ? b.verlauf.slice(0, 401).map((p) => (Array.isArray(p) ? p.slice(0, 5).map(Number) : null)) : null;
  const wert = Math.round(b.wert * 10) / 10;
  const pr = HF.plausibel(h, { wert, dauer_s: b.dauer_s, wand_s: b.wand_s, verlauf: verlauf && verlauf.every(Boolean) ? verlauf : null });
  if (konto.landSetzen) { try { const c = landPruefen(b.land); if (c) konto.landSetzen(c); } catch (e) { console.error("Rangliste: Land nicht gespeichert:", e.message); } }   // der erste Wert bleibt (am Konto)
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
  const bNach = wirksamerBester(art, s);
  const nachher = bNach ? HF.rangVon(art, bNach.wert, liste.filter((x) => x.id !== konto.name).map((x) => x.wert)) : null;
  return { ok: true, wert, neuerBestwert: neuer, bestwert: bNach ? bNach.wert : null, vorherWert, platzVorher: vorher, platzNachher: nachher, teilnehmer: liste.length,
    versuche: s.versuche, wirdGeprueft: wirdGeprueft(art, s), auffaellig: !pr.ok };
}

// ---------- Admin (Etappe 2): Wochenplan, Auffällige, Entscheidungen ----------
export const VERMERK = "Offen: Ergebnisse sind fälschbar, weil das Spiel im Browser läuft. Für die Alpha nur Plausibilitätsprüfung – vor echten Preisen braucht es eine Replay- oder Server-Prüfung.";
export const AKTIONEN = ["freigeben", "sperren", "zuruecksetzen"];
const MAX_ENTSCHEIDUNGEN = 30, MAX_AUFFAELLIGE_ZEILEN = 200, GRUND_MAX = 200;
export const kwNummer = (woche) => { const m = /^\d{4}-W(\d{2})$/.exec(String(woche || "")); return m ? Number(m[1]) : null; };
const kurzText = (t, max) => String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
// Wertungstext für Menschen: „schnellster Sieg“ / „meister Ruhm in 30 Min.“
export function wertungText(w) {
  if (!w) return "";
  if (w.art === "ruhm_in_zeit") return "meister Ruhm in " + Math.round((w.limit_s || 0) / 60) + " Min.";
  return "schnellster Sieg";
}
// Prüfläufe des Spieler-Bots aus dem Plan: { sieg: Anzahl gelöster, gesamt }
const botErgebnis = (h) => {
  const b = h && h.bot && typeof h.bot === "object" ? Object.values(h.bot) : [];
  return b.length ? { sieg: b.filter((x) => x && x.sieg === true).length, gesamt: b.length } : null;
};
const kennz = (x) => (x && x.intern && x.intern.kennzeichen ? String(x.intern.kennzeichen).slice(0, 8) : null);
const topZeilen = (art, top) => top.map((x) => ({ platz: x.platz, name: x.name, wert: x.wert, text: HF.wertText(art, x.wert), kennzeichen: kennz(x) }));   // kennzeichen: nur für den Admin

// GET /admin/api/rangliste: Plan mit Ständen und die Liste der Auffälligen (nie Geheimnisse, nur Kontonamen und Ergebnisse)
export function ranglisteAdminAnsicht(ablage, plan, jetzt = Date.now(), kontoLand = null) {
  const wochen = [...HF.planWochen(plan)].filter((h) => h && HF.wochenGrenzen(h.woche)).sort((a, b) => (a.woche < b.woche ? -1 : a.woche > b.woche ? 1 : 0));
  const out = [], auff = [], aktWoche = HF.wochenKennung(jetzt);
  for (const h of wochen) {
    const g = HF.wochenGrenzen(h.woche), art = h.wertung.art;
    const zustand = jetzt < g.beginn ? "geplant" : jetzt >= g.ende ? "beendet" : "laeuft";
    const wo = ablage.lies(h.woche), liste = gueltigeSpieler(art, wo);
    const alle = Object.values(wo.spieler);
    const z = { woche: h.woche, kw: kwNummer(h.woche), id: h.id, titel: h.titel, art, wertung: wertungText(h.wertung), karte: h.mission?.karte || null,
      zustand, beginn: g.beginn, ende: g.ende, restMs: zustand === "laeuft" ? g.ende - jetzt : null, bot: botErgebnis(h),
      teilnehmer: liste.length, versuche: alle.reduce((s, x) => s + (x.versuche || 0), 0),
      auffaellig: alle.filter((x) => (x.auffaellig || []).length && !(x.entscheidung && x.entscheidung.aktion)).length,
      top: topZeilen(art, topDrei(art, wo)),
      markiert: (() => { const m = liste.filter((x) => x.intern); return m.length ? { n: m.length, kennzeichen: kennz(m[0]) } : null; })(),   // nur Admin: Teilnehmer mit Merkmal
      liste: zustand === "geplant" ? [] : liste.slice(0, 100).map((x) => ({ platz: HF.rangVon(art, x.wert, liste.filter((y) => y !== x).map((y) => y.wert)), name: x.name, wert: x.wert, text: HF.wertText(art, x.wert), versuche: x.versuche, land: landVon(kontoLand, x.id, x.landEintrag), kennzeichen: kennz(x) })) };
    out.push(z);
    for (const [id, s] of Object.entries(wo.spieler)) {
      const a = Array.isArray(s.auffaellig) ? s.auffaellig : [];
      if (!a.length && !s.entscheidung) continue;
      // das beste auffällige Ergebnis zeigen (das, das am ehesten die Tabelle verändern würde)
      const beste = a.reduce((b, x) => (b == null || HF.besser(art, x.wert, b.wert) ? x : b), null);
      const e = s.entscheidung || null;
      auff.push({ woche: h.woche, kw: z.kw, titel: h.titel, art, name: id, anzeige: s.name || id, wert: beste ? beste.wert : null, wertText: beste ? HF.wertText(art, beste.wert) : null,
        grund: beste ? String(beste.grund || "") : "", zeit: beste ? beste.zeit : null, anzahl: a.length, versuche: s.versuche || 0,
        entscheidung: e ? { aktion: e.aktion, grund: e.grund || "", von: e.von || "", zeit: e.zeit || null } : null,
        verlauf: Array.isArray(s.entscheidungen) ? s.entscheidungen.slice(-5).map((x) => ({ aktion: x.aktion, von: x.von || "", zeit: x.zeit || null, grund: x.grund || "" })) : [] });
    }
  }
  // neueste Woche zuerst, darin offene vor entschiedenen, dann neueste Einreichung
  auff.sort((x, y) => (x.woche < y.woche ? 1 : x.woche > y.woche ? -1 : 0) || (!!x.entscheidung - !!y.entscheidung) || ((y.zeit || 0) - (x.zeit || 0)));
  return { jetzt, aktuelleWoche: aktWoche, wochen: out, auffaellige: auff.slice(0, MAX_AUFFAELLIGE_ZEILEN), vermerk: VERMERK };
}

// POST /admin/api/rangliste/entscheidung { woche, name, aktion, grund? } – je Konto und Woche.
// Ergebnis: { ok: true, entscheidung } | { ok: false, code, grund }
export function entscheidungSetzen(ablage, plan, b, admin, jetzt = Date.now()) {
  b = b && typeof b === "object" && !Array.isArray(b) ? b : {};
  const woche = typeof b.woche === "string" ? b.woche : "", name = typeof b.name === "string" ? b.name.trim() : "";
  if (!HF.WOCHE_MUSTER.test(woche) || !HF.herausforderungNach(plan, woche)) return { ok: false, code: 400, grund: "Woche unbekannt" };
  if (!AKTIONEN.includes(b.aktion)) return { ok: false, code: 400, grund: "Aktion: freigeben, sperren oder zuruecksetzen" };
  if (b.grund !== undefined && b.grund !== null && typeof b.grund !== "string") return { ok: false, code: 400, grund: "Grund: Text" };
  const wo = ablage.lies(woche), s = Object.hasOwn(wo.spieler, name) ? wo.spieler[name] : null;
  if (!s) return { ok: false, code: 404, grund: "Dieses Konto hat in dieser Woche nichts eingereicht" };
  const grund = kurzText(b.grund, GRUND_MAX);
  let entscheidung = null;
  if (b.aktion === "zuruecksetzen") {
    if (!s.entscheidung) return { ok: false, code: 409, grund: "Es gibt nichts zurückzusetzen" };
  } else if (b.aktion === "freigeben") {
    if (!(s.auffaellig || []).length) return { ok: false, code: 409, grund: "Es gibt keine auffälligen Ergebnisse freizugeben" };
    entscheidung = { aktion: "freigegeben", grund, von: String(admin || ""), zeit: jetzt };
  } else entscheidung = { aktion: "gesperrt", grund, von: String(admin || ""), zeit: jetzt };
  const log = Array.isArray(s.entscheidungen) ? s.entscheidungen : [];
  log.push({ aktion: b.aktion === "zuruecksetzen" ? "zurueckgesetzt" : entscheidung.aktion, grund, von: String(admin || ""), zeit: jetzt });
  s.entscheidungen = log.slice(-MAX_ENTSCHEIDUNGEN);
  if (entscheidung) s.entscheidung = entscheidung; else delete s.entscheidung;
  ablage.schreibe(woche, wo);
  return { ok: true, entscheidung };
}

// Daten für den Discord-Wochenpost: die Vorwoche (Top 3) und die laufende Herausforderung. null, wenn die Vorwoche keine Herausforderung
// oder keine gültigen Teilnehmer hatte.
export function wochenpostDaten(ablage, plan, jetzt = Date.now()) {
  const woche = HF.wochenKennung(jetzt), vw = HF.vorWoche(woche), vh = vw ? HF.herausforderungNach(plan, vw) : null;
  if (!vh) return null;
  const art = vh.wertung.art, wo = ablage.lies(vw), liste = gueltigeSpieler(art, wo);
  if (!liste.length) return null;
  const h = HF.herausforderungNach(plan, woche);
  return { woche, vorwoche: vw, kw: kwNummer(vw), titel: vh.titel, art, teilnehmer: liste.length, top: topZeilen(art, topDrei(art, wo)),
    diese: h ? { woche, kw: kwNummer(woche), titel: h.titel, art: h.wertung.art, limit_s: h.wertung.limit_s || null } : null };
}

// ---------- HTTP ----------
// kontoAbl = kontoAblage (Anmeldung); plan = Objekt oder Funktion, die den Plan liefert
export function ranglisteHandler(kontoAbl, ablage, plan, opts = {}) {
  const jetzt = opts.jetzt || (() => Date.now());
  const bremse = opts.bremse || einreichBremse(jetzt);
  const landBremse = opts.landBremse || einreichBremse(jetzt, { max: 20 });
  const holePlan = typeof plan === "function" ? plan : () => plan;
  return async function rangliste(req, res) {
    const url = req.url.split("?")[0];
    if (url !== "/api/rangliste" && url !== "/api/rangliste/ergebnis" && url !== "/api/rangliste/land") return false;
    const en = /^en/i.test(String(req.headers["x-sprache"] || ""));
    const fehler = (code, grund) => sende(res, code, { fehler: en ? grund[1] : grund[0] });
    try {
      const name = sitzungPruefen(kontoAbl, cookieWert(req, "skaldenfeld_sitzung"));   // Sitzung gegen die echte Uhr (die Test-Uhr betrifft nur die Wochen)
      if (url === "/api/rangliste") {
        if (req.method !== "GET") return fehler(405, ["Nur GET", "GET only"]), true;
        const konten = kontoAbl.konten();   // einmal lesen: Land je Eintrag aus dem Konto
        return sende(res, 200, ranglisteLesen(ablage, holePlan(), name, jetzt(), (id) => (Object.hasOwn(konten, id) ? kontoLandWert(konten[id]) : null))), true;
      }
      if (req.method !== "POST") return fehler(405, ["Nur POST", "POST only"]), true;
      if (req.headers["x-skaldenfeld"] !== "1") return fehler(403, ["Nicht erlaubt", "Not allowed"]), true;   // gegen fremde Seiten
      if (!name) return fehler(401, ["Nicht angemeldet", "Not logged in"]), true;
      if (url === "/api/rangliste/land") {   // Land merken (erratener Wert beim Öffnen) oder ausdrücklich wählen; gleiche Schutzprüfungen, eigene Bremse
        if (!landBremse.erlaubt(name)) return fehler(429, ["Zu viele Anfragen – bitte kurz warten.", "Too many requests – please wait a moment."]), true;
        const b = await koerper(req, MAX_KOERPER_LAND);
        const kinder = b && typeof b === "object" && !Array.isArray(b) ? b : {};
        if (kinder.art !== "raten" && kinder.art !== "wahl") return fehler(400, ["Fehlerhafte Anfrage", "Bad request"]), true;
        if (kinder.art === "wahl" && (kinder.land === null || kinder.land === "")) { kontoLandWaehlen(kontoAbl, name, null); return sende(res, 200, { ok: true, land: null, kein: true }), true; }
        const c = landPruefen(kinder.land);
        if (!c) return fehler(400, ["Ungültiges Land", "Invalid country"]), true;
        if (kinder.art === "wahl") { kontoLandWaehlen(kontoAbl, name, c); return sende(res, 200, { ok: true, land: c, kein: false }), true; }
        const neu = kontoLandSetzen(kontoAbl, name, c);   // der erste Wert bleibt, eine Wahl bleibt immer
        const jetztWert = kontoLandWert(kontoAbl.konten()[name]);
        return sende(res, 200, { ok: true, gespeichert: neu, land: jetztWert === KEIN_LAND ? null : jetztWert, kein: jetztWert === KEIN_LAND }), true;
      }
      if (!bremse.erlaubt(name)) return fehler(429, ["Zu viele Ergebnisse auf einmal – bitte kurz warten.", "Too many results at once – please wait a moment."]), true;
      const b = await koerper(req, MAX_KOERPER);
      const konto = { name, anzeige: kontoAbl.konten()[name]?.anzeige || name, landSetzen: (c) => kontoLandSetzen(kontoAbl, name, c) };
      const r = ergebnisAnnehmen(ablage, holePlan(), konto, b, jetzt());
      if (!r.ok) return fehler(r.code, r.grund), true;
      const { ok, auffaellig, ...rest } = r;   // „auffaellig“ bleibt intern (der Spieler sieht nur „wird geprüft“)
      return sende(res, 200, rest), true;
    } catch (e) {
      return fehler(e.code === 413 ? 413 : 400, e.code === 413 ? ["Zu groß", "Too large"] : ["Fehlerhafte Anfrage", "Bad request"]), true;
    }
  };
}

// Ergebnis direkt in die Ablage eintragen, ohne Plausibilitätsprüfung (für Erweiterungen, die selbst gerechnete Läufe eintragen).
// spieler = { id (Schlüssel, normalisierter Name), name (Anzeige), land?, intern? ({ kennzeichen }) }. Der Eintrag zählt ganz normal (Tabelle, Abzeichen);
// Versuchszähler steigt, das beste Ergebnis zählt. Gehört der Schlüssel einem Eintrag ohne `intern`, wird nichts verändert (false).
export function ergebnisEintragen(ablage, woche, art, spieler, wert, zeit = Date.now()) {
  const wo = ablage.lies(woche), heute = HF.wienTag(zeit), w = Math.round(wert * 10) / 10;
  const s = wo.spieler[spieler.id] ||= { name: spieler.name, versuche: 0, tage: {}, bester: null, auffaellig: [], intern: spieler.intern || { kennzeichen: null }, land: spieler.land || null };
  if (!s.intern) return false;
  const dauer = art === "ruhm_in_zeit" ? 0 : w;
  s.versuche = (s.versuche || 0) + 1; s.tage = s.tage || {}; s.tage[heute] = (s.tage[heute] || 0) + 1;
  if (HF.besser(art, w, s.bester ? s.bester.wert : null)) s.bester = { wert: w, zeit, dauer_s: dauer, wand_s: Math.round(dauer / 3), spur: { n: 0, letzter: null, tempo: 0, v: null } };
  ablage.schreibe(woche, wo);
  return true;
}
