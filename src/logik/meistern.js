// Freies Spiel „Karte meistern“ (Wunsch Sebastian 25.12.2026): Ziele, Dorf-Kennung und Zähler je Karte im Kampagnen-Stand (kamp.gemeistert).
import { FELDER } from "./aufstiegdaten.js";
import { t } from "../sprache.js";

export function meisterZiele(z, karte) {
  const gebiete = karte.gebiete.map(g => g.id);
  const eigene = gebiete.filter(id => z.besitz?.[id] === "spieler");
  
  let langhausStufe = 0;
  for (const id of eigene) {
    for (const b of z.bebaut?.[id] || []) if (b?.typ === "langhaus" && b.stufe > langhausStufe) langhausStufe = b.stufe;
  }

  const ziele = [
    {
      id: "gebiete",
      text: t("Alle Gebiete besitzen", "Own all territories"),
      ist: eigene.length,
      soll: karte.gebiete.length,
      erfuellt: eigene.length >= karte.gebiete.length
    },
    {
      id: "langhaus",
      text: t("Langhaus auf Stufe 3", "Longhouse at level 3"),
      ist: langhausStufe,
      soll: 3,
      erfuellt: langhausStufe >= 3
    }
  ];

  if (z.aufstieg) {
    const bekannte = new Set(z.aufstieg.frei || []);
    // Nur IDs zählen, die in FELDER existieren
    const gueltige = FELDER.map(f => f.id).filter(id => bekannte.has(id));
    ziele.push({
      id: "aufstieg",
      text: t("Alle Felder im Aufstieg frei", "All Rise fields unlocked"),
      ist: gueltige.length,
      soll: FELDER.length,
      erfuellt: gueltige.length >= FELDER.length
    });
  }

  if (z.frei?.gegner) {
    const weg = !!z.gegner?.besiegt;
    ziele.push({ id: "gegner", text: t("Gegner besiegt", "Foe defeated"), ist: weg ? 1 : 0, soll: 1, erfuellt: weg });
  }

  return ziele;
}

export function dorfKennung(z, zufall = Math.random) {
  if (!z.frei) z.frei = {};
  if (typeof z.frei.dorf === "string" && z.frei.dorf.length > 0) {
    return z.frei.dorf;
  }
  
  const zeichen = "abcdefghijklmnopqrstuvwxyz0123456789";
  let kennung = "";
  for (let i = 0; i < 8; i++) {
    kennung += zeichen[Math.floor(zufall() * zeichen.length)];
  }
  z.frei.dorf = kennung;
  return kennung;
}

export function meistern(z, karte, kamp) {
  const ziele = meisterZiele(z, karte);
  const alleErfuellt = ziele.every(z => z.erfuellt);
  
  if (z.frei?.gemeistert) {
    return { neu: false, anzahl: anzahlGemeistert(kamp, karte.id) };
  }
  
  if (!alleErfuellt) {
    return { neu: false, anzahl: anzahlGemeistert(kamp, karte.id) };
  }

  const dorf = dorfKennung(z);
  
  if (!kamp) kamp = {};
  if (!kamp.gemeistert || typeof kamp.gemeistert !== "object" || Array.isArray(kamp.gemeistert)) kamp.gemeistert = {};
  if (!Array.isArray(kamp.gemeistert[karte.id])) {
    kamp.gemeistert[karte.id] = [];
  }
  
  const liste = kamp.gemeistert[karte.id];
  const neu = !liste.includes(dorf);
  
  if (neu) {
    liste.push(dorf);
    if (liste.length > 200) {
      kamp.gemeistert[karte.id] = liste.slice(-200);
    }
  }
  
  z.frei.gemeistert = true;
  
  return {
    neu,
    anzahl: kamp.gemeistert[karte.id].length
  };
}

export function anzahlGemeistert(kamp, karteId) {
  if (!kamp || !kamp.gemeistert || !Array.isArray(kamp.gemeistert[karteId])) {
    return 0;
  }
  const kennungen = new Set();
  for (const k of kamp.gemeistert[karteId]) {
    if (typeof k === "string" && k.length > 0) {
      kennungen.add(k);
    }
  }
  return kennungen.size;
}

export function gemeistertText(n) {
  if (!(n > 0)) return "";
  return t(`${n}× gemeistert`, `Mastered ${n}×`);
}

export function zielKurz(z, karte) {
  const ziele = meisterZiele(z, karte);
  const erfuellt = ziele.filter(z => z.erfuellt).length;
  return {
    erfuellt,
    gesamt: ziele.length,
    fertig: erfuellt === ziele.length
  };
}
