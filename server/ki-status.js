// Auslastung der lokalen KI im Admin („🖥️ Lokale KI“): Ein kleines Programm auf dem PC meldet den Zustand der Rechner und den
// laufenden Auftrag an POST /api/extern/ki-status (Bearer-Schlüssel, eigener, nur als SHA-256 gespeichert). Der Server fragt
// selbst nie nach Hause. Live-Stand nur im Arbeitsspeicher, auf der Platte liegt nur die Liste der fertigen Aufträge (30 Tage, ohne Texte).
//   ki-status-schluessel.json { hash, an, erstellt }    ki-status.json { liste: [ … ] }
import { sende, koerper } from "./konto.js";
import { statusSchluesselPruefen } from "./social-status.js";

export const KI_GRENZEN = {
  koerper: 128*1024, rechner: 3, gruppen: 4, karten: 12, auftraege: 4, verlauf: 120, text: 4000, name: 80, titel: 120, liste: 200, alleTage: 30
};

const RECHNER_IDS = ["cluster", "ki3", "pc"];
const ZUSTAENDE = ["frei", "arbeitet", "aus"];
const ARTEN = ["tut", "denkt", "sagt", "ok", "fehler"];
const ERGEBNISSE = [null, "uebernommen", "nachgebessert", "verworfen", "abgebrochen"];

function sauberenText(v, max) {
  if (typeof v !== "string") return null;
  let s = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  if (s.length > max) s = s.slice(0, max);
  return s;
}

function grenze(v, min, max) {
  if (typeof v !== "number" || !isFinite(v)) return null;
  if (v < min || v > max) return null;
  return v;
}

function istObj(o) {
  return o !== null && typeof o === "object" && !Array.isArray(o);
}

// Zusatzangaben zum laufenden Auftrag (Phase, Tempo, Dateien, aktuelle Stelle, letzte Zeilen Code, Auftragstext): alles freiwillig, Unbrauchbares fällt weg
const PHASEN = ["liest", "denkt", "schreibt"];
function detailsPruefen(d) {
  if (!istObj(d)) return null;
  return { phase: PHASEN.includes(d.phase) ? d.phase : null, zeichen: grenze(d.zeichen, 0, 1e7), tempo: grenze(d.tempo, 0, 1e5), schaetzung: grenze(d.schaetzung, 1, 86400),
    gerade: sauberenText(d.gerade, KI_GRENZEN.titel), code: sauberenText(d.code, 6000),
    dateien: (Array.isArray(d.dateien) ? d.dateien : []).slice(0, 12).filter(istObj).map((x) => ({ name: sauberenText(x.name, KI_GRENZEN.titel) || "", zeilen: grenze(x.zeilen, 0, 1e6) || 0 })) };
}

