// Missionen, Kampagne und Ruhm (Etappe 5) – reine Logik, deterministisch, kennt keine Darstellung.
//
// Daten: src/daten/kampagne.json (= K). Eine Mission spielt auf einer Karte; mission.aendern überschreibt Kartenwerte.
// Freigeschaltet in Mission k = K.basis + belohnung aller Missionen davor + mission.neu (Wert = höchste Stufe).
//
// Zustand im Spielstand (z.mission): { id, lh, erfuellt [bool je Ziel], ruhm, ruhmLog [{grund, n}], besiegt {typ: n}, ende: null | {art, grund} }
// Kampagnen-Fortschritt (localStorage, eigener Schlüssel): { version, missionen {id: {sterne, ruhm}}, clanRuhm }
//
// missionTakt(...) wertet die Ereignisse aus Armee/KI aus (Ruhm, besiegte Gegner), prüft Ziele, Sieg und Niederlage
// und liefert eigene Ereignisse: zielErfuellt, ruhm, sieg, niederlage.

import { gebietNachId, grenztAnEigenes } from "./gebietskarte.js";
import { ausruestungsStufe } from "./wirtschaft.js";
import { t, tx, istEnglisch } from "../sprache.js";

// Warennamen nur für die englische Meldung „Es fehlen …“ (Deutsch zeigt wie bisher die Kennung)
const WARE_EN = { holz: "Wood", stein: "Stone", nahrung: "Food", silber: "Silver", kupfererz: "Copper Ore", zinnerz: "Tin Ore", eisenerz: "Iron Ore", bronze: "Bronze", eisen: "Iron", stahl: "Steel", kohle: "Charcoal" };
const wareName = (id) => (istEnglisch() ? WARE_EN[id] || id : id);

export const KAMPAGNE_VERSION = 1;

// ---------- Kampagne ----------
export function alleMissionen(K) { return K.heerfahrten.flatMap((h) => h.missionen.map((m) => ({ ...m, heerfahrt: h.id }))); }
export function missionNach(K, id) { return alleMissionen(K).find((m) => m.id === id) || null; }

export function freigeschaltetFuer(K, id) {
  const frei = { ...K.basis };
  const hoch = (quelle) => { for (const [typ, st] of Object.entries(quelle || {})) frei[typ] = Math.max(frei[typ] || 0, st); };
  for (const m of alleMissionen(K)) {
    if (m.id === id) { hoch(m.neu); return frei; }
    hoch(m.belohnung);
  }
  return frei;
}

// Kartendaten für eine Mission (Kopie; die Originaldaten bleiben unverändert)
export function missionsKarte(K, id, kartenDef) {
  const m = missionNach(K, id);
  const def = JSON.parse(JSON.stringify(kartenDef));
  if (!m) return def;
  const a = m.aendern || {};
  for (const g of def.gebiete) if (a.besitz?.[g.id]) g.besitz = a.besitz[g.id];
  // Eroberungsart je Gebiet ändern (z. B. M7: Frost-Wachen in sonst freien Gebieten – „vom Frost bedeckt“ heißt kämpfen)
  for (const g of def.gebiete) if (a.eroberung?.[g.id]) g.eroberung = a.eroberung[g.id];
  // Zusätzliche Verteidiger je Gebiet (z. B. M10: Hrafnkel in der Rabenwacht) – werden an die Gegnerliste angehängt;
  // nur für Gebiete mit Wächter-/Angriffs-Eroberung, unbekannte Gebiete werden übergangen
  for (const g of def.gebiete) {
    const mehr = a.gegner?.[g.id];
    if (Array.isArray(mehr) && mehr.length && (g.eroberung?.art === "waechter" || g.eroberung?.art === "angriff")) g.eroberung = { ...g.eroberung, gegner: [...(g.eroberung.gegner || []), ...mehr] };
  }
  // KI: Karte < Heerfahrt (gilt für alle ihre Missionen, z. B. der Pakt Hrafnkels mit dem Frost) < Mission
  const hk = K.heerfahrten.find((h) => h.id === m.heerfahrt)?.ki;
  if (a.ki || hk) def.ki = { raben: { ...(def.ki?.raben || {}), ...(hk?.raben || {}), ...(a.ki?.raben || {}) }, frost: { ...(def.ki?.frost || {}), ...(hk?.frost || {}), ...(a.ki?.frost || {}) } };
  if (a.start) def.start = { ...def.start, ...a.start };
  if (a.winter != null) def.winter = !!a.winter;
  def.freigeschaltet = freigeschaltetFuer(K, id);
  def.mission = id;
  return def;
}

