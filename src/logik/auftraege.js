// "Aufträge der Halle" – täglich wechselnde Aufgaben, deterministisch aus dem Datum.
// Reine Logik: Generator + Fortschritts-Meldung, testbar.

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// Deterministischer Zufall (mulberry32) aus einem Text-Seed.
export function rngAus(text) {
  let a = hashStr(text);
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Erzeugt die Tagesaufträge für ein Datum (z.B. "2026-8-29").
export function erzeugeAuftraege(datum, config) {
  const rng = rngAus("skaldenfeld-" + datum);
  const pool = [...(config.vorlagen ?? [])];
  const anzahl = Math.min(config.anzahl ?? 3, pool.length);
  const liste = [];
  for (let i = 0; i < anzahl; i++) {
    const v = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const ziel = v.min + Math.floor(rng() * (v.max - v.min + 1));
    liste.push({
      typ: v.typ, objekt: v.objekt, name: v.name, ziel,
      fortschritt: 0, erledigt: false, abgeholt: false,
      belohnung: { silber: ziel * (v.silber_pro ?? 0), xp: ziel * (v.xp_pro ?? 0), skill: v.skill ?? null },
    });
  }
  return liste;
}

// Meldet Fortschritt (z.B. typ "sammle", objekt "holz", menge 1). Erhöht passende,
// noch offene Aufträge und liefert die neu erfüllten zurück.
export function fortschrittMelden(liste, typ, objekt, menge = 1) {
  const fertig = [];
  for (const a of liste ?? []) {
    if (a.abgeholt || a.erledigt) continue;
    if (a.typ === typ && a.objekt === objekt) {
      a.fortschritt = Math.min(a.ziel, a.fortschritt + menge);
      if (a.fortschritt >= a.ziel) { a.erledigt = true; fertig.push(a); }
    }
  }
  return fertig;
}
