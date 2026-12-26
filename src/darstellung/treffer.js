// Antippen auf der Karte: Welches Gebäude liegt unter dem Finger? (reine Rechnung, ohne DOM – testbar)
// Gebäude ragen über ihr Bodenquadrat hinaus (Dach, Turm, Anbauten). Deshalb zählt der sichtbare Umriss als Treffer:
// ein Rechteck um den Fußpunkt (Mitte des Bauplatzes in Iso-Weltkoordinaten), so breit und hoch wie das Gebäude
// gezeichnet ist. Liegen mehrere übereinander, gewinnt das, dessen Mitte dem Finger am nächsten ist (gemeldet 26.12.2026:
// Eine Turm-Baustelle vor der Getreidefarm fing fast jeden Tipp auf die Farm ab, als immer das vordere gewann).

// Höhe über dem Fußpunkt (Iso-Pixel bei Zoom 1); Breite je Seite
export const UMRISS_HOEHE = { wachturm: 62, langhaus: 52, schmelze: 50, kriegerhalle: 46, mine: 42, eishoehle: 46, felshoehle: 44, eiszacke: 30 };
export const UMRISS_HOEHE_STANDARD = 42;
export const UMRISS_BREITE = 25;
const UNTEN = 10;   // etwas unter dem Fußpunkt (Bodenplatte)

// kandidaten: [{ cx, cy, typ, ... }] (cx/cy = Fußpunkt in Weltkoordinaten); wx/wy = angetippter Weltpunkt.
// Ergebnis: alle getroffenen, das nächste zuerst (Abstand zur Mitte des Umrisses, bezogen auf dessen Größe; gleich weit: das vordere).
export function gebaeudeListe(kandidaten, wx, wy) {
  const l = [];
  for (const k of kandidaten) {
    const hoch = UMRISS_HOEHE[k.typ] ?? UMRISS_HOEHE_STANDARD;
    if (Math.abs(wx - k.cx) > UMRISS_BREITE || wy > k.cy + UNTEN || wy < k.cy - hoch) continue;
    l.push([Math.max(Math.abs(wx - k.cx) / UMRISS_BREITE, Math.abs(wy - (k.cy - hoch / 2)) / (hoch / 2)), k]);
  }
  return l.sort((a, b) => a[0] - b[0] || b[1].cy - a[1].cy).map((x) => x[1]);
}
export const gebaeudeUnter = (kandidaten, wx, wy) => gebaeudeListe(kandidaten, wx, wy)[0] || null;

// Was wurde angetippt? kandidaten = Gebäude in der Nähe und höchstens eine Kachel { kachel: true, leer }.
// Ein LEERER Bauplatz, genau auf seiner Kachel getroffen, gewinnt immer: er hat sonst keine andere Stelle zum Antippen. Der (rechteckige) Umriss
// eines Hauses davor reichte bis über den Platz dahinter – der war damit nie zu bebauen (gemeldet 25.12.2026, Nordhain Platz 5).
// gewaehlt { id, nr } = was gerade ausgewählt ist: Ein weiterer Tipp auf dieselbe Stelle wählt das nächste, das dort noch liegt.
export function trefferWahl(kandidaten, wx, wy, gewaehlt = null) {
  const kachel = kandidaten.find((c) => c.kachel), l = gebaeudeListe(kandidaten.filter((c) => !c.kachel), wx, wy);
  const gleich = (a, b) => !!a && !!b && a.id === b.id && a.nr === b.nr;
  const erst = kachel && (kachel.leer || !l[0] || kachel.cy >= l[0].cy) ? kachel : l[0] || null;
  if (!erst || !gewaehlt) return erst;
  const folge = [erst, ...l.filter((k) => !gleich(k, erst))], i = folge.findIndex((k) => gleich(k, gewaehlt));
  return i < 0 ? erst : folge[(i + 1) % folge.length];
}
