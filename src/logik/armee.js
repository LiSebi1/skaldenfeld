// Armee & Echtzeitkampf (Etappe 3) – reine Logik, deterministisch, kennt keine Darstellung.
//
// Zustand (serialisierbar, in z.armee):
//   einheiten [{ id, typ, seite, x, y, lp, ziel, pfad, cd, heim?, wache?, ... }], id, zeit,
//   jarlRueckkehr (Sekunden bis der gefallene Jarl am Langhaus zurückkehrt), befreit {gebietId: true}
// Einheiten-Werte aus src/daten/einheiten.json (= E).
//
// Ablauf:
//   - Der Jarl steht am Langhaus. Krieger/Bogenschützen bildet die Kriegerhalle aus EINEM freien Siedler aus.
//   - Gebiete mit Eroberung „waechter"/„angriff" haben Verteidiger, die ihr Lager bewachen.
//   - Befehle: gehen (nur laufen), gebiet (hinlaufen und alles bekämpfen), angriff (bestimmter Gegner).
//   - Ohne Befehl greift jede Einheit Gegner in Sichtweite an; Wächter jagen nur bis zur „Leine".
//   - Sind alle Verteidiger eines Gebiets besiegt, ist es befreit – grenzt es an dein Land, gehört es dir.
// armeeTakt liefert Ereignisse (Treffer, Tod, Pfeil, ausgebildet, erobert …) für Anzeige und Meldungen.

import { BODEN, gebietNachId, grenztAnEigenes, hash2 } from "./gebietskarte.js";
import { findePfadGitter, naechsteBegehbare } from "./wege.js";
import { stufeDef, freieSiedler, fehlendeKosten, ausruestungsStufe, kannAnheuernWirtschaft, soeldnerBezahlen } from "./wirtschaft.js";
import { t as tt, tx as txx, istEnglisch } from "../sprache.js";

const SCHRITT = 0.1;
const NEU_PFAD_S = 0.6;
// Umherstreifen: Gegner ohne Auftrag laufen gemächlich in ihrem eigenen Gebiet umher (Lager, Rabenfels)
const STREIF_TEMPO = 0.45;          // Anteil der normalen Laufgeschwindigkeit
const STREIF_RADIUS = 3.5;          // Felder um die Lagermitte (Wächter bleiben so innerhalb ihrer Leine)

// ---------- Gitter (Land begehbar, unabhängig vom Besitz) ----------
const gitterCache = new WeakMap();
function gitter(karte, themen) {
  let g = gitterCache.get(karte);
  if (!g) {
    g = new Uint8Array(karte.breite * karte.hoehe);
    for (let i = 0; i < g.length; i++) g[i] = karte.gebietVon[i] >= 0 && themen.boeden[BODEN[karte.boden[i]]]?.begehbar ? 1 : 0;
    gitterCache.set(karte, g);
  }
  return g;
}
// Land begehbar; Kacheln mit Gebäuden (z.bebaut) sind gesperrt – Einheiten laufen um Häuser herum
function gebaeudeKacheln(karte, z) {
  const s = new Set();
  if (z) for (const g of karte.gebiete) for (const liste of [z.bebaut[g.id], z.ki?.bebaut?.[g.id]]) (liste || []).forEach((b, nr) => { if (b) { const p = g.bauplaetze[nr]; s.add(p.y * karte.breite + p.x); } });
  return s;
}
const begehbarFn = (karte, themen, z) => {
  const g = gitter(karte, themen), haus = gebaeudeKacheln(karte, z);
  return (x, y) => x >= 0 && y >= 0 && x < karte.breite && y < karte.hoehe && g[y * karte.breite + x] === 1 && !haus.has(y * karte.breite + x);
};

// ---------- Hilfen ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function einheitDef(E, typ) { return E.einheiten[typ] || null; }
// Nahkampf einer Fernkampf-Einheit (einheiten.json „nah“): Steht der Gegner direkt davor, zieht der Bogenschütze ein Kurzschwert
export function nahkampf(d, abstand) {
  return !!(d && d.nah && abstand <= d.nah.ab);
}
// WIRKSAME Kampfwerte einer Einheit: Grundwerte aus einheiten.json + Ausrüstung aus der Schmiede (z.armee.ausruestung)
// für deine Krieger, Bogenschützen und den Jarl (E.ausruestung.fuer). Gegner, Türme und Aufgebot: nur Grundwerte.
export function wirksameWerte(z, E, u) {
  const d = einheitDef(E, u.typ);
  const st = d && u.seite === "spieler" && (E.ausruestung?.fuer || []).includes(u.typ) ? ausruestungsStufe(z, u.typ) : 0;   // je Truppenart
  const b = st ? E.ausruestung?.stufen?.[st] : null;
  let w = b ? { ...d, angriff: d.angriff + (b.angriff || 0), ruestung: (d.ruestung || 0) + (b.ruestung || 0), ausruestung: st } : d;
  // Gegner im Freien Spiel: kleiner Zuschlag je Rang (gegner.js)
  const gk = z.gegner?.kampf; if (gk && u.clan === "raben") w = { ...w, angriff: w.angriff + gk.angriff, ruestung: (w.ruestung || 0) + gk.ruestung };
  // Wut (einheiten.json „wut“, z. B. Eisriese unter einem Drittel): mehr Angriff, solange u.wut gesetzt ist
  const wb = u.wut && d?.wut ? { ...w, angriff: w.angriff * (1 + (d.wut.angriff || 0)) } : w;
  // Boss-Eispanzer (Hrafnkel, Finale Akt 2): solange er hält, deutlich mehr Rüstung
  return u.eispanzer && z?.armee && u.eispanzer.bis > z.armee.zeit ? { ...wb, ruestung: (wb.ruestung || 0) + u.eispanzer.ruestung } : wb;
}
// Wut an-/ausschalten (nur Einheiten mit „wut“ in einheiten.json): an unter „ab“ × Lebenspunkte, aus erst über „ende_ueber“
// (Abstand gegen Flackern). Rein nach Lebenspunkten, deterministisch; das Merkmal u.wut steht im Spielstand, fehlt es (alter Stand), gilt „keine Wut“.
function wutPruefen(u, d, ev) {
  const W = d.wut, anteil = u.lp / d.lp;
  if (!u.wut && anteil < W.ab) { u.wut = true; ev.push({ art: "wut", id: u.id, typ: u.typ, x: u.x, y: u.y }); }
  else if (u.wut && anteil >= (W.ende_ueber ?? W.ab)) u.wut = false;
}
export function lebend(z) { return z.armee?.einheiten || []; }
// Fraktion: "spieler", "raben" (Rabenclan), "wild" (Wächter-Monster und Frost-Überfälle).
// Verschiedene Fraktionen bekämpfen sich – so kann auch der Rabenclan Wächter-Gebiete erobern.
export function fraktion(u) { return u.clan || (u.seite === "spieler" ? "spieler" : "gegner"); }
export const istTurm = (u) => u.typ === "turm" || u.typ === "turm2";
// Bewegliche eigene Einheiten (ohne Wachtürme)
// Siedler im Aufgebot (Frost-Abwehr mit Werkzeug) – keine Armee: nicht befehligbar, zählen als Siedler
export const istLandwehr = (u) => u.rolle === "landwehr";
export function aufgebot(z) { return lebend(z).filter(istLandwehr); }
// Truppenleiste unten (Wunsch 14.12.2026): deine Einheiten in fester Reihenfolge – Jarl zuerst, dann je Truppenart
// (Reihenfolge wie in einheiten.json), dann nach Nummer (nichts springt). Je Einheit Lebensanteil, ob sie gerade
// getroffen wird (letzte 1 s) und ob sie kämpft (letzte 3 s). Ist der Jarl gefallen und kehrt zurück, steht er
// grau mit Rückkehr-Zeit vorne (tot: true, rueckkehr: Sekunden).
export function truppenUebersicht(z, E) {
  const a = z.armee; if (!a) return [];
  const reihe = Object.keys(E.einheiten), rang = (t) => (t === "jarl" ? -1 : reihe.indexOf(t));
  const liste = spielerEinheiten(z).map((u) => {
    const max = E.einheiten[u.typ]?.lp || u.lp || 1;
    return { id: u.id, typ: u.typ, lp: u.lp, max, anteil: Math.max(0, Math.min(1, u.lp / max)), ausruestung: wirksameWerte(z, E, u).ausruestung || 0,
      getroffen: a.zeit - (u.getroffen ?? -99) < 1, kampf: a.zeit - (u.imKampf ?? -99) < 3, zurueck: !!u.zurueck };
  }).sort((p, q) => rang(p.typ) - rang(q.typ) || p.id - q.id);
  if (!liste.some((e) => e.typ === "jarl") && (a.jarlRueckkehr || 0) > 0)
    liste.unshift({ id: "jarl-zurueck", typ: "jarl", tot: true, ausruestung: ausruestungsStufe(z, "jarl"), rueckkehr: Math.ceil(a.jarlRueckkehr), anteil: 0, lp: 0, max: E.einheiten.jarl?.lp || 1, getroffen: false, kampf: false });
  return liste;
}
export function spielerEinheiten(z) { return lebend(z).filter((u) => u.seite === "spieler" && !istTurm(u) && !istLandwehr(u)); }
export function tuerme(z) { return lebend(z).filter(istTurm); }
// Kämpfer (ohne Jarl und Türme) – zählen zur Bevölkerung und essen mit
export function armeeKoepfe(z) { return lebend(z).filter((u) => u.seite === "spieler" && u.typ !== "jarl" && !istTurm(u) && !istLandwehr(u)).length; }
export function verteidiger(z, gid) { return lebend(z).filter((u) => u.seite === "gegner" && u.heim === gid); }
export function einheitenIm(karte, z, gid, pruef = () => true) {
  const k = karte.index.get(gid);
  return lebend(z).filter((u) => u.lp > 0 && !u.flucht && karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)] === k && pruef(u));
}

function langhausPlatz(karte, z) {
  for (const g of karte.gebiete) {
    const l = z.bebaut[g.id] || [];
    for (let nr = 0; nr < l.length; nr++) if (l[nr]?.typ === "langhaus") return g.bauplaetze[nr];
  }
  return karte.gebiete.find((g) => z.besitz[g.id] === "spieler")?.mitte || karte.gebiete[0].mitte;
}
// Sammelplatz neben einem Gebäude für neue/zurückkehrende Einheiten. NICHT die Kachel direkt davor
// (x+1,y+1 = Lagerfeuer der Siedler) und nicht die Türen (x+1,y / x,y+1) – sonst verdeckt der Jarl
// das Feuer und die Siedler, die dort sitzen.
function vorDemHaus(karte, themen, p, z) {
  const ok = begehbarFn(karte, themen, z), B = karte.breite;
  // Fix 21.12.2026: Der Sammelplatz liegt IM Gebiet des Hauses (nicht im Nachbarland, z. B. Rabenfels neben der Halle in
  // Weidegrund) und jede neue Einheit bekommt einen eigenen Platz mit Mindestabstand (vorher standen alle Rekruten aufeinander).
  const gi = karte.gebietVon[Math.floor(p.y) * B + Math.floor(p.x)];
  const eigene = (z?.armee?.einheiten || []).filter((u) => u.seite === "spieler" && u.lp > 0);
  const frei = (x, y) => ok(x, y) && !((x === p.x + 1 && y === p.y + 1) || (x === p.x + 1 && y === p.y) || (x === p.x && y === p.y + 1));
  const imGebiet = (x, y) => frei(x, y) && karte.gebietVon[y * B + x] === gi;
  const luft = (x, y) => eigene.every((u) => Math.hypot(u.x - (x + 0.5), u.y - (y + 0.5)) >= SAMMEL_ABSTAND);
  const kand = [[2, 1], [1, 2], [2, 0], [0, 2], [2, 2], [2, -1], [-1, 2], [3, 1], [1, 3], [3, 2], [2, 3], [3, 0], [0, 3], [3, 3], [-1, 3], [3, -1]];
  for (const pruef of [(x, y) => imGebiet(x, y) && luft(x, y), (x, y) => frei(x, y) && luft(x, y), imGebiet, frei])
    for (const [dx, dy] of kand) if (pruef(p.x + dx, p.y + dy)) return { x: p.x + dx + 0.5, y: p.y + dy + 0.5 };
  // Ringsuche um das Haus: im Gebiet, mit Abstand
  for (const pruef of [(x, y) => imGebiet(x, y) && luft(x, y), (x, y) => frei(x, y) && luft(x, y)]) {
    const t = naechsteBegehbare(karte.breite, karte.hoehe, pruef, p.x + 2.5, p.y + 1.5, 8);
    if (t) return t;
  }
  return naechsteBegehbare(karte.breite, karte.hoehe, frei, p.x + 2.5, p.y + 1.5, 4) || { x: p.x + 0.5, y: p.y + 1.5 };
}
const SAMMEL_ABSTAND = 0.8;   // Mindestabstand neuer Einheiten am Sammelplatz (Kachel)

function neueEinheit(a, E, typ, pos, extra = {}) {
  const d = einheitDef(E, typ);
  const u = { id: a.id++, typ, seite: d.seite, x: pos.x, y: pos.y, lp: d.lp, ziel: null, pfad: [], cd: 0, pfadAlter: 0,
    pose: "stehen", blick: "rechts", getroffen: -99, imKampf: -99, ...extra };
  a.einheiten.push(u);
  return u;
}

