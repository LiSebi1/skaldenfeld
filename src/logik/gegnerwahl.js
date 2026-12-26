// Freies Spiel, „1 gegen 1“ im Kriegsrat (Wunsch Sebastian 26.12.2026): Bedienhilfen und Texte rund um den Gegner, ohne Darstellung.
// Was gültig ist, entscheidet waehleGegner/auswahlPruefen; hier steht nur, wohin der Gegner beim Umsetzen, Tauschen und Kartenwechsel kommt.
import { GEGNER_ARTEN, TEMPI } from "./freiesspiel.js";
import { ersterAngriffMin } from "./gegner.js";
import { kartenName, waehleGegner, waehleKarte, waehlePlatz } from "./kriegsrat.js";
import { t } from "../sprache.js";

export const FRAKTIONEN = ["raben", "frost"];   // Reihenfolge in der Auswahl; was nicht in GEGNER_ARTEN steht, ist „bald“
export const LETZTER_GEGNER = "skaldenfeld-freier-gegner";
export const spielbar = (f) => GEGNER_ARTEN.includes(f);

export const fraktionName = (f) => (f === "frost" ? t("Frost", "Frost") : t("Rabenclan", "Raven Clan"));
export const anfuehrer = (f) => (f === "frost" ? t("Nebelhauch", "Mistbreath") : "Hrafnkel");
// Stärke des Gegners (Wunsch Sebastian 26.12.2026: Leicht, Mittel, Hart). Innen heißt sie weiter tempo: langsam, gleich, schnell (Adresse, Spielstand)
export const staerkeName = (tempo) => ({ langsam: t("Leicht", "Easy"), schnell: t("Hart", "Hard") }[tempo] || t("Mittel", "Medium"));
const gegenWen = (f) => (f === "frost" ? t("den Frost", "the Frost") : t("den Rabenclan", "the Raven Clan"));

// Zuletzt gewählte Fraktion und ihr Tempo (nur Bequemlichkeit auf diesem Gerät, darf fehlen)
export function letzterGegner() {
  let g = null; try { g = JSON.parse(localStorage.getItem(LETZTER_GEGNER) || "null"); } catch (_) { /* privater Modus */ }
  return { fraktion: spielbar(g?.fraktion) ? g.fraktion : GEGNER_ARTEN[0], tempo: TEMPI.includes(g?.tempo) ? g.tempo : "gleich" };
}
export function gegnerMerken(g) { try { localStorage.setItem(LETZTER_GEGNER, JSON.stringify({ fraktion: g.fraktion, tempo: g.tempo })); } catch (_) { /* privater Modus */ } }

// Freier Platz, der am weitesten weg liegt. lagen = [x, y] je Platz (0..1 auf dem Kartenbild: 1,72-mal so breit wie hoch, schräg von oben, senkrecht also halb so lang gezeichnet)
export function passenderPlatz(ich, lagen) {
  const weit = (i) => Math.hypot(lagen[i][0] - lagen[ich][0], ((lagen[i][1] - lagen[ich][1]) * 2) / 1.72);
  return lagen.map((_, i) => i).filter((i) => i !== ich).sort((a, b) => weit(b) - weit(a) || a - b)[0] ?? null;
}

// Gegner setzen, umsetzen oder ändern; ohne Platz bleibt er stehen bzw. bekommt den passenden freien
export function setzeGegner(a, neu, lagen, kamp) {
  const g = { ...letzterGegner(), ...(a.gegner || {}), ...neu };
  if (!Number.isInteger(g.platz) || g.platz === a.platz || g.platz < 0 || g.platz >= lagen.length) g.platz = passenderPlatz(a.platz, lagen);
  return waehleGegner(a, { platz: g.platz, fraktion: g.fraktion, tempo: g.tempo }, kamp);
}

// Der Spieler zieht um. Sitzt dort der Gegner, tauschen beide.
export function zieheUm(a, platz, kamp) {
  const g = a.gegner; if (!g) return waehlePlatz(a, platz, kamp);
  return waehleGegner(waehlePlatz(waehleGegner(a, null, kamp), platz, kamp), { ...g, platz: g.platz === platz ? a.platz : g.platz }, kamp);
}

