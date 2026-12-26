// Hafen-Gebiete (Heerfahrt 2): sichtbarer Handel – Steg, Marktstände, Kran und fremde Handelsschiffe.
// Reine Logik, kennt keine Darstellung. Alles ist rein dekorativ: kein Bauplatz, nicht anklickbar.
//
// hafenAnlage(karte, themen) legt je Hafen-Gebiet (bonus.hafen === true) deterministisch fest:
//   - den Steg (erste Kachel = Uferkachel des Gebiets, danach Wasserkacheln),
//   - zwei Marktstände, einen Kran und etwas Kleinkram (Kisten/Fässer) auf Landkacheln des Gebiets,
//     nie auf/neben einem Bauplatz und nicht dort, wo ein Gebäude sie verdecken würde,
//   - 2–3 Handelsschiffe mit je einer Route (Punkte nur auf Wasser), die sie zwischen Steg und offener See befahren.
// schiffZustand(anlage, nr, tSek) liefert die Lage eines Schiffs zur Zeit t (Hin- und Herfahrt mit Liegezeit am Steg).
// Es wird nichts gewürfelt: gleiche Karte = gleiche Anlage.

import { BODEN, hash2 } from "./gebietskarte.js";

export const LIEGEZEIT = 20;     // Sekunden am Steg (Zeit zum Ent- und Beladen durch die Hafenarbeiter)
const STEG_VERSATZ = 0.1, KRAN_ABSTAND = 0.44;   // Hafenarbeiter: seitlicher Versatz auf dem Steg bzw. am Kran (Kacheln)
const ARB_TEMPO = 1.1;           // Hafenarbeiter: Kacheln je Sekunde
const ARB_PAUSE = 1.2;           // Sekunden zum Aufnehmen/Absetzen einer Last
export const WENDEZEIT = 3;      // Sekunden Wende auf See
const TEMPO = 0.5;               // Kacheln je Sekunde im Durchschnitt (gemächlich)
const STEG_MAX = 3;              // Länge des Stegs über dem Wasser (Kacheln)
const ROUTE_MIN = 7, ROUTE_MAX = 12;   // gewünschte Fahrstrecke (Wegkosten) bis zum Wendepunkt
const SCHIFFE = 3;
const FERN = 10;                 // Fernfahrer fahren so weit (Kacheln) über den Kartenrand hinaus (verblassen ab dem Rand, nach 6 Kacheln unsichtbar)
const SEITE = 0.14;              // Rechtsverkehr: seitlicher Versatz der Schiffe (Kacheln)
const ANLEGE = 0.34;             // Das Schiff liegt so weit aus der Kachelmitte zum Steg hin

const N4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const N8 = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

export const istHafen = (g) => !!g?.bonus?.hafen;