export function kiPruefen(b, jetzt) {
  if (!istObj(b)) return { ok: false, grund: "Meldung muss ein Objekt sein." };
  if (!Array.isArray(b.rechner)) return { ok: false, grund: "rechner muss ein Array sein." };
  if (b.rechner.length > KI_GRENZEN.rechner) return { ok: false, grund: "Zu viele Rechner." };
  if (!Array.isArray(b.auftraege)) return { ok: false, grund: "auftraege muss ein Array sein." };
  if (b.auftraege.length > KI_GRENZEN.auftraege) return { ok: false, grund: "Zu viele Aufträge." };

  const rechner = [];
  const laufende = new Set();

  for (const r of b.rechner) {
    if (!istObj(r)) return { ok: false, grund: "Rechner-Eintrag muss ein Objekt sein." };
    if (!RECHNER_IDS.includes(r.id)) return { ok: false, grund: "Unbekannte Rechner-ID." };
    if (!ZUSTAENDE.includes(r.zustand)) return { ok: false, grund: "Unbekannter Zustand." };
    
    const modell = sauberenText(r.modell, KI_GRENZEN.text);
    if (modell === null) return { ok: false, grund: "modell muss ein Text sein." };

    if (!Array.isArray(r.gruppen)) return { ok: false, grund: "gruppen muss ein Array sein." };
    if (r.gruppen.length > KI_GRENZEN.gruppen) return { ok: false, grund: "Zu viele Gruppen." };

    const gruppen = [];
    for (const g of r.gruppen) {
      if (!istObj(g)) return { ok: false, grund: "Gruppen-Eintrag muss ein Objekt sein." };
      const name = sauberenText(g.name, KI_GRENZEN.name);
      if (name === null) return { ok: false, grund: "Gruppenname muss ein Text sein." };
      
      if (!Array.isArray(g.karten)) return { ok: false, grund: "karten muss ein Array sein." };
      if (g.karten.length > KI_GRENZEN.karten) return { ok: false, grund: "Zu viele Karten." };

      const karten = [];
      for (const k of g.karten) {
        if (!istObj(k)) return { ok: false, grund: "Karten-Eintrag muss ein Objekt sein." };
        const kName = sauberenText(k.name, KI_GRENZEN.name);
        if (kName === null) return { ok: false, grund: "Kartenname muss ein Text sein." };

        const last = grenze(k.last, 0, 100);
        const belegt = grenze(k.belegt, 0, 1000);
        const gesamt = grenze(k.gesamt, 0, 1000);
        const temperatur = grenze(k.temperatur, -20, 150);
        const benutzt = typeof k.benutzt === "boolean" ? k.benutzt : false;
        const fehler = sauberenText(k.fehler, KI_GRENZEN.text);

        karten.push({ name: kName, last, belegt, gesamt, temperatur, benutzt, fehler });
      }
      gruppen.push({ name, karten });
    }
    rechner.push({ id: r.id, zustand: r.zustand, modell, gruppen });
  }

  const auftraege = [];
  for (const a of b.auftraege) {
    if (!istObj(a)) return { ok: false, grund: "Auftrags-Eintrag muss ein Objekt sein." };
    const id = sauberenText(a.id, KI_GRENZEN.name);
    if (id === null) return { ok: false, grund: "Auftrags-ID muss ein Text sein." };
    const titel = sauberenText(a.titel, KI_GRENZEN.titel);
    if (titel === null) return { ok: false, grund: "Auftrags-Titel muss ein Text sein." };
    
    if (!["cluster", "ki3"].includes(a.rechner)) return { ok: false, grund: "Auftrag-Rechner muss cluster oder ki3 sein." };
    
    if (typeof a.start !== "number" || !isFinite(a.start)) return { ok: false, grund: "start muss eine endliche Zahl sein." };
    if (a.start > jetzt + 3600000) return { ok: false, grund: "start darf nicht mehr als 1 Stunde in der Zukunft liegen." };
    
    let fertig = null;
    if (a.fertig !== null) {
      if (typeof a.fertig !== "number" || !isFinite(a.fertig)) return { ok: false, grund: "fertig muss eine endliche Zahl sein." };
      if (a.fertig > jetzt + 3600000) return { ok: false, grund: "fertig darf nicht mehr als 1 Stunde in der Zukunft liegen." };
      fertig = a.fertig;
    }
    
    if (!ERGEBNISSE.includes(a.ergebnis)) return { ok: false, grund: "Unbekanntes Ergebnis." };

    if (!Array.isArray(a.verlauf)) return { ok: false, grund: "verlauf muss ein Array sein." };
    if (a.verlauf.length > KI_GRENZEN.verlauf) {
      a.verlauf = a.verlauf.slice(-KI_GRENZEN.verlauf);
    }

    const verlauf = [];
    for (const v of a.verlauf) {
      if (!istObj(v)) return { ok: false, grund: "Verlauf-Eintrag muss ein Objekt sein." };
      if (!ARTEN.includes(v.art)) return { ok: false, grund: "Unbekannte Verlaufsart." };
      const text = sauberenText(v.text, KI_GRENZEN.text);
      if (text === null) return { ok: false, grund: "Verlaufstext muss ein Text sein." };
      verlauf.push({ art: v.art, text });
    }

    if (fertig === null) {
      if (laufende.has(a.rechner)) return { ok: false, grund: "Mehr als ein laufender Auftrag pro Rechner." };
      laufende.add(a.rechner);
    }

    auftraege.push({ id, titel, rechner: a.rechner, start: a.start, fertig, ergebnis: a.ergebnis, verlauf, ...(fertig === null ? { auftrag: sauberenText(a.auftrag, 6000), details: detailsPruefen(a.details) } : {}) });
  }

  return { ok: true, stand: { rechner, auftraege } };
}

export function kiNeu() {
  return { letzte: 0, stand: null, liste: [] };
}

export function kiAufnehmen(z, stand, jetzt) {
  z.letzte = jetzt;
  z.stand = stand;
  
  const neueListe = [...z.liste];
  
  for (const a of stand.auftraege) {
    if (a.fertig !== null) {
      const eintrag = { id: a.id, titel: a.titel, rechner: a.rechner, start: a.start, fertig: a.fertig, ergebnis: a.ergebnis };
      const idx = neueListe.findIndex(e => e.id === a.id);
      if (idx !== -1) {
        neueListe[idx] = eintrag;
      } else {
        neueListe.push(eintrag);
      }
    }
  }

  neueListe.sort((a, b) => b.fertig - a.fertig);
  
  const grenzeZeit = jetzt - KI_GRENZEN.alleTage * 24 * 60 * 60 * 1000;
  z.liste = neueListe.filter(e => e.fertig >= grenzeZeit).slice(0, KI_GRENZEN.liste);
  
  return z;
}

