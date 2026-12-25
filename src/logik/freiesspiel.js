// Freies Spiel (Wunsch Sebastian 25.12.2026, Bildschirm „Kriegsrat“): eigene Karten, Auswahl und Vorbereitung. Etappe 1: friedlich („In Ruhe bauen“).
export const KARTEN = [
  { id: "zwillingsufer", plaetze: 2, ab: null },
  { id: "dreibund", plaetze: 3, ab: "m5_gluttal" },
  { id: "vierwinde", plaetze: 4, ab: "m10_eisriese" }
];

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
  return { karte: "zwillingsufer", platz: 0, vorrat: "normal", bauen: "offen", modus: "friedlich" };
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

  // Modus ist immer friedlich
  const modus = "friedlich";

  return { karte: karteId, platz, vorrat, bauen, modus };
}

// Erzeugt den Speicher-Namen
export function speicherName(a) {
  return SPEICHER_VORSATZ + a.karte;
}

const BESETZEN = { art: "besetzen", kosten: { nahrung: 40 } };   // friedlich: jedes Gebiet lässt sich ohne Kampf besetzen

// Kartendaten für ein freies Spiel (Kopie; die Originaldaten bleiben unverändert): Startplatz, Vorräte, friedlich (keine Wächter, keine KI), kein Ruhm.
// def.startplaetze = Gebiets-ids in der Reihenfolge der Platznummern. Das Langhaus steht auf dem ersten Bauplatz des Startgebiets.
export function karteVorbereiten(def, a) {
  const k = JSON.parse(JSON.stringify(def)), plaetze = k.startplaetze || [], faktor = VORRAETE[a?.vorrat] || 1;
  const start = plaetze[a?.platz] || plaetze[0] || k.gebiete.find((g) => g.besitz === "spieler").id;
  for (const g of k.gebiete) {
    g.besitz = g.id === start ? "spieler" : "neutral";
    g.eroberung = g.id === start ? null : { ...BESETZEN, kosten: { ...(g.eroberung?.art === "besetzen" && g.eroberung.kosten || BESETZEN.kosten) } };
  }
  k.start = { ...k.start, gebaeude: [{ gebiet: start, platz: 0, typ: "langhaus", stufe: 1, arbeiter: 0 }],
    lager: Object.fromEntries(Object.entries(k.start?.lager || {}).map(([w, n]) => [w, Math.round(n * faktor)])) };
  delete k.ki;
  k.friedlich = true; k.ohneRuhm = true;
  return k;
}