export function hafenAnlage(karte, themen) {
  const aus = {};
  const W = karte.breite, H = karte.hoehe, wasserIdx = BODEN.indexOf("wasser");
  const inK = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const istW = (x, y) => inK(x, y) && karte.boden[y * W + x] === wasserIdx;
  const begehbar = (x, y) => inK(x, y) && karte.boden[y * W + x] !== wasserIdx && themen?.boeden?.[BODEN[karte.boden[y * W + x]]]?.begehbar !== false;
  // Wasserkörper (4er-Nachbarschaft) einmal für die ganze Karte
  const komp = new Int16Array(W * H).fill(-1), groesse = [];
  for (let i = 0; i < W * H; i++) {
    if (komp[i] >= 0 || !istW(i % W, (i / W) | 0)) continue;
    const id = groesse.length, st = [i]; let n = 0; komp[i] = id;
    while (st.length) {
      const j = st.pop(); n++;
      const x = j % W, y = (j / W) | 0;
      for (const [dx, dy] of N4) { const a = x + dx, b = y + dy; if (istW(a, b) && komp[b * W + a] < 0) { komp[b * W + a] = id; st.push(b * W + a); } }
    }
    groesse.push(n);
  }
  const deko = new Set((karte.deko || []).map((d) => d.x + "," + d.y));

  // Je Hafen: der Händler-Hafen (Steg, Stände, Kran, 3 Schiffe) und – gibt es einen Kai-Bauplatz – der Hafen des Spielers
  // am Kai (eigener Steg, 1 Schiff), der erst sichtbar wird, wenn dort der Handelsposten steht (Wunsch 16.12.2026).
  // Die Stege liegen auseinander; Schiffe fahren nicht durch den anderen Steg.
  const kacheln = (a) => new Set(a ? a.steg.kacheln.map((k) => k.x + "," + k.y) : []);
  for (const g of karte.gebiete) {
    if (!istHafen(g)) continue;
    // Abstand Händler-Steg ↔ Kai: möglichst 4 Felder, an kurzen Küsten (Silberhafen) notfalls weniger
    const haendler = (fremd) => { for (const ab of [4, 3, 2, 1]) { const h = baue(g, "haendler", fremd, ab); if (h) return h; } return null; };
    // der Hafen des Spielers zuerst (er ist wichtiger), die Händler weichen aus; danach der Kai-Hafen noch einmal mit
    // Rücksicht auf den Händler-Steg (damit sein Schiff nicht hindurchfährt)
    const hatKai = (g.bauplaetze || []).some((p) => p.kai);
    const kai0 = hatKai ? baue(g, "kai") : null;
    let a = kai0 ? haendler(kacheln(kai0)) : haendler(new Set());   // nie über den Kai-Steg hinweg
    let kaiA = hatKai && a ? baue(g, "kai", kacheln(a)) || kai0 : null;
    // Zu wenig Küste für zwei Stege (Silberhafen: offenes Meer nur an der Spitze): ein gemeinsamer Steg am Kai –
    // Händler wie bisher, dazu Arbeiter für den Handelsposten, sobald er auf dem Kai steht
    if (hatKai && !a) { a = baue(g, "geteilt"); kaiA = null; }
    if (a) { if (kaiA) a.kai = kaiA; aus[g.id] = a; }
  }
  return aus;

  function baue(g, modus = "haendler", fremd = new Set(), abstandKai = 4) {
    const istKai = modus === "kai", geteilt = modus === "geteilt";
    const gv = (x, y) => (inK(x, y) ? karte.gebietVon[y * W + x] : -1);
    const bp = g.bauplaetze;
    const bauplatz = (x, y) => bp.some((p) => p.x === x && p.y === y);
    const bauNah = (x, y, r) => bp.some((p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= r);
    // Ein Gebäude (≈ 40 px hoch, 30 px breit) würde dort stehende Stände verdecken (oder sie das Gebäude)
    const sichtFrei = (x, y) => bp.every((p) => {
      const dx = ((x - y) - (p.x - p.y)) * 16, dy = ((x + y) - (p.x + p.y)) * 8;
      return !(Math.abs(dx) < 30 && dy > -78 && dy < 14);
    });
    const land = (x, y) => gv(x, y) === g.index && begehbar(x, y);
    const standOk = (x, y) => land(x, y) && !bauNah(x, y, 1) && sichtFrei(x, y);

    // 1) Wasserkörper am Gebiet: der größte, der an Gebietsland grenzt
    let C = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!land(x, y)) continue;
      for (const [dx, dy] of N4) { const c = istW(x + dx, y + dy) ? komp[(y + dy) * W + x + dx] : -1; if (c >= 0 && (C < 0 || groesse[c] > groesse[C] || (groesse[c] === groesse[C] && c < C))) C = c; }
    }
    if (C < 0) return null;
    const imC = (x, y) => istW(x, y) && komp[y * W + x] === C;
    const offen = (x, y, r) => { let n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (imC(x + i, y + j)) n++; return n; };

    const fenster = 24;
    const nahLand = (x, y) => N8.some(([dx, dy]) => !istW(x + dx, y + dy));
    // Wegkosten auf dem Wasserkörper ab (sx, sy); die Stegkacheln sind gesperrt
    function dijkstra(sx, sy, ps, ex, ohneFenster = false) {
      const ok = (x, y) => imC(x, y) && !ps.has(x + "," + y) && (ohneFenster || (Math.abs(x - ex.x) <= fenster && Math.abs(y - ex.y) <= fenster));
      const dist = new Map(), vor = new Map(), key = (x, y) => y * W + x, heap = [[0, sx, sy]];
      dist.set(key(sx, sy), 0);
      const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
      const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
      while (heap.length) {
        const [c, x, y] = pop();
        if (c > dist.get(key(x, y))) continue;
        for (const [dx, dy] of N8) {
          const a = x + dx, b = y + dy;
          if (!ok(a, b)) continue;
          if (dx && dy && !(ok(x + dx, y) && ok(x, y + dy))) continue;   // keine Ecken schneiden
          const nc = c + (dx && dy ? 1.414 : 1) + (nahLand(a, b) ? 0.4 : 0);
          if (nc < (dist.has(key(a, b)) ? dist.get(key(a, b)) : Infinity)) { dist.set(key(a, b), nc); vor.set(key(a, b), key(x, y)); push([nc, a, b]); }
        }
      }
      return { dist, vor };
    }

    // 2) Steg: Uferkachel + bis zu 3 Wasserkacheln in einer Richtung; daneben mindestens ein Liegeplatz
    // Gibt es einen Kai-Bauplatz (gebietskarte.js 5b), beginnt der Steg direkt daneben – dort steht der Handelsposten
    // Kai-Hafen: der Steg beginnt direkt neben dem Kai. Händler-Hafen: mindestens 4 Felder vom Kai entfernt.
    const kai = (g.bauplaetze || []).find((p) => p.kai);
    const wurzelOk = (x, y) => istKai || geteilt ? land(x, y) && Math.abs(x - kai.x) + Math.abs(y - kai.y) === 1
      : standOk(x, y) && !fremd.has(x + "," + y) && (!kai || Math.max(Math.abs(x - kai.x), Math.abs(y - kai.y)) >= abstandKai);
    let best = null;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!wurzelOk(x, y)) continue;
      for (const d of N4) {
        const pier = [];
        for (let k = 1; k <= STEG_MAX && imC(x + d[0] * k, y + d[1] * k) && !fremd.has((x + d[0] * k) + "," + (y + d[1] * k)); k++) pier.push({ x: x + d[0] * k, y: y + d[1] * k });
        if (!pier.length) continue;
        const liegen = liegeplaetze(pier, d);
        if (!liegen.length) continue;
        const ende = pier[pier.length - 1], ps = new Set(pier.map((p) => p.x + "," + p.y));
        // Es muss ein langer Fahrweg übrig bleiben (der Steg darf die Fahrrinne nicht sperren)
        let reich = 0;
        for (const c of dijkstra(liegen[0].x, liegen[0].y, ps, ende).dist.values()) if (c > reich) reich = c;
        if (reich < 3.5) continue;
        let raum = 0;
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if ((i || j) && Math.hypot(i, j) <= 4.2 && standOk(x + i, y + j)) raum++;
        const wert = pier.length * 4 + Math.min(reich, ROUTE_MAX) * 1.2 + Math.min(offen(ende.x, ende.y, 3), 40) * 0.3 + Math.min(raum, 8) * 0.8 + (liegen[0].passt ? 3 : 0)
          - Math.hypot(x - g.mitte.x, y - g.mitte.y) * 0.15 + hash2(7, x, y) * 0.2;
        if (!best || wert > best.wert) best = { wert, x, y, d, pier, liegen };
      }
    }
    if (!best) return null;
    const { x: wx, y: wy, d, pier } = best;

    function liegeplaetze(pier, d) {
      const pk = new Set(pier.map((p) => p.x + "," + p.y)), out = [];
      const sx = -d[1], sy = d[0];
      pier.forEach((p, k) => {
        for (const s of [1, -1]) {
          const bx = p.x + sx * s, by = p.y + sy * s;
          if (!imC(bx, by) || pk.has(bx + "," + by)) continue;
          const passt = imC(bx + d[0], by + d[1]) && imC(bx - d[0], by - d[1]) && !pk.has((bx + d[0]) + "," + (by + d[1])) && !pk.has((bx - d[0]) + "," + (by - d[1]));
          out.push({ x: bx, y: by, zu: [-sx * s, -sy * s], passt, k, wert: (passt ? 10 : 0) + k * 0.5 + offen(bx, by, 2) * 0.2 });
        }
      });
      out.sort((a, b) => b.wert - a.wert || a.y - b.y || a.x - b.x);
      return out.slice(0, 2);
    }

    // 3) Stände, Kran, Kleinkram auf Land
    const pierSet = new Set(pier.map((p) => p.x + "," + p.y));
    const dichteDeko = (x, y) => { let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (deko.has((x + i) + "," + (y + j))) n++; return n; };
    const cand = [];
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      const x = wx + i, y = wy + j, dist = Math.hypot(i, j);
      if (!i && !j) continue;
      if (dist < 1.9 || dist > 5.2 || !standOk(x, y) || pierSet.has(x + "," + y)) continue;
      const ufer = N4.some(([dx, dy]) => istW(x + dx, y + dy)) ? 1.2 : 0;
      const vor = i * d[0] + j * d[1];   // Richtung Wasser: weiter vorn steht ein Stand eher im Weg der Schiffe
      cand.push({ x, y, wert: -dist + ufer - Math.max(0, vor) * 1.6 - dichteDeko(x, y) * 1.2 + hash2(11, x, y) * 0.4 });
    }
    cand.sort((a, b) => b.wert - a.wert || a.y - b.y || a.x - b.x);
    const staende = [];
    for (const c of cand) {
      if (staende.length >= 2) break;
      if (staende.some((s) => Math.max(Math.abs(s.x - c.x), Math.abs(s.y - c.y)) < 2)) continue;
      staende.push({ x: c.x, y: c.y, variante: staende.length });
    }
    if (staende.length < 2) for (const c of cand) {   // notfalls enger zusammen
      if (staende.length >= 2) break;
      if (!staende.some((s) => s.x === c.x && s.y === c.y)) staende.push({ x: c.x, y: c.y, variante: staende.length });
    }
    // Kran an der Stegwurzel – gibt es einen Kai daneben (dort steht der Handelsposten), auf das nächste freie Uferfeld
    let kx = wx, ky = wy;
    if (kai && !istKai && bauNah(wx, wy, 1)) {
      const frei = [];
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const x = wx + i, y = wy + j;
        if ((i || j) && land(x, y) && !bauNah(x, y, 1) && !pierSet.has(x + "," + y) && !staende.some((st) => st.x === x && st.y === y)) frei.push({ x, y, w: Math.hypot(i, j) - (N4.some(([dx, dy]) => istW(x + dx, y + dy)) ? 1 : 0) });
      }
      frei.sort((a, b) => a.w - b.w || a.y - b.y || a.x - b.x);
      if (frei.length) { kx = frei[0].x; ky = frei[0].y; }
    }
    const kran = { x: kx, y: ky, dx: d[0], dy: d[1] };
    const kram = [];
    const ort = (x, y, art, ox, oy) => kram.push({ x: x + ox, y: y + oy, art });
    staende.forEach((s, i) => { ort(s.x, s.y, i ? "fass" : "kiste", 0.78, 0.18); ort(s.x, s.y, i ? "sack" : "fass", 0.2, 0.82); });
    ort(kx, ky, "kiste", 0.25 + (d[0] > 0 ? 0 : 0.35), 0.25 + (d[1] > 0 ? 0 : 0.35));
    ort(kx, ky, "fass", 0.8 - (d[0] > 0 ? 0.4 : 0), 0.8 - (d[1] > 0 ? 0.4 : 0));

    // 4) Schiffe: Liegeplätze, Wege (Dijkstra auf dem Wasserkörper, Steg gesperrt), Wendepunkte
    const lieg = best.liegen.map((l) => {
      const px = l.x + 0.5 + l.zu[0] * ANLEGE, py = l.y + 0.5 + l.zu[1] * ANLEGE;
      return { x: l.x, y: l.y, px, py, achse: d.slice() };
    });
    // Sichtlinie auf dem Wasser (mit Randabstand, damit der Rumpf nicht ans Ufer streift)
    const frei = (ax, ay, bx, by) => {
      const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 0.1)), nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1);
      for (let i = 0; i <= n; i++) {
        const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n;
        if (!ok(Math.floor(x), Math.floor(y))) return false;
        for (const s of [-0.3, 0.3]) {
          const qx = Math.floor(x + nx * s), qy = Math.floor(y + ny * s);
          if (!istW(qx, qy)) return false;
          if (i * L / n > 1.1 && sperrSet.has(qx + "," + qy)) return false;   // vom Steg Abstand halten (am Liegeplatz nicht)
        }
      }
      return true;
    };
    const ziehen = (pts) => {   // Zickzack der Kachelmitten zu wenigen Punkten straffen
      const out = [pts[0]]; let i = 0;
      while (i < pts.length - 1) {
        let j = pts.length - 1;
        while (j > i + 1 && !frei(pts[i][0], pts[i][1], pts[j][0], pts[j][1])) j--;
        out.push(pts[j]); i = j;
      }
      return out;
    };
    const laenge = (r) => r.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0), 0);

    const sperrSet = new Set([...pierSet, ...fremd]), ende0 = pier[pier.length - 1];   // auch den anderen Steg meiden
    let fensterAn = true;   // Fernfahrer (unten) suchen ihren Weg über den ganzen Wasserkörper
    const ok = (x, y) => imC(x, y) && !sperrSet.has(x + "," + y) && (!fensterAn || (Math.abs(x - ende0.x) <= fenster && Math.abs(y - ende0.y) <= fenster));
    const lauf = lieg.map((l) => dijkstra(l.x, l.y, sperrSet, ende0));
    // Wendepunkte aus dem Wegkostenfeld des ersten Liegeplatzes
    const d0 = lauf[0].dist, cands = [];
    for (const [k, c] of d0) {
      const x = k % W, y = (k / W) | 0;
      if (c < 3) continue;
      cands.push({ x, y, c, w: Math.min(offen(x, y, 2), 20) * 0.5 + (c >= ROUTE_MIN && c <= ROUTE_MAX ? 12 : 0) + (c > ROUTE_MAX ? -(c - ROUTE_MAX) * 1.5 : 0) + hash2(13, x, y) * 1.5 });
    }
    cands.sort((a, b) => b.w - a.w || a.y - b.y || a.x - b.x);
    const ziele = [];
    for (const abst of [4, 3, 2, 1]) {
      for (const c of cands) {
        if (ziele.length >= (istKai ? 1 : SCHIFFE)) break;
        if (ziele.every((z) => Math.hypot(z.x - c.x, z.y - c.y) >= abst)) ziele.push(c);
      }
      if (ziele.length >= (istKai ? 1 : SCHIFFE)) break;
    }
    const schiffe = [];
    // Liegeplatz je Schiff: der Reihe nach, aber nur mit einer Ausfahrt von mindestens AUSFAHRT_MIN Feldern (am Kai liegt
    // ein Liegeplatz oft in einer engen Bucht – dort fuhr ein Schiff nur 1 Feld weit und „legte nie ab“)
    const AUSFAHRT_MIN = 3;
    const routeVon = (li, z) => {
      const L = lieg[li], { dist, vor } = lauf[li];
      let k = z.y * W + z.x;
      if (!dist.has(k)) return null;
      const kett = [];
      for (; k !== undefined; k = vor.get(k)) kett.push([(k % W) + 0.5, ((k / W) | 0) + 0.5]);
      kett.reverse();
      const route = ziehen([[L.px, L.py], ...kett]).map(([x, y]) => ({ x, y }));
      return route.length < 2 ? null : { route, laenge: laenge(route.map((p) => [p.x, p.y])) };
    };
    ziele.forEach((z, nr) => {
      for (let v = 0; v < lieg.length; v++) {
        const li = (nr + v) % lieg.length, r = routeVon(li, z);
        if (!r || r.laenge < AUSFAHRT_MIN) continue;
        schiffe.push({ nr: schiffe.length, liegeplatz: li, route: r.route, laenge: r.laenge });
        return;
      }
    });
    // Fernfahrer (Wunsch 16.12.2026: „als ob sie von weiter Ferne kommen“): Schiff 1 und 2 fahren vom Liegeplatz über
    // das Wasser bis an den Kartenrand und FERN Kacheln darüber hinaus aufs offene Meer; das dritte bleibt im Hafenbecken.
    // Geht das nicht (Wasser erreicht den Rand nicht), bleibt die Route im Becken.
    fensterAn = false;
    const B4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const sh of schiffe) {
      if (sh.nr % 3 === 2) continue;
      const L = lieg[sh.liegeplatz], { dist, vor } = dijkstra(L.x, L.y, sperrSet, L, true);
      let rand = null;
      for (const [k, c] of dist) {
        const x = k % W, y = (k / W) | 0;
        if (x !== 0 && y !== 0 && x !== W - 1 && y !== H - 1) continue;
        if (!rand || c < rand.c) rand = { k, c, x, y };
      }
      if (!rand) continue;
      const kett = [];
      for (let k = rand.k; k !== undefined; k = vor.get(k)) kett.push([(k % W) + 0.5, ((k / W) | 0) + 0.5]);
      kett.reverse();
      const innen = ziehen([[L.px, L.py], ...kett]);
      const [ax, ay] = rand.x === 0 ? B4[0] : rand.x === W - 1 ? B4[1] : rand.y === 0 ? B4[2] : B4[3];
      const quer = (sh.nr % 2 ? 1.5 : -1.5);   // die Fernfahrer laufen draußen nicht genau übereinander
      const e = innen[innen.length - 1];
      const route = [...innen, [e[0] + ax * 2, e[1] + ay * 2], [e[0] + ax * FERN - ay * quer, e[1] + ay * FERN + ax * quer]].map(([x, y]) => ({ x, y }));
      sh.route = route; sh.laenge = laenge(route.map((p) => [p.x, p.y])); sh.fern = true;
    }
    fensterAn = true;
    if (!schiffe.length) return null;
    const lmax = Math.max(...schiffe.map((s) => s.laenge));
    const fahrzeit = Math.max(8, lmax / TEMPO), zyklus = LIEGEZEIT + WENDEZEIT + 2 * fahrzeit;   // (längste; je Schiff: s.fahrzeit, s.zyklus)
    // Anlegekurs je Liegeplatz: parallel zum Steg, in die Richtung, aus der das Schiff ankommt
    schiffe.forEach((s, i) => {
      const r = s.route, ax = r[0].x - r[1].x, ay = r[0].y - r[1].y;   // Ankunftsrichtung = rückwärts auf dem Hinweg
      const dot = ax * d[0] + ay * d[1];
      s.anlegeKurs = Math.atan2(d[1] * (dot >= 0 ? 1 : -1), d[0] * (dot >= 0 ? 1 : -1));
      // Beim Ablegen dreht das Schiff meist um fast 180°: dann immer im Uhrzeigersinn (kein Umspringen der Drehrichtung)
      s.uturn = false;
      for (let q = 0; q <= 1.1; q += 0.05) {
        let dk = (richtungAn(r, Math.min(q, s.laenge), s.laenge) - s.anlegeKurs) % (2 * Math.PI);
        if (dk > Math.PI) dk -= 2 * Math.PI; if (dk < -Math.PI) dk += 2 * Math.PI;
        if (Math.abs(dk) > Math.PI - 0.7) s.uturn = true;
      }
      // eigene Fahrzeit je Schiff (sonst führen die Küstenschiffe so langsam wie die Fernfahrer)
      s.fahrzeit = Math.max(8, s.laenge / TEMPO); s.zyklus = LIEGEZEIT + WENDEZEIT + 2 * s.fahrzeit;
      s.versatz = (i * s.zyklus) / schiffe.length;
      s.tempo = s.laenge / s.fahrzeit;
      s.variante = i;
    });
    // 5) Hafenarbeiter (Wunsch 16.12.2026: „Personen entladen/beladen die Schiffe“): Weg vom Stegende über die Stegwurzel
    //    an Land bis vor einen Stand (Händler-Hafen) bzw. vor den Handelsposten auf dem Kai. Gearbeitet wird nur, solange
    //    ein Schiff dieses Stegs angelegt hat (arbeiterZustand).
    const fertigeStaende = istKai ? [] : staende, fertigerKran = istKai ? null : kran;
    const belegtLand = new Set([...fertigeStaende.map((st) => st.x + "," + st.y), ...(fertigerKran ? [fertigerKran.x + "," + fertigerKran.y] : [])]);
    const landWeg = (ziel) => {   // BFS über begehbares Land des Gebiets bis neben das Ziel (nicht über Bauplätze/Stände)
      const start = wx + "," + wy, vor = new Map([[start, null]]), q = [[wx, wy]];
      const neben = (x, y) => Math.abs(x - ziel.x) + Math.abs(y - ziel.y) === 1;
      for (let i = 0; i < q.length; i++) {
        const [x, y] = q[i];
        if (neben(x, y)) { const out = []; for (let k = x + "," + y; k; k = vor.get(k)) { const [px, py] = k.split(",").map(Number); out.push({ x: px + 0.5, y: py + 0.5 }); } return out.reverse(); }
        for (const [dx, dy] of N4) {
          const nx = x + dx, ny = y + dy, k = nx + "," + ny;
          if (vor.has(k) || !land(nx, ny) || bauplatz(nx, ny) || belegtLand.has(k) || q.length > 400) continue;
          vor.set(k, x + "," + y); q.push([nx, ny]);
        }
      }
      return null;
    };
    // zumKai: arbeitet für den Handelsposten auf dem Kai (nur sichtbar, wenn er dort steht)
    const ziele2 = istKai ? [kai, kai] : geteilt ? [...fertigeStaende, kai] : fertigeStaende;
    const ende = pier[pier.length - 1], arbeiter = [];
    ziele2.forEach((zz, i) => {
      const land2 = zz && landWeg(zz);
      if (!land2) return;
      // Auf dem Steg geht jeder leicht versetzt (sonst laufen zwei ineinander), am Kran vorbei statt durch das Fundament (Meldung 26.12.2026)
      const qx = -d[1], qy = d[0], n1 = land2[1] || { x: zz.x + 0.5, y: zz.y + 0.5 }, seite = Math.sign((n1.x - land2[0].x) * qx + (n1.y - land2[0].y) * qy || (zz.x + 0.5 - land2[0].x) * qx + (zz.y + 0.5 - land2[0].y) * qy) || (i % 2 ? 1 : -1);
      const neben = (p, q) => ({ x: p.x + qx * seite * q, y: p.y + qy * seite * q }), erst = pier[0], hat = fertigerKran && fertigerKran.x === wx && fertigerKran.y === wy;
      const weg = [neben({ x: ende.x + 0.5, y: ende.y + 0.5 }, STEG_VERSATZ), neben({ x: erst.x + 0.5, y: erst.y + 0.5 }, STEG_VERSATZ), neben(land2[0], hat ? KRAN_ABSTAND : STEG_VERSATZ), ...land2.slice(1)];
      arbeiter.push({ nr: arbeiter.length, weg, laenge: laenge(weg.map((p) => [p.x, p.y])), versatz: i * 2.4, hin: i % 2 ? "sack" : "kiste", zurueck: i % 2 ? "kiste" : "sack", zumKai: zz === kai });
    });
    return {
      gid: g.id, index: g.index, modus,
      steg: { wurzel: { x: wx, y: wy }, richtung: { dx: d[0], dy: d[1] }, kacheln: [{ x: wx, y: wy }, ...pier] },
      staende: fertigeStaende, kran: fertigerKran, kram: istKai ? [] : kram, liegeplaetze: lieg.map((l) => ({ x: l.x, y: l.y, px: l.px, py: l.py })),
      schiffe, zyklus, fahrzeit, liegezeit: LIEGEZEIT, wendezeit: WENDEZEIT, arbeiter,
    };
  }
}

