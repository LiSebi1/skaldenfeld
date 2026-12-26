// Gegner-KI (Etappe 4) – reine Logik, deterministisch.
//
//  Rabenclan (Jarl Hrafnkel): eigene, vereinfachte Wirtschaft (Rohstoffe aus Gebieten + Gebäuden), baut
//  sichtbar auf seinen Bauplätzen (z.ki.bebaut – getrennt von deinen Gebäuden!), wächst, bildet Rabenkrieger
//  aus, besetzt/erobert neutrale Gebiete und greift deine Grenzgebiete an. Hält er ein Gebiet von dir
//  15 s ohne Gegenwehr, gehört es ihm (deine Gebäude dort sind zerstört). Dein Langhaus-Gebiet kann er
//  (noch) nicht nehmen.
//  Frost-Überfälle: Wellen von Frostkriechern aus den Eishöhlen der Frostgebiete; 60 s vorher Warnung.
//  Unverteidigt plündern sie dein Lager, dann ziehen sie ab. Ist keine Eishöhle mehr übrig, kommt kein Überfall mehr.
//  Lager der Gegner: Wächter-/Angriffsgebiete haben sichtbare Bauten (z.ki.bebaut, clan "frost" bzw. "raben"):
//  Frostwesen Eishöhle/Eishütte/Eiszacke, Höhlenwicht Felshöhle; ein ruhender (gesperrter) Rabenclan ein fertiges Dorf.
//  Wer das Gebiet erobert, zerstört die Bauten – die Bauplätze werden frei.
//
//  Freies Spiel „1 gegen 1“: gegner.js schaltet über cfg zusätzliche Fähigkeiten ein (stufen_ertrag, wohnen_je_stufe, besetzen_kosten, max_gebiete,
//  naechstes_zuerst, land_zuerst, heer_vor_sparen, verteidigen, rueckzug_anteil, vorsicht, ungeduld_s, nur_heer_zaehlt, kai_frei). Ohne diese Felder (Kampagne, Herausforderung) rechnet alles wie immer.
//
// Zustand: z.ki = { zeit, bebaut {gid: [...]}, raben {...}, frost {...}, uebernahmen [gid] }  (Eroberungs-Zähler: z.eroberung, siehe armee.js)
// kiTakt liefert Ereignisse für Anzeige/Meldungen.

import { gebietNachId } from "./gebietskarte.js";
import { lebend, fraktion, einheitErzeugen, befehlFuer, verteidiger, einheitenIm, einheitDef, istTurm, fraktionsLand, regelPfad, begehbar, frostKannBesetzen, istFrostland } from "./armee.js";
import { naechsteBegehbare } from "./wege.js";
import { BODEN } from "./gebietskarte.js";
import { eignung } from "./standort.js";

const SCHRITT = 0.5;
export const KI_STANDARD = {
  raben: {
    heim: "rabenfels",
    lager: { holz: 120, stein: 40, nahrung: 100 },
    bevoelkerung: 6,
    entscheidung_s: 8,
    erster_angriff_s: 720,
    erweitern_ab_s: 180,
    angriff_pause_s: 240,
    pause_nach_eroberung_s: 90,   // nach jedem neuen Gebiet sammelt sich der Rabenclan erst, bevor er das nächste angreift
    min_heer_angriff: 4,
    start_heer: 0,               // so viele Rabenkrieger (Rolle „heer“) stehen bei einem NEUEN Spielstand schon am Stammsitz (geladene Spielstände bekommen keine dazu)
    // Einnahmen je Sekunde
    grund_je_gebiet: { holz: 0.07, nahrung: 0.06 },
    bauten_je_entscheidung: 2,   // so viele Bauten höchstens je Entscheidung (wenn das Geld reicht)
    beute_anteil: 0.5,
    neues_gebiet: { holz: 60, stein: 10 },
    max_krieger: 16,             // Obergrenze fürs Heer (mehr Gebäude/Bevölkerung soll ihn nicht übermächtig machen)   // Startvorrat je neu übernommenem Gebiet (Siedler bringen Material mit)           // erobert er dein Gebiet: dieser Anteil der Baukosten deiner Gebäude dort geht an ihn
    je_gebaeude: { holzfaeller: { holz: 0.15 }, jaeger: { nahrung: 0.14 }, hof: { nahrung: 0.18 }, getreidefarm: { nahrung: 0.16 }, fischer: { nahrung: 0.14 }, steinmetz: { stein: 0.1 } },
    bau_reihenfolge: ["holzfaeller", "jaeger", "hof", "kriegerhalle", "haus", "steinmetz", "haus", "getreidefarm", "holzfaeller"],
    wachstum_s: 45,
    halten_s: 30,   // nur noch Anzeige-Altwert; maßgeblich ist einheiten.json regeln.erobern_s
  },
  frost: { erste_s: 480, abstand_s: 300, warnung_s: 60, basis: 2, zuwachs: 0,   /* Wellen werden nicht größer (Wunsch 11.12.); je Mission über karte.ki.frost einstellbar */
    pluendern_s: 5, pluendern_menge: 8, max_pluendern_s: 35,
    besetzen: false, besetzen_erste_s: 420, besetzen_abstand_s: 360, besetzen_trupp: 4,
    land_start: [] },   /* land_start: Gebiete, die bei Missionsbeginn schon Frostland sind (Mission 7) */   /* Frost erobert (Heerfahrt 2, je Mission einschalten) */
};
const LAGER_MAX = 400;

// ---------- Hilfen ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function rabenEinheiten(z) { return lebend(z).filter((u) => u.clan === "raben" && u.lp > 0); }
function heer(z) { return rabenEinheiten(z).filter((u) => u.rolle === "heer"); }
export function staerke(E, liste) { let s = 0; for (const u of liste) { const d = einheitDef(E, u.typ); if (d) s += u.lp * Math.max(1, d.angriff) / 100; } return s; }
function gebietMitte(karte, gid) { const g = gebietNachId(karte, gid); return { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 }; }
function nachbarnMitBesitz(karte, z, gid, besitz) { return (gebietNachId(karte, gid)?.nachbarn || []).filter((nb) => z.besitz[nb] === besitz); }
function kiGebiete(karte, z) { return karte.gebiete.filter((g) => z.besitz[g.id] === "gegner"); }
function langhausGebiet(karte, z) {
  for (const g of karte.gebiete) if ((z.bebaut[g.id] || []).some((b) => b?.typ === "langhaus")) return g.id;
  return null;
}
function begehbarFn(karte, themen) {
  return (x, y) => x >= 0 && y >= 0 && x < karte.breite && y < karte.hoehe && karte.gebietVon[y * karte.breite + x] >= 0 && !!themen.boeden[BODEN[karte.boden[y * karte.breite + x]]]?.begehbar;
}

