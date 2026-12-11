// Story-Gerüst "Glut unter dem Frost" — reine Logik (keine DOM/Grafik), damit testbar.
// Jeder Schritt hat eine pruef(z)-Bedingung auf einen Zustands-Schnappschuss z (aus spiel.js gefüllt).
// Der Fortschritt ist die Anzahl abgeschlossener Schritte (spieler.fortschritt.story).

export const KAPITEL = [
  { akt: 1, id: "kohle",     titel: "Ankunft in Espenhain", ziel: "Schwele Holzkohle im Meiler (Köhlern).",            pruef: (z) => z.koehlern > 0 },
  { akt: 1, id: "barren",    titel: "Das erste Metall",     ziel: "Bau Kupfererz ab und schmilz einen Barren.",        pruef: (z) => z.schmelzen > 0 },
  { akt: 1, id: "klinge",    titel: "Entfache die Esse",    ziel: "Schmiede deine erste Klinge.",                       pruef: (z) => z.schmieden > 0 },
  { akt: 2, id: "grauklamm", titel: "Ruf der Grauklamm",    ziel: "Reise in die Grauklamm.",                            pruef: (z) => !!z.grauklamm },
  { akt: 2, id: "frost",     titel: "Der kriechende Frost", ziel: "Besiege 8 Frostkriecher.",                           pruef: (z) => (z.frostkriecher || 0) >= 8 },
  { akt: 3, id: "mooswehr",  titel: "Die steigende Wehr",   ziel: "Reise nach Mooswehr.",                               pruef: (z) => !!z.mooswehr },
  { akt: 3, id: "siegel",    titel: "Der Preis des Feuers", ziel: "Öffne das Siegel zum Gluttal.",                      pruef: (z) => !!z.gluttalFrei },
  { akt: 4, id: "urglut",    titel: "Die Urglut",           ziel: "Erbeute einen Glutkern von einem Glutgeist.",        pruef: (z) => (z.glutgeist || 0) >= 1 },
];

export function schrittIndex(id) { return KAPITEL.findIndex((k) => k.id === id); }

// Rückt vom bisherigen Stand aus durch alle NACHEINANDER erfüllten Schritte vor.
export function naechsterStand(z, erledigt) {
  let n = Math.max(0, Math.min(KAPITEL.length, erledigt | 0));
  while (n < KAPITEL.length && KAPITEL[n].pruef(z || {})) n++;
  return n;
}

export function aktuelles(erledigt) { return KAPITEL[erledigt | 0] || null; }
export function fertig(erledigt) { return (erledigt | 0) >= KAPITEL.length; }
// Ist der Schritt mit dieser id bereits abgeschlossen?
export function erledigtSchritt(id, erledigt) { const i = schrittIndex(id); return i >= 0 && (erledigt | 0) > i; }
