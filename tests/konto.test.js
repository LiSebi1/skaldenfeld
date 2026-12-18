// Konten & Spielstände auf dem Server (server/konto.js) – reine Funktionen mit einem Wegwerf-Ordner
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage, kontoAnlegen, passwortPruefen, sitzungStarten, sitzungPruefen, sitzungBeenden, standSetzen as setzen, aktivSetzen, bremse, SCHLUESSEL_MUSTER, sitzungsCookie } from "../server/konto.js";
const G = "geraet-ipad-01";
const standSetzen = (a, n, k, w, z, g = G) => setzen(a, n, k, w, z, g);

console.log("Konto & Abgleich (Server):");
const ordner = mkdtempSync(join(tmpdir(), "skf-konto-"));
const A = kontoAblage(ordner);

test("Konto anlegen: Passwort nur als Hash gespeichert, prüfen klappt nur mit dem richtigen", () => {
  wahr(kontoAnlegen(A, "Sebi", "geheim-123").ok);
  const roh = readFileSync(join(ordner, "konten.json"), "utf8");
  wahr(!roh.includes("geheim-123"), "Klartext-Passwort nicht in der Datei");
  wahr(passwortPruefen(A, "sebi", "geheim-123"), "richtig (Name ohne Groß/Klein)");
  wahr(!passwortPruefen(A, "sebi", "geheim-124"), "falsches Passwort");
  wahr(!passwortPruefen(A, "niemand", "geheim-123"), "unbekannter Name");
  gleich(kontoAnlegen(A, "x", "geheim-123").ok, false, "Name zu kurz");
  gleich(kontoAnlegen(A, "anna", "kurz").ok, false, "Passwort zu kurz");
  gleich(kontoAnlegen(A, "a/b", "geheim-123").ok, false, "unerlaubte Zeichen");
});

test("Sitzung: gilt 60 Tage, Token nur als Hash gespeichert; Abmelden und Passwortwechsel beenden sie", () => {
  const t = sitzungStarten(A, "sebi", 1000);
  gleich(sitzungPruefen(A, t, 2000), "sebi");
  wahr(!readFileSync(join(ordner, "sitzungen.json"), "utf8").includes(t), "Token nicht im Klartext");
  gleich(sitzungPruefen(A, t, 1000 + 61 * 864e5), null, "nach 61 Tagen abgelaufen");
  gleich(sitzungPruefen(A, "falsch", 2000), null);
  const t2 = sitzungStarten(A, "sebi"); sitzungBeenden(A, t2); gleich(sitzungPruefen(A, t2), null, "abgemeldet");
  const t3 = sitzungStarten(A, "sebi"); kontoAnlegen(A, "sebi", "neues-passwort"); gleich(sitzungPruefen(A, t3), null, "Passwortwechsel meldet ab");
  wahr(passwortPruefen(A, "sebi", "neues-passwort"));
});

test("Spielstände: zuletzt geändert gewinnt, Älteres überschreibt nie Neueres; nur Spielstand-Schlüssel", () => {
  wahr(standSetzen(A, "sebi", "skaldenfeld-mission-m1_ankunft", "stand-ipad", 2000).uebernommen);
  gleich(standSetzen(A, "sebi", "skaldenfeld-mission-m1_ankunft", "stand-alt", 1500).uebernommen, false, "älter → abgelehnt");
  wahr(standSetzen(A, "sebi", "skaldenfeld-mission-m1_ankunft", "stand-handy", 3000).uebernommen, "neuer → übernommen");
  gleich(A.stand("sebi").eintraege["skaldenfeld-mission-m1_ankunft"], { wert: "stand-handy", zeit: 3000 });
  wahr(standSetzen(A, "sebi", "skaldenfeld-mission-m1_ankunft", null, 4000).uebernommen, "löschen (null)");
  gleich(standSetzen(A, "sebi", "skaldenfeld-app-einladung", "x", 1).ok, false, "Geräte-Einstellung wird nicht abgeglichen");
  gleich(standSetzen(A, "sebi", "../../etwas", "x", 1).ok, false, "kein Pfad");
  gleich(standSetzen(A, "sebi", "skaldenfeld-kampagne", "x".repeat(3 * 1024 * 1024 + 1), 5).code, 413, "zu groß");
  for (const k of ["skaldenfeld-kampagne", "skaldenfeld-mission-m5_gluttal", "skaldenfeld-heerfahrt-espenhain_tal"]) wahr(SCHLUESSEL_MUSTER.test(k), k);
  gleich(A.stand("anna").eintraege, {}, "Konten sind getrennt");
});