// Einheit direkt erzeugen (für Missionen/Tests); pos in Kachelkoordinaten
export function einheitErzeugen(z, E, typ, pos, extra) { return neueEinheit(z.armee, E, typ, pos, extra); }

// ---------- Anlegen ----------
// Clan der Start-Verteidiger: Rabenkrieger/-jarl gehören zum Rabenclan, Monster sind „wild"
const clanVonTyp = (typ) => (typ.startsWith("gegner_") ? "raben" : "wild");
// Freies Feld für einen Wachposten – im eigenen Gebiet (liegt die Mitte an Fels, griff die Suche sonst ins Nachbargebiet)
function wachPlatz(karte, ok, g, x, y) {
  const drin = (tx, ty) => ok(tx, ty) && karte.gebietVon[ty * karte.breite + tx] === g.index;
  return naechsteBegehbare(karte.breite, karte.hoehe, drin, x, y, 4) || naechsteBegehbare(karte.breite, karte.hoehe, drin, x, y, 8)
    || naechsteBegehbare(karte.breite, karte.hoehe, ok, x, y, 4);
}
export function armeeAnlegen(karte, z, E, themen) {
  if (z.armee) {
    for (const u of z.armee.einheiten) {
      if (u.seite === "gegner" && !u.clan) u.clan = clanVonTyp(u.typ);
      const d = einheitDef(E, u.typ); if (d && u.lp > d.lp) u.lp = d.lp;   // geänderte Werte (z. B. Rabenkrieger 95 → 75 LP) gelten auch für gespeicherte Einheiten
      // alte Spielstände: Wachposten außerhalb des eigenen Gebiets (M6 Kupferkuppe → Nebelsenke) ins Gebiet verlegen
      const g = u.seite === "gegner" && u.wache && u.heim ? karte.gebiete[karte.index.get(u.heim)] : null;
      if (g && karte.gebietVon[Math.floor(u.wache.y) * karte.breite + Math.floor(u.wache.x)] !== g.index) {
        const p = wachPlatz(karte, begehbarFn(karte, themen, z), g, u.wache.x, u.wache.y);
        if (p) u.wache = { x: p.x, y: p.y };
      }
    }
    return z.armee;
  }
  const a = (z.armee = { einheiten: [], id: 1, zeit: 0, jarlRueckkehr: 0, befreit: {} });
  neueEinheit(a, E, "jarl", vorDemHaus(karte, themen, langhausPlatz(karte, z), z));
  const ok = begehbarFn(karte, themen, z);
  for (const g of karte.gebiete) {
    const e = g.eroberung;
    if (!e || !(e.art === "waechter" || e.art === "angriff") || z.besitz[g.id] === "spieler") continue;
    (e.gegner || []).forEach((typ, i, alle) => {
      if (!einheitDef(E, typ)) return;
      const w = (i / Math.max(1, alle.length)) * Math.PI * 2 + 0.5, r = alle.length > 1 ? 1.1 : 0;
      const p = wachPlatz(karte, ok, g, g.mitte.x + 0.5 + Math.cos(w) * r, g.mitte.y + 0.5 + Math.sin(w) * r)
        || { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 };
      neueEinheit(a, E, typ, p, { heim: g.id, wache: { x: p.x, y: p.y }, clan: clanVonTyp(typ), rolle: "garnison" });
    });
  }
  return a;
}

// ---------- Ausbilden (Kriegerhalle) ----------
function bezahle(z, kosten) { for (const [id, n] of Object.entries(kosten || {})) z.lager[id] = Math.round(((z.lager[id] || 0) - n) * 100) / 100; }

export function kannAusbilden(z, D, E, gid, nr, typ, namen) {
  const g = z.bebaut[gid]?.[nr], d = einheitDef(E, typ);
  if (!g || g.typ !== "kriegerhalle") return { ok: false, grund: tt("Keine Kriegerhalle", "No Warrior Hall") };
  if (!d || !d.kosten) return { ok: false, grund: tt("Kann hier nicht ausgebildet werden", "Cannot be trained here") };
  if (g.stufe < 1 || g.bau || g.abriss) return { ok: false, grund: tt("Die Halle ist nicht bereit", "The Hall is not ready") };
  if (d.freischaltung && !((z.freigeschaltet?.[typ] || 0) >= 1)) return { ok: false, grund: tt("Noch nicht freigeschaltet", "Not unlocked yet"), gesperrt: true, versteckt: true };   // Speerträger/Berserker: eigene Freischaltung (Heerfahrt 2)
  if (!(stufeDef(D, g.typ, g.stufe)?.ausbildet || []).includes(typ)) return { ok: false, grund: tt("Braucht Kriegerhalle Stufe ", "Needs Warrior Hall level ") + (d.halleStufe || 2), gesperrt: true };
  if (freieSiedler(z) < 1) return { ok: false, grund: tt("Kein freier Siedler", "No free settler") };
  const fehlt = fehlendeKosten(z, d.kosten);
  if (Object.keys(fehlt).length) return { ok: false, grund: tt("Zu wenig ", "Not enough ") + Object.entries(fehlt).map(([id, n]) => (txx(namen?.ressourcen?.[id], "name") || id) + tt(" (es fehlen " + Math.ceil(n) + ")", " (" + Math.ceil(n) + " missing)")).join(", "), fehlt };
  return { ok: true, kosten: d.kosten };
}
export function ausbilden(z, D, E, gid, nr, typ, namen) {
  const p = kannAusbilden(z, D, E, gid, nr, typ, namen);
  if (!p.ok) return p;
  bezahle(z, p.kosten);
  // Keine Warteschlange: ein freier Siedler wird für die Halle reserviert (rekrut) und läuft sofort los
  // (bewohner.js); sobald er an der Halle ist, wird aus ihm der Krieger (schritt). Mehrere laufen gleichzeitig.
  const g = z.bebaut[gid][nr];
  (g.ausbildung ||= []).push({ typ, rekrut: true, t: 0 });
  return { ok: true };
}
// ---------- Söldner (Handelsposten, Heerfahrt 2) ----------
// Sofort ein Krieger/Bogenschütze vor dem Handelsposten – für Silber, ohne Siedler, begrenzt je Mission.
export function kannAnheuern(z, D, E, gid, nr, typ, namen) {
  if (!einheitDef(E, typ)) return { ok: false, grund: tt("Unbekannte Truppe", "Unknown troop") };
  return kannAnheuernWirtschaft(z, D, gid, nr, typ, namen);
}
export function anheuern(karte, z, D, E, themen, gid, nr, typ, namen) {
  const p = kannAnheuern(z, D, E, gid, nr, typ, namen);
  if (!p.ok) return p;
  const platz = gebietNachId(karte, gid)?.bauplaetze[nr];
  if (!platz) return { ok: false, grund: tt("Kein Bauplatz", "No building plot") };
  soeldnerBezahlen(z, p.kosten);
  const u = neueEinheit(z.armee, E, typ, vorDemHaus(karte, themen, platz, z), { soeldner: true });
  return { ok: true, id: u.id, typ };
}
// Zurückbilden (Wunsch 13.12.2026): Ein Krieger/Bogenschütze geht zur Kriegerhalle, legt die Waffen ab und ist
// wieder ein Siedler (arbeitet, zählt weiter zur Bevölkerung). Die Ausbildungskosten gibt es nicht zurück.
// Gewählt wird einer, der gerade nicht kämpft – am liebsten der, der der Halle am nächsten steht.
export function kannZurueckbilden(z, E, typ) {
  if (!(E.einheiten[typ]?.kosten) || typ === "jarl") return { ok: false, grund: tt("Nicht möglich", "Not possible") };
  const alle = spielerEinheiten(z).filter((u) => u.typ === typ && !u.soeldner);   // Söldner waren nie Siedler
  if (!alle.length) return { ok: false, grund: istEnglisch() ? "No " + (txx(E.einheiten[typ], "name") || typ) + " available" + (spielerEinheiten(z).some((u) => u.typ === typ) ? " (mercenaries stay mercenaries)" : "") : "Keine " + (E.einheiten[typ]?.name || typ) + " da" + (spielerEinheiten(z).some((u) => u.typ === typ) ? " (Söldner bleiben Söldner)" : "") };
  const frei = alle.filter((u) => !u.zurueck && !(z.armee.zeit - (u.imKampf ?? -99) < 3) && u.ziel?.art !== "angriff");
  if (!frei.length) return { ok: false, grund: alle.some((u) => !u.zurueck) ? tt("Alle sind gerade im Kampf", "All are in combat right now") : tt("Schon alle auf dem Weg zur Halle", "All already on their way to the Hall") };
  return { ok: true, frei };
}
// anzahl (Wunsch 13.12.2026: im Fenster per −/+ wählbar): so viele, wie gerade frei sind – höchstens anzahl
export function zurueckbilden(karte, z, E, themen, gid, nr, typ, anzahl = 1) {
  const p = kannZurueckbilden(z, E, typ);
  if (!p.ok) return p;
  const g = gebietNachId(karte, gid), platz = g?.bauplaetze[nr];
  if (!platz || z.bebaut[gid]?.[nr]?.typ !== "kriegerhalle") return { ok: false, grund: tt("Keine Kriegerhalle", "No Warrior Hall") };
  const tuer = vorDemHaus(karte, themen, platz, z);
  const wahl = p.frei.sort((a, b) => Math.hypot(a.x - tuer.x, a.y - tuer.y) - Math.hypot(b.x - tuer.x, b.y - tuer.y) || a.id - b.id)
    .slice(0, Math.max(1, Math.floor(anzahl)));
  for (const u of wahl) {
    u.zurueck = { gid, nr, x: tuer.x, y: tuer.y, seit: z.armee.zeit };
    befehlFuer(karte, z, E, themen, [u], { art: "gehen", x: tuer.x, y: tuer.y });
  }
  return { ok: true, id: wahl[0].id, ids: wahl.map((u) => u.id), n: wahl.length };
}

// Wie lange braucht ein Siedler vom Langhaus zur Halle? (ohne sichtbare Figuren, z. B. in Tests/Vorspulen)
const SIEDLER_TEMPO = 1.8, REKRUT_NOTFALL_S = 30;
function rekrutLaufzeit(karte, z, p) {
  const l = langhausPlatz(karte, z);
  return Math.max(2, (Math.hypot(p.x - l.x, p.y - l.y) * 1.3) / SIEDLER_TEMPO + 1);
}

// ---------- Befehle ----------
// ziel: { art: "gehen", x, y } | { art: "gebiet", gid } | { art: "angriff", id }
export function befehl(karte, z, E, themen, ids, ziel) {
  const a = z.armee; if (!a) return 0;
  return befehlFuer(karte, z, E, themen, a.einheiten.filter((u) => u.seite === "spieler" && !istTurm(u) && !istLandwehr(u) && ids.includes(u.id)), ziel);
}
// Befehl für beliebige Einheiten (auch Gegner-KI)
export function befehlFuer(karte, z, E, themen, auswahl, ziel) {
  const a = z.armee; if (!a || !auswahl.length) return 0;
  const ok = begehbarFn(karte, themen, z);
  if (ziel.art === "angriff") {
    const opfer = a.einheiten.find((u) => u.id === ziel.id && fraktion(u) !== fraktion(auswahl[0]));
    if (!opfer) return 0;
    // Wer einen Lager-Verteidiger angreift, greift das Lager an: gid merken → danach die übrigen Verteidiger
    for (const u of auswahl) { u.ziel = { art: "angriff", id: ziel.id, gid: opfer.heim }; u.pfad = []; u.pfadAlter = 99; u.posten = null; u.korridor = ziel.ueber?.length ? [...ziel.ueber] : null; }   // Weg durch fremdes Land (Rückfrage) gilt auch beim Angriff auf einen Gegner
    return auswahl.length;
  }
  let mx = ziel.x, my = ziel.y;
  if (ziel.art === "gebiet") { const g = gebietNachId(karte, ziel.gid); if (!g) return 0; mx = g.mitte.x + 0.5; my = g.mitte.y + 0.5;
    if (ziel.ankunft) { mx = ziel.ankunft.x; my = ziel.ankunft.y; } }   // gewählter Weg: dort ankommen, wo er ins Gebiet führt
  // Formation: Ringe um den Zielpunkt, Jarl in die Mitte
  const sortiert = [...auswahl].sort((p, q) => (p.typ === "jarl" ? -1 : q.typ === "jarl" ? 1 : p.id - q.id));
  const belegt = new Set();   // Fix 21.12.2026: jede Einheit bekommt ein eigenes Feld (die Ringpunkte rasteten vorher oft auf dasselbe Feld ein)
  const frei = (f) => (x, y) => f(x, y) && !belegt.has(y * karte.breite + x);
  sortiert.forEach((u, i) => {
    let px = mx, py = my;
    if (i > 0) { const ring = 1 + Math.floor((i - 1) / 6), k = (i - 1) % 6, w = (k / 6) * Math.PI * 2 + ring * 0.5; px += Math.cos(w) * ring * 0.75; py += Math.sin(w) * ring * 0.75; }
    const zg = ziel.art === "gebiet" ? gebietNachId(karte, ziel.gid) : null;
    const okF = frei(ok);
    const t = (zg ? wachPlatz(karte, okF, zg, px, py) : naechsteBegehbare(karte.breite, karte.hoehe, okF, px, py, 3)) || { x: mx, y: my };   // Gebiet: Feld IM Gebiet
    belegt.add(Math.floor(t.y) * karte.breite + Math.floor(t.x));
    u.ziel = { art: ziel.art, x: t.x, y: t.y, gid: ziel.gid }; u.posten = null;
    u.korridor = ziel.ueber?.length ? [...ziel.ueber] : null;   // gewählter Weg durch fremdes Land
    u.pfad = marschPfad(karte, z, ok, u, t, 3000) || [];
    u.pfadAlter = 0;
  });
  return auswahl.length;
}