export function missionsEinheiten(K, id, E) {
  const m = missionNach(K, id);
  if (!m?.aendern?.einheiten) return E;
  const kopie = { ...E, einheiten: { ...E.einheiten } };
  for (const [typ, neu] of Object.entries(m.aendern.einheiten)) {
    if (kopie.einheiten[typ]) kopie.einheiten[typ] = { ...kopie.einheiten[typ], ...neu };
  }
  return kopie;
}
export function neueKampagne() { return { version: KAMPAGNE_VERSION, missionen: {}, clanRuhm: 0 }; }
export function kampagneLaden(text) {
  try { const k = JSON.parse(text); return k && k.version === KAMPAGNE_VERSION ? { missionen: {}, clanRuhm: 0, ...k } : neueKampagne(); } catch { return neueKampagne(); }
}
// Offen = erste Mission oder die vorherige ist geschafft
// Weltkarte der Kampagne (K.welt): Stand je Akt und Station. Ein Akt ist offen, wenn er eine Heerfahrt mit Missionen hat
// und deren erste Mission offen ist – sonst liegt er im Nebel (Name sichtbar, keine Stationen). aktuell = die erste offene,
// noch nicht geschaffte Mission (alles geschafft: die letzte).
export function weltStand(K, kamp) {
  const W = K.welt || { akte: [], stationen: {} }, ms = alleMissionen(K), erg = kamp?.missionen || {};
  const aktuell = (ms.find((m) => missionOffen(K, kamp, m.id) && !erg[m.id]) || [...ms].reverse().find((m) => missionOffen(K, kamp, m.id)) || ms[0])?.id || null;
  const hast = sterneSumme(kamp);
  const akte = W.akte.map((a) => {
    const mm = ms.filter((m) => a.heerfahrt && m.heerfahrt === a.heerfahrt);
    const offen = mm.length > 0 && missionOffen(K, kamp, mm[0].id);
    const sterne = mm.reduce((s, m) => s + (erg[m.id]?.sterne || 0), 0);
    return { ...a, name: tx(a, "name"), untertitel: tx(a, "untertitel"), zustand: offen ? "offen" : "nebel", fertig: mm.filter((m) => erg[m.id]).length, gesamt: mm.length,
      sterne, sterneMax: mm.length * 3, sterneNoetig: a.sterne_noetig || 0, sterneOk: hast >= (a.sterne_noetig || 0) };
  });
  const stationen = [];
  for (const m of ms) {
    const a = akte.find((x) => x.heerfahrt === m.heerfahrt), s = W.stationen[m.id];
    if (!a || a.zustand !== "offen" || !s) continue;
    const z = erg[m.id] ? "fertig" : missionOffen(K, kamp, m.id) ? "offen" : "gesperrt";
    stationen.push({ id: m.id, nr: m.nr, titel: tx(m, "titel"), akt: a.id, x: s.x, y: s.y, gepraege: s.gepraege || a.biom, zustand: z, sterne: erg[m.id]?.sterne || 0, aktuell: m.id === aktuell });
  }
  return { akte, stationen, aktuell, sterne: hast };
}
export function missionOffen(K, kamp, id) {
  const liste = alleMissionen(K), i = liste.findIndex((m) => m.id === id);
  if (i === 0) return true;
  if (i < 0 || !kamp.missionen[liste[i - 1].id]) return false;
  // erste Mission eines neuen Akts: zusätzlich genug Sterne aus der ganzen Saga
  if (liste[i - 1].heerfahrt !== liste[i].heerfahrt) return sterneSumme(kamp) >= sterneNoetig(K, liste[i].heerfahrt);
  return true;
}
// Sterne aller Missionen (je Mission die beste Wertung) – Bedingung für neue Akte
export function sterneSumme(kamp) { return Object.values(kamp?.missionen || {}).reduce((s, e) => s + (e?.sterne || 0), 0); }
export function sterneNoetig(K, heerfahrtId) { return K.welt?.akte?.find((a) => a.heerfahrt === heerfahrtId)?.sterne_noetig || 0; }
// Wofür gibt es in dieser Mission Ruhm? Liste [{ art, text, n, proMin? }] – nur Gegner, die man hier auch bekämpfen kann
// (Wächter/Besatzungen in nicht gesperrten Gebieten, Frostkriecher immer), dazu Ruhm-Gebiete (bonus.ruhm je Minute).
// gebiete = Kartengebiete (mit eroberung/bonus/name), besitzVon(g) → Besitz; ohne gebiete: alle Quellen.
export function ruhmQuellen(K, E, gebiete, besitzVon = (g) => g.besitz || "neutral") {
  const Q = K.ruhm_quellen || {}, out = [];
  const kaempfbar = new Set(["frostkriecher"]);
  let raben = !gebiete;
  for (const g of gebiete || []) {
    if (besitzVon(g) === "gesperrt" || besitzVon(g) === "spieler") continue;
    for (const t of g.eroberung?.gegner || []) { kaempfbar.add(t); if (t.startsWith("gegner_")) raben = true; }
  }
  if (Q.erobert) out.push({ art: "erobert", text: t("Gebiet erobert", "Territory conquered"), n: Q.erobert });
  if (Q.ueberfallAbgewehrt) out.push({ art: "ueberfall", text: t("Frost-Überfall abgewehrt", "Frost raid repelled"), n: Q.ueberfallAbgewehrt });
  if (Q.gehalten && raben) out.push({ art: "gehalten", text: t("Gebiet gegen den Rabenclan gehalten", "Territory held against the Raven Clan"), n: Q.gehalten });
  for (const [typ, n] of Object.entries(Q.besiegt || {})) if (n && (!gebiete || kaempfbar.has(typ))) {
    const name = tx(E?.einheiten?.[typ], "name") || typ;
    out.push({ art: "besiegt", typ, text: typ === "gegner_jarl" ? t(name + " vertrieben", name + " driven off") : t(name + " besiegt", name + " defeated"), n });
  }
  for (const g of gebiete || []) if (g.bonus?.ruhm && besitzVon(g) !== "gesperrt") out.push({ art: "gebiet", text: t(g.name + " besitzen", "Holding " + tx(g, "name")), n: g.bonus.ruhm, proMin: true });
  return out;
}
// Stand zu den Sternen: wie viele jetzt, wie viel Ruhm bis zum nächsten (null = alle drei erreicht)
export function sternStand(m, ruhm) {
  const [a, b] = m.sterne_ruhm || [Infinity, Infinity], st = sterne(m, ruhm);
  return { sterne: st, naechster: st < 3 ? st + 1 : null, fehlt: st === 1 ? Math.ceil(a - ruhm) : st === 2 ? Math.ceil(b - ruhm) : 0, schwellen: [a, b] };
}
export function sterne(m, ruhm) { const [a, b] = m.sterne_ruhm || [Infinity, Infinity]; return ruhm >= b ? 3 : ruhm >= a ? 2 : 1; }
// Sieg eintragen: beste Sterne merken; Clan-Ruhm wächst nur um die VERBESSERUNG (kein Ruhm-Sammeln durch Wiederholen)
export function missionAbschliessen(K, kamp, id, ruhm) {
  const m = missionNach(K, id), alt = kamp.missionen[id] || { sterne: 0, ruhm: 0 };
  const r = Math.max(0, Math.round(ruhm));
  kamp.clanRuhm += Math.max(0, r - alt.ruhm);
  kamp.missionen[id] = { sterne: Math.max(alt.sterne, sterne(m, r)), ruhm: Math.max(alt.ruhm, r) };
  return kamp.missionen[id];
}
// Zuletzt gespielt (Wunsch 13.12.2026): steht im Kampagnen-Stand, der zwischen den Geräten abgeglichen wird.
// Hört man am Handy in Mission 3 auf und spielt am iPad Mission 4, öffnet das Handy danach Mission 4 statt 3.
//   kamp.zuletzt = { mission: id } | { karte: id } (freies Spiel) | { kampagne: true } (Mission beendet → Kampagnenkarte)
const gleichesZiel = (a, b) => !!a && !!b && (a.mission || "") === (b.mission || "") && (a.karte || "") === (b.karte || "") && !!a.kampagne === !!b.kampagne;
// Setzt das Ziel; true = geändert (dann speichern), false = stand schon so (nichts hochladen)
export function zuletztSetzen(kamp, ziel) {
  const neu = ziel.mission ? { mission: ziel.mission } : ziel.karte ? { karte: ziel.karte } : { kampagne: true };
  if (gleichesZiel(kamp.zuletzt, neu)) return false;
  kamp.zuletzt = neu;
  return true;
}
// Wird eine Mission/Karte direkt geöffnet (Neuladen, App wieder geöffnet), aber zuletzt wurde – auf diesem oder einem
// anderen Gerät – etwas anderes gespielt: Adresse dorthin, sonst null. Gesperrte Missionen werden nie angesprungen.
export function weiterleitung(K, kamp, aktuell) {
  const z = kamp?.zuletzt;
  if (!z || !(aktuell.mission || aktuell.karte) || gleichesZiel(z, { mission: aktuell.mission || "", karte: aktuell.karte || "" })) return null;
  if (z.kampagne) return "./";
  if (z.mission) return missionNach(K, z.mission) && missionOffen(K, kamp, z.mission) ? "./?mission=" + z.mission : null;
  if (z.karte) return /^[a-z0-9_]+$/.test(z.karte) ? "./?karte=" + z.karte : null;
  return null;
}
// Beim Seitenstart (Wunsch 15.12.2026): Ein angeklickter Link (?karte=… / ?mission=…) gilt – nur wenn dieser Tab dieselbe
// Adresse schon selbst geöffnet hatte (Neuladen, App wieder offen), folgt die Seite „zuletzt“ von einem anderen Gerät.
// eigeneAdresse = die Adresse, die dieser Tab zuletzt selbst aufgerufen hat (sessionStorage), adresse = location.search.
export function weiterleitungBeimStart(K, kamp, aktuell, eigeneAdresse, adresse) {
  if ((aktuell.mission || aktuell.karte) && eigeneAdresse !== adresse) return null;   // neu geöffneter Link: so wie angeklickt
  return weiterleitung(K, kamp, aktuell);
}
export function faehigkeitenFrei(K, kamp) { return (K.faehigkeiten || []).filter((f) => (kamp?.clanRuhm || 0) >= f.ruhm).map((f) => f.id); }

