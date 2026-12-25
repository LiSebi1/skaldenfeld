// Speicherplätze im Freien Spiel: sechs Plätze neben dem laufenden Dorf je Karte. Der Speicher wird übergeben (Browser + Konto-Abgleich).
import { t } from "../sprache.js";
import { kartenName } from "./kriegsrat.js";

export const PLAETZE = 6;

export function platzSchluessel(nr) {
  if (nr < 1 || nr > PLAETZE || !Number.isInteger(nr)) return null;
  return "skaldenfeld-heerfahrt-frei_platz" + nr;
}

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
        bauen: frei.bauen === "aufstieg" ? "aufstieg" : "offen"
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

export function speichern(sp, nr, standText, name, jetzt) {
  const schluessel = platzSchluessel(nr);
  if (!schluessel) {
    return { ok: false, grund: t("Dieser Platz ist ungültig.", "This slot is invalid.") };
  }
  
  const zusammen = zusammenfassung(standText);
  if (!zusammen) {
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
    return { ok: true };
  } catch (e) {
    return { ok: false, grund: t("Der Speicher ist voll.", "Storage is full.") };
  }
}

export function liste(sp) {
  const ergebnis = [];
  for (let nr = 1; nr <= PLAETZE; nr++) {
    const schluessel = platzSchluessel(nr);
    let text = null;
    try {
      text = sp.lies(schluessel);
    } catch (e) {
      text = null;
    }
    
    if (!text) {
      ergebnis.push({ nr, leer: true });
      continue;
    }
    
    try {
      const daten = JSON.parse(text);
      if (!daten || daten.v !== 1 || typeof daten.name !== "string" || typeof daten.zeit !== "number" || typeof daten.stand !== "string") {
        ergebnis.push({ nr, leer: true });
        continue;
      }
      
      const zusammen = zusammenfassung(daten.stand);
      if (!zusammen) {
        ergebnis.push({ nr, leer: true });
        continue;
      }
      
      ergebnis.push({
        nr,
        leer: false,
        name: daten.name,
        zeit: daten.zeit,
        karte: zusammen.karte,
        kartenName: kartenName(zusammen.karte),
        spielzeit: zusammen.spielzeit,
        siedler: zusammen.siedler,
        gebiete: zusammen.gebiete,
        bauen: zusammen.frei.bauen
      });
    } catch (e) {
      ergebnis.push({ nr, leer: true });
    }
  }
  return ergebnis;
}

export function laden(sp, nr) {
  const schluessel = platzSchluessel(nr);
  if (!schluessel) return null;
  
  let text = null;
  try {
    text = sp.lies(schluessel);
  } catch (e) {
    return null;
  }
  
  if (!text) return null;
  
  try {
    const daten = JSON.parse(text);
    if (!daten || daten.v !== 1 || typeof daten.stand !== "string") return null;
    
    const zusammen = zusammenfassung(daten.stand);
    if (!zusammen) return null;
    
    return {
      karte: zusammen.karte,
      frei: zusammen.frei,
      stand: daten.stand
    };
  } catch (e) {
    return null;
  }
}

export function loeschen(sp, nr) {
  const schluessel = platzSchluessel(nr);
  if (!schluessel) return false;
  try {
    sp.loesche(schluessel);
    return true;
  } catch (e) {
    return false;
  }
}

export function freierPlatz(sp) {
  const eintraege = liste(sp);
  for (const e of eintraege) {
    if (e.leer) return e.nr;
  }
  return null;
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
