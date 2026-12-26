// Wirtschaft der Heerfahrt (Etappe 2) – reine Logik, kennt keine Darstellung.
//
// Zustand (serialisierbar, wird hier direkt verändert):
//   besitz {gebietId: spieler|neutral|gegner|gesperrt}
//   bebaut {gebietId: [null | Gebaeude]}   Gebaeude = { typ, stufe, arbeiter, bezahlt, bau: null | { ziel, rest, dauer } }
//     (+ Schmelze: schmelz { ware, fort }, zuletzt; Schmiede: schmieden { stufe, rest, dauer } – siehe Erz-Kette)
//   lager {holz, stein, nahrung, silber, …}, siedler, vorrat {gebietId: {rohstoff: menge}},
//   freigeschaltet {typ: maxStufe}, zeit, wachstum, hunger
// Regeln (Gebäudewerte, Verbrauch, Wachstum) kommen aus src/daten/gebaeude.json (= D).
//
// Grundsätze: Die Mission schaltet frei, WELCHE Gebäude es gibt und bis zu WELCHER Stufe.
// In jeder Mission baut man neu: erst Stufe 1, dann mit Rohstoffen (v. a. Stein) ausbauen.

import { startZustand, gebietNachId, grenztAnEigenes } from "./gebietskarte.js";
import { bonusFuer, eignung } from "./standort.js";
import { t, tx, istEnglisch } from "../sprache.js";
import { fortschritt, zielText, angepasst } from "./aufstieg.js";

export const ZUSTAND_VERSION = 1;

// ---------- Nachschlagen ----------
export function gebaeudeDef(D, typ) { return D.gebaeude[typ] || null; }
export function stufeDef(D, typ, stufe) { const d = gebaeudeDef(D, typ); return d && stufe >= 1 ? d.stufen[stufe - 1] || null : null; }
export function maxStufe(z, D, typ) {
  const d = gebaeudeDef(D, typ);
  return d ? Math.min(d.stufen.length, z.freigeschaltet[typ] || 0) : 0;
}
const runde = (x) => Math.round(x * 100) / 100;
// Welche Rohstoffe kann man mit dem, was freigeschaltet ist, überhaupt gewinnen? Holz, Nahrung, Silber immer;
// sonst nur, was ein freigeschaltetes Gebäude abbaut oder herstellt (Steinbruch → Stein, Mine → Erze, Fischer → Fisch,
// Schmelze → Barren). Was nicht nutzbar ist, zeigt die Oberfläche in einer Mission gar nicht erst an.
// Welche Rohstoffe stehen in der Leiste? Grundrohstoffe (sofern in der Mission nutzbar), dazu alles, was im Lager liegt
// (ab 1) – und (Wunsch 14.12.2026) alles, was gerade gefördert wird (Zuwachs > 0), auch wenn noch kein ganzes Stück da
// ist: Sobald die Mine arbeitet, stehen Kupfer, Zinn und Eisen gleich oben. bilanz = bilanzProMinute.
export function leistenRohstoffe(z, D, bilanz) {
  const nutzbar = nutzbareRohstoffe(z, D);
  const ids = ["holz", "stein", "nahrung", "silber"].filter((id) => nutzbar.has(id));
  for (const id of Object.keys(z.lager)) if (!ids.includes(id) && (z.lager[id] || 0) >= 1) ids.push(id);
  for (const id of Object.keys(bilanz || {})) if (!ids.includes(id) && bilanz[id] > 1e-6) ids.push(id);
  // Zutaten arbeitender Schmelzen/Köhlereien bleiben sichtbar, auch bei leerem Lager – sonst verschwand z. B. Kupfererz,
  // sobald die Schmelze jedes Stück sofort verbrauchte, und man sah nicht, worauf sie wartet (Meldung 18.12.2026)
  for (const id of aktiveZutaten(z, D).alle) if (!ids.includes(id) && nutzbar.has(id)) ids.push(id);
  return ids;
}
// Zutaten, die eine arbeitende Schmelze/Köhlerei gerade braucht (alle) und von denen weniger als ein Rezept im Lager
// liegt (knapp: sie wartet auf Nachschub bzw. verbraucht jedes Stück sofort)
export function aktiveZutaten(z, D) {
  const alle = new Set(), knapp = new Set();
  for (const { g } of alleGebaeude(z)) {
    const d = gebaeudeDef(D, g.typ);
    if (!d?.rezepte || !(g.stufe >= 1) || g.bau || g.abriss || !(g.arbeiter > 0)) continue;
    const rz = schmelzRezepte(D, g.typ, g.stufe);
    const aktiv = mehrereRezepte(D, g) ? schmelzLinien(z, D, g).filter((l) => l.arbeiter > 0).map((l) => l.ware) : rz.map((r) => r.ware);
    for (const r of rz) if (aktiv.includes(r.ware)) for (const [id, n] of Object.entries(r.zutaten)) {
      alle.add(id);
      if ((z.lager[id] || 0) + 1e-9 < n) knapp.add(id);
    }
  }
  return { alle, knapp };
}
export function nutzbareRohstoffe(z, D) {
  const s = new Set(["holz", "nahrung", "silber"]);
  for (const [typ, d] of Object.entries(D.gebaeude || {})) {
    const max = maxStufe(z, D, typ);
    if (z.aufstieg) for (const id of d.rohstoff || []) s.add(id);   // Aufstieg: alles lässt sich noch freischalten – Erz muss man suchen können, bevor die Mine frei ist
    if (max < 1) continue;
    for (const id of d.rohstoff || []) s.add(id);
    if (d.ertrag_umgebung) s.add(d.ertrag_umgebung);
    if (d.umgebung?.art === "wasser") s.add("fisch");
    for (let i = 0; i < max; i++) for (const w of d.stufen[i]?.stellt_her || []) s.add(w);
  }
  for (const [id, n] of Object.entries(z.lager || {})) if (n >= 1) s.add(id);   // was schon im Lager liegt, bleibt sichtbar
  return s;
}

export function alleGebaeude(z) {
  const out = [];
  for (const gid of Object.keys(z.bebaut)) z.bebaut[gid].forEach((g, nr) => { if (g) out.push({ gid, nr, g }); });
  return out;
}
// Werte, die ein Gebäude gerade liefert (während eines Ausbaus: die alte Stufe; während Neubau: nichts)
// Während des Abrisses liefert ein Gebäude nichts mehr (keine Wohnplätze, kein Lager, keine Arbeit)
// Eingefroren (Frostland, Heerfahrt 2): steht still – keine Wohnplätze, kein Lager, keine Arbeiter
function wirksam(D, g) { return g.stufe >= 1 && !g.abriss && !g.eingefroren ? stufeDef(D, g.typ, g.stufe) : null; }

export function wohnplaetze(z, D) { let s = 0; for (const { g } of alleGebaeude(z)) s += wirksam(D, g)?.wohnplaetze || 0; return s; }
export function lagerKapazitaet(z, D) { let s = 0; for (const { g } of alleGebaeude(z)) s += wirksam(D, g)?.lager || 0; return s; }
// Lagerplatz gilt JE WARE (100 Lager = bis zu 100 Holz UND 100 Stein …). So kann eine Ware
// die andere nicht verdrängen (sonst Sackgasse: Stein füllt das Lager, Holz fürs Ausbauen passt nicht).
// Nahrung und Silber haben keine Grenze.
export function istBegrenzt(D, id) { return !(D.regeln.ohne_lagergrenze || []).includes(id); }
export function lagerPlatzFuer(z, D, id) { return istBegrenzt(D, id) ? Math.max(0, lagerKapazitaet(z, D) - (z.lager[id] || 0)) : Infinity; }
// Wie lange, bis fehlende Rohstoffe da sind? (Wunsch 14.12.2026) fehlt = { id: Menge }, bilanz = bilanzProMinute (netto).
// Ergebnis: { sek } = längste Wartezeit (aufgerundet), oder { sek: null, ohne: [ids] } wenn etwas nicht nachwächst
// (Zuwachs ≤ 0), oder { sek: null, zuKlein: [ids] } wenn das Lager für die Menge nicht reicht.
// kosten (optional): dann zählt die GENAUE Restmenge kosten − Lager (das Lager füllt sich stetig, fehlt ist aufgerundet) –
// so zählt die Anzeige sekündlich herunter.
// Satz für Waren, von denen gerade nichts dazukommt. „Nachwachsen“ kann nur Holz (Hinweis Sebastian 25.12.2026: „Eisen wächst nicht nach“ war falsch)
export function ohneZuwachsText(ids, name) {
  const art = (id) => (id === "holz" ? 0 : ["bronze", "eisen", "stahl", "kohle"].includes(id) ? 1 : id === "stein" || id.endsWith("erz") ? 2 : 3);
  const satz = [[t("wächst gerade nicht nach", "is not growing back right now")], [t("wird gerade nicht hergestellt", "is not being made right now"), t("werden gerade nicht hergestellt", "are not being made right now")],
    [t("wird gerade nicht abgebaut", "is not being mined right now"), t("werden gerade nicht abgebaut", "are not being mined right now")], [t("kommt gerade nicht dazu", "is not coming in right now"), t("kommen gerade nicht dazu", "are not coming in right now")]];
  return [0, 1, 2, 3].map((a) => ids.filter((id) => art(id) === a)).map((l, a) => (l.length ? l.map(name).join(t(" und ", " and ")) + " " + satz[a][l.length > 1 ? 1 : 0] : "")).filter(Boolean).join(", ");
}
export function wartezeit(z, D, fehlt, bilanz, kosten) {
  if (kosten) fehlt = Object.fromEntries(Object.keys(fehlt || {}).map((id) => [id, id in kosten ? Math.max(0, kosten[id] - (z.lager[id] || 0)) : fehlt[id]]));
  const ids = Object.keys(fehlt || {}).filter((id) => fehlt[id] > 1e-9);
  if (!ids.length) return { sek: 0 };
  const kap = lagerKapazitaet(z, D);
  const zuKlein = ids.filter((id) => istBegrenzt(D, id) && (z.lager[id] || 0) + fehlt[id] > kap + 1e-9);
  if (zuKlein.length) return { sek: null, zuKlein };
  const ohne = ids.filter((id) => !((bilanz?.[id] || 0) > 1e-6));
  if (ohne.length) return { sek: null, ohne };
  return { sek: Math.ceil(Math.max(...ids.map((id) => (fehlt[id] / bilanz[id]) * 60)) - 1e-9) };
}
export function lagerVoll(z, D, id) { return lagerPlatzFuer(z, D, id) <= 1e-9; }
export function arbeiterBelegt(z) { let s = 0; for (const { g } of alleGebaeude(z)) s += g.arbeiter || 0; return s; }
// Siedler im Aufgebot (Frost-Abwehr, siehe armee.js): ohne Arbeitsplatz ausgezogene zählen nicht als frei
function aufgebotFrei(z) { let n = 0; for (const u of z.armee?.einheiten || []) if (u.rolle === "landwehr" && u.herkunft?.frei) n++; return n; }
// Rekruten: für die Kriegerhalle reservierte Siedler (gehen hinein, werden nach der Ausbildung Krieger)
export function rekruten(z) { let n = 0; for (const { g } of alleGebaeude(z)) if (g.typ === "kriegerhalle") for (const q of g.ausbildung || []) if (q.rekrut) n++; return n; }
export function freieSiedler(z) { return Math.max(0, z.siedler - arbeiterBelegt(z) - aufgebotFrei(z) - rekruten(z)); }
// Arbeiter, die gerade wirklich arbeiten (ohne die im Aufgebot)
export function arbeiterDa(g) { return Math.max(0, (g.arbeiter || 0) - (g.weg || 0)); }

