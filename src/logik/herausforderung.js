// Wochen-Herausforderung (Rangliste) – reine Logik ohne Darstellung und ohne Browser-/Server-Zugriffe.
// Läuft im Browser (Spiel), im Server (server/rangliste.js) und im Prüf-Bot (werkzeuge/durchspielen.mjs).
//
// Zeit: Eine Herausforderung läuft von Montag 00:00 bis Sonntag 23:59 Wiener Zeit (Europe/Vienna, mit Sommer-/Winterzeit).
// Wochen-Kennung = ISO-Kalenderwoche nach Wiener Zeit, z. B. "2026-W52" (2026 hat 53 Wochen: auf W52 folgt "2026-W53", dann "2027-W01").
//
// Wertungsarten (wertung.art):
//   schnellster_sieg  Spielzeit in Sekunden bis alle Ziele erfüllt sind – kleiner ist besser (Niederlage zählt nicht)
//   ruhm_in_zeit      Ruhm, wenn die feste Spielzeit wertung.limit_s abläuft – größer ist besser (fällt das Langhaus vorher,
//                     zählt der bis dahin gesammelte Ruhm)
//   (am_laengsten_halten ist NICHT gebaut: Der Frost kann das Langhaus-Gebiet nach den heutigen Spielregeln nicht erobern,
//    es gäbe keine Niederlage, an der man „die Zeit bis zum Fall“ messen könnte.)
//
// Plan: src/daten/herausforderungen.json  { wochen: [ { woche, id, titel, regel, wertung, mission, grenzen, bot, … } ] }
// „mission“ hat die Form einer Kampagnen-Mission (karte, aendern, ziele, neu …). Damit der normale Missions-Weg sie spielt,
// baut herausforderungsK() daraus eine Kampagne mit genau dieser einen Mission und allen nötigen Freischaltungen.

export const ARTEN = ["schnellster_sieg", "ruhm_in_zeit"];
export const ZEITZONE = "Europe/Vienna";
export const WOCHE_MUSTER = /^\d{4}-W\d{2}$/;
export const MAX_TEMPO = 8;   // größtes Tempo, das das Spiel erlaubt (mit Luft) – für die Plausibilitätsprüfung der Wanduhr
export const MAX_VERSUCHE_TAG = 40;

const TEILE = new Intl.DateTimeFormat("en-GB", { timeZone: ZEITZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
// Wiener Wanduhr zu einem Zeitpunkt (ms): { y, m (1–12), d, h, mi, s }
export function wienZeit(ms) {
  const p = {};
  for (const t of TEILE.formatToParts(new Date(ms))) if (t.type !== "literal") p[t.type] = Number(t.value);
  return { y: p.year, m: p.month, d: p.day, h: p.hour === 24 ? 0 : p.hour, mi: p.minute, s: p.second };
}
// Abstand Wien – UTC zu einem Zeitpunkt (ms), auf Sekunden genau (Sommerzeit +2 h, Winterzeit +1 h)
function wienVersatz(ms) {
  const w = wienZeit(ms);
  return Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s) - Math.floor(ms / 1000) * 1000;
}
// Zeitpunkt (ms) der Wiener Ortszeit y-m-d h:mi (Mitternacht an Umstellungstagen ist eindeutig, da die Umstellung um 2/3 Uhr passiert)
export function wienZuMs(y, m, d, h = 0, mi = 0) {
  const roh = Date.UTC(y, m - 1, d, h, mi, 0);
  let ms = roh - wienVersatz(roh);
  ms = roh - wienVersatz(ms);   // zweiter Durchgang: Versatz am Zielzeitpunkt selbst
  return ms;
}
const tagNr = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 864e5);   // Tage seit 1970 (Kalendertag, ohne Zeitzone)

