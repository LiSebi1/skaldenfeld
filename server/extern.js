// Melden von außen (z. B. Muse/Discord): Formular /melden?k=SCHLUESSEL und API POST /api/extern/meldung (Bearer-Schlüssel).
// Beide Wege benutzen denselben geheimen Schlüssel und legen die Meldung in der Liste „Features/Bugs“ des Admin-Bereichs an.
// Schnittstelle: server/ADMIN-API.md (Abschnitt C), Anleitung für Muse: server/MELDEN-FUER-MUSE.md (wird nicht ausgeliefert).
//
// Ablage (im Datenordner, nicht im Web): extern.json { schluessel, an, erstellt } – der Schlüssel steht im Klartext, damit der
// Admin den fertigen Link wieder anzeigen kann; er wird nie geloggt und nie in Antworten an Fremde ausgegeben.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sende, koerper } from "./konto.js";

export const EXTERN_MAX_TEXT = 4000, EXTERN_MAX_TITEL = 120, EXTERN_MAX_KOERPER = 16 * 1024;
const EXTERN_PRO_STUNDE = 60, FALSCH_PRO_STUNDE = 30, MAX_MELDUNGEN = 3000, DOPPELT_MS = 24 * 3600e3;
const sha256 = (s) => createHash("sha256").update(s).digest();

// ---------- Schlüssel ----------
export function externStatus(A) {
  const e = A.extern();
  return { an: !!(e.schluessel && e.an), schluessel: e.schluessel || null, erstellt: e.erstellt || null };
}
// Neu erzeugen (der alte ist sofort ungültig) – mindestens 32 zufällige Zeichen (hier 43)
export function externErzeugen(A, jetzt = Date.now()) {
  const e = { schluessel: randomBytes(32).toString("base64url"), an: true, erstellt: new Date(jetzt).toISOString() };
  A.externSchreiben(e);
  return externStatus(A);
}
export function externAusschalten(A) {
  const e = A.extern();
  if (e.schluessel) { e.an = false; A.externSchreiben(e); }
  return externStatus(A);
}
// „ok“ = Schlüssel stimmt und ist eingeschaltet; „abgeschaltet“ = Schlüssel stimmt, ist aber ausgeschaltet (→ 403);
// sonst „falsch“ (→ 401). Vergleich zeitkonstant über SHA-256 (gleich lange Prüfsummen).
export function externPruefen(A, versuch) {
  const e = A.extern();
  if (!e.schluessel || typeof versuch !== "string" || !versuch) return "falsch";
  if (!timingSafeEqual(sha256(versuch), sha256(e.schluessel))) return "falsch";
  return e.an ? "ok" : "abgeschaltet";
}

// ---------- Meldung aufnehmen ----------
const einzeilig = (s, max) => String(s ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
const normal = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
export function externAufnehmen(A, b, weg = "api", jetzt = Date.now()) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return { ok: false, code: 400, grund: "Anfrage fehlerhaft" };
  const a = String(b.art || "").toLowerCase();
  const art = a === "bug" || a === "fehler" ? "fehler" : a === "idee" || a === "feature" ? "idee" : null;
  if (!art) return { ok: false, code: 400, grund: "Art fehlt oder ist unbekannt (bug oder idee)" };
  const text = String(b.text ?? "").replace(/\r\n/g, "\n").trim();
  if (!text) return { ok: false, code: 400, grund: "Beschreibung fehlt" };
  if (text.length > EXTERN_MAX_TEXT) return { ok: false, code: 400, grund: "Beschreibung zu lang (höchstens " + EXTERN_MAX_TEXT + " Zeichen)" };
  const titel = einzeilig(b.titel, 100000);
  if (titel.length > EXTERN_MAX_TITEL) return { ok: false, code: 400, grund: "Titel zu lang (höchstens " + EXTERN_MAX_TITEL + " Zeichen)" };
  let link = einzeilig(b.link, 100000);
  if (link) {
    let u = null; try { u = new URL(link); } catch { /* ungültig */ }
    if (!u || u.protocol !== "https:" || !u.hostname || link.length > 500) return { ok: false, code: 400, grund: "Link muss mit https:// beginnen (höchstens 500 Zeichen)" };
    link = u.href;
  }
  const extern = { weg, quelle: einzeilig(b.quelle, 40) || "Discord", melder: einzeilig(b.melder, 60) || null, link: link || null };
  const liste = A.meldungen(), grenze = jetzt - DOPPELT_MS, nt = normal(text);
  const gleich = liste.find((x) => x.extern && Date.parse(x.zeit) >= grenze && ((link && x.extern.link === extern.link) || normal(x.text) === nt));
  if (gleich) return { ok: true, id: gleich.id, doppelt: true };
  const zeit = new Date(jetzt).toISOString();
  const neu = { id: randomBytes(6).toString("hex"), zeit, zuletzt: zeit, anzahl: 1, status: "neu", art, titel: titel || null, text, stapel: null,
    name: null, version: einzeilig(b.version, 20) || null, seite: null, mission: null, geraet: einzeilig(b.geraet, 200) || null, anhang: null, extern };
  liste.push(neu);
  if (liste.length > MAX_MELDUNGEN) for (const alt of liste.splice(0, liste.length - MAX_MELDUNGEN)) A.anhangLoeschen(alt.id);
  A.meldungenSchreiben(liste);
  return { ok: true, id: neu.id };
}