// ---------- Anlegen ----------
export function kiAnlegen(karte, z, D, E, themen, mission) {
  const cfg = { raben: { ...KI_STANDARD.raben, ...(mission?.ki?.raben || {}) }, frost: { ...KI_STANDARD.frost, ...(mission?.ki?.frost || {}) } };
  if (z.ki) {   // geladener Spielstand: immer die aktuellen Spielwerte (Balance-Änderungen wirken auch in laufenden Spielen)
    z.ki.raben.cfg = cfg.raben; z.ki.frost.cfg = cfg.frost; z.ki.uebernahmen ||= [];
    // neue Bauplätze (z. B. der Kai in Hafen-Gebieten, v0.7.80): ältere Spielstände bekommen leere Einträge dazu
    for (const g of karte.gebiete) for (const liste of [z.bebaut?.[g.id], z.ki.bebaut?.[g.id]]) if (liste) while (liste.length < g.bauplaetze.length) liste.push(null);
    if (!z.ki.lagerBauten) { lagerBautenAnlegen(karte, z); wachenFreistellen(karte, z, themen); }   // ältere Spielstände bekommen die Lager-Bauten nachträglich
    return z.ki;
  }
  const bebaut = {};
  for (const g of karte.gebiete) bebaut[g.id] = g.bauplaetze.map(() => null);
  const ki = (z.ki = {
    zeit: 0, bebaut, uebernahmen: [],
    raben: { aktiv: !!gebietNachId(karte, cfg.raben.heim) && z.besitz[cfg.raben.heim] === "gegner", heim: cfg.raben.heim, lager: { ...cfg.raben.lager },
      bev: cfg.raben.bevoelkerung, entscheidung: 3, wachstum: 0, ausbildung: [], feldzug: null, naechsterAngriff: cfg.raben.erster_angriff_s, cfg: cfg.raben, besiegt: false },
    frost: { naechste: cfg.frost.erste_s, welle: 0, gewarnt: false, zug: null, cfg: cfg.frost, land: (cfg.frost.land_start || []).filter((id) => gebietNachId(karte, id)) },
  });
  if (ki.raben.aktiv) bebaut[ki.raben.heim][0] = { typ: "langhaus", stufe: 1, bau: null, clan: "raben" };
  // Startheer: gleich am Stammsitz aufgestellt (nur hier, bei neuem Spielstand – der Zweig für geladene Stände liegt oben)
  if (ki.raben.aktiv && cfg.raben.start_heer > 0) {
    const m = gebietMitte(karte, ki.raben.heim), sammel = { x: m.x, y: m.y }, ok = begehbarFn(karte, themen);
    for (let i = 0; i < cfg.raben.start_heer; i++) {
      const w = (i / cfg.raben.start_heer) * Math.PI * 2 + 0.3;
      const pos = naechsteBegehbare(karte.breite, karte.hoehe, ok, m.x + Math.cos(w) * 2, m.y + Math.sin(w) * 2, 5) || sammel;
      einheitErzeugen(z, E, "gegner_krieger", pos, { clan: "raben", rolle: "heer", sammel });
    }
  }
  lagerBautenAnlegen(karte, z);
  wachenFreistellen(karte, z, themen);
  return ki;
}

// ---------- Lager der Gegner ----------
// Bauten der Frostwesen (nur Anzeige + Herkunft der Überfälle); die Raben-Bauten stehen in gebaeude.json
export const LAGER_BAUTEN = {
  eishoehle: { name: "Eishöhle", name_en: "Ice Cave", icon: "🧊", text: "Aus ihr kriechen die Frost-Überfälle. Erobere das Gebiet, dann ist sie zerstört.", text_en: "The Frost raids crawl out of here. Conquer the territory and it is destroyed." },
  eishuette: { name: "Eishütte", name_en: "Ice Hut", icon: "❄️", text: "Unterschlupf der Frostkriecher.", text_en: "Shelter of the Frost Crawlers." },
  eiszacke: { name: "Eiszacke", name_en: "Ice Spire", icon: "💠", text: "Ein Frost-Kristall – hier sammelt sich die Kälte.", text_en: "A Frost crystal – the cold gathers here." },
  felshoehle: { name: "Felshöhle", name_en: "Rock Cave", icon: "🕳️", text: "Bau des Höhlenwichts.", text_en: "Lair of the Cave Wight." },
};
const RABEN_DORF = ["langhaus", "kriegerhalle", "haus", "lager", "haus", "holzfaeller"];
function lagerBautenAnlegen(karte, z) {
  const ki = z.ki;
  ki.lagerBauten = true;
  for (const g of karte.gebiete) {
    const besitz = z.besitz[g.id], liste = ki.bebaut[g.id];
    if (!liste || besitz === "spieler" || liste.some(Boolean)) continue;
    if (besitz === "gegner" && ki.raben.aktiv) continue;   // Land des aktiven Rabenclans: er baut selbst
    const e = g.eroberung, gegner = e && (e.art === "waechter" || e.art === "angriff") ? e.gegner || [] : [];
    let typen = [], clan = "frost";
    if (gegner.some((t) => t.startsWith("gegner_"))) { typen = RABEN_DORF; clan = "raben"; }   // ruhender Rabenclan: fertiges Dorf
    else if (g.thema === "frost" && (gegner.length || besitz === "gesperrt")) typen = ["eishoehle", "eishuette", "eiszacke"];
    else if (gegner.length) {
      const n = Math.max(1, Math.ceil(gegner.length / 2));
      typen = (gegner.includes("hoehlenwicht") ? ["felshoehle", "eishuette", "eiszacke"] : ["eishuette", "eiszacke", "eishuette"]).slice(0, n);
    }
    typen.slice(0, liste.length).forEach((typ, nr) => { liste[nr] = { typ, stufe: clan === "raben" && typ === "langhaus" ? 2 : 1, bau: null, clan, lager: true }; });
  }
}
// Wächter, die auf einem bebauten Feld stehen (oder dorthin zurückwollen), aufs nächste freie Feld setzen –
// sonst stecken sie im Gebäude fest
function wachenFreistellen(karte, z, themen) {
  if (!z.armee) return;
  const b = karte.breite, belegt = new Set();
  for (const g of karte.gebiete) for (const liste of [z.bebaut[g.id], z.ki.bebaut[g.id]]) (liste || []).forEach((x, nr) => { if (x) { const p = g.bauplaetze[nr]; belegt.add(p.y * b + p.x); } });
  const ok0 = begehbarFn(karte, themen), ok = (x, y) => ok0(x, y) && !belegt.has(y * b + x);
  const drauf = (q) => q && belegt.has(Math.floor(q.y) * b + Math.floor(q.x));
  for (const u of lebend(z)) {
    if (u.seite !== "gegner" || !(drauf(u) || drauf(u.wache))) continue;
    const p = naechsteBegehbare(karte.breite, karte.hoehe, ok, u.x, u.y, 4);
    if (!p) continue;
    if (drauf(u)) { u.x = p.x; u.y = p.y; u.pfad = []; }
    if (drauf(u.wache)) u.wache = { x: p.x, y: p.y };
  }
}
// Eishöhlen, aus denen Überfälle kommen können (in Gebieten, die nicht dir gehören)
export function eishoehlen(karte, z) {
  const out = [];
  for (const g of karte.gebiete) if (z.besitz[g.id] !== "spieler") (z.ki?.bebaut?.[g.id] || []).forEach((b, nr) => { if (b?.typ === "eishoehle") out.push({ gid: g.id, nr, p: g.bauplaetze[nr] }); });
  return out;
}