// Andere Karte: der Gegner kommt mit und behält seinen Platz, wenn es ihn dort gibt und er frei ist. lagen = Plätze der neuen Karte
export function wechsleKarte(a, id, lagen, kamp) {
  const g = a.gegner, n = waehleKarte(g ? waehleGegner(a, null, kamp) : a, id, kamp);
  return !g ? n : n.karte === id ? setzeGegner(n, g, lagen, kamp) : a;
}

export const gleicherGegner = (x, y) => (!x && !y) || (!!x && !!y && x.platz === y.platz && x.fraktion === y.fraktion && x.tempo === y.tempo);

// Satz im Fuß mit Gegner: Karte, Startplatz, Vorräte, Gegner (friedlich: satz() in kriegsrat.js)
export function gegnerSatz(a) {
  const g = a.gegner, nr = a.platz + 1, dort = g.platz + 1, wen = `${gegenWen(g.fraktion)} (${staerkeName(g.tempo)})`;
  const vor = { wenig: t("wenig Vorräte", "few supplies"), viel: t("viele Vorräte", "plenty of supplies") }[a.vorrat] || t("normale Vorräte", "normal supplies");
  return `${kartenName(a.karte)}, ${t("Startplatz", "start spot")} ${nr}, ${vor}. ` + (a.bauen === "aufstieg"
    ? t(`Im Aufstieg gegen ${wen} auf Platz ${dort}.`, `Rise against ${wen} on spot ${dort}.`)
    : t(`Gegen ${wen} auf Platz ${dort}.`, `Against ${wen} on spot ${dort}.`));
}
// Steht schon ein Dorf gegen einen Gegner da
export function dorfSatz(a, g) {
  const wen = `${gegenWen(g.fraktion)} (${staerkeName(g.tempo)})`;
  return kartenName(a.karte) + ": " + (a.bauen === "aufstieg"
    ? t(`Dein Dorf im Aufstieg gegen ${wen} steht schon hier.`, `Your Rise village against ${wen} already stands here.`)
    : t(`Dein Dorf mit „Alles offen“ gegen ${wen} steht schon hier.`, `Your “Everything open” village against ${wen} already stands here.`));
}

export function gegnerTexte() {
  const [ml, mg, ms] = ["langsam", "gleich", "schnell"].map(ersterAngriffMin);   // Zahlen aus der Logik
  return {
    eins: t("1 gegen 1", "1 vs 1"),
    waehlen: t("frei, auswählen", "open, choose"),
    duHier: t("Hier beginnst du.", "You start here."),
    duHierU: t("Tippe auf einen anderen Platz, um dort zu beginnen oder einen Gegner hinzusetzen.", "Tap another spot to start there or to place a foe."),
    ichHier: t("Hier selbst beginnen", "Start here myself"),
    gegnerHier: t("Gegner hinsetzen", "Place a foe"),
    entfernen: t("Gegner entfernen", "Remove foe"),
    welcher: t("Welcher Gegner?", "Which foe?"),
    zu: t("Schließen", "Close"),
    gegner: t("Gegner", "Foe"),
    staerke: t("Stärke", "Strength"),
    tempo: Object.fromEntries(TEMPI.map((v) => [v, staerkeName(v)])),
    tempoU: {
      langsam: t(`Er wächst langsam und greift frühestens nach etwa ${ml} Minuten an. Gut für den Anfang.`, `They grow slowly and attack after about ${ml} minutes at the earliest. Good for a first try.`),
      gleich: t(`Er wächst etwa so schnell wie du und greift frühestens nach etwa ${mg} Minuten an.`, `They grow about as fast as you and attack after about ${mg} minutes at the earliest.`),
      schnell: t(`Vorsicht: Er wächst sehr schnell, kann schon nach etwa ${ms} Minuten angreifen und dich fast überrennen. Nur für erfahrene Jarle.`, `Beware: They grow very fast, can attack after only about ${ms} minutes and may nearly overrun you. For seasoned Jarls only.`)
    }
  };
}
export const zieht = (f, von) => t(`${anfuehrer(f)} zieht von Platz ${von + 1} hierher.`, `${anfuehrer(f)} moves here from spot ${von + 1}.`);
export const tauscht = (f, nach) => t(`${anfuehrer(f)} zieht dafür auf Platz ${nach + 1}.`, `${anfuehrer(f)} moves to spot ${nach + 1} instead.`);
export const tauschen = (f) => t(`Mit ${anfuehrer(f)} tauschen`, `Swap with ${anfuehrer(f)}`);
