import { test, gleich, wahr } from "./pruef.js";
import { speicherName, doerferTrennen, alleSpeicherNamen, KARTEN } from "../src/logik/freiesspiel.js";

console.log("Freies Spiel, zwei Dörfer je Karte (tests/zwei-doerfer.test.js):");

// Helper: Simple Map-based storage
class TestSpeicher {
  constructor(data = {}) {
    this.map = new Map(Object.entries(data));
  }
  lies(name) {
    return this.map.has(name) ? this.map.get(name) : null;
  }
  setze(name, text) {
    this.map.set(name, text);
  }
  loesche(name) {
    this.map.delete(name);
  }
}

// 1. Check names
test("Namen sind verschieden und 'offen' korrekt", () => {
  const aOffen = { karte: "zwillingsufer", bauen: "offen" };
  const aAufstieg = { karte: "zwillingsufer", bauen: "aufstieg" };
  const nOffen = speicherName(aOffen);
  const nAufstieg = speicherName(aAufstieg);
  
  wahr(nOffen !== nAufstieg, "Namen müssen verschieden sein");
  gleich(nOffen, "skaldenfeld-heerfahrt-zwillingsufer", "Offener Name muss unverändert sein");
  
  // Without 'bauen' property, should default to 'offen' behavior
  const aOhneBauen = { karte: "zwillingsufer" };
  gleich(speicherName(aOhneBauen), nOffen, "Ohne bauen wie 'offen'");
});

// 2. Migration: Move Aufstieg village
test("Umzug eines Aufstiegs-Dorfs", () => {
  const alterName = "skaldenfeld-heerfahrt-zwillingsufer";
  const neuerName = "skaldenfeld-heerfahrt-zwillingsufer_aufstieg";
  
  const alterInhalt = JSON.stringify({ aufstieg: { level: 1 }, offen: { level: 2 } });
  const sp = new TestSpeicher({ [alterName]: alterInhalt });
  
  const ergebnis = doerferTrennen(sp);
  
  wahr(ergebnis.includes("zwillingsufer"), "Karte sollte umgezogen sein");
  gleich(sp.lies(neuerName), alterInhalt, "Neuer Platz sollte Inhalt haben");
  gleich(sp.lies(alterName), null, "Alter Platz sollte leer sein");
});

// 3. Migration: Normal village stays
test("Normales Dorf bleibt", () => {
  const alterName = "skaldenfeld-heerfahrt-zwillingsufer";
  const neuerName = "skaldenfeld-heerfahrt-zwillingsufer_aufstieg";
  
  const alterInhalt = JSON.stringify({ offen: { level: 2 } }); // No 'aufstieg' key
  const sp = new TestSpeicher({ [alterName]: alterInhalt });
  
  const ergebnis = doerferTrennen(sp);
  
  wahr(!ergebnis.includes("zwillingsufer"), "Karte sollte NICHT umgezogen sein");
  gleich(sp.lies(alterName), alterInhalt, "Alter Platz sollte Inhalt behalten");
  gleich(sp.lies(neuerName), null, "Neuer Platz sollte leer sein");
});

// 4. Migration: New place occupied, old stays
test("Belegter neuer Platz bleibt, altes bleibt auch", () => {
  const alterName = "skaldenfeld-heerfahrt-zwillingsufer";
  const neuerName = "skaldenfeld-heerfahrt-zwillingsufer_aufstieg";
  
  const alterInhalt = JSON.stringify({ aufstieg: { level: 1 } });
  const neuerInhalt = JSON.stringify({ aufstieg: { level: 99 } });
  
  const sp = new TestSpeicher({ [alterName]: alterInhalt, [neuerName]: neuerInhalt });
  
  const ergebnis = doerferTrennen(sp);
  
  wahr(!ergebnis.includes("zwillingsufer"), "Karte sollte NICHT umgezogen sein");
  gleich(sp.lies(alterName), alterInhalt, "Alter Platz sollte Inhalt behalten");
  gleich(sp.lies(neuerName), neuerInhalt, "Neuer Platz sollte Inhalt behalten");
});

