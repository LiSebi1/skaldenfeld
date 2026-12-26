// Gebietskarte (Heerfahrt, Etappe 1) – reine Logik, kennt keine Darstellung.
//
// Eine Missionskarte wird aus wenigen Daten erzeugt: je Gebiet ein Zentrum,
// ein Thema und ein Gewicht. Daraus entstehen deterministisch (feste Saat):
//   - die Zuordnung jeder Kachel zu einem Gebiet (gewichtete Voronoi-Zellen mit Rauschen),
//   - der Boden je Kachel (aus dem Gebietsthema),
//   - Zierobjekte (Bäume, Felsen …), Nachbarschaften, Grenzkanten und feste Bauplätze.
// So braucht eine ganze Karte nur ein paar hundert Bytes JSON.

import { tx } from "../sprache.js";

export const HW = 16;   // halbe Kachelbreite in Iso-Pixeln (Zoom 1)
export const HH = 8;    // halbe Kachelhöhe
export const BODEN = ["gras", "wald", "fels", "wasser", "erde", "sand", "moor", "glut", "schnee"];
export const BESITZ = ["spieler", "neutral", "gegner", "gesperrt"];

// ---------- Iso-Projektion ----------
// Kachel (x, y) belegt die Raute mit den Ecken iso(x,y), iso(x+1,y), iso(x+1,y+1), iso(x,y+1).
export function iso(x, y) { return [(x - y) * HW, (x + y) * HH]; }
export function kachelAus(px, py) { return { x: (px / HW + py / HH) / 2, y: (py / HH - px / HW) / 2 }; }
export function isoRahmen(karte) {
  return { x0: -karte.hoehe * HW, y0: 0, x1: karte.breite * HW, y1: (karte.breite + karte.hoehe) * HH };
}

// ---------- Zufall / Rauschen (deterministisch) ----------
function mix(a) {
  a |= 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function hash2(saat, x, y) { return mix(saat * 374761393 + x * 668265263 + y * 2246822519); }
function textSaat(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; }
function glatt(t) { return t * t * (3 - 2 * t); }
// Wertrauschen 0..1, skala = Kacheln je Rauschzelle.
export function rauschen(saat, x, y, skala) {
  const fx = x / skala, fy = y / skala;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = glatt(fx - ix), ty = glatt(fy - iy);
  const a = hash2(saat, ix, iy), b = hash2(saat, ix + 1, iy);
  const c = hash2(saat, ix, iy + 1), d = hash2(saat, ix + 1, iy + 1);
  return (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
}

// ---------- Prüfen der Kartendaten ----------
export function pruefeKartenDef(def, themenDaten) {
  const f = [];
  if (!def || typeof def !== "object") return ["Kartendaten fehlen"];
  if (!(def.breite >= 8 && def.hoehe >= 8)) f.push("breite/hoehe müssen mindestens 8 sein");
  if (!Array.isArray(def.gebiete) || def.gebiete.length < 1) f.push("mindestens ein Gebiet nötig");
  const ids = new Set();
  const rand = def.rand ?? 2;
  for (const g of def.gebiete || []) {
    if (!g.id) f.push("Gebiet ohne id");
    else if (ids.has(g.id)) f.push("doppelte Gebiets-id: " + g.id);
    ids.add(g.id);
    if (!themenDaten?.themen?.[g.thema]) f.push(g.id + ": unbekanntes Thema " + g.thema);
    const [zx, zy] = g.zentrum || [];
    if (!(zx >= rand + 1 && zy >= rand + 1 && zx <= def.breite - rand - 2 && zy <= def.hoehe - rand - 2)) f.push(g.id + ": zentrum liegt außerhalb der Karte/im Rand");
    if (g.besitz && !BESITZ.includes(g.besitz)) f.push(g.id + ": unbekannter besitz " + g.besitz);
    if (!(Number.isInteger(g.bauplaetze) && g.bauplaetze >= 0 && g.bauplaetze <= 12)) f.push(g.id + ": bauplaetze muss 0..12 sein");
  }
  if (!(def.gebiete || []).some((g) => g.besitz === "spieler")) f.push("kein Startgebiet (besitz: spieler)");
  for (const [i, fj] of (def.fjorde || []).entries()) {
    if (!Array.isArray(fj?.punkte) || fj.punkte.length < 2 || fj.punkte.some((p) => !Array.isArray(p) || p.length !== 2)) f.push("fjord " + (i + 1) + ": punkte = mindestens 2 [x, y]");
    if (fj && !(fj.breite == null || fj.breite > 0)) f.push("fjord " + (i + 1) + ": breite muss > 0 sein");
  }
  return f;
}

// Fjorde (Heerfahrt 2): Meeresarme, die entlang einer Linie (punkte = [[x, y], …] in Kacheln) ins Land greifen.
// breite = Breite am Anfang (Standard 2), breite_ende = am Ende (verjüngt sich dorthin). Das Ufer franst mit Rauschen aus.
// Ergebnis: Maske (1 = Meer), die Gebietszuordnung lässt diese Kacheln frei – wie den Rand.
function abstandAufStrecke(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2));
  return { d: Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy)), t, len: Math.sqrt(l2) };
}
export function fjordMaske(def, W, H, saat) {
  const m = new Uint8Array(W * H);
  for (const fj of def.fjorde || []) {
    const P = fj.punkte, b0 = fj.breite ?? 2, b1 = fj.breite_ende ?? b0;
    const laengen = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])), gesamt = laengen.reduce((a, c) => a + c, 0) || 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let best = Infinity, s0 = 0, weg = 0;
      for (let i = 0; i + 1 < P.length; i++) {
        const q = abstandAufStrecke(x, y, P[i], P[i + 1]);
        if (q.d < best) { best = q.d; weg = s0 + q.t * q.len; }
        s0 += laengen[i];
      }
      const breite = b0 + (b1 - b0) * (weg / gesamt);
      if (best < breite / 2 + (rauschen(saat + 11, x, y, 3) - 0.5) * 1.4) m[y * W + x] = 1;
    }
  }
  return m;
}

