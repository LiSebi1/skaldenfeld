// Atmosphäre einer Mission (rein optisch, ändert keine Spielregel): ziehender Nebel über Wasser und Küste.
// Einschalten in den Missionsdaten (kampagne.json): "atmosphaere": { "nebel": { "dichte": 0.5, "duenn": 0.18, "duenn_bei": "hafenmarkt", "richtung": "ost", "tempo": 1 } }
//   dichte = Deckkraft 0..1 am Anfang, duenn = Deckkraft, sobald der Spieler das Gebiet duenn_bei besitzt (fehlt = bleibt gleich),
//   richtung = wohin die Schwaden ziehen, tempo = Driftfaktor. Nebel verdeckt nichts wirklich (reines Overlay, nicht anklickbar, kein Kriegsnebel).
// Die Zeichnung steht in ../darstellung/nebel.js, die Drift (feste Bahnen) in filmszene.js (nebelDrift), damit Film und Spiel gleich aussehen.
import { NEBEL_RICHTUNGEN } from "./filmszene.js";

export const NEBEL_MAX = 0.6;   // so dicht darf der Spiel-Nebel höchstens werden (Bedienung und Karte bleiben gut sichtbar)

// Nebel-Einstellung der Mission, bereinigt (oder null = kein Nebel)
export function nebelEinstellung(mission) {
  const n = mission?.atmosphaere?.nebel;
  if (!n || typeof n !== "object") return null;
  const zahl = (v, d) => (typeof v === "number" && Number.isFinite(v) ? v : d), k = (v) => Math.max(0, Math.min(NEBEL_MAX, v));
  const dichte = k(zahl(n.dichte, 0.4));
  return { dichte, duenn: k(zahl(n.duenn, dichte)), duenn_bei: typeof n.duenn_bei === "string" ? n.duenn_bei : null, richtung: NEBEL_RICHTUNGEN.includes(n.richtung) ? n.richtung : "ost", tempo: Math.max(0, Math.min(3, zahl(n.tempo, 1))) };
}
// Ziel-Deckkraft jetzt: dünner, sobald das Gebiet duenn_bei dem Spieler gehört
export function nebelZiel(cfg, zustand) {
  if (!cfg) return 0;
  return cfg.duenn_bei && zustand?.besitz?.[cfg.duenn_bei] === "spieler" ? cfg.duenn : cfg.dichte;
}
// sanft angleichen (Sekunden dt vergangen, Übergang dauert etwa sek Sekunden)
export function nebelAngleichen(jetzt, ziel, dt, sek = 6) {
  const schritt = Math.max(0, dt) / Math.max(0.1, sek) * Math.max(Math.abs(ziel - jetzt), 0.05) * 2;
  return jetzt < ziel ? Math.min(ziel, jetzt + schritt) : Math.max(ziel, jetzt - schritt);
}
