// Winziger, abhängigkeitsfreier Test-Runner. Läuft auf jedem Node ab v14.
// Nutzung: import { test, gleich, wahr, bericht } und am Ende bericht() aufrufen.

let bestanden = 0;
let fehlgeschlagen = 0;
const fehler = [];

export function test(name, fn) {
  try {
    fn();
    bestanden++;
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
  } catch (e) {
    fehlgeschlagen++;
    fehler.push({ name, e });
    console.log(`  \x1b[31m✗\x1b[0m ${name}\n      ${e.message}`);
  }
}

export function gleich(ist, soll, hinweis = "") {
  const a = JSON.stringify(ist);
  const b = JSON.stringify(soll);
  if (a !== b) throw new Error(`${hinweis} erwartet ${b}, war ${a}`);
}

export function wahr(bedingung, hinweis = "") {
  if (!bedingung) throw new Error(hinweis || "erwartet: wahr");
}

export function bericht() {
  console.log(`\n${bestanden} bestanden, ${fehlgeschlagen} fehlgeschlagen`);
  if (fehlgeschlagen > 0) process.exit(1);
}