// ---------- Kosten ----------
export function fehlendeKosten(z, kosten) {
  const f = {};
  for (const [id, n] of Object.entries(kosten || {})) if ((z.lager[id] || 0) + 1e-9 < n) f[id] = n - Math.floor(z.lager[id] || 0);
  return f;
}
function kostenText(fehlt, D, namen) {
  return t("Zu wenig ", "Not enough ") + Object.entries(fehlt).map(([id, n]) => (tx(namen?.[id], "name") || id) + t(" (es fehlen " + Math.ceil(n) + ")", " (" + Math.ceil(n) + " missing)")).join(", ");
}
function bezahle(z, kosten) { for (const [id, n] of Object.entries(kosten || {})) z.lager[id] = runde((z.lager[id] || 0) - n); }
function addiere(a, b, f = 1) { for (const [id, n] of Object.entries(b || {})) a[id] = (a[id] || 0) + n * f; return a; }

// ---------- Handelsposten (Heerfahrt 2): Waren ↔ Silber zu festen Preisen ----------
// Daten: gebaeude.handelsposten.handel = { ware: { menge, verkauf (Silber für „menge“ Stück), kauf (Silber für „menge“ Stück) } },
// je Stufe „handelt“ = welche Waren. Eine Mission kann Preise überschreiben (mission.handel → z.handel.preise).
// Gehandelt wird sofort (ein Tipp = ein Bündel), nur mit Händler (1 Arbeiter) und nicht eingefroren.
// hafen: Preis-Bonus des Gebiets (bonus.handel, z. B. Hafenmarkt { verkauf: 1.5, kauf: 0.75 }) – Wunsch 16.12.2026
export function handelsPreise(z, D, typ = "handelsposten", hafen = null) {
  const basis = gebaeudeDef(D, typ)?.handel || {}, eigen = z.handel?.preise || {}, out = {};
  for (const id of new Set([...Object.keys(basis), ...Object.keys(eigen)])) {
    const p = { ...(basis[id] || {}), ...(eigen[id] || {}) };
    if (hafen && p.verkauf != null) p.verkauf = Math.round(p.verkauf * (hafen.verkauf ?? 1));
    if (hafen && p.kauf != null) p.kauf = Math.max(1, Math.round(p.kauf * (hafen.kauf ?? 1)));
    out[id] = p;
  }
  return out;
}
// Hafen-Bonus (null = keiner): nur für den Handelsposten auf dem Kai-Bauplatz eines Hafen-Gebiets (Wunsch 16.12.2026);
// karte darf fehlen (dann ohne Bonus)
export function hafenBonus(karte, gid, nr) {
  const g = karte && gebietNachId(karte, gid);
  return (g?.bonus?.handel && g.bauplaetze[nr]?.kai && g.bonus.handel) || null;
}
export const istKai = (karte, gid, nr) => !!(karte && gebietNachId(karte, gid)?.bauplaetze[nr]?.kai);
export function handelsWaren(z, D, g) { return g ? (stufeDef(D, g.typ, g.stufe)?.handelt || []) : []; }
function postenBereit(z, D, g, d, was) {
  if (!g || !d) return { ok: false, grund: t("Kein Handelsposten", "No Trading Post") };
  if (g.stufe < 1 || g.bau || g.abriss) return { ok: false, grund: t("Der Handelsposten ist nicht bereit", "The Trading Post is not ready") };
  if (g.eingefroren) return { ok: false, grund: t("Eingefroren – erobere das Gebiet zurück", "Frozen over – retake the territory") };
  if (arbeiterDa(g) < 1) return { ok: false, grund: t("Kein Händler da – teile einen Arbeiter zu", "No trader here – assign a worker"), haendler: true };
  return null;
}
export function kannHandeln(z, D, gid, nr, ware, art, namen, karte = null) {
  const g = z.bebaut[gid]?.[nr], d = g && gebaeudeDef(D, g.typ);
  if (!d?.handel) return { ok: false, grund: t("Kein Handelsposten", "No Trading Post") };
  const p = handelsPreise(z, D, g.typ, hafenBonus(karte, gid, nr))[ware];
  if (!p || !p.menge) return { ok: false, grund: t("Wird hier nicht gehandelt", "Not traded here") };
  const kosten = art === "verkauf" ? { [ware]: p.menge } : { silber: p.kauf };
  const erhalt = art === "verkauf" ? { silber: p.verkauf } : { [ware]: p.menge };
  const basis = { ware, art, kosten, erhalt };
  if (!handelsWaren(z, D, g).includes(ware)) return { ...basis, ok: false, gesperrt: true, grund: t("Braucht einen größeren Handelsposten", "Needs a bigger Trading Post") };
  const nicht = postenBereit(z, D, g, d);
  if (nicht) return { ...basis, ...nicht };
  const fehlt = fehlendeKosten(z, kosten);
  if (Object.keys(fehlt).length) return { ...basis, ok: false, fehlt, grund: kostenText(fehlt, D, namen?.ressourcen) };
  for (const [id, n] of Object.entries(erhalt)) if (lagerPlatzFuer(z, D, id) < n - 1e-9) return { ...basis, ok: false, voll: true, grund: t("Kein Platz im Lager für ", "No room in storage for ") + (tx(namen?.ressourcen?.[id], "name") || id) };
  return { ...basis, ok: true };
}
export function handeln(z, D, gid, nr, ware, art, namen, karte = null) {
  const p = kannHandeln(z, D, gid, nr, ware, art, namen, karte);
  if (!p.ok) return p;
  bezahle(z, p.kosten); addiere(z.lager, p.erhalt);
  (z.handel ||= { soeldner: 0 }).geschaefte = (z.handel.geschaefte || 0) + 1;   // für Missionsziele („Handle dreimal“)
  return p;
}
// Söldner (Wunsch 15.12.2026): höchstens „max“ GLEICHZEITIG im Dienst (Grenze aus der Mission, sonst regeln.soeldner_max).
// Fällt einer, darf für Silber ein neuer angeheuert werden. z.handel.soeldner zählt nur noch, wie viele es insgesamt waren.
export function soeldnerStand(z, D) {
  const max = z.handel?.soeldnerMax ?? D.regeln.soeldner_max ?? 4;
  const n = (z.armee?.einheiten || []).filter((u) => u.soeldner && u.seite === "spieler" && u.lp > 0 && !u.verschwunden).length;
  return { n, max, frei: Math.max(0, max - n), gesamt: z.handel?.soeldner || 0 };
}
export function kannAnheuernWirtschaft(z, D, gid, nr, typ, namen) {
  const g = z.bebaut[gid]?.[nr], d = g && gebaeudeDef(D, g.typ);
  if (!d?.soeldner) return { ok: false, grund: t("Kein Handelsposten", "No Trading Post") };
  const kosten = d.soeldner[typ];
  if (!kosten) return { ok: false, grund: t("Diese Truppe gibt es hier nicht", "This troop is not available here") };
  const basis = { typ, kosten };
  if (!(stufeDef(D, g.typ, g.stufe)?.heuert || []).includes(typ)) {
    const ab = d.stufen.findIndex((s) => (s.heuert || []).includes(typ)) + 1;
    return { ...basis, ok: false, gesperrt: true, grund: t("Braucht Handelsposten Stufe ", "Needs Trading Post level ") + (ab || "?") };
  }
  const nicht = postenBereit(z, D, g, d);
  if (nicht) return { ...basis, ...nicht };
  const st = soeldnerStand(z, D);
  if (!st.frei) return { ...basis, ok: false, grenze: true, grund: t("Schon " + st.max + " Söldner im Dienst – fällt einer, kannst du einen neuen anheuern", "Already " + st.max + " mercenaries in service – when one falls, you can hire a new one") };
  const fehlt = fehlendeKosten(z, kosten);
  if (Object.keys(fehlt).length) return { ...basis, ok: false, fehlt, grund: kostenText(fehlt, D, namen?.ressourcen) };
  return { ...basis, ok: true };
}
export function soeldnerBezahlen(z, kosten) { bezahle(z, kosten); (z.handel ||= { soeldner: 0 }).soeldner = (z.handel.soeldner || 0) + 1; }

// ---------- Anlegen / Speichern ----------
export function neueWirtschaft(karte, mission, D) {
  const z = startZustand(karte);
  z.version = ZUSTAND_VERSION;
  z.zeit = 0; z.wachstum = 0; z.hunger = false;
  z.lager = { holz: 0, stein: 0, nahrung: 0, silber: 0, ...(mission.start?.lager || {}) };
  z.siedler = mission.start?.siedler ?? 3;
  z.freigeschaltet = { ...(mission.freigeschaltet || {}) };
  z.winter = !!mission.winter;   // Winter-Mission: Nahrungs-Gebäude liefern weniger (regeln.winter_nahrung_faktor)
  // Handelsposten (Heerfahrt 2): angeheuerte Söldner (Grenze je Mission: soeldner_max), eigene Preise der Mission (handel)
  z.handel = { soeldner: 0, soeldnerMax: mission.soeldner_max ?? null, preise: mission.handel || null };
  z.vorrat = {};
  for (const g of karte.gebiete) z.vorrat[g.id] = { ...g.ressourcen };
  for (const s of mission.start?.gebaeude || []) {
    const st = Math.max(1, s.stufe || 1);
    if (!z.bebaut[s.gebiet] || s.platz >= z.bebaut[s.gebiet].length) throw new Error("Startgebäude auf ungültigem Bauplatz: " + s.gebiet + "/" + s.platz);
    z.bebaut[s.gebiet][s.platz] = { typ: s.typ, stufe: st, arbeiter: s.arbeiter || 0, bezahlt: {}, bau: null };
  }
  return z;
}
export function speichern(z) { return JSON.stringify(z); }
// Lädt einen Spielstand; passt er nicht zur Karte/Version, kommt null zurück (dann neu anfangen).
export function laden(text, karte) {
  try {
    const z = JSON.parse(text);
    if (!z || z.version !== ZUSTAND_VERSION || z.karte !== karte.id) return null;
    for (const g of karte.gebiete) if (!Array.isArray(z.bebaut?.[g.id]) || z.bebaut[g.id].length > g.bauplaetze.length || !z.besitz?.[g.id]) return null;
    // Neue Bauplätze (z. B. der Kai in Häfen, v0.7.80) dürfen alte Spielstände nicht ungültig machen: leere Plätze ergänzen.
    // (Bis v0.7.80 wurde so ein Stand verworfen und die Mission begann neu – gemeldet 16.12.2026, M6 am iPad.)
    for (const g of karte.gebiete) while (z.bebaut[g.id].length < g.bauplaetze.length) z.bebaut[g.id].push(null);
    for (const g of karte.gebiete) { const l = z.ki?.bebaut?.[g.id]; if (Array.isArray(l)) while (l.length < g.bauplaetze.length) l.push(null); }
    return z;
  } catch { return null; }
}

