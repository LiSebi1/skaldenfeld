// Wochen-Rangliste Etappe 2: Admin-Routen (Wochenplan, Auffällige, Freigeben/Sperren/Zurücksetzen) mit echtem HTTP gegen den adminHandler,
// Wirkung auf die öffentliche Tabelle, und der Discord-Wochenpost (nur montags, nur einmal, nur mit Teilnehmern, Namen werden entschärft).
// Alles in Wegwerf-Ordnern (nie kontodaten/); Discord wird NIE echt angesprochen – die Sende-Funktion wird eingespeist.
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import * as HF from "../src/logik/herausforderung.js";
import { kontoAblage } from "../server/konto.js";
import { ranglisteAblage, ranglisteLesen, ergebnisAnnehmen, ranglisteAdminAnsicht, entscheidungSetzen, wochenpostDaten, wirksamerBester } from "../server/rangliste.js";
import { adminAblage, adminAnlegen, adminHandler, discordAnsicht } from "../server/admin.js";
import { wienZuMs, discordEscape, wochenpostNachricht, wochenpostTakt, wochenpostPosten, wochenpostAnsicht, discordPlanen, SPIEL_URL, MAX_VERSUCHE } from "../server/discord.js";

console.log("Wochen-Rangliste Etappe 2 (Admin + Discord-Wochenpost):");

const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLAN = JSON.parse(readFileSync(join(wurzel, "src", "daten", "herausforderungen.json"), "utf8"));
const ordner = mkdtempSync(join(tmpdir(), "skf-rl-admin-"));
const neuerOrdner = (n) => { const o = join(ordner, n); mkdirSync(o, { recursive: true }); return o; };
const W = (datum, uhr) => wienZuMs(datum, uhr);   // Wiener Wanduhr → ms
const hS = PLAN.wochen.find((h) => h.woche === "2026-W52"), hR = PLAN.wochen.find((h) => h.woche === "2026-W53");
const WEBHOOK = "https://discord.com/api/webhooks/123456789/GEHEIMER-TOKEN-xyz";

// ---------- Daten: KW 52 (schnellster Sieg) mit gültigen und auffälligen Ergebnissen ----------
const spurFuer = (dauer) => { const v = []; for (let t = 0; t < dauer; t += 30) v.push([t, 4 + Math.floor(t / 120), 1 + Math.floor(t / 300), 0, 1]); v.push([Math.round(dauer * 10) / 10, 10, 4, 0, 1]); return v; };
const body = (wert, extra = {}) => ({ woche: "2026-W52", wert, dauer_s: wert, wand_s: wert * 0.6, verlauf: spurFuer(wert), ...extra });
const AB = ranglisteAblage(neuerOrdner("rl"));
let uhr = W("2026-12-23", "12:00");   // Mittwoch KW 52
const gib = (id, anzeige, b, t = uhr) => ergebnisAnnehmen(AB, PLAN, { name: id, anzeige }, b, t);
// Namen mit Discord-Tricks (so könnte ein Anzeigename aussehen, wenn die Namensprüfung einmal lockerer wird)
gib("a1", "@everyone", body(1000)); gib("a2", "**fett**", body(1100)); gib("a3", "[x](http://boese.test)", body(1150));
gib("runa", "Runa", body(1300)); gib("eiswolf", "Eiswolf", body(1400)); gib("halvard", "Halvard", body(2000));
const speedy = gib("speedy", "speedy123", body(300)), freya = gib("freya", "Freya", body(900, { verlauf: undefined })), jarl = gib("jarl", "xX_jarl_Xx", body(3600, { verlauf: [] }));
const tabelleVor = ranglisteLesen(AB, PLAN, null, uhr), freyaVor = ranglisteLesen(AB, PLAN, "freya", uhr);

