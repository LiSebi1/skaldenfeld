import { test, gleich, wahr } from "./pruef.js";
import { STANDARD_KONTEN, findeKonto, pruefeAnmeldung, registriere } from "../src/logik/konten.js";

console.log("Konten (lokale Anmeldung):");

test("Standardkonten: Testbenutzer + normaler Benutzer", () => {
  gleich(STANDARD_KONTEN.length, 2);
  wahr(STANDARD_KONTEN.find((k) => k.konto === "test").test === true, "test ist Testbenutzer");
  wahr(STANDARD_KONTEN.find((k) => k.konto === "held").test === false, "held ist normal");
});

test("findeKonto per Name oder E-Mail (case-insensitive)", () => {
  wahr(findeKonto(STANDARD_KONTEN, "TEST"));
  wahr(findeKonto(STANDARD_KONTEN, "held@skaldenfeld.local"));
  gleich(findeKonto(STANDARD_KONTEN, "niemand"), null);
});

test("pruefeAnmeldung: richtig/falsch", () => {
  gleich(pruefeAnmeldung(STANDARD_KONTEN, "test", "test").ok, true);
  gleich(pruefeAnmeldung(STANDARD_KONTEN, "test", "falsch").grund, "passwort");
  gleich(pruefeAnmeldung(STANDARD_KONTEN, "wer", "x").grund, "unbekannt");
});

test("registriere: neu ok, vergeben abgelehnt", () => {
  const liste = [...STANDARD_KONTEN];
  const r = registriere(liste, "neuling", "neu@example.com", "geheim1");
  wahr(r.ok);
  gleich(r.konto.test, false);
  gleich(registriere(liste, "test", "x@y.z", "geheim1").grund, "konto_vergeben");
});
