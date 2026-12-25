// Freies Spiel „Aufstieg“: Regeln des Freischalt-Baums (reine Logik; Felder und Ränge in aufstiegdaten.js, Fenster in ../darstellung/aufstieg.js).
// z.aufstieg = { frei: [ids], ziel: [ids] }; fehlt es, ist wie bisher alles offen. „ziel“ merkt erreichte Ziele, auch wenn die Waren danach ausgegeben sind.
import { RAENGE, START, FELDER } from "./aufstiegdaten.js";
import { t, tx } from "../sprache.js";
import { bevoelkerung, kaempfer } from "./wirtschaft.js";

const felderMap = new Map(FELDER.map(f => [f.id, f]));

export function feld(id) {
  return felderMap.get(id) || null;
}

export function fortschritt(bedingung, z, karte) {
  if (!bedingung) return { ist: 0, soll: 1, erfuellt: false };
  const soll = bedingung.n || 1;
  let ist = 0;

  switch (bedingung.art) {
    case "bewohner":
      ist = bevoelkerung(z);
      break;
    case "krieger":
      ist = kaempfer(z);
      break;
    case "gebiete":
      ist = Object.values(z.besitz).filter(b => b === "spieler").length;
      break;
    case "lager":
      ist = z.lager[bedingung.ware] || 0;
      break;
    case "gebaeude":
      let zaehler = 0;
      for (const [gebietId, bauplaetze] of Object.entries(z.bebaut)) {
        if (z.besitz[gebietId] !== "spieler") continue;
        for (const b of bauplaetze) {
          if (b && b.typ === bedingung.typ && b.stufe >= bedingung.stufe) zaehler++;
        }
      }
      ist = zaehler;
      break;
    case "merkmal":
      if (bedingung.merkmal === "erz") {
        for (const [gebietId] of Object.entries(z.besitz)) {
          if (z.besitz[gebietId] !== "spieler") continue;
          const g = karte.gebiete.find(x => x.id === gebietId);
          if (g && g.ressourcen && (g.ressourcen.kupfererz > 0 || g.ressourcen.zinnerz > 0 || g.ressourcen.eisenerz > 0)) {
            ist = 1;
            break;
          }
        }
      } else if (bedingung.merkmal === "hafen") {
        for (const [gebietId] of Object.entries(z.besitz)) {
          if (z.besitz[gebietId] !== "spieler") continue;
          const g = karte.gebiete.find(x => x.id === gebietId);
          if (g && g.bauplaetze && g.bauplaetze.some(bp => bp.kai === true)) {
            ist = 1;
            break;
          }
        }
      }
      break;
    default:
      return { ist: 0, soll: 1, erfuellt: false };
  }

  ist = Math.floor(ist);
  if (ist > soll) ist = soll;
  return { ist, soll, erfuellt: ist >= soll };
}

export function rang(frei) {
  let maxRang = 1;
  for (const id of frei) {
    const f = feld(id);
    if (f && f.aufstieg && f.aufstieg > maxRang) {
      maxRang = f.aufstieg;
    }
  }
  return maxRang;
}

export function rangName(n) {
  if (n <= RAENGE.length) {
    return tx(RAENGE[n - 1], "name");
  }
  const letzter = tx(RAENGE[RAENGE.length - 1], "name");
  return `${letzter} ${n - RAENGE.length + 1}`;
}

export function zustand(id, z, karte) {
  const f = feld(id);
  if (!f) return "gesperrt";
  if (!z.aufstieg) return "gesperrt";
  if (z.aufstieg.frei.includes(id)) return "frei";

  const aktuellerRang = rang(z.aufstieg.frei);
  if (f.rang > aktuellerRang) return "gesperrt";

  const freiSet = new Set(z.aufstieg.frei);
  const alleBrauchtFrei = f.braucht.every(b => freiSet.has(b));
  if (!alleBrauchtFrei) return "gesperrt";

  const inZiel = z.aufstieg.ziel.includes(id);
  const bedingungErfuellt = fortschritt(f.bedingung, z, karte).erfuellt;

  if (inZiel || bedingungErfuellt) {
    return "bereit";
  }
  return "offen";
}