// ---------- Mission im Spiel ----------
export function missionAnlegen(karte, z, K, id, kamp) {
  if (z.mission && z.mission.id === id) {
    // geladener Spielstand: Ziele, die nach dem Speichern dazukamen (immer hinten angehängt), bekommen ihren Eintrag
    const n = (missionNach(K, id)?.ziele || []).length;
    while (z.mission.erfuellt.length < n) z.mission.erfuellt.push(z.mission.ende?.art === "sieg");   // schon gewonnen bleibt gewonnen
    bestieNachholen(K, z, id);
    return z.mission;
  }
  const m = missionNach(K, id);
  const lh = karte.gebiete.find((g) => (z.bebaut[g.id] || []).some((b) => b?.typ === "langhaus"))?.id || null;
  z.mission = { id, lh, erfuellt: (m?.ziele || []).map(() => false), ruhm: 0, ruhmLog: [], besiegt: {}, ende: null,
    faehigkeiten: faehigkeitenFrei(K, kamp) };
  return z.mission;
}

// Spielstand, in dem das Siegel schon offen ist, die geweckte Bestie aber noch fehlt (gespeichert zwischen Öffnen und
// Erwachen oder aus der Zeit vor dem Endkampf): sie erwacht beim nächsten Takt – sonst wäre das Ziel unerreichbar.
function bestieNachholen(K, z, id) {
  const mz = z.mission;
  if (mz.ende || mz.weckt) return;
  for (const ziel of missionNach(K, id)?.ziele || []) {
    if (!ziel.weckt || z.besitz?.[ziel.gebiet] !== "spieler") continue;
    if (mz.besiegt?.[ziel.weckt] || (z.armee?.einheiten || []).some((u) => u.typ === ziel.weckt)) continue;
    mz.weckt = weckAuftrag(ziel);
  }
}
const weckAuftrag = (ziel) => ({ typ: ziel.weckt, gebiet: ziel.gebiet, ...(ziel.weckt_versatz ? { versatz: [...ziel.weckt_versatz] } : {}) });

