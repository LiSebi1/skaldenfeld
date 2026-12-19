// Vollbild (Wunsch 15.12.2026): Knopf für Browser an PC, Mac, Linux (und iPad), wo der Browser es erlaubt.
// Das iPhone kann für Webseiten kein Vollbild – dort gibt es keinen Knopf (als installierte App ist es ohnehin bildschirmfüllend).
// Esc oder ein zweiter Tipp beendet es. Beim Wechsel Weltkarte → Mission bleibt es erhalten (kein Seitenwechsel).

import { t } from "../sprache.js";

export function vollbildMoeglich(d = globalThis.document) {
  const e = d?.documentElement;
  return !!e && !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !!(e.requestFullscreen || e.webkitRequestFullscreen);
}
export function imVollbild(d = globalThis.document) { return !!(d?.fullscreenElement || d?.webkitFullscreenElement); }
export function vollbildUmschalten(d = globalThis.document) {
  try {
    if (imVollbild(d)) {
      const aus = d.exitFullscreen || d.webkitExitFullscreen;
      return Promise.resolve(aus && aus.call(d)).catch(() => {});
    }
    const e = d.documentElement, an = e.requestFullscreen || e.webkitRequestFullscreen;
    return Promise.resolve(an && an.call(e, { navigationUI: "hide" })).catch(() => {});
  } catch (_) { return Promise.resolve(); }
}

// Symbol als SVG (Ecken nach außen = Vollbild an, nach innen = beenden) – kein Schriftzeichen, das manchen Systemen fehlt
const NS = "http://www.w3.org/2000/svg";
function symbol(an) {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", "18"); s.setAttribute("height", "18"); s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", an ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5");
  p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "2.4"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round");
  s.append(p);
  return s;
}
const knoepfe = new Set();
function auffrischen() {
  const an = imVollbild();
  for (const k of knoepfe) {
    // Noch nicht eingefügte Knöpfe NICHT entfernen: der Knopf wird erzeugt, bevor er auf der Seite steht – früher fiel er
    // dabei aus der Liste und blieb ohne Symbol (leeres Feld neben dem Konto bzw. zwischen 💡 und 🔊, Meldung 18.12.2026)
    if (!k.isConnected && k.dataset.warDrin) { knoepfe.delete(k); continue; }
    if (k.isConnected) k.dataset.warDrin = "1";
    const tt = an ? t("Vollbild beenden", "Exit full screen") : t("Vollbild", "Full screen");
    k.replaceChildren(symbol(an), Object.assign(document.createElement("span"), { className: "lang", textContent: " " + tt }));
    k.title = tt + (an ? " (Esc)" : ""); k.setAttribute("aria-label", tt); k.classList.toggle("an", an);
  }
}
let gelauscht = false;
export function vollbildKnopf(klasse = "neu") {
  if (!vollbildMoeglich()) return null;
  if (!gelauscht) { gelauscht = true; for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(ev, auffrischen); }
  const k = document.createElement("button");
  k.type = "button"; k.className = klasse + " vollbild-knopf";
  k.onclick = (ev) => { ev.stopPropagation(); vollbildUmschalten().then(auffrischen); };
  knoepfe.add(k); auffrischen();
  return k;
}
