// Admin-Bereich & Melder (server/admin.js) – reine Funktionen mit einem Wegwerf-Ordner
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage, kontoAnlegen, passwortPruefen, sitzungStarten, sitzungPruefen, kontoSperren, geschenkSetzen, alleAbmelden, testKontoSetzen } from "../server/konto.js";
import { adminAblage, adminAnlegen, base32, base32Bytes, totpCode, totpPruefen, adminZugang, adminCookie, meldungAufnehmen,
  meldeBremse, nutzungMerken, spielerListe, geschenkAktiv, uebersicht, anhangAus, imSpielListe, IM_SPIEL_MS } from "../server/admin.js";

console.log("Admin-Bereich & Melder (Server):");
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const ordner = mkdtempSync(join(tmpdir(), "skf-admin-"));
const K = kontoAblage(ordner), A = adminAblage(ordner);

test("Google-Authenticator-Codes: offizielle Prüfwerte aus RFC 6238 (SHA1, 30 s, 6 Ziffern)", () => {
  const g = Buffer.from("12345678901234567890");
  gleich(base32(g), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  wahr(base32Bytes("gezd gnbv gy3t qojq gezd gnbv gy3t qojq").equals(g), "Base32 zurück (mit Leerzeichen, klein)");
  for (const [t, code] of [[59, "287082"], [1111111109, "081804"], [1111111111, "050471"], [1234567890, "005924"], [2000000000, "279037"]])
    gleich(totpCode(g, Math.floor(t / 30)), code, "T=" + t);
});

test("Code prüfen: ±30 s Toleranz, älter/neuer abgelehnt, derselbe Code nicht zweimal (Wiederholung)", () => {
  const geheim = base32(Buffer.from("12345678901234567890")), jetzt = 1234567890 * 1000, s = Math.floor(1234567890 / 30);
  const g = base32Bytes(geheim);
  gleich(totpPruefen(geheim, totpCode(g, s), jetzt), s, "aktuell");
  gleich(totpPruefen(geheim, totpCode(g, s - 1), jetzt), s - 1, "30 s alt");
  gleich(totpPruefen(geheim, totpCode(g, s + 1), jetzt), s + 1, "30 s voraus");
  gleich(totpPruefen(geheim, totpCode(g, s - 2), jetzt), null, "60 s alt → nein");
  gleich(totpPruefen(geheim, totpCode(g, s), jetzt, s), null, "schon benutzt → nein");
  gleich(totpPruefen(geheim, "12345", jetzt), null, "5 Ziffern");
  gleich(totpPruefen(geheim, "abcdef", jetzt), null, "keine Ziffern");
});

test("Admin anlegen: Passwort nur als Hash, mind. 12 Zeichen; neues Passwort beendet Admin-Sitzungen, --2fa-neu löscht Schlüssel", () => {
  gleich(adminAnlegen(A, "sebastian", "kurz-123").ok, false, "zu kurz");
  wahr(adminAnlegen(A, "Sebastian", "sehr-geheimes-pw-1").ok);
  wahr(!readFileSync(join(ordner, "admins.json"), "utf8").includes("sehr-geheimes-pw-1"), "kein Klartext");
  const a = A.admins(); a.sebastian.totp = "ABCDEFGH"; A.adminsSchreiben(a);
  A.sitzungenSchreiben({ x: { name: "sebastian", bis: Date.now() + 1e6 }, y: { name: "anderer", bis: Date.now() + 1e6 } });
  adminAnlegen(A, "sebastian", "neues-geheimes-pw-2");
  gleich(A.admins().sebastian.totp, "ABCDEFGH", "Schlüssel bleibt beim Passwortwechsel");
  gleich(Object.keys(A.sitzungen()), ["y"], "nur eigene Sitzungen beendet");
  adminAnlegen(A, "sebastian", "neues-geheimes-pw-2", { zweiFaktorNeu: true });
  gleich(A.admins().sebastian.totp, null, "neu einrichten");
  wahr(adminCookie("t", { sicher: true }).includes("Path=/admin; HttpOnly; SameSite=Strict") && adminCookie("t", { sicher: true }).includes("Secure"));
});

test("Zugang zu /admin: Server nur mit richtigem Caddy-Schlüssel; PC nur direkt von localhost, nie über Weiterleitung", () => {
  const req = (kopf = {}, ip = "127.0.0.1") => ({ headers: { host: "localhost:8137", ...kopf }, socket: { remoteAddress: ip } });
  const S = "a".repeat(64);
  wahr(adminZugang(req({ "x-skaldenfeld-admin": S }, "127.0.0.1"), S), "richtiger Schlüssel");
  wahr(!adminZugang(req({ "x-skaldenfeld-admin": "a".repeat(63) + "b" }), S), "falscher Schlüssel");
  wahr(!adminZugang(req({}), S), "ohne Schlüssel-Kopf");
  wahr(adminZugang(req({}), ""), "PC: localhost direkt");
  wahr(adminZugang(req({}, "::1"), ""), "PC: ::1");
  wahr(!adminZugang(req({ "x-forwarded-for": "100.1.2.3" }), ""), "PC: über Weiterleitung");
  wahr(!adminZugang(req({ "tailscale-user-login": "x@y" }), ""), "PC: über Tailscale");
  wahr(!adminZugang(req({ host: "desktop.ts.net" }), ""), "PC: fremder Host-Name");
  wahr(!adminZugang(req({}, "192.168.1.20"), ""), "PC: anderer Rechner im Netz");
});

test("Spieler sperren: keine Anmeldung, alle Geräte abgemeldet; Passwortwechsel behält Sperre und Geschenk", () => {
  kontoAnlegen(K, "anna", "anna-geheim");
  const t = sitzungStarten(K, "anna");
  wahr(kontoSperren(K, "anna", true).ok);
  wahr(!passwortPruefen(K, "anna", "anna-geheim"), "gesperrt → Passwort gilt nicht");
  gleich(sitzungPruefen(K, t), null, "Sitzung beendet");
  geschenkSetzen(K, "anna", "2027-03-31", "Tester");
  kontoAnlegen(K, "anna", "anna-neu-123");
  wahr(K.konten().anna.gesperrt && K.konten().anna.geschenkt.bis === "2027-03-31", "Felder bleiben");
  wahr(kontoSperren(K, "anna", false).ok);
  wahr(passwortPruefen(K, "anna", "anna-neu-123"), "entsperrt");
  gleich(kontoSperren(K, "niemand", true).code, 404);
  sitzungStarten(K, "anna"); sitzungStarten(K, "anna");
  gleich(alleAbmelden(K, "anna"), 2, "überall abgemeldet");
});

test("Abo schenken: bis einschließlich Datum, ungültiges Datum abgelehnt, null beendet", () => {
  gleich(geschenkSetzen(K, "anna", "31.03.2027").code, 400);
  gleich(geschenkSetzen(K, "anna", "2027-13-45").code, 400);
  wahr(geschenkSetzen(K, "anna", "2027-01-15", "Gewinnspiel", "sebastian").ok);
  const g = K.konten().anna.geschenkt;
  gleich([g.bis, g.grund, g.von], ["2027-01-15", "Gewinnspiel", "sebastian"]);
  wahr(geschenkAktiv(g, Date.parse("2027-01-15T22:00:00Z")), "letzter Tag (Wiener Zeit 23:00) noch aktiv");
  wahr(!geschenkAktiv(g, Date.parse("2027-01-16T00:30:00Z")), "danach vorbei");
  wahr(geschenkSetzen(K, "anna", null).ok);
  gleich(K.konten().anna.geschenkt, undefined);
});

test("Meldungen: gleiche offene Fehler zusammengefasst, Ideen nie; Längen begrenzt; Art und Text Pflicht", () => {
  const f = { art: "fehler", text: "TypeError: x", stapel: "TypeError: x\n    at a (armee.js:1:1)", version: "0.7.105" };
  const r1 = meldungAufnehmen(A, f, "anna"), r2 = meldungAufnehmen(A, f, null);
  gleich(r1.id, r2.id, "gleich → zusammengefasst");
  gleich(A.meldungen()[0].anzahl, 2);
  wahr(meldungAufnehmen(A, { ...f, version: "0.7.106" }).id !== r1.id, "andere Version → neu");
  const l = A.meldungen(); l[0].status = "erledigt"; A.meldungenSchreiben(l);
  wahr(meldungAufnehmen(A, f).id !== r1.id, "erledigter Fehler kommt wieder → neue Meldung");
  const i1 = meldungAufnehmen(A, { art: "idee", text: "Mehr Musik" }), i2 = meldungAufnehmen(A, { art: "idee", text: "Mehr Musik" });
  wahr(i1.id !== i2.id, "Ideen einzeln");
  gleich(meldungAufnehmen(A, { art: "lob", text: "x" }).code, 400);
  gleich(meldungAufnehmen(A, { art: "idee", text: "   " }).code, 400);
  const lang = meldungAufnehmen(A, { art: "idee", text: "x".repeat(5000), geraet: "g".repeat(500), name: "fremd" }, null);
  const m = A.meldungen().find((x) => x.id === lang.id);
  gleich([m.text.length, m.geraet.length, m.name], [2000, 200, null], "gekürzt; Name kommt nie vom Spiel");
});

test("Melde-Bremse: 20 je Adresse und Stunde", () => {
  let t = 0; const b = meldeBremse(() => t);
  for (let i = 0; i < 20; i++) wahr(b.erlaubt("1.2.3.4"));
  wahr(!b.erlaubt("1.2.3.4"), "21. gesperrt");
  wahr(b.erlaubt("5.6.7.8"), "andere Adresse frei");
  t = 3601e3; wahr(b.erlaubt("1.2.3.4"), "nach einer Stunde wieder frei");
});

test("Nutzung: Spielsitzungen je Gerätetyp (neue Sitzung erst nach 30 min Pause), aktive Tage", () => {
  const T = Date.parse("2026-12-18T10:00:00Z"), M = 60e3;
  nutzungMerken(A, "anna", "iPhone", T);
  nutzungMerken(A, "anna", "iPhone", T + 10 * M);         // nur Tab gewechselt
  nutzungMerken(A, "anna", undefined, T + 35 * M);        // speichert beim Spielen
  nutzungMerken(A, "anna", "iPhone", T + 60 * M);         // 25 min nach dem Speichern → gleiche Sitzung
  nutzungMerken(A, "anna", "iPhone", T + 120 * M);        // 60 min Pause → neue Sitzung
  nutzungMerken(A, "anna", "iPad", T + 121 * M);          // anderes Gerät
  nutzungMerken(A, "anna", "Kühlschrank", T + 122 * M);   // Unbekanntes → Sonstiges
  const n = A.nutzung().anna;
  gleich(n.geraete, { iPhone: 2, iPad: 1, Sonstiges: 1 });
  gleich(Object.keys(n.tage), ["2026-12-18"]);
  gleich(n.letzteArt, "Sonstiges");
});

test("Spielerliste: Fortschritt aus dem Kampagnen-Spielstand, Geräte, Geschenk; Übersicht zählt aktive Tage", () => {
  kontoAnlegen(K, "bert", "bert-geheim");
  const ids = JSON.parse(readFileSync(join(wurzel, "src", "daten", "kampagne.json"), "utf8")).heerfahrten.flatMap((h) => h.missionen.map((m) => m.id));
  const kamp = { version: 1, clanRuhm: 412.6, missionen: { [ids[0]]: { sterne: 3, ruhm: 140 }, [ids[1]]: { sterne: 2, ruhm: 90.4 }, [ids[2]]: { sterne: 0, ruhm: 0 } } };
  K.standSchreiben("bert", { eintraege: { "skaldenfeld-kampagne": { wert: JSON.stringify(kamp), zeit: 1 } }, aktiv: { geraet: "g1", seit: 5000 } });
  sitzungStarten(K, "bert"); sitzungStarten(K, "bert");
  geschenkSetzen(K, "bert", "2099-12-31", "Freund");
  nutzungMerken(A, "bert", "Windows", Date.now());
  const { spieler, missionen } = spielerListe(K, A, wurzel);
  gleich(missionen, ids.length);
  const b = spieler.find((s) => s.name === "bert");
  gleich([b.fortschritt.geschafft, b.fortschritt.sterne, b.fortschritt.clanRuhm, b.fortschritt.letzteMission], [2, 5, 413, ids[1]]);
  gleich(b.fortschritt.missionen[ids[1]], { sterne: 2, ruhm: 90 });
  gleich([b.angemeldeteGeraete, b.geraet, b.nutzung.Windows, b.geschenkt.bis, b.abo, b.umsatz], [2, "Windows", 1, "2099-12-31", null, 0]);
  const u = uebersicht(K, A, wurzel);
  gleich(u.tage.length, 14);
  wahr(u.heuteAktiv >= 1 && u.tage[13].aktiv >= 1, "heute aktiv");
  gleich(u.abosGeschenkt, 1, "bert (anna hat keins mehr)");
  wahr(u.server.version && /^\d+\.\d+\.\d+$/.test(u.server.version), "Version gelesen");
});

test("Anhang „Was ist davor passiert?“: geprüft, zugeschnitten, getrennt gespeichert; erster Anhang bleibt beim Zusammenfassen", () => {
  gleich(anhangAus({}), null, "ohne Anhang");
  const a = anhangAus({ spur: [{ s: 12.345, art: "aktion", text: "x".repeat(300) }, { s: 3, art: "quatsch", text: "Tipp" }, { s: 1, art: "ereignis", text: "" }, "kaputt"],
    lage: { spielzeit: 99, vorrat: { holz: 3 } }, abbild: { kodierung: "gzip-base64", daten: "H4sIAAAA" } });
  gleich(a.spur.map((e) => [e.s, e.art, e.text.length]), [[12.3, "aktion", 200], [3, "aktion", 4]], "Text gekürzt, Art geprüft, leere/kaputte raus");
  gleich(a.lage.spielzeit, 99);
  gleich(anhangAus({ lage: { x: "y".repeat(5000) } }), null, "Lage > 4 KB verworfen");
  gleich(anhangAus({ abbild: { kodierung: "gzip-base64", daten: "<script>" } }), null, "kein Base64 → verworfen");
  gleich(anhangAus({ abbild: { kodierung: "exe", daten: "AAAA" } }), null, "unbekannte Kodierung");
  gleich(anhangAus({ spur: Array.from({ length: 500 }, (_, i) => ({ s: i, art: "lage", text: "t" + i })) }).spur.length, 400, "höchstens 400");
  const mit = { art: "fehler", text: "RangeError: y", stapel: ["RangeError: y", " at q (w.js:2:2)"].join("\n"), version: "0.7.110" };
  const r1 = meldungAufnehmen(A, mit, null);
  gleich(A.meldungen().find((m) => m.id === r1.id).anhang, null, "erste Meldung ohne Anhang");
  meldungAufnehmen(A, { ...mit, spur: [{ s: 5, art: "aktion", text: "Mine gebaut" }], abbild: { kodierung: "text", daten: "{\"a\":1}" } }, null);
  const m = A.meldungen().find((x) => x.id === r1.id);
  gleich([m.anzahl, m.anhang.spur, m.anhang.abbildKB], [2, 1, 1], "zusammengefasst, Anhang nachgetragen");
  meldungAufnehmen(A, { ...mit, spur: [{ s: 1, art: "aktion", text: "anderes" }] }, null);
  gleich(A.anhang(r1.id).spur[0].text, "Mine gebaut", "erster Anhang bleibt");
  wahr(!JSON.stringify(A.meldungen()).includes("Mine gebaut"), "Spur steht nicht in der Meldungsliste");
  gleich(A.anhang("../konten"), null, "nur gültige Kennungen");
});

test("Anhänge: nur die neuesten 300 behalten ihren Anhang, ältere werden gelöscht", () => {
  const ord = mkdtempSync(join(tmpdir(), "skf-anhang-")), B = adminAblage(ord);
  const ids = [];
  for (let i = 0; i < 303; i++) ids.push(meldungAufnehmen(B, { art: "idee", text: "Idee " + i, spur: [{ s: 1, art: "aktion", text: "k" + i }] }, null).id);
  const l = B.meldungen();
  gleich(l.filter((m) => m.anhang).length, 300);
  gleich([B.anhang(ids[0]), B.anhang(ids[2])], [null, null], "älteste Dateien weg");
  wahr(l.find((m) => m.id === ids[0]).anhangEntfernt && B.anhang(ids[302]).spur[0].text === "k302");
  rmSync(ord, { recursive: true, force: true });
});

test("Testkonto: Kennzeichen am Konto, zählt im Dashboard nicht mit, aufhebbar; Passwortwechsel behält es", () => {
  kontoAnlegen(K, "tester1", "tester-geheim");
  nutzungMerken(A, "tester1", "iPad", Date.now());
  const vorher = uebersicht(K, A, wurzel);
  wahr(testKontoSetzen(K, "tester1", true).ok);
  gleich(spielerListe(K, A, wurzel).spieler.find((s) => s.name === "tester1").test, true);
  const nachher = uebersicht(K, A, wurzel);
  gleich([nachher.spieler, nachher.heuteAktiv, nachher.testKonten], [vorher.spieler - 1, vorher.heuteAktiv - 1, 1], "nicht mitgezählt");
  gleich(nachher.tage[13].aktiv, vorher.tage[13].aktiv - 1, "auch nicht im Balken");
  kontoAnlegen(K, "tester1", "neues-geheim-1");
  gleich(K.konten().tester1.test, true, "Passwortwechsel behält das Kennzeichen");
  wahr(testKontoSetzen(K, "tester1", false).ok);
  gleich(K.konten().tester1.test, undefined);
  gleich(testKontoSetzen(K, "niemand", true).code, 404);
});

test("Gerade im Spiel: nur Lebenszeichen der letzten 3 Minuten, mit Gerät und Sitzungsbeginn; Konten mit Merkmal intern nie", () => {
  const ord = mkdtempSync(join(tmpdir(), "skf-imspiel-")), K2 = kontoAblage(ord), A2 = adminAblage(ord), t0 = Date.parse("2026-12-21T15:00:00Z");
  kontoAnlegen(K2, "berta", "berta-geheim-1"); kontoAnlegen(K2, "carl", "carl-geheim-12"); kontoAnlegen(K2, "dora", "dora-geheim-12");
  const k = K2.konten(); k.dora.intern = { gruppe: "x" }; k.berta.land = "AT"; K2.kontenSchreiben(k);
  nutzungMerken(A2, "berta", "iPad", t0); nutzungMerken(A2, "berta", undefined, t0 + 60e3, { neueSitzung: false });
  nutzungMerken(A2, "carl", "Desktop", t0 - IM_SPIEL_MS - 120e3);
  nutzungMerken(A2, "dora", "Handy", t0 + 60e3);
  const l = imSpielListe(K2, A2, t0 + 90e3);
  gleich(l.map((s) => s.name), ["berta"], "carl zu lange her, dora hat Merkmal");
  gleich([l[0].geraet, l[0].land, l[0].seit], ["iPad", "AT", t0]);
  gleich(imSpielListe(K2, A2, t0 + 60e3 + IM_SPIEL_MS + 1), []);
  rmSync(ord, { recursive: true, force: true });
});

rmSync(ordner, { recursive: true, force: true });
