// Konten und Spielstände auf dem Server – damit du auf jedem Gerät (Handy, Tablet, Desktop) genau dort
// weiterspielst, wo du aufgehört hast. Ohne Abhängigkeiten (nur Node-Bordmittel).
//
// Ablage (Ordner, NICHT im Web erreichbar, nicht in Git):
//   konten.json            { name: { salz, hash, erstellt } }      Passwort nur als scrypt-Hash
//   sitzungen.json         { sha256(token): { name, bis } }        angemeldete Geräte (60 Tage, verlängert sich)
//   spielstaende/<name>.json  { eintraege: { schluessel: { wert, zeit } }, aktiv: { geraet, seit } }   wert null = gelöscht
//
// Ein aktives Gerät: Wer das Spiel öffnet (oder zu ihm zurückkehrt), meldet sich als aktives Gerät. Nur das darf
// Spielstände schreiben – ein anderes, noch offenes Gerät bekommt 409 und hält an (sonst überschreibt ein im
// Hintergrund weiterlaufendes Spiel den Fortschritt vom anderen Gerät).
//
// Sicherheit (der Server ist über Tailscale Funnel öffentlich erreichbar):
//   - Konten anlegen: lokal per Skript (server/konto-anlegen.js) oder selbst als Alpha-Tester (POST /api/registrieren:
//     Name, Passwort, E-Mail, AGB-/Datenschutz-Häkchen; Honeypot, höchstens 5 je Adresse und Stunde, kleine Anfragen)
//   - Sitzungs-Cookie httpOnly + SameSite=Strict; ändernde Anfragen brauchen den Kopf „X-Skaldenfeld: 1“
//   - Fehlversuche begrenzt (je Adresse und insgesamt), Größenlimits für Anfragen und Spielstände

