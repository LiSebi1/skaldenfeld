// Erzählerstimme (rein, ohne Audio – in Node testbar): welche Aufnahme gehört zu welcher Szene,
// wie lange eine Szene mit Stimme stehen bleibt. Abgespielt wird in ../darstellung/ton.js.
//
// Katalog (src/ton/erzaehler/erzaehler.json): { stimme, missionen: { <id>: { film: [ {datei,text,dauer}|null, … ], nachher: {datei,text,dauer} } } }
// Eine Aufnahme gilt NUR, wenn ihr Text genau dem gezeigten Text entspricht – sonst null (Szene bleibt still).

import { t, tx } from "../sprache.js";

export const ERZAEHLER_NACHLAUF_MS = 600;   // Pause nach dem letzten Wort, bevor die Szene weiterläuft
export const ERZAEHLER_DUCK = 0.4;          // Musik-Faktor, solange die Stimme spricht

const gueltig = (a, text) => !!a && typeof a === "object" && typeof a.datei === "string" && a.datei.length > 0
  && typeof a.text === "string" && a.text === text && Number.isFinite(a.dauer) && a.dauer > 0;

// Aufnahme zu Szene Nr. index (0-basiert, wie film[] in kampagne.json) mit dem gezeigten Text, sonst null
export function aufnahmeFilm(katalog, missionId, index, text) {
  if (typeof text !== "string" || !text) return null;
  const liste = katalog?.missionen?.[missionId]?.film;
  if (!Array.isArray(liste) || !Number.isInteger(index) || index < 0) return null;
  const a = liste[index];
  return gueltig(a, text) ? a : null;
}

// Aufnahme zum Abschluss (story.nachher): Text = die Zeilen mit je einem Leerzeichen verbunden
export function aufnahmeNachher(katalog, missionId, zeilen) {
  if (!Array.isArray(zeilen) || !zeilen.length) return null;
  const a = katalog?.missionen?.[missionId]?.nachher;
  return gueltig(a, zeilen.join(" ")) ? a : null;
}

// Aufnahme zu Schritt Nr. nr (1-basiert) der geführten Einführung mit dem gezeigten Text, sonst null.
// Katalog: { einfuehrung: { schritte: [ {datei,text,dauer} | null, … ] } } – Dateien einfuehrung/schritt-<nr>.mp3 (Englisch unter en/)
export function aufnahmeEinfuehrung(katalog, nr, text) {
  if (typeof text !== "string" || !text) return null;
  const liste = katalog?.einfuehrung?.schritte;
  if (!Array.isArray(liste) || !Number.isInteger(nr) || nr < 1) return null;
  const a = liste[nr - 1];
  return gueltig(a, text) ? a : null;
}

// Ziel-Szene am Ende des Films: Hat die Mission in film[] keine Karte mit fokus „ziele“, hängt das Spiel diese an
// (Text aus den Missionszielen). Dieselbe Regel nutzt werkzeuge/stimme/erzaehler.py – so wird sie überall vorgelesen
// (gemeldet 16.12.2026: in M1 wurden die Ziele vorgelesen, ab M2 nicht). null = die Mission hat schon eine eigene.
export function zieleSzene(mission) {
  if (!mission || (mission.film || []).some((sz) => sz.motiv === "karte" && sz.fokus === "ziele")) return null;
  return { motiv: "karte", fokus: "ziele", text: t("Deine Ziele: ", "Your objectives: ") + (mission.ziele || []).map((z) => tx(z, "text")).join(" · ") };
}
// alle Szenen-Texte eines Missionsfilms in Abspiel-Reihenfolge (ohne Titelbild)
export function filmTexte(mission) {
  const z = zieleSzene(mission);
  return [...(mission?.film || []), ...(z ? [z] : [])].map((sz) => tx(sz, "text") || "");
}

// Szenendauer in ms: mindestens die bisherige Dauer, mindestens Stimme + Nachlauf. Ohne Stimme unverändert.
export function szenenDauerMs(basisMs, stimmeSek) {
  if (!(stimmeSek > 0)) return basisMs;
  return Math.max(basisMs, Math.round(stimmeSek * 1000) + ERZAEHLER_NACHLAUF_MS);
}