export function freiAus(frei) {
  const ergebnis = { ...START };
  for (const id of frei) {
    const f = feld(id);
    if (!f) continue;
    for (const [typ, stufe] of Object.entries(f.gibt)) {
      if (stufe > (ergebnis[typ] || 0)) {
        ergebnis[typ] = stufe;
      }
    }
  }
  return ergebnis;
}

export function aufstiegStarten(z) {
  z.aufstieg = { frei: [], ziel: [] };
  z.freigeschaltet = freiAus([]);
}

export function aufstiegLaden(z) {
  if (!z.aufstieg) return;
  if (typeof z.aufstieg !== "object") z.aufstieg = {};
  const alsListe = (x) => (Array.isArray(x) ? x : []);
  const gueltigeFeldIds = new Set(FELDER.map(f => f.id));
  
  const saubereFrei = [];
  const seenFrei = new Set();
  for (const id of alsListe(z.aufstieg.frei)) {
    if (gueltigeFeldIds.has(id) && !seenFrei.has(id)) {
      saubereFrei.push(id);
      seenFrei.add(id);
    }
  }

  const saubereZiel = [];
  const seenZiel = new Set();
  for (const id of alsListe(z.aufstieg.ziel)) {
    if (gueltigeFeldIds.has(id) && !seenZiel.has(id)) {
      saubereZiel.push(id);
      seenZiel.add(id);
    }
  }

  z.aufstieg.frei = saubereFrei;
  z.aufstieg.ziel = saubereZiel;
  z.freigeschaltet = freiAus(saubereFrei);
}

export function aufstiegTakt(z, karte) {
  if (!z.aufstieg) return [];
  const neuErreicht = [];
  
  for (const f of FELDER) {
    const zt = zustand(f.id, z, karte);
    if (zt === "offen" || zt === "bereit") {
      const fp = fortschritt(f.bedingung, z, karte);
      if (fp.erfuellt && !z.aufstieg.ziel.includes(f.id)) {
        z.aufstieg.ziel.push(f.id);
        neuErreicht.push(f.id);
      }
    }
  }
  return neuErreicht;
}

export function freischalten(z, karte, id) {
  if (!z.aufstieg) return { ok: false };
  const zt = zustand(id, z, karte);
  if (zt !== "bereit") return { ok: false };

  const alterRang = rang(z.aufstieg.frei);
  
  z.aufstieg.frei.push(id);
  z.freigeschaltet = freiAus(z.aufstieg.frei);
  
  const neuerRang = rang(z.aufstieg.frei);
  const rangGestiegen = neuerRang > alterRang;

  return { 
    ok: true, 
    neuerRang: rangGestiegen ? neuerRang : null 
  };
}

export function bereiteFelder(z, karte) {
  const ergebnis = [];
  for (const f of FELDER) {
    if (zustand(f.id, z, karte) === "bereit") {
      ergebnis.push(f.id);
    }
  }
  return ergebnis;
}

export function fehlt(typ, stufe) {
  for (const f of FELDER) {
    if (f.gibt[typ] && f.gibt[typ] >= stufe) {
      return f;
    }
  }
  return null;
}

