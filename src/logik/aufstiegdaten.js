// Freies Spiel „Aufstieg“ (Wunsch Sebastian 25.12.2026): Freischalt-Baum mit beliebig vielen Rängen. Nur Daten – Regeln in aufstieg.js.
// Ein neuer Rang = eine Zeile in RAENGE + seine Felder + genau ein Feld mit „aufstieg: <Rang>“ im Rang davor. Die Nummer ist der Rang, der Name nur Zugabe.
// Feld: gibt = {typ: Stufe}, bedingung = Ziel (kostet nichts), ort = [Spalte 1–2, Zeile 1–5] im Rang, bild = Gebäude [typ, stufe] oder Einheit [typ, ausruestung].
// farben = [mittel, dunkel]; feier (freiwillig) = Farben der Rang-Feier, fehlt es, wird aus farben abgeleitet (rangfeier.js).
export const RAENGE = [
  { id: 1, name: "Siedlung", name_en: "Settlement", farben: ["#a87b4c", "#5b3f26"] },
  { id: 2, name: "Dorf", name_en: "Village", farben: ["#d98a4a", "#6d3a18"], feier: { hell: "#ffc894", tuch: "#a34a1c", funken: ["#ff8a2c", "#ff5a26", "#ffc23c", "#ff9d3c"] } },
  { id: 3, name: "Festung", name_en: "Fortress", farben: ["#aab4bd", "#4a5259"], feier: { hell: "#f2f7fb", tuch: "#5a6772", funken: ["#cfe6ff", "#8fb4d8", "#ffc23c", "#eef6ff"] } },
  { id: 4, name: "Stadt", name_en: "Town", farben: ["#8cc4ee", "#2b5378"], feier: { hell: "#d6eeff", tuch: "#24609a", funken: ["#4fb4ff", "#7ff0e0", "#ffc23c", "#3a86ff"] } }
];
export const START = { langhaus: 1, haus: 1, holzfaeller: 1, jaeger: 1, fischer: 1, steinmetz: 1, lager: 1 };
export const FELDER = [
  { id: "ackerbau", rang: 1, name: "Ackerbau", name_en: "Farming", braucht: [], gibt: { getreidefarm: 1, hof: 1 }, bedingung: { art: "bewohner", n: 8 }, ort: [1, 1], bild: { gebaeude: ["getreidefarm", 1] },
    nutzen: "Getreidefarm und Viehhof", nutzen_en: "Grain Farm and Cattle Farm" },
  { id: "steinbau", rang: 1, name: "Steinbau", name_en: "Stonework", braucht: [], gibt: { haus: 2, holzfaeller: 2, jaeger: 2, fischer: 2, steinmetz: 2, lager: 2 }, bedingung: { art: "lager", ware: "stein", n: 40 }, ort: [1, 2], bild: { gebaeude: ["steinmetz", 2] },
    nutzen: "Wohnhaus, Lager und Sammelhütten bis Stufe 2", nutzen_en: "House, Storehouse and gathering huts up to level 2" },
  { id: "krieger", rang: 1, name: "Axtkrieger", name_en: "Axe Warriors", braucht: [], gibt: { kriegerhalle: 1 }, bedingung: { art: "gebiete", n: 2 }, ort: [2, 4], bild: { einheit: ["krieger", 0] },
    nutzen: "Kriegerhalle, dort bildest du Axtkrieger aus", nutzen_en: "Warrior Hall, where you train Axe Warriors" },
  { id: "grosses_langhaus", rang: 1, aufstieg: 2, name: "Großes Langhaus", name_en: "Great Longhouse", braucht: ["ackerbau", "steinbau"], gibt: { langhaus: 2 }, bedingung: { art: "bewohner", n: 12 }, ort: [2, 1], bild: { gebaeude: ["langhaus", 2] },
    nutzen: "Langhaus Stufe 2 und der Weg zu Rang 2", nutzen_en: "Longhouse level 2 and the way to rank 2" },

  { id: "bergbau", rang: 2, name: "Bergbau", name_en: "Mining", braucht: [], gibt: { mine: 1 }, bedingung: { art: "merkmal", merkmal: "erz" }, ort: [1, 3], bild: { gebaeude: ["mine", 1] },
    nutzen: "Mine für Kupfererz, Zinnerz und Eisenerz", nutzen_en: "Mine for copper, tin and iron ore" },
  { id: "bronze", rang: 2, name: "Bronze schmelzen", name_en: "Smelt Bronze", braucht: ["bergbau"], gibt: { schmelze: 1 }, bedingung: { art: "lager", ware: "kupfererz", n: 8 }, ort: [2, 3], bild: { gebaeude: ["schmelze", 1] },
    nutzen: "Schmelze: aus Kupfererz und Zinnerz wird Bronze", nutzen_en: "Smelter: copper ore and tin ore become bronze" },
  { id: "bronzewaffen", rang: 2, name: "Bronzewaffen", name_en: "Bronze Weapons", braucht: ["bronze"], gibt: { schmiede: 1 }, bedingung: { art: "lager", ware: "bronze", n: 10 }, ort: [1, 2], bild: { gebaeude: ["schmiede", 1] },
    nutzen: "Schmiede mit Waffen und Rüstung aus Bronze", nutzen_en: "Smithy with bronze weapons and armour" },
  { id: "bogen", rang: 2, name: "Bogenschützen", name_en: "Archers", braucht: ["krieger"], gibt: { kriegerhalle: 2 }, bedingung: { art: "krieger", n: 4 }, ort: [1, 4], bild: { einheit: ["bogenschuetze", 0] },
    nutzen: "Kriegerhalle Stufe 2 mit Bogenschützen", nutzen_en: "Warrior Hall level 2 with Archers" },
  { id: "turm", rang: 2, name: "Wachturm", name_en: "Watchtower", braucht: ["bogen"], gibt: { wachturm: 1 }, bedingung: { art: "gebiete", n: 4 }, ort: [1, 5], bild: { gebaeude: ["wachturm", 1] },
    nutzen: "Wachturm mit einem Schützen", nutzen_en: "Watchtower with one archer" },
  { id: "handel", rang: 2, name: "Handel", name_en: "Trade", braucht: ["bronze"], gibt: { handelsposten: 1 }, bedingung: { art: "merkmal", merkmal: "hafen" }, ort: [2, 2], bild: { gebaeude: ["handelsposten", 1] },
    nutzen: "Handelsposten: Holz, Stein und Nahrung tauschen", nutzen_en: "Trading Post: trade wood, stone and food" },
  { id: "weite_felder", rang: 2, aufstieg: 3, name: "Weite Felder", name_en: "Wide Fields", braucht: ["bronzewaffen"], gibt: { getreidefarm: 2, hof: 2 }, bedingung: { art: "bewohner", n: 20 }, ort: [1, 1], bild: { gebaeude: ["hof", 2] },
    nutzen: "Getreidefarm und Viehhof Stufe 2, dazu der Weg zu Rang 3", nutzen_en: "Grain Farm and Cattle Farm level 2, plus the way to rank 3" },

  { id: "stollen", rang: 3, name: "Tiefe Stollen", name_en: "Deep Shafts", braucht: [], gibt: { mine: 2 }, bedingung: { art: "gebaeude", typ: "mine", stufe: 1, n: 2 }, ort: [1, 3], bild: { gebaeude: ["mine", 2] },
    nutzen: "Mine Stufe 2, fördert mehr Erz", nutzen_en: "Mine level 2, yields more ore" },
  { id: "eisen", rang: 3, name: "Eisen schmelzen", name_en: "Smelt Iron", braucht: ["stollen"], gibt: { schmelze: 2 }, bedingung: { art: "lager", ware: "eisenerz", n: 20 }, ort: [2, 3], bild: { gebaeude: ["schmelze", 2] },
    nutzen: "Schmelze Stufe 2 macht auch Eisen", nutzen_en: "Smelter level 2 also makes iron" },
  { id: "eisenwaffen", rang: 3, name: "Eisenwaffen", name_en: "Iron Weapons", braucht: ["eisen"], gibt: { schmiede: 2 }, bedingung: { art: "lager", ware: "eisen", n: 10 }, ort: [2, 2], bild: { einheit: ["krieger", 2] },
    nutzen: "Schmiede Stufe 2 mit Eisen-Ausrüstung", nutzen_en: "Smithy level 2 with iron gear" },
  { id: "speer", rang: 3, name: "Speerträger", name_en: "Spearmen", braucht: ["bogen"], gibt: { speertraeger: 1 }, bedingung: { art: "krieger", n: 8 }, ort: [1, 4], bild: { einheit: ["speertraeger", 0] },
    nutzen: "Speerträger, stark gegen große Bestien", nutzen_en: "Spearmen, strong against large beasts" },
  { id: "hoher_turm", rang: 3, name: "Hoher Wachturm", name_en: "High Watchtower", braucht: ["speer", "turm"], gibt: { wachturm: 2 }, bedingung: { art: "gebiete", n: 5 }, ort: [1, 5], bild: { gebaeude: ["wachturm", 2] },
    nutzen: "Wachturm Stufe 2", nutzen_en: "Watchtower level 2" },
  { id: "soeldner", rang: 3, name: "Söldner", name_en: "Mercenaries", braucht: ["eisen", "handel"], gibt: { handelsposten: 2 }, bedingung: { art: "lager", ware: "silber", n: 80 }, ort: [1, 2], bild: { gebaeude: ["handelsposten", 2] },
    nutzen: "Handelsposten Stufe 2 heuert Axtkrieger an", nutzen_en: "Trading Post level 2 hires Axe Warriors" },
  { id: "grosse_halle", rang: 3, aufstieg: 4, name: "Große Halle", name_en: "Great Hall", braucht: ["eisenwaffen"], gibt: { langhaus: 3 }, bedingung: { art: "bewohner", n: 32 }, ort: [2, 1], bild: { gebaeude: ["langhaus", 3] },
    nutzen: "Langhaus Stufe 3 und der Weg zu Rang 4", nutzen_en: "Longhouse level 3 and the way to rank 4" },

  { id: "meister", rang: 4, name: "Meisterbau", name_en: "Master Building", braucht: [], gibt: { haus: 3, holzfaeller: 3, hof: 3, getreidefarm: 3, steinmetz: 3, lager: 3 }, bedingung: { art: "lager", ware: "stein", n: 150 }, ort: [1, 1], bild: { gebaeude: ["haus", 3] },
    nutzen: "Wohnhaus, Lager, Höfe und Sammelhütten bis Stufe 3", nutzen_en: "House, Storehouse, farms and gathering huts up to level 3" },
  { id: "kohle", rang: 4, name: "Köhlerei", name_en: "Charcoal Kiln", braucht: [], gibt: { koehlerei: 3 }, bedingung: { art: "gebaeude", typ: "holzfaeller", stufe: 2, n: 2 }, ort: [1, 3], bild: { gebaeude: ["koehlerei", 3] },
    nutzen: "Köhlerei: aus Holz wird Kohle", nutzen_en: "Charcoal Kiln: wood becomes charcoal" },
  { id: "stahl", rang: 4, name: "Stahl schmelzen", name_en: "Smelt Steel", braucht: ["kohle"], gibt: { schmelze: 3 }, bedingung: { art: "lager", ware: "kohle", n: 8 }, ort: [2, 3], bild: { gebaeude: ["schmelze", 3] },
    nutzen: "Schmelze Stufe 3 macht Stahl", nutzen_en: "Smelter level 3 makes steel" },
  { id: "stahlwaffen", rang: 4, name: "Stahlwaffen", name_en: "Steel Weapons", braucht: ["stahl"], gibt: { schmiede: 3 }, bedingung: { art: "lager", ware: "stahl", n: 5 }, ort: [2, 2], bild: { einheit: ["jarl", 3] },
    nutzen: "Schmiede Stufe 3 mit Stahl-Ausrüstung", nutzen_en: "Smithy level 3 with steel gear" },
  { id: "berserker", rang: 4, name: "Berserker", name_en: "Berserkers", braucht: ["speer"], gibt: { kriegerhalle: 3, berserker: 1 }, bedingung: { art: "krieger", n: 12 }, ort: [1, 4], bild: { einheit: ["berserker", 0] },
    nutzen: "Kriegerhalle Stufe 3 mit Berserkern", nutzen_en: "Warrior Hall level 3 with Berserkers" },
  { id: "fernhandel", rang: 4, name: "Fernhandel", name_en: "Long-Distance Trade", braucht: ["stahl", "soeldner"], gibt: { handelsposten: 3 }, bedingung: { art: "gebiete", n: 6 }, ort: [1, 2], bild: { gebaeude: ["handelsposten", 3] },
    nutzen: "Handelsposten Stufe 3: Kohle handeln, Bogenschützen anheuern", nutzen_en: "Trading Post level 3: trade charcoal, hire Archers" }
];
// Platz im Baum am Handy: [Spalte 1–5 in halben Feldern, Zeile]. Freiwillig – ohne Eintrag sucht aufstieglage.js einen Platz unter dem Vorgänger.
export const HANDY_ORT = {
  ackerbau: [1, 1], steinbau: [3, 1], krieger: [5, 1], grosses_langhaus: [2, 2],
  bergbau: [1, 1], bronze: [1, 2], bronzewaffen: [1, 3], weite_felder: [1, 4], handel: [3, 3], bogen: [5, 1], turm: [5, 2],
  stollen: [1, 1], eisen: [1, 2], eisenwaffen: [1, 3], grosse_halle: [1, 4], soeldner: [3, 3], speer: [5, 1], hoher_turm: [5, 2],
  kohle: [1, 1], stahl: [1, 2], stahlwaffen: [1, 3], fernhandel: [3, 3], meister: [3, 1], berserker: [5, 1]
};
