// Geführte Einführung (Tutorial) – reine Logik ohne Darstellung, in Node testbar.
//
// Eine geführte Mission „Einführung“ auf der kleinen Karte „Lichtung am Fjord“ (src/daten/karten/lichtung.json) mit zwölf
// Schritten (Texte, Reihenfolge: src/daten/einfuehrung.json). Jeder Schritt hat eine BEDINGUNG: es geht erst weiter, wenn die
// Aktion wirklich geschehen ist (geprüft am Spielzustand, nicht an Klicks auf Text). Die Bedingungen lesen nur den
// Spielzustand z und ein paar Bedienangaben ui (Kamera bewegt, gewähltes Gebiet, Befehlsmodus, „Weiter“ gedrückt).
//
// Die Darstellung (Lichtkegel, Pfeil, Blase) steht in ../darstellung/einfuehrung.js; sie fragt hier „was ist das Ziel dieses
// Schritts?“ (ziele) und „ist er erledigt?“ (bedingung).
//
// Kampagnenstand: Die Einführung verändert den Fortschritt der Kampagne nie (keine Mission gilt als gewonnen). Einzige Ausnahme
// ist die einmalige Belohnung: kamp.einfuehrung = { fertig: true, am } und +10 Clan-Ruhm – beides steht im Kampagnenstand
// (skaldenfeld-kampagne), der mit dem Konto auf allen Geräten gleich ist.

import { alleGebaeude, freieSiedler } from "./wirtschaft.js";
import { t, tx } from "../sprache.js";

export const MISSION_ID = "einfuehrung";
export const KARTE_ID = "lichtung";
export const HEIM = "lichtung", NACHBAR = "wiesenhang", FROST = "frostmulde";
export const SPEICHER = "skaldenfeld-einfuehrung";   // nur auf diesem Gerät (nicht Teil des Konto-Abgleichs): wer neu lädt, macht dort weiter
export const NEU_REGISTRIERT = "skaldenfeld-neu-registriert";   // sessionStorage: gerade ein Konto angelegt → Einführung starten
export const NAHRUNG_GEBAEUDE = ["hof", "jaeger", "fischer", "getreidefarm"];
export const TEMPO = 2;   // die Einführung läuft mit doppelter Geschwindigkeit: Bau und Ausbildung dauern nicht ewig

// ---------- Daten ----------
export const schritte = (DATEN) => DATEN?.schritte || [];
export const schrittNach = (DATEN, nr) => schritte(DATEN).find((s) => s.nr === nr) || null;
export const anzahl = (DATEN) => schritte(DATEN).length;
export const teilVon = (DATEN, s) => (DATEN?.teile || []).find((p) => p.id === s?.teil) || null;
// Texte eines Schritts in der aktuellen Sprache (zur Laufzeit aufrufen)
export const schrittTexte = (DATEN, s) => ({ titel: tx(s, "titel"), text: tx(s, "text"), teil: tx(teilVon(DATEN, s), "name") });
export const abzeichen = (DATEN) => tx(DATEN?.belohnung, "abzeichen");

// Kampagnen-Daten mit genau einer Mission „Einführung“ (Kopie; K bleibt unverändert). Freischaltungen: die Basis der Kampagne.
// Wie herausforderungK(): der echte Kampagnenstand des Spielers wird dadurch nie angefasst.
export function einfuehrungK(K, DATEN) {
  const m = DATEN.mission;
  const mission = { ...m, nr: 1, neu: {}, belohnung: {}, film: [], story: null, heerfahrt: "einfuehrung", aendern: m.aendern || {} };
  return { ...K, heerfahrten: [{ id: "einfuehrung", name: t("Einführung", "Introduction"), missionen: [mission] }], welt: { akte: [], stationen: {} } };
}

// ---------- Stand im Spielzustand ----------
export const aktuellerSchritt = (z) => Math.max(1, Math.floor(z?.einfuehrung?.schritt || 1));
export function setzeSchritt(z, nr) { z.einfuehrung = { ...(z.einfuehrung || {}), schritt: nr }; return nr; }

// ---------- Hilfen auf dem Spielzustand ----------
const fertigeGebaeude = (z, typen) => alleGebaeude(z).filter(({ g }) => typen.includes(g.typ) && g.stufe >= 1 && !g.bau && !g.abriss);
const imBauGebaeude = (z, typen) => alleGebaeude(z).filter(({ g }) => typen.includes(g.typ) && g.bau && g.stufe < 1);
const freierPlatz = (z, gid = HEIM) => (z.bebaut?.[gid] || []).findIndex((b) => !b);
const baufortschritt = (g) => (g.bau && g.bau.dauer > 0 ? Math.max(0, Math.min(99, Math.floor((1 - g.bau.rest / g.bau.dauer) * 100))) : 0);
const imBauText = (z, typen) => {
  const b = imBauGebaeude(z, typen)[0];
  return b ? t("Wird gebaut … " + baufortschritt(b.g) + " %", "Under construction … " + baufortschritt(b.g) + "%") : null;
};
const armee = (z) => z.armee?.einheiten || [];
const faehigGenutzt = (z, id) => (z.armee?.faehig?.[id] ?? 0) > 0;

