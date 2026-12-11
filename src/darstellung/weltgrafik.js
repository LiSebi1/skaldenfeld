// Weltgrafik - Sprites, Bodenpaletten und Handbau-Gebietsdaten der Spielwelt.
// 1:1 aus dem Design-Handoff "Spielwelt" portiert (Sprite-Geometrie und Farben exakt
// uebernommen, sonst bricht der Espenhain-Stil). Reine Zeichen- und Datenschicht.

export const HW = 32, HH = 16, CH = 8;
export const PADX = 44, PADO = 118, PADU = 34;
export const CW = CH * 64, CHH = CH * 32;
export const TAU = 6.2832;

// Bodenarten
export const G = 0, WB = 1, FE = 2, WA = 3, WG = 4, HO = 5, ST = 6, MO = 7, SN = 8, AC = 9, VOID = 255;

export function h2(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695040) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------- Handgebaute Gebiete ----------
// mal: rect | blob | weg (Polylinie mit Breite) | streu
export const GEBIETE = [
  {
    id: "espenhain", name: "Espenhain", art: "Dorf · Schmiede", farbe: "#e6bc52",
    ox: 0, oy: 0, w: 50, h: 34, grund: G, start: { x: 22, y: 16 },
    mal: [
      { f: "blob", t: WB, x: 42, y: 6, rx: 8, ry: 6 },
      { f: "blob", t: WB, x: 5, y: 5, rx: 6, ry: 5 },
      { f: "blob", t: WB, x: 8, y: 30, rx: 7, ry: 4 },
      { f: "blob", t: FE, x: 47, y: 1, rx: 5, ry: 4 },
      { f: "blob", t: FE, x: 45, y: 6, rx: 5, ry: 4 },
      { f: "blob", t: WA, x: 9, y: 24, rx: 6, ry: 4 },
      { f: "weg", t: WA, b: 2, p: [[13, 25], [22, 28], [33, 31], [44, 32]] },
      { f: "rect", t: AC, x: 30, y: 20, w: 9, h: 6 },
      { f: "weg", t: WG, b: 3, p: [[0, 17], [12, 16], [22, 16], [34, 15], [49, 14]] },
      { f: "weg", t: WG, b: 3, p: [[22, 16], [22, 8], [23, 0]] },
      { f: "weg", t: WG, b: 2, p: [[16, 16], [12, 21], [11, 23]] },
      { f: "weg", t: ST, b: 4, p: [[18, 14], [26, 14]] },
      { f: "streu", t: WB, x: 36, y: 24, w: 12, h: 9, d: 0.3, s: 4 },
      { f: "streu", t: FE, x: 12, y: 0, w: 38, h: 2, d: 0.72, s: 21 },
      { f: "streu", t: FE, x: 12, y: 2, w: 38, h: 3, d: 0.34, s: 22 },
      { f: "streu", t: FE, x: 14, y: 5, w: 34, h: 2, d: 0.14, s: 24 },
      { f: "streu", t: MO, x: 0, y: 4, w: 3, h: 26, d: 0.7, s: 23 },
      { f: "streu", t: MO, x: 3, y: 5, w: 4, h: 24, d: 0.32, s: 25 },
      { f: "streu", t: MO, x: 7, y: 7, w: 3, h: 20, d: 0.12, s: 27 },
      { f: "weg", t: WG, b: 3, p: [[0, 17], [12, 16], [22, 16]] },
      { f: "weg", t: WG, b: 3, p: [[22, 16], [22, 8], [23, 0]] },
      { f: "weg", t: WG, b: 2, p: [[19, 22], [19, 26]] }
    ],
    objekte: [
      { t: "schmiede", x: 19, y: 11, menu: "schmiede", label: "Schmiede von Espenhain" },
      { t: "npc", x: 20, y: 12, name: "Schmied Gorm", rede: "Erz auf den Amboss, dann reden wir über Stahl." },
      { t: "huette", x: 25, y: 11, dach: "stroh" },
      { t: "huette", x: 28, y: 12, dach: "schindel", kamin: 1 },
      { t: "huette", x: 17, y: 18, dach: "gras" },
      { t: "huette", x: 26, y: 19, dach: "stroh", kamin: 1 },
      { t: "huette", x: 16, y: 13, dach: "schindel" },
      { t: "huette", x: 20, y: 19, dach: "gras", kamin: 1 },
      { t: "huette", x: 27, y: 16, dach: "stroh" },
      { t: "huette", x: 16, y: 16, dach: "gras" },
      { t: "taverne", x: 29, y: 19, label: "Taverne Zum Espenkrug" },
      { t: "speicher", x: 15, y: 20 },
      { t: "backofen", x: 18, y: 13 },
      { t: "holzstapel", x: 20, y: 10 }, { t: "holzstapel", x: 17, y: 15 },
      { t: "heuhaufen", x: 34, y: 17 },
      { t: "karren", x: 15, y: 17 },
      { t: "kisten", x: 25, y: 13 }, { t: "kisten", x: 19, y: 20 },
      { t: "feuerstelle", x: 22, y: 12 },
      { t: "beet", x: 14, y: 21 }, { t: "beet", x: 27, y: 13 },
      { t: "laterne", x: 20, y: 15 }, { t: "laterne", x: 25, y: 15 }, { t: "laterne", x: 22, y: 9 },
      { t: "bank", x: 21, y: 13 },
      { t: "markt", x: 24, y: 17 },
      { t: "haendler", x: 32, y: 16, menu: "haendler", label: "Fahrender Händler" },
      { t: "tier", x: 19, y: 21, art: "huhn" }, { t: "tier", x: 16, y: 11, art: "huhn" },
      { t: "bruecke", x: 19, y: 27, dir: "y" }, { t: "bruecke", x: 19, y: 28, dir: "y" },
      { t: "bruecke", x: 19, y: 29, dir: "y" },
      { t: "weide", x0: 15, y0: 30, x1: 24, y1: 33, tore: [[19, 30]] },
      { t: "stall", x: 21, y: 32, label: "Kuhstall" },
      { t: "trog", x: 17, y: 32 },
      { t: "tier", x: 18, y: 31, art: "kuh" }, { t: "tier", x: 20, y: 31, art: "kuh" },
      { t: "tier", x: 19, y: 32, art: "kuh" },
      { t: "weide", x0: 24, y0: 22, x1: 29, y1: 26, tore: [[26, 22]] },
      { t: "huehnerstall", x: 28, y: 25, label: "Hühnerstall" },
      { t: "tier", x: 26, y: 24, art: "huhn" }, { t: "tier", x: 27, y: 23, art: "huhn" },
      { t: "tier", x: 25, y: 25, art: "huhn" }, { t: "tier", x: 28, y: 23, art: "huhn" },
      { t: "brunnen", x: 22, y: 14 },
      { t: "npc", x: 24, y: 13, name: "Wächter Bran", rede: "Die Palisade hält, solange jemand am Tor steht." },
      { t: "npc", x: 23, y: 18, name: "Krämerin Mette", rede: "Erz kaufe ich jederzeit — Zinn zahlt gut." },
      { t: "muehle", x: 36, y: 18 },
      { t: "ader", x: 44, y: 4, erz: "kupfer" }, { t: "ader", x: 46, y: 7, erz: "kupfer" },
      { t: "ader", x: 43, y: 2, erz: "zinn" }, { t: "ader", x: 47, y: 9, erz: "eisen" },
      { t: "koehlerei", x: 38, y: 11, label: "Köhlerei" },
      { t: "baum", x: 38, y: 8 }, { t: "baum", x: 40, y: 11 }, { t: "baum", x: 36, y: 5 },
      { t: "baum", x: 7, y: 7 }, { t: "baum", x: 5, y: 10 }, { t: "baum", x: 9, y: 30 },
      { t: "gegner", x: 45, y: 12, art: "frostkriecher" },
      { t: "gegner", x: 6, y: 28, art: "frostkriecher" },
      { t: "steg", x: 12, y: 23 },
      { t: "zaun", x: 30, y: 19, len: 9, dir: "x" }, { t: "zaun", x: 30, y: 26, len: 9, dir: "x" },
      { t: "schmelze", x: 16, y: 10, menu: "schmelze", label: "Schmelzofen" },
      { t: "werkstatt", x: 14, y: 13, menu: "werkstatt", label: "Handwerkshaus" },
      { t: "npc", x: 21, y: 17, name: "Halvar", rede: "Bring mir Kupfer aus der Grauklamm-Mine, Schmied wartet." },
      { t: "npc", x: 27, y: 15, name: "Ilva", rede: "Die Wehr in Mooswehr ist verstopft — das Moor steigt." },
      { t: "npc", x: 33, y: 21, name: "Bauer Rurik", rede: "Halt dich vom Moor fern, wenn du nicht schwimmen willst." }
    ]
  },
  {
    id: "grauklamm", name: "Grauklamm", art: "Bergklamm · Mine", farbe: "#9aa3ab",
    ox: 12, oy: -38, w: 38, h: 38, grund: FE, start: { x: 11, y: 36 },
    mal: [
      { f: "rect", t: SN, x: 0, y: 0, w: 38, h: 7 },
      { f: "streu", t: SN, x: 0, y: 7, w: 38, h: 5, d: 0.4, s: 9 },
      { f: "weg", t: G, b: 7, p: [[11, 38], [11, 26], [14, 18], [13, 9], [16, 3]] },
      { f: "weg", t: WG, b: 2, p: [[11, 38], [11, 27], [13, 19], [14, 12], [16, 5]] },
      { f: "weg", t: WG, b: 2, p: [[13, 19], [22, 17], [26, 14]] },
      { f: "blob", t: G, x: 24, y: 26, rx: 6, ry: 5 },
      { f: "blob", t: WB, x: 27, y: 30, rx: 5, ry: 4 },
      { f: "weg", t: WA, b: 2, p: [[6, 2], [8, 12], [7, 24], [9, 37]] },
      { f: "streu", t: G, x: 0, y: 36, w: 38, h: 2, d: 0.74, s: 29 },
      { f: "streu", t: G, x: 0, y: 33, w: 38, h: 3, d: 0.36, s: 30 },
      { f: "streu", t: G, x: 2, y: 31, w: 34, h: 2, d: 0.15, s: 32 },
      { f: "streu", t: WB, x: 20, y: 34, w: 14, h: 4, d: 0.22, s: 33 },
      { f: "weg", t: WG, b: 2, p: [[11, 38], [11, 27], [13, 19]] }
    ],
    objekte: [
      { t: "hoehle", x: 27, y: 13, tuer: "mine", label: "Grauklamm-Mine" },
      { t: "ader", x: 20, y: 20, erz: "kupfer" }, { t: "ader", x: 23, y: 22, erz: "kupfer" },
      { t: "ader", x: 29, y: 17, erz: "kupfer" }, { t: "ader", x: 8, y: 14, erz: "kupfer" },
      { t: "ader", x: 17, y: 9, erz: "eisen" }, { t: "ader", x: 30, y: 20, erz: "eisen" },
      { t: "ader", x: 10, y: 6, erz: "silber" },
      { t: "fels", x: 18, y: 25 }, { t: "fels", x: 15, y: 30 }, { t: "fels", x: 32, y: 8 },
      { t: "fels", x: 6, y: 18 }, { t: "fels", x: 34, y: 28 }, { t: "fels", x: 21, y: 6 },
      { t: "tanne", x: 26, y: 31 }, { t: "tanne", x: 29, y: 33 }, { t: "tanne", x: 24, y: 34 },
      { t: "koehlerei", x: 19, y: 31, label: "Köhlerei" },
      { t: "lager", x: 13, y: 16 },
      { t: "ader", x: 26, y: 8, erz: "zinn" }, { t: "ader", x: 14, y: 6, erz: "silber" },
      { t: "gegner", x: 11, y: 30, art: "frostkriecher" },
      { t: "gegner", x: 24, y: 26, art: "frostkriecher" },
      { t: "gegner", x: 26, y: 29, art: "frostkriecher" },
      { t: "gegner", x: 12, y: 22, art: "frostkriecher" },
      { t: "npc", x: 14, y: 17, name: "Steiger Bo", rede: "Die Ader tiefer im Berg gibt Silber — wenn du Licht hast." }
    ]
  },
  {
    id: "mooswehr", name: "Mooswehr", art: "Moor · Wehrmühle", farbe: "#7f9150",
    ox: -42, oy: 6, w: 42, h: 28, grund: MO, start: { x: 40, y: 11 },
    mal: [
      { f: "blob", t: WA, x: 12, y: 18, rx: 11, ry: 7 },
      { f: "blob", t: WA, x: 30, y: 22, rx: 8, ry: 5 },
      { f: "blob", t: WA, x: 6, y: 6, rx: 6, ry: 4 },
      { f: "weg", t: WA, b: 3, p: [[0, 14], [12, 15], [24, 13], [42, 12]] },
      { f: "weg", t: HO, b: 2, p: [[41, 11], [30, 11], [22, 12], [14, 11], [6, 12]] },
      { f: "weg", t: HO, b: 2, p: [[22, 12], [21, 20], [19, 24]] },
      { f: "blob", t: G, x: 19, y: 25, rx: 7, ry: 4 },
      { f: "blob", t: WB, x: 34, y: 4, rx: 6, ry: 4 },
      { f: "streu", t: G, x: 24, y: 6, w: 12, h: 6, d: 0.35, s: 17 },
      { f: "streu", t: G, x: 40, y: 0, w: 2, h: 28, d: 0.74, s: 35 },
      { f: "streu", t: G, x: 37, y: 0, w: 3, h: 28, d: 0.36, s: 36 },
      { f: "streu", t: G, x: 34, y: 2, w: 3, h: 24, d: 0.14, s: 37 },
      { f: "weg", t: HO, b: 2, p: [[41, 11], [30, 11], [22, 12]] }
    ],
    objekte: [
      { t: "wehr", x: 12, y: 12, label: "Die Wehr" },
      { t: "muehle", x: 8, y: 10 },
      { t: "huette", x: 20, y: 26 }, { t: "huette", x: 17, y: 24 },
      { t: "baum", x: 33, y: 5 }, { t: "baum", x: 36, y: 3 }, { t: "baum", x: 30, y: 6 },
      { t: "fels", x: 5, y: 21 }, { t: "fels", x: 38, y: 24 },
      { t: "ader", x: 4, y: 24, erz: "kupfer" }, { t: "ader", x: 37, y: 25, erz: "eisen" },
      { t: "fischplatz", x: 5, y: 14, label: "Fischgrund" }, { t: "fischplatz", x: 6, y: 18, label: "Fischgrund" },
      { t: "fischplatz", x: 25, y: 13, label: "Fischgrund" }, { t: "fischplatz", x: 15, y: 13, label: "Fischgrund" },
      { t: "fischplatz", x: 32, y: 13, label: "Fischgrund" }, { t: "fischplatz", x: 8, y: 9, label: "Fischgrund" },
      { t: "gegner", x: 26, y: 16, art: "moorunke" }, { t: "gegner", x: 31, y: 19, art: "moorunke" },
      { t: "gegner", x: 17, y: 17, art: "moorunke" }, { t: "gegner", x: 12, y: 20, art: "moorunke" },
      { t: "gegner", x: 24, y: 22, art: "moorunke" }, { t: "gegner", x: 9, y: 15, art: "moorunke" },
      { t: "gegner", x: 15, y: 6, art: "irrlicht" }, { t: "gegner", x: 29, y: 26, art: "irrlicht" },
      { t: "gegner", x: 20, y: 9, art: "irrlicht" },
      { t: "npc", x: 21, y: 24, name: "Moorgängerin Sina", rede: "Auf den Bohlen bleiben. Das Moor nimmt, was es kriegt." }
    ]
  },
  {
    id: "mine", innen: true, name: "Grauklamm-Mine", art: "Innenraum · Stollen", farbe: "#9aa3ab",
    ox: 400, oy: 40, w: 22, h: 18, grund: FE, start: { x: 11, y: 15 },
    ausgang: { gebiet: "grauklamm", x: 27, y: 15 },
    mal: [
      { f: "weg", t: ST, b: 3, p: [[11, 16], [11, 10], [8, 6], [5, 3]] },
      { f: "weg", t: ST, b: 3, p: [[11, 10], [16, 8], [19, 4]] },
      { f: "blob", t: ST, x: 11, y: 12, rx: 3, ry: 2 }
    ],
    objekte: [
      { t: "ader", x: 5, y: 2, erz: "silber" }, { t: "ader", x: 19, y: 3, erz: "eisen" },
      { t: "ader", x: 8, y: 5, erz: "kupfer" }, { t: "ader", x: 16, y: 7, erz: "kupfer" },
      { t: "ader", x: 13, y: 4, erz: "kupfer" },
      { t: "lager", x: 12, y: 12 },
      { t: "tuerInnen", x: 11, y: 16, label: "Hinaus" }
    ]
  },
  {
    id: "gluttal", name: "Gluttal", art: "Vulkantal · Glutfeste", farbe: "#f0872c",
    ox: 50, oy: -52, w: 58, h: 86, grund: FE, start: { x: 28, y: 58 },
    // Große Welt-Erweiterung östlich der Karte (etwa so groß wie Espenhain+Grauklamm+Mooswehr
    // zusammen). Die Westkante grenzt oben an Grauklamm, unten an Espenhain -> von mehreren
    // Toren aus betretbar. Gesperrt bis alle Anforderungen erfüllt sind (spiel.js: Sperrtor-Dialog).
    gesperrt: true,
    anforderung: {
      storySchritt: "grauklamm",          // Story-Kapitel „Ruf der Grauklamm" abgeschlossen
      skills: { kampf: 12, bergbau: 8 },  // Mindeststufen
      besiegt: { frostkriecher: 8 },      // erlegte Gegner
      auftraege: 3,                       // abgeschlossene Hallen-Aufträge
      zoll: { silber: 300, eisenbarren: 3, kohle: 15 },   // Zoll (wird beim Öffnen abgegeben)
    },
    mal: [
      { f: "rect", t: ST, x: 0, y: 0, w: 58, h: 8 },
      { f: "streu", t: ST, x: 0, y: 8, w: 58, h: 78, d: 0.28, s: 61 },
      { f: "blob", t: ST, x: 14, y: 24, rx: 9, ry: 6 },
      { f: "blob", t: ST, x: 42, y: 60, rx: 10, ry: 7 },
      { f: "blob", t: ST, x: 30, y: 74, rx: 8, ry: 5 },
      // Verlaufender Übergang an der Westkante (zu Espenhain): Gras & Moor, das nach innen ins
      // Gestein/Lava ausfranst. Der Fels-Anteil oben (Grauklamm-Seite, y<38) bleibt Fels.
      { f: "rect", t: G, x: 0, y: 40, w: 3, h: 46 },
      { f: "streu", t: G, x: 3, y: 38, w: 9, h: 48, d: 0.55, s: 63 },
      { f: "streu", t: MO, x: 1, y: 46, w: 10, h: 34, d: 0.42, s: 64 },
      { f: "blob", t: MO, x: 4, y: 62, rx: 5, ry: 9 },
      { f: "blob", t: MO, x: 15, y: 72, rx: 6, ry: 4 },
      { f: "streu", t: G, x: 10, y: 40, w: 6, h: 44, d: 0.26, s: 65 },
      // Sicherer Hafen: grünes Plateau unter dem Dorf — hier wächst keine Lava (Lava nur auf Fels/ST).
      { f: "blob", t: G, x: 33, y: 50, rx: 17, ry: 11 },
      { f: "streu", t: G, x: 18, y: 44, w: 30, h: 14, d: 0.3, s: 66 },
      // Wege ZULETZT malen, damit sie über Gras/Fels sichtbar bleiben.
      // Straße schließt an Espenhains Hauptweg an: Welt(49,14) -> Gluttal-lokal (0,66) und weiter ins Dorf.
      { f: "weg", t: WG, b: 3, p: [[0, 66], [12, 62], [24, 56], [32, 50]] },
      // Bergpfad von der Grauklamm-Seite (dort gibt es keine Straße) hinab ins Dorf.
      { f: "weg", t: WG, b: 2, p: [[0, 22], [12, 30], [26, 46], [30, 58]] },
      { f: "weg", t: WG, b: 2, p: [[30, 58], [40, 70], [46, 84]] }
    ],
    objekte: [
      { t: "sperrtor", x: 0, y: 22, gebiet: "gluttal", label: "Tor · Grauklamm-Seite" },
      { t: "sperrtor", x: 0, y: 66, gebiet: "gluttal", label: "Tor · Espenhain-Seite" },
      { t: "schmiede", x: 30, y: 48, menu: "schmiede", label: "Glutschmiede" },
      { t: "schmelze", x: 28, y: 50, menu: "schmelze", label: "Glutofen" },
      { t: "werkstatt", x: 26, y: 52, menu: "werkstatt", label: "Werkstatt" },
      { t: "haendler", x: 38, y: 50, menu: "haendler", label: "Glutfeste-Händler" },
      { t: "taverne", x: 41, y: 53, label: "Aschenkrug" },
      { t: "huette", x: 33, y: 46, dach: "schindel", kamin: 1 }, { t: "huette", x: 36, y: 48, dach: "stroh" },
      { t: "huette", x: 31, y: 54, dach: "schindel" }, { t: "huette", x: 43, y: 48, dach: "stroh", kamin: 1 },
      { t: "huette", x: 24, y: 49, dach: "gras" },
      { t: "brunnen", x: 34, y: 51 }, { t: "markt", x: 36, y: 52 },
      { t: "feuerstelle", x: 32, y: 50 },
      { t: "laterne", x: 29, y: 47 }, { t: "laterne", x: 39, y: 47 }, { t: "laterne", x: 34, y: 55 },
      { t: "runenstein", x: 34, y: 44, label: "Muspel-Stein" }, { t: "runenstein", x: 12, y: 8, label: "Aschmal" },
      { t: "npc", x: 31, y: 49, name: "Schmiedin Eldr", rede: "Im Gluteisen steckt mehr Feuer als in jedem Frost." },
      { t: "npc", x: 37, y: 51, name: "Aschwart Kol", rede: "Wer die Glutgeister übersteht, dem zahlt der Berg gut." },
      { t: "ader", x: 8, y: 14, erz: "glut" }, { t: "ader", x: 20, y: 30, erz: "glut" }, { t: "ader", x: 46, y: 66, erz: "glut" },
      { t: "ader", x: 50, y: 40, erz: "glut" }, { t: "ader", x: 12, y: 70, erz: "glut" }, { t: "ader", x: 44, y: 20, erz: "glut" },
      { t: "ader", x: 16, y: 10, erz: "glut" }, { t: "ader", x: 6, y: 54, erz: "glut" },
      { t: "ader", x: 10, y: 40, erz: "eisen" }, { t: "ader", x: 50, y: 56, erz: "eisen" }, { t: "ader", x: 22, y: 76, erz: "eisen" },
      { t: "ader", x: 52, y: 28, erz: "silber" }, { t: "ader", x: 9, y: 78, erz: "silber" }, { t: "ader", x: 40, y: 16, erz: "silber" },
      { t: "gegner", x: 10, y: 20, art: "glutgeist" }, { t: "gegner", x: 24, y: 36, art: "glutgeist" }, { t: "gegner", x: 44, y: 64, art: "glutgeist" },
      { t: "gegner", x: 50, y: 44, art: "glutgeist" }, { t: "gegner", x: 14, y: 66, art: "glutgeist" }, { t: "gegner", x: 40, y: 26, art: "glutgeist" },
      { t: "gegner", x: 30, y: 70, art: "glutgeist" }, { t: "gegner", x: 20, y: 52, art: "glutgeist" }, { t: "gegner", x: 46, y: 38, art: "glutgeist" }, { t: "gegner", x: 12, y: 50, art: "glutgeist" },
      { t: "gegner", x: 16, y: 16, art: "aschling" }, { t: "gegner", x: 34, y: 34, art: "aschling" }, { t: "gegner", x: 48, y: 70, art: "aschling" },
      { t: "gegner", x: 6, y: 44, art: "aschling" }, { t: "gegner", x: 26, y: 66, art: "aschling" }, { t: "gegner", x: 42, y: 42, art: "aschling" },
      { t: "gegner", x: 18, y: 74, art: "aschling" }, { t: "gegner", x: 52, y: 60, art: "aschling" }, { t: "gegner", x: 8, y: 30, art: "aschling" }, { t: "gegner", x: 38, y: 78, art: "aschling" },
      { t: "tanne", x: 4, y: 12 }, { t: "tanne", x: 54, y: 20 }, { t: "tanne", x: 6, y: 68 }, { t: "tanne", x: 52, y: 80 }, { t: "tanne", x: 20, y: 10 },
      { t: "tanne", x: 46, y: 10 }, { t: "tanne", x: 4, y: 84 }, { t: "tanne", x: 56, y: 48 }, { t: "tanne", x: 24, y: 28 }, { t: "tanne", x: 50, y: 8 }
    ]
  }
];