// ---------- Ein Zeitschritt ----------
// opts.rekrutDa: Map „gid/nr“ → Anzahl Siedler, die gerade an der Kriegerhalle angekommen sind (aus bewohner.js)
export function armeeTakt(karte, z, D, E, themen, dt, opts = {}) {
  const ereignisse = [];
  if (!z.armee) return ereignisse;
  let rest = Math.max(0, dt);
  while (rest > 1e-9) { const s = Math.min(SCHRITT, rest); schritt(karte, z, D, E, themen, s, ereignisse, opts); rest -= s; }
  return ereignisse;
}

function bewege(u, s, tempo) {
  let weg = tempo * s;
  while (weg > 1e-9) {
    const z = u.pfad.length ? u.pfad[0] : u.endpunkt;
    if (!z) return true;
    const dx = z.x - u.x, dy = z.y - u.y, d = Math.hypot(dx, dy);
    if (d > 1e-6) u.blick = dx - dy >= 0 ? "rechts" : "links";
    if (d <= weg) { u.x = z.x; u.y = z.y; weg -= d; if (u.pfad.length) u.pfad.shift(); else { u.endpunkt = null; return true; } }
    else { u.x += (dx / d) * weg; u.y += (dy / d) * weg; weg = 0; }
  }
  return false;
}

// Marschweg deiner Armee (Stufen, die erste mit Weg gilt): (1) „eigen“ – NUR über dein Land (Wunsch 14.12.2026: nicht
// durch fremde Gebiete laufen, wenn es über das eigene geht); (2) „streng“ – auch leere neutrale Gebiete, aber kein
// Rabenclan-Land und keine Lager mit lebenden Wächtern; (3) „locker“ – nur um Lager mit lebenden Verteidigern herum;
// erst dann den direkten Weg. Das Gebiet, in dem sie gerade steht, und das Zielgebiet sind immer erlaubt.
// (Sonst läuft die Armee z. B. auf dem Weg zur Fjordküste mitten durch das Lager am Rabenfels und bleibt dort im Kampf hängen.)
function sichererGrund(karte, z, ok, u, ziel, streng) {
  const B = karte.breite, gv = (x, y) => karte.gebietVon[Math.floor(y) * B + Math.floor(x)];
  const zielGi = gv(ziel.x, ziel.y), hierGi = gv(u.x, u.y);
  // eigenes Land: für dich „spieler“, für den Rabenclan „gegner“; fremdes Land und Lager mit Verteidigern meiden
  const eigen = fraktion(u) === "raben" ? "gegner" : "spieler", fremd = eigen === "spieler" ? "gegner" : "spieler";
  const frei = karte.gebiete.map((g, i) => i === zielGi || i === hierGi || z.besitz[g.id] === eigen
    || (streng !== "eigen" && (streng !== "streng" || z.besitz[g.id] !== fremd) && !verteidiger(z, g.id).length));
  return (x, y) => ok(x, y) && frei[karte.gebietVon[y * B + x]] === true;
}
// Nächstes begehbares Feld im Gebiet gid, so nah wie möglich am Punkt p (für Verteidiger an der Grenze); null = keins in der Nähe
function grenzPunkt(karte, themen, z, gid, p) {
  const ok = begehbarFn(karte, themen, z), gi = karte.index.get(gid), B = karte.breite;
  let best = null, bd = Infinity;
  for (let y = Math.floor(p.y) - 6; y <= Math.floor(p.y) + 6; y++) for (let x = Math.floor(p.x) - 6; x <= Math.floor(p.x) + 6; x++) {
    if (x < 0 || y < 0 || x >= B || y >= karte.hoehe || karte.gebietVon[y * B + x] !== gi || !ok(x, y)) continue;
    const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
    if (d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5 }; }
  }
  return best;
}
export const begehbar = (karte, themen, z) => begehbarFn(karte, themen, z);   // für die KI (Frost-Zielwahl)
// ---------- Grenz-Regel (Wunsch 12.12.2026) ----------
// Gegner – Rabenclan und Frost-Überfälle – ziehen nur durch ihr EIGENES Land und von dort direkt über die gemeinsame
// Grenze ins Nachbargebiet, das sie angreifen; nie quer durch dritte Gebiete. Deine Armee ist davon frei.
// Eigenes Land: Rabenclan = Besitz "gegner"; Frost = Gebiete mit Lagern der Frostwesen (Eishöhle …).
// Wildtier-Wächter bleiben ohnehin an ihrer Leine im eigenen Lager.
export const grenzRegelGilt = (u) => u.seite !== "spieler" && (fraktion(u) === "raben" || u.rolle === "ueberfall" || u.rolle === "eroberer");
export function fraktionsLand(karte, z, frost) {
  const land = new Set();
  karte.gebiete.forEach((g, i) => {
    if (frost ? (z.ki?.bebaut?.[g.id] || []).some((b) => b?.clan === "frost") || istFrostland(z, g.id) : z.besitz[g.id] === "gegner") land.add(i);
  });
  return land;
}
// Gebiete (Indizes), die die Einheit u betreten darf, wenn sie ins Gebiet zielGi will: ihr Land, das Gebiet, in dem
// sie gerade steht (damit sie dort herauskommt), und das Ziel – aber nur, wenn es an ihr Land grenzt.
export function erlaubteGebiete(karte, z, u, zielGi) {
  const land = fraktionsLand(karte, z, u.rolle === "ueberfall" || u.rolle === "eroberer"), frei = new Set(land);
  const hier = karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)];
  if (hier >= 0) frei.add(hier);
  if (zielGi >= 0 && !frei.has(zielGi) && (karte.gebiete[zielGi].nachbarn || []).some((nb) => land.has(gebietNachId(karte, nb)?.index))) frei.add(zielGi);
  return frei;
}
// Weg nach der Grenz-Regel (null = kein erlaubter Weg)
export function regelPfad(karte, z, ok, u, ziel, max) {
  const B = karte.breite, zgi = karte.gebietVon[Math.floor(ziel.y) * B + Math.floor(ziel.x)];
  const frei = erlaubteGebiete(karte, z, u, zgi);
  if (zgi >= 0 && !frei.has(zgi)) return null;
  return findePfadGitter(B, karte.hoehe, (x, y) => ok(x, y) && frei.has(karte.gebietVon[y * B + x]), u, ziel, max);
}

// Weg nur über dein Land, die Gebiete des gewählten Weges (u.korridor), das Gebiet, in dem die Einheit steht, und das
// Zielgebiet ihres Befehls; null = so nicht erreichbar (oder kein Korridor)
function korridorPfad(karte, z, ok, u, ziel, max) {
  if (!u.korridor?.length || u.seite !== "spieler") return null;
  const B = karte.breite, gv = (p) => karte.gebietVon[Math.floor(p.y) * B + Math.floor(p.x)], hier = gv(u);
  const zg = new Set([gv(ziel), u.ziel?.gid ? karte.index.get(u.ziel.gid) : -1]);
  const frei = new Set(u.korridor.map((id) => karte.index.get(id)));
  return findePfadGitter(B, karte.hoehe, (x, y) => {
    if (!ok(x, y)) return false;
    const k = karte.gebietVon[y * B + x];
    return zg.has(k) || k === hier || frei.has(k) || z.besitz[karte.gebiete[k]?.id] === "spieler";
  }, u, ziel, Math.max(max, 3000));
}
function marschPfad(karte, z, ok, u, ziel, max) {
  if (grenzRegelGilt(u)) return regelPfad(karte, z, ok, u, ziel, max);
  // gewählter Weg (Wunsch 16.12.2026): nur über dein Land und die gewählten fremden Gebiete (u.korridor = [gid, …])
  const pk = korridorPfad(karte, z, ok, u, ziel, max);
  if (pk) return pk;
  if (u.seite === "spieler" || fraktion(u) === "raben") {
    for (const streng of ["eigen", "streng", "locker"]) {
      const p = findePfadGitter(karte.breite, karte.hoehe, sichererGrund(karte, z, ok, u, ziel, streng), u, ziel, Math.max(max, 3000));   // Umwege über eigenes Land können lang sein
      if (p) return p;
    }
  }
  return findePfadGitter(karte.breite, karte.hoehe, ok, u, ziel, max);
}

// Rückfrage vor einem Marschbefehl (Wunsch 14.12.2026): Gibt es für die Einheiten KEINEN Weg nur über dein Land,
// durch welche fremden Gebiete führt der Weg dann? (ohne das Gebiet, in dem sie stehen, und das Ziel)
// ziel: { art: "gehen", x, y } | { art: "gebiet", gid }. Ergebnis in Wegreihenfolge:
// [{ gid, name, besitz, verteidiger, raben }] – leer = Weg über dein Land (oder kein Weg) → keine Rückfrage.
// (bester Weg; mehrere zur Auswahl: wegeDurchFremdes)
export function wegDurchFremdes(karte, themen, z, ids, ziel) { return wegeDurchFremdes(karte, themen, z, ids, ziel)[0]?.durch || []; }

// Zielfeld eines Marschbefehls: bei einem Gebiet ein freies Feld IN diesem Gebiet (liegt die Mitte an Fels, rutschte die
// Suche sonst ins Nachbargebiet – M6: „Weg nach Kupferkuppe führt durch … Kupferkuppe“, gemeldet 16.12.2026)
function zielPunkt(karte, ok, ziel) {
  if (ziel.art === "gebiet") {
    const g = gebietNachId(karte, ziel.gid), m = gebietMitte(karte, ziel.gid);
    return (g && wachPlatz(karte, ok, g, m.x, m.y)) || m;
  }
  return naechsteBegehbare(karte.breite, karte.hoehe, ok, ziel.x, ziel.y, 6) || { x: ziel.x, y: ziel.y };
}