// ---------- Karte erzeugen ----------
export function erzeugeKarte(def, themenDaten) {
  const fehler = pruefeKartenDef(def, themenDaten);
  if (fehler.length) throw new Error("Karte " + (def?.id || "?") + ": " + fehler.join("; "));

  const W = def.breite, H = def.hoehe, saat = def.saat | 0, rand = def.rand ?? 2;
  const n = def.gebiete.length;
  const gebietVon = new Int16Array(W * H).fill(-1);
  const I = (x, y) => y * W + x;
  const fjord = fjordMaske(def, W, H, saat);
  for (const g of def.gebiete) if (fjord[I(g.zentrum[0], g.zentrum[1])]) throw new Error("Karte " + def.id + ": " + g.id + " – zentrum liegt im Fjord");

  // 1) Rand (Meer) + gewichtete Voronoi-Zuordnung mit verzerrten Koordinaten
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (d < rand + rauschen(saat + 7, x, y, 5) * 2 - 0.5 || fjord[I(x, y)]) continue;   // Rand oder Fjord = Meer
    // zwei Rausch-Oktaven verbiegen die Voronoi-Grenzen zu natürlichen Linien
    const wx = x + (rauschen(saat + 1, x, y, 7) - 0.5) * 8 + (rauschen(saat + 3, x, y, 2.5) - 0.5) * 2.5;
    const wy = y + (rauschen(saat + 2, x, y, 7) - 0.5) * 8 + (rauschen(saat + 4, x, y, 2.5) - 0.5) * 2.5;
    let best = -1, bestD = Infinity;
    for (let k = 0; k < n; k++) {
      const g = def.gebiete[k], gr = g.groesse || 1;
      const dx = wx - g.zentrum[0], dy = wy - g.zentrum[1];
      const dd = (dx * dx + dy * dy) / (gr * gr);
      if (dd < bestD) { bestD = dd; best = k; }
    }
    gebietVon[I(x, y)] = best;
  }
  for (let k = 0; k < n; k++) { const [zx, zy] = def.gebiete[k].zentrum; gebietVon[I(zx, zy)] = k; }

  // 2) Zusammenhang sicherstellen: alles, was vom Zentrum aus nicht erreichbar ist,
  //    geht an ein angrenzendes (erreichtes) Gebiet. Jedes Gebiet ist danach ein Stück.
  const erreicht = new Uint8Array(W * H);
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let k = 0; k < n; k++) {
    const [zx, zy] = def.gebiete[k].zentrum;
    const st = [I(zx, zy)]; erreicht[st[0]] = 1;
    while (st.length) {
      const i = st.pop(), x = i % W, y = (i - x) / W;
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = I(nx, ny);
        if (!erreicht[j] && gebietVon[j] === k) { erreicht[j] = 1; st.push(j); }
      }
    }
  }
  for (let runde = 0, geaendert = true; geaendert && runde < W * H; runde++) {
    geaendert = false;
    for (let i = 0; i < W * H; i++) {
      if (gebietVon[i] < 0 || erreicht[i]) continue;
      const x = i % W, y = (i - x) / W, zaehl = new Map();
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = I(nx, ny);
        if (erreicht[j] && gebietVon[j] >= 0) zaehl.set(gebietVon[j], (zaehl.get(gebietVon[j]) || 0) + 1);
      }
      if (!zaehl.size) continue;
      let bk = -1, bz = -1;
      for (const [k, z] of zaehl) if (z > bz || (z === bz && k < bk)) { bk = k; bz = z; }
      gebietVon[i] = bk; erreicht[i] = 1; geaendert = true;
    }
  }
  for (let i = 0; i < W * H; i++) if (gebietVon[i] >= 0 && !erreicht[i]) gebietVon[i] = -1;

  // 3) Boden je Kachel aus dem Gebietsthema
  const boden = new Uint8Array(W * H).fill(BODEN.indexOf("wasser"));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = gebietVon[I(x, y)];
    if (k < 0) continue;
    const th = themenDaten.themen[def.gebiete[k].thema];
    let b = th.boden;
    for (const art of Object.keys(th.flecken || {}).sort()) {
      if (rauschen(saat + textSaat(art) + k * 131, x, y, 3.2) < th.flecken[art]) { b = art; break; }
    }
    boden[I(x, y)] = BODEN.indexOf(b);
  }

  // 4) Gebiete auswerten: Kacheln, Mitte, Nachbarn, Grenzkanten
  const gebiete = def.gebiete.map((g, k) => ({
    id: g.id, name: tx(g, "name") || g.id, thema: g.thema, themaDef: themenDaten.themen[g.thema],
    index: k, besitz: g.besitz || "neutral", groesse: g.groesse || 1,
    zentrum: { x: g.zentrum[0], y: g.zentrum[1] },
    ressourcen: { ...(g.ressourcen || {}) }, bonus: g.bonus || null, eroberung: g.eroberung || null,
    bauplatzZahl: g.bauplaetze, kachelAnzahl: 0, mitte: null, nachbarn: [], bauplaetze: [],
  }));
  const summe = gebiete.map(() => [0, 0]);
  const paare = new Set();
  const grenzen = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = gebietVon[I(x, y)];
    if (a >= 0) { gebiete[a].kachelAnzahl++; summe[a][0] += x + 0.5; summe[a][1] += y + 0.5; }
    if (x + 1 < W) { const b = gebietVon[I(x + 1, y)]; if (a !== b && a >= 0 && b >= 0) { grenzen.push({ x, y, seite: "o", a, b }); paare.add(Math.min(a, b) * 4096 + Math.max(a, b)); } }
    if (y + 1 < H) { const b = gebietVon[I(x, y + 1)]; if (a !== b && a >= 0 && b >= 0) { grenzen.push({ x, y, seite: "s", a, b }); paare.add(Math.min(a, b) * 4096 + Math.max(a, b)); } }
  }
  for (const p of paare) {
    const a = Math.floor(p / 4096), b = p % 4096;
    gebiete[a].nachbarn.push(gebiete[b].id); gebiete[b].nachbarn.push(gebiete[a].id);
  }
  for (const g of gebiete) {
    g.nachbarn.sort();
    const cx = summe[g.index][0] / Math.max(1, g.kachelAnzahl), cy = summe[g.index][1] / Math.max(1, g.kachelAnzahl);
    // Mitte = Gebietskachel, die dem Schwerpunkt am nächsten liegt (auch bei hohlen Formen im Gebiet)
    let bm = null, bd = Infinity;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (gebietVon[I(x, y)] !== g.index) continue;
      const d = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
      if (d < bd) { bd = d; bm = { x, y }; }
    }
    g.mitte = bm || { ...g.zentrum };
  }

  // 5) Feste Bauplätze: bebaubarer Boden, nicht am Gebietsrand, mit Abstand zueinander,
  //    bevorzugt nahe der Mitte. Notfalls wird der Boden am Platz bebaubar gemacht.
  const bebaubar = (bi) => !!themenDaten.boeden?.[BODEN[bi]]?.bebaubar;
  const innen = (x, y, k) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || gebietVon[I(nx, ny)] !== k) return false;
    }
    return true;
  };
  const belegt = new Uint8Array(W * H);  // Bauplatz + direktes Umfeld (für Deko frei halten)
  for (const g of gebiete) {
    const kand = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (gebietVon[I(x, y)] !== g.index || !innen(x, y, g.index)) continue;
      const d = Math.hypot(x - g.mitte.x, y - g.mitte.y);
      const strafe = bebaubar(boden[I(x, y)]) ? 0 : 50;
      kand.push({ x, y, wert: d + strafe + hash2(saat + 99, x, y) * 1.5 });
    }
    kand.sort((a, b) => a.wert - b.wert);
    for (const abstand of [3, 2, 1]) {
      for (const c of kand) {
        if (g.bauplaetze.length >= g.bauplatzZahl) break;
        if (g.bauplaetze.some((p) => Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) < abstand)) continue;
        g.bauplaetze.push({ x: c.x, y: c.y, nr: g.bauplaetze.length });
      }
      if (g.bauplaetze.length >= g.bauplatzZahl) break;
    }
    for (const p of g.bauplaetze) {
      if (!bebaubar(boden[I(p.x, p.y)])) {
        const basis = g.themaDef.boden;
        boden[I(p.x, p.y)] = BODEN.indexOf(bebaubar(BODEN.indexOf(basis)) ? basis : "erde");
      }
      // Lichtung: Bauplatz + alle 8 Nachbarkacheln bleiben frei von Bäumen/Felsen,
      // damit Gebäude nicht von Deko verdeckt werden
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = p.x + dx, ny = p.y + dy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H) belegt[I(nx, ny)] = 1;
      }
    }
  }

  // 5b) Kai (Wunsch 16.12.2026): Hafen-Gebiete (bonus.hafen) bekommen einen zusätzlichen Bauplatz direkt am offenen Wasser –
  //     nur für den Handelsposten, nur dort gilt der Hafen-Bonus. Der Steg der Händler (hafen.js) liegt gleich daneben.
  {
    const WASSER = BODEN.indexOf("wasser"), N4k = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const istW = (x, y) => x >= 0 && y >= 0 && x < W && y < H && boden[I(x, y)] === WASSER;
    const wk = new Int32Array(W * H).fill(-1), wg = [];
    for (let i = 0; i < W * H; i++) {
      if (boden[i] !== WASSER || wk[i] >= 0) continue;
      const n = wg.length, q = [i]; wk[i] = n; let m = 1;
      while (q.length) { const j = q.pop(), x = j % W, y = (j - x) / W;
        for (const [dx, dy] of N4k) { const nx = x + dx, ny = y + dy; if (!istW(nx, ny) || wk[I(nx, ny)] >= 0) continue; wk[I(nx, ny)] = n; q.push(I(nx, ny)); m++; } }
      wg.push(m);
    }
    const offenesW = (x, y) => istW(x, y) && wg[wk[I(x, y)]] >= 40;
    const landIn = (x, y, k) => x >= 0 && y >= 0 && x < W && y < H && gebietVon[I(x, y)] === k && boden[I(x, y)] !== WASSER;
    for (const g of gebiete) {
      if (!def.gebiete[g.index].bonus?.hafen) continue;
      let best = null;
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (!landIn(x, y, g.index) || !N4k.some(([dx, dy]) => offenesW(x + dx, y + dy))) continue;
        if (g.bauplaetze.some((p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) < 2)) continue;
        // daneben eine Landkachel, die selbst ans offene Wasser grenzt (dort beginnt der Steg)
        if (!N4k.some(([dx, dy]) => landIn(x + dx, y + dy, g.index) && N4k.some(([ex, ey]) => offenesW(x + dx + ex, y + dy + ey)))) continue;
        let offen = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (offenesW(x + i, y + j)) offen++;
        const wert = offen - Math.hypot(x - g.mitte.x, y - g.mitte.y) * 0.3 + hash2(saat + 77, x, y) * 0.5;
        if (!best || wert > best.wert) best = { x, y, wert };
      }
      if (!best) continue;
      g.bauplaetze.push({ x: best.x, y: best.y, nr: g.bauplaetze.length, kai: true });
      if (!bebaubar(boden[I(best.x, best.y)])) boden[I(best.x, best.y)] = BODEN.indexOf(bebaubar(BODEN.indexOf(g.themaDef.boden)) ? g.themaDef.boden : "erde");
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = best.x + dx, ny = best.y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H) belegt[I(nx, ny)] = 1; }
    }
  }

  // 6) Zierobjekte (nur Optik) – nach Boden gefiltert, Bauplätze bleiben frei
  const PASST = {
    baum: ["gras", "wald", "erde", "moor"], tanne: ["gras", "wald", "schnee", "erde", "fels"], busch: ["gras", "erde"],
    felsen: ["fels", "erde", "schnee", "gras", "glut"], erz: ["fels", "erde"], schilf: ["moor", "sand"], runenstein: ["gras"],
  };
  const ERZ = { kupfererz: "kupfer", zinnerz: "zinn", eisenerz: "eisen", gluterz: "glut" };
  const deko = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = gebietVon[I(x, y)];
    if (k < 0 || belegt[I(x, y)]) continue;
    const g = gebiete[k], bn = BODEN[boden[I(x, y)]];
    const r = hash2(saat + 555, x, y);
    let summeP = 0;
    for (const art of Object.keys(g.themaDef.deko || {})) {
      if (!PASST[art]?.includes(bn)) continue;
      let p = g.themaDef.deko[art];
      if (bn === "wald" && (art === "baum" || art === "tanne")) p *= 1.8;
      summeP += p;
      if (r < summeP) {
        const o = { x, y, art };
        if (art === "erz") o.erz = ERZ[Object.keys(g.ressourcen).find((id) => ERZ[id])] || "kupfer";
        deko.push(o);
        break;
      }
    }
  }

  // 7) Sichtbare Vorkommen: Hat ein Gebiet Stein oder Erz, liegt dort eine erkennbare Gruppe
  //    aus Felsen/Erzbrocken (je nach Menge 1–2 Gruppen). Bäume/Wald gibt es über das Thema schon.
  const VORKOMMEN = { stein: { art: "felsen" }, kupfererz: { art: "erz", erz: "kupfer" }, zinnerz: { art: "erz", erz: "zinn" }, eisenerz: { art: "erz", erz: "eisen" }, gluterz: { art: "erz", erz: "glut" } };
  const VK_BODEN = ["fels", "erde", "gras", "schnee", "sand", "glut", "wald"];
  const dekoAn = new Map(deko.map((d, i) => [d.y * W + d.x, i]));
  const setzeDeko = (o) => { const k = o.y * W + o.x, i = dekoAn.get(k); if (i != null) deko[i] = o; else { dekoAn.set(k, deko.length); deko.push(o); } };
  for (const g of gebiete) {
    g.vorkommen = [];
    for (const id of Object.keys(g.ressourcen)) {
      const vk = VORKOMMEN[id];
      if (!vk || !(g.ressourcen[id] > 0)) continue;
      const gruppen = g.ressourcen[id] >= 250 ? 2 : 1;
      for (let c = 0; c < gruppen; c++) {
        let best = null, bw = -Infinity;
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
          if (gebietVon[I(x, y)] !== g.index || belegt[I(x, y)] || !VK_BODEN.includes(BODEN[boden[I(x, y)]])) continue;
          if (!innen(x, y, g.index)) continue;
          if (g.vorkommen.some((v) => Math.hypot(v.x - x, v.y - y) < 4)) continue;
          // gern etwas abseits der Mitte, aber nicht am Rand; Fels-/Erdboden bevorzugt
          const d = Math.hypot(x - g.mitte.x, y - g.mitte.y);
          const w = -Math.abs(d - 4) + (["fels", "erde"].includes(BODEN[boden[I(x, y)]]) ? 1.5 : 0) + hash2(saat + 313 + c, x, y) * 2;
          if (w > bw) { bw = w; best = { x, y }; }
        }
        if (!best) continue;
        g.vorkommen.push({ rohstoff: id, x: best.x, y: best.y });
        const n = 4 + Math.floor(hash2(saat + 919, best.x, best.y) * 3);
        const ring = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
        let gesetzt = 0;
        for (const [dx, dy] of ring) {
          if (gesetzt >= n) break;
          const x = best.x + dx, y = best.y + dy;
          if (gebietVon[I(x, y)] !== g.index || belegt[I(x, y)] || !VK_BODEN.includes(BODEN[boden[I(x, y)]])) continue;
          // Erz liegt auf Fels; Findlinge im Wald auf freigeräumter Erde
          if (vk.art === "erz" && !["fels", "erde"].includes(BODEN[boden[I(x, y)]])) boden[I(x, y)] = BODEN.indexOf("fels");
          if (vk.art === "felsen" && BODEN[boden[I(x, y)]] === "wald") boden[I(x, y)] = BODEN.indexOf("erde");
          setzeDeko({ x, y, art: vk.art, ...(vk.erz ? { erz: vk.erz } : {}), vorkommen: id });
          gesetzt++;
        }
      }
    }
  }

  // 7b) Kein Platz mit vollem Abstand gefunden (kleine Gebiete mit viel Stein und mehreren Erzen)? Dann eine Gruppe enger daneben – sonst stünde
  //     z. B. „250 Eisenerz“ da und nichts wäre zu sehen (Meldung 26.12.2026, Westbruch). Karten, auf denen alles Platz hatte, bleiben unverändert.
  const VK_ENG = [...VK_BODEN, "moor"], RING = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  const vkFrei = (g, x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && gebietVon[I(x, y)] === g.index && !belegt[I(x, y)] && VK_ENG.includes(BODEN[boden[I(x, y)]]) && !deko[dekoAn.get(I(x, y))]?.vorkommen;
  for (const g of gebiete) for (const id of Object.keys(g.ressourcen)) {
    const vk = VORKOMMEN[id];
    if (!vk || !(g.ressourcen[id] > 0) || g.vorkommen.some((v) => v.rohstoff === id)) continue;
    let best = null, bw = -Infinity;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (!vkFrei(g, x, y)) continue;
      const platz = RING.filter(([dx, dy]) => vkFrei(g, x + dx, y + dy)).length; if (platz < 3) continue;
      const nah = Math.min(4, ...g.vorkommen.map((v) => Math.hypot(v.x - x, v.y - y)));
      const w = Math.min(platz, 6) * 1.5 + nah * 1.2 + (innen(x, y, g.index) ? 1 : 0) + hash2(saat + 331, x, y);
      if (w > bw) { bw = w; best = { x, y }; }
    }
    if (!best) continue;
    g.vorkommen.push({ rohstoff: id, x: best.x, y: best.y });
    for (const [dx, dy] of RING.filter(([dx, dy]) => vkFrei(g, best.x + dx, best.y + dy)).slice(0, 5)) {
      const x = best.x + dx, y = best.y + dy;
      if (vk.art === "erz" && !["fels", "erde"].includes(BODEN[boden[I(x, y)]])) boden[I(x, y)] = BODEN.indexOf("fels");
      if (vk.art === "felsen" && ["wald", "moor"].includes(BODEN[boden[I(x, y)]])) boden[I(x, y)] = BODEN.indexOf("erde");
      setzeDeko({ x, y, art: vk.art, ...(vk.erz ? { erz: vk.erz } : {}), vorkommen: id });
    }
  }

  // 8) Zugänge: Jeder Bauplatz (dort stehen auch die Lager der Wächter) muss vom übrigen Land aus begehbar sein.
  //    Fels/Glut kann ihn einschließen (Erzbrocken machen ihre Kachel zu Fels). Dann wird der kürzeste Weg durch
  //    Fels/Glut zur großen Landmasse freigeschlagen (diese Kacheln werden Erde). Wasser bleibt Wasser.
  zugaengeFreischlagen(W, H, gebietVon, boden, gebiete, deko, themenDaten);

  // 9) Pässe (Wunsch 16.12.2026): Fels ist nicht begehbar. Er darf ein Gebiet nicht in Inseln teilen (M6 Kupferkuppe) und
  //    zwei Nachbargebiete nicht ganz trennen (Nebelwald ↔ Kupferkuppe). Dann wird der kürzeste Weg durch Fels zu Erde.
  //    Wasser/Fjord und Glut bleiben, wie sie sind; Bauplätze werden nie durchquert.
  paesseFreischlagen(W, H, gebietVon, boden, gebiete, deko, themenDaten);

  const index = new Map(gebiete.map((g) => [g.id, g.index]));
  return { id: def.id, name: tx(def, "name") || def.id, breite: W, hoehe: H, saat, gebietVon, boden, deko, gebiete, grenzen, index };
}

