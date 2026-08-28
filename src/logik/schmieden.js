// Schmieden: datengetrieben aus rezepte.json (Briefing Kap. 6).
// Prüft Bedingungen + Zutaten und stellt her. Reine Logik – Daten werden übergeben.

import * as Inv from "./inventar.js";
import { erfahrungGeben } from "./skills.js";

// Warum kann ein Rezept (noch) nicht hergestellt werden? null = alles ok.
export function pruefen(spieler, rezept, gegenstaende) {
  // Bedingungen (Skill-Level)
  for (const [skillId, minLevel] of Object.entries(rezept.bedingungen ?? {})) {
    if (spieler.skillLevel(skillId) < minLevel) {
      return { ok: false, grund: "level", skill: skillId, benoetigt: minLevel };
    }
  }
  // Zutaten
  for (const [zutat, anzahl] of Object.entries(rezept.zutaten ?? {})) {
    if (!Inv.hatMenge(spieler.inventar, zutat, anzahl)) {
      return { ok: false, grund: "zutat", zutat, benoetigt: anzahl, vorhanden: Inv.menge(spieler.inventar, zutat) };
    }
  }
  return { ok: true };
}

// Stellt das Rezept her: zieht Zutaten ab, legt Ergebnis ins Inventar, gibt Schmiede-XP.
// Liefert { ok, ergebnis, skill_ereignis } oder { ok:false, ... } bei Fehlschlag.
export function herstellen(spieler, rezept, gegenstaende) {
  const check = pruefen(spieler, rezept, gegenstaende);
  if (!check.ok) return check;

  for (const [zutat, anzahl] of Object.entries(rezept.zutaten ?? {})) {
    Inv.entfernen(spieler.inventar, zutat, anzahl);
  }

  const def = gegenstaende[rezept.ergebnis] ?? {};
  const stapelbar = def.stapelbar ?? true;
  Inv.hinzufuegen(spieler.inventar, rezept.ergebnis, rezept.menge ?? 1, stapelbar);

  const skill_ereignis = erfahrungGeben(spieler, "schmieden", rezept.erfahrung ?? 0);
  return { ok: true, ergebnis: rezept.ergebnis, menge: rezept.menge ?? 1, skill_ereignis };
}
