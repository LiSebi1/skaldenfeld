// Spieler-Bot ("Gehirn"): entscheidet wie ein Spieler, was gebaut, besetzt, ausgebildet und befohlen wird – rein über die
// öffentlichen Spielfunktionen aus src/logik (W.baue, W.ausbauen, A.befehl …). Läuft in Node (werkzeuge/durchspielen.mjs, Balance-Prüfung)
// und soll später auch im Browser laufen (Zuschau-Bot). Darum: keine Datei-/Konsolen-/process-Zugriffe, nur Imports aus src/logik.
//
// Aufbau
//   erzeugeBot({ karte, z, D, E, T, K, mission, stil, entscheidAlle, dt, debug })  → Bot-Objekt
//   bot.entscheidung()   Generator: liefert eine ABSICHT nach der anderen (reine Daten, siehe unten). Wer ihn treibt, führt jede
//                        Absicht mit bot.ausfuehren(absicht) aus und gibt das Ergebnis (true/false) an it.next(ergebnis) zurück –
//                        so kann zwischen zwei Aktionen eine Pause liegen (Mauszeiger fährt hin). Der Bot rechnet danach mit dem
//                        neuen Spielstand weiter (z. B. Budget), genau wie das frühere Skript.
//   bot.entscheide()     treibt den Generator direkt (ausführen ohne Pause) – wie früher entscheide().
//   bot.absichten(t)     eine ganze Entscheidung ausführen und die Absichten samt Ergebnis (ok) als Liste zurückgeben.
//   bot.ausfuehren(a)    eine Absicht über die Spiellogik ausführen.
//   bot.weltSchritt() / entscheidungFaellig() / entscheidungFertig() / minutenpruefung()   Bausteine der Spielschleife;
//   spieleBis(bot, sek)  die komplette Spielschleife bis zur Spielsekunde „sek“ (oder Missionsende).
//   bot.abschluss()      letzte Zeitleisten-/Stau-Einträge nach dem Spiel.
// Daten für den Bericht liegen am Bot: zeitleiste, verlauf, frostRaids, botProbleme, zaehler, zielZeit, stauListe, jetzt.
//
// Absicht-Arten (alle mit „grund“ und „text“ auf Deutsch; „leise: true“ = Routine ohne Zeigerfahrt):
//   { art: "bauen",     gid, nr, typ, kosten, grund, text }          Neubau auf Bauplatz nr in Gebiet gid
//   { art: "ausbauen",  gid, nr, typ, kosten, grund, text }          Gebäude auf die nächste Stufe
//   { art: "besetzen",  gid, kosten, grund, text }                   neutrales Gebiet besetzen
//   { art: "ausbilden", gid, nr, typ, kosten, grund, text }          Einheit in der Kriegerhalle
//   { art: "schmieden", gid, nr, typ, stufe, kosten, grund, text }   Ausrüstung in der Schmiede
//   { art: "armee",     ziel: { art: "gebiet", gid, ueber?, ankunft? }, ids, grund, text }   alle Kämpfer ins Gebiet schicken (Angriff/Rückzug/Verteidigung); ueber = Gebiete des Weges durch fremdes Land, wenn es keinen über dein Land gibt
//   { art: "faehigkeit", id, name, grund, text }                     Jarl-Fähigkeit
//   { art: "siegel",    gid, zielNr, grund, text }                   Siegel öffnen
//   { art: "anheuern",  gid, nr, typ, grund, text }                  Söldner am Handelsposten
//   { art: "handel",    gid, nr, ware, handelArt: "kauf"|"verkauf", grund, text }
//   { art: "arbeiter",  gid, nr, anzahl, leise?, grund, text }       Arbeiter eines Gebäudes setzen
//   { art: "erze",      gid, nr, id, anzahl, leise: true, … }        Mine: Arbeiter je Erz
//   { art: "schmelzwaren", gid, nr, waren, leise: true, … }          Schmelze Stufe 3: Arbeiter je Ware
// (Abrisse macht der Bot nicht.)
import { erzeugeKarte, grenztAnEigenes, gebietNachId } from "./gebietskarte.js";
import * as W from "./wirtschaft.js";
import * as A from "./armee.js";
import { zufallMulberry } from "./zufall.js";
import * as KI from "./ki.js";
import * as MI from "./mission.js";
import { bonusFuer, nutzungsVorschlaege, eignung } from "./standort.js";

export const STILE = {
  // verhaeltnis = nötiges Kräfteverhältnis (Lanchester) vor einem Angriff; frueh = frühester Angriff (s);
  // nurZiele = nur Gebiete, die für die Ziele nötig sind; turm = Wachtürme; armeeFaktor = Sicherheitszuschlag fürs Ausbilden
  vorsichtig: { verhaeltnis: 2.8, frueh: 420, nurZiele: false, turm: 3, armeeFaktor: 1.25, heilFrac: 0.9 },
  normal:     { verhaeltnis: 1.8, frueh: 150, nurZiele: false, turm: 2, armeeFaktor: 1.1,  heilFrac: 0.8 },
  schnell:    { verhaeltnis: 1.25, frueh: 0,  nurZiele: true,  turm: 0, armeeFaktor: 1.0,  heilFrac: 0.6 },
};

export const zeitText = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(Math.floor(s % 60)).padStart(2, "0");

// Mission aufsetzen (wie heerfahrt.js start()): Vorgänger als geschafft eintragen, Karte/Wirtschaft/Armee/KI/Mission anlegen.
// ladeKarte(name) liefert die rohe Karten-JSON (Node: Datei lesen, Browser: fetch vorab). Gibt null bei unbekannter Mission.
export function missionAufsetzen({ T, D, E, K }, missionId, ladeKarte, clanruhm = null) {
  const mission = MI.missionNach(K, missionId);
  if (!mission) return null;
  const kamp = MI.neueKampagne();
  for (const m of MI.alleMissionen(K)) {   // Vorgänger als geschafft eintragen (2 Sterne), damit Ruhm/Fähigkeiten wie in der Kampagne sind
    if (m.id === mission.id) break;
    MI.missionAbschliessen(K, kamp, m.id, m.sterne_ruhm[0]);
  }
  if (clanruhm != null) kamp.clanRuhm = clanruhm;
  const roh = ladeKarte(mission.karte);
  const def = MI.missionsKarte(K, mission.id, roh);
  const karte = erzeugeKarte(def, T);
  E = MI.missionsEinheiten(K, mission.id, E);   // Werte, die nur in dieser Mission gelten (wie heerfahrt.js)
  const z = W.neueWirtschaft(karte, def, D);
  A.armeeAnlegen(karte, z, E, T);
  KI.kiAnlegen(karte, z, D, E, T, def);
  MI.missionAnlegen(karte, z, K, mission.id, kamp);
  return { mission, kamp, def, karte, z, E };
}