function paesseFreischlagen(W, H, gebietVon, boden, gebiete, deko, themenDaten) {
  const geht = BODEN.map((b) => !!themenDaten.boeden?.[b]?.begehbar);
  const I = (x, y) => y * W + x, ERDE = BODEN.indexOf("erde"), FELS = BODEN.indexOf("fels"), N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const plaetze = new Set(gebiete.flatMap((g) => g.bauplaetze.map((p) => I(p.x, p.y))));
  const brocken = new Set(deko.filter((d) => d.vorkommen).map((d) => I(d.x, d.y)));
  const frei = (i) => gebietVon[i] >= 0 && geht[boden[i]] && !plaetze.has(i);
  // günstigster Weg innerhalb der erlaubten Gebiete von den Startkacheln zu einer Zielkachel: frei kostet 1, Fels 6
  // (+3 mit Erzbrocken); andere unbegehbare Böden (Wasser, Glut) und Bauplätze sind gesperrt. Fels auf dem Weg → Erde.
  const schlage = (start, istZiel, erlaubt) => {
    const kosten = new Float64Array(W * H).fill(Infinity), her = new Int32Array(W * H).fill(-1), offen = [];
    for (const s of start) { kosten[s] = 0; offen.push([0, s]); }
    let ziel = -1;
    while (offen.length) {
      let bi = 0;
      for (let k = 1; k < offen.length; k++) if (offen[k][0] < offen[bi][0]) bi = k;
      const [c, j] = offen.splice(bi, 1)[0];
      if (c > kosten[j]) continue;
      if (istZiel(j)) { ziel = j; break; }
      const x = j % W, y = (j - x) / W;
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = I(nx, ny);
        if (!erlaubt(gebietVon[k]) || plaetze.has(k) || (!frei(k) && boden[k] !== FELS)) continue;
        const nc = c + (frei(k) ? 1 : 6 + (brocken.has(k) ? 3 : 0));
        if (nc < kosten[k]) { kosten[k] = nc; her[k] = j; offen.push([nc, k]); }
      }
    }
    if (ziel < 0) return false;
    for (let k = ziel; k >= 0; k = her[k]) if (boden[k] === FELS) boden[k] = ERDE;
    return true;
  };
  // Inseln eines Gebiets (4er-Nachbarschaft, freie Kacheln)
  const inseln = (gi) => {
    const komp = new Map(), liste = [];
    for (let i = 0; i < W * H; i++) {
      if (gebietVon[i] !== gi || !frei(i) || komp.has(i)) continue;
      const n = liste.length, q = [i], teil = [i]; komp.set(i, n);
      while (q.length) {
        const j = q.pop(), x = j % W, y = (j - x) / W;
        for (const [dx, dy] of N4) {
          const nx = x + dx, ny = y + dy, k = I(nx, ny);
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || gebietVon[k] !== gi || !frei(k) || komp.has(k)) continue;
          komp.set(k, n); q.push(k); teil.push(k);
        }
      }
      liste.push(teil);
    }
    return { komp, liste };
  };
  // (a) jedes Gebiet in sich zusammenhängend: kleinere Inseln an die größte anschließen
  for (const g of gebiete) {
    for (let runde = 0; runde < 50; runde++) {
      const { komp, liste } = inseln(g.index);
      if (liste.length < 2) break;
      const gross = liste.reduce((a, b, i) => (b.length > liste[a].length ? i : a), 0);
      const klein = liste.findIndex((t, i) => i !== gross);
      if (!schlage(liste[klein], (j) => komp.get(j) === gross, (k) => k === g.index)) break;
    }
  }
  // (b) Nachbargebiete: mindestens ein begehbarer Übergang (sofern nicht nur Wasser/Glut dazwischen liegt)
  const verbunden = (a, b) => {
    for (let i = 0; i < W * H; i++) {
      if (gebietVon[i] !== a || !frei(i)) continue;
      const x = i % W, y = (i - x) / W;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && gebietVon[I(nx, ny)] === b && frei(I(nx, ny))) return true; }
    }
    return false;
  };
  for (const g of gebiete) for (const nid of g.nachbarn) {
    const h = gebiete.find((x) => x.id === nid);
    if (!h || h.index < g.index || verbunden(g.index, h.index)) continue;
    const start = []; for (let i = 0; i < W * H; i++) if (gebietVon[i] === g.index && frei(i)) start.push(i);
    if (start.length) schlage(start, (j) => gebietVon[j] === h.index && frei(j), (k) => k === g.index || k === h.index);
  }
}