// Begrenzung: höchstens 60 Meldungen je Stunde und Schlüssel; Fehlversuche mit falschem Schlüssel je Adresse 30 pro Stunde
export function externBremse(jetzt = () => Date.now()) {
  let treffer = []; const falsch = new Map();
  const frisch = (l) => l.filter((t) => jetzt() - t < 3600e3);
  return {
    erlaubt() { treffer = frisch(treffer); if (treffer.length >= EXTERN_PRO_STUNDE) return false; treffer.push(jetzt()); return true; },
    gesperrt(ip) { const l = frisch(falsch.get(ip) || []); falsch.set(ip, l); return l.length >= FALSCH_PRO_STUNDE; },
    fehlversuch(ip) { const l = frisch(falsch.get(ip) || []); l.push(jetzt()); falsch.set(ip, l); },
  };
}
const ipVon = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?";

// ---------- Formular ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SEITEN_KOPF = {
  "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow",
  "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const CSS = `
:root{--grund:#141110;--flaeche:#1d1815;--flaeche2:#262019;--linie:#3d3226;--text:#f0e7d6;--dim:#a99a82;--gold:#e6bc52;--gut:#6fbf73;--schlecht:#f08a76}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font:16px/1.5 'Nunito',system-ui,sans-serif;color:var(--text);background:var(--grund);padding:20px 16px 40px}
main{max-width:560px;margin:0 auto}
h1{font-family:'Grenze Gotisch',Georgia,serif;color:var(--gold);font-size:34px;line-height:1.05;margin:6px 0 4px;font-weight:800}
.unter{color:var(--dim);margin:0 0 18px;font-size:14px}
form,.karte{background:var(--flaeche);border:1px solid var(--linie);border-radius:14px;padding:18px 16px}
label{display:block;font-size:13px;font-weight:700;color:var(--dim);margin:0 0 14px}
label small{font-weight:400}
input,select,textarea{display:block;width:100%;font:inherit;font-size:16px;color:var(--text);background:var(--grund);border:1px solid var(--linie);border-radius:8px;padding:10px 11px;margin-top:4px}
textarea{min-height:140px;resize:vertical}
input:focus,select:focus,textarea:focus{outline:2px solid var(--gold);outline-offset:0}
.reihe{display:grid;grid-template-columns:minmax(0,1fr);gap:0 12px}
@media(min-width:560px){.reihe{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
button{font:inherit;font-size:17px;font-weight:800;color:#1a1408;background:var(--gold);border:0;border-radius:10px;padding:13px 16px;width:100%;cursor:pointer;margin-top:4px}
button:active{filter:brightness(.92)}
.ok{background:#1c2a1d;border:1px solid #365c39;color:#bfe6c1;border-radius:10px;padding:12px 14px;margin:0 0 14px;font-weight:700}
.fehler{background:#2d1a16;border:1px solid #6b3328;color:var(--schlecht);border-radius:10px;padding:12px 14px;margin:0 0 14px;font-weight:700}
.karte p{margin:8px 0}
`;
const seite = (titel, inhalt) => `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer"><title>${esc(titel)}</title>
<link rel="stylesheet" href="/web/schrift/schrift.css"><style>${CSS}</style></head><body><main>${inhalt}</main></body></html>`;
const UNGUELTIG = seite("Skaldenfeld – Link ungültig",
  `<h1>Skaldenfeld</h1><p class="unter">Melden von Fehlern und Ideen</p><div class="karte"><p><b>Dieser Link ist nicht (mehr) gültig.</b></p><p>Bitte frag nach einem aktuellen Link.</p></div>`);

export function formularSeite(schluessel, { werte = {}, fehler = "", danke = null } = {}) {
  const w = (n, std = "") => esc(werte[n] ?? std), art = werte.art === "idee" ? "idee" : "bug";
  return seite("Skaldenfeld – Fehler oder Idee melden", `
<h1>Skaldenfeld</h1><p class="unter">Fehler oder Idee melden – landet direkt bei Sebastian im Admin.</p>
${danke ? `<div class="ok" role="status">Danke, angelegt (#${esc(danke.id)})${danke.doppelt ? " – diese Meldung gab es schon, es wurde nichts doppelt angelegt." : ""}</div>` : ""}
${fehler ? `<div class="fehler" role="alert">${esc(fehler)}</div>` : ""}
<form method="post" action="/melden" autocomplete="off">
<input type="hidden" name="k" value="${esc(schluessel)}">
<label>Art<select name="art"><option value="bug"${art === "bug" ? " selected" : ""}>Fehler / Bug</option><option value="idee"${art === "idee" ? " selected" : ""}>Idee / Feature</option></select></label>
<label>Titel <small>(kurz, optional)</small><input type="text" name="titel" maxlength="${EXTERN_MAX_TITEL}" value="${w("titel")}"></label>
<label>Beschreibung<textarea name="text" required maxlength="${EXTERN_MAX_TEXT}">${w("text")}</textarea></label>
<div class="reihe">
<label>Gemeldet von <small>(Name / Discord-Name)</small><input type="text" name="melder" maxlength="60" value="${w("melder")}"></label>
<label>Quelle<input type="text" name="quelle" maxlength="40" value="${w("quelle", "Discord")}"></label>
</div>
<label>Link zur Discord-Nachricht <small>(optional, https://…)</small><input type="url" name="link" inputmode="url" maxlength="500" placeholder="https://discord.com/channels/…" value="${w("link")}"></label>
<div class="reihe">
<label>Gerät / Browser <small>(optional)</small><input type="text" name="geraet" maxlength="200" value="${w("geraet")}"></label>
<label>Spielversion <small>(optional)</small><input type="text" name="version" maxlength="20" value="${w("version")}"></label>
</div>
<button type="submit">Melden</button>
</form>`);
}

function rohKoerper(req, max) {
  return new Promise((ok, fehler) => {
    let n = 0; const teile = [];
    req.on("data", (c) => { n += c.length; if (n > max * 10) { fehler(Object.assign(new Error("zu groß"), { code: 413 })); req.destroy(); } else if (n <= max) teile.push(c); });
    req.on("end", () => (n > max ? fehler(Object.assign(new Error("zu groß"), { code: 413 })) : ok(Buffer.concat(teile).toString("utf8"))));
    req.on("error", fehler);
  });
}

// ---------- HTTP ----------
export function externHandler(A, opts = {}) {
  const br = opts.bremse || externBremse();
  const html = (res, code, text) => { res.writeHead(code, SEITEN_KOPF); res.end(text); };
  return async function extern(req, res) {
    const [pfad, abfrage = ""] = req.url.split("?");
    // --- Formular ---
    if (pfad === "/melden" || pfad === "/melden/") {
      const ip = ipVon(req);
      if (req.method === "GET") {
        const k = new URLSearchParams(abfrage).get("k") || "";
        if (br.gesperrt(ip)) return html(res, 429, UNGUELTIG), true;
        if (externPruefen(A, k) !== "ok") { br.fehlversuch(ip); return html(res, 403, UNGUELTIG), true; }
        return html(res, 200, formularSeite(k)), true;
      }
      if (req.method !== "POST") return html(res, 405, UNGUELTIG), true;
      let f;
      try { f = Object.fromEntries(new URLSearchParams(await rohKoerper(req, EXTERN_MAX_KOERPER * 2))); }
      catch (e) { return html(res, e.code === 413 ? 413 : 400, seite("Zu groß", `<h1>Skaldenfeld</h1><div class="karte"><p><b>Das war zu viel Text.</b> Bitte kürzer fassen.</p></div>`)), true; }
      const k = String(f.k || "");
      if (br.gesperrt(ip)) return html(res, 429, UNGUELTIG), true;
      if (externPruefen(A, k) !== "ok") { br.fehlversuch(ip); return html(res, 403, UNGUELTIG), true; }
      if (!br.erlaubt()) return html(res, 429, formularSeite(k, { werte: f, fehler: "Gerade sind zu viele Meldungen eingegangen – bitte in einer Weile nochmal." })), true;
      const r = externAufnehmen(A, f, "formular");
      if (!r.ok) return html(res, r.code, formularSeite(k, { werte: f, fehler: r.grund })), true;
      return html(res, 200, formularSeite(k, { danke: r })), true;   // leeres Formular für die nächste Meldung
    }
    // --- API ---
    if (pfad === "/api/extern/meldung") {
      if (req.method !== "POST") return sende(res, 405, { fehler: "Nur POST" }), true;
      const ip = ipVon(req);
      if (br.gesperrt(ip)) return sende(res, 429, { fehler: "Zu viele Fehlversuche – bitte später nochmal." }), true;
      const kopf = String(req.headers.authorization || ""), m = /^Bearer\s+(\S+)\s*$/i.exec(kopf);
      const stand = externPruefen(A, m ? m[1] : "");
      if (stand === "falsch") { br.fehlversuch(ip); return sende(res, 401, { fehler: "Schlüssel fehlt oder ist falsch" }), true; }
      if (stand === "abgeschaltet") return sende(res, 403, { fehler: "Melden von außen ist ausgeschaltet" }), true;
      try {
        const b = await koerper(req, EXTERN_MAX_KOERPER);
        if (!br.erlaubt()) return sende(res, 429, { fehler: "Zu viele Meldungen (höchstens 60 je Stunde)" }), true;
        const r = externAufnehmen(A, b, "api");
        return sende(res, r.ok ? 200 : r.code, r.ok ? (r.doppelt ? { ok: true, id: r.id, doppelt: true } : { ok: true, id: r.id }) : { fehler: r.grund }), true;
      } catch (e) {
        return sende(res, e.code === 413 ? 413 : 400, { fehler: e.code === 413 ? "Zu groß (höchstens 16 KB)" : "Fehlerhafte Anfrage (JSON erwartet)" }), true;
      }
    }
    return false;
  };
}