// ISO-Kalenderwoche eines Kalendertags: { jahr, woche }
export function isoWoche(y, m, d) {
  const n = tagNr(y, m, d), wt = (new Date(n * 864e5).getUTCDay() + 6) % 7;   // 0 = Montag
  const donnerstag = n - wt + 3, jahr = new Date(donnerstag * 864e5).getUTCFullYear();
  const jan1 = Math.floor(Date.UTC(jahr, 0, 1) / 864e5);
  return { jahr, woche: Math.floor((donnerstag - jan1) / 7) + 1 };
}
const zweistellig = (n) => String(n).padStart(2, "0");
// Wochen-Kennung zu einem Zeitpunkt (ms): "2026-W52"
export function wochenKennung(ms) {
  const w = wienZeit(ms), i = isoWoche(w.y, w.m, w.d);
  return i.jahr + "-W" + zweistellig(i.woche);
}
// Montag der Woche als Kalendertag { y, m, d } (null bei ungültiger Kennung)
export function wochenMontag(kennung) {
  const mm = /^(\d{4})-W(\d{2})$/.exec(String(kennung || ""));
  if (!mm) return null;
  const jahr = Number(mm[1]), w = Number(mm[2]);
  if (w < 1 || w > 53) return null;
  const jan4 = tagNr(jahr, 1, 4), wt = (new Date(jan4 * 864e5).getUTCDay() + 6) % 7;
  const d = new Date((jan4 - wt + (w - 1) * 7) * 864e5);
  if (isoWoche(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()).woche !== w) return null;   // „W53“ gibt es nicht in jedem Jahr
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}
// Beginn (Montag 00:00 Wien) und Ende (der folgende Montag 00:00 Wien, exklusiv) der Woche in ms; null bei ungültiger Kennung
export function wochenGrenzen(kennung) {
  const mo = wochenMontag(kennung);
  if (!mo) return null;
  const naechster = new Date(Date.UTC(mo.y, mo.m - 1, mo.d + 7));
  return { beginn: wienZuMs(mo.y, mo.m, mo.d), ende: wienZuMs(naechster.getUTCFullYear(), naechster.getUTCMonth() + 1, naechster.getUTCDate()) };
}
// Kennung der Vorwoche
export function vorWoche(kennung) {
  const g = wochenGrenzen(kennung);
  return g ? wochenKennung(g.beginn - 3600e3 * 12) : null;
}
// Kalendertag in Wien als Text "2026-12-21" (für „40 je Konto und Tag“)
export function wienTag(ms) { const w = wienZeit(ms); return w.y + "-" + zweistellig(w.m) + "-" + zweistellig(w.d); }

// ---------- Plan ----------
export const planWochen = (P) => (P && Array.isArray(P.wochen) ? P.wochen : []);
export const herausforderungNach = (P, woche) => planWochen(P).find((h) => h.woche === woche) || null;
// Was gilt jetzt? { zustand: "laeuft", h, woche, beginn, ende, restMs } | { zustand: "startet", h, beginn, bisStartMs } (nächste Woche des Plans) | { zustand: "keine" }
export function aktuell(P, ms) {
  const woche = wochenKennung(ms), h = herausforderungNach(P, woche);
  if (h) { const g = wochenGrenzen(woche); return { zustand: "laeuft", h, woche, beginn: g.beginn, ende: g.ende, restMs: g.ende - ms }; }
  const spaeter = planWochen(P).map((x) => ({ x, g: wochenGrenzen(x.woche) })).filter((e) => e.g && e.g.beginn > ms).sort((a, b) => a.g.beginn - b.g.beginn)[0];
  if (spaeter) return { zustand: "startet", h: spaeter.x, woche: spaeter.x.woche, beginn: spaeter.g.beginn, bisStartMs: spaeter.g.beginn - ms };
  return { zustand: "keine" };
}
// Restzeit als { tage, stunden } (aufgerundet auf volle Stunden; „noch 4 Tage“ = tage)
export function restZerlegt(ms) {
  const std = Math.max(0, Math.ceil(ms / 3600e3));
  return { tage: Math.floor(std / 24), stunden: std % 24 };
}

