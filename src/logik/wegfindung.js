// A*-Wegfindung auf der Kachelkarte. Reine Logik, kennt keine Darstellung.
// Begehbar sind nur Gras (0) und Wald (1); Fels (2) und Wasser (3) sind gesperrt.

// Begehbar sind Gras (0), Wald (1) und Weg/Pflaster (4). gesperrt ist ein optionales
// Set mit "x,y"-Schlüsseln (z. B. Felder, auf denen ein Gebäude steht).
export function begehbar(terrain, x, y, gesperrt = null) {
  if (y < 0 || y >= terrain.length) return false;
  if (x < 0 || x >= terrain[y].length) return false;
  if (gesperrt && gesperrt.has(`${x},${y}`)) return false;
  const t = terrain[y][x];
  return t === 0 || t === 1 || t === 4;
}

// Findet den kürzesten Pfad von {x,y} start zu ziel (4er-Nachbarschaft).
// Liefert eine Liste von Feldern inkl. Start und Ziel, oder [] wenn kein Weg existiert.
export function findeWeg(terrain, start, ziel, gesperrt = null) {
  if (!begehbar(terrain, ziel.x, ziel.y, gesperrt)) return [];
  if (start.x === ziel.x && start.y === ziel.y) return [{ ...start }];

  const key = (x, y) => `${x},${y}`;
  const heuristik = (x, y) => Math.abs(x - ziel.x) + Math.abs(y - ziel.y);

  const offen = [{ x: start.x, y: start.y, g: 0, f: heuristik(start.x, start.y) }];
  const herkunft = new Map();
  const bestesG = new Map([[key(start.x, start.y), 0]]);

  while (offen.length > 0) {
    // Knoten mit kleinstem f herausnehmen (kleine Karte -> lineare Suche genügt).
    let i = 0;
    for (let j = 1; j < offen.length; j++) if (offen[j].f < offen[i].f) i = j;
    const akt = offen.splice(i, 1)[0];

    if (akt.x === ziel.x && akt.y === ziel.y) {
      const pfad = [];
      let k = key(akt.x, akt.y);
      let cur = { x: akt.x, y: akt.y };
      while (cur) {
        pfad.unshift(cur);
        const v = herkunft.get(key(cur.x, cur.y));
        cur = v ?? null;
      }
      return pfad;
    }

    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = akt.x + dx, ny = akt.y + dy;
      if (!begehbar(terrain, nx, ny, gesperrt)) continue;
      const g = akt.g + 1;
      const nk = key(nx, ny);
      if (bestesG.has(nk) && bestesG.get(nk) <= g) continue;
      bestesG.set(nk, g);
      herkunft.set(nk, { x: akt.x, y: akt.y });
      offen.push({ x: nx, y: ny, g, f: g + heuristik(nx, ny) });
    }
  }
  return [];
}
