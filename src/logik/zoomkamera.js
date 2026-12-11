// Zoom-Kamera für die Gebietskarte (wie Northgard: eine Karte, weit = Übersicht, nah = Details).
// Reine Logik: Kamera = { x, y (Weltpunkt in der Bildschirmmitte), zoom, fit, min, max }.
// Weltkoordinaten = Iso-Pixel bei Zoom 1 (siehe gebietskarte.js iso()).
// Alle Funktionen geben eine NEUE Kamera zurück (kein Verändern der alten).

export const ZOOM_MAX = 3.2;     // nah: eine Kachel ist dann ~100 px breit
export const NAH_FAKTOR = 1.6;   // ab fit × 1.6 gilt die Ansicht als „nah"

export function fitZoom(vw, vh, r, rand = 24) {
  const w = Math.max(1, r.x1 - r.x0), h = Math.max(1, r.y1 - r.y0);
  return Math.max(0.05, Math.min((vw - rand * 2) / w, (vh - rand * 2) / h));
}

export function neueKamera(vw, vh, r, opts = {}) {
  const fit = fitZoom(vw, vh, r, opts.rand ?? 24);
  return begrenze({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, zoom: fit, fit, min: fit * 0.85, max: Math.max(fit * 2, opts.max ?? ZOOM_MAX) }, vw, vh, r);
}

// Nach Größenänderung des Fensters: Grenzen neu, Zoom-Verhältnis zur Übersicht bleibt.
export function anpassen(k, vw, vh, r, opts = {}) {
  const fit = fitZoom(vw, vh, r, opts.rand ?? 24);
  const rel = k.zoom / k.fit;
  const max = Math.max(fit * 2, opts.max ?? ZOOM_MAX);
  const zoom = Math.max(fit * 0.85, Math.min(max, fit * rel));
  return begrenze({ ...k, fit, min: fit * 0.85, max, zoom }, vw, vh, r);
}

export function schirmZuWelt(k, vw, vh, sx, sy) { return { x: k.x + (sx - vw / 2) / k.zoom, y: k.y + (sy - vh / 2) / k.zoom }; }
export function weltZuSchirm(k, vw, vh, wx, wy) { return { x: (wx - k.x) * k.zoom + vw / 2, y: (wy - k.y) * k.zoom + vh / 2 }; }

// Kamera so begrenzen, dass man nicht ins Leere scrollt. Ist die Karte kleiner als
// das Fenster (in einer Achse), wird sie in dieser Achse zentriert.
export function begrenze(k, vw, vh, r) {
  const halbW = vw / 2 / k.zoom, halbH = vh / 2 / k.zoom;
  const lim = (v, a, b, halb) => (b - a <= halb * 2 ? (a + b) / 2 : Math.max(a + halb, Math.min(b - halb, v)));
  return { ...k, x: lim(k.x, r.x0, r.x1, halbW), y: lim(k.y, r.y0, r.y1, halbH) };
}

// Zoomen um einen Bildschirmpunkt (Mausposition / Mitte zwischen zwei Fingern):
// Der Weltpunkt unter diesem Bildschirmpunkt bleibt an seiner Stelle.
export function zoomUm(k, faktor, sx, sy, vw, vh, r) {
  const w = schirmZuWelt(k, vw, vh, sx, sy);
  const zoom = Math.max(k.min, Math.min(k.max, k.zoom * faktor));
  return begrenze({ ...k, zoom, x: w.x - (sx - vw / 2) / zoom, y: w.y - (sy - vh / 2) / zoom }, vw, vh, r);
}

// Verschieben um eine Bildschirmstrecke (Ziehen mit Finger/Maus).
export function verschiebe(k, dx, dy, vw, vh, r) {
  return begrenze({ ...k, x: k.x - dx / k.zoom, y: k.y - dy / k.zoom }, vw, vh, r);
}

// Auf einen Weltpunkt fahren, optional mit Ziel-Zoom.
export function zentriereAuf(k, wx, wy, vw, vh, r, zoom = k.zoom) {
  const z = Math.max(k.min, Math.min(k.max, zoom));
  return begrenze({ ...k, x: wx, y: wy, zoom: z }, vw, vh, r);
}

// Bezugsgröße für fern/nah: die Übersicht, aber nie kleiner als ZOOM_BASIS_MIN – sonst
// würde auf schmalen Handys (winzige Übersicht) schon ein kleiner Zoom als „nah" gelten.
export const ZOOM_BASIS_MIN = 0.62;
function basis(k) { return Math.max(k.fit, ZOOM_BASIS_MIN); }
export function detailStufe(k) { return k.zoom >= basis(k) * NAH_FAKTOR ? "nah" : "fern"; }
// 0 = ganz fern, 1 = ganz nah (zum weichen Ein-/Ausblenden von Beschriftungen/Bauplätzen)
export function naehe(k) { return Math.max(0, Math.min(1, (k.zoom / basis(k) - 1.25) / 0.6)); }

// Startansicht wie Northgard: auf einen Ausschnitt (z. B. eigenes Gebiet + Nachbarn) zentrieren.
// mindestZoom sorgt dafür, dass Kacheln auf schmalen Handys nicht winzig werden
// (dann passt der Ausschnitt evtl. nicht ganz hinein – man kann verschieben).
export const START_MINDESTZOOM = 0.6;
export function kameraAufRahmen(k, box, vw, vh, r, opts = {}) {
  if (!box) return k;
  // höchstens so nah, dass die Gebietsnamen noch voll lesbar sind (Übersicht, naehe ≈ 0)
  const z = Math.min(basis(k) * 1.27, Math.max(fitZoom(vw, vh, box, opts.rand ?? 24), opts.mindestZoom ?? START_MINDESTZOOM));
  return zentriereAuf(k, (box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, vw, vh, r, z);
}