import { scryptSync, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";

export const NAME_MUSTER = /^[a-z0-9][a-z0-9_.-]{1,31}$/;
// Registrierung (Alpha-Tester): Spielername 3–20 Zeichen, Buchstaben (auch Umlaute), Ziffern, Leer-, Binde- und Unterstrich
export const SPIELERNAME_MUSTER = /^[A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF][A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF _-]*$/;
export const EMAIL_MUSTER = /^[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]{2,}$/;
const RESERVIERT = ["admin", "administrator", "skaldenfeld", "system", "support", "moderator", "mod", "gm", "root", "team", "hilfe", "help",
  "linecker", "server", "bot", "null", "undefined", "constructor", "prototype", "tostring", "valueof", "hasownproperty",
  "con", "prn", "aux", "nul", "com1", "com2", "com3", "com4", "com5", "com6", "com7", "com8", "com9", "lpt1", "lpt2", "lpt3", "lpt4", "lpt5", "lpt6", "lpt7", "lpt8", "lpt9"];
export const PASSWORT_MAX = 200;
export const SCHLUESSEL_MUSTER = /^skaldenfeld-(kampagne|mission-[a-z0-9_]{1,40}|heerfahrt-[a-z0-9_]{1,40})$/;
export const PASSWORT_MIN = 8;
export const GERAET_MUSTER = /^[A-Za-z0-9_-]{8,64}$/;
const SITZUNG_TAGE = 60;
const AGB_STAND = "2026-12";   // Fassung der AGB (web/agb.html), der bei der Registrierung zugestimmt wurde
const MAX_KOERPER = 4 * 1024 * 1024;       // eine Anfrage
const MAX_WERT = 3 * 1024 * 1024;          // ein Spielstand
const MAX_GESAMT = 40 * 1024 * 1024;       // alle Spielstände eines Kontos
const SCRYPT = { N: 16384, r: 8, p: 1 };

const sha256 = (s) => createHash("sha256").update(s).digest("hex");
export const nameNormal = (n) => String(n || "").normalize("NFC").trim().toLowerCase();

// ---------- Ablage ----------
export function kontoAblage(verzeichnis) {
  mkdirSync(join(verzeichnis, "spielstaende"), { recursive: true });
  const pfad = (n) => join(verzeichnis, n);
  const lies = (n, std) => { try { return JSON.parse(readFileSync(pfad(n), "utf8")); } catch { return std; } };
  const schreib = (n, obj) => { const tmp = pfad(n) + ".tmp"; writeFileSync(tmp, JSON.stringify(obj)); renameSync(tmp, pfad(n)); };   // atomar
  return {
    verzeichnis,
    konten: () => lies("konten.json", {}),
    kontenSchreiben: (k) => schreib("konten.json", k),
    sitzungen: () => lies("sitzungen.json", {}),
    sitzungenSchreiben: (s) => schreib("sitzungen.json", s),
    stand: (name) => lies(join("spielstaende", name + ".json"), { eintraege: {} }),
    standSchreiben: (name, st) => schreib(join("spielstaende", name + ".json"), st),
  };
}

// ---------- Konten ----------
export function kontoAnlegen(ablage, name, passwort) {
  name = nameNormal(name);
  // Bestehende Konten (auch Alpha-Konten mit Umlauten/Leerzeichen im Namen): nur das Passwort ändern, Namensmuster nicht erneut prüfen
  if (!Object.hasOwn(ablage.konten(), name) && !NAME_MUSTER.test(name)) return { ok: false, grund: "Name: 2–32 Zeichen, nur a–z, 0–9, _ . -" };
  if (String(passwort || "").length < PASSWORT_MIN) return { ok: false, grund: "Passwort: mindestens " + PASSWORT_MIN + " Zeichen" };
  const k = ablage.konten();
  const salz = randomBytes(16).toString("hex");
  const hash = scryptSync(String(passwort), salz, 64, SCRYPT).toString("hex");
  const neu = !Object.hasOwn(k, name);
  k[name] = { ...k[name], salz, hash, erstellt: k[name]?.erstellt || new Date().toISOString() };
  ablage.kontenSchreiben(k);
  if (!neu) {   // Passwort geändert: alle angemeldeten Geräte abmelden
    const s = ablage.sitzungen();
    for (const [t, v] of Object.entries(s)) if (v.name === name) delete s[t];
    ablage.sitzungenSchreiben(s);
  }
  return { ok: true, neu, name };
}
export function passwortPruefen(ablage, name, passwort) {
  const k = ablage.konten()[nameNormal(name)];
  // Auch bei unbekanntem Namen einen Hash rechnen – gleiche Antwortzeit, man erfährt nicht, ob es den Namen gibt
  const salz = k?.salz || "0".repeat(32), soll = Buffer.from(k?.hash || "0".repeat(128), "hex");
  const ist = scryptSync(String(passwort || ""), salz, 64, SCRYPT);
  return !!k && !k.gesperrt && soll.length === ist.length && timingSafeEqual(soll, ist);
}

// ---------- Selbst-Registrierung (Alpha-Tester) ----------
// Prüft die Eingaben und legt das Konto an. Liefert { ok, name, anzeige } oder { ok: false, code, grund, feld }.
// Fehlermeldungen sind für Spieler gedacht (freundlich, auf Deutsch). Angelegt wird erst, wenn alles stimmt.
export function registrieren(ablage, eingabe, jetzt = Date.now()) {
  const b = eingabe && typeof eingabe === "object" ? eingabe : {};
  const fehler = (code, feld, grund) => ({ ok: false, code, feld, grund });
  const anzeige = String(typeof b.name === "string" ? b.name : "").normalize("NFC").trim();
  const passwort = typeof b.passwort === "string" ? b.passwort : "";
  const email = String(typeof b.email === "string" ? b.email : "").trim().toLowerCase();
  const laenge = [...anzeige].length;
  if (laenge < 3 || laenge > 20) return fehler(400, "name", "Der Spielername braucht 3 bis 20 Zeichen.");
  if (!SPIELERNAME_MUSTER.test(anzeige) || /[ _-]{2}/.test(anzeige) || /[ _-]$/.test(anzeige))
    return fehler(400, "name", "Im Namen sind Buchstaben, Ziffern, Leerzeichen, Bindestrich und Unterstrich erlaubt (nicht am Anfang oder Ende, nicht doppelt).");
  const name = nameNormal(anzeige);
  if (RESERVIERT.includes(name.replace(/[ _-]/g, ""))) return fehler(400, "name", "Diesen Namen kannst du leider nicht nehmen.");
  if (passwort.length < PASSWORT_MIN) return fehler(400, "passwort", "Das Passwort braucht mindestens " + PASSWORT_MIN + " Zeichen.");
  if (passwort.length > PASSWORT_MAX) return fehler(400, "passwort", "Das Passwort ist zu lang (höchstens " + PASSWORT_MAX + " Zeichen).");
  if (email.length > 254 || !EMAIL_MUSTER.test(email)) return fehler(400, "email", "Bitte gib eine gültige E-Mail-Adresse ein.");
  if (b.agb !== true || b.datenschutz !== true) return fehler(400, "agb", "Bitte bestätige, dass du die AGB akzeptierst und die Datenschutzerklärung gelesen hast.");
  const k = ablage.konten();
  if (Object.hasOwn(k, name)) return fehler(409, "name", "Der Name ist schon vergeben.");
  if (Object.values(k).some((x) => x && x.email === email)) return fehler(409, "email", "Mit dieser E-Mail gibt es schon ein Konto – melde dich an.");
  const salz = randomBytes(16).toString("hex");
  const hash = scryptSync(passwort, salz, 64, SCRYPT).toString("hex");
  const iso = new Date(jetzt).toISOString();
  k[name] = { salz, hash, erstellt: iso, anzeige, email, neuigkeiten: b.neuigkeiten === true, alpha: true, registriert: iso, datenschutz: iso, agb: iso, agbStand: AGB_STAND, herkunft: "registrierung" };
  ablage.kontenSchreiben(k);
  return { ok: true, name, anzeige };
}
// Missbrauchsschutz: höchstens 5 Registrierungen je Adresse und Stunde, 100 insgesamt; Fehleingaben je Adresse 40 je Stunde
export function registrierBremse(jetzt = () => Date.now()) {
  const stunde = 3600e3, je = new Map(), fehl = new Map(); let alle = [];
  const frisch = (l) => (l || []).filter((t) => jetzt() - t < stunde);
  return {
    gesperrt(ip) { alle = frisch(alle); const l = frisch(je.get(ip)), f = frisch(fehl.get(ip)); je.set(ip, l); fehl.set(ip, f); return l.length >= 5 || f.length >= 40 || alle.length >= 100; },
    erfolg(ip) { const l = frisch(je.get(ip)); l.push(jetzt()); je.set(ip, l); alle.push(jetzt()); },
    fehler(ip) { const f = frisch(fehl.get(ip)); f.push(jetzt()); fehl.set(ip, f); },
  };
}

// ---------- Sitzungen ----------
export function sitzungStarten(ablage, name, jetzt = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  const s = ablage.sitzungen();
  for (const [t, v] of Object.entries(s)) if (v.bis < jetzt) delete s[t];   // abgelaufene aufräumen
  s[sha256(token)] = { name: nameNormal(name), bis: jetzt + SITZUNG_TAGE * 864e5 };
  ablage.sitzungenSchreiben(s);
  return token;
}
export function sitzungPruefen(ablage, token, jetzt = Date.now()) {
  if (!token) return null;
  const s = ablage.sitzungen(), h = sha256(token), e = s[h];
  const konto = e && ablage.konten()[e.name];
  if (!e || e.bis < jetzt || !konto || konto.gesperrt) return null;
  if (e.bis - jetzt < (SITZUNG_TAGE - 1) * 864e5) { e.bis = jetzt + SITZUNG_TAGE * 864e5; ablage.sitzungenSchreiben(s); }   // höchstens 1× am Tag schreiben
  return e.name;
}
export function sitzungBeenden(ablage, token) {
  const s = ablage.sitzungen(), h = sha256(token || "");
  if (s[h]) { delete s[h]; ablage.sitzungenSchreiben(s); }
}

// ---------- Verwaltung (Admin) ----------
export function alleAbmelden(ablage, name) {
  name = nameNormal(name);
  const s = ablage.sitzungen(); let n = 0;
  for (const [t, v] of Object.entries(s)) if (v.name === name) { delete s[t]; n++; }
  ablage.sitzungenSchreiben(s);
  return n;
}
export function kontoSperren(ablage, name, gesperrt) {
  name = nameNormal(name);
  const k = ablage.konten();
  if (!k[name]) return { ok: false, code: 404, grund: "Spieler nicht gefunden" };
  if (gesperrt) k[name].gesperrt = true; else delete k[name].gesperrt;
  ablage.kontenSchreiben(k);
  if (gesperrt) alleAbmelden(ablage, name);
  return { ok: true };
}
// Testkonto (Sebastian, 18.12.2026): zählt nicht in der Statistik des Admin-Bereichs, darf später Test-Werkzeuge
// im Spiel nutzen (z. B. „🤖 Bot macht weiter“)
export function testKontoSetzen(ablage, name, test) {
  name = nameNormal(name);
  const k = ablage.konten();
  if (!k[name]) return { ok: false, code: 404, grund: "Spieler nicht gefunden" };
  if (test) k[name].test = true; else delete k[name].test;
  ablage.kontenSchreiben(k);
  return { ok: true, test: !!test };
}
// Alpha-Tester von Hand setzen/aufheben (Sebastian, 18.12.2026: „wie Test, nur halt Alpha-Tester“) – auch für ältere,
// lokal angelegte Konten. „alphaSeit“ merkt, wann; das Registrierdatum selbst registrierter Konten bleibt unberührt.
export function alphaSetzen(ablage, name, alpha, jetzt = Date.now()) {
  name = nameNormal(name);
  const k = ablage.konten();
  if (!k[name]) return { ok: false, code: 404, grund: "Spieler nicht gefunden" };
  if (alpha) { k[name].alpha = true; if (!k[name].alphaSeit) k[name].alphaSeit = new Date(jetzt).toISOString(); }
  else { delete k[name].alpha; delete k[name].alphaSeit; }
  ablage.kontenSchreiben(k);
  return { ok: true, alpha: !!alpha };
}
// Abo geschenkt bis einschließlich „bis“ (JJJJ-MM-TT); bis = null beendet das Geschenk
export function geschenkSetzen(ablage, name, bis, grund = "", von = "") {
  name = nameNormal(name);
  const k = ablage.konten();
  if (!k[name]) return { ok: false, code: 404, grund: "Spieler nicht gefunden" };
  if (bis === null) { delete k[name].geschenkt; ablage.kontenSchreiben(k); return { ok: true, geschenkt: null }; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(bis)) || isNaN(Date.parse(bis + "T00:00:00Z"))) return { ok: false, code: 400, grund: "Datum ungültig" };
  k[name].geschenkt = { bis, grund: String(grund || "").slice(0, 80), von: String(von || "").slice(0, 32), seit: new Date().toISOString() };
  ablage.kontenSchreiben(k);
  return { ok: true, geschenkt: k[name].geschenkt };
}

