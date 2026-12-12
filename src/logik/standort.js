// Standort: Welcher Bauplatz eines Gebiets passt am besten für ein Gebäude?
// Reine Logik. Ein guter Standort bringt mehr Ertrag (standortBonus, beim Bau festgelegt):
//   Wert ≥ 0.75 → +20 %, Wert ≥ 0.45 → +10 %, sonst kein Bonus (kein Abzug).
//   Steinbruch → nah am Steinvorkommen, Mine → nah am Erz,
//   Holzfäller → viele Bäume im Umkreis, Jagdhütte → viel Wald,
//   Fischerhütte → Wasser in der Nähe, Bauernhof → freie, ebene Fläche.

import { BODEN, gebietNachId } from "./gebietskarte.js";

const ERZE = ["kupfererz", "zinnerz", "eisenerz", "gluterz"];

function umkreis(karte, p, r, fn) {
  let n = 0;
  for (let y = p.y - r; y <= p.y + r; y++) for (let x = p.x - r; x <= p.x + r; x++) {
    if (x < 0 || y < 0 || x >= karte.breite || y >= karte.hoehe) continue;
    if ((x - p.x) ** 2 + (y - p.y) ** 2 > r * r) continue;
    if (fn(x, y)) n++;
  }
  return n;
}
const begrenze = (v) => Math.max(0, Math.min(1, v));

// Index der Deko je Kachel (einmal je Karte)
const dekoCache = new WeakMap();
function dekoAuf(karte) {
  let m = dekoCache.get(karte);
  if (!m) { m = new Map(karte.deko.map((d) => [d.y * karte.breite + d.x, d])); dekoCache.set(karte, m); }
  return m;
}

// Bewertung 0..1 + kurzer Grund (deutsch) – null, wenn der Ort für den Typ egal ist
export function eignung(karte, gid, nr, typ) {
  const g = gebietNachId(karte, gid), p = g?.bauplaetze[nr];
  if (!p) return null;
  const W = karte.breite, deko = dekoAuf(karte), bn = (x, y) => BODEN[karte.boden[y * W + x]];
  const baum = (x, y) => { const d = deko.get(y * W + x); return !!d && (d.art === "baum" || d.art === "tanne"); };
  const naechstesVorkommen = (ids) => {
    let best = Infinity;
    for (const v of g.vorkommen || []) if (ids.includes(v.rohstoff)) best = Math.min(best, Math.hypot(v.x - p.x, v.y - p.y));
    return best;
  };
  switch (typ) {
    case "steinmetz": case "mine": {
      const ids = typ === "mine" ? ERZE : ["stein"];
      const d = naechstesVorkommen(ids);
      if (!Number.isFinite(d)) return { wert: 0, grund: typ === "mine" ? "Kein Erz in diesem Gebiet" : "Kein Stein in diesem Gebiet" };
      // ≤ ~2,7 Felder → +20 %, ≤ ~4,2 Felder → +10 %
      return { wert: begrenze(1 - (d - 1.5) / 5), grund: (typ === "mine" ? "Erz" : "Stein") + " " + Math.round(d) + " Felder entfernt", entfernung: d };
    }
    case "holzfaeller": {
      const n = umkreis(karte, p, 4, baum);
      return { wert: begrenze(n / 24), grund: n + " Bäume im Umkreis", anzahl: n };   // ≥ 18 → +20 %, ≥ 11 → +10 %
    }
    case "jaeger": {
      const n = umkreis(karte, p, 5, (x, y) => baum(x, y) || bn(x, y) === "wald");
      return { wert: begrenze(n / 55), grund: n + " Wald-Felder im Jagdgebiet", anzahl: n };   // ≥ 42 → +20 %, ≥ 25 → +10 %
    }
    case "fischer": {
      // Küste, See oder Fluss – auch das offene Meer am Kartenrand zählt
      const n = umkreis(karte, p, 3, (x, y) => bn(x, y) === "wasser");
      return { wert: begrenze(n / 10), grund: n ? n + " Wasser-Felder in der Nähe" : "Kein Wasser in der Nähe", anzahl: n };
    }
    case "hof": case "getreidefarm": {
      const n = umkreis(karte, p, 2, (x, y) => ["gras", "erde"].includes(bn(x, y)) && !deko.has(y * W + x));
      return { wert: begrenze(n / 13), grund: n + " freie Felder fürs Feld", anzahl: n };
    }
    default: return null;
  }
}

export const BONUS_STUFEN = [{ ab: 0.75, bonus: 0.2 }, { ab: 0.45, bonus: 0.1 }];
export function standortBonus(wert) { for (const s of BONUS_STUFEN) if (wert >= s.ab - 1e-9) return s.bonus; return 0; }
// Bonus für ein Gebäude an einem Platz (0, wenn der Ort für den Typ egal ist)
export function bonusFuer(karte, gid, nr, typ) { const e = eignung(karte, gid, nr, typ); return e ? standortBonus(e.wert) : 0; }
const prozent = (b) => "+" + Math.round(b * 100) + " % Ertrag";

// Bester FREIER Bauplatz eines Gebiets für einen Typ (null, wenn egal oder kein freier Platz)
export function besterPlatz(karte, z, gid, typ) {
  let best = null;
  (z.bebaut[gid] || []).forEach((b, nr) => {
    if (b) return;
    const e = eignung(karte, gid, nr, typ);
    // Wert zuerst; bei Gleichstand (Wert voll) mehr Bäume/Wasser bzw. kürzere Entfernung
    const besser = (a, b) => a.wert > b.wert + 1e-9 || (Math.abs(a.wert - b.wert) <= 1e-9 && ((a.anzahl ?? 0) > (b.anzahl ?? 0) || ((a.anzahl ?? 0) === (b.anzahl ?? 0) && (a.entfernung ?? 0) < (b.entfernung ?? 0) - 1e-9)));
    if (e && (!best || besser(e, best))) best = { nr, ...e };
  });
  return best;
}

