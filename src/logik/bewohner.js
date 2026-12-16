// Sichtbare Bewohner der Siedlung (Begleit-Simulation) – reine Logik, kennt keine Darstellung.
//
// Die Wirtschaft (wirtschaft.js) bleibt die Rechenbasis: wie viele Siedler es gibt, wer wo
// arbeitet und wie viel produziert wird. Dieses Modul spielt das SICHTBAR nach:
//   - jeder Siedler hat ein Zuhause (Langhaus / Wohnhaus) mit Feuerstelle,
//   - Untätige sitzen am Feuer und schlendern ab und zu herum,
//   - Arbeiter gehen zu ihrem Gebäude und tun dort ihre Arbeit:
//       Holzfäller fällen Bäume (Baum fällt → Stumpf → junger Baum wächst nach),
//       Jäger pirschen sich an Rehe heran und schießen, tragen das Fleisch heim,
//       Steinbruch/Mine hacken Stein/Erz, Fischer angeln, Bauern hacken das Feld,
//   - Baustellen bekommen Helfer mit Hammer.
// Es verändert NIE den Wirtschafts-Zustand. Alles deterministisch (eigene Saat).
// Koordinaten: Kachelkoordinaten als Kommazahl (Kachelmitte = x + 0.5).
//
// Zweite Fraktion: neueBewohner(..., { clan: "raben" }) spielt dasselbe für den Rabenclan (Gegner-KI,
// ki.js) nach – reine Anzeige: Land = Gebiete mit Besitz "gegner", Gebäude = z.ki.bebaut, Anzahl
// Figuren = Bevölkerung z.ki.raben.bev. Die KI kennt keine Arbeiter je Gebäude; die Verteilung wird
// hier nur für die Anzeige abgeleitet (Baustellen zuerst, dann Arbeitsplätze reihum, einer bleibt
// am Feuer). Die KI-Baustellen laufen wie bisher ohne Figuren – W.amBauen wird dort nicht genutzt.

import { BODEN } from "./gebietskarte.js";
import { alleGebaeude, stufeDef, gebaeudeDef, lagerVoll, foerderQuelle, schmelzeStatus, erzVerteilung, schmelzVerteilung } from "./wirtschaft.js";
import { aktiveBrocken, alleBrocken } from "./vorkommen.js";
import { findePfadGitter } from "./wege.js";

export const TEMPO = 1.8;           // Kacheln je Sekunde (Siedler)
export const REH_TEMPO = 1.5;
export const RADIUS_HOLZ = 4;       // Arbeitsumkreis Holzfäller (Kacheln)
export const RADIUS_JAGD = 5;
export const BAEUME_MIN = 6;        // so viele Bäume wachsen mindestens um eine Holzfällerhütte
export const BAEUME_PFLANZ_MAX = 14; // bis zu so vielen Bäumen pflanzen Holzfäller nach, wenn gerade keiner steht
export const TIERE_JE_HUETTE = 6;          // Wild je Jagdhütte – genug, dass alle Jäger zu tun haben
export const REHE_JE_HUETTE = TIERE_JE_HUETTE;   // alter Name
// Wildarten: Anteil beim Nachwachsen und Lauftempo (Kacheln/s)
export const WILD = [
  { art: "reh", anteil: 0.35, tempo: 1.5 },
  { art: "hase", anteil: 0.3, tempo: 2.2 },
  { art: "wildschwein", anteil: 0.2, tempo: 1.2 },
  { art: "hirsch", anteil: 0.15, tempo: 1.6 },
];
// Zahme Tiere am Viehhof (reine Anzeige): Kühe, Schafe, Ziegen und Schweine grasen auf der Weide ums Gebäude.
// Stufe 1: 2 Kühe + 2 Schafe + 1 Ziege + 1 Schwein, je weitere Stufe von jeder Art eines mehr.
// Kühe und Ziegen werden gemolken, Schafe geschoren, Schweine ab und zu geschlachtet. Nie gejagt, laufen nicht weg.
export const VIEH = {
  kuehe: 2, schafe: 2, ziegen: 1, schweine: 1, jeStufe: 1,
  rMin: 1.8, rMax: 3.8,                      // Weide: Abstand zur Hofmitte (Kacheln)
  kuh: { tempo: 0.45 }, schaf: { tempo: 0.6 }, ziege: { tempo: 0.7 }, schwein: { tempo: 0.5 },
};
export const ZEIT = {
  hacken: 4, fallen: 0.9, stumpf: 25, wachsen: 35, spriessen: 3,
  schuss: 1.2, pfeil: 0.45, aufheben: 0.8, rehNeu: 6, ablegen: 0.8, ruhen: 2,
  steinHacken: 5, angeln: 6, feld: 4, sync: 0.5,
};
const WERKZEUG = { holzfaeller: "axt", jaeger: "bogen", steinmetz: "spitzhacke", mine: "spitzhacke", hof: "sense", getreidefarm: "sense", fischer: "angel", schmiede: "hammer" };
const LAST = { holzfaeller: "holz", jaeger: "fleisch", steinmetz: "stein", mine: "erz", fischer: "fisch" };
const WOHNEN = new Set(["langhaus", "haus"]);
export const RABEN_MAX = 30;        // höchstens so viele Raben-Figuren (Leistung, z. B. iPhone)

// ---------- Zufall (eigener, speicherbarer Zustand) ----------
function zufall(W) {
  let t = (W.rng = (W.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const zwischen = (W, a, b) => a + (b - a) * zufall(W);
const schluessel = (x, y) => x + "," + y;

// ---------- Anlegen ----------
export function neueBewohner(karte, themen, saat = 1, opts = {}) {
  const clan = opts && opts.clan === "raben" ? "raben" : null;
  const n = karte.breite * karte.hoehe;
  const begeh = new Uint8Array(n);
  for (let i = 0; i < n; i++) begeh[i] = karte.gebietVon[i] >= 0 && themen.boeden[BODEN[karte.boden[i]]]?.begehbar ? 1 : 0;
  // Lichtungen um Bauplätze: dort wachsen keine neuen Bäume
  const lichtung = new Set();
  for (const g of karte.gebiete) for (const p of g.bauplaetze) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) lichtung.add(schluessel(p.x + dx, p.y + dy));
  return {
    clan,
    rng: ((clan ? saat + 7919 : saat) * 2654435761) | 0, zeit: 0, syncRest: 0, naechsteId: 1, dynVersion: 0,
    begeh, lichtung, figuren: [], rehe: [], vieh: [], baeume: new Map(), feuer: [], pfeile: [], status: new Map(), felder: new Map(),
    _sig: "", _orte: new Map(), _jagd: new Map(), _wald: new Set(),
  };
}

// ---------- Sichern & Wiederherstellen (mit dem Spielstand gespeichert) ----------
// Damit nach dem Neuladen (oder auf einem anderen Gerät) niemand aus dem Langhaus kommt: Wo jeder Siedler steht,
// welche Arbeit er hat, was er trägt; dazu Tiere und Bäume (gefällt, nachwachsend). Laufende Handgriffe werden
// nicht gespeichert – jeder macht ab seinem Platz mit der nächsten Tätigkeit weiter, wer etwas trägt, bringt es heim.
const SICHER_VERSION = 1;
const r2 = (n) => Math.round(n * 100) / 100;
export function bewohnerSichern(W) {
  const tier = (t) => ({ id: t.id, art: t.art, heim: t.heim, hx: t.hx, hy: t.hy, var: t.var, tempo: t.tempo, x: r2(t.x), y: r2(t.y), blick: t.blick });
  return {
    v: SICHER_VERSION, zeit: r2(W.zeit), rng: W.rng, naechsteId: W.naechsteId,
    figuren: W.figuren.filter((f) => !f.drin).map((f) => ({ id: f.id, x: r2(f.x), y: r2(f.y), kleid: f.kleid, blick: f.blick,
      job: f.job ? { key: f.job.key, art: f.job.art, typ: f.job.typ } : null, heim: f.heim, traegt: f.traegt || null })),
    vieh: W.vieh.filter((v) => !v.folgt).map(tier),
    rehe: W.rehe.filter((r) => r.zustand !== "tot").map(tier),
    baeume: [...W.baeume.values()].map((b) => ({ x: b.x, y: b.y, art: b.art, zustand: b.zustand === "faellt" ? "stumpf" : b.zustand, p: r2(b.p || 0), t: r2(b.t || 0), deko: !!b.deko })),
    viehPause: W._viehPause ? { ...W._viehPause } : null,
    // Getreidefelder: je Hof die Kacheln mit Phase (Index in FELD_PHASEN), Wachstum und Restzeit
    felder: [...(W.felder || new Map())].map(([key, fd]) => [key, fd.kacheln.map((k) => [k.x, k.y, FELD_PHASEN.indexOf(k.phase), r2(k.wachs || 0), r2(k.t || 0)])]),
  };
}
export function bewohnerLaden(W, karte, s) {
  if (!s || s.v !== SICHER_VERSION) return false;
  W.zeit = s.zeit || 0; W.rng = s.rng | 0; W.naechsteId = Math.max(W.naechsteId, s.naechsteId || 1);
  W.figuren = (s.figuren || []).map((o) => ({ ...o, zustand: "neu", pose: "stehen", hinten: false, pfad: [], endziel: null, danach: null, timer: 0,
    werkzeug: null, _geladen: true, ...(W.clan ? { clan: W.clan } : {}) }));
  const tier = (o, zustand) => ({ ...o, zustand, pose: zustand, t: 1 + (o.id % 3), pfad: [], endziel: null, reserviert: 0, hinten: false });
  W.vieh = (s.vieh || []).map((o) => tier(o, "grasen"));
  W.rehe = (s.rehe || []).map((o) => tier(o, "grasen"));
  W.baeume = new Map((s.baeume || []).map((b) => [schluessel(b.x, b.y), { ...b, reserviert: 0 }]));
  W._viehPause = s.viehPause || {};
  W.felder = new Map((s.felder || []).map(([key, l]) => [key, { kacheln: l.map(([x, y, ph, wachs, t]) => ({ x, y, phase: FELD_PHASEN[ph] || "leer", wachs, t, res: null, aktiv: true })) }]));
  W.dynVersion++;
  return true;
}

// ---------- Hilfen Karte ----------
// Begehbar = Land (kein Wasser/Fels) UND – sobald der Besitz bekannt ist – nur EIGENES Gebiet.
// Siedler, Wild und neue Bäume bleiben so innerhalb der eigenen Grenzen.
function begehbar(W, karte, x, y) {
  if (!(x >= 0 && y >= 0 && x < karte.breite && y < karte.hoehe)) return false;
  const i = y * karte.breite + x;
  // Kacheln mit Gebäuden (auch Baustellen) sind kein Weg – niemand läuft durch ein Haus
  return W.begeh[i] === 1 && (!W._eigen || W._eigen[karte.gebietVon[i]] === 1) && !(W._gebaeude && W._gebaeude.has(i));
}
export function istEigen(W, karte, x, y) { return begehbar(W, karte, Math.floor(x), Math.floor(y)); }
function platzVon(karte, gid, nr) { const g = karte.gebiete[karte.index.get(gid)]; return g ? g.bauplaetze[nr] : null; }
// Türplatz neben dem Gebäude (vorne rechts), sonst ein begehbarer Nachbar.
// Bei Wohnhäusern bleibt die Kachel direkt vorne (x+1,y+1) für die Feuerstelle frei.
function tuer(W, karte, p) {
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1]]) if (begehbar(W, karte, p.x + dx, p.y + dy)) return { x: p.x + dx + 0.5, y: p.y + dy + 0.5 };
  return { x: p.x + 0.5, y: p.y + 0.5 };
}
// Feuerstelle direkt VOR dem Haus (x+1,y+1 = auf dem Bildschirm genau darunter) – dort ist
// sie am besten sichtbar und wird nicht von Haus oder Bäumen verdeckt.
function feuerPlatz(W, karte, p) {
  for (const [dx, dy] of [[1, 1], [0, 1], [1, 0], [-1, 1], [1, -1]]) if (begehbar(W, karte, p.x + dx, p.y + dy)) return { x: p.x + dx + 0.5, y: p.y + dy + 0.5 };
  return { x: p.x + 0.5, y: p.y + 1.1 };
}
// Nächster begehbarer Kachelmittelpunkt in einem Umkreis, der eine Bedingung erfüllt
function sucheKachel(W, karte, cx, cy, r, pruef) {
  let best = null, bd = Infinity;
  const x0 = Math.floor(cx), y0 = Math.floor(cy);
  for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) {
    if (!begehbar(W, karte, x, y) || !pruef(x, y)) continue;
    const d = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
    if (d <= r * r + 1e-9 && d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5 }; }
  }
  return best;
}
function zufallsKachel(W, karte, cx, cy, rMin, rMax, pruef = () => true) {
  for (let i = 0; i < 24; i++) {
    const w = zufall(W) * Math.PI * 2, r = zwischen(W, rMin, rMax);
    const x = Math.floor(cx + Math.cos(w) * r), y = Math.floor(cy + Math.sin(w) * r);
    if (begehbar(W, karte, x, y) && pruef(x, y)) return { x: x + 0.5, y: y + 0.5 };
  }
  return null;
}