// --- Spielwelt nach Norden vergrößert: Espenhain bekommt oben N Reihen Wald,
//     Grauklamm rückt um N nach Norden, damit sich nichts überlappt. Alle Koordinaten
//     werden hier zentral verschoben (statt jede Zeile von Hand). ---
(() => {
  const N = 14;
  const esp = GEBIETE.find(g => g.id === "espenhain");
  const gk = GEBIETE.find(g => g.id === "grauklamm");
  if (!esp || !gk) return;
  const schieb = (o) => {
    if (o.y != null) o.y += N;
    if (o.y0 != null) { o.y0 += N; o.y1 += N; }
    if (o.p) for (const p of o.p) p[1] += N;
    if (o.tore) for (const t of o.tore) t[1] += N;
  };
  esp.oy -= N; esp.h += N; esp.start.y += N;
  for (const op of esp.mal) schieb(op);
  for (const o of esp.objekte) schieb(o);
  // Neue Nord-Reihen (Welt y −N…−1): lockerer Wald + Fels-Verzahnung nach Grauklamm,
  // plus die Straße, die die alte Nordstraße (lokal y14) bis zur Nordkante weiterführt.
  esp.mal.unshift(
    { f: "streu", t: WB, x: 0, y: 0, w: 50, h: N, d: 0.42, s: 90 },
    { f: "streu", t: FE, x: 0, y: 0, w: 50, h: 2, d: 0.52, s: 91 },
    { f: "streu", t: FE, x: 0, y: 2, w: 50, h: 3, d: 0.24, s: 92 },
    { f: "streu", t: WB, x: 6, y: 4, w: 40, h: 6, d: 0.28, s: 93 },
    { f: "weg", t: WG, b: 3, p: [[23, 14], [22, 7], [24, 0]] }
  );
  // Neuen Wald beleben: Erzadern, schlagbare Bäume, Gegner und ein Wahrzeichen.
  esp.objekte.push(
    { t: "ader", x: 9, y: 5, erz: "kupfer" }, { t: "ader", x: 40, y: 4, erz: "eisen" },
    { t: "ader", x: 15, y: 9, erz: "zinn" }, { t: "ader", x: 44, y: 10, erz: "kupfer" },
    { t: "tanne", x: 12, y: 11 }, { t: "tanne", x: 33, y: 7 }, { t: "tanne", x: 6, y: 8 },
    { t: "baum", x: 45, y: 6 }, { t: "baum", x: 28, y: 3 },
    // Findlinge/Felsen in der Wildnis — Stein-Vorkommen fürs Bauen (Schmelze/Schmiede/Köhlerei).
    { t: "fels", x: 8, y: 3 }, { t: "fels", x: 31, y: 4 }, { t: "fels", x: 43, y: 8 }, { t: "fels", x: 14, y: 12 },
    { t: "gegner", x: 18, y: 5, art: "frostkriecher" }, { t: "gegner", x: 36, y: 9, art: "frostkriecher" },
    { t: "gegner", x: 10, y: 12, art: "frostkriecher" },
    { t: "runenstein", x: 27, y: 8, label: "Runenstein" }
  );
  gk.oy -= N;   // Grauklamm nach Norden schieben
})();

// --- Welt = Wildnis. Kein vorgebautes Dorf, keine Bewohner. Der Held errichtet alles selbst
//     (Kolonie-Bau: Schmiede/Schmelze/Werkstatt/… als baubare Gebäude), Siedler kommen erst durch
//     ein gebautes Haus. Wir behalten NUR natürliche Objekte: Rohstoffe, Bäume, Fels, Fischgründe,
//     Wildtiere, Monster, Höhle/Minen-Ein-/Ausgang, alte Runensteine, Übergänge und die
//     gesperrten Tore (Gebiets-Freischaltung). Alles Zivilisatorische wird zentral entfernt. ---
(() => {
  const WILD = new Set([
    "ader", "baum", "tanne", "fels", "fischplatz", "gegner", "tier",
    "hoehle", "tuerInnen", "runenstein", "bruecke", "steg", "sperrtor",
  ]);
  for (const g of GEBIETE) g.objekte = g.objekte.filter((o) => WILD.has(o.t));
})();

// Erze wie in Espenhain: c1 = Kristall, c2 = Einschluss
export const ERZE = {
  kupfer: { name: "Kupferader", farbe: "#c8702f", c1: "#3f9e78", c2: "#c8702f", ertrag: "Kupfererz" },
  zinn: { name: "Zinnader", farbe: "#b9c6cc", c1: "#b9c6cc", c2: "#8d9aa1", ertrag: "Zinnerz" },
  eisen: { name: "Eisenader", farbe: "#a5583c", c1: "#a5583c", c2: "#6f3c2a", ertrag: "Eisenerz" },
  silber: { name: "Silberader", farbe: "#dfe9ec", c1: "#dfe9ec", c2: "#a9b4bb", ertrag: "Silbererz" },
  glut: { name: "Glutader", farbe: "#f0872c", c1: "#f0872c", c2: "#7a2d10", ertrag: "Gluterz" }
};
export const GEGNER = {
  frostkriecher: { name: "Frostkriecher", stufe: 12, farbe: "#7fb4d4", leben: 26, tempo: 0.9, revier: 5, beute: "Frostsplitter", gibt: "splitter", feind: true },
  moorunke: { name: "Moorunke", stufe: 18, farbe: "#6f9a52", leben: 40, tempo: 1.05, revier: 4, beute: "Unkenhaut", gibt: "haut", feind: true },
  irrlicht: { name: "Irrlicht", stufe: 24, farbe: "#cfe37a", leben: 32, tempo: 1.3, revier: 7, beute: "Sumpffunke", gibt: "funke", feind: true },
  kuh: { name: "Kuh", stufe: 3, farbe: "#e8e2d0", leben: 16, tempo: 0.7, revier: 3, beute: "Rindfleisch", gibt: "fleisch" },
  huhn: { name: "Huhn", stufe: 1, farbe: "#d5cdb8", leben: 6, tempo: 1.4, revier: 2, beute: "Federn", gibt: "federn" },
  glutgeist: { name: "Glutgeist", stufe: 34, farbe: "#f0872c", leben: 60, tempo: 1.1, revier: 6, beute: "Glutkern", gibt: "glutkern", feind: true },
  aschling: { name: "Aschling", stufe: 22, farbe: "#e0602a", leben: 34, tempo: 1.4, revier: 5, beute: "Glutkern", gibt: "glutkern", feind: true }
};
export const FISCHE = {
  schleie: { name: "Moorschleie", feld: "schleie", ep: 14 },
  hecht: { name: "Sumpfhecht", feld: "hecht", ep: 22 },
  aal: { name: "Schwarzaal", feld: "aal", ep: 34 }
};
export const QUESTS = [
  { id: "kupfer", titel: "Kupfer für Halvar", text: "Drei Kupfererz aus der Grauklamm-Mine holen.", gebiet: "grauklamm", x: 20, y: 20 },
  { id: "wehr", titel: "Die verstopfte Wehr", text: "Nach Mooswehr zur Wehr und das Gitter freiräumen.", gebiet: "mooswehr", x: 12, y: 12 }
];
export const BLOCKER = { sperrtor: 1, runenstein: 1, haendler: 1, werkstatt: 1, koehlerei: 1, latte: 1, stall: 1, huehnerstall: 1, trog: 1, fels: 1, ader: 1, huette: 1, schmiede: 1, schmelze: 1, muehle: 1, brunnen: 1, hoehle: 1, baum: 1, tanne: 1, esse: 1, amboss: 1, truhe: 1, fass: 1, wehr: 1, lager: 1, markt: 1, taverne: 1, speicher: 1, backofen: 1, holzstapel: 1, heuhaufen: 1, karren: 1, kisten: 1, feuerstelle: 1, laterne: 1, bank: 1 };
export const HOCH = { sperrtor: 1, runenstein: 1, haendler: 1, werkstatt: 1, koehlerei: 1, stall: 1, huehnerstall: 1, baum: 1, tanne: 1, huette: 1, schmiede: 1, schmelze: 1, muehle: 1, hoehle: 1, wehr: 1, markt: 1, npc: 1, taverne: 1, speicher: 1, laterne: 1, heuhaufen: 1 };
export const NUTZBAR = { sperrtor: 1, runenstein: 1, haendler: 1, werkstatt: 1, koehlerei: 1, ei: 1, fischplatz: 1, gegner: 1, ader: 1, baum: 1, tanne: 1, fels: 1, truhe: 1, npc: 1, schmiede: 1, schmelze: 1, hoehle: 1, tuerInnen: 1, wehr: 1, brunnen: 1, markt: 1, taverne: 1, backofen: 1, feuerstelle: 1 };
// Köhlerei: Holz -> Holzkohle über Zeit (Skill „Köhlern").
export const KOEHLER = { holz: 2, kohle: 1, dauer: 9000, ep: 20 };

// ---------- Sprites (Espenhain-Karte, Farben) ----------
export function rautePfad(g, X, Y) {
  g.beginPath(); g.moveTo(X, Y - HH); g.lineTo(X + HW, Y); g.lineTo(X, Y + HH); g.lineTo(X - HW, Y); g.closePath();
}
export function schatten(g, X, Y, rx, ry, a) { g.fillStyle = "rgba(10,14,9," + (a || 0.34) + ")"; g.beginPath(); g.ellipse(X, Y + 2, rx, ry, 0, 0, TAU); g.fill(); }

export function malMuehle(g, X, Y) {
  schatten(g, X, Y + 3, 24, 10, 0.4);
  g.fillStyle = "#5a4a36"; g.beginPath(); g.moveTo(X - 16, Y + 2); g.lineTo(X - 11, Y - 42); g.lineTo(X + 11, Y - 42); g.lineTo(X + 16, Y + 2); g.lineTo(X, Y + 12); g.closePath(); g.fill();
  g.fillStyle = "#463928"; g.beginPath(); g.moveTo(X + 11, Y - 42); g.lineTo(X + 16, Y + 2); g.lineTo(X, Y + 12); g.lineTo(X, Y - 38); g.closePath(); g.fill();
  g.fillStyle = "#6b3f26"; g.beginPath(); g.moveTo(X - 14, Y - 40); g.lineTo(X, Y - 60); g.lineTo(X + 14, Y - 40); g.closePath(); g.fill();
  g.strokeStyle = "#8a6a3e"; g.lineWidth = 3; g.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const a = i * (TAU / 4) + 0.4;
    g.beginPath(); g.moveTo(X - 14, Y - 30); g.lineTo(X - 14 + Math.cos(a) * 20, Y - 30 + Math.sin(a) * 20); g.stroke();
  }
  g.fillStyle = "#3a2c20"; g.beginPath(); g.arc(X - 14, Y - 30, 3, 0, TAU); g.fill();
}
export function malSteg(g, X, Y) {
  g.fillStyle = "#5c4630"; g.beginPath(); g.moveTo(X, Y - 12); g.lineTo(X + 30, Y + 3); g.lineTo(X, Y + 18); g.lineTo(X - 30, Y + 3); g.closePath(); g.fill();
  g.strokeStyle = "rgba(30,22,14,.45)"; g.lineWidth = 1.2;
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(X + i * 9, Y - 8 + Math.abs(i) * 2); g.lineTo(X + i * 9 + 12, Y + 2 + Math.abs(i) * 1.5); g.stroke(); }
}
export function malHoehle(g, X, Y) {
  schatten(g, X, Y + 2, 28, 11, 0.4);
  g.fillStyle = "#4c4740"; g.beginPath(); g.moveTo(X - 30, Y + 6); g.lineTo(X - 22, Y - 26); g.lineTo(X - 4, Y - 40); g.lineTo(X + 18, Y - 32); g.lineTo(X + 30, Y + 4); g.closePath(); g.fill();
  g.fillStyle = "#6e675d"; g.beginPath(); g.moveTo(X - 4, Y - 40); g.lineTo(X + 18, Y - 32); g.lineTo(X + 30, Y + 4); g.lineTo(X + 6, Y - 4); g.closePath(); g.fill();
  g.fillStyle = "#0a0c0d"; g.beginPath(); g.moveTo(X - 13, Y + 6); g.quadraticCurveTo(X - 12, Y - 22, X + 2, Y - 22); g.quadraticCurveTo(X + 14, Y - 20, X + 13, Y + 6); g.closePath(); g.fill();
  g.strokeStyle = "#5a4632"; g.lineWidth = 3.4;
  g.beginPath(); g.moveTo(X - 15, Y + 6); g.lineTo(X - 14, Y - 20); g.lineTo(X + 15, Y - 19); g.lineTo(X + 15, Y + 6); g.stroke();
}
export function malWehr(g, X, Y) {
  schatten(g, X, Y + 2, 30, 11, 0.36);
  g.fillStyle = "#4a3a2a"; g.fillRect(X - 30, Y - 22, 60, 22);
  g.fillStyle = "#3a2c20"; g.fillRect(X - 30, Y - 22, 60, 5);
  g.strokeStyle = "#6b5636"; g.lineWidth = 3;
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(X + i * 8, Y - 22); g.lineTo(X + i * 8, Y); g.stroke(); }
  g.fillStyle = "rgba(90,150,180,.5)"; g.fillRect(X - 30, Y - 6, 60, 8);
  g.strokeStyle = "rgba(191,228,242,.5)"; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(X - 22, Y + 2); g.quadraticCurveTo(X, Y - 3, X + 22, Y + 2); g.stroke();
}
export function malSchild(g, X, Y) {
  g.strokeStyle = "#5a4632"; g.lineWidth = 3.4; g.lineCap = "round";
  g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y - 30); g.stroke();
  g.fillStyle = "#6b5636"; g.fillRect(X - 16, Y - 42, 32, 13);
  g.fillStyle = "#8a6a3e"; g.fillRect(X - 16, Y - 42, 32, 3);
}
export function malLager(g, X, Y) {
  schatten(g, X, Y + 2, 20, 8);
  g.fillStyle = "#3a2c20"; g.fillRect(X - 14, Y - 10, 28, 12);
  g.fillStyle = "#5a4632"; g.fillRect(X - 14, Y - 12, 28, 4);
  g.fillStyle = "#c8702f"; g.beginPath(); g.arc(X - 5, Y - 14, 3, 0, TAU); g.fill();
  g.fillStyle = "#9aa3ab"; g.beginPath(); g.arc(X + 3, Y - 15, 3.4, 0, TAU); g.fill();
}
export function malEsse(g, X, Y, t) {
  schatten(g, X, Y + 2, 22, 9, 0.4);
  g.fillStyle = "#413b34"; g.fillRect(X - 20, Y - 20, 40, 22);
  g.fillStyle = "#2e2924"; g.fillRect(X - 20, Y - 22, 40, 5);
  const p = 0.6 + 0.4 * Math.sin(t / 260);
  const gr = g.createRadialGradient(X, Y - 12, 0, X, Y - 12, 48);
  gr.addColorStop(0, "rgba(255,150,60," + (0.5 * p) + ")"); gr.addColorStop(0.45, "rgba(240,135,44,.2)"); gr.addColorStop(1, "rgba(240,135,44,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(X, Y - 12, 48, 0, TAU); g.fill();
  g.fillStyle = "rgba(255,185,92," + (0.7 + 0.3 * p) + ")";
  g.beginPath(); g.ellipse(X, Y - 12, 12, 6, 0, 0, TAU); g.fill();
}
export function malAmboss(g, X, Y) {
  schatten(g, X, Y + 1, 14, 6);
  g.fillStyle = "#2b2b2e"; g.fillRect(X - 6, Y - 10, 12, 10);
  g.fillStyle = "#3c3c40"; g.beginPath(); g.moveTo(X - 15, Y - 16); g.lineTo(X + 13, Y - 16); g.lineTo(X + 18, Y - 12); g.lineTo(X + 6, Y - 10); g.lineTo(X - 6, Y - 10); g.lineTo(X - 15, Y - 13); g.closePath(); g.fill();
  g.fillStyle = "#55555c"; g.fillRect(X - 15, Y - 18, 30, 3);
}
export function malTruhe(g, X, Y) {
  schatten(g, X, Y + 1, 14, 6);
  g.fillStyle = "#5a4632"; g.fillRect(X - 13, Y - 12, 26, 12);
  g.fillStyle = "#6b5636"; g.beginPath(); g.moveTo(X - 13, Y - 12); g.quadraticCurveTo(X, Y - 24, X + 13, Y - 12); g.closePath(); g.fill();
  g.fillStyle = "#e6bc52"; g.fillRect(X - 3, Y - 14, 6, 7);
}
export function malFass(g, X, Y) {
  schatten(g, X, Y + 1, 10, 5);
  g.fillStyle = "#5a4632"; g.beginPath(); g.ellipse(X, Y - 16, 9, 5, 0, 0, TAU); g.fill();
  g.fillStyle = "#6b5636"; g.fillRect(X - 9, Y - 16, 18, 16);
  g.strokeStyle = "#3a2c20"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(X - 9, Y - 11); g.lineTo(X + 9, Y - 11); g.moveTo(X - 9, Y - 4); g.lineTo(X + 9, Y - 4); g.stroke();
}

export class Heap {
  constructor() { this.a = []; }
  push(v) { const a = this.a; a.push(v); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; const t = a[p]; a[p] = a[i]; a[i] = t; i = p; } }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && a[l].f < a[m].f) m = l; if (r < a.length && a[r].f < a[m].f) m = r; if (m === i) break; const t = a[m]; a[m] = a[i]; a[i] = t; i = m; } }
    return top;
  }
  get size() { return this.a.length; }
}

