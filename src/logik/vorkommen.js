// Abbaubare Brocken (Stein, Erz) – reine Logik.
//
// Die sichtbaren Vorkommen eines Gebiets (Deko mit Feld `vorkommen`, siehe gebietskarte.js)
// sind einzelne Brocken unterschiedlicher Größe. Zusammen enthalten sie GENAU den Anfangsvorrat
// des Gebiets (z. B. 90 Stein). Was die Wirtschaft abbaut (z.vorrat sinkt), wird Brocken für
// Brocken abgezogen: zuerst der, der dem Steinbruch/der Mine am nächsten liegt. Ein leerer
// Brocken ist weg. So schrumpft sichtbar genau der Stein, an dem gerade gehackt wird.

import { hash2 } from "./gebietskarte.js";

const ABBAU = { stein: "steinmetz", kupfererz: "mine", zinnerz: "mine", eisenerz: "mine", gluterz: "mine" };

// Brocken je Gebiet und Rohstoff mit ihrer Anfangsmenge (einmal je Karte berechnet)
const cache = new WeakMap();
function grundlage(karte) {
  let c = cache.get(karte);
  if (c) return c;
  c = { je: new Map(), schluessel: new Set() };
  for (const d of karte.deko) {
    if (!d.vorkommen) continue;
    const gi = karte.gebietVon[d.y * karte.breite + d.x];
    if (gi < 0) continue;
    const gid = karte.gebiete[gi].id, k = gid + "|" + d.vorkommen;
    if (!c.je.has(k)) c.je.set(k, { gid, rohstoff: d.vorkommen, brocken: [] });
    c.je.get(k).brocken.push({ x: d.x, y: d.y, art: d.art, erz: d.erz, gewicht: 0.6 + hash2(karte.saat + 4242, d.x, d.y) * 0.9 });
    c.schluessel.add(d.x + "," + d.y);
  }
  // Anfangsmenge je Brocken: Vorrat nach Gewicht verteilt, ganzzahlig, Summe exakt (größter Rest)
  for (const e of c.je.values()) {
    const g = karte.gebiete[karte.index.get(e.gid)];
    const total = Math.max(0, Math.round(g.ressourcen[e.rohstoff] || 0));
    const sw = e.brocken.reduce((s, b) => s + b.gewicht, 0);
    let summe = 0;
    for (const b of e.brocken) { b.roh = (total * b.gewicht) / sw; b.max = Math.floor(b.roh); summe += b.max; }
    [...e.brocken].sort((a, b) => (b.roh - b.max) - (a.roh - a.max) || a.x - b.x || a.y - b.y)
      .slice(0, total - summe).forEach((b) => b.max++);
    e.total = total;
  }
  cache.set(karte, c);
  return c;
}

export function brockenSchluessel(karte) { return grundlage(karte).schluessel; }

// Reihenfolge des Abbaus: nächster Brocken zum nächsten passenden Abbau-Gebäude im Gebiet
function reihenfolge(karte, z, e) {
  const typ = ABBAU[e.rohstoff];
  const huetten = [];
  const g = karte.gebiete[karte.index.get(e.gid)];
  (z.bebaut?.[e.gid] || []).forEach((b, nr) => { if (b && b.typ === typ) huetten.push(g.bauplaetze[nr]); });
  const abstand = (b) => huetten.length ? Math.min(...huetten.map((p) => Math.hypot(p.x - b.x, p.y - b.y))) : 0;
  return [...e.brocken].map((b, i) => ({ b, d: abstand(b), i })).sort((p, q) => p.d - q.d || p.i - q.i).map((p) => p.b);
}

// Wie viele arbeiten gerade an diesem Vorkommen? (Arbeiter der Steinbrüche/Minen im Gebiet, mind. 1)
function hauer(z, e) {
  const typ = ABBAU[e.rohstoff];
  let n = 0;
  for (const b of z.bebaut?.[e.gid] || []) if (b && b.typ === typ && b.stufe >= 1 && !b.bau) n += b.arbeiter || 0;
  return Math.max(1, n);
}