export function zielStatus(karte, z, ziel) {
  const mz = z.mission || {};
  switch (ziel.art) {
    case "buerger": return { ok: (z.siedler || 0) >= ziel.anzahl, stand: Math.min(z.siedler || 0, ziel.anzahl) + "/" + ziel.anzahl };
    case "besitzen": return { ok: z.besitz[ziel.gebiet] === "spieler", stand: z.besitz[ziel.gebiet] === "spieler" ? "✓" : "" };
    case "gebaeude": {
      let n = 0;
      for (const g of karte.gebiete) for (const b of z.bebaut[g.id] || []) if (b && b.typ === ziel.typ && b.stufe >= (ziel.stufe || 1) && !b.bau) n++;
      return { ok: n >= (ziel.anzahl || 1), stand: Math.min(n, ziel.anzahl || 1) + "/" + (ziel.anzahl || 1) };
    }
    case "lager": { const n = Math.floor(z.lager[ziel.ware] || 0); return { ok: n >= ziel.menge, stand: Math.min(n, ziel.menge) + "/" + ziel.menge }; }
    case "ausruestung": return { ok: ausruestungsStufe(z, ziel.typ || "krieger") >= ziel.stufe, stand: "" };   // je Truppenart (Standard: Axtkrieger)
    case "besiegen": { const n = mz.besiegt?.[ziel.typ] || 0; return { ok: n >= (ziel.anzahl || 1), stand: "" }; }
    case "siegel": return { ok: z.besitz[ziel.gebiet] === "spieler", stand: Math.floor(mz.ruhm || 0) + "/" + ziel.ruhm + t(" Ruhm", " Renown") };
    case "ueberleben": { const t = Math.floor(z.zeit || 0); return { ok: t >= ziel.sekunden, stand: Math.min(t, ziel.sekunden) + "/" + ziel.sekunden + " s" }; }
    case "auftauen": { const n = (mz.aufgetaut || []).length; return { ok: n >= ziel.anzahl, stand: Math.min(n, ziel.anzahl) + "/" + ziel.anzahl }; }   // aus dem Frostland zurückgeholt
    case "halten": {
      const t = Math.floor(mz.halten?.[ziel.anzahl] || 0), mmss = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
      return { ok: t >= ziel.sekunden, stand: mmss(Math.min(t, ziel.sekunden)) + " / " + mmss(ziel.sekunden) };
    }
    case "soeldner": { const n = z.handel?.soeldner || 0, soll = ziel.anzahl || 1; return { ok: n >= soll, stand: Math.min(n, soll) + "/" + soll }; }   // insgesamt angeheuert
    case "handel": { const n = z.handel?.geschaefte || 0, soll = ziel.anzahl || 1; return { ok: n >= soll, stand: Math.min(n, soll) + "/" + soll }; }   // Geschäfte am Handelsposten
    default: return { ok: false, stand: "?" };
  }
}