// ===== Sprites 1:1 aus "Espenhain Karte" uebernommen =====
const E_GRAS = ["#6d7a44", "#66723f", "#74814b"];
const E_WALD = ["#4f5c33", "#556138", "#485430"];
const E_WEG = ["#7e7053", "#877957", "#75684d"];
const E_STEINIG = ["#5c6349", "#646b4f", "#555c45"];
const E_FELS = ["#737b74", "#6a726b", "#7c847d"];
const E_WASSER = ["#2c5a74", "#2a5670", "#2e5f79"];
const E_HOLZ = ["#5c4630", "#654e36", "#54402b"];
const E_MOOR = ["#5a6340", "#525b3a", "#616a48"];
const E_SCHNEE = ["#c6d4db", "#bccbd3", "#d0dbe1"];
const E_ACKER = ["#6b5738", "#736040", "#655132"];
const E_PAL = { 0: E_GRAS, 1: E_WALD, 2: E_STEINIG, 3: E_WASSER, 4: E_WEG, 5: E_HOLZ, 6: E_FELS, 7: E_MOOR, 8: E_SCHNEE, 9: E_ACKER };
export function palTon(typ, r) { const p = E_PAL[typ] || E_GRAS; return p[Math.floor(r * 3) % 3]; }
// Bodenfarbe je Art als RGB (Mittelton) — Grundlage des weichen Farbfelds
const RGB_CACHE = {};
export function bodenRGBv(typ) {
  if (RGB_CACHE[typ]) return RGB_CACHE[typ];
  const n = parseInt(((E_PAL[typ] || E_GRAS)[1]).slice(1), 16);
  return (RGB_CACHE[typ] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
}

export function poly(g, pts, fill) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); g.fillStyle = fill; g.fill();
}
export function linie(g, pts, farbe, breite, alpha) {
  g.save(); if (alpha != null) g.globalAlpha = alpha;
  g.strokeStyle = farbe; g.lineWidth = breite; g.lineCap = "round";
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke(); g.restore();
}
function schattenE(g, cx, cy, rx, ry, a) {
  g.save(); g.globalAlpha = a; g.fillStyle = "#0d1009";
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill(); g.restore();
}