// ---------- Bauen ----------
function rohstoffQuelle(z, d, gid, D) {
  // Gebiet muss den Rohstoff haben (Startwert > 0); bei mehreren (Mine) den mit dem meisten Rest
  if (!d.rohstoff) return null;
  let best = null;
  for (const id of d.rohstoff) {
    const rest = z.vorrat[gid]?.[id];
    if (rest == null) continue;
    if (!best || rest > best.rest) best = { id, rest };
  }
  if (!D || !best || d.rohstoff.length < 2) return best;
  // Förderung mit mehreren Rohstoffen (Mine, mit D aufgerufen): das Erz, von dem im LAGER am wenigsten liegt
  // (bei Gleichstand das mit dem meisten Rest). So kommen Kupfer- und Zinnerz im Wechsel, wie die Schmelze sie
  // braucht – sonst füllte Kupfererz (größerer Vorrat) das Lager, die Mine stünde und Zinn käme nie.
  // Leere Vorräte und Erze mit vollem Lager werden übersprungen; passt keins, bleibt es beim größten Rest
  // (dann meldet die Anzeige „voll“ bzw. „erschöpft“).
  let wahl = null;
  for (const id of d.rohstoff) {
    const rest = z.vorrat[gid]?.[id], ware = d.ertrag?.[id] || id;
    if (rest == null || rest <= 1e-9 || lagerVoll(z, D, ware)) continue;
    const im = z.lager[ware] || 0;
    if (!wahl || im < wahl.im - 1e-9 || (Math.abs(im - wahl.im) <= 1e-9 && rest > wahl.rest)) wahl = { id, rest, im };
  }
  return wahl ? { id: wahl.id, rest: wahl.rest } : best;
}
// Was ein Gebäude mit Rohstoff gerade fördert (für Anzeige/Status, gleiche Regel wie die Produktion)
export function foerderQuelle(z, D, d, gid) { return rohstoffQuelle(z, d, gid, D); }

// Aufgebraucht = jeder vorhandene Rohstoff des Gebäudes ist leer UND wächst nicht nach (Stein, Erz)
export function erschoepftIm(z, D, d, gid) {
  const nach = D.regeln.nachwachsend || [];
  const da = (d.rohstoff || []).filter((id) => z.vorrat[gid]?.[id] != null);
  return da.length > 0 && da.every((id) => (z.vorrat[gid][id] || 0) <= 1e-9 && !nach.includes(id));
}

export function kannBauen(karte, z, D, gid, nr, typ, namen) {
  const g = gebietNachId(karte, gid), d = gebaeudeDef(D, typ);
  if (!g || !d) return { ok: false, grund: t("Unbekanntes Gebiet oder Gebäude", "Unknown territory or building") };
  if (z.besitz[gid] !== "spieler") return { ok: false, grund: t("Das Gebiet gehört dir nicht", "This territory is not yours") };
  if (!(nr >= 0 && nr < g.bauplaetze.length)) return { ok: false, grund: t("Kein Bauplatz", "No building plot") };
  if (z.bebaut[gid][nr]) return { ok: false, grund: t("Bauplatz ist belegt", "Building plot is occupied") };
  if (maxStufe(z, D, typ) < 1) return { ok: false, grund: t("Noch nicht freigeschaltet", "Not unlocked yet"), gesperrt: true };
  // einmal: gibt es schon (Schmiede, Handelsposten); ort: passt nicht an diesen Platz/in dieses Gebiet (kein Wasser,
  // kein Erz/Stein, falsches Gelände) – beides erscheint im Bau-Menü gar nicht (bauMenueOptionen)
  if (g.bauplaetze[nr].kai && typ !== "handelsposten") return { ok: false, ort: true, kai: true, grund: t("Der Kai ist dem Handelsposten vorbehalten", "The quay is reserved for the Trading Post") };
  // Handelsposten nur am Kai eines Hafens (Wunsch 17.12.2026) – wer handeln will, muss den Hafen erobern
  if (d.nur_kai && !g.bauplaetze[nr].kai) return { ok: false, ort: true, nurKai: true, grund: t("Nur am Kai eines Hafens", "Only on a harbour quay") };
  if (d.einzigartig && alleGebaeude(z).some((b) => b.g.typ === typ)) return { ok: false, einmal: true, grund: t("Gibt es nur einmal", "Only one allowed") };
  if (d.themen && !d.themen.includes(g.thema)) return { ok: false, ort: true, grund: t("Nur in: ", "Only in: ") + d.themen.map((th) => tx(namen?.themen?.[th], "name") || th).join(", ") };
  if (d.rohstoff && !rohstoffQuelle(z, d, gid)) return { ok: false, ort: true, grund: istEnglisch() ? "No " + d.rohstoff.map((id) => tx(namen?.ressourcen?.[id], "name") || id).join("/") + " in this territory" : "Kein " + d.rohstoff.map((id) => namen?.ressourcen?.[id]?.name || id).join("/") + " in diesem Gebiet" };
  if (d.umgebung) {
    const n = eignung(karte, gid, nr, typ)?.anzahl || 0;
    if (n < d.umgebung.min) return { ok: false, ort: true, grund: (d.umgebung.art === "wasser" ? t("Zu wenig Wasser in der Nähe", "Not enough water nearby") : t("Zu wenig freie Felder rundum", "Not enough free fields around")) + " (" + n + "/" + d.umgebung.min + ")", umgebung: true };
  }
  if (d.rohstoff && erschoepftIm(z, D, d, gid)) return { ok: false, ort: true, erschoepft: true, grund: istEnglisch() ? "No " + d.rohstoff.filter((id) => z.vorrat[gid]?.[id] != null).map((id) => tx(namen?.ressourcen?.[id], "name") || id).join("/") + " left – all mined out" : "Kein " + d.rohstoff.filter((id) => z.vorrat[gid]?.[id] != null).map((id) => namen?.ressourcen?.[id]?.name || id).join("/") + " mehr – alles abgebaut" };
  const fehlt = fehlendeKosten(z, d.stufen[0].kosten);
  if (Object.keys(fehlt).length) return { ok: false, grund: kostenText(fehlt, D, namen?.ressourcen), fehlt };
  return { ok: true };
}

// Alle Gebäude mit Bau-Möglichkeit für einen Bauplatz (für das Bau-Menü)
export function bauOptionen(karte, z, D, gid, nr, namen) {
  return Object.keys(D.gebaeude).map((typ) => {
    const d = D.gebaeude[typ], p = kannBauen(karte, z, D, gid, nr, typ, namen);
    return { typ, name: tx(d, "name"), icon: d.icon, text: tx(d, "text"), kosten: d.stufen[0].kosten, bauzeit: d.stufen[0].bauzeit, maxStufe: maxStufe(z, D, typ), ...p };
  });
}

// Was das Bau-Menü eines Bauplatzes zeigt (Wunsch 15.12.2026): nur, was hier wirklich geht – kein Langhaus, nichts
// noch nicht Freigeschaltetes, keine einmaligen Gebäude, die schon stehen, nichts, was zu Gebiet/Platz nicht passt
// (Fischer ohne Wasser, Mine ohne Erz, Steinbruch ohne Stein, Hof nur auf Weideland …). Bleibt drin, wenn nur Rohstoffe fehlen.
// Was hier hinpasst, aber noch nicht freigeschaltet ist (Aufstieg im Freien Spiel): geprüft, als wäre alles offen
export function bauNochGesperrt(karte, z, D, gid, nr, namen) {
  const gesperrt = Object.keys(D.gebaeude).filter((typ) => typ !== "langhaus" && maxStufe(z, D, typ) < 1); if (!gesperrt.length) return [];
  const offen = { ...z, freigeschaltet: { ...z.freigeschaltet, ...Object.fromEntries(gesperrt.map((typ) => [typ, 1])) } };
  return bauMenueOptionen(karte, offen, D, gid, nr, namen).filter((o) => gesperrt.includes(o.typ));
}
export function bauMenueOptionen(karte, z, D, gid, nr, namen) {
  return bauOptionen(karte, z, D, gid, nr, namen).filter((o) => o.typ !== "langhaus" && !o.gesperrt && !o.einmal && !o.ort);
}

export function baue(karte, z, D, gid, nr, typ, namen) {
  const p = kannBauen(karte, z, D, gid, nr, typ, namen);
  if (!p.ok) return p;
  const s1 = D.gebaeude[typ].stufen[0];
  bezahle(z, s1.kosten);
  // lage = Standort-Bonus (z. B. 0.2 = +20 % Ertrag neben dem Vorkommen), beim Bau festgelegt
  const g = { typ, stufe: 0, arbeiter: 0, lage: bonusFuer(karte, gid, nr, typ), bezahlt: addiere({}, s1.kosten), bau: { ziel: 1, rest: s1.bauzeit, dauer: s1.bauzeit } };
  z.bebaut[gid][nr] = g;
  if (s1.bauzeit <= 0) fertigstellen(z, D, g);
  return { ok: true };
}

export function kannAusbauen(z, D, gid, nr, namen) {
  const g = z.bebaut[gid]?.[nr];
  if (!g) return { ok: false, grund: t("Kein Gebäude", "No building") };
  const d = gebaeudeDef(D, g.typ);
  if (g.abriss) return { ok: false, grund: t("Wird abgerissen", "Being demolished") };
  if (g.bau) return { ok: false, grund: g.stufe === 0 ? t("Wird noch gebaut", "Still being built") : t("Wird schon ausgebaut", "Already being upgraded") };
  if (g.stufe >= d.stufen.length) return { ok: false, grund: t("Höchste Stufe erreicht", "Highest level reached"), ende: true };
  const ziel = g.stufe + 1, s = d.stufen[ziel - 1];
  if (ziel > maxStufe(z, D, g.typ)) return { ok: false, grund: t("Stufe " + ziel + " noch nicht freigeschaltet", "Level " + ziel + " not unlocked yet"), gesperrt: true, ziel, kosten: s.kosten, bauzeit: s.bauzeit };
  const fehlt = fehlendeKosten(z, s.kosten);
  if (Object.keys(fehlt).length) return { ok: false, grund: kostenText(fehlt, D, namen?.ressourcen), fehlt, ziel, kosten: s.kosten, bauzeit: s.bauzeit };
  return { ok: true, ziel, kosten: s.kosten, bauzeit: s.bauzeit };
}

export function ausbauen(z, D, gid, nr, namen) {
  const p = kannAusbauen(z, D, gid, nr, namen);
  if (!p.ok) return p;
  const g = z.bebaut[gid][nr];
  bezahle(z, p.kosten);
  addiere(g.bezahlt, p.kosten);
  g.bau = { ziel: p.ziel, rest: p.bauzeit, dauer: p.bauzeit };
  if (p.bauzeit <= 0) fertigstellen(z, D, g);
  return { ok: true };
}