// ---------- Spielstände ----------
// Zuletzt geändert gewinnt (zeit = Uhrzeit der Änderung auf dem Gerät). Ein älterer Stand überschreibt nie einen neueren.
export function aktivSetzen(ablage, name, geraet, jetzt = Date.now()) {
  if (!GERAET_MUSTER.test(String(geraet || ""))) return { ok: false, code: 400, grund: "Gerät fehlt" };
  const st = ablage.stand(name);
  st.aktiv = { geraet, seit: jetzt };
  ablage.standSchreiben(name, st);
  return { ok: true };
}
export function standSetzen(ablage, name, schluessel, wert, zeit, geraet) {
  if (!SCHLUESSEL_MUSTER.test(schluessel)) return { ok: false, code: 400, grund: "Unbekannter Schlüssel" };
  if (!GERAET_MUSTER.test(String(geraet || ""))) return { ok: false, code: 400, grund: "Gerät fehlt" };
  if (wert !== null && typeof wert !== "string") return { ok: false, code: 400, grund: "Wert muss Text sein" };
  if (wert && wert.length > MAX_WERT) return { ok: false, code: 413, grund: "Spielstand zu groß" };
  zeit = Number(zeit);
  if (!Number.isFinite(zeit) || zeit <= 0) return { ok: false, code: 400, grund: "Zeit fehlt" };
  const st = ablage.stand(name), alt = st.eintraege[schluessel];
  if (st.aktiv && st.aktiv.geraet !== geraet) return { ok: false, code: 409, grund: "Auf einem anderen Gerät wird gerade gespielt" };
  if (alt && alt.zeit > zeit) return { ok: true, uebernommen: false, eintrag: alt };   // Server hat Neueres
  st.eintraege[schluessel] = { wert, zeit };
  const gesamt = Object.values(st.eintraege).reduce((n, e) => n + (e.wert ? e.wert.length : 0), 0);
  if (gesamt > MAX_GESAMT) return { ok: false, code: 413, grund: "Speicher voll" };
  ablage.standSchreiben(name, st);
  return { ok: true, uebernommen: true, eintrag: st.eintraege[schluessel] };
}

