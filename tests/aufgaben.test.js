// Kasten „⚙️ Aufgaben“ im Admin-Dashboard: systemctl-Ausgabe, Aufgabenliste, Verlauf, Route /admin/api/aufgaben, Werkzeug server/aufgabe-melden.js.
// Echter HTTP-Weg gegen den adminHandler, sonst reine Funktionen – alles in einem Wegwerf-Ordner (nie kontodaten/).
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import { spawnSync } from "node:child_process";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler, aufgabeLauf, aufgabenAnsicht, systemdAuswerten, systemdZeit, systemdLesen, naechsteWien,
  meldungenAufraeumenPlanen, AUFGABEN_MAX, AUFGABEN_TEXT_MAX, AUFGABEN_MELDBAR } from "../server/admin.js";
import { discordTakt } from "../server/discord.js";
import { aufgabeMelden } from "../server/aufgabe-melden.js";

console.log("Aufgaben (Dashboard):");
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const ordner = mkdtempSync(join(tmpdir(), "skf-aufgaben-"));
const status = join(ordner, "status"), daten = join(ordner, "daten");
mkdirSync(status); mkdirSync(daten);
const K = kontoAblage(daten), A = adminAblage(daten);
const frisch = () => adminAblage(mkdtempSync(join(ordner, "a-")));   // leere Ablage je Fall
const JETZT = Date.parse("2026-12-19T09:00:00Z");   // 10:00 Wiener Zeit (CET)
const WEBHOOK = "https://discord.com/api/webhooks/123456789/GEHEIMER-TOKEN-abc";

// ---- systemctl-Ausgabe (Texte wie von „systemctl show“) ----
const dienstOk = "LoadState=loaded\nActiveState=inactive\nResult=success\nExecMainStatus=0\nExecMainStartTimestamp=Sat 2026-12-19 09:58:00 CET\nExecMainExitTimestamp=Sat 2026-12-19 09:58:03 CET\n";
const timerOk = "LoadState=loaded\nActiveState=active\nLastTriggerUSec=Sat 2026-12-19 09:58:00 CET\nNextElapseUSecRealtime=Sat 2026-12-19 10:02:00 CET\n";
const sichDienst = "LoadState=loaded\nActiveState=inactive\nResult=success\nExecMainStatus=0\nExecMainStartTimestamp=Sat 2026-12-19 01:30:01 CET\nExecMainExitTimestamp=Sat 2026-12-19 01:30:09 CET\n";
const sichTimer = "LoadState=loaded\nActiveState=active\nLastTriggerUSec=Sat 2026-12-19 01:30:00 CET\nNextElapseUSecRealtime=Sun 2026-12-20 01:30:00 CET\n";
const sysVon = (m) => async (einheit) => (Object.hasOwn(m, einheit) ? m[einheit] : null);
const ALLES = { "skaldenfeld-aktualisieren.service": dienstOk, "skaldenfeld-aktualisieren.timer": timerOk, "skaldenfeld-sichern.service": sichDienst, "skaldenfeld-sichern.timer": sichTimer };
const sysd = await systemdLesen(sysVon(ALLES));
const sysdFehler = await systemdLesen(sysVon({ ...ALLES, "skaldenfeld-sichern.service": "LoadState=loaded\nActiveState=failed\nResult=exit-code\nExecMainStatus=2\nExecMainExitTimestamp=Sat 2026-12-19 01:30:09 CET\n" }));
const sysdNichts = await systemdLesen(async () => null);
const sysdWirft = await systemdLesen(async () => { throw new Error("kaputt"); });
const sysdAusTimer = await systemdLesen(sysVon({ ...ALLES, "skaldenfeld-aktualisieren.timer": "LoadState=loaded\nActiveState=inactive\n" }));
const sysdWeg = await systemdLesen(sysVon({ ...ALLES, "skaldenfeld-sichern.service": "LoadState=not-found\nActiveState=inactive\n" }));
const sysdDeutsch = await systemdLesen(sysVon({ ...ALLES, "skaldenfeld-sichern.service": sichDienst.replace("Sat 2026-12-19 01:30:09 CET", "Sa 2026-12-19 01:30:09 CET") }));

