// Antippen auf der Karte: Welches Gebäude liegt unter dem Finger? (reine Rechnung, ohne DOM – testbar)
// Gebäude ragen über ihr Bodenquadrat hinaus (Dach, Turm, Anbauten). Deshalb zählt der sichtbare Umriss als Treffer:
// ein Rechteck um den Fußpunkt (Mitte des Bauplatzes in Iso-Weltkoordinaten), so breit und hoch wie das Gebäude
// gezeichnet ist. Liegen mehrere übereinander, gewinnt das vordere (größeres y = näher am Betrachter).

// Höhe über dem Fußpunkt (Iso-Pixel bei Zoom 1); Breite je Seite
export const UMRISS_HOEHE = { wachturm: 62, langhaus: 52, schmelze: 50, kriegerhalle: 46, mine: 42, eishoehle: 46, felshoehle: 44, eiszacke: 30 };
export const UMRISS_HOEHE_STANDARD = 42;
export const UMRISS_BREITE = 25;
const UNTEN = 10;   // etwas unter dem Fußpunkt (Bodenplatte)

// kandidaten: [{ cx, cy, typ, ... }] (cx/cy = Fußpunkt in Weltkoordinaten); wx/wy = angetippter Weltpunkt.
// Ergebnis: der vorderste getroffene Kandidat oder null.
export function gebaeudeUnter(kandidaten, wx, wy) {
  let best = null;
  for (const k of kandidaten) {
    const hoch = UMRISS_HOEHE[k.typ] ?? UMRISS_HOEHE_STANDARD;
    if (Math.abs(wx - k.cx) > UMRISS_BREITE || wy > k.cy + UNTEN || wy < k.cy - hoch) continue;
    if (!best || k.cy > best.cy) best = k;
  }
  return best;
}