// 5. Migration: Broken JSON
test("Kaputtes JSON", () => {
  const alterName = "skaldenfeld-heerfahrt-zwillingsufer";
  const neuerName = "skaldenfeld-heerfahrt-zwillingsufer_aufstieg";
  
  const sp = new TestSpeicher({ [alterName]: "{ kaputt" });
  
  const ergebnis = doerferTrennen(sp);
  
  wahr(!ergebnis.includes("zwillingsufer"), "Karte sollte NICHT umgezogen sein");
  gleich(sp.lies(alterName), "{ kaputt", "Alter Platz sollte Inhalt behalten");
  gleich(sp.lies(neuerName), null, "Neuer Platz sollte leer sein");
});

// 6. Migration: Storage fails on setze
test("Speicher wirft bei setze", () => {
  const alterName = "skaldenfeld-heerfahrt-zwillingsufer";
  const neuerName = "skaldenfeld-heerfahrt-zwillingsufer_aufstieg";
  
  const alterInhalt = JSON.stringify({ aufstieg: { level: 1 } });
  
  class FehlenderSpeicher extends TestSpeicher {
    setze(name, text) {
      throw new Error("Speicherfehler");
    }
  }
  
  const sp = new FehlenderSpeicher({ [alterName]: alterInhalt });
  
  const ergebnis = doerferTrennen(sp);
  
  wahr(!ergebnis.includes("zwillingsufer"), "Karte sollte NICHT umgezogen sein");
  gleich(sp.lies(alterName), alterInhalt, "Altes Dorf darf NICHT gelöscht werden");
});

// 7. Migration: Storage throws on lies
test("Speicher wirft bei lies", () => {
  const alterName = "skaldenfeld-heerfahrt-zwillingsufer";
  const neuerName = "skaldenfeld-heerfahrt-zwillingsufer_aufstieg";
  
  class WerfenderSpeicher extends TestSpeicher {
    lies(name) {
      throw new Error("Lesefehler");
    }
  }
  
  const sp = new WerfenderSpeicher({});
  
  const ergebnis = doerferTrennen(sp);
  
  wahr(Array.isArray(ergebnis), "Rückgabe muss Array sein");
  wahr(ergebnis.length === 0, "Keine Karten umgezogen");
});

// 8. Migration: Second call changes nothing
test("Zweiter Aufruf ändert nichts", () => {
  const alterName = "skaldenfeld-heerfahrt-zwillingsufer";
  const neuerName = "skaldenfeld-heerfahrt-zwillingsufer_aufstieg";
  
  const alterInhalt = JSON.stringify({ aufstieg: { level: 1 } });
  const sp = new TestSpeicher({ [alterName]: alterInhalt });
  
  doerferTrennen(sp);
  
  const sp2 = new TestSpeicher({ [neuerName]: alterInhalt });
  const ergebnis2 = doerferTrennen(sp2);
  
  wahr(ergebnis2.length === 0, "Zweiter Aufruf sollte nichts ändern");
  gleich(sp2.lies(neuerName), alterInhalt, "Inhalt bleibt erhalten");
});

// 9. alleSpeicherNamen
test("alleSpeicherNamen hat 12 verschiedene Namen", () => {
  const namen = alleSpeicherNamen();
  
  wahr(namen.length === 12, "Muss 12 Namen haben");
  
  const unique = new Set(namen);
  wahr(unique.size === 12, "Alle Namen müssen verschieden sein");
  
  // Check order: je Karte offen, aufstieg, dann beide gegen einen Gegner
  const erwartete = [];
  for (const k of KARTEN) {
    erwartete.push("skaldenfeld-heerfahrt-" + k.id);
    erwartete.push("skaldenfeld-heerfahrt-" + k.id + "_aufstieg");
    erwartete.push("skaldenfeld-heerfahrt-" + k.id + "_gegner");
    erwartete.push("skaldenfeld-heerfahrt-" + k.id + "_aufstieg_gegner");
  }
  
  gleich(namen, erwartete, "Reihenfolge muss stimmen");
});