// Laufender Ruhm je Minute aus eigenen Gebieten mit Ruhm-Bonus (Ahnenfeuer, Hain der Ahnen …) – auch für die Leiste
export function ruhmProMinute(karte, z) {
  let n = 0;
  for (const g of karte.gebiete) if (z.besitz[g.id] === "spieler" && g.bonus?.ruhm) n += g.bonus.ruhm;
  return n;
}
function ruhmDazu(z, n, grund, aus) {
  if (!n) return;
  z.mission.ruhm += n;
  const l = z.mission.ruhmLog;
  const letzt = l[l.length - 1];
  if (letzt && letzt.grund === grund) letzt.n += n; else l.push({ grund, n });
  if (l.length > 30) l.shift();
  aus.push({ art: "ruhm", n, grund, gesamt: z.mission.ruhm });
}

// Ein Takt der Mission: ev = Ereignisse aus armeeTakt/kiTakt dieses Takts; dt = Spielsekunden
export function missionTakt(karte, z, K, ev, dt) {
  const aus = [];
  const mz = z.mission;
  if (!mz || mz.ende) return aus;
  const m = missionNach(K, mz.id);
  const Q = K.ruhm_quellen || {};
  // Ruhm aus Ereignissen
  for (const e of ev || []) {
    if (e.art === "erobert") ruhmDazu(z, Q.erobert || 0, t("Gebiet erobert", "Territory conquered"), aus);
    else if (e.art === "ueberfallAbgewehrt" && e.opfer !== "raben") ruhmDazu(z, Q.ueberfallAbgewehrt || 0, t("Überfall abgewehrt", "Raid repelled"), aus);
    else if (e.art === "eroberungAbgebrochen" && e.von !== "spieler" && z.besitz[e.gid] === "spieler") ruhmDazu(z, Q.gehalten || 0, t("Gebiet gehalten", "Territory held"), aus);
    else if (e.art === "frostAufgetaut") mz.aufgetaut = [...new Set([...(mz.aufgetaut || []), e.gid])];   // aus dem Frostland zurückgeholt
    else if ((e.art === "tot" || e.art === "geflohen") && e.seite === "gegner") {
      mz.besiegt[e.typ] = (mz.besiegt[e.typ] || 0) + 1;   // Jarl Hrafnkel flieht statt zu sterben – das zählt als besiegt
      const vertrieben = e.typ === "fjordbestie" ? t("Frostherz vertrieben", "Frostheart driven off") : t("Jarl Hrafnkel vertrieben", "Jarl Hrafnkel driven off");
      ruhmDazu(z, Q.besiegt?.[e.typ] || 0, e.art === "geflohen" ? vertrieben : t("Gegner besiegt", "Enemy defeated"), aus);
    }
  }
  // Hain der Ahnen & Co.: Ruhm je Minute für Gebiete mit bonus.ruhm
  const proMin = ruhmProMinute(karte, z);
  if (proMin) mz._hain = (mz._hain || 0) + (proMin / 60) * dt;
  if (mz._hain >= 1) { const n = Math.floor(mz._hain); mz._hain -= n; ruhmDazu(z, n, t("Hain der Ahnen", "Grove of the Ancestors"), aus); }
  // „Halten“: so lange zählt die Uhr, wie mindestens „anzahl“ zurückgeholte Gebiete dir gehören – fällt eins, beginnt sie neu
  for (const ziel of m?.ziele || []) if (ziel.art === "halten") {
    const n = (mz.aufgetaut || []).filter((gid) => z.besitz[gid] === "spieler").length;
    (mz.halten ||= {})[ziel.anzahl] = n >= ziel.anzahl ? (mz.halten[ziel.anzahl] || 0) + dt : 0;
  }
  // Ziele (einmal erfüllt bleibt erfüllt)
  (m?.ziele || []).forEach((ziel, i) => {
    if (mz.erfuellt[i]) return;
    if (zielStatus(karte, z, ziel).ok) { mz.erfuellt[i] = true; aus.push({ art: "zielErfuellt", i, text: tx(ziel, "text") }); }
  });
  // Niederlage: Langhaus-Gebiet verloren
  if (mz.lh && z.besitz[mz.lh] !== "spieler") {
    mz.ende = { art: "niederlage", grund: z.verloren?.von === "frost" ? t("Der Frost hat dein Langhaus-Gebiet überrannt.", "The Frost has overrun your Longhouse territory.") : t("Der Rabenclan hat dein Langhaus-Gebiet erobert.", "The Raven Clan has conquered your Longhouse territory.") };
    aus.push({ art: "niederlage", grund: mz.ende.grund });
    return aus;
  }
  if (m && mz.erfuellt.length && mz.erfuellt.every(Boolean)) {
    mz.ende = { art: "sieg", sterne: sterne(m, mz.ruhm), ruhm: Math.round(mz.ruhm) };
    aus.push({ art: "sieg", sterne: mz.ende.sterne, ruhm: mz.ende.ruhm });
  }
  return aus;
}