// ---------- HTTP ----------
export function cookieWert(req, n) {
  for (const teil of String(req.headers.cookie || "").split(";")) {
    const i = teil.indexOf("="); if (i < 0) continue;
    if (teil.slice(0, i).trim() === n) return decodeURIComponent(teil.slice(i + 1).trim());
  }
  return null;
}
export function sende(res, code, obj, kopf = {}) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...kopf });
  res.end(JSON.stringify(obj));
}
export function koerper(req, max = MAX_KOERPER) {
  return new Promise((ok, fehler) => {
    // Zu groß: Rest verwerfen und erst danach 413 melden (sonst bricht die Verbindung ab und der Browser sieht nur einen
    // Netzwerkfehler); bei mehr als dem Zehnfachen die Verbindung trennen
    let n = 0; const teile = [];
    req.on("data", (c) => {
      n += c.length;
      if (n > max * 10) { fehler(Object.assign(new Error("zu groß"), { code: 413 })); req.destroy(); }
      else if (n > max) teile.length = 0;
      else teile.push(c);
    });
    req.on("end", () => {
      if (n > max) return fehler(Object.assign(new Error("zu groß"), { code: 413 }));
      try { ok(n ? JSON.parse(Buffer.concat(teile).toString("utf8")) : {}); } catch { fehler(Object.assign(new Error("kein JSON"), { code: 400 })); }
    });
    req.on("error", fehler);
  });
}
const COOKIE = "skaldenfeld_sitzung";
// Anmelde-Cookie: immer HttpOnly + SameSite=Strict; „Secure“ (nur über HTTPS) auf dem Server – am PC (http://localhost) ohne
export function sitzungsCookie(token, { sicher = false, loeschen = false } = {}) {
  return COOKIE + "=" + (loeschen ? "" : token) + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + (loeschen ? 0 : SITZUNG_TAGE * 86400) + (sicher ? "; Secure" : "");
}