// ---------- Beobachtung (Schritt 4) ----------
// Neue Gebäude holen sich freie Siedler von selbst. Damit „Arbeiter zuteilen“ wirklich geübt wird, muss der Spieler einen Arbeiter
// mit Minus wegnehmen und mit Plus zurückgeben. Die Anzeige ruft beobachte() bei jeder Prüfung auf; es merkt in ui die Zahl beim
// Beginn des Schritts (arbeiterStart) und die kleinste seither (arbeiterMin). Ändert ui, nie den Spielzustand.
export function beobachte(id, z, ui) {
  if (id !== "arbeiter") return ui;
  const h = fertigeGebaeude(z, ["holzfaeller"])[0];
  if (!h) return ui;
  const n = h.g.arbeiter || 0;
  if (ui.arbeiterStart == null) ui.arbeiterStart = n;
  ui.arbeiterMin = Math.min(ui.arbeiterMin == null ? n : ui.arbeiterMin, n);
  return ui;
}

// ---------- Bedingungen ----------
// ctx = { z: Spielzustand, ui: { kameraBewegt, auswahl: { typ, id, nr? }|null, befehlsmodus, weiter, arbeiterStart, arbeiterMin } }
// Ergebnis: { ok: bool, hinweis: string|null } – hinweis hilft, wenn etwas fehlt (nur Anzeige)
export function bedingung(id, ctx) {
  const z = ctx.z || {}, ui = ctx.ui || {};
  const ja = { ok: true, hinweis: null };
  const nein = (hinweis) => ({ ok: false, hinweis: hinweis || null });
  switch (id) {
    case "karte": return ui.kameraBewegt ? ja : nein();
    case "gebiet": return ui.auswahl && ui.auswahl.id === HEIM ? ja : nein();
    case "holzfaeller": return fertigeGebaeude(z, ["holzfaeller"]).length ? ja : nein(imBauText(z, ["holzfaeller"]));
    case "arbeiter": {   // Arbeiter mit Minus weggenommen UND mit Plus zurückgegeben
      const h = fertigeGebaeude(z, ["holzfaeller"])[0];
      if (!h || ui.arbeiterStart == null) return nein();
      const n = h.g.arbeiter || 0, gesenkt = (ui.arbeiterMin ?? n) < ui.arbeiterStart;
      if (gesenkt && n >= ui.arbeiterStart) return ja;
      return nein(gesenkt ? t("Gib den Arbeiter jetzt mit dem Plus zurück.", "Now give the worker back with the plus button.") : null);
    }
    case "vorraete": return ui.weiter ? ja : nein();
    case "wohnhaus": return fertigeGebaeude(z, ["haus"]).length ? ja : nein(imBauText(z, ["haus"]));
    case "nahrung": return fertigeGebaeude(z, NAHRUNG_GEBAEUDE).length ? ja : nein(imBauText(z, NAHRUNG_GEBAEUDE));
    case "besetzen": return z.besitz?.[NACHBAR] === "spieler" ? ja : nein();
    case "krieger": {
      const halle = fertigeGebaeude(z, ["kriegerhalle"]).length > 0;
      if (halle && armee(z).some((u) => u.seite === "spieler" && u.typ === "krieger")) return ja;
      if (!halle) return nein(imBauText(z, ["kriegerhalle"]));
      const unterwegs = alleGebaeude(z).some(({ g }) => g.typ === "kriegerhalle" && (g.ausbildung || []).length);
      return nein(unterwegs ? t("Der Krieger ist unterwegs zur Halle …", "The warrior is on his way to the hall …")
        : freieSiedler(z) < 1 ? t("Kein freier Siedler: nimm in einer Hütte mit dem Minus einen Arbeiter weg.", "No free settler: take a worker out of a hut with the minus button.") : null);
    }
    case "angriff": {
      const marsch = armee(z).some((u) => u.seite === "spieler" && u.ziel && u.ziel.gid === FROST);
      return marsch || z.armee?.befreit?.[FROST] || z.besitz?.[FROST] === "spieler" ? ja : nein();
    }
    case "faehigkeiten": return faehigGenutzt(z, "schlachtruf") && faehigGenutzt(z, "heilung") ? ja
      : nein(!armee(z).some((u) => u.seite === "spieler" && u.typ === "jarl" && u.lp > 0) ? t("Der Jarl ist gefallen – er kehrt gleich zurück.", "The Jarl has fallen – he will return shortly.") : null);
    case "ziele": return ui.weiter ? ja : nein();
    default: return nein();
  }
}