// ---------- Takt ----------
export function kiTakt(karte, z, D, E, themen, dt) {
  const ev = [];
  if (!z.ki || !z.armee) return ev;
  z.ki._rest = (z.ki._rest || 0) + dt;
  while (z.ki._rest >= SCHRITT - 1e-9) { z.ki._rest -= SCHRITT; schritt(karte, z, D, E, themen, SCHRITT, ev); }
  return ev;
}

function schritt(karte, z, D, E, themen, s, ev) {
  const ki = z.ki;
  ki.zeit += s;
  if (ki.raben.aktiv) raben(karte, z, D, E, themen, s, ev);
  frost(karte, z, D, E, themen, s, ev);
  frostVormarsch(karte, z, E, themen, s, ev);
  uebernahmen(karte, z, D, E, themen, ev);
}

// ---------- Rabenclan ----------
function raben(karte, z, D, E, themen, s, ev) {
  const r = z.ki.raben, cfg = r.cfg, ki = z.ki;
  const meine = kiGebiete(karte, z);
  if (!meine.length) { if (!r.besiegt) { r.besiegt = true; r.aktiv = false; ev.push({ art: "kiBesiegt", clan: "raben" }); } return; }
  // Einnahmen
  const add = (id, n) => { r.lager[id] = Math.min(LAGER_MAX, (r.lager[id] || 0) + n); };
  for (const g of meine) {
    for (const [id, n] of Object.entries(cfg.grund_je_gebiet)) add(id, n * s);
    if (z.eroberung?.[g.id]) continue;   // Eroberung läuft: die Bürger dort arbeiten nicht
    ki.bebaut[g.id].forEach((b) => { if (b && !b.bau) for (const [id, n] of Object.entries(cfg.je_gebaeude[b.typ] || {})) add(id, n * s * stufenMal(cfg, b)); });
  }
  // Baustellen schreiten voran
  for (const g of meine) if (!z.eroberung?.[g.id]) ki.bebaut[g.id].forEach((b) => { if (b?.bau) { b.bau.rest -= s; if (b.bau.rest <= 0) b.bau = null; } });
  // Wachstum
  const cap = 4 + meine.reduce((n, g) => n + ki.bebaut[g.id].filter((b) => b && !b.bau && (b.typ === "haus" || b.typ === "langhaus")).length * 3 + wohnMehr(cfg, ki.bebaut[g.id]), 0);
  r.wachstum += s;
  if (r.wachstum >= cfg.wachstum_s) { r.wachstum = 0; if (r.bev < cap && r.lager.nahrung >= 10) { r.bev++; r.lager.nahrung -= 10; } }
  // Ausbildung
  if (r.ausbildung.length) {
    r.ausbildung[0].rest -= s;
    if (r.ausbildung[0].rest <= 0) {
      r.ausbildung.shift();
      const halle = kiGebaeude(karte, z, "kriegerhalle")[0];
      const p = halle ? halle.p : gebietNachId(karte, r.heim).mitte;
      const pos = naechsteBegehbare(karte.breite, karte.hoehe, begehbarFn(karte, themen), p.x + 1.5, p.y + 1.5, 4) || gebietMitte(karte, r.heim);
      const sammel = gebietMitte(karte, r.heim);
      einheitErzeugen(z, E, "gegner_krieger", pos, { clan: "raben", rolle: "heer", sammel });
      ev.push({ art: "kiAusgebildet", clan: "raben" });
    }
  }
  // Feldzug überwachen
  feldzugTakt(karte, z, E, themen, ev);
  // Entscheidungen
  r.entscheidung -= s;
  if (r.entscheidung > 0) return;
  r.entscheidung = cfg.entscheidung_s;
  r.spart = false;
  if (cfg.verteidigen && !r.feldzug) verteidigen(karte, z, E, themen, r, meine, ev);
  // land_zuerst: Ist ein neues Gebiet fällig, spart er darauf, statt weiterzubauen (sein Heer füllt er trotzdem auf)
  const landFaellig = cfg.land_zuerst && !r.feldzug && ki.zeit >= cfg.erweitern_ab_s && ki.zeit >= (r.naechsteErweiterung || 0) && erweiternFaellig(karte, z, r);
  if (landFaellig) { erweitern(karte, z, D, E, themen, r, ev); r.spart = true; }
  else for (let i = 0; i < (r.cfg.bauten_je_entscheidung || 1); i++) if (!bauen(karte, z, D, r, meine, ev)) break;
  // Wartet ein Bau aufs Geld und steht schon ein einsatzfähiges Heer, erst sparen statt weiter ausbilden
  if (!r.spart || heer(z).length < (r.cfg.heer_vor_sparen ?? r.cfg.min_heer_angriff)) rekrutieren(karte, z, E, r);
  if (!landFaellig && !r.feldzug && z.ki.zeit >= r.cfg.erweitern_ab_s && z.ki.zeit >= (r.naechsteErweiterung || 0)) erweitern(karte, z, D, E, themen, r, ev);
  if (!r.feldzug) angreifen(karte, z, E, themen, r, ev);
}

// Ausgebaute Gebäude (nur mit cfg.stufen_ertrag bzw. cfg.wohnen_je_stufe): mehr Ertrag, mehr Wohnraum
const stufenMal = (cfg, b) => 1 + (cfg.stufen_ertrag || 0) * ((b.stufe || 1) - 1);
const wohnMehr = (cfg, liste) => (cfg.wohnen_je_stufe ? liste.reduce((n, b) => n + (b && !b.bau && (b.typ === "haus" || b.typ === "langhaus") ? cfg.wohnen_je_stufe * ((b.stufe || 1) - 1) : 0), 0) : 0);

function kiGebaeude(karte, z, typ) {
  const out = [];
  for (const g of karte.gebiete) if (z.besitz[g.id] === "gegner") z.ki.bebaut[g.id].forEach((b, nr) => { if (b && !b.bau && b.typ === typ) out.push({ gid: g.id, nr, p: g.bauplaetze[nr], b }); });
  return out;
}

function bauen(karte, z, D, r, meine, ev) {
  const anzahl = {};
  for (const g of meine) for (const b of z.ki.bebaut[g.id]) if (b) anzahl[b.typ] = (anzahl[b.typ] || 0) + 1;
  const soll = {};
  for (const typ of r.cfg.bau_reihenfolge) {
    soll[typ] = (soll[typ] || 0) + 1;
    if ((anzahl[typ] || 0) >= soll[typ]) continue;
    const d = D.gebaeude[typ]; if (!d) continue;
    // freier Platz in einem eigenen Gebiet, das zum Gebäude passt
    let platz = null;
    for (const g of meine) {
      const nr = z.ki.bebaut[g.id].findIndex((b, i) => !b && !(r.cfg.kai_frei && g.bauplaetze[i].kai) && passtHin(karte, z, D, g, i, typ) > 0);
      if (nr >= 0) { platz = { gid: g.id, nr }; break; }
    }
    if (!platz) continue;
    return kiBaue(z, D, r, platz, typ, ev);   // gebaut (true) oder sparen (false)
  }
  return freiBauen(karte, z, D, r, meine, ev);
}

