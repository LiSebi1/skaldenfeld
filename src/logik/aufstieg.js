// Freies Spiel „Aufstieg“: Regeln des Freischalt-Baums (reine Logik; Felder und Ränge in aufstiegdaten.js, Fenster in ../darstellung/aufstieg.js).
// z.aufstieg = { frei: [ids], ziel: [ids] }; fehlt es, ist wie bisher alles offen. „ziel“ merkt erreichte Ziele, auch wenn die Waren danach ausgegeben sind.
import { RAENGE, START, FELDER } from "./aufstiegdaten.js";
import { t, tx } from "../sprache.js";
import { bevoelkerung, kaempfer } from "./wirtschaft.js";

const felderMap = new Map(FELDER.map(f => [f.id, f]));

export function feld(id) {
  return felderMap.get(id) || null;
}

// Freies Spiel gegen einen Gegner: Was ihm gehört, kannst du nicht ohne Kampf haben. Damit „n Gebiete besitzen“ nie zur Sackgasse wird, zählt sein Land
// bei der verlangten Zahl nicht mit: für ein Gebiet alles, was er hat; für ein Feld im Aufstieg alles über seinen Stammsitz hinaus (Test: tests/gegner.test.js).
export function angepasst(bedingung, z, fuerGebiet = false) {
  if (bedingung?.art !== "gebiete" || bedingung.fest || !z?.frei?.gegner) return bedingung;
  const weg = Object.values(z.besitz).filter((b) => b === "gegner").length - (fuerGebiet ? 0 : 1);
  return weg > 0 ? { ...bedingung, n: Math.max(1, bedingung.n - weg), fest: true } : { ...bedingung, fest: true };
}

