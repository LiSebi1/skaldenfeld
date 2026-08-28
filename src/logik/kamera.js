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

// Verfolger-Kamera: fester Zoom, zentriert auf ziel (Weltpunkt, z. B. die Figur).
// Ist die Karte größer als das Fenster, wird gescrollt – aber an den Rändern
// gestoppt, sodass nie über die Karte hinaus (ins Leere) gescrollt wird.
// Passt die Karte in eine Achse ganz hinein, wird sie darin zentriert.
export function folgeKamera(vw, vh, mapW, mapH, ziel, zoom) {
  const scale = zoom;
  const mapPxW = mapW * scale, mapPxH = mapH * scale;
  const zentX = vw / 2 - ziel.x * scale;
  const zentY = vh / 2 - ziel.y * scale;
  const offsetX = mapPxW <= vw ? (vw - mapPxW) / 2 : Math.max(vw - mapPxW, Math.min(0, zentX));
  const offsetY = mapPxH <= vh ? (vh - mapPxH) / 2 : Math.max(vh - mapPxH, Math.min(0, zentY));
  return { scale, offsetX, offsetY };
}
