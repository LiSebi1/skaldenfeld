import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";

const lies = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

console.log("Tests für Freies Spiel (tests/freies-spiel.test.js):");

test("Fahrplan enthält neuen Punkt (DE/EN)", () => {
  const de = lies("../web/index.html");
  const en = lies("../web/en.html");
  
  const dePunkt = "Freies Spiel: Karte und Gegner selbst wählen oder in Ruhe bauen";
  const enPunkt = "Free play: pick your map and enemies, or just build in peace";
  
  // Prüfe, ob der Punkt im Abschnitt id="fahrplan" mit Klasse fp-arbeit vorkommt
  const deFahrplan = de.match(/<section[^>]*id="fahrplan"[^>]*>([\s\S]*?)<\/section>/);
  const enFahrplan = en.match(/<section[^>]*id="fahrplan"[^>]*>([\s\S]*?)<\/section>/);
  
  wahr(deFahrplan, "DE: Fahrplan-Abschnitt gefunden");
  wahr(enFahrplan, "EN: Fahrplan-Abschnitt gefunden");
  
  const deAbschnitt = deFahrplan[1];
  const enAbschnitt = enFahrplan[1];
  
  const deVorkommen = deAbschnitt.split(dePunkt).length - 1;
  const enVorkommen = enAbschnitt.split(enPunkt).length - 1;
  
  gleich(deVorkommen, 1, "DE: Punkt kommt genau einmal im Fahrplan vor");
  gleich(enVorkommen, 1, "EN: Punkt kommt genau einmal im Fahrplan vor");
  
  wahr(deAbschnitt.includes(`class="fp-arbeit"`), "DE: Klasse fp-arbeit vorhanden");
  wahr(enAbschnitt.includes(`class="fp-arbeit"`), "EN: Klasse fp-arbeit vorhanden");
});

test("Kampagnenkarte ohne Freies Spiel; der Weg dorthin führt über den Startbildschirm", () => {
  const kampagne = lies("../src/darstellung/kampagne.js");
  const heerfahrt = lies("../src/darstellung/heerfahrt.js");
  
  wahr(!kampagne.includes("onFrei"), "kampagne.js: onFrei nicht mehr vorhanden");
  wahr(heerfahrt.includes("onFrei: zeigeFrei"), "heerfahrt.js: der Startbildschirm öffnet den Kriegsrat");
  wahr(!kampagne.includes("Freies Spiel"), "kampagne.js: 'Freies Spiel' nicht mehr vorhanden");
});

test("Speichernamen in heerfahrt.js bleibt erhalten", () => {
  const heerfahrt = lies("../src/darstellung/heerfahrt.js");
  wahr(heerfahrt.includes("skaldenfeld-heerfahrt-"), "heerfahrt.js: Speichernamen 'skaldenfeld-heerfahrt-' vorhanden");
});