// ---------- Wegfindung (A*, 8 Richtungen, keine Ecken abschneiden) ----------
export function findePfad(W, karte, von, nach, maxKnoten = 2500) {
  const B = karte.breite, sx = Math.floor(von.x), sy = Math.floor(von.y), zx = Math.floor(nach.x), zy = Math.floor(nach.y);
  if (sx === zx && sy === zy) return [];
  if (!begehbar(W, karte, zx, zy)) return null;
  const start = sy * B + sx, ziel = zy * B + zx;
  const g = new Map([[start, 0]]), her = new Map();
  const offen = [[0, start]];      // binärer Haufen nach f
  const push = (e) => { offen.push(e); let i = offen.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (offen[p][0] <= offen[i][0]) break; [offen[p], offen[i]] = [offen[i], offen[p]]; i = p; } };
  const pop = () => { const top = offen[0], last = offen.pop(); if (offen.length) { offen[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < offen.length && offen[l][0] < offen[m][0]) m = l; if (r < offen.length && offen[r][0] < offen[m][0]) m = r; if (m === i) break; [offen[m], offen[i]] = [offen[i], offen[m]]; i = m; } } return top; };
  const h = (i) => { const x = i % B, y = (i - x) / B, dx = Math.abs(x - zx), dy = Math.abs(y - zy); return dx + dy - 0.586 * Math.min(dx, dy); };
  let gezaehlt = 0;
  while (offen.length && gezaehlt++ < maxKnoten) {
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
      if (!begehbar(W, karte, nx, ny)) continue;
      if (dx && dy && (!begehbar(W, karte, x + dx, y) || !begehbar(W, karte, x, y + dy))) continue;
      const j = ny * B + nx, ng = gi + (dx && dy ? 1.4142 : 1);
      if (g.has(j) && g.get(j) <= ng) continue;
      g.set(j, ng); her.set(j, i); push([ng + h(j), j]);
    }
  }
  return null;
}

// ---------- Figuren-Bewegung ----------
function geheZu(W, karte, f, ziel, danach) {
  const pfad = findePfad(W, karte, f, ziel);
  // Kein Weg gefunden (sehr selten): direkt hingehen, statt stecken zu bleiben
  f.pfad = pfad ? pfad : [];
  f.endziel = { x: ziel.x, y: ziel.y };
  f.zustand = "gehen"; f.danach = danach;
}
function bewege(f, dt, tempo) {
  let rest = tempo * dt;
  while (rest > 1e-9) {
    const z = f.pfad.length ? f.pfad[0] : f.endziel;
    if (!z) return true;
    const dx = z.x - f.x, dy = z.y - f.y, d = Math.hypot(dx, dy);
    if (d > 1e-6) { f.blick = dx - dy >= 0 ? "rechts" : "links"; f.hinten = dx + dy < -1e-6; }
    if (d <= rest) { f.x = z.x; f.y = z.y; rest -= d; if (f.pfad.length) f.pfad.shift(); else { f.endziel = null; return true; } }
    else { f.x += (dx / d) * rest; f.y += (dy / d) * rest; rest = 0; }
  }
  return false;
}
function schaueZu(f, x, y) { const dx = x - f.x, dy = y - f.y; f.blick = dx - dy >= 0 ? "rechts" : "links"; f.hinten = dx + dy < -0.2; }

// ---------- Abgleich mit der Wirtschaft ----------
// Gebäude des Rabenclans (nur auf Land, das ihm gerade gehört) als Kopien – z.ki.bebaut bleibt unberührt
function rabenGebaeude(karte, z) {
  const out = [], bebaut = z.ki?.bebaut;
  if (!bebaut) return out;
  for (const g of karte.gebiete) {
    if (z.besitz[g.id] !== "gegner") continue;
    (bebaut[g.id] || []).forEach((b, nr) => { if (b) out.push({ gid: g.id, nr, g: { typ: b.typ, stufe: b.stufe || 1, bau: b.bau ? true : null, arbeiter: 0, clan: "raben" } }); });
  }
  return out;
}
// Wie viele Raben-Figuren? = Bevölkerung des Clans (gedeckelt); besiegt/inaktiv → keine
function rabenAnzahl(z) {
  const r = z.ki?.raben;
  if (!r || !r.aktiv || r.besiegt) return 0;
  return Math.max(0, Math.min(RABEN_MAX, Math.floor(r.bev || 0)));
}
// Arbeiter je Raben-Gebäude ableiten (nur Anzeige, deterministisch): Baustellen bekommen je 2 Bauarbeiter
// vorab, einer bleibt am Feuer, der Rest verteilt sich reihum auf die Arbeitsplätze (erst je einer, dann mehr).
function rabenArbeiter(geb, D, n) {
  const bau = geb.filter((b) => b.g.bau).length;
  let pool = Math.max(0, n - Math.min(n, bau * 2) - 1);
  const plaetze = geb.filter((b) => !b.g.bau).map((b) => ({ b, max: stufeDef(D, b.g.typ, b.g.stufe)?.arbeiter || 0 })).filter((q) => q.max > 0);
  for (let runde = 1; pool > 0; runde++) {
    let vergeben = false;
    for (const q of plaetze) { if (pool > 0 && q.max >= runde) { q.b.g.arbeiter++; pool--; vergeben = true; } }
    if (!vergeben) break;
  }
}

// Erz-Kette: Status von Schmelze und Schmiede (gleiche Rangfolge wie bei den anderen Gebäuden)
//   Schmelze: leer (niemand da) vor voll (Lager fürs Ergebnis voll) vor zutaten (Erz fehlt im Lager) vor platz
//   Schmiede: leer nur, wenn ein Auftrag läuft und der Schmied fehlt (ohne Auftrag gibt es nichts zu tun)
function erzStatus(W, z, D, b, d) {
  const plaetze = stufeDef(D, b.g.typ, b.g.stufe)?.arbeiter || 0, arbeiter = b.g.arbeiter || 0, x = b.p.x, y = b.p.y;
  if (d.auftraege) { if (b.g.schmieden && plaetze > 0 && arbeiter === 0) W.status.set(b.key, { art: "leer", x, y }); return; }
  const st = schmelzeStatus(z, D, b.g);
  if (plaetze > 0 && arbeiter === 0) W.status.set(b.key, { art: "leer", voll: st.art === "voll", ware: st.ware, x, y });
  else if (st.art === "voll") W.status.set(b.key, { art: "voll", ware: st.ware, x, y });
  else if (st.art === "zutaten") W.status.set(b.key, { art: "zutaten", fehlt: st.fehlt, x, y });
  else if (arbeiter < plaetze) W.status.set(b.key, { art: "platz", frei: plaetze - arbeiter, x, y });
}

