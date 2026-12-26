// Speicherplätze im Freien Spiel: sechs Plätze JE KARTE neben dem laufenden Dorf (Wunsch Sebastian 26.12.2026: auf einer anderen Karte
// sind wieder alle frei). Der Speicher wird übergeben (Browser + Konto-Abgleich).
// Bis v0.7.193 galten die sechs Plätze für alle Karten zusammen. Diese alten Einträge werden nicht umkopiert, sondern bei ihrer Karte
// unter derselben Nummer weiter gelesen; beim Überschreiben oder Löschen des Platzes verschwindet der alte Eintrag.
import { t } from "../sprache.js";
import { kartenName } from "./kriegsrat.js";
import { KARTEN, gegnerPruefen } from "./freiesspiel.js";

export const PLAETZE = 6;

const nrOk = (nr) => Number.isInteger(nr) && nr >= 1 && nr <= PLAETZE;
export function platzSchluessel(karte, nr) {
  if (!nrOk(nr) || !KARTEN.some((k) => k.id === karte)) return null;
  return "skaldenfeld-heerfahrt-frei_" + karte + "_platz" + nr;
}
export const alterSchluessel = (nr) => (nrOk(nr) ? "skaldenfeld-heerfahrt-frei_platz" + nr : null);
// Alle Schlüssel (Karten und alte Plätze) für den Abgleich mit dem Konto
export function alleSchluessel() {
  const nrn = Array.from({ length: PLAETZE }, (_, i) => i + 1);
  return [...KARTEN.flatMap((k) => nrn.map((nr) => platzSchluessel(k.id, nr))), ...nrn.map(alterSchluessel)];
}

// Eintrag unter einem Schlüssel: { name, zeit, stand, zusammen } oder null (leer, kaputt, andere Karte)
function eintrag(sp, schluessel, karte) {
  try {
    const d = JSON.parse(sp.lies(schluessel) || "null");
    if (!d || d.v !== 1 || typeof d.name !== "string" || typeof d.zeit !== "number" || typeof d.stand !== "string") return null;
    const zusammen = zusammenfassung(d.stand);
    return zusammen && zusammen.karte === karte ? { name: d.name, zeit: d.zeit, stand: d.stand, zusammen } : null;
  } catch (e) {
    return null;
  }
}
function lesen(sp, karte, nr) {
  const schluessel = platzSchluessel(karte, nr);
  return schluessel ? eintrag(sp, schluessel, karte) || eintrag(sp, alterSchluessel(nr), karte) : null;
}
function altenLoeschen(sp, karte, nr) { if (eintrag(sp, alterSchluessel(nr), karte)) sp.loesche(alterSchluessel(nr)); }

export function zusammenfassung(standText) {
  try {
    const z = JSON.parse(standText);
    if (!z || typeof z !== "object") return null;
    if (typeof z.karte !== "string" || kartenName(z.karte) === "") return null;
    if (typeof z.zeit !== "number" || !Number.isFinite(z.zeit)) return null;
    if (typeof z.siedler !== "number" || !Number.isFinite(z.siedler)) return null;
    if (!z.besitz || typeof z.besitz !== "object") return null;
    
    let gebiete = 0;
    for (const wert of Object.values(z.besitz)) {
      if (wert === "spieler") gebiete++;
    }
    
    const frei = z.frei || {};
    return {
      karte: z.karte,
      spielzeit: Math.floor(z.zeit),
      siedler: z.siedler,
      gebiete: gebiete,
      frei: {
        platz: frei.platz || 0,
        vorrat: frei.vorrat || "normal",
        bauen: frei.bauen === "aufstieg" ? "aufstieg" : "offen",
        gegner: gegnerPruefen(frei.gegner, z.karte, frei.platz || 0)
      }
    };
  } catch (e) {
    return null;
  }
}