// Stand für den Admin. stunden[23] = laufende Stunde, stunden[0] = vor 23 Stunden (Minuten, in denen gearbeitet wurde).
// Volle Stunden liegen in Wien und UTC gleich, darum genügt das Rechnen mit Zeitstempeln.
export function kiAnsicht(z, jetzt) {
  const STUNDE = 3600000;
  const alterS = z.letzte ? Math.max(0, Math.floor((jetzt - z.letzte) / 1000)) : null;
  const rechner = z.stand ? z.stand.rechner : [];
  const laufend = z.stand && alterS !== null && alterS <= 90 ? z.stand.auftraege.filter(a => a.fertig === null) : [];
  const dtf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Vienna" });
  const tag = dtf.format(new Date(jetzt));
  const beginn = Math.floor(jetzt / STUNDE) * STUNDE - 23 * STUNDE;

  // Hilfsfunktion zur Berechnung von Tages- und Stundenstatistiken
  function zahlen(eintraege) {
    const heute = { anzahl: 0, minuten: 0, uebernommen: 0, nachgebessert: 0, verworfen: 0 };
    const stunden = new Array(24).fill(0);
    
    for (const a of eintraege) {
      const istFertig = a.fertig !== null;
      const ende = istFertig ? a.fertig : jetzt;
      
      // Tagesstatistik nur für fertige Aufträge
      if (istFertig && dtf.format(new Date(a.fertig)) === tag) {
        heute.anzahl++;
        heute.minuten += Math.max(0, a.fertig - a.start) / 60000;
        if (a.ergebnis === "uebernommen") heute.uebernommen++;
        else if (a.ergebnis === "nachgebessert") heute.nachgebessert++;
        else if (a.ergebnis === "verworfen") heute.verworfen++;
      }
      
      // Stundenstatistik für alle (auch laufende)
      for (let i = 0; i < 24; i++) {
        const von = beginn + i * STUNDE;
        stunden[i] += Math.max(0, Math.min(ende, von + STUNDE) - Math.max(a.start, von)) / 60000;
      }
    }
    
    heute.minuten = Math.round(heute.minuten);
    return { heute, stunden: stunden.map(s => Math.round(s * 10) / 10) };
  }

  const alleAuftraege = [...z.liste, ...laufend];
  const clusterAuftraege = alleAuftraege.filter(a => a.rechner === "cluster");
  const ki3Auftraege = alleAuftraege.filter(a => a.rechner === "ki3");

  const basis = zahlen(alleAuftraege);
  const nachCluster = zahlen(clusterAuftraege);
  const nachKi3 = zahlen(ki3Auftraege);

  return {
    jetzt, letzte: z.letzte, alterS, rechner, laufend, liste: z.liste.slice(0, 20),
    heute: basis.heute,
    stunden: basis.stunden,
    nach: {
      cluster: nachCluster,
      ki3: nachKi3
    }
  };
}

// ---------- HTTP ----------
const FALSCH_PRO_STUNDE = 30, POSTS_PRO_MINUTE = 60;
const ipVon = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "?";
// A: kiSchluessel(), kiListe(), kiListeSchreiben(l). Rückgabe: Handler mit .ansicht() für den Admin
export function kiHandler(A, { jetzt = () => Date.now() } = {}) {
  const z = { ...kiNeu(), liste: A.kiListe() };
  const falsch = new Map(); let treffer = [], gespeichert = JSON.stringify(z.liste);
  const frisch = (l, ms) => l.filter((t) => jetzt() - t < ms);
  const handler = async (req, res) => {
    if (req.url.split("?")[0] !== "/api/extern/ki-status") return false;
    if (req.method !== "POST") return sende(res, 405, { fehler: "Nur POST" }), true;
    const ip = ipVon(req), fehl = frisch(falsch.get(ip) || [], 3600e3);
    if (fehl.length >= FALSCH_PRO_STUNDE) return sende(res, 429, { fehler: "Zu viele Fehlversuche" }), true;
    const m = /^Bearer\s+(\S+)\s*$/i.exec(String(req.headers.authorization || ""));
    const recht = statusSchluesselPruefen({ statusSchluessel: () => A.kiSchluessel() }, m ? m[1] : "");
    if (recht === "falsch") { if (falsch.size > 5000) falsch.clear(); falsch.set(ip, [...fehl, jetzt()]); return sende(res, 401, { fehler: "Schlüssel fehlt oder ist falsch" }), true; }
    if (recht === "abgeschaltet") return sende(res, 403, { fehler: "Ausgeschaltet" }), true;
    treffer = frisch(treffer, 60e3);
    if (treffer.length >= POSTS_PRO_MINUTE) return sende(res, 429, { fehler: "Zu viele Meldungen" }), true;
    treffer.push(jetzt());
    try {
      const p = kiPruefen(await koerper(req, KI_GRENZEN.koerper), jetzt());
      if (!p.ok) return sende(res, 400, { fehler: p.grund }), true;
      kiAufnehmen(z, p.stand, jetzt());
      const neu = JSON.stringify(z.liste);
      if (neu !== gespeichert) { A.kiListeSchreiben(z.liste); gespeichert = neu; }   // nur bei Änderung auf die Platte
      return sende(res, 200, { ok: true }), true;
    } catch (e) {
      return sende(res, e.code === 413 ? 413 : 400, { fehler: e.code === 413 ? "Zu groß" : "Fehlerhafte Anfrage" }), true;
    }
  };
  handler.ansicht = () => kiAnsicht(z, jetzt());
  return handler;
}