export function eBueschel(g, X, Y, r) {
  const f = r > 0.85 ? "#9aa860" : "#8a9a57";
  g.strokeStyle = f; g.lineWidth = 1.5; g.lineCap = "round";
  g.beginPath();
  g.moveTo(X - 4, Y + 3); g.quadraticCurveTo(X - 2, Y - 4, X, Y - 5);
  g.moveTo(X, Y + 3); g.quadraticCurveTo(X, Y - 3, X + 3, Y - 6);
  g.moveTo(X + 5, Y + 2); g.quadraticCurveTo(X + 6, Y - 4, X + 8, Y - 5);
  g.stroke();
}
export function eBlume(g, X, Y, b1, sk) {
  const f = b1 > 0.94 ? "#e8e2d0" : b1 > 0.89 ? "#e6bc52" : "#c98fb4";
  const f2 = b1 > 0.94 ? "#cfc7b0" : b1 > 0.89 ? "#d5a63c" : "#b0759c";
  g.save(); g.translate(X, Y); g.scale(sk, sk);
  g.strokeStyle = "#7f9150"; g.lineWidth = 1.3; g.lineCap = "round"; g.globalAlpha = 0.9;
  g.beginPath();
  g.moveTo(-4, 0); g.quadraticCurveTo(-4, -5, -4, -8);
  g.moveTo(1, 1); g.quadraticCurveTo(2, -5, 1, -9);
  g.moveTo(5, 1); g.quadraticCurveTo(5, -4, 5, -6);
  g.stroke(); g.globalAlpha = 1;
  g.fillStyle = f; g.beginPath(); g.arc(-4, -8, 1.9, 0, TAU); g.fill();
  g.beginPath(); g.arc(1, -11, 2.1, 0, TAU); g.fill();
  g.fillStyle = f2; g.beginPath(); g.arc(5, -7, 1.7, 0, TAU); g.fill();
  g.restore();
}
export function eKiesel(g, X, Y, a) {
  g.save(); g.globalAlpha = 0.45;
  g.fillStyle = a > 0.6 ? "#7f7869" : "#6a6455";
  g.beginPath(); g.ellipse(X, Y, 3 + a * 3, 1.6 + a * 1.4, 0, 0, TAU); g.fill();
  g.restore();
}
export function eSchilf(g, X, Y, sk) {
  g.save(); g.translate(X, Y); g.scale(sk, sk);
  g.strokeStyle = "#6e7a48"; g.lineWidth = 1.5; g.lineCap = "round"; g.globalAlpha = 0.88;
  g.beginPath();
  g.moveTo(-5, 1); g.quadraticCurveTo(-6, -7, -8, -12);
  g.moveTo(0, 1); g.quadraticCurveTo(1, -8, 0, -14);
  g.moveTo(5, 1); g.quadraticCurveTo(7, -7, 9, -11);
  g.stroke(); g.globalAlpha = 1;
  g.fillStyle = "#8a6a3e"; g.beginPath(); g.ellipse(0, -15, 1.3, 3, 0, 0, TAU); g.fill();
  g.fillStyle = "#7a5a34"; g.beginPath(); g.ellipse(9, -12, 1.2, 2.6, 0, 0, TAU); g.fill();
  g.restore();
}
export function eBusch(g, X, Y, d1, sk) {
  const c1 = d1 > 0.92 ? "#3d5730" : "#43502f", c2 = d1 > 0.92 ? "#334a29" : "#394628";
  g.save(); g.translate(X, Y); g.scale(sk, sk);
  schattenE(g, 1, 3, 12, 5, 0.38);
  g.fillStyle = c1; g.beginPath(); g.ellipse(-5, -5, 8, 6.5, 0, 0, TAU); g.fill();
  g.fillStyle = c2; g.beginPath(); g.ellipse(5, -4, 8, 6, 0, 0, TAU); g.fill();
  g.fillStyle = c1; g.beginPath(); g.ellipse(0, -9, 8, 6.5, 0, 0, TAU); g.fill();
  g.save(); g.globalAlpha = 0.45; g.fillStyle = "#8fa877";
  g.beginPath(); g.ellipse(-2, -11, 3.4, 2.4, 0, 0, TAU); g.fill(); g.restore();
  g.save(); g.globalAlpha = 0.85; g.fillStyle = "#c05a4a";
  g.beginPath(); g.arc(-4, -10, 1.5, 0, TAU); g.fill();
  g.globalAlpha = 0.7; g.beginPath(); g.arc(4, -7, 1.3, 0, TAU); g.fill(); g.restore();
  g.restore();
}
export function ePilz(g, X, Y, sk) {
  g.save(); g.translate(X, Y); g.scale(sk, sk);
  schattenE(g, 0, 2, 7, 3, 0.3);
  poly(g, [[-1.4, 1], [1.4, 1], [1, -4], [-1, -4]], "#e6dcc4");
  g.fillStyle = "#a8483c"; g.beginPath(); g.moveTo(-5, -4); g.quadraticCurveTo(0, -10, 5, -4); g.closePath(); g.fill();
  g.save(); g.globalAlpha = 0.85; g.fillStyle = "#f0e7d6"; g.beginPath(); g.arc(-1, -5.6, 1, 0, TAU); g.fill(); g.restore();
  poly(g, [[4.6, 2], [6.4, 2], [6.1, -1], [4.9, -1]], "#e6dcc4");
  g.fillStyle = "#8f3b32"; g.beginPath(); g.moveTo(2.6, -1); g.quadraticCurveTo(5.6, -5, 8.6, -1); g.closePath(); g.fill();
  g.restore();
}
export function eStumpf(g, X, Y, sk) {
  g.save(); g.translate(X, Y); g.scale(sk, sk);
  schattenE(g, 1, 2, 10, 4.4, 0.38);
  g.fillStyle = "#4a3524";
  g.beginPath(); g.moveTo(-7, 0); g.lineTo(-7, -7); g.quadraticCurveTo(0, -10, 7, -7); g.lineTo(7, 0); g.quadraticCurveTo(0, 3, -7, 0); g.closePath(); g.fill();
  g.fillStyle = "#8a6a3e"; g.beginPath(); g.ellipse(0, -7, 7, 3.4, 0, 0, TAU); g.fill();
  g.save(); g.globalAlpha = 0.75; g.fillStyle = "#6b4a2c"; g.beginPath(); g.ellipse(0, -7, 3.6, 1.7, 0, 0, TAU); g.fill(); g.restore();
  g.strokeStyle = "#5e442a"; g.lineWidth = 2; g.lineCap = "round";
  g.beginPath(); g.moveTo(6, -2); g.quadraticCurveTo(11, -1, 13, -4); g.stroke();
  g.restore();
}
export function eNadel(g, X, Y, b, sk) {
  const c1 = b > 0.5 ? "#33482c" : "#2c4027", c2 = b > 0.5 ? "#435c36" : "#3b5230";
  g.save(); g.translate(X, Y); g.scale(sk, sk);
  schattenE(g, 1, 3, 13, 6, 0.42);
  poly(g, [[-2.4, 4], [2.4, 4], [1.6, -13], [-1.6, -13]], "#3c2b1c");
  poly(g, [[0, -50], [10, -27], [5, -27], [13, -13], [-13, -13], [-5, -27], [-10, -27]], c1);
  poly(g, [[0, -50], [10, -27], [5, -27], [13, -13], [0, -13]], c2);
  g.save(); g.globalAlpha = 0.5; poly(g, [[0, -50], [4, -38], [0, -36]], "#8fa877"); g.restore();
  g.restore();
}
export function eEspe(g, X, Y, sk) {
  g.save(); g.translate(X, Y); g.scale(sk || 1, sk || 1);
  const gl = g.createRadialGradient(0, -34, 0, 0, -34, 24);
  gl.addColorStop(0, "rgba(230,188,82,.22)"); gl.addColorStop(1, "rgba(230,188,82,0)");
  g.fillStyle = gl; g.beginPath(); g.arc(0, -34, 24, 0, TAU); g.fill();
  schattenE(g, 2, 4, 17, 8, 0.42);
  poly(g, [[-3, 5], [3, 5], [2, -26], [-2, -26]], "#ddd6c6");
  poly(g, [[1, 5], [3, 5], [2, -26], [1, -26]], "#a89f8d");
  linie(g, [[-2, -6], [1, -6]], "#3a352c", 1.5);
  linie(g, [[-2, -15], [0.5, -15]], "#3a352c", 1.5);
  linie(g, [[0, -21], [2, -21]], "#3a352c", 1.5);
  linie(g, [[-2, -22], [-11, -29]], "#c4bcaa", 2);
  linie(g, [[2, -26], [11, -32]], "#c4bcaa", 2);
  g.fillStyle = "#c8922f"; g.beginPath(); g.ellipse(-9, -33, 12, 10, 0, 0, TAU); g.fill();
  g.fillStyle = "#b8801f"; g.beginPath(); g.ellipse(9, -35, 12, 10, 0, 0, TAU); g.fill();
  const laub = g.createLinearGradient(0, -54, 6, -32);
  laub.addColorStop(0, "#f0c463"); laub.addColorStop(1, "#b87c26");
  g.fillStyle = laub; g.beginPath(); g.ellipse(0, -43, 14, 11, 0, 0, TAU); g.fill();
  g.save(); g.globalAlpha = 0.8; g.fillStyle = "#f5d585";
  g.beginPath(); g.ellipse(-5, -46, 6, 4.5, 0, 0, TAU); g.fill(); g.restore();
  g.save(); g.globalAlpha = 0.7; g.strokeStyle = "#c8922f"; g.lineWidth = 1.6; g.lineCap = "round";
  g.beginPath(); g.moveTo(-16, -26); g.quadraticCurveTo(-13, -21, -17, -18);
  g.moveTo(15, -24); g.quadraticCurveTo(13, -19, 17, -16); g.stroke(); g.restore();
  g.restore();
}
// Wahrzeichen: alter Runenstein (Menhir) mit glühenden Zeichen.
export function eRunenstein(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 7, 22, 10, 0.45);
  g.save(); g.globalAlpha = 0.16; g.fillStyle = "#f0872c"; g.beginPath(); g.ellipse(-1, -24, 22, 30, 0, 0, TAU); g.fill(); g.restore();
  poly(g, [[-15, 7], [-12, -36], [-2, -48], [11, -43], [14, 7]], "#767c78");
  poly(g, [[-12, -36], [-2, -48], [11, -43], [4, -32], [-6, -30]], "#8f958f");
  poly(g, [[-15, 7], [-12, -36], [-6, -30], [-2, 7]], "#5f655f");
  g.save(); g.strokeStyle = "#f0872c"; g.lineWidth = 2; g.lineCap = "round"; g.lineJoin = "round"; g.globalAlpha = 0.92;
  g.beginPath(); g.moveTo(-4, -34); g.lineTo(-4, -14); g.moveTo(-4, -27); g.lineTo(3, -31); g.moveTo(-4, -20); g.lineTo(4, -15); g.stroke();
  g.beginPath(); g.moveTo(5, -24); g.lineTo(5, -9); g.moveTo(5, -19); g.lineTo(9, -22); g.stroke();
  g.restore();
  g.save(); g.globalAlpha = 0.6; g.fillStyle = "#ffd88a"; g.beginPath(); g.arc(-4, -34, 1.6, 0, TAU); g.fill(); g.beginPath(); g.arc(5, -24, 1.4, 0, TAU); g.fill(); g.restore();
  g.restore();
}
// Fahrender Händler: Planwagen mit Rädern, roter Plane und etwas Ware.
export function eKutsche(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 0, 13, 42, 15, 0.45);
  const rad = (rx, ry, r) => {
    g.save(); g.translate(rx, ry);
    g.fillStyle = "#241a12"; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.fillStyle = "#3f2e1e"; g.beginPath(); g.arc(0, 0, r - 2.5, 0, TAU); g.fill();
    g.strokeStyle = "#6b5030"; g.lineWidth = 1.3;
    for (let a = 0; a < 6; a++) { const an = a / 6 * TAU + 0.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(an) * (r - 3), Math.sin(an) * (r - 3)); g.stroke(); }
    g.fillStyle = "#8a6a3e"; g.beginPath(); g.arc(0, 0, 1.8, 0, TAU); g.fill();
    g.restore();
  };
  rad(-15, 11, 8.5); rad(15, 13, 9);
  poly(g, [[-24, 1], [1, 12], [26, 1], [1, -9]], "#5a422c");
  poly(g, [[-24, 1], [1, 12], [1, 4], [-24, -7]], "#382614");
  poly(g, [[26, 1], [1, 12], [1, 4], [26, -6]], "#48331f");
  linie(g, [[26, -1], [40, -8]], "#5a422c", 2.8);
  g.fillStyle = "#8f3b32";
  g.beginPath(); g.moveTo(-22, -5); g.quadraticCurveTo(-6, -44, 12, -40); g.quadraticCurveTo(26, -36, 24, -3); g.quadraticCurveTo(2, -14, -22, -5); g.closePath(); g.fill();
  poly(g, [[-22, -5], [-16, -2], [-16, -10], [-22, -13]], "#7a322a");
  g.save(); g.strokeStyle = "#c9b48f"; g.lineWidth = 1.6; g.globalAlpha = 0.7; g.lineCap = "round";
  for (const bx of [-13, -2, 9]) { g.beginPath(); g.moveTo(bx, -6); g.quadraticCurveTo(bx + 3, -33, bx + 6, -37); g.stroke(); }
  g.restore();
  g.save(); g.translate(-19, -2); g.fillStyle = "#6b4a2c";
  g.beginPath(); g.ellipse(0, 0, 5, 6, 0, 0, TAU); g.fill();
  g.strokeStyle = "#8a6a3e"; g.lineWidth = 1; g.beginPath(); g.ellipse(0, -1.6, 5, 2, 0, 0, TAU); g.stroke(); g.restore();
  g.restore();
}
// Köhlerei / Erdmeiler: Holzscheite als Kegel, mit Erde/Rasen abgedeckt; brennt -> Glut + Rauch.
export function eKoehler(g, X, Y, brennt) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 8, 26, 11, 0.45);
  poly(g, [[-24, 8], [-19, -8], [-6, -18], [8, -17], [21, -6], [24, 8], [10, 13], [-10, 13]], "#4a3b2c");
  poly(g, [[-6, -18], [8, -17], [21, -6], [24, 8], [8, 11]], "#3b2f23");
  poly(g, [[-24, 8], [-19, -8], [-6, -18], [8, 11], [-10, 13]], "#57452f");
  g.save(); g.globalAlpha = 0.55;
  poly(g, [[-19, -8], [-6, -18], [4, -17], [-2, -9], [-13, -5]], "#5f7a3f");
  poly(g, [[8, -17], [21, -6], [12, -4], [4, -12]], "#4c6534");
  g.restore();
  g.save(); g.fillStyle = brennt ? "#f0872c" : "#2a221a";
  for (const p of [[-13, 2], [-3, 5], [7, 3], [15, 0]]) {
    g.beginPath(); g.ellipse(p[0], p[1], 2.1, 1.5, 0, 0, TAU); g.fill();
  }
  g.restore();
  g.save(); g.translate(-26, 11); g.rotate(-0.12);
  for (let i = 0; i < 3; i++) {
    poly(g, [[-7, -i * 3.4], [7, -i * 3.4], [7, -i * 3.4 - 3], [-7, -i * 3.4 - 3]], i % 2 ? "#6b4a2c" : "#7d5834");
  }
  g.restore();
  if (brennt) {
    g.save(); g.globalAlpha = 0.32; g.fillStyle = "#b3a898";
    g.beginPath(); g.ellipse(0, -26, 9, 6, 0, 0, TAU); g.fill();
    g.globalAlpha = 0.22; g.beginPath(); g.ellipse(-4, -38, 13, 9, 0, 0, TAU); g.fill();
    g.globalAlpha = 0.14; g.beginPath(); g.ellipse(3, -52, 17, 12, 0, 0, TAU); g.fill();
    g.restore();
    g.save(); g.globalAlpha = 0.5; g.fillStyle = "#ffb95c";
    g.beginPath(); g.ellipse(0, -19, 5, 2.4, 0, 0, TAU); g.fill(); g.restore();
  } else {
    g.save(); g.globalAlpha = 0.8; poly(g, [[-6, -18], [4, -17], [1, -13], [-4, -14]], "#241c14"); g.restore();
  }
  g.restore();
}
// Kupfer-Ader mit eigenem Sprite (warmer Glow, zwei Kupferadern, Barren-Knolle).
export function eErzKupfer(g, X, Y) {
  g.save(); g.translate(X, Y);
  const gl = g.createRadialGradient(0, -12, 0, 0, -12, 24);
  gl.addColorStop(0, "#e89a52"); gl.addColorStop(1, "rgba(0,0,0,0)");
  g.save(); g.globalAlpha = 0.12; g.fillStyle = gl; g.beginPath(); g.arc(0, -12, 24, 0, TAU); g.fill(); g.restore();
  schattenE(g, 2, 5, 21, 9, 0.45);
  poly(g, [[-19, 3], [-13, -14], [-2, -20], [12, -16], [19, -1], [8, 6], [-8, 7]], "#6b736d");
  poly(g, [[-2, -20], [12, -16], [19, -1], [4, -4]], "#565e59");
  poly(g, [[-19, 3], [-13, -14], [-2, -20], [4, -4], [-8, 7]], "#7c847d");
  linie(g, [[-9, -9], [-3, -3]], "#4a514c", 1.4);
  linie(g, [[6, -12], [9, -5]], "#4a514c", 1.4);
  const umriss = [[-19, 3], [-13, -14], [-2, -20], [12, -16], [19, -1], [8, 6], [-8, 7]];
  g.save();
  g.beginPath(); g.moveTo(umriss[0][0], umriss[0][1]);
  for (let i = 1; i < umriss.length; i++) g.lineTo(umriss[i][0], umriss[i][1]);
  g.closePath(); g.clip();
  const adern = [
    [[-14, 1], [-8, -8], [-1, -16]],
    [[1, 2], [7, -4], [13, -11]]
  ];
  g.lineCap = "round"; g.lineJoin = "round";
  for (const stufe of [["#5e2f0e", 2.6], ["#8a4718", 1.8], ["#c8702f", 1]]) {
    g.strokeStyle = stufe[0]; g.lineWidth = stufe[1];
    for (const a of adern) {
      g.beginPath(); g.moveTo(a[0][0], a[0][1]);
      g.quadraticCurveTo(a[1][0], a[1][1], a[2][0], a[2][1]); g.stroke();
    }
  }
  g.strokeStyle = "#e89a52"; g.lineWidth = 0.7;
  for (const a of adern) {
    g.beginPath(); g.moveTo(a[0][0] + 0.7, a[0][1] - 0.7);
    g.quadraticCurveTo(a[1][0] + 0.7, a[1][1] - 0.7, a[2][0] + 0.7, a[2][1] - 0.7); g.stroke();
  }
  g.save(); g.translate(4, -13); g.scale(0.6, 0.6);
  poly(g, [[-6, 2], [-4, -2], [4, -2], [6, 2]], "#8a4718");
  poly(g, [[-4, -2], [-2, -5], [6, -5], [4, -2]], "#c8702f");
  poly(g, [[4, -2], [6, -5], [6, 2]], "#e89a52");
  g.restore();
  g.restore();
  g.save(); g.globalAlpha = 0.85; g.fillStyle = "#ffe4bc";
  g.beginPath(); g.arc(-1, -15, 1.1, 0, TAU); g.fill();
  g.globalAlpha = 0.6; g.beginPath(); g.arc(12, -10, 0.9, 0, TAU); g.fill(); g.restore();
  g.restore();
}
export function eErz(g, X, Y, c1, c2) {
  g.save(); g.translate(X, Y);
  const gl = g.createRadialGradient(0, -12, 0, 0, -12, 22);
  gl.addColorStop(0, c1); gl.addColorStop(1, "rgba(0,0,0,0)");
  g.save(); g.globalAlpha = 0.16; g.fillStyle = gl; g.beginPath(); g.arc(0, -12, 22, 0, TAU); g.fill(); g.restore();
  schattenE(g, 2, 5, 21, 9, 0.45);
  poly(g, [[-19, 3], [-13, -14], [-2, -20], [12, -16], [19, -1], [8, 6], [-8, 7]], "#6b736d");
  poly(g, [[-2, -20], [12, -16], [19, -1], [4, -4]], "#565e59");
  poly(g, [[-19, 3], [-13, -14], [-2, -20], [4, -4], [-8, 7]], "#7c847d");
  linie(g, [[-9, -9], [-3, -3]], "#4a514c", 1.4);
  linie(g, [[6, -12], [9, -5]], "#4a514c", 1.4);
  poly(g, [[-6, -6], [-2, -18], [2, -5]], c1);
  poly(g, [[-2, -18], [2, -5], [4, -13]], c2);
  poly(g, [[6, -4], [10, -14], [13, -3]], c1);
  poly(g, [[10, -14], [13, -3], [14, -9]], c2);
  g.save(); g.globalAlpha = 0.85; poly(g, [[-14, -1], [-11, -9], [-8, 0]], c2); g.restore();
  g.save(); g.globalAlpha = 0.9; g.fillStyle = "#fff6dd"; g.beginPath(); g.arc(-1, -14, 1.7, 0, TAU); g.fill();
  g.globalAlpha = 0.7; g.beginPath(); g.arc(11, -10, 1.2, 0, TAU); g.fill(); g.restore();
  g.restore();
}
// Erschoepfte Ader: Felskoerper ohne Kristalle/Glow, dunkle Kerben wo die Kristalle sassen.
export function eErzLeer(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 5, 21, 9, 0.45);
  poly(g, [[-19, 3], [-13, -14], [-2, -20], [12, -16], [19, -1], [8, 6], [-8, 7]], "#6b736d");
  poly(g, [[-2, -20], [12, -16], [19, -1], [4, -4]], "#565e59");
  poly(g, [[-19, 3], [-13, -14], [-2, -20], [4, -4], [-8, 7]], "#7c847d");
  linie(g, [[-9, -9], [-3, -3]], "#4a514c", 1.4);
  linie(g, [[6, -12], [9, -5]], "#4a514c", 1.4);
  g.save(); g.globalAlpha = 0.55;
  poly(g, [[-6, -6], [-2, -17], [2, -5]], "#4c534e");
  poly(g, [[6, -4], [10, -13], [13, -3]], "#4c534e");
  g.restore();
  g.save(); g.globalAlpha = 0.3; g.fillStyle = "#9aa29b";
  g.beginPath(); g.ellipse(-14, 4, 5, 2, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(13, 5, 4, 1.8, 0, 0, TAU); g.fill(); g.restore();
  g.restore();
}
export function eFelsKachel(g, X, Y, wx, wy) {
  const r = h2(wx, wy, 1);
  const anz = r > 0.7 ? 3 : r > 0.34 ? 2 : 1;
  const teile = [];
  for (let i = 0; i < anz; i++) {
    const a = h2(wx, wy, 100 + i), b = h2(wx, wy, 130 + i), d = h2(wx, wy, 160 + i);
    teile.push({
      w: (i === 0 ? 17 : 10) + a * 9,
      ht: (i === 0 ? 26 : 14) + b * (i === 0 ? 20 : 11),
      bx: X + (a - 0.5) * (i === 0 ? 14 : 34),
      by: Y + (b - 0.5) * 10 + (i === 0 ? 2 : 5),
      kalt: d > 0.55, schnee: b > 0.62 && i === 0
    });
  }
  teile.sort((p, q) => p.by - q.by);   // hintere Brocken zuerst, wie in grafik.js
  for (const T of teile) {
    const w = T.w, ht = T.ht, bx = T.bx, by = T.by, kalt = T.kalt, b = T.schnee ? 1 : 0;
    const hb = w * 0.42;
    const cU = kalt ? "#5c6360" : "#655f56", cH = kalt ? "#878f8a" : "#8b8377", cD = kalt ? "#454c4a" : "#4b453d";
    g.save(); g.translate(bx, by);
    schattenE(g, 0, 2, w * 1.06, w * 0.42, 0.38);
    poly(g, [[-w, 0], [-w * 0.62, -ht * 0.72], [-w * 0.16, -ht], [w * 0.5, -ht * 0.82], [w, -ht * 0.16], [w * 0.58, hb], [-w * 0.42, hb]], cU);
    poly(g, [[-w, 0], [-w * 0.62, -ht * 0.72], [-w * 0.16, -ht], [w * 0.06, hb * 0.2], [-w * 0.42, hb]], cD);
    poly(g, [[-w * 0.16, -ht], [w * 0.5, -ht * 0.82], [w, -ht * 0.16], [w * 0.58, hb], [w * 0.06, hb * 0.2]], cH);
    linie(g, [[-w * 0.16, -ht], [w * 0.5, -ht * 0.82]], "#a7ada6", 1.2, 0.55);
    g.save(); g.globalAlpha = 0.75; g.strokeStyle = "#2f3532"; g.lineWidth = 1.2; g.lineCap = "round";
    g.beginPath(); g.moveTo(-w * 0.32, -ht * 0.58); g.lineTo(-w * 0.32 + w * 0.26, -ht * 0.58 + ht * 0.2); g.lineTo(-w * 0.32 + w * 0.44, -ht * 0.58 - ht * 0.06); g.stroke(); g.restore();
    g.save(); g.globalAlpha = 0.38; g.strokeStyle = "#7d8c4e"; g.lineWidth = 2.2; g.lineCap = "round";
    g.beginPath(); g.moveTo(-w * 0.55, -ht * 0.2); g.quadraticCurveTo(-w * 0.35, -ht * 0.34, -w * 0.13, -ht * 0.22); g.stroke(); g.restore();
    if (b) { g.save(); g.globalAlpha = 0.72; poly(g, [[-w * 0.16, -ht], [w * 0.5, -ht * 0.82], [w * 0.2, -ht * 0.58], [-w * 0.36, -ht * 0.7]], "#dfe9ec"); g.restore(); }
    g.restore();
  }
}
// Nachtlichter der Gebaeude/Feuer (screen-composite, 1:1 aus grafik.js lichtschein).
export const LICHT = {
  huette: { x: 4, y: -20, r: 48, r2: 62, c: [255, 199, 130] },
  schmiede: { x: -4, y: -22, r: 72, r2: 92, c: [255, 176, 100] },
  schmelze: { x: -4, y: -24, r: 66, r2: 84, c: [255, 176, 100] },
  taverne: { x: 4, y: -22, r: 54, r2: 70, c: [255, 199, 130] },
  markt: { x: 0, y: -26, r: 44, r2: 56, c: [255, 199, 130] },
  brunnen: { x: 0, y: -30, r: 36, r2: 48, c: [255, 199, 130] },
  backofen: { x: 0, y: -14, r: 44, r2: 56, c: [255, 176, 100] },
  feuerstelle: { x: 0, y: -8, r: 52, r2: 66, c: [255, 176, 100] },
  laterne: { x: 0, y: -40, r: 42, r2: 54, c: [255, 199, 130] }
};
export function eLichtschein(g, X, Y, typ, t, stark) {
  const L = LICHT[typ]; if (!L) return;
  const r = stark ? L.r2 : L.r;
  const [R, Gc, B] = L.c;
  const atem = 0.85 + Math.abs(Math.sin((t || 0) / 3200)) * 0.15;
  const gr = g.createRadialGradient(X + L.x, Y + L.y, 1, X + L.x, Y + L.y, r);
  gr.addColorStop(0, "rgba(" + R + "," + Gc + "," + B + "," + (0.3 * atem) + ")");
  gr.addColorStop(0.32, "rgba(" + R + "," + Gc + "," + B + "," + (0.16 * atem) + ")");
  gr.addColorStop(0.66, "rgba(" + R + "," + Gc + "," + B + "," + (0.06 * atem) + ")");
  gr.addColorStop(1, "rgba(" + R + "," + Gc + "," + B + ",0)");
  g.save();
  g.globalCompositeOperation = "screen";
  g.fillStyle = gr;
  g.beginPath(); g.arc(X + L.x, Y + L.y, r, 0, TAU); g.fill();
  g.restore();
}
const DACH = {
  gras: { d1: "#4a5f34", d2: "#5d7442", first: "#7c9459", kante: "#2e3a22" },
  stroh: { d1: "#8a6a2a", d2: "#b08b3f", first: "#c9a24a", kante: "#5d4518" },
  schindel: { d1: "#3f3a34", d2: "#4e483e", first: "#6a6357", kante: "#241f1b" }
};
function eKamin(g, x, y) {
  poly(g, [[x - 4, y], [x + 4, y - 4], [x + 4, y - 14], [x - 4, y - 10]], "#5b564e");
  poly(g, [[x + 4, y - 14], [x - 4, y - 10], [x - 1, y - 16], [x + 6, y - 17]], "#6a655c");
  g.save(); g.globalAlpha = 0.18; g.fillStyle = "#d8d2c4";
  g.beginPath(); g.ellipse(x + 2, y - 22, 6, 4, 0, 0, TAU); g.fill();
  g.globalAlpha = 0.12;
  g.beginPath(); g.ellipse(x + 5, y - 31, 8, 5.5, 0, 0, TAU); g.fill();
  g.globalAlpha = 0.07;
  g.beginPath(); g.ellipse(x + 9, y - 41, 10, 7, 0, 0, TAU); g.fill();
  g.restore();
}
export function eTaverne(g, X, Y, t) {
  g.save(); g.translate(X, Y);
  schattenE(g, 4, 14, 40, 17, 0.48);
  poly(g, [[-32, 2], [0, 18], [0, -14], [-32, -30]], "#4a3524");
  poly(g, [[32, 2], [0, 18], [0, -14], [32, -30]], "#5c4230");
  linie(g, [[-32, -8], [0, 8]], "#33241a", 1.3, 0.75);
  linie(g, [[32, -8], [0, 8]], "#3d2c1f", 1.3, 0.75);
  poly(g, [[-20, -3], [-8, 3], [-8, -12], [-20, -18]], "#241a12");
  poly(g, [[8, -8], [18, -13], [18, -25], [8, -20]], "#f0a848");
  const gr = g.createRadialGradient(13, -16, 0, 13, -16, 40);
  gr.addColorStop(0, "rgba(255,190,110,.26)"); gr.addColorStop(1, "rgba(255,170,80,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(13, -16, 40, 0, TAU); g.fill();
  poly(g, [[-36, -30], [0, -12], [0, -64]], "#8a6a2a");
  poly(g, [[36, -30], [0, -12], [0, -64]], "#b08b3f");
  linie(g, [[0, -64], [0, -12]], "#c9a24a", 1.8, 0.6);
  g.strokeStyle = "#5d4518"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-36, -30); g.lineTo(0, -12); g.lineTo(36, -30); g.stroke();
  eKamin(g, -22, -22);
  linie(g, [[-20, -20], [-34, -26]], "#3a2716", 2.6);
  g.save(); g.translate(-34, -24 + Math.sin((t || 0) / 900) * 1.2);
  poly(g, [[-9, 0], [9, 0], [9, 11], [0, 15], [-9, 11]], "#2c2016");
  g.strokeStyle = "#6b4a2c"; g.lineWidth = 1.4; g.stroke();
  g.fillStyle = "#e6bc52"; g.fillRect(-4, 3, 6, 6);
  g.strokeStyle = "#e6bc52"; g.lineWidth = 1.4;
  g.beginPath(); g.arc(3, 6, 2.6, -1.2, 1.2); g.stroke();
  g.restore();
  g.restore();
}
export function eSpeicher(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 8, 24, 10, 0.42);
  [[-14, -2], [14, -2], [0, 5], [0, -9]].forEach(([px, py]) => { g.fillStyle = "#3a2716"; g.fillRect(px - 2, py - 12, 4, 13); });
  poly(g, [[-18, -12], [0, -3], [18, -12], [0, -21]], "#5a422c");
  poly(g, [[-16, -13], [0, -5], [0, -20], [-16, -28]], "#4a3524");
  poly(g, [[16, -13], [0, -5], [0, -20], [16, -28]], "#5c4230");
  poly(g, [[-20, -28], [0, -19], [20, -28], [0, -40]], "#8a6a2a");
  poly(g, [[-20, -28], [0, -19], [0, -40]], "#b08b3f");
  poly(g, [[-9, -16], [-3, -13], [-3, -22], [-9, -25]], "#241a12");
  g.restore();
}
export function eBackofen(g, X, Y, t) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 6, 20, 9, 0.42);
  g.fillStyle = "#6a655c";
  g.beginPath(); g.ellipse(0, -2, 18, 9, 0, 0, TAU); g.fill();
  g.fillStyle = "#7d7768";
  g.beginPath(); g.moveTo(-16, -3); g.quadraticCurveTo(-14, -26, 0, -27); g.quadraticCurveTo(14, -26, 16, -3); g.closePath(); g.fill();
  g.fillStyle = "#5b564e";
  g.beginPath(); g.moveTo(2, -3); g.quadraticCurveTo(13, -24, 0, -27); g.lineTo(0, -3); g.closePath(); g.fill();
  const p = 0.6 + 0.4 * Math.sin((t || 0) / 330);
  g.fillStyle = "#1a1410";
  g.beginPath(); g.moveTo(-8, -1); g.quadraticCurveTo(-8, -13, 0, -13); g.quadraticCurveTo(8, -13, 8, -1); g.closePath(); g.fill();
  g.save(); g.globalAlpha = 0.9 * p; g.fillStyle = "#f0872c";
  g.beginPath(); g.moveTo(-5, -2); g.quadraticCurveTo(-5, -10, 0, -10); g.quadraticCurveTo(5, -10, 5, -2); g.closePath(); g.fill(); g.restore();
  const gr = g.createRadialGradient(0, -6, 0, 0, -6, 34);
  gr.addColorStop(0, "rgba(255,150,60," + (0.3 * p) + ")"); gr.addColorStop(1, "rgba(240,135,44,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(0, -6, 34, 0, TAU); g.fill();
  eKamin(g, 10, -22);
  g.restore();
}
export function eHolzstapel(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 1, 4, 20, 8, 0.4);
  const reihe = (y, n, dx) => {
    for (let i = 0; i < n; i++) {
      const px = dx + i * 9;
      g.fillStyle = "#4a3524"; g.fillRect(px - 4.5, y - 7, 9, 8);
      g.fillStyle = "#8a6a3e"; g.beginPath(); g.ellipse(px, y - 7, 4.4, 2.6, 0, 0, TAU); g.fill();
      g.fillStyle = "#6b4a2c"; g.beginPath(); g.ellipse(px, y - 7, 2, 1.2, 0, 0, TAU); g.fill();
    }
  };
  reihe(0, 4, -13); reihe(-7, 3, -9); reihe(-14, 2, -4);
  g.restore();
}
export function eHeuhaufen(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 5, 22, 10, 0.4);
  g.fillStyle = "#8a6a2a";
  g.beginPath(); g.moveTo(-20, 2); g.quadraticCurveTo(-16, -26, 0, -30); g.quadraticCurveTo(16, -26, 20, 2); g.closePath(); g.fill();
  g.fillStyle = "#b08b3f";
  g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(16, -26, 20, 2); g.lineTo(0, 2); g.closePath(); g.fill();
  g.save(); g.globalAlpha = 0.45; g.strokeStyle = "#c9a24a"; g.lineWidth = 1.3;
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 6, -26 + Math.abs(i) * 3); g.lineTo(i * 8, 0); g.stroke(); }
  g.restore();
  linie(g, [[16, 2], [20, -30]], "#5a422c", 2.4);
  linie(g, [[17, -30], [23, -30]], "#8b8377", 2);
  g.restore();
}
export function eKarren(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 0, 3, 18, 7, 0.4);
  poly(g, [[-16, -6], [4, -14], [18, -8], [-2, 0]], "#5a422c");
  poly(g, [[-16, -6], [-2, 0], [-2, 4], [-16, -2]], "#3a2716");
  poly(g, [[18, -8], [-2, 0], [-2, 4], [18, -4]], "#4a3524");
  g.fillStyle = "#8a6a3e";
  g.beginPath(); g.ellipse(1, -9, 5.5, 3, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(-7, -6, 4.5, 2.6, 0, 0, TAU); g.fill();
  linie(g, [[-16, -4], [-26, -8]], "#5a422c", 2.6);
  g.fillStyle = "#2f2a24"; g.beginPath(); g.arc(6, 2, 6, 0, TAU); g.fill();
  g.fillStyle = "#6b4a2c"; g.beginPath(); g.arc(6, 2, 2.2, 0, TAU); g.fill();
  g.restore();
}
export function eKisten(g, X, Y, r) {
  g.save(); g.translate(X, Y);
  schattenE(g, 1, 3, 16, 7, 0.38);
  const kiste = (px, py, s) => {
    g.save(); g.translate(px, py); g.scale(s, s);
    poly(g, [[-8, 0], [0, 4], [8, 0], [0, -4]], "#6b4a2c");
    poly(g, [[-8, 0], [0, 4], [0, 12], [-8, 8]], "#4a3524");
    poly(g, [[8, 0], [0, 4], [0, 12], [8, 8]], "#5a422c");
    linie(g, [[-8, 4], [0, 8]], "#3a2716", 1.2, 0.7);
    linie(g, [[8, 4], [0, 8]], "#3a2716", 1.2, 0.7);
    g.restore();
  };
  kiste(-6, -8, 1); kiste(7, -4, 0.85);
  if (r > 0.4) {
    g.fillStyle = "#5a4632"; g.beginPath(); g.ellipse(-2, -20, 7, 4, 0, 0, TAU); g.fill();
    g.fillStyle = "#6b5636"; g.fillRect(-9, -20, 14, 12);
    g.strokeStyle = "#3a2c20"; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(-9, -16); g.lineTo(5, -16); g.moveTo(-9, -11); g.lineTo(5, -11); g.stroke();
  }
  g.restore();
}
export function eFeuerstelle(g, X, Y, t) {
  g.save(); g.translate(X, Y);
  const p = 0.55 + 0.45 * Math.sin((t || 0) / 190);
  const gr = g.createRadialGradient(0, -6, 0, 0, -6, 46);
  gr.addColorStop(0, "rgba(255,170,80," + (0.34 * p) + ")"); gr.addColorStop(1, "rgba(240,135,44,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(0, -6, 46, 0, TAU); g.fill();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    g.fillStyle = i % 2 ? "#6a655c" : "#7d7768";
    g.beginPath(); g.ellipse(Math.cos(a) * 15, Math.sin(a) * 7.5, 4.6, 3, 0, 0, TAU); g.fill();
  }
  linie(g, [[-8, -2], [8, -6]], "#4a3524", 3.4);
  linie(g, [[-7, -6], [7, -1]], "#3a2716", 3.4);
  g.save(); g.globalAlpha = 0.55 + 0.45 * p; g.fillStyle = "#f0872c";
  g.beginPath(); g.moveTo(0, -22 - 4 * p); g.quadraticCurveTo(7, -10, 3, -3);
  g.quadraticCurveTo(0, -8, -2, -4); g.quadraticCurveTo(-7, -12, 0, -22 - 4 * p); g.closePath(); g.fill();
  g.fillStyle = "#ffb95c";
  g.beginPath(); g.moveTo(0, -15 - 3 * p); g.quadraticCurveTo(4, -8, 1, -3);
  g.quadraticCurveTo(-3, -8, 0, -15 - 3 * p); g.closePath(); g.fill(); g.restore();
  g.restore();
}
export function eBeet(g, X, Y, r) {
  g.save(); g.translate(X, Y);
  for (let i = -1; i <= 1; i++) {
    g.save(); g.globalAlpha = 0.8; g.strokeStyle = "#463622"; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-20 + i * 5, -3 + i * 7); g.lineTo(12 + i * 5, 13 + i * 7); g.stroke(); g.restore();
    for (let k = 0; k < 4; k++) {
      const px = -16 + i * 5 + k * 8, py = -1 + i * 7 + k * 4;
      g.strokeStyle = k % 2 ? "#61763a" : "#7f9150"; g.lineWidth = 1.6; g.lineCap = "round";
      g.beginPath(); g.moveTo(px, py); g.lineTo(px - 2, py - 5); g.moveTo(px, py); g.lineTo(px + 2, py - 4); g.stroke();
      if (r > 0.5 && k === 2) { g.fillStyle = "#a8483c"; g.beginPath(); g.arc(px, py - 5, 1.8, 0, TAU); g.fill(); }
    }
  }
  g.restore();
}
export function eLaterne(g, X, Y, t) {
  g.save(); g.translate(X, Y);
  schattenE(g, 0, 2, 6, 3, 0.35);
  linie(g, [[0, 0], [-1, -34]], "#3a2716", 3.2);
  poly(g, [[-6, -34], [6, -34], [4, -46], [-4, -46]], "#3a2f22");
  const p = 0.6 + 0.4 * Math.sin((t || 0) / 420);
  g.save(); g.globalAlpha = 0.7 + 0.3 * p; g.fillStyle = "#f0a848";
  poly(g, [[-4, -35], [4, -35], [3, -44], [-3, -44]], "#f0a848"); g.restore();
  poly(g, [[-7, -46], [7, -46], [0, -52]], "#4a4238");
  const gr = g.createRadialGradient(0, -40, 0, 0, -40, 42);
  gr.addColorStop(0, "rgba(255,190,110," + (0.22 * p) + ")"); gr.addColorStop(1, "rgba(255,170,80,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(0, -40, 42, 0, TAU); g.fill();
  g.restore();
}
export function eBank(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 0, 3, 16, 6, 0.36);
  poly(g, [[-16, -4], [0, 3], [16, -4], [0, -11]], "#6b4a2c");
  poly(g, [[-16, -4], [0, 3], [0, 6], [-16, -1]], "#4a3524");
  poly(g, [[16, -4], [0, 3], [0, 6], [16, -1]], "#5a422c");
  linie(g, [[-11, -1], [-11, 5]], "#3a2716", 2.4);
  linie(g, [[11, -1], [11, 5]], "#3a2716", 2.4);
  g.restore();
}
// Kachelmitte -> Kantenmitte je Nachbarrichtung, damit Zaeune an Ecken zusammenlaufen
const RICHT = { ox: [HW / 2, HH / 2], mx: [-HW / 2, -HH / 2], oy: [-HW / 2, HH / 2], my: [HW / 2, -HH / 2] };
function zaunAeste(verb, dir) {
  const aus = [];
  if (verb) { for (const k of ["ox", "mx", "oy", "my"]) if (verb[k]) aus.push(RICHT[k]); }
  if (!aus.length) return dir === "y" ? [RICHT.oy, RICHT.my] : [RICHT.ox, RICHT.mx];
  return aus;
}
export function eZaunLatte(g, X, Y, dir, verb) {
  const aeste = zaunAeste(verb, dir);
  g.save(); g.translate(X, Y);
  g.strokeStyle = "#5a422c"; g.lineWidth = 3; g.lineCap = "round";
  for (const [ax, ay] of aeste) {
    [-6, -13].forEach(h => { g.beginPath(); g.moveTo(0, h); g.lineTo(ax, ay + h); g.stroke(); });
  }
  g.save(); g.globalAlpha = 0.5; g.strokeStyle = "#8a6a3a"; g.lineWidth = 1.2;
  for (const [ax, ay] of aeste) { g.beginPath(); g.moveTo(0, -14.4); g.lineTo(ax, ay - 14.4); g.stroke(); }
  g.restore();
  schattenE(g, 0, 2, 4.6, 2.1, 0.34);
  poly(g, [[-2.6, 2], [-2.6, -17], [0, -19], [2.6, -17], [2.6, 2]], "#4a3524");
  poly(g, [[0, -19], [2.6, -17], [2.6, 2], [0, 2]], "#6b4a2c");
  g.restore();
}
export function eStall(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 3, 12, 34, 15, 0.46);
  poly(g, [[-30, 0], [0, 15], [0, -14], [-30, -29]], "#4a3524");
  poly(g, [[30, 0], [0, 15], [0, -14], [30, -29]], "#5c4230");
  linie(g, [[-30, -7], [0, 8]], "#33241a", 1.3, 0.75);
  linie(g, [[-30, -16], [0, -1]], "#33241a", 1.3, 0.75);
  linie(g, [[30, -7], [0, 8]], "#3d2c1f", 1.3, 0.75);
  linie(g, [[30, -16], [0, -1]], "#3d2c1f", 1.3, 0.75);
  poly(g, [[-19, -3], [-5, 4], [-5, -13], [-19, -20]], "#17120e");
  g.save(); g.globalAlpha = 0.5; poly(g, [[-17, -5], [-7, 0], [-7, -8], [-17, -13]], "#3a2716"); g.restore();
  poly(g, [[-34, -29], [0, -12], [34, -29], [0, -46]], "#8a6a2a");
  poly(g, [[-34, -29], [0, -12], [0, -46]], "#b08b3f");
  linie(g, [[0, -46], [0, -12]], "#c9a24a", 1.8, 0.6);
  g.strokeStyle = "#5d4518"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-34, -29); g.lineTo(0, -12); g.lineTo(34, -29); g.stroke();
  g.save(); g.translate(20, -4);
  g.fillStyle = "#b08b3f"; g.beginPath(); g.ellipse(0, -6, 9, 6.5, 0, 0, TAU); g.fill();
  g.save(); g.globalAlpha = 0.45; g.strokeStyle = "#c9a24a"; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(-6, -9); g.lineTo(-5, -2); g.moveTo(0, -12); g.lineTo(0, -1); g.moveTo(6, -9); g.lineTo(5, -2); g.stroke(); g.restore();
  g.restore();
  g.restore();
}
export function eHuehnerstall(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 6, 20, 9, 0.42);
  [[-11, -1], [11, -1], [0, 5]].forEach(([px, py]) => { g.fillStyle = "#3a2716"; g.fillRect(px - 1.8, py - 9, 3.6, 10); });
  poly(g, [[-14, -9], [0, -2], [14, -9], [0, -16]], "#5a422c");
  poly(g, [[-13, -10], [0, -3], [0, -17], [-13, -24]], "#4a3524");
  poly(g, [[13, -10], [0, -3], [0, -17], [13, -24]], "#5c4230");
  g.fillStyle = "#17120e"; g.beginPath(); g.ellipse(-7, -15, 3.6, 4.2, 0, 0, TAU); g.fill();
  poly(g, [[-16, -24], [0, -16], [16, -24], [0, -34]], "#8a6a2a");
  poly(g, [[-16, -24], [0, -16], [0, -34]], "#b08b3f");
  poly(g, [[-13, -8], [-6, -4], [-18, 3], [-24, -1]], "#6b4a2c");
  g.save(); g.globalAlpha = 0.4; g.strokeStyle = "#3a2716"; g.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-13 - i * 2.6, -8 + i * 2.6); g.lineTo(-7 - i * 2.6, -4 + i * 2.7); g.stroke(); }
  g.restore();
  g.restore();
}
export function eBruecke(g, X, Y, dir) {
  const S = dir === "y" ? [-HW, HH] : [HW, HH];
  g.save(); g.translate(X, Y);
  poly(g, [[0, -HH], [HW, 0], [0, HH], [-HW, 0]], "#5c4630");
  g.save(); g.globalAlpha = 0.45; g.strokeStyle = "#3a2716"; g.lineWidth = 1.3;
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.moveTo(-S[0] * 0.5 + i * (S[0] * 0.2), -S[1] * 0.5 + i * (S[1] * 0.2));
    g.lineTo(S[0] * 0.5 + i * (S[0] * 0.2), S[1] * 0.5 + i * (S[1] * 0.2));
    g.stroke();
  }
  g.restore();
  [-1, 1].forEach(seite => {
    const ox2 = seite * (dir === "y" ? HW * 0.44 : HW * 0.44), oy2 = seite * (dir === "y" ? HH * 0.44 : -HH * 0.44);
    [-0.34, 0.34].forEach(fk => {
      const px = ox2 + fk * S[0], py = oy2 + fk * S[1];
      poly(g, [[px - 2, py], [px - 2, py - 15], [px + 2, py - 15], [px + 2, py]], "#4a3524");
    });
    g.strokeStyle = "#6b4a2c"; g.lineWidth = 2.6; g.lineCap = "round";
    g.beginPath();
    g.moveTo(ox2 - 0.34 * S[0], oy2 - 0.34 * S[1] - 12);
    g.lineTo(ox2 + 0.34 * S[0], oy2 + 0.34 * S[1] - 12);
    g.stroke();
  });
  g.restore();
}
export function eTrog(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 1, 3, 16, 7, 0.36);
  poly(g, [[-16, -4], [0, 3], [16, -4], [0, -11]], "#5a422c");
  poly(g, [[-14, -4], [0, 2], [14, -4], [0, -10]], "#2a3b42");
  g.save(); g.globalAlpha = 0.55; g.fillStyle = "#4f8ba6";
  poly(g, [[-11, -4], [0, 1], [11, -4], [0, -8]], "#4f8ba6"); g.restore();
  poly(g, [[-16, -4], [0, 3], [0, 7], [-16, 0]], "#3a2716");
  poly(g, [[16, -4], [0, 3], [0, 7], [16, 0]], "#4a3524");
  g.restore();
}
export function eKuh(g, X, Y, phase, spiegel, flash, laeuft) {
  const takt = phase * 2.1;
  const bob = laeuft ? Math.abs(Math.sin(takt)) * 1.7 : 0;
  const grasen = !laeuft ? Math.max(0, Math.sin(phase * 0.5)) : 0;
  const kau = Math.sin(phase * 2.6) * 1.3;
  g.save(); g.translate(X, Y); g.scale(spiegel < 0 ? -1 : 1, 1);
  schattenE(g, 0, 2, 17 - bob * 0.5, 7 - bob * 0.2, 0.4);
  g.translate(0, -bob);
  const bein = (hx, hy, ph) => {
    const w = laeuft ? Math.sin(takt + ph) * 0.42 : 0;
    g.save(); g.translate(hx, hy); g.rotate(w);
    g.strokeStyle = "#3d3a36"; g.lineWidth = 3.4; g.lineCap = "round";
    g.beginPath(); g.moveTo(0, 0); g.lineTo(laeuft ? Math.sin(takt + ph) * 1.5 : 0.6, 11 + bob); g.stroke();
    g.fillStyle = "#2a2724";
    g.beginPath(); g.ellipse(laeuft ? Math.sin(takt + ph) * 1.5 : 0.6, 11.6 + bob, 2.2, 1.4, 0, 0, TAU); g.fill();
    g.restore();
  };
  bein(-8, -12, 0); bein(10, -12, Math.PI);
  g.fillStyle = flash ? "#f4e3d8" : "#e8e2d0";
  g.beginPath(); g.ellipse(0, -19, 16, 10, 0, 0, TAU); g.fill();
  g.fillStyle = flash ? "#c98f7a" : "#6b4a2c";
  g.beginPath(); g.ellipse(-6, -22, 6.5, 4.4, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(6, -16, 5, 3.4, 0, 0, TAU); g.fill();
  g.save(); g.globalAlpha = 0.18; g.fillStyle = "#000";
  g.beginPath(); g.ellipse(2, -14, 14, 5, 0, 0, TAU); g.fill(); g.restore();
  bein(-3, -12, Math.PI); bein(6, -12, 0);
  const sw = Math.sin(phase * 1.3) * 3;
  g.strokeStyle = "#d5cdb8"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-15, -22); g.quadraticCurveTo(-21 + sw, -17, -19 + sw, -8); g.stroke();
  g.fillStyle = "#6b4a2c"; g.beginPath(); g.arc(-19 + sw, -7, 2, 0, TAU); g.fill();
  g.save(); g.translate(15 + grasen * 2, -22 + kau + grasen * 9);
  g.rotate(grasen * 0.5);
  g.fillStyle = flash ? "#f4e3d8" : "#e8e2d0";
  g.beginPath(); g.ellipse(0, 0, 8, 6.4, 0, 0, TAU); g.fill();
  g.fillStyle = "#c9b9a2"; g.beginPath(); g.ellipse(5, 2.4, 4, 3.2, 0, 0, TAU); g.fill();
  g.fillStyle = "#2a1f16";
  g.beginPath(); g.arc(4, 1.4, 0.8, 0, TAU); g.fill();
  g.beginPath(); g.arc(6.4, 2.6, 0.8, 0, TAU); g.fill();
  g.beginPath(); g.arc(1.6, -2.2, 1.1, 0, TAU); g.fill();
  poly(g, [[-3, -5], [-6, -11], [-1, -7]], "#d8cfbb");
  poly(g, [[3, -5], [7, -10], [3, -7]], "#d8cfbb");
  g.fillStyle = "#6b4a2c";
  g.beginPath(); g.ellipse(-6, -1, 3, 2.2, 0.4, 0, TAU); g.fill();
  g.restore();
  g.restore();
}
export function eEi(g, X, Y, t) {
  const pul = 0.5 + 0.5 * Math.sin(t / 500);
  g.save(); g.translate(X, Y);
  g.fillStyle = "rgba(10,9,7,.4)";
  g.beginPath(); g.ellipse(0, 4, 7, 3, 0, 0, TAU); g.fill();
  g.save(); g.globalAlpha = 0.18 + 0.16 * pul; g.fillStyle = "#f0e7d6";
  g.beginPath(); g.ellipse(0, 1, 13, 7, 0, 0, TAU); g.fill(); g.restore();
  g.fillStyle = "#f3ead6";
  g.beginPath(); g.ellipse(0, -1, 5.2, 6.8, 0, 0, TAU); g.fill();
  g.fillStyle = "#fffaf0";
  g.beginPath(); g.ellipse(-1.6, -3, 2, 2.6, -0.3, 0, TAU); g.fill();
  g.strokeStyle = "rgba(140,124,96,.6)"; g.lineWidth = 1;
  g.beginPath(); g.ellipse(0, -1, 5.2, 6.8, 0, 0, TAU); g.stroke();
  g.restore();
}
export function eHuhn(g, X, Y, phase, spiegel, laeuft) {
  const takt = phase * 3.4;
  const peck = !laeuft && Math.sin(phase * 3) > 0.6 ? 3 : 0;
  const bob = laeuft ? Math.abs(Math.sin(takt)) * 1.2 : 0;
  g.save(); g.translate(X, Y); g.scale(spiegel < 0 ? -1 : 1, 1);
  schattenE(g, 0, 1, 6, 2.6, 0.3);
  g.translate(0, -bob);
  g.strokeStyle = "#c9a24a"; g.lineWidth = 1.3; g.lineCap = "round";
  const sw = laeuft ? Math.sin(takt) * 2 : 0;
  g.beginPath();
  g.moveTo(-1, -3); g.lineTo(-2 + sw, 0 + bob);
  g.moveTo(2, -3); g.lineTo(3 - sw, 0 + bob);
  g.stroke();
  g.fillStyle = "#e8e2d0"; g.beginPath(); g.ellipse(0, -7, 6, 4.6, 0, 0, TAU); g.fill();
  g.fillStyle = "#d5cdb8"; g.beginPath(); g.ellipse(-2, -7, 3.4, 3, 0, 0, TAU); g.fill();
  g.fillStyle = "#e8e2d0"; g.beginPath(); g.arc(4.4, -11 + peck, 3, 0, TAU); g.fill();
  g.fillStyle = "#a8483c"; g.beginPath(); g.arc(4, -13.6 + peck, 1.4, 0, TAU); g.fill();
  g.fillStyle = "#c9a24a"; poly(g, [[6.6, -11 + peck], [9.6, -10 + peck], [6.6, -9.4 + peck]], "#c9a24a");
  g.fillStyle = "#2a1f16"; g.beginPath(); g.arc(5.2, -11.4 + peck, 0.7, 0, TAU); g.fill();
  g.restore();
}
export function eHaus(g, X, Y, art, kamin) {
  const D = DACH[art] || DACH.gras;
  g.save(); g.translate(X, Y);
  schattenE(g, 3, 12, 32, 14, 0.45);
  poly(g, [[-26, 0], [0, 14], [0, -14], [-26, -28]], "#3a2b1e");
  poly(g, [[26, 0], [0, 14], [0, -14], [26, -28]], "#4d3927");
  linie(g, [[-26, -6], [0, 8]], "#2b2016", 1.2, 0.7);
  linie(g, [[-26, -14], [0, 0]], "#2b2016", 1.2, 0.7);
  linie(g, [[26, -6], [0, 8]], "#3b2b1c", 1.2, 0.7);
  linie(g, [[26, -14], [0, 0]], "#3b2b1c", 1.2, 0.7);
  poly(g, [[-16, -3], [-7, 2], [-7, -11], [-16, -16]], "#241a12");
  poly(g, [[8, -6], [16, -10], [16, -20], [8, -16]], "#f0a848");
  const gr = g.createRadialGradient(12, -13, 0, 12, -13, 34);
  gr.addColorStop(0, "rgba(255,190,110,.24)"); gr.addColorStop(1, "rgba(255,170,80,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(12, -13, 34, 0, TAU); g.fill();
  poly(g, [[-30, -28], [0, -12], [0, -58]], D.d1);
  poly(g, [[30, -28], [0, -12], [0, -58]], D.d2);
  linie(g, [[0, -58], [0, -12]], D.first, 1.6, 0.55);
  g.strokeStyle = D.kante; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-30, -28); g.lineTo(0, -12); g.lineTo(30, -28); g.stroke();
  if (kamin) eKamin(g, -18, -24);
  g.restore();
}
export function eSchmiede(g, X, Y, t) {
  g.save(); g.translate(X, Y);
  schattenE(g, 4, 14, 40, 17, 0.5);
  const glut = g.createRadialGradient(0, -20, 0, 0, -20, 34);
  glut.addColorStop(0, "rgba(255,185,92,.5)"); glut.addColorStop(0.6, "rgba(240,135,44,.28)"); glut.addColorStop(1, "rgba(240,135,44,0)");
  g.fillStyle = glut; g.beginPath(); g.arc(0, -20, 34, 0, TAU); g.fill();
  poly(g, [[-32, 2], [0, 19], [0, -13], [-32, -30]], "#4b4740");
  poly(g, [[32, 2], [0, 19], [0, -13], [32, -30]], "#5c574e");
  linie(g, [[-32, -8], [0, 9]], "#3a372f", 1.3, 0.8);
  linie(g, [[-32, -19], [0, -2]], "#3a372f", 1.3, 0.8);
  linie(g, [[32, -8], [0, 9]], "#48443c", 1.3, 0.8);
  linie(g, [[32, -19], [0, -2]], "#48443c", 1.3, 0.8);
  poly(g, [[-22, -2], [-4, 8], [-4, -8], [-22, -18]], "#1a1410");
  const p = 0.72 + 0.28 * Math.sin((t || 0) / 300);
  g.save(); g.globalAlpha = 0.85 * p; poly(g, [[-20, -3], [-6, 5], [-6, -4], [-20, -12]], "#f0872c"); g.restore();
  poly(g, [[-36, -30], [0, -12], [0, -62]], "#33302a");
  poly(g, [[36, -30], [0, -12], [0, -62]], "#413d35");
  g.strokeStyle = "#211f1a"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-36, -30); g.lineTo(0, -12); g.lineTo(36, -30); g.stroke();
  poly(g, [[14, -44], [22, -48], [22, -68], [14, -64]], "#5a544a");
  poly(g, [[14, -64], [22, -68], [18, -70], [10, -66]], "#6d665a");
  g.save(); g.globalAlpha = 0.45 * p; g.fillStyle = "#f0872c";
  g.beginPath(); g.arc(16, -74, 6, 0, TAU); g.fill(); g.restore();
  g.save(); g.translate(30, 10);
  poly(g, [[-9, 0], [9, 0], [6, -5], [-6, -5]], "#4a4a4a");
  poly(g, [[-4, -5], [4, -5], [3, -11], [-3, -11]], "#5c5c5c");
  poly(g, [[-11, -11], [7, -11], [11, -15], [-7, -15]], "#6e6e6e");
  g.restore();
  g.restore();
}
export function eOfen(g, X, Y, t) {
  const p = 0.6 + 0.4 * Math.sin((t || 0) / 280);
  const fk = ((t || 0) % 2500) / 2500, fk2 = (((t || 0) + 900) % 3200) / 3200;
  g.save(); g.translate(X, Y);
  schattenE(g, 4, 13, 34, 15, 0.5);
  const glut = g.createRadialGradient(0, -26, 0, 0, -26, 30);
  glut.addColorStop(0, "rgba(255,185,92," + (0.45 * p) + ")");
  glut.addColorStop(0.6, "rgba(240,135,44,.2)");
  glut.addColorStop(1, "rgba(240,135,44,0)");
  g.fillStyle = glut; g.beginPath(); g.arc(0, -26, 30, 0, TAU); g.fill();
  poly(g, [[-26, 2], [0, 16], [0, -12], [-26, -26]], "#4a453c");
  poly(g, [[26, 2], [0, 16], [0, -12], [26, -26]], "#5b554a");
  linie(g, [[-26, -8], [0, 6]], "#3a352e", 1.3, 0.8);
  linie(g, [[-26, -17], [0, -3]], "#3a352e", 1.3, 0.8);
  linie(g, [[26, -8], [0, 6]], "#48433b", 1.3, 0.8);
  linie(g, [[26, -17], [0, -3]], "#48433b", 1.3, 0.8);
  poly(g, [[-18, -2], [-6, 5], [-6, -4], [-18, -11]], "#17120e");
  g.save(); g.globalAlpha = 0.9 * p; poly(g, [[-16, -3], [-8, 2], [-8, -3], [-16, -8]], "#f0872c"); g.restore();
  poly(g, [[-12, -26], [0, -19], [0, -62], [-9, -67]], "#3f3a32");
  poly(g, [[12, -26], [0, -19], [0, -62], [9, -67]], "#4e483e");
  g.strokeStyle = "#2a261f"; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(-12, -26); g.lineTo(0, -19); g.lineTo(12, -26); g.stroke();
  poly(g, [[-9, -67], [0, -62], [9, -67], [0, -72]], "#6a6357");
  g.save(); g.globalAlpha = 0.8 * p; g.fillStyle = "#ffb95c";
  g.beginPath(); g.ellipse(0, -67, 6.5, 2.8, 0, 0, TAU); g.fill(); g.restore();
  g.save(); g.globalAlpha = 0.45 * (1 - fk); g.fillStyle = "#f0872c";
  g.beginPath(); g.arc(1 + fk * 4, -70 - fk * 26, 4.5 * (1 - fk * 0.6), 0, TAU); g.fill();
  g.globalAlpha = 0.55 * (1 - fk2); g.fillStyle = "#ffb95c";
  g.beginPath(); g.arc(-2 + fk2 * 5, -70 - fk2 * 24, 3 * (1 - fk2 * 0.6), 0, TAU); g.fill(); g.restore();
  g.save(); g.translate(-28, 10);
  schattenE(g, 0, 2, 10, 4, 0.4);
  poly(g, [[-8, 1], [-5, -6], [2, -7], [7, -2], [4, 3], [-4, 4]], "#221f1e");
  poly(g, [[-5, -6], [2, -7], [3, -2], [-3, -1]], "#3a3634");
  g.save(); g.globalAlpha = 0.8; linie(g, [[-2, -4], [0, -2]], "#f0872c", 1.3); g.restore();
  g.restore();
  g.save(); g.translate(26, 4);
  poly(g, [[-9, 0], [2, -4], [9, 0], [2, 5]], "#6b4a2c");
  poly(g, [[-9, 0], [2, -4], [2, -1], [-9, 3]], "#8a6a3a");
  g.restore();
  g.restore();
}
export function eWerkstatt(g, X, Y, t) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 13, 34, 16, 0.5);
  // Holzhaus-Körper (zwei iso-Seiten)
  poly(g, [[-26, 2], [0, 15], [0, -14], [-26, -28]], "#5a4126");
  poly(g, [[26, 2], [0, 15], [0, -14], [26, -28]], "#6b4f2f");
  linie(g, [[-26, -9], [0, 5]], "#3f2d18", 1.2, 0.8);
  linie(g, [[-26, -19], [0, -5]], "#3f2d18", 1.2, 0.8);
  linie(g, [[26, -9], [0, 5]], "#4c391f", 1.2, 0.8);
  linie(g, [[26, -19], [0, -5]], "#4c391f", 1.2, 0.8);
  // dunkle Türöffnung mit warmem Licht
  poly(g, [[-16, -3], [-4, 4], [-4, -9], [-16, -16]], "#1c140c");
  g.save(); g.globalAlpha = 0.5 + 0.3 * Math.sin((t || 0) / 420); poly(g, [[-14, -4], [-6, 0], [-6, -6], [-14, -11]], "#d99b52"); g.restore();
  // Dach
  poly(g, [[-30, -26], [0, -12], [0, -46], [-30, -40]], "#7a4a26");
  poly(g, [[30, -26], [0, -12], [0, -46], [30, -40]], "#8a5a30");
  g.strokeStyle = "#2a1c10"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-30, -26); g.lineTo(0, -12); g.lineTo(30, -26); g.stroke();
  g.beginPath(); g.moveTo(0, -12); g.lineTo(0, -46); g.stroke();
  // Gerbrahmen mit gespannter Haut (rechts vorne)
  g.save(); g.translate(30, 8);
  linie(g, [[-10, 1], [-10, -20]], "#3f2d18", 2.4);
  linie(g, [[6, 3], [6, -18]], "#3f2d18", 2.4);
  poly(g, [[-8, -3], [4, -1], [4, -15], [-8, -17]], "#c79a6a");
  linie(g, [[-8, -3], [4, -1]], "#a06f42", 1, 0.7);
  linie(g, [[-8, -10], [4, -8]], "#a06f42", 1, 0.6);
  g.restore();
  g.restore();
}
export function eSperrtor(g, X, Y, t, offen) {
  g.save(); g.translate(X, Y);
  schattenE(g, 0, 12, 34, 15, 0.5);
  const p = 0.6 + 0.4 * Math.sin((t || 0) / 400);
  const glut = g.createRadialGradient(0, -20, 0, 0, -20, 32);
  glut.addColorStop(0, "rgba(240,135,44," + (offen ? 0.55 : 0.3) * p + ")");
  glut.addColorStop(1, "rgba(240,135,44,0)");
  g.fillStyle = glut; g.beginPath(); g.arc(0, -20, 32, 0, TAU); g.fill();
  // zwei Basaltpfeiler + Sturz
  poly(g, [[-26, 6], [-14, 12], [-14, -34], [-26, -40]], "#2b2622");
  poly(g, [[-14, 12], [-14, -34], [-8, -37], [-8, 9]], "#3a342e");
  poly(g, [[26, 6], [14, 12], [14, -34], [26, -40]], "#211d1a");
  poly(g, [[14, 12], [14, -34], [8, -37], [8, 9]], "#2f2a25");
  poly(g, [[-26, -40], [-8, -37], [8, -37], [26, -40], [16, -49], [-16, -49]], "#3a332c");
  poly(g, [[-16, -49], [16, -49], [10, -54], [-10, -54]], "#4a4139");
  if (offen) {
    g.save(); g.globalAlpha = 0.55 * p; g.fillStyle = "#f0872c";
    g.beginPath(); g.moveTo(-8, 9); g.lineTo(8, 9); g.lineTo(8, -37); g.lineTo(-8, -37); g.closePath(); g.fill(); g.restore();
  } else {
    poly(g, [[-8, 9], [8, 9], [8, -37], [-8, -37]], "#191411");
    // schwebendes Vorhängeschloss
    const sy = -14 + Math.sin((t || 0) / 520) * 2;
    g.save(); g.translate(0, sy);
    g.strokeStyle = "#c9ccd2"; g.lineWidth = 2.6; g.lineCap = "round";
    g.beginPath(); g.arc(0, -5, 5, Math.PI, 0); g.stroke();
    g.fillStyle = "#e0a24a"; if (g.roundRect) { g.beginPath(); g.roundRect(-7, -3, 14, 12, 2); g.fill(); } else g.fillRect(-7, -3, 14, 12);
    g.fillStyle = "#7a4a12"; g.beginPath(); g.arc(0, 3, 1.7, 0, TAU); g.fill();
    g.restore();
  }
  g.restore();
}
export function eGlutgeist(g, X, Y, t, blitz) {
  const p = 0.6 + 0.4 * Math.sin((t || 0) / 260);
  const hop = Math.sin((t || 0) / 300) * 3;
  schattenE(g, X, Y + 3, 15, 6, 0.4);
  g.save(); g.translate(X, Y - hop);
  const glow = g.createRadialGradient(0, -10, 0, 0, -10, 28);
  glow.addColorStop(0, "rgba(255,150,50," + (0.5 * p) + ")");
  glow.addColorStop(1, "rgba(255,120,40,0)");
  g.fillStyle = glow; g.beginPath(); g.arc(0, -10, 28, 0, TAU); g.fill();
  // Flammen-Hörner
  poly(g, [[-9, -16], [-5, -28], [-2, -17]], "#f0872c");
  poly(g, [[9, -16], [5, -29], [2, -17]], "#ffb95c");
  poly(g, [[0, -18], [-2, -30], [3, -18]], "#e0574a");
  // Körper: Basalt mit Glutkern
  const body = g.createRadialGradient(-2, -13, 2, 0, -9, 16);
  body.addColorStop(0, blitz ? "#fff2d0" : "#ffcf7a");
  body.addColorStop(0.5, "#f0872c");
  body.addColorStop(1, "#4a1808");
  g.fillStyle = body; g.beginPath(); g.arc(0, -10, 13, 0, TAU); g.fill();
  // Glut-Risse
  g.strokeStyle = "rgba(255,205,122," + (0.7 * p) + ")"; g.lineWidth = 1.2; g.lineCap = "round";
  g.beginPath(); g.moveTo(-5, -15); g.lineTo(-2, -9); g.lineTo(-6, -4); g.moveTo(6, -14); g.lineTo(3, -9); g.stroke();
  // Augen
  g.fillStyle = "#2a0f06"; g.beginPath(); g.arc(-4, -11, 2, 0, TAU); g.arc(4, -11, 2, 0, TAU); g.fill();
  g.fillStyle = "#fff2d0"; g.beginPath(); g.arc(-3.3, -11.7, 0.8, 0, TAU); g.arc(4.7, -11.7, 0.8, 0, TAU); g.fill();
  // Glutfüße
  g.fillStyle = "#7a2d10"; g.beginPath(); g.ellipse(-5, 2, 3.2, 2, 0, 0, TAU); g.ellipse(5, 2, 3.2, 2, 0, 0, TAU); g.fill();
  g.restore();
}
export function eAschling(g, X, Y, t, blitz) {
  const p = 0.5 + 0.5 * Math.sin((t || 0) / 200);
  const hop = Math.abs(Math.sin((t || 0) / 160)) * 4;
  schattenE(g, X, Y + 2, 9, 4, 0.4);
  g.save(); g.translate(X, Y - hop);
  const glow = g.createRadialGradient(0, -6, 0, 0, -6, 16);
  glow.addColorStop(0, "rgba(255,120,40," + (0.42 * p) + ")");
  glow.addColorStop(1, "rgba(255,120,40,0)");
  g.fillStyle = glow; g.beginPath(); g.arc(0, -6, 16, 0, TAU); g.fill();
  g.fillStyle = blitz ? "#c98d6a" : "#2b241f";
  g.beginPath(); g.arc(0, -6, 8, 0, TAU); g.fill();
  g.strokeStyle = "rgba(240,135,44," + (0.75 * p) + ")"; g.lineWidth = 1.4; g.lineCap = "round";
  g.beginPath(); g.moveTo(-4, -8); g.lineTo(-1, -5); g.moveTo(3, -9); g.lineTo(1, -5); g.lineTo(4, -3); g.stroke();
  g.fillStyle = "#ffcf7a"; g.beginPath(); g.arc(-2.6, -7, 1.4, 0, TAU); g.arc(2.6, -7, 1.4, 0, TAU); g.fill();
  g.restore();
}
export function eWappen(g, X, Y, t, art) {
  const hoehe = art === "schmiede" ? -104 : art === "koehlerei" ? -76 : art === "haendler" ? -96 : art === "werkstatt" ? -90 : -92;
  const r = art === "schmiede" ? 17 : art === "koehlerei" ? 14 : 15;
  const schweben = Math.sin((t || 0) / 510) * 5;
  const glut = 0.55 + 0.45 * Math.sin((t || 0) / 400);
  g.save(); g.translate(X, Y + hoehe + schweben);
  g.save(); g.globalAlpha = 0.18; g.fillStyle = "#f0872c";
  g.beginPath(); g.ellipse(0, r + 9, r * 0.53, 3, 0, 0, TAU); g.fill(); g.restore();
  poly(g, [[0, r + 1], [-r * 0.32, r - 6], [r * 0.32, r - 6]], "#e6bc52");
  g.fillStyle = "#1c1611"; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  g.strokeStyle = "#e6bc52"; g.lineWidth = art === "schmiede" ? 2.4 : 2.2; g.stroke();
  g.save(); g.globalAlpha = 0.7; g.strokeStyle = "#8a6a2a"; g.lineWidth = 1;
  g.beginPath(); g.arc(0, 0, r - 4, 0, TAU); g.stroke(); g.restore();
  if (art === "schmiede") {
    g.save(); g.rotate(-0.558);
    g.fillStyle = "#c9a24a"; g.beginPath(); g.roundRect ? g.roundRect(-1.6, -2, 3.2, 13, 1.2) : g.rect(-1.6, -2, 3.2, 13); g.fill();
    poly(g, [[-7, -8], [7, -8], [8, -3], [-8, -3]], "#e6bc52");
    poly(g, [[-7, -8], [0, -8], [0, -3], [-8, -3]], "#f3d689");
    g.restore();
    g.save(); g.globalAlpha = 0.85 * glut; g.strokeStyle = "#f0872c"; g.lineWidth = 2; g.lineCap = "round";
    g.beginPath(); g.moveTo(-9, 9); g.quadraticCurveTo(0, 13, 9, 9); g.stroke(); g.restore();
  } else if (art === "koehlerei") {
    // Erdmeiler im Wappen: Kegel mit gluehendem Luftloch und Rauchfaehnchen
    poly(g, [[-7, 6], [0, -7], [7, 6]], "#c9a24a");
    poly(g, [[0, -7], [7, 6], [1, 6]], "#e6bc52");
    g.save(); g.globalAlpha = 0.5 + 0.5 * glut; g.fillStyle = "#f0872c";
    g.beginPath(); g.ellipse(-1, 2.5, 2, 1.5, 0, 0, TAU); g.fill(); g.restore();
    g.save(); g.globalAlpha = 0.45; g.strokeStyle = "#b3a898"; g.lineWidth = 1.5; g.lineCap = "round";
    g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(-3, -11, 0, -13); g.stroke(); g.restore();
  } else if (art === "haendler") {
    // Münze mit Prägung
    g.fillStyle = "#e6bc52"; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill();
    g.strokeStyle = "#8a6a2a"; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.stroke();
    g.fillStyle = "#8a6a2a"; g.font = "bold 9px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("S", 0, 0.5);
  } else if (art === "werkstatt") {
    // Nähnadel mit Öhr + goldener Fadenschlaufe
    g.save(); g.strokeStyle = "#b9bec6"; g.lineWidth = 2.1; g.lineCap = "round";
    g.beginPath(); g.moveTo(-6, 7); g.lineTo(6, -6); g.stroke();
    g.fillStyle = "#e9edf2"; g.beginPath(); g.arc(6, -6, 1.5, 0, TAU); g.fill();
    g.fillStyle = "#1c1611"; g.beginPath(); g.arc(5.4, -5.2, 1, 0, TAU); g.fill();
    g.restore();
    g.save(); g.globalAlpha = 0.55 + 0.45 * glut; g.strokeStyle = "#e6bc52"; g.lineWidth = 1.6; g.lineCap = "round";
    g.beginPath(); g.moveTo(5.4, -5.2); g.quadraticCurveTo(-2, -9, -6, -4); g.quadraticCurveTo(-9, 0, -5, 2); g.stroke();
    g.restore();
  } else {
    g.save(); g.globalAlpha = 0.6 + 0.4 * glut; g.fillStyle = "#f0872c";
    g.beginPath();
    g.moveTo(0, -8);
    g.quadraticCurveTo(6, -2, 3, 2);
    g.quadraticCurveTo(2, -2, -1, -3);
    g.quadraticCurveTo(1, 2, -3, 4);
    g.quadraticCurveTo(-9, 1, -7, -5);
    g.quadraticCurveTo(-5, -3, -4, -4);
    g.quadraticCurveTo(-5, -7, 0, -8);
    g.closePath(); g.fill(); g.restore();
  }
  g.restore();
}
// Moorunke: gedrungene Riesenkroete, hockt und atmet, bei Verfolgung leichter Huepfer
export function eUnke(g, X, Y, t, sp, blitz, laeuft) {
  const puls = Math.sin(t / 520);
  const hopf = laeuft ? Math.abs(Math.sin(t / 190)) * 5 : 0;
  schattenE(g, X, Y + 3, 17 - hopf * 0.5, 7, 0.42);
  g.save(); g.translate(X, Y - hopf); g.scale(sp || 1, 1);
  g.fillStyle = "#4e6b39";
  g.beginPath(); g.ellipse(-11, -4, 7, 5.4, -0.35, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(11, -4, 7, 5.4, 0.35, 0, TAU); g.fill();
  g.fillStyle = blitz ? "#c98d6a" : "#5f8546";
  g.beginPath(); g.ellipse(0, -9 - puls * 0.8, 16, 11 + puls * 0.8, 0, 0, TAU); g.fill();
  g.fillStyle = "#6f9a52";
  g.beginPath(); g.ellipse(-2, -12, 12.5, 7.5, 0, 0, TAU); g.fill();
  g.fillStyle = "#47632f"; g.globalAlpha = 0.85;
  for (const [wx2, wy2, rr] of [[-8, -13, 2], [-1, -16, 1.7], [6, -12, 2.2], [3, -7, 1.5], [-6, -6, 1.6]]) {
    g.beginPath(); g.ellipse(wx2, wy2, rr, rr * 0.72, 0, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = "#cbc487";
  g.beginPath(); g.ellipse(0, -3.5, 11, 4.6, 0, 0, TAU); g.fill();
  g.fillStyle = "#6f9a52";
  g.beginPath(); g.ellipse(0, -17, 11.5, 7.5, 0, 0, TAU); g.fill();
  g.strokeStyle = "#33461f"; g.lineWidth = 1.6; g.lineCap = "round";
  g.beginPath(); g.moveTo(-8, -15.5); g.quadraticCurveTo(0, -12.6, 8, -15.5); g.stroke();
  for (const ex of [-6, 6]) {
    g.fillStyle = "#7fae5d";
    g.beginPath(); g.ellipse(ex, -23, 4.6, 4.2, 0, 0, TAU); g.fill();
    g.fillStyle = "#e8d86a";
    g.beginPath(); g.ellipse(ex, -23.4, 3.1, 2.9, 0, 0, TAU); g.fill();
    g.fillStyle = "#17200f";
    g.beginPath(); g.ellipse(ex, -23.4, 1.1, 2.5, 0, 0, TAU); g.fill();
  }
  g.fillStyle = "#4e6b39";
  g.beginPath(); g.ellipse(-8, 0, 4.6, 2.6, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(8, 0, 4.6, 2.6, 0, 0, TAU); g.fill();
  g.restore();
}
// Irrlicht: schwebende Sumpfflamme mit Halo und Funkenschweif
export function eIrrlicht(g, X, Y, t, blitz) {
  const schweb = Math.sin(t / 640) * 6;
  const cy = Y - 30 + schweb;
  g.save();
  const gl = g.createRadialGradient(X, cy, 2, X, cy, 30);
  gl.addColorStop(0, blitz ? "rgba(255,220,180,.95)" : "rgba(226,244,150,.85)");
  gl.addColorStop(0.35, "rgba(150,196,92,.32)");
  gl.addColorStop(1, "rgba(120,170,80,0)");
  g.fillStyle = gl; g.beginPath(); g.arc(X, cy, 30, 0, TAU); g.fill();
  g.fillStyle = blitz ? "#ffe9c2" : "#eaf7a8";
  g.beginPath(); g.ellipse(X, cy, 6.5, 8 + Math.sin(t / 300) * 1.2, 0, 0, TAU); g.fill();
  g.fillStyle = "#ffffff"; g.globalAlpha = 0.8;
  g.beginPath(); g.ellipse(X - 1.5, cy - 2, 2.6, 3.2, 0, 0, TAU); g.fill();
  g.globalAlpha = 1;
  for (let k = 0; k < 3; k++) {
    const p = (t / 900 + k / 3) % 1;
    g.globalAlpha = 0.5 * (1 - p);
    g.fillStyle = "#cfe37a";
    g.beginPath(); g.arc(X + Math.sin((t / 500) + k * 2) * 11, cy + 8 + p * 20, 2.2 - p * 1.4, 0, TAU); g.fill();
  }
  g.globalAlpha = 0.28; g.fillStyle = "#9ac05a";
  g.beginPath(); g.ellipse(X, Y + 2, 13, 5, 0, 0, TAU); g.fill();
  g.restore();
}
// Fischplatz: Ringe auf dem Wasser, aufsteigende Blasen, hin und wieder ein Flossenschlag
export function eFischplatz(g, X, Y, t, r) {
  const ph = (t / 1000 + r * 4);
  g.save(); g.translate(X, Y + 4);
  for (let k = 0; k < 3; k++) {
    const p = ((ph + k / 3) % 1);
    g.globalAlpha = 0.42 * (1 - p);
    g.strokeStyle = "#cfe8f0"; g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(0, 0, 4 + p * 20, 2 + p * 9, 0, 0, TAU); g.stroke();
  }
  g.globalAlpha = 0.5; g.fillStyle = "#d8eef5";
  for (let k = 0; k < 3; k++) {
    const p = ((ph * 0.7 + k * 0.37) % 1);
    g.beginPath(); g.arc(-6 + k * 6, -p * 7, 1.5 - p * 0.7, 0, TAU); g.fill();
  }
  const sprung = Math.sin(ph * 2.4);
  if (sprung > 0.93) {
    g.globalAlpha = 0.9; g.fillStyle = "#7d9aa6";
    g.beginPath(); g.ellipse(5, -7, 5.5, 2.4, -0.5, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(9.5, -8.5); g.lineTo(13, -11); g.lineTo(12, -6.5); g.closePath(); g.fill();
  }
  g.restore();
}
export function eGegner(g, X, Y, t) {
  g.save(); g.translate(X, Y);
  schattenE(g, 0, 4, 20, 9, 0.45);
  const p = 0.5 + 0.5 * Math.sin((t || 0) / 620);
  g.save(); g.globalAlpha = 0.12 + 0.22 * p; g.fillStyle = "#7fb4d4";
  g.beginPath(); g.arc(0, -12, 24 * (1 + 0.22 * (1 - p)), 0, TAU); g.fill(); g.restore();
  g.strokeStyle = "#5f93b3"; g.lineWidth = 2.4; g.lineCap = "round";
  g.beginPath();
  g.moveTo(-14, -2); g.quadraticCurveTo(-20, 4, -24, 2);
  g.moveTo(14, -2); g.quadraticCurveTo(20, 4, 24, 2);
  g.moveTo(-9, -4); g.quadraticCurveTo(-13, 4, -18, 5);
  g.moveTo(9, -4); g.quadraticCurveTo(13, 4, 18, 5);
  g.stroke();
  g.fillStyle = "#4d7d99"; g.beginPath(); g.ellipse(0, -10, 16, 11, 0, 0, TAU); g.fill();
  g.fillStyle = "#8fc6de"; g.beginPath(); g.ellipse(-2, -13, 13, 8, 0, 0, TAU); g.fill();
  poly(g, [[-9, -19], [-6, -30], [-2, -19]], "#cdeaf6");
  poly(g, [[2, -20], [7, -33], [11, -18]], "#e4f4fb");
  g.save(); g.globalAlpha = 0.9; poly(g, [[-16, -14], [-22, -22], [-13, -19]], "#bfe4f2"); g.restore();
  g.fillStyle = "#0e1c24";
  g.beginPath(); g.arc(-6, -12, 2.4, 0, TAU); g.fill();
  g.beginPath(); g.arc(4, -13, 2.4, 0, TAU); g.fill();
  g.fillStyle = "#eaf7ff";
  g.beginPath(); g.arc(-5.4, -12.8, 0.8, 0, TAU); g.fill();
  g.beginPath(); g.arc(4.6, -13.8, 0.8, 0, TAU); g.fill();
  g.restore();
}
export function eMarkt(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 10, 32, 14, 0.45);
  poly(g, [[-26, -2], [0, 11], [26, -2], [0, -15]], "#4a3524");
  poly(g, [[-26, -2], [0, 11], [0, 6], [-26, -7]], "#33241a");
  poly(g, [[26, -2], [0, 11], [0, 6], [26, -7]], "#3d2c1f");
  linie(g, [[-24, -4], [-24, -34]], "#5a422c", 3);
  linie(g, [[24, -4], [24, -34]], "#5a422c", 3);
  poly(g, [[-30, -34], [0, -20], [30, -34], [0, -46]], "#8f3b32");
  poly(g, [[-30, -34], [0, -20], [0, -46]], "#a8483c");
  g.save(); g.globalAlpha = 0.85; g.strokeStyle = "#e8dcc2"; g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-19, -39); g.lineTo(-9, -25);
  g.moveTo(-8, -43); g.lineTo(2, -30);
  g.moveTo(3, -46); g.lineTo(13, -33);
  g.stroke(); g.restore();
  g.strokeStyle = "#5c241e"; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(-30, -34); g.lineTo(0, -20); g.lineTo(30, -34); g.stroke();
  g.save(); g.translate(-9, -4);
  poly(g, [[-8, 0], [0, 4], [8, 0], [0, -4]], "#7a5a3a");
  poly(g, [[-8, 0], [0, 4], [0, -3], [-8, -7]], "#5e4529");
  poly(g, [[8, 0], [0, 4], [0, -3], [8, -7]], "#6d5031");
  g.restore();
  g.fillStyle = "#c8922f"; g.beginPath(); g.ellipse(10, -2, 7, 4, 0, 0, TAU); g.fill();
  g.fillStyle = "#e6bc52"; g.beginPath(); g.ellipse(10, -4, 7, 4, 0, 0, TAU); g.fill();
  g.restore();
}
export function eBrunnen(g, X, Y) {
  g.save(); g.translate(X, Y);
  schattenE(g, 2, 8, 26, 12, 0.45);
  g.fillStyle = "#6a655c"; g.beginPath(); g.ellipse(0, 0, 22, 11, 0, 0, TAU); g.fill();
  g.fillStyle = "#5b564e";
  g.beginPath(); g.moveTo(-22, -8); g.lineTo(-22, 0); g.ellipse(0, 0, 22, 11, 0, Math.PI, 0, true); g.lineTo(22, -8); g.closePath(); g.fill();
  g.fillStyle = "#7d7768"; g.beginPath(); g.ellipse(0, -8, 22, 11, 0, 0, TAU); g.fill();
  g.fillStyle = "#1c2f38"; g.beginPath(); g.ellipse(0, -8, 15, 7.5, 0, 0, TAU); g.fill();
  g.save(); g.globalAlpha = 0.55; g.fillStyle = "#4f8ba6";
  g.beginPath(); g.ellipse(-3, -9, 7, 3, 0, 0, TAU); g.fill(); g.restore();
  poly(g, [[-15, -12], [-13, -44], [-10, -44], [-12, -12]], "#4a3524");
  poly(g, [[13, -12], [11, -44], [14, -44], [16, -12]], "#5a422c");
  poly(g, [[-20, -44], [1, -34], [22, -44], [1, -56]], "#4a5f34");
  poly(g, [[1, -34], [22, -44], [1, -56]], "#5d7442");
  poly(g, [[-2, -40], [4, -40], [4, -32], [-2, -32]], "#3c2b1c");
  linie(g, [[1, -34], [1, -26]], "#8a7a5e", 1.4);
  g.restore();
}
export function ePalisade(g, X, Y, wx, wy, richtung, verb) {
  const aeste = zaunAeste(verb, richtung);
  g.save(); g.translate(X, Y);
  for (const [ax, ay] of aeste) {
    poly(g, [[0, -15], [ax, ay - 15], [ax, ay - 9], [0, -9]], "#3f2c1c");
  }
  const stamm = (px, py, i) => {
    const h = 25 + h2(wx + i, wy, 200 + i) * 8;
    g.save(); g.translate(px, py);
    schattenE(g, 0, 2, 5.4, 2.4, 0.38);
    poly(g, [[-4.2, 2], [-4.2, -h], [0, -h - 6], [4.2, -h], [4.2, 2]], "#54391f");
    poly(g, [[0, -h - 6], [4.2, -h], [4.2, 2], [0, 2]], "#6f4e2b");
    linie(g, [[-2, -h * 0.62], [-2, -h * 0.24]], "#3a2716", 1, 0.7);
    g.restore();
  };
  aeste.forEach(([ax, ay], k) => {
    [0.34, 0.72].forEach((f, j) => stamm(ax * f, ay * f, k * 2 + j + 1));
  });
  stamm(0, 0, 0);
  g.restore();
}
export function eFigurDetail(g, X, Y, o) {
  const p = o.phase || 0, laeuft = !!o.laeuft;
  const s = laeuft ? Math.sin(p * 2.2) : 0;
  const s2 = laeuft ? Math.sin(p * 2.2 + Math.PI) : 0;
  const bob = laeuft ? Math.abs(Math.sin(p * 2.2)) * 2.6 : Math.sin(p * 0.6) * 0.6;
  const hinten = o.sy < -0.15;
  const spiegel = o.sx < -0.15 ? -1 : 1;
  const haut = o.haut || "#e0b487", haar = o.haar || "#9a8256";
  const rock = o.rock || "#6b4a2c", tuch = o.tuch || "#8a6a3a", leder = "#33251a";

  g.save(); g.translate(X, Y);
  g.save(); g.globalAlpha = 0.42; g.fillStyle = "#0d1009";
  g.beginPath(); g.ellipse(0, 3, 12 - bob * 0.6, 5.6 - bob * 0.3, 0, 0, TAU); g.fill(); g.restore();
  g.scale(spiegel, 1);
  g.translate(0, -bob);

  if (o.umhang) {
    g.fillStyle = o.umhang;
    g.beginPath();
    g.moveTo(-7, -26); g.quadraticCurveTo(-11 - s * 2, -14, -8 + s * 3, -1);
    g.lineTo(8 + s * 3, -1); g.quadraticCurveTo(11 - s * 2, -14, 7, -26);
    g.closePath(); g.fill();
    g.save(); g.globalAlpha = 0.25; g.fillStyle = "#000";
    g.beginPath(); g.moveTo(1, -26); g.quadraticCurveTo(9, -14, 8 + s * 3, -1); g.lineTo(1, -1); g.closePath(); g.fill(); g.restore();
  }

  const bein = (dx, farbe, stiefel) => {
    g.save(); g.translate(dx, -10);
    g.rotate(laeuft ? dx * 0.02 + (dx < 0 ? s : s2) * 0.34 : 0);
    g.fillStyle = farbe; g.fillRect(-2.6, 0, 5.2, 8);
    g.fillStyle = stiefel; g.fillRect(-3.2, 7, 6.4, 5);
    g.fillStyle = "#241a12"; g.fillRect(-3.4, 11, 7.2, 2);
    g.restore();
  };
  bein(-3.4, "#4c3a26", leder);
  bein(3.4, "#5a4530", leder);

  g.fillStyle = rock;
  g.beginPath();
  g.moveTo(-7.4, -10); g.quadraticCurveTo(0, -14, 7.4, -10);
  g.lineTo(6.4, -25); g.quadraticCurveTo(0, -28.5, -6.4, -25);
  g.closePath(); g.fill();
  g.save(); g.globalAlpha = 0.2; g.fillStyle = "#000";
  g.beginPath(); g.moveTo(1.6, -10); g.lineTo(7.4, -10); g.lineTo(6.4, -25); g.lineTo(1.6, -26); g.closePath(); g.fill(); g.restore();
  g.fillStyle = "#3a2a1a"; g.fillRect(-7.2, -15.4, 14.4, 3.2);
  g.fillStyle = "#c9a24a"; g.fillRect(-1.6, -15.2, 3.2, 3);
  // Schulterstück wie in grafik.js held(): Riegel von -26 bis -32
  poly(g, [[-8, -26], [8, -26], [7, -32], [-7, -32]], tuch);

  const arm = (dx, sw, vorne) => {
    g.save(); g.translate(dx, -23.4);
    g.rotate(laeuft ? sw * 0.5 : (vorne ? 0.06 : -0.06));
    g.fillStyle = vorne ? tuch : "#6f5636"; g.fillRect(-2.2, 0, 4.4, 9);
    g.fillStyle = haut; g.beginPath(); g.arc(0, 10.4, 2.4, 0, TAU); g.fill();
    g.restore();
  };
  arm(-7.2, s2, false);

  g.fillStyle = haut; g.beginPath(); g.arc(0, -31.2, 6.4, 0, TAU); g.fill();
  g.save(); g.globalAlpha = 0.16; g.fillStyle = "#000";
  g.beginPath(); g.arc(1.6, -31.2, 6.4, -1.2, 1.6); g.fill(); g.restore();
  if (!hinten) {
    g.fillStyle = "#2a1f16";
    g.beginPath(); g.arc(-2.2, -31.6, 0.95, 0, TAU); g.fill();
    g.beginPath(); g.arc(2.2, -31.6, 0.95, 0, TAU); g.fill();
    g.save(); g.globalAlpha = 0.5; g.strokeStyle = "#b08a63"; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(0, -31.4); g.lineTo(0.6, -29.4); g.stroke(); g.restore();
    g.save(); g.globalAlpha = 0.55; g.strokeStyle = "#8a5f47"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(-1.8, -28.2); g.quadraticCurveTo(0, -27.2, 1.8, -28.2); g.stroke(); g.restore();
  }
  g.fillStyle = haar;
  g.beginPath(); g.moveTo(-6.4, -32.6); g.quadraticCurveTo(0, -40, 6.4, -32.6);
  g.quadraticCurveTo(3.4, -35.4, 0, -35); g.quadraticCurveTo(-3.4, -35.4, -6.4, -32.6);
  g.closePath(); g.fill();
  if (hinten) { g.beginPath(); g.ellipse(0, -30.4, 6.4, 5.2, 0, Math.PI, TAU); g.fill(); }

  arm(7.2, s, true);

  if (o.waffe) {
    // Speer 1:1 aus grafik.js held()
    linie(g, [[11, -30], [14, -4]], "#6d5a3a", 2.6);
    poly(g, [[9, -32], [17, -30], [13, -24]], "#b9c2c6");
  }
  if (o.werkzeug) {
    g.strokeStyle = "#4a3524"; g.lineWidth = 2.2; g.lineCap = "round";
    g.beginPath(); g.moveTo(-9.6, -26); g.lineTo(-11.6, -8); g.stroke();
    poly(g, [[-13.4, -28], [-6.4, -26.4], [-11.4, -22.4]], "#5c5c5c");
  }
  g.restore();
}
// Wasser: nur Glanz — die Flaeche kommt aus dem weichen Farbfeld (malGrund).
export function eWasserKachel(g, X, Y, wx, wy, nb) {
  const r = h2(wx, wy, 1);
  const kante = nb.ost !== WA || nb.sued !== WA;
  if (r > 0.5) {
    const ox = (h2(wx, wy, 41) - 0.5) * 20, oy = (h2(wx, wy, 42) - 0.5) * 9;
    g.save(); g.globalAlpha = 0.13 + h2(wx, wy, 43) * 0.2;
    g.strokeStyle = "#bfe4f2"; g.lineWidth = 1.4; g.lineCap = "round";
    g.beginPath(); g.moveTo(X + ox - 11, Y + oy);
    g.quadraticCurveTo(X + ox - 5, Y + oy - 3.5, X + ox + 1, Y + oy);
    g.quadraticCurveTo(X + ox + 6, Y + oy + 3.5, X + ox + 11, Y + oy);
    g.stroke(); g.restore();
  }
  if (kante) {
    g.save(); g.globalAlpha = 0.2; g.strokeStyle = "#9fd0e2"; g.lineWidth = 1.6; g.lineCap = "round";
    g.beginPath(); g.moveTo(X - HW + 8, Y + 4);
    g.quadraticCurveTo(X, Y + HH, X + HW - 8, Y + 4); g.stroke(); g.restore();
    if (h2(wx, wy, 210) > 0.55) eSchilf(g, X + (h2(wx, wy, 211) - 0.5) * 30, Y + 3, 0.8 + h2(wx, wy, 212) * 0.5);
  }
}

// ---------- Holzsteg + Moor-Bewuchs (1:1 aus Spielwelt v4) ----------
export function eHolzKachel(g, X, Y, wx, wy, nb, fisch = {}) {
  const laengsX = nb.ost === HO || nb.west === HO;
  const P = (a, b) => [X + (a - b) * HW, Y + (a + b) * HH];
  const TON = ["#6d5133", "#61472c", "#755839"];
  for (let k = -1; k <= 1; k++) {
    const c0 = k / 3 - 1 / 6, c1 = k / 3 + 1 / 6;
    const ecken = laengsX
      ? [P(c0, -0.5), P(c1, -0.5), P(c1, 0.5), P(c0, 0.5)]
      : [P(-0.5, c0), P(-0.5, c1), P(0.5, c1), P(0.5, c0)];
    poly(g, ecken, TON[(((wx + wy + k) % 3) + 3) % 3]);
    g.save(); g.globalAlpha = 0.5; g.strokeStyle = "#3d2a18"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(ecken[0][0], ecken[0][1]); g.lineTo(ecken[3][0], ecken[3][1]); g.stroke();
    g.restore();
  }
  if (h2(wx, wy, 31) > 0.72) {
    const p = P((h2(wx, wy, 32) - 0.5) * 0.7, (h2(wx, wy, 33) - 0.5) * 0.7);
    g.save(); g.globalAlpha = 0.5; g.fillStyle = "#432f1b";
    g.beginPath(); g.ellipse(p[0], p[1], 2.4, 1.3, 0, 0, TAU); g.fill(); g.restore();
  }
  const kanten = [[nb.ost, P(0.5, -0.5), P(0.5, 0.5)], [nb.west, P(-0.5, -0.5), P(-0.5, 0.5)],
                  [nb.sued, P(-0.5, 0.5), P(0.5, 0.5)], [nb.nord, P(-0.5, -0.5), P(0.5, -0.5)]];
  for (const [t2, a, b] of kanten) {
    if (t2 === HO) continue;
    g.save(); g.globalAlpha = 0.55; g.strokeStyle = "#4a341e"; g.lineWidth = 2.4; g.lineCap = "round";
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.restore();
  }
  const stegNah = (nb.ost === HO ? 1 : 0) + (nb.west === HO ? 1 : 0) + (nb.sued === HO ? 1 : 0) + (nb.nord === HO ? 1 : 0);
  // Kanten, die an einen Fischgrund grenzen, bleiben OHNE Gelaender (Angel-Oeffnung).
  const seiten = stegNah < 2 ? [] :
    [["nord", nb.nord, P(-0.5, -0.5), P(0.5, -0.5)], ["sued", nb.sued, P(-0.5, 0.5), P(0.5, 0.5)],
     ["west", nb.west, P(-0.5, -0.5), P(-0.5, 0.5)], ["ost", nb.ost, P(0.5, -0.5), P(0.5, 0.5)]]
      .filter(s => s[1] !== HO && !fisch[s[0]]);
  for (const [, t2, a, b] of seiten) {
    if (t2 === HO) continue;
    const hoch = 15, mitte = 8;
    g.save(); g.strokeStyle = "#5b4126"; g.lineWidth = 2; g.lineCap = "round";
    g.beginPath(); g.moveTo(a[0], a[1] - hoch); g.lineTo(b[0], b[1] - hoch); g.stroke();
    g.lineWidth = 1.4; g.globalAlpha = 0.8;
    g.beginPath(); g.moveTo(a[0], a[1] - mitte); g.lineTo(b[0], b[1] - mitte); g.stroke();
    g.restore();
    for (const p of [a, b]) {
      g.fillStyle = "#4d3721"; g.fillRect(p[0] - 1.6, p[1] - hoch - 2, 3.2, hoch + 3);
      g.fillStyle = "#63482b"; g.fillRect(p[0] - 1.6, p[1] - hoch - 2, 1.4, hoch + 3);
    }
    g.save(); g.globalAlpha = 0.7; g.strokeStyle = "#7a5c38"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(a[0], a[1] - hoch - 1); g.lineTo(b[0], b[1] - hoch - 1); g.stroke(); g.restore();
  }
}
export function eMoorbaum(g, X, Y, r) {
  const hoch = 30 + r * 16, kipp = (r - 0.5) * 0.5;
  schattenE(g, X + 4, Y + 3, 11, 4.6, 0.34);
  g.save(); g.translate(X, Y); g.rotate(kipp);
  g.strokeStyle = "#463526"; g.lineWidth = 4.4; g.lineCap = "round";
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(2.5, -hoch * 0.55, -1.5, -hoch); g.stroke();
  g.lineWidth = 1.9;
  const aeste = [[-hoch * 0.55, -1, -13, -9], [-hoch * 0.72, 1, 12, -7], [-hoch * 0.9, -1, -9, -6]];
  for (const [ay, s, ex, ey] of aeste) {
    g.beginPath(); g.moveTo(0.6, ay); g.quadraticCurveTo(s * 5, ay - 3, ex, ay + ey); g.stroke();
    g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(ex, ay + ey); g.lineTo(ex + s * 3, ay + ey - 5); g.stroke();
    g.lineWidth = 1.9;
  }
  if (r > 0.55) {
    g.globalAlpha = 0.85; g.fillStyle = "#3f5233";
    g.beginPath(); g.ellipse(-6, -hoch * 0.82, 7, 4.4, -0.3, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(5, -hoch * 0.95, 5.5, 3.6, 0.25, 0, TAU); g.fill();
    g.globalAlpha = 1;
  }
  g.fillStyle = "#6d7a44"; g.globalAlpha = 0.5;
  g.beginPath(); g.ellipse(0, -3, 6.5, 3, 0, 0, TAU); g.fill();
  g.restore();
}
export function eSchraeg(g, X, Y, r) {
  const lang = 30 + r * 14, w = (r > 0.5 ? 1 : -1) * (0.85 + r * 0.25);
  schattenE(g, X + 6, Y + 3, 14, 5, 0.32);
  g.save(); g.translate(X, Y); g.rotate(w);
  g.strokeStyle = "#4b3925"; g.lineWidth = 5.2; g.lineCap = "round";
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(1, -lang * 0.6, -2, -lang); g.stroke();
  g.strokeStyle = "#5d4830"; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(-1.4, -4); g.quadraticCurveTo(-0.5, -lang * 0.6, -3, -lang + 2); g.stroke();
  g.strokeStyle = "#453423"; g.lineWidth = 1.7;
  g.beginPath(); g.moveTo(-1, -lang * 0.7); g.lineTo(-11, -lang * 0.7 - 6);
  g.moveTo(0, -lang * 0.85); g.lineTo(9, -lang * 0.85 - 4); g.stroke();
  g.globalAlpha = 0.8; g.fillStyle = "#41542f";
  g.beginPath(); g.ellipse(-4, -lang + 1, 8, 5, -0.35, 0, TAU); g.fill();
  g.restore();
  g.save(); g.translate(X, Y); g.fillStyle = "#42321e";
  g.beginPath(); g.ellipse(0, -1, 7.5, 4.2, 0, 0, TAU); g.fill();
  g.strokeStyle = "#2d2214"; g.lineWidth = 1.3; g.lineCap = "round";
  for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, -1); g.lineTo(-8 + k * 8, 3 + k); g.stroke(); }
  g.restore();
}
export function eWollgras(g, X, Y, r) {
  const n = 3 + Math.floor(r * 3);
  g.save(); g.translate(X, Y);
  for (let k = 0; k < n; k++) {
    const dx = (k - (n - 1) / 2) * 3.6 + (r - 0.5) * 3, hoch = 9 + ((k * 7 + r * 13) % 5);
    g.strokeStyle = "#8d9a5f"; g.lineWidth = 1; g.lineCap = "round"; g.globalAlpha = 0.9;
    g.beginPath(); g.moveTo(dx, 0); g.quadraticCurveTo(dx + 1, -hoch * 0.6, dx + 1.6, -hoch); g.stroke();
    g.globalAlpha = 0.92; g.fillStyle = "#e7e2d2";
    g.beginPath(); g.ellipse(dx + 1.6, -hoch - 1.4, 2.1, 2.6, 0.2, 0, TAU); g.fill();
  }
  g.restore();
}
export function eTorfmoos(g, X, Y, r) {
  g.save(); g.translate(X, Y); g.globalAlpha = 0.85;
  g.fillStyle = r > 0.5 ? "#5d6f3c" : "#6a7a45";
  g.beginPath(); g.ellipse(0, 0, 11 + r * 4, 5 + r * 2, 0, 0, TAU); g.fill();
  g.fillStyle = "#7d8a4e";
  g.beginPath(); g.ellipse(-3, -1.6, 6, 3, 0, 0, TAU); g.fill();
  g.globalAlpha = 0.6; g.fillStyle = "#8a6a3a";
  g.beginPath(); g.ellipse(4.5, 0.6, 3.6, 1.9, 0, 0, TAU); g.fill();
  g.restore();
}
export function ePfuetze(g, X, Y, r) {
  g.save(); g.translate(X, Y);
  g.fillStyle = "#3f4630"; g.globalAlpha = 0.75;
  g.beginPath(); g.ellipse(0, 0, 13 + r * 5, 6 + r * 2.5, 0, 0, TAU); g.fill();
  g.fillStyle = "#22333a"; g.globalAlpha = 0.9;
  g.beginPath(); g.ellipse(0, 0, 10 + r * 4, 4.4 + r * 2, 0, 0, TAU); g.fill();
  g.globalAlpha = 0.35; g.strokeStyle = "#8fb6bd"; g.lineWidth = 1;
  g.beginPath(); g.ellipse(-1.5, -0.8, 5 + r * 2, 2.2, 0, 0.9, 2.6); g.stroke();
  g.restore();
}
export function eMoorbusch(g, X, Y, r) {
  schattenE(g, X + 1, Y + 2, 8, 3.4, 0.3);
  g.save(); g.translate(X, Y);
  g.fillStyle = "#3f5134";
  g.beginPath(); g.ellipse(-3, -4, 6.5, 4.6, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(3.5, -3.4, 5.6, 4, 0, 0, TAU); g.fill();
  g.fillStyle = "#4c6139";
  g.beginPath(); g.ellipse(0, -7, 6, 4.2, 0, 0, TAU); g.fill();
  if (r > 0.45) {
    g.fillStyle = "#4a3f6b";
    g.beginPath(); g.arc(-2, -6, 1.5, 0, TAU); g.fill();
    g.beginPath(); g.arc(3, -4.5, 1.3, 0, TAU); g.fill();
  }
  g.restore();
}
export function eMorsch(g, X, Y, r) {
  schatten(g, X + 2, Y + 2, 11, 4.5, 0.3);
  const hoehe = 16 + r * 10, neig = (r - 0.5) * 5;
  g.save(); g.translate(X, Y);
  g.fillStyle = "#4a3927";
  g.beginPath();
  g.moveTo(-5, 0); g.lineTo(-4 + neig, -hoehe + 3); g.lineTo(-1 + neig, -hoehe);
  g.lineTo(1.5 + neig, -hoehe + 5); g.lineTo(4 + neig, -hoehe + 1); g.lineTo(5, 0);
  g.closePath(); g.fill();
  g.fillStyle = "#5c4830"; g.fillRect(-5, -hoehe * 0.5, 3.2, hoehe * 0.5);
  g.globalAlpha = 0.55; g.fillStyle = "#6d7a44";
  g.beginPath(); g.ellipse(-1.5, -hoehe * 0.35, 3.4, 2.2, 0.3, 0, TAU); g.fill();
  g.globalAlpha = 0.8; g.fillStyle = "#2e2417";
  g.beginPath(); g.ellipse(0.5 + neig, -hoehe + 3, 2.6, 1.4, 0, 0, TAU); g.fill();
  g.restore();
}
export function eUmgefallen(g, X, Y, r) {
  const laengs = r > 0.5;
  const dx = laengs ? HW : -HW, dy = HH;
  const l = 1.1 + r * 0.5;
  const ax = X - dx * l * 0.5, ay = Y - dy * l * 0.5;
  const bx = X + dx * l * 0.5, by = Y + dy * l * 0.5;
  g.save(); g.globalAlpha = 0.32; g.fillStyle = "#0d1009";
  g.beginPath(); g.ellipse(X + 2, Y + 4, 26 * l * 0.5, 7, laengs ? 0.45 : -0.45, 0, TAU); g.fill(); g.restore();
  g.save(); g.strokeStyle = "#4d3a24"; g.lineWidth = 9; g.lineCap = "round";
  g.beginPath(); g.moveTo(ax, ay - 4); g.lineTo(bx, by - 4); g.stroke();
  g.strokeStyle = "#5f4930"; g.lineWidth = 4.5;
  g.beginPath(); g.moveTo(ax, ay - 6.5); g.lineTo(bx, by - 6.5); g.stroke();
  g.globalAlpha = 0.6; g.strokeStyle = "#6d7a44"; g.lineWidth = 3; g.setLineDash([7, 6]);
  g.beginPath(); g.moveTo(ax + dx * 0.1, ay - 7 + dy * 0.1); g.lineTo(bx - dx * 0.1, by - 7 - dy * 0.1); g.stroke();
  g.restore();
  g.save(); g.translate(ax, ay - 5); g.fillStyle = "#43331f";
  g.beginPath(); g.ellipse(0, 0, 7, 8.5, 0, 0, TAU); g.fill();
  g.strokeStyle = "#2f2415"; g.lineWidth = 1.4; g.lineCap = "round";
  for (let k = 0; k < 4; k++) { const w = -0.9 + k * 0.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(w) * 9, Math.sin(w) * 10); g.stroke(); }
  g.restore();
  g.save(); g.strokeStyle = "#4a3924"; g.lineWidth = 1.8; g.lineCap = "round"; g.globalAlpha = 0.9;
  g.beginPath();
  g.moveTo(X + dx * 0.1, Y + dy * 0.1 - 7); g.lineTo(X + dx * 0.1 + 5, Y + dy * 0.1 - 14);
  g.moveTo(bx - dx * 0.15, by - dy * 0.15 - 6); g.lineTo(bx - dx * 0.15 - 4, by - dy * 0.15 - 12);
  g.stroke(); g.restore();
}