export function nameSaeubern(name) {
  if (typeof name !== "string" || name.trim() === "") return "";
  let saubere = name.replace(/[\x00-\x1F\x7F]/g, " ").replace(/\s+/g, " ").trim();
  if (saubere.length > 30) saubere = saubere.substring(0, 30).trim();
  return saubere;
}

// Die Karte steht im Spielstand selbst
export function speichern(sp, nr, standText, name, jetzt) {
  if (!nrOk(nr)) {
    return { ok: false, grund: t("Dieser Platz ist ungültig.", "This slot is invalid.") };
  }
  
  const zusammen = zusammenfassung(standText), schluessel = zusammen && platzSchluessel(zusammen.karte, nr);
  if (!schluessel) {
    return { ok: false, grund: t("Dieser Spielstand lässt sich nicht speichern.", "This game cannot be saved.") };
  }
  
  let finalerName = nameSaeubern(name);
  if (finalerName === "") {
    finalerName = kartenName(zusammen.karte);
  }
  
  const daten = { v: 1, name: finalerName, zeit: jetzt, stand: standText };
  try {
    const text = JSON.stringify(daten);
    sp.setze(schluessel, text);
    if (sp.lies(schluessel) !== text) throw new Error("nicht angekommen");   // manche Speicher schlucken den Fehler
    altenLoeschen(sp, zusammen.karte, nr);
    return { ok: true };
  } catch (e) {
    return { ok: false, grund: t("Der Speicher ist voll.", "Storage is full.") };
  }
}

// Die sechs Plätze einer Karte
export function liste(sp, karte) {
  const ergebnis = [];
  for (let nr = 1; nr <= PLAETZE; nr++) {
    const e = lesen(sp, karte, nr);
    if (!e) {
      ergebnis.push({ nr, karte, leer: true });
      continue;
    }
    ergebnis.push({
      nr,
      leer: false,
      name: e.name,
      zeit: e.zeit,
      karte: e.zusammen.karte,
      kartenName: kartenName(e.zusammen.karte),
      spielzeit: e.zusammen.spielzeit,
      siedler: e.zusammen.siedler,
      gebiete: e.zusammen.gebiete,
      bauen: e.zusammen.frei.bauen,
      gegner: e.zusammen.frei.gegner
    });
  }
  return ergebnis;
}
// Alles Gespeicherte, nach Karten: [{ karte, name, plaetze }], die Karte „zuerst“ vorn; Karten ohne Gespeichertes fehlen
export function gespeicherteKarten(sp, zuerst = null) {
  return [...KARTEN].sort((a, b) => (b.id === zuerst) - (a.id === zuerst))
    .map((k) => ({ karte: k.id, name: kartenName(k.id), plaetze: liste(sp, k.id).filter((p) => !p.leer) })).filter((k) => k.plaetze.length);
}

export function laden(sp, karte, nr) {
  const e = lesen(sp, karte, nr);
  return e ? { karte: e.zusammen.karte, frei: e.zusammen.frei, stand: e.stand } : null;
}

export function loeschen(sp, karte, nr) {
  const schluessel = platzSchluessel(karte, nr);
  if (!schluessel) return false;
  try {
    sp.loesche(schluessel);
    altenLoeschen(sp, karte, nr);
    return true;
  } catch (e) {
    return false;
  }
}

export function freierPlatz(sp, karte) {
  const e = liste(sp, karte).find((p) => p.leer);
  return e ? e.nr : null;
}

export function zeitText(sekunden) {
  if (typeof sekunden !== "number" || !Number.isFinite(sekunden) || sekunden < 0) return "0 Min";
  const min = Math.floor(sekunden / 60);
  const h = Math.floor(min / 60);
  const m = min % 60;
  
  if (h === 0) {
    return t(`${min} Min`, `${min} min`);
  }
  
  const mStr = m < 10 ? "0" + m : "" + m;
  return t(`${h} Std ${mStr} Min`, `${h} h ${mStr} min`);
}
