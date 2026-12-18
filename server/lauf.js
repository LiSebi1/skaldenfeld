// Mitschauen (Zuschau-Bot, Etappe 2): Ein „Leiter“ (das Gerät, auf dem der Bot oder der Mensch spielt) schickt in kurzen
// Abständen einen Schnappschuss seines Spielstands und sofort kleine Ereignisse (Zeiger, Klick, Absicht, Tempo, Kamera);
// beliebig viele „Zuschauer“ (iPhone, iPad, PC …) holen sie ab und sehen mit. Das Spiel ist nicht deterministisch
// (Wanduhr-dt, Bewohner-Simulation) – darum gibt es keinen Gleichschritt, sondern Leiter–Zuschauer mit Abgleich:
// der Zuschauer rechnet zwischen den Schnappschüssen selbst weiter und übernimmt bei jedem neuen den Stand des Leiters.
//
// Läufe leben nur im Arbeitsspeicher (Map). Ein Lauf endet nach 30 Minuten ohne Lebenszeichen des Leiters.
// Ohne Abhängigkeiten (nur Node-Bordmittel). Schnittstelle für den Admin: server/ADMIN-API.md (GET /admin/api/laeufe).
//
// Rechte:
//   - Anlegen (POST /api/lauf): auf dem Testserver (nicht skaldenfeld.com UND nicht der Server mit Secure-Cookie) jeder,
//     auf der echten Seite nur ein angemeldetes Testkonto – dieselbe Regel wie beim 🤖-Knopf (zuschaubot.js darfBot),
//     nur dass der Server sie selbst prüft.
//   - Schreiben (Stand, Ereignisse, Ende): nur mit dem geheimen Schreibschlüssel, den nur der Ersteller bekommt.
//   - Lesen: nur der Code (6 Zeichen aus einem Alphabet ohne 0/O/1/I) – Zuschauer brauchen kein Konto.

import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { GERAET_MUSTER, sende, koerper, cookieWert, sitzungPruefen } from "./konto.js";

export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // 32 Zeichen, ohne 0 O 1 I
export const CODE_LAENGE = 6;
export const CODE_MUSTER = /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$/;
export const ABLAUF_MS = 30 * 60e3;          // so lange ohne Lebenszeichen des Leiters, dann endet der Lauf
export const MAX_STAND = 3 * 1024 * 1024;    // ein Schnappschuss (Text von W.speichern) – wie ein Spielstand
export const MAX_EREIGNISSE = 200;           // so viele Ereignisse je Lauf werden aufgehoben
const MAX_JE_ANFRAGE = 40;                   // Ereignisse in einer Anfrage
const MAX_LAEUFE = 20;                       // gleichzeitig laufende Läufe
const MAX_JE_KONTO = 5;                      // je Konto (bzw. ohne Konto)
const BEHALTEN_MS = 2 * 3600e3;              // beendete Läufe bleiben so lange in der Admin-Liste
const MAX_BEENDET = 50;
export const STAND_BEHALTEN_MS = 10 * 60e3;     // so lange liegt der Endstand eines beendeten Laufs noch bereit
const ZUSCHAUER_MS = 15e3;                   // so kurz her = zählt als „schaut gerade zu“
const MISSION_MUSTER = /^[a-z0-9_]{1,40}$/;
const EREIGNIS_ARTEN = ["zeiger", "klick", "absicht", "tempo", "kamera", "bot", "auswahl"];
export const GERAETE_ARTEN_LAUF = ["iPhone", "iPad", "Android-Handy", "Android-Tablet", "Windows", "Mac", "Linux", "Sonstiges"];

const zahl = (v, min, max) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
const text = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, max);
const runde = (n, s = 1000) => Math.round(n * s) / s;

