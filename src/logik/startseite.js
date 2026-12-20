// Startbildschirm (Variante C): reine Logik und Texte – kennt keine Darstellung.
// Wählt die Karte „Weiterspielen“ (nächste offene, noch nicht gewonnene Mission), zählt die Sterne und liefert die Texte
// (Deutsch/Englisch über t()). Die Oberfläche steht in ../darstellung/startseite.js.

import { alleMissionen, missionOffen, sterneSumme } from "./mission.js";
import { t, tx } from "../sprache.js";

export const DISCORD_LINK = "https://discord.gg/DJ2pAPMkG8";

// „Weiterspielen“ für den Kampagnen-Stand kamp.
// Ergebnis: { abgeschlossen, mission, nr, akt: {nr, name}|null, neu, wiederholen, sterneZuletzt: n|null }
//  - mission: die nächste offene Mission ohne Sieg (null, wenn alle gewonnen sind)
//  - neu: noch gar nichts gewonnen (Mission 1 „Starten“)
//  - wiederholen: die nächste Mission ist noch gesperrt (zu wenig Sterne für den nächsten Akt) – dann die letzte offene Mission
//  - sterneZuletzt: Sterne der zuletzt gespielten (= zuletzt mit Ergebnis abgeschlossenen) Mission, null wenn es keine gibt
export function weiterspielen(K, kamp) {
  const ms = alleMissionen(K), erg = (kamp && kamp.missionen) || {};
  const gewonnen = ms.filter((m) => erg[m.id]);
  const abgeschlossen = ms.length > 0 && gewonnen.length === ms.length;
  let mission = null, wiederholen = false;
  if (!abgeschlossen) {
    mission = ms.find((m) => !erg[m.id] && missionOffen(K, kamp || { missionen: {} }, m.id)) || null;
    if (!mission) { mission = [...ms].reverse().find((m) => missionOffen(K, kamp || { missionen: {} }, m.id)) || ms[0] || null; wiederholen = true; }
  }
  // zuletzt gespielt: laut Stand (kamp.zuletzt), wenn dort ein Ergebnis liegt – sonst die zuletzt gewonnene Mission der Reihenfolge nach
  const zu = kamp && kamp.zuletzt && kamp.zuletzt.mission;
  const zuletzt = (zu && erg[zu] && ms.find((m) => m.id === zu)) || gewonnen[gewonnen.length - 1] || null;
  const akt = mission ? aktVon(K, mission) : null;
  return { abgeschlossen, mission, nr: mission ? mission.nr : 0, akt, neu: gewonnen.length === 0, wiederholen,
    sterneZuletzt: zuletzt ? Math.max(0, Math.min(3, erg[zuletzt.id].sterne || 0)) : null };
}

// Akt einer Mission: Nummer und Name aus der Weltkarte (K.welt.akte), sonst Nummer der Heerfahrt
export function aktVon(K, m) {
  const a = ((K.welt && K.welt.akte) || []).find((x) => x.heerfahrt === m.heerfahrt);
  if (a) return { nr: a.nr, name: tx(a, "name") };
  const i = K.heerfahrten.findIndex((h) => h.id === m.heerfahrt);
  return i < 0 ? null : { nr: i + 1, name: tx(K.heerfahrten[i], "name") };
}

// „n von m ★“: gesammelte Sterne und alle möglichen (3 je Mission)
export function sterneStand(K, kamp) { return { n: sterneSumme(kamp), max: alleMissionen(K).length * 3 }; }

export const sterneZeichen = (n) => "★".repeat(n) + "☆".repeat(Math.max(0, 3 - n));

// Alle Texte der Karten (zur Laufzeit aufrufen, damit die Sprache stimmt)
export function startTexte(K, kamp) {
  const w = weiterspielen(K, kamp), s = sterneStand(K, kamp);
  const kampagne = { klein: t("Einzelspieler", "Single player"), titel: t("Kampagne", "Campaign"), zeile: t("Weltkarte · " + s.n + " von " + s.max + " ★", "World map · " + s.n + " of " + s.max + " ★") };
  let haupt;
  if (w.abgeschlossen) {
    haupt = { klein: t("Weiterspielen", "Continue"), titel: t("Kampagne abgeschlossen", "Campaign complete"),
      zeile: t("Alle Missionen gewonnen · " + s.n + " von " + s.max + " ★", "All missions won · " + s.n + " of " + s.max + " ★"), knopf: t("🗺 Zur Weltkarte", "🗺 To the world map") };
  } else {
    const m = w.mission;
    haupt = { klein: t("Weiterspielen", "Continue"), titel: tx(m, "titel"),
      zeile: t("Mission " + m.nr, "Mission " + m.nr) + (w.akt ? t(" · Akt " + w.akt.nr, " · Act " + w.akt.nr) : "")
        + (w.sterneZuletzt != null ? " · " + sterneZeichen(w.sterneZuletzt) + t(" zuletzt", " last played") : ""),
      knopf: t("▶ Starten", "▶ Start") };
  }
  return { haupt, kampagne,
    mehrspieler: { klein: t("Mit Freunden", "With friends"), titel: t("Mehrspieler", "Multiplayer"), zeile: t("Koop, Rangliste, Duell", "Co-op, ranking, duel"), bald: t("bald", "soon") } };
}

// Spruch über den Karten: [normaler Teil, hervorgehobener Teil]
export const spruch = () => [t("Das Herdfeuer ist erloschen. ", "The Hearth-Fire has gone out. "), t("Entfache es neu.", "Rekindle it.")];

// Die vier geplanten Mehrspieler-Arten (nur Vorschau, keine Abstimmung)
export function mehrspielerArten() {
  return [
    { icon: "🤝", name: t("Koop gegen Bosse", "Co-op against bosses"), text: t("Mit Freunden gemeinsam gegen Hrafnkel und den Eisriesen", "Team up with friends against Hrafnkel and the Ice Giant") },
    { icon: "🛡️", name: t("Mit Freunden gegen KI", "With friends against AI"), text: t("Eigenes Tal je Spieler, gemeinsame Gegner, Handel untereinander", "Your own vale each, shared enemies, trading among yourselves") },
    { icon: "🏆", name: t("Rangliste", "Leaderboard"), text: t("Alle gegen dieselbe KI – wer hält am längsten, wer siegt am schnellsten?", "Everyone against the same AI – who lasts longest, who wins fastest?") },
    { icon: "⚔️", name: t("Duell", "Duel"), text: t("Jarl gegen Jarl mit einem zufälligen Gegner", "Jarl against Jarl, with a random opponent") },
  ];
}

// Soll der Startbildschirm erscheinen? Nicht bei Direktlinks (?mission, ?karte, ?ansicht=kampagne), nicht beim Mitschauen, nicht beim Bot.
export function startseiteZeigen(search) {
  let q; try { q = new URLSearchParams(String(search || "")); } catch (_) { return true; }
  if (q.get("mission") || q.get("karte") || q.get("ansicht") === "kampagne" || q.has("bot") || q.has("zuschauen")) return false;
  return true;
}
