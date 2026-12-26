// Konto & Abgleich der Spielstände mit dem Server – auf jedem Gerät derselbe Stand.
// Gespeichert wird wie bisher im Browser (localStorage, funktioniert auch ohne Netz); ist man angemeldet,
// geht jede Änderung zusätzlich an den Server (/api/stand). Beim Öffnen und beim Zurückkehren zur Seite holt
// das Gerät, was ein anderes Gerät inzwischen neuer gespeichert hat. Es gewinnt die zuletzt gemachte Änderung.
//
// Abgeglichen werden nur Spielstände (Kampagne, Missionen, freies Spiel) – nicht Geräte-Einstellungen
// wie die App-Einladung. Je Schlüssel merkt sich das Gerät die Zeit der letzten Änderung (skaldenfeld-sync).
//
// Ein aktives Gerät: Beim Öffnen und beim Zurückkehren meldet sich das Gerät als aktiv. Spielt man danach auf
// einem anderen Gerät, lehnt der Server Speichern von hier ab (409) – das Spiel hier hält an und bietet
// „Hier weiterspielen“ an (holt den neuesten Stand).

import { geraeteArt } from "./melder.js";
import { raetselLoesen } from "../logik/raetsel.js";
import { t, SPRACHE, spracheSetzen } from "../sprache.js";
const ABGLEICH = /^skaldenfeld-(kampagne|mission-[a-z0-9_]+|heerfahrt-[a-z0-9_]+)$/;
const META = "skaldenfeld-sync";
// Sicherung eines Spielstands, bevor ein anderer ihn ersetzt (nur auf diesem Gerät, wird nicht abgeglichen).
// Anlass 16.12.2026: Ein Gerät fing M6 versehentlich neu an, der Abgleich ersetzte den Fortschritt überall.
const VORHER = "skaldenfeld-vorher:";
export const vorherigerStand = (k) => lsLies(VORHER + k);
export const vorherigenVerwerfen = (k) => lsSetze(VORHER + k, null);
export const vorherigenSichern = (k, wert) => { if (wert != null) lsSetze(VORHER + k, wert); };
const GERAET = "skaldenfeld-geraet";
// X-Sprache: der Server antwortet mit Fehlertexten in dieser Sprache (ohne Kopf: Deutsch)
const KOPF = { "Content-Type": "application/json", "X-Skaldenfeld": "1", "X-Sprache": SPRACHE };

let name = null;                 // angemeldeter Kontoname (null = nur dieses Gerät)
let anzeigeName = null;          // Name mit Groß-/Kleinschreibung, wie er angezeigt wird
let passiv = false;              // ein anderes Gerät ist gerade aktiv → hier nichts hochladen
const ueberholt = [];            // Rückrufe, wenn ein anderes Gerät übernommen hat
let zuschauer = false;           // Zuschauer-Modus (?zuschauen=CODE): nichts speichern, nichts hochladen, kein „aktives Gerät“ (kein 409 für das spielende Gerät)
let verwerfen = false;           // Seite lädt gleich mit dem Server-Stand neu → der alte Stand hier wird nicht mehr gespeichert
const offen = new Map();         // Schlüssel → Zeitgeber fürs verzögerte Hochladen

const lsLies = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const lsSetze = (k, v) => { if (zuschauer) return; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) { /* privater Modus o. ä. */ } };
function meta() { try { return JSON.parse(lsLies(META) || "{}") || {}; } catch (_) { return {}; } }
function metaSetze(k, zeit) { const m = meta(); m[k] = zeit; lsSetze(META, JSON.stringify(m)); }