function sync(W, karte, z, D) {
  const geb = (W.clan ? rabenGebaeude(karte, z) : alleGebaeude(z)).map(({ gid, nr, g }) => ({ gid, nr, g, key: gid + "/" + nr, p: platzVon(karte, gid, nr) })).filter((b) => b.p);
  geb.sort((a, b) => (a.key < b.key ? -1 : 1));
  if (W.clan) rabenArbeiter(geb, D, rabenAnzahl(z));
  // Ankunftsmeldungen an Kriegerhallen nie höher als die Rekruten, die wirklich drin sind (veraltete Meldungen weg)
  if (W.rekrutDa) for (const [key, n] of W.rekrutDa) {
    const drin = W.figuren.filter((f) => f.job?.art === "rekrut" && f.drin && f.job.key === key).length;
    if (Math.min(n, drin) > 0) W.rekrutDa.set(key, Math.min(n, drin)); else W.rekrutDa.delete(key);
  }
  // Orte (Tür, Feuer) je Gebäude – nur neu, wenn sich die Gebäude ändern
  const sig = geb.map((b) => b.key + b.g.typ + b.g.stufe + (b.g.abriss ? "x" : "")).join("|");
  if (sig !== W._sig) {
    W._sig = sig; W._orte = new Map(); W.feuer = [];
    for (const b of geb) {
      const o = { tuer: tuer(W, karte, b.p), p: b.p, typ: b.g.typ };
      if (WOHNEN.has(b.g.typ) && b.g.stufe >= 1 && !b.g.abriss) { o.feuer = feuerPlatz(W, karte, b.p); W.feuer.push({ x: o.feuer.x, y: o.feuer.y, gross: b.g.typ === "langhaus", heim: b.key }); }
      W._orte.set(b.key, o);
    }
  }
  // Arbeit ruht? Lager für die Ware voll oder Vorrat im Gebiet erschöpft → Status je Gebäude
  // Gebäudekacheln (für die Wegfindung gesperrt)
  W._gebaeude = new Set(geb.map((b) => b.p.y * karte.breite + b.p.x));
  // eigene Gebiete (für Wegfindung, Wild, Bäume)
  const eigen = new Uint8Array(karte.gebiete.length), besitzer = W.clan ? "gegner" : "spieler";
  karte.gebiete.forEach((g, k) => { eigen[k] = z.besitz[g.id] === besitzer ? 1 : 0; });
  W._eigen = eigen;
  felderAbgleichen(W, karte, geb);
  W.status = new Map();
  if (!W.clan) for (const b of geb) {   // Arbeits-Status nur für deine Gebäude (der Rabenclan hat kein Lager/Vorrat im Sinne der Wirtschaft)
    const d = gebaeudeDef(D, b.g.typ);
    if (b.g.stufe >= 1 && !b.g.bau && !b.g.abriss && (d?.rezepte || d?.auftraege)) { erzStatus(W, z, D, b, d); continue; }
    if (!(d?.rohstoff || d?.umgebung) || b.g.stufe < 1 || b.g.bau || b.g.abriss) continue;
    let quelle = null, rest = -1;
    if (d.rohstoff) {
      for (const id of d.rohstoff) { const v = z.vorrat[b.gid]?.[id]; if (v != null && v > rest) { rest = v; quelle = id; } }
      if (!quelle) continue;
    } else rest = Infinity;   // Felder/Wasser gehen nie aus
    // Ware wie in der Produktion (Mine: das Erz, das gerade gefördert wird); erschöpft erst, wenn ALLES leer ist
    const fq = d.rohstoff ? foerderQuelle(z, D, d, b.gid)?.id || quelle : null;
    const ware = d.rohstoff ? d.ertrag?.[fq] || fq : d.ertrag_umgebung || "nahrung";
    const plaetze = stufeDef(D, b.g.typ, b.g.stufe)?.arbeiter || 0, arbeiter = b.g.arbeiter || 0;
    // Rangfolge: erschöpft  vor  leer (niemand arbeitet – Hauptgrund des Stillstands, ggf. mit voll: true)
    //           vor  voll (Lager voll, Arbeiter ruhen)  vor  platz (noch Arbeitsplätze frei)
    const voll = lagerVoll(z, D, ware);
    if (rest <= 1e-9) W.status.set(b.key, { art: "erschoepft", ware: quelle, x: b.p.x, y: b.p.y });
    else if (plaetze > 0 && arbeiter === 0) W.status.set(b.key, { art: "leer", voll, ware, x: b.p.x, y: b.p.y });
    else if (voll) W.status.set(b.key, { art: "voll", ware, x: b.p.x, y: b.p.y });
    else if (arbeiter < plaetze) W.status.set(b.key, { art: "platz", frei: plaetze - arbeiter, ware, x: b.p.x, y: b.p.y });
  }
  // Häuser und ihre Plätze
  const heime = [];
  for (const b of geb) if (WOHNEN.has(b.g.typ) && b.g.stufe >= 1 && !b.g.abriss) heime.push({ key: b.key, platz: stufeDef(D, b.g.typ, b.g.stufe)?.wohnplaetze || 0 });
  // Anzahl Figuren = Siedler ohne die im Aufgebot (die kämpfen gerade als Einheit, siehe armee.js)
  const imAufgebot = W.clan ? 0 : (z.armee?.einheiten || []).filter((u) => u.rolle === "landwehr").length;
  const sollFiguren = W.clan ? rabenAnzahl(z) : Math.max(0, z.siedler - imAufgebot);
  // Ersatz-Startpunkt ohne Haus: Mitte des ersten eigenen Gebiets (Spieler: wie bisher das erste Gebiet der Karte)
  const g0 = W.clan ? (karte.gebiete.find((g, k) => g.id === z.ki?.raben?.heim && eigen[k]) || karte.gebiete.find((g, k) => eigen[k]) || karte.gebiete[0]) : karte.gebiete[0];
  while (W.figuren.length < sollFiguren) {
    const h = heime[0] ? W._orte.get(heime[0].key) : null;
    // Rückkehrer aus dem Aufgebot erscheinen dort, wo ihre Einheit die Waffe niedergelegt hat (nur deine Siedler)
    const rk = !W.clan && z.armee?.rueckkehr?.length ? z.armee.rueckkehr.shift() : null;
    const s = rk || h?.feuer || h?.tuer || { x: g0.mitte.x + 0.5, y: g0.mitte.y + 0.5 };
    const id = W.naechsteId++;
    const f = { id, x: s.x + zwischen(W, -0.4, 0.4), y: s.y + zwischen(W, -0.4, 0.4), kleid: (id - 1) % 8, zustand: "neu", pose: "stehen", blick: "rechts", hinten: false, pfad: [], endziel: null, danach: null, timer: 0, job: null, heim: null, traegt: null, werkzeug: null };
    if (W.clan) f.clan = W.clan;
    W.figuren.push(f);
  }
  if (W.clan && W.figuren.length > sollFiguren) {
    // Rabenclan schrumpft (Gebiet verloren, besiegt): zuerst Untätige, dann die zuletzt Gekommenen
    const weg = W.figuren.filter((f) => !f.job);
    for (let i = W.figuren.length - 1; i >= 0; i--) if (!weg.includes(W.figuren[i])) weg.push(W.figuren[i]);
    for (const f of weg.slice(0, W.figuren.length - sollFiguren)) { freigeben(W, f); W.figuren.splice(W.figuren.indexOf(f), 1); }
  }
  if (!W.clan && W.figuren.length > sollFiguren) {
    // Wer zieht ins Aufgebot? Zuerst die Arbeiter der Gebäude, deren Leute ausgerückt sind, dann Untätige
    const quote = new Map();
    for (const b of geb) if (b.g.weg > 0) quote.set(b.key, b.g.weg);
    const weg = [];
    // fertig ausgebildet: wer in der Kriegerhalle ist, kommt als Krieger heraus (zuerst die, die schon drin sind)
    for (const f of W.figuren) if (f.job?.art === "rekrut" && f.drin) weg.push(f);
    for (const f of W.figuren) if (f.job?.art === "rekrut" && !f.drin) weg.push(f);
    for (const f of W.figuren) { const q = f.job && quote.get(f.job.key); if (q > 0 && !weg.includes(f)) { weg.push(f); quote.set(f.job.key, q - 1); } }
    for (const f of W.figuren) if (!f.job && !weg.includes(f)) weg.push(f);
    for (let i = W.figuren.length - 1; i >= 0; i--) if (!weg.includes(W.figuren[i])) weg.push(W.figuren[i]);
    // Die Aufgebot-Einheit startet dort, wo die Figur gerade war (nahtlos: der Holzfäller rennt aus dem Wald los).
    // Nur Anzeige – die Spiellogik rechnet ohne diesen Schritt genauso (Start an der Hütte).
    const offen = (z.armee?.einheiten || []).filter((u) => u.rolle === "landwehr" && !u.platziert);
    for (const f of weg.slice(0, W.figuren.length - sollFiguren)) {
      const key = f.job?.key, u = offen.find((v) => v.herkunft && (v.herkunft.frei ? !key : v.herkunft.gid + "/" + v.herkunft.nr === key)) || offen[0];
      if (u && istEigen(W, karte, f.x, f.y)) { u.x = f.x; u.y = f.y; u.blick = f.blick; }
      if (u) { u.platziert = true; offen.splice(offen.indexOf(u), 1); }
      freigeben(W, f); W.figuren.splice(W.figuren.indexOf(f), 1);
    }
  }
  // Zuhause verteilen (der Reihe nach, Überzählige ins erste Haus)
  let hi = 0, belegt = 0;
  for (const f of W.figuren) {
    while (hi < heime.length && belegt >= heime[hi].platz) { hi++; belegt = 0; }
    f.heim = (heime[hi] || heime[0])?.key || null; belegt++;
  }
  // Arbeit verteilen: Baustellen → Helfer, sonst laut Wirtschaft g.arbeiter
  const soll = new Map();
  for (const b of geb) {
    if (z.eroberung?.[b.gid]) continue;   // um das Gebiet wird gekämpft: dort arbeitet niemand
    // Kriegerhalle: je bestelltem Krieger läuft ein Siedler hin und geht hinein (wird dort sofort Krieger)
    const rek = !W.clan && b.g.typ === "kriegerhalle" ? (b.g.ausbildung || []).filter((q) => q.rekrut).length : 0;
    if (rek && !b.g.abriss) { soll.set(b.key, { n: rek, art: "rekrut", typ: b.g.typ }); continue; }
    // Abriss: ein Abrissarbeiter (wie Bauen, gleiche Haltung; zählt in W.amBauen → Wirtschaft: Fortschritt)
    if (b.g.abriss) soll.set(b.key, { n: 1, art: "bauen", typ: b.g.typ, abriss: true });
    else if (b.g.bau) soll.set(b.key, { n: W.clan || b.g.stufe === 0 ? 2 : Math.max(1, b.g.arbeiter || 0), art: "bauen", typ: b.g.typ });   // Raben-Baustellen sind immer Neubauten
    else if (b.g.arbeiter - (b.g.weg || 0) > 0) soll.set(b.key, { n: b.g.arbeiter - (b.g.weg || 0), art: b.g.typ, typ: b.g.typ });
  }
  const ist = new Map();
  for (const f of W.figuren) {
    const s = f.job && soll.get(f.job.key);
    const n = ist.get(f.job?.key) || 0;
    if (!s || s.art !== f.job.art || n >= s.n) { if (f.job) entlassen(W, f); continue; }
    ist.set(f.job.key, n + 1);
  }
  // Baustellen (Bau/Abriss) gerecht verteilen: erst jede Baustelle EIN Bauarbeiter, dann erst der zweite.
  // Steht irgendwo eine Baustelle ohne Arbeiter, gibt eine doppelt besetzte einen ab.
  const bauKeys = [...soll].filter(([, s]) => s.art === "bauen").map(([k]) => k);
  for (const leer of bauKeys.filter((k) => !(ist.get(k) > 0))) {
    const voll = bauKeys.find((k) => (ist.get(k) || 0) >= 2);
    if (!voll || W.figuren.some((f) => !f.job)) break;   // freie Siedler gibt es noch → kein Umsetzen nötig
    const f = W.figuren.filter((q) => q.job?.key === voll).pop();
    entlassen(W, f); ist.set(voll, ist.get(voll) - 1);
  }
  const zuteilen = (key, s, bis) => {
    let n = ist.get(key) || 0;
    if (n >= bis) return;
    const ort = W._orte.get(key);
    // nächste untätige Figuren nehmen
    const frei = W.figuren.filter((f) => !f.job).sort((a, b) => Math.hypot(a.x - ort.tuer.x, a.y - ort.tuer.y) - Math.hypot(b.x - ort.tuer.x, b.y - ort.tuer.y) || a.id - b.id);
    for (const f of frei) {
      if (n >= bis) break;
      f.job = { key, art: s.art, typ: s.typ }; n++;
      unterbrechen(f);   // sofort loslaufen – nicht erst fertig sitzen
    }
    ist.set(key, n);
  };
  for (const [key, s] of soll) if (s.art !== "bauen") zuteilen(key, s, s.n);               // zuerst: Arbeitsplätze laut Wirtschaft
  for (const [key, s] of soll) if (s.art === "bauen") zuteilen(key, s, Math.min(1, s.n));   // dann: je Baustelle EIN Bauarbeiter
  for (const [key, s] of soll) if (s.art === "bauen") zuteilen(key, s, s.n);               // dann erst: weitere Bauarbeiter
  // Abriss ohne freien Siedler (Meldung 16.12.2026: „sofort abreißen, zumindest eine Person, dann erst weiter zum nächsten“):
  // der nächste Arbeiter verlässt kurz seinen Arbeitsplatz, reißt ab und geht danach dorthin zurück (zuteilen oben).
  for (const [key, s] of soll) {
    if (!s.abriss || (ist.get(key) || 0) > 0 || W.figuren.some((f) => !f.job)) continue;
    const ort = W._orte.get(key);
    const f = W.figuren.filter((q) => q.job && q.job.art !== "bauen" && q.job.art !== "rekrut")
      .sort((a, b) => Math.hypot(a.x - ort.tuer.x, a.y - ort.tuer.y) - Math.hypot(b.x - ort.tuer.x, b.y - ort.tuer.y) || a.id - b.id)[0];
    if (!f) continue;
    ist.set(f.job.key, (ist.get(f.job.key) || 1) - 1);
    freigeben(W, f); f.traegt = null; f.werkzeug = null;
    f.job = { key, art: s.art, typ: s.typ }; unterbrechen(f);
    ist.set(key, 1);
  }
  // Holzfäller-Wälder und Jagdgründe
  for (const b of geb) {
    if (b.g.stufe < 1) continue;
    if (b.g.typ === "holzfaeller" && !W._wald.has(b.key)) waldAnlegen(W, karte, b);
    if (b.g.typ === "jaeger" && !W._jagd.has(b.key)) W._jagd.set(b.key, { rest: 0, p: b.p });
  }
  for (const k of [...W._jagd.keys()]) if (!geb.some((b) => b.key === k && b.g.typ === "jaeger")) { W._jagd.delete(k); W.rehe = W.rehe.filter((r) => r.heim !== k || r.zustand === "tot"); }
  viehAbgleichen(W, karte, geb);
}