// ---------- Preise (Platz 1–3) ----------
// Nur Spiel-Belohnungen ohne Geldwert. Standard für alle Wochen: P.preise (oberste Ebene des Plans); eine Woche darf ihn mit
// h.preise überschreiben. Ein Preis: { platz (1–3), symbol, ruhm (Clan-Ruhm), titel?, titel_en? (Titel am Konto) }.
export const MAX_GEWINN_WOCHEN = 8;   // so viele abgeschlossene Wochen schaut der Server zurück
export function preiseFuer(P, woche) {
  const h = herausforderungNach(P, woche);
  const roh = h && Array.isArray(h.preise) ? h.preise : P && Array.isArray(P.preise) ? P.preise : [];
  return roh.filter((p) => p && Number.isInteger(p.platz) && p.platz >= 1 && p.platz <= 3).sort((a, b) => a.platz - b.platz);
}
export const preisFuerPlatz = (preise, platz) => (Array.isArray(preise) ? preise : []).find((p) => p.platz === platz) || null;

// Gewinne aus der Rangliste einmalig im Kampagnenstand gutschreiben.
// meineGewinne: [{ woche, kw, platz, titel, titel_en }] vom Server; preise: Liste oder Funktion woche → Liste.
// Gutschrift: Clan-Ruhm (kamp.clanRuhm) und kamp.wochenGewinne[woche] = { platz, ruhm, am, titel, titel_en, kw } – eine Woche wird nie zweimal vergeben.
// Alte Stände ohne wochenGewinne funktionieren. Gibt die NEU vergebenen zurück ([{ woche, kw, platz, ruhm, titel, titel_en }], älteste zuerst).
export function gewinneEinloesen(kamp, meineGewinne, preise, jetzt = Date.now()) {
  const neu = [];
  if (!kamp || !Array.isArray(meineGewinne)) return neu;
  const fuer = typeof preise === "function" ? preise : () => preise;
  const sortiert = [...meineGewinne].filter((g) => g && WOCHE_MUSTER.test(String(g.woche)) && g.platz >= 1 && g.platz <= 3).sort((a, b) => (a.woche < b.woche ? -1 : a.woche > b.woche ? 1 : 0));
  for (const g of sortiert) {
    if (!kamp.wochenGewinne || typeof kamp.wochenGewinne !== "object") kamp.wochenGewinne = {};
    if (Object.hasOwn(kamp.wochenGewinne, g.woche)) continue;
    const p = preisFuerPlatz(fuer(g.woche), g.platz);
    const ruhm = p && Number.isFinite(p.ruhm) ? p.ruhm : 0;
    const titel = g.titel || (p && p.titel) || null, titel_en = g.titel_en || (p && p.titel_en) || null;
    kamp.wochenGewinne[g.woche] = { platz: g.platz, ruhm, am: jetzt, kw: g.kw || null, titel, titel_en };
    kamp.clanRuhm = (kamp.clanRuhm || 0) + ruhm;
    neu.push({ woche: g.woche, kw: g.kw || null, platz: g.platz, ruhm, titel, titel_en });
  }
  return neu;
}
// Neuester Titel aus den Gewinnen (für das Konto-Menü): { woche, kw, titel, titel_en } oder null
export function neuesterTitel(kamp) {
  const wg = kamp && kamp.wochenGewinne && typeof kamp.wochenGewinne === "object" ? kamp.wochenGewinne : {};
  const w = Object.keys(wg).filter((k) => wg[k] && wg[k].titel).sort().pop();
  return w ? { woche: w, kw: wg[w].kw || Number(w.split("-W")[1]), titel: wg[w].titel, titel_en: wg[w].titel_en } : null;
}