function zugaengeFreischlagen(W, H, gebietVon, boden, gebiete, deko, themenDaten) {
  const geht = BODEN.map((b) => !!themenDaten.boeden?.[b]?.begehbar);
  const I = (x, y) => y * W + x, ERDE = BODEN.indexOf("erde"), WASSER = BODEN.indexOf("wasser");
  const begehbar = (i) => gebietVon[i] >= 0 && geht[boden[i]];
  // Bauplätze sind später oft bebaut (Gebäude sperren die Kachel): Sie zählen nicht als Verbindung, und ein
  // Zugang darf nicht über einen fremden Bauplatz führen
  const plaetze = new Set(gebiete.flatMap((g) => g.bauplaetze.map((p) => I(p.x, p.y))));
  const frei = (i) => begehbar(i) && !plaetze.has(i);
  // Zusammenhangsgebiete (4er-Nachbarschaft, ohne Bauplätze); die größte ist „das Land“
  const komp = new Int32Array(W * H).fill(-1), groesse = [];
  const fuelle = (start, n) => {
    const q = [start]; komp[start] = n; let m = 1;
    while (q.length) {
      const j = q.pop(), x = j % W, y = (j - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = I(nx, ny);
        if (komp[k] < 0 && frei(k)) { komp[k] = n; q.push(k); m++; }
      }
    }
    return m;
  };
  const zerlegen = () => { komp.fill(-1); groesse.length = 0; for (let i = 0; i < W * H; i++) if (komp[i] < 0 && frei(i)) groesse.push(fuelle(i, groesse.length)); return groesse.length ? groesse.indexOf(Math.max(...groesse)) : -1; };
  let land = zerlegen();
  if (land < 0) return;
  const brocken = new Set(deko.filter((d) => d.vorkommen).map((d) => I(d.x, d.y)));
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // Hat der Bauplatz eine freie Nachbarkachel (Tür, Wächter, Arbeiter), die zum Land gehört?
  const amLand = (p) => N4.some(([dx, dy]) => { const x = p.x + dx, y = p.y + dy; return x >= 0 && y >= 0 && x < W && y < H && komp[I(x, y)] === land; });
  // Weg von einer Startkachel zur ersten Land-Kachel (nicht über andere Bauplätze): begehbar kostet 1,
  // Fels/Glut 6 (+3, wenn dort ein Brocken liegt) – Wasser bleibt Wasser. Die Fels-/Glut-Kacheln werden Erde.
  const verbinde = (s) => {
    const kosten = new Float64Array(W * H).fill(Infinity), her = new Int32Array(W * H).fill(-1), offen = [[0, s]];
    kosten[s] = 0;
    let ziel = -1;
    while (offen.length) {
      let bi = 0;
      for (let k = 1; k < offen.length; k++) if (offen[k][0] < offen[bi][0]) bi = k;
      const [c, j] = offen.splice(bi, 1)[0];
      if (c > kosten[j]) continue;
      if (komp[j] === land) { ziel = j; break; }
      const x = j % W, y = (j - x) / W;
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = I(nx, ny);
        if (gebietVon[k] < 0 || boden[k] === WASSER || plaetze.has(k)) continue;
        const nc = c + (begehbar(k) ? 1 : 6 + (brocken.has(k) ? 3 : 0));
        if (nc < kosten[k]) { kosten[k] = nc; her[k] = j; offen.push([nc, k]); }
      }
    }
    if (ziel < 0) return false;   // nur über Wasser erreichbar – so lassen
    for (let k = her[ziel]; k >= 0 && k !== s; k = her[k]) if (!begehbar(k)) boden[k] = ERDE;
    land = zerlegen();
    return true;
  };
  for (const g of gebiete) for (const p of g.bauplaetze) {
    // ohne Zugang: vom Bauplatz selbst aus freischlagen
    if (!amLand(p)) verbinde(I(p.x, p.y));
    // jede freie Kachel rundum (dort stehen Wächter, Arbeiter, die Tür) gehört zum Land – keine Nischen
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = p.x + dx, y = p.y + dy;
      if ((!dx && !dy) || x < 0 || y < 0 || x >= W || y >= H) continue;
      const k = I(x, y);
      if (frei(k) && komp[k] !== land) verbinde(k);
    }
  }
}