// Passt ein Gebäude auf diesen Bauplatz? 0 = nein, sonst Güte (Standort zählt mit)
export function bauPlatzPasst(karte, z, D, g, nr, typ) { return g.bauplaetze[nr].kai ? 0 : passtHin(karte, z, D, g, nr, typ); }   // für die Startgebäude (gegner.js)
function passtHin(karte, z, D, g, nr, typ) {
  const d = D.gebaeude[typ];
  if (!d) return 0;
  if (d.themen && !d.themen.includes(g.thema)) return 0;
  if (d.rohstoff && !d.rohstoff.some((id) => (z.vorrat[g.id]?.[id] || 0) > 0)) return 0;
  const e = d.rohstoff || d.umgebung ? eignung(karte, g.id, nr, typ) : null;
  if (d.umgebung && (e?.anzahl || 0) < d.umgebung.min) return 0;
  return 0.3 + (e?.wert || 0);
}
// Bauen (bezahlen, Baustelle anlegen); false = zu teuer → sparen
function kiBaue(z, D, r, platz, typ, ev) {
  const d = D.gebaeude[typ], kosten = d.stufen[0].kosten;
  if (!Object.entries(kosten).every(([id, n]) => (r.lager[id] || 0) >= n)) { r.spart = true; return false; }
  for (const [id, n] of Object.entries(kosten)) r.lager[id] -= n;
  z.ki.bebaut[platz.gid][platz.nr] = { typ, stufe: 1, bau: { rest: d.stufen[0].bauzeit, dauer: d.stufen[0].bauzeit }, clan: "raben" };
  ev.push({ art: "kiBaut", clan: "raben", typ, gid: platz.gid, nr: platz.nr });
  return true;
}
// Nach der Startliste: jeden freien Bauplatz in eroberten/besetzten Gebieten nutzen – das Gebäude, das dort
// passt (Holz → Holzfäller, Stein → Steinbruch, Wasser → Fischer, Weide → Hof …), bevorzugt für den Rohstoff,
// der dem Clan gerade fehlt; stößt die Bevölkerung an die Grenze, ein Wohnhaus.
const FREI_BAU = ["holzfaeller", "steinmetz", "jaeger", "hof", "fischer", "getreidefarm"];
const ERTRAG_KI = { holzfaeller: "holz", steinmetz: "stein" };
function freiBauen(karte, z, D, r, meine, ev) {
  const frei = [];
  for (const g of meine) z.ki.bebaut[g.id].forEach((b, nr) => { if (!b && !(r.cfg.kai_frei && g.bauplaetze[nr].kai)) frei.push({ g, nr }); });
  if (!frei.length) return false;
  const anzahl = {};
  for (const g of meine) for (const b of z.ki.bebaut[g.id]) if (b) anzahl[b.typ] = (anzahl[b.typ] || 0) + 1;
  const cap = 4 + (anzahl.haus || 0) * 3 + (anzahl.langhaus || 0) * 3 + meine.reduce((n, g) => n + wohnMehr(r.cfg, z.ki.bebaut[g.id]), 0);
  const produktion = FREI_BAU.reduce((n, t) => n + (anzahl[t] || 0), 0);
  // Wohnraum knapp: Wohnhaus, möglichst am Stammsitz – aber höchstens 1 Haus je 2 Produktionsgebäude (+1),
  // sonst wächst nur das Heer (die KI bildet Krieger im Verhältnis zur Bevölkerung aus)
  if (r.bev >= cap - 1 && (anzahl.haus || 0) < 1 + Math.floor(produktion / 2)) {
    const p = frei.find((q) => q.g.id === r.heim) || frei[0];
    return kiBaue(z, D, r, { gid: p.g.id, nr: p.nr }, "haus", ev);
  }
  const bedarf = (id) => 1 + Math.max(0, (150 - (r.lager[id] || 0)) / 150);
  let best = null;
  for (const { g, nr } of frei) for (const typ of FREI_BAU) {
    const p = passtHin(karte, z, D, g, nr, typ);
    if (!p) continue;
    const wert = p * bedarf(ERTRAG_KI[typ] || "nahrung") / (1 + (anzahl[typ] || 0) * 0.3);
    if (!best || wert > best.wert + 1e-9) best = { gid: g.id, nr, typ, wert };
  }
  if (best) return kiBaue(z, D, r, { gid: best.gid, nr: best.nr }, best.typ, ev);
  // nichts Passendes (z. B. kahle Felsen): Lagerhaus, sonst Wohnhaus im Rahmen der Grenze
  const p = frei[0];
  if (!(anzahl.lager > 0)) return kiBaue(z, D, r, { gid: p.g.id, nr: p.nr }, "lager", ev);
  if ((anzahl.haus || 0) < 1 + Math.floor(produktion / 2)) return kiBaue(z, D, r, { gid: p.g.id, nr: p.nr }, "haus", ev);
  return false;
}

function rekrutieren(karte, z, E, r) {
  if (!kiGebaeude(karte, z, "kriegerhalle").length) return;
  const soldaten = rabenEinheiten(z).filter((u) => u.rolle === "heer" || (u.rolle === "garnison" && !r.cfg.nur_heer_zaehlt)).length + r.ausbildung.length;
  const kosten = einheitDef(E, "gegner_krieger").kosten || { holz: 20, nahrung: 10 };
  if (soldaten >= Math.min(r.cfg.max_krieger || Infinity, Math.max(2, Math.floor(r.bev * 1.2))) || r.ausbildung.length >= 2) return;
  if (!Object.entries(kosten).every(([id, n]) => (r.lager[id] || 0) >= n)) return;
  for (const [id, n] of Object.entries(kosten)) r.lager[id] -= n;
  r.ausbildung.push({ typ: "gegner_krieger", rest: 14 });
}

// Grenz-Regel: Kommt das Heer über eigenes Land und eine begehbare gemeinsame Grenze ins Gebiet? (Nachbar laut Karte
// reicht nicht – an Fjord oder Felsgrat kann man nicht hinüber; früher ging das Heer dann quer durch dritte Gebiete.)
// Ziel: nächste freie Kachel im Gebiet nahe seiner Mitte (die Mitte selbst ist oft von einem Lager belegt).
export function grenzErreichbar(karte, z, themen, u, gid) {
  if (!u) return false;
  const g = gebietNachId(karte, gid), ok = begehbar(karte, themen, z), B = karte.breite, m = gebietMitte(karte, gid);
  const ziel = naechsteBegehbare(B, karte.hoehe, (x, y) => ok(x, y) && karte.gebietVon[y * B + x] === g.index, m.x, m.y, 8);
  return !!ziel && !!regelPfad(karte, z, ok, u, ziel, 4000);
}
const erreichbar = (karte, z, themen, h, gid) => grenzErreichbar(karte, z, themen, h[0], gid);