// ---------- Siegel (Mission 5) ----------
// Fortschritt eines Ziels für die Anzeige (Wunsch 14.12.2026: der Ruhm fürs Siegel muss als Fortschritt sichtbar sein):
// { teile: [{ art: "ruhm"|"ware"|"buerger", id?, ist, soll }], bereit?, grund? } – bereit/grund nur beim Siegel
// (bereit = kann jetzt geöffnet werden; grund = was noch fehlt, z. B. „Erobere zuerst ein Gebiet direkt am Siegel“).
export function zielFortschritt(karte, z, ziel) {
  const lager = (id) => Math.floor(z.lager?.[id] || 0);
  switch (ziel.art) {
    case "siegel": {
      const teile = [{ art: "ruhm", ist: Math.floor(z.mission?.ruhm || 0), soll: ziel.ruhm || 0 },
        ...Object.entries(ziel.kosten || {}).map(([id, n]) => ({ art: "ware", id, ist: lager(id), soll: n }))];
      const k = kannSiegelOeffnen(karte, z, ziel);
      return { teile, bereit: k.ok, grund: k.ok ? null : k.grund };
    }
    case "buerger": return { teile: [{ art: "buerger", ist: z.siedler || 0, soll: ziel.anzahl }] };
    case "lager": return { teile: [{ art: "ware", id: ziel.ware, ist: lager(ziel.ware), soll: ziel.menge }] };
    default: return { teile: [] };
  }
}
export function kannSiegelOeffnen(karte, z, ziel) {
  const g = gebietNachId(karte, ziel.gebiet);
  if (!g) return { ok: false, grund: t("Kein Siegel", "No seal") };
  if (z.besitz[ziel.gebiet] === "spieler") return { ok: false, grund: t("Schon geöffnet", "Already open") };
  if (!grenztAnEigenes(karte, z, ziel.gebiet)) return { ok: false, grund: t("Erobere zuerst ein Gebiet direkt am Siegel", "First conquer a territory right next to the Seal") };
  if ((z.mission?.ruhm || 0) < (ziel.ruhm || 0)) return { ok: false, grund: t("Zu wenig Ruhm (", "Not enough Renown (") + Math.floor(z.mission?.ruhm || 0) + "/" + ziel.ruhm + ")" };
  const fehlt = Object.entries(ziel.kosten || {}).filter(([id, n]) => (z.lager[id] || 0) + 1e-9 < n);
  if (fehlt.length) return { ok: false, grund: t("Es fehlen: ", "Missing: ") + fehlt.map(([id, n]) => Math.ceil(n - (z.lager[id] || 0)) + " " + wareName(id)).join(", "), fehlt: Object.fromEntries(fehlt) };
  return { ok: true };
}
export function siegelOeffnen(karte, z, ziel) {
  const p = kannSiegelOeffnen(karte, z, ziel);
  if (!p.ok) return p;
  for (const [id, n] of Object.entries(ziel.kosten || {})) z.lager[id] = (z.lager[id] || 0) - n;
  z.besitz[ziel.gebiet] = "spieler";
  if (ziel.weckt && z.mission) z.mission.weckt = weckAuftrag(ziel);
  return { ok: true };
}