writeFileSync(join(status, "sicherungen.json"), JSON.stringify([{ datei: "alt.tar.gz", zeit: "2026-12-18T00:30:00Z", kb: 100 }, { datei: "konten-neu.tar.gz", zeit: "2026-12-19T00:30:00Z", kb: 2048 }]));
writeFileSync(join(status, "aktualisierung.json"), JSON.stringify({ commit: "abc1234", zeit: "2026-12-19T08:20:00Z", text: "Release v0.7.140: Aufgaben" }));
const opts = { statusOrdner: status };
const ids = (a) => a.aufgaben.map((x) => x.id);
const nach = (a, id) => a.aufgaben.find((x) => x.id === id);

// ---- reine Funktionen ----
test("systemd-Zeit: CET/CEST/UTC, deutsche und englische Formate, Müll → null", () => {
  gleich(systemdZeit("Sat 2026-12-19 01:30:00 CET"), Date.parse("2026-12-19T00:30:00Z"));
  gleich(systemdZeit("Mon 2026-07-20 01:30:00 CEST"), Date.parse("2026-07-19T23:30:00Z"));
  gleich(systemdZeit("Sa 2026-12-19 01:30:00 CET"), Date.parse("2026-12-19T00:30:00Z"));
  gleich(systemdZeit("Sat 2026-12-19 01:30:00 UTC"), Date.parse("2026-12-19T01:30:00Z"));
  gleich(systemdZeit("Sa 19.12.2026 01:30:00 MEZ"), Date.parse("2026-12-19T00:30:00Z"));
  gleich(systemdZeit("Sat 2026-12-19 01:30:00"), Date.parse("2026-12-19T00:30:00Z"), "ohne Zone = Wiener Zeit");
  gleich(systemdZeit("Sat 2026-07-18 01:30:00"), Date.parse("2026-07-17T23:30:00Z"), "ohne Zone im Sommer");
  gleich([systemdZeit("n/a"), systemdZeit(""), systemdZeit(undefined), systemdZeit("0"), systemdZeit("Thu 1970-01-01 00:00:00 UTC")], [null, null, null, null, null]);
});
test("systemd-Ausgabe: Zeilen Name=Wert, Werte mit „=“ bleiben ganz", () => {
  gleich(systemdAuswerten("A=1\nB=x=y\r\nleer\nC=\n"), { A: "1", B: "x=y", C: "" });
});
test("nächste Wiener Uhrzeit: heute, wenn noch nicht vorbei, sonst morgen (auch über Sommerzeit)", () => {
  gleich(naechsteWien(JETZT, "18:00"), Date.parse("2026-12-19T17:00:00Z"));
  gleich(naechsteWien(JETZT, "08:12"), Date.parse("2026-12-20T07:12:00Z"));
  gleich(naechsteWien(Date.parse("2026-03-28T22:00:00Z"), "08:12"), Date.parse("2026-03-29T06:12:00Z"), "Zeitumstellung 29.3.");
});