function fertigstellen(z, D, g) {
  g.stufe = g.bau.ziel; g.bau = null;
  // freie Siedler arbeiten automatisch mit (kein Mikromanagement nötig)
  const cap = stufeDef(D, g.typ, g.stufe)?.arbeiter || 0;
  g.arbeiter = Math.min(cap, (g.arbeiter || 0) + freieSiedler(z));
}

// Abriss: Fertige Gebäude werden von einem Abrissarbeiter (freier Siedler) abgetragen – das dauert
// die halbe Bauzeit der aktuellen Stufe (mind. 5 s) und läuft (wie der Bau) nur, solange er dort arbeitet.
// Die Arbeiter des Gebäudes werden sofort frei. Am Ende: Platz frei + Hälfte der Kosten zurück.
// Eine noch nicht fertige Baustelle (Stufe 0) wird sofort abgebrochen.
export function abrissDauer(D, g) { return Math.max(5, Math.round((stufeDef(D, g.typ, Math.max(1, g.stufe))?.bauzeit || 10) / 2)); }
export function abreissen(z, D, gid, nr) {
  const g = z.bebaut[gid]?.[nr];
  if (!g) return { ok: false, grund: t("Kein Gebäude", "No building") };
  if (gebaeudeDef(D, g.typ)?.abreissbar === false) return { ok: false, grund: t("Kann nicht abgerissen werden", "Cannot be demolished") };
  if (g.abriss) return { ok: false, grund: t("Wird schon abgerissen", "Already being demolished") };
  if (g.stufe === 0) return abrissAbschliessen(z, D, gid, nr);
  auftragZurueck(z, D, g);    // Erz im Ofen / bezahlte Ausrüstung gehen zurück ins Lager
  g.bau = null;               // ein laufender Ausbau wird abgebrochen
  g.arbeiter = 0;             // Arbeiter sofort frei
  const dauer = abrissDauer(D, g);
  g.abriss = { rest: dauer, dauer };
  return { ok: true, gestartet: true, dauer };
}
function abrissAbschliessen(z, D, gid, nr) {
  const g = z.bebaut[gid][nr];
  const f = D.regeln.abriss_rueckgabe ?? 0.5;
  z.bebaut[gid][nr] = null;
  const zurueck = {};
  for (const [id, n] of Object.entries(g.bezahlt || {})) {
    const m = Math.min(Math.floor(n * f), Math.floor(lagerPlatzFuer(z, D, id)));
    if (m > 0) { z.lager[id] = (z.lager[id] || 0) + m; zurueck[id] = m; }
  }
  return { ok: true, zurueck };
}

// ---------- Erz-Kette: Schmelze und Schmiede (Etappe 5) ----------
// Schmelze: verarbeitet Waren aus dem LAGER (nicht aus dem Gebiet), Stück für Stück. Zu Beginn eines Stücks nimmt
// sie die Zutaten aus dem Lager (Bronze: 1 Kupfererz + 1 Zinnerz, Eisen: 1 Eisenerz) – sie liegen dann „im Ofen“
// (g.schmelz = { ware, fort 0..1 }). Fertig ist das Stück nach 1 / (rate × Arbeiter) Minuten (wie bei anderen
// Gebäuden: rate je Arbeiter und Minute, Hunger halbiert), dann kommt es ins Lager.
// Was sie herstellt: Kann die Stufe mehreres (Stufe 2: Bronze UND Eisen) und sind für beides Zutaten da, wechselt
// sie ab (g.zuletzt = zuletzt begonnene Ware); sonst das, wofür die Zutaten reichen.
// Sie ruht ohne Arbeiter, bei vollem Lager für das Ergebnis („voll“; das Stück bleibt im Ofen) und ohne
// Zutaten („zutaten“).
// Rohstoffleiste (Wunsch 13.12.2026): Zusammengehöriges steht beieinander – die Zutaten eines Rezepts, dann das
// Ergebnis (Kupfererz + Zinnerz → Bronze, Eisenerz → Eisen). Die Gruppen ergeben sich aus den Rezepten in den Daten.
// ids = sichtbare Rohstoffe in Anzeigereihenfolge → [{ ids, ziel }] (ziel = Ergebnis der Gruppe, null = einzeln).
// Eine Gruppe steht dort, wo ihr erstes Mitglied stand; sie entsteht nur, wenn mindestens 2 Mitglieder sichtbar sind.
// Grundrohstoffe (Holz, Stein, Nahrung, Fisch) behalten ihren festen Platz – „Holz → Kohle“ wird nicht zusammengefasst.
const GRUNDROHSTOFFE = new Set(["holz", "stein", "nahrung", "fisch"]);
export function leistenReihen(D, ids) {
  const rezepte = Object.values(D.gebaeude).flatMap((d) => Object.entries(d.rezepte || {}).map(([ziel, zut]) => ({ ziel, glieder: [...Object.keys(zut), ziel].filter((g) => !GRUNDROHSTOFFE.has(g)) })));
  const da = new Set(ids), vergeben = new Set(), aus = [];
  for (const id of ids) {
    if (vergeben.has(id)) continue;
    const r = rezepte.find((q) => q.glieder.includes(id) && q.glieder.filter((g) => da.has(g) && !vergeben.has(g)).length >= 2);
    if (!r) { vergeben.add(id); aus.push({ ids: [id], ziel: null }); continue; }
    const glieder = r.glieder.filter((g) => da.has(g) && !vergeben.has(g));
    for (const g of glieder) vergeben.add(g);
    const neu = { ids: glieder, ziel: glieder.includes(r.ziel) ? r.ziel : null };
    // Kette (Wunsch 18.12.2026: „Stahl braucht Eisen und Kohle – sichtbar machen“): Ist eine Zutat dieses Rezepts schon
    // das Ergebnis einer Gruppe (Eisenerz → Eisen), wird angehängt: Eisenerz → Eisen + Kohle → Stahl
    const vor = aus.find((q) => q.ids.length > 1 && q.ziel && q.ziel !== r.ziel && r.glieder.includes(q.ziel));
    if (vor) { vor.ids.push(...glieder); vor.ziele = [...vor.ziele, ...(neu.ziel ? [neu.ziel] : [])]; if (neu.ziel) vor.ziel = neu.ziel; }
    else aus.push({ ...neu, ziele: neu.ziel ? [neu.ziel] : [] });
  }
  for (const q of aus) q.ziele ||= q.ziel ? [q.ziel] : [];
  return aus;
}
export function schmelzRezepte(D, typ, stufe) {
  const d = gebaeudeDef(D, typ), s = stufeDef(D, typ, stufe);
  return (s?.stellt_her || []).map((ware) => ({ ware, zutaten: d.rezepte?.[ware] || {} }));
}
const hatZutaten = (z, zut) => Object.entries(zut).every(([id, n]) => (z.lager[id] || 0) + 1e-9 >= n);
// Zustand einer Schmelze (ohne Arbeiter-/Eroberungsprüfung):
//   { art: "laeuft", ware, fort } | { art: "voll", ware } | { art: "zutaten", fehlt: [Zutaten-Ids] } | { art: "bereit", ware } | { art: "aus" }
export function schmelzeStatus(z, D, g) {
  if (!g || g.stufe < 1 || g.bau || g.abriss) return { art: "aus" };
  if (mehrereRezepte(D, g)) {   // je Ware ein Ofen: läuft einer, läuft die Schmelze (Anzeige zeigt den ersten)
    const li = schmelzLinien(z, D, g);
    const an = li.filter((l) => l.arbeiter > 0);
    const lauf = an.find((l) => l.art === "laeuft") || li.find((l) => l.art === "laeuft");
    if (lauf) return { art: "laeuft", ware: lauf.ware, fort: lauf.fort };
    const bereit = an.find((l) => l.art === "bereit");
    if (bereit) return { art: "bereit", ware: bereit.ware };
    const voll = an.find((l) => l.art === "voll");
    if (voll) return { art: "voll", ware: voll.ware };
    const fehlt = [...new Set(an.flatMap((l) => l.fehlt || []))];
    return { art: "zutaten", fehlt: fehlt.length ? fehlt : li.flatMap((l) => l.fehlt || []) };
  }
  if (g.schmelz) return lagerPlatzFuer(z, D, g.schmelz.ware) < 1 - 1e-9 ? { art: "voll", ware: g.schmelz.ware } : { art: "laeuft", ware: g.schmelz.ware, fort: g.schmelz.fort };
  const rz = schmelzRezepte(D, g.typ, g.stufe);
  const moeglich = rz.filter((r) => hatZutaten(z, r.zutaten));
  if (!moeglich.length) {
    const fehlt = [];
    for (const r of rz) for (const [id, n] of Object.entries(r.zutaten)) if ((z.lager[id] || 0) + 1e-9 < n && !fehlt.includes(id)) fehlt.push(id);
    return { art: "zutaten", fehlt };
  }
  const frei = moeglich.filter((r) => lagerPlatzFuer(z, D, r.ware) >= 1 - 1e-9);
  if (!frei.length) return { art: "voll", ware: moeglich[0].ware };
  return { art: "bereit", ware: (frei.length > 1 && frei.find((r) => r.ware !== g.zuletzt)) ? frei.find((r) => r.ware !== g.zuletzt).ware : frei[0].ware };
}
function schmelzBeginnen(z, D, g, fort = 0) {
  const st = schmelzeStatus(z, D, g);
  if (st.art !== "bereit") return false;
  bezahle(z, D.gebaeude[g.typ].rezepte[st.ware]);
  g.schmelz = { ware: st.ware, fort }; g.zuletzt = st.ware;
  return true;
}
// Stück je Minute, das die Schmelze gerade schaffen würde (0 = ruht)
function schmelzeProMin(z, D, gid, g, ware) {
  const n = ware ? schmelzVerteilung(D, g, arbeiterDa(g)).je[ware] || 0 : arbeiterDa(g);
  if (!n || z.eroberung?.[gid] || g.stufe < 1 || g.bau || g.abriss) return 0;
  return n * (stufeDef(D, g.typ, g.stufe)?.rate || 0) * (z.hunger ? D.regeln.hunger_faktor : 1);
}