// Gibt es ein neutrales Nachbargebiet, und darf er noch eines nehmen?
const erweiternFaellig = (karte, z, r) => !(r.cfg.max_gebiete && kiGebiete(karte, z).length >= r.cfg.max_gebiete) && karte.gebiete.some((g) => z.besitz[g.id] === "neutral" && nachbarnMitBesitz(karte, z, g.id, "gegner").length);
// Neutrale Nachbargebiete besetzen (Güter) oder erobern (Wächter mit dem Heer)
function erweitern(karte, z, D, E, themen, r, ev) {
  if (r.cfg.max_gebiete && kiGebiete(karte, z).length >= r.cfg.max_gebiete) return;
  const kandidaten = [];
  for (const g of karte.gebiete) {
    if (z.besitz[g.id] !== "neutral" || !nachbarnMitBesitz(karte, z, g.id, "gegner").length) continue;
    const e = g.eroberung;
    if (e?.art === "besetzen") kandidaten.push({ g, art: "besetzen", kosten: r.cfg.besetzen_kosten || e.kosten || {} });
    // im Pakt (Heerfahrt 2) erobert er keine Lager der Frostwesen
    else if (e?.art === "waechter" && !z.ki.frost.cfg?.pakt_raben) kandidaten.push({ g, art: "waechter", staerke: staerke(E, verteidiger(z, g.id)) });
  }
  const weit = (k) => (r.cfg.naechstes_zuerst ? dist(gebietMitte(karte, k.g.id), gebietMitte(karte, r.heim)) : 0);
  kandidaten.sort((a, b) => (a.art === "besetzen" ? 0 : 1) - (b.art === "besetzen" ? 0 : 1) || weit(a) - weit(b) || a.g.index - b.g.index);
  for (const k of kandidaten) {
    if (k.art === "besetzen") {
      if (!Object.entries(k.kosten).every(([id, n]) => (r.lager[id] || 0) >= n)) continue;
      for (const [id, n] of Object.entries(k.kosten)) r.lager[id] -= n;
      uebernehmen(karte, z, E, themen, k.g.id, ev, "kiBesetzt");
      return;
    }
    const h = heer(z);
    if (k.staerke > 0 && h.length >= 3 && staerke(E, h) >= k.staerke * 1.4 && erreichbar(karte, z, themen, h, k.g.id)) {
      r.feldzug = { art: "waechter", gid: k.g.id, start: z.ki.zeit };
      befehlFuer(karte, z, E, themen, h, { art: "gebiet", gid: k.g.id });
      ev.push({ art: "kiFeldzug", clan: "raben", gid: k.g.id, ziel: "waechter" });
      return;
    }
  }
}

// Freies Spiel: Steht deine Armee in seinem Land, rückt das Heer dorthin aus – am Stammsitz immer, sonst nur, wenn es Aussicht hat
function verteidigen(karte, z, E, themen, r, meine, ev) {
  const h = heer(z); if (h.length < 2) return;
  let best = null;
  for (const g of meine) {
    const da = einheitenIm(karte, z, g.id, (u) => u.seite === "spieler"); if (!da.length) continue;
    const s = staerke(E, da), daheim = g.id === r.heim;
    if (!daheim && staerke(E, h) < s * 0.8) continue;
    if (!best || daheim) best = { g };
  }
  if (!best) return;
  r.feldzug = { art: "verteidigung", gid: best.g.id, start: z.ki.zeit };
  befehlFuer(karte, z, E, themen, h, { art: "gebiet", gid: best.g.id });
  ev.push({ art: "kiFeldzug", clan: "raben", gid: best.g.id, ziel: "verteidigung" });
}

// Angriff auf ein Grenzgebiet des Spielers (nicht das Langhaus-Gebiet)
function angreifen(karte, z, E, themen, r, ev) {
  if (z.ki.zeit < r.naechsterAngriff) return;
  const h = heer(z);
  if (h.length < r.cfg.min_heer_angriff) return;
  const lh = langhausGebiet(karte, z);
  let best = null;
  for (const g of karte.gebiete) {
    if (z.besitz[g.id] !== "spieler" || g.id === lh || !nachbarnMitBesitz(karte, z, g.id, "gegner").length || !erreichbar(karte, z, themen, h, g.id)) continue;
    const abwehr = staerke(E, einheitenIm(karte, z, g.id, (u) => u.seite === "spieler"));
    if (!best || abwehr < best.abwehr) best = { g, abwehr };
  }
  if (!best || staerke(E, h) < best.abwehr * 1.2 + 1) return;
  // vorsicht: Er rechnet damit, dass ein Teil deiner übrigen Armee zu Hilfe kommt
  // – außer er wartet schon zu lange (ungeduld_s)
  if (r.cfg.vorsicht && z.ki.zeit < r.naechsterAngriff + (r.cfg.ungeduld_s || 0) && staerke(E, h) < staerke(E, lebend(z).filter((u) => u.seite === "spieler" && u.lp > 0 && u.rolle !== "landwehr" && !istTurm(u))) * r.cfg.vorsicht) return;
  r.feldzug = { art: "angriff", gid: best.g.id, start: z.ki.zeit, n: h.length };
  befehlFuer(karte, z, E, themen, h, { art: "gebiet", gid: best.g.id });
  ev.push({ art: "kiAngriff", clan: "raben", gid: best.g.id, name: best.g.name });
}

function feldzugTakt(karte, z, E, themen, ev) {
  const r = z.ki.raben, f = r.feldzug;
  if (!f) return;
  const h = heer(z);
  const ende = (grund) => {
    r.feldzug = null;
    if (grund !== "gewonnen" && f.art !== "verteidigung") r.naechsterAngriff = z.ki.zeit + r.cfg.angriff_pause_s;
    const heim = gebietMitte(karte, r.heim);
    if (h.length) befehlFuer(karte, z, E, themen, h, { art: "gehen", x: heim.x, y: heim.y });
    ev.push({ art: "kiRueckzug", clan: "raben", gid: f.gid, grund });
  };
  if (h.length < 2 && f.art === "angriff") return ende("geschlagen");
  if (r.cfg.rueckzug_anteil && f.art === "angriff" && h.length < (f.n || 0) * r.cfg.rueckzug_anteil && !z.eroberung?.[f.gid]) return ende("geschlagen");
  if (!h.length) return ende("geschlagen");
  if (z.ki.zeit - f.start > 180) return ende("abgebrochen");
  if (f.art === "waechter") {
    if (z.besitz[f.gid] === "gegner") { r.feldzug = null; const heim = gebietMitte(karte, r.heim); befehlFuer(karte, z, E, themen, heer(z), { art: "gehen", x: heim.x, y: heim.y }); return; }
    if (z.besitz[f.gid] !== "neutral") return ende("vorbei");
    // Lager geräumt: das Heer bleibt im Gebiet stehen, bis der Eroberungs-Zähler (30 s, armee.js) voll ist
  } else if (f.art === "verteidigung") {
    if (z.besitz[f.gid] !== "gegner") ende("vorbei");
    else if (!einheitenIm(karte, z, f.gid, (u) => u.seite === "spieler").length) ende("gewonnen");
  } else if (f.art === "angriff") {
    if (z.besitz[f.gid] === "gegner") { r.feldzug = null; r.naechsterAngriff = z.ki.zeit + r.cfg.angriff_pause_s; const heim = gebietMitte(karte, r.heim); befehlFuer(karte, z, E, themen, heer(z), { art: "gehen", x: heim.x, y: heim.y }); }
    else if (z.besitz[f.gid] !== "spieler") ende("vorbei");
  }
}

