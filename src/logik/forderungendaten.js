// Freies Spiel: jedes Gebiet hat seine eigene, feste Anforderung (Wunsch Sebastian 25.12.2026), das letzte ist das schwerste. Nur Daten.
// kosten = wird bezahlt; braucht = muss man haben (kostet nichts), Arten wie in aufstieg.js: krieger, gebiete, bewohner, gebaeude, ruhm (Clan-Ruhm der Kampagne).
// FOLGE[karte][startplatz] = Gebiete vom leichtesten zum schwersten; das n-te bekommt STUFEN[karte][n]. Jedes grenzt an ein früheres (Test).
const N = (nahrung, mehr = {}) => ({ nahrung, ...mehr });
const haus = (typ, stufe = 1, n = 1) => ({ art: "gebaeude", typ, stufe, n });
const krieger = (n) => ({ art: "krieger", n }), gebiete = (n) => ({ art: "gebiete", n }), bewohner = (n) => ({ art: "bewohner", n }), ruhm = (n) => ({ art: "ruhm", n });
export const STUFEN = {
  zwillingsufer: [
    { kosten: N(40), braucht: [] },
    { kosten: N(40, { holz: 40 }), braucht: [haus("holzfaeller")] },
    { kosten: { holz: 60, stein: 30 }, braucht: [haus("steinmetz"), bewohner(8)] },
    { kosten: N(80), braucht: [krieger(4), gebiete(4)] },
    { kosten: N(100, { stein: 60 }), braucht: [haus("haus", 2, 2), bewohner(18)] },
    { kosten: { stein: 80, bronze: 10 }, braucht: [haus("wachturm"), krieger(8)] },
    { kosten: N(150, { eisen: 15 }), braucht: [haus("langhaus", 3), krieger(12), gebiete(7)] }
  ],
  dreibund: [
    { kosten: N(40), braucht: [] },
    { kosten: N(40, { holz: 50 }), braucht: [haus("holzfaeller")] },
    { kosten: N(100), braucht: [haus("haus", 1, 2), bewohner(12)] },
    { kosten: { holz: 80, stein: 60 }, braucht: [haus("steinmetz", 2), gebiete(3)] },
    { kosten: N(80), braucht: [krieger(4), gebiete(4)] },
    { kosten: { stein: 100 }, braucht: [haus("kriegerhalle", 2), krieger(8)] },
    { kosten: N(100, { bronze: 10 }), braucht: [haus("schmiede"), bewohner(24)] },
    { kosten: N(180, { eisen: 15 }), braucht: [haus("langhaus", 3), krieger(12), gebiete(8), ruhm(200)] }
  ],
  vierwinde: [
    { kosten: N(40), braucht: [] },
    { kosten: N(40, { holz: 40 }), braucht: [haus("holzfaeller")] },
    { kosten: { holz: 60, stein: 30 }, braucht: [haus("steinmetz"), gebiete(3)] },
    { kosten: N(100), braucht: [haus("lager"), bewohner(12)] },
    { kosten: N(80), braucht: [krieger(4), gebiete(4)] },
    { kosten: { holz: 80, stein: 80 }, braucht: [haus("haus", 2, 3), bewohner(18)] },
    { kosten: N(120), braucht: [haus("wachturm"), krieger(8)] },
    { kosten: { stein: 80, bronze: 10 }, braucht: [haus("schmelze"), gebiete(6)] },
    { kosten: N(120, { bronze: 12 }), braucht: [haus("schmiede"), krieger(12)] },
    { kosten: { silber: 100 }, braucht: [haus("handelsposten"), bewohner(28)] },
    { kosten: N(150, { eisen: 15 }), braucht: [haus("kriegerhalle", 3), krieger(16)] },
    { kosten: N(200, { stahl: 10 }), braucht: [haus("langhaus", 3), krieger(20), gebiete(12), ruhm(400)] }
  ]
};
export const FOLGE = {
  zwillingsufer: [
    ["westwiese", "furtwest", "westbruch", "furtost", "ostwiese", "ostbruch", "ostufer"],
    ["ostwiese", "furtost", "ostbruch", "furtwest", "westwiese", "westbruch", "westufer"]
  ],
  dreibund: [
    ["seeweide", "moorsenke", "schneekamm", "uferweide", "suedhain", "erzhang", "steinfeld", "osthain"],
    ["uferweide", "steinfeld", "schneekamm", "erzhang", "suedhain", "seeweide", "moorsenke", "nordhain"],
    ["uferweide", "moorsenke", "erzhang", "seeweide", "nordhain", "schneekamm", "steinfeld", "osthain"]
  ],
  vierwinde: [
    ["nordweide", "westhain", "wolfsfels", "eiszinne", "westwind", "ostwind", "ostmoor", "adlerfels", "suedwind", "suedweide", "glutkamm", "gipfel"],
    ["ostmoor", "nordweide", "adlerfels", "eiszinne", "suedwind", "nordwind", "suedweide", "wolfsfels", "westwind", "westhain", "glutkamm", "gipfel"],
    ["suedweide", "ostmoor", "adlerfels", "glutkamm", "ostwind", "westwind", "westhain", "wolfsfels", "nordwind", "nordweide", "eiszinne", "gipfel"],
    ["westhain", "suedweide", "wolfsfels", "glutkamm", "nordwind", "suedwind", "ostmoor", "adlerfels", "ostwind", "nordweide", "eiszinne", "gipfel"]
  ]
};
// Für die Runden nach dem Meistern: welches Gebiet grenzt an welches, wo ist ein Hafen (Test vergleicht mit den echten Karten)
export const NACHBARN = {
  zwillingsufer: { westufer: ["westwiese", "westbruch", "furtwest"], ostufer: ["ostwiese", "ostbruch", "furtost"], westwiese: ["westufer", "furtwest"], ostwiese: ["ostufer", "furtost"], westbruch: ["westufer", "furtwest"], ostbruch: ["ostufer", "furtost"], furtwest: ["westufer", "westwiese", "westbruch", "furtost"], furtost: ["ostufer", "ostwiese", "ostbruch", "furtwest"] },
  dreibund: { nordhain: ["schneekamm", "seeweide", "moorsenke"], osthain: ["schneekamm", "erzhang", "steinfeld", "uferweide"], suedhain: ["seeweide", "erzhang", "moorsenke", "uferweide"], schneekamm: ["nordhain", "osthain", "steinfeld", "uferweide"], seeweide: ["nordhain", "suedhain", "moorsenke"], erzhang: ["osthain", "suedhain", "uferweide"], moorsenke: ["nordhain", "suedhain", "seeweide"], steinfeld: ["osthain", "schneekamm"], uferweide: ["osthain", "suedhain", "schneekamm", "erzhang"] },
  vierwinde: { nordwind: ["gipfel", "eiszinne", "wolfsfels", "nordweide", "westhain"], ostwind: ["eiszinne", "adlerfels", "nordweide", "ostmoor"], suedwind: ["gipfel", "glutkamm", "adlerfels", "suedweide", "ostmoor"], westwind: ["gipfel", "glutkamm", "wolfsfels", "suedweide", "westhain"], gipfel: ["nordwind", "suedwind", "westwind", "eiszinne", "glutkamm", "adlerfels", "wolfsfels"], eiszinne: ["nordwind", "ostwind", "gipfel", "nordweide"], glutkamm: ["suedwind", "westwind", "gipfel", "suedweide"], adlerfels: ["ostwind", "suedwind", "gipfel", "ostmoor"], wolfsfels: ["nordwind", "westwind", "gipfel", "westhain"], nordweide: ["nordwind", "ostwind", "eiszinne"], suedweide: ["suedwind", "westwind", "glutkamm"], ostmoor: ["ostwind", "suedwind", "adlerfels"], westhain: ["nordwind", "westwind", "wolfsfels"] }
};
export const HAEFEN = { zwillingsufer: ["westwiese", "ostwiese"], dreibund: ["seeweide", "moorsenke", "uferweide"], vierwinde: ["nordweide", "suedweide", "ostmoor", "westhain"] };
export const RUHM = { zwillingsufer: 0, dreibund: 200, vierwinde: 400 };