export const angemeldet = () => name;
export const angemeldetAnzeige = () => (name ? anzeigeName || name : null);
// Zuschauer-Modus: ab jetzt schreibt dieses Gerät keinen Spielstand (weder lokal noch zum Server) und meldet sich nie als aktives Gerät
export function zuschauerAn() { zuschauer = true; name = null; for (const [k, t] of offen) { clearTimeout(t); offen.delete(k); } }
export const istZuschauer = () => zuschauer;
export const istPassiv = () => passiv;
// Neu laden, um den (eben geholten) Server-Stand zu spielen – ohne dass „pagehide“ den alten Stand noch speichert
export function neuLaden() { verwerfen = true; for (const [k, t] of offen) { clearTimeout(t); offen.delete(k); } location.reload(); }
export const beiUeberholt = (fn) => ueberholt.push(fn);
function geraetId() {
  let g = lsLies(GERAET);
  if (!g || !/^[A-Za-z0-9_-]{8,64}$/.test(g)) { g = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join(""); lsSetze(GERAET, g); }
  return g;
}
// Ein anderes Gerät ist aktiv: nichts mehr hochladen, und die Änderungen von hier gelten als nicht bestätigt
// (Zeit zurücksetzen) – sonst hielte dieses Gerät beim nächsten Abgleich seinen alten Stand für neuer.
function wirdPassiv(k) {
  const m = meta();
  for (const [ok, t] of offen) { clearTimeout(t); offen.delete(ok); m[ok] = 0; }
  if (k) m[k] = 0;
  lsSetze(META, JSON.stringify(m));
  if (passiv) return;
  passiv = true;
  for (const fn of ueberholt) { try { fn(); } catch (_) { /* egal */ } }
}
// Dieses Gerät wird das aktive (beim Öffnen, beim Zurückkehren, bei „Hier weiterspielen“)
export async function beanspruchen() {
  if (!name) return;
  try {
    const r = await fetch("/api/aktiv", { method: "POST", headers: KOPF, credentials: "same-origin", body: JSON.stringify({ geraet: geraetId(), art: geraeteArt() }) });
    if (r.ok) passiv = false;
  } catch (_) { /* offline */ }
}

// ---------- Lebenszeichen (Spielzeiten im Admin) ----------
// Solange die Seite sichtbar ist und man angemeldet und aktiv ist, geht jede Minute ein kleines Lebenszeichen an den Server
// (/api/puls). Liegt das Spiel im Hintergrund (Tab gewechselt, iPad gesperrt), kommt keins – dann zählt keine Spielzeit.
export const PULS_MS = 60e3;
let pulsZeitgeber = null;
async function puls() {
  if (!name || passiv || zuschauer || document.hidden) return;
  try {
    const r = await fetch("/api/puls", { method: "POST", headers: KOPF, credentials: "same-origin", body: JSON.stringify({ geraet: geraetId(), art: geraeteArt() }) });
    if (r.status === 401) name = null;   // abgemeldet
  } catch (_) { /* offline */ }
}
function pulsAn() {
  if (pulsZeitgeber || typeof document === "undefined" || typeof setInterval !== "function") return;   // in Node-Tests gibt es kein document
  pulsZeitgeber = setInterval(puls, PULS_MS);
}

// ---------- Speicher (statt localStorage direkt) ----------
export const speicher = {
  lies: (k) => lsLies(k),
  // Ist ein anderes Gerät aktiv, bleibt die Änderung nur hier (ohne neue Zeit) – der Stand vom anderen Gerät gilt
  setze(k, wert) { if (verwerfen || zuschauer) return; lsSetze(k, wert); if (ABGLEICH.test(k) && !passiv) { metaSetze(k, Date.now()); hochladenBald(k); } },
  loesche(k) { if (verwerfen || zuschauer) return; if (lsLies(k) == null && !(k in meta())) return; lsSetze(k, null); if (ABGLEICH.test(k) && !passiv) { metaSetze(k, Date.now()); hochladenBald(k); } },
};

