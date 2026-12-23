// Julzeit (Weihnachtsschmuck): automatisch vom 20.12. bis einschließlich 6.1., nach dem Datum des Geräts.
// Reine Logik ohne DOM. Abschalten pro Spieler: localStorage JUL_SCHALTER = "0" (siehe julAn), erzwingen: "1".
export const JUL_SCHALTER = "skaldenfeld-jul";

export function julZeit(d = new Date()) {
  const m = d.getMonth(), t = d.getDate();
  return (m === 11 && t >= 20) || (m === 0 && t <= 6);
}

// wert: gespeicherte Wahl des Spielers ("0" aus, "1" an, sonst automatisch nach Datum)
export function julAn(d = new Date(), wert = null) {
  if (wert === "0") return false;
  if (wert === "1") return true;
  return julZeit(d);
}

// ---- Julschmuck: reine Geometrie/Regeln (die Zeichnung steht in src/darstellung/julschmuck.js) ----

// Julmütze: nur für den Jarl und friedliche Siedler (kein Krieger/Speerträger/Berserker/Bogenschütze mit Helm,
// keine Gegner, kein Hrafnkel). art = Einheitenart (einheitengrafik) bzw. "siedler" (figurengrafik).
// opts.clan: Clan des Siedlers ("raben" = Gegner, "haendler" = fremder Händler: keine Mütze). opts.helm: Siedler mit Eisenhelm behalten ihn.
export function julMuetzeFuer(art, opts = {}) {
  if (art === "jarl") return true;
  if (art === "siedler") return !opts.clan && !opts.helm;
  return false;
}

// Maße des Langhauses (Halbachsen in u/v je Ausbaustufe 0..2); gebaeudegrafik.js zeichnet damit die Halle
export const LANGHAUS_MASSE = [{ a: 11, b: 4.6 }, { a: 12.5, b: 5.4 }, { a: 15.5, b: 6.4 }];

// Das eigene Feld (Bauplatz-Raute: Halbbreite 16, Halbhöhe 8) ist in u/v ein Quadrat |u| <= 8, |v| <= 8 (x = u - v, y = (u + v) / 2)
export const FELD_HALB = 8;

// Julbaum und Julbock stehen VOR der Halle (v > b, auf der Vorderseite), innerhalb des eigenen Felds. r = Platzbedarf am Boden.
export function julDekoOrte(stufe = 0) {
  const m = LANGHAUS_MASSE[Math.max(0, Math.min(2, stufe | 0))];
  const v = Math.min(FELD_HALB - 0.7, m.b + 1.15);
  return { baum: { u: -m.a * 0.45, v, r: 0.7 }, bock: { u: m.a * 0.45, v, r: 0.7 }, halle: m };
}

// liegt der Fußabdruck (u, v, r) im eigenen Feld und nicht auf dem Hallenkörper?
export function julImFeld(o, halle) {
  const imFeld = Math.abs(o.u) + o.r <= FELD_HALB && Math.abs(o.v) + o.r <= FELD_HALB;
  const aufHalle = Math.abs(o.u) - o.r < halle.a && Math.abs(o.v) - o.r < halle.b;
  return imFeld && !aufHalle;
}

// Laternen: höchstens drei pro Haus, an der Vorderwand (v = b + 0.3); u-Anteile der Wandbreite, z in Wandhöhen
export function julLaternen(a, b, anzahl = 2) {
  const n = Math.max(0, Math.min(3, anzahl | 0));
  const f = n === 0 ? [] : n === 1 ? [0.8] : n === 2 ? [-0.7, 0.55] : [-0.75, 0.0, 0.75];
  return f.map((q) => ({ u: a * q, v: b + 0.3 }));
}