const a1 = aufgabenAnsicht(frisch(), wurzel, opts, JETZT, sysd);
test("alle sechs Aufgaben in fester Reihenfolge, Server- und Claude-Aufgaben getrennt", () => {
  gleich(ids(a1), ["aktualisieren", "sicherung", "discord", "meldungen-aufraeumen", "ticket-pruefung", "release"]);
  gleich(a1.aufgaben.map((x) => x.wer), ["server", "server", "server", "server", "claude", "claude"]);
});
test("Spiel aktualisieren: ok, zuletzt 09:58 (CET), nächster Lauf aus dem Timer", () => {
  const a = nach(a1, "aktualisieren");
  gleich([a.status, a.plan, a.zuletzt, a.naechste], ["ok", "alle 2 min", "2026-12-19T08:58:03.000Z", "2026-12-19T09:02:00.000Z"]);
});
test("Sicherung: ok mit Größe der letzten Sicherung (2 MB), nächste Sicherung 01:30", () => {
  const s = nach(a1, "sicherung");
  gleich([s.status, s.plan, s.text, s.zuletzt, s.naechste], ["ok", "01:30", "2 MB", "2026-12-19T00:30:09.000Z", "2026-12-20T00:30:00.000Z"]);
});
test("Sicherung fehlgeschlagen (Result≠success) → fehler mit kurzem Text; Zusammenfassung nennt sie", () => {
  const a = aufgabenAnsicht(frisch(), wurzel, opts, JETZT, sysdFehler), s = nach(a, "sicherung");
  gleich([s.status, s.text], ["fehler", "Exit-Code 2"]);
  gleich(a.zusammenfassung.ok, false);
  gleich(a.zusammenfassung.fehler, [{ id: "sicherung", name: "Sicherung", text: "Exit-Code 2", seit: "2026-12-19T00:30:09.000Z" }]);
});
test("ohne systemctl (Windows/PC): „nur am Server“, kein Fehler", () => {
  for (const sd of [sysdNichts, sysdWirft, null]) {
    const a = aufgabenAnsicht(frisch(), wurzel, opts, JETZT, sd);
    gleich([nach(a, "aktualisieren").status, nach(a, "aktualisieren").text, nach(a, "sicherung").status, nach(a, "sicherung").text], ["unbekannt", "nur am Server", "unbekannt", "nur am Server"]);
    gleich(a.zusammenfassung.fehler, []);
  }
});
test("systemd: deutsches Datum („Sa …“) wird gelesen; Aktualisierung > 20 min her → wartet „überfällig“; Timer aus → aus", () => {
  gleich(nach(aufgabenAnsicht(frisch(), wurzel, opts, JETZT, sysdDeutsch), "sicherung").zuletzt, "2026-12-19T00:30:09.000Z");
  const spaet = aufgabenAnsicht(frisch(), wurzel, opts, JETZT + 30 * 60e3, sysd);
  gleich([nach(spaet, "aktualisieren").status, nach(spaet, "aktualisieren").text], ["wartet", "überfällig"]);
  gleich(spaet.zusammenfassung.ok, true, "überfällig ist kein Fehler");
  gleich(nach(aufgabenAnsicht(frisch(), wurzel, opts, JETZT, sysdAusTimer), "aktualisieren").status, "aus");
  gleich(nach(aufgabenAnsicht(frisch(), wurzel, opts, JETZT, sysdWeg), "sicherung").status, "aus");
});