// Kühe und Schafe je fertigem Viehhof: Sollzahl nach Stufe; Abriss / verlorenes Land → Tiere verschwinden.
// Neu gebaut (Stufe 0 bzw. beim Rabenclan: Baustelle) gibt es noch keine; beim Ausbau bleibt die Herde stehen.
function viehAbgleichen(W, karte, geb) {
  const weide = new Map();
  for (const b of geb) {
    if (b.g.typ !== "hof" || b.g.abriss || !(W.clan ? !b.g.bau : b.g.stufe >= 1)) continue;
    const st = Math.max(1, b.g.stufe || 1), mehr = (st - 1) * VIEH.jeStufe;
    weide.set(b.key, { p: b.p, kuehe: VIEH.kuehe + mehr, schafe: VIEH.schafe + mehr, ziegen: VIEH.ziegen + mehr, schweine: VIEH.schweine + mehr });
  }
  if (!weide.size && !W.vieh.length) return;
  W.vieh = W.vieh.filter((v) => weide.has(v.heim) && istEigen(W, karte, v.x, v.y));
  for (const [key, w] of weide) {
    const cx = w.p.x + 0.5, cy = w.p.y + 0.5;
    for (const [art, soll] of [["kuh", w.kuehe], ["schaf", w.schafe], ["ziege", w.ziegen], ["schwein", w.schweine]]) {
      let n = W.vieh.filter((v) => v.heim === key && v.art === art).length;
      while (n > soll) { const i = W.vieh.map((v) => v.heim === key && v.art === art).lastIndexOf(true); W.vieh.splice(i, 1); n--; }
      while (n < soll && !(W._viehPause?.[key] > 0)) {
        const k = zufallsKachel(W, karte, cx, cy, VIEH.rMin, VIEH.rMax, (x, y) => !W.lichtung.has(schluessel(x, y)));
        if (!k) break;
        const id = W.naechsteId++;
        W.vieh.push({ id, art, tempo: VIEH[art].tempo, heim: key, hx: cx, hy: cy, var: id % 3, x: k.x + zwischen(W, -0.25, 0.25), y: k.y + zwischen(W, -0.25, 0.25),
          zustand: "grasen", pose: "grasen", blick: zufall(W) < 0.5 ? "links" : "rechts", hinten: false, t: zwischen(W, 1, 10), pfad: [], endziel: null });
        n++;
      }
    }
  }
}

function unterbrechen(f) { f.drin = false; f.zustand = "neu"; f.timer = 0; f.dann = null; f.weiter = null; f.danach = null; f.pfad = []; f.endziel = null; f.zzz = false; }
function entlassen(W, f) { freigeben(W, f); f.job = null; f.traegt = null; f.werkzeug = null; unterbrechen(f); }
function freigeben(W, f) {
  if (f.ziel?.baum) { const b = W.baeume.get(f.ziel.baum); if (b && b.reserviert === f.id) b.reserviert = 0; }
  if (f.ziel?.reh) { const r = W.rehe.find((q) => q.id === f.ziel.reh); if (r && r.reserviert === f.id) r.reserviert = 0; }
  for (const v of W.vieh || []) if (v.reserviert === f.id || v.folgt === f.id) viehLos(W, v);
  f.ziel = null;
}

// Bäume um eine Holzfällerhütte werden „lebendig“ (fällbar, wachsen nach); fehlen welche, sprießen neue.
function waldAnlegen(W, karte, b) {
  W._wald.add(b.key);
  const cx = b.p.x + 0.5, cy = b.p.y + 0.5;
  let n = 0;
  for (const d of karte.deko) {
    if (d.art !== "baum" && d.art !== "tanne") continue;
    if ((d.x + 0.5 - cx) ** 2 + (d.y + 0.5 - cy) ** 2 > RADIUS_HOLZ * RADIUS_HOLZ) continue;
    if (W._eigen && W._eigen[karte.gebietVon[d.y * karte.breite + d.x]] !== 1) continue;   // nur Bäume auf eigenem Land
    const k = schluessel(d.x, d.y);
    if (!W.baeume.has(k)) { W.baeume.set(k, { x: d.x, y: d.y, art: d.art, zustand: "steht", p: 1, t: 0, deko: true, reserviert: 0 }); W.dynVersion++; }
    n++;
  }
  const art = n && karte.deko.some((d) => d.art === "tanne" && Math.hypot(d.x - cx, d.y - cy) < RADIUS_HOLZ) ? "tanne" : "baum";
  let verz = 0;
  for (let i = n; i < BAEUME_MIN; i++) {
    const k = zufallsKachel(W, karte, cx, cy, 1.6, RADIUS_HOLZ, (x, y) => !W.lichtung.has(schluessel(x, y)) && !W.baeume.has(schluessel(x, y)));
    if (!k) break;
    const x = Math.floor(k.x), y = Math.floor(k.y);
    verz += ZEIT.spriessen;
    W.baeume.set(schluessel(x, y), { x, y, art: zufall(W) < 0.5 ? art : (art === "baum" ? "tanne" : "baum"), zustand: "keim", p: 0, t: verz, deko: false, reserviert: 0 });
    W.dynVersion++;
  }
}

// ---------- Ein Zeitschritt ----------
export function bewohnerTakt(W, karte, z, D, dt) {
  W._D = D;   // Spieldaten für Arbeiten, die die Wirtschaft nachbilden (z. B. Erz-Aufteilung der Mine)
  let rest = Math.max(0, dt);
  while (rest > 1e-9) { const s = Math.min(0.1, rest); schritt(W, karte, z, D, s); rest -= s; }
}

function schritt(W, karte, z, D, s) {
  W.zeit += s;
  // Baustellen, an denen gerade jemand mit dem Hammer arbeitet (→ Wirtschaft: nur dann Baufortschritt)
  W.amBauen = new Set(W.figuren.filter((f) => f.job?.art === "bauen" && f.pose === "bauen" && f.zustand === "tut").map((f) => f.job.key));
  W.syncRest -= s;
  if (W.syncRest <= 0) { W.syncRest = ZEIT.sync; sync(W, karte, z, D); }
  // Getreidefelder: gedüngt → wächst → reif (ohne Bauer bleibt ein reifes Feld stehen)
  for (const fd of W.felder.values()) for (const k of fd.kacheln) {
    if (k.phase === "geduengt") { k.t -= s; if (k.t <= 0) { k.phase = "waechst"; k.wachs = 0; } }
    else if (k.phase === "waechst") { k.wachs = Math.min(1, (k.wachs || 0) + s / FELD.wachsen); if (k.wachs >= 1) k.phase = "reif"; }
  }
  // Bäume
  for (const b of W.baeume.values()) {
    if (b.zustand === "faellt") { b.p = Math.min(1, b.p + s / ZEIT.fallen); if (b.p >= 1) { b.zustand = "stumpf"; b.t = ZEIT.stumpf; b.p = 0; } }
    else if (b.zustand === "stumpf") { b.t -= s; if (b.t <= 0) { b.zustand = "jung"; b.p = 0; } }
    else if (b.zustand === "keim") { b.t -= s; if (b.t <= 0) { b.zustand = "jung"; b.p = 0; } }
    else if (b.zustand === "jung") { b.p = Math.min(1, b.p + s / ZEIT.wachsen); if (b.p >= 1) { b.zustand = "steht"; b.p = 1; } }
  }
  // Rehe: Nachschub je Jagdhütte, Grasen/Laufen
  for (const [key, j] of W._jagd) {
    const lebend = W.rehe.filter((r) => r.heim === key && r.zustand !== "tot").length;
    if (lebend < TIERE_JE_HUETTE) {
      j.rest -= s;
      if (j.rest <= 0) {
        const k = zufallsKachel(W, karte, j.p.x + 0.5, j.p.y + 0.5, 2.5, RADIUS_JAGD, (x, y) => !W.lichtung.has(schluessel(x, y)));
        if (k) {
          let r = zufall(W), w = WILD[0];
          for (const q of WILD) { if (r < q.anteil) { w = q; break; } r -= q.anteil; }
          W.rehe.push({ id: W.naechsteId++, art: w.art, tempo: w.tempo, heim: key, x: k.x, y: k.y, zustand: "grasen", pose: "grasen", blick: zufall(W) < 0.5 ? "links" : "rechts", t: zwischen(W, 2, 6), pfad: [], endziel: null, reserviert: 0 });
        }
        // anfangs füllt sich das Revier rasch (alle 0,5 s ein Tier), danach Nachschub alle rehNeu Sekunden
        if (lebend + 1 >= TIERE_JE_HUETTE) j.gefuellt = true;
        j.rest = j.gefuellt ? ZEIT.rehNeu : 0.5;
      }
    }
  }
  // erlegte Rehe, die niemand (mehr) holt, verschwinden nach einer Weile
  W.rehe = W.rehe.filter((r) => { if (r.zustand !== "tot" || r.reserviert) return true; r.t = (r.t > 0 ? r.t : 30) - s; return r.t > s; });
  for (const r of W.rehe) {
    if (r.zustand === "tot") continue;
    if (r.reserviert) { r.zustand = "grasen"; r.pose = "grasen"; continue; }   // der Jäger pirscht sich an – das Reh merkt nichts
    if (r.zustand === "grasen") {
      r.t -= s;
      if (r.t <= 0) {
        const j = W._jagd.get(r.heim);
        const k = j && zufallsKachel(W, karte, j.p.x + 0.5, j.p.y + 0.5, 2, RADIUS_JAGD, (x, y) => !W.lichtung.has(schluessel(x, y)));
        if (k) { r.pfad = findePfad(W, karte, r, k, 600) || []; r.endziel = k; r.zustand = "laufen"; r.pose = "laufen"; } else r.t = 3;
      }
    } else if (r.zustand === "laufen") {
      if (bewege(r, s, r.tempo || REH_TEMPO)) { r.zustand = "grasen"; r.pose = "grasen"; r.t = zwischen(W, 3, 9); }
    }
  }
  // zahmes Vieh: grasen, ab und zu ein paar Schritte weiterziehen (bleibt auf der Weide am Hof)
  for (const k of Object.keys(W._viehPause || {})) if ((W._viehPause[k] -= s) <= 0) delete W._viehPause[k];
  for (const v of W.vieh) {
    if (v.folgt) {   // wird in den Stall geführt: läuft dem Bauern nach
      const f = W.figuren.find((q) => q.id === v.folgt);
      if (!f) { viehLos(W, v); continue; }
      const zx = f.x - 0.55, zy = f.y - 0.25, dx = zx - v.x, dy = zy - v.y, d = Math.hypot(dx, dy);
      if (d > 0.08) { const w = Math.min(d, TEMPO * 1.05 * s); v.x += (dx / d) * w; v.y += (dy / d) * w; v.pose = "laufen"; v.blick = dx - dy >= 0 ? "rechts" : "links"; } else v.pose = "stehen";
      continue;
    }
    if (v.reserviert) { v.pose = v.zustand === "festgehalten" ? "stehen" : v.pose; continue; }   // wird gemolken/geschoren
    if (v.zustand === "grasen") {
      v.t -= s;
      if (v.t <= 0) {
        const k = zufallsKachel(W, karte, v.hx, v.hy, VIEH.rMin, VIEH.rMax, (x, y) => !W.lichtung.has(schluessel(x, y)));
        const pfad = k && findePfad(W, karte, v, k, 300);
        if (pfad) { v.pfad = pfad; v.endziel = k; v.zustand = "laufen"; v.pose = "laufen"; } else v.t = 3;
      }
    } else if (bewege(v, s, v.tempo)) {
      v.zustand = "grasen"; v.t = zwischen(W, 6, 16);
      v.pose = zufall(W) < 0.75 ? "grasen" : "stehen";
    }
  }
  // Pfeile
  for (const p of W.pfeile) p.p += s / ZEIT.pfeil;
  W.pfeile = W.pfeile.filter((p) => p.p < 1);
  // Figuren
  for (const f of W.figuren) figurTakt(W, karte, z, D, f, s);
}