// Felder (y * Breite + x), auf denen im Hafen etwas steht oder jemand geht: Steg, Stände, Kran, Kisten und die Wege der Arbeiter.
// Dort darf nichts Neues entstehen (neue Vorkommen, funde.js). Stände und Kran ragen über ihr Feld hinaus: ein Feld Abstand.
export function hafenFelder(karte, themen) {
  const aus = new Set(), dazu = (x, y, r = 0) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) aus.add((Math.floor(y) + b) * karte.breite + Math.floor(x) + a); };
  for (const h of Object.values(hafenAnlage(karte, themen))) for (const a of h.kai ? [h, h.kai] : [h]) {
    for (const k of a.steg.kacheln) dazu(k.x, k.y);
    for (const s of [...a.staende, a.kran]) if (s) dazu(s.x, s.y, 1);
    for (const k of a.kram || []) dazu(k.x, k.y);
    for (const m of a.arbeiter) for (const p of m.weg) dazu(p.x, p.y);
  }
  return aus;
}

// ---------- Hafenarbeiter ----------
// Lage eines Arbeiters zur Zeit t: Hat ein Schiff dieses Stegs angelegt, trägt er in ganzen Runden Last vom Stegende an
// Land (hin) und zurück (z. B. Kisten ausladen, Säcke einladen). Ohne Schiff arbeitet er trotzdem (Meldung 16.12.2026):
// abwechselnd Kisten vom Steg zum Stand einräumen und dort schlichten, bzw. Säcke für das nächste Schiff ans Stegende
// bereitstellen. Jede Runde beginnt und endet am Stegende – so springt nichts, wenn ein Schiff kommt oder geht.
// → { x, y, pose: "stehen" | "gehen" | "knien", traegt: "kiste" | "sack" | null, blick: Richtung (Kacheln), arbeitet (= am Schiff) }
export function arbeiterZustand(anlage, nr, tSek) {
  const A = anlage.arbeiter?.[nr];
  if (!A) return null;
  const L = A.laenge, gehZeit = L / ARB_TEMPO, runde = 2 * gehZeit + 2 * ARB_PAUSE;
  const start = A.weg[0], ruhe = { x: start.x, y: start.y, pose: "stehen", traegt: null, blick: richtungAn(A.weg.map((p) => p), 0, L), arbeitet: false };
  // Runden auf festem Zeitraster: eine Runde findet nur statt, wenn während der GANZEN Runde ein Schiff anliegt – so
  // beginnt und endet jede Runde am Stegende (auch wenn zwei Schiffe einander am Steg ablösen)
  const T0 = tSek - A.versatz, k = Math.floor(T0 / runde), rs = k * runde + A.versatz;
  const liegtGanz = anlage.schiffe.some((sh) => {
    const Z = sh.zyklus ?? anlage.zyklus, u = (((rs + sh.versatz) % Z) + Z) % Z;
    return u + runde <= anlage.liegezeit;
  });
  const p = T0 - k * runde, am = liegtGanz;
  const auf = (s, last, rueck) => { const q = aufRoute(A.weg, s); return { x: q.x, y: q.y, pose: "gehen", traegt: last, blick: richtungAn(A.weg, s, L) + (rueck ? Math.PI : 0), arbeitet: am }; };
  if (!am) {   // kein Schiff: Hafenarbeit an Land (gerade Runden einräumen, ungerade bereitstellen)
    const e = A.weg[A.weg.length - 1], amStand = { x: e.x, y: e.y, blick: richtungAn(A.weg, L, L), arbeitet: false };
    const einraeumen = ((k % 2) + 2) % 2 === 0, last = einraeumen ? A.hin : A.zurueck;
    if (p < ARB_PAUSE) return { ...ruhe, pose: "knien", traegt: einraeumen ? null : last };                       // am Steg: aufnehmen bzw. abstellen
    if (p < ARB_PAUSE + gehZeit) return auf(L * (p - ARB_PAUSE) / gehZeit, einraeumen ? last : null, false);    // zum Stand
    if (p < 2 * ARB_PAUSE + gehZeit) return { ...amStand, pose: "knien", traegt: null };                         // schlichten bzw. aufnehmen
    return auf(L * (1 - (p - 2 * ARB_PAUSE - gehZeit) / gehZeit), einraeumen ? null : last, true);              // zurück zum Steg
  }
  if (p < ARB_PAUSE) return { ...ruhe, traegt: A.hin, arbeitet: true };                                         // Last vom Schiff nehmen
  if (p < ARB_PAUSE + gehZeit) return auf(L * (p - ARB_PAUSE) / gehZeit, A.hin, false);                         // an Land tragen
  if (p < 2 * ARB_PAUSE + gehZeit) { const e = A.weg[A.weg.length - 1]; return { x: e.x, y: e.y, pose: "stehen", traegt: A.zurueck, blick: richtungAn(A.weg, L, L), arbeitet: true }; }
  return auf(L * (1 - (p - 2 * ARB_PAUSE - gehZeit) / gehZeit), A.zurueck, true);                                // zurück aufs Schiff
}

