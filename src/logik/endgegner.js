// Endgegner-Anzeige (Wunsch Sebastian 24.12.2026): breiter Lebensbalken oben mit Namen, Auftritt, „Besiegt“.
// Hier steht nur die reine Logik (keine Spielregeln, kein Speichern, kein DOM) – gezeichnet wird in ../darstellung/endgegner.js.
// Welche Einheit ein Endgegner ist, steht in der Tabelle ENDGEGNER: ein weiterer Endgegner (z. B. gegner_hrafnkel) braucht nur einen Eintrag.

export const ENDGEGNER = {
  eisriese: {
    name: "Der Eisriese", name_en: "The Ice Giant",
    unter: "Wächter des Riesengrabs", unter_en: "Guardian of the Giant's Grave",
    farbe: "#8fd0ff",   // Eisblau (Balken, Schein, Schriftzug)
  },
  // Boss mitten in Akt 1 (Mission 4, Wunsch Sebastian 24.12.2026): bewusst kleiner als der Eisriese. Dieselbe Bestie steht auch auf anderen
  // Karten (Espenhain), heißt dort aber nicht „Frostherz“ – darum gilt der Eintrag nur auf der Karte „frostpass“.
  fjordbestie: {
    name: "Das Frostherz", name_en: "The Frostheart",
    unter: "Wächter des Frostpasses", unter_en: "Guardian of the Frost Pass",
    farbe: "#9db8ff", klein: true, karten: ["frostpass", "gluttal"],
    je_karte: { gluttal: { klein: false, unter: "Will die Urglut löschen", unter_en: "Out to quench the Primal Ember" } },
  },
};

export const MARKEN = [0.75, 0.5, 0.25];    // Markierungen am Balken (Standard; hat der Endgegner eine „wut“, steht die letzte Marke bei deren Schwelle)
export const KRITISCH = 0.25;               // darunter pulsiert der Balken (Standard, sonst die letzte Marke)
export const NAEHE = 8;                     // Karteneinheiten: so nah muss eine eigene Einheit sein
export const NACHLAUF_S = 6;                // so lange (echte Sekunden) bleibt die Anzeige ohne Kampf und ohne Nähe
export const BESIEGT_S = 2.6;               // so lange steht „Besiegt“

// karte = Kennung der Karte; Einträge mit „karten“ gelten nur dort
const _endgegnerDefCache = new Map();
export function endgegnerDef(typ, karte) {
  const key = typ + "|" + karte;
  if (_endgegnerDefCache.has(key)) return _endgegnerDefCache.get(key);
  const d = typ && Object.prototype.hasOwnProperty.call(ENDGEGNER, typ) ? ENDGEGNER[typ] : null;
  const result = d && (!d.karten || d.karten.includes(karte)) ? (d.je_karte?.[karte] ? { ...d, ...d.je_karte[karte] } : d) : null;
  _endgegnerDefCache.set(key, result);
  return result;
}

// Anteil 0..1 (LP/Maximum), nie außerhalb
export function anteilVon(lp, max) {
  if (!(max > 0) || !Number.isFinite(lp)) return 0;
  return Math.max(0, Math.min(1, lp / max));
}
// Wie viele Markierungen (75/50/25 %) sind schon unterschritten (0..3)?
export function stufeVon(anteil, marken) { return (Array.isArray(marken) ? marken : MARKEN).filter((m) => anteil < m).length; }
export const kritisch = (anteil, grenze) => anteil < (grenze > 0 && grenze < 1 ? grenze : KRITISCH);   // grenze nur als Bruch zwischen 0 und 1 gültig (auch unter .map() sicher)
// Marken eines Endgegners: 75 % und 50 %, die letzte bei der Wut-Schwelle (einheiten.json „wut.ab“), ohne Wut bei 25 %
export function markenVon(md) { const ab = md?.wut?.ab; return [0.75, 0.5, ab > 0 && ab < 0.5 ? ab : 0.25]; }
// Wut-Angaben für die Anzeige, aus den Daten (ganze Prozent): { angriff, takt } oder null
export function wutInfoVon(md) {
  const w = md?.wut;
  return w ? { angriff: Math.round((w.angriff || 0) * 100), takt: Math.round((w.takt || 0) * 100) } : null;
}

export function neuerZustand() {
  return { typ: null, id: null, bis: 0, besiegtBis: 0, gezeigt: new Set(), sah: false, wutAlt: null, geflohen: false };
}