// ---------- Ziel des Lichtkegels ----------
// Liste von Kandidaten, der erste sichtbare gilt – vom „weitesten“ zum „ersten“ Bedienelement (z. B. erst der Bauen-Knopf, wenn das
// Bau-Menü schon offen ist, sonst ein freier Bauplatz, sonst das Gebiet). Arten:
//   { dom: "<CSS-Auswahl>" }                         ein Bedienelement der Seite
//   { platz: { gebiet, nr } }                        ein Bauplatz auf der Karte
//   { gebiet: "<id>" }                               ein Gebiet auf der Karte
export function ziele(id, ctx) {
  const z = ctx.z || {}, ui = ctx.ui || {};
  const frei = freierPlatz(z);
  const platzFrei = frei >= 0 ? [{ platz: { gebiet: HEIM, nr: frei } }] : [];
  // Wird so ein Gebäude gerade gebaut, zeigt der Lichtkegel die Baustelle (nicht einen weiteren freien Platz – sonst würde man doppelt bauen)
  const bauen = (typ, typen = [typ]) => {
    const b = imBauGebaeude(z, typen)[0];
    return b ? [{ platz: { gebiet: b.gid, nr: b.nr } }] : [{ dom: '[data-bot="bauen:' + typ + '"]' }, { dom: "#info .kachel.frei" }, ...platzFrei, { gebiet: HEIM }];
  };
  switch (id) {
    case "karte": return [{ dom: "#b-rein" }];
    case "gebiet": return [{ gebiet: HEIM }];
    case "holzfaeller": return bauen("holzfaeller");
    case "arbeiter": {
      const h = fertigeGebaeude(z, ["holzfaeller"])[0], gesenkt = ui.arbeiterStart != null && (ui.arbeiterMin ?? ui.arbeiterStart) < ui.arbeiterStart;
      return [{ dom: gesenkt ? '[data-bot="arbeiter+"]:not([disabled])' : '[data-bot="arbeiter-"]:not([disabled])' }, ...(h ? [{ platz: { gebiet: h.gid, nr: h.nr } }] : []), { gebiet: HEIM }];
    }
    case "vorraete": return [{ dom: "#res" }];
    case "wohnhaus": return bauen("haus");
    case "nahrung": {
      const b = bauen("jaeger", NAHRUNG_GEBAEUDE);
      return b[0].platz ? b : [{ dom: '[data-bot="bauen:jaeger"]' }, { dom: '[data-bot="bauen:hof"]' }, ...b.slice(1)];
    }
    case "besetzen": return [{ dom: '[data-bot="besetzen"]:not([disabled])' }, { dom: "#info .zurueck, #info .p-link" }, { gebiet: NACHBAR }];   // Plan-Fenster eines Bauplatzes → zurück zum Gebiet
    case "krieger": {
      const fertig = fertigeGebaeude(z, ["kriegerhalle"])[0];
      if (!fertig) return bauen("kriegerhalle");
      if ((fertig.g.ausbildung || []).length) return [{ platz: { gebiet: fertig.gid, nr: fertig.nr } }];   // einer ist schon unterwegs
      return [{ dom: '[data-bot="ausbilden:krieger"]:not([disabled])' }, { platz: { gebiet: fertig.gid, nr: fertig.nr } }];
    }
    case "angriff": return ui.befehlsmodus ? [{ gebiet: FROST }] : [{ dom: "#b-armee" }];
    case "faehigkeiten": return [{ dom: "#faehig .fk:not([disabled])" }, { dom: "#faehig" }];
    case "ziele": return [{ dom: "#ziele:not([hidden])" }, { dom: "#b-ziele:not([hidden])" }];
    default: return [];
  }
}

// ---------- Belohnung (einmalig) ----------
// Erster Abschluss: Abzeichen + Clan-Ruhm im Kampagnenstand; jeder weitere Abschluss ändert nichts mehr (auch nicht bei Wiederholung).
// Ergebnis: { neu: bool, ruhm: n } – neu = wurde jetzt vergeben (für „+10 Clan-Ruhm“ im Abschlussfenster)
export function belohnungVergeben(kamp, DATEN, jetzt = Date.now()) {
  if (kamp.einfuehrung && kamp.einfuehrung.fertig) return { neu: false, ruhm: 0 };
  const ruhm = DATEN?.belohnung?.ruhm ?? 10;
  kamp.einfuehrung = { fertig: true, am: jetzt };
  kamp.clanRuhm = (kamp.clanRuhm || 0) + ruhm;
  return { neu: true, ruhm };
}
export const hatAbzeichen = (kamp) => !!(kamp && kamp.einfuehrung && kamp.einfuehrung.fertig);

// ---------- Start ----------
// Startet die Einführung nach der Anmeldung? Nur direkt nach einer NEUEN Registrierung, nur einmal (Flag wird beim Lesen verbraucht),
// nie bei einem Stand mit Kampagnen-Fortschritt (z. B. ein Spielstand ohne Konto, der ins neue Konto wanderte) oder fertiger Einführung.
export function startetNachRegistrierung({ neuRegistriert, angemeldet, kamp }) {
  if (!neuRegistriert || !angemeldet) return false;
  if (hatAbzeichen(kamp)) return false;
  if (Object.keys((kamp && kamp.missionen) || {}).length > 0) return false;
  return true;
}
