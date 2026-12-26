// Freischalt-Baum am Handy (Entwurf „Rang für Rang“, gewählt von Sebastian am 26.12.2026): wo steht welches Feld?
// Reine Rechnung. Hochformat: Spalte in halben Feldern (1–5, ein Feld ist 2 breit), Zeile von oben nach unten. Im Querformat tauscht die Darstellung beide Achsen.
// Plätze kommen aus HANDY_ORT (aufstiegdaten.js). Felder ohne Eintrag – neue Felder, neue Ränge – bekommen von selbst einen Platz unter ihrem Vorgänger.
import { FELDER, HANDY_ORT } from "./aufstiegdaten.js";

export const SPALTEN = 6;   // halbe Felder: drei Kacheln nebeneinander
export const ZEILEN_MIN = 4;

export function handyLage(rang, felder = FELDER, orte = HANDY_ORT) {
  const liste = felder.filter((f) => f.rang === rang), eigene = new Set(liste.map((f) => f.id)), platz = {};
  const belegt = (sp, ze, breit = 2) => Object.values(platz).some(([s, z]) => z === ze && s < sp + breit && sp < s + 2);
  const passt = (o) => Array.isArray(o) && o[0] >= 1 && o[0] <= SPALTEN - 1 && o[1] >= 1 && !belegt(o[0], o[1]);
  for (const f of liste) if (passt(orte[f.id])) platz[f.id] = [orte[f.id][0], orte[f.id][1]];
  // Rückfall: Vorgänger zuerst, dann eine Zeile tiefer, möglichst in derselben Spalte
  let offen = liste.filter((f) => !platz[f.id]);
  while (offen.length) {
    const f = offen.find((x) => x.braucht.every((v) => !eigene.has(v) || platz[v])) || offen[0], vor = f.braucht.map((v) => platz[v]).filter(Boolean);
    let ze = vor.length ? Math.max(...vor.map((v) => v[1])) + 1 : 1, sp = 0;
    for (; !sp; ze++) for (const s of [vor[0]?.[0], 1, 3, 5]) if (s && !belegt(s, ze)) { platz[f.id] = [s, ze]; sp = s; break; }
    offen = offen.filter((x) => x !== f);
  }
  // Tor zum nächsten Rang: rechts neben dem Aufstiegsfeld, ist dort zu wenig Platz, darunter
  const auf = liste.find((f) => f.aufstieg); let tor = null;
  if (auf) {
    const [sp, ze] = platz[auf.id], frei = sp + 2 + 3 <= SPALTEN && !belegt(sp + 2, ze, SPALTEN - sp - 1);
    tor = { von: auf.id, zu: auf.aufstieg, sp: frei ? sp + 2 : Math.max(1, Math.min(3, sp - 1)), ze, breit: frei ? SPALTEN - sp - 1 : 4 };
    if (!frei) do tor.ze++; while (belegt(tor.sp, tor.ze, 4));
  }
  return { orte: platz, tor, zeilen: Math.max(ZEILEN_MIN, tor?.ze || 0, ...Object.values(platz).map((o) => o[1])) };
}

// Sehr lange deutsche Namen (ab 12 Buchstaben) dürfen an der Wortfuge trennen („Bogen-schützen“); zeichen = weiches Trennzeichen (HTML) oder "- " (Zeichenfläche)
export function trennbar(name, zeichen = "\u00ad") {
  return name.replace(/\p{L}{12,}/gu, (w) => w.replace(/(waffen|schützen|kämpfer|krieger|träger|handel|turm|bau)$/u, (e) => zeichen + e));
}
