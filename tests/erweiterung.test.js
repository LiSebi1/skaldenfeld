// Andockstellen für optionale Erweiterungen und das Land: Erweiterungs-Lader (mit einer Fake-Erweiterung), neutrales Konto-Merkmal `intern`
// (kein Login, nicht öffentlich, Admin zeigt Kennzeichen und Gruppe, Statistik zählt nicht mit), direkt eingetragene Ranglisten-Ergebnisse,
// Land (Prüfung, bleibt fest, fehlt sauber) und Flaggen-Hilfen. Alles in Wegwerf-Ordnern.
import { mkdtempSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import * as HF from "../src/logik/herausforderung.js";
import { ranglisteAblage, ranglisteHandler, ranglisteLesen, ergebnisAnnehmen, ranglisteAdminAnsicht, wochenpostDaten, landPruefen, LAENDER, ergebnisEintragen } from "../server/rangliste.js";
import { erweiterungLaden, erweiterungApi } from "../server/erweiterung.js";
import { adminAblage, spielerListe, uebersicht } from "../server/admin.js";
import { kontoAblage, registrieren, sitzungStarten, sitzungPruefen, passwortPruefen, kontoAnlegen, apiHandler, nameNormal } from "../server/konto.js";
import { landAusSprachen, flaggeEmoji } from "../src/darstellung/rangliste.js";

console.log("Erweiterungs-Andockstellen, Land, Flagge:");

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const quelle = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const PLAN = lies("../src/daten/herausforderungen.json");
const T = (iso) => Date.parse(iso);
const hS = PLAN.wochen[0];
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---------- Ablage, Konten, Server ----------
const ordner = mkdtempSync(join(tmpdir(), "skf-rl-erw-"));
const KA = kontoAblage(ordner), AB = ranglisteAblage(ordner);
const NAMEN = ["Eiswolf", "Runa"], COOKIE = {};
for (const n of NAMEN) {
  const r = registrieren(KA, { name: n, passwort: "geheim-" + n + "-1", email: n.toLowerCase() + "@beispiel.test", agb: true, datenschutz: true });
  if (!r.ok) throw new Error("Konto: " + r.grund);
  COOKIE[n] = "skaldenfeld_sitzung=" + sitzungStarten(KA, r.name);
}
let uhr = T("2026-12-22T10:00:00+01:00");
const handler = ranglisteHandler(KA, AB, PLAN, { jetzt: () => uhr, bremse: { erlaubt: () => true } });
const server = createServer(async (req, res) => { if (await handler(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
function http(methode, pfad, { kopf = {}, body } = {}) {
  return new Promise((ok, nein) => {
    const daten = body !== undefined ? JSON.stringify(body) : null, k = { ...kopf };
    if (daten !== null) { k["Content-Type"] = "application/json"; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(t).toString("utf8")); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
}
const gut = (h, wert) => ({ wert, dauer_s: wert, wand_s: Math.max(1, Math.ceil(wert / 6)), verlauf: Array.from({ length: Math.floor(wert / HF.VERLAUF_SCHRITT_S) + 2 }, (_, i) => [Math.min(wert, i * HF.VERLAUF_SCHRITT_S), 3 + i, 1 + Math.floor(i / 3), i * 5, 1]) });
const senden = (n, wert, extra = {}) => http("POST", "/api/rangliste/ergebnis", { kopf: { "X-Skaldenfeld": "1", Cookie: COOKIE[n] }, body: { woche: "2026-W52", ...gut(hS, wert), v: "0.7.145", ...extra } });
const KENN = "\u25C6";
const extern = [["Ragnvald", "NO", 1100], ["Freja", "DK", 1200], ["Kuba_PL", "PL", 1300]];
extern.forEach(([n, land, w], i) => { for (let k = 0; k <= i + 1; k++) ergebnisEintragen(AB, "2026-W52", "schnellster_sieg", { id: nameNormal(n), name: n, land, intern: { kennzeichen: KENN } }, w + (k ? 500 : 0), T("2026-12-21T15:00:00+01:00")); });
const x1 = await senden("Eiswolf", 1250, { land: "at" }), x2 = await senden("Eiswolf", 1300, { land: "DE" });
const x3 = await senden("Runa", 1400), x4 = await senden("Runa", 1450, { land: "XX" }), x5 = await senden("Runa", 1500, { land: 5 });
const lesen = (n) => http("GET", "/api/rangliste", { kopf: n ? { Cookie: COOKIE[n] } : {} });
const L = await lesen("Eiswolf"), L0 = await lesen(null);
test("Öffentlich: GET /api/rangliste zeigt nichts vom Merkmal; direkt eingetragene Einträge haben dieselben Felder wie normale", () => {
  gleich(L.status, 200); wahr(!/intern|kennzeichen|\u25C6/.test(JSON.stringify(L.json) + JSON.stringify(L0.json)), "kein Merkmal in der Antwort");
  const top = L.json.top, echt = top.find((z) => z.name === "Eiswolf"), direkt = top.find((z) => z.name === "Ragnvald");
  wahr(echt && direkt, "beide in der Tabelle: " + top.map((z) => z.name));
  gleich(Object.keys(direkt).sort(), Object.keys(echt).sort(), "gleiche Felder");
  gleich(L.json.teilnehmer, 5, "zählen als Teilnehmer"); gleich(top[0].name, "Ragnvald", "darf auf Platz 1");
  gleich(Object.keys(L.json.ich).sort(), ["abzeichen", "bestwert", "land", "name", "platz", "versuche", "wirdGeprueft"]);
});
test("Öffentlich: direkt eingetragene Einträge erscheinen in der Vorwochen-Top-3 und im Discord-Wochenpost wie normale", () => {
  const w53 = T("2026-12-29T10:00:00+01:00"), lg = ranglisteLesen(AB, PLAN, null, w53, (id) => KA.konten()[id]?.land || null);
  gleich(lg.vorwoche.top.map((z) => z.name), ["Ragnvald", "Freja", "Eiswolf"]); wahr(!/intern|kennzeichen/.test(JSON.stringify(lg)), "kein Merkmal in der Vorwoche");
  gleich(lg.vorwoche.top.map((z) => z.land), ["NO", "DK", "AT"]);
  const d = wochenpostDaten(AB, PLAN, w53); gleich(d.top.map((z) => z.name), ["Ragnvald", "Freja", "Eiswolf"]); gleich(d.teilnehmer, 5);
  const m = ranglisteLesen(AB, PLAN, null, w53 + 7 * 864e5);
  void m;
});
test("Admin: die Ansicht zeigt das Kennzeichen je Spieler (nur dort)", () => {
  const v = ranglisteAdminAnsicht(AB, PLAN, uhr), w = v.wochen.find((x) => x.woche === "2026-W52");
  gleich(w.markiert, { n: 3, kennzeichen: KENN }); gleich(w.top[0].kennzeichen, KENN); gleich(w.liste.find((z) => z.name === "Eiswolf").kennzeichen, null);
  gleich(w.liste.find((z) => z.name === "Freja").kennzeichen, KENN); gleich(w.liste.find((z) => z.name === "Freja").land, "DK");
});
test("Land: Prüfung gegen die ISO-Liste (Groß/Klein, Müll, falscher Typ)", () => {
  gleich(landPruefen("at"), "AT"); gleich(landPruefen(" de "), "DE"); gleich(landPruefen("XX"), null); gleich(landPruefen("A"), null); gleich(landPruefen("ATX"), null);
  gleich(landPruefen(5), null); gleich(landPruefen(null), null); gleich(landPruefen(undefined), null); gleich(landPruefen({}), null); gleich(landPruefen("<s"), null);
});
test("Land: der erste Wert bleibt, Ungültiges wird ignoriert, fehlt sauber (null)", () => {
  gleich(x1.status, 200); gleich(x2.status, 200); gleich(x4.status, 200); gleich(x5.status, 200);
  const z = (n) => L.json.top.find((r) => r.name === n);
  gleich(z("Eiswolf").land, "AT", "erstes Land bleibt trotz späterem DE"); gleich(z("Runa").land, null, "kein/ungültiges Land → null");
  gleich(KA.konten().eiswolf.land, "AT", "Land steht am Konto"); gleich(KA.konten().runa.land, undefined, "kein Land am Konto");
  gleich(kontoAblage(ordner).konten().eiswolf.land, "AT", "neu gelesen (konten.json)"); wahr(!existsSync(join(AB.ordner, "laender.json")), "keine eigene laender.json");
});
const x6 = await senden("Runa", 1350, { land: "ch" }), x7 = await senden("Runa", 1340, { land: "FR" });
const L2 = await lesen("Runa");
test("Land: wer anfangs keins hatte, bekommt beim ersten gültigen Wert eins – dann bleibt es", () => {
  gleich(x6.status, 200); gleich(x7.status, 200); gleich(L2.json.top.find((r) => r.name === "Runa").land, "CH"); gleich(L2.json.ich.land, "CH");
});
// Konto mit Merkmal: kein Login möglich
const BA = kontoAblage(mkdtempSync(join(tmpdir(), "skf-intern-")));
{ const k = BA.konten(); k.ragnvald = { erstellt: "2026-01-01T00:00:00Z", anzeige: "Ragnvald", intern: { ohneAnmeldung: true, gruppe: "extern", kennzeichen: KENN }, land: "NO", herkunft: "intern" }; BA.kontenSchreiben(k); }
const internId = "ragnvald";
const loginVersuche = ["", "Ragnvald", "ragnvald", "passwort", "geheim-Ragnvald-1", "0".repeat(128), null, undefined].map((pw) => passwortPruefen(BA, "Ragnvald", pw));
const tok = sitzungStarten(BA, internId), sitzIntern = sitzungPruefen(BA, tok);
const ka = kontoAnlegen(BA, "Ragnvald", "ein-langes-passwort-123");
const apiServer = createServer(async (req, res) => { if (await apiHandler(BA, { bremse: { fehlversuch() {}, gesperrt: () => false, erfolg() {}, pruefen: () => ({ ok: true }) } })(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => apiServer.listen(0, "127.0.0.1", ok));
const apiPort = apiServer.address().port;
const loginHttp = await new Promise((ok, nein) => { const d = JSON.stringify({ name: "Ragnvald", passwort: "geheim-Ragnvald-1" }); const r = request({ host: "127.0.0.1", port: apiPort, method: "POST", path: "/api/anmelden", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(d), "X-Skaldenfeld": "1" } }, (res) => { res.resume(); ok({ status: res.statusCode, cookie: res.headers["set-cookie"] || null }); res.on("error", nein); }); r.on("error", nein); r.end(d); });
apiServer.close();
test("Konto-Merkmal ohneAnmeldung: kein Passwort, Anmelden unmöglich (Passwortprüfung, Sitzung, Passwort setzen, HTTP-Login)", () => {
  wahr(loginVersuche.every((x) => x === false), "kein Passwort passt: " + JSON.stringify(loginVersuche));
  gleich(sitzIntern, null, "selbst ein erzwungenes Sitzungs-Token gilt nicht");
  gleich(ka.ok, false, "kontoAnlegen setzt kein Passwort"); wahr(BA.konten()[internId].hash === undefined);
  wahr(loginHttp.status === 401 && !loginHttp.cookie, "HTTP-Login abgelehnt: " + loginHttp.status);
});
// Admin: Liste zeigt Kennzeichen/Gruppe/Land, Zahlen zählen solche Konten nicht
const AA = adminAblage(ordner);
const reg = registrieren(KA, { name: "Normalo", passwort: "geheim-Normalo-1", email: "normalo@beispiel.test", agb: true, datenschutz: true });
const vorher = uebersicht(KA, AA, wurzel), liste0 = spielerListe(KA, AA, wurzel);
{ const k = KA.konten(); for (const [n, land] of [["Ragnvald", "NO"], ["Freja", "DK"], ["Kuba_PL", "PL"]]) k[nameNormal(n)] = { erstellt: new Date().toISOString(), anzeige: n, intern: { ohneAnmeldung: true, gruppe: "extern", kennzeichen: KENN }, land, herkunft: "intern" }; KA.kontenSchreiben(k); }
const nachher = uebersicht(KA, AA, wurzel), liste1 = spielerListe(KA, AA, wurzel);
test("Admin: Spielerliste zeigt Kennzeichen, Gruppe und Land; Übersichtszahlen zählen solche Konten nicht mit", () => {
  gleich(reg.ok, true);
  const b = liste1.spieler.find((x) => x.name === internId); gleich(b.kennzeichen, KENN); gleich(b.gruppe, "extern"); gleich(b.land, "NO");
  gleich(liste1.spieler.length, liste0.spieler.length + 3);
  const n = liste1.spieler.find((x) => x.name === "normalo"); gleich(n.gruppe, "echt"); gleich(n.kennzeichen, null);
  for (const f of ["spieler", "neuDieseWoche", "alphaGesamt", "neueAlpha7Tage", "heuteAktiv", "aktiv7Tage", "registrierungenStunde", "neu24h", "testKonten", "abosGeschenkt"]) gleich(nachher[f], vorher[f], f + " ohne Merkmal-Konten");
});
test("Admin: Quelltext – Filter nach Gruppe, Kennzeichen vor dem Namen und in der Rangliste, Teilnehmer „(n Kennzeichen)“", () => {
  const j = quelle("../admin/admin.js"), h = quelle("../admin/index.html");
  wahr(/id="spieler-art"/.test(h), "Filter im HTML"); wahr(/function gruppenLeiste/.test(j) && /s\.gruppe/.test(j), "Filter nach Gruppe im Skript");
  wahr(/s\.kennzeichen/.test(j) && /w\.markiert/.test(j) && /x\.kennzeichen/.test(j) && /landHtml\(s\.land\)/.test(j), "Kennzeichen und Land");
});
server.close();

// ---------- Erweiterungs-Lader (mit Fake-Erweiterung) ----------
const eOrdner = mkdtempSync(join(tmpdir(), "skf-erw-"));
const eKonten = kontoAblage(eOrdner), eRang = ranglisteAblage(eOrdner);
const eApi = erweiterungApi({ kontoAbl: eKonten, ranglisteAbl: eRang, ranglistePlan: () => PLAN, jetzt: () => T("2026-12-22T10:00:00+01:00"), wurzel, daten: eOrdner, log: () => {} });
const fake = join(eOrdner, "fake.mjs"), kaputt = join(eOrdner, "kaputt.mjs"), ohneFunktion = join(eOrdner, "ohne.mjs");
writeFileSync(fake, 'export default async function (api) { const k = api.konten.konten(); k.fake1 = { anzeige: "Fake1", intern: { ohneAnmeldung: true, gruppe: "g", kennzeichen: "*" }, land: "SE" }; api.konten.kontenSchreiben(k); api.rangliste.eintragen("2026-W52", "schnellster_sieg", { id: "fake1", name: "Fake1", land: "SE", intern: { kennzeichen: "*" } }, 1234.56, api.jetzt()); return { schlüssel: typeof api.herausforderung.aktuell + typeof api.zufall.saatVon + api.nameNormal(" X ") + typeof api.takt + api.durchspielen.endsWith("durchspielen.mjs") }; }');
writeFileSync(kaputt, "throw new Error('kaputt');"); writeFileSync(ohneFunktion, "export const x = 1;");
const rFehlt = await erweiterungLaden(eApi, join(eOrdner, "gibtsnicht.mjs")), rKaputt = await erweiterungLaden(eApi, kaputt), rOhne = await erweiterungLaden(eApi, ohneFunktion), rFake = await erweiterungLaden(eApi, fake);
test("Erweiterungs-Lader: ohne Datei, mit Fehler oder ohne default-Funktion läuft alles normal weiter (wirft nie)", () => {
  gleich(rFehlt.geladen, false); gleich(rKaputt.geladen, false); gleich(rOhne.geladen, false); wahr(/kaputt/.test(rKaputt.grund));
  gleich(rFehlt.grund, "keine Erweiterung");
});
test("Erweiterungs-Lader: eine Fake-Erweiterung bekommt die API (Konten, Rangliste, Uhr, Takt, Werkzeug-Pfad) und kann Konten und Ergebnisse anlegen", () => {
  gleich(rFake.geladen, true); gleich(rFake.ergebnis.schlüssel, "functionfunctionxfunctiontrue");
  gleich(eKonten.konten().fake1.intern.kennzeichen, "*");
  const wo = eRang.lies("2026-W52"); gleich(wo.spieler.fake1.bester.wert, 1234.6); gleich(wo.spieler.fake1.versuche, 1); gleich(wo.spieler.fake1.intern, { kennzeichen: "*" });
  const lg = ranglisteLesen(eRang, PLAN, null, T("2026-12-22T10:00:00+01:00"));
  gleich(lg.top[0].name, "Fake1"); gleich(lg.teilnehmer, 1); wahr(!/intern|kennzeichen/.test(JSON.stringify(lg)), "öffentlich unsichtbar");
  gleich(eKonten.konten().fake1.salz, undefined);
});
test("Erweiterungs-Lader: ein Eintrag mit normalem Konto-Namen (ohne Merkmal) wird nicht überschrieben", () => {
  const wo = eRang.lies("2026-W52"); wo.spieler.echter = { name: "Echter", versuche: 1, tage: {}, bester: { wert: 2000, zeit: 1, dauer_s: 1, wand_s: 1, spur: {} }, auffaellig: [] }; eRang.schreibe("2026-W52", wo);
  gleich(ergebnisEintragen(eRang, "2026-W52", "schnellster_sieg", { id: "echter", name: "Echter", intern: { kennzeichen: "*" } }, 100), false);
  gleich(eRang.lies("2026-W52").spieler.echter.bester.wert, 2000);
});

// ---------- 5) Flagge/Land im Spiel ----------
test("Land aus der Browser-Sprache: erstes Element mit Region, sonst de → DE, en → GB", () => {
  gleich(landAusSprachen(["de-AT", "en-US"]), "AT"); gleich(landAusSprachen(["de", "en-GB"]), "GB", "erstes Element mit Region");
  gleich(landAusSprachen(["de"]), "DE"); gleich(landAusSprachen(["en"]), "GB"); gleich(landAusSprachen(["fr"]), null); gleich(landAusSprachen([]), null);
  gleich(landAusSprachen(["zh-Hans-CN"]), "CN"); gleich(landAusSprachen(["pt_BR"]), "BR"); gleich(landAusSprachen(undefined), null); gleich(landAusSprachen(["en-us"]), "US");
});
test("Flaggen-Emoji aus dem Code; ungültig → null", () => {
  gleich(flaggeEmoji("AT"), "\u{1F1E6}\u{1F1F9}"); gleich(flaggeEmoji("de"), null); gleich(flaggeEmoji(null), null); gleich(flaggeEmoji("DEU"), null);
});
test("Quelltext: Land wird gesendet, Flagge steht in Tabelle, eigener Zeile und Top 3 der Vorwoche; Datenschutz erwähnt das Land (DE/EN)", () => {
  const q = quelle("../src/darstellung/rangliste.js");
  wahr(/land: browserLand\(\)/.test(q), "Land wird mitgeschickt"); wahr((q.match(/landZeichen\(/g) || []).length >= 4, "an drei Stellen + Definition");
  wahr(/Intl\.DisplayNames/.test(q) && /getImageData/.test(q), "Ländername und Canvas-Prüfung");
  wahr(/Land/.test(quelle("../web/datenschutz.html")) && /country/.test(quelle("../web/datenschutz-en.html")), "Datenschutz");
  wahr(/LAND/.test(quelle("../server/rangliste.js").split("Schnittstelle")[0]), "Datenschutz-Kommentar im Server");
});

test("Spiel-Server liefert privat/ und social-pakete/ nie aus (Sperrliste)", () => {
  const q = quelle("../tests/statischer-server.js"), m = q.match(/const GESPERRT = (\/.*\/i);/);
  wahr(m, "GESPERRT gefunden");
  const G = eval(m[1]);
  for (const p of ["/privat/a/index.js", "/privat/b.js", "/privat", "/social-pakete/x/clip-1.mp4", "/server/konto.js"]) wahr(G.test(p), p);
  for (const p of ["/src/logik/bot.js", "/web/bilder/neu/tag-2026-12-21.jpg", "/heerfahrt.html"]) wahr(!G.test(p), p);
});