// Fehlversuche: je Adresse 6 in 15 min, insgesamt 40 in 15 min → kurz gesperrt
export function bremse(jetzt = () => Date.now()) {
  const fenster = 15 * 60e3, je = new Map(); let alle = [];
  const frisch = (l) => l.filter((t) => jetzt() - t < fenster);
  return {
    gesperrt(ip) { alle = frisch(alle); const l = frisch(je.get(ip) || []); je.set(ip, l); return l.length >= 6 || alle.length >= 40; },
    fehlversuch(ip) { const l = je.get(ip) || []; l.push(jetzt()); je.set(ip, l); alle.push(jetzt()); },
    erfolg(ip) { je.delete(ip); },
  };
}

// Bearbeitet /api/…; liefert false, wenn die Anfrage keine API-Anfrage ist
export function apiHandler(ablage, opts = {}) {
  const br = opts.bremse || bremse();
  const rb = opts.registrierBremse || registrierBremse();
  return async function api(req, res) {
    const url = req.url.split("?")[0];
    if (!url.startsWith("/api/")) return false;
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress || "?";
    try {
      const aendernd = req.method !== "GET";
      if (aendernd && req.headers["x-skaldenfeld"] !== "1") return sende(res, 403, { fehler: "Nicht erlaubt" }), true;   // gegen fremde Seiten
      const token = cookieWert(req, COOKIE);
      if (url === "/api/anmelden" && req.method === "POST") {
        if (br.gesperrt(ip)) return sende(res, 429, { fehler: "Zu viele Fehlversuche – bitte 15 Minuten warten." }), true;
        const b = await koerper(req);
        if (!passwortPruefen(ablage, b.name, b.passwort)) { br.fehlversuch(ip); return sende(res, 401, { fehler: "Name oder Passwort falsch." }), true; }
        br.erfolg(ip);
        const name = nameNormal(b.name);
        return sende(res, 200, { name, anzeige: ablage.konten()[name]?.anzeige || name }, { "Set-Cookie": sitzungsCookie(sitzungStarten(ablage, name), { sicher: opts.sicher }) }), true;
      }
      if (url === "/api/registrieren" && req.method === "POST") {
        if (rb.gesperrt(ip)) return sende(res, 429, { fehler: "Von hier wurden gerade sehr viele Konten angelegt – bitte versuch es in einer Stunde noch einmal." }), true;
        const b = await koerper(req, 8 * 1024);
        if (typeof b.website === "string" && b.website !== "" || (b.website != null && typeof b.website !== "string")) {   // Honeypot: Bots füllen das versteckte Feld
          rb.erfolg(ip);
          return sende(res, 200, { name: nameNormal(b.name), alpha: true }), true;   // sieht erfolgreich aus, legt aber nichts an
        }
        const r = registrieren(ablage, b);
        if (!r.ok) { rb.fehler(ip); return sende(res, r.code, { fehler: r.grund, feld: r.feld }), true; }
        rb.erfolg(ip);
        // Besucher-Statistik (server/statistik.js): nur Quelle/Kampagne aus dem Tab mitzählen, nichts davon ins Konto
        try { opts.beiRegistriert?.({ ip, ua: String(req.headers["user-agent"] || ""), quelle: typeof b.quelle === "string" ? b.quelle.slice(0, 60) : "", kampagne: typeof b.kampagne === "string" ? b.kampagne.slice(0, 60) : "" }); } catch { /* Statistik darf die Registrierung nie stören */ }
        return sende(res, 200, { name: r.name, anzeige: r.anzeige, alpha: true }, { "Set-Cookie": sitzungsCookie(sitzungStarten(ablage, r.name), { sicher: opts.sicher }) }), true;
      }
      if (url === "/api/abmelden" && req.method === "POST") {
        sitzungBeenden(ablage, token);
        return sende(res, 200, { ok: true }, { "Set-Cookie": sitzungsCookie("", { sicher: opts.sicher, loeschen: true }) }), true;
      }
      const name = sitzungPruefen(ablage, token);
      if (url === "/api/ich" && req.method === "GET") {
        const ko = name ? ablage.konten()[name] : null;
        return sende(res, name ? 200 : 401, name ? { name, anzeige: ko?.anzeige || name, test: !!ko?.test, alpha: !!ko?.alpha } : { fehler: "Nicht angemeldet" }), true;
      }
      if (!name) return sende(res, 401, { fehler: "Nicht angemeldet" }), true;
      if (url === "/api/stand" && req.method === "GET") return sende(res, 200, ablage.stand(name)), true;
      if (url === "/api/aktiv" && req.method === "POST") {
        const b = await koerper(req);
        const r = aktivSetzen(ablage, name, b.geraet);
        if (r.ok) try { opts.beiAktiv?.(name, b.art); } catch { /* Statistik darf das Spiel nie stören */ }
        return sende(res, r.ok ? 200 : r.code, r.ok ? { ok: true } : { fehler: r.grund }), true;
      }
      const m = url.match(/^\/api\/stand\/([^/]+)$/);
      if (m && req.method === "PUT") {
        const b = await koerper(req);
        const r = standSetzen(ablage, name, decodeURIComponent(m[1]), b.wert ?? null, b.zeit, b.geraet);
        if (r.ok) try { opts.beiSpeichern?.(name); } catch { /* Statistik darf das Spiel nie stören */ }
        return sende(res, r.ok ? 200 : r.code, r.ok ? { uebernommen: r.uebernommen, zeit: r.eintrag.zeit } : { fehler: r.grund }), true;
      }
      return sende(res, 404, { fehler: "Unbekannt" }), true;
    } catch (e) {
      return sende(res, e.code === 413 ? 413 : 400, { fehler: e.code === 413 ? "Zu groß" : "Fehlerhafte Anfrage" }), true;
    }
  };
}
