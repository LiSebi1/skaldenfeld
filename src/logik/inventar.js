// Inventar-Logik: stapelbare Rohstoffe/Barren bündeln, Ausrüstung einzeln.
// Reine Funktionen auf dem inventar-Array aus SpielerDaten.

export function menge(inventar, id) {
  let summe = 0;
  for (const eintrag of inventar) {
    if (eintrag.id === id) summe += eintrag.menge;
  }
  return summe;
}

export function hatMenge(inventar, id, benoetigt) {
  return menge(inventar, id) >= benoetigt;
}

// Anzahl belegter Plätze (jeder Eintrag = ein Platz).
export function belegteSlots(inventar) { return inventar.length; }

// Passt anzahl Stück (unter Kapazität) noch rein? Stapelbares in einen vorhandenen
// Stapel geht immer; sonst braucht jedes Stück (bei nicht-stapelbar) einen Platz.
export function kannHinzufuegen(inventar, id, stapelbar, kapazitaet, anzahl = 1) {
  if (stapelbar) {
    if (inventar.some((e) => e.id === id)) return true;
    return inventar.length < kapazitaet;
  }
  return inventar.length + anzahl <= kapazitaet;
}

// Fügt anzahl Stück hinzu. stapelbar=true bündelt in einen Eintrag.
export function hinzufuegen(inventar, id, anzahl = 1, stapelbar = true) {
  if (anzahl <= 0) return inventar;
  if (stapelbar) {
    const eintrag = inventar.find((e) => e.id === id);
    if (eintrag) {
      eintrag.menge += anzahl;
      return inventar;
    }
  }
  inventar.push({ id, menge: anzahl });
  return inventar;
}

// Entfernt anzahl Stück. Gibt true zurück, wenn genug da war und entfernt wurde.
export function entfernen(inventar, id, anzahl = 1) {
  if (!hatMenge(inventar, id, anzahl)) return false;
  let rest = anzahl;
  for (let i = inventar.length - 1; i >= 0 && rest > 0; i--) {
    if (inventar[i].id !== id) continue;
    const weg = Math.min(inventar[i].menge, rest);
    inventar[i].menge -= weg;
    rest -= weg;
    if (inventar[i].menge <= 0) inventar.splice(i, 1);
  }
  return true;
}