// ---------- Schmelze mit mehreren Rezepten (ab Stufe 2: Bronze UND Eisen) – Wunsch 13.12.2026 ----------
// Je Ware ein eigener Ofen (g.linien = { bronze: { fort } | null, eisen: … }) mit den Arbeitern, die ihr zugeteilt sind.
// Standard (automatisch): gleich verteilt, Rest an die ersten Waren – 1 Arbeiter → Bronze, 2 → 1 + 1, 3 → 2 Bronze + 1 Eisen.
// Eigene Einstellung: g.waren = { bronze: 1, eisen: 2 } (−/+ im Fenster, verschiebeWare; „Automatisch“ löscht sie).
const mehrereRezepte = (D, g) => schmelzRezepte(D, g.typ, g.stufe).length > 1;
export function schmelzVerteilung(D, g, n = arbeiterDa(g)) {
  const rz = schmelzRezepte(D, g.typ, g.stufe).map((r) => r.ware), je = {}, fest = {};
  if (rz.length < 2) { if (rz[0] && n > 0) je[rz[0]] = n; return { je, fest, manuell: false }; }
  let rest = n;
  for (const w of rz) {
    const k = Math.min(Math.max(0, g.waren?.[w] | 0), rest);
    if (k > 0) { fest[w] = k; je[w] = k; rest -= k; }
  }
  if (rest > 0) {
    const grund = Math.floor(rest / rz.length), extra = rest - grund * rz.length;
    rz.forEach((w, i) => { const k = grund + (i < extra ? 1 : 0); if (k) je[w] = (je[w] || 0) + k; });
  }
  return { je, fest, manuell: !!g.waren };
}
// Alte Spielstände (ein Ofen g.schmelz): das Stück im Ofen in die Linie seiner Ware übernehmen
function linienUebernehmen(g) {
  g.linien ||= {};
  if (g.schmelz) { if (!g.linien[g.schmelz.ware]) g.linien[g.schmelz.ware] = { fort: g.schmelz.fort || 0 }; delete g.schmelz; }
}
// Zustand je Ware: [{ ware, arbeiter, fest, art: laeuft|bereit|voll|zutaten, fort?, fehlt? }]
export function schmelzLinien(z, D, g) {
  const v = schmelzVerteilung(D, g, g.arbeiter || 0);
  return schmelzRezepte(D, g.typ, g.stufe).map((r) => {
    const l = g.linien?.[r.ware] || (g.schmelz?.ware === r.ware ? g.schmelz : null), basis = { ware: r.ware, arbeiter: v.je[r.ware] || 0, fest: v.fest[r.ware] || 0 };
    if (l) return lagerPlatzFuer(z, D, r.ware) < 1 - 1e-9 ? { ...basis, art: "voll", fort: l.fort } : { ...basis, art: "laeuft", fort: l.fort };
    if (!hatZutaten(z, r.zutaten)) return { ...basis, art: "zutaten", fehlt: Object.entries(r.zutaten).filter(([id, n]) => (z.lager[id] || 0) + 1e-9 < n).map(([id]) => id) };
    return { ...basis, art: lagerPlatzFuer(z, D, r.ware) >= 1 - 1e-9 ? "bereit" : "voll" };
  });
}
// Bedienung −/+ je Ware: Ausgang ist die jetzige (auch automatische) Verteilung, danach fest eingestellt.
// „−“ gibt den Arbeiter an die andere Ware ab, „+“ holt ihn (sind alle verteilt) von der Ware mit den meisten.
export function verschiebeWare(z, D, gid, nr, ware, delta) {
  const g = z.bebaut[gid]?.[nr];
  if (!g || !mehrereRezepte(D, g)) return null;
  const rz = schmelzRezepte(D, g.typ, g.stufe).map((r) => r.ware);
  if (!rz.includes(ware)) return null;
  const n = g.arbeiter || 0, v = schmelzVerteilung(D, g, n), e = Object.fromEntries(rz.map((w) => [w, v.je[w] || 0]));
  const summe = Object.values(e).reduce((a, b) => a + b, 0);
  if (delta > 0) {
    if (summe < n) e[ware]++;
    else { const von = rz.filter((w) => w !== ware && e[w] > 0).sort((a, b) => e[b] - e[a])[0]; if (!von) return g.waren || {}; e[von]--; e[ware]++; }
  } else {
    if (!(e[ware] > 0)) return g.waren || {};
    e[ware]--;
    const zu = rz.filter((w) => w !== ware).sort((a, b) => e[a] - e[b])[0];
    if (zu) e[zu]++;
  }
  g.waren = e;   // auch Nullen merken (sonst verteilte „automatisch“ den Arbeiter gleich wieder)
  return g.waren;
}
export function warenAutomatisch(z, gid, nr) { const g = z.bebaut[gid]?.[nr]; if (g) delete g.waren; }
function schmelzeSchritt(z, D, gid, g, s) {
  if (mehrereRezepte(D, g)) {
    linienUebernehmen(g);
    for (const r of schmelzRezepte(D, g.typ, g.stufe)) {
      const proMin = schmelzeProMin(z, D, gid, g, r.ware);
      if (!proMin) continue;   // keine Arbeiter auf dieser Ware → ihr Ofen ruht (ein Stück darin bleibt liegen)
      const platz = () => lagerPlatzFuer(z, D, r.ware) >= 1 - 1e-9;
      let fort = 0;
      if (!g.linien[r.ware]) { if (!hatZutaten(z, r.zutaten) || !platz()) continue; bezahle(z, r.zutaten); g.linien[r.ware] = { fort: 0 }; }
      if (!platz()) continue;
      const l = g.linien[r.ware];
      l.fort += proMin / 60 * s;
      if (l.fort < 1 - 1e-9) continue;
      fort = Math.max(0, l.fort - 1);
      z.lager[r.ware] = (z.lager[r.ware] || 0) + 1;
      g.linien[r.ware] = null;
      if (hatZutaten(z, r.zutaten) && platz()) { bezahle(z, r.zutaten); g.linien[r.ware] = { fort }; }   // gleich das nächste Stück
    }
    return;
  }
  const proMin = schmelzeProMin(z, D, gid, g);
  if (!proMin) return;
  if (!g.schmelz && !schmelzBeginnen(z, D, g)) return;            // keine Zutaten / Lager voll → ruht
  if (lagerPlatzFuer(z, D, g.schmelz.ware) < 1 - 1e-9) return;    // Lager voll → ruht, das Stück bleibt im Ofen
  g.schmelz.fort += proMin / 60 * s;
  if (g.schmelz.fort < 1 - 1e-9) return;
  const ware = g.schmelz.ware, ueber = Math.max(0, g.schmelz.fort - 1);
  z.lager[ware] = (z.lager[ware] || 0) + 1;
  g.schmelz = null;
  schmelzBeginnen(z, D, g, ueber);   // gleich das nächste Stück (der Rest der Zeit zählt mit)
}

// Schmiede: Ein Auftrag „Bronze-/Eisen-Ausrüstung“ für EINE Truppenart (Axtkrieger, Bogenschützen oder Jarl; Kosten
// beim Start, Dauer in Sekunden) läuft wie eine Ausbildung (g.schmieden = { stufe, typ, rest, dauer }) – nur, solange
// der Schmied (1 Arbeiter) da ist; Hunger halbiert das Tempo. Fertig → z.armee.ausruestung[typ] = Stufe: alle Einheiten
// dieser Art bekommen die Werte aus einheiten.json „ausruestung“ dazu (armee.js wirksameWerte), auch später ausgebildete.
// Alte Spielstände: z.armee.ausruestung war EINE Zahl für alle Arten – gilt weiter für alle.
export const AUSRUESTUNG_TYPEN = ["krieger", "bogenschuetze", "speertraeger", "berserker", "jarl"];
export function ausruestungsStufe(z, typ) {
  const a = z.armee?.ausruestung;
  if (typeof a === "number") return a;
  if (!a) return 0;
  if (typ) return a[typ] || 0;
  return Math.min(...["krieger", "bogenschuetze", "jarl"].map((t) => a[t] || 0));   // ganze Armee: die niedrigste Stufe (der Grundtruppen)
}
export function ausruestungObjekt(z) {
  const a = z.armee?.ausruestung;
  return typeof a === "number" ? Object.fromEntries(AUSRUESTUNG_TYPEN.map((t) => [t, a])) : { ...(a || {}) };
}
function schmiedeLaeuft(z) { return alleGebaeude(z).find(({ g }) => g.schmieden) || null; }
export function kannSchmieden(z, D, gid, nr, stufe, namen, typ = "krieger") {
  const g = z.bebaut[gid]?.[nr], d = g && gebaeudeDef(D, g.typ);
  if (!g || !d?.auftraege) return { ok: false, grund: t("Keine Schmiede", "No Smithy") };
  const a = d.auftraege[stufe];
  if (!a) return { ok: false, grund: t("Unbekannte Ausrüstung", "Unknown gear") };
  const basis = { stufe: Number(stufe), typ, name: tx(a, "name"), kosten: a.kosten, dauer: a.dauer };
  const hat = ausruestungsStufe(z, typ);
  if (hat >= stufe) return { ...basis, ok: false, erledigt: true, grund: t("Haben sie schon", "Already forged") };
  if (g.stufe < 1 || g.bau || g.abriss) return { ...basis, ok: false, grund: t("Die Schmiede ist nicht bereit", "The Smithy is not ready") };
  if (!(stufeDef(D, g.typ, g.stufe)?.schmiedet || []).includes(Number(stufe))) return { ...basis, ok: false, gesperrt: true, grund: t("Braucht Schmiede Stufe ", "Needs Smithy level ") + stufe };
  // Stufe für Stufe: Bronze → Eisen → Stahl (Wunsch 18.12.2026 – vorher konnte der Bot Bronze und Eisen überspringen)
  if (Number(stufe) > hat + 1) return { ...basis, ok: false, vorher: true, grund: istEnglisch() ? "Forge " + (tx(d.auftraege[hat + 1], "name") || "the previous level") + " first" : "Erst " + (d.auftraege[hat + 1]?.name || "die Stufe davor") + " schmieden" };
  const lauf = schmiedeLaeuft(z);
  if (lauf) return { ...basis, ok: false, grund: lauf.g === g ? t("Es wird schon geschmiedet", "Already forging") : t("Es wird schon in einer anderen Schmiede geschmiedet", "Already forging in another Smithy") };
  const fehlt = fehlendeKosten(z, a.kosten);
  if (Object.keys(fehlt).length) return { ...basis, ok: false, grund: kostenText(fehlt, D, namen?.ressourcen), fehlt };
  return { ...basis, ok: true };
}
export function schmieden(z, D, gid, nr, stufe, namen, typ = "krieger") {
  const p = kannSchmieden(z, D, gid, nr, stufe, namen, typ);
  if (!p.ok) return p;
  bezahle(z, p.kosten);
  z.bebaut[gid][nr].schmieden = { stufe: p.stufe, typ, rest: p.dauer, dauer: p.dauer };
  return { ok: true };
}
function schmiedeSchritt(z, D, gid, g, s) {
  const a = g.schmieden;
  if (!a || g.stufe < 1 || g.bau || g.abriss || !arbeiterDa(g) || z.eroberung?.[gid]) return;
  a.rest -= s * (z.hunger ? D.regeln.hunger_faktor : 1);
  if (a.rest > 1e-9) return;
  a.rest = 0;
  if (!z.armee) return;   // ohne Armee (nur in Tests denkbar) wartet die fertige Ausrüstung
  const neu = ausruestungObjekt(z);
  for (const t of a.typ ? [a.typ] : AUSRUESTUNG_TYPEN) neu[t] = Math.max(neu[t] || 0, a.stufe);   // alter Auftrag ohne Art: für alle
  z.armee.ausruestung = neu;
  g.schmieden = null;
}
// Abriss: Erz im Ofen und die Kosten eines laufenden Auftrags gehen zurück ins Lager (soweit Platz ist)
function auftragZurueck(z, D, g) {
  const zurueck = {};
  if (g.schmelz) addiere(zurueck, D.gebaeude[g.typ]?.rezepte?.[g.schmelz.ware]);
  if (g.schmieden) addiere(zurueck, D.gebaeude[g.typ]?.auftraege?.[g.schmieden.stufe]?.kosten);
  for (const [id, n] of Object.entries(zurueck)) z.lager[id] = (z.lager[id] || 0) + Math.min(n, Math.floor(lagerPlatzFuer(z, D, id)));
  g.schmelz = null; g.schmieden = null;
}