export function zielText(bedingung, warenName) {
  if (!bedingung) return t("Ziel", "Goal");
  const n = bedingung.n || 1;

  switch (bedingung.art) {
    case "bewohner":
      return t(`${n} Bewohner haben`, `Have ${n} people`);
    case "krieger":
      return t(`${n} Krieger haben`, `Have ${n} warriors`);
    case "gebiete":
      return t(`${n} Gebiete besitzen`, `Own ${n} territories`);
    case "lager":
      const name = warenName(bedingung.ware);
      return t(`${n} ${name} im Lager haben`, `Have ${n} ${name} in store`);
    case "merkmal":
      if (bedingung.merkmal === "erz") {
        return t("Ein Gebiet mit Erz besitzen", "Own a territory with ore");
      }
      if (bedingung.merkmal === "hafen") {
        return t("Ein Gebiet mit Hafen besitzen", "Own a territory with a harbour");
      }
      break;
    case "gebaeude":
      const typName = bedingung.typ === "mine" ? t("Minen", "mines") : t("Holzfällerhütten", "Woodcutter's Huts");
      return bedingung.stufe > 1 ? t(`${n} ${typName} auf Stufe ${bedingung.stufe} haben`, `Have ${n} ${typName} at level ${bedingung.stufe}`) : t(`${n} ${typName} haben`, `Have ${n} ${typName}`);
  }
  return t("Ziel", "Goal");
}

export function pruefen(felder, start) {
  const fehler = [];
  const ids = new Set();
  const felderMap = new Map();

  // 1. Doppelte IDs
  for (const f of felder) {
    if (ids.has(f.id)) {
      fehler.push(`Doppelte ID: ${f.id}`);
    }
    ids.add(f.id);
    felderMap.set(f.id, f);
  }

  // 2. Unbekannte Vorgänger
  for (const f of felder) {
    for (const b of f.braucht) {
      if (!felderMap.has(b)) {
        fehler.push(`Feld ${f.id}: Unbekannter Vorgänger ${b}`);
      }
    }
  }

  // 3. Kreis (einfache DFS)
  const besuchte = new Set();
  const aufStack = new Set();
  
  function dfs(id) {
    if (aufStack.has(id)) {
      fehler.push("Kreis im Freischaltbaum");
      return;
    }
    if (besuchte.has(id)) return;
    
    besuchte.add(id);
    aufStack.add(id);
    const f = felderMap.get(id);
    if (f) {
      for (const b of f.braucht) {
        if (felderMap.has(b)) {
          dfs(b);
        }
      }
    }
    aufStack.delete(id);
  }
  
  for (const id of ids) {
    dfs(id);
  }

  // 4. Vorgänger mit höherem Rang
  for (const f of felder) {
    for (const b of f.braucht) {
      const bf = felderMap.get(b);
      if (bf && bf.rang > f.rang) {
        fehler.push(`Feld ${f.id}: Vorgänger ${b} hat höheren Rang`);
      }
    }
  }

  // 5. Rang-Regeln
  const maxRang = Math.max(...felder.map(f => f.rang));
  for (let r = 2; r <= maxRang; r++) {
    const aufsteiger = felder.filter(f => f.aufstieg === r);
    if (aufsteiger.length !== 1) {
      fehler.push(`Rang ${r}: Benötigt genau ein Feld mit aufstieg ${r}, gefunden: ${aufsteiger.length}`);
    } else {
      const f = aufsteiger[0];
      if (f.rang !== r - 1) {
        fehler.push(`Rang ${r}: Aufsteiger ${f.id} steht im falschen Rang (${f.rang} statt ${r - 1})`);
      }
    }
  }

  // 6. Zwei Felder desselben Rangs am selben Ort
  const orte = new Map();
  for (const f of felder) {
    const ortKey = `${f.rang}-${f.ort[0]}-${f.ort[1]}`;
    if (orte.has(ortKey)) {
      fehler.push(`Rang ${f.rang}, Ort [${f.ort}]: Kollision mit ${orte.get(ortKey)}`);
    } else {
      orte.set(ortKey, f.id);
    }
  }

  // 7. Gibt, das nichts bringt
  for (const f of felder) {
    for (const [typ, stufe] of Object.entries(f.gibt)) {
      if (stufe <= (start[typ] || 0)) {
        fehler.push(`Feld ${f.id}: Gibt ${typ} Stufe ${stufe}, was nicht über Start (${start[typ] || 0}) hinausgeht`);
      }
    }
  }

  return fehler;
}
