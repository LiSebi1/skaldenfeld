// Gemeinsame Wegfindung (A*, 8 Richtungen, keine Ecken abschneiden) – reine Logik.
// begehbar(x, y) entscheidet, welche Kacheln betreten werden dürfen.
// Ergebnis: Liste der Kachelmitten OHNE Startkachel; [] wenn Start = Ziel; null wenn unerreichbar.

export function findePfadGitter(breite, hoehe, begehbar, von, nach, maxKnoten = 3000) {
  const B = breite, sx = Math.floor(von.x), sy = Math.floor(von.y), zx = Math.floor(nach.x), zy = Math.floor(nach.y);
  if (sx === zx && sy === zy) return [];
  if (!begehbar(zx, zy)) return null;
  const ok = (x, y) => x >= 0 && y >= 0 && x < breite && y < hoehe && begehbar(x, y);
  const start = sy * B + sx, ziel = zy * B + zx;
  const g = new Map([[start, 0]]), her = new Map();
  const offen = [[0, start]];
  const push = (e) => { offen.push(e); let i = offen.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (offen[p][0] <= offen[i][0]) break; [offen[p], offen[i]] = [offen[i], offen[p]]; i = p; } };
  const pop = () => { const top = offen[0], last = offen.pop(); if (offen.length) { offen[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < offen.length && offen[l][0] < offen[m][0]) m = l; if (r < offen.length && offen[r][0] < offen[m][0]) m = r; if (m === i) break; [offen[m], offen[i]] = [offen[i], offen[m]]; i = m; } } return top; };
  const h = (i) => { const x = i % B, y = (i - x) / B, dx = Math.abs(x - zx), dy = Math.abs(y - zy); return dx + dy - 0.586 * Math.min(dx, dy); };
  let n = 0;
  while (offen.length && n++ < maxKnoten) {
    const [, i] = pop();
    if (i === ziel) {
      const pfad = []; let k = ziel;
      while (k !== start) { const x = k % B; pfad.push({ x: x + 0.5, y: (k - x) / B + 0.5 }); k = her.get(k); }
      return pfad.reverse();
    }
    const x = i % B, y = (i - x) / B, gi = g.get(i);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (!ok(nx, ny)) continue;
      if (dx && dy && (!ok(x + dx, y) || !ok(x, y + dy))) continue;
      const j = ny * B + nx, ng = gi + (dx && dy ? 1.4142 : 1);
      if (g.has(j) && g.get(j) <= ng) continue;
      g.set(j, ng); her.set(j, i); push([ng + h(j), j]);
    }
  }
  return null;
}

// Nächste begehbare Kachelmitte um einen Punkt (Spirale bis Radius r) – oder null
export function naechsteBegehbare(breite, hoehe, begehbar, x, y, r = 4) {
  const fx = Math.floor(x), fy = Math.floor(y);
  let best = null, bd = Infinity;
  for (let yy = fy - r; yy <= fy + r; yy++) for (let xx = fx - r; xx <= fx + r; xx++) {
    if (xx < 0 || yy < 0 || xx >= breite || yy >= hoehe || !begehbar(xx, yy)) continue;
    const d = (xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2;
    if (d < bd) { bd = d; best = { x: xx + 0.5, y: yy + 0.5 }; }
  }
  return best;
}