// ---------- Arbeiter ----------
export function setzeArbeiter(z, D, gid, nr, anzahl) {
  const g = z.bebaut[gid]?.[nr];
  if (!g) return 0;
  const cap = g.stufe >= 1 && !g.eingefroren ? stufeDef(D, g.typ, g.stufe)?.arbeiter || 0 : 0;
  const moeglich = (g.arbeiter || 0) + freieSiedler(z);
  g.arbeiter = Math.max(0, Math.min(cap, moeglich, Math.floor(anzahl)));
  if (g.erze) {   // Mine: Aufteilung auf die Erze schrumpft mit (zuletzt Zugeteilte zuerst)
    let rest = g.arbeiter;
    for (const k of Object.keys(g.erze)) { g.erze[k] = Math.min(g.erze[k], rest); rest -= g.erze[k]; if (!g.erze[k]) delete g.erze[k]; }
    if (!Object.keys(g.erze).length) delete g.erze;
  }
  if (g.waren) {   // Schmelze: Aufteilung auf die Waren schrumpft mit (von hinten)
    let zuviel = Object.values(g.waren).reduce((a, b) => a + b, 0) - g.arbeiter;
    for (const k of Object.keys(g.waren).reverse()) { const weg = Math.min(g.waren[k], Math.max(0, zuviel)); g.waren[k] -= weg; zuviel -= weg; }
  }
  return g.arbeiter;
}

export function besetzenBraucht(karte, z, gid, namen) {
  const g = gebietNachId(karte, gid);
  if (!g) return [];
  const bedingungen = g.eroberung?.braucht || [];
  return bedingungen.map(roh => {
    const bedingung = angepasst(roh, z, true);
    const f = fortschritt(bedingung, z, karte);
    const text = zielText(bedingung, (id) => tx(namen?.ressourcen?.[id], "name") || id);
    return { bedingung, text, ist: f.ist, soll: f.soll, erfuellt: f.erfuellt };
  });
}

// ---------- Gebiete besetzen (ohne Kampf) ----------
export function kannBesetzen(karte, z, gid, namen) {
  const g = gebietNachId(karte, gid);
  if (!g) return { ok: false, grund: t("Unbekanntes Gebiet", "Unknown territory") };
  if (z.besitz[gid] === "spieler") return { ok: false, grund: t("Gehört dir schon", "Already yours") };
  const e = g.eroberung;
  if (z.besitz[gid] === "gesperrt" || e?.art === "story") return { ok: false, grund: t("Durch die Geschichte freizuschalten", "Unlocked through the story") };
  if (z.besitz[gid] === "gegner" || e?.art === "angriff" || e?.art === "waechter") return { ok: false, grund: t("Erst die Verteidiger besiegen (⚔️ Armee schicken)", "Defeat the defenders first (⚔️ send the army)"), kampf: true };
  if (!grenztAnEigenes(karte, z, gid)) return { ok: false, grund: t("Grenzt nicht an dein Gebiet", "Does not border your territory") };
  const kosten = e?.kosten || {};
  const braucht = besetzenBraucht(karte, z, gid, namen);
  const nichtErfuellt = braucht.filter(b => !b.erfuellt);
  if (nichtErfuellt.length) {
    return { ok: false, grund: t("Noch nötig: ", "Still needed: ") + nichtErfuellt.map(b => b.text).join(", "), braucht, kosten, fehlt: fehlendeKosten(z, kosten) };
  }
  const fehlt = fehlendeKosten(z, kosten);
  if (Object.keys(fehlt).length) return { ok: false, grund: kostenText(fehlt, null, namen?.ressourcen), braucht, fehlt, kosten };
  return { ok: true, braucht, kosten };
}
export function besetzen(karte, z, gid, namen) {
  const p = kannBesetzen(karte, z, gid, namen);
  if (!p.ok) return p;
  bezahle(z, p.kosten);
  z.besitz[gid] = "spieler";
  return { ok: true };
}

// ---------- Produktion / Zeit ----------
function bonusFaktor(karte, gid, ertragId) {
  const b = gebietNachId(karte, gid)?.bonus;
  return 1 + (b && typeof b[ertragId] === "number" ? b[ertragId] : 0);
}
// Was ein Gebäude gerade pro Minute schaffen würde (ohne Lagergrenze/Vorratsende)
// Winter: Nahrung wächst und jagt sich schwerer (nur in Winter-Missionen)
// Hunger bremst die Arbeit. Im Freien Spiel aber nicht die Ernte: Sonst kam man bei Nahrung 0 kaum mehr heraus (Durchspielen 26.12.2026)
export const ernteHunger = (z, D, ertrag) => (z.hunger && !(z.frei && ertrag === "nahrung") ? D.regeln.hunger_faktor : 1);
export function winterFaktor(z, D, ertrag) { return z.winter && ertrag === "nahrung" ? (D.regeln.winter_nahrung_faktor ?? 0.6) : 1; }
function sollProMin(karte, z, D, gid, g) {
  const n = arbeiterDa(g);
  if (g.stufe < 1 || g.bau || g.abriss || !n) return null;
  if (z.eroberung?.[gid]) return null;   // um das Gebiet wird gekämpft: die Bürger dort arbeiten nicht
  const d = gebaeudeDef(D, g.typ), s = stufeDef(D, g.typ, g.stufe);
  // Gebäude, die von ihrer Umgebung leben (Felder, Wasser): kein Vorrat, geht nie aus
  if (d.umgebung && s.rate) {
    const ertrag = d.ertrag_umgebung || "nahrung", hunger = ernteHunger(z, D, ertrag) * winterFaktor(z, D, ertrag);
    return { quelle: null, ertrag, menge: n * s.rate * hunger * bonusFaktor(karte, gid, ertrag) * (1 + (g.lage || 0)), erschoepft: false };
  }
  if (!d.rohstoff || !s.rate) return null;
  const q = rohstoffQuelle(z, d, gid, D);
  if (!q || q.rest <= 0) return { quelle: q?.id || d.rohstoff[0], ertrag: d.ertrag?.[q?.id] || q?.id || d.rohstoff[0], menge: 0, erschoepft: true };
  const ertrag = d.ertrag?.[q.id] || q.id;
  const hunger = ernteHunger(z, D, ertrag) * winterFaktor(z, D, ertrag);
  return { quelle: q.id, ertrag, menge: n * s.rate * hunger * bonusFaktor(karte, gid, ertrag) * (1 + (g.lage || 0)), erschoepft: false };
}

// Anteil eines Arbeiters als Text: 0.5 → „½“, 1/3 → „⅓“, 1.5 → „1½“, 2 → „2“ (sonst eine Nachkommastelle)
const BRUECHE = [[1 / 2, "½", "die Hälfte", "half"], [1 / 3, "⅓", "ein Drittel", "a third"], [2 / 3, "⅔", "zwei Drittel", "two thirds"], [1 / 4, "¼", "ein Viertel", "a quarter"],
  [3 / 4, "¾", "drei Viertel", "three quarters"], [1 / 5, "⅕", "ein Fünftel", "a fifth"], [2 / 5, "⅖", "zwei Fünftel", "two fifths"], [3 / 5, "⅗", "drei Fünftel", "three fifths"],
  [4 / 5, "⅘", "vier Fünftel", "four fifths"], [1 / 6, "⅙", "ein Sechstel", "a sixth"], [5 / 6, "⅚", "fünf Sechstel", "five sixths"], [1 / 8, "⅛", "ein Achtel", "an eighth"]];
export function anteilText(n) {
  const ganz = Math.floor(n + 1e-9), rest = n - ganz;
  if (rest < 1e-6) return String(ganz);
  const b = BRUECHE.find(([w]) => Math.abs(w - rest) < 0.005);
  return b ? (ganz || "") + b[1] : String(Math.round(n * 10) / 10).replace(".", istEnglisch() ? "." : ",");
}
// Erklärung beim Abwechseln: „der Arbeiter wechselt zwischen den Erzen ab – je ein Drittel.“
export function wechselText(arbeiter, anteil) {
  const b = BRUECHE.find(([w]) => Math.abs(w - anteil) < 0.005);
  if (istEnglisch()) {
    if (arbeiter === 1) return "the worker alternates between the ores – " + (b ? b[3] : anteilText(anteil) + " of a worker") + " each.";
    return arbeiter + " workers split across " + Math.round(arbeiter / anteil) + " ores – " + anteilText(anteil) + " worker" + (anteil === 1 ? "" : "s") + " per ore (" + arbeiter + " in total).";
  }
  if (arbeiter === 1) return "der Arbeiter wechselt zwischen den Erzen ab – je " + (b ? b[2] : anteilText(anteil) + " Arbeiter") + ".";
  // mehrere: „je zwei Drittel“ war unklar (wovon?) – Meldung 18.12.2026; jetzt mit Einheit und Summe
  const erze = Math.round(arbeiter / anteil);
  return arbeiter + " Arbeiter teilen sich auf " + erze + " Erze auf – je " + anteilText(anteil) + " Arbeiter pro Erz (zusammen " + arbeiter + ").";
}

// Mine mit mehreren Erzen: Wie viele Arbeiter sind auf welchem Erz? (Wunsch 13.12.2026)
// - Fest zugeteilt (g.erze = { kupfererz: 1, … }): so wie eingestellt.
// - Der Rest verteilt sich AUTOMATISCH gleichmäßig auf die Erze, die gerade gehen (Vorrat da, Lager nicht voll):
//   2 Arbeiter bei Kupfer + Zinn → 1 und 1; 3 Arbeiter → 2 und 1 (der Extra-Arbeiter aufs Erz mit weniger im Lager).
//   Sind es weniger Arbeiter als Erze (1 Arbeiter, Kupfer + Zinn), wechselt er ab – gerechnet je zur Hälfte.
// n = Arbeiter (Standard: die gerade anwesenden). Ergebnis: { je: { id: Arbeiter (auch ½) }, fest: { id: n }, auto: { id: n }, wechsel }
export function erzVerteilung(z, D, gid, g, n = arbeiterDa(g)) {
  const d = gebaeudeDef(D, g.typ), je = {}, fest = {}, auto = {};
  if (!(d?.rohstoff?.length > 1)) return { je, fest, auto, wechsel: false };
  const da = d.rohstoff.filter((id) => z.vorrat[gid]?.[id] != null);
  let rest = n;
  for (const id of da) {
    const k = Math.min(Math.max(0, g.erze?.[id] | 0), rest);
    if (k > 0) { fest[id] = k; je[id] = k; rest -= k; }
  }
  const geht = da.filter((id) => (z.vorrat[gid][id] || 0) > 1e-9 && !lagerVoll(z, D, d.ertrag?.[id] || id));
  let wechsel = false;
  if (rest > 0 && geht.length) {
    if (rest < geht.length) { wechsel = true; for (const id of geht) auto[id] = rest / geht.length; }
    else {
      const grund = Math.floor(rest / geht.length);
      for (const id of geht) auto[id] = grund;
      const nachLager = [...geht].sort((a, b) => (z.lager[d.ertrag?.[a] || a] || 0) - (z.lager[d.ertrag?.[b] || b] || 0));
      for (let i = 0; i < rest - grund * geht.length; i++) auto[nachLager[i]]++;
    }
    for (const [id, k] of Object.entries(auto)) je[id] = (je[id] || 0) + k;
  }
  return { je, fest, auto, wechsel };
}