// Mehrere Wege durch fremdes Land (Wunsch 16.12.2026: „hier gibt es 2 Wege – klicken lassen, über welches Gebiet“).
// Gibt es für die Einheiten keinen Weg nur über dein Land: Wege über die Gebiets-Nachbarschaft suchen (fremde Gebiete =
// alle außer deinem Land, Start und Ziel), jeden mit der echten Wegsuche bestätigen, unnötige Umwege (Obermengen eines
// anderen Weges) weglassen, sortiert nach Verteidigern, Zahl fremder Gebiete, Länge.
// Ergebnis: [{ ueber: [gid, …] (Wegreihenfolge), durch: [{ gid, name, besitz, verteidiger, raben }], verteidiger, laenge }]
export function wegeDurchFremdes(karte, themen, z, ids, ziel, max = 3) {
  // Angriff auf einen Gegner (antippen): gefragt wird wie beim Hinlaufen zu seinem Standort
  if (ziel?.art === "angriff" && z.armee) { const o = z.armee.einheiten.find((u) => u.id === ziel.id && u.lp > 0); if (!o) return []; ziel = { art: "gehen", x: o.x, y: o.y }; }
  if (!z.armee || !ziel || (ziel.art !== "gehen" && ziel.art !== "gebiet")) return [];
  const ok = begehbarFn(karte, themen, z), B = karte.breite, gi = (p) => karte.gebietVon[Math.floor(p.y) * B + Math.floor(p.x)];
  const einh = spielerEinheiten(z).filter((q) => ids.includes(q.id)).slice(0, 8);
  const zp = zielPunkt(karte, ok, ziel), zg = gi(zp);
  if (!einh.length || zg < 0) return [];
  const brauchen = einh.filter((q) => !findePfadGitter(B, karte.hoehe, sichererGrund(karte, z, ok, q, zp, "eigen"), q, zp, 3000));
  if (!brauchen.length) return [];
  const u = brauchen.find((q) => q.typ === "jarl") || brauchen[0], hier = gi(u);
  if (hier < 0) return [];
  const besitz = (i) => z.besitz[karte.gebiete[i].id];
  const nachbarn = (i) => (karte.gebiete[i].nachbarn || []).map((id) => karte.index.get(id)).filter((j) => j != null && j >= 0);
  // einfache Wege im Gebiets-Graphen (klein: ~15 Gebiete), höchstens 4 fremde Gebiete
  const kandidaten = new Map(), weg = [hier], besucht = new Set([hier]);
  const suche = (i, fremd) => {
    if (kandidaten.size > 200) return;
    if (i === zg) { const key = [...fremd].sort((a, b) => a - b).join(","); if (!kandidaten.has(key)) kandidaten.set(key, [...fremd]); return; }
    for (const j of nachbarn(i)) {
      if (besucht.has(j) || besitz(j) === "gesperrt") continue;
      const istFremd = j !== zg && besitz(j) !== "spieler";
      if (istFremd && fremd.length >= 4) continue;
      besucht.add(j); weg.push(j); if (istFremd) fremd.push(j);
      suche(j, fremd);
      besucht.delete(j); weg.pop(); if (istFremd) fremd.pop();
    }
  };
  suche(hier, []);
  // erst prüfen, ob der Weg wirklich begehbar ist (Nachbarn laut Karte können durch Fels/Fjord getrennt sein), dann Umwege weg
  const liste = [...kandidaten.values()].map((f) => new Set(f)).sort((a, b) => a.size - b.size);
  let routen = [];
  // Ankunft: beim Gebietsziel jedes erreichbare Feld des Zielgebiets (am nächsten an der Mitte) – ein Gebiet kann durch
  // Fels geteilt sein (M6 Kupferkuppe: Süden über den Hafenmarkt, Norden über die Grauklippe); beim Gehen genau das Zielfeld
  const ankunftFuer = (erlaubt) => {
    const seen = new Uint8Array(B * karte.hoehe), q = [Math.floor(u.y) * B + Math.floor(u.x)];
    seen[q[0]] = 1; let best = null, bd = Infinity;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % B, y = (i - x) / B;
      if (karte.gebietVon[i] === zg) {
        if (ziel.art !== "gebiet") { if (x === Math.floor(zp.x) && y === Math.floor(zp.y)) return zp; }
        else { const d = Math.hypot(x + 0.5 - zp.x, y + 0.5 - zp.y); if (d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5 }; } }
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * B + nx;
        if (nx < 0 || ny < 0 || nx >= B || ny >= karte.hoehe || seen[j] || !erlaubt(nx, ny)) continue;
        seen[j] = 1; q.push(j);
      }
    }
    return best;
  };
  for (const fremd of liste) {
    const erlaubt = (x, y) => {
      if (!ok(x, y)) return false;
      const k = karte.gebietVon[y * B + x];
      return k === zg || k === hier || fremd.has(k) || besitz(k) === "spieler";
    };
    const ankunft = ankunftFuer(erlaubt);
    const p = ankunft && findePfadGitter(B, karte.hoehe, erlaubt, u, ankunft, 6000);
    if (!p) continue;
    const reihe = [];
    for (const q of p) { const k = gi(q); if (fremd.has(k) && !reihe.includes(k)) reihe.push(k); }
    if (!reihe.length) continue;
    const durch = reihe.map((k) => { const g = karte.gebiete[k];
      return { gid: g.id, name: g.name, besitz: besitz(k), verteidiger: verteidiger(z, g.id).filter((v) => v.lp > 0).length, raben: besitz(k) === "gegner" }; });
    const key = durch.map((d) => d.gid).join(",");
    if (routen.some((r) => r.ueber.join(",") === key)) continue;   // derselbe Weg aus einer anderen Gebietsmenge
    routen.push({ fremd: new Set(reihe), ueber: durch.map((d) => d.gid), durch, verteidiger: durch.reduce((s, d) => s + d.verteidiger, 0), laenge: p.length, ankunft });
  }
  routen = routen.filter((r) => !routen.some((t) => t !== r && t.fremd.size < r.fremd.size && [...t.fremd].every((k) => r.fremd.has(k))))   // keine Umwege
    .map(({ fremd, ...r }) => r);
  if (!routen.length) {   // Rückfall: bisherige Berechnung je Einheit, ohne festen Korridor
    const durch = wegDurchFremdesEinzeln(karte, themen, z, ids, ziel);
    return durch.length ? [{ ueber: null, durch, verteidiger: durch.reduce((s, d) => s + d.verteidiger, 0), laenge: 0 }] : [];
  }
  routen.sort((a, b) => a.verteidiger - b.verteidiger || a.durch.length - b.durch.length || a.laenge - b.laenge);
  return routen.slice(0, max);
}

// alte Fassung (nur noch als Rückfall, falls der Gebiets-Graph keinen Weg findet)
function wegDurchFremdesEinzeln(karte, themen, z, ids, ziel) {
  if (!z.armee || !ziel || (ziel.art !== "gehen" && ziel.art !== "gebiet")) return [];
  const ok = begehbarFn(karte, themen, z), B = karte.breite, gi = (p) => karte.gebietVon[Math.floor(p.y) * B + Math.floor(p.x)];
  const zp = zielPunkt(karte, ok, ziel);
  const zg = gi(zp), durch = new Map();
  for (const u of spielerEinheiten(z).filter((q) => ids.includes(q.id)).slice(0, 8)) {
    if (findePfadGitter(B, karte.hoehe, sichererGrund(karte, z, ok, u, zp, "eigen"), u, zp, 3000)) continue;
    const p = marschPfad(karte, z, ok, u, zp, 3000);
    if (!p) continue;
    const hier = gi(u);
    for (const q of p) {
      const k = gi(q);
      if (k < 0 || k === hier || k === zg || durch.has(k)) continue;
      const g = karte.gebiete[k];
      if (z.besitz[g.id] === "spieler") continue;
      durch.set(k, { gid: g.id, name: g.name, besitz: z.besitz[g.id], verteidiger: verteidiger(z, g.id).filter((v) => v.lp > 0).length, raben: z.besitz[g.id] === "gegner" });
    }
  }
  return [...durch.values()];
}

// jagd: Verfolgen im Gebietsbefehl deiner Truppen – gleiche Wegwahl wie beim Marsch (zuerst nur über dein Land, nie quer durch fremdes)
function laufeZu(karte, themen, z, u, ziel, s, tempo, marsch = false, jagd = false) {
  u.pfadAlter += s;
  const regel = grenzRegelGilt(u);
  if ((regel || (u.wache && u.heim && !u.ziel)) && u.keinWegBis > z.armee.zeit) { u.pose = "stehen"; return false; }   // kein erlaubter Weg: kurz warten, dann neu suchen
  // gewählter Weg gilt, bis die Einheit im Zielgebiet ist (dann kämpft sie wie gewohnt)
  if (u.korridor && u.ziel?.gid && gebietIdVon(karte, u) === u.ziel.gid) u.korridor = null;
  if (!u.pfad.length || u.pfadAlter >= NEU_PFAD_S) {
    const ok = begehbarFn(karte, themen, z);
    // Verfolgen unterwegs (Gebietsangriff: jeder Verteidiger ist Ziel): auch auf dem gewählten Weg bleiben – ist der Gegner
    // so nicht erreichbar, erst zum Ankunftspunkt (M6: der Verteidiger im Norden der Kupferkuppe lockte durch die Grauklippe)
    const imKorridor = !regel && !marsch && u.korridor?.length && u.ziel && u.seite === "spieler";
    // Lagerwächter (ohne Befehl) laufen nur innerhalb ihres Gebiets – auch beim Verteidigen und Zurückkehren. Ist ein Gebiet
    // durch Fels geteilt, ging der Weg sonst außen herum durch fremdes Land (M6: Frostkriecher der Kupferkuppe über
    // Grauklippe → Nebelwald → Hafenmarkt, gemeldet 16.12.2026). Nicht erreichbar → stehen bleiben.
    const heimGi = u.wache && u.heim && u.seite === "gegner" && !u.ziel ? karte.index.get(u.heim) : null;
    if (heimGi != null && karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)] === heimGi) {
      const B = karte.breite, p = findePfadGitter(B, karte.hoehe, (x, y) => ok(x, y) && karte.gebietVon[y * B + x] === heimGi, u, ziel, 1500);
      u.pfad = p || []; u.pfadAlter = 0;
      if (!p) { u.keinWegBis = z.armee.zeit + 1; u.endpunkt = null; u.pose = "stehen"; return false; }
      u.keinWegBis = 0; u.endpunkt = { x: ziel.x, y: ziel.y }; u.pose = "gehen";
      return bewege(u, s, tempo);
    }
    const p = regel ? regelPfad(karte, z, ok, u, ziel, 1500)
      : imKorridor ? (korridorPfad(karte, z, ok, u, ziel, 1500) || korridorPfad(karte, z, ok, u, u.ziel, 1500) || findePfadGitter(karte.breite, karte.hoehe, ok, u, ziel, 1500))
      : marsch || jagd ? marschPfad(karte, z, ok, u, ziel, 1500) : findePfadGitter(karte.breite, karte.hoehe, ok, u, ziel, 1500);
    u.pfad = p || []; u.pfadAlter = 0;
    // Gegner ohne erlaubten Weg bleiben stehen (statt quer über fremdes Land direkt aufs Ziel zuzulaufen)
    if (regel && !p) { u.keinWegBis = z.armee.zeit + 1; u.endpunkt = null; u.pose = "stehen"; return false; }
    u.keinWegBis = 0;
  }
  u.endpunkt = { x: ziel.x, y: ziel.y };
  u.pose = "gehen";
  return bewege(u, s, tempo);
}

// ---------- Boss: Hrafnkel, der Frostgebundene (Finale Akt 2, Wunsch 17.12.2026: „um einiges stärker, das soll man sehen“) ----------
// Frostschlag: jeder n-te Schlag trifft zusätzlich alle Feinde im Umkreis (Eiswelle). Eispanzer: einmal unter x % LP für
// einige Sekunden mehr Rüstung. Beschwörung: bei den Schwellen brechen Frostkriecher aus dem Boden (gehören zu ihm).
function frostschlag(z, E, u, d, ziel, ev) {
  const f = d.boss.frostschlag;
  u.schlaege = (u.schlaege || 0) + 1;
  if (u.schlaege % f.jeder) return;
  const getroffen = [];
  for (const v of z.armee.einheiten) {
    if (v === ziel || v.lp <= 0 || fraktion(v) === fraktion(u) || dist(u, v) > f.radius) continue;
    const sch = Math.max(1, wirksameWerte(z, E, u).angriff - (wirksameWerte(z, E, v).ruestung || 0));
    v.lp -= sch; v.getroffen = z.armee.zeit; v.imKampf = z.armee.zeit; getroffen.push(v.id);
    ev.push({ art: "treffer", vonId: u.id, zielId: v.id, x: v.x, y: v.y, schaden: sch, fern: false });
  }
  ev.push({ art: "frostschlag", id: u.id, x: u.x, y: u.y, radius: f.radius, getroffen });
}
function bossPhasen(karte, themen, z, E, u, d, ev) {
  const B = d.boss, anteil = u.lp / d.lp, a = z.armee;
  if (B.eispanzer && !u.eispanzerGenutzt && anteil < B.eispanzer.ab) {
    u.eispanzerGenutzt = true;
    u.eispanzer = { bis: a.zeit + B.eispanzer.dauer_s, ruestung: B.eispanzer.ruestung };
    ev.push({ art: "eispanzer", id: u.id, x: u.x, y: u.y, dauer: B.eispanzer.dauer_s });
  }
  if (B.beschwoerung) {
    u.beschworen ||= [];
    for (const schwelle of B.beschwoerung.bei) {
      if (anteil >= schwelle || u.beschworen.includes(schwelle)) continue;
      u.beschworen.push(schwelle);
      const ok = begehbarFn(karte, themen, z), punkte = [], n = B.beschwoerung.anzahl;
      for (let i = 0; i < n; i++) {
        const w = (i / n) * Math.PI * 2 + u.beschworen.length;
        const p = naechsteBegehbare(karte.breite, karte.hoehe, ok, u.x + Math.cos(w) * 1.2, u.y + Math.sin(w) * 1.2, 3) || { x: u.x, y: u.y };
        neueEinheit(a, E, B.beschwoerung.typ, p, { clan: fraktion(u), rolle: "beschworen" });
        punkte.push({ x: p.x, y: p.y });
      }
      ev.push({ art: "beschwoerung", id: u.id, x: u.x, y: u.y, typ: B.beschwoerung.typ, punkte });
    }
  }
}