// Discord
const dcAbl = (c, webhook = true) => { const B = frisch(); B.discordSchreiben({ ...B.discord(), ...c }); if (webhook) B.discordWebhookSetzen(WEBHOOK); return B; };
test("Discord aus (ausgeschaltet oder ohne Webhook) → „aus“ ohne Fehler", () => {
  const a = nach(aufgabenAnsicht(dcAbl({ an: false }), wurzel, opts, JETZT, sysd), "discord");
  gleich([a.status, a.text, a.naechste], ["aus", "ausgeschaltet", null]);
  const b = nach(aufgabenAnsicht(dcAbl({ an: true }, false), wurzel, opts, JETZT, sysd), "discord");
  gleich([b.status, b.text], ["aus", "kein Webhook hinterlegt"]);
});
test("Discord an: heute noch nicht gepostet → wartet, nächster Post heute 18:00 (Wien); heute schon → ok, nächster morgen", () => {
  const a = nach(aufgabenAnsicht(dcAbl({ an: true, uhrzeit: "18:00", letzterTag: "2026-12-18", letzterPost: { zeit: "2026-12-18T17:00:03Z", versionen: ["0.7.139"] } }), wurzel, opts, JETZT, sysd), "discord");
  gleich([a.status, a.plan, a.zuletzt, a.naechste], ["wartet", "täglich 18:00", "2026-12-18T17:00:03.000Z", "2026-12-19T17:00:00.000Z"]);
  const b = nach(aufgabenAnsicht(dcAbl({ an: true, letzterTag: "2026-12-19", letzterPost: { zeit: "2026-12-19T08:00:00Z", versionen: ["0.7.140"] } }), wurzel, opts, JETZT, sysd), "discord");
  gleich([b.status, b.text, b.naechste], ["ok", "gepostet", "2026-12-20T17:00:00.000Z"]);
});
test("Discord-Fehler → fehler mit Text; die Webhook-Adresse und der Token tauchen nirgends auf", () => {
  const abl = dcAbl({ an: true, letzterFehler: { zeit: "2026-12-19T08:30:00Z", text: "Discord hat abgelehnt (404) " + WEBHOOK } });
  const a = aufgabenAnsicht(abl, wurzel, opts, JETZT, sysd), d = nach(a, "discord");
  gleich(d.status, "fehler"); gleich(d.zuletzt, "2026-12-19T08:30:00.000Z");
  const roh = JSON.stringify(a);
  wahr(!roh.includes("GEHEIMER-TOKEN") && !roh.includes("123456789"), "Token/Adresse in der Antwort: " + roh);
});
const logDc = [];
const dB = dcAbl({ an: true, uhrzeit: "00:00" }), dC = dcAbl({ an: true, uhrzeit: "00:00" }), dD = dcAbl({ an: true, uhrzeit: "00:00" });
const dGut = await discordTakt(dB, { wurzel, jetzt: () => JETZT, sende: async () => ({ ok: true }), beiLauf: (ok, t) => logDc.push([ok, t]) });
const dSchlecht = await discordTakt(dC, { wurzel, jetzt: () => JETZT, sende: async () => ({ ok: false, grund: "Zeitlimit (15 s)" }), beiLauf: (ok, t) => logDc.push([ok, t]) });
const dNochmal = await discordTakt(dB, { wurzel, jetzt: () => JETZT, sende: async () => ({ ok: true }), beiLauf: (ok, t) => logDc.push([ok, t]) });
const dKaputt = await discordTakt(dD, { wurzel, jetzt: () => JETZT, sende: async () => ({ ok: false, grund: "x" }), beiLauf: () => { throw new Error("boom"); } });
test("Discord-Planer protokolliert Fehler (beiLauf), nichts bei „schon heute“", () => {
  wahr(dGut.aktion === "gepostet" || dGut.aktion === "nichts-neues", dGut.aktion);
  gleich(dSchlecht.aktion, "fehler"); gleich(dNochmal.aktion, "schon-heute");
  gleich(logDc.filter((x) => x[0] === false), [[false, "Zeitlimit (15 s)"]]);
  wahr(logDc.length <= 2, "„schon heute“ protokolliert nichts: " + JSON.stringify(logDc));
});
test("Discord-Planer: eine kaputte beiLauf-Funktion stört den Post nicht", () => { gleich(dKaputt.aktion, "fehler"); });