// ---------- Wertung ----------
export const kleinerIstBesser = (art) => art === "schnellster_sieg";
// Ist a besser als b? (b null = noch nichts)
export function besser(art, a, b) {
  if (!Number.isFinite(a)) return false;
  if (b == null || !Number.isFinite(b)) return true;
  return kleinerIstBesser(art) ? a < b : a > b;
}
// Sortierfunktion: bester zuerst, bei Gleichstand der, der den Wert zuerst erreicht hat (kleinere zeit)
export function sortiere(art, liste) {
  return [...liste].sort((a, b) => (a.wert === b.wert ? (a.zeit || 0) - (b.zeit || 0) : kleinerIstBesser(art) ? a.wert - b.wert : b.wert - a.wert));
}
// Rang (1 = bester) eines Werts unter den gültigen Werten anderer: Gleichstand = gleicher Platz (Rang = 1 + Zahl der Besseren)
export function rangVon(art, wert, andereWerte) {
  let n = 1;
  for (const w of andereWerte) if (besser(art, w, wert)) n++;
  return n;
}
const mmss = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
// Zeit/Zahl für die Anzeige: Zeiten als m:ss (ab einer Stunde h:mm:ss), Ruhm als ganze Zahl
export function wertText(art, wert) {
  if (!Number.isFinite(wert)) return "–";
  if (art === "ruhm_in_zeit") return String(Math.round(wert));
  const s = Math.floor(wert);
  return s >= 3600 ? Math.floor(s / 3600) + ":" + String(Math.floor((s % 3600) / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0") : mmss(s);
}

// ---------- Mission im Spiel ----------
// Alle Freischaltungen der Kampagne zusammen (höchste Stufe je Typ) – so spielen auch neue Spieler jede Herausforderung ohne Kampagnenfortschritt
export function alleFreischaltungen(K) {
  const frei = { ...(K.basis || {}) };
  for (const hf of K.heerfahrten || []) for (const m of hf.missionen || []) for (const q of [m.neu, m.belohnung]) for (const [typ, st] of Object.entries(q || {})) frei[typ] = Math.max(frei[typ] || 0, st);
  return frei;
}
// Kampagnen-Daten mit genau einer Mission: h.mission (+ Freischaltungen aus h.freischaltung oder „alles aus der Kampagne“).
// Die Kampagnen-Daten des Spielers bleiben unberührt – es entsteht eine Kopie.
export function herausforderungK(K, h) {
  const m = h.mission || {};
  const id = missionsId(h);
  const mission = { ...m, id, nr: 1, titel: h.titel, titel_en: h.titel_en, neu: h.freischaltung || alleFreischaltungen(K), ziele: m.ziele || [], sterne_ruhm: m.sterne_ruhm || [0, 0], film: [], story: null, heerfahrt: "herausforderung" };
  return { ...K, basis: {}, heerfahrten: [{ id: "herausforderung", name: "Wochen-Herausforderung", name_en: "Weekly Challenge", missionen: [mission] }], welt: { akte: [], stationen: {} } };
}
// Missions-ID der Herausforderung (nur a–z, 0–9, _ – wie jede Mission): "2026-W52" → "wh_2026_w52"
export const missionsId = (h) => "wh_" + String(h.woche).toLowerCase().replace(/[^a-z0-9]/g, "_");

// Fristablauf (ruhm_in_zeit): ist die feste Spielzeit um, endet die Mission. Gibt true zurück, wenn das Ende gerade gesetzt wurde.
export function fristPruefen(h, z) {
  const mz = z.mission;
  if (!mz || mz.ende || h.wertung?.art !== "ruhm_in_zeit") return false;
  if ((z.zeit || 0) < (h.wertung.limit_s || 0)) return false;
  mz.ende = { art: "ablauf", ruhm: Math.round(mz.ruhm || 0), grund: "Zeit abgelaufen" };
  return true;
}
// Ergebnis einer beendeten Herausforderung: { wert, sieg } oder null (nichts zu werten, z. B. Niederlage bei schnellster_sieg)
export function ergebnisWert(h, z) {
  const mz = z.mission, e = mz?.ende;
  if (!e) return null;
  if (h.wertung.art === "schnellster_sieg") return e.art === "sieg" ? { wert: Math.round((z.zeit || 0) * 10) / 10, sieg: true } : null;
  if (h.wertung.art === "ruhm_in_zeit") return { wert: Math.floor(mz.ruhm || 0), sieg: e.art === "ablauf" };
  return null;
}
// Laufender Wert für die Anzeige im Spiel: { text, ziel } – z. B. „Zeit 12:40“ bzw. „Ruhm 85 · noch 4:10“
export function laufendWert(h, z) {
  const art = h.wertung.art, zeit = z.zeit || 0;
  if (art === "ruhm_in_zeit") return { wert: Math.floor(z.mission?.ruhm || 0), rest: Math.max(0, (h.wertung.limit_s || 0) - zeit), zeit };
  return { wert: zeit, rest: null, zeit };
}

// ---------- Plausibilität (Server) ----------
// Ein Ergebnis ist plausibel, wenn Wert, Spieldauer, Wanduhr und Verlauf zusammenpassen. Das ist KEINE Fälschungssicherheit
// (das Spiel läuft im Browser), sondern ein Netz für offensichtliche Ausreißer – siehe Vermerk in server/rangliste.js.
// e = { wert, dauer_s (Spielzeit), wand_s (echte Zeit), verlauf [[t, siedler, gebiete, ruhm, tempo], …] }
// Ergebnis: { ok: true } | { ok: false, grund } (Grund auf Deutsch, nur für den Admin)
export const VERLAUF_SCHRITT_S = 30;
export function plausibel(h, e) {
  const art = h.wertung?.art, g = h.grenzen || {};
  const num = (v) => typeof v === "number" && Number.isFinite(v);
  if (!num(e.wert) || !num(e.dauer_s) || !num(e.wand_s)) return { ok: false, grund: "Zahlen fehlen oder sind ungültig" };
  if (num(g.min) && e.wert < g.min) return { ok: false, grund: "Wert " + e.wert + " liegt unter der Untergrenze " + g.min + " (schneller/mehr als jeder Prüflauf)" };
  if (num(g.max) && e.wert > g.max) return { ok: false, grund: "Wert " + e.wert + " liegt über der Obergrenze " + g.max };
  if (art === "schnellster_sieg" && Math.abs(e.dauer_s - e.wert) > 3) return { ok: false, grund: "Spieldauer " + e.dauer_s + " s passt nicht zum Wert " + e.wert };
  if (art === "ruhm_in_zeit") {
    const lim = h.wertung.limit_s || 0;
    if (e.dauer_s > lim + 5) return { ok: false, grund: "Spieldauer " + e.dauer_s + " s länger als die feste Zeit " + lim + " s" };
    if (e.dauer_s < lim - 5 && !(Array.isArray(e.verlauf) && e.verlauf.length)) return { ok: false, grund: "Spieldauer zu kurz für die feste Zeit" };
  }
  if (e.wand_s < e.dauer_s / MAX_TEMPO - 3) return { ok: false, grund: "echte Zeit " + Math.round(e.wand_s) + " s zu kurz für " + Math.round(e.dauer_s) + " s Spielzeit" };
  const v = e.verlauf;
  if (!Array.isArray(v) || v.length < 1) return { ok: false, grund: "Ablauf-Spur fehlt" };
  if (v.length > 400) return { ok: false, grund: "Ablauf-Spur zu lang" };
  let vorher = -1, ruhmVor = 0;
  for (const p of v) {
    if (!Array.isArray(p) || p.length < 4 || !p.slice(0, 4).every(num)) return { ok: false, grund: "Ablauf-Spur fehlerhaft" };
    if (p[0] <= vorher || p[0] - Math.max(vorher, 0) > VERLAUF_SCHRITT_S * 3) return { ok: false, grund: "Ablauf-Spur hat Lücken oder ist nicht aufsteigend" };
    if (p[3] < ruhmVor - 1e-9) return { ok: false, grund: "Ruhm in der Ablauf-Spur sinkt" };
    vorher = p[0]; ruhmVor = p[3];
  }
  if (e.dauer_s - vorher > VERLAUF_SCHRITT_S * 3) return { ok: false, grund: "Ablauf-Spur endet lange vor dem Ende" };
  if (art === "ruhm_in_zeit" && Math.abs(ruhmVor - e.wert) > Math.max(20, e.wert * 0.25)) return { ok: false, grund: "Ruhm der Ablauf-Spur (" + Math.round(ruhmVor) + ") passt nicht zum Wert " + e.wert };
  return { ok: true };
}