function figurTakt(W, karte, z, D, f, s) {
  if (f.zustand === "gehen") {
    f.pose = "gehen";
    if (bewege(f, s, TEMPO)) { const d = f.danach; f.danach = null; f.zustand = "da"; f.timer = 0; if (d) d(); }
    return;
  }
  if (f.timer > 0) { f.timer -= s; if (f.timer > 0) { f.weiter?.(s); return; } f.timer = 0; const n = f.dann; f.dann = null; f.weiter = null; if (n) { n(); return; } }
  if (f.zustand !== "neu" && f.zustand !== "da" && f.zustand !== "frei") return;
  f.zustand = "frei";
  if (!f.job) { f._geladen = false; return untaetig(W, karte, f); }
  const ort = W._orte.get(f.job.key);
  if (!ort) { f.job = null; return; }
  // gerade geladen und trug etwas: erst heimbringen, dann weiter wie gewohnt
  // (Fischer auf dem Wasser regelt das selbst: erst zurückrudern)
  if (f._geladen) { f._geladen = false; if (f.traegt && f.job.art !== "bauen" && f.job.art !== "rekrut" && !(f.job.art === "fischer" && !begehbar(W, karte, Math.floor(f.x), Math.floor(f.y)))) return zurueckUndAblegen(W, karte, f, ort, f.traegt); if (f.job.art !== "fischer") f.traegt = null; }
  // Lager voll / Vorrat leer: Arbeit ruht – an der Hütte hinsetzen und schlafen (zzz)
  const st = W.status.get(f.job.key);
  if (f.job.art !== "bauen" && st && (st.art === "voll" || st.art === "erschoepft" || st.art === "zutaten")) return ruhen(W, karte, f, ort);
  f.zzz = false;
  f.werkzeug = f.job.art === "bauen" ? "hammer" : f.job.art === "hof" ? f.werkzeug : WERKZEUG[f.job.art] || null;
  switch (f.job.art) {
    case "bauen": {
      // Bauarbeiter verteilen sich um die Baustelle (nicht alle auf einen Fleck)
      const kollegen = W.figuren.filter((q) => q.job?.key === f.job.key);
      const i = Math.max(0, kollegen.indexOf(f));
      const PL = [[1, 0.4], [0.4, 1], [1, -0.3], [-0.3, 1]];
      const [dx, dy] = PL[i % PL.length];
      let stelle = { x: ort.p.x + 0.5 + dx, y: ort.p.y + 0.5 + dy };
      if (!istEigen(W, karte, stelle.x, stelle.y)) stelle = ort.tuer;
      return amOrt(W, karte, f, stelle, () => warte(f, 3, "bauen", ort.p));
    }
    case "rekrut":   // zur Kriegerhalle laufen und hineingehen – dort wird er sofort zum Krieger (armee.js, über W.rekrutDa)
      return amOrt(W, karte, f, ort.tuer, () => {
        // Ankunft einmal melden: W.rekrutDa (Halle → Anzahl) liest armee.js und zählt es beim Umwandeln herunter
        if (!f.drin) { const m = (W.rekrutDa ||= new Map()); m.set(f.job.key, (m.get(f.job.key) || 0) + 1); }
        f.drin = true; f.pose = "stehen"; f.zustand = "tut"; f.timer = 1; f.dann = () => { f.zustand = "frei"; };
      });
    case "holzfaeller": return holzfaeller(W, karte, f, ort);
    case "schmelze": return schmelzer(W, karte, z, f, ort);
    case "koehlerei": return koehler(W, karte, f, ort);
    case "handelsposten": f.werkzeug = null; return amOrt(W, karte, f, ort.tuer, () => warte(f, 5, "stehen", ort.p));   // der Händler wartet am Stand
    case "schmiede": {   // nur hämmern, solange ein Ausrüstungs-Auftrag läuft – sonst ruhig an der Schmiede warten
      const [gid, nr] = f.job.key.split("/"), g = z.bebaut[gid]?.[Number(nr)];
      if (g?.schmieden) return amOrt(W, karte, f, ort.tuer, () => warte(f, 4, "arbeiten", ort.p));
      f.werkzeug = null;
      return amOrt(W, karte, f, ort.tuer, () => warte(f, 3, "stehen", ort.p));
    }
    case "jaeger": return jaeger(W, karte, f, ort);
    case "steinmetz": case "mine": return brockenHacken(W, karte, z, f, ort);
    case "fischer": return fischer(W, karte, f, ort);
    case "hof": if (viehArbeit(W, karte, f, ort)) return; // sonst (noch kein Vieh): Feldarbeit, sofern der Hof Felder hat
    // falls through
    case "getreidefarm": return feldArbeit(W, karte, f, ort);
    default: return amOrt(W, karte, f, ort.tuer, () => warte(f, 4, "arbeiten", ort.p));
  }
}

// ---------- Getreidefelder (Wunsch 14.12.2026): säen → düngen → wachsen → reif → mähen ----------
// Je Getreidefarm (auch beim Rabenclan) hat jede Feldkachel eine Phase. Die Bauern arbeiten immer an der Kachel,
// die gerade dran ist: Reifes wird gemäht (Garbe zum Hof), leere Beete werden besät, besäte gedüngt; dann wächst es.
// Nur Anzeige – die Wirtschaft (Ertrag) rechnet weiter wie bisher.
export const FELD_PHASEN = ["leer", "gesaet", "geduengt", "waechst", "reif"];
export const FELD = { wachsen: 45, duengenWirkt: 4, saeen: 2.5, duengen: 2.5, reservierung: 20 };
const feldCache = new WeakMap();
// Feldkacheln um den Hof (Radius 2, Gras/Erde, ohne Deko, kein Bauplatz) – dieselbe Regel nutzt die Karte zum Zeichnen
export function feldKacheln(karte, gid, nr) {
  let c = feldCache.get(karte);
  if (!c) {
    c = { l: new Map(), bp: new Set(), deko: new Set(karte.deko.map((d) => d.y * karte.breite + d.x)) };
    for (const q of karte.gebiete) for (const b of q.bauplaetze) c.bp.add(b.y * karte.breite + b.x);
    feldCache.set(karte, c);
  }
  const key = gid + "/" + nr;
  if (c.l.has(key)) return c.l.get(key);
  const p = platzVon(karte, gid, nr), B = karte.breite, l = [];
  if (p) for (let y = p.y - 2; y <= p.y + 2; y++) for (let x = p.x - 2; x <= p.x + 2; x++) {
    if (x < 0 || y < 0 || x >= B || y >= karte.hoehe || (x - p.x) ** 2 + (y - p.y) ** 2 > 4) continue;
    const i = y * B + x;
    if (karte.gebietVon[i] < 0 || !["gras", "erde"].includes(BODEN[karte.boden[i]]) || c.deko.has(i) || c.bp.has(i)) continue;
    l.push({ x, y });
  }
  c.l.set(key, l);
  return l;
}
// Felder an die Höfe angleichen: neue Höfe bekommen Felder (gemischte Phasen, damit gleich etwas los ist),
// abgerissene verlieren sie. Aktiv: bei dir mit mehr als 1 Arbeiter der ganze Ring, sonst jede zweite Kachel; Raben: alle.
function felderAbgleichen(W, karte, geb) {
  const neu = new Map();
  for (const b of geb) {
    if (b.g.typ !== "getreidefarm" || !(b.g.stufe >= 1) || b.g.bau || b.g.abriss || (W.clan && b.g.clan && b.g.clan !== "raben")) continue;
    const alt = W.felder.get(b.key), voll = !!W.clan || (b.g.arbeiter || 0) > 1;
    const kacheln = feldKacheln(karte, b.gid, b.nr).map((k) => {
      let q = alt?.kacheln.find((a) => a.x === k.x && a.y === k.y);
      if (!q) {
        const r = zufall(W);
        q = r < 0.25 ? { phase: "reif", wachs: 1 } : r < 0.7 ? { phase: "waechst", wachs: zufall(W) } : r < 0.85 ? { phase: "geduengt", t: zwischen(W, 0, FELD.duengenWirkt) } : { phase: "leer" };
        q = { x: k.x, y: k.y, wachs: 0, t: 0, res: null, ...q };
      }
      q.aktiv = voll || (k.x + k.y) % 2 === 0;
      return q;
    });
    neu.set(b.key, { kacheln });
  }
  W.felder = neu;
}
function feldArbeit(W, karte, f, ort) {
  const fd = W.felder.get(f.job.key);
  const frei = (k) => k.aktiv && begehbar(W, karte, k.x, k.y) && (!k.res || k.res.bis < W.zeit || k.res.id === f.id);
  const naechste = (phase) => {
    let best = null, bd = Infinity;
    for (const k of fd?.kacheln || []) if (k.phase === phase && frei(k)) { const d = (k.x + 0.5 - f.x) ** 2 + (k.y + 0.5 - f.y) ** 2; if (d < bd) { bd = d; best = k; } }
    return best;
  };
  const k = naechste("reif") || naechste("leer") || naechste("gesaet");
  if (!k) { f.werkzeug = null; return amOrt(W, karte, f, ort.tuer, () => warte(f, 3, "stehen", ort.p)); }   // alles wächst: am Hof warten
  k.res = { id: f.id, bis: W.zeit + FELD.reservierung };
  const ziel = { x: k.x + 0.5, y: k.y + 0.5 }, fertig = (phase, t) => { k.phase = phase; k.wachs = 0; k.t = t || 0; k.res = null; };
  if (k.phase === "reif") {
    f.werkzeug = "sense";
    return geheZu(W, karte, f, ziel, () => { warte(f, ZEIT.feld, "maehen"); f.dann = () => { fertig("leer"); zurueckUndAblegen(W, karte, f, ort, "getreide"); }; });
  }
  if (k.phase === "leer") {
    f.werkzeug = "saatbeutel";
    return geheZu(W, karte, f, ziel, () => { warte(f, FELD.saeen, "saeen"); f.dann = () => { fertig("gesaet"); f.zustand = "frei"; }; });
  }
  f.werkzeug = "eimer";
  return geheZu(W, karte, f, ziel, () => { warte(f, FELD.duengen, "duengen"); f.dann = () => { fertig("geduengt", FELD.duengenWirkt); f.zustand = "frei"; }; });
}