// Ticket-Prüfung
test("Ticket-Prüfung: nie gemeldet → wartet; frisch ok → ok; fehler → fehler; älter als 26 h → wartet „überfällig“ (kein Fehler)", () => {
  const B = frisch();
  const a0 = nach(aufgabenAnsicht(B, wurzel, opts, JETZT, sysd), "ticket-pruefung");
  gleich([a0.status, a0.text, a0.plan, a0.wer, a0.naechste], ["wartet", "noch nie gemeldet", "täglich 08:12", "claude", "2026-12-20T07:12:00.000Z"]);
  aufgabeLauf(B, "ticket-pruefung", true, "2 neue Meldungen, 1 behoben", JETZT - 3600e3);
  const a1b = nach(aufgabenAnsicht(B, wurzel, opts, JETZT, sysd), "ticket-pruefung");
  gleich([a1b.status, a1b.text, a1b.zuletzt], ["ok", "2 neue Meldungen, 1 behoben", new Date(JETZT - 3600e3).toISOString()]);
  const spaet = aufgabenAnsicht(B, wurzel, opts, JETZT + 26 * 3600e3, sysd);
  gleich([nach(spaet, "ticket-pruefung").status, nach(spaet, "ticket-pruefung").text, spaet.zusammenfassung.ok], ["wartet", "überfällig", true]);
  const knapp = aufgabenAnsicht(B, wurzel, opts, JETZT + 25 * 3600e3, sysd);
  gleich(nach(knapp, "ticket-pruefung").status, "ok", "Gegenprobe: 25 h sind noch pünktlich");
  aufgabeLauf(B, "ticket-pruefung", false, "Server nicht erreichbar", JETZT);
  const f = aufgabenAnsicht(B, wurzel, opts, JETZT + 60e3, sysd);
  gleich([nach(f, "ticket-pruefung").status, f.zusammenfassung.ok, f.zusammenfassung.fehler[0].text], ["fehler", false, "Server nicht erreichbar"]);
});
test("Meldungen aufräumen: Lauf ok/Fehler, nächster Lauf +24 h; ohne Lauf „unbekannt“", () => {
  const B = frisch();
  gleich(nach(aufgabenAnsicht(B, wurzel, opts, JETZT, sysd), "meldungen-aufraeumen").status, "unbekannt");
  aufgabeLauf(B, "meldungen-aufraeumen", true, "3 gelöscht", JETZT - 600e3);
  const m = nach(aufgabenAnsicht(B, wurzel, opts, JETZT, sysd), "meldungen-aufraeumen");
  gleich([m.status, m.text, m.naechste], ["ok", "3 gelöscht", new Date(JETZT - 600e3 + 864e5).toISOString()]);
  aufgabeLauf(B, "meldungen-aufraeumen", false, "Platte voll", JETZT);
  gleich(nach(aufgabenAnsicht(B, wurzel, opts, JETZT, sysd), "meldungen-aufraeumen").status, "fehler");
});
test("Planer „Meldungen aufräumen“ protokolliert jeden Lauf (n gelöscht)", () => {
  const B = frisch(), t = meldungenAufraeumenPlanen(B, { jetzt: () => JETZT, intervallMs: 3600e3 });
  clearInterval(t);
  const l = B.aufgaben().laeufe;
  gleich([l.length, l[0].aufgabe, l[0].ok, l[0].text, l[0].zeit], [1, "meldungen-aufraeumen", true, "0 gelöscht", new Date(JETZT).toISOString()]);
});
test("Release: Version + Zeit + Text aus dem Serverstand; ohne Angaben „unbekannt“", () => {
  const r = nach(a1, "release");
  wahr(/^v\d+\.\d+\.\d+/.test(r.plan), r.plan);
  gleich([r.status, r.zuletzt, r.text, r.naechste], ["ok", "2026-12-19T08:20:00.000Z", "Release v0.7.140: Aufgaben", null]);
  const leer = nach(aufgabenAnsicht(frisch(), wurzel, { statusOrdner: join(ordner, "gibtsnicht") }, JETZT, sysd), "release");
  gleich([leer.status, leer.text], ["unbekannt", "keine Angaben"], "ohne Serverangaben und ohne Meldung");
  const M = frisch(); aufgabeLauf(M, "release", true, "v0.7.150 veröffentlicht", JETZT - 600e3);
  const ausMeldung = nach(aufgabenAnsicht(M, wurzel, { statusOrdner: join(ordner, "gibtsnicht") }, JETZT, sysd), "release");
  gleich([ausMeldung.status, ausMeldung.text], ["ok", "v0.7.150 veröffentlicht"], "gemeldetes Release zählt, wenn der Server nichts weiß");
  aufgabeLauf(M, "release", false, "Veröffentlichen fehlgeschlagen", JETZT);
  gleich(nach(aufgabenAnsicht(M, wurzel, opts, JETZT, sysd), "release").status, "fehler", "Fehlermeldung neuer als der Commit → fehler");
});
test("als Nächstes: früheste Aufgabe (ohne „Spiel aktualisieren“), Name + Zeit", () => {
  const a = aufgabenAnsicht(dcAbl({ an: true, uhrzeit: "18:00", letzterTag: "2026-12-18" }), wurzel, opts, JETZT, sysd);
  gleich(a.naechste, { name: "Discord-Post", zeit: "2026-12-19T17:00:00.000Z" });
  gleich(aufgabenAnsicht(frisch(), wurzel, opts, JETZT, sysd).naechste.name, "Sicherung", "ohne Discord: Sicherung morgen 01:30 (Wien) kommt vor der Ticket-Prüfung 08:12");
});
test("Zusammenfassung „alle in Ordnung“: zählt aktive Aufgaben, Aus/Unbekannt getrennt; keine Fehler", () => {
  const B = frisch(); aufgabeLauf(B, "ticket-pruefung", true, "", JETZT - 60e3); aufgabeLauf(B, "meldungen-aufraeumen", true, "0 gelöscht", JETZT - 60e3);
  const a = aufgabenAnsicht(B, wurzel, opts, JETZT, sysd);
  gleich(a.zusammenfassung, { ok: true, anzahl: 5, aus: 1, fehler: [] }, "Discord ist aus");   // aktualisieren, sicherung, aufräumen, ticket, release
  const c = aufgabenAnsicht(B, wurzel, opts, JETZT, sysdNichts);
  gleich([c.zusammenfassung.ok, c.zusammenfassung.anzahl], [true, 3]);
});

