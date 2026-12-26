// Freies Spiel, Bildschirm „Kriegsrat“: Auswahl, Adresse und Texte (ohne Darstellung). Regeln der Karten stehen in freiesspiel.js.
import { KARTEN, karteOffen, auswahlPruefen, gegnerPruefen, GEGNER_ARTEN } from "./freiesspiel.js";
import { t } from "../sprache.js";

export const KARTENNAMEN = {
  zwillingsufer: ["Zwillingsufer", "Twin Shores"],
  dreibund: ["Dreibund-Tal", "Threefold Vale"],
  vierwinde: ["Vierwinde", "Four Winds"]
};

export function kartenName(id) {
  const namen = KARTENNAMEN[id];
  if (!namen) return "";
  return t(namen[0], namen[1]);
}

export function kartenListe(kamp) {
  return KARTEN.map(k => {
    const offen = karteOffen(k.id, kamp);
    let sperre = null;
    if (!offen) {
      if (k.ab === "m5_gluttal") {
        sperre = t("Schließe Akt 1 ab", "Complete Act 1");
      } else if (k.ab === "m10_eisriese") {
        sperre = t("Schließe Akt 2 ab", "Complete Act 2");
      }
    }
    const zeile = t(k.plaetze + " Startplätze", k.plaetze + " start spots");
    return {
      id: k.id,
      name: kartenName(k.id),
      plaetze: k.plaetze,
      offen,
      sperre,
      zeile
    };
  });
}

export function waehleKarte(auswahl, id, kamp) {
  const geprueft = auswahlPruefen(auswahl, kamp);
  if (!karteOffen(id, kamp)) {
    return geprueft;
  }
  const karteDef = KARTEN.find(k => k.id === id);
  if (!karteDef) {
    return geprueft;
  }
  let platz = geprueft.platz;
  if (platz >= karteDef.plaetze) {
    platz = 0;
  }
  return mitGegner({ ...geprueft, karte: id, platz }, geprueft.gegner);
}

export function waehlePlatz(auswahl, platz, kamp) {
  const geprueft = auswahlPruefen(auswahl, kamp);
  const karteDef = KARTEN.find(k => k.id === geprueft.karte);
  if (!karteDef) return geprueft;
  
  let neuerPlatz = geprueft.platz;
  if (typeof platz === "number" && Number.isInteger(platz) && platz >= 0 && platz < karteDef.plaetze) {
    neuerPlatz = platz;
  }
  
  // Du setzt dich auf den Platz des Gegners: ihr tauscht
  const g = geprueft.gegner;
  return mitGegner({ ...geprueft, platz: neuerPlatz }, g && g.platz === neuerPlatz ? { ...g, platz: geprueft.platz } : g);
}

// Auswahl mit diesem Gegner; passt sein Platz nicht (andere Karte), bekommt er den ersten freien
function mitGegner(a, g) {
  let gegner = null;
  if (g) {
    const plaetze = KARTEN.find(k => k.id === a.karte).plaetze;
    const platz = g.platz !== a.platz && g.platz < plaetze ? g.platz : a.platz === 0 ? 1 : 0;
    gegner = gegnerPruefen({ ...g, platz }, a.karte, a.platz);
  }
  return { ...a, modus: gegner ? "gegner" : "friedlich", gegner };
}

// gegner: null = friedlich, sonst { platz, fraktion, tempo }; was fehlt, bleibt wie gewählt (am Anfang: erster freier Platz, erste Fraktion, „gleich“).
// Ein ungültiger Wert (eigener Platz, unbekannte Fraktion) ändert nichts.
export function waehleGegner(auswahl, gegner, kamp) {
  const geprueft = auswahlPruefen(auswahl, kamp);
  if (!gegner) return mitGegner(geprueft, null);
  const neu = gegnerPruefen({ platz: geprueft.platz === 0 ? 1 : 0, fraktion: GEGNER_ARTEN[0], tempo: "gleich", ...geprueft.gegner, ...gegner }, geprueft.karte, geprueft.platz);
  return neu ? mitGegner(geprueft, neu) : geprueft;
}

export function waehleVorrat(auswahl, vorrat, kamp) {
  const geprueft = auswahlPruefen(auswahl, kamp);
  
  let neuerVorrat = geprueft.vorrat;
  if (typeof vorrat === "string" && ["wenig", "normal", "viel"].includes(vorrat)) {
    neuerVorrat = vorrat;
  }
  
  return {
    ...geprueft,
    vorrat: neuerVorrat
  };
}

export function waehleBauen(auswahl, bauen, kamp) {
  const geprueft = auswahlPruefen(auswahl, kamp);
  
  let neuerBauen = geprueft.bauen;
  if (typeof bauen === "string" && ["offen", "aufstieg"].includes(bauen)) {
    neuerBauen = bauen;
  }
  
  return {
    ...geprueft,
    bauen: neuerBauen
  };
}

