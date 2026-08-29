// Lokale Konten (nur Browser, kein Server). Zwei Standardkonten:
//  - "test": Testbenutzer mit Einstellungs-/Testmenü im Spiel
//  - "held": normaler Benutzer
// Zusätzlich registrierte Konten liegen unter localStorage "skaldenfeld-konten".

export const STANDARD_KONTEN = [
  { konto: "test", email: "test@skaldenfeld.local", pw: "test", test: true, name: "Testmeister" },
  { konto: "held", email: "held@skaldenfeld.local", pw: "held", test: false, name: "Wanderer" },
];

// Findet ein Konto per Kontoname ODER E-Mail (case-insensitive) in der Liste.
export function findeKonto(liste, kennung) {
  const k = String(kennung).trim().toLowerCase();
  return liste.find((c) => c.konto.toLowerCase() === k || (c.email && c.email.toLowerCase() === k)) ?? null;
}

// Prüft Anmeldung. Liefert { ok, konto } oder { ok:false, grund }.
export function pruefeAnmeldung(liste, kennung, pw) {
  const c = findeKonto(liste, kennung);
  if (!c) return { ok: false, grund: "unbekannt" };
  if (c.pw !== pw) return { ok: false, grund: "passwort" };
  return { ok: true, konto: c };
}

// Legt ein neues (normales) Konto an, sofern der Name/die E-Mail frei ist.
export function registriere(liste, konto, email, pw) {
  if (findeKonto(liste, konto)) return { ok: false, grund: "konto_vergeben" };
  if (findeKonto(liste, email)) return { ok: false, grund: "email_vergeben" };
  const neu = { konto: konto.trim(), email: email.trim(), pw, test: false, name: konto.trim() };
  return { ok: true, konto: neu };
}