// ---------- Rechte (rein, testbar) ----------
// Läuft die Seite auf der echten Spielseite (skaldenfeld.com oder eine Unteradresse)? Gleiche Regel wie zuschaubot.js
export function echteSpielseite(host) {
  const h = String(host || "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  return /(^|\.)skaldenfeld\.com$/.test(h);
}
// Darf dieser Aufrufer einen Lauf anlegen?
//   host   = Host-Kopf der Anfrage; sicher = Server läuft mit Secure-Cookie (= der echte Server, dort nie dem Host-Kopf trauen)
//   konto  = angemeldeter Kontoname oder null; test = Testkonto-Häkchen
export function darfLaufAnlegen({ host, sicher = false, konto = null, test = false }) {
  const testserver = !sicher && !echteSpielseite(host);
  if (testserver) return { ok: true };
  if (!konto) return { ok: false, code: 401, grund: "Nicht angemeldet" };
  if (test !== true) return { ok: false, code: 403, grund: "Nur für Testkonten" };
  return { ok: true };
}

// ---------- Verwaltung der Läufe ----------
export function laufVerwaltung({ jetzt = () => Date.now(), ablaufMs = ABLAUF_MS } = {}) {
  const laeufe = new Map();   // code → Lauf

  const gleichGeheim = (a, b) => { const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || "")); return x.length === y.length && x.length > 0 && timingSafeEqual(x, y); };
  const neuerCode = () => {
    for (let i = 0; i < 50; i++) {
      let c = ""; for (let j = 0; j < CODE_LAENGE; j++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      if (!laeufe.has(c)) return c;
    }
    return null;
  };
  const beende = (l, grund, t = jetzt()) => { if (l.ende) return; l.ende = { zeit: t, grund }; l.ereignisse.length = 0; };   // der letzte Schnappschuss bleibt noch kurz (Nachzügler sehen den Endstand)
  function aufraeumen() {
    const t = jetzt();
    for (const l of laeufe.values()) if (!l.ende && t - l.kontakt > ablaufMs) beende(l, "Zeit abgelaufen (30 min ohne Lebenszeichen)", l.kontakt + ablaufMs);
    const alt = [...laeufe.values()].filter((l) => l.ende).sort((a, b) => b.ende.zeit - a.ende.zeit);
    for (const l of alt) if (l.stand && t - l.ende.zeit > STAND_BEHALTEN_MS) l.stand = null;   // Speicher schonen: Spielstand-Text nur kurz
    alt.forEach((l, i) => { if (t - l.ende.zeit > BEHALTEN_MS || i >= MAX_BEENDET) laeufe.delete(l.code); });
  }
  const aktive = (l, t = jetzt()) => { let n = 0; for (const z of l.zuschauer.values()) if (t - z.zuletzt <= ZUSCHAUER_MS) n++; return n; };
  const finde = (code) => { aufraeumen(); return laeufe.get(String(code || "").toUpperCase()) || null; };
  const schreibPruefung = (code, schluessel) => {
    const l = finde(code);
    if (!l) return { ok: false, code: 404, grund: "Lauf nicht gefunden" };
    if (!gleichGeheim(schluessel, l.schluessel)) return { ok: false, code: 403, grund: "Kein Schreibrecht" };
    if (l.ende) return { ok: false, code: 410, grund: "Lauf ist beendet" };
    return { ok: true, l };
  };

  return {
    anzahl: () => { aufraeumen(); return [...laeufe.values()].filter((l) => !l.ende).length; },

    anlegen({ mission, konto = null }) {
      aufraeumen();
      mission = String(mission || "");
      if (!MISSION_MUSTER.test(mission)) return { ok: false, code: 400, grund: "Mission fehlt oder ungültig" };
      const aktiv = [...laeufe.values()].filter((l) => !l.ende);
      if (aktiv.length >= MAX_LAEUFE) return { ok: false, code: 429, grund: "Zu viele laufende Läufe" };
      if (aktiv.filter((l) => l.konto === (konto || null)).length >= MAX_JE_KONTO) return { ok: false, code: 429, grund: "Zu viele laufende Läufe für dieses Konto" };
      const code = neuerCode();
      if (!code) return { ok: false, code: 503, grund: "Kein freier Code" };
      const t = jetzt(), schluessel = randomBytes(24).toString("base64url");
      laeufe.set(code, { code, schluessel, mission, konto: konto || null, beginn: t, kontakt: t, stand: null, standNr: 0, ereignisse: [], ereignisNr: 0,
        ende: null, zuschauer: new Map(), abw: null });
      return { ok: true, code, schreibschluessel: schluessel };
    },

    // Der Leiter schickt einen Schnappschuss: { spielzeit, stand (Text), kamera: {x,y,zoom,rel}, tempo, absicht, bot: {an, stil} }
    schreibeStand(code, schluessel, b) {
      const r = schreibPruefung(code, schluessel); if (!r.ok) return r;
      b = b && typeof b === "object" ? b : {};
      if (typeof b.stand !== "string" || !b.stand) return { ok: false, code: 400, grund: "Stand fehlt (Text)" };
      if (b.stand.length > MAX_STAND) return { ok: false, code: 413, grund: "Spielstand zu groß" };
      const spielzeit = zahl(b.spielzeit, 0, 1e7);
      if (spielzeit === null) return { ok: false, code: 400, grund: "Spielzeit fehlt" };
      const l = r.l, t = jetzt(), k = b.kamera && typeof b.kamera === "object" ? b.kamera : null;
      const kamera = k && zahl(k.x, -1e6, 1e6) !== null && zahl(k.y, -1e6, 1e6) !== null
        ? { x: Number(k.x), y: Number(k.y), zoom: zahl(k.zoom, 0, 1e4) ?? 1, rel: zahl(k.rel, 0, 100) ?? null } : null;
      l.standNr++;
      l.stand = { nr: l.standNr, spielzeit: runde(spielzeit, 10), stand: b.stand, kamera, tempo: zahl(b.tempo, 0, 8) ?? 1, absicht: text(b.absicht, 200), zeit: t,
        bot: b.bot && typeof b.bot === "object" ? { an: b.bot.an === true, stil: text(b.bot.stil, 12) } : null };
      l.kontakt = t;
      return { ok: true, nr: l.standNr, zuschauer: aktive(l, t) };   // der Leiter sieht, wie viele gerade mitschauen
    },

    // Ereignisse des Leiters (Liste, höchstens 40 je Anfrage); unbekannte Arten werden verworfen
    schreibeEreignisse(code, schluessel, liste) {
      const r = schreibPruefung(code, schluessel); if (!r.ok) return r;
      if (!Array.isArray(liste)) return { ok: false, code: 400, grund: "Liste fehlt" };
      const l = r.l, t = jetzt(); let n = 0;
      for (const e of liste.slice(0, MAX_JE_ANFRAGE)) {
        if (!e || typeof e !== "object" || !EREIGNIS_ARTEN.includes(e.art)) continue;
        const s = { art: e.art };
        if (e.art === "zeiger" || e.art === "klick") {
          const fx = zahl(e.fx, -0.5, 1.5), fy = zahl(e.fy, -0.5, 1.5);
          if (fx === null || fy === null) continue;
          s.fx = runde(fx); s.fy = runde(fy);
          const kx = zahl(e.kx, -1e4, 1e4), ky = zahl(e.ky, -1e4, 1e4);
          if (kx !== null && ky !== null) { s.kx = runde(kx); s.ky = runde(ky); }
          if (typeof e.knopf === "string" && e.knopf) s.knopf = text(e.knopf, 80);   // Knopf (data-bot) unter dem Zeiger: Zuschauer setzt den Zeiger auf denselben Knopf
          if (typeof e.ort === "string" && e.ort) s.ort = text(e.ort, 120);
        } else if (e.art === "absicht") s.text = text(e.text, 200);
        else if (e.art === "tempo") { const v = zahl(e.tempo, 0, 8); if (v === null) continue; s.tempo = v; }
        else if (e.art === "kamera") {
          const x = zahl(e.x, -1e6, 1e6), y = zahl(e.y, -1e6, 1e6), rel = zahl(e.rel, 0, 100);
          if (x === null || y === null || rel === null) continue;
          s.x = runde(x); s.y = runde(y); s.rel = runde(rel);
        } else if (e.art === "auswahl") {   // offenes Fenster beim Leiter (Gebiet/Bauplatz); „platz“, weil „nr“ die Ereignisnummer ist
          s.typ = e.typ === "gebiet" || e.typ === "bauplatz" ? e.typ : null;
          if (s.typ) { s.id = text(e.id, 40); const pl = zahl(e.platz, 0, 99); if (pl !== null) s.platz = pl; }
        } else if (e.art === "bot") { s.an = e.an === true; s.stil = text(e.stil, 12); }
        l.ereignisNr++; l.ereignisse.push({ nr: l.ereignisNr, zeit: t, ...s }); n++;
      }
      if (l.ereignisse.length > MAX_EREIGNISSE) l.ereignisse.splice(0, l.ereignisse.length - MAX_EREIGNISSE);
      l.kontakt = t;
      return { ok: true, angenommen: n, nr: l.ereignisNr };
    },

    // Der Leiter beendet den Lauf
    beenden(code, schluessel, grund = "Vom Leiter beendet") {
      const r = schreibPruefung(code, schluessel); if (!r.ok) return r;
      beende(r.l, text(grund, 80) || "Vom Leiter beendet");
      return { ok: true };
    },

    // Ein Zuschauer holt ab. q = { seit (letzte Ereignis-Nr, fehlt beim ersten Mal), stand (Nr seines Schnappschusses), geraet, art }
    lesen(code, q = {}) {
      const l = finde(code);
      if (!l) return { ok: false, code: 404, grund: "Lauf nicht gefunden (vielleicht abgelaufen)" };
      const t = jetzt();
      if (GERAET_MUSTER.test(String(q.geraet || ""))) {
        const z = l.zuschauer.get(q.geraet) || { art: "Sonstiges", seit: t, abw: null };
        z.art = GERAETE_ARTEN_LAUF.includes(q.art) ? q.art : "Sonstiges"; z.zuletzt = t;
        l.zuschauer.set(q.geraet, z);
        if (l.zuschauer.size > 40) for (const [k, v] of l.zuschauer) if (t - v.zuletzt > 10 * 60e3) l.zuschauer.delete(k);
      }
      const antwort = { ok: true, code: l.code, mission: l.mission, beginn: l.beginn, kontakt: l.kontakt, serverZeit: t, standNr: l.standNr, ereignisNr: l.ereignisNr,
        ende: l.ende ? { zeit: l.ende.zeit, grund: l.ende.grund } : null, stand: null, ereignisse: [] };
      const meine = Number(q.stand);
      if (l.stand && !(Number.isFinite(meine) && meine >= l.stand.nr)) antwort.stand = l.stand;
      const seit = q.seit === undefined || q.seit === null || q.seit === "" ? null : Number(q.seit);
      if (seit !== null && Number.isFinite(seit)) antwort.ereignisse = l.ereignisse.filter((e) => e.nr > seit);
      return antwort;
    },

    // Der Zuschauer meldet, wie weit sein eigenes Spiel vom Schnappschuss des Leiters abwich (Prüfwert)
    diagnose(code, q = {}) {
      const l = finde(code);
      if (!l) return { ok: false, code: 404, grund: "Lauf nicht gefunden" };
      if (!GERAET_MUSTER.test(String(q.geraet || ""))) return { ok: false, code: 400, grund: "Gerät fehlt" };
      const dz = zahl(q.dSpielzeit, -1e6, 1e6), de = zahl(q.dEinheiten, -1e5, 1e5), dg = zahl(q.dGebaeude, -1e5, 1e5);
      if (dz === null || de === null || dg === null) return { ok: false, code: 400, grund: "Werte fehlen" };
      const t = jetzt(), z = l.zuschauer.get(q.geraet) || { art: GERAETE_ARTEN_LAUF.includes(q.art) ? q.art : "Sonstiges", seit: t, abw: null };
      z.zuletzt = t; z.abw = { dSpielzeit: runde(dz, 10), dEinheiten: de, dGebaeude: dg, zeit: t };
      l.zuschauer.set(q.geraet, z);
      const a = l.abw || (l.abw = { n: 0, maxSpielzeit: 0, maxEinheiten: 0, maxGebaeude: 0, summeSpielzeit: 0 });
      a.n++; a.summeSpielzeit += Math.abs(dz);
      a.maxSpielzeit = Math.max(a.maxSpielzeit, Math.abs(dz)); a.maxEinheiten = Math.max(a.maxEinheiten, Math.abs(de)); a.maxGebaeude = Math.max(a.maxGebaeude, Math.abs(dg));
      return { ok: true };
    },

    // Für den Admin: laufende und kürzlich beendete Läufe, neueste zuerst
    liste() {
      aufraeumen();
      const t = jetzt();
      return [...laeufe.values()].sort((a, b) => b.beginn - a.beginn).map((l) => {
        const geraete = {}; let n = 0;
        for (const z of l.zuschauer.values()) if (t - z.zuletzt <= ZUSCHAUER_MS && !l.ende) { n++; geraete[z.art] = (geraete[z.art] || 0) + 1; }
        return {
          code: l.code, mission: l.mission, konto: l.konto, beginn: l.beginn, letzterStand: l.stand ? l.stand.zeit : null, kontakt: l.kontakt,
          spielzeit: l.stand ? l.stand.spielzeit : null, tempo: l.stand ? l.stand.tempo : null, absicht: l.stand ? l.stand.absicht : "",
          stand: l.standNr, standKB: l.stand ? Math.round(l.stand.stand.length / 1024) : 0,
          zuschauer: n, geraete, zuschauerGesamt: l.zuschauer.size,
          abweichung: l.abw ? { n: l.abw.n, maxSpielzeit: runde(l.abw.maxSpielzeit, 10), maxEinheiten: l.abw.maxEinheiten, maxGebaeude: l.abw.maxGebaeude,
            mittelSpielzeit: runde(l.abw.summeSpielzeit / l.abw.n, 10) } : null,
          ende: l.ende ? { zeit: l.ende.zeit, grund: l.ende.grund } : null,
        };
      });
    },
  };
}

