// Schneefall in der Julzeit (reine Logik, ohne DOM): wie viele Flocken, wo sie starten, wie sie sich bewegen.
// Die Zeichnung steht in ../darstellung/schnee.js. Wenige Flocken auf EINEM Canvas, damit auch schwache iPads nicht ins Stocken kommen.
export const FLOCKEN_MIN = 24, FLOCKEN_MAX = 110, FLOCKEN_PRO_MIO_PIXEL = 55;

// Anzahl Flocken je Fläche (Pixel): Handy wenige, großer Bildschirm mehr, nie unter MIN und nie über MAX
export function flockenAnzahl(breite, hoehe) {
  const flaeche = Math.max(0, Number(breite) || 0) * Math.max(0, Number(hoehe) || 0);
  const n = Math.round((flaeche / 1e6) * FLOCKEN_PRO_MIO_PIXEL);
  return Math.max(FLOCKEN_MIN, Math.min(FLOCKEN_MAX, n));
}

// Eine Flocke mit festen Zufallswerten r() in 0..1 (x, y in 0..1 der Fläche): Größe 1,3..4 px, kleine fallen langsamer und blasser
export function neueFlocke(r) {
  const tief = r();   // 0 = weit hinten (klein, langsam), 1 = vorne
  return { x: r(), y: r(), radius: 1.3 + tief * 2.7, fall: 14 + tief * 26, wehen: 6 + r() * 10, phase: r() * 6.2832, deckkraft: 0.4 + tief * 0.45 };
}

// Flocke um dt Sekunden weiterbewegen; unten raus = oben wieder rein, seitlich umlaufend. Liefert die Flocke (verändert).
export function flockeWeiter(f, dt, breite, hoehe, zeit) {
  const h = Math.max(1, hoehe), b = Math.max(1, breite);
  f.y += (f.fall * dt) / h;
  f.x += ((Math.sin(zeit * 0.6 + f.phase) * f.wehen + 4) * dt) / b;   // leichtes Wehen, im Mittel etwas nach rechts
  if (f.y > 1.02) { f.y -= 1.04; }
  if (f.x > 1.02) f.x -= 1.04; else if (f.x < -0.02) f.x += 1.04;
  return f;
}
