// Sprache von Skaldenfeld: "de" (Standard) oder "en".
// Wahl (Wunsch Sebastian 19.12.2026 „automatisch + Umschalter“):
//   1. ?lang=de|en in der Adresse (wird gemerkt, z. B. vom „Play now“ der englischen Website)
//   2. gemerkte Wahl (localStorage „skaldenfeld-sprache“, gesetzt über den Umschalter)
//   3. Browser-Sprache: beginnt eine der bevorzugten Sprachen mit „de“ → Deutsch, sonst Englisch
// In Node (Tests) ohne Browser: Deutsch. Tests können mit spracheFestlegen("en") umschalten.
// Umschalten im Spiel lädt die Seite neu – Texte, die beim Laden eines Moduls gebaut werden, dürfen daher fest sein.
//
// Gebrauch:
//   import { t, tx, SPRACHE } from "../sprache.js";
//   t("Bauen", "Build")                          – Text direkt im Code, englisch daneben
//   t(`${n} Siedler`, `${n} settlers`)            – mit Werten (zur Laufzeit aufrufen, nicht vorab)
//   tx(gebaeude, "name")                          – Daten-JSON: nimmt name_en, wenn Englisch und vorhanden, sonst name
//   zahl(1234.5)                                  – Zahl im Format der Sprache (1.234,5 bzw. 1,234.5)
export const SPRACHEN = ["de", "en"];
export const SPRACH_SCHLUESSEL = "skaldenfeld-sprache";

function ermitteln() {
  try {
    if (typeof location !== "undefined") {
      const q = new URLSearchParams(location.search).get("lang");
      if (SPRACHEN.includes(q)) { try { localStorage.setItem(SPRACH_SCHLUESSEL, q); } catch (_) { /* privat */ } return q; }
    }
    if (typeof localStorage !== "undefined") {
      const g = localStorage.getItem(SPRACH_SCHLUESSEL);
      if (SPRACHEN.includes(g)) return g;
    }
    if (typeof navigator !== "undefined") {
      const liste = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""]).map((s) => String(s).toLowerCase());
      return liste.some((s) => s.startsWith("de")) ? "de" : "en";
    }
  } catch (_) { /* egal: Deutsch */ }
  return "de";
}

export let SPRACHE = ermitteln();
if (typeof document !== "undefined" && document.documentElement) document.documentElement.lang = SPRACHE;

export const istEnglisch = () => SPRACHE === "en";
export const t = (de, en) => (SPRACHE === "en" && en != null ? en : de);
export const tx = (obj, feld) => (obj == null ? undefined : SPRACHE === "en" && obj[feld + "_en"] != null ? obj[feld + "_en"] : obj[feld]);
export const zahl = (n, opts) => Number(n).toLocaleString(SPRACHE === "en" ? "en-GB" : "de-AT", opts);
export const gebietsschema = () => (SPRACHE === "en" ? "en-GB" : "de-AT");

// Umschalter: merken und Seite neu laden (ohne ?lang, damit die Wahl gilt)
export function spracheSetzen(s) {
  if (!SPRACHEN.includes(s)) return;
  try { localStorage.setItem(SPRACH_SCHLUESSEL, s); } catch (_) { /* privat */ }
  if (typeof location !== "undefined") {
    const u = new URL(location.href); u.searchParams.delete("lang");
    location.replace(u.toString());
  }
}
// Nur für Tests (Node): Sprache festlegen, ohne etwas zu speichern
export function spracheFestlegen(s) { if (SPRACHEN.includes(s)) SPRACHE = s; }