function ruhen(W, karte, f, ort) {
  freigeben(W, f);
  f.traegt = null;
  // Sitzplätze nebeneinander vor der Hütte
  const kollegen = W.figuren.filter((q) => q.job?.key === f.job.key);
  const i = Math.max(0, kollegen.indexOf(f));
  const platz = { x: ort.tuer.x + (i % 2 ? 0.3 : -0.3), y: ort.tuer.y + Math.floor(i / 2) * 0.3 };
  if (Math.hypot(f.x - platz.x, f.y - platz.y) > 0.15) { f.zzz = false; return geheZu(W, karte, f, platz, () => {}); }
  f.zustand = "tut"; f.pose = "sitzen"; f.zzz = true; schaueZu(f, ort.p.x + 0.5, ort.p.y + 1.5);
  f.timer = ZEIT.ruhen; f.dann = () => { f.zustand = "frei"; };
}

// ---------- Viehhof: melken, scheren, ab und zu schlachten (nur Anzeige) ----------
// Der Bauer sucht sich ein freies Tier seines Hofs (abwechselnd Kuh/Schaf), geht hin, das Tier bleibt stehen:
// Kuh → mit dem Eimer melken (sitzend), Milch zum Hof tragen; Schaf → mit der Schere scheren, Wolle zum Hof tragen.
// Etwa jedes 7. Mal (bei mind. 3 Tieren) führt er ein Tier in den Stall und kommt mit Fleisch heraus; Nachwuchs
// kommt erst nach einer Minute. Liefert false, wenn der Hof (noch) kein Vieh hat.
const VIEHZEIT = { melken: 6.5, scheren: 5, stall: 3.5, nachwuchs_s: 60 };
function viehLos(W, v) { v.reserviert = 0; v.folgt = 0; v.schlachten = false; v.zustand = "grasen"; v.pose = "grasen"; v.t = 2 + (v.id % 3); v.pfad = []; v.endziel = null; }
function viehArbeit(W, karte, f, ort) {
  const herde = W.vieh.filter((v) => v.heim === f.job.key && !v.folgt);
  if (!herde.length) return false;
  f._viehN = (f._viehN || 0) + 1;
  const frei = herde.filter((v) => !v.reserviert || v.reserviert === f.id);
  // Geschlachtet werden nur Schweine – jedes 4. Mal (auch das einzige Schwein auf Stufe 1); höchstens eins je Hof,
  // bis nach 60 s der Nachwuchs da ist (die Herde hat immer ihre Größe oder 1 Tier weniger)
  const schweine = frei.filter((v) => v.art === "schwein");
  const unterwegs = W.vieh.some((v) => v.heim === f.job.key && (v.folgt || v.schlachten));   // ein anderer Bauer holt/führt schon eins
  const schlachten = f._viehN % 4 === 0 && schweine.length > 0 && !unterwegs && !(W._viehPause?.[f.job.key] > 0);
  const nutz = frei.filter((v) => v.art !== "schwein");   // melken (Kuh, Ziege) oder scheren (Schaf)
  if (!(schlachten ? schweine : nutz).length) { f.werkzeug = null; warte(f, 2, "stehen", ort.p); return true; }
  const gewuenscht = ["kuh", "schaf", "ziege"][f._viehN % 3], passend = nutz.filter((v) => v.art === gewuenscht);
  const v = (schlachten ? schweine : passend.length ? passend : nutz).reduce((a, b) => (Math.hypot(a.x - f.x, a.y - f.y) <= Math.hypot(b.x - f.x, b.y - f.y) ? a : b));
  v.reserviert = f.id; v.zustand = "festgehalten"; v.pfad = []; v.endziel = null; v.pose = "stehen"; v.schlachten = !!schlachten;
  // vor dem Tier (wird danach gezeichnet) und links daneben – Eimer/Schere bleiben zwischen Bauer und Tier sichtbar
  let stelle = { x: v.x - 0.25, y: v.y + 0.55 };
  if (!istEigen(W, karte, stelle.x, stelle.y)) stelle = { x: v.x, y: v.y };
  f.werkzeug = schlachten ? "messer" : v.art === "schaf" ? "schere" : null;
  f.traegt = null;
  const zumHof = (last) => { f.traegt = last; f.werkzeug = null; f.pose = "gehen"; geheZu(W, karte, f, ort.tuer, () => { f.traegt = null; warte(f, 1.2, "stehen", ort.p); }); };
  geheZu(W, karte, f, stelle, () => {
    if (!W.vieh.includes(v) || v.reserviert !== f.id) { f.zustand = "frei"; return; }
    schaueZu(f, v.x, v.y); v.blick = f.blick === "rechts" ? "links" : "rechts";
    if (schlachten) {   // Tier in den Stall führen – drinnen geschlachtet, heraus kommt Fleisch
      v.folgt = f.id; v.reserviert = 0; v.zustand = "folgt";
      geheZu(W, karte, f, ort.tuer, () => {
        W.vieh = W.vieh.filter((x) => x !== v);
        (W._viehPause || (W._viehPause = {}))[f.job?.key] = VIEHZEIT.nachwuchs_s;
        f.drin = true; f.zustand = "tut"; f.pose = "stehen"; f.timer = VIEHZEIT.stall;
        f.dann = () => { f.drin = false; zumHof("fleisch"); };
      });
      return;
    }
    if (v.art === "kuh" || v.art === "ziege") { warte(f, v.art === "ziege" ? VIEHZEIT.melken * 0.7 : VIEHZEIT.melken, "melken", { x: v.x - 0.5, y: v.y - 0.5 }); f.dann = () => { viehLos(W, v); zumHof("milch"); }; }
    else { warte(f, VIEHZEIT.scheren, "scheren", { x: v.x - 0.5, y: v.y - 0.5 }); f.dann = () => { viehLos(W, v); zumHof("wolle"); }; }
  });
  return true;
}

function warte(f, sek, pose, schau) { f.zustand = "tut"; f.pose = pose; f.timer = sek; if (schau) schaueZu(f, schau.x + 0.5, schau.y + 0.5); f.dann = () => { f.zustand = "frei"; }; }
function amOrt(W, karte, f, ziel, tun) {
  if (Math.hypot(f.x - ziel.x, f.y - ziel.y) < 0.15) return tun();
  geheZu(W, karte, f, ziel, tun);
}

function untaetig(W, karte, f) {
  f.werkzeug = null; f.traegt = null; f.zzz = false;
  const ort = f.heim && W._orte.get(f.heim);
  const feuer = ort?.feuer || ort?.tuer;
  if (!feuer) { f.pose = "stehen"; f.zustand = "tut"; f.timer = 2; f.dann = () => { f.zustand = "frei"; }; return; }
  // Sitzplatz im Kreis ums Feuer
  const amFeuer = W.figuren.filter((q) => q.heim === f.heim && !q.job);
  const i = Math.max(0, amFeuer.indexOf(f)), n = Math.max(3, amFeuer.length);
  const w = (i / n) * Math.PI * 2 + 0.4;
  let platz = { x: feuer.x + Math.cos(w) * 0.62, y: feuer.y + Math.sin(w) * 0.62 };
  if (!begehbar(W, karte, Math.floor(platz.x), Math.floor(platz.y))) platz = { x: feuer.x + Math.cos(w) * 0.32, y: feuer.y + Math.sin(w) * 0.32 };
  if (Math.hypot(f.x - platz.x, f.y - platz.y) > 0.2) {
    geheZu(W, karte, f, platz, () => {});
    return;
  }
  // sitzen, dann ab und zu ein paar Schritte schlendern
  f.zustand = "tut"; f.pose = "sitzen"; schaueZu(f, feuer.x, feuer.y);
  f.timer = zwischen(W, 15, 40);
  f.dann = () => {
    const k = zufallsKachel(W, karte, feuer.x, feuer.y, 1.2, 3);
    if (!k) { f.zustand = "frei"; return; }
    geheZu(W, karte, f, k, () => { f.zustand = "tut"; f.pose = "stehen"; f.timer = zwischen(W, 2, 4); f.dann = () => { f.zustand = "frei"; }; });
  };
}

function zurueckUndAblegen(W, karte, f, ort, last) {
  f.traegt = last;
  geheZu(W, karte, f, ort.tuer, () => { f.zustand = "tut"; f.pose = "stehen"; f.timer = ZEIT.ablegen; f.dann = () => { f.traegt = null; f.zustand = "frei"; }; });
}