// Ein Schritt. e = {
//   einheiten, defs (E.einheiten), meine (deine Einheiten), jetzt (echte Sekunden), armeeZeit (Spielzeit der Armee),
//   karte (Kennung der Karte), sichtbar(u) → false im Nebel, gebiet?(u) → Gebiets-Kennung (für „im selben Gebiet“),
//   aus (true: Filmszene, Einsatzbesprechung … → Anzeige weg), ende (true: Mission ist zu Ende → weg, nur ein eben gefallener Gegner zeigt noch „Besiegt“) }
// Ergebnis: { phase: "aus" | "an" | "besiegt", typ, def, lp, max, anteil, stufe, kritisch, auftritt, marken, wut, wutInfo, wutEintritt }
//   auftritt ist nur im ersten Schritt true, in dem der Typ in dieser Mission erscheint.
//   wut = der Endgegner ist (laut Spielstand, u.wut) gerade in Wut; wutInfo = { angriff, takt } in % (nur bei Typen mit „wut“);
//   wutEintritt ist nur in dem Schritt true, in dem die Wut vor den Augen der Anzeige beginnt (nicht beim bloßen Wiedersehen eines Standes, der schon in Wut war).
export function schritt(st, e) {
  const aus = (extra = {}) => ({ phase: "aus", typ: null, def: null, lp: 0, max: 0, anteil: 0, stufe: 0, kritisch: false, auftritt: false, marken: MARKEN, wut: false, wutInfo: null, wutEintritt: false, ...extra });
  const jetzt = e.jetzt || 0;
  if (e.aus) { st.sah = false; st.besiegtBis = 0; st.bis = 0; return aus(); }

  // Gerade besiegt: „Besiegt“ bleibt kurz stehen, Balken leer
  if (st.besiegtBis > jetzt) {
    const def = endgegnerDef(st.typ, e.karte), md = e.defs?.[st.typ];
    return { phase: "besiegt", typ: st.typ, def, lp: 0, max: md?.lp || 0, anteil: 0, stufe: MARKEN.length, kritisch: true, auftritt: false, marken: markenVon(md), wut: false, wutInfo: wutInfoVon(md), wutEintritt: false, geflohen: !!st.geflohen };
  }
  st.besiegtBis = 0;

  // Kandidat: lebender Endgegner, den man sieht (Nebel verrät nichts)
  const liste = (e.einheiten || []).filter((u) => u && endgegnerDef(u.typ, e.karte) && u.lp > 0 && !u.flucht && e.sichtbar(u));
  const meine = e.meine || [];
  let boss = null, aktiv = false;
  for (const u of liste) {
    const nah = meine.some((m) => Math.hypot(m.x - u.x, m.y - u.y) <= NAEHE || (e.gebiet && e.gebiet(m) != null && e.gebiet(m) === e.gebiet(u)));
    const kampf = e.armeeZeit - (u.imKampf ?? -99) < 3 || e.armeeZeit - (u.getroffen ?? -99) < 3;
    if (nah || kampf) { boss = u; aktiv = true; break; }
    if (st.id === u.id && !boss) boss = u;
  }
  if (aktiv) st.bis = jetzt + NACHLAUF_S;

  // Der gemerkte Endgegner ist nicht mehr zu sehen: gefallen → „Besiegt“, sonst (Nebel, weit weg) still weg
  if (st.id != null && (!boss || boss.id !== st.id)) {
    const noch = (e.einheiten || []).some((u) => u && u.id === st.id && u.lp > 0 && !u.flucht);
    if (!noch && st.sah) { st.besiegtBis = jetzt + BESIEGT_S; st.sah = false; st.geflohen = (e.einheiten || []).some((u) => u && u.id === st.id && u.lp > 0 && u.flucht); return schritt(st, e); }
  }
  if (e.ende) { st.sah = false; return aus(); }   // Mission zu Ende (Siegfenster/Abschlussszene folgt): nichts mehr anzeigen, außer dem eben begonnenen „Besiegt“
  if (!boss || !(st.bis > jetzt)) { st.sah = false; return aus(); }   // unsichtbar, weit weg oder lange kein Kampf: Anzeige weg

  const def = endgegnerDef(boss.typ, e.karte), md = e.defs?.[boss.typ], max = md?.lp || boss.lp || 1;
  const auftritt = !st.gezeigt.has(boss.typ);
  st.gezeigt.add(boss.typ);
  st.typ = boss.typ; st.id = boss.id; st.sah = true;
  const anteil = anteilVon(boss.lp, max), marken = markenVon(md), wutInfo = wutInfoVon(md), wut = !!(wutInfo && boss.wut);
  const wutEintritt = wut && st.wutAlt === false;   // nur wenn die Anzeige ihn eben noch ohne Wut gesehen hat
  st.wutAlt = wutInfo ? wut : null;
  return { phase: "an", typ: boss.typ, def, lp: Math.ceil(boss.lp), max, anteil, stufe: stufeVon(anteil, marken), kritisch: kritisch(anteil, marken[2]), auftritt, marken, wut, wutInfo, wutEintritt };
}
