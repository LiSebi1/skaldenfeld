// Skill-Fortschritt: Erfahrung geben und Levelaufstiege erkennen.
// Reine Logik – meldet Ereignisse zurück, kümmert sich NICHT um Anzeige.

import { levelAusErfahrung } from "./levelkurve.js";

// Gibt einem Skill Erfahrung. Liefert ein Ereignis-Objekt für die UI:
// { skill, gewonnen, level_vorher, level_nachher, aufgestiegen }
export function erfahrungGeben(spieler, skillId, gewonnen) {
  if (gewonnen <= 0) {
    const level = spieler.skillLevel(skillId);
    return { skill: skillId, gewonnen: 0, level_vorher: level, level_nachher: level, aufgestiegen: false };
  }
  if (!spieler.skills[skillId]) spieler.skills[skillId] = { erfahrung: 0 };

  const level_vorher = levelAusErfahrung(spieler.skills[skillId].erfahrung);
  spieler.skills[skillId].erfahrung += gewonnen;
  const level_nachher = levelAusErfahrung(spieler.skills[skillId].erfahrung);

  return {
    skill: skillId,
    gewonnen,
    level_vorher,
    level_nachher,
    aufgestiegen: level_nachher > level_vorher,
  };
}