function holzfaeller(W, karte, f, ort) {
  const cx = ort.p.x + 0.5, cy = ort.p.y + 0.5;
  let best = null, bd = Infinity;
  for (const [k, b] of W.baeume) {
    if (b.zustand !== "steht" || b.reserviert || !istEigen(W, karte, b.x, b.y)) continue;
    const d = (b.x + 0.5 - cx) ** 2 + (b.y + 0.5 - cy) ** 2;
    if (d <= (RADIUS_HOLZ + 0.5) ** 2 && d < bd) { bd = d; best = k; }
  }
  if (!best) {
    // Kein fällbarer Baum (alle gefällt, wachsen nach): neuen Setzling pflanzen statt am Hackklotz zu stehen –
    // so bleibt der Holzfäller in Bewegung und der Wald wächst wieder (Spieler und Rabenclan)
    const imUmkreis = [...W.baeume.values()].filter((q) => (q.x + 0.5 - cx) ** 2 + (q.y + 0.5 - cy) ** 2 <= (RADIUS_HOLZ + 0.5) ** 2).length;
    const k = imUmkreis < BAEUME_PFLANZ_MAX
      ? zufallsKachel(W, karte, cx, cy, 1.6, RADIUS_HOLZ, (x, y) => !W.lichtung.has(schluessel(x, y)) && !W.baeume.has(schluessel(x, y)))
      : null;
    if (!k) return amOrt(W, karte, f, ort.tuer, () => warte(f, 5, "hacken", ort.p));   // nichts zu pflanzen: Holz am Hackklotz spalten
    const x = Math.floor(k.x), y = Math.floor(k.y);
    f.werkzeug = null;
    return geheZu(W, karte, f, { x: x + 0.5, y: y + 1.05 }, () => {
      f.zustand = "tut"; f.pose = "knien"; schaueZu(f, x + 0.5, y + 0.5); f.timer = 3.5;   // hinknien und einsetzen
      f.dann = () => {
        if (!W.baeume.has(schluessel(x, y))) { W.baeume.set(schluessel(x, y), { x, y, art: zufall(W) < 0.5 ? "baum" : "tanne", zustand: "keim", p: 0, t: 1, deko: false, reserviert: 0 }); W.dynVersion++; }
        f.zustand = "frei";
      };
    });
  }
  const b = W.baeume.get(best); b.reserviert = f.id; f.ziel = { baum: best };
  // neben den Baum stellen
  const stand = sucheKachel(W, karte, b.x + 0.5, b.y + 0.5, 1.5, (x, y) => !(x === b.x && y === b.y)) || { x: b.x + 0.5, y: b.y + 1.2 };
  geheZu(W, karte, f, { x: (stand.x + b.x + 0.5) / 2, y: (stand.y + b.y + 0.5) / 2 }, () => {
    const bb = W.baeume.get(best);
    if (!bb || bb.zustand !== "steht") { freigeben(W, f); f.zustand = "frei"; return; }
    f.zustand = "tut"; f.pose = "hacken"; schaueZu(f, bb.x + 0.5, bb.y + 0.5); f.timer = ZEIT.hacken;
    f.dann = () => {
      bb.zustand = "faellt"; bb.p = 0; bb.reserviert = 0; bb.fallRichtung = f.blick === "rechts" ? 1 : -1; f.ziel = null;
      f.zustand = "tut"; f.pose = "stehen"; f.timer = ZEIT.fallen;
      f.dann = () => zurueckUndAblegen(W, karte, f, ort, "holz");
    };
  });
}

// Schmelze: Erz vom Haufen holen und in den Ofen werfen (Bronze: erst Zinn, dann Kupfer; Eisen: Eisenerz),
// kurz warten, bis es geschmolzen ist, den Barren herausnehmen und auf den Barrenstapel legen.
// Haufen/Stapel liegen vor dem Gebäude (gleiche Stellen wie in gebaeudegrafik.js „schmelze“), Angaben in Kacheln
// ab der Platzmitte: Haufen und, wo der Arbeiter dafür steht.
const SCHMELZE_STELLEN = {
  kupfererz: { stand: [0.31, 1.19] }, zinnerz: { stand: [0.87, 1.12] }, eisenerz: { stand: [-0.12, 0.98] },
  eisen: { stand: [-0.12, 0.98] }, kohle: { stand: [0.55, 1.28] },   // Stahl (Schmelze Stufe 3): Eisenbarren + Kohle
  ofen: { stand: [0.82, 0.72], blick: [0.05, 0.1] }, barren: { stand: [1.22, 0.42], blick: [0.9, 0.09] },
};
function schmelzer(W, karte, z, f, ort) {
  const [gid, nr] = f.job.key.split("/"), g = z.bebaut[gid]?.[Number(nr)];
  const mx = ort.p.x + 0.5, my = ort.p.y + 0.5;
  // mehrere Schmelzer stehen leicht versetzt
  const alle = W.figuren.filter((q) => q.job?.key === f.job.key);
  const nr0 = Math.max(0, alle.indexOf(f)), ver = [[0, 0], [0.18, -0.12], [-0.14, 0.16]][nr0 % 3];
  // Welche Ware macht dieser Schmelzer? Ab Stufe 2 nach der Aufteilung (Standard 2 Bronze + 1 Eisen), sonst die eine
  const v = g && W._D ? schmelzVerteilung(W._D, g, alle.length) : null;
  const plan = v ? Object.entries(v.je).flatMap(([w, k]) => Array(k).fill(w)) : [];
  const ware = plan[nr0] || g?.schmelz?.ware || "bronze";
  const rz = W._D?.gebaeude?.[g?.typ]?.rezepte?.[ware];   // Zutaten aus dem Rezept (Bronze: Kupfer + Zinn, Eisen: Eisenerz, Stahl: Eisen + Kohle)
  const zutaten = rz ? Object.keys(rz).filter((id) => SCHMELZE_STELLEN[id]) : ["kupfererz", "zinnerz"];
  const kollegen = plan.length ? alle.filter((q, k) => (plan[k] || ware) === ware) : alle;   // die an derselben Ware arbeiten
  const i = Math.max(0, kollegen.indexOf(f));
  // Bronze mit 2 (oder mehr) Schmelzern: Arbeitsteilung – der eine holt Kupfer (und nimmt den Barren heraus),
  // der andere holt Zinn. Allein macht einer alles nacheinander (Zinn, Kupfer, Barren). Eisen: nur ein Erz.
  const geteilt = zutaten.length >= 2 && kollegen.length >= 2;
  const meine = geteilt ? [zutaten[i % 2]] : [...zutaten].reverse();   // allein: wie bisher erst Zinn, dann Kupfer
  const nimmtBarren = !geteilt || i % 2 === 0;
  const stelle = (name) => { const s = SCHMELZE_STELLEN[name].stand, p = { x: mx + s[0] + ver[0], y: my + s[1] + ver[1] }; return istEigen(W, karte, p.x, p.y) ? p : ort.tuer; };
  const blick = (name) => { const b = SCHMELZE_STELLEN[name].blick || SCHMELZE_STELLEN[name].stand; schaueZu(f, mx + b[0] * (SCHMELZE_STELLEN[name].blick ? 1 : 0.6), my + b[1] * (SCHMELZE_STELLEN[name].blick ? 1 : 0.6)); };
  f.werkzeug = null;
  const fertig = () => {   // im Ofen schmilzt es – dann den Barren herausnehmen und ablegen
    f.zustand = "tut"; f.pose = "stehen"; blick("ofen"); f.timer = 2.5;
    f.dann = () => {
      f.traegt = ware;
      geheZu(W, karte, f, stelle("barren"), () => { blick("barren"); f.zustand = "tut"; f.pose = "werfen"; f.timer = 0.8; f.dann = () => { f.traegt = null; f.zustand = "frei"; }; });
    };
  };
  const holen = (k) => {
    if (k >= meine.length) {
      if (nimmtBarren) return fertig();
      f.zustand = "tut"; f.pose = "stehen"; blick("ofen"); f.timer = 2.5; f.dann = () => { f.zustand = "frei"; };   // schaut kurz zu, dann das nächste Zinn
      return;
    }
    const erz = meine[k];
    geheZu(W, karte, f, stelle(erz), () => {
      blick(erz); f.zustand = "tut"; f.pose = "knien"; f.timer = 0.9;   // bücken und aufheben
      f.dann = () => {
        f.traegt = erz;
        geheZu(W, karte, f, stelle("ofen"), () => {
          blick("ofen"); f.zustand = "tut"; f.pose = "werfen"; f.timer = 0.9;   // in den Ofen werfen
          f.dann = () => { f.traegt = null; holen(k + 1); };
        });
      };
    });
  };
  holen(0);
}

// Köhlerei (Heerfahrt 2): Holz vom Stapel holen und in den Meiler schichten; die Kohle zum Kohlehaufen tragen.
// Ab 2 Köhlern teilen sie sich die Arbeit (gerade: schichten, ungerade: Kohle tragen); allein macht einer beides.
const KOEHLER_STELLEN = { holz: [-0.55, 0.55], meiler: [0.1, 0.78], kohle: [0.78, 0.38] };
function koehler(W, karte, f, ort) {
  const mx = ort.p.x + 0.5, my = ort.p.y + 0.5;
  const alle = W.figuren.filter((q) => q.job?.key === f.job.key), i = Math.max(0, alle.indexOf(f));
  const ver = [[0, 0], [0.18, -0.12], [-0.14, 0.16], [0.12, 0.18]][i % 4];
  const stelle = (n) => { const s = KOEHLER_STELLEN[n], p = { x: mx + s[0] + ver[0], y: my + s[1] + ver[1] }; return istEigen(W, karte, p.x, p.y) ? p : ort.tuer; };
  f.werkzeug = null;
  const kohleWeg = () => {   // am Meiler die Kohle herausholen und zum Haufen bringen
    geheZu(W, karte, f, stelle("meiler"), () => {
      schaueZu(f, mx, my); f.zustand = "tut"; f.pose = "knien"; f.timer = 1.2;
      f.dann = () => { f.traegt = "kohle"; geheZu(W, karte, f, stelle("kohle"), () => { f.zustand = "tut"; f.pose = "werfen"; f.timer = 0.8; f.dann = () => { f.traegt = null; f.zustand = "frei"; }; }); };
    });
  };
  if (alle.length >= 2 && i % 2 === 1) return kohleWeg();
  geheZu(W, karte, f, stelle("holz"), () => {
    f.zustand = "tut"; f.pose = "knien"; f.timer = 0.9;
    f.dann = () => {
      f.traegt = "holz";
      geheZu(W, karte, f, stelle("meiler"), () => {
        schaueZu(f, mx, my); f.zustand = "tut"; f.pose = "werfen"; f.timer = 0.9;
        f.dann = () => {
          f.traegt = null;
          if (alle.length >= 2) { f.zustand = "frei"; return; }
          f.zustand = "tut"; f.pose = "arbeiten"; f.timer = 2; f.dann = kohleWeg;   // allein: am Meiler stochern, dann selbst die Kohle wegbringen
        };
      });
    };
  });
}

function jaeger(W, karte, f, ort) {
  const cx = ort.p.x + 0.5, cy = ort.p.y + 0.5;
  // liegt noch ein erlegtes Reh, das mir gehört? → holen
  const tot = W.rehe.find((r) => r.zustand === "tot" && r.reserviert === f.id);
  if (tot) return geheZu(W, karte, f, { x: tot.x, y: tot.y }, () => { f.zustand = "tut"; f.pose = "arbeiten"; f.timer = ZEIT.aufheben; f.dann = () => { W.rehe = W.rehe.filter((r) => r !== tot); f.ziel = null; zurueckUndAblegen(W, karte, f, ort, "fleisch"); }; });
  let reh = null, bd = Infinity;
  for (const r of W.rehe) {
    if (r.zustand === "tot" || r.reserviert) continue;
    const d = (r.x - cx) ** 2 + (r.y - cy) ** 2;
    if (d <= (RADIUS_JAGD + 2) ** 2 && d < bd) { bd = d; reh = r; }
  }
  if (!reh) return amOrt(W, karte, f, ort.tuer, () => warte(f, 4, "stehen", ort.p));
  reh.reserviert = f.id; f.ziel = { reh: reh.id };
  if (reh.zustand === "laufen") { reh.pfad = []; reh.endziel = null; }
  // bis auf ~2,5 Kacheln anpirschen
  const stand = sucheKachel(W, karte, reh.x, reh.y, 3, (x, y) => Math.hypot(x + 0.5 - reh.x, y + 0.5 - reh.y) >= 1.8) || { x: f.x, y: f.y };
  geheZu(W, karte, f, stand, () => {
    f.zustand = "tut"; f.pose = "schiessen"; schaueZu(f, reh.x, reh.y); f.timer = ZEIT.schuss;
    let geschossen = false;
    f.weiter = () => {
      if (!geschossen && f.timer <= ZEIT.schuss - 0.6) { geschossen = true; W.pfeile.push({ x0: f.x, y0: f.y, x1: reh.x, y1: reh.y, p: 0 }); }
    };
    f.dann = () => { reh.zustand = "tot"; reh.pose = "tot"; reh.t = 0; f.zustand = "frei"; };   // nächster Takt: zum Reh gehen (siehe oben)
  });
}

