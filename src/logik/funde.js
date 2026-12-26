// Neue Vorkommen im Freien Spiel (Wunsch Sebastian 25.12.2026: „wo anders entsteht Stein“): Ist Stein oder Erz irgendwo aufgebraucht,
// taucht nach zwei Minuten in einem ANDEREN Gebiet ein gleich großes Vorkommen auf. So bleibt die Menge auf der Karte gleich und das
// Spiel endlos. Reine Logik, deterministisch; Zustand in z.funde (JSON). Sichtbar machen die Brocken vorkommen.js und gebietskarte.js.
import { hash2, BODEN } from "./gebietskarte.js";

export const FUND_ROHSTOFFE = ["stein", "kupfererz", "zinnerz", "eisenerz"];
export const FUND_WARTEN_S = 120;
const NOCHMAL_S = 10;   // gibt es gerade kein Ziel, erst nach dieser Zeit wieder suchen
const WASSER = BODEN.indexOf("wasser");
const ABBAU = (rohstoff) => (rohstoff === "stein" ? "steinmetz" : "mine");

// 4 bis 6 zusammenliegende freie Kacheln im Gebiet (Mittelpunkt zuerst) oder null. gesperrt: Felder, auf denen nichts entstehen darf (Hafen)
export function findePlatz(karte, z, gid, nr, gesperrt = null) {
  const g = karte.gebiete.find((x) => x.id === gid);
  if (!g) return null;
  const B = karte.breite, zu = new Set(gesperrt || []);
  for (const d of karte.deko) zu.add(d.y * B + d.x);
  for (const f of z.funde?.liste || []) for (const b of f.brocken) zu.add(b.y * B + b.x);
  const frei = (x, y) => x > 0 && y > 0 && x < B - 1 && y < karte.hoehe - 1 && karte.gebietVon[y * B + x] === g.index && karte.boden[y * B + x] !== WASSER && !zu.has(y * B + x)
    && !g.bauplaetze.some((p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) < 2);
  let best = null, wert = -1;
  for (let y = 1; y < karte.hoehe - 1; y++) for (let x = 1; x < B - 1; x++) {
    if (!frei(x, y)) continue;
    const l = [{ x, y }];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (l.length < 6 && frei(x + dx, y + dy)) l.push({ x: x + dx, y: y + dy });
    const h = l.length >= 4 ? hash2(karte.saat + 7100 + nr, x, y) : -1;
    if (h > wert) { wert = h; best = l; }
  }
  return best;
}

// Zielgebiet: zuerst eigene Gebiete, sonst neutrale; darunter lieber eines mit freiem Bauplatz oder passendem Gebäude
export function zielGebiet(karte, z, vonGid, rohstoff, nr, gesperrt = null) {
  for (const besitz of ["spieler", "neutral"]) {
    let best = null, wert = -1;
    for (const g of karte.gebiete) {
      if (g.id === vonGid || z.besitz[g.id] !== besitz || (z.funde?.liste || []).some((f) => f.gid === g.id && f.rohstoff === rohstoff) || !findePlatz(karte, z, g.id, nr, gesperrt)) continue;
      const b = z.bebaut?.[g.id] || [], gut = b.some((x) => !x) || b.some((x) => x?.typ === ABBAU(rohstoff));
      const w = (gut ? 1 : 0) + hash2(karte.saat + 7001 + nr, g.index, rohstoff.length) * 0.999;
      if (w > wert) { wert = w; best = g.id; }
    }
    if (best) return best;
  }
  return null;
}

function fundAnlegen(karte, z, gid, rohstoff, menge, gesperrt) {
  const F = z.funde, l = findePlatz(karte, z, gid, F.nr, gesperrt);
  let rest = menge;
  const brocken = l.map((p, i) => { const max = Math.floor(rest / (l.length - i)); rest -= max; return { ...p, max }; });
  F.liste.push({ gid, rohstoff, menge, brocken }); F.nr++;
  (z.vorrat[gid] ||= {})[rohstoff] = (z.vorrat[gid][rohstoff] || 0) + menge;
  return { art: "fund", gid, rohstoff, menge, x: l[0].x, y: l[0].y };
}

// s Sekunden weiter; gibt { art: "fund", gid, rohstoff, menge, x, y } zurück, wenn etwas Neues auftaucht
export function fundeTakt(karte, z, s, gesperrt = null) {
  const F = (z.funde ||= { warten: {}, liste: [], nr: 0, mengen: {}, fort: {} }), aus = [];
  for (const g of karte.gebiete) for (const rohstoff of FUND_ROHSTOFFE) {
    const rest = z.vorrat[g.id]?.[rohstoff], k = g.id + "|" + rohstoff;
    if (rest == null) continue;
    if (rest > 1e-9) { delete F.warten[k]; delete F.mengen[k]; continue; }
    if (F.warten[k] == null) {
      const i = F.liste.findIndex((f) => f.gid === g.id && f.rohstoff === rohstoff), fund = i >= 0 ? F.liste.splice(i, 1)[0].menge : 0;
      // Weiter wandert, was hier lag: der Fund und einmal das ursprüngliche Vorkommen der Karte (fort = das ist schon weg). So bleibt die Summe gleich
      const menge = fund + (F.fort[k] ? 0 : g.ressourcen?.[rohstoff] || 0);
      if (!menge) continue;
      F.mengen[k] = menge; F.warten[k] = 0;
    }
    F.warten[k] += s;
    if (F.warten[k] < FUND_WARTEN_S) continue;
    const ziel = zielGebiet(karte, z, g.id, rohstoff, F.nr, gesperrt);
    if (!ziel) { F.warten[k] = FUND_WARTEN_S - NOCHMAL_S; continue; }
    aus.push(fundAnlegen(karte, z, ziel, rohstoff, F.mengen[k], gesperrt));
    delete F.warten[k]; delete F.mengen[k];
    if (g.ressourcen?.[rohstoff] > 0) F.fort[k] = true; else z.vorrat[g.id][rohstoff] = null;   // fremder Rohstoff: Gebiet ist wieder wie vorher
  }
  return aus;
}