// ---------- HTTP: /api/lauf… ----------
//   POST   /api/lauf                      { mission }            → { code, schreibschluessel }          (Testkonto bzw. Testserver)
//   PUT    /api/lauf/<code>/stand         { spielzeit, stand, kamera, tempo, absicht }   Kopf X-Lauf-Schluessel
//   POST   /api/lauf/<code>/ereignis      { ereignisse: [ { art, … } ] }                  Kopf X-Lauf-Schluessel
//   POST   /api/lauf/<code>/ende          { grund? }                                      Kopf X-Lauf-Schluessel   (auch DELETE /api/lauf/<code>)
//   GET    /api/lauf/<code>?seit=&stand=&geraet=&art=              → Schnappschuss (nur wenn neuer) + Ereignisse seit
//   POST   /api/lauf/<code>/diagnose      { geraet, art, dSpielzeit, dEinheiten, dGebaeude }
export function laufHandler(kontoAbl, verw, opts = {}) {
  const anlegeFenster = new Map();   // IP → Zeiten (höchstens 12 neue Läufe je Stunde)
  return async function lauf(req, res) {
    const teile = req.url.split("?");
    const url = teile[0];
    if (url !== "/api/lauf" && !url.startsWith("/api/lauf/")) return false;
    try {
      if (req.method !== "GET" && req.headers["x-skaldenfeld"] !== "1") return sende(res, 403, { fehler: "Nicht erlaubt" }), true;   // gegen fremde Seiten
      const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?";
      const schluessel = req.headers["x-lauf-schluessel"] || "";
      const melde = (r, ok) => sende(res, r.ok ? 200 : r.code, r.ok ? ok(r) : { fehler: r.grund });

      if (url === "/api/lauf") {
        if (req.method !== "POST") return sende(res, 405, { fehler: "Nur POST" }), true;
        const b = await koerper(req, 16 * 1024);
        const konto = sitzungPruefen(kontoAbl, cookieWert(req, "skaldenfeld_sitzung"));
        const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
        const darf = darfLaufAnlegen({ host, sicher: !!opts.sicher, konto, test: !!(konto && kontoAbl.konten()[konto]?.test) });
        if (!darf.ok) return sende(res, darf.code, { fehler: darf.grund }), true;
        const t = (opts.jetzt || Date.now)(), l = (anlegeFenster.get(ip) || []).filter((x) => t - x < 3600e3);
        if (l.length >= 12) return sende(res, 429, { fehler: "Zu viele neue Läufe – bitte später nochmal." }), true;
        const r = verw.anlegen({ mission: b.mission, konto });
        if (r.ok) { l.push(t); anlegeFenster.set(ip, l); }
        return melde(r, (x) => ({ code: x.code, schreibschluessel: x.schreibschluessel })), true;
      }

      const m = url.match(/^\/api\/lauf\/([A-Za-z0-9]{1,12})(?:\/(stand|ereignis|ende|diagnose))?$/);
      if (!m) return sende(res, 404, { fehler: "Unbekannt" }), true;
      const code = m[1].toUpperCase(), was = m[2];
      if (!was) {
        if (req.method === "DELETE") return melde(verw.beenden(code, schluessel), () => ({ ok: true })), true;
        if (req.method !== "GET") return sende(res, 405, { fehler: "Nicht erlaubt" }), true;
        if (!CODE_MUSTER.test(code)) return sende(res, 404, { fehler: "Lauf nicht gefunden" }), true;
        const q = new URLSearchParams(teile[1] || "");
        const r = verw.lesen(code, { seit: q.get("seit"), stand: q.get("stand"), geraet: q.get("geraet"), art: q.get("art") });
        return melde(r, (x) => { const { ok, ...rest } = x; return rest; }), true;
      }
      if (was === "stand") {
        if (req.method !== "PUT") return sende(res, 405, { fehler: "Nur PUT" }), true;
        const b = await koerper(req, MAX_STAND + 64 * 1024);
        return melde(verw.schreibeStand(code, schluessel, b), (x) => ({ nr: x.nr, zuschauer: x.zuschauer })), true;
      }
      if (req.method !== "POST") return sende(res, 405, { fehler: "Nur POST" }), true;
      const b = await koerper(req, 64 * 1024);
      if (was === "ereignis") return melde(verw.schreibeEreignisse(code, schluessel, b.ereignisse), (x) => ({ angenommen: x.angenommen, nr: x.nr })), true;
      if (was === "ende") return melde(verw.beenden(code, schluessel, b.grund || "Vom Leiter beendet"), () => ({ ok: true })), true;
      if (was === "diagnose") return melde(verw.diagnose(code, b), () => ({ ok: true })), true;
      return sende(res, 404, { fehler: "Unbekannt" }), true;
    } catch (e) {
      return sende(res, e.code === 413 ? 413 : 400, { fehler: e.code === 413 ? "Zu groß" : "Fehlerhafte Anfrage" }), true;
    }
  };
}