export function fortschritt(bedingung, z, karte) {
  if (!bedingung) return { ist: 0, soll: 1, erfuellt: false };
  bedingung = angepasst(bedingung, z);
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
    case "ruhm":
      ist = z.frei?.ruhm || 0;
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
  if (z.aufstieg.merk !== undefined) merkSaeubern(z);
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
  if (z.aufstieg.merk) merkSaeubern(z);   // erreichtes Zwischenziel fällt weg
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

// Ein Gebäude mit Artikel, allein, mehrere (deutsch / englisch)
const HAEUSER = {
  langhaus: ["ein Langhaus", "Langhaus", "Langhäuser", "a Longhouse", "Longhouse", "Longhouses"], haus: ["ein Wohnhaus", "Wohnhaus", "Wohnhäuser", "a House", "House", "Houses"],
  holzfaeller: ["eine Holzfällerhütte", "Holzfällerhütte", "Holzfällerhütten", "a Woodcutter's Hut", "Woodcutter's Hut", "Woodcutter's Huts"], jaeger: ["eine Jagdhütte", "Jagdhütte", "Jagdhütten", "a Hunter's Lodge", "Hunter's Lodge", "Hunter's Lodges"],
  hof: ["einen Viehhof", "Viehhof", "Viehhöfe", "a Cattle Farm", "Cattle Farm", "Cattle Farms"], fischer: ["eine Fischerhütte", "Fischerhütte", "Fischerhütten", "a Fisher's Hut", "Fisher's Hut", "Fisher's Huts"],
  getreidefarm: ["eine Getreidefarm", "Getreidefarm", "Getreidefarmen", "a Grain Farm", "Grain Farm", "Grain Farms"], steinmetz: ["einen Steinbruch", "Steinbruch", "Steinbrüche", "a Quarry", "Quarry", "Quarries"],
  mine: ["eine Mine", "Mine", "Minen", "a Mine", "Mine", "Mines"], schmelze: ["eine Schmelze", "Schmelze", "Schmelzen", "a Smelter", "Smelter", "Smelters"], koehlerei: ["eine Köhlerei", "Köhlerei", "Köhlereien", "a Charcoal Kiln", "Charcoal Kiln", "Charcoal Kilns"],
  handelsposten: ["einen Handelsposten", "Handelsposten", "Handelsposten", "a Trading Post", "Trading Post", "Trading Posts"], schmiede: ["eine Schmiede", "Schmiede", "Schmieden", "a Smithy", "Smithy", "Smithies"],
  kriegerhalle: ["eine Kriegerhalle", "Kriegerhalle", "Kriegerhallen", "a Warrior Hall", "Warrior Hall", "Warrior Halls"], wachturm: ["einen Wachturm", "Wachturm", "Wachtürme", "a Watchtower", "Watchtower", "Watchtowers"], lager: ["ein Lagerhaus", "Lagerhaus", "Lagerhäuser", "a Storehouse", "Storehouse", "Storehouses"]
};
export function gebaeudeText(typ, stufe, n) {
  const h = HAEUSER[typ]; if (!h) return typ;
  const satz = (de, en) => t(de[0].toUpperCase() + de.slice(1) + " haben", "Have " + en);
  if (n > 1) return satz(n + " " + h[2] + (stufe > 1 ? " auf Stufe " + stufe : ""), n + " " + h[5] + (stufe > 1 ? " at level " + stufe : ""));
  return stufe > 1 ? satz(h[1] + " auf Stufe " + stufe, "the " + h[4] + " at level " + stufe) : satz(h[0], h[3]);
}

// Welches Feld muss erst frei sein, damit eine Bedingung überhaupt erfüllbar ist? null = nichts im Weg (oder „Alles offen“)
export function feldFuerBedingung(bedingung, z) {
  if (!z.aufstieg) return null;
  const [typ, stufe] = bedingung.art === "gebaeude" ? [bedingung.typ, bedingung.stufe || 1] : bedingung.art === "krieger" ? ["kriegerhalle", 1] : [null, 0];
  return typ && (z.freigeschaltet?.[typ] || 0) < stufe ? fehlt(typ, stufe) : null;
}

// Welche Gebiete haben, was eine Bedingung braucht (Erz, Hafen)? Eigene zuerst. null = Ort spielt keine Rolle
const ERZE = ["kupfererz", "zinnerz", "eisenerz"];
export function woGibtEs(bedingung, z, karte) {
  const erze = bedingung.art === "merkmal" && bedingung.merkmal === "erz" ? ERZE : bedingung.art === "gebaeude" && bedingung.typ === "mine" ? ERZE : bedingung.art !== "lager" ? null
    : ERZE.includes(bedingung.ware) ? [bedingung.ware] : null;
  const passt = erze ? (g) => erze.some((r) => (z.vorrat?.[g.id]?.[r] ?? g.ressourcen?.[r] ?? 0) > 0) : bedingung.merkmal === "hafen" ? (g) => g.bauplaetze.some((p) => p.kai) : null;
  if (!passt) return null;
  const l = karte.gebiete.filter(passt), eigen = (g) => z.besitz[g.id] === "spieler";
  return [...l.filter(eigen), ...l.filter((g) => !eigen(g))].map((g) => ({ id: g.id, eigen: eigen(g) }));
}

// z (freiwillig): dann steht bei „Gebiete besitzen“ die Zahl, die gegen einen Gegner wirklich gilt
export function zielText(bedingung, warenName, z = null) {
  if (!bedingung) return t("Ziel", "Goal");
  bedingung = angepasst(bedingung, z);
  const n = bedingung.n || 1;

  switch (bedingung.art) {
    case "bewohner":
      return t(`${n} Bewohner haben`, `Have ${n} people`);
    case "krieger":
      return t(`${n} Krieger haben`, `Have ${n} warriors`);
    case "gebiete":
      return n === 1 ? t("1 Gebiet besitzen", "Own 1 territory") : t(`${n} Gebiete besitzen`, `Own ${n} territories`);   // 1 nur gegen einen Gegner (angepasst)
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
      return gebaeudeText(bedingung.typ, bedingung.stufe || 1, n);
    case "ruhm":
      return t(`${n} Clan-Ruhm haben (aus der Kampagne)`, `Have ${n} Clan Renown (from the campaign)`);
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

// ---------- Zwischenziele (Wunsch Sebastian 25.12.2026): Felder im Baum merken, das Spiel zeigt den Weg dorthin ----------
export const MERK_MAX = 3;

export function wegZu(id, frei) {
  const f = feld(id);
  if (!f || frei.includes(id)) return [];
  const pfad = [];
  const besucht = new Set();

  const besuche = (fid) => {
    if (besucht.has(fid)) return;
    const ff = feld(fid);
    if (!ff) return;
    if (frei.includes(fid)) return;
    besucht.add(fid);
    for (const x of FELDER) if (x.aufstieg && x.aufstieg <= ff.rang) besuche(x.id);   // die Felder, die in seinen Rang führen
    ff.braucht.forEach(besuche);
    pfad.push(fid);
  };

  besuche(id);

  const rangVon = (fid) => feld(fid)?.rang || 0;
  const aufstiegVon = (fid) => feld(fid)?.aufstieg || 0;

  pfad.sort((a, b) => {
    const ra = rangVon(a), rb = rangVon(b);
    const aa = aufstiegVon(a), ab = aufstiegVon(b);
    if (ra !== rb) return ra - rb;
    if (aa !== ab) return aa - ab;
    return 0;
  });

  return pfad;
}

export function merken(z, id) {
  if (!z || !z.aufstieg) return { ok: false, voll: false };
  const f = feld(id);
  if (!f) return { ok: false, voll: false };
  if (z.aufstieg.frei.includes(id)) return { ok: false, voll: false };
  
  const merk = z.aufstieg.merk || [];
  const istGemerkt = merk.includes(id);
  
  if (istGemerkt) {
    z.aufstieg.merk = merk.filter(m => m !== id);
    return { ok: true, gemerkt: false };
  }
  
  if (merk.length >= MERK_MAX) return { ok: false, voll: true };
  
  z.aufstieg.merk = [...merk, id];
  return { ok: true, gemerkt: true };
}

export function gemerkt(z, id) {
  if (!z || !z.aufstieg || !z.aufstieg.merk) return false;
  return z.aufstieg.merk.includes(id);
}

export function merkSaeubern(z) {
  if (!z || !z.aufstieg) return;
  if (!Array.isArray(z.aufstieg.merk)) {
    z.aufstieg.merk = [];
    return;
  }
  const saubere = [];
  const gesehen = new Set();
  for (const id of z.aufstieg.merk) {
    if (typeof id !== "string" || gesehen.has(id)) continue;
    const f = feld(id);
    if (!f) continue;
    if (z.aufstieg.frei.includes(id)) continue;
    saubere.push(id);
    gesehen.add(id);
  }
  z.aufstieg.merk = saubere.slice(0, MERK_MAX);
}

export function zwischenziele(z, karte) {
  if (!z || !z.aufstieg || !z.aufstieg.merk) return [];
  const ergebnis = [];
  for (const id of z.aufstieg.merk) {
    if (z.aufstieg.frei.includes(id) || !feld(id)) continue;
    const weg = wegZu(id, z.aufstieg.frei);
    if (weg.length === 0) continue;
    
    let schrittId = null;
    let istBereit = false;
    
    for (const wid of weg) {
      const zustaend = zustand(wid, z, karte);
      if (zustaend === "bereit") {
        schrittId = wid;
        istBereit = true;
        break;
      }
      if (zustaend === "offen" && !schrittId) {
        schrittId = wid;
      }
    }
    
    if (!schrittId) continue;
    
    const schrittFeld = feld(schrittId);
    let ist = 0, soll = 0;
    if (schrittFeld.bedingung) {
      const prog = fortschritt(schrittFeld.bedingung, z, karte);
      ist = prog.ist;
      soll = prog.soll;
      if (istBereit) ist = soll;
    }
    
    ergebnis.push({
      id,
      offen: weg.length,
      schritt: schrittId,
      bereit: istBereit,
      ist,
      soll
    });
  }
  return ergebnis;
}