// Förder-Teile [{ quelle, ertrag, menge (je Minute), erschoepft, fest, auto }] – bei der Mine eins je Erz
// (siehe erzVerteilung), sonst eins.
function foerderTeile(karte, z, D, gid, g) {
  const p = sollProMin(karte, z, D, gid, g);
  if (!p) return [];
  const d = gebaeudeDef(D, g.typ);
  if (!(d.rohstoff?.length > 1) || p.quelle == null) return [p];
  const s = stufeDef(D, g.typ, g.stufe), v = erzVerteilung(z, D, gid, g);
  const teile = [];
  for (const id of d.rohstoff) {
    const k = v.je[id] || 0;
    if (k <= 0) continue;
    const ertrag = d.ertrag?.[id] || id, hunger = ernteHunger(z, D, ertrag) * winterFaktor(z, D, ertrag);
    const rest = z.vorrat[gid][id];
    teile.push(rest > 1e-9 ? { quelle: id, ertrag, menge: k * s.rate * hunger * bonusFaktor(karte, gid, ertrag) * (1 + (g.lage || 0)), erschoepft: false, fest: v.fest[id] || 0, auto: v.auto[id] || 0 }
      : { quelle: id, ertrag, menge: 0, erschoepft: true, fest: v.fest[id] || 0, auto: 0 });
  }
  return teile.length ? teile : [p];
}
// Bedienung „Abbau verteilen“ (−/+ je Erz): Ausgang ist die jetzige, auch automatische Verteilung; danach gilt sie
// als fest eingestellt. „−“ schiebt den Arbeiter auf ein anderes Erz, „+“ holt ihn von einem anderen (sind schon alle
// zugeteilt). Arbeitet nur einer im Wechsel, setzt „+“ ihn ganz auf dieses Erz, „−“ ganz auf ein anderes.
export function verschiebeErz(z, D, gid, nr, id, delta) {
  const g = z.bebaut[gid]?.[nr], d = g && gebaeudeDef(D, g.typ);
  if (!g || !(d?.rohstoff?.length > 1) || !d.rohstoff.includes(id)) return null;
  const n = g.arbeiter || 0, v = erzVerteilung(z, D, gid, g, n);
  const ids = d.rohstoff.filter((k) => z.vorrat[gid]?.[k] != null), hatVorrat = (k) => (z.vorrat[gid][k] || 0) > 1e-9;
  const e = Object.fromEntries(ids.map((k) => [k, v.wechsel ? v.fest[k] || 0 : Math.round(v.je[k] || 0)]));
  const summe = () => Object.values(e).reduce((a, b) => a + b, 0);
  if (delta > 0) {
    if (!hatVorrat(id)) return g.erze || {};
    if (summe() < n) e[id]++;
    else { const von = ids.filter((k) => k !== id && e[k] > 0).sort((a, b) => e[b] - e[a])[0]; if (!von) return g.erze || {}; e[von]--; e[id]++; }
  } else {
    const ziel = ids.filter((k) => k !== id && hatVorrat(k)).sort((a, b) => e[a] - e[b])[0];
    if (e[id] > 0) { e[id]--; if (ziel) e[ziel]++; }
    else if (v.wechsel && ziel && summe() < n) e[ziel]++;
    else return g.erze || {};
  }
  const fest = Object.fromEntries(Object.entries(e).filter(([, k]) => k > 0));
  if (Object.keys(fest).length) g.erze = fest; else delete g.erze;
  return g.erze || {};
}
// zurück zur automatischen Verteilung
export function erzeAutomatisch(z, gid, nr) { const g = z.bebaut[gid]?.[nr]; if (g) delete g.erze; }

// Aufteilung der Mine setzen: anzahl Arbeiter auf dieses Erz (zusammen höchstens so viele, wie Arbeiter da sind)
export function setzeErze(z, D, gid, nr, id, anzahl) {
  const g = z.bebaut[gid]?.[nr], d = g && gebaeudeDef(D, g.typ);
  if (!g || !(d?.rohstoff?.length > 1) || !d.rohstoff.includes(id)) return null;
  const e = { ...(g.erze || {}) };
  const andere = Object.entries(e).filter(([k]) => k !== id).reduce((s, [, v]) => s + (v | 0), 0);
  e[id] = Math.max(0, Math.min((g.arbeiter || 0) - andere, Math.floor(anzahl)));
  if (!e[id]) delete e[id];
  g.erze = Object.keys(e).length ? e : undefined;
  if (!g.erze) delete g.erze;
  return g.erze || {};
}

// Kämpfer der Armee (ohne Jarl) zählen zur Bevölkerung und essen mit (siehe armee.js; hier ohne Import,
// damit es keinen Ring-Import gibt)
// Söldner (Handelsposten) sind mit Silber bezahlt: kein Siedler, kein Wohnplatz, essen nicht mit
export function kaempfer(z) { let n = 0; for (const u of z.armee?.einheiten || []) if (u.seite === "spieler" && u.typ !== "jarl" && u.typ !== "turm" && u.typ !== "turm2" && u.rolle !== "landwehr" && !u.soeldner) n++; return n; }
export function bevoelkerung(z) { return z.siedler + kaempfer(z); }
// Wann kommt der nächste Bürger? (für Langhaus/Wohnhaus) – gleiche Regeln wie das Wachstum in schritt():
// freier Wohnplatz + mind. wachstum_nahrung_min Nahrung + kein Hunger → alle wachstum_s Sekunden einer.
// art: "kommt" (läuft) | "voll" (keine Wohnplätze frei) | "nahrung" (zu wenig Nahrung, pausiert) | "hunger"
export function wachstumInfo(z, D) {
  const R = D.regeln, bev = bevoelkerung(z), plaetze = wohnplaetze(z, D);
  const lauf = Math.max(0, Math.min(R.wachstum_s, z.wachstum || 0));
  const basis = { bev, plaetze, restS: R.wachstum_s - lauf, fortschritt: lauf / R.wachstum_s, nahrungMin: R.wachstum_nahrung_min };
  if (bev >= plaetze) return { ...basis, art: "voll", restS: R.wachstum_s, fortschritt: 0 };
  if (z.hunger) return { ...basis, art: "hunger" };
  if ((z.lager.nahrung || 0) < R.wachstum_nahrung_min) return { ...basis, art: "nahrung" };
  return { ...basis, art: "kommt" };
}
export function verbrauchProMin(z, D) { return bevoelkerung(z) * D.regeln.nahrung_je_siedler_min; }

// Bilanz je Minute für die Anzeige (+ Produktion, − Verbrauch). Volles Lager = 0 für begrenzte Waren.
export function bilanzProMinute(karte, z, D) {
  const b = {};
  for (const { gid, g } of alleGebaeude(z)) {
    if (gebaeudeDef(D, g.typ)?.rohstoff?.length > 1) {   // Mine: jedes Erz für sich (feste und automatische Aufteilung)
      for (const t of foerderTeile(karte, z, D, gid, g)) if (!t.erschoepft && !lagerVoll(z, D, t.ertrag)) b[t.ertrag] = (b[t.ertrag] || 0) + t.menge;
      continue;
    }
    const p = sollProMin(karte, z, D, gid, g);
    if (!p || p.erschoepft) continue;
    if (lagerVoll(z, D, p.ertrag)) continue;
    b[p.ertrag] = (b[p.ertrag] || 0) + p.menge;
  }
  // Schmelzen: + Ergebnis, − Zutaten. Wechselt sie gerade ab (Bronze/Eisen), teilt sich der Ertrag auf beide auf.
  // Liegt von einer Zutat weniger im Lager, als die Schmelzen in einer Minute brauchen, und kommt etwas nach (z. B. aus
  // der Mine), schaffen sie auf Dauer nur, was nachkommt – dann zeigt die Anzeige den wirklichen Fluss (±0 Erz, weniger Bronze) statt
  // eines Minus, das das leere Lager gar nicht hergibt.
  const zufluss = { ...b }, laeufe = [], bedarf = {};
  for (const { gid, g } of alleGebaeude(z)) {
    if (gebaeudeDef(D, g.typ)?.rezepte && g.stufe >= 1 && mehrereRezepte(D, g)) {   // je Ware ein Ofen
      for (const l of schmelzLinien(z, D, g)) {
        const rate = l.art === "laeuft" || l.art === "bereit" ? schmelzeProMin(z, D, gid, g, l.ware) : 0;
        if (!rate) continue;
        const r = schmelzRezepte(D, g.typ, g.stufe).find((q) => q.ware === l.ware);
        laeufe.push({ r, rate });
        for (const [id, n] of Object.entries(r.zutaten)) bedarf[id] = (bedarf[id] || 0) + rate * n;
      }
      continue;
    }
    const st = gebaeudeDef(D, g.typ)?.rezepte ? schmelzeStatus(z, D, g) : null;
    const proMin = st && (st.art === "laeuft" || st.art === "bereit") ? schmelzeProMin(z, D, gid, g) : 0;
    if (!proMin) continue;
    const rz = schmelzRezepte(D, g.typ, g.stufe);
    const wechsel = rz.filter((r) => r.ware === st.ware || (hatZutaten(z, r.zutaten) && lagerPlatzFuer(z, D, r.ware) >= 1 - 1e-9));
    for (const r of wechsel) {
      const rate = proMin / wechsel.length;
      laeufe.push({ r, rate });
      for (const [id, n] of Object.entries(r.zutaten)) bedarf[id] = (bedarf[id] || 0) + rate * n;
    }
  }
  const anteil = {};   // je Zutat: welcher Teil des Bedarfs wirklich gedeckt ist (1 = alles)
  // Kommt gar nichts nach, wird der Rest im Lager wirklich verbraucht (dann bleibt das Minus, bis die Schmelze steht).
  for (const [id, n] of Object.entries(bedarf)) anteil[id] = (z.lager[id] || 0) >= n || !((zufluss[id] || 0) > 0) ? 1 : Math.min(1, zufluss[id] / n);
  for (const { r, rate } of laeufe) {
    const f = Math.min(1, ...Object.keys(r.zutaten).map((id) => anteil[id]));
    b[r.ware] = (b[r.ware] || 0) + rate * f;
    for (const [id, n] of Object.entries(r.zutaten)) b[id] = (b[id] || 0) - rate * f * n;
  }
  b.nahrung = (b.nahrung || 0) - verbrauchProMin(z, D);
  for (const k of Object.keys(b)) b[k] = runde(b[k]);
  return b;
}

