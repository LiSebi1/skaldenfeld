// Freies Spiel (Wunsch Sebastian 25.12.2026, Bildschirm „Kriegsrat“): eigene Karten, Auswahl und Vorbereitung. Etappe 1: friedlich („In Ruhe bauen“).
import { STUFEN, FOLGE, NACHBARN, HAEFEN, RUHM } from "./forderungendaten.js";
import { rundenPlan } from "./forderungenrunde.js";
import { gegnerKi, TEMPO, START_WACHE } from "./gegner.js";
export const KARTEN = [
  { id: "zwillingsufer", plaetze: 2, ab: null },
  { id: "dreibund", plaetze: 3, ab: "m5_gluttal" },
  { id: "vierwinde", plaetze: 4, ab: "m10_eisriese" }
];

// Computer-Gegner („1 gegen 1“): spielbare Fraktionen und Tempos. „frost“ fehlt noch: Frostland gehört in der Logik niemandem und lässt sich nicht als Gegner besiegen
export const GEGNER_ARTEN = ["raben"];
export const TEMPI = Object.keys(TEMPO);
// { platz, fraktion, tempo } sauber oder null (friedlich); der eigene Platz ist nie erlaubt
export function gegnerPruefen(g, karteId, eigenerPlatz) {
  const plaetze = KARTEN.find((k) => k.id === karteId)?.plaetze || 0;
  if (!g || typeof g !== "object" || !Number.isInteger(g.platz) || g.platz < 0 || g.platz >= plaetze || g.platz === eigenerPlatz) return null;
  return GEGNER_ARTEN.includes(g.fraktion) && TEMPI.includes(g.tempo) ? { platz: g.platz, fraktion: g.fraktion, tempo: g.tempo } : null;
}

export const VORRAETE = { wenig: 0.5, normal: 1, viel: 2.5 };
export const SPEICHER_VORSATZ = "skaldenfeld-heerfahrt-";   // wie die übrigen Karten ohne Mission: so gleicht der Server den Stand zwischen Geräten ab

// Prüft, ob eine Karte für den Kampagne-Stand offen ist
export function karteOffen(id, kamp) {
  const karte = KARTEN.find(k => k.id === id);
  if (!karte) return false;
  if (karte.ab === null) return true;
  return !!(kamp && kamp.missionen && kamp.missionen[karte.ab]);
}

// Erzeugt eine Standard-Auswahl
export function neueAuswahl() {
  return { karte: "zwillingsufer", platz: 0, vorrat: "normal", bauen: "offen", modus: "friedlich", gegner: null };
}

// Bereinigt eine Auswahl (null-tolerant)
export function auswahlPruefen(a, kamp) {
  const standard = neueAuswahl();
  if (!a || typeof a !== "object") return { ...standard };

  // Karte prüfen
  let karteId = a.karte;
  if (typeof karteId !== "string" || !karteOffen(karteId, kamp)) {
    karteId = "zwillingsufer";
  }
  const karteDef = KARTEN.find(k => k.id === karteId);

  // Platz bereinigen
  let platz = a.platz;
  if (typeof platz !== "number" || !Number.isInteger(platz) || platz < 0 || platz >= karteDef.plaetze) {
    platz = 0;
  }

  // Vorrat bereinigen
  let vorrat = a.vorrat;
  if (!VORRAETE.hasOwnProperty(vorrat)) {
    vorrat = "normal";
  }

  // Bauen bereinigen
  let bauen = a.bauen;
  if (bauen !== "aufstieg") {
    bauen = "offen";
  }

  // Gegner bereinigen; der Modus folgt daraus
  const gegner = gegnerPruefen(a.gegner, karteId, platz);

  return { karte: karteId, platz, vorrat, bauen, modus: gegner ? "gegner" : "friedlich", gegner };
}

// Erzeugt den Speicher-Namen: je Karte vier Dörfer („Alles offen“ oder „Aufstieg“, friedlich oder gegen einen Gegner)
export function speicherName(a) {
  return SPEICHER_VORSATZ + a.karte + (a.bauen === "aufstieg" ? "_aufstieg" : "") + (a.gegner ? "_gegner" : "");
}