// ---------- Hochladen ----------
function hochladenBald(k, ms = 1500) {
  if (!name || passiv) return;
  clearTimeout(offen.get(k));
  offen.set(k, setTimeout(() => { offen.delete(k); hochladen(k); }, ms));
}
async function hochladen(k, keepalive = false) {
  if (!name || passiv) return;
  const zeit = meta()[k];
  if (!zeit) return;
  try {
    const r = await fetch("/api/stand/" + encodeURIComponent(k), { method: "PUT", headers: KOPF, credentials: "same-origin", keepalive,
      body: JSON.stringify({ wert: lsLies(k), zeit, geraet: geraetId() }) });
    if (r.status === 401) name = null;   // abgemeldet (z. B. Passwort geändert)
    if (r.status === 409) wirdPassiv(k);  // auf einem anderen Gerät wird gerade gespielt
  } catch (_) { /* offline: der nächste Abgleich holt es nach */ }
}
// Beim Verlassen der Seite sofort alles Offene schicken (keepalive überlebt das Schließen)
export function allesHochladen() {
  for (const [k, t] of offen) { clearTimeout(t); offen.delete(k); hochladen(k, true); }
}

// ---------- Abgleich ----------
// Liefert die Schlüssel, die vom Server neu übernommen wurden (Set). Lädt Lokales hoch, das neuer ist.
export async function abgleich() {
  const neu = new Set();
  if (!name) return neu;
  let st;
  try {
    const r = await fetch("/api/stand", { credentials: "same-origin" });
    if (r.status === 401) { name = null; return neu; }
    if (!r.ok) return neu;
    st = await r.json();
  } catch (_) { return neu; }
  const m = meta(), server = st.eintraege || {};
  const alle = new Set([...Object.keys(server), ...Object.keys(m)]);
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (ABGLEICH.test(k)) alle.add(k); }
  for (const k of alle) {
    if (!ABGLEICH.test(k)) continue;
    const s = server[k], lz = m[k] || (lsLies(k) != null ? 1 : 0);   // Stand von vor der Anmeldung: sehr alt
    if (s && s.zeit > lz) {
      const alt = lsLies(k);
      if (alt !== s.wert) { neu.add(k); if (alt != null && /^skaldenfeld-(mission|heerfahrt)-/.test(k)) lsSetze(VORHER + k, alt); }
      lsSetze(k, s.wert); metaSetze(k, s.zeit);
    } else if (lz && (!s || lz > s.zeit)) {
      if (lz === 1) metaSetze(k, Date.now());
      await hochladen(k);
    }
  }
  return neu;
}

// ---------- Start: angemeldet? dann abgleichen ----------
export async function kontoStart() {
  if (zuschauer) return null;   // Zuschauer brauchen kein Konto und holen/ändern nichts
  try {
    const r = await fetch("/api/ich", { credentials: "same-origin", headers: { "X-Sprache": SPRACHE } });
    const j = r.ok ? await r.json() : null;
    name = j ? j.name : null; anzeigeName = j ? j.anzeige || j.name : null;
    if (j && j.test) try { window.skaldenEigenesGeraet?.(true); } catch (_) { /* Statistik (web/zaehler.js) darf nie stören */ }   // Testkonto: Gerät zählt getrennt
  } catch (_) { name = null; }
  if (name) { await beanspruchen(); await abgleich(); pulsAn(); }
  return name;
}