// Simuliert dt Sekunden Spielzeit (in Schritten von höchstens 1 s, deterministisch).
// opts.bauAktiv (Set "gebietId/nr"): Baustellen, an denen GERADE ein Siedler baut (kommt aus der
// Bewohner-Simulation). Nur diese kommen voran – der Bau startet also erst, wenn jemand da ist.
// Ohne opts (Tests, Schnellvorlauf) läuft der Bau wie früher allein nach Zeit.
export function takt(karte, z, D, dt, opts) {
  let rest = Math.max(0, dt);
  while (rest > 1e-9) { const s = Math.min(1, rest); schritt(karte, z, D, s, opts); rest -= s; }
}

function schritt(karte, z, D, s, opts) {
  const R = D.regeln;
  // 1) Baustellen
  for (const { gid, nr, g } of alleGebaeude(z)) {
    if (g.abriss) {
      if (opts?.bauAktiv && !opts.bauAktiv.has(gid + "/" + nr)) continue;   // kein Abrissarbeiter da → ruht
      g.abriss.rest -= s;
      if (g.abriss.rest <= 1e-9) abrissAbschliessen(z, D, gid, nr);
      continue;
    }
    if (!g.bau) continue;
    if (z.eroberung?.[gid]) continue;   // Eroberung läuft: Baustelle ruht
    if (opts?.bauAktiv && !opts.bauAktiv.has(gid + "/" + nr)) continue;   // niemand baut gerade → ruht
    g.bau.rest -= s; if (g.bau.rest <= 1e-9) fertigstellen(z, D, g);
  }
  // 2) Hunger
  z.hunger = (z.lager.nahrung || 0) <= 1e-9;
  // 3) Produktion
  for (const { gid, g } of alleGebaeude(z)) for (const p of foerderTeile(karte, z, D, gid, g)) {
    if (!p || p.erschoepft) continue;
    let m = (p.menge / 60) * s;
    if (p.quelle == null) {   // Umgebung (Felder/Wasser): nur Lagergrenze
      m = Math.min(m, lagerPlatzFuer(z, D, p.ertrag));
      if (m > 0) z.lager[p.ertrag] = (z.lager[p.ertrag] || 0) + m;
      continue;
    }
    const quellRest = z.vorrat[gid][p.quelle];
    m = Math.min(m, quellRest * bonusFaktor(karte, gid, p.ertrag));
    m = Math.min(m, lagerPlatzFuer(z, D, p.ertrag));
    if (m <= 0) continue;
    z.vorrat[gid][p.quelle] = Math.max(0, quellRest - m / bonusFaktor(karte, gid, p.ertrag));
    z.lager[p.ertrag] = (z.lager[p.ertrag] || 0) + m;
  }
  // 3b) Erz-Kette: Schmelzen verarbeiten Lagerwaren, Schmieden arbeiten an der Ausrüstung
  for (const { gid, g } of alleGebaeude(z)) {
    const d = gebaeudeDef(D, g.typ);
    if (d?.rezepte) schmelzeSchritt(z, D, gid, g, s);
    else if (d?.auftraege) schmiedeSchritt(z, D, gid, g, s);
  }
  // 4) Nachwachsen (Holz, Wild, Fisch) bis zum Startwert des Gebiets
  const pct = (R.nachwachsend_prozent_min || 0) / 100 / 60 * s;
  for (const g of karte.gebiete) for (const id of R.nachwachsend || []) {
    const max = g.ressourcen[id];
    if (!max) continue;
    const v = z.vorrat[g.id];
    v[id] = Math.min(max, (v[id] || 0) + max * pct);
  }
  // 5) Verbrauch
  z.lager.nahrung = Math.max(0, (z.lager.nahrung || 0) - verbrauchProMin(z, D) / 60 * s);
  // 6) Wachstum: freie Wohnplätze + genug Nahrung → alle wachstum_s Sekunden ein neuer Siedler
  if (bevoelkerung(z) < wohnplaetze(z, D) && (z.lager.nahrung || 0) >= R.wachstum_nahrung_min && !z.hunger) {
    z.wachstum += s;
    if (z.wachstum >= R.wachstum_s - 1e-9) {
      z.wachstum = 0; z.siedler++;
      // Neuer Siedler: läuft gerade eine Baustelle, hilft er ZUERST beim Bau (bleibt frei – die Bauarbeiter
      // sind freie Siedler); erst danach füllt er eine Lücke an einem Gebäude (z. B. 1/2 → 2/2)
      z.zuweisen = (z.zuweisen || 0) + 1;
    }
  } else if (bevoelkerung(z) >= wohnplaetze(z, D)) z.wachstum = 0;
  if (z.zuweisen > 0 && !alleGebaeude(z).some(({ g }) => g.bau || g.abriss)) {
    while (z.zuweisen > 0 && freieSiedler(z) > 0) {
      let best = null, bestFrei = 0;   // ans Gebäude mit den meisten freien Arbeitsplätzen
      for (const { g } of alleGebaeude(z)) {
        if (g.stufe < 1 || g.bau || g.abriss) continue;
        const f = (stufeDef(D, g.typ, g.stufe)?.arbeiter || 0) - (g.arbeiter || 0);
        if (f > bestFrei) { best = g; bestFrei = f; }
      }
      if (!best) break;
      best.arbeiter++; z.zuweisen--;
    }
    z.zuweisen = 0;   // keine Lücke mehr (oder kein freier Siedler): wer übrig ist, bleibt frei
  }
  z.zeit += s;
}

// ---------- Infos für die Anzeige ----------
export function gebaeudeInfo(karte, z, D, gid, nr, namen, opts) {
  const g = z.bebaut[gid]?.[nr];
  if (!g) return null;
  const d = gebaeudeDef(D, g.typ), s = wirksam(D, g);
  const p = sollProMin(karte, z, D, gid, g);
  return {
    typ: g.typ, name: tx(d, "name"), icon: d.icon, text: tx(d, "text"),
    stufe: g.stufe, stufenGesamt: d.stufen.length, maxStufe: maxStufe(z, D, g.typ),
    arbeiter: g.arbeiter || 0, arbeiterMax: s?.arbeiter || 0,
    wohnplaetze: s?.wohnplaetze || 0, lager: s?.lager || 0,
    produktion: p ? { ertrag: p.ertrag, quelle: p.quelle, proMin: runde(p.menge), erschoepft: p.erschoepft, rest: p.quelle == null ? null : Math.floor(z.vorrat[gid][p.quelle] || 0) } : null,
    // Mine: Erze im Gebiet und die Aufteilung der Arbeiter darauf (erze: { id: Anzahl }, Rest = automatisch)
    erzWahl: gebaeudeDef(D, g.typ)?.rohstoff?.length > 1 ? {
      // arbeiter = so viele sind auf diesem Erz (fest + automatisch, ½ beim Abwechseln), fest = davon eingestellt
      erze: (() => { const v = erzVerteilung(z, D, gid, g, g.arbeiter || 0); return gebaeudeDef(D, g.typ).rohstoff.filter((id) => z.vorrat[gid]?.[id] != null).map((id) => ({ id, rest: Math.floor(z.vorrat[gid][id] || 0), arbeiter: v.je[id] || 0, fest: v.fest[id] || 0 })); })(),
      wechsel: erzVerteilung(z, D, gid, g, g.arbeiter || 0).wechsel, manuell: !!g.erze,
      teile: foerderTeile(karte, z, D, gid, g).map((t) => ({ ertrag: t.ertrag, proMin: runde(t.menge), erschoepft: t.erschoepft, auto: t.auto || 0, fest: t.fest || 0 })),
    } : null,
    rohstoff: d.rohstoff || null,
    lageBonus: g.lage || 0,
    abriss: g.abriss ? {
      fortschritt: g.abriss.dauer > 0 ? 1 - g.abriss.rest / g.abriss.dauer : 1, restS: Math.max(0, Math.ceil(g.abriss.rest)),
      aktiv: opts?.bauAktiv ? opts.bauAktiv.has(gid + "/" + nr) : true,
      wartet: opts?.bauAktiv && !opts.bauAktiv.has(gid + "/" + nr) ? (z.siedler === 0 ? t("Keine Siedler – der Abriss ruht", "No settlers – demolition is on hold") : t("Abrissarbeiter ist unterwegs …", "Demolition worker is on the way …")) : null,
    } : null,
    bau: g.bau ? {
      ziel: g.bau.ziel, fortschritt: g.bau.dauer > 0 ? 1 - g.bau.rest / g.bau.dauer : 1, restS: Math.max(0, Math.ceil(g.bau.rest)),
      // aktiv/wartet nur sinnvoll, wenn die Anzeige die Liste der aktiven Baustellen mitgibt
      aktiv: opts?.bauAktiv ? opts.bauAktiv.has(gid + "/" + nr) : true,
      wartet: opts?.bauAktiv && !opts.bauAktiv.has(gid + "/" + nr)
        ? (g.stufe === 0 && freieSiedler(z) === 0 ? t("Keine freien Siedler – der Bau ruht", "No free settlers – construction is on hold") : t("Wartet auf Bauarbeiter …", "Waiting for builders …")) : null,
    } : null,
    ausbau: kannAusbauen(z, D, gid, nr, namen),
    abreissbar: d.abreissbar !== false,
    // Erz-Kette: Schmelze (was gerade im Ofen ist, Rezepte, Stück/min) und Schmiede (laufender Auftrag)
    schmelze: d.rezepte && g.stufe >= 1 ? {
      ...schmelzeStatus(z, D, g), proMin: runde(schmelzeProMin(z, D, gid, g)),
      // ab Stufe 2: je Ware ein Ofen mit eigenen Arbeitern
      linien: mehrereRezepte(D, g) ? schmelzLinien(z, D, g).map((l) => ({ ...l, proMin: runde(schmelzeProMin(z, D, gid, g, l.ware)) })) : null,
      manuell: !!g.waren,
      rezepte: schmelzRezepte(D, g.typ, g.stufe), alleRezepte: schmelzRezepte(D, g.typ, d.stufen.length),
    } : null,
    schmiede: d.auftraege && g.stufe >= 1 ? {
      auftrag: g.schmieden ? { ...g.schmieden, name: tx(d.auftraege[g.schmieden.stufe], "name"), fortschritt: g.schmieden.dauer > 0 ? 1 - g.schmieden.rest / g.schmieden.dauer : 1, restS: Math.max(0, Math.ceil(g.schmieden.rest)) } : null,
      ausruestung: Object.fromEntries(AUSRUESTUNG_TYPEN.map((t) => [t, ausruestungsStufe(z, t)])),
    } : null,
  };
}
