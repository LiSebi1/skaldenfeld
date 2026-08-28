// Eigene Pixel-Sprites (CC0/selbst erstellt, keine fremde IP). Jedes Sprite wird
// einmal in ein kleines Offscreen-Canvas gezeichnet und später crisp hochskaliert
// (imageSmoothingEnabled=false in der Darstellung). Nordische Palette.

const P = {
  gruen: "#5a8f3a", gruenD: "#3c5f26", gruenL: "#7fb356",
  grasBase: "#5f7f3e", grasL: "#72954c", grasD: "#496330", grasAk: "#537139",
  wegBase: "#b6a074", wegL: "#cbb789", wegD: "#94805a", wegAk: "#a3905f",
  wasserBase: "#2f6a86", wasserL: "#4f93b0", wasserD: "#244f63",
  felsBase: "#70707a", felsL: "#8c8c95", felsD: "#54545c", felsAk: "#7e7e88",
  rinde: "#8a6440", rindeD: "#5f4326",
  kupfer: "#c8743a", kupferL: "#e2965a",
  haut: "#e3b58c", haar: "#6e4326",
  tunika: "#7a8f3a", tunikaD: "#586a28",
  hose: "#48403a", leder: "#5a3f28",
  metall: "#b9bec7", metallD: "#8b909a", knochen: "#d8cdb0",
  linie: "#1b140f",
};

function neu(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

// Iso-Bodenkachel 64×32 mit hellem Ober- und dunklem Unterrand + sparsamer Textur.
function kachel(base, light, dark, akzent) {
  const c = neu(64, 32), x = c.getContext("2d");
  for (let y = 0; y < 32; y++) {
    for (let px = 0; px < 64; px++) {
      const nx = Math.abs(px - 31.5) / 32, ny = Math.abs(y - 15.5) / 16;
      if (nx + ny > 1) continue;               // außerhalb der Raute
      let col = base;
      if (nx + ny > 0.87) col = y < 16 ? light : dark;      // Kanten
      else if (akzent && (px * 7 + y * 13) % 19 === 0) col = akzent; // Textur
      x.fillStyle = col; x.fillRect(px, y, 1, 1);
    }
  }
  return c;
}

// Pinie (Nadelbaum) in drei Etagen mit dunkler Kante und Licht von links.
function pinie() {
  const c = neu(26, 34), x = c.getContext("2d");
  x.fillStyle = P.rindeD; x.fillRect(11, 27, 4, 7);
  x.fillStyle = P.rinde; x.fillRect(12, 27, 2, 7);
  const tier = (cy, hw, h) => {
    x.fillStyle = P.gruenD; dreieck(x, 13, cy - h, 13 - hw, cy, 13 + hw, cy);
    x.fillStyle = P.gruen; dreieck(x, 13, cy - h + 2, 13 - hw + 1, cy - 1, 13 + hw - 1, cy - 1);
    x.fillStyle = P.gruenL; dreieck(x, 13, cy - h + 3, 13 - hw + 2, cy - 2, 12, cy - 2);
  };
  tier(28, 12, 12); tier(21, 10, 11); tier(13, 7, 11);
  return c;
}

// Laubbaum (rundliche Krone) – für die Espen-Knoten.
function laubbaum() {
  const c = neu(24, 30), x = c.getContext("2d");
  x.fillStyle = P.rindeD; x.fillRect(10, 20, 4, 9);
  x.fillStyle = P.rinde; x.fillRect(11, 20, 2, 9);
  klecks(x, 12, 12, 11, P.gruenD);
  klecks(x, 12, 12, 9, P.gruen);
  klecks(x, 9, 9, 5, P.gruenL);
  return c;
}

// Grauer Felsbrocken.
function fels() {
  const c = neu(24, 18), x = c.getContext("2d");
  klecks(x, 12, 12, 10, P.felsD);
  klecks(x, 12, 11, 8, P.felsBase);
  klecks(x, 9, 8, 4, P.felsL);
  return c;
}

// Erzader: grauer Fels mit Kupfer-Einsprengseln.
function erz() {
  const c = neu(24, 16), x = c.getContext("2d");
  klecks(x, 12, 10, 10, P.felsD);
  klecks(x, 12, 10, 8, P.felsBase);
  klecks(x, 9, 7, 3, P.felsL);
  for (const [px, py] of [[8, 9], [14, 7], [16, 11], [10, 12]]) {
    x.fillStyle = P.kupfer; x.fillRect(px, py, 2, 2);
    x.fillStyle = P.kupferL; x.fillRect(px, py, 1, 1);
  }
  return c;
}

// Wikinger-Figur (Held).
function held() {
  const c = neu(16, 24), x = c.getContext("2d");
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  R(P.hose, 5, 17, 3, 5); R(P.hose, 8, 17, 3, 5);        // Beine
  R(P.leder, 5, 21, 3, 2); R(P.leder, 8, 21, 3, 2);      // Stiefel
  R(P.tunikaD, 4, 10, 8, 8); R(P.tunika, 5, 10, 6, 7);   // Rumpf
  R(P.leder, 4, 15, 8, 1);                                // Gürtel
  R(P.tunikaD, 3, 11, 1, 4); R(P.tunikaD, 12, 11, 1, 4); // Arme
  R(P.haut, 6, 5, 4, 5);                                  // Gesicht
  R(P.haar, 6, 8, 4, 2);                                  // Bart
  R(P.metall, 5, 3, 6, 3); R(P.metall, 6, 2, 4, 1);      // Helm
  R(P.metallD, 5, 5, 6, 1);                               // Helmrand
  R(P.knochen, 3, 3, 2, 1); R(P.knochen, 11, 3, 2, 1);   // Hörner
  R(P.linie, 5, 2, 1, 1); R(P.linie, 10, 2, 1, 1);       // Helmkante
  return c;
}

// --- kleine Zeichenhelfer ---
function dreieck(x, ax, ay, bx, by, cx2, cy2) {
  x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.lineTo(cx2, cy2); x.closePath(); x.fill();
}
function klecks(x, cx, cy, r, col) { // grober Pixel-Kreis
  x.fillStyle = col;
  for (let yy = -r; yy <= r; yy++) {
    const w = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)));
    x.fillRect(cx - w, cy + yy, w * 2, 1);
  }
}

// Einmal erzeugen und exportieren.
export const grasTile = kachel(P.grasBase, P.grasL, P.grasD, P.grasAk);
export const wegTile = kachel(P.wegBase, P.wegL, P.wegD, P.wegAk);
export const wasserTile = kachel(P.wasserBase, P.wasserL, P.wasserD, P.wasserL);
export const felsTile = kachel(P.felsBase, P.felsL, P.felsD, P.felsAk);
export const spBaum = pinie();
export const spLaubbaum = laubbaum();
export const spFels = fels();
export const spErz = erz();
export const spHeld = held();