// ---------- Flucht des gegnerischen Jarls ----------
// Einheitstypen, die bei 0 LP fliehen statt zu sterben (Story: „Hrafnkel entkommt in die Berge“)
const FLIEHT = new Set(["gegner_jarl"]);
const ZIEL_VERTEILEN = 2, ZIEL_HAFTEN = 0.8;   // Zielwahl der Gegner: Felder Aufschlag je Mitangreifer / Bonus fürs bisherige Ziel
const FLUCHT_MAX_S = 12, FLUCHT_TEMPO = 1.3;
function fluchtBeginn(karte, themen, z, E, u, ev) {
  const a = z.armee, ok = begehbarFn(karte, themen, z);
  // weg von den Angreifern: Mittelpunkt der Spielereinheiten in der Nähe
  const nah = a.einheiten.filter((v) => v.seite === "spieler" && v.lp > 0 && dist(u, v) < 12);
  const cx = nah.length ? nah.reduce((n, v) => n + v.x, 0) / nah.length : u.x - 1, cy = nah.length ? nah.reduce((n, v) => n + v.y, 0) / nah.length : u.y;
  const kand = [];
  for (let i = 0; i < 24; i++) {
    const w = (i / 24) * Math.PI * 2;
    const px = Math.max(1, Math.min(karte.breite - 2, u.x + Math.cos(w) * 22)), py = Math.max(1, Math.min(karte.hoehe - 2, u.y + Math.sin(w) * 22));
    const p = naechsteBegehbare(karte.breite, karte.hoehe, ok, px, py, 6);
    if (!p || dist(u, p) < 5) continue;
    // weit weg von den Angreifern, möglichst nah am Kartenrand
    const rand = Math.min(p.x, p.y, karte.breite - p.x, karte.hoehe - p.y);
    kand.push({ p, sc: Math.hypot(p.x - cx, p.y - cy) - rand * 0.6 });
  }
  if (einheitDef(E, u.typ)?.flieht) for (const k of kand) k.sc += (u.y - k.p.y) * 0.8;   // das Frostherz flieht nach Norden
  kand.sort((m, n) => n.sc - m.sc);
  // erste Wahl: ein Weg, der nicht erst an den Angreifern vorbeiführt; sonst der beste vorhandene Weg
  const d0 = Math.hypot(u.x - cx, u.y - cy);
  let best = null, pfad = [], notbehelf = null;
  for (const k of kand) {
    const w = findePfadGitter(karte.breite, karte.hoehe, ok, u, k.p, 1500);
    if (!w || !w.length) continue;
    if (!notbehelf) notbehelf = { p: k.p, w };
    if (w.slice(0, 8).every((q) => Math.hypot(q.x - cx, q.y - cy) >= d0 - 0.6)) { best = k.p; pfad = w; break; }
  }
  if (!best && notbehelf) { best = notbehelf.p; pfad = notbehelf.w; }
  if (!best) best = { x: u.x + (u.x >= cx ? 6 : -6), y: u.y };
  u.flucht = { seit: a.zeit, x: best.x, y: best.y };
  u.lp = 1; u.clan = "flucht"; u.heim = null; u.wache = null; u.ziel = null; u.posten = null; u.pfad = pfad; u.pfadAlter = 0; u.endpunkt = null;
  ev.push({ art: "geflohen", id: u.id, typ: u.typ, seite: u.seite, x: u.x, y: u.y });
}
function fluchtSchritt(karte, themen, z, E, u, s) {
  const a = z.armee, d = einheitDef(E, u.typ), f = u.flucht;
  u.lp = 1;   // unverwundbar
  if (a.zeit - f.seit >= FLUCHT_MAX_S) { u.entlassen = true; u.lp = 0; return; }
  if (!u.pfad.length || u.pfadAlter >= NEU_PFAD_S * 3) {
    const p = findePfadGitter(karte.breite, karte.hoehe, begehbarFn(karte, themen, z), u, f, 1500);
    u.pfad = p || []; u.pfadAlter = 0;
  }
  u.pfadAlter += s; u.endpunkt = { x: f.x, y: f.y }; u.pose = "gehen";
  if (bewege(u, s, d.tempo * FLUCHT_TEMPO) || dist(u, f) < 0.3) { u.entlassen = true; u.lp = 0; }
}