// Tipp für das Bau-Menü: Passt dieser Platz – oder gibt es einen deutlich besseren?
export function standortTipp(karte, z, gid, nr, typ) {
  const hier = eignung(karte, gid, nr, typ);
  if (!hier) return null;
  const best = besterPlatz(karte, z, gid, typ);
  const bonus = standortBonus(hier.wert);
  const mitBonus = hier.grund + (bonus ? " · " + prozent(bonus) : " · kein Standort-Bonus");
  const bestBonus = best ? standortBonus(best.wert) : 0;
  // nur dann auf einen anderen Platz verweisen, wenn er MEHR Bonus bringt
  if (!best || best.nr === nr || bestBonus <= bonus) {
    return { art: bonus >= 0.2 ? "gut" : bonus > 0 ? "mittel" : "schlecht", text: mitBonus, wert: hier.wert, bonus };
  }
  return { art: "besser", text: mitBonus + " – Bauplatz " + (best.nr + 1) + " passt besser (" + best.grund + (bestBonus ? ", " + prozent(bestBonus) : "") + ")", besserNr: best.nr, wert: hier.wert, bonus, besserBonus: bestBonus };
}

// Was passt auf diesen Bauplatz am besten? Liste aller hier sinnvoll baubaren Gebäude
// (freigeschaltet, passendes Gebietsthema, Rohstoff im Gebiet vorhanden) mit ihrem Bonus,
// bestes zuerst. Kosten und Belegung spielen keine Rolle – es geht nur um den Ort.
export function nutzungsVorschlaege(karte, z, D, gid, nr) {
  const g = gebietNachId(karte, gid);
  if (!g || !g.bauplaetze[nr]) return [];
  const out = [];
  for (const [typ, d] of Object.entries(D.gebaeude)) {
    if (!((z.freigeschaltet?.[typ] || 0) >= 1)) continue;
    if (d.themen && !d.themen.includes(g.thema)) continue;
    if (d.rohstoff && !d.rohstoff.some((id) => z.vorrat?.[gid]?.[id] != null)) continue;
    if (d.umgebung && (eignung(karte, gid, nr, typ)?.anzahl || 0) < d.umgebung.min) continue;   // zu wenig Wasser/Felder
    // aufgebrauchte Rohstoffe (Stein/Erz wachsen nicht nach) → hier nichts mehr vorschlagen
    const nach = D.regeln?.nachwachsend || [];
    if (d.rohstoff && d.rohstoff.filter((id) => z.vorrat?.[gid]?.[id] != null).every((id) => (z.vorrat[gid][id] || 0) <= 1e-9 && !nach.includes(id))) continue;
    const e = eignung(karte, gid, nr, typ);
    if (!e) continue;
    out.push({ typ, name: d.name, icon: d.icon, bonus: standortBonus(e.wert), wert: e.wert, grund: e.grund });
  }
  out.sort((a, b) => b.bonus - a.bonus || b.wert - a.wert || (a.typ < b.typ ? -1 : 1));
  return out;
}

// Kurzinfo für eine Bauplatz-Kachel:
//   gebaut  → { symbol: "⭐"|"◐"|"○", bonus, besser: {typ,name,icon,bonus}|null }
//   frei    → { symbol: null, bonus: 0, besser: bester Vorschlag mit Bonus > 0 | null }
export function platzKurzinfo(karte, z, D, gid, nr) {
  const b = z.bebaut?.[gid]?.[nr];
  const vor = nutzungsVorschlaege(karte, z, D, gid, nr);
  if (!b) {
    const top = vor.find((v) => v.bonus > 0) || null;
    return { symbol: null, bonus: 0, besser: top, vorschlaege: vor };
  }
  const produziert = !!D.gebaeude[b.typ]?.rohstoff;
  const bonus = b.lage || 0;
  // Nicht abreißbare Gebäude (Langhaus) bekommen keinen „Hier brächte …“-Hinweis – man kann sie nicht versetzen
  const top = D.gebaeude[b.typ]?.abreissbar === false ? null : vor.find((v) => v.typ !== b.typ && v.bonus > bonus) || null;
  return { symbol: produziert ? (bonus >= 0.2 ? "⭐" : bonus > 0 ? "◐" : "○") : null, bonus, besser: top, vorschlaege: vor };
}

// Reihenfolge im Bau-Menü (stabil – sie ändert sich NICHT, wenn ein Gebäude bezahlbar wird, sonst springen
// die Karten beim Live-Aktualisieren nach oben): (1) Gebäude, die hier passen (baubar oder nur zu teuer),
// davon die mit dem besten Standort-Bonus zuerst; (2) unpassende (falsches Gebiet, schon vorhanden …);
// sonst die Grundreihenfolge. opts: bauOptionen-Einträge; bonus(o) → Standort-Bonus (nur für passende gefragt).
export function bauMenueReihenfolge(opts, bonus) {
  const passt = (o) => !!(o.ok || (o.fehlt && Object.keys(o.fehlt).length));
  return opts.map((o, i) => ({ o, g: passt(o) ? 0 : 1, b: passt(o) ? bonus(o) : 0, i }))
    .sort((a, c) => a.g - c.g || c.b - a.b || a.i - c.i).map((e) => e.o);
}
