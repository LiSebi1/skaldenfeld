// Regel 2 aus dem Briefing (Kap. 8): ALLE Spielerdaten leben in EINEM
// serialisierbaren Objekt – nicht verteilt in der Spiellogik. So kann später
// ein Server dahinter, ohne alles umzuschreiben.

import { levelAusErfahrung } from "./levelkurve.js";

export class SpielerDaten {
  constructor() {
    // skills: { "bergbau": { erfahrung: 4300 } }  -> Level wird berechnet, nicht gespeichert.
    this.skills = {};
    // inventar: [ { id: "holz", menge: 12 }, { id: "kupferschwert", menge: 1 } ]
    this.inventar = [];
    // position: aktueller Ort-Schlüssel aus der Kartendatei.
    this.position = "espenhain";
    // quests: { "abenteuer_aschwolf": { aktiver_schritt: 4, zaehler: { erkunde: 2 } } }
    this.quests = {};
    // ausruestung: { waffe: "kupferschwert" }
    this.ausruestung = {};
    // knoten: veränderlicher Abbau-/Respawn-Stand je Knoten, z.B.
    // { "10,11": { rest: 3 } }  oder erschöpft: { "10,11": { ab: <ms>, dauer: <ms> } }
    this.knoten = {};
    // silber: Währung; tagesauftraege: { tag: "2026-8-29", liste: [...] }
    this.silber = 0;
    this.tagesauftraege = { tag: null, liste: [] };
    // fortschritt: Langzeit-Zähler für Freischaltungen (z.B. Gebiete):
    // { besiegt: { frostkriecher: 12 }, auftraege: 4 }
    this.fortschritt = { besiegt: {}, auftraege: 0, story: 0 };
  }

  // Aktuelles Level eines Skills (aus der Erfahrung abgeleitet).
  skillLevel(skillId) {
    const s = this.skills[skillId];
    return s ? levelAusErfahrung(s.erfahrung) : 1;
  }

  skillErfahrung(skillId) {
    const s = this.skills[skillId];
    return s ? s.erfahrung : 0;
  }

  // --- Serialisierung: ein sauberes JSON-Objekt rein und raus. ---

  toJSON() {
    return {
      skills: this.skills,
      inventar: this.inventar,
      position: this.position,
      quests: this.quests,
      ausruestung: this.ausruestung,
      knoten: this.knoten,
      silber: this.silber,
      tagesauftraege: this.tagesauftraege,
      fortschritt: this.fortschritt,
    };
  }

  static fromJSON(obj) {
    const s = new SpielerDaten();
    if (!obj) return s;
    s.skills = obj.skills ?? {};
    s.inventar = obj.inventar ?? [];
    s.position = obj.position ?? "espenhain";
    s.quests = obj.quests ?? {};
    s.ausruestung = obj.ausruestung ?? {};
    s.knoten = obj.knoten ?? {};
    s.silber = obj.silber ?? 0;
    s.tagesauftraege = obj.tagesauftraege ?? { tag: null, liste: [] };
    s.fortschritt = obj.fortschritt ?? { besiegt: {}, auftraege: 0 };
    if (!s.fortschritt.besiegt) s.fortschritt.besiegt = {};
    if (typeof s.fortschritt.auftraege !== "number") s.fortschritt.auftraege = 0;
    if (typeof s.fortschritt.story !== "number") s.fortschritt.story = 0;
    return s;
  }
}
