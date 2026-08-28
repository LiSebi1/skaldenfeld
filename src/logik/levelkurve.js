// Levelkurve (Briefing Kap. 4): benötigte_erfahrung(level) = floor(100 * level^1.8)
// Reine Logik, keine Darstellung. Werte lassen sich hier zentral feinjustieren.

export const MAX_LEVEL = 99;

// Erfahrung, die man braucht, um VON diesem Level auf das nächste zu steigen.
export function benoetigteErfahrung(level) {
  return Math.floor(100 * Math.pow(level, 1.8));
}

// Gesamt-Erfahrung, die nötig ist, um ein bestimmtes Level ERREICHT zu haben.
// (Summe der Schwellen von Level 1 bis level-1.)
export function gesamtErfahrungFuerLevel(level) {
  let summe = 0;
  for (let l = 1; l < level; l++) {
    summe += benoetigteErfahrung(l);
  }
  return summe;
}

// Aktuelles Level aus der Gesamt-Erfahrung ableiten.
export function levelAusErfahrung(gesamtErfahrung) {
  let level = 1;
  while (level < MAX_LEVEL && gesamtErfahrung >= gesamtErfahrungFuerLevel(level + 1)) {
    level++;
  }
  return level;
}

// Fortschritt innerhalb des aktuellen Levels, für die Anzeige (0..1 plus Rohwerte).
export function fortschritt(gesamtErfahrung) {
  const level = levelAusErfahrung(gesamtErfahrung);
  if (level >= MAX_LEVEL) {
    return { level, im_level: 0, fuers_naechste: 0, anteil: 1 };
  }
  const basis = gesamtErfahrungFuerLevel(level);
  const naechste = gesamtErfahrungFuerLevel(level + 1);
  const im_level = gesamtErfahrung - basis;
  const fuers_naechste = naechste - basis;
  return { level, im_level, fuers_naechste, anteil: im_level / fuers_naechste };
}
