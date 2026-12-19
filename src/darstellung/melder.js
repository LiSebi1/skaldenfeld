// Melder: Tester können Ideen und Fehler melden, JS-Fehler gehen automatisch an den Server (POST /api/meldung).
// Der Kontoname wird nicht mitgeschickt – den ergänzt der Server. Fehler beim Senden werden still geschluckt.
import { VERSION } from "../version.js";
import { t } from "../sprache.js";
import { spurEintrag, spurHolen, neuereVersion, versionAusText } from "./spur.js";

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

// Spielstand + Lage für „Was ist davor passiert?“: heerfahrt.js hängt zwei kleine Funktionen ein
// (abbild: () => Spielstand-Text der laufenden Mission | null, lage: () => Objekt ≤ 4 KB). Auf der Kampagnenkarte bleibt beides leer.
const kontext = { abbild: null, lage: null };
export function melderKontext(k = {}) { kontext.abbild = k.abbild || null; kontext.lage = k.lage || null; }
const ABBILD_MAX = 1.5 * 1024 * 1024;   // Zeichen der Daten (Base64) – größer: weglassen

// Text → { kodierung: "gzip-base64", daten } (CompressionStream), sonst { kodierung: "text", daten }; zu groß → null
export async function abbildPaketieren(text) {
  try {
    if (typeof text !== "string" || !text) return null;
    let paket = null;
    try {
      if (typeof CompressionStream === "function") {
        const strom = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
        const bytes = new Uint8Array(await new Response(strom).arrayBuffer());
        let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        paket = { kodierung: "gzip-base64", daten: btoa(bin) };
      }
    } catch (_) { paket = null; }
    if (!paket) paket = { kodierung: "text", daten: text };
    return paket.daten.length > ABBILD_MAX ? null : paket;
  } catch (_) { return null; }
}
async function anhangHolen() {
  const a = {};
  try { a.spur = spurHolen(); } catch (_) { /* weglassen */ }
  try { const l = kontext.lage && kontext.lage(); if (l && JSON.stringify(l).length <= 4096) a.lage = l; } catch (_) { /* weglassen */ }
  try { const t = kontext.abbild && kontext.abbild(); const p = t && await abbildPaketieren(t); if (p) a.abbild = p; } catch (_) { /* weglassen */ }
  return a;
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
    Object.assign(body, await anhangHolen());   // spur, lage, abbild (Was ist davor passiert?)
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
      spurEintrag("fehler", "JS-Fehler: " + text);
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
  k.id = opts.id || "b-melder"; k.className = opts.klasse || "neu"; k.type = "button";
  k.title = t("Idee oder Fehler melden", "Report an idea or a bug"); k.setAttribute("aria-label", t("Idee oder Fehler melden", "Report an idea or a bug"));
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
      <h2 style="margin:0 0 8px">${t("💡 Melden", "💡 Report")}</h2>
      <div class="m-art" style="display:flex;gap:8px;margin-bottom:10px">
        <button type="button" class="k-knopf" data-art="idee" style="flex:1;min-height:42px;padding:0 8px">${t("💡 Idee", "💡 Idea")}</button>
        <button type="button" class="k-knopf sek" data-art="fehler" style="flex:1;min-height:42px;padding:0 8px">${t("🐞 Fehler", "🐞 Bug")}</button>
      </div>
      <textarea name="text" rows="5" maxlength="2000" required placeholder="${t("Was ist dir aufgefallen?", "What did you notice?")}" aria-label="${t("Deine Meldung", "Your report")}"
        style="width:100%;box-sizing:border-box;resize:vertical;padding:10px;font:600 16px 'Nunito',sans-serif;color:var(--text);background:#16110d;border:2px solid #3a2f26;border-radius:10px"></textarea>
      <p class="k-unter" style="margin:8px 0">${t("Wird mit Spielversion, Mission und Gerätetyp an das Skaldenfeld-Team geschickt.", "Sent to the Skaldenfeld team along with the game version, mission and device type.")}</p>
      <div class="k-fehler" hidden></div>
      <div class="k-knoepfe" style="display:flex;gap:8px;flex-wrap:wrap"><button class="k-knopf" type="submit">${t("Senden", "Send")}</button><button class="k-knopf sek" type="button" data-zu>${t("Abbrechen", "Cancel")}</button></div>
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
    if (!text) { fehler.textContent = t("Bitte schreib kurz, was dir aufgefallen ist.", "Please write briefly what you noticed."); fehler.hidden = false; return; }
    const senden = form.querySelector("[type=submit]"); senden.disabled = true; fehler.hidden = true;
    const r = await melde({ art, text });
    if (r.ok) {
      form.innerHTML = `<h2 style="margin:0 0 8px">${t("💡 Melden", "💡 Report")}</h2><p class="m-dank" style="font-weight:800">${t("Danke! Deine Meldung ist angekommen.", "Thank you! Your report has arrived.")}</p><div class="k-knoepfe"><button class="k-knopf" type="button" data-zu>${t("Schließen", "Close")}</button></div>`;
      form.querySelector("[data-zu]").onclick = schliessen;
      setTimeout(schliessen, 2500);
    } else {
      senden.disabled = false;
      fehler.textContent = r.zuViele ? t("Gerade zu viele Meldungen – bitte später nochmal.", "Too many reports right now – please try again later.") : t("Das hat gerade nicht geklappt – bitte versuch es gleich nochmal.", "That didn't work – please try again in a moment.");
      fehler.hidden = false;
    }
  };
  document.body.appendChild(box);
  setTimeout(() => feld.focus(), 50);
}