// Migrated old shared storage to separate 'aufstieg' storage if applicable
export function doerferTrennen(sp) {
  const umgezogen = [];
  for (const karte of KARTEN) {
    const alterName = SPEICHER_VORSATZ + karte.id;
    const neuerName = SPEICHER_VORSATZ + karte.id + "_aufstieg";
    
    let alterText;
    try {
      alterText = sp.lies(alterName);
    } catch (e) {
      continue;
    }
    
    if (alterText === null || alterText === undefined) continue;
    
    let daten;
    try {
      daten = JSON.parse(alterText);
    } catch (e) {
      continue;
    }
    
    if (typeof daten !== "object" || daten === null) continue;
    if (typeof daten.aufstieg !== "object" || daten.aufstieg === null) continue;
    
    let neuerText;
    try {
      neuerText = sp.lies(neuerName);
    } catch (e) {
      continue;
    }
    
    if (neuerText !== null && neuerText !== undefined) continue;
    
    try {
      sp.setze(neuerName, alterText);
    } catch (e) {
      continue;
    }
    
    let pruefe;
    try {
      pruefe = sp.lies(neuerName);
    } catch (e) {
      continue;
    }
    
    if (pruefe !== alterText) continue;
    
    try {
      sp.loesche(alterName);
    } catch (e) {
      continue;
    }
    
    umgezogen.push(karte.id);
  }
  return umgezogen;
}

// Alle Speicher-Namen, je Karte: offen, aufstieg, dann beide gegen einen Gegner
export function alleSpeicherNamen() {
  const namen = [];
  for (const karte of KARTEN) {
    namen.push(SPEICHER_VORSATZ + karte.id);
    namen.push(SPEICHER_VORSATZ + karte.id + "_aufstieg");
    namen.push(SPEICHER_VORSATZ + karte.id + "_gegner");
    namen.push(SPEICHER_VORSATZ + karte.id + "_aufstieg_gegner");
  }
  return namen;
}

const BESETZEN = { art: "besetzen", kosten: { nahrung: 40 } };   // friedlich: jedes Gebiet lässt sich ohne Kampf besetzen

// Kartendaten für ein freies Spiel (Kopie; die Originaldaten bleiben unverändert): Startplatz, Vorräte, keine Wächter, kein Ruhm; friedlich oder mit einem Gegner (a.gegner) auf einem anderen Startplatz.
// def.startplaetze = Gebiets-ids in der Reihenfolge der Platznummern. Das Langhaus steht auf dem ersten Bauplatz des Startgebiets.
// Reihenfolge und Anforderungen der Gebiete: Runde 0 fest, nach jedem Meistern der Karte eine neue Mischung (a.runde, im Dorf gemerkt)
export function gebietsPlan(def, a) {
  const karte = a?.karte, folgen = FOLGE[karte]; if (!folgen) return { folge: [], stufen: [] };
  const platz = folgen[a.platz] ? a.platz : 0, runde = Number.isInteger(a.runde) && a.runde > 0 ? a.runde : 0;
  if (!runde) return { folge: folgen[platz], stufen: STUFEN[karte] };
  const erz = def.gebiete.filter((g) => ["kupfererz", "zinnerz", "eisenerz"].every((r) => g.ressourcen?.[r] > 0)).map((g) => g.id);
  return rundenPlan({ karte, platz, runde, start: def.startplaetze[platz], nachbarn: NACHBARN[karte], erz, haefen: HAEFEN[karte], ruhm: RUHM[karte] });
}
export function karteVorbereiten(def, a) {
  const k = JSON.parse(JSON.stringify(def)), plaetze = k.startplaetze || [], faktor = VORRAETE[a?.vorrat] || 1;
  const start = plaetze[a?.platz] || plaetze[0] || k.gebiete.find((g) => g.besitz === "spieler").id;
  const plan = gebietsPlan(k, a), gegner = gegnerPruefen(a?.gegner, k.id, plaetze.indexOf(start)), feind = gegner && plaetze[gegner.platz];
  for (const g of k.gebiete) {
    g.besitz = g.id === start ? "spieler" : g.id === feind ? "gegner" : "neutral";
    if (g.id === start) {
      g.eroberung = null;
    } else if (g.id === feind) {
      g.eroberung = { art: "angriff", gegner: [...START_WACHE] };   // Stammsitz: nur im Kampf zu holen
    } else {
      const stufe = plan.stufen[plan.folge.indexOf(g.id)];
      if (stufe) {
        g.eroberung = JSON.parse(JSON.stringify({ art: "besetzen", kosten: stufe.kosten, braucht: stufe.braucht || [] }));
      } else {
        g.eroberung = { ...BESETZEN, kosten: { ...(g.eroberung?.art === "besetzen" && g.eroberung.kosten || BESETZEN.kosten) } };
      }
    }
  }
  k.start = { ...k.start, gebaeude: [{ gebiet: start, platz: 0, typ: "langhaus", stufe: 1, arbeiter: 0 }],
    lager: Object.fromEntries(Object.entries(k.start?.lager || {}).map(([w, n]) => [w, Math.round(n * faktor)])) };
  delete k.ki;
  if (feind) k.ki = gegnerKi(feind, gegner.tempo, k.gebiete.length);
  k.friedlich = !feind; k.ohneRuhm = true;
  return k;
}
