// Freies Spiel: neue Anforderungen der Gebiete, sobald eine Karte gemeistert ist (Wunsch Sebastian 25.12.2026). runde = wie oft die Karte schon gemeistert war,
// als das Dorf begann. Gleiche Runde und gleicher Startplatz ergeben immer dasselbe; Runde 0 steht fest in forderungendaten.js.
// Deterministischer Zufallsgenerator (mulberry32)
export function zufallAus(saat) {
  let z = saat >>> 0;
  return function() {
    z = (z + 0x6D2B79F5) >>> 0;
    let t = z;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Einfacher Hash für Texte
export function saatAus(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

// Vorratsliste für Gebäude-Anforderungen
const VORRAT = [
  { typ: "holzfaeller", stufe: 1, n: 1, ab: 1, erz: false, hafen: false },
  { typ: "steinmetz", stufe: 1, n: 1, ab: 1, erz: false, hafen: false },
  { typ: "haus", stufe: 1, n: 2, ab: 1, erz: false, hafen: false },
  { typ: "lager", stufe: 1, n: 1, ab: 1, erz: false, hafen: false },
  { typ: "jaeger", stufe: 1, n: 1, ab: 1, erz: false, hafen: false },
  { typ: "holzfaeller", stufe: 2, n: 1, ab: 2, erz: false, hafen: false },
  { typ: "steinmetz", stufe: 2, n: 1, ab: 2, erz: false, hafen: false },
  { typ: "lager", stufe: 2, n: 1, ab: 2, erz: false, hafen: false },
  { typ: "haus", stufe: 2, n: 2, ab: 3, erz: false, hafen: false },
  { typ: "kriegerhalle", stufe: 1, n: 1, ab: 3, erz: false, hafen: false },
  { typ: "langhaus", stufe: 2, n: 1, ab: 3, erz: false, hafen: false },
  { typ: "mine", stufe: 1, n: 1, ab: 3, erz: true, hafen: false },
  { typ: "schmelze", stufe: 1, n: 1, ab: 4, erz: true, hafen: false },
  { typ: "schmiede", stufe: 1, n: 1, ab: 4, erz: true, hafen: false },
  { typ: "kriegerhalle", stufe: 2, n: 1, ab: 4, erz: false, hafen: false },
  { typ: "wachturm", stufe: 1, n: 1, ab: 5, erz: false, hafen: false },
  { typ: "haus", stufe: 2, n: 4, ab: 5, erz: false, hafen: false },
  { typ: "mine", stufe: 2, n: 1, ab: 6, erz: true, hafen: false },
  { typ: "schmelze", stufe: 2, n: 1, ab: 6, erz: true, hafen: false },
  { typ: "handelsposten", stufe: 1, n: 1, ab: 6, erz: true, hafen: true },
  { typ: "wachturm", stufe: 2, n: 1, ab: 7, erz: false, hafen: false },
  { typ: "schmiede", stufe: 2, n: 1, ab: 7, erz: true, hafen: false },
  { typ: "haus", stufe: 3, n: 3, ab: 9, erz: false, hafen: false },
  { typ: "kriegerhalle", stufe: 3, n: 1, ab: 9, erz: true, hafen: false },
  { typ: "schmelze", stufe: 3, n: 1, ab: 10, erz: true, hafen: false }
];

// Ermittelt die Eroberungsreihenfolge
export function folgeFuer({ start, nachbarn, erz }, zufall) {
  const alle = Object.keys(nachbarn);
  const rest = alle.filter(id => id !== start);
  const besetzt = new Set([start]);
  const folge = [];
  
  while (rest.length > 0) {
    // Angrenzende Gebiete zu bereits besetzten
    const angrenzend = rest.filter(id => {
      const nachbarnId = nachbarn[id] || [];
      return nachbarnId.some(n => besetzt.has(n));
    });
    
    let waehlbar = angrenzend;
    
    // Erz-Zwang: spätestens an Stelle 2 (Index 2) muss ein Erz-Gebiet stehen, falls erreichbar
    if (folge.length >= 2 && !folge.some(id => erz.includes(id))) {
      const erzInAngrenzend = waehlbar.filter(id => erz.includes(id));
      if (erzInAngrenzend.length > 0) {
        waehlbar = erzInAngrenzend;
      }
    }
    
    if (waehlbar.length === 0) {
      // Fallback: Alles, was noch da ist (sollte nicht passieren bei validen Graphen)
      waehlbar = rest;
    }
    
    // Zufällige Auswahl
    const idx = Math.floor(zufall() * waehlbar.length);
    const gewaehlt = waehlbar[idx];
    
    folge.push(gewaehlt);
    besetzt.add(gewaehlt);
    const restIdx = rest.indexOf(gewaehlt);
    if (restIdx > -1) rest.splice(restIdx, 1);
  }
  
  return folge;
}

// Erzeugt die Anforderungen (Stufen)
export function stufenFuer({ folge, erz, haefen, ruhm }, zufall) {
  const L = folge.length;
  const stufen = [];
  const verwendeteGebaeude = new Set(); // "typ_stufe_n"
  let letzteZahlArt = null;
  
  for (let i = 0; i < L; i++) {
    const habe = i + 1;
    const hatErz = folge.slice(0, i).some(id => erz.includes(id));
    const hatHafen = folge.slice(0, i).some(id => haefen.includes(id));
    const istLetzte = (i === L - 1);
    
    let kosten = {};
    let braucht = [];
    
    // KOSTEN
    if (i === 0) {
      const optionen = [
        { nahrung: 40 },
        { holz: 40 },
        { nahrung: 25, holz: 20 }
      ];
      kosten = { ...optionen[Math.floor(zufall() * 3)] };
    } else if (istLetzte) {
      kosten.nahrung = 100 + 10 * L;
      if (hatErz) {
        if (L >= 12) {
          kosten.stahl = 10;
        } else {
          kosten.eisen = 15;
        }
      }
    } else {
      // 0 < i < letzte
      const grundwaren = ["nahrung", "holz", "stein"];
      // Zwei verschiedene Grundwaren wählen
      const w1 = Math.floor(zufall() * 3);
      let w2 = Math.floor(zufall() * 3);
      while (w2 === w1) w2 = Math.floor(zufall() * 3);
      
      const berechnen = (ware) => {
        if (ware === "nahrung") return 40 + 15 * i;
        if (ware === "holz") return Math.min(100, 30 + 10 * i);
        if (ware === "stein") return Math.min(100, 20 + 12 * i);
        return 0;
      };
      
      kosten[grundwaren[w1]] = berechnen(grundwaren[w1]);
      kosten[grundwaren[w2]] = berechnen(grundwaren[w2]);
      
      // Metallware
      if (i >= 5 && hatErz && zufall() < 0.6) {
        if (i >= 7 && zufall() < 0.5) {
          kosten.eisen = 4 + i;
        } else {
          kosten.bronze = 6 + i;
        }
      }
    }
    
    // BRAUCHT
    if (i === 0) {
      braucht = [];
    } else if (istLetzte) {
      braucht = [
        { art: "gebaeude", typ: "langhaus", stufe: 3, n: 1 },
        { art: "krieger", n: Math.round(1.7 * L) },
        { art: "gebiete", n: L }
      ];
      if (ruhm > 0) {
        braucht.push({ art: "ruhm", n: ruhm });
      }
    } else {
      // 0 < i < letzte: Gebäude + Zahl
      
      // 1. Gebäude
      const erlaubte = VORRAT.filter(v => {
        const key = `${v.typ}_${v.stufe}_${v.n}`;
        if (verwendeteGebaeude.has(key)) return false;
        if (habe < v.ab) return false;
        if (v.erz && !hatErz) return false;
        if (v.hafen && !hatHafen) return false;
        return true;
      });
      
      if (erlaubte.length > 0) {
        // Schwerere bevorzugen: eines der vier mit dem größten „ab“
        const schwerste = [...erlaubte].sort((a, b) => b.ab - a.ab).slice(0, 4);
        const gewaehlt = schwerste[Math.floor(zufall() * schwerste.length)];
        braucht.push({ art: "gebaeude", typ: gewaehlt.typ, stufe: gewaehlt.stufe, n: gewaehlt.n });
        verwendeteGebaeude.add(`${gewaehlt.typ}_${gewaehlt.stufe}_${gewaehlt.n}`);
      }
      
      // 2. Zahl
      const optionenZahl = [];
      
      // Bewohner
      const bewohnerN = 6 + Math.round(2.2 * i) + Math.floor(zufall() * 3); // 0 bis 2 zufällig
      optionenZahl.push({ art: "bewohner", n: bewohnerN });
      
      // Krieger (nur wenn habe >= 3)
      if (habe >= 3) {
        optionenZahl.push({ art: "krieger", n: Math.max(2, Math.round(1.5 * i)) });
      }
      
      // Gebiete (nur wenn habe >= 3)
      if (habe >= 3) {
        optionenZahl.push({ art: "gebiete", n: habe });
      }
      
      // Filter: Nie zweimal hintereinander dieselbe Art, wenn eine andere erlaubt ist
      let moegliche = optionenZahl;
      if (letzteZahlArt && optionenZahl.length > 1) {
        const andere = optionenZahl.filter(o => o.art !== letzteZahlArt);
        if (andere.length > 0) {
          moegliche = andere;
        }
      }
      
      const gewaehltZahl = moegliche[Math.floor(zufall() * moegliche.length)];
      braucht.push({ ...gewaehltZahl });
      letzteZahlArt = gewaehltZahl.art;
    }
    
    stufen.push({ kosten, braucht });
  }
  
  return stufen;
}

// Hauptfunktion für den Rundenplan
export function rundenPlan({ karte, platz, runde, start, nachbarn, erz, haefen, ruhm }) {
  const saat = saatAus(`${karte}|${platz}|${runde}`);
  const zufall = zufallAus(saat);
  const folge = folgeFuer({ start, nachbarn, erz }, zufall);
  const stufen = stufenFuer({ folge, erz, haefen, ruhm }, zufall);
  return { folge, stufen };
}
