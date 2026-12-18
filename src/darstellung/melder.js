// Melder: Tester können Ideen und Fehler melden, JS-Fehler gehen automatisch an den Server (POST /api/meldung).
// Der Kontoname wird nicht mitgeschickt – den ergänzt der Server. Fehler beim Senden werden still geschluckt.
import { VERSION } from "../version.js";

const KOPF = { "Content-Type": "application/json", "X-Skaldenfeld": "1" };
const kuerze = (s, n) => String(s == null ? "" : s).slice(0, n);

// Gerätetyp aus UA + Touchpunkten (iPadOS meldet sich als „Macintosh“, hat aber Touch)
export function geraeteArtAus(ua, maxTouchPoints) {
  ua = String(ua || ""); const touch = Number(maxTouchPoints) || 0;
  if (/iPhone|iPod/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android-Handy" : "Android-Tablet";
  if (/Macintosh|Mac OS X/.test(ua)) return touch > 1 ? "iPad" : "Mac";
  if (/Windows/.test(ua)) return "Windows";
  if (/Linux|X11|CrOS/.test(ua)) return "Linux";
  return "Sonstiges";
}
export function geraeteArt() {
  try { return geraeteArtAus(navigator.userAgent, navigator.maxTouchPoints); } catch (_) { return "Sonstiges"; }
}

// Browser grob aus dem UA (Reihenfolge wichtig: Edge/Opera/Chrome-Varianten vor Chrome, Chrome vor Safari)
export function browserAus(ua) {
  ua = String(ua || "");
  const t = [[/(?:Edg|EdgA|EdgiOS)\/(\d+)/, "Edge"], [/OPR\/(\d+)/, "Opera"], [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
    [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"], [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"], [/Version\/(\d+)[\d.]*.*Safari/, "Safari"]];
  for (const [re, name] of t) { const m = ua.match(re); if (m) return name + " " + m[1]; }
  return "";
}
export function geraetTextAus(ua, maxTouchPoints) {
  const b = browserAus(ua);
  return kuerze(geraeteArtAus(ua, maxTouchPoints) + (b ? " · " + b : ""), 200);
}
export function geraetText() {
  try { return geraetTextAus(navigator.userAgent, navigator.maxTouchPoints); } catch (_) { return "Sonstiges"; }
}

// Sendet eine Meldung. Ergebnis: { ok } oder { ok:false, zuViele } – wirft nie.
export async function melde({ art, text, stapel } = {}) {
  try {
    const p = new URLSearchParams(location.search);
    const body = {
      art: art === "fehler" ? "fehler" : "idee",
      text: kuerze(text, 2000),
      version: VERSION,
      seite: kuerze(location.pathname + location.search, 200),
      mission: p.get("mission") || null,
      geraet: geraetText(),
    };
    if (stapel) body.stapel = kuerze(stapel, 4000);
    const r = await fetch("/api/meldung", { method: "POST", headers: KOPF, credentials: "same-origin", body: JSON.stringify(body) });
    return { ok: r.ok, zuViele: r.status === 429 };
  } catch (_) { return { ok: false, zuViele: false }; }
}

// Automatische Fehlermeldung: jeder gleiche Fehler 1× pro Seitenaufruf, höchstens 5 Fehler
export function fehlerMelderAn() {
  if (fehlerMelderAn.an) return;
  fehlerMelderAn.an = true;
  const gesehen = new Set(); let anzahl = 0;
  const senden = (text, stapel) => {
    try {
      text = kuerze(text || "Unbekannter Fehler", 2000); stapel = kuerze(stapel, 4000);
      if (stapel.indexOf("-extension://") >= 0) return;
      const schluessel = text + "|" + (stapel.split("\n").find((z, i) => i > 0 && z.trim()) || stapel.split("\n")[0] || "");
      if (gesehen.has(schluessel) || anzahl >= 5) return;
      gesehen.add(schluessel); anzahl++;
      melde({ art: "fehler", text, stapel });
    } catch (_) { /* nie das Spiel stören */ }
  };
  window.addEventListener("error", (e) => {
    const datei = e.filename || "", stapel = (e.error && e.error.stack) || "";
    if (/^(chrome|moz|safari|safari-web|ms-browser)-extension:/.test(datei) || stapel.indexOf("-extension://") >= 0) return;
    if (datei && datei.indexOf(location.origin) !== 0) return;
    if (!datei && !e.error) return;   // „Script error.“ ohne Herkunft (fremde Quelle)
    senden(e.message || "Unbekannter Fehler", stapel || (datei ? datei + ":" + e.lineno + ":" + e.colno : ""));
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason;
    senden(String((r && r.message) || r), (r && r.stack) || "");
  });
}

// 💡-Knopf (in die Kopfleiste) + kleiner Dialog. opts.onOffen/onZu: Spiel anhalten / fortsetzen.
export function melderKnopfAn(ziel, opts = {}) {
  const k = document.createElement("button");
  k.id = "b-melder"; k.className = "neu"; k.type = "button";
  k.title = "Idee oder Fehler melden"; k.setAttribute("aria-label", "Idee oder Fehler melden");
  k.textContent = "💡";
  k.onclick = () => oeffneDialog(opts);
  if (ziel) ziel.before(k);
  return k;
}

function oeffneDialog(opts) {
  if (document.getElementById("melder-dialog")) return;
  try { opts.onOffen && opts.onOffen(); } catch (_) {}
  const box = document.createElement("div");
  box.id = "melder-dialog"; box.className = "k-overlay";
  box.innerHTML = `<form class="k-fenster" style="max-width:440px">
      <h2 style="margin:0 0 8px">💡 Melden</h2>
      <div class="m-art" style="display:flex;gap:8px;margin-bottom:10px">
        <button type="button" class="k-knopf" data-art="idee" style="flex:1;min-height:42px;padding:0 8px">💡 Idee</button>
        <button type="button" class="k-knopf sek" data-art="fehler" style="flex:1;min-height:42px;padding:0 8px">🐞 Fehler</button>
      </div>
      <textarea name="text" rows="5" maxlength="2000" required placeholder="Was ist dir aufgefallen?" aria-label="Deine Meldung"
        style="width:100%;box-sizing:border-box;resize:vertical;padding:10px;font:600 16px 'Nunito',sans-serif;color:var(--text);background:#16110d;border:2px solid #3a2f26;border-radius:10px"></textarea>
      <p class="k-unter" style="margin:8px 0">Wird mit Spielversion, Mission und Gerätetyp an das Skaldenfeld-Team geschickt.</p>
      <div class="k-fehler" hidden></div>
      <div class="k-knoepfe" style="display:flex;gap:8px;flex-wrap:wrap"><button class="k-knopf" type="submit">Senden</button><button class="k-knopf sek" type="button" data-zu>Abbrechen</button></div>
    </form>`;
  const form = box.querySelector("form"), fehler = box.querySelector(".k-fehler"), feld = form.text;
  let art = "idee";
  const knoepfe = [...box.querySelectorAll("[data-art]")];
  const waehle = (a) => { art = a; for (const b of knoepfe) b.classList.toggle("sek", b.dataset.art !== a); };
  for (const b of knoepfe) b.onclick = () => waehle(b.dataset.art);
  let zu = false;
  const schliessen = () => { if (zu) return; zu = true; box.remove(); try { opts.onZu && opts.onZu(); } catch (_) {} };
  box.querySelector("[data-zu]").onclick = schliessen;
  box.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") schliessen(); });   // keine Spiel-Tastenkürzel
  box.addEventListener("keyup", (e) => e.stopPropagation());
  form.onsubmit = async (e) => {
    e.preventDefault();
    const text = feld.value.trim();
    if (!text) { fehler.textContent = "Bitte schreib kurz, was dir aufgefallen ist."; fehler.hidden = false; return; }
    const senden = form.querySelector("[type=submit]"); senden.disabled = true; fehler.hidden = true;
    const r = await melde({ art, text });
    if (r.ok) {
      form.innerHTML = `<h2 style="margin:0 0 8px">💡 Melden</h2><p class="m-dank" style="font-weight:800">Danke! Deine Meldung ist angekommen.</p><div class="k-knoepfe"><button class="k-knopf" type="button" data-zu>Schließen</button></div>`;
      form.querySelector("[data-zu]").onclick = schliessen;
      setTimeout(schliessen, 2500);
    } else {
      senden.disabled = false;
      fehler.textContent = r.zuViele ? "Gerade zu viele Meldungen – bitte später nochmal." : "Das hat gerade nicht geklappt – bitte versuch es gleich nochmal.";
      fehler.hidden = false;
    }
  };
  document.body.appendChild(box);
  setTimeout(() => feld.focus(), 50);
}
