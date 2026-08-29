// Rundenbasierter Kampf (Entscheidung: rundenbasiert).
// Spieler und Gegner handeln abwechselnd. Reine Logik – der Zufall wird als
// Funktion hereingereicht (Standard: Math.random), damit Tests deterministisch bleiben.

import * as Inv from "./inventar.js";
import { erfahrungGeben } from "./skills.js";

const SPIELER_BASIS_HP = 20;   // Grund-Lebenspunkte
const HP_PRO_LEVEL = 2;        // zusätzliche HP je Kampf-Level

export function spielerMaxHp(spieler) {
  return SPIELER_BASIS_HP + spieler.skillLevel("kampf") * HP_PRO_LEVEL;
}

// Angriffswert des Spielers: Kampf-Level + Waffe.
export function spielerAngriff(spieler, gegenstaende) {
  const level = spieler.skillLevel("kampf");
  const waffeId = spieler.ausruestung?.waffe;
  const waffe = waffeId ? gegenstaende[waffeId] : null;
  const waffenAngriff = waffe?.attribute?.angriff ?? 0;
  return level + waffenAngriff;
}

// Schadensformel: Angriff abzüglich Verteidigung, mit ±20 % Streuung, mindestens 1.
export function schaden(angriff, verteidigung, rng = Math.random) {
  const roh = Math.max(1, angriff - verteidigung);
  const streuung = 0.8 + rng() * 0.4; // 0.8 .. 1.2
  return Math.max(1, Math.round(roh * streuung));
}

// Startet einen Kampf und liefert den veränderlichen Kampfzustand.
export function neuerKampf(spieler, monster, gegenstaende) {
  return {
    spieler_hp: spielerMaxHp(spieler),
    spieler_max: spielerMaxHp(spieler),
    spieler_angriff: spielerAngriff(spieler, gegenstaende),
    gegner: monster,
    gegner_hp: monster.lebenspunkte,
    gegner_max: monster.lebenspunkte,
    log: [],
    vorbei: false,
    sieg: false,
  };
}

// Eine Angriffsrunde: erst schlägt der Spieler, dann (falls noch am Leben) der Gegner.
export function angreifen(zustand, rng = Math.random) {
  if (zustand.vorbei) return zustand;

  const anSpieler = schaden(zustand.spieler_angriff, zustand.gegner.verteidigung, rng);
  zustand.gegner_hp = Math.max(0, zustand.gegner_hp - anSpieler);
  zustand.log.push({ wer: "spieler", schaden: anSpieler });

  if (zustand.gegner_hp <= 0) {
    zustand.vorbei = true;
    zustand.sieg = true;
    return zustand;
  }

  const anGegner = schaden(zustand.gegner.angriff, 0, rng);
  zustand.spieler_hp = Math.max(0, zustand.spieler_hp - anGegner);
  zustand.log.push({ wer: "gegner", schaden: anGegner });

  if (zustand.spieler_hp <= 0) {
    zustand.vorbei = true;
    zustand.sieg = false;
  }
  return zustand;
}

// Nach dem Sieg: Erfahrung und Beute vergeben. rng entscheidet über Beute-Chancen.
// kapazitaet begrenzt den Beutel; passt ein Drop nicht mehr rein, entfällt er.
export function beuteVergeben(spieler, monster, gegenstaende, rng = Math.random, kapazitaet = Infinity) {
  const skill_ereignis = erfahrungGeben(spieler, "kampf", monster.erfahrung ?? 0);
  const erhalten = [];
  let voll = false;
  for (const drop of monster.beute ?? []) {
    if (rng() <= (drop.chance ?? 1)) {
      const def = gegenstaende[drop.id] ?? {};
      const stap = def.stapelbar ?? true;
      const anz = drop.menge ?? 1;
      if (!Inv.kannHinzufuegen(spieler.inventar, drop.id, stap, kapazitaet, anz)) { voll = true; continue; }
      Inv.hinzufuegen(spieler.inventar, drop.id, anz, stap);
      erhalten.push({ id: drop.id, menge: anz });
    }
  }
  return { skill_ereignis, beute: erhalten, voll };
}
