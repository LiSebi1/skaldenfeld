// Fit-Kamera: berechnet Skalierung und Versatz, damit die Karte (mapW×mapH)
// vollständig und zentriert in ein Fenster (vw×vh) passt – für jedes Seitenverhältnis
// (Handy hoch, Tablet, Desktop breit). Reine Logik, damit über viele Größen testbar.

export function fitKamera(vw, vh, mapW, mapH, rand = 0) {
  const nutzW = Math.max(1, vw - rand * 2);
  const nutzH = Math.max(1, vh - rand * 2);
  // "contain": ganze Karte sichtbar, nichts abgeschnitten.
  const scale = Math.min(nutzW / mapW, nutzH / mapH);
  const offsetX = (vw - mapW * scale) / 2;
  const offsetY = (vh - mapH * scale) / 2;
  return { scale, offsetX, offsetY };
}
