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
const ABGLEICH = /^skaldenfeld-(kampagne|mission-[a-z0-9_]+|heerfahrt-[a-z0-9_]+)$/;
const META = "skaldenfeld-sync";
// Sicherung eines Spielstands, bevor ein anderer ihn ersetzt (nur auf diesem Gerät, wird nicht abgeglichen).
// Anlass 16.12.2026: Ein Gerät fing M6 versehentlich neu an, der Abgleich ersetzte den Fortschritt überall.
const VORHER = "skaldenfeld-vorher:";
export const vorherigerStand = (k) => lsLies(VORHER + k);
export const vorherigenVerwerfen = (k) => lsSetze(VORHER + k, null);
export const vorherigenSichern = (k, wert) => { if (wert != null) lsSetze(VORHER + k, wert); };
const GERAET = "skaldenfeld-geraet";
const KOPF = { "Content-Type": "application/json", "X-Skaldenfeld": "1" };

let name = null;                 // angemeldeter Kontoname (null = nur dieses Gerät)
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
    const r = await fetch("/api/ich", { credentials: "same-origin" });
    name = r.ok ? (await r.json()).name : null;
  } catch (_) { name = null; }
  if (name) { await beanspruchen(); await abgleich(); }
  return name;
}

export async function anmelden(n, passwort) {
  try {
    const r = await fetch("/api/anmelden", { method: "POST", headers: KOPF, credentials: "same-origin", body: JSON.stringify({ name: n, passwort }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, grund: j.fehler || "Anmeldung fehlgeschlagen" };
    name = j.name;
    await beanspruchen();
    await abgleich();
    return { ok: true, name };
  } catch (_) { return { ok: false, grund: "Server nicht erreichbar" }; }
}
export async function abmelden() {
  allesHochladen();
  try { await fetch("/api/abmelden", { method: "POST", headers: KOPF, credentials: "same-origin" }); } catch (_) { /* egal */ }
  name = null;
}

// ---------- Hinweis: anderes Gerät aktiv ----------
export function zeigeUeberholt({ onWeiter } = {}) {
  if (document.getElementById("ueberholt")) return;
  const box = document.createElement("div");
  box.id = "ueberholt"; box.className = "k-overlay";
  box.innerHTML = `<div class="k-fenster k-anmeldung"><h2>📱 Anderes Gerät</h2>
      <p>Du spielst gerade auf einem anderen Gerät weiter. Damit nichts überschrieben wird, ist das Spiel hier angehalten.</p>
      <div class="k-knoepfe"><button class="k-knopf" type="button">▶ Hier weiterspielen</button></div></div>`;
  box.querySelector("button").onclick = async () => { box.querySelector("button").disabled = true; await beanspruchen(); await abgleich(); onWeiter ? onWeiter() : neuLaden(); };
  document.body.appendChild(box);
}

// ---------- Anmeldefenster ----------
export function zeigeAnmeldung({ onFertig } = {}) {
  document.getElementById("anmeldung")?.remove();
  const box = document.createElement("div");
  box.id = "anmeldung"; box.className = "k-overlay";
  box.innerHTML = `<form class="k-fenster k-anmeldung" autocomplete="on">
      <h2>👤 Anmelden</h2>
      <p class="k-unter">Mit deinem Konto spielst du auf jedem Gerät – Handy, Tablet, PC – genau dort weiter, wo du aufgehört hast.</p>
      <label>Name<input name="name" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
      <label>Passwort<input name="passwort" type="password" autocomplete="current-password" required></label>
      <div class="k-fehler" hidden></div>
      <div class="k-knoepfe"><button class="k-knopf" type="submit">Anmelden</button><button class="k-knopf sek" type="button" data-zu>Abbrechen</button></div>
    </form>`;
  const form = box.querySelector("form"), fehler = box.querySelector(".k-fehler");
  box.querySelector("[data-zu]").onclick = () => box.remove();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const knopf = form.querySelector("[type=submit]"); knopf.disabled = true; fehler.hidden = true;
    const r = await anmelden(form.name.value, form.passwort.value);
    knopf.disabled = false;
    if (!r.ok) { fehler.textContent = r.grund; fehler.hidden = false; return; }
    box.remove(); onFertig?.(r.name);
  };
  document.body.appendChild(box);
  setTimeout(() => form.name.focus(), 50);
  return box;
}