// Alle Vorkommen mit ihrem jetzigen Vorrat: die der Karte und später entstandene (z.funde, siehe funde.js)
function eintraege(karte, z) {
  const liste = [];
  // 1. Grundeinträge aus der Karte
  for (const e of grundlage(karte).je.values()) {
    const V = z.vorrat?.[e.gid]?.[e.rohstoff] ?? e.total;
    const fund = z.funde?.liste?.find(f => f.gid === e.gid && f.rohstoff === e.rohstoff);
    const F = fund ? fund.menge : 0;
    // Alte Brocken werden zuerst leer, dann der Fund
    const vorrat = Math.max(0, Math.min(e.total, V - F));
    liste.push({ e, vorrat });
  }
  
  // 2. Neue Funde
  if (z.funde?.liste) {
    for (const f of z.funde?.liste) {
      const V = z.vorrat?.[f.gid]?.[f.rohstoff] ?? 0;
      const vorrat = Math.max(0, Math.min(f.menge, V));
      
      // Brocken des Funds umwandeln
      const brocken = f.brocken.map(b => ({
        x: b.x,
        y: b.y,
        max: b.max,
        art: f.rohstoff === 'stein' ? 'felsen' : 'erz',
        erz: f.rohstoff === 'kupfererz' ? 'kupfer' : (f.rohstoff === 'zinnerz' ? 'zinn' : (f.rohstoff === 'eisenerz' ? 'eisen' : undefined))
      }));
      
      const e = { gid: f.gid, rohstoff: f.rohstoff, total: f.menge, brocken };
      liste.push({ e, vorrat });
    }
  }
  return liste;
}

// Alle Brocken mit ihrer aktuellen Restmenge.
// Abgebaut wird PARALLEL: bei k Arbeitern an den k nächsten noch vollen Brocken gleichzeitig (jeder an
// seinem), gleich schnell; ist einer leer, rückt der nächste nach. Ist nur noch einer übrig, alle daran.
export function alleBrocken(karte, z) {
  const out = [];
  for (const { e, vorrat } of eintraege(karte, z)) {
    let abgebaut = e.total - vorrat;
    const ord = reihenfolge(karte, z, e), k = hauer(z, e);
    const weg = new Map(ord.map((b) => [b, 0]));
    const rest = (b) => b.max - weg.get(b);
    while (abgebaut > 1e-9) {
      const akt = ord.filter((b) => rest(b) > 1e-9).slice(0, k);
      if (!akt.length) break;
      const schritt = Math.min(abgebaut, Math.min(...akt.map(rest)) * akt.length);
      for (const b of akt) weg.set(b, weg.get(b) + schritt / akt.length);
      abgebaut -= schritt;
    }
    for (const b of ord) out.push({ x: b.x, y: b.y, gid: e.gid, rohstoff: e.rohstoff, art: b.art, erz: b.erz, rest: Math.max(0, b.max - weg.get(b)), max: b.max, schluessel: b.x + "," + b.y });
  }
  return out;
}

// Die Brocken, an denen gerade gearbeitet wird (so viele wie Arbeiter, in Abbau-Reihenfolge)
export function aktiveBrocken(karte, z, gid, rohstoffe) {
  const eintraegeListe = eintraege(karte, z);
  // Bevorzuge Einträge mit Rest, sonst irgendeinen passenden
  const e = eintraegeListe.find(x => x.e.gid === gid && rohstoffe.includes(x.e.rohstoff) && x.vorrat > 1e-9) 
          || eintraegeListe.find(x => x.e.gid === gid && rohstoffe.includes(x.e.rohstoff));
  if (!e) return [];
  return alleBrocken(karte, z).filter((b) => b.gid === gid && rohstoffe.includes(b.rohstoff) && b.rest > 1e-9).slice(0, hauer(z, e.e));
}

// Der Brocken, an dem in einem Gebiet als Nächstes gehackt wird (oder null, wenn alles abgebaut ist)
export function naechsterBrocken(karte, z, gid, rohstoffe) {
  for (const b of alleBrocken(karte, z)) if (b.gid === gid && rohstoffe.includes(b.rohstoff) && b.rest > 0) return b;
  return null;
}
