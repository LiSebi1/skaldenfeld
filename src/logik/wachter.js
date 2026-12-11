// Reiner Prüfkern für den Laufzeit-Wächter: bekommt einen Zustands-Schnappschuss
// und liefert eine Liste gefundener Probleme (leere Liste = alles gut). Keine
// DOM-/Browser-Abhängigkeit, damit die Regeln testbar bleiben.

// z: {
//   inventar: [{id, menge}], kapazitaet: number,
//   leben?, maxLeben?, kraft?, maxKraft?: number,
//   tileGueltig?: boolean   // false = Position nicht begehbar/ausserhalb der Welt
// }
export function pruefeZustand(z) {
  const probleme = [];
  if (!z || typeof z !== "object") return ["Kein Zustands-Schnappschuss"];

  const { inventar, kapazitaet } = z;
  if (!Array.isArray(inventar)) {
    probleme.push("Inventar ist kein Array");
  } else {
    if (Number.isFinite(kapazitaet) && inventar.length > kapazitaet) {
      probleme.push(`Rucksack ueberbelegt: ${inventar.length}/${kapazitaet} Plaetze`);
    }
    // Nur STAPELBARE Waren dürfen nicht doppelt vorkommen; nicht-stapelbare
    // (Erz, Holz, Waffen …) belegen bewusst je ein eigenes Feld.
    const istStapelbar = (id) => {
      const s = z.stapelbar;
      if (!s) return false;
      return typeof s.has === "function" ? s.has(id) : !!s[id];
    };
    const gesehen = new Set();
    for (const e of inventar) {
      if (!e || typeof e.id !== "string" || !e.id) { probleme.push("Inventareintrag ohne gueltige id"); continue; }
      if (!Number.isFinite(e.menge) || e.menge <= 0) probleme.push(`Ungueltige Menge bei "${e.id}": ${e.menge}`);
      if (istStapelbar(e.id)) {
        if (gesehen.has(e.id)) probleme.push(`Doppelter Stapel fuer "${e.id}" (stapelbar, sollte gebuendelt sein)`);
        gesehen.add(e.id);
      }
    }
  }

  const spanne = (wert, max, name) => {
    if (wert === undefined) return;
    if (!Number.isFinite(wert)) { probleme.push(`${name} ist keine Zahl: ${wert}`); return; }
    if (wert < 0) probleme.push(`${name} ist negativ: ${wert}`);
    if (Number.isFinite(max) && wert > max) probleme.push(`${name} ueber Maximum: ${wert}/${max}`);
  };
  spanne(z.leben, z.maxLeben, "Leben");
  spanne(z.kraft, z.maxKraft, "Kraft");

  if (z.tileGueltig === false) probleme.push("Spielerposition nicht begehbar oder ausserhalb der Welt");
  return probleme;
}