// Der Bot. (Der Rumpf ist aus dem früheren Skript übernommen und bewusst nicht eingerückt, damit Vergleiche leicht bleiben.)
export function erzeugeBot({ karte, z, D, E, T, K, mission, stil = "normal", entscheidAlle = 2, dt = 0.25, debug = null, dreiSterne = true, streuung = null }) {   // dreiSterne: false schaltet den 3-Sterne-Plan ab (nur für Gegenproben/Tests)
const STIL = STILE[stil];
if (!STIL) throw new Error("Unbekannter Stil: " + stil);
E = MI.missionsEinheiten(K, mission.id, E);
const dbgAb = debug?.ab ?? null, dbgPlatz = debug?.platz ?? null, dbgSchreibe = debug?.schreibe || (() => {});
const DT = dt;

// ---------------------------------------------------------------- Berichtsdaten
let jetzt = 0;   // Spielzeit (s)
const zeitleiste = [], verlauf = [], frostRaids = [], botProbleme = {};
const zaehler = { gebaut: 0, ausgebaut: 0, besetzt: 0, ausgebildet: 0, geschmiedet: 0, angriffe: 0, rueckzuege: 0, eigeneVerluste: {}, gegnerBesiegt: {}, siedlerGefallen: 0, aufgebot: 0, beuteFrost: 0 };
function log(art, text, wichtig = true, extra) { zeitleiste.push({ t: Math.round(jetzt), zeit: zeitText(jetzt), art, text, wichtig, ...(extra || {}) }); }
function problem(grund) { botProbleme[grund] = (botProbleme[grund] || 0) + 1; }
const zielZeit = mission.ziele.map(() => null);
const name = (typ) => D.gebaeude[typ]?.name || typ;
const gname = (gid) => gebietNachId(karte, gid)?.name || gid;

// Stau-Verfolgung: Hinweise (Schlüssel → Beginn), am Ende Zeiträume ≥ Mindestdauer
const stauOffen = new Map(), stauListe = [];
let stauSichtDiesesMal = new Set();
function stauMelde(schluessel, text) {
  stauSichtDiesesMal.add(schluessel);
  const o = stauOffen.get(schluessel);
  if (o) { o.zuletzt = jetzt; o.text = text; } else stauOffen.set(schluessel, { von: jetzt, zuletzt: jetzt, text });
}
function stauZyklusEnde(ende = false) {
  for (const [k, o] of [...stauOffen]) {
    if (stauSichtDiesesMal.has(k) && !ende) continue;
    if (!ende && jetzt - o.zuletzt < 12) continue;   // kurze Lücken überbrücken
    stauOffen.delete(k);
    const dauer = o.zuletzt - o.von;
    if (dauer >= 60) stauListe.push({ art: k.split(":")[0], schluessel: k, von: Math.round(o.von), bis: Math.round(o.zuletzt), dauer_s: Math.round(dauer), text: o.text });
  }
  stauSichtDiesesMal = new Set();
}

// ---------------------------------------------------------------- Hilfen
const eig = () => karte.gebiete.filter((g) => z.besitz[g.id] === "spieler");
const lhGid = karte.gebiete.find((g) => (z.bebaut[g.id] || []).some((b) => b?.typ === "langhaus"))?.id;
const frei = (typ) => W.maxStufe(z, D, typ) >= 1;
const gebaeudeListe = (typ) => W.alleGebaeude(z).filter(({ g }) => g.typ === typ && !g.abriss);
const fertig = (b) => b.g.stufe >= 1 && !b.g.bau && !b.g.abriss;
const hat = (typ) => gebaeudeListe(typ).length;   // inkl. Baustellen
const hatFertig = (typ) => gebaeudeListe(typ).filter(fertig).length;
const stufeZiel = (g) => (g.bau ? g.bau.ziel : g.stufe);
const kostenOk = (kosten, budget) => Object.entries(kosten || {}).every(([id, n]) => (budget[id] || 0) + 1e-9 >= n);
const fehltText = (kosten, budget) => Object.entries(kosten || {}).filter(([id, n]) => (budget[id] || 0) + 1e-9 < n)
  .map(([id, n]) => Math.ceil(n - (budget[id] || 0)) + " " + (T.ressourcen[id]?.name || id)).join(", ");
const FOOD = ["hof", "getreidefarm", "fischer", "jaeger"];
const WARE = { holzfaeller: "holz", steinmetz: "stein" };
const nahrungsTyp = (typ) => FOOD.includes(typ);
const gebietBonus = (gid, ware) => { const b = gebietNachId(karte, gid)?.bonus; return b && typeof b[ware] === "number" ? b[ware] : 0; };
const nachwachs = (gid, ware) => ((D.regeln.nachwachsend || []).includes(ware) ? (gebietNachId(karte, gid)?.ressourcen?.[ware] || 0) * (D.regeln.nachwachsend_prozent_min || 0) / 100 : 0);

// Was bringt ein Gebäude je Minute bei voller Besetzung (nach dem Ausbau)? { ware, rate, arbeiter } oder null
function potRate(gid, g) {
  if (g.abriss) return null;
  const st = stufeZiel(g); if (st < 1) return null;
  const d = D.gebaeude[g.typ], s = W.stufeDef(D, g.typ, st);
  if (!s?.rate || g.typ === "mine" || d.rezepte) return null;
  const ware = d.ertrag_umgebung || (d.rohstoff ? d.ertrag?.[d.rohstoff[0]] || d.rohstoff[0] : null);
  if (!ware) return null;
  let r = s.arbeiter * s.rate * (1 + (g.lage || 0)) * (1 + gebietBonus(gid, ware)) * W.winterFaktor(z, D, ware);
  if (d.rohstoff && !d.umgebung) {
    const rest = Math.max(...d.rohstoff.map((id) => z.vorrat[gid]?.[id] ?? 0));
    if (rest < 30) r = Math.min(r, nachwachs(gid, d.rohstoff[0]));   // fast leer: nur noch das Nachwachsen
  }
  return { ware, rate: r, arbeiter: s.arbeiter };
}

// ---------------------------------------------------------------- Kampfstärke (Lanchester: Lebenspunkte × Schaden/s)
const werteVon = (u) => (u.seite === "spieler" ? A.wirksameWerte(z, E, u) : E.einheiten[u.typ]);
function kampf(liste, gegner) {
  const hpG = gegner.reduce((s, u) => s + Math.max(0, u.lp), 0) || 1;
  const rueG = gegner.reduce((s, u) => s + Math.max(0, u.lp) * (werteVon(u)?.ruestung || 0), 0) / hpG;
  let hp = 0, dps = 0;
  for (const u of liste) { const d = werteVon(u); if (!d) continue; hp += Math.max(0, u.lp); dps += Math.max(1, d.angriff - rueG) / d.takt; }
  return { hp, dps };
}
function verhaeltnis(meine, feinde) {
  if (!feinde.length) return 99;
  if (!meine.length) return 0;
  const m = kampf(meine, feinde), f = kampf(feinde, meine);
  return (m.hp * m.dps) / Math.max(1e-9, f.hp * f.dps);
}
const pseudo = (typ) => ({ typ, seite: "spieler", lp: E.einheiten[typ].lp });
const meineKaempfer = () => A.spielerEinheiten(z).filter((u) => u.lp > 0);
function heilBruchteil(liste) {
  let h = 0, m = 0;
  for (const u of liste) { h += Math.max(0, u.lp); m += E.einheiten[u.typ].lp; }
  return m ? h / m : 1;
}
// Feinde eines Gebiets: Besatzung; beim Rabenclan dazu sein ganzes Heer
function feindeIn(gid) {
  const s = new Map();
  for (const u of A.verteidiger(z, gid)) if (u.lp > 0) s.set(u.id, u);
  if (z.besitz[gid] === "gegner") for (const u of A.lebend(z)) if (u.clan === "raben" && u.lp > 0 && u.rolle === "heer") s.set(u.id, u);   // Besatzungen anderer Gebiete rücken nicht aus – nur das Heer
  return [...s.values()];
}

// ---------------------------------------------------------------- Ereignisse aus Armee/KI/Mission → Zeitleiste
let raidOffen = null;
function ereignisse(ev) {
  for (const e of ev) {
    switch (e.art) {
      case "frostWarnung": log("frost", `Frost-Überfall in ${e.sekunden} s angekündigt: ${e.anzahl} Frostkriecher → ${e.zielName} (Opfer: ${e.opfer === "raben" ? "Rabenclan" : "du"})`, e.opfer !== "raben"); break;
      case "frostAngriff":
        log("frost", `Frost-Überfall: ${e.anzahl} Frostkriecher greifen ${e.zielName} an (Opfer: ${e.opfer === "raben" ? "Rabenclan" : "du"})`, true);
        raidOffen = { start: Math.round(jetzt), ziel: e.ziel, zielName: e.zielName, opfer: e.opfer, anzahl: e.anzahl, beute: 0, ende: null, ausgang: null, siedlerTot: 0, eigeneTot: 0 };
        frostRaids.push(raidOffen); break;
      case "gepluendert": zaehler.beuteFrost += e.menge; if (raidOffen) raidOffen.beute += e.menge; break;
      case "ueberfallAbgewehrt": case "frostAbzug":
        log("frost", e.art === "frostAbzug" ? `Frostkriecher ziehen mit Beute ab (−${e.beute}), Opfer: ${e.opfer === "raben" ? "Rabenclan" : "du"}` : `Überfall abgewehrt (${gname(e.gid)}, Opfer: ${e.opfer === "raben" ? "Rabenclan" : "du"})`, true);
        if (raidOffen) { raidOffen.ende = Math.round(jetzt); raidOffen.ausgang = e.art === "frostAbzug" ? "abgezogen mit Beute" : "abgewehrt"; raidOffen = null; } break;
      case "frostVormarsch": log("frost", `Frost-Vormarsch: ${e.anzahl} Frostkriecher → ${e.zielName}${e.deins ? " (dein Gebiet)" : ""}`); break;
      case "frostBesetzt": log("frost", `${e.name} ist Frostland${e.warDeins ? " – " + e.eingefroren + " Gebäude eingefroren" : ""}`); break;
      case "frostAufgetaut": log("erobert", `${e.name} aus dem Frostland zurückgeholt${e.gebaeude ? " – " + e.gebaeude + " Gebäude tauen auf" : ""}`); break;
      case "frostVormarschGescheitert": log("frost", `Frost-Vormarsch auf ${gname(e.gid)} gescheitert`, false); break;
      case "kiAngriff": log("raben", `Rabenclan greift ${e.name} an`); break;
      case "kiFeldzug": log("raben", `Rabenclan zieht gegen Wächter in ${gname(e.gid)}`, false); break;
      case "kiBesetzt": case "kiErobert": log("raben", `Rabenclan ${e.art === "kiBesetzt" ? "besetzt" : "erobert"} ${e.name}`); break;
      case "kiRueckzug": log("raben", `Rabenclan zieht sich zurück (${e.grund})`, false); break;
      case "kiBesiegt": log("raben", "Rabenclan ist besiegt"); break;
      case "verloren": log("verlust", `Gebiet verloren: ${e.name} (Gebäude dort zerstört)`); break;
      case "langhausVerloren": log("verlust", `LANGHAUS-GEBIET gefallen: ${e.name} (${e.von === "frost" ? "Frost" : "Rabenclan"})`); break;
      case "erobert": log("erobert", `Gebiet erobert: ${e.name}`); break;
      case "befreit": if (z.besitz[e.gid] !== "spieler") log("erobert", `Wächter besiegt in ${gname(e.gid)}`, false); break;
      case "eroberungStart": if (e.von === "spieler") log("erobert", `Eroberung beginnt: ${e.name} (${e.dauer} s halten)`, false); else if (z.besitz[e.gid] === "spieler") log("verlust", `${e.von === "raben" ? "Rabenclan" : "Frost"} beginnt ${e.name} zu erobern`); break;
      case "eroberungAbgebrochen": log("erobert", `Eroberung abgebrochen: ${e.name} (${e.von === "spieler" ? "du" : e.von === "raben" ? "Rabenclan" : "Frost"})`, e.von !== "spieler"); break;
      case "eishoehleZerstoert": log("erobert", `Eishöhle in ${e.name} zerstört`); break;
      case "frostOhneHoehle": log("frost", "Keine Eishöhle mehr – Frost-Überfälle enden"); break;
      case "jarlGefallen": log("verlust", `Jarl gefallen (zurück in ${Math.round(e.rueckkehr)} s)`); break;
      case "jarlZurueck": log("armee", "Jarl ist zurück", false); break;
      case "turmZerstoert": log("verlust", `Wachturm zerstört in ${gname(e.gid)}`); break;
      case "aufgebot": zaehler.aufgebot += e.anzahl; log("frost", `Aufgebot: ${e.anzahl} Siedler greifen in ${e.name} zu den Waffen`, false); break;
      case "siedlerGefallen": zaehler.siedlerGefallen++; if (raidOffen) raidOffen.siedlerTot++; break;
      case "ausgebildet": zaehler.ausgebildet++; log("armee", `${E.einheiten[e.typ]?.name || e.typ} ausgebildet`, false); break;
      case "tot":
        if (e.seite === "gegner") zaehler.gegnerBesiegt[e.typ] = (zaehler.gegnerBesiegt[e.typ] || 0) + 1;
        else if (e.typ !== "landwehr" && e.typ !== "landwehr_bogen") { zaehler.eigeneVerluste[e.typ] = (zaehler.eigeneVerluste[e.typ] || 0) + 1; if (raidOffen) raidOffen.eigeneTot++; }
        break;
      default: break;
    }
  }
}
function missionsEreignisse(mev) {
  for (const e of mev) {
    if (e.art === "zielErfuellt") { zielZeit[e.i] = Math.round(jetzt); log("ziel", `ZIEL erfüllt: ${e.text}`); }
    else if (e.art === "ruhm" && e.n >= 10) log("ruhm", `+${e.n} Ruhm – ${e.grund} (gesamt ${Math.floor(e.gesamt)})`, false);
    else if (e.art === "sieg") log("ende", `SIEG – ${e.sterne} Sterne, ${e.ruhm} Ruhm`);
    else if (e.art === "niederlage") log("ende", `NIEDERLAGE – ${e.grund}`);
  }
}

// ---------------------------------------------------------------- Bot
const bot = {
  letzteVerteilung: -99, angriff: null, auftrag: null, auftragLetzt: -99, kuehlt: 0, wartetAuf: null,
  fertigVorher: new Map(), letzteBefehlZeit: -99,
  sperre: {},   // Abklingzeit je Absicht (Schlüssel → Spielsekunde): schlug eine Handels-/Söldner-Absicht fehl, wird sie nicht sofort wiederholt
};

// Welche Wege führen zu den Zielgebieten? BFS über Nachbarn (gesperrte Gebiete zählen als Ziel, nicht als Durchgang)
function pfadZu(zielGid) {
  const start = eig().map((g) => g.id), vor = new Map(start.map((s) => [s, null])), q = [...start];
  while (q.length) {
    const c = q.shift();
    if (c === zielGid) break;
    if (c !== zielGid && z.besitz[c] === "gesperrt") continue;
    for (const nb of gebietNachId(karte, c).nachbarn) if (!vor.has(nb)) { vor.set(nb, c); q.push(nb); }
  }
  if (!vor.has(zielGid)) return null;
  const pfad = []; for (let c = zielGid; c != null; c = vor.get(c)) pfad.unshift(c);
  return pfad;   // erstes Element = eigenes Gebiet
}
// Zielgebiete laut offenen Missionszielen
function zielGebiete() {
  const out = new Set(), sp = sternPlan().sperre;
  mission.ziele.forEach((zl, i) => {
    if (z.mission.erfuellt[i]) return;
    if (zl.art === "besitzen" || zl.art === "siegel") out.add(zl.gebiet);
    if (zl.art === "besiegen") for (const g of karte.gebiete) if (z.besitz[g.id] !== "spieler" && (g.eroberung?.gegner || []).includes(zl.typ)) out.add(g.id);
    if (zl.art === "besiegen" && weckZiel(zl.typ)) out.add(weckZiel(zl.typ).gebiet);
    if (zl.art === "auftauen" || zl.art === "halten") for (const gid of z.ki?.frost?.land || []) if (z.besitz[gid] !== "spieler") out.add(gid);   // Frostland zurückholen (Heerfahrt 2)
  });
  if (sp) for (const gid of sp.gebiete) out.delete(gid);   // 3-Sterne-Plan: das zurückgehaltene Ziel lockt nicht
  return out;
}

// ----- Bestie, die erst beim Öffnen eines Siegels erwacht: erst die Truppe sammeln, dann öffnen, dann angreifen
const weckZiel = (typ) => mission.ziele.find((q) => q.art === "siegel" && q.weckt === typ) || null;
const offenesWeckZiel = () => mission.ziele.find((q, i) => q.art === "siegel" && q.weckt && !z.mission.erfuellt[i] && z.besitz[q.gebiet] !== "spieler") || null;
const geweckte = () => A.lebend(z).find((u) => u.geweckt && u.lp > 0) || null;
const bestieNoetig = () => STIL.verhaeltnis * 1.1;
function bestieFeind(zl) { return { typ: zl.weckt, seite: "gegner", lp: E.einheiten[zl.weckt].lp }; }
function truppeBereit(zl) {
  const meine = meineKaempfer();
  return meine.length >= 4 && heilBruchteil(meine) >= STIL.heilFrac && verhaeltnis(meine, [bestieFeind(zl)]) >= bestieNoetig();
}

// ----- Bedarf der Erz-Kette
function bedarfKette() {
  const b = { bronze: 0, eisen: 0, stahl: 0, kohle: 0, ausrZiel: 0, wunsch: [] };
  const offen = (art) => mission.ziele.some((zl, i) => !z.mission.erfuellt[i] && zl.art === art);
  const eisenQuelle = karte.gebiete.some((g) => z.besitz[g.id] !== "gesperrt" && (g.ressourcen.eisenerz || 0) > 0);
  const kampfMission = mission.ziele.some((zl) => zl.art === "besiegen") || (z.ki?.raben?.aktiv);
  const schmiedeMax = W.maxStufe(z, D, "schmiede"), schmelzeMax = W.maxStufe(z, D, "schmelze");
  b.ausrZiel = schmiedeMax >= 2 && schmelzeMax >= 2 && eisenQuelle ? 2 : schmiedeMax >= 1 ? 1 : 0;
  // Was verlangen die Ziele?
  let zielAusr = 0;
  mission.ziele.forEach((zl, i) => {
    if (z.mission.erfuellt[i]) return;
    if (zl.art === "lager" && (zl.ware === "bronze" || zl.ware === "eisen" || zl.ware === "stahl")) b[zl.ware] += Math.max(0, zl.menge - Math.floor(z.lager[zl.ware] || 0));
    if (zl.art === "ausruestung") zielAusr = Math.max(zielAusr, zl.stufe);
    if (zl.art === "siegel") b.eisen += Math.max(0, (zl.kosten?.eisen || 0) - Math.floor(z.lager.eisen || 0));
    // Zielgebäude mit Metall in den Baukosten (Handelsposten: Bronze/Eisen/Stahl, v0.7.85): die noch fehlenden Stufen
    if (zl.art === "gebaeude" && D.gebaeude[zl.typ]) {
      const hat = Math.max(0, ...W.alleGebaeude(z).filter(({ g }) => g.typ === zl.typ).map(({ g }) => g.stufe + (g.bau ? 1 : 0)));
      for (let st = hat + 1; st <= (zl.stufe || 1); st++) {
        const k = D.gebaeude[zl.typ].stufen[st - 1]?.kosten || {};
        for (const id of ["bronze", "eisen", "stahl"]) if (k[id]) { b[id] += k[id]; b.zielMetall = true; }
      }
    }
  });
  // Ausrüstung: Ziel oder (in Kampfmissionen, nicht im „schnell“-Stil) Wunsch. Je Truppenart die nächste Stufe bis ausrZiel.
  const ausr = W.ausruestungObjekt(z);
  const typen = ["krieger"].concat(A.spielerEinheiten(z).filter((u) => u.typ === "bogenschuetze").length >= 3 ? ["bogenschuetze"] : [], kampfMission && (z.lager.bronze || 0) + (z.lager.eisen || 0) > 40 ? ["jarl"] : []);
  const wollen = zielAusr > 0 || (kampfMission && STIL !== STILE.schnell && b.ausrZiel > 0);
  if (wollen && frei("schmiede")) {
    for (const t of typen) {
      const ziel = Math.max(zielAusr, kampfMission && STIL !== STILE.schnell ? b.ausrZiel : 0);
      // immer die nächste Stufe (Regel seit 18.12.2026: Bronze → Eisen → Stahl); „bis“ = Ziel, damit Erze/Schmelze/Schmiede für den ganzen Weg geplant werden
      const bis = t === "krieger" ? Math.max(ziel, zielAusr) : b.ausrZiel, hat = ausr[t] || 0;
      if (bis > hat) b.wunsch.push({ typ: t, stufe: hat + 1, bis });
    }
    // Bedarf für den ganzen Weg bis zum Ziel (z. B. Bronze + Eisen + Stahl), nicht nur für die nächste Stufe
    for (const w of b.wunsch) for (let st = w.stufe; st <= (w.bis || w.stufe); st++) { const k = D.gebaeude.schmiede.auftraege[st]?.kosten || {}; for (const [id, n] of Object.entries(k)) if (id === "bronze" || id === "eisen" || id === "stahl") b[id] += n; }
  }
  // Der Vorrat im Lager zählt schon
  // Stahl = 1 Eisen + 1 Kohle (Schmelze Stufe 3); was davon fehlt, kommt zum Eisen- bzw. Kohlebedarf dazu
  b.stahl = Math.max(0, b.stahl - Math.floor(z.lager.stahl || 0));
  b.kohle = Math.max(0, b.stahl - Math.floor(z.lager.kohle || 0)); b.eisen += b.stahl;
  b.bronze = Math.max(0, b.bronze - Math.floor(z.lager.bronze || 0)); b.eisen = Math.max(0, b.eisen - Math.floor(z.lager.eisen || 0));
  b.erze = [];
  if (b.bronze > 0) b.erze.push("kupfererz", "zinnerz");
  if (b.eisen > 0) b.erze.push("eisenerz");
  return b;
}

// Plätze je Gebiet, die für wichtige Produktion frei bleiben sollen (Häuser dürfen sie nicht belegen)
let reserviertCache = { t: -1, v: {} };
function reserviert() {
  if (reserviertCache.t === jetzt) return reserviertCache.v;
  const v = {}, kette = bedarfKette();
  const mehr = (gid, art) => { (v[gid] ||= new Set()).add(art); };
  const steinOk = !gebaeudeListe("steinmetz").some(({ gid }) => (z.vorrat[gid]?.stein || 0) > 40);
  const holzNoetig = hat("holzfaeller") < 2;
  const nahrungNoetig = hat("hof") === 0 && hat("getreidefarm") === 0 && hat("jaeger") === 0 && hat("fischer") === 0;
  for (const g of eig()) {
    const hier = (typ) => z.bebaut[g.id].some((b) => b && b.typ === typ);
    if (frei("steinmetz") && steinOk && (z.vorrat[g.id]?.stein || 0) > 60 && !hier("steinmetz")) mehr(g.id, "steinmetz");
    if (frei("holzfaeller") && holzNoetig && (z.vorrat[g.id]?.holz || 0) >= 250 && !hier("holzfaeller")) mehr(g.id, "holzfaeller");
    if (frei("hof") && g.thema === "weide" && !hier("hof")) mehr(g.id, "hof");
    if (frei("mine") && kette.erze.some((id) => (z.vorrat[g.id]?.[id] || 0) > 5) && !hier("mine")) mehr(g.id, "mine");
    if (nahrungNoetig && g.id === lhGid) mehr(g.id, "nahrung");
  }
  // Gebäude, die gebraucht werden, aber noch fehlen: dafür bleibt irgendwo im Land ein Platz frei (nicht mit Häusern/Lagern zubauen)
  let plan = 0;
  const kampfNoetig = rabenDruck() || mission.ziele.some((zl, i) => !z.mission.erfuellt[i] && (zl.art === "besiegen" || zl.art === "besitzen")) || karte.gebiete.some((g) => z.besitz[g.id] !== "spieler" && (g.eroberung?.art === "waechter" || g.eroberung?.art === "angriff"));
  const ketteMoeglich = kette.erze.some((id) => eig().some((g) => (z.vorrat[g.id]?.[id] || 0) > 5));   // das Erz liegt schon in eigenem Land
  if (frei("kriegerhalle") && kampfNoetig && hat("kriegerhalle") === 0 && jetzt > 150) plan++;
  if ((kette.bronze > 0 || kette.eisen > 0) && frei("schmelze") && hat("schmelze") === 0 && ketteMoeglich) plan++;
  if (kette.wunsch.length && frei("schmiede") && hat("schmiede") === 0 && ketteMoeglich) plan++;
  // Missionsziel „Gebäude“ (Heerfahrt 2: Handelsposten): dafür einen Platz freihalten, bis es steht
  for (const [i, zl] of mission.ziele.entries()) if (zl.art === "gebaeude" && !z.mission.erfuellt[i] && frei(zl.typ) && hat(zl.typ) === 0) plan++;
  v.__plan = plan;
  reserviertCache = { t: jetzt, v };
  return v;
}

// ----- Standortwahl für ein Gebäude (Gebiet + Platz) oder null
function platzFuer(typ, o = {}) {
  if (!frei(typ)) return null;
  const d = D.gebaeude[typ];
  let best = null;
  for (const g of eig()) {
    if (dbgPlatz === typ && dbgAb != null && jetzt >= dbgAb && jetzt < dbgAb + 3) dbgSchreibe(`DEBUG-PLATZ ${typ} in ${g.name}: eroberung=${!!z.eroberung?.[g.id]} ` + z.bebaut[g.id].map((b, nr) => b ? b.typ : JSON.stringify(W.kannBauen(karte, z, D, g.id, nr, typ, T))).join(" | "));
    if (z.eroberung?.[g.id]) continue;
    z.bebaut[g.id].forEach((b, nr) => {
      if (b) return;
      const p = W.kannBauen(karte, z, D, g.id, nr, typ, T);
      if (!(p.ok || p.fehlt)) return;
      const res = reserviert()[g.id];   // Plätze, die für anderes Wichtiges frei bleiben sollen
      if (res && res.size && !(res.has(typ) || (FOOD.includes(typ) && res.has("nahrung")))) { const freiN = z.bebaut[g.id].filter((x) => !x).length; if (freiN <= res.size) return; }
      let s;
      const gleiche = z.bebaut[g.id].filter((x) => x && x.typ === typ).length;
      if (d.rohstoff) {
        let vor = 0;
        for (const id of d.rohstoff) { if (o.erze && !o.erze.includes(id)) continue; vor += z.vorrat[g.id]?.[id] || 0; }
        if (typ === "mine" && vor <= 0) return;
        if (typ === "steinmetz" && vor < 40) return;
        const ware = d.ertrag?.[d.rohstoff[0]] || d.rohstoff[0];
        s = bonusFuer(karte, g.id, nr, typ) * 10 + Math.min(3, Math.log10(vor + 1)) + gebietBonus(g.id, ware) * 8 - gleiche * 3 + (g.id === lhGid ? 0.5 : 0);
      } else if (d.umgebung) {
        s = bonusFuer(karte, g.id, nr, typ) * 10 + (eignung(karte, g.id, nr, typ)?.anzahl || 0) * 0.05 + gebietBonus(g.id, d.ertrag_umgebung) * 8 - gleiche * 3;
      } else {
        if (["haus", "lager", "schmelze", "schmiede", "kriegerhalle", "wachturm"].includes(typ)) {   // wichtige Produktionsplätze nicht zubauen
          if (!o.egal && ["haus", "lager", "wachturm"].includes(typ)) { const alle = eig().reduce((n, gg) => n + z.bebaut[gg.id].filter((x) => !x).length, 0); if (alle <= (reserviert().__plan || 0)) return; }
        }
        const vs = nutzungsVorschlaege(karte, z, D, g.id, nr)[0];
        const verschwendet = (vs?.bonus || 0) * 10 + (vs?.wert || 0) * 3;
        s = -verschwendet + (g.id === lhGid ? 1 : 0) - gleiche * 0.3;
        if (typ === "wachturm") s += g.nachbarn.some((nb) => z.besitz[nb] === "gegner") ? 3 : 0;
      }
      if (typ === "handelsposten" && W.istKai(karte, g.id, nr)) s += 100;   // im Hafen auf den Kai (nur dort Hafen-Bonus)
      if (!best || s > best.s) best = { gid: g.id, nr, s };
    });
  }
  return best;
}

// Droht vom Rabenclan Gefahr? (aktiv und entweder bald ein Angriff geplant oder schon ein Heer/mehrere Gebiete)
function rabenDruck() {
  if (!z.ki?.raben?.aktiv) return false;
  const heer = A.lebend(z).filter((u) => u.clan === "raben" && u.lp > 0 && u.rolle === "heer").length;
  return z.ki.raben.naechsterAngriff - z.ki.zeit < 3000 || heer >= 2 || karte.gebiete.filter((g) => z.besitz[g.id] === "gegner").length > 1;
}

// ================================================================ Lage der Wirtschaft
function lage() {
  const L = { bil: W.bilanzProMinute(karte, z, D), verbrauch: W.verbrauchProMin(z, D), bev: W.bevoelkerung(z), wohnPot: 0, stellen: 0, prod: {}, kap: W.lagerKapazitaet(z, D) };
  L.prod = { holz: 0, stein: 0, nahrung: 0 };
  for (const { gid, g } of W.alleGebaeude(z)) {
    if (g.abriss) continue;
    const st = stufeZiel(g), s = st >= 1 ? W.stufeDef(D, g.typ, st) : null;
    if (!s) continue;
    L.wohnPot += s.wohnplaetze || 0;
    L.stellen += s.arbeiter || 0;
    const p = potRate(gid, g);
    if (p && p.ware in L.prod) L.prod[p.ware] += p.rate;
  }
  L.arbeitskraft = z.siedler + Math.max(0, L.wohnPot - L.bev) - 1;
  L.nahrungSoll = D.regeln.nahrung_je_siedler_min * (Math.max(L.wohnPot, L.bev) + 1) + 2;
  // Wie lange reicht der Vorrat, wenn die Bevölkerung bis zu den Wohnplätzen wächst? (Minuten)
  L.nahrungReichweite = (z.lager.nahrung || 0) / Math.max(0.01, L.nahrungSoll - L.prod.nahrung);
  const t = jetzt / 60;
  L.holzSoll = 12 + Math.min(22, t * 1.4);
  L.steinSoll = frei("steinmetz") ? 6 + Math.min(14, t * 0.9) : 0;
  L.kette = bedarfKette();
  L.freie = W.freieSiedler(z);
  { const a = armeeSoll(L); L.armeeFehlt = Math.max(0, a.ungedeckelt - a.ist); L.armee = a; }
  L.neuSites = W.alleGebaeude(z).filter(({ g }) => (g.bau && (g.stufe === 0 || !(g.arbeiter > 0))) || g.abriss).length;   // Baustellen, die einen freien Siedler als Bauarbeiter brauchen
  return L;
}
const stellenOk = (L, typ) => L.stellen + (W.stufeDef(D, typ, 1)?.arbeiter || 0) <= L.arbeitskraft + 1;

// ================================================================ Wünsche (nach Priorität) und ihre Ausführung
function bauWunsch(typ, grund, o = {}) {
  const p = platzFuer(typ, o);
  if (!p) { if (o.kern && frei(typ)) stauMelde("platz:" + typ, `Kein freier/passender Bauplatz für ${name(typ)} (${grund})`); return null; }
  return { grund, id: "bau:" + typ + ":" + grund, name: `${name(typ)} bauen (${grund})`, art: "bau", typ, gid: p.gid, nr: p.nr, kosten: D.gebaeude[typ].stufen[0].kosten, kern: !!o.kern, reserve: o.reserve || {} };
}
function ausbauWunsch(gid, nr, grund, kern = false) {
  const g = z.bebaut[gid][nr];
  const p = W.kannAusbauen(z, D, gid, nr, T);
  if (!(p.ok || p.fehlt)) return null;
  return { grund, id: "ausbau:" + g.typ + ":" + gid + ":" + nr, name: `${name(g.typ)} in ${gname(gid)} ausbauen auf Stufe ${p.ziel} (${grund})`, art: "ausbau", typ: g.typ, gid, nr, kosten: p.kosten, kern };
}

function wuensche(L) {
  const ws = [], add = (w) => { if (w) ws.push(w); };
  const nBauAktiv = W.alleGebaeude(z).filter(({ g }) => g.bau).length;
  const nAusbauAktiv = W.alleGebaeude(z).filter(({ g }) => g.bau && g.stufe >= 1).length;
  const hungrig = z.hunger || ((z.lager.nahrung || 0) < 25 && (L.bil.nahrung || 0) < 0);
  const kapNot = (z.lager.holz || 0) < 20 && L.prod.holz < 4;
  let arbeitMangel = false;

  // 1. erste Holzfällerhütte
  if (hat("holzfaeller") === 0) add(bauWunsch("holzfaeller", "erste Holzquelle", { kern: true }));
  // 2. Nahrung
  if ((L.prod.nahrung < L.nahrungSoll && L.nahrungReichweite < 9) || hungrig) {
    let beste = null;
    for (const typ of FOOD.filter(frei)) {
      const w = bauWunsch(typ, "Nahrung", { kern: true }); if (!w) continue;
      const s1 = D.gebaeude[typ].stufen[0], g = gebietNachId(karte, w.gid);
      const ware = D.gebaeude[typ].ertrag_umgebung || "nahrung";
      const ertrag = s1.arbeiter * s1.rate * (1 + bonusFuer(karte, w.gid, w.nr, typ)) * (1 + gebietBonus(w.gid, ware)) * (typ === "jaeger" && (z.vorrat[g.id]?.nahrung || 0) < 120 ? 0.6 : 1);
      if (!beste || ertrag > beste.ertrag) beste = { w, ertrag };
    }
    if (beste && (hungrig || stellenOk(L, beste.w.typ))) add(beste.w);
    else if (beste) arbeitMangel = true;
    else if (!hat("hof") && !hat("jaeger")) stauMelde("platz:nahrung", "Keine Nahrungsquelle baubar (kein passender Platz/Gebiet)");
    // Nahrungs-Ausbau, wenn nichts zu bauen ist
    if (!beste) for (const { gid, nr, g } of W.alleGebaeude(z)) if (nahrungsTyp(g.typ) && fertig({ g })) add(ausbauWunsch(gid, nr, "Nahrung", true));
  }
  // 2a. Missionsziel „Gebäude“ (Heerfahrt 2, z. B. Handelsposten) – gleich nach Holz und Nahrung, vor allem anderen,
  // sonst geht das Holz dauernd an Häuser und die Erz-Kette (wie ein Spieler: das Ziel zuerst)
  for (const [i, zl] of mission.ziele.entries()) if (zl.art === "gebaeude" && !z.mission.erfuellt[i] && !W.alleGebaeude(z).some(({ g }) => g.typ === zl.typ)) { const w = bauWunsch(zl.typ, "Ziel", { kern: true }); if (w) w.ziel = true; add(w); }   // Ziel-Gebäude zuerst (vor Spar-Ausbauten)
  for (const [i, zl] of mission.ziele.entries()) if (zl.art === "gebaeude" && (zl.stufe || 1) > 1 && !z.mission.erfuellt[i]) {
    const b = gebaeudeListe(zl.typ).find(fertig);
    if (b && b.g.stufe < zl.stufe) { const w = ausbauWunsch(b.gid, b.nr, "Ziel", true); if (w) w.ziel = true; add(w); }
  }
  // 3. Holz (zweite Quelle) – vor dem Wohnraum, sonst fehlt das Holz für alles andere
  holzWunsch(L, ws, add, kapNot, (x) => { arbeitMangel = arbeitMangel || x; });
  // 3a. Kriegerhalle/Armee früh (Plätze und Holz sind knapp – nicht von Häusern wegnehmen lassen).
  // Droht gerade Gefahr und ist die Armee zu klein, hat das Militär Vorrang vor der Erz-Kette, sonst die Kette (Missionsziele).
  const dringend = L.armee && L.armee.ist < 0.5 * L.armee.soll && (rabenDruck() || bedrohung());
  if (dringend) militaerWuensche(L, ws, add);
  else kettenWuensche(L, ws, add, stellenOk);
  // 3b. Wohnraum (Wachstum = Arbeitskraft). Nur, wenn es Arbeit/Armee für mehr Leute gibt. Kein Neubau, solange schon ein Wohnhaus im Bau ist.
  const wohnImBau = W.alleGebaeude(z).filter(({ g }) => (g.typ === "haus" || g.typ === "langhaus") && g.bau).length;
  const kopf = L.wohnPot - L.bev;
  const buergerZiel = mission.ziele.find((zl, i) => zl.art === "buerger" && !z.mission.erfuellt[i]);
  const handBedarf = L.bev < L.stellen + L.armeeFehlt + 4 || (buergerZiel && L.wohnPot < buergerZiel.anzahl + 1);
  if (!wohnImBau && (kopf < 3 || arbeitMangel) && handBedarf && (L.prod.nahrung >= L.nahrungSoll - 1.5 || L.nahrungReichweite >= 7)) {
    const slots = eig().reduce((n, g) => n + z.bebaut[g.id].filter((b) => !b).length, 0);
    // Plätze sind knapp: bestehende Häuser/Langhaus ausbauen, wenn Stein da ist (mehr Wohnraum je Platz), sonst neues Haus
    const kand = W.alleGebaeude(z).filter(({ g }) => (g.typ === "haus" || g.typ === "langhaus") && fertig({ g }));
    kand.sort((x, y) => (y.g.typ === "langhaus") - (x.g.typ === "langhaus") || x.g.stufe - y.g.stufe);
    const aus = kand.map(({ gid, nr }) => ausbauWunsch(gid, nr, "Wohnraum", true)).find((w) => w && kostenOk(w.kosten, z.lager));   // nur, was jetzt bezahlbar ist (sonst bliebe das Wachstum stehen)
    const planFrei = slots - (reserviert().__plan || 0) > 1 || (kopf <= 1 && slots > 0);
    if (aus && (slots <= 4 || kopf >= 1)) add(aus);
    else if (planFrei) add(bauWunsch("haus", "Wachstum", { kern: true, egal: kopf <= 1 }));
    else if (!aus && slots <= 0) { const a2 = kand.map(({ gid, nr }) => ausbauWunsch(gid, nr, "Wohnraum", true)).find(Boolean); if (a2) add(a2); }
  }
  // 3c. Kriegerhalle/Armee (siehe oben)
  // 4. Besetzen (billig, Ziel- und Nahrungsgebiete zuerst)
  for (const { g, w } of besetzKandidaten()) add({ id: "besetzen:" + g.id, name: `${g.name} besetzen`, art: "besetzen", gid: g.id, kosten: w.kosten || {}, kern: w.wert >= 6, wert: w.wert, reserve: { nahrung: 30 } });
  // 5. Stein
  if (L.steinSoll && L.prod.stein < L.steinSoll) {
    const w = bauWunsch("steinmetz", "Stein", { kern: true });
    if (w && stellenOk(L, "steinmetz")) add(w);
    else if (w) arbeitMangel = true;
    if (!w || L.prod.stein < L.steinSoll * 0.5) for (const { gid, nr, g } of gebaeudeListe("steinmetz")) if (fertig({ g })) { add(ausbauWunsch(gid, nr, "Stein")); break; }
  }
  // 6. Erz-Kette: Mine → Schmelze → Schmiede (und das Militär, falls es oben der Kette den Vortritt ließ)
  if (dringend) kettenWuensche(L, ws, add, stellenOk); else militaerWuensche(L, ws, add);
  // 8. Lager bei Druck
  const druck = ["holz", "stein"].some((id) => L.kap && (z.lager[id] || 0) >= 0.85 * L.kap) && (z.lager.holz || 0) >= 0;
  if (druck && frei("lager")) {
    const lagerAus = gebaeudeListe("lager").filter(fertig);
    const a = lagerAus.map(({ gid, nr }) => ausbauWunsch(gid, nr, "Lager voll")).find(Boolean);
    add(a || (hat("lager") < 2 ? bauWunsch("lager", "Lager voll") : null));
    if (!a && hat("lager") >= 2) { const lh = W.alleGebaeude(z).find(({ g }) => g.typ === "langhaus" && fertig({ g })); if (lh) add(ausbauWunsch(lh.gid, lh.nr, "Lager voll")); }
  }
  // 9. Ausbauten nach Nutzen (höchstens einer läuft)
  if (!nAusbauAktiv) {
    const reihenfolge = ["steinmetz", "holzfaeller", "hof", "getreidefarm", "mine", "schmelze", "schmiede", "kriegerhalle", "fischer", "jaeger", "wachturm"];
    for (const typ of reihenfolge) {
      for (const { gid, nr, g } of gebaeudeListe(typ)) {
        if (!fertig({ g })) continue;
        const gut = ((typ === "steinmetz" || typ === "holzfaeller") && L.arbeitskraft >= L.stellen + 1)
          || (nahrungsTyp(typ) && L.arbeitskraft >= L.stellen + 1 && L.prod.nahrung < L.nahrungSoll * 1.4)
          || (typ === "kriegerhalle" && g.stufe < 2 && wuenscheBogen())
          || (typ === "schmelze" && g.stufe < 2 && L.kette.eisen > 0)
          || (typ === "schmiede" && g.stufe < 2 && L.kette.wunsch.some((w) => (w.bis || w.stufe) >= 2))
          || (typ === "mine" && L.kette.erze.length && L.arbeitskraft >= L.stellen + 1)
          || (typ === "wachturm" && g.stufe < 2 && z.ki?.raben?.aktiv && STIL.turm > 0);
        if (gut) { const a = ausbauWunsch(gid, nr, "Nutzen"); if (a && !ws.some((x) => x.id === a.id)) { add(a); break; } }
      }
    }
  }
  L.arbeitMangel = arbeitMangel;
  return ws;
}
function holzWunsch(L, ws, add, kapNot, merke) {
  if (L.prod.holz >= L.holzSoll) return;
  const w = bauWunsch("holzfaeller", "Holz", { kern: true });
  if (w && (kapNot || stellenOk(L, "holzfaeller"))) add(w);
  else if (w) merke(true);
  if (!w || L.prod.holz < L.holzSoll * 0.5) for (const { gid, nr, g } of gebaeudeListe("holzfaeller")) if (fertig({ g })) { add(ausbauWunsch(gid, nr, "Holz")); break; }
}
const wuenscheBogen = () => W.maxStufe(z, D, "kriegerhalle") >= 2 && A.spielerEinheiten(z).length >= 4;

// ----- Kette
function kettenWuensche(L, ws, add, stellenOk) {
  const k = L.kette;
  const braucht = k.erze.length > 0 || k.wunsch.length > 0;
  if (!braucht) return;
  // Fehlt für das Siegel noch Eisen, wird für Mine und Schmelze angespart (Fund Sebastian 25.12.2026: Häuser und Truppen
  // nahmen das Holz immer vorher weg, in Mission 5 kam die Mine so erst nach fast einer Stunde)
  const siegelEisen = k.eisen > 0 && mission.ziele.some((zl, i) => !z.mission.erfuellt[i] && zl.art === "siegel" && zl.kosten?.eisen) && A.spielerEinheiten(z).length >= 3 && !bedrohung() && (!L.armee || L.armee.ist >= L.armee.soll * 0.5);
  const kette = (w) => { if (w && siegelEisen) w.ziel = true; return w; };
  if (k.erze.length && frei("mine")) {
    // eine Mine pro Erz-Gebiet (höchstens 2)
    const gebieteMitErz = eig().filter((g) => k.erze.some((id) => (z.vorrat[g.id]?.[id] || 0) > 5)).map((g) => g.id);
    const minenDort = new Set(gebaeudeListe("mine").map(({ gid }) => gid));
    const fehlt = gebieteMitErz.filter((gid) => !minenDort.has(gid));
    if (!gebieteMitErz.length) stauMelde("erz:gebiet", "Benötigtes Erz (" + k.erze.map((id) => T.ressourcen[id]?.name).join(", ") + ") liegt in keinem eigenen Gebiet – Gebiet muss erst erobert werden");
    else if (fehlt.length && minenDort.size < 2) { const w = bauWunsch("mine", "Erz", { kern: true, erze: siegelEisen && !minenDort.size ? ["eisenerz"] : k.erze }) || (siegelEisen ? bauWunsch("mine", "Erz", { kern: true, erze: k.erze }) : null); if (w) add(kette(w)); }
  }
  const bedarfSchmelze = k.bronze > 0 || k.eisen > 0 || k.stahl > 0;
  if (bedarfSchmelze && frei("schmelze") && hat("schmelze") === 0) add(kette(bauWunsch("schmelze", "Barren", { kern: true })));
  if (k.wunsch.length && frei("schmiede") && hat("schmiede") === 0) add(bauWunsch("schmiede", "Ausrüstung", { kern: true }));
  // Eisen braucht Schmelze Stufe 2, Eisen-Ausrüstung Schmiede Stufe 2
  const sc = gebaeudeListe("schmelze").find(fertig);
  if (k.eisen > 0 && sc && sc.g.stufe < 2) add(kette(ausbauWunsch(sc.gid, sc.nr, "Eisen", true)));
  const sd2 = gebaeudeListe("schmiede").find(fertig);
  if (k.wunsch.some((w) => (w.bis || w.stufe) >= 2) && sd2 && sd2.g.stufe < 2) add(ausbauWunsch(sd2.gid, sd2.nr, "Eisen-Ausrüstung", true));
  // Stahl (Heerfahrt 2): Köhlerei für Kohle, Schmelze und Schmiede bis Stufe 3
  if (k.stahl > 0 && frei("koehlerei") && hat("koehlerei") === 0) add(bauWunsch("koehlerei", "Kohle", { kern: true }));
  // Die Stahl-Ausbauten sind teuer: dafür wird angespart (ziel), sonst schnappen Truppen und Häuser das Holz immer weg
  const spar = (w) => { if (w) w.ziel = true; return w; };
  if (k.stahl > 0 && sc && sc.g.stufe < 3) add(spar(ausbauWunsch(sc.gid, sc.nr, "Stahl", true)));
  if (k.wunsch.some((w) => (w.bis || w.stufe) >= 3) && sd2 && sd2.g.stufe < 3) add(spar(ausbauWunsch(sd2.gid, sd2.nr, "Stahl-Ausrüstung", true)));
  // Ausrüstung schmieden (ein Auftrag zur Zeit)
  const sm = gebaeudeListe("schmiede").find(fertig);
  if (sm && !sm.g.schmieden && !W.alleGebaeude(z).some(({ g }) => g.schmieden)) {
    for (const w of k.wunsch) {
      const p = W.kannSchmieden(z, D, sm.gid, sm.nr, w.stufe, T, w.typ);
      if (p.erledigt || p.gesperrt) continue;
      if (p.ok || p.fehlt) { add({ id: `schmieden:${w.typ}:${w.stufe}`, name: `${p.name} für ${E.einheiten[w.typ]?.name || w.typ} schmieden`, art: "schmieden", gid: sm.gid, nr: sm.nr, stufe: w.stufe, typ: w.typ, kosten: p.kosten, kern: true, ziel: w.stufe >= 3 }); break; }   // Stahl: ansparen
    }
  }
}

// ----- Militär: Halle, Ausbilden, Türme
function armeeSoll(L) {
  const ist = A.armeeKoepfe(z) + W.rekruten(z);
  let soll = 0;
  const raben = rabenDruck();
  const rabenHeer = A.lebend(z).filter((u) => u.clan === "raben" && u.lp > 0 && u.rolle === "heer").length;
  if (raben) {
    soll = Math.max(soll, Math.ceil((4 + rabenHeer * 0.9 + jetzt / 400) * STIL.armeeFaktor));
    // Verteidigungsplan: so viele Einheiten, dass sie dem (bald erwarteten) Heer des Rabenclans gewachsen sind
    const feindHeer = A.lebend(z).filter((u) => u.clan === "raben" && u.lp > 0 && u.rolle === "heer");
    const bald = z.ki.raben.naechsterAngriff - z.ki.zeit < 420 || feindHeer.length >= 2;
    if (bald) {
      const erwartet = feindHeer.concat(Array.from({ length: Math.max(0, 4 - feindHeer.length) }, () => ({ typ: "gegner_krieger", seite: "gegner", lp: 75 })));
      const nutz = meineKaempfer().map((u) => ({ ...u, lp: E.einheiten[u.typ].lp })), zus = [];
      for (let n = 0; n < 30; n++) { if (verhaeltnis(nutz.concat(zus), erwartet) >= 1.6 * STIL.armeeFaktor) break; zus.push(pseudo("krieger")); }
      soll = Math.max(soll, A.armeeKoepfe(z) + W.rekruten(z) + zus.length - W.rekruten(z));
    }
  }
  if (z.ki?.frost && eig().length) soll = Math.max(soll, 2 + Math.floor(jetzt / 420));
  // Angriffsplan: so viele zusätzliche Einheiten, bis das nötige Kräfteverhältnis erreicht ist
  const plan = bot.wartetAuf;
  if (plan) {
    const feinde = feindeIn(plan.gid), nutz = meineKaempfer().map((u) => ({ ...u, lp: E.einheiten[u.typ].lp })), zusatz = [];
    const need = plan.noetig;
    for (let n = 0; n < 40; n++) { if (verhaeltnis(nutz.concat(zusatz), feinde) >= need) break; zusatz.push(pseudo("krieger")); }
    const rek = W.rekruten(z);
    soll = Math.max(soll, A.armeeKoepfe(z) + rek + Math.max(0, zusatz.length - rek));
    plan.zusatz = zusatz.length;
  }
  // Siegel mit Bestie: so viele Kämpfer, dass sie ihr gewachsen sind
  const weck = offenesWeckZiel();
  if (weck && (z.mission.ruhm || 0) >= (weck.ruhm || 0) * 0.5) {
    const nutz = meineKaempfer().map((u) => ({ ...u, lp: E.einheiten[u.typ].lp })), zus = [];
    for (let n = 0; n < 30; n++) { if (nutz.length + zus.length >= 4 && verhaeltnis(nutz.concat(zus), [bestieFeind(weck)]) >= bestieNoetig()) break; zus.push(pseudo("krieger")); }
    soll = Math.max(soll, A.armeeKoepfe(z) + zus.length);
  }
  // Wirtschaft nicht aufessen: Kämpfer höchstens ~45 % der Bevölkerung (Wirtschaft braucht Hände)
  const deckel = Math.max(3, Math.floor((z.siedler + ist) * (raben ? 0.6 : 0.5)));
  return { soll: Math.min(soll, deckel), ist, deckel, ungedeckelt: soll };
}
function militaerWuensche(L, ws, add) {
  const rabenOderAngriff = z.ki?.raben?.aktiv || mission.ziele.some((zl, i) => !z.mission.erfuellt[i] && (zl.art === "besiegen" || zl.art === "besitzen")) || karte.gebiete.some((g) => z.besitz[g.id] !== "spieler" && (g.eroberung?.art === "waechter" || g.eroberung?.art === "angriff"));
  if (!frei("kriegerhalle") || !rabenOderAngriff) return;
  // Halle: wenn Angriffe/Verteidigung anstehen und die Wirtschaft läuft (Nahrung und Holz da)
  const wirtschaftSteht = (L.prod.nahrung >= L.nahrungSoll * 0.9 || L.nahrungReichweite >= 5) && L.prod.holz >= 8 && hat("holzfaeller") > 0;
  const halleAb = STIL === STILE.schnell ? 60 : rabenDruck() && z.ki.raben.naechsterAngriff - z.ki.zeit < 3000 ? Math.max(150, z.ki.raben.naechsterAngriff - z.ki.zeit + jetzt - 300) : 240;
  const brauchtHalle = hat("kriegerhalle") === 0 && wirtschaftSteht && jetzt >= halleAb;
  if (brauchtHalle) add(bauWunsch("kriegerhalle", "Armee", { kern: true }));
  const halle = gebaeudeListe("kriegerhalle").find(fertig);
  if (halle) {
    // Halle auf Stufe 2 für Bogenschützen, sobald ein Grundstock an Axtkriegern steht, genug Holz da ist und die Erz-Kette steht (sie geht vor)
    if (halle.g.stufe < 2 && wuenscheBogen() && !bedrohung() && (z.lager.holz || 0) >= 60 && (!L.kette.erze.length || hat("schmelze") > 0)) add(ausbauWunsch(halle.gid, halle.nr, "Bogenschützen", true));
    const s = armeeSoll(L);
    L.armee = s;
    if (s.ist < s.soll) {
      // Bogenschützen, wenn die Halle es kann: etwa jeder Dritte
      const arch = A.spielerEinheiten(z).filter((u) => u.typ === "bogenschuetze").length + gebaeudeListe("kriegerhalle").reduce((n, { g }) => n + (g.ausbildung || []).filter((q) => q.typ === "bogenschuetze").length, 0);
      const kr = A.spielerEinheiten(z).filter((u) => u.typ === "krieger").length;
      const grossZiel = mission.ziele.some((zl, i) => !z.mission.erfuellt[i] && zl.art === "besiegen" && E.einheiten[zl.typ]?.gross);
      const speer = A.spielerEinheiten(z).filter((u) => u.typ === "speertraeger").length;
      const speerGeht = (z.freigeschaltet.speertraeger || 0) >= 1 && halle.g.stufe >= 2 && W.maxStufe(z, D, "kriegerhalle") >= 2;
      const typ = grossZiel && speerGeht && speer < Math.max(4, kr) ? "speertraeger"   // Heerfahrt 2: gegen Eisriese & Co. Speere
        : W.maxStufe(z, D, "kriegerhalle") >= 2 && (halle.g.stufe >= 2) && !grossZiel && arch * 2 < kr ? "bogenschuetze" : "krieger";
      const siedlerOk = z.siedler - W.rekruten(z) >= Math.max(6, Math.floor(L.stellen * 0.8)) || (bedrohung() && A.spielerEinheiten(z).length < 3 && z.siedler >= 4);
      if (!siedlerOk) stauMelde("siedler:wenig", `Zu wenig Siedler für mehr Soldaten (${z.siedler} Siedler, Wirtschaft braucht ~${Math.max(6, Math.floor(L.stellen * 0.8))}) – Bot wartet auf Wachstum`);
      if (W.rekruten(z) < 2 && siedlerOk) add({ id: "ausbilden:" + typ, name: `${E.einheiten[typ].name} ausbilden (Soll ${s.soll}, Ist ${s.ist})`, art: "ausbilden", typ, gid: halle.gid, nr: halle.nr, kosten: E.einheiten[typ].kosten, kern: !!bot.wartetAuf, reserve: { nahrung: 25 } });
    }
  }
  // Türme gegen den Rabenclan
  if (rabenDruck() && STIL.turm > 0 && frei("wachturm") && hat("wachturm") < STIL.turm && jetzt > 240 && wirtschaftSteht) add(bauWunsch("wachturm", "Verteidigung"));
}

// ----- Besetzen
function besetzKandidaten() {
  const out = [], ziele = zielGebiete(), pfadKnoten = new Set(), sp = sternPlan().sperre;
  for (const gid of ziele) { const p = pfadZu(gid); if (p) p.forEach((x) => pfadKnoten.add(x)); }
  const k = bedarfKette();
  for (const g of karte.gebiete) {
    const e = g.eroberung;
    if (z.besitz[g.id] !== "neutral" || e?.art !== "besetzen") continue;
    if (sp?.gebiete.has(g.id)) continue;   // 3-Sterne-Plan: das letzte Ziel wartet
    const w = W.kannBesetzen(karte, z, g.id, T);
    if (!(w.ok || w.fehlt)) continue;
    let wert = 1 + g.bauplaetze.length * 0.3;
    if (ziele.has(g.id)) wert += 10; else if (pfadKnoten.has(g.id)) wert += 6;
    if (k.erze.some((id) => (g.ressourcen[id] || 0) > 0)) wert += k.zielMetall ? 6 : 4;   // Erz für ein Zielgebäude (Handelsposten: Bronze) zählt wie ein Ziel
    if (g.ressourcen.stein > 100 && frei("steinmetz")) wert += 3;
    if (g.thema === "weide" || g.thema === "kueste") wert += 2.5;
    if (g.bonus?.ruhm) wert += sp ? 8 : 2;   // Ruhm-Gebiet: bringt Ruhm je Minute – beim Ruhm-Sammeln besonders gefragt
    if (!sp && STIL.nurZiele && wert < 6 && eig().reduce((n, gg) => n + z.bebaut[gg.id].filter((x) => !x).length, 0) >= 3) continue;   // auch „schnell“ braucht Bauplätze
    out.push({ g, w: { ...w, wert } });
  }
  out.sort((a, b) => b.w.wert - a.w.wert);
  return out;
}

// ----- Ausführen
// Wunsch → Absicht (reine Daten). „text“ = was in der Bot-Leiste stehen kann, „grund“ = warum.
function absichtVon(w) {
  const grund = w.grund || w.name;
  if (w.art === "bau") return { art: "bauen", gid: w.gid, nr: w.nr, typ: w.typ, kosten: w.kosten, grund, text: w.name };
  if (w.art === "ausbau") return { art: "ausbauen", gid: w.gid, nr: w.nr, typ: w.typ, kosten: w.kosten, grund, text: w.name };
  if (w.art === "besetzen") return { art: "besetzen", gid: w.gid, kosten: w.kosten, grund: `Gebiet gewinnen (Wert ${w.wert})`, text: w.name };
  if (w.art === "ausbilden") return { art: "ausbilden", gid: w.gid, nr: w.nr, typ: w.typ, kosten: w.kosten, grund, text: w.name };
  if (w.art === "schmieden") return { art: "schmieden", gid: w.gid, nr: w.nr, typ: w.typ, stufe: w.stufe, kosten: w.kosten, grund, text: w.name };
  return null;
}
const ALTE_ART = { bauen: "bau", ausbauen: "ausbau" };   // die Namen im Bericht („abgelehnteAktionen“) bleiben wie früher
// Führt EINE Absicht über die Spiellogik aus und gibt zurück, ob sie geklappt hat.
function ausfuehren(a) {
  let r;
  switch (a.art) {
    case "bauen":
      r = W.baue(karte, z, D, a.gid, a.nr, a.typ, T);
      if (r.ok) { zaehler.gebaut++; log("bau", `Baue ${name(a.typ)} in ${gname(a.gid)} (Platz ${a.nr + 1})`, wichtigBau(a.typ)); }
      break;
    case "ausbauen":
      r = W.ausbauen(z, D, a.gid, a.nr, T);
      if (r.ok) { zaehler.ausgebaut++; log("bau", `Baue ${name(a.typ)} in ${gname(a.gid)} aus auf Stufe ${r.ziel ?? z.bebaut[a.gid][a.nr].bau?.ziel}`, true); }
      break;
    case "besetzen":
      r = W.besetzen(karte, z, a.gid, T);
      if (r.ok) { zaehler.besetzt++; log("besetzt", `Besetzt: ${gname(a.gid)}`); }
      break;
    case "ausbilden":
      r = A.ausbilden(z, D, E, a.gid, a.nr, a.typ, T);
      break;
    case "schmieden":
      r = W.schmieden(z, D, a.gid, a.nr, a.stufe, T, a.typ);
      if (r.ok) { zaehler.geschmiedet++; log("schmiede", `Schmiede ${D.gebaeude.schmiede.auftraege[a.stufe].name} für ${E.einheiten[a.typ]?.name || a.typ}`); }
      break;
    case "armee": {   // Befehl an die Armee (Ziel: Gebiet)
      A.befehl(karte, z, E, T, a.ids, a.ziel);
      bot.letzteBefehlZeit = jetzt;
      return true;
    }
    case "faehigkeit": {
      const f = (K.faehigkeiten || []).find((x) => x.id === a.id);
      r = A.faehigkeitNutzen(z, E, f);
      if (r.ok) log("armee", `Jarl-Fähigkeit ${f.name} (${r.anzahl} Einheiten)`, false);
      return !!r.ok;
    }
    case "siegel": {
      r = MI.siegelOeffnen(karte, z, mission.ziele[a.zielNr]);
      if (r.ok) log("ziel", `Siegel in ${gname(a.gid)} geöffnet`);
      return !!r.ok;
    }
    case "anheuern": {
      r = A.anheuern(karte, z, D, E, T, a.gid, a.nr, a.typ, T);
      if (r.ok) log("armee", `Söldner angeheuert (${z.handel.soeldner} insgesamt)`);
      else bot.sperre["anheuern:" + a.typ] = jetzt + ABKLING_S;
      return !!r.ok;
    }
    case "handel": {
      r = W.handeln(z, D, a.gid, a.nr, a.ware, a.handelArt, T, karte);
      if (r.ok) log("handel", `Handel: ${a.handelArt === "verkauf" ? "verkauft" : "gekauft"} ${a.ware} (Geschäft ${z.handel.geschaefte})`);
      else bot.sperre["handel:" + a.ware + ":" + a.handelArt] = jetzt + ABKLING_S;
      return !!r.ok;
    }
    case "ruhm": return true;   // reine Anzeige-Absicht des 3-Sterne-Plans
    case "arbeiter": W.setzeArbeiter(z, D, a.gid, a.nr, a.anzahl); return true;
    case "erze": W.setzeErze(z, D, a.gid, a.nr, a.id, a.anzahl); return true;
    case "schmelzwaren": z.bebaut[a.gid][a.nr].waren = { ...a.waren }; return true;
    default: return false;
  }
  if (!r?.ok) problem(`Aktion „${ALTE_ART[a.art] || a.art}${a.typ ? " " + a.typ : ""}“ abgelehnt: ${r?.grund || "?"}`);
  return !!r?.ok;
}
const wichtigBau = () => true;

function* abarbeiten(ws, L) {
  // Spar-Wünsche (Ziel-Gebäude, Stahl-Schritte) zuerst – aber erst, wenn Holz hereinkommt (sonst sperrt das Sparen den ersten Holzfäller)
  const sparen = hat("holzfaeller") > 0 && (L.prod?.holz || 0) > 0;
  if (sparen) ws = [...ws.filter((w) => w.ziel), ...ws.filter((w) => !w.ziel)];
  const budget = { ...z.lager };
  let getan = 0, kopfBlock = null;
  for (const w of ws) {
    if (getan >= 3) break;
    const eff = { ...budget };
    for (const [id, n] of Object.entries(w.reserve || {})) eff[id] = (eff[id] || 0) - n;
    if (kostenOk(w.kosten, eff)) {
      // Siedler-Bedingungen
      if (w.art === "ausbilden" && L.freie < 1 + Math.min(L.neuSites, 2)) { stauMelde("siedler:ausbilden", "Kein freier Siedler zum Ausbilden (alle arbeiten/bauen)"); continue; }
      if (yield absichtVon(w)) { getan++; for (const [id, n] of Object.entries(w.kosten || {})) budget[id] = (budget[id] || 0) - n; if (w.art === "ausbilden") L.freie--; }
    } else {
      // zu teuer: erster solcher Wunsch ist der „Stau“-Kandidat; sparen, wenn es in absehbarer Zeit reicht
      const ersatz = fehltText(w.kosten, eff);
      if (!kopfBlock) { kopfBlock = w; }
      // Fehlt noch Metall (Bronze/Eisen/Stahl), nichts dafür zurücklegen – sonst fehlen Holz/Stein genau für die Kette, die
      // das Metall liefert (M9: Handelsposten Stufe 2 wartete auf Eisen, die Schmelze für Eisen auf zurückgelegtes Holz)
      const metallFehlt = ["bronze", "eisen", "stahl"].some((id) => (w.kosten[id] || 0) > (eff[id] || 0));
      const savable = !metallFehlt && ((w.ziel && sparen) || Object.entries(w.kosten).every(([id, n]) => (eff[id] || 0) >= n || (L.bil[id] || 0) > 0.5 && (n - (eff[id] || 0)) / L.bil[id] * 60 < 240));
      if (savable) for (const [id, n] of Object.entries(w.kosten)) budget[id] = Math.max(0, (budget[id] || 0) - n);
      if (w.kern || w === kopfBlock) stauMelde("geld:" + w.id.split(":").slice(0, 2).join(":"), `Wartet auf ${ersatz} für „${w.name}“`);
    }
  }
  return getan;
}

// ================================================================ Arbeiter verteilen
const sollScore = (L, typ, gid, g) => {
  const s = (id) => z.lager[id] || 0, kap = L.kap || 200;
  if (nahrungsTyp(typ)) { const n = s("nahrung"); return n < 30 ? 4 : n < 80 ? ((L.bil.nahrung || 0) < 0.5 ? 3 : 2.2) : n < 200 ? 1 + ((L.bil.nahrung || 0) < 0 ? 0.8 : 0) : n < 400 ? 0.4 : 0.1; }
  if (typ === "holzfaeller") return W.lagerVoll(z, D, "holz") ? 0 : 1.6 * (1 - Math.min(1, s("holz") / kap)) + 0.2 + (s("holz") < 60 ? 1 : 0);
  if (typ === "steinmetz") return W.lagerVoll(z, D, "stein") ? 0 : 1.9 * (1 - Math.min(1, s("stein") / kap)) + 0.2 + (s("stein") < 60 ? 1 : 0);
  if (typ === "mine") {
    const d = D.gebaeude.mine, ids = d.rohstoff.filter((id) => L.kette.erze.includes(id) && (z.vorrat[gid]?.[id] || 0) > 0);
    if (!ids.length) return 0;
    const ziel = Math.min(40, (L.kette.bronze || L.kette.eisen) + 4);
    return ids.some((id) => s(id) < ziel) ? 2.4 : 0.1;
  }
  if (typ === "schmelze") return L.kette.bronze > 0 || L.kette.eisen > 0 ? 2.1 : 0.1;
  if (typ === "schmiede") return g.schmieden ? 5 : 0;
  // Handelsposten mit offenem Handels-/Söldner-Ziel: der Händler bleibt. Sonst nimmt die Arbeiterverteilung ihn wieder ab (niedrigster Wert),
  // handelsZug() setzt ihn gleich wieder ein – und der Zuschau-Bot öffnet dafür im Sekundentakt das Fenster des Handelspostens.
  if (typ === "handelsposten" && mission.ziele.some((zl, i) => (zl.art === "handel" || zl.art === "soeldner") && !z.mission.erfuellt[i])) return 6;
  return 0.5;
};
const arbeiterAbsicht = (b) => ({ art: "arbeiter", gid: b.gid, nr: b.nr, anzahl: b.ziel, leise: true, grund: "Arbeiter nach Bedarf verteilen", text: `${name(b.g.typ)} in ${gname(b.gid)}: ${b.ziel} Arbeiter` });
const erzAbsicht = (b, id, anzahl) => ({ art: "erze", gid: b.gid, nr: b.nr, id, anzahl, leise: true, grund: "nur gebrauchte Erze fördern", text: `Mine in ${gname(b.gid)}: ${anzahl} auf ${T.ressourcen[id]?.name || id}` });
function* verteileArbeiter(L, erzwungen) {
  if (A.aufgebot(z).length) return;
  if (!erzwungen && jetzt - bot.letzteVerteilung < 10) return;
  bot.letzteVerteilung = jetzt;
  const kand = W.alleGebaeude(z).filter(({ g }) => g.stufe >= 1 && !g.bau && !g.abriss && (W.stufeDef(D, g.typ, g.stufe)?.arbeiter || 0) > 0);
  const reserve = Math.min(3, L.neuSites) + (gebaeudeListe("kriegerhalle").some(fertig) && L.armeeFehlt > 0 && W.rekruten(z) < 2 ? 1 : 0);
  const avail = Math.max(0, kand.reduce((n, { g }) => n + (g.arbeiter || 0), 0) + W.freieSiedler(z) - reserve);
  const rang = kand.map((b) => ({ ...b, cap: W.stufeDef(D, b.g.typ, b.g.stufe).arbeiter, score: sollScore(L, b.g.typ, b.gid, b.g) })).sort((a, b) => b.score - a.score);
  // Köhlerei (Heerfahrt 2): Köhler erst, wenn die Schmelze Stahl kann und Kohle fehlt – sonst verheizen sie nur Holz
  const stahlSchmelze = gebaeudeListe("schmelze").some(({ g }) => g.stufe >= 3 && !g.bau);
  const kohleNoetig = stahlSchmelze && L.kette.stahl > 0 && (z.lager.kohle || 0) < Math.max(6, L.kette.kohle);
  let rest = avail;
  for (const b of rang) { b.ziel = b.g.typ === "koehlerei" && !kohleNoetig ? 0 : Math.min(b.cap, rest); rest -= b.ziel; }
  for (const b of rang) if (b.ziel < (b.g.arbeiter || 0)) yield arbeiterAbsicht(b);
  for (const b of rang) if (b.ziel > (b.g.arbeiter || 0)) yield arbeiterAbsicht(b);
  // Schmelze Stufe 3 bei Stahlbedarf: Arbeiter auf Eisen und Stahl (Bronze nur, wenn noch gebraucht) – wie −/+ im Fenster
  for (const b of rang) if (b.g.typ === "schmelze" && b.g.stufe >= 3 && L.kette.stahl > 0 && b.g.arbeiter) {
    const n = b.g.arbeiter, br = L.kette.bronze > 0 && n >= 3 ? 1 : 0, rest2 = n - br;
    let waren = { bronze: br, eisen: Math.ceil(rest2 / 2), stahl: Math.floor(rest2 / 2) || (rest2 > 0 ? 0 : 0) };
    if (!waren.stahl && rest2 >= 1) waren = { bronze: br, eisen: rest2 - 1, stahl: 1 };
    yield { art: "schmelzwaren", gid: b.gid, nr: b.nr, waren, leise: true, grund: "Schmelze auf Eisen und Stahl einstellen", text: "Schmelze: Arbeiter auf Eisen und Stahl verteilen" };
  }
  // Minen: nur die gebrauchten Erze fördern (sonst fördert „automatisch“ auch Unnötiges)
  for (const b of rang) if (b.g.typ === "mine" && b.g.arbeiter) {
    const ids = D.gebaeude.mine.rohstoff.filter((id) => L.kette.erze.includes(id) && (z.vorrat[b.gid]?.[id] || 0) > 0);
    if (!ids.length) continue;
    for (const id of D.gebaeude.mine.rohstoff) if (!ids.includes(id)) yield erzAbsicht(b, id, 0);
    const n = b.g.arbeiter;
    for (const [i, id] of ids.entries()) yield erzAbsicht(b, id, ids.length === 1 ? n : (i === 0 ? Math.ceil(n / 2) : Math.floor(n / 2)));
  }
}

// ================================================================ Armee: Verteidigung, Angriff, Fähigkeiten
const langhausMitte = () => gebietNachId(karte, lhGid);
function* befehlGebiet(gid, grund) {
  const ids = A.spielerEinheiten(z).map((u) => u.id);
  if (!ids.length) return false;
  // Wie ein Mensch: Gibt es einen Weg nur über dein Land, nimmt die Armee ihn (A.befehl). Sonst nimmt der Bot den Weg, den die
  // Rückfrage als besten vorschlägt (erster Knopf), und merkt sich ihn als Korridor (ueber) – ohne Fenster.
  const ziel = { art: "gebiet", gid }, w = A.wegeDurchFremdes(karte, T, z, ids, ziel)[0];
  if (w?.ueber?.length) { ziel.ueber = w.ueber; if (w.ankunft) ziel.ankunft = w.ankunft; }
  const ueber = ziel.ueber?.length ? " über " + ziel.ueber.map(gname).join(" → ") : "";
  return yield { art: "armee", ziel, ids, grund: grund || "Armee bewegen", text: `Armee → ${gname(gid)}${ueber}${grund ? " (" + grund + ")" : ""}` };
}
const armeeIn = (gid) => A.einheitenIm(karte, z, gid, (u) => u.seite === "spieler" && !A.istTurm(u) && !A.istLandwehr(u)).length;

function bedrohung() {
  // Was bedroht mein Land? { gid, art }
  const info = KI.kiInfo(karte, z, E);
  const f = info.frost;
  if (f.laeuft && f.ziel && f.opfer === "spieler" && z.besitz[f.ziel] === "spieler") return { gid: f.ziel, art: "frost" };
  if (f.plan && f.plan.opfer !== "raben" && f.naechsteIn <= 25 && z.besitz[f.plan.ziel] === "spieler") return { gid: f.plan.ziel, art: "frost-erwartet" };
  const fz = info.raben.feldzug;
  if (fz && fz.art === "angriff" && z.besitz[fz.gid] === "spieler") return { gid: fz.gid, art: "raben" };
  for (const [gid, e] of Object.entries(z.eroberung || {})) if (e.von !== "spieler" && z.besitz[gid] === "spieler") return { gid, art: e.von === "raben" ? "raben" : "frost" };
  return null;
}
const angriffsKandidaten = () => karte.gebiete.filter((g) => z.besitz[g.id] !== "spieler" && z.besitz[g.id] !== "gesperrt" && !sternPlan().sperre?.gebiete.has(g.id) && !ruhmQuelleSchonen(g)
  && (g.eroberung?.art === "waechter" || g.eroberung?.art === "angriff" || z.besitz[g.id] === "gegner") && grenztAnEigenes(karte, z, g.id));

function* armeeFuehren(L) {
  const meine = meineKaempfer();
  const bed = bedrohung();
  const ziele = zielGebiete();
  bot.wartetAuf = null;
  // Lage des laufenden Angriffs
  if (bot.angriff) {
    const a = bot.angriff, g = gebietNachId(karte, a.gid);
    if (z.besitz[a.gid] === "spieler") { log("armee", `Angriff beendet: ${g.name} gehört dir`, false); bot.angriff = null; }
    else if (!meine.length) { log("verlust", `Angriff auf ${g.name} gescheitert – Armee vernichtet`); bot.angriff = null; bot.kuehlt = jetzt + 90; }
    else {
      const feinde = feindeIn(a.gid), r = verhaeltnis(meine.filter((u) => armeeIn(a.gid) > 0 || true), feinde);
      if (feinde.length && r < 0.55 && jetzt - a.start > 20) {
        zaehler.rueckzuege++; log("armee", `Rückzug von ${g.name} (Kräfteverhältnis ${r.toFixed(2)})`);
        yield* befehlGebiet(lhGid, "Rückzug"); bot.angriff = null; bot.kuehlt = jetzt + 120;
      } else if (!feinde.length && z.besitz[a.gid] !== "spieler" && jetzt - bot.letzteBefehlZeit > 20 && !z.eroberung?.[a.gid]) yield* befehlGebiet(a.gid, "einmarschieren");   // einmarschieren
      else if (jetzt - a.start > 900) { log("armee", `Angriff auf ${g.name} abgebrochen (Zeitüberschreitung)`, true); problem("Angriff dauerte > 15 min"); bot.angriff = null; bot.kuehlt = jetzt + 60; yield* befehlGebiet(lhGid, "Angriff abgebrochen"); }
    }
  }
  // Die Bestie ist erwacht: alle Kämpfer auf sie (nur das Langhaus geht vor); bei klarer Unterlegenheit zurück und heilen
  const best = geweckte();
  if (best && !(bed && bed.gid === lhGid)) {
    bot.angriff = null;
    if (!meine.length) return;
    const r = verhaeltnis(meine, [best]), frac = heilBruchteil(meine);
    if (bot.bestieRueckzug && frac >= STIL.heilFrac && r >= 0.8) bot.bestieRueckzug = false;
    else if (!bot.bestieRueckzug && r < 0.35 && frac < 0.5) { bot.bestieRueckzug = true; yield* befehlGebiet(lhGid, "Rückzug vor der Bestie"); }
    if (!bot.bestieRueckzug && jetzt - bot.letzteBefehlZeit > 8) yield* befehlGebiet(best.heim, "Bestie angreifen");
    return;
  }
  // Truppe steht bereit und das Siegel ließe sich öffnen: erst in die Nähe des Siegels rücken
  const weck = offenesWeckZiel();
  if (weck && !bed && !bot.angriff && MI.kannSiegelOeffnen(karte, z, weck).ok && truppeBereit(weck) && !sternPlan().sperre) {
    const nah = sammelGebiet(weck);
    if (nah && !amSiegel(weck) && jetzt - bot.letzteBefehlZeit > 8) yield* befehlGebiet(nah.id, "sammeln am Siegel");
    if (nah) return;
  }
  // Verteidigung hat Vorrang
  if (bed && (!bot.angriff || bed.gid === lhGid || bed.art === "raben")) {
    if (bot.angriff && bed.art === "raben") { log("armee", `Angriff abgebrochen – Rabenclan bedroht ${gname(bed.gid)}`); bot.angriff = null; }
    if (!bot.angriff) {
      const dort = armeeIn(bed.gid), gesamt = A.spielerEinheiten(z).length;
      if (dort < gesamt * 0.7 && jetzt - bot.letzteBefehlZeit > 6) { yield* befehlGebiet(bed.gid, "verteidigen (" + bed.art + ")"); if (bot.verteidigt !== bed.gid + bed.art) log("armee", `Armee verteidigt ${gname(bed.gid)} (${bed.art})`, bed.art === "raben"); }
      bot.verteidigt = bed.gid + bed.art;
      return;
    }
  } else if (bot.verteidigt && !bed) { bot.verteidigt = null; if (!bot.angriff && lhGid) yield* befehlGebiet(lhGid, "zurück ins Langhaus-Gebiet"); }
  if (bot.angriff) return;
  // Neuen Angriff wählen
  if (jetzt < STIL.frueh || jetzt < bot.kuehlt) { bot.wartetAuf = null; return; }
  const kand = angriffsKandidaten(), pfadK = new Set();
  for (const gid of ziele) { const p = pfadZu(gid); if (p) p.forEach((x) => pfadK.add(x)); }
  const k = L.kette;
  const bewertet = kand.map((g) => {
    let wert = 1;
    if (ziele.has(g.id)) wert += 10; else if (pfadK.has(g.id)) wert += 6;
    if (k.erze.some((id) => (g.ressourcen[id] || 0) > 0)) wert += k.zielMetall ? 6 : 4;   // Erz für ein Zielgebäude (Handelsposten: Bronze) zählt wie ein Ziel
    if (g.ressourcen.stein > 100 && frei("steinmetz")) wert += gebaeudeListe("steinmetz").some(({ gid }) => (z.vorrat[gid]?.stein || 0) > 60) ? 2 : 5;   // ohne Steinquelle ist Stein dringend (5: reicht auch im Stil „schnell“ über die Ziele-Schwelle – sonst kein Stein, kein Schmelzofen: M4 schnell hing 90 min)
    if (z.besitz[g.id] === "gegner") wert += 1;   // Raben schwächen
    if (sternPlan().sperre) wert += 6;   // Ruhm für ★★★ sammeln: jedes erobernde Gebiet zählt (+Ruhm für Eroberung und besiegte Wächter)
    if (mission.ziele.some((zl) => zl.art === "siegel") && (z.mission.ruhm < (mission.ziele.find((zl) => zl.art === "siegel").ruhm || 0))) wert += 3;   // Ruhm sammeln
    if (g.thema === "frost" && (z.ki?.bebaut?.[g.id] || []).some((b) => b?.typ === "eishoehle")) wert += 3;   // Eishöhle zerstören beendet die Überfälle
    const feinde = feindeIn(g.id), r = verhaeltnis(meine, feinde);
    return { g, wert, r, feinde: feinde.length, noetig: STIL.verhaeltnis + (z.besitz[g.id] === "gegner" ? 0.4 : 0) };
  }).filter((c) => !(STIL.nurZiele && c.wert < 6 && !sternPlan().sperre));
  bewertet.sort((a, b) => b.wert - a.wert || b.r - a.r);
  if (!bewertet.length) return;
  const frac = heilBruchteil(meine);
  const bereit = bewertet.find((c) => c.r >= c.noetig && frac >= STIL.heilFrac && meine.length >= 2);
  if (bereit) {
    // Wert zählt: ist ein wichtigeres Ziel (≥ 6) noch nicht bereit, lieber auf dieses warten, statt Nebenziele zu jagen
    const kopf = bewertet[0];
    if (kopf !== bereit && kopf.wert >= 6 && bereit.wert < 3 && STIL !== STILE.vorsichtig) { bot.wartetAuf = { gid: kopf.g.id, noetig: kopf.noetig, r: kopf.r }; }
    else {
      bot.angriff = { gid: bereit.g.id, start: jetzt, r: bereit.r }; zaehler.angriffe++;
      log("armee", `Angriff auf ${bereit.g.name}: Armee ${meine.length} Einheiten (Verhältnis ${bereit.r.toFixed(2)} ≥ ${bereit.noetig.toFixed(2)}), Gegner ${bereit.feinde}`);
      yield* befehlGebiet(bereit.g.id, "Angriff auf " + bereit.g.name); bot.verteidigt = null;
      return;
    }
  } else bot.wartetAuf = { gid: bewertet[0].g.id, noetig: bewertet[0].noetig, r: bewertet[0].r };
  if (bot.wartetAuf) {
    const c = bewertet.find((x) => x.g.id === bot.wartetAuf.gid);
    const grund = frac < STIL.heilFrac ? `Armee verletzt (${Math.round(frac * 100)} % LP)` : `Kräfteverhältnis ${bot.wartetAuf.r.toFixed(2)} < ${bot.wartetAuf.noetig.toFixed(2)}`;
    if (c && c.wert >= 6) stauMelde("armee:" + c.g.id, `Armee zu schwach/unfertig für ${c.g.name}: ${grund}; Armee ${meine.length} Einheiten`);
  }
}
const sammelGebiet = (zl) => karte.gebiete.find((g) => z.besitz[g.id] === "spieler" && g.nachbarn.includes(zl.gebiet)) || null;
function amSiegel(zl) {
  const g = gebietNachId(karte, zl.gebiet), meine = meineKaempfer();
  return meine.filter((u) => Math.hypot(u.x - g.mitte.x, u.y - g.mitte.y) <= 16).length >= meine.length * 0.7;
}
function* jarlFaehigkeiten() {
  const jarl = A.lebend(z).find((u) => u.typ === "jarl" && u.lp > 0);
  if (!jarl) return;
  const fs = (K.faehigkeiten || []).filter((f) => (z.mission?.faehigkeiten || []).includes(f.id));
  if (!fs.length) return;
  const feindeNah = A.lebend(z).filter((u) => u.seite === "gegner" && u.lp > 0 && Math.hypot(u.x - jarl.x, u.y - jarl.y) <= 6);
  if (!feindeNah.length) return;
  const nah = A.spielerEinheiten(z).filter((u) => u.lp > 0 && Math.hypot(u.x - jarl.x, u.y - jarl.y) <= 4);
  for (const f of fs) {
    if (A.faehigkeitRestS(z, f) > 0) continue;
    const frac = heilBruchteil(nah);
    const nutzen = (f.id === "schlachtruf" && nah.length >= 2 && feindeNah.length >= 2) || (f.id === "heilung" && frac < 0.65 && nah.length >= 1);
    if (!nutzen) continue;
    yield { art: "faehigkeit", id: f.id, name: f.name, grund: f.id === "heilung" ? "Einheiten um den Jarl sind verletzt" : "Kampf beginnt, Einheiten beim Jarl", text: `Jarl-Fähigkeit ${f.name}` };
  }
}


// ================================================================ 3-Sterne-Plan
// Wunsch Sebastian (18.12.2026): „Der Bot schaut immer, dass er 3 Sterne bekommt.“
// Die Mission endet von selbst, sobald ALLE Ziele erfüllt sind (MI.missionTakt) – der Ruhm zählt nur bis dahin. Darum hält der Bot das
// LETZTE offene, steuerbare Ziel zurück (sperrt die Handlungen, die es erfüllen würden), sammelt in der Zwischenzeit Ruhm
// (weitere Gebiete erobern, Wächter besiegen, Ruhm-Gebiete besetzen, Überfälle abwehren) und gibt das Ziel frei, sobald die
// 3-Sterne-Schwelle (mission.sterne_ruhm[1]) erreicht ist – oder wenn es nicht mehr klappt (Zeitgrenze, Stillstand).
// Ziele, die sich nicht zurückhalten lassen (Bürger, Lagerbestand, Auftauen/Halten), zählen nicht: sie erfüllen sich von selbst.
const STERNE_GRENZE_S = 4500;       // nach 75 min Spielzeit wird das Ziel freigegeben, auch ohne 3 Sterne (Obergrenze der Mission ~90 min)
const STERNE_QUELLE_BIS_S = 2700;   // bis 45 min lässt der Ruhm-Sammler die „Ruhm-Quellen“ (letzter Rabenclan-Stützpunkt, einzige Eishöhle) stehen
// Wer den letzten Rabenclan-Stützpunkt nimmt oder die einzige Eishöhle zerstört, beendet die Überfälle – und damit den Ruhm aus
// abgewehrten Angriffen und besiegten Gegnern. Solange der Ruhm für ★★★ fehlt, schont der Bot diese Gebiete zunächst.
function ruhmQuelleSchonen(g) {
  if (!sternPlan().sperre || jetzt >= STERNE_QUELLE_BIS_S) return false;
  const hoehle = (x) => (z.ki?.bebaut?.[x.id] || []).some((b) => b?.typ === "eishoehle");
  if (z.besitz[g.id] === "gegner" && z.ki?.raben?.aktiv && karte.gebiete.filter((x) => z.besitz[x.id] === "gegner").length <= 1) return true;
  if (hoehle(g) && karte.gebiete.filter((x) => z.besitz[x.id] !== "spieler" && hoehle(x)).length <= 1) return true;
  return false;
}
const STERNE_STILLSTAND_S = 1200;   // 20 min ohne neuen Ruhm und ohne neues Ziel: aufgeben
bot.sterne = { aufgegeben: null, start: null, fortschritt: 0, ruhmMax: 0, zieleMax: 0, meldung: -1e9, angekuendigt: false };
let sternCache = { t: -1, v: null };
// Was würde ein Ziel erfüllen? { gebiete: [gid], art: "siegel"|"handel"|"anheuern"|"schmieden"|"bau", … } oder null (nicht zurückhaltbar)
function sperrVon(zl) {
  switch (zl.art) {
    case "besitzen": return { gebiete: [zl.gebiet] };
    case "siegel": return { gebiete: [zl.gebiet], siegel: true };
    case "besiegen": if (weckZiel(zl.typ)) return { gebiete: [weckZiel(zl.typ).gebiet] }; return { gebiete: karte.gebiete.filter((g) => z.besitz[g.id] !== "spieler" && ((g.eroberung?.gegner || []).includes(zl.typ) || (/^gegner/.test(zl.typ) && z.besitz[g.id] === "gegner"))).map((g) => g.id) };
    case "ausruestung": return { gebiete: [], schmieden: { typ: zl.typ || "krieger", stufe: zl.stufe } };
    case "gebaeude": return { gebiete: [], bau: { typ: zl.typ, stufe: zl.stufe || 1 } };
    case "handel": return { gebiete: [], handel: true };
    case "soeldner": return { gebiete: [], anheuern: true };
    default: return null;
  }
}
function sternPlan() {
  if (sternCache.t === jetzt && sternCache.n === z.mission.erfuellt.filter(Boolean).length) return sternCache.v;
  const st = bot.sterne, s3 = mission.sterne_ruhm?.[1], ruhm = z.mission.ruhm || 0;
  const v = { schwelle: s3 || 0, fehlt: s3 ? Math.max(0, Math.ceil(s3 - ruhm - 1e-9)) : 0, sperre: null };
  sternCache = { t: jetzt, n: z.mission.erfuellt.filter(Boolean).length, v };
  if (!dreiSterne || !s3 || v.fehlt === 0 || st.aufgegeben || z.mission.ende) return v;
  // offene, zurückhaltbare Ziele; Ziele, die dasselbe Gebiet betreffen (z. B. Jarl besiegen + Rabenfels erobern), gelten als EIN Ziel
  const offen = mission.ziele.map((zl, i) => ({ zl, i })).filter(({ zl, i }) => !z.mission.erfuellt[i]).map(({ zl, i }) => ({ zl, i, s: sperrVon(zl) })).filter((x) => x.s);
  if (!offen.length) return v;
  const gruppe = new Array(offen.length).fill(0).map((_, k) => k);
  const wurzel = (k) => (gruppe[k] === k ? k : (gruppe[k] = wurzel(gruppe[k])));
  for (let a = 0; a < offen.length; a++) for (let b = a + 1; b < offen.length; b++) if (offen[a].s.gebiete.some((g) => offen[b].s.gebiete.includes(g))) gruppe[wurzel(b)] = wurzel(a);
  if (new Set(offen.map((_, k) => wurzel(k))).size !== 1) return v;   // noch mehrere unabhängige Ziele offen: erst sie erledigen
  // Zeitgrenze / Stillstand
  if (st.start == null) { st.start = jetzt; st.fortschritt = jetzt; st.ruhmMax = ruhm; st.zieleMax = z.mission.erfuellt.filter(Boolean).length; }
  const zn = z.mission.erfuellt.filter(Boolean).length;
  if (ruhm > st.ruhmMax + 1e-9 || zn > st.zieleMax) { st.fortschritt = jetzt; st.ruhmMax = Math.max(st.ruhmMax, ruhm); st.zieleMax = Math.max(st.zieleMax, zn); }
  if (jetzt >= STERNE_GRENZE_S) st.aufgegeben = `Zeitgrenze (${zeitText(STERNE_GRENZE_S)}) erreicht, Ruhm ${Math.floor(ruhm)}/${s3} für ★★★`;
  else if (jetzt - st.fortschritt >= STERNE_STILLSTAND_S) st.aufgegeben = `kein Ruhm-Zuwachs seit ${Math.round(STERNE_STILLSTAND_S / 60)} min (Ruhm ${Math.floor(ruhm)}/${s3} für ★★★)`;
  if (st.aufgegeben) { log("ruhm", "★★★ aufgegeben: " + st.aufgegeben + " – das letzte Ziel wird freigegeben", true); return v; }
  v.sperre = { gebiete: new Set(offen.flatMap((x) => x.s.gebiete)), ziele: offen.map((x) => x.zl), siegel: offen.some((x) => x.s.siegel), handel: offen.some((x) => x.s.handel), anheuern: offen.some((x) => x.s.anheuern),
    schmieden: offen.map((x) => x.s.schmieden).filter(Boolean), bau: offen.map((x) => x.s.bau).filter(Boolean) };
  return v;
}
const sternText = (v) => `Ruhm sammeln für ★★★ (noch ${v.fehlt})`;
// Würde diese Absicht das zurückgehaltene Ziel erfüllen?
function gesperrtDurchSterne(a, sp) {
  switch (a.art) {
    case "armee": return a.ziel?.gid && sp.gebiete.has(a.ziel.gid) && z.besitz[a.ziel.gid] !== "spieler";
    case "besetzen": return sp.gebiete.has(a.gid);
    case "siegel": return sp.siegel || sp.gebiete.has(a.gid);
    case "handel": return sp.handel;
    case "anheuern": return sp.anheuern;
    case "schmieden": return sp.schmieden.some((s) => s.typ === a.typ && a.stufe >= s.stufe);
    case "bauen": return sp.bau.some((s) => s.typ === a.typ && s.stufe <= 1);
    case "ausbauen": return sp.bau.some((s) => s.typ === a.typ && (z.bebaut[a.gid]?.[a.nr]?.stufe || 0) + 1 >= s.stufe);
    default: return false;
  }
}
function* entscheidung() {
  const v = sternPlan(), sp = v.sperre;
  if (!sp) { yield* entscheidungRoh(); return; }
  const st = bot.sterne;
  if (!st.angekuendigt) { st.angekuendigt = true; log("ruhm", `★★★-Plan: letztes Ziel „${sp.ziele.map((zl) => zl.text).join(" / ")}“ wird zurückgehalten, bis ${v.schwelle} Ruhm erreicht sind (jetzt ${Math.floor(z.mission.ruhm)})`, true); }
  // läuft schon ein Angriff auf das zurückgehaltene Gebiet? Dann Rückzug (sonst endet die Mission mit zu wenig Ruhm)
  if (bot.angriff && sp.gebiete.has(bot.angriff.gid) && z.besitz[bot.angriff.gid] !== "spieler" && lhGid) {
    log("armee", `Angriff auf ${gname(bot.angriff.gid)} zurückgestellt: erst Ruhm sammeln (★★★)`, true);
    bot.angriff = null; bot.kuehlt = jetzt + 30; bot.wartetAuf = null;
    yield* befehlGebiet(lhGid, sternText(v));
  }
  // Anzeige für den Zuschau-Bot: alle 30 s eine Absicht „Ruhm sammeln …“ (tut nichts, zeigt nur die Absicht)
  if (jetzt - st.meldung >= 30) { st.meldung = jetzt; yield { art: "ruhm", text: sternText(v), grund: `Ziel „${sp.ziele[0].text}“ wartet bis ${v.schwelle} Ruhm`, leise: true }; }
  const it = entscheidungRoh();
  let r = it.next();
  while (!r.done) {
    let a = r.value;
    if (gesperrtDurchSterne(a, sp)) { r = it.next(false); continue; }   // würde das letzte Ziel erfüllen → nicht jetzt
    if (a.art === "armee" || a.art === "besetzen") a = { ...a, grund: sternText(v) + " – " + a.grund, text: a.text };
    const ok = yield a;
    r = it.next(ok);
  }
}

// ================================================================ Bot-Entscheidung (Rumpf: entscheidungRoh)
function stauAllgemein(L) {
  if (z.hunger) stauMelde("hunger", "Hunger: Nahrung 0 (Produktion halbiert, kein Wachstum)");
  for (const id of ["holz", "stein"]) if (W.lagerVoll(z, D, id) && L.kap) stauMelde("lagerVoll:" + id, `Lager für ${T.ressourcen[id].name} voll (${Math.floor(z.lager[id])}/${L.kap})`);
  for (const id of ["kupfererz", "zinnerz", "eisenerz", "bronze", "eisen"]) if ((z.lager[id] || 0) >= (L.kap || 9e9) - 1e-6 && L.kap) stauMelde("lagerVoll:" + id, `Lager für ${T.ressourcen[id].name} voll`);
  // Ziele, die über Gebiete laufen, aber nicht erreichbar sind
  mission.ziele.forEach((zl, i) => {
    if (z.mission.erfuellt[i]) return;
    const gid = zl.art === "besitzen" || zl.art === "siegel" ? zl.gebiet : null;
    if (gid && z.besitz[gid] !== "spieler" && !pfadZu(gid)) stauMelde("unerreichbar:" + gid, `Zielgebiet ${gname(gid)} ist von meinem Land aus nicht erreichbar`);
    if (zl.art === "siegel" && !z.mission.erfuellt[i]) {
      const p = MI.kannSiegelOeffnen(karte, z, zl);
      if (!p.ok) stauMelde("siegel:" + p.grund.replace(/\d+/g, "#").slice(0, 24), `Siegel: ${p.grund}`);
    }
  });
  if (W.freieSiedler(z) === 0 && L.neuSites > 0) stauMelde("siedler:bau", `Kein freier Siedler für ${L.neuSites} Baustelle(n) – Bau ruht`);
  if (L.freie === 0 && L.arbeitMangel) stauMelde("arbeitskraft", "Zu wenig Siedler für neue Gebäude (Wohnraum/Wachstum bremst)");
}
function* siegelOeffnen() {
  for (const [i, zl] of mission.ziele.entries()) {
    if (zl.art !== "siegel" || z.mission.erfuellt[i]) continue;
    if (zl.weckt && !(truppeBereit(zl) && (amSiegel(zl) || jetzt - (bot.sammelnAb ??= jetzt) > 240))) continue;
    if (MI.kannSiegelOeffnen(karte, z, zl).ok) yield { art: "siegel", gid: zl.gebiet, zielNr: i, grund: "Siegel-Ziel: alle Bedingungen erfüllt", text: `Siegel in ${gname(zl.gebiet)} öffnen` };
  }
}
function* entscheidungRoh() {
  const L = lage();
  yield* armeeFuehren(L);
  yield* jarlFaehigkeiten();
  yield* siegelOeffnen();
  const ws = wuensche(L);
  if (dbgAb != null && jetzt >= dbgAb && !bot.debugGetan) { bot.debugGetan = true; dbgSchreibe(`DEBUG ${zeitText(jetzt)} lager=${JSON.stringify(Object.fromEntries(Object.entries(z.lager).map(([k, v]) => [k, Math.floor(v)])))} siedler=${z.siedler} frei=${L.freie} stellen=${L.stellen} arbeitskraft=${L.arbeitskraft} wohnPot=${L.wohnPot} prod=${JSON.stringify(L.prod)} soll=${JSON.stringify({ h: L.holzSoll, s: L.steinSoll, n: L.nahrungSoll })} armee=${JSON.stringify(L.armee)} kette=${JSON.stringify(L.kette)}
  Wünsche: ` + ws.map((w) => w.name + " " + JSON.stringify(w.kosten)).join(" | ")); for (const g of eig()) dbgSchreibe("  " + g.name + ": " + z.bebaut[g.id].map((b) => b ? b.typ + b.stufe + (b.bau ? "*" : "") + "(" + (b.arbeiter||0) + ")" : "-").join(", ")); }
  yield* handelsZug();   // Handels-/Söldner-Ziele vor den übrigen Wünschen (sonst ist das Silber fürs Besetzen weg)
  yield* abarbeiten(ws, L);
  yield* verteileArbeiter(L, L.freie < Math.min(3, L.neuSites));
  stauAllgemein(L);
  stauZyklusEnde();
}

// Handelsposten (Heerfahrt 2): solange ein Handelsziel offen ist, je Entscheidung ein Geschäft – Überschuss verkaufen
// (Holz über 60, Nahrung über 80), sonst Stein kaufen, wenn genug Silber da ist
// Abklingzeit nach einer fehlgeschlagenen Handels-/Söldner-Absicht (Spielsekunden)
const ABKLING_S = 45;
const kuehltNoch = (schluessel) => jetzt < (bot.sperre[schluessel] || 0);
function* handelsZug() {
  const offen = mission.ziele.some((zl, i) => (zl.art === "handel" || zl.art === "soeldner") && !z.mission.erfuellt[i]);
  const posten = W.alleGebaeude(z).find(({ g }) => g.typ === "handelsposten" && !g.bau && g.stufe >= 1);
  if (!offen || !posten) return;
  // Söldner-Ziel: anheuern, sobald es geht (Heerfahrt 2)
  if (mission.ziele.some((zl, i) => zl.art === "soeldner" && !z.mission.erfuellt[i]) && posten.g.arbeiter > 0
    && !kuehltNoch("anheuern:krieger") && A.kannAnheuern(z, D, E, posten.gid, posten.nr, "krieger", T).ok) {   // nur, wenn es JETZT geht (Silber, Söldner-Grenze …) – sonst öffnet der Zuschau-Bot jedes Mal das Fenster
    if (yield { art: "anheuern", gid: posten.gid, nr: posten.nr, typ: "krieger", grund: "Söldner-Ziel", text: "Söldner anheuern" }) return;
  }
  if (!(posten.g.arbeiter > 0) && W.freieSiedler(z) > 0) yield { art: "arbeiter", gid: posten.gid, nr: posten.nr, anzahl: 1, grund: "Handelsposten besetzen", text: "Handelsposten: 1 Arbeiter" };
  // Holz nur verkaufen, wenn das Lager fast voll ist – sonst verkauft der Bot das Holz, auf das seine Bauten warten
  // (M9 hing so 46 min an „Wartet auf 1 Holz“, während er alle 40 s Holz verkaufte)
  // Stein nur zukaufen, solange das Lager nicht voll ist; wartet ein Söldner-Ziel, bleiben 30 Silber für einen Söldner übrig
  // (sonst kam der Bot in M9 nie auf 30 Silber). Reichlich Stein lieber verkaufen.
  const soeldnerOffen = mission.ziele.some((zl, i) => zl.art === "soeldner" && !z.mission.erfuellt[i]);
  const versuche = [["holz", "verkauf", (z.lager.holz || 0) >= 90], ["nahrung", "verkauf", (z.lager.nahrung || 0) > (soeldnerOffen ? 55 : 80)],   // wartet nur noch das Söldner-Silber, wird früher verkauft (M9 schnell: 45 min ohne Silber)
    ["stein", "verkauf", (z.lager.stein || 0) > (soeldnerOffen ? 100 : 150)], ["stein", "kauf", (z.lager.silber || 0) >= (soeldnerOffen ? 50 : 20) && (z.lager.stein || 0) < 100]];
  for (const [ware, art, sinnvoll] of versuche) {
    if (!sinnvoll || kuehltNoch("handel:" + ware + ":" + art) || !W.kannHandeln(z, D, posten.gid, posten.nr, ware, art, T, karte).ok) continue;
    if (yield { art: "handel", gid: posten.gid, nr: posten.nr, ware, handelArt: art, grund: "Handels-Ziel", text: `${ware} ${art === "verkauf" ? "verkaufen" : "kaufen"}` }) return;
  }
}

// ================================================================ Hauptschleife
function bauAktivMenge() {
  // wie in der Bewohner-Simulation: Neubau/Abriss braucht einen freien Siedler als Bauarbeiter, ein Ausbau baut mit den eigenen Arbeitern
  const aktiv = new Set(), liste = [];
  for (const { gid, nr, g } of W.alleGebaeude(z)) {
    if (!(g.bau || g.abriss)) continue;
    if (g.bau && g.stufe >= 1 && !g.abriss) { if ((g.arbeiter || 0) > 0) aktiv.add(gid + "/" + nr); else liste.push(gid + "/" + nr); }
    else liste.push(gid + "/" + nr);
  }
  let frei = W.freieSiedler(z);
  for (const k of liste) if (frei > 0) { aktiv.add(k); frei--; }
  // Abriss ohne freien Siedler: einer kommt kurz von seinem Arbeitsplatz (wie in bewohner.js)
  for (const { gid, nr, g } of W.alleGebaeude(z)) if (g.abriss && !aktiv.has(gid + "/" + nr) && z.siedler > 0) aktiv.add(gid + "/" + nr);
  return aktiv;
}
function fertigmeldungen() {
  for (const { gid, nr, g } of W.alleGebaeude(z)) {
    const key = gid + ":" + nr, vor = bot.fertigVorher.get(key);
    if (vor && vor.bau && !g.bau) log("fertig", `${name(g.typ)} in ${gname(gid)} fertig${g.stufe > 1 ? " (Stufe " + g.stufe + ")" : ""}`, ["kriegerhalle", "schmelze", "schmiede", "mine", "wachturm", "steinmetz"].includes(g.typ) || g.stufe > 1 ? !["haus", "holzfaeller"].includes(g.typ) : false);
    bot.fertigVorher.set(key, { bau: !!g.bau });
  }
  const ausr = W.ausruestungObjekt(z);
  bot.ausrVorher ||= {};
  for (const t of W.AUSRUESTUNG_TYPEN) if ((ausr[t] || 0) > (bot.ausrVorher[t] || 0)) log("schmiede", `Ausrüstung fertig: ${E.einheiten[t]?.name || t} → ${E.ausruestung.stufen[ausr[t]].name}`);
  bot.ausrVorher = ausr;
}
function minutenZeile() {
  const L = z.lager, bes = karte.gebiete.filter((g) => z.besitz[g.id] === "spieler").length;
  const koepfe = A.armeeKoepfe(z), jarl = A.lebend(z).some((u) => u.typ === "jarl" && u.lp > 0);
  verlauf.push({ min: Math.round(jetzt / 60), zeit: zeitText(jetzt), holz: Math.floor(L.holz || 0), stein: Math.floor(L.stein || 0), nahrung: Math.floor(L.nahrung || 0), silber: Math.floor(L.silber || 0),
    kupfererz: Math.floor(L.kupfererz || 0), zinnerz: Math.floor(L.zinnerz || 0), eisenerz: Math.floor(L.eisenerz || 0), bronze: Math.floor(L.bronze || 0), eisen: Math.floor(L.eisen || 0),
    siedler: z.siedler, wohnplaetze: W.wohnplaetze(z, D), armee: koepfe, jarl, tuerme: A.tuerme(z).length, besitz: bes, ruhm: Math.floor(z.mission.ruhm), frei: W.freieSiedler(z),
    hunger: !!z.hunger, gebaeude: W.alleGebaeude(z).filter(({ g }) => g.stufe >= 1).length });
}
// ================================================================ Spielschleife (Bausteine)
let gestartet = false, naechsteEntscheidung = 0, naechsteMinute = 60;
function start() {
  if (gestartet) return;
  gestartet = true;
  bot.fertigVorher = new Map();
  fertigmeldungen();
  minutenZeile();
}
function weltSchritt() {
  W.takt(karte, z, D, DT, { bauAktiv: bauAktivMenge() });
  const ev = A.armeeTakt(karte, z, D, E, T, DT, {});
  const kev = KI.kiTakt(karte, z, D, E, T, DT);
  const alle = kev.length ? ev.concat(kev) : ev;
  jetzt += DT;
  ereignisse(alle);
  missionsEreignisse(MI.missionTakt(karte, z, K, alle, DT));
}
const entscheidungFaellig = () => jetzt >= naechsteEntscheidung;
function entscheidungFertig() { fertigmeldungen(); naechsteEntscheidung += entscheidAlle; }
function minutenpruefung() { if (jetzt >= naechsteMinute) { minutenZeile(); naechsteMinute += 60; } }

// Eine Entscheidung ohne Pause durchführen: Absicht holen → ausführen → nächste.
function entscheide() {
  const it = entscheidung();
  let r = it.next();
  while (!r.done) r = it.next(ausfuehren(r.value));
}
function absichten(t) {
  if (t != null) jetzt = t;
  const liste = [], it = entscheidung();
  let r = it.next();
  while (!r.done) { const ok = ausfuehren(r.value); liste.push({ ...r.value, ok }); r = it.next(ok); }
  return liste;
}
// Menschliche Streuung (nur wenn `streuung` = { saat, koennen 0..1 } gesetzt ist; sonst bleibt alles exakt wie bisher):
// schwankendes Entscheidungs-Intervall, Zögerpausen, gelegentlich ausgelassene Entscheidungen – deterministisch aus der Saat.
const sZufall = streuung ? zufallMulberry(streuung.saat) : null;
const sKoennen = streuung ? Math.min(1, Math.max(0, Number.isFinite(streuung.koennen) ? streuung.koennen : 0.5)) : 1;
function streuungEntscheidungFertig() {
  fertigmeldungen();
  const r = sZufall, schwach = 1 - sKoennen;
  let d = entscheidAlle * (0.7 + r() * (0.9 + 2.2 * schwach));          // schwankendes Intervall (schwächer = langsamer, ungleichmäßiger)
  if (r() < 0.05 + 0.16 * schwach) d += 8 + r() * (20 + 120 * schwach);  // Zögerpause (Handy weg, nachgedacht …)
  naechsteEntscheidung += d;
}
function spieleBis(max) {
  start();
  if (sZufall) {
    while (jetzt < max && !z.mission.ende) {
      weltSchritt();
      if (z.mission.ende) break;
      if (entscheidungFaellig()) {
        if (sZufall() < 0.22 * (1 - sKoennen)) fertigmeldungen();   // diese Entscheidung ausgelassen
        else entscheide();
        streuungEntscheidungFertig();
      }
      minutenpruefung();
    }
    return;
  }
  while (jetzt < max && !z.mission.ende) {
    weltSchritt();
    if (z.mission.ende) break;
    if (entscheidungFaellig()) { entscheide(); entscheidungFertig(); }
    minutenpruefung();
  }
}
function abschluss() { fertigmeldungen(); minutenZeile(); stauZyklusEnde(true); }
// Für den Zuschau-Bot im Browser (das Spiel rechnet die Welt, der Bot bekommt nur die Spielzeit gesagt): Zeit setzen.
// Liegt die nächste Entscheidung weit zurück (Spielstand geladen, lange Pause), wird sie nicht „nachgeholt“.
function setzeJetzt(t) { jetzt = t; if (naechsteEntscheidung < t - entscheidAlle) naechsteEntscheidung = t; }

return {
  stil, STIL, karte, z, D, E, T, K, mission, dt: DT, entscheidAlle,
  get jetzt() { return jetzt; },
  zeitleiste, verlauf, frostRaids, botProbleme, zaehler, zielZeit, stauListe, zustand: bot, sternPlan, sterneInfo: bot.sterne,
  entscheidung, entscheide, absichten, ausfuehren, start, weltSchritt, entscheidungFaellig, entscheidungFertig, minutenpruefung, spieleBis, abschluss,
  setzeJetzt,
};
}

// Spielschleife bis zur Spielsekunde „sek“ (oder Missionsende) – wie die Schleife im Durchspiel-Skript.
export function spieleBis(bot, sek) { bot.spieleBis(sek); return bot; }
