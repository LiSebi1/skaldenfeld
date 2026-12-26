// Freies Spiel: Fenster „Regeln des Freien Spiels“ – zeigt die Regeln als Karten.
// Nur Darstellung; die Regeltexte stehen in ../logik/freiregeln.js.
import { t } from "../sprache.js";
import { regeln } from "../logik/freiregeln.js";

function el(tag, attr = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) { if (v == null || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k);
  return e;
}

const CSS = `
#regel-fenster .k-fenster{max-width:960px;width:100%;display:flex;flex-direction:column;max-height:calc(100dvh - 32px - var(--sat,0px) - var(--sab,0px));overflow:hidden}
#regel-fenster h2{margin:0 0 12px;font:700 26px/1.1 'Grenze Gotisch',Georgia,serif;color:var(--gold)}
#regel-fenster .rf-karten{overflow:auto;flex:1 1 auto;min-height:0;display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 270px), 1fr));gap:12px;padding-bottom:8px}
#regel-fenster .rf-karte{background:rgba(0,0,0,.28);border:1px solid rgba(240,231,214,.16);border-radius:12px;padding:12px 14px}
#regel-fenster .rf-karte.an{border-color:#8fd3f4}
#regel-fenster .rf-kopf{display:flex;align-items:center;gap:9px}
#regel-fenster .rf-icon{font-size:20px;line-height:1}
#regel-fenster .rf-karte h3{margin:0;font:700 20px/1.2 'Grenze Gotisch',Georgia,serif;color:var(--gold);text-transform:none;letter-spacing:0}
#regel-fenster .rf-karte ul{list-style:none;padding:0;margin:8px 0 0;font-size:15px;line-height:1.4;color:#f0e7d6}
#regel-fenster .rf-karte li{position:relative;padding-left:14px;margin-bottom:6px}
#regel-fenster .rf-karte li::before{content:'';position:absolute;left:1px;top:.55em;width:5px;height:5px;border-radius:50%;background:var(--gold)}
#regel-fenster .k-knoepfe{position:static;display:flex;justify-content:flex-end;margin-top:12px;flex-shrink:0}`;

// { bereich: null | id (Karte hervorheben und scrollen), onZu() }
export function zeigeRegeln({ bereich = null, onZu } = {}) {
  document.getElementById("regel-fenster")?.remove();
  if (!document.getElementById("regel-css")) document.head.append(el("style", { id: "regel-css" }, CSS));
  const titel = t("So geht das Freie Spiel", "How free play works");
  const vorher = document.activeElement;
  const daten = regeln();
  
  // Tastatur-Handler: Escape schließt, Leertaste wird blockiert
  const taste = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); zu(); }
    if (e.code === "Space") { e.stopPropagation(); }
  };
  const blockLeertaste = (e) => { if (e.code === "Space") e.stopPropagation(); };

  const karten = daten.map((r) => el("section", { class: "rf-karte", "data-regel": r.id },
    el("div", { class: "rf-kopf" }, el("span", { class: "rf-icon", "aria-hidden": "true" }, r.icon), el("h3", {}, r.titel)),
    el("ul", {}, r.punkte.map((p) => el("li", {}, p)))
  ));

  const knopf = el("button", { type: "button", class: "k-knopf", onclick: () => zu() }, t("Verstanden", "Got it"));
  
  const fenster = el("div", { id: "regel-fenster", class: "k-overlay", role: "dialog", "aria-modal": "true", "aria-label": titel, onclick: (e) => { if (e.target === fenster) zu(); } },
    el("div", { class: "k-fenster" }, el("h2", {}, titel), el("div", { class: "rf-karten" }, karten),
      el("div", { class: "k-knoepfe" }, knopf)));

  function zu() {
    document.removeEventListener("keydown", taste, true);
    document.removeEventListener("keyup", blockLeertaste, true);
    fenster.remove();
    vorher?.focus?.({ preventScroll: true });
    onZu?.();
  }

  document.body.append(fenster);
  document.addEventListener("keydown", taste, true);
  document.addEventListener("keyup", blockLeertaste, true);
  
  // Fokus setzen und ggf. Karte hervorheben
  knopf.focus({ preventScroll: true });
  if (bereich) {
    const karte = fenster.querySelector(`[data-regel="${bereich}"]`);
    if (karte) {
      karte.classList.add("an");
      karte.scrollIntoView({ block: "nearest" });
    }
  }
  return fenster;
}