// ---- Verlauf ----
test("Verlauf: höchstens " + AUFGABEN_MAX + " Läufe (älteste fallen weg), Antwort zeigt die letzten 20, neueste zuerst", () => {
  const B = frisch();
  for (let i = 0; i < AUFGABEN_MAX + 25; i++) aufgabeLauf(B, "meldungen-aufraeumen", i % 2 === 0, "Lauf " + i, JETZT + i * 1000);
  const l = B.aufgaben().laeufe;
  gleich([l.length, l[0].text, l.at ? l.at(-1).text : l[l.length - 1].text], [AUFGABEN_MAX, "Lauf 25", "Lauf " + (AUFGABEN_MAX + 24)]);
  const a = aufgabenAnsicht(B, wurzel, opts, JETZT, sysd);
  gleich([a.verlauf.length, a.verlauf[0].text, a.verlauf[19].text, a.verlauf[0].name], [20, "Lauf " + (AUFGABEN_MAX + 24), "Lauf " + (AUFGABEN_MAX + 5), "Meldungen aufräumen"]);
  gleich(aufgabeLauf(B, "x", true, "a".repeat(500) + "\n\nzeile2", JETZT).text.length <= AUFGABEN_TEXT_MAX, true);
  gleich(aufgabeLauf(B, "x", true, "eins\nzwei", JETZT).text, "eins zwei", "Zeilenumbrüche weg");
  gleich(frisch().aufgaben(), { laeufe: [] }, "ohne Datei leer");
});

// ---- Werkzeug ----
test("Werkzeug: gültige IDs, Standardeingabe, Kürzung; unbekannte ID / falsches Ergebnis → Fehler, nichts eingetragen", () => {
  const B = frisch();
  const r1 = aufgabeMelden(["ticket-pruefung", "ok", "3", "neue", "Meldungen"], B, { jetzt: JETZT });
  gleich([r1.ok, r1.lauf.aufgabe, r1.lauf.ok, r1.lauf.text, r1.lauf.zeit], [true, "ticket-pruefung", true, "3 neue Meldungen", new Date(JETZT).toISOString()]);
  const r2 = aufgabeMelden(["release", "fehler", "-"], B, { jetzt: JETZT, stdin: () => "Größe: äöü – zu lang?\n" });
  gleich([r2.ok, r2.lauf.ok, r2.lauf.text], [true, false, "Größe: äöü – zu lang?"]);
  const r3 = aufgabeMelden(["ticket-pruefung", "ok", "x".repeat(500)], B, { jetzt: JETZT });
  gleich(r3.lauf.text.length, AUFGABEN_TEXT_MAX);
  const r4 = aufgabeMelden(["ticket-pruefung", "fehler"], B, { jetzt: JETZT });
  gleich(r4.lauf.text, "Fehler", "Fehler ohne Text bekommt einen Standardtext");
  const r5 = aufgabeMelden(["ticket-pruefung", "ok"], B, { jetzt: JETZT });
  gleich(r5.lauf.text, "");
  const vorher = B.aufgaben().laeufe.length;
  const schlecht = [aufgabeMelden(["sicherung", "ok"], B, { jetzt: JETZT }), aufgabeMelden(["../x", "ok"], B, { jetzt: JETZT }), aufgabeMelden(["ticket-pruefung", "vielleicht"], B, { jetzt: JETZT }),
    aufgabeMelden(["ticket-pruefung"], B, { jetzt: JETZT }), aufgabeMelden([], B, { jetzt: JETZT })];
  wahr(schlecht.every((x) => x.ok === false), JSON.stringify(schlecht));
  gleich(B.aufgaben().laeufe.length, vorher, "nichts eingetragen");
  gleich(AUFGABEN_MELDBAR, ["ticket-pruefung", "release"]);
});
const tool = join(wurzel, "server", "aufgabe-melden.js");
const lauf = (args, eingabe) => spawnSync(process.execPath, [tool, ...args], { env: { ...process.env, SKALDENFELD_DATEN: daten }, input: eingabe, encoding: "utf8" });
const p1 = lauf(["ticket-pruefung", "ok", "-"], "Zwei Fehler behoben (äöü)\n");
const p2 = lauf(["gibtsnicht", "ok"]);
test("Werkzeug als Programm: Exit 0 + JSON-Zeile, Text über Standardeingabe; unbekannte ID → Exit 1", () => {
  gleich([p1.status, JSON.parse(p1.stdout).lauf.text], [0, "Zwei Fehler behoben (äöü)"]);
  gleich([p2.status, JSON.parse(p2.stdout).ok], [1, false]);
  gleich(A.aufgaben().laeufe.length, 1, "nur der gültige Lauf steht in der Ablage");
});