// Satz im Fuß für das friedliche Spiel; mit Gegner: gegnerSatz() in gegnerwahl.js
export function satz(auswahl) {
  const a = auswahl;   // ist schon geprüft; ohne Kampagnen-Stand fielen gesperrte Karten sonst auf die erste zurück
  const karteName = kartenName(a.karte);
  const platzNummer = a.platz + 1;
  
  let vorratTextDe, vorratTextEn;
  if (a.vorrat === "wenig") {
    vorratTextDe = "wenig Vorräte";
    vorratTextEn = "few supplies";
  } else if (a.vorrat === "viel") {
    vorratTextDe = "viele Vorräte";
    vorratTextEn = "plenty of supplies";
  } else {
    vorratTextDe = "normale Vorräte";
    vorratTextEn = "normal supplies";
  }

  let bauenTextDe, bauenTextEn;
  if (a.bauen === "aufstieg") {
    bauenTextDe = "Vom kleinen Hof Rang für Rang aufsteigen, ohne Gegner.";
    bauenTextEn = "Rise rank by rank from a small farm, no foes.";
  } else {
    bauenTextDe = "In Ruhe bauen, ohne Gegner.";
    bauenTextEn = "Build in peace, no foes.";
  }

  const de = `${karteName}, Startplatz ${platzNummer}, ${vorratTextDe}. ${bauenTextDe}`;
  const en = `${karteName}, start spot ${platzNummer}, ${vorratTextEn}. ${bauenTextEn}`;
  
  return t(de, en);
}

export function adresse(auswahl) {
  const a = auswahl;   // ist schon geprüft; ohne Kampagnen-Stand fielen gesperrte Karten sonst auf die erste zurück
  let str = "./?frei=" + a.karte + "&platz=" + (a.platz + 1) + "&vorrat=" + a.vorrat;
  if (a.bauen === "aufstieg") {
    str += "&bauen=aufstieg";
  }
  if (a.gegner) str += "&gegner=" + a.gegner.fraktion + "-" + (a.gegner.platz + 1) + "-" + a.gegner.tempo;
  return str;
}

export function ausAdresse(suche, kamp) {
  if (!suche || typeof suche !== "string") return null;
  
  const params = new URLSearchParams(suche.slice(suche.indexOf("?") + 1));
  const karteId = params.get("frei");
  
  if (!karteId) return null;
  if (!karteOffen(karteId, kamp)) return null;
  
  const karteDef = KARTEN.find(k => k.id === karteId);
  if (!karteDef) return null;

  let platzStr = params.get("platz");
  let platz = 0;
  if (platzStr !== null) {
    const p = parseInt(platzStr, 10);
    if (!isNaN(p) && p >= 1 && p <= karteDef.plaetze) {
      platz = p - 1;
    }
  }

  let vorrat = params.get("vorrat");
  if (vorrat !== "wenig" && vorrat !== "normal" && vorrat !== "viel") {
    vorrat = "normal";
  }

  let bauen = params.get("bauen");
  if (bauen !== "aufstieg") {
    bauen = "offen";
  }

  const g = /^([a-z]+)-(\d{1,2})-([a-z]+)$/.exec(params.get("gegner") || "");

  return auswahlPruefen({
    karte: karteId,
    platz,
    vorrat,
    bauen,
    gegner: g ? { fraktion: g[1], platz: Number(g[2]) - 1, tempo: g[3] } : null
  }, kamp);
}

export function texte() {
  return {
    titel: t("Freies Spiel", "Free Play"),
    karte: t("Karte", "Map"),
    vorrat: t("Startvorräte", "Starting supplies"),
    wenig: t("Wenig", "Few"),
    normal: t("Normal", "Normal"),
    viel: t("Viel", "Plenty"),
    los: t("Spiel beginnen", "Start game"),
    weiter: t("Weiterspielen", "Continue"),
    neu: t("Neu beginnen", "Start over"),
    ruhm: t("Kein Ruhm im freien Spiel", "No Renown in free play"),
    du: t("Du", "You"),
    jarl: t("Dein Jarl", "Your Jarl"),
    platz: t("Startplatz", "Start spot"),
    frei: t("frei", "open"),
    hier: t("hier beginnen", "start here"),
    ruhe: t("In Ruhe bauen", "Build in peace"),
    ruheU: t("Kein Feind weit und breit", "No foe far and wide"),
    bauen: t("Bauen", "Building"),
    offen: t("Alles offen", "Everything open"),
    aufstieg: t("Aufstieg", "Rise"),
    offenU: t("Alle Gebäude und Krieger von Anfang an.", "All buildings and warriors from the start."),
    aufstiegU: t("Du beginnst klein und schaltest Rang für Rang frei.", "You start small and unlock rank by rank."),
    bald: t("bald", "soon"),
    verbuendeteBald: t("Verbündete kommen bald.", "Allies are coming soon."),
    zurueck: t("Zurück", "Back")
  };
}