// Steinmetz/Bergmann: zum Brocken, der gerade abgebaut wird (der nächste zur Hütte), hacken, Last heimtragen.
// Der Brocken schrumpft dabei über den Vorrat der Wirtschaft (siehe vorkommen.js).
function brockenHacken(W, karte, z, f, ort) {
  const [gid, nrText] = f.job.key.split("/");
  let ids = f.job.art === "mine" ? ["kupfererz", "zinnerz", "eisenerz", "gluterz"] : ["stein"];
  // jeder Arbeiter an SEINEM Brocken (nur wenn weniger Brocken als Arbeiter übrig sind, teilen sie sich einen)
  let kollegen = W.figuren.filter((q) => q.job?.key === f.job.key);
  // Mine: dieselbe Aufteilung wie die Wirtschaft (erzVerteilung – fest eingestellt oder automatisch gleich verteilt):
  // der 1. Bergmann aufs erste Erz usw.; arbeitet einer im Wechsel, geht er abwechselnd zu Kupfer und Zinn
  const g = !W.clan && f.job.art === "mine" ? z.bebaut[gid]?.[Number(nrText)] : null;
  if (g && W._D) {
    const v = erzVerteilung(z, W._D, gid, g, kollegen.length), ids2 = Object.keys(v.je).filter((k) => v.je[k] > 0);
    if (ids2.length && v.wechsel) { f._erzWechsel = ((f._erzWechsel ?? -1) + 1) % ids2.length; ids = [ids2[f._erzWechsel]]; }
    else if (ids2.length) {
      const liste = ids2.flatMap((k) => Array(Math.round(v.je[k])).fill(k));
      const i = kollegen.indexOf(f);
      if (i >= 0 && i < liste.length) { ids = [liste[i]]; kollegen = kollegen.filter((q, k) => k < liste.length && liste[k] === liste[i]); }
    }
  }
  // Rabenclan: baut nicht über deine Wirtschaft ab – seine Leute hacken an den Brocken, die seiner Hütte am nächsten liegen
  const akt = W.clan ? rabenBrocken(karte, z, gid, ids, ort.p, kollegen.length) : aktiveBrocken(karte, z, gid, ids);
  const b = akt.length ? akt[Math.max(0, kollegen.indexOf(f)) % akt.length] : null;
  if (!b) return amOrt(W, karte, f, ort.tuer, () => warte(f, 4, "stehen", ort.p));
  // nächstgelegener begehbarer Platz am Brocken (um Brocken liegt oft Fels – daher bis 3 Felder suchen)
  const stand = sucheKachel(W, karte, b.x + 0.5, b.y + 0.5, 3, (x, y) => !(x === b.x && y === b.y));
  if (!stand) return amOrt(W, karte, f, ort.tuer, () => warte(f, ZEIT.steinHacken, "arbeiten", ort.p));
  // vom Standplatz ein Stück auf den Brocken zu (höchstens bis 0,6 Felder vor seine Mitte)
  const dx = b.x + 0.5 - stand.x, dy = b.y + 0.5 - stand.y, d = Math.hypot(dx, dy);
  const ran = d > 0.6 ? Math.min(0.45, d - 0.6) / d : 0;
  const ziel = { x: stand.x + dx * ran, y: stand.y + dy * ran };
  geheZu(W, karte, f, ziel, () => {
    f.zustand = "tut"; f.pose = "arbeiten"; schaueZu(f, b.x + 0.5, b.y + 0.5); f.timer = ZEIT.steinHacken;
    f.dann = () => zurueckUndAblegen(W, karte, f, ort, LAST[f.job?.art] || "stein");
  });
}

function rabenBrocken(karte, z, gid, ids, p, n) {
  return alleBrocken(karte, z).filter((b) => b.gid === gid && ids.includes(b.rohstoff) && b.rest > 1e-9)
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y) || a.x - b.x || a.y - b.y).slice(0, Math.max(1, n));
}

function sammler(W, karte, f, ort, istQuelle, pose, sek) {
  const cx = ort.p.x + 0.5, cy = ort.p.y + 0.5;
  if (!f.platz || f.platz.ort !== ort) {
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const k = sucheKachel(W, karte, cx, cy, 5, (x, y) => nb.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < karte.breite && ny < karte.hoehe && istQuelle(nx, ny); }));
    f.platz = { ort, k: k || ort.tuer };
  }
  const ziel = f.platz.k;
  geheZu(W, karte, f, ziel, () => {
    f.zustand = "tut"; f.pose = pose; f.timer = sek;
    f.dann = () => (LAST[f.job?.art] ? zurueckUndAblegen(W, karte, f, ort, LAST[f.job.art]) : (f.zustand = "frei"));
  });
}

// Fischer (Wunsch 13.12.2026): Jeder hat seinen EIGENEN Fangplatz auf offenem Wasser. Er geht zum Anleger am Ufer,
// steigt ins Boot (f.boot), rudert hinaus, angelt, fängt einen Fisch (Pose „fang“), rudert zurück, steigt aus
// und bringt den Fisch zur Hütte. Gibt es kein offenes Wasser in der Nähe (schmaler Bach), angelt er vom Ufer –
// auch dann jeder an einer eigenen Stelle.
function fischer(W, karte, f, ort) {
  const B = karte.breite, H = karte.hoehe, cx = ort.p.x + 0.5, cy = ort.p.y + 0.5;
  const wasser = (x, y) => x >= 0 && y >= 0 && x < B && y < H && BODEN[karte.boden[y * B + x]] === "wasser";
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const kollegen = W.figuren.filter((q) => q.job?.key === f.job.key), i = Math.max(0, kollegen.indexOf(f));
  if (!f.fang || f.fang.ort !== ort || f.fang.i !== i) {
    const anleger = sucheKachel(W, karte, cx, cy, 5, (x, y) => N4.some(([dx, dy]) => wasser(x + dx, y + dy)));
    let einstieg = null;
    if (anleger) for (const [dx, dy] of N4) { const x = Math.floor(anleger.x) + dx, y = Math.floor(anleger.y) + dy; if (wasser(x, y)) { einstieg = { x: x + 0.5, y: y + 0.5 }; break; } }
    // offenes Wasser (mind. 3 Wasser-Nachbarn) im Umkreis 7, je Fischer ein eigener Platz, mind. 2,5 Felder auseinander
    const kand = [];
    for (let y = Math.floor(cy) - 7; y <= Math.floor(cy) + 7; y++) for (let x = Math.floor(cx) - 7; x <= Math.floor(cx) + 7; x++) {
      if (!wasser(x, y) || (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > 49) continue;
      if (N4.filter(([dx, dy]) => wasser(x + dx, y + dy)).length < 3) continue;
      kand.push({ x: x + 0.5, y: y + 0.5, d: Math.hypot(x + 0.5 - cx, y + 0.5 - cy) });
    }
    kand.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y);
    const plaetze = [];
    for (const k of kand) { if (plaetze.every((p) => Math.hypot(p.x - k.x, p.y - k.y) >= 2.5)) plaetze.push(k); if (plaetze.length > i) break; }
    const platz = plaetze[i] || null;
    const weg = platz && einstieg ? findePfadGitter(B, H, wasser, einstieg, platz, 3000) : null;
    // Uferstelle (falls kein Boot möglich): je Fischer eine eigene Kachel am Wasser
    const ufer = [];
    for (let y = Math.floor(cy) - 5; y <= Math.floor(cy) + 5; y++) for (let x = Math.floor(cx) - 5; x <= Math.floor(cx) + 5; x++)
      if (begehbar(W, karte, x, y) && N4.some(([dx, dy]) => wasser(x + dx, y + dy))) ufer.push({ x: x + 0.5, y: y + 0.5, d: Math.hypot(x + 0.5 - cx, y + 0.5 - cy) });
    ufer.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y);
    f.fang = { ort, i, anleger, einstieg, platz: weg ? platz : null, ufer: ufer[i % Math.max(1, ufer.length)] || anleger || ort.tuer };
  }
  const F = f.fang;
  const fx = Math.floor(f.x), fy = Math.floor(f.y), aufDemWasser = !begehbar(W, karte, fx, fy) && wasser(fx, fy);
  const schauAufsWasser = (p) => { for (const [dx, dy] of N4) if (wasser(Math.floor(p.x) + dx, Math.floor(p.y) + dy)) { schaueZu(f, p.x + dx, p.y + dy); return; } };
  // kein Boot möglich: vom Ufer angeln, jeder an seiner Stelle
  if (!F.platz) {
    f.boot = false;
    return geheZu(W, karte, f, F.ufer, () => {
      schauAufsWasser(F.ufer); f.zustand = "tut"; f.pose = "angeln"; f.timer = ZEIT.angeln;
      f.dann = () => zurueckUndAblegen(W, karte, f, ort, "fisch");
    });
  }
  const rudern = (ziel, danach) => {
    f.boot = true;
    f.pfad = findePfadGitter(B, H, wasser, f, ziel, 3000) || [];
    f.endziel = { x: ziel.x, y: ziel.y }; f.zustand = "gehen"; f.danach = danach;
  };
  // zurück zum Anleger rudern, erst AM UFER aussteigen, dann den Fisch zur Hütte bringen
  const anLand = () => rudern(F.einstieg, () => geheZu(W, karte, f, F.anleger, () => { f.boot = false; zurueckUndAblegen(W, karte, f, ort, "fisch"); }));
  const angeln = () => {
    schaueZu(f, F.platz.x + (i % 2 ? -1 : 1), F.platz.y);
    f.zustand = "tut"; f.pose = "angeln"; f.timer = ZEIT.angeln + zwischen(W, 0, 3);
    f.dann = () => { f.zustand = "tut"; f.pose = "fang"; f.timer = 1.4; f.dann = () => { f.traegt = "fisch"; anLand(); }; };
  };
  if (aufDemWasser) return f.traegt === "fisch" ? anLand() : rudern(F.platz, angeln);   // z. B. nach dem Laden
  f.boot = false;
  geheZu(W, karte, f, F.anleger, () => rudern(F.platz, angeln));   // zum Anleger, einsteigen, hinausrudern
}

// ---------- Für die Darstellung ----------
// Bäume, die dynamisch gezeichnet werden (nicht im vorgebackenen Boden), als Set "x,y"
export function dynamischeBaumSchluessel(W) { return new Set([...W.baeume.values()].filter((b) => b.deko).map((b) => schluessel(b.x, b.y))); }
