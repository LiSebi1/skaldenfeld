// „Was ist davor passiert?“ – Spur der letzten ~3 Minuten (Echtzeit) für Meldungen (Fehler/Ideen).
// Rein und ohne DOM: Ringpuffer, Zusammenfassen gleicher Einträge, Kürzen. Die Zeit kommt per Zeitfunktion (testbar).
// Nie das Spiel stören: nichts hier wirft.

export const SPUR_SEKUNDEN = 180;
export const SPUR_MAX = 400;
export const SPUR_TEXT_MAX = 200;
const ARTEN = ["aktion", "ereignis", "lage", "fehler"];

const jetztStd = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());
const kuerze = (s, n) => { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

// Einen Puffer anlegen (für Tests mehrere; im Spiel gibt es den gemeinsamen unten)
export function neueSpur(zeit = jetztStd) {
  const eintraege = [];   // { t (ms), art, basis (Text ohne „(n×)“), n }
  const text = (e) => kuerze(e.n > 1 ? kuerze(e.basis, SPUR_TEXT_MAX - 8) + " (" + e.n + "×)" : e.basis, SPUR_TEXT_MAX);
  return {
    eintrag(art, t) {
      try {
        art = ARTEN.includes(art) ? art : "aktion";
        const basis = kuerze(t, SPUR_TEXT_MAX), jetzt = zeit(), letzter = eintraege[eintraege.length - 1];
        if (!basis) return;
        if (letzter && letzter.art === art && letzter.basis === basis) { letzter.n++; letzter.t = jetzt; return; }
        eintraege.push({ t: jetzt, art, basis, n: 1 });
        while (eintraege.length > SPUR_MAX) eintraege.shift();
        while (eintraege.length && jetzt - eintraege[0].t > SPUR_SEKUNDEN * 1000) eintraege.shift();
      } catch (_) { /* nie stören */ }
    },
    // [{ s: Sekunden vor jetzt (1 Nachkommastelle), art, text }] – älteste zuerst, höchstens 180 s alt
    holen(jetzt = zeit()) {
      try {
        return eintraege.filter((e) => jetzt - e.t <= SPUR_SEKUNDEN * 1000 && jetzt - e.t >= -50)
          .map((e) => ({ s: Math.max(0, Math.round((jetzt - e.t) / 100) / 10), art: e.art, text: text(e) }));
      } catch (_) { return []; }
    },
    leeren() { eintraege.length = 0; },
  };
}

const gemeinsam = neueSpur();
export const spurEintrag = (art, text) => gemeinsam.eintrag(art, text);
export const spurHolen = (jetzt) => gemeinsam.holen(jetzt);

// Sichtbare Beschriftung eines Knopfes: aria-label, sonst Text (gekürzt). Nie Inhalte von Eingabefeldern.
export function knopfText(el) {
  try {
    if (!el) return "";
    const a = el.getAttribute && el.getAttribute("aria-label");
    if (a) return kuerze(a, 60);
    return kuerze(el.textContent || el.title || "", 60);
  } catch (_) { return ""; }
}

// Versionsvergleich MAJOR.MINOR.PATCH: ist a neuer als b? (ungültig → false)
export function neuereVersion(a, b) {
  const teile = (v) => { const m = /^\s*v?(\d+)\.(\d+)\.(\d+)/.exec(String(v || "")); return m ? [+m[1], +m[2], +m[3]] : null; };
  const x = teile(a), y = teile(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
// VERSION aus dem Text von src/version.js lesen
export function versionAusText(text) {
  const m = /VERSION\s*=\s*["'](\d+\.\d+\.\d+)["']/.exec(String(text || ""));
  return m ? m[1] : null;
}