// ---------- Schiffsbewegung ----------
const glatt = (p) => p * p * (3 - 2 * p);
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const wink = (a, b, p) => { let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * p; };
function aufRoute(r, s) {   // Punkt in Weglänge s (Kacheln) entlang der Route
  let rest = Math.max(0, s);
  for (let i = 1; i < r.length; i++) {
    const l = Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y);
    if (rest <= l || i === r.length - 1) { const p = l ? Math.min(1, rest / l) : 0; return { x: r[i - 1].x + (r[i].x - r[i - 1].x) * p, y: r[i - 1].y + (r[i].y - r[i - 1].y) * p }; }
    rest -= l;
  }
  return { x: r[0].x, y: r[0].y };
}
function richtungAn(r, s, L) {   // Fahrtrichtung (Winkel in Kachelkoordinaten) mit Vorausschau geglättet
  const a = aufRoute(r, Math.max(0, s - 0.45)), b = aufRoute(r, Math.min(L, s + 0.45));
  return Math.atan2(b.y - a.y, b.x - a.x);
}

// Lage von Schiff nr zur Zeit tSek (Sekunden, läuft nur bei laufendem Spiel).
// Ergebnis: { x, y (Kachelkoordinaten), kurs (Winkel in Kachelkoordinaten, 0 = +x), phase: "liegt"|"hin"|"wendet"|"zurueck", fahrt: 0..1 }
export function schiffZustand(anlage, nr, tSek) {
  const sh = anlage.schiffe[nr], r = sh.route, L = sh.laenge, Z = sh.zyklus ?? anlage.zyklus, F = sh.fahrzeit ?? anlage.fahrzeit;
  const u = (((tSek + sh.versatz) % Z) + Z) % Z;
  const D = anlage.liegezeit, Wd = anlage.wendezeit;
  const sanft = (p) => 0.5 * p + 0.5 * glatt(p);   // gemächlich anfahren und ausrollen
  let s, phase, aus;   // aus = Fahrtrichtung: +1 hin, -1 zurück
  if (u < D) { s = 0; phase = "liegt"; aus = 1; }
  else if (u < D + F) { const p = (u - D) / F; s = L * sanft(p); phase = "hin"; aus = 1; }
  else if (u < D + F + Wd) { s = L; phase = "wendet"; aus = 1; }
  else { const p = (u - D - F - Wd) / F; s = L * (1 - sanft(p)); phase = "zurueck"; aus = -1; }
  const pos = aufRoute(r, s);
  let kurs;
  if (phase === "liegt") kurs = sh.anlegeKurs;
  else if (phase === "wendet") {
    const k0 = richtungAn(r, L, L), w = glatt((u - D - F) / Wd);
    kurs = k0 + Math.PI * w;   // ganze Drehung um 180°
  } else {
    let k = richtungAn(r, s, L);
    if (aus < 0) k += Math.PI;
    // nahe am Steg: in den Anlegekurs ein- bzw. ausdrehen
    const w = 1 - klemme(s / 1.1, 0, 1);
    if (aus > 0 && sh.uturn) kurs = sh.anlegeKurs + ((((k - sh.anlegeKurs) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) * (1 - glatt(w));
    else kurs = wink(k, sh.anlegeKurs, glatt(w));
  }
  // Rechtsverkehr: etwas zur Seite (am Steg nicht); bei der Wende wechselt das Schiff die Seite
  const k1 = richtungAn(r, phase === "wendet" ? L : s, L);
  let sw = (phase === "liegt" ? 0 : klemme(s / 1.6, 0, 1)) * aus;
  if (phase === "wendet") sw = 1 - 2 * glatt((u - D - F) / Wd);
  const x = pos.x - Math.sin(k1) * SEITE * sw, y = pos.y + Math.cos(k1) * SEITE * sw;
  return { x, y, kurs, phase, fahrt: s / (L || 1), s };
}