// ---------- Admin über echtes HTTP ----------
const K = kontoAblage(neuerOrdner("konten")), A = adminAblage(neuerOrdner("admin"));
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const token = "admin-token-rl", cookie = "skaldenfeld_admin=" + token;
A.sitzungenSchreiben({ [createHash("sha256").update(token).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });
A.discordWebhookSetzen(WEBHOOK);
const fakeSende = (ergebnisse = []) => { const f = async (url, payload, dateien) => { f.aufrufe.push({ url, payload, dateien }); const r = ergebnisse.length ? ergebnisse.shift() : { ok: true }; return r; }; f.aufrufe = []; return f; };
const sendeAdmin = fakeSende();
const admin = adminHandler(K, A, { wurzel, sicher: false, discordSende: sendeAdmin, rangliste: { ablage: AB, plan: PLAN, jetzt: () => uhr } });
const server = createServer(async (req, res) => { if (await admin(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
const rufe = (methode, pfad, { mitCookie = true, b, csrf = true } = {}) => new Promise((ok, nein) => {
  const daten = b === undefined ? null : JSON.stringify(b);
  const kopf = { Host: "localhost:" + port, ...(mitCookie ? { Cookie: cookie } : {}), ...(csrf ? { "X-Skaldenfeld": "1" } : {}) };
  if (daten !== null) { kopf["Content-Type"] = "application/json"; kopf["Content-Length"] = Buffer.byteLength(daten); }
  const r = request({ host: "127.0.0.1", port, method: methode, path: "/admin/api/" + pfad, headers: kopf }, (res) => {
    let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => { let j = null; try { j = JSON.parse(s); } catch { /* kein JSON */ } ok({ code: res.statusCode, text: s, daten: j }); });
  });
  r.on("error", nein); if (daten !== null) r.write(daten); r.end();
});
const entsch = (b, opt = {}) => rufe("POST", "rangliste/entscheidung", { b, ...opt });
const lies = () => ranglisteLesen(AB, PLAN, null, uhr);

const R = {};
R.ohneCookieGet = await rufe("GET", "rangliste", { mitCookie: false });
R.ohneCookiePost = await entsch({ woche: "2026-W52", name: "freya", aktion: "sperren" }, { mitCookie: false });
R.ohneKopf = await entsch({ woche: "2026-W52", name: "freya", aktion: "sperren" }, { csrf: false });
R.ansicht0 = await rufe("GET", "rangliste");
// Freigeben: Freya (Ergebnis 900 ohne Spur) → zählt danach normal
R.freigabe = await entsch({ woche: "2026-W52", name: "freya", aktion: "freigeben", grund: "Spur nachgeprüft" });
R.tabelleFreigabe = lies(); R.freyaFreigabe = ranglisteLesen(AB, PLAN, "freya", uhr);
// Sperren: ein gültiger Spieler (Halvard) verschwindet samt Teilnehmerzahl
R.sperre = await entsch({ woche: "2026-W52", name: "halvard", aktion: "sperren", grund: "Verdacht auf Absprache\u0007" });
R.tabelleSperre = lies(); R.halvardSperre = ranglisteLesen(AB, PLAN, "halvard", uhr);
// Gesperrter reicht weiter ein: bleibt verborgen
R.halvardNochmal = gib("halvard", "Halvard", body(700), uhr + 5000); R.tabelleNachEinreichen = lies();
// Zurücksetzen
R.zurueck = await entsch({ woche: "2026-W52", name: "halvard", aktion: "zuruecksetzen" });
R.tabelleZurueck = lies();
R.nochmalZurueck = await entsch({ woche: "2026-W52", name: "halvard", aktion: "zuruecksetzen" });
// Freigabe gilt nur für bisherige Einträge: Freya reicht danach etwas Neues Auffälliges ein
uhr += 60e3;
R.freyaNeu = gib("freya", "Freya", body(800, { verlauf: undefined })); R.freyaNeuSicht = ranglisteLesen(AB, PLAN, "freya", uhr); R.tabelleFreyaNeu = lies();
// Sperre für speedy, Ansicht danach
R.sperreSpeedy = await entsch({ woche: "2026-W52", name: "speedy", aktion: "sperren" });
// Fehler
R.keinGrund = await entsch({ woche: "2026-W52", name: "runa", aktion: "freigeben" });
R.unbekannt = await entsch({ woche: "2026-W52", name: "gibtsnicht", aktion: "sperren" });
R.proto = await entsch({ woche: "2026-W52", name: "__proto__", aktion: "sperren" });
R.woche1 = await entsch({ woche: "2026-W40", name: "freya", aktion: "sperren" });
R.woche2 = await entsch({ woche: "kaputt", name: "freya", aktion: "sperren" });
R.aktion = await entsch({ woche: "2026-W52", name: "freya", aktion: "loeschen" });
R.grundZahl = await entsch({ woche: "2026-W52", name: "freya", aktion: "sperren", grund: 5 });
R.leer = await entsch({});
const dateiNachher = JSON.parse(readFileSync(join(AB.ordner, "2026-W52.json"), "utf8"));
const frisch = ranglisteAblage(dirname(AB.ordner));   // neu von der Platte lesen: Entscheidungen bleiben
R.ausDatei = ranglisteLesen(frisch, PLAN, null, uhr);
R.ansicht1 = await rufe("GET", "rangliste");

test("Admin-Routen: ohne Anmeldung 401, ohne Schutzkopf 403 (Gegenprobe: angemeldet geht)", () => {
  gleich([R.ohneCookieGet.code, R.ohneCookiePost.code, R.ohneKopf.code, R.ansicht0.code], [401, 401, 403, 200]);
  wahr(!dateiNachher.spieler.freya.entscheidung || dateiNachher.spieler.freya.entscheidung.aktion !== "gesperrt", "ohne Anmeldung wurde nichts gesperrt");
});
test("Wochenplan: alle 5 Wochen mit Zustand, Teilnehmern, Versuchen, Top 3 und Bot-Ergebnis", () => {
  const d = R.ansicht0.daten;
  gleich(d.wochen.map((w) => w.woche), PLAN.wochen.map((w) => w.woche));
  gleich(d.wochen.map((w) => w.zustand), ["laeuft", "geplant", "geplant", "geplant", "geplant"]);
  const w = d.wochen[0];
  gleich([w.kw, w.titel, w.wertung, w.karte], [52, hS.titel, "schnellster Sieg", "espenhain_tal"]);
  gleich(w.teilnehmer, 6, "gültig: 3 Namen mit Tricks + Runa + Eiswolf + Halvard; Auffällige zählen nicht");
  wahr(w.versuche >= 9, "Versuche zählen alle");
  gleich(w.top.map((x) => [x.platz, x.name, x.text]), [[1, "@everyone", "16:40"], [2, "**fett**", "18:20"], [3, "[x](http://boese.test)", "19:10"]]);
  gleich(w.auffaellig, 3, "speedy, Freya, jarl");
  gleich(w.restMs, HF.wochenGrenzen("2026-W52").ende - W("2026-12-23", "12:00"));
  gleich(d.wochen[1].bot, { sieg: Object.values(hR.bot).filter((x) => x.sieg).length, gesamt: Object.keys(hR.bot).length });
  gleich([d.wochen[1].teilnehmer, d.wochen[1].top], [0, []], "geplante Woche ohne Teilnehmer");
  wahr(d.vermerk.startsWith("Offen: Ergebnisse sind fälschbar"), "Vermerk kommt vom Server");
});
test("Auffällige: Name, Wert, Grund in Klartext, Zeit; Freya (ohne Spur), speedy (zu schnell), jarl (leere Spur)", () => {
  const l = R.ansicht0.daten.auffaellige;
  gleich(l.map((x) => x.name).sort(), ["freya", "jarl", "speedy"]);
  const sp = l.find((x) => x.name === "speedy"), fr = l.find((x) => x.name === "freya");
  gleich([sp.wertText, fr.wertText], ["5:00", "15:00"]);
  wahr(/Untergrenze/.test(sp.grund) && /Ablauf-Spur fehlt/.test(fr.grund), "Klartext: " + sp.grund + " | " + fr.grund);
  gleich([sp.zeit > 0, sp.entscheidung, sp.kw], [true, null, 52]);
  wahr(speedy.ok && freya.ok && jarl.ok && speedy.wirdGeprueft, "für den Spieler: angenommen, aber „wird geprüft“");
});
test("Freigeben: Konto zählt danach normal in der öffentlichen Tabelle und in der Teilnehmerzahl", () => {
  gleich(R.freigabe.code, 200);
  gleich([tabelleVor.teilnehmer, R.tabelleFreigabe.teilnehmer], [6, 7]);
  wahr(!tabelleVor.top.some((x) => x.name === "Freya") && R.tabelleFreigabe.top.some((x) => x.name === "Freya"), "Freya erst nach der Freigabe in der Tabelle");
  gleich(R.tabelleFreigabe.top[0].name, "Freya", "900 s ist die beste Zeit");
  gleich([freyaVor.ich.wirdGeprueft, R.freyaFreigabe.ich.wirdGeprueft, R.freyaFreigabe.ich.bestwert, R.freyaFreigabe.ich.platz], [true, false, 900, 1]);
  const e = R.freigabe.daten.entscheidung;
  gleich([e.aktion, e.von, e.grund, e.zeit], ["freigegeben", "chef", "Spur nachgeprüft", W("2026-12-23", "12:00")], "wer, wann, warum");
});
test("Freigabe gilt nur für schon eingereichte Ergebnisse: ein neues auffälliges bleibt „wird geprüft“ und zählt nicht", () => {
  gleich(R.freyaNeu.ok, true);
  gleich([R.freyaNeuSicht.ich.wirdGeprueft, R.freyaNeuSicht.ich.bestwert, R.tabelleFreyaNeu.top.find((x) => x.name === "Freya").wert], [true, 900, 900], "800 s zählt nicht");
});
test("Sperren: Konto verschwindet aus Tabelle und Teilnehmerzahl, alle Einträge verborgen, Grund + wer/wann gespeichert", () => {
  gleich(R.sperre.code, 200);
  gleich([R.tabelleFreigabe.teilnehmer, R.tabelleSperre.teilnehmer], [7, 6]);
  wahr(R.tabelleFreigabe.top.some((x) => x.name === "Halvard") && !R.tabelleSperre.top.some((x) => x.name === "Halvard"), "Halvard weg");
  gleich([R.halvardSperre.ich.bestwert, R.halvardSperre.ich.platz, R.halvardSperre.ich.wirdGeprueft], [null, null, true]);
  const e = dateiNachher.spieler.halvard.entscheidungen;
  gleich(e.map((x) => [x.aktion, x.von]), [["gesperrt", "chef"], ["zurueckgesetzt", "chef"]], "Verlauf bleibt auch nach dem Zurücksetzen");
  gleich(R.sperre.daten.entscheidung.grund, "Verdacht auf Absprache", "Steuerzeichen im Grund entfernt");
  gleich(R.sperre.daten.entscheidung.zeit, W("2026-12-23", "12:00"));
});
test("Gesperrt bleibt gesperrt, auch wenn das Konto weiter einreicht (Gegenprobe: 700 s wäre Platz 1)", () => {
  gleich(R.halvardNochmal.ok, true);
  gleich(R.tabelleNachEinreichen.teilnehmer, 6);
  wahr(!R.tabelleNachEinreichen.top.some((x) => x.name === "Halvard"), "weiter verborgen");
});
test("Zurücksetzen: Konto zählt wieder (mit dem besten Wert, auch dem nach der Sperre); zweites Zurücksetzen → 409", () => {
  gleich(R.zurueck.code, 200); gleich(R.tabelleZurueck.teilnehmer, 7);
  const h = R.tabelleZurueck.top.find((x) => x.name === "Halvard");
  gleich(h && h.wert, 700);
  gleich(R.nochmalZurueck.code, 409);
});
test("Fehlerfälle: nichts freizugeben, unbekanntes Konto, Prototyp-Name, falsche Woche/Aktion/Grund → saubere Fehler, nichts geändert", () => {
  gleich([R.keinGrund.code, R.unbekannt.code, R.proto.code, R.woche1.code, R.woche2.code, R.aktion.code, R.grundZahl.code, R.leer.code], [409, 404, 404, 400, 400, 400, 400, 400]);
  wahr(!dateiNachher.spieler.runa.entscheidung && !dateiNachher.spieler.freya.entscheidungen.some((x) => x.aktion === "gesperrt"), "nichts passiert");
  wahr(Object.keys(dateiNachher.spieler).every((k) => k !== "gibtsnicht" && k !== "__proto__"), "keine Geister-Konten");
});
test("Ansicht danach: Entscheidungen mit wer/wann, offene zuerst, Zähler stimmt", () => {
  const l = R.ansicht1.daten.auffaellige, w = R.ansicht1.daten.wochen[0];
  gleich(l[0].name, "jarl", "offene zuerst");
  gleich(l.slice(1).map((x) => [x.name, x.entscheidung.aktion]).sort(), [["freya", "freigegeben"], ["speedy", "gesperrt"]]);
  gleich(w.auffaellig, 1, "nur jarl ist noch offen");
  const sp = l.find((x) => x.name === "speedy").entscheidung;
  gleich([sp.aktion, sp.von, sp.zeit], ["gesperrt", "chef", W("2026-12-23", "12:01")]);
  gleich(l.find((x) => x.name === "freya").verlauf.map((x) => x.aktion), ["freigegeben"]);
});
test("Entscheidungen bleiben auf der Platte (neu gelesen: gleiche Tabelle)", () => {
  gleich(R.ausDatei.top.map((x) => x.name), R.tabelleFreyaNeu.top.map((x) => x.name));
  gleich(R.ausDatei.teilnehmer, R.tabelleFreyaNeu.teilnehmer);
});
test("Keine Geheimnisse in den Antworten (Webhook, Passwort, Pfade)", () => {
  for (const r of [R.ansicht0, R.ansicht1, R.freigabe, R.sperre]) for (const verboten of ["GEHEIMER-TOKEN", "123456789", "webhooks", "passwort", ordner, "totp", "ABCDEFGH"]) wahr(!r.text.includes(verboten), "enthält: " + verboten);
});
test("wirksamerBester (rein): gesperrt → nichts; freigegeben → bester bis zur Freigabe; sonst nur der gültige", () => {
  const s = { bester: { wert: 1000, zeit: 5 }, auffaellig: [{ wert: 500, zeit: 7 }, { wert: 400, zeit: 20 }] };
  gleich(wirksamerBester("schnellster_sieg", s).wert, 1000);
  gleich(wirksamerBester("schnellster_sieg", { ...s, entscheidung: { aktion: "freigegeben", zeit: 10 } }).wert, 500, "400 kam nach der Freigabe");
  gleich(wirksamerBester("schnellster_sieg", { ...s, entscheidung: { aktion: "gesperrt", zeit: 10 } }), null);
  gleich(wirksamerBester("ruhm_in_zeit", { auffaellig: [{ wert: 90, zeit: 1 }, { wert: 50, zeit: 2 }], entscheidung: { aktion: "freigegeben", zeit: 3 } }).wert, 90, "bei Ruhm zählt mehr");
});
test("entscheidungSetzen (rein): ohne Plan-Woche abgelehnt, ohne Admin-Namen trotzdem sauber gespeichert", () => {
  const r = entscheidungSetzen(AB, PLAN, { woche: "2026-W52", name: "jarl", aktion: "sperren", grund: "x".repeat(500) }, undefined, 123);
  gleich([r.ok, r.entscheidung.von, r.entscheidung.grund.length], [true, "", 200]);
  gleich(entscheidungSetzen(AB, { wochen: [] }, { woche: "2026-W52", name: "jarl", aktion: "sperren" }, "x", 1).code, 400, "Woche nicht im Plan");
  entscheidungSetzen(AB, PLAN, { woche: "2026-W52", name: "jarl", aktion: "zuruecksetzen" }, "chef", 124);
});

// ---------- Discord-Wochenpost ----------
test("discordEscape: @everyone, Markdown, Links, Erwähnungen, Steuerzeichen werden entschärft", () => {
  const e = discordEscape("@everyone **x** __u__ [a](http://b.test) <@123> https://e.test `c` ~~s~~ ||spoiler||");
  wahr(!e.includes("@everyone") && e.includes("@​everyone"), "@ mit unsichtbarem Trenner");
  for (const roh of ["**", "__", "](", "https://", "||", "~~"]) wahr(!e.includes(roh), "roh übrig: " + roh + " in " + e);
  wahr(!/(^|[^\\])[<`]/.test(e), "unmaskiertes < oder ` in " + e);
  gleich(discordEscape("Runa"), "Runa", "Gegenprobe: normale Namen bleiben");
  gleich(discordEscape("A\nB‮C"), "A B C", "Zeilenumbruch und Umkehr-Zeichen weg");
  wahr(discordEscape("x".repeat(500)).length <= 80, "gekürzt");
  gleich(discordEscape(null), "");
});

const dcOrdner = () => adminAblage(neuerOrdner("dc" + Math.random().toString(36).slice(2)));
const dcAblage = (an = true, extra = {}) => { const a = dcOrdner(); a.discordSchreiben({ ...a.discord(), an, uhrzeit: "18:00", ...extra }); a.discordWebhookSetzen(WEBHOOK); return a; };
const quelle = { ablage: AB, plan: PLAN };
// Zustand der Woche 52 für den Post: Freya freigegeben, Halvard zurück, speedy gesperrt, jarl offen (siehe oben)
const mo = (h) => W("2026-12-28", h);
const L = {};
{
  const s = fakeSende(), a = dcAblage(true), log = [];
  const lauf = (ms, ablage = a, sende = s) => wochenpostTakt(ablage, { quelle, jetzt: () => ms, sende, beiLauf: (ok, t) => log.push([ok, t]) });
  L.frueh = await lauf(mo("17:59")); L.fruehAufrufe = s.aufrufe.length;
  L.erster = await lauf(mo("18:00")); L.erstAufrufe = s.aufrufe.length;
  L.zweiter = await lauf(mo("18:01")); L.zweitAufrufe = s.aufrufe.length;
  L.spaeter = await lauf(mo("23:30")); L.dienstag = await lauf(W("2026-12-29", "18:30")); L.sonntagDavor = await lauf(W("2026-12-27", "18:30"));
  L.aufrufe = s.aufrufe; L.log = log; L.merker = a.discord().wochenpost; L.verlauf = a.discord().verlauf;
  // aus / ohne Webhook / Merker pro Woche
  const aus = dcAblage(false), s2 = fakeSende(); L.aus = await lauf(mo("18:30"), aus, s2); L.ausAufrufe = s2.aufrufe.length;
  const ohne = dcAblage(true); ohne.discordWebhookSetzen(null); L.ohneWh = await lauf(mo("18:30"), ohne, s2); L.ohneAufrufe = s2.aufrufe.length;
  // Vorwoche ohne Teilnehmer: KW 1/2027 (Vorwoche KW 53 ist leer) → nichts posten, kein Merker
  const leer = dcAblage(true), s3 = fakeSende(); L.leer = await lauf(W("2027-01-04", "18:30"), leer, s3); L.leerAufrufe = s3.aufrufe.length; L.leerMerker = leer.discord().wochenpost || null;
  // Vorwoche gar nicht im Plan: KW 52 hat KW 51 als Vorwoche
  const kein = dcAblage(true), s4 = fakeSende(); L.keinPlan = await lauf(W("2026-12-21", "18:30"), kein, s4); L.keinPlanAufrufe = s4.aufrufe.length;
  // Fehler: wird protokolliert, höchstens MAX_VERSUCHE je Woche, Webhook-Adresse nie im Fehlertext
  const f = dcAblage(true), sf = fakeSende(Array.from({ length: 10 }, () => ({ ok: false, grund: "Discord hat abgelehnt (500) " + WEBHOOK }))), logF = [];
  const lf = (ms) => wochenpostTakt(f, { quelle, jetzt: () => ms, sende: sf, beiLauf: (ok, t) => logF.push([ok, t]) });
  L.fehler = []; for (let i = 0; i < 6; i++) L.fehler.push((await lf(mo("18:10") + i * 60e3)).aktion);
  L.fehlerAufrufe = sf.aufrufe.length; L.fehlerLog = logF; L.fehlerStand = f.discord(); L.fehlerVerlauf = f.discord().verlauf;
  // Danach klappt es wieder (neue Woche mit eigener Zählung): KW 53 hat keine Teilnehmer, deshalb prüfen wir nur den Zähler pro Woche
  L.versucheWoche = f.discord().wochenpostVersuche;
  // Sende-Funktion wirft
  const w = dcAblage(true), sw = async () => { throw new Error("kaputt " + WEBHOOK); }; L.wirft = await wochenpostTakt(w, { quelle, jetzt: () => mo("18:30"), sende: sw }); L.wirftStand = w.discord();
}
const post = L.aufrufe[0] && L.aufrufe[0].payload;
test("Wochenpost: montags ab 18:00, nur einmal – zu früh, Dienstag und Sonntag kein Post (Gegenproben)", () => {
  gleich([L.frueh.aktion, L.fruehAufrufe], ["zu-frueh", 0]);
  gleich([L.erster.aktion, L.erstAufrufe], ["gepostet", 1]);
  gleich([L.zweiter.aktion, L.zweitAufrufe], ["schon-diese-woche", 1], "kein zweiter Post");
  gleich([L.spaeter.aktion, L.dienstag.aktion, L.sonntagDavor.aktion], ["schon-diese-woche", "kein-montag", "kein-montag"]);
  gleich(L.aufrufe.length, 1);
  gleich(L.merker.woche, "2026-W53", "Merker steht für die Woche des Posts");
});
test("Wochenpost: Verlauf – ein ok-Eintrag mit KW und Text; Fehlversuche einer Woche als ein Eintrag mit Zähler, ohne Webhook-Adresse", () => {
  gleich(L.verlauf.length, 1); gleich([L.verlauf[0].art, L.verlauf[0].ok, L.verlauf[0].kw, L.verlauf[0].woche], ["woche", true, 52, "2026-W53"]);
  wahr(L.verlauf[0].text.includes("Wochen-Rangliste KW 52"), L.verlauf[0].text);
  gleich(L.fehlerVerlauf.length, 1); gleich([L.fehlerVerlauf[0].art, L.fehlerVerlauf[0].ok, L.fehlerVerlauf[0].versuche], ["woche", false, MAX_VERSUCHE]);
  wahr(!JSON.stringify(L.fehlerVerlauf).includes(WEBHOOK) && !JSON.stringify(L.fehlerVerlauf).includes("/webhooks/"), "keine Adresse");
});
test("Wochenpost: Inhalt – KW der Vorwoche, Top 3 mit Medaillen und Werten, diese Woche mit „Es zählt“, Link", () => {
  const c = post.content;
  wahr(c.includes("Wochen-Rangliste KW 52"), c);
  wahr(c.includes("🥇 Halvard (11:40)") && c.includes("🥈 Freya (15:00)") && c.includes("🥉 @​everyone (16:40)"), "Medaillen: " + c);
  wahr(c.indexOf("🥇") < c.indexOf("🥈") && c.indexOf("🥈") < c.indexOf("🥉"), "Reihenfolge");
  wahr(c.includes("Diese Woche:") && c.includes(hR.titel) && c.includes("Es zählt: der meiste Ruhm in " + Math.round(hR.wertung.limit_s / 60) + " Minuten"), c);
  wahr(c.includes(SPIEL_URL) && c.length < 2000, "Link, Länge " + c.length);
  gleich(L.aufrufe[0].dateien, [], "keine Anhänge");
  gleich(L.aufrufe[0].url, WEBHOOK);
  gleich(L.log, [[true, "Wochenpost KW 52 gepostet"]], "Protokoll (beiLauf) für den Aufgaben-Verlauf");
});
test("Wochenpost: gesperrte fehlen, freigegebene stehen drin, Auffällige zählen nicht", () => {
  const c = post.content;
  wahr(!c.includes("speedy") && !c.includes("jarl"), "Auffällige/Gesperrte nicht im Post");
  wahr(c.includes("👥 7 Teilnehmer"), "Teilnehmerzahl wie in der Tabelle: " + c);
});
test("Wochenpost: allowed_mentions.parse leer; Namen mit @everyone, ** und [x](y) sind entschärft", () => {
  gleich(post.allowed_mentions, { parse: [] });
  wahr(!post.content.includes("@everyone") && post.content.includes("@​everyone"), "echter Post: kein @everyone");
  const d = wochenpostDaten(AB, PLAN, mo("18:00")), n = wochenpostNachricht({ ...d, top: [{ platz: 1, name: "@everyone", text: "1:00" }, { platz: 2, name: "**fett**", text: "2:00" }, { platz: 3, name: "[x](http://boese.test)", text: "3:00" }] }).content;
  wahr(!n.includes("@everyone") && n.includes("@​everyone"), "kein echtes @everyone: " + n);
  wahr(!n.includes("**fett**") && n.includes("\\*\\*fett\\*\\*"), "kein fetter Name: " + n);
  wahr(!n.includes("](") && !n.includes("http://boese.test"), "kein Link: " + n);
  wahr(n.includes("**Wochen-Rangliste KW 52**"), "eigene Auszeichnung bleibt (Gegenprobe)");
  const dd = { ...d, titel: "[Klick](http://x.test) @here", top: [{ platz: 1, name: "<@123456789>", text: "1:00" }], diese: { titel: "__Eintrag__", art: "schnellster_sieg" } };
  const t = wochenpostNachricht(dd).content;
  wahr(!t.includes("<@123") && !t.includes("](") && !t.includes("@here") && !t.includes("__Eintrag__"), t);
});
test("Wochenpost: aus / ohne Webhook / Vorwoche ohne Teilnehmer / Vorwoche nicht im Plan → kein Post", () => {
  gleich([L.aus.aktion, L.ausAufrufe, L.ohneWh.aktion, L.ohneAufrufe], ["aus", 0, "kein-webhook", 0]);
  gleich([L.leer.aktion, L.leerAufrufe, L.leerMerker], ["keine-teilnehmer", 0, null], "ohne Teilnehmer: kein Post und kein Merker (am nächsten Takt wird wieder geprüft)");
  gleich([L.keinPlan.aktion, L.keinPlanAufrufe], ["keine-teilnehmer", 0]);
});
test("Wochenpost: Fehler werden protokolliert, höchstens 4 Versuche je Woche, die Webhook-Adresse steht nie im Fehlertext", () => {
  gleich(L.fehler, ["fehler", "fehler", "fehler", "fehler", "aufgegeben", "aufgegeben"]);
  gleich([L.fehlerAufrufe, MAX_VERSUCHE], [4, 4]);
  gleich(L.fehlerLog.length, 4);
  wahr(L.fehlerLog.every(([ok, t]) => ok === false && t.startsWith("Wochenpost: ")), "Protokoll");
  const alles = JSON.stringify([L.fehlerLog, L.fehlerStand, L.wirftStand, L.wirft]);
  for (const verboten of ["GEHEIMER-TOKEN", "123456789/"]) wahr(!alles.includes(verboten), "Adresse im Text: " + verboten);
  gleich(L.fehlerStand.wochenpost, undefined, "kein Merker bei Fehlern");
  gleich(L.versucheWoche, { woche: "2026-W53", n: 4 });
  gleich([L.wirft.aktion, L.wirft.ok], ["fehler", false], "eine werfende Sende-Funktion stürzt nichts ab");
});

// ---- Admin: Vorschau und „Wochenpost jetzt senden“ ----
{
  uhr = mo("10:00");   // Montag früh, KW 53
  A.discordSchreiben({ ...A.discord(), an: true, uhrzeit: "18:00" });
  L.a401 = await rufe("POST", "discord/wochenpost", { mitCookie: false, b: {} });
  L.vorschau = await rufe("GET", "discord");
  uhr = mo("19:00"); L.vorschauSpaet = await rufe("GET", "discord"); uhr = W("2026-12-23", "12:00"); L.vorschauMi = await rufe("GET", "discord"); uhr = mo("10:00");
  L.jetzt = await rufe("POST", "discord/wochenpost", { b: {} }); L.jetztAufrufe = sendeAdmin.aufrufe.length; L.jetztPayload = sendeAdmin.aufrufe[0].payload;
  L.nachJetzt = await rufe("GET", "discord");
  // Montags-Lauf danach: kein zweiter Post
  const sN = fakeSende(); L.takt = await wochenpostTakt(A, { quelle: { ablage: AB, plan: PLAN }, jetzt: () => mo("18:30"), sende: sN }); L.taktAufrufe = sN.aufrufe.length;
  // Admin ohne Webhook, ohne Teilnehmer, mit Sendefehler
  uhr = W("2027-01-04", "10:00"); L.keineTn = await rufe("POST", "discord/wochenpost", { b: {} });
  uhr = mo("10:00"); A.discordSchreiben({ ...A.discord(), wochenpost: null });
  sendeAdmin.aufrufe.length = 0;
  const A2 = A; A2.discordWebhookSetzen(null); L.ohneWh = await rufe("POST", "discord/wochenpost", { b: {} }); A2.discordWebhookSetzen(WEBHOOK);
  const fehl = fakeSende([{ ok: false, grund: "Discord hat abgelehnt (500) " + WEBHOOK, retryAfter: 3 }]);
  const adminF = adminHandler(K, A, { wurzel, sicher: false, discordSende: fehl, rangliste: { ablage: AB, plan: PLAN, jetzt: () => uhr } });
  const sF = createServer(async (req, res) => { if (await adminF(req, res)) return; res.writeHead(404).end("?"); });
  await new Promise((ok) => sF.listen(0, "127.0.0.1", ok));
  const portF = sF.address().port;
  L.fehlerAdmin = await new Promise((ok, nein) => {
    const r = request({ host: "127.0.0.1", port: portF, method: "POST", path: "/admin/api/discord/wochenpost", headers: { Host: "localhost:" + portF, Cookie: cookie, "X-Skaldenfeld": "1", "Content-Type": "application/json", "Content-Length": 2 } },
      (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => ok({ code: res.statusCode, text: s, daten: JSON.parse(s) })); });
    r.on("error", nein); r.end("{}");
  });
  await new Promise((ok) => sF.close(ok));
  L.fehlerAdminAufrufe = fehl.aufrufe.length;
  L.verlauf = A.aufgaben().laeufe.filter((x) => x.aufgabe === "discord");
}
test("Admin Discord: Vorschau des Wochenposts mit Inhalt, Stand und nächstem Termin; keine Webhook-Adresse", () => {
  const w = L.vorschau.daten.wochenpost;
  gleich([L.vorschau.code, w.keineTeilnehmer, w.vorwoche, w.woche, w.schonDieseWoche], [200, false, "2026-W52", "2026-W53", false]);
  wahr(w.content.includes("Wochen-Rangliste KW 52") && w.content.includes(hR.titel), w.content);
  gleich(w.naechster, { tag: "2026-12-28", uhrzeit: "18:00" }, "Montag früh: heute um 18:00");
  gleich(L.vorschauSpaet.daten.wochenpost.naechster, { tag: "2027-01-04", uhrzeit: "18:00" }, "Montag nach 18:00: nächster Montag");
  gleich(L.vorschauMi.daten.wochenpost.naechster, { tag: "2026-12-28", uhrzeit: "18:00" }, "Mittwoch: kommender Montag");
  gleich(L.vorschauMi.daten.wochenpost.keineTeilnehmer, true, "Mittwoch KW 52: Vorwoche KW 51 ist nicht im Plan");
  for (const verboten of ["GEHEIMER-TOKEN", "123456789", "webhooks"]) wahr(!L.vorschau.text.includes(verboten), "enthält: " + verboten);
  gleich(discordAnsicht(A, wurzel).wochenpost, null, "ohne Rangliste kein Wochenpost-Teil (alte Aufrufer bleiben heil)");
});
test("Admin Discord: „Wochenpost jetzt senden“ – 401 ohne Anmeldung, sonst genau eine Nachricht, Merker gesetzt, Montags-Lauf postet nicht noch einmal", () => {
  gleich(L.a401.code, 401);
  gleich([L.jetzt.code, L.jetzt.daten.ok, L.jetztAufrufe], [200, true, 1]);
  wahr(L.jetztPayload.content.includes("Wochen-Rangliste KW 52") && JSON.stringify(L.jetztPayload.allowed_mentions) === '{"parse":[]}', "eingespeiste Funktion bekam den Post (keine echte Verbindung)");
  gleich(L.nachJetzt.daten.wochenpost.schonDieseWoche, true);
  gleich([L.takt.aktion, L.taktAufrufe], ["schon-diese-woche", 0]);
  wahr(L.verlauf.some((x) => x.ok && /Wochenpost KW 52 gepostet \(von Hand, chef\)/.test(x.text)), "Aufgaben-Verlauf: " + JSON.stringify(L.verlauf));
});
test("Admin Discord: ohne Teilnehmer 409, ohne Webhook 400, Sendefehler 502 ohne Webhook-Adresse (und nichts echt gesendet)", () => {
  gleich(L.keineTn.code, 409);
  gleich(L.ohneWh.code, 400);
  gleich(L.fehlerAdmin.code, 502);
  wahr(!L.fehlerAdmin.text.includes("GEHEIMER-TOKEN") && !L.fehlerAdmin.text.includes("123456789"), "Adresse im Fehlertext: " + L.fehlerAdmin.text);
  gleich(L.fehlerAdminAufrufe, 1);
  wahr(L.verlauf.some((x) => x.ok === false && /^Wochenpost: /.test(x.text) && !x.text.includes("GEHEIMER")), "Fehler im Verlauf, ohne Adresse");
});
test("Wochenplan: laufende und beendete Woche am Montag (KW 53 läuft, KW 52 beendet mit Top 3), Rest geplant", () => {
  const d = ranglisteAdminAnsicht(AB, PLAN, mo("10:00"));
  gleich(d.wochen.map((w) => w.zustand), ["beendet", "laeuft", "geplant", "geplant", "geplant"]);
  gleich([d.wochen[0].teilnehmer, d.wochen[0].top.length, d.wochen[1].teilnehmer], [7, 3, 0]);
  gleich(d.wochen[1].restMs, HF.wochenGrenzen("2026-W53").ende - mo("10:00"));
  gleich(ranglisteAdminAnsicht(AB, PLAN, W("2027-02-01", "12:00")).wochen.map((w) => w.zustand), ["beendet", "beendet", "beendet", "beendet", "beendet"], "Gegenprobe: alles vorbei");
  gleich(ranglisteAdminAnsicht(AB, { wochen: [] }, mo("10:00")).wochen, [], "ohne Plan leer");
});
test("wochenpostAnsicht ohne Plan-Woche der laufenden Woche: Post ohne „Diese Woche“-Zeile, sonst vollständig", () => {
  const n = wochenpostNachricht({ ...wochenpostDaten(AB, PLAN, mo("18:00")), diese: null }).content;
  wahr(!n.includes("Diese Woche") && n.includes(SPIEL_URL), n);
  wahr(wochenpostAnsicht(A, quelle, mo("18:00")).content.includes("Diese Woche:"));
});

// ---- Planer-Anschluss: discordPlanen mit Rangliste postet montags genau einmal Wochenpost ----
{
  const a = dcAblage(true, { letzterTag: "2026-12-28" }), s = fakeSende();   // Tages-Zusammenfassung für heute schon erledigt
  const t = discordPlanen(a, { wurzel, jetzt: () => mo("18:30"), sende: s, rangliste: quelle, intervallMs: 1e9 });
  await new Promise((ok) => setTimeout(ok, 300)); await t.takt(); await t.takt(); clearInterval(t);
  L.planer = s.aufrufe.map((x) => x.payload.content || "");
  const a2 = dcAblage(true, { letzterTag: "2026-12-28" }), s2 = fakeSende();
  const t2 = discordPlanen(a2, { wurzel, jetzt: () => mo("18:30"), sende: s2, intervallMs: 1e9 });   // ohne rangliste (wie bisher)
  await new Promise((ok) => setTimeout(ok, 300)); await t2.takt(); clearInterval(t2);
  L.planerOhne = s2.aufrufe.length;
}
test("Planer: discordPlanen(…, { rangliste }) postet montags den Wochenpost genau einmal; ohne Rangliste wie bisher nichts davon", () => {
  gleich(L.planer.length, 1);
  wahr(L.planer[0].includes("Wochen-Rangliste KW 52"));
  gleich(L.planerOhne, 0);
});

await new Promise((ok) => server.close(ok));
rmSync(ordner, { recursive: true, force: true });