test("Fehlversuch-Bremse: je Adresse nach 6 Fehlversuchen 15 min gesperrt, Erfolg setzt zurück", () => {
  let jetzt = 0; const b = bremse(() => jetzt);
  for (let i = 0; i < 6; i++) { wahr(!b.gesperrt("1.2.3.4")); b.fehlversuch("1.2.3.4"); }
  wahr(b.gesperrt("1.2.3.4"), "gesperrt"); wahr(!b.gesperrt("5.6.7.8"), "andere Adresse frei");
  jetzt += 15 * 60e3 + 1; wahr(!b.gesperrt("1.2.3.4"), "nach 15 min wieder frei");
  for (let i = 0; i < 40; i++) b.fehlversuch("9.9.9." + i);
  wahr(b.gesperrt("8.8.8.8"), "insgesamt zu viele → alle kurz gesperrt");
});

test("Ein aktives Gerät: nach dem Öffnen auf dem Handy darf das alte Gerät nicht mehr speichern (409), bis es übernimmt", () => {
  wahr(aktivSetzen(A, "sebi", "geraet-pc-000001").ok);
  wahr(standSetzen(A, "sebi", "skaldenfeld-kampagne", "pc-1", 10000, "geraet-pc-000001").uebernommen, "PC aktiv → speichert");
  wahr(aktivSetzen(A, "sebi", "geraet-handy-0001").ok, "Handy öffnet das Spiel");
  const r = standSetzen(A, "sebi", "skaldenfeld-kampagne", "pc-2", 20000, "geraet-pc-000001");
  gleich([r.ok, r.code], [false, 409], "PC im Hintergrund überschreibt nichts – auch mit neuerer Zeit");
  wahr(standSetzen(A, "sebi", "skaldenfeld-kampagne", "handy-1", 15000, "geraet-handy-0001").uebernommen, "Handy speichert");
  wahr(aktivSetzen(A, "sebi", "geraet-pc-000001").ok, "zurück am PC: „Hier weiterspielen“");
  gleich(A.stand("sebi").eintraege["skaldenfeld-kampagne"].wert, "handy-1", "PC bekommt den Handy-Stand");
  gleich(setzen(A, "sebi", "skaldenfeld-kampagne", "x", 30000).code, 400, "ohne Geräte-Kennung abgelehnt");
  gleich(aktivSetzen(A, "sebi", "../x").ok, false, "ungültige Kennung");
});

process.on("exit", () => { try { rmSync(ordner, { recursive: true, force: true }); } catch (_) { /* egal */ } });

// Seit dem Server mit HTTPS (18.12.2026): auf dem Server bekommt das Anmelde-Cookie „Secure“ (nur über HTTPS gesendet);
// am PC (http://localhost) bleibt es ohne, sonst ginge die Anmeldung dort nicht.
test("Anmelde-Cookie: HttpOnly + SameSite=Strict immer; „Secure“ nur, wenn eingeschaltet (Server mit HTTPS)", () => {
  const ohne = sitzungsCookie("abc"), mit = sitzungsCookie("abc", { sicher: true });
  for (const c of [ohne, mit]) wahr(/^skaldenfeld_sitzung=abc; Path=\/; HttpOnly; SameSite=Strict; Max-Age=\d+/.test(c), c);
  wahr(!/Secure/.test(ohne), "ohne: kein Secure");
  wahr(/; Secure$/.test(mit), "mit: Secure");
  const weg = sitzungsCookie("", { sicher: true, loeschen: true });
  wahr(/Max-Age=0/.test(weg) && /; Secure$/.test(weg), "Abmelden löscht das Cookie (auch mit Secure)");
});