export async function anmelden(n, passwort) {
  try {
    const r = await fetch("/api/anmelden", { method: "POST", headers: KOPF, credentials: "same-origin", body: JSON.stringify({ name: n, passwort }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, grund: j.fehler || t("Anmeldung fehlgeschlagen", "Login failed") };
    name = j.name; anzeigeName = j.anzeige || j.name;
    await beanspruchen();
    await abgleich();
    pulsAn();
    return { ok: true, name };
  } catch (_) { return { ok: false, grund: t("Server nicht erreichbar", "Server not reachable") }; }
}
export async function abmelden() {
  allesHochladen();
  try { await fetch("/api/abmelden", { method: "POST", headers: KOPF, credentials: "same-origin" }); } catch (_) { /* egal */ }
  name = null; anzeigeName = null;
}

// Rechtstexte: Englisch → englische Fassung (die deutsche gilt rechtlich)
export const RECHT = SPRACHE === "en"
  ? { impressum: "/web/impressum-en.html", agb: "/web/agb-en.html", datenschutz: "/web/datenschutz-en.html" }
  : { impressum: "/web/impressum.html", agb: "/web/agb.html", datenschutz: "/web/datenschutz.html" };

// ---------- Hinweis: anderes Gerät aktiv ----------
export function zeigeUeberholt({ onWeiter } = {}) {
  if (document.getElementById("ueberholt")) return;
  const box = document.createElement("div");
  box.id = "ueberholt"; box.className = "k-overlay";
  box.innerHTML = `<div class="k-fenster k-anmeldung"><h2>${t("📱 Anderes Gerät", "📱 Another device")}</h2>
      <p>${t("Du spielst gerade auf einem anderen Gerät weiter. Damit nichts überschrieben wird, ist das Spiel hier angehalten.", "You are currently playing on another device. So that nothing gets overwritten, the game is paused here.")}</p>
      <div class="k-knoepfe"><button class="k-knopf" type="button">${t("▶ Hier weiterspielen", "▶ Play here instead")}</button></div></div>`;
  box.querySelector("button").onclick = async () => { box.querySelector("button").disabled = true; await beanspruchen(); await abgleich(); onWeiter ? onWeiter() : neuLaden(); };
  document.body.appendChild(box);
}

// ---------- Anmelden / Alpha-Tester werden ----------
// Muss zu server/konto.js passen (dort wird alles noch einmal geprüft)
export const PW_MIN = 8;
const NAME_OK = /^[A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF][A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF _-]*$/;
const MAIL_OK = /^[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]{2,}$/;
// Prüft die Eingaben der Registrierung; liefert null (alles gut) oder { feld, text }
export function registrierungPruefen(d) {
  const n = String(d.name || "").normalize("NFC").trim(), len = [...n].length;
  if (len < 3 || len > 20) return { feld: "name", text: t("Der Spielername braucht 3 bis 20 Zeichen.", "Your player name needs 3 to 20 characters.") };
  if (!NAME_OK.test(n) || /[ _-]{2}/.test(n) || /[ _-]$/.test(n)) return { feld: "name", text: t("Im Namen sind Buchstaben, Ziffern, Leerzeichen, Bindestrich und Unterstrich erlaubt.", "Names may contain letters, digits, spaces, hyphens and underscores.") };
  const m = String(d.email || "").trim();
  if (m.length > 254 || !MAIL_OK.test(m)) return { feld: "email", text: t("Bitte gib eine gültige E-Mail-Adresse ein.", "Please enter a valid email address.") };
  if (String(d.passwort || "").length < PW_MIN) return { feld: "passwort", text: t("Das Passwort braucht mindestens " + PW_MIN + " Zeichen.", "Your password needs at least " + PW_MIN + " characters.") };
  if (d.agb !== true || d.datenschutz !== true) return { feld: "agb", text: t("Bitte bestätige, dass du die AGB akzeptierst und die Datenschutzerklärung gelesen hast.", "Please confirm that you accept the terms and have read the privacy policy.") };
  return null;
}
// Muss man ein Konto haben? Auf der echten Spielseite (skaldenfeld.com und Unteradressen) immer; am Testserver (localhost,
// Tailscale …) nur mit ?konto=pflicht – damit die Browser-Prüfungen und Werkzeuge dort ohne Konto weiterlaufen.
export function kontoPflicht(host, search) {
  const h = String(host || "").toLowerCase().replace(/\.$/, "");
  if (/(^|\.)skaldenfeld\.com$/.test(h)) return true;
  try { return new URLSearchParams(String(search || "")).get("konto") === "pflicht"; } catch (_) { return false; }
}
const HAT_KONTO = "skaldenfeld-hat-konto";   // dieses Gerät hatte schon einmal ein Konto → Reiter „Anmelden“ zuerst

// Herkunft aus dem Tab (web/zaehler.js, sessionStorage) für die Besucher-Statistik: der Server zählt sie nur, er speichert sie nicht im Konto
const herkunftFuerStatistik = () => { try { const h = window.skaldenHerkunft?.() || {}; return { ...(h.quelle || h.kampagne ? { quelle: h.quelle || "", kampagne: h.kampagne || "" } : {}), ...(h.eigen ? { eigen: true } : {}) }; } catch (_) { return {}; } };

// ---------- Unsichtbares Rechenrätsel (gegen Bots) ----------
// Beim Öffnen des Registrierfensters holt das Spiel eine Aufgabe vom Server und rechnet sie im Hintergrund (ca. 0,5–1,5 s auf
// einem Handy, in kleinen Paketen – die Seite bleibt bedienbar). Beim Absenden liegt die Lösung meist schon bereit.
// Aufgabe und Prüfung: server/konto.js (raetselDienst), Rechnen: src/logik/raetsel.js. Jede Lösung gilt nur einmal.
export const raetselStand = { versuch: null, fertig: false, fortschritt: 0, ms: null, hashes: 0, bits: null, beiFortschritt: null };
try { if (typeof window !== "undefined") window.skaldenRaetsel = raetselStand; } catch (_) { /* nur zum Messen der Rechenzeit (Browser-Prüfung) */ }
export function raetselStarten(neu = false) {
  if (raetselStand.versuch && !neu) return raetselStand.versuch;
  Object.assign(raetselStand, { fertig: false, fortschritt: 0, ms: null, hashes: 0, bits: null });
  const p = (async () => {
    const r = await fetch("/api/registrieren/raetsel", { credentials: "same-origin" });
    if (!r.ok) throw new Error("kein Rätsel");
    const a = await r.json(), geholtUm = Date.now();
    raetselStand.bits = a.bits;
    const l = await raetselLoesen(a, { fortschritt: (f) => { raetselStand.fortschritt = f; try { raetselStand.beiFortschritt?.(f); } catch (_) { /* Anzeige darf nie stören */ } } });
    Object.assign(raetselStand, { fertig: true, ms: l.ms, hashes: l.hashes });
    return { token: a.token, loesung: l.loesung, geholtUm, minMs: a.minMs || 3000 };
  })();
  p.catch(() => { if (raetselStand.versuch === p) raetselStand.versuch = null; });   // beim nächsten Mal neu holen
  raetselStand.versuch = p;
  return p;
}
const schlafen = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Lösung bereithalten; `warte(text)` zeigt dem Nutzer („Einen Moment …“), solange noch gerechnet oder die Mindestzeit abgewartet wird
async function raetselBereit(warte) {
  const p = raetselStarten();
  if (!raetselStand.fertig && warte) {
    warte(t("Einen Moment …", "One moment …"));
    raetselStand.beiFortschritt = (f) => warte(t("Einen Moment … ", "One moment … ") + Math.round(f * 100) + " %");
  }
  let r;
  try { r = await p; } finally { raetselStand.beiFortschritt = null; }
  const rest = r.geholtUm + r.minMs + 400 - Date.now();   // der Server verlangt mindestens 3 s seit dem Holen
  if (rest > 0) { warte?.(t("Einen Moment …", "One moment …")); await schlafen(rest); }
  return r;
}
// Wurde in dieser Sitzung gerade ein Konto angelegt? Liest und löscht den Merker (einmal) – heerfahrt.js startet damit die Einführung
const NEU_REGISTRIERT = "skaldenfeld-neu-registriert";
export function neuRegistriertAbholen() {
  try { const v = sessionStorage.getItem(NEU_REGISTRIERT) === "1"; sessionStorage.removeItem(NEU_REGISTRIERT); return v; } catch (_) { return false; }
}
export async function registrieren(d, { warte } = {}) {
  const p = registrierungPruefen(d);
  if (p) return { ok: false, grund: p.text, feld: p.feld };
  try {
    for (let versuch = 0; versuch < 2; versuch++) {
      let r0;
      try { r0 = await raetselBereit(warte); } catch (_) { return { ok: false, grund: t("Die Sicherheitsprüfung hat nicht geklappt – bitte versuch es gleich noch einmal.", "The security check did not work – please try again in a moment.") }; }
      raetselStand.versuch = null;   // jedes Rätsel gilt nur einmal
      const r = await fetch("/api/registrieren", { method: "POST", headers: KOPF, credentials: "same-origin",
        body: JSON.stringify({ name: d.name, passwort: d.passwort, email: d.email, agb: true, datenschutz: true, neuigkeiten: d.neuigkeiten === true, website: d.website || "",
          raetsel: { token: r0.token, loesung: r0.loesung }, ...herkunftFuerStatistik() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (j.feld === "raetsel" && versuch === 0 && j.grund !== "zu_schnell") continue;   // abgelaufen/benutzt: einmal still mit neuem Rätsel versuchen
        raetselStarten(true).catch(() => {});   // das Rätsel ist verbraucht: gleich das nächste im Hintergrund rechnen, falls etwas zu korrigieren ist
        return { ok: false, grund: j.fehler || t("Die Registrierung hat nicht geklappt.", "Sign-up did not work."), feld: j.feld === "raetsel" ? null : j.feld || null };
      }
      // Ein Spiel ohne Konto (localStorage) wandert hier ins neue Konto: der Abgleich lädt Lokales hoch, das der Server noch nicht hat
      name = j.name; anzeigeName = j.anzeige || j.name;
      lsSetze(HAT_KONTO, "1");
      try { sessionStorage.setItem(NEU_REGISTRIERT, "1"); } catch (_) { /* privater Modus: dann beginnt die Einführung eben nicht von selbst */ }   // nur ein NEUES Konto startet die Einführung
      await beanspruchen();
      await abgleich();
      pulsAn();
      return { ok: true, name };
    }
    return { ok: false, grund: t("Die Registrierung hat nicht geklappt – bitte versuch es noch einmal.", "Sign-up did not work – please try again.") };
  } catch (_) { return { ok: false, grund: t("Server nicht erreichbar – bitte versuch es gleich noch einmal.", "Server not reachable – please try again in a moment.") }; }
}

// ---------- Sprachumschalter „DE | EN“ ----------
// Kleiner Umschalter für Konto-Menü und Anmeldefenster. Wirkt sofort: spracheSetzen() merkt die Wahl und lädt die Seite neu.
// Tastatur: beide Knöpfe sind normale Buttons (Tab/Enter/Leertaste); aria-pressed zeigt die aktive Sprache.
export function sprachUmschalter({ klasse = "" } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "k-sprache " + klasse; wrap.setAttribute("role", "group"); wrap.setAttribute("aria-label", t("Sprache", "Language"));
  wrap.style.cssText = "display:inline-flex;align-items:center;gap:0;border:2px solid var(--panel-edge,#5a4a3a);border-radius:10px;overflow:hidden;align-self:center";
  for (const [kz, name] of [["de", "Deutsch"], ["en", "English"]]) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = kz.toUpperCase(); b.lang = kz; b.title = name; b.setAttribute("aria-label", name);
    const an = kz === SPRACHE; b.setAttribute("aria-pressed", an ? "true" : "false"); b.dataset.sprache = kz;
    b.style.cssText = "min-width:44px;min-height:36px;padding:0 10px;border:0;cursor:pointer;font:800 13px 'Nunito',sans-serif;" + (an ? "color:#1b130b;background:var(--gold,#e6bc52)" : "color:var(--text,#f3e9d8);background:transparent");
    b.onclick = (e) => { e.stopPropagation(); if (!an) spracheSetzen(kz); };
    wrap.append(b);
  }
  return wrap;
}

// pflicht: kein „Abbrechen“, undurchsichtiger Hintergrund (das Spiel dahinter bleibt verdeckt)
export function zeigeAnmeldung({ onFertig, pflicht = false, start } = {}) {
  document.getElementById("anmeldung")?.remove();
  const box = document.createElement("div");
  box.id = "anmeldung"; box.className = "k-overlay" + (pflicht ? " k-pflicht" : "");
  const erst = start || (lsLies(HAT_KONTO) ? "anmelden" : "alpha");
  box.innerHTML = `<div class="k-fenster k-anmeldung" role="dialog" aria-modal="true" aria-labelledby="k-a-titel">
      <div class="k-sprachzeile" style="display:flex;justify-content:flex-end;margin:-4px 0 4px"></div>
      <h2 id="k-a-titel">${pflicht ? t("⚔ Willkommen bei Skaldenfeld", "⚔ Welcome to Skaldenfeld") : t("👤 Konto", "👤 Account")}</h2>
      <p class="k-unter">${pflicht ? t("Zum Spielen brauchst du ein kostenloses Konto. ", "To play you need a free account. ") : ""}${t("Mit deinem Konto spielst du auf jedem Gerät – Handy, Tablet, PC – genau dort weiter, wo du aufgehört hast.", "With your account you carry on exactly where you left off on any device – phone, tablet, PC.")}</p>
      <div class="k-reiter" role="tablist">
        <button type="button" role="tab" data-r="anmelden">${t("Anmelden", "Log in")}</button>
        <button type="button" role="tab" data-r="alpha">${t("Alpha-Tester werden", "Become an alpha tester")}</button>
      </div>
      <form class="k-form" data-f="anmelden" autocomplete="on" novalidate>
        <label>${t("Spielername", "Player name")}<input name="name" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
        <label>${t("Passwort", "Password")}<input name="passwort" type="password" autocomplete="current-password" required></label>
        <div class="k-fehler" role="alert" hidden></div>
        <div class="k-knoepfe"><button class="k-knopf" type="submit">${t("Anmelden", "Log in")}</button>${pflicht ? "" : `<button class="k-knopf sek" type="button" data-zu>${t("Abbrechen", "Cancel")}</button>`}</div>
        <p class="k-klein">${t('Passwort vergessen? Schreib an <a href="mailto:kontakt@skaldenfeld.com">kontakt@skaldenfeld.com</a> oder in der <a href="https://discord.gg/DJ2pAPMkG8" target="_blank" rel="noopener">Discord-Community</a> – wir setzen es zurück.', 'Forgot your password? Write to <a href="mailto:kontakt@skaldenfeld.com">kontakt@skaldenfeld.com</a> or join the <a href="https://discord.gg/DJ2pAPMkG8" target="_blank" rel="noopener">Discord community</a> – we will reset it.')}</p>
      </form>
      <form class="k-form" data-f="alpha" autocomplete="on" novalidate hidden>
        <p class="k-klein">${t("Kostenlos als Alpha-Tester registrieren – danach kannst du sofort losspielen. Keine Bestätigungs-Mail nötig.", "Sign up for free as an alpha tester – then you can start playing right away. No confirmation email needed.")}</p>
        <label>${t("Spielername", "Player name")}<input name="name" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" required><span class="k-hilfe">${t("3–20 Zeichen, Umlaute erlaubt", "3–20 characters")}</span></label>
        <label>${t("E-Mail", "Email")}<input name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254" required><span class="k-hilfe">${t("nur für „Passwort vergessen“ – wir zeigen sie niemandem", "only for “Forgot password” – we never show it to anyone")}</span></label>
        <label>${t("Passwort", "Password")}<input name="passwort" type="password" autocomplete="new-password" minlength="${PW_MIN}" required><span class="k-hilfe">${t("mindestens " + PW_MIN + " Zeichen", "at least " + PW_MIN + " characters")}</span></label>
        <div class="k-falle" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
        <label class="k-haken"><input type="checkbox" name="agb" required><span>${t(`Ich akzeptiere die <a href="${RECHT.agb}" target="_blank" rel="noopener">AGB</a> und habe die <a href="${RECHT.datenschutz}" target="_blank" rel="noopener">Datenschutzerklärung</a> gelesen.`, `I accept the <a href="${RECHT.agb}" target="_blank" rel="noopener">terms and conditions</a> and have read the <a href="${RECHT.datenschutz}" target="_blank" rel="noopener">privacy policy</a>.`)}</span></label>
        <label class="k-haken"><input type="checkbox" name="neuigkeiten"><span>${t("Ich möchte Neuigkeiten zur Alpha per E-Mail bekommen (freiwillig, jederzeit widerrufbar).", "I would like to receive news about the alpha by email (optional, revocable at any time).")}</span></label>
        <p class="k-klein"><a href="${RECHT.impressum}" target="_blank" rel="noopener">${t("Impressum", "Legal notice")}</a> · <a href="${RECHT.agb}" target="_blank" rel="noopener">${t("AGB", "Terms")}</a> · <a href="${RECHT.datenschutz}" target="_blank" rel="noopener">${t("Datenschutz", "Privacy")}</a></p>
        <div class="k-fehler" role="alert" hidden></div>
        <div class="k-knoepfe"><button class="k-knopf" type="submit">${t("Alpha-Tester werden", "Become an alpha tester")}</button>${pflicht ? "" : `<button class="k-knopf sek" type="button" data-zu>${t("Abbrechen", "Cancel")}</button>`}</div>
      </form>
    </div>`;
  box.querySelector(".k-sprachzeile").append(sprachUmschalter());
  const reiter = [...box.querySelectorAll("[data-r]")], formen = [...box.querySelectorAll("form")];
  const zeige = (w) => {
    for (const r of reiter) { const an = r.dataset.r === w; r.classList.toggle("an", an); r.setAttribute("aria-selected", an ? "true" : "false"); }
    for (const f of formen) f.hidden = f.dataset.f !== w;
    box.dataset.reiter = w;
    if (w === "alpha") raetselStarten().catch(() => {});   // Rechenrätsel schon jetzt im Hintergrund lösen
  };
  for (const r of reiter) r.onclick = () => { zeige(r.dataset.r); if (!matchMedia("(pointer:coarse)").matches) formen.find((f) => !f.hidden).name.focus(); };
  box.querySelectorAll("[data-zu]").forEach((b) => { b.onclick = () => box.remove(); });
  const meldeFehler = (form, text, feld) => {
    const fe = form.querySelector(".k-fehler"); fe.textContent = text; fe.hidden = false;
    for (const i of form.querySelectorAll("input")) i.removeAttribute("aria-invalid");
    const f = feld && form.elements[feld]; if (f) { f.setAttribute("aria-invalid", "true"); f.focus(); }
    fe.scrollIntoView?.({ block: "nearest" });
  };
  const absenden = (form, aufruf) => async (e) => {
    e.preventDefault();
    const knopf = form.querySelector("[type=submit]"), knopfText = knopf.textContent; knopf.disabled = true; form.querySelector(".k-fehler").hidden = true;
    const r = await aufruf((t) => { knopf.textContent = t; });   // „Einen Moment …“, solange das Rechenrätsel noch läuft
    knopf.textContent = knopfText;
    knopf.disabled = false;
    if (!r.ok) return meldeFehler(form, r.grund, r.feld);
    lsSetze(HAT_KONTO, "1");
    box.remove(); onFertig?.(r.name);
  };
  const [fa, fr] = [formen.find((f) => f.dataset.f === "anmelden"), formen.find((f) => f.dataset.f === "alpha")];
  fa.onsubmit = absenden(fa, () => anmelden(fa.name.value, fa.passwort.value));
  fr.onsubmit = absenden(fr, (warte) => registrieren({ name: fr.name.value, email: fr.email.value, passwort: fr.passwort.value, website: fr.website.value,
    agb: fr.agb.checked, datenschutz: fr.agb.checked, neuigkeiten: fr.neuigkeiten.checked }, { warte }));
  zeige(erst);
  document.body.appendChild(box);
  try { window.skaldenZaehler?.("reg_fenster"); } catch (_) { /* Statistik darf das Fenster nie stören */ }
  if (!matchMedia("(pointer:coarse)").matches) setTimeout(() => formen.find((f) => !f.hidden).name.focus(), 50);   // am Handy nicht: die Tastatur würde sofort das Fenster verdecken
  return box;
}