// Die beim Siegel geweckte Bestie: Wächterin ihrer Stelle, aber angriffslustig – sie geht auf jeden Feind im Umkreis los,
// auch jenseits der Gebietsgrenze, und kehrt sonst dorthin zurück (verteidiger() findet sie über „heim“).
export const GEWECKT_LEINE = 9;
function geweckt(karte, themen, z, E, ev) {
  if (!z.mission?.weckt) return;
  const w = z.mission.weckt;
  delete z.mission.weckt;
  const g = karte.gebiete.find(x => x.id === w.gebiet);
  if (!g || !einheitDef(E, w.typ)) return;
  const mx = g.mitte.x + 0.5 + (w.versatz?.[0] || 0), my = g.mitte.y + 0.5 + (w.versatz?.[1] || 0);
  const p = naechsteBegehbare(karte.breite, karte.hoehe, begehbarFn(karte, themen, z), mx, my, 8) || { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 };
  const u = neueEinheit(z.armee, E, w.typ, p, { clan: "wild", geweckt: true, heim: g.id, wache: { x: p.x, y: p.y } });
  ev.push({ art: "erwacht", id: u.id, typ: u.typ, seite: u.seite, gid: g.id, x: u.x, y: u.y });
}
function schritt(karte, z, D, E, themen, s, ev, opts = {}) {
  const a = z.armee, R = E.regeln;
  a.zeit += s;
  geweckt(karte, themen, z, E, ev);

  // Jarl kehrt zurück
  if (a.jarlRueckkehr > 0) {
    a.jarlRueckkehr -= s;
    if (a.jarlRueckkehr <= 0 && !a.einheiten.some((u) => u.typ === "jarl")) {
      a.jarlRueckkehr = 0;
      const u = neueEinheit(a, E, "jarl", vorDemHaus(karte, themen, langhausPlatz(karte, z), z));
      ev.push({ art: "jarlZurueck", id: u.id, x: u.x, y: u.y });
    }
  }
  // Wachtürme: zu jedem fertigen Turm eine feststehende Turm-Einheit (fällt sie, ist der Turm zerstört)
  turmAbgleich(karte, z, E, a);
  // Siedler-Aufgebot gegen Frost-Überfälle in deinem Land
  aufgebotTakt(karte, z, E, themen, s, ev);
  // Kriegerhallen: kein Warten – wer an der Halle ankommt, wird sofort zum Krieger. Mit sichtbaren Figuren meldet
  // die Bewohner-Simulation die Ankunft (opts.rekrutDa: Halle → Anzahl angekommener Siedler); ohne Figuren zählt die
  // Laufzeit vom Langhaus. Hängt eine Figur fest, wird sie nach 30 s Notfallzeit trotzdem Krieger.
  for (const g of karte.gebiete) (z.bebaut[g.id] || []).forEach((b, nr) => {
    if (!b || b.typ !== "kriegerhalle" || !b.ausbildung?.length || b.abriss) return;
    const key = g.id + "/" + nr, da = opts.rekrutDa, lauf = rekrutLaufzeit(karte, z, g.bauplaetze[nr]);
    for (const q of [...b.ausbildung]) {
      q.t = (q.t || 0) + s;
      let fertig = q.t >= lauf + REKRUT_NOTFALL_S;
      if (da) { const n = da.get(key) || 0; if (n > 0) { fertig = true; da.set(key, n - 1); } }
      else if (q.t >= lauf) fertig = true;
      if (!fertig) continue;
      b.ausbildung.splice(b.ausbildung.indexOf(q), 1);
      if (q.rekrut) z.siedler = Math.max(0, (z.siedler || 0) - 1);   // aus dem Siedler wird der Krieger (ältere Spielstände: schon abgezogen)
      const u = neueEinheit(a, E, q.typ, vorDemHaus(karte, themen, g.bauplaetze[nr], z));
      ev.push({ art: "ausgebildet", typ: q.typ, id: u.id, x: u.x, y: u.y });
    }
  });

  const nachId = new Map(a.einheiten.map((u) => [u.id, u]));
  // Lagermitte je Gebiet (Mittel der Wachposten) – das Lager verteidigt sich als Ganzes
  const lagerSumme = new Map();
  for (const u of a.einheiten) if (u.wache && u.heim) { const m = lagerSumme.get(u.heim) || { x: 0, y: 0, n: 0 }; m.x += u.wache.x; m.y += u.wache.y; m.n++; lagerSumme.set(u.heim, m); }
  const lagerMitte = (u) => { const m = lagerSumme.get(u.heim); return m ? { x: m.x / m.n, y: m.y / m.n } : u.wache; };
  // Pakt (Heerfahrt 2): Rabenclan und Frostwesen („wild“) sind verbündet und gehen nicht aufeinander los
  const pakt = !!z.ki?.frost?.cfg?.pakt_raben;
  const verbuendet = (u, v) => pakt && ((fraktion(u) === "raben" && fraktion(v) === "wild") || (fraktion(u) === "wild" && fraktion(v) === "raben"));
  const feindeVon = (u) => a.einheiten.filter((v) => fraktion(v) !== fraktion(u) && !verbuendet(u, v) && v.lp > 0 && !v.flucht);
  // Gegner verteilen sich (Wunsch 14.12.2026): Wer schon von N Einheiten derselben Fraktion angegriffen wird, zählt für
  // die nächste um N × ZIEL_VERTEILEN Felder weiter weg – so gehen nicht alle Monster auf einen deiner Soldaten.
  // ZIEL_HAFTEN: das bisherige Ziel wird leicht bevorzugt (kein Hin- und Herspringen). Gilt nicht für deine Einheiten.
  const belegt = new Map(), belegtVon = (u, v) => belegt.get(fraktion(u) + ":" + v.id) || 0;
  for (const u of a.einheiten) {
    if (u.lp <= 0) continue;
    if (u.flucht) { fluchtSchritt(karte, themen, z, E, u, s); continue; }   // Jarl Hrafnkel: nur noch weglaufen
    const d = einheitDef(E, u.typ);
    if (u.schlendern) u.schlendern = false;   // setzt streifen() wieder, solange geschlendert wird
    let feind = null;
    if (u.ziel?.art === "angriff") {
      feind = nachId.get(u.ziel.id);
      if (!feind || feind.lp <= 0 || feind.flucht) {
        feind = null;
        // Ziel gefallen: gehörte es zu einem Lager, die übrigen Verteidiger dort weiter angreifen
        u.ziel = nachDemZiel(karte, z, themen, u, verteidiger(z, u.ziel.gid).some((v) => v.lp > 0));
      }
    }
    // selbstständig angreifen: ohne Befehl, beim Gebiets-Angriff, und Wächter (an der Leine)
    // Befehl „gehen“ (nur deine Truppen): Steht die Einheit schon im Gebiet des Zielpunkts, greift sie die Gegner dort an
    // (z. B. Überfall im eigenen Gebiet) und läuft danach weiter zum Zielpunkt; unterwegs durch andere Gebiete kämpft sie nicht.
    const gehenZielGid = u.ziel?.art === "gehen" && u.seite === "spieler" && !d.stationaer && !istLandwehr(u)
      ? (u.ziel.gid || gebietIdVon(karte, u.ziel)) : null;
    const gehenImZiel = !!gehenZielGid && gebietIdVon(karte, u) === gehenZielGid;
    if (!feind && (!u.ziel || u.ziel.art === "gebiet" || gehenImZiel)) {
      let best = null, bd = Infinity;
      // Grenz-Regel: Gegner jagen niemanden in dritte Gebiete hinein – dort nur, wer ohnehin in Reichweite steht
      const erlaubt = grenzRegelGilt(u) ? erlaubteGebiete(karte, z, u, u.ziel?.gid ? (gebietNachId(karte, u.ziel.gid)?.index ?? -1) : -1) : null;
      // Deine Einheiten heben sich den gegnerischen Jarl (den Stärksten) für zuletzt auf: solange ein anderer
      // Gegner in Frage kommt, wird der genommen
      const verteilen = u.seite !== "spieler" && !d.stationaer;
      const rang = (v, dd) => dd + (u.seite === "spieler" && v.typ === "gegner_jarl" ? 1e4 : 0)
        + (verteilen ? ZIEL_VERTEILEN * belegtVon(u, v) - (u.letztesZiel === v.id ? ZIEL_HAFTEN : 0) : 0);
      for (const v of feindeVon(u)) {
        const dd = dist(u, v);
        // Wächter verteidigen ihr Lager GEMEINSAM: jeder Eindringling im Lagerbereich (Leine) wird angegriffen,
        // nicht nur, wer in der eigenen Sichtweite steht – sonst ließen sie sich einzeln besiegen.
        // Grenzfrieden: Wer keinen Befehl hat, verteidigt nur sein EIGENES Land und greift niemanden jenseits der
        // Grenze an (sonst ginge an der Grenze sofort der Kampf los, z. B. neue Krieger an der Kriegerhalle).
        // Notwehr geht immer – aber nur, wenn man wirklich getroffen wurde (dann bis Sichtweite). Bloß nebeneinander
        // stehen reicht NICHT (umherstreifende Wächter kommen der Grenze nahe – sonst ginge es dort ständig los).
        const gi = karte.gebietVon[Math.floor(v.y) * karte.breite + Math.floor(v.x)];
        const notwehr = a.zeit - u.getroffen < 3 && dd <= d.sicht;
        if (erlaubt && !erlaubt.has(gi) && dd > d.reichweite + 0.35) continue;
        if (u.geweckt) {
          if (!notwehr && dist(u.wache, v) > GEWECKT_LEINE) continue;
        } else if (u.wache) {
          // Wächter/Besatzung verteidigen ihr Lager GEMEINSAM (jeder Eindringling in der Leine, nicht nur in Sichtweite –
          // sonst ließen sie sich einzeln besiegen), aber nur in ihrem eigenen Gebiet
          if (dist(lagerMitte(u), v) > R.leine) continue;
          if (!notwehr && (gi < 0 || karte.gebiete[gi].id !== u.heim)) continue;
        } else if (d.stationaer) {
          // Wachturm: nur Gegner in Reichweite, die in DEINEM Land stehen (oder direkt am Turm)
          if (dd > d.reichweite + 0.35 || !(gi >= 0 && z.besitz[karte.gebiete[gi].id] === "spieler")) continue;
        } else if (!u.ziel) {
          const landVon = fraktion(u) === "spieler" ? "spieler" : fraktion(u) === "raben" ? "gegner" : null;
          // eigenes Land – oder ein Gebiet, das man gerade erobert (dort verteidigt man den Zähler)
          const imLand = gi >= 0 && landVon && (z.besitz[karte.gebiete[gi].id] === landVon || z.eroberung?.[karte.gebiete[gi].id]?.von === fraktion(u));
          if (!notwehr) {
            if (!imLand) continue;
            // Alarm: deine Einheiten ohne Befehl verteidigen dein Land – Eindringlinge werden angegriffen von ALLEN
            // im selben Gebiet (Krieger, Bogenschützen, Jarl – egal wie weit) und bis 7 Felder aus dem Nachbargebiet
            const selbesGebiet = gi === karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)];
            if (u.seite === "spieler" ? !(dd <= 7 || selbesGebiet) : dd > d.sicht) continue;
          }
        } else if (gehenImZiel ? !(gi >= 0 && karte.gebiete[gi].id === gehenZielGid) : dd > d.sicht && !(gi >= 0 && karte.gebiete[gi].id === u.ziel.gid)) continue;
        // Gebietsbefehl (nur deine Truppen, Meldung 18.12.2026): Wer unterwegs ist, lässt sich nicht von einem Gegner in einem
        // FREMDEN Gebiet vom Weg locken (der Rabenclan steht nebenan, die Truppen laufen quer durch sein Land). Gejagt wird nur,
        // wer im Zielgebiet, in deinem Land, im Gebiet der Einheit selbst oder auf dem gewählten Weg steht – oder in Reichweite ist.
        if (u.ziel?.art === "gebiet" && u.seite === "spieler" && !gehenImZiel && gi >= 0 && dd > d.reichweite + 0.35 && !notwehr) {
          const gid = karte.gebiete[gi].id;
          if (gid !== u.ziel.gid && z.besitz[gid] !== "spieler" && gi !== karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)] && !(u.korridor || []).includes(gid)) continue;
        }   // Gebiets-Angriff (dein Befehl): alles in Sichtweite und JEDER Gegner im Zielgebiet – sofort hin, nicht erst zur Mitte
        const r = rang(v, dd);
        if (r < bd) { bd = r; best = v; }
      }
      feind = best;
      // Eigene Einheit ohne Befehl zieht in den Kampf: Posten merken – danach kehrt sie dorthin zurück
      // (bleibt nicht irgendwo stehen und „erobert“ dabei womöglich versehentlich ein Nachbargebiet)
      if (feind && u.seite === "spieler" && !u.ziel && !d.stationaer && !istLandwehr(u) && !u.posten) u.posten = { x: u.x, y: u.y };
      // Gebiets-Angriff: auch Verteidiger dieses Gebiets außerhalb der Sichtweite angreifen
      if (!feind && u.ziel?.art === "gebiet" && u.ziel.gid) {
        let bd2 = Infinity;
        for (const v of verteidiger(z, u.ziel.gid)) { const r = rang(v, dist(u, v)); if (r < bd2) { bd2 = r; feind = v; } }
      }
    }
    if (feind && u.seite !== "spieler") { const k = fraktion(u) + ":" + feind.id; belegt.set(k, (belegt.get(k) || 0) + 1); u.letztesZiel = feind.id; }
    if ((feind || u.ziel) && u.streif) u.streif.ziel = null;
    if (feind) {
      u.imKampf = a.zeit;
      const dd = dist(u, feind);
      if (dd <= d.reichweite + 0.35) {
        u.pose = "angriff"; u.pfad = []; u.endpunkt = null;
        if (d.nah) u.nah = nahkampf(d, dd);
        u.blick = feind.x - feind.y - (u.x - u.y) >= 0 ? "rechts" : "links";
        u.cd -= s;
        if (u.cd <= 0) {
          // Ausrüstung (wirksame Werte) + Jarl-Schlachtruf obendrauf
          // Speerträger (gegen_gross): mehrfacher Angriff gegen große Bestien (einheiten.json „gross“: Höhlenwicht, Fjordbestie …)
          const mal = d.gegen_gross && einheitDef(E, feind.typ)?.gross ? d.gegen_gross : 1;
          const istNah = !!(d.nah && u.nah);   // Bogenschütze mit dem Schwert: Angriff des Schwerts, die Ausrüstung wirkt weiter
          const werteAngreifer = wirksameWerte(z, E, u);
          const werteVerteidiger = wirksameWerte(z, E, feind);
          let angriff = werteAngreifer.angriff;
          if (istNah) angriff += d.nah.angriff - d.angriff;
          let ruestung = werteVerteidiger.ruestung || 0;
          const dFeind = einheitDef(E, feind.typ);
          if (dFeind?.nah && nahkampf(dFeind, dd)) ruestung += dFeind.nah.ruestung;
          const grund = Math.max(1, angriff * mal - ruestung);
          const schaden = u.schlachtruf && u.schlachtruf.bis > a.zeit ? Math.round(grund * (1 + u.schlachtruf.staerke) * 10) / 10 : grund;   // Jarl-Schlachtruf
          feind.lp -= schaden; feind.getroffen = a.zeit; feind.imKampf = a.zeit;
          const istTakt = istNah ? d.nah.takt : d.takt;
          u.cd = u.wut && d.wut ? istTakt * (1 - (d.wut.takt || 0)) : istTakt;   // Wut: schnellere Schläge
          const fern = d.reichweite > 1.5 && !istNah;
          if (fern) ev.push({ art: "pfeil", vonId: u.id, zielId: feind.id, x0: u.x, y0: u.y, x1: feind.x, y1: feind.y });
          ev.push({ art: "treffer", vonId: u.id, zielId: feind.id, x: feind.x, y: feind.y, schaden, fern });
          if (d.boss?.frostschlag) frostschlag(z, E, u, d, feind, ev);
          // Wer getroffen wird, wehrt sich (sofern er nicht gerade einen Befehl ausführt)
          if (!feind.ziel && feind.lp > 0) feind.ziel = null;
        }
      } else {
        // Wächter verlassen ihr Lager nicht über die Leine hinaus
        if (d.stationaer || (u.wache && dist(lagerMitte(u), feind) > (u.geweckt ? GEWECKT_LEINE : R.leine))) { feind = null; }
        else if (u.wache && u.heim && !u.geweckt && gebietIdVon(karte, feind) !== u.heim) {
          // Verteidiger bleiben in ihrem Gebiet (Wunsch 14.12.2026): Steht der Gegner schon jenseits der Grenze, an die
          // Grenze ihm gegenüber und dort stehen bleiben – nicht hinterherlaufen (wer in Reichweite ist, wird oben getroffen)
          const p = grenzPunkt(karte, themen, z, u.heim, feind);
          u.cd = Math.max(u.cd, 0.3);
          if (p && dist(u, p) > 0.3) laufeZu(karte, themen, z, u, p, s, d.tempo);
          else { u.pose = "stehen"; u.pfad = []; u.endpunkt = null; }
        }
        else { u.cd = Math.max(u.cd, 0.3); laufeZu(karte, themen, z, u, feind, s, d.tempo, false, u.seite === "spieler" && (u.ziel?.art === "gebiet" || u.ziel?.art === "angriff")); }
      }
    }
    if (!feind) {
      u.cd = Math.max(0, u.cd - s);
      if (u.ziel && (u.ziel.art === "gehen" || u.ziel.art === "gebiet")) {
        if (laufeZu(karte, themen, z, u, u.ziel, s, d.tempo, true) || dist(u, u.ziel) < 0.05) {
          // Gebiets-Angriff endet erst, wenn dort kein Verteidiger mehr lebt
          if (!(u.ziel.art === "gebiet" && u.ziel.gid && verteidiger(z, u.ziel.gid).length)) {
            // Lager geräumt, aber du stehst noch draußen → einmarschieren (zum Erobern muss man im Gebiet stehen)
            const rein = u.ziel.art === "gebiet" && u.ziel.gid && gebietIdVon(karte, u) !== u.ziel.gid;
            u.ziel = rein ? nachDemZiel(karte, z, themen, u, false) : null;
          }
          u.pose = "stehen";
        }
      } else if (u.posten && !u.ziel && u.seite === "spieler") {   // nach dem Alarm zurück auf den Posten
        if (laufeZu(karte, themen, z, u, u.posten, s, d.tempo, true) || dist(u, u.posten) < 0.3) { u.posten = null; u.pose = "stehen"; u.pfad = []; }
      } else if (!d.stationaer && streifGebiet(z, u)) {
        const gid = streifGebiet(z, u);
        streifen(karte, themen, z, u, s, d.tempo, gid, u.wache && u.heim === gid ? lagerMitte(u) : gebietMitte(karte, gid));
      } else if (u.wache && dist(u, u.wache) > 0.3 && !d.stationaer) {
        laufeZu(karte, themen, z, u, u.wache, s, d.tempo);
      } else { u.pose = "stehen"; u.pfad = []; }
    }
    // Jarl-Heilung: wirkt auch im Kampf, über die Dauer verteilt
    const lp0 = u.lp;
    if (u.heilen && u.heilen.bis > a.zeit) u.lp = Math.min(d.lp, u.lp + u.heilen.rate * s);
    // Heilen außerhalb des Kampfes
    if (a.zeit - u.imKampf > R.kampfpause_s) {
      const gi = karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)];
      const eigen = gi >= 0 && z.besitz[karte.gebiete[gi].id] === "spieler";
      const rate = u.seite === "spieler" ? (eigen ? R.heilen_eigen_s : 0) : (u.wache && dist(u, lagerMitte(u)) <= R.leine) || (z.gegner && gi >= 0 && fraktion(u) === "raben" && z.besitz[karte.gebiete[gi].id] === "gegner") ? R.heilen_wache_s : 0;   // Freies Spiel: sein Heer erholt sich daheim
      if (rate) u.lp = Math.min(d.lp, u.lp + rate * s);
    }
    if (u.lp > lp0 && u.seite === "spieler") u.heiltBis = a.zeit + 0.7;   // nur Anzeige: „+“ über dem Lebensbalken
  }

  // Einheiten nicht übereinander (sanft auseinanderschieben, nur auf begehbaren Boden)
  const ok = begehbarFn(karte, themen, z);
  // Gegner werden nie über eine Gebietsgrenze geschoben (Grenz-Regel; an den Pässen landeten Wächter bzw. Rabenkrieger sonst
  // im Nachbargebiet – auch in deinem). Deine Einheiten dürfen geschoben werden.
  const gvon = (p) => karte.gebietVon[Math.floor(p.y) * karte.breite + Math.floor(p.x)];
  const darfHin = (u, n) => ok(Math.floor(n.x), Math.floor(n.y)) && (u.seite === "spieler" || gvon(n) === gvon(u));
  const L = a.einheiten;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const p = L[i], q = L[j];
    if (istTurm(p) || istTurm(q)) continue;
    const dx = q.x - p.x, dy = q.y - p.y, dd = Math.hypot(dx, dy);
    if (dd >= 0.38 || dd < 1e-6) continue;
    // Wer geht, wird nicht zurückgeschoben – der Stehende weicht aus (sonst läuft der Gehende ewig auf der Stelle)
    const pg = p.pose === "gehen", qg = q.pose === "gehen";
    const wp = pg && !qg ? 0 : !pg && qg ? 1 : 0.5, k = (0.38 - dd) / dd;
    const pn = { x: p.x - dx * k * wp, y: p.y - dy * k * wp }, qn = { x: q.x + dx * k * (1 - wp), y: q.y + dy * k * (1 - wp) };
    if (darfHin(p, pn)) { p.x = pn.x; p.y = pn.y; }
    if (darfHin(q, qn)) { q.x = qn.x; q.y = qn.y; }
  }

  // Zurückgebildet: an der Halle angekommen (oder nach 60 s, falls der Weg hakt) → wieder Siedler
  for (const u of L) if (u.zurueck && u.lp > 0) {
    const da = Math.hypot(u.x - u.zurueck.x, u.y - u.zurueck.y) < 0.8, halle = z.bebaut[u.zurueck.gid]?.[u.zurueck.nr]?.typ === "kriegerhalle";
    if (!halle) { u.zurueck = null; continue; }   // Halle weg: bleibt Krieger
    if (da || a.zeit - u.zurueck.seit > 60) {
      u.lp = 0; u.entlassen = true; z.siedler += 1;
      ev.push({ art: "zurueckgebildet", typ: u.typ, gid: u.zurueck.gid, x: u.x, y: u.y });
    }
  }
  // Bosse: Phasen nach Lebenspunkten (Eispanzer, Frostkriecher rufen)
  for (const u of L) if (u.lp > 0) { const d = einheitDef(E, u.typ); if (d?.boss) bossPhasen(karte, themen, z, E, u, d, ev); if (d?.wut) wutPruefen(u, d, ev); }
  // Jarl Hrafnkel stirbt nicht: bei 0 LP bricht er den Kampf ab und flieht (unverwundbar, kein Ziel mehr)
  for (const u of L) if (u.lp <= 0 && !u.flucht && (FLIEHT.has(u.typ) || einheitDef(E, u.typ)?.flieht)) fluchtBeginn(karte, themen, z, E, u, ev);
  // Gefallene
  for (const u of L) if (u.lp <= 0) {
    if (u.entlassen) continue;   // zurückgebildet, nicht gefallen
    if (istLandwehr(u)) { siedlerGefallen(z, u, ev); continue; }
    ev.push({ art: "tot", id: u.id, typ: u.typ, seite: u.seite, x: u.x, y: u.y, blick: u.blick });
    if (u.typ === "jarl") { a.jarlRueckkehr = einheitDef(E, "jarl").rueckkehr || 45; ev.push({ art: "jarlGefallen", rueckkehr: a.jarlRueckkehr }); }
    if (u.turm && z.bebaut[u.turm.gid]?.[u.turm.nr]?.typ === "wachturm") { z.bebaut[u.turm.gid][u.turm.nr] = null; ev.push({ art: "turmZerstoert", gid: u.turm.gid, nr: u.turm.nr, x: u.x, y: u.y }); }
  }
  a.einheiten = L.filter((u) => u.lp > 0);
  for (const u of a.einheiten) if (u.ziel?.art === "angriff" && !a.einheiten.some((v) => v.id === u.ziel.id)) {
    u.ziel = nachDemZiel(karte, z, themen, u, verteidiger(z, u.ziel.gid).length > 0);
  }

  // Wächter-Lager geräumt und eine eigene Einheit steht darin → „befreit“ (Meldung); erobert wird über den Zähler
  for (const g of karte.gebiete) {
    const e = g.eroberung, b = z.besitz[g.id];
    if (b === "spieler" || b === "gegner" || a.befreit[g.id] || !e || !(e.art === "waechter" || e.art === "angriff")) continue;
    if (verteidiger(z, g.id).length === 0 && einheitenIm(karte, z, g.id, (u) => u.seite === "spieler" && !istTurm(u) && !istLandwehr(u)).length) {
      a.befreit[g.id] = true; ev.push({ art: "befreit", gid: g.id });
    }
  }
  eroberungTakt(karte, z, E, s, ev);
}

