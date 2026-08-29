// Echtzeit-Hitze-/Glut-Simulation für Schmelzofen & Schmiede (Design-Handoff).
// Reine Logik, testbar. TAKT = feste Schrittweite in Sekunden.

export const TAKT = 0.12;
export const GLUT_PRO_KOHLE = 11;

// Zielhitze aus dem Glutbett. Schmelzofen: 700 + glut*15 (bis 2200).
export function zielHitze(glut, tMin, tMax, faktor) {
  return Math.min(tMax, tMin + glut * faktor);
}

// Ein Simulationsschritt (verändert und liefert state {temp, glut}).
// params: { tMin, tMax, faktor, laeuft, abkuehlTempo }
export function hitzeTick(state, params) {
  const abk = params.abkuehlTempo ?? 1;
  const ziel = zielHitze(state.glut, params.tMin, params.tMax, params.faktor);
  // Glutbett brennt ab – während eines Laufs schneller.
  const brand = (0.26 + (params.laeuft ? 0.5 : 0)) * abk;
  state.glut = Math.max(0, state.glut - brand * TAKT);
  // Aufheizen schnell, Abkühlen langsam.
  const rate = ziel > state.temp ? 0.075 : (params.laeuft ? 0.010 : 0.0035) * abk;
  let t = state.temp + (ziel - state.temp) * rate * (TAKT / 0.12);
  if (Math.abs(ziel - t) < 1) t = ziel;         // snappt auf das Ziel
  state.temp = t;
  return state;
}

// Kohle einwerfen: hebt das Glutbett (gedeckelt auf 100). Liefert die verbrauchte
// Kohlemenge (0 = zu wenig Kohle vorhanden, nichts passiert).
export function kohleEinwerfen(state, kohleVorhanden, kohleProWurf = 3, glutProKohle = GLUT_PRO_KOHLE) {
  if (kohleVorhanden < kohleProWurf) return 0;
  state.glut = Math.min(100, state.glut + kohleProWurf * glutProKohle);
  return kohleProWurf;
}

// Trend-Text fürs UI.
export function trend(temp, ziel) {
  if (ziel - temp > 6) return "Hitze steigt";
  if (temp - ziel > 6) return "kühlt ab";
  return "hält";
}