// Gebiet geht an den Rabenclan; ein Heer-Krieger bleibt als Besatzung
function uebernehmen(karte, z, E, themen, gid, ev, art) {
  z.besitz[gid] = "gegner";
  // Pause nach jeder Eroberung: erst sammeln, dann das nächste Ziel (du hast Zeit zu reagieren)
  const pause = z.ki.raben.cfg.pause_nach_eroberung_s ?? 90;
  z.ki.raben.naechsteErweiterung = z.ki.zeit + pause;
  z.ki.raben.naechsterAngriff = Math.max(z.ki.raben.naechsterAngriff || 0, z.ki.zeit + pause);
  if (z.ki.bebaut[gid]) z.ki.bebaut[gid] = z.ki.bebaut[gid].map((b) => (b && b.clan === "raben" && !b.lager ? b : null));   // Lager-Bauten zerstört
  const r = z.ki.raben;
  for (const [id, n] of Object.entries(r.cfg.neues_gebiet || {})) r.lager[id] = Math.min(LAGER_MAX, (r.lager[id] || 0) + n);
  const g = gebietNachId(karte, gid);
  const h = heer(z).sort((a, b) => dist(a, gebietMitte(karte, gid)) - dist(b, gebietMitte(karte, gid)));
  const wache = naechsteBegehbare(karte.breite, karte.hoehe, begehbarFn(karte, themen), g.mitte.x + 0.5, g.mitte.y + 0.5, 4) || gebietMitte(karte, gid);
  if (h.length) { const u = h[0]; u.rolle = "garnison"; u.heim = gid; u.wache = { ...wache }; u.ziel = null; u.pfad = []; }
  ev.push({ art, clan: "raben", gid, name: g.name });
}

// ---------- Übernahmen nach gewonnener Eroberung ----------
// Den 30-s-Zähler (beide Seiten) führt armee.js (z.eroberung). Hat der Rabenclan ihn voll, steht das Gebiet in
// z.ki.uebernahmen: hier wird es übernommen – war es deins, sind deine Gebäude dort zerstört.
function uebernahmen(karte, z, D, E, themen, ev) {
  const ki = z.ki, liste = ki.uebernahmen || [];
  ki.uebernahmen = [];
  if (z.gegner && ki.raben.besiegt) return;   // Freies Spiel: besiegt ist besiegt
  for (const gid of liste) {
    const g = gebietNachId(karte, gid);
    if (!g || z.besitz[gid] === "gegner") continue;
    if (z.besitz[gid] === "spieler") {
      // Beute: ein Teil der Baukosten deiner Gebäude dort geht an den Rabenclan – damit baut er das Gebiet neu auf
      const r = ki.raben, anteil = r.cfg.beute_anteil ?? 0.5;
      for (const b of z.bebaut[gid]) if (b) {
        const d = D.gebaeude[b.typ];
        for (let st = 0; st < Math.max(1, b.stufe); st++) for (const [id, n] of Object.entries(d?.stufen[st]?.kosten || {})) r.lager[id] = Math.min(LAGER_MAX, (r.lager[id] || 0) + n * anteil);
      }
      z.bebaut[gid] = z.bebaut[gid].map(() => null);   // deine Gebäude dort sind zerstört
      uebernehmen(karte, z, E, themen, gid, [], "kiErobert");
      ev.push({ art: "verloren", gid, name: g.name });
    } else uebernehmen(karte, z, E, themen, gid, ev, "kiErobert");
  }
}

// ---------- Frost-Überfälle ----------
// Opfer eines Überfalls: "spieler" (du) oder "raben" (Rabenclan) → Besitz-Kennung seines Landes
const opferBesitz = (opfer) => (opfer === "raben" ? "gegner" : "spieler");
// Gilt ein geplanter Überfall noch? Seine Eishöhle steht noch und das Ziel gehört noch dem Opfer.
// im Pakt gilt ein (vorher gespeicherter) Plan gegen den Rabenclan nicht mehr – dann wird neu geplant
const planGilt = (karte, z, plan) => eishoehlen(karte, z).some((h) => h.gid === plan.quelle) && z.besitz[plan.ziel] === opferBesitz(plan.opfer)
  && !(plan.opfer === "raben" && z.ki.frost.cfg?.pakt_raben);
