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
// opts.clan: Clan des Siedlers ("raben" = Gegner, "haendler" = fremder Händler: keine Mütze). Bewohner mit Eisenhelm tragen in der Julzeit auch die Mütze.
export function julMuetzeFuer(art, opts = {}) {
  if (art === "jarl") return true;
  if (art === "siedler") return !opts.clan;
  return false;
}

// Maße des Langhauses (Halbachsen in u/v je Ausbaustufe 0..2); gebaeudegrafik.js zeichnet damit die Halle
export const LANGHAUS_MASSE = [{ a: 11, b: 4.6 }, { a: 12.5, b: 5.4 }, { a: 15.5, b: 6.4 }];

// Julbaum links und Julbock rechts NEBEN der Halle (Meldung 24.12.: vor der Halle verdeckten sie Wand und Dach und wirkten wie mitten im Haus).
// Angaben in Bildpunkten zum Fußpunkt der Halle (x = u - v, y = (u + v) / 2); links/rechts = Breite der Zeichnung ab x.
export const JUL_BAUM = { links: 4.9, rechts: 4.9 }, JUL_BOCK = { links: 4.7, rechts: 7 };
const UEBER = [1.6, 6.4, 7], LUFT = 1;   // Dachüberstand bzw. Steinsockel je Ausbaustufe, freier Abstand zur Halle
export const julHallenRand = (s) => LANGHAUS_MASSE[s].a + LANGHAUS_MASSE[s].b + UEBER[s];   // äußerster Bildpunkt der Halle links und rechts
export function julDekoOrte(stufe = 0) {
  const s = Math.max(0, Math.min(2, stufe | 0)), m = LANGHAUS_MASSE[s], rand = julHallenRand(s) + LUFT;
  return { baum: { x: -(rand + JUL_BAUM.rechts), y: (m.b - m.a) / 2 + 4 }, bock: { x: rand + JUL_BOCK.links, y: (m.a - m.b) / 2 - 2.5 }, halle: m };
}

// Laternen: höchstens drei pro Haus, an der Vorderwand (v = b + 0.3); u-Anteile der Wandbreite, z in Wandhöhen
export function julLaternen(a, b, anzahl = 2) {
  const n = Math.max(0, Math.min(3, anzahl | 0));
  const f = n === 0 ? [] : n === 1 ? [0.8] : n === 2 ? [-0.7, 0.55] : [-0.75, 0.0, 0.75];
  return f.map((q) => ({ u: a * q, v: b + 0.3 }));
}