// ---------- Eroberung (beide Seiten) ----------
// Wer ein Gebiet erobern will (du oder der Rabenclan), muss darin erobern_s (30 s) stehen, OHNE dass ein Gegner
// im Gebiet ist. Kommt ein Gegner hinein (Einheit, Wachturm, Frost …), steht der Zähler, bis er besiegt ist;
// sind keine Eroberer mehr da (gefallen/abgezogen), läuft er zurück bis 0. Solange ein Zähler läuft, arbeiten
// die Bürger im Gebiet nicht (siehe wirtschaft.js / bewohner.js / ki.js) – egal, in welche Richtung es geht.
// Voraussetzungen: Lager-Verteidiger besiegt; du: Gebiet grenzt an dein Land (neutral nur Wächter-/Festungsgebiete);
// Rabenclan: grenzt an sein Land, nicht dein Langhaus-Gebiet, neutral nur Wächtergebiete (Güter kauft er).
// Zustand: z.eroberung[gid] = { von: "spieler" | "raben", t, pause?, zurueck? }
export const erobernDauer = (E) => E.regeln?.erobern_s ?? 30;
// Eroberer: deine Einheiten (ohne Türme/Aufgebot), der Rabenclan, und Frost-Überfälle (nur fürs Langhaus-Gebiet)
function istEroberer(u) { return u.lp > 0 && !istTurm(u) && !istLandwehr(u) && (fraktion(u) === "spieler" || fraktion(u) === "raben" || u.rolle === "ueberfall" || u.rolle === "eroberer"); }
// Frost-Eroberungszüge (Heerfahrt 2) zählen als eigene Partei „frost“ – sonst könnte jeder Überfall, der durch ein leeres
// Gebiet zieht, es versehentlich besetzen
const eroberungsPartei = (u) => (u.rolle === "eroberer" ? "frost" : fraktion(u));
// Frostland (Heerfahrt 2): vom Frost besetzte Gebiete (gid-Liste in z.ki.frost.land)
export const istFrostland = (z, gid) => !!z.ki?.frost?.land?.includes(gid);
// Kann der Frost dieses Gebiet besetzen? (für die KI-Zielwahl des Vormarschs)
export const frostKannBesetzen = (karte, z, gid) => eroberbar(karte, z, gid, "frost");
function eroberbar(karte, z, gid, F) {
  const g = gebietNachId(karte, gid), b = z.besitz[gid], e = g.eroberung;
  if (b === "gesperrt" || e?.art === "story" || verteidiger(z, gid).length) return false;
  if (F === "spieler") {
    // Frostland (auch dein früheres Land) holst du zurück, sobald seine Frost-Wächter besiegt sind
    if (b === "spieler" || (b === "neutral" && !istFrostland(z, gid) && !(e && (e.art === "waechter" || e.art === "angriff")))) return false;
    return grenztAnEigenes(karte, z, gid);
  }
  const lh = gid === langhausGebietId(karte, z);
  // Frost-Eroberung (Heerfahrt 2): leere neutrale Gebiete oder deine – nie das Langhaus-Gebiet –, angrenzend an Frostland
  if (F === "frost") return !lh && !istFrostland(z, gid) && (b === "spieler" || (b === "neutral" && !(e && (e.art === "waechter" || e.art === "angriff"))))
    && g.nachbarn.some((nb) => fraktionsLand(karte, z, true).has(gebietNachId(karte, nb)?.index));
  if (F === "wild") return lh && b === "spieler";   // Frost-Überfall kann dein Langhaus-Gebiet überrennen (Niederlage)
  if (b === "gegner") return false;
  if (lh) return b === "spieler" && !z.gegner;   // Rabenclan: auch dein Langhaus-Gebiet (Niederlage) – im Freien Spiel nie
  if (b === "neutral" && !(e && e.art === "waechter")) return false;
  return g.nachbarn.some((nb) => z.besitz[nb] === "gegner");
}
function eroberungTakt(karte, z, E, s, ev) {
  const ero = z.eroberung || (z.eroberung = {}), dauer = erobernDauer(E);
  // Wer steht wo? je Gebiet: Eroberer je Fraktion und alle Anwesenden je Fraktion (auch Türme, Aufgebot, Monster)
  const da = new Map();
  for (const u of z.armee.einheiten) {
    if (u.lp <= 0 || u.flucht) continue;
    const gid = gebietIdVon(karte, u);
    if (!gid) continue;
    const m = da.get(gid) || { ero: {}, alle: {} }, f = eroberungsPartei(u);
    m.alle[f] = (m.alle[f] || 0) + 1;
    if (istEroberer(u)) m.ero[f] = (m.ero[f] || 0) + 1;
    da.set(gid, m);
  }
  const feindeFuer = (m, F) => Object.entries(m.alle).some(([f, n]) => f !== F && n > 0);
  const name = (gid) => gebietNachId(karte, gid).name;
  for (const g of karte.gebiete) {
    const m = da.get(g.id) || { ero: {}, alle: {} };
    let e = ero[g.id];
    if (e && (z.besitz[g.id] === (e.von === "spieler" ? "spieler" : "gegner") || (e.von === "wild" && z.besitz[g.id] !== "spieler")
      || (e.von === "spieler" && z.besitz[g.id] === "spieler") || (e.von === "frost" && istFrostland(z, g.id)))) { delete ero[g.id]; e = null; }
    if (!e) {
      if (z.ki?.uebernahmen?.includes(g.id)) continue;   // gerade gewonnen, die KI übernimmt im nächsten Takt
      for (const F of ["spieler", "raben", "wild", "frost"]) if (m.ero[F] && !feindeFuer(m, F) && eroberbar(karte, z, g.id, F)) {
        ero[g.id] = { von: F, t: 0 };
        ev.push({ art: "eroberungStart", gid: g.id, name: name(g.id), von: F, dauer });
        break;
      }
      continue;
    }
    const drin = (m.ero[e.von] || 0) > 0, feinde = feindeFuer(m, e.von);
    e.pause = drin && feinde; e.zurueck = !drin;
    if (drin && !feinde) {
      e.t += s;
      if (e.t >= dauer - 1e-9) { delete ero[g.id]; eroberungFertig(karte, z, g, e.von, ev); }
    } else if (!drin) {
      e.t -= s;
      if (e.t <= 1e-9) { delete ero[g.id]; ev.push({ art: "eroberungAbgebrochen", gid: g.id, name: name(g.id), von: e.von }); }
    }
  }
}
function eroberungFertig(karte, z, g, von, ev) {
  if (von === "frost") { frostBesetzt(karte, z, g, ev); return; }
  if (von === "spieler") {
    if (istFrostland(z, g.id)) {   // Frostland zurückerobert: deine eingefrorenen Gebäude tauen auf
      z.ki.frost.land = z.ki.frost.land.filter((x) => x !== g.id);
      let n = 0;
      for (const b of z.bebaut[g.id] || []) if (b?.eingefroren) { delete b.eingefroren; n++; }
      ev.push({ art: "frostAufgetaut", gid: g.id, name: g.name, gebaeude: n });
    }
    z.besitz[g.id] = "spieler";
    const alt = z.ki?.bebaut?.[g.id] || [];
    if (z.ki?.bebaut?.[g.id]) z.ki.bebaut[g.id] = alt.map(() => null);   // Gebäude des Gegners (auch Lager-Bauten) zerstört
    ev.push({ art: "erobert", gid: g.id, name: g.name });
    if (alt.some((b) => b?.typ === "eishoehle")) ev.push({ art: "eishoehleZerstoert", gid: g.id, name: g.name });
    return;
  }
  const lh = z.besitz[g.id] === "spieler" && (z.bebaut[g.id] || []).some((b) => b?.typ === "langhaus");
  if (lh) { z.verloren = { von: von === "wild" ? "frost" : "raben", gid: g.id }; ev.push({ art: "langhausVerloren", gid: g.id, name: g.name, von: z.verloren.von }); }
  if (von === "wild") {   // Frost besetzt nicht – das Gebiet ist verwüstet: Gebäude zerstört, niemandes Land
    z.bebaut[g.id] = z.bebaut[g.id].map(() => null); z.besitz[g.id] = "neutral";
    ev.push({ art: "eroberungFertig", gid: g.id, name: g.name, von });
    return;
  }
  // Rabenclan: die eigentliche Übernahme (Besatzung, deine Gebäude zerstört, Meldung) macht ki.js
  if (z.ki) (z.ki.uebernahmen || (z.ki.uebernahmen = [])).push(g.id);
  else { if (z.besitz[g.id] === "spieler") z.bebaut[g.id] = z.bebaut[g.id].map(() => null); z.besitz[g.id] = "gegner"; }
  ev.push({ art: "eroberungFertig", gid: g.id, name: g.name, von });
}

// Frost besetzt ein Gebiet (Heerfahrt 2): es wird Frostland – niemandes Besitz, die Eroberer bleiben als Wächter,
// deine Gebäude dort frieren ein (keine Produktion, Arbeiter gehen heim), bis du es zurückeroberst.
function frostBesetzt(karte, z, g, ev) {
  const warDeins = z.besitz[g.id] === "spieler";
  let n = 0;
  for (const b of z.bebaut[g.id] || []) if (b) { b.eingefroren = true; b.arbeiter = 0; b.weg = 0; if (b.ausbildung) b.ausbildung = []; n++; }
  z.besitz[g.id] = "neutral";
  const f = z.ki.frost;
  (f.land || (f.land = [])).push(g.id);
  for (const u of z.armee.einheiten) if (u.rolle === "eroberer" && u.lp > 0 && gebietIdVon(karte, u) === g.id) {
    u.rolle = "wache"; u.heim = g.id; u.wache = { x: u.x, y: u.y }; u.ziel = null; u.pfad = [];
  }
  if (f.ezug) f.ezug = null;
  ev.push({ art: "frostBesetzt", gid: g.id, name: g.name, warDeins, eingefroren: n });
}

// Angriffsziel gefallen: gehörte es zu einem Lager, weiter die übrigen Verteidiger angreifen; war es der letzte,
// ins Gebiet einmarschieren (zur Mitte) – zum Erobern muss man IM Gebiet stehen (der letzte Wächter fällt
// beim Umherstreifen u. U. knapp hinter der Grenze).
function nachDemZiel(karte, z, themen, u, nochVerteidiger) {
  const gid = u.ziel?.gid;
  if (!gid || u.seite !== "spieler") return gid && nochVerteidiger ? { art: "gebiet", gid, x: u.x, y: u.y } : null;
  if (nochVerteidiger) return { art: "gebiet", gid, x: u.x, y: u.y };
  if (z.besitz[gid] === "spieler") return null;
  const m = gebietMitte(karte, gid);
  const p = naechsteBegehbare(karte.breite, karte.hoehe, begehbarFn(karte, themen, z), m.x, m.y, 4) || m;
  u.pfad = []; u.pfadAlter = 99;
  return { art: "gehen", x: p.x + (hash2(u.id, 1, 9) - 0.5) * 1.2, y: p.y + (hash2(u.id, 2, 9) - 0.5) * 1.2, gid };
}