function frost(karte, z, D, E, themen, s, ev) {
  const f = z.ki.frost, cfg = f.cfg;
  const lh = langhausGebiet(karte, z);
  if (!lh && !f.zug) return;   // ohne Langhaus keine neuen Überfälle – ein laufender zieht aber noch ab
  if (!f.zug) {
    f.naechste -= s;
    if (!f.gewarnt && f.naechste <= cfg.warnung_s) {
      f.plan = frostPlan(karte, z, themen);
      f.gewarnt = true;
      if (f.plan) ev.push({ art: "frostWarnung", sekunden: Math.round(f.naechste), von: f.plan.spawn, ziel: f.plan.ziel, zielName: gebietNachId(karte, f.plan.ziel).name, anzahl: cfg.basis + f.welle * cfg.zuwachs, opfer: f.plan.opfer || "spieler" });
    } else if (f.gewarnt && f.plan && !planGilt(karte, z, f.plan)) {
      // Lage hat sich während der Warnung geändert (Höhle erobert, Ziel nicht mehr Land des Opfers):
      // neu planen – geht nichts mehr, wird die Warnung zurückgenommen (sonst zeigte sie einen Überfall, der nie kommt)
      f.plan = frostPlan(karte, z, themen);
      if (f.plan) ev.push({ art: "frostWarnung", sekunden: Math.round(f.naechste), von: f.plan.spawn, ziel: f.plan.ziel, zielName: gebietNachId(karte, f.plan.ziel).name, anzahl: cfg.basis + f.welle * cfg.zuwachs, opfer: f.plan.opfer || "spieler" });
    }
    if (f.naechste <= 0) {
      const plan = f.plan && planGilt(karte, z, f.plan) ? f.plan : frostPlan(karte, z, themen);
      f.gewarnt = false; f.plan = null; f.naechste = cfg.abstand_s;
      if (!plan) {
        if (!eishoehlen(karte, z).length && !f.ohneHoehle) { f.ohneHoehle = true; ev.push({ art: "frostOhneHoehle" }); }
        return;
      }
      const n = cfg.basis + f.welle * cfg.zuwachs;
      f.welle++;
      const ids = [];
      for (let i = 0; i < n; i++) {
        const w = (i / n) * Math.PI * 2;
        const p = naechsteBegehbare(karte.breite, karte.hoehe, begehbarFn(karte, themen), plan.spawn.x + Math.cos(w) * 0.8, plan.spawn.y + Math.sin(w) * 0.8, 4) || plan.spawn;
        // Überfall-Trupps gehören zur Fraktion der wilden Monster: sie ziehen friedlich durch deren Lager
        ids.push(einheitErzeugen(z, E, "frostkriecher", p, { clan: "wild", rolle: "ueberfall" }).id);
      }
      const trupp = lebend(z).filter((u) => ids.includes(u.id));
      befehlFuer(karte, z, E, themen, trupp, { art: "gebiet", gid: plan.ziel });
      const opfer = plan.opfer || "spieler";
      f.letztesOpfer = opfer;
      f.zug = { ids, ziel: plan.ziel, spawn: plan.spawn, pluendern: 0, takt: 0, beute: 0, abzug: false, alter: 0, abzugAlter: 0, opfer };
      ev.push({ art: "frostAngriff", ziel: plan.ziel, zielName: gebietNachId(karte, plan.ziel).name, anzahl: n, opfer });
    }
    return;
  }
  // laufender Überfall
  const zug = f.zug;
  zug.alter = (zug.alter || 0) + s;
  const trupp = lebend(z).filter((u) => zug.ids.includes(u.id) && u.lp > 0);
  const opfer = zug.opfer || "spieler", besitzOpfer = opferBesitz(opfer);
  if (!trupp.length) { f.zug = null; ev.push({ art: zug.abzug ? "frostAbzug" : "ueberfallAbgewehrt", beute: Math.round(zug.beute), opfer, gid: zug.ziel }); return; }
  if (zug.abzug) {
    // abgezogene Frostkriecher verschwinden am Sammelpunkt (spätestens nach 60 s Abzug)
    zug.abzugAlter = (zug.abzugAlter || 0) + s;
    for (const u of trupp) if (dist(u, zug.spawn) < 1.2 || zug.abzugAlter > 60) u.lp = 0, u.verschwunden = true;
    z.armee.einheiten = z.armee.einheiten.filter((u) => !u.verschwunden);
    return;
  }
  const imZiel = trupp.filter((u) => einheitenIm(karte, z, zug.ziel, (v) => v.id === u.id).length);
  // Verteidiger: deine Leute – oder beim Überfall auf den Rabenclan dessen Krieger
  const abwehr = lebend(z).some((v) => (opfer === "raben" ? fraktion(v) === "raben" : v.seite === "spieler") && trupp.some((u) => dist(u, v) < 4));
  if (imZiel.length && !abwehr && z.besitz[zug.ziel] === besitzOpfer) {
    const lager = opfer === "raben" ? z.ki.raben.lager : z.lager;
    zug.pluendern += s; zug.takt += s;
    if (zug.takt >= cfg.pluendern_s) {
      zug.takt = 0;
      let menge = 0;
      for (const id of ["holz", "nahrung"]) { const m = Math.min(lager[id] || 0, cfg.pluendern_menge * imZiel.length / 2); lager[id] = (lager[id] || 0) - m; menge += m; }
      zug.beute += menge;
      const p = gebietMitte(karte, zug.ziel);
      ev.push({ art: "gepluendert", gid: zug.ziel, menge: Math.round(menge), x: p.x, y: p.y, opfer });
    }
  }
  // Ende: genug geplündert, Ziel nicht mehr deins, oder nach 150 s ohne Erfolg (z. B. unterwegs aufgehalten)
  if (zug.pluendern >= cfg.max_pluendern_s || z.besitz[zug.ziel] !== besitzOpfer || zug.alter > 150) {
    zug.abzug = true;
    befehlFuer(karte, z, E, themen, trupp, { art: "gehen", x: zug.spawn.x, y: zug.spawn.y });
  }
}

// ---------- Frost-Vormarsch (Heerfahrt 2: der Frost erobert) ----------
// Nur wenn die Mission es einschaltet (karte.ki.frost.besetzen). In Abständen zieht ein Eroberungszug (Rolle „eroberer“)
// aus dem Frostland in ein angrenzendes Gebiet – neutral und leer oder deins, nie das Langhaus-Gebiet. Bleibt er dort
// ungestört stehen, wird das Gebiet Frostland (armee.js frostBesetzt: deine Gebäude frieren ein). Wehrst du ihn in deinem
// Land ab, gibt es Ruhm wie bei einem abgewehrten Überfall.
function frostVormarsch(karte, z, E, themen, s, ev) {
  const f = z.ki.frost, cfg = f.cfg;
  if (!cfg.besetzen || !langhausGebiet(karte, z)) return;
  if (f.ezug) {
    const zug = f.ezug, trupp = lebend(z).filter((u) => zug.ids.includes(u.id) && u.lp > 0 && u.rolle === "eroberer");
    zug.alter = (zug.alter || 0) + s;
    if (!trupp.length) {   // alle gefallen (sonst hätte frostBesetzt den Zug beendet)
      f.ezug = null;
      ev.push(zug.deins ? { art: "ueberfallAbgewehrt", beute: 0, opfer: "spieler", gid: zug.ziel, vormarsch: true } : { art: "frostVormarschGescheitert", gid: zug.ziel });
      return;
    }
    if (zug.alter > 300) { for (const u of trupp) u.lp = 0, u.verschwunden = true; z.armee.einheiten = z.armee.einheiten.filter((u) => !u.verschwunden); f.ezug = null; }
    return;
  }
  f.eNaechste = (f.eNaechste ?? cfg.besetzen_erste_s) - s;
  const gilt = (p) => p && frostKannBesetzen(karte, z, p.ziel);
  if (!f.eGewarnt && f.eNaechste <= cfg.warnung_s) {
    f.ePlan = frostVormarschPlan(karte, z, themen); f.eGewarnt = true;
    if (f.ePlan) ev.push({ art: "frostVormarschWarnung", sekunden: Math.round(f.eNaechste), ziel: f.ePlan.ziel, zielName: gebietNachId(karte, f.ePlan.ziel).name, deins: z.besitz[f.ePlan.ziel] === "spieler" });
  }
  if (f.eNaechste > 0) return;
  const plan = gilt(f.ePlan) ? f.ePlan : frostVormarschPlan(karte, z, themen);
  f.eNaechste = cfg.besetzen_abstand_s; f.eGewarnt = false; f.ePlan = null;
  if (!plan) return;
  const ids = [], n = cfg.besetzen_trupp;
  for (let i = 0; i < n; i++) {
    const w = (i / n) * Math.PI * 2, p = { x: plan.spawn.x + Math.cos(w) * 0.3, y: plan.spawn.y + Math.sin(w) * 0.3 };   // im selben (erreichbaren) Feld
    ids.push(einheitErzeugen(z, E, "frostkriecher", p, { clan: "wild", rolle: "eroberer" }).id);
  }
  befehlFuer(karte, z, E, themen, lebend(z).filter((u) => ids.includes(u.id)), { art: "gebiet", gid: plan.ziel });
  const deins = z.besitz[plan.ziel] === "spieler";
  f.ezug = { ids, ziel: plan.ziel, deins, alter: 0 };
  ev.push({ art: "frostVormarsch", ziel: plan.ziel, zielName: gebietNachId(karte, plan.ziel).name, anzahl: n, deins });
}
// Ziel des Vormarschs: das nächste besetzbare Gebiet an der Frostgrenze, das ein Trupp aus dem Frostland nach der
// Grenz-Regel erreicht. Vom Ziel aus wird rückwärts geflutet (nur Frostland + Ziel, begehbar): Aufbruch ist das erreichbare
// Feld im angrenzenden Frostland, das der Eishöhle (sonst der Gebietsmitte) am nächsten liegt – so trennen Felsen oder
// Schluchten im Frostland den Trupp nie vom Ziel.
function frostVormarschPlan(karte, z, themen) {
  const ok = begehbar(karte, themen, z), land = fraktionsLand(karte, z, true), B = karte.breite, H = karte.hoehe, hoehlen = eishoehlen(karte, z);
  let best = null;
  for (const g of karte.gebiete) {
    if (!frostKannBesetzen(karte, z, g.id)) continue;
    const m = gebietMitte(karte, g.id);
    const start = naechsteBegehbare(B, H, (x, y) => ok(x, y) && karte.gebietVon[y * B + x] === g.index, m.x, m.y, 8);
    if (!start) continue;
    const s0 = Math.floor(start.y) * B + Math.floor(start.x), gesehen = new Uint8Array(B * H), q = [s0];
    gesehen[s0] = 1;
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % B, y = (i - x) / B;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * B + nx;
        if (nx < 0 || ny < 0 || nx >= B || ny >= H || gesehen[j]) continue;
        const gi = karte.gebietVon[j];
        if ((gi !== g.index && !land.has(gi)) || !ok(nx, ny)) continue;
        gesehen[j] = 1; q.push(j);
      }
    }
    for (const gi of land) {
      const qg = karte.gebiete[gi];
      if (!(g.nachbarn || []).includes(qg.id)) continue;
      const h = hoehlen.find((e) => e.gid === qg.id), a = h ? { x: h.p.x + 0.5, y: h.p.y + 1.6 } : { x: qg.mitte.x + 0.5, y: qg.mitte.y + 0.5 };
      let bi = -1, bd = Infinity;
      for (const i of q) if (karte.gebietVon[i] === gi) { const x = i % B, y = (i - x) / B, d = (x + 0.5 - a.x) ** 2 + (y + 0.5 - a.y) ** 2; if (d < bd) { bd = d; bi = i; } }
      if (bi < 0) continue;
      const spawn = { x: (bi % B) + 0.5, y: Math.floor(bi / B) + 0.5 }, d = dist(m, spawn);
      if (!best || d < best.d - 1e-9 || (Math.abs(d - best.d) < 1e-9 && g.id < best.ziel)) best = { ziel: g.id, spawn, d };
    }
  }
  return best ? { ziel: best.ziel, spawn: best.spawn } : null;
}