// ---------- Abfragen ----------
export function gebietNachId(karte, id) { const k = karte.index.get(id); return k == null ? null : karte.gebiete[k]; }
export function gebietBei(karte, x, y) {
  const fx = Math.floor(x), fy = Math.floor(y);
  if (fx < 0 || fy < 0 || fx >= karte.breite || fy >= karte.hoehe) return null;
  const k = karte.gebietVon[fy * karte.breite + fx];
  return k < 0 ? null : karte.gebiete[k];
}
export function bodenBei(karte, x, y) {
  const fx = Math.floor(x), fy = Math.floor(y);
  if (fx < 0 || fy < 0 || fx >= karte.breite || fy >= karte.hoehe) return null;
  return BODEN[karte.boden[fy * karte.breite + fx]];
}
export function bauplatzBei(karte, x, y) {
  const g = gebietBei(karte, x, y);
  if (!g) return null;
  const fx = Math.floor(x), fy = Math.floor(y);
  const p = g.bauplaetze.find((b) => b.x === fx && b.y === fy);
  return p ? { gebiet: g, platz: p } : null;
}

// ---------- Spielzustand (serialisierbar, getrennt von der erzeugten Karte) ----------
export function startZustand(karte) {
  const besitz = {}, bebaut = {};
  for (const g of karte.gebiete) { besitz[g.id] = g.besitz; bebaut[g.id] = g.bauplaetze.map(() => null); }
  return { karte: karte.id, besitz, bebaut };
}
export function eigeneGebiete(karte, zustand) { return karte.gebiete.filter((g) => zustand.besitz[g.id] === "spieler"); }
// Erkundet = eigene Gebiete + deren direkte Nachbarn. Alles andere liegt im Nebel.
export function erkundet(karte, zustand) {
  const s = new Set();
  for (const g of eigeneGebiete(karte, zustand)) { s.add(g.id); for (const nb of g.nachbarn) s.add(nb); }
  return s;
}
export function sichtbarkeit(karte, zustand, id) {
  if (zustand.besitz[id] === "spieler") return "eigen";
  return erkundet(karte, zustand).has(id) ? "erkundet" : "nebel";
}
export function grenztAnEigenes(karte, zustand, id) {
  const g = gebietNachId(karte, id);
  return !!g && zustand.besitz[id] !== "spieler" && g.nachbarn.some((nb) => zustand.besitz[nb] === "spieler");
}
export function bauplaetzeFrei(zustand, id) { return (zustand.bebaut[id] || []).filter((b) => b == null).length; }

// Iso-Rahmen (Weltpixel) um die angegebenen Gebiete – z. B. für den Kamerastart auf eigenem Land + Nachbarn.
export function gebietsRahmen(karte, ids) {
  const set = new Set(ids.map((id) => karte.index.get(id)).filter((k) => k != null));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let y = 0; y < karte.hoehe; y++) for (let x = 0; x < karte.breite; x++) {
    if (!set.has(karte.gebietVon[y * karte.breite + x])) continue;
    x0 = Math.min(x0, (x - y - 1) * HW); x1 = Math.max(x1, (x - y + 1) * HW);
    y0 = Math.min(y0, (x + y) * HH); y1 = Math.max(y1, (x + y + 2) * HH);
  }
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}