// ---- HTTP: /admin/api/aufgaben ----
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const token = "admin-token-aufgaben", cookie = "skaldenfeld_admin=" + token;
A.sitzungenSchreiben({ [createHash("sha256").update(token).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });
A.discordWebhookSetzen(WEBHOOK); A.discordSchreiben({ ...A.discord(), an: true, uhrzeit: "23:59", letzterFehler: { zeit: new Date().toISOString(), text: "Discord hat abgelehnt (500)" } });
aufgabeLauf(A, "ticket-pruefung", true, "alles ruhig", Date.now() - 60e3);
let aufrufe = 0;
const admin = adminHandler(K, A, { wurzel, sicher: false, statusOrdner: status, aufgabenCacheMs: 0, systemctl: async (e, f) => { aufrufe++; return ALLES[e] || null; } });
const server = createServer(async (req, res) => { if (await admin(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
const hole = (pfad, mitCookie = true, methode = "GET") => new Promise((ok, nein) => {
  const r = request({ host: "127.0.0.1", port, method: methode, path: "/admin/api/" + pfad, headers: { Host: "localhost:" + port, ...(mitCookie ? { Cookie: cookie } : {}), "X-Skaldenfeld": "1" } },
    (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => ok({ code: res.statusCode, text: s, daten: s ? JSON.parse(s) : null })); });
  r.on("error", nein); r.end();
});
const h1 = await hole("aufgaben"), h2 = await hole("aufgaben", false), h3 = await hole("aufgaben", true, "POST");
await new Promise((ok) => server.close(ok));
test("HTTP: GET /admin/api/aufgaben liefert Liste, Verlauf, Nächstes, Zusammenfassung (Discord-Fehler → rot)", () => {
  gleich(h1.code, 200);
  gleich(ids(h1.daten), ["aktualisieren", "sicherung", "discord", "meldungen-aufraeumen", "ticket-pruefung", "release"]);
  gleich(nach(h1.daten, "discord").status, "fehler");
  gleich(nach(h1.daten, "ticket-pruefung").status, "ok");
  gleich(h1.daten.verlauf.map((x) => [x.aufgabe, x.ok, x.text]).sort(), [["ticket-pruefung", true, "Zwei Fehler behoben (äöü)"], ["ticket-pruefung", true, "alles ruhig"]], "beide Läufe (Werkzeug + eingetragen)");
  gleich([h1.daten.zusammenfassung.ok, h1.daten.zusammenfassung.fehler[0].name], [false, "Discord-Post"]);
  wahr(aufrufe >= 4, "systemctl wurde für alle vier Einheiten gefragt");
});
test("HTTP: keine Geheimnisse, keine Pfade, keine Webhook-Adresse in der Antwort", () => {
  for (const verboten of ["GEHEIMER-TOKEN", "123456789", "webhooks", ordner, "kontodaten", "/var/", "admin-token"]) wahr(!h1.text.includes(verboten), "enthält: " + verboten);
  wahr(!h1.text.includes(tmpdir()), "kein Pfad");
});
test("HTTP: ohne Anmeldung 401 (Gegenprobe: mit Anmeldung 200), POST nicht erlaubt", () => {
  gleich([h2.code, h1.code], [401, 200]);
  wahr(h3.code === 404 || h3.code === 405 || h3.code === 400, "POST: " + h3.code);
});

rmSync(ordner, { recursive: true, force: true });