// Woher kommt der Frost? Aus einer Eishöhle in einem Gebiet, das nicht dir gehört (die erste in Kartenreihenfolge;
// ohne Eishöhle kein Überfall). Sammelpunkt = vor dem Höhleneingang; Ziel = dein Gebiet, das ihm am nächsten ist.
function frostPlan(karte, z, themen) {
  const hoehlen = eishoehlen(karte, z);
  if (!hoehlen.length || !langhausGebiet(karte, z)) return null;
  // Grenz-Regel: nur ein Gebiet, das direkt an das Land der Frostwesen grenzt, und nur, wenn der Trupp über
  // Frostland dorthin kommt (nie quer durch dritte Gebiete). Jede Eishöhle kann schicken – die nächste zum Ziel.
  const frostLand = fraktionsLand(karte, z, true), ok = begehbarFn(karte, themen);
  const quellen = hoehlen.map((h) => {
    const q = gebietNachId(karte, h.gid);
    const spawn = naechsteBegehbare(karte.breite, karte.hoehe, ok, h.p.x + 0.5, h.p.y + 1.6, 4) || gebietMitte(karte, q.id);
    return { quelle: q.id, spawn, trupp: { x: spawn.x, y: spawn.y, seite: "gegner", clan: "wild", rolle: "ueberfall" } };
  });
  // nächstes erreichbares Gebiet eines Besitzers (über alle Höhlen) → { g, q } oder null
  const naechstes = (besitz) => {
    const paare = [];
    for (const g of karte.gebiete) {
      if (z.besitz[g.id] !== besitz || !(g.nachbarn || []).some((nb) => frostLand.has(gebietNachId(karte, nb)?.index))) continue;
      for (const q of quellen) paare.push({ g, q, d: dist(gebietMitte(karte, g.id), q.spawn) });
    }
    paare.sort((a, b) => a.d - b.d);
    return paare.find((p) => grenzErreichbar(karte, z, themen, p.q.trupp, p.g.id)) || null;
  };
  // Frostwesen greifen auch den Rabenclan an: abwechselnd dich und ihn (wenn beide erreichbar sind) –
  // außer im Pakt (Heerfahrt 2: Hrafnkel ist mit dem Frost verbündet), dann nur dich
  const r = z.ki.raben, fuerDich = naechstes("spieler"), fuerRaben = r?.aktiv && !r.besiegt && !z.ki.frost.cfg?.pakt_raben ? naechstes("gegner") : null;
  const opfer = fuerDich && fuerRaben ? (z.ki.frost.letztesOpfer === "spieler" ? "raben" : "spieler") : fuerDich ? "spieler" : fuerRaben ? "raben" : null;
  if (!opfer) return null;
  const w = opfer === "raben" ? fuerRaben : fuerDich;
  return { spawn: w.q.spawn, ziel: w.g.id, quelle: w.q.quelle, opfer };
}

// ---------- Infos für die Anzeige ----------
export function kiInfo(karte, z, E) {
  if (!z.ki) return null;
  const r = z.ki.raben, f = z.ki.frost;
  return {
    raben: { aktiv: r.aktiv, besiegt: r.besiegt, gebiete: kiGebiete(karte, z).map((g) => g.id), krieger: rabenEinheiten(z).length, heer: heer(z).length,
      lager: { ...r.lager }, bevoelkerung: r.bev, feldzug: r.feldzug, naechsterAngriffIn: Math.max(0, Math.round(r.naechsterAngriff - z.ki.zeit)) },
    frost: { naechsteIn: Math.max(0, Math.round(f.naechste)), welle: f.welle, laeuft: !!f.zug, plan: f.plan || null, ziel: f.zug?.ziel || f.plan?.ziel || null, opfer: f.zug?.opfer || f.plan?.opfer || "spieler", hoehlen: eishoehlen(karte, z).length },
    eroberung: { ...(z.eroberung || {}) },
    vormarsch: f.cfg?.besetzen ? { naechsteIn: Math.max(0, Math.round(f.eNaechste ?? f.cfg.besetzen_erste_s)), plan: f.eGewarnt ? f.ePlan || null : null, ziel: f.ezug?.ziel || null, land: [...(f.land || [])] } : null,
  };
}