// ---------- Hinweis „Neue Version verfügbar“ ----------
// Prüft alle 90 s und beim Zurückkehren zur Seite, ob src/version.js eine NEUERE Version meldet.
// opts.vorher: async () => void (speichern/hochladen vor dem Neuladen), opts.beschaeftigt: () => bool (Film/Intro läuft → später zeigen)
export function versionsHinweisAn(opts = {}) {
  if (versionsHinweisAn.an) return;
  versionsHinweisAn.an = true;
  let neu = null, weg = null, box = null;
  try { weg = sessionStorage.getItem("skaldenfeld-version-spaeter"); } catch (_) {}
  const zeigen = () => {
    if (!neu || neu === weg || box) return;
    if (opts.beschaeftigt && opts.beschaeftigt()) return;   // später (nächster Takt)
    if (/(^|[?&])zuschauen=/.test(location.search)) {   // Zuschauer (?zuschauen=CODE): nichts zu speichern, keine Frage – kurzer Hinweis, dann von selbst neu laden (gleiche Adresse, gleicher Lauf)
      let schon = null; try { schon = sessionStorage.getItem("skaldenfeld-zuschau-neu"); } catch (_) {}
      if (schon === neu) return;   // je Version nur einmal (sonst Endlosschleife, falls die Version nach dem Neuladen noch dieselbe ist)
      try { sessionStorage.setItem("skaldenfeld-zuschau-neu", neu); } catch (_) {}
      box = document.createElement("div"); box.className = "versionshinweis"; box.id = "versionshinweis"; box.setAttribute("role", "status");
      box.style.cssText = "position:fixed;z-index:44;left:12px;right:12px;margin:0 auto;width:max-content;max-width:calc(100vw - 24px);bottom:calc(16px + env(safe-area-inset-bottom,0px));padding:8px 12px;border-radius:12px;font:800 13px/1.25 'Nunito',sans-serif;color:#f3e9d8;background:rgba(20,15,11,.95);border:2px solid #e0b15a;pointer-events:none";
      box.textContent = t("Neue Version – lade neu …", "New version – reloading …"); document.body.appendChild(box);
      setTimeout(() => location.reload(), 2000);
      return;
    }
    if (!document.getElementById("versionshinweis-css")) {
      const st = document.createElement("style"); st.id = "versionshinweis-css";
      st.textContent = `.versionshinweis{position:fixed;z-index:44;left:12px;right:12px;margin:0 auto;width:max-content;top:calc(8px + var(--sat,env(safe-area-inset-top,0px)));display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;
        max-width:calc(100vw - 24px);box-sizing:border-box;padding:8px 12px;border-radius:12px;font:800 13px/1.25 'Nunito',sans-serif;color:var(--text,#f3e9d8);background:rgba(20,15,11,.95);border:2px solid var(--gold,#e0b15a);box-shadow:0 4px 14px rgba(0,0,0,.55)}
        .versionshinweis button{min-height:36px;padding:0 12px;border-radius:9px;font:800 13px 'Nunito',sans-serif;cursor:pointer;color:#1b130b;background:var(--gold,#e0b15a);border:0}
        .versionshinweis button.sek{color:var(--text,#f3e9d8);background:transparent;border:2px solid #5a4a3a}`;
      document.head.appendChild(st);
    }
    box = document.createElement("div"); box.className = "versionshinweis"; box.id = "versionshinweis"; box.setAttribute("role", "status");
    const tx_ = document.createElement("span"); tx_.textContent = t("Neue Version " + neu + " verfügbar", "New version " + neu + " available");
    const ja = document.createElement("button"); ja.type = "button"; ja.textContent = t("Jetzt aktualisieren", "Update now");
    const spaeter = document.createElement("button"); spaeter.type = "button"; spaeter.className = "sek"; spaeter.textContent = t("Später", "Later");
    ja.onclick = async () => {
      ja.disabled = true;
      try { if (opts.vorher) await Promise.race([Promise.resolve(opts.vorher()), new Promise((r) => setTimeout(r, 2500))]); } catch (_) { /* trotzdem neu laden */ }
      location.reload();
    };
    spaeter.onclick = () => { weg = neu; try { sessionStorage.setItem("skaldenfeld-version-spaeter", neu); } catch (_) {} box.remove(); box = null; };
    box.append(tx_, ja, spaeter); document.body.appendChild(box);
  };
  const pruefen = async () => {
    try {
      const r = await fetch("src/version.js?_=" + Date.now(), { cache: "no-store" });
      if (!r.ok) return;
      const v = versionAusText(await r.text());
      if (v && neuereVersion(v, VERSION)) { neu = v; zeigen(); }
    } catch (_) { /* offline o. ä.: still */ }
  };
  setInterval(pruefen, 90000);
  setInterval(zeigen, 3000);   // lief gerade ein Film: danach zeigen
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pruefen(); });
  setTimeout(pruefen, 5000);
  return pruefen;
}