// ---------- Jarl-Fähigkeiten (Etappe 5, freigeschaltet über Clan-Ruhm) ----------
// f = Eintrag aus kampagne.json „faehigkeiten“ ({ id, radius, dauer_s, staerke, abklingen_s }).
// Abklingzeit in z.armee.faehig[id] (Armee-Zeit, ab der sie wieder bereit ist).
export function faehigkeitRestS(z, f) { const a = z.armee; return Math.max(0, (a?.faehig?.[f.id] ?? 0) - (a?.zeit || 0)); }
export function faehigkeitNutzen(z, E, f) {
  const a = z.armee, j = a?.einheiten.find((u) => u.typ === "jarl" && u.lp > 0);
  if (!j) return { ok: false, grund: tt("Der Jarl ist nicht auf dem Feld", "The Jarl is not on the field") };
  if (faehigkeitRestS(z, f) > 0) return { ok: false, grund: tt("Noch nicht wieder bereit (", "Not ready yet (") + Math.ceil(faehigkeitRestS(z, f)) + " s)" };
  (a.faehig || (a.faehig = {}))[f.id] = a.zeit + f.abklingen_s;
  const wer = a.einheiten.filter((u) => u.seite === "spieler" && !istTurm(u) && u.lp > 0 && dist(u, j) <= f.radius);
  for (const u of wer) {
    if (f.id === "schlachtruf") u.schlachtruf = { bis: a.zeit + f.dauer_s, staerke: f.staerke };
    else if (f.id === "heilung") u.heilen = { bis: a.zeit + f.dauer_s, rate: ((einheitDef(E, u.typ)?.lp || 50) * f.staerke) / f.dauer_s };
  }
  return { ok: true, anzahl: wer.length, x: j.x, y: j.y };
}

// ---------- Aufgebot: Siedler wehren Frost-Überfälle ab ----------
// Kommen Frostkriecher (Überfall-Trupp) in ein Gebiet von dir, lassen die Arbeiter dort ihre Arbeit fallen und
// stürzen sich mit ihrem Werkzeug auf sie (Holzfäller Axt, Steinmetz/Bergmann Spitzhacke, Bauern Hacke,
// Jäger Bogen, sonst Hammer) – schwächer als Krieger. Im Langhaus-Gebiet ziehen auch die freien Siedler mit.
// Ihre Gebäude arbeiten so lange nicht (g.weg = Arbeiter im Aufgebot). Ist aufgebot_ruhe_s (5 s) kein Räuber
// mehr in deinem Land, gehen sie zurück an die Arbeit. Fällt einer, ist der Siedler tot.
const WAFFE = { holzfaeller: "axt", jaeger: "bogen", steinmetz: "spitzhacke", mine: "spitzhacke", hof: "hacke", getreidefarm: "hacke" };
function gebietIdVon(karte, u) { const gi = karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)]; return gi >= 0 ? karte.gebiete[gi].id : null; }
function langhausGebietId(karte, z) {
  for (const g of karte.gebiete) if ((z.bebaut[g.id] || []).some((b) => b?.typ === "langhaus")) return g.id;
  return null;
}
function herkunftsGebaeude(z, u) {
  const h = u.herkunft;
  if (!h || h.frei) return null;
  const b = z.bebaut[h.gid]?.[h.nr];
  return b && b.typ === h.typ ? b : null;
}
function aufgebotTakt(karte, z, E, themen, s, ev) {
  const a = z.armee, R = E.regeln, ruheS = R.aufgebot_ruhe_s ?? 5;
  const st = a.aufgebot || (a.aufgebot = { gerufen: {}, ruhe: 0 });
  if (a.rueckkehr?.length) a.rueckkehr = a.rueckkehr.filter((p) => a.zeit - p.zeit < 10);
  const eigen = (u) => { const g = gebietIdVon(karte, u); return g && z.besitz[g] === "spieler" ? g : null; };
  // jeder Gegner in deinem Land löst das Aufgebot aus (Frost-Überfall, Rabenkrieger …), nicht aber Türme
  const raeuber = a.einheiten.filter((u) => u.lp > 0 && !u.flucht && u.seite !== "spieler" && !istTurm(u) && eigen(u));
  let lw = a.einheiten.filter((u) => istLandwehr(u) && u.lp > 0);
  if (raeuber.length) {
    st.ruhe = 0;
    for (const gid of new Set(raeuber.map(eigen))) {
      if (st.gerufen[gid]) continue;
      st.gerufen[gid] = true;
      const g = gebietNachId(karte, gid);
      let n = 0;
      (z.bebaut[gid] || []).forEach((b, nr) => {
        if (!b || b.stufe < 1 || b.bau || b.abriss) return;
        const da = (b.arbeiter || 0) - (b.weg || 0);
        for (let i = 0; i < da; i++) {
          const w = WAFFE[b.typ] || "hammer";
          neueEinheit(a, E, w === "bogen" ? "landwehr_bogen" : "landwehr", vorDemHaus(karte, themen, g.bauplaetze[nr], z),
            { rolle: "landwehr", werkzeug: w, kleid: (a.id * 5) % 8, herkunft: { gid, nr, typ: b.typ } });
          b.weg = (b.weg || 0) + 1; n++;
        }
      });
      if (gid === langhausGebietId(karte, z)) {
        const frei = freieSiedler(z), p = langhausPlatz(karte, z);
        for (let i = 0; i < frei; i++) { neueEinheit(a, E, "landwehr", vorDemHaus(karte, themen, p, z), { rolle: "landwehr", werkzeug: "hammer", kleid: (a.id * 5) % 8, herkunft: { frei: true } }); n++; }
      }
      if (n) ev.push({ art: "aufgebot", gid, name: g.name, anzahl: n });
    }
    lw = a.einheiten.filter((u) => istLandwehr(u) && u.lp > 0);
    const ids = new Set(raeuber.map((v) => v.id));
    for (const u of lw) {
      if (u.heimkehr) { u.heimkehr = false; u.ziel = null; u.pfad = []; }
      if (u.ziel?.art === "angriff" && ids.has(u.ziel.id)) continue;
      // auf den nächsten Räuber in deinem Land stürzen (nicht über die Grenze hinaus verfolgen)
      let best = null, bd = Infinity;
      for (const v of raeuber) { const d = dist(u, v); if (d < bd) { bd = d; best = v; } }
      u.ziel = { art: "angriff", id: best.id }; u.pfad = []; u.pfadAlter = 99;
    }
    return;
  }
  if (!lw.length) { st.ruhe = 0; st.gerufen = {}; return; }
  st.ruhe += s;
  for (const u of lw) if (u.ziel?.art === "angriff") { u.ziel = null; u.pfad = []; }
  if (st.ruhe < ruheS) return;
  st.gerufen = {};
  // zurück an die Arbeit: zum eigenen Gebäude (freie Siedler zum Langhaus), dort wieder Siedler
  let zurueck = 0;
  for (const u of lw) {
    const b = herkunftsGebaeude(z, u), g = b ? gebietNachId(karte, u.herkunft.gid) : null;
    const p = b ? g.bauplaetze[u.herkunft.nr] : langhausPlatz(karte, z);
    const heim = { x: p.x + 1.5, y: p.y + 1.5 };
    if (!u.heimkehr) { u.heimkehr = true; u.heimAlter = 0; u.ziel = { art: "gehen", x: heim.x, y: heim.y }; u.pfad = []; u.pfadAlter = 99; }
    u.heimAlter += s;
    if (!u.ziel || dist(u, heim) < 0.7 || u.heimAlter > 40) {
      if (b) b.weg = Math.max(0, (b.weg || 0) - 1);
      (a.rueckkehr || (a.rueckkehr = [])).push({ x: u.x, y: u.y, zeit: a.zeit });
      u.entlassen = true; zurueck++;
    }
  }
  if (zurueck) { a.einheiten = a.einheiten.filter((u) => !u.entlassen); ev.push({ art: "aufgebotZurueck", anzahl: zurueck, rest: a.einheiten.filter(istLandwehr).length }); }
}
function siedlerGefallen(z, u, ev) {
  z.siedler = Math.max(0, (z.siedler || 0) - 1);
  const b = herkunftsGebaeude(z, u);
  if (b) { b.weg = Math.max(0, (b.weg || 0) - 1); b.arbeiter = Math.max(0, (b.arbeiter || 0) - 1); }
  ev.push({ art: "siedlerGefallen", id: u.id, x: u.x, y: u.y, blick: u.blick, werkzeug: u.werkzeug, kleid: u.kleid });
}

// ---------- Umherstreifen ----------
// In welchem Gebiet streift eine Gegner-Einheit ohne Auftrag umher? Wächter/Besatzung in ihrem Heim-Gebiet,
// das Heer des Rabenclans an seinem Stammsitz. Überfall-Trupps (Frost) haben immer ein Ziel und streifen nicht.
function streifGebiet(z, u) {
  if (u.seite !== "gegner" || u.ziel) return null;
  if (u.heim) return u.heim;
  if (u.rolle === "heer" && z.ki?.raben?.heim) return z.ki.raben.feldzug ? null : z.ki.raben.heim;   // im Feldzug: Stellung halten
  return null;
}
function gebietMitte(karte, gid) { const g = gebietNachId(karte, gid); return { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 }; }
// Ein Schritt Umherstreifen: kurz stehen bleiben, dann einen zufälligen (deterministischen) begehbaren Punkt
// im selben Gebiet nahe der Mitte ansteuern – gemächlich, nicht im Laufschritt.
function streifen(karte, themen, z, u, s, tempo, gid, mitte) {
  const st = u.streif || (u.streif = { n: 0, warte: 1 + hash2(u.id * 31 + 7, 0, 3) * 4, ziel: null });
  if (!st.ziel && st.warte > 0) { st.warte -= s; u.pose = "stehen"; u.pfad = []; u.endpunkt = null; return; }
  if (!st.ziel) {
    // Ziel aus den begehbaren Feldern des eigenen Gebiets im Umkreis (nicht blind würfeln – auf Fels-Gebieten
    // fielen sonst die meisten Ziele weg und alle blieben an der Fahne stehen)
    const ok = begehbarFn(karte, themen, z), gi = karte.index.get(gid), B = karte.breite, saat = u.id * 31 + 7;
    const felder = [];
    const R = Math.ceil(STREIF_RADIUS);
    for (let ty = Math.floor(mitte.y) - R; ty <= Math.floor(mitte.y) + R; ty++) for (let tx = Math.floor(mitte.x) - R; tx <= Math.floor(mitte.x) + R; tx++) {
      if (Math.hypot(tx + 0.5 - mitte.x, ty + 0.5 - mitte.y) > STREIF_RADIUS || !ok(tx, ty) || karte.gebietVon[ty * B + tx] !== gi) continue;
      if (Math.hypot(tx + 0.5 - u.x, ty + 0.5 - u.y) < 1.2) continue;   // nicht nur einen Schritt weit
      felder.push([tx, ty]);
    }
    // Der Weg bleibt im eigenen Gebiet (sonst kürzen Wächter durch das Land des Spielers ab – gemeldet in M6:
    // Frostkriecher der Kupferkuppe liefen kurz durch den Nebelwald). Steht er schon draußen, darf er frei zurück.
    const drin = karte.gebietVon[Math.floor(u.y) * B + Math.floor(u.x)] === gi;
    const wegOk = drin ? (x, y) => ok(x, y) && karte.gebietVon[y * B + x] === gi : ok;
    for (let v = 0; v < 4 && !st.ziel && felder.length; v++) {
      st.n++;
      const [tx, ty] = felder[Math.floor(hash2(saat, st.n, 1) * felder.length) % felder.length];
      const x = tx + 0.2 + hash2(saat, st.n, 2) * 0.6, y = ty + 0.2 + hash2(saat, st.n, 4) * 0.6;
      const p = findePfadGitter(B, karte.hoehe, wegOk, u, { x, y }, 400);
      if (!p) continue;
      st.ziel = { x, y }; u.pfad = p; u.endpunkt = { x, y };
    }
    if (!st.ziel) { st.warte = 2; u.pose = "stehen"; return; }
  }
  u.pose = "gehen"; u.schlendern = true;
  if (bewege(u, s, tempo * STREIF_TEMPO)) {
    st.ziel = null; st.warte = 3 + hash2(u.id * 31 + 7, st.n, 3) * 7; u.pose = "stehen"; u.schlendern = false;
    return;
  }
  // festgelaufen (z. B. an einem anderen Wächter)? Nach 2 s ein neues Ziel suchen
  if (!st.fort || Math.hypot(u.x - st.fort.x, u.y - st.fort.y) > 0.15) st.fort = { x: u.x, y: u.y, t: 0 };
  else if ((st.fort.t += s) > 2) { st.ziel = null; st.fort = null; st.warte = 0.5; u.pfad = []; u.endpunkt = null; u.pose = "stehen"; u.schlendern = false; }
}

// Turm-Einheiten mit den fertigen Wachtürmen des Spielers abgleichen
function turmAbgleich(karte, z, E, a) {
  const soll = new Map();
  for (const g of karte.gebiete) {
    if (z.besitz[g.id] !== "spieler") continue;
    (z.bebaut[g.id] || []).forEach((b, nr) => {
      if (b && b.typ === "wachturm" && b.stufe >= 1 && !b.bau && !b.abriss) soll.set(g.id + "/" + nr, { gid: g.id, nr, typ: b.stufe >= 2 ? "turm2" : "turm", p: g.bauplaetze[nr] });
    });
  }
  const da = new Map(a.einheiten.filter(istTurm).map((u) => [u.turm.gid + "/" + u.turm.nr, u]));
  a.einheiten = a.einheiten.filter((u) => !istTurm(u) || (soll.has(u.turm.gid + "/" + u.turm.nr) && soll.get(u.turm.gid + "/" + u.turm.nr).typ === u.typ));
  for (const [k, t] of soll) {
    const alt = da.get(k);
    if (alt && alt.typ === t.typ) continue;
    neueEinheit(a, E, t.typ, { x: t.p.x + 0.5, y: t.p.y + 0.5 }, { turm: { gid: t.gid, nr: t.nr } });
  }
}
