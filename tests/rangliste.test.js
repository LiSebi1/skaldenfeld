// Wochen-Rangliste (Etappe 1): Wochen-Kennung (Wiener Zeit), Plan, Wertung, Plausibilität, Server (server/rangliste.js) mit echtem HTTP gegen
// den Handler (Wegwerf-Ordner, nie kontodaten/), Aufräumen nach 1 Jahr. Alles mit Gegenproben.
import { mkdtempSync, existsSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import * as HF from "../src/logik/herausforderung.js";
import * as MI from "../src/logik/mission.js";
import { ranglisteAblage, ranglisteHandler, ranglisteLesen, ergebnisAnnehmen, ranglisteAufraeumen, einreichBremse, topDrei, MAX_JE_TAG } from "../server/rangliste.js";
import { kontoAblage, registrieren, sitzungStarten, kontoLandWert, kontoLandSetzen, kontoLandWaehlen } from "../server/konto.js";

console.log("Wochen-Rangliste (Server + Logik):");

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const PLAN = lies("../src/daten/herausforderungen.json"), K = lies("../src/daten/kampagne.json");
const T = (iso) => Date.parse(iso);

// ---------- Wochen-Kennung ----------
test("Wochen-Kennung: Montag 00:00 Wien beginnt die neue Woche (Winterzeit)", () => {
  gleich(HF.wochenKennung(T("2026-12-20T23:59:59+01:00")), "2026-W51", "Sonntag 23:59:59");
  gleich(HF.wochenKennung(T("2026-12-21T00:00:00+01:00")), "2026-W52", "Montag 00:00");
  gleich(HF.wochenKennung(T("2026-12-20T23:00:00Z")), "2026-W52", "dieselbe Sekunde in UTC");
  gleich(HF.wochenKennung(T("2026-12-20T22:59:59Z")), "2026-W51", "eine Sekunde davor in UTC");
});
test("Wochen-Kennung: Sommerzeit und Umstellungstage", () => {
  gleich(HF.wochenKennung(T("2026-06-14T23:59:59+02:00")), "2026-W24"); gleich(HF.wochenKennung(T("2026-06-15T00:00:00+02:00")), "2026-W25");
  gleich(HF.wochenKennung(T("2026-06-14T21:59:59Z")), "2026-W24", "UTC-Ränder im Sommer"); gleich(HF.wochenKennung(T("2026-06-14T22:00:00Z")), "2026-W25");
  gleich(HF.wochenKennung(T("2026-03-29T23:59:59+02:00")), "2026-W13", "Sonntag der Umstellung auf Sommerzeit"); gleich(HF.wochenKennung(T("2026-03-30T00:00:00+02:00")), "2026-W14");
  gleich(HF.wochenKennung(T("2026-10-25T23:59:59+01:00")), "2026-W43", "Sonntag der Umstellung auf Winterzeit"); gleich(HF.wochenKennung(T("2026-10-26T00:00:00+01:00")), "2026-W44");
});
test("Wochen-Kennung: Jahreswechsel (KW 53 → KW 1)", () => {
  gleich(HF.wochenKennung(T("2026-12-27T12:00:00+01:00")), "2026-W52");
  gleich(HF.wochenKennung(T("2026-12-28T00:00:00+01:00")), "2026-W53", "2026 hat 53 Wochen");
  gleich(HF.wochenKennung(T("2027-01-03T23:59:59+01:00")), "2026-W53", "Neujahr 2027 liegt noch in KW 53");
  gleich(HF.wochenKennung(T("2027-01-04T00:00:00+01:00")), "2027-W01");
  gleich(HF.wochenKennung(T("2020-12-31T12:00:00+01:00")), "2020-W53"); gleich(HF.wochenKennung(T("2021-01-04T00:00:00+01:00")), "2021-W01");
  gleich(HF.wochenKennung(T("2025-12-29T00:00:00+01:00")), "2026-W01", "29.12.2025 gehört schon zu KW 1/2026");
});
test("Wochen-Grenzen: Beginn Montag 00:00 Wien, Ende = nächster Montag 00:00 Wien (auch in der Umstellungswoche)", () => {
  const g = HF.wochenGrenzen("2026-W52");
  gleich(g.beginn, T("2026-12-21T00:00:00+01:00")); gleich(g.ende, T("2026-12-28T00:00:00+01:00"));
  const s = HF.wochenGrenzen("2026-W13");
  gleich(s.beginn, T("2026-03-23T00:00:00+01:00")); gleich(s.ende, T("2026-03-30T00:00:00+02:00"), "Woche der Umstellung ist eine Stunde kürzer");
  gleich(HF.wochenGrenzen("2026-W53").ende, T("2027-01-04T00:00:00+01:00"));
  gleich(HF.wochenGrenzen("2027-W53"), null, "2027 hat nur 52 Wochen"); gleich(HF.wochenGrenzen("kaputt"), null); gleich(HF.wochenGrenzen("2026-W00"), null);
  gleich(HF.vorWoche("2027-W01"), "2026-W53"); gleich(HF.vorWoche("2026-W52"), "2026-W51"); gleich(HF.vorWoche("kaputt"), null);
});
test("Kennung und Grenzen passen zusammen: jede Sekunde-Grenze liegt genau in der richtigen Woche (alle Wochen 2026–2027)", () => {
  for (let jahr = 2026; jahr <= 2027; jahr++) for (let w = 1; w <= 53; w++) {
    const k = jahr + "-W" + String(w).padStart(2, "0"), g = HF.wochenGrenzen(k);
    if (!g) { gleich(w, 53, k + " nur W53 darf fehlen"); continue; }
    gleich(HF.wochenKennung(g.beginn), k, k + " Beginn"); gleich(HF.wochenKennung(g.ende - 1000), k, k + " letzte Sekunde"); wahr(HF.wochenKennung(g.ende) !== k, k + " Ende gehört zur nächsten");
  }
});

// ---------- Plan ----------
const alleEn = (o, pfad = "") => {   // jedes Feld „x“ mit Text hat „x_en“
  const fehl = [];
  const lauf = (v, p) => {
    if (Array.isArray(v)) v.forEach((x, i) => lauf(x, p + "[" + i + "]"));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
      if (typeof x === "string" && ["titel", "regel", "text"].includes(k) && !(typeof v[k + "_en"] === "string" && v[k + "_en"].length > 2)) fehl.push(p + "." + k);
      lauf(x, p + "." + k);
    }
  };
  lauf(o, pfad); return fehl;
};
test("Plan: mindestens 4 Wochen, lückenlos aufsteigend ab KW 52/2026, mit Jahreswechsel", () => {
  const ws = PLAN.wochen.map((h) => h.woche);
  wahr(ws.length >= 4, "mindestens 4 Wochen"); gleich(ws[0], "2026-W52");
  for (let i = 1; i < ws.length; i++) gleich(HF.vorWoche(ws[i]), ws[i - 1], "lückenlos: " + ws[i]);
  wahr(ws.includes("2026-W53") && ws.includes("2027-W01"), "Jahreswechsel im Plan");
  wahr(ws.length === new Set(ws).size && new Set(PLAN.wochen.map((h) => h.id)).size === ws.length, "Wochen und IDs eindeutig");
});
test("Plan: jede Herausforderung hat alle Felder, zweisprachig, Bot-Ergebnisse und Grenzen", () => {
  for (const h of PLAN.wochen) {
    for (const f of ["woche", "id", "titel", "titel_en", "regel", "regel_en", "bild"]) wahr(typeof h[f] === "string" && h[f].length > 3, h.woche + ": " + f);
    wahr(HF.ARTEN.includes(h.wertung.art), h.woche + ": bekannte Wertungsart");
    if (h.wertung.art === "ruhm_in_zeit") wahr(h.wertung.limit_s >= 600 && h.wertung.limit_s <= 3600, h.woche + ": limit_s");
    gleich(alleEn(h), [], h.woche + ": jedes Textfeld hat _en");
    wahr(existsSync(new URL("../src/daten/karten/" + h.mission.karte + ".json", import.meta.url)), h.woche + ": Karte da");
    wahr(existsSync(new URL("../web/bilder/" + h.bild, import.meta.url)), h.woche + ": Kopfbild da");
    wahr(/^[a-z0-9_]{1,40}$/.test(HF.missionsId(h)), h.woche + ": Missions-ID gültig");
    for (const st of ["vorsichtig", "normal", "schnell"]) wahr(h.bot[st] && h.bot[st].wert != null && h.bot[st].sieg, h.woche + ": Bot " + st + " hat gelöst");
    const werte = Object.values(h.bot).map((b) => b.wert);
    wahr(h.grenzen.max > Math.max(...werte) - 1e-9 && h.grenzen.min < Math.min(...werte) + 1e-9, h.woche + ": Grenzen umschließen alle Bot-Läufe");
    if (h.wertung.art === "schnellster_sieg") wahr(h.grenzen.min > 0 && h.grenzen.min <= Math.min(...werte) * 0.6, h.woche + ": min ≈ 50 % des schnellsten Bots");
  }
});
test("Plan: abwechslungsreich (mehrere Karten, beide Wertungsarten) und Ziele zeigen auf echte Gebiete", () => {
  wahr(new Set(PLAN.wochen.map((h) => h.mission.karte)).size >= 4, "mindestens 4 verschiedene Karten");
  wahr(PLAN.wochen.some((h) => h.wertung.art === "schnellster_sieg") && PLAN.wochen.some((h) => h.wertung.art === "ruhm_in_zeit"));
  for (const h of PLAN.wochen) {
    const karte = lies("../src/daten/karten/" + h.mission.karte + ".json"), ids = new Set(karte.gebiete.map((g) => g.id));
    for (const z of h.mission.ziele) if (z.gebiet) wahr(ids.has(z.gebiet), h.woche + ": Gebiet " + z.gebiet);
    if (h.wertung.art === "schnellster_sieg") wahr(h.mission.ziele.length >= 2, h.woche + ": Ziele nötig"); else gleich(h.mission.ziele.length, 0, h.woche + ": „Ruhm in Zeit“ hat keine Ziele (sonst endete es mit einem Sieg)");
  }
});
test("Mini-Kampagne: genau eine Mission, alles freigeschaltet, Kampagnen-Daten bleiben unverändert (Gegenprobe: Kopie)", () => {
  const vorher = JSON.stringify(K);
  for (const h of PLAN.wochen) {
    const HK = HF.herausforderungK(K, h), id = HF.missionsId(h), m = MI.missionNach(HK, id);
    gleich(MI.alleMissionen(HK).length, 1); wahr(m && m.ziele.length === h.mission.ziele.length);
    gleich(MI.missionOffen(HK, MI.neueKampagne(), id), true, "ohne Kampagnenfortschritt spielbar");
    const frei = MI.freigeschaltetFuer(HK, id);
    for (const [typ, st] of Object.entries(HF.alleFreischaltungen(K))) gleich(frei[typ], st, h.woche + ": " + typ + " frei");
    const def = MI.missionsKarte(HK, id, lies("../src/daten/karten/" + h.mission.karte + ".json"));
    gleich(def.mission, id); wahr(def.gebiete.length > 5);
  }
  gleich(JSON.stringify(K), vorher, "Kampagnen-Daten nicht verändert");
  wahr(!JSON.stringify(HF.herausforderungK(K, PLAN.wochen[0])).includes("m1_ankunft"), "keine Kampagnen-Missionen in der Mini-Kampagne");
});

// ---------- aktuelle Herausforderung ----------
test("aktuell(): am Sonntag davor „startet“, ab Montag 00:00 „läuft“, nach dem Plan „keine“", () => {
  const a = HF.aktuell(PLAN, T("2026-12-20T12:00:00+01:00"));
  gleich(a.zustand, "startet"); gleich(a.woche, "2026-W52"); gleich(a.bisStartMs, T("2026-12-21T00:00:00+01:00") - T("2026-12-20T12:00:00+01:00"));
  const b = HF.aktuell(PLAN, T("2026-12-21T00:00:00+01:00"));
  gleich(b.zustand, "laeuft"); gleich(b.h.id, PLAN.wochen[0].id); gleich(b.restMs, 7 * 864e5);
  const c = HF.aktuell(PLAN, T("2026-12-27T23:59:00+01:00"));
  gleich(c.zustand, "laeuft"); gleich(c.woche, "2026-W52"); gleich(c.restMs, 60e3);
  gleich(HF.aktuell(PLAN, T("2026-12-28T00:00:00+01:00")).woche, "2026-W53", "Montag danach: nächste Herausforderung");
  gleich(HF.aktuell(PLAN, T("2030-01-01T00:00:00+01:00")).zustand, "keine");
  gleich(HF.aktuell({ wochen: [] }, T("2026-12-22T00:00:00+01:00")).zustand, "keine");
  gleich(HF.restZerlegt(4 * 864e5 + 5.5 * 3600e3), { tage: 4, stunden: 6 }, "aufgerundet auf volle Stunden"); gleich(HF.restZerlegt(-5), { tage: 0, stunden: 0 });
});

// ---------- Wertung ----------
test("Wertung: kleiner ist besser beim schnellsten Sieg, größer beim Ruhm", () => {
  wahr(HF.besser("schnellster_sieg", 100, 200)); wahr(!HF.besser("schnellster_sieg", 200, 100)); wahr(!HF.besser("schnellster_sieg", 100, 100), "Gleichstand ist nicht besser");
  wahr(HF.besser("ruhm_in_zeit", 200, 100)); wahr(!HF.besser("ruhm_in_zeit", 100, 200));
  wahr(HF.besser("ruhm_in_zeit", 0, null), "erstes Ergebnis ist immer besser als nichts"); wahr(!HF.besser("ruhm_in_zeit", NaN, null));
});
test("Wertung: Sortierung mit Gleichstand (früher erreicht zuerst) und Plätze mit Gleichstand", () => {
  const l = [{ wert: 50, zeit: 3 }, { wert: 30, zeit: 9 }, { wert: 30, zeit: 2 }, { wert: 90, zeit: 1 }];
  gleich(HF.sortiere("schnellster_sieg", l).map((x) => x.wert + "@" + x.zeit), ["30@2", "30@9", "50@3", "90@1"]);
  gleich(HF.sortiere("ruhm_in_zeit", l).map((x) => x.wert + "@" + x.zeit), ["90@1", "50@3", "30@2", "30@9"]);
  gleich(HF.rangVon("schnellster_sieg", 30, [30, 50, 90]), 1, "Gleichstand: gleicher Platz"); gleich(HF.rangVon("schnellster_sieg", 50, [30, 30, 90]), 3, "zwei Bessere → Platz 3");
  gleich(HF.rangVon("ruhm_in_zeit", 50, [90, 50, 30]), 2); gleich(HF.rangVon("ruhm_in_zeit", 5, []), 1);
});
test("Wert-Text: Zeiten als m:ss, ab einer Stunde h:mm:ss, Ruhm als ganze Zahl", () => {
  gleich(HF.wertText("schnellster_sieg", 1122.9), "18:42"); gleich(HF.wertText("schnellster_sieg", 59), "0:59"); gleich(HF.wertText("schnellster_sieg", 3725), "1:02:05");
  gleich(HF.wertText("ruhm_in_zeit", 85.4), "85"); gleich(HF.wertText("ruhm_in_zeit", NaN), "–");
});
test("Ergebnis im Spiel: schnellster Sieg zählt nur bei Sieg, Ruhm in Zeit endet mit der Frist (Gegenprobe: vorher nicht)", () => {
  const hS = PLAN.wochen.find((h) => h.wertung.art === "schnellster_sieg"), hR = PLAN.wochen.find((h) => h.wertung.art === "ruhm_in_zeit");
  const z = () => ({ zeit: 700.04, mission: { ruhm: 55.7, ende: null } });
  gleich(HF.ergebnisWert(hS, z()), null, "nicht beendet");
  const s = z(); s.mission.ende = { art: "sieg" }; gleich(HF.ergebnisWert(hS, s), { wert: 700, sieg: true });
  const v = z(); v.mission.ende = { art: "niederlage" }; gleich(HF.ergebnisWert(hS, v), null, "Niederlage: nichts zu werten");
  const r = z(); r.zeit = hR.wertung.limit_s - 1; gleich(HF.fristPruefen(hR, r), false, "Zeit noch nicht um"); gleich(r.mission.ende, null);
  r.zeit = hR.wertung.limit_s; gleich(HF.fristPruefen(hR, r), true); gleich(r.mission.ende.art, "ablauf"); gleich(HF.ergebnisWert(hR, r), { wert: 55, sieg: true });
  gleich(HF.fristPruefen(hR, r), false, "nur einmal"); gleich(HF.fristPruefen(hS, { zeit: 1e6, mission: { ruhm: 1, ende: null } }), false, "schnellster Sieg hat keine Frist");
  const rv = z(); rv.mission.ende = { art: "niederlage" }; gleich(HF.ergebnisWert(hR, rv), { wert: 55, sieg: false }, "Ruhm zählt auch bei Niederlage");
});

// ---------- Plausibilität ----------
const hS = PLAN.wochen.find((h) => h.woche === "2026-W52"), hR = PLAN.wochen.find((h) => h.woche === "2026-W53");
const spurFuer = (dauer, ruhmEnde = 0) => { const v = []; for (let t = 0; t < dauer; t += 30) v.push([t, 4 + Math.floor(t / 120), 1 + Math.floor(t / 300), Math.floor((ruhmEnde * t) / dauer), 1]); v.push([Math.round(dauer * 10) / 10, 10, 4, ruhmEnde, 1]); return v; };
const gut = (h, wert, extra = {}) => ({ wert, dauer_s: h.wertung.art === "ruhm_in_zeit" ? h.wertung.limit_s : wert, wand_s: (h.wertung.art === "ruhm_in_zeit" ? h.wertung.limit_s : wert) * 0.6, verlauf: spurFuer(h.wertung.art === "ruhm_in_zeit" ? h.wertung.limit_s : wert, h.wertung.art === "ruhm_in_zeit" ? wert : 0), ...extra });
test("Plausibilität: stimmiges Ergebnis geht durch", () => {
  gleich(HF.plausibel(hS, gut(hS, 1000)), { ok: true }); gleich(HF.plausibel(hR, gut(hR, 90)), { ok: true });
});
test("Plausibilität: unter der Untergrenze / über der Obergrenze → auffällig (Gegenprobe: knapp innerhalb ist ok)", () => {
  const u = HF.plausibel(hS, gut(hS, hS.grenzen.min - 1)); gleich(u.ok, false); wahr(/Untergrenze/.test(u.grund));
  gleich(HF.plausibel(hS, gut(hS, hS.grenzen.min)).ok, true, "genau min ist erlaubt");
  const o = HF.plausibel(hS, gut(hS, hS.grenzen.max + 1)); gleich(o.ok, false); wahr(/Obergrenze/.test(o.grund));
  gleich(HF.plausibel(hS, gut(hS, hS.grenzen.max)).ok, true, "genau max ist erlaubt");
  gleich(HF.plausibel(hR, gut(hR, hR.grenzen.max + 1)).ok, false, "Ruhm über der Grenze");
});
test("Plausibilität: Spieldauer passt nicht zum Wert → auffällig", () => {
  gleich(HF.plausibel(hS, gut(hS, 1000, { dauer_s: 1400 })).ok, false); gleich(HF.plausibel(hS, gut(hS, 1000, { dauer_s: 1002 })).ok, true, "2 s Abweichung ist ok");
  gleich(HF.plausibel(hR, gut(hR, 90, { dauer_s: hR.wertung.limit_s + 60 })).ok, false, "länger als die feste Zeit");
});
test("Plausibilität: echte Zeit viel kürzer als die Spielzeit (mehr als Tempo 8) → auffällig", () => {
  gleich(HF.plausibel(hS, gut(hS, 1000, { wand_s: 20 })).ok, false); gleich(HF.plausibel(hS, gut(hS, 1000, { wand_s: 1000 / 4 })).ok, true, "Tempo 4× ist ok");
  gleich(HF.plausibel(hS, gut(hS, 1000, { wand_s: 1000 / 8 - 3 })).ok, true, "Tempo 8× ist die Grenze");
});
test("Plausibilität: Ablauf-Spur fehlt / Lücken / Ruhm sinkt / endet zu früh / Ruhm passt nicht → auffällig", () => {
  gleich(HF.plausibel(hS, { ...gut(hS, 1000), verlauf: null }).grund, "Ablauf-Spur fehlt"); gleich(HF.plausibel(hS, { ...gut(hS, 1000), verlauf: [] }).ok, false);
  const luecke = spurFuer(1000).filter((p) => p[0] < 200 || p[0] > 600); gleich(HF.plausibel(hS, { ...gut(hS, 1000), verlauf: luecke }).ok, false, "400 s Lücke");
  const sinkt = spurFuer(1000, 100); sinkt[10][3] = 0; gleich(HF.plausibel(hS, { ...gut(hS, 1000), verlauf: sinkt }).ok, false, "Ruhm sinkt");
  gleich(HF.plausibel(hS, { ...gut(hS, 1000), verlauf: spurFuer(300) }).ok, false, "Spur endet lange vor dem Ende");
  gleich(HF.plausibel(hS, { ...gut(hS, 1000), verlauf: [[0, 1, 1, 0, 1], "x"] }).ok, false, "kaputter Punkt");
  gleich(HF.plausibel(hR, { ...gut(hR, 90), verlauf: spurFuer(hR.wertung.limit_s, 400) }).ok, false, "Ruhm der Spur passt nicht zum Wert");
  gleich(HF.plausibel(hS, { ...gut(hS, 1000), wert: "1000" }).ok, false, "Text statt Zahl"); gleich(HF.plausibel(hS, { ...gut(hS, 1000), wert: NaN }).ok, false);
});

// ---------- Ablage / Server ----------
const ordner = mkdtempSync(join(tmpdir(), "skf-rangliste-"));
const KA = kontoAblage(ordner), AB = ranglisteAblage(ordner);
const NAMEN = ["Eiswolf", "Runa", "BjornAT", "Halvard", "Freya"], COOKIE = {};
for (const n of NAMEN) {
  const r = registrieren(KA, { name: n, passwort: "geheim-" + n + "-1", email: n.toLowerCase() + "@beispiel.test", agb: true, datenschutz: true });
  if (!r.ok) throw new Error("Konto: " + r.grund);
  COOKIE[n] = "skaldenfeld_sitzung=" + sitzungStarten(KA, r.name);
}
const W52 = T("2026-12-22T10:00:00+01:00");   // Dienstag in KW 52
let uhr = W52;
const handler = ranglisteHandler(KA, AB, PLAN, { jetzt: () => uhr, bremse: { erlaubt: () => true } });
const handlerBremse = ranglisteHandler(KA, AB, PLAN, { jetzt: () => uhr });   // mit der echten Burst-Bremse (6 je Minute)
const server = createServer(async (req, res) => { if (req.url.startsWith("/b/")) { req.url = req.url.slice(2); if (await handlerBremse(req, res)) return; } else if (await handler(req, res)) return; res.writeHead(404).end("?"); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
function http(methode, pfad, { kopf = {}, body, roh } = {}) {
  return new Promise((ok, nein) => {
    const daten = roh !== undefined ? roh : body !== undefined ? JSON.stringify(body) : null;
    const k = { ...kopf }; if (daten !== null) { k["Content-Type"] = "application/json"; k["Content-Length"] = Buffer.byteLength(daten); }
    const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: k }, (res) => {
      const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(t).toString("utf8")); } catch (_) { /* kein JSON */ } ok({ status: res.statusCode, json: j }); });
    });
    r.on("error", nein); if (daten !== null) r.write(daten); r.end();
  });
}
const X = { "X-Skaldenfeld": "1" };
const wertBody = (wert, extra = {}) => ({ woche: "2026-W52", ...gut(hS, wert), v: "0.7.145", ...extra });
const senden = (n, body, kopf = {}, pfad = "/api/rangliste/ergebnis") => http("POST", pfad, { kopf: { ...X, Cookie: COOKIE[n], ...kopf }, body });
const lesen = (n, kopf = {}) => http("GET", "/api/rangliste", { kopf: { ...(n ? { Cookie: COOKIE[n] } : {}), ...kopf } });

// 1) ohne Anmeldung / ohne Kopf / falsche Methode
const ohneKonto = await http("POST", "/api/rangliste/ergebnis", { kopf: X, body: wertBody(1000) });
const ohneKontoEn = await http("POST", "/api/rangliste/ergebnis", { kopf: { ...X, "X-Sprache": "en" }, body: wertBody(1000) });
const ohneKopf = await senden("Eiswolf", wertBody(1000), { "X-Skaldenfeld": "0" });
const falscheMethode = await http("PUT", "/api/rangliste/ergebnis", { kopf: { ...X, Cookie: COOKIE.Eiswolf }, body: {} });
const leer0 = await lesen(null);
// 2) Ergebnisse (KW 52, schnellster Sieg: kleiner = besser)
const e1 = await senden("Eiswolf", wertBody(1500));      // erstes Ergebnis
const e2 = await senden("Eiswolf", wertBody(1200));      // neuer Bestwert
const e3 = await senden("Eiswolf", wertBody(1800));      // schlechter → kein neuer Bestwert
const e4 = await senden("Runa", wertBody(1300));
const e5 = await senden("BjornAT", wertBody(1200));      // Gleichstand mit Eiswolf
const e6 = await senden("Halvard", wertBody(2000));
const zuSchnell = await senden("Freya", wertBody(hS.grenzen.min - 100));   // unplausibel
const ohneSpur = await senden("Freya", { ...wertBody(1100), verlauf: undefined });
const falscheWoche = await senden("Halvard", wertBody(1000, { woche: "2026-W51" }));
const unvollstaendig = await senden("Halvard", { woche: "2026-W52", wert: "x" });
const zuGross = await senden("Halvard", { ...wertBody(1000), verlauf: [], v: "x".repeat(20000) });
const sichtGast = await lesen(null), sichtFreya = await lesen("Freya"), sichtEiswolf = await lesen("Eiswolf"), sichtEn = await lesen("Freya", { "X-Sprache": "en" });
const fehlerEn = await senden("Halvard", wertBody(1000, { woche: "2026-W51" }), { "X-Sprache": "en" });
const dateiVorBurst = JSON.parse(readFileSync(join(ordner, "rangliste", "2026-W52.json"), "utf8"));
// 3) Burst-Bremse (echt): 6 in einer Minute, dann 429; nach einer Minute wieder frei
const burst = []; for (let i = 0; i < 8; i++) burst.push((await http("POST", "/b/api/rangliste/ergebnis", { kopf: { ...X, Cookie: COOKIE.Freya }, body: wertBody(1900 + i) })).status);
uhr += 61e3; const nachBurst = await http("POST", "/b/api/rangliste/ergebnis", { kopf: { ...X, Cookie: COOKIE.Freya }, body: wertBody(1950) });
// 4) Tageslimit: 40 je Konto und Tag (Wiener Tag), am nächsten Tag wieder frei
uhr = W52 + 3600e3;
const zuvor = AB.lies("2026-W52").spieler.halvard?.tage?.[HF.wienTag(uhr)] || 0;
for (let i = zuvor; i < MAX_JE_TAG - 1; i++) ergebnisAnnehmen(AB, PLAN, { name: "halvard", anzeige: "Halvard" }, wertBody(2100 + i), uhr);
const limit39 = await senden("Halvard", wertBody(2090));   // der 40. des Tages: noch erlaubt
const limit41 = await senden("Halvard", wertBody(2091));   // der 41.: abgelehnt
const limit41En = await senden("Halvard", wertBody(2091), { "X-Sprache": "en" });
uhr += 24 * 3600e3;
const nachTag = await senden("Halvard", wertBody(2092));
uhr = W52;
const dateiNachher = existsSync(join(ordner, "rangliste", "2026-W52.json")) ? JSON.parse(readFileSync(join(ordner, "rangliste", "2026-W52.json"), "utf8")) : null;
const tmpReste = readdirSync(join(ordner, "rangliste")).filter((n) => n.endsWith(".tmp"));

test("ohne Anmeldung 401 (Deutsch/Englisch), ohne Kopf 403, falsche Methode 405, Lesen geht ohne Konto", () => {
  gleich(ohneKonto.status, 401); gleich(ohneKonto.json.fehler, "Nicht angemeldet"); gleich(ohneKontoEn.status, 401); gleich(ohneKontoEn.json.fehler, "Not logged in");
  gleich(ohneKopf.status, 403); gleich(falscheMethode.status, 405);
  gleich(leer0.status, 200); gleich(leer0.json.zustand, "laeuft"); gleich(leer0.json.teilnehmer, 0); gleich(leer0.json.ich, null);
  wahr("restMs" in leer0.json, "Restzeit ist dabei");
});
test("GET: Herausforderung, Restzeit, Wertung, zweisprachige Texte, Kopfbild", () => {
  const j = leer0.json;
  gleich(j.woche, "2026-W52"); gleich(j.titel, hS.titel); gleich(j.titel_en, hS.titel_en); gleich(j.regel_en, hS.regel_en); gleich(j.wertung.art, "schnellster_sieg"); gleich(j.bild, hS.bild);
  gleich(j.restMs, T("2026-12-28T00:00:00+01:00") - W52, "Restzeit bis Montag 00:00 Wien");
  gleich(j.vorwoche, null, "vor KW 52 gibt es keine Vorwoche im Plan");
});
test("Ergebnis: erstes Ergebnis, neuer Bestwert (Platz vorher → nachher), schlechteres zählt nicht, Versuche werden gezählt", () => {
  gleich(e1.status, 200); gleich(e1.json.neuerBestwert, true); gleich(e1.json.platzVorher, null); gleich(e1.json.platzNachher, 1); gleich(e1.json.vorherWert, null);
  gleich(e2.json.neuerBestwert, true); gleich(e2.json.vorherWert, 1500); gleich(e2.json.bestwert, 1200); gleich(e2.json.versuche, 2);
  gleich(e3.json.neuerBestwert, false, "1800 ist schlechter als 1200"); gleich(e3.json.bestwert, 1200); gleich(e3.json.versuche, 3); gleich(e3.json.platzNachher, 1);
  gleich(e4.json.platzNachher, 2, "Runa 1300 hinter Eiswolf 1200"); gleich(e4.json.teilnehmer, 2);
});
test("Gleichstand: gleicher Platz; wer den Wert zuerst erreicht hat, steht zuerst", () => {
  gleich(e5.json.platzNachher, 1, "BjornAT 1200 = Eiswolf 1200 → beide Platz 1"); gleich(e5.json.neuerBestwert, true);
  const top = sichtEiswolf.json.top; gleich(top[0].name, "Eiswolf"); gleich(top[1].name, "BjornAT"); gleich(top[0].platz, 1); gleich(top[1].platz, 1); gleich(top[2].name, "Runa"); gleich(top[2].platz, 3, "nach zwei Platz-1 kommt Platz 3");
});
test("Tabelle: Top 10 mit Versuchen, Teilnehmer, eigener Stand mit Platz; Gast sieht dieselbe Tabelle ohne „ich“", () => {
  const j = sichtEiswolf.json;
  gleich(j.teilnehmer, 4, "Eiswolf, Runa, BjornAT, Halvard (Freya hat nur Auffälliges)");
  gleich(j.top.map((z) => z.name), ["Eiswolf", "BjornAT", "Runa", "Halvard"]); gleich(j.top[0].versuche, 3);
  gleich(j.ich, { name: "Eiswolf", bestwert: 1200, platz: 1, versuche: 3, wirdGeprueft: false, abzeichen: null, land: null });
  gleich(sichtGast.json.ich, null); gleich(sichtGast.json.top.length, 4);
});
test("Unplausibel (zu schnell / ohne Spur): gespeichert, aber nicht in der Tabelle; der Spieler sieht „wird geprüft“", () => {
  gleich(zuSchnell.status, 200); gleich(zuSchnell.json.neuerBestwert, false); gleich(zuSchnell.json.wirdGeprueft, true); gleich(zuSchnell.json.platzNachher, null); gleich("auffaellig" in zuSchnell.json, false, "Antwort verrät nicht, warum");
  gleich(ohneSpur.status, 200); gleich(ohneSpur.json.wirdGeprueft, true);
  wahr(!sichtGast.json.top.some((z) => z.name === "Freya"), "Freya nicht öffentlich"); gleich(sichtGast.json.teilnehmer, 4);
  gleich(sichtFreya.json.ich, { name: "Freya", bestwert: null, platz: null, versuche: 2, wirdGeprueft: true, abzeichen: null, land: null });
  const f = dateiVorBurst.spieler.freya;
  gleich(f.auffaellig.length, 2); wahr(/Untergrenze/.test(f.auffaellig[0].grund) && /Spur fehlt/.test(f.auffaellig[1].grund)); gleich(f.bester, null, "kein gültiger Bestwert");
  wahr(f.auffaellig[0].spur && f.auffaellig[0].spur.n > 0, "Spur-Kurzform gespeichert");
});
test("Falsche Woche 409, unvollständig 400, zu große Anfrage 413; Fehlertexte Deutsch/Englisch", () => {
  gleich(falscheWoche.status, 409); wahr(/schon vorbei/.test(falscheWoche.json.fehler)); gleich(fehlerEn.status, 409); wahr(/already over/.test(fehlerEn.json.fehler));
  gleich(unvollstaendig.status, 400); gleich(zuGross.status, 413);
  wahr(sichtEn.json.ich.wirdGeprueft === true && typeof sichtEn.json.titel_en === "string", "GET liefert beide Sprachen");
});
test("Burst-Bremse: 6 je Minute, danach 429, nach einer Minute wieder frei (Gegenprobe)", () => {
  gleich(burst.slice(0, 6).every((s) => s === 200), true, "die ersten 6 gehen durch: " + burst.join(",")); gleich(burst.slice(6), [429, 429]); gleich(nachBurst.status, 200);
  const b = einreichBremse(() => 0, { max: 2 }); wahr(b.erlaubt("a") && b.erlaubt("a") && !b.erlaubt("a") && b.erlaubt("b"), "je Konto getrennt");
});
test("Tageslimit: 40 je Konto und Tag – der 40. geht, der 41. nicht (Deutsch/Englisch); am nächsten Tag wieder frei", () => {
  gleich(limit39.status, 200); gleich(limit41.status, 429); wahr(/höchstens 40 am Tag/.test(limit41.json.fehler)); gleich(limit41En.status, 429); wahr(/at most 40 per day/.test(limit41En.json.fehler));
  gleich(nachTag.status, 200); gleich(MAX_JE_TAG, 40);
});
test("Ablage: Datei je Woche im Datenordner, atomar (keine .tmp-Reste), keine IP und kein Gerät gespeichert", () => {
  wahr(dateiNachher && dateiNachher.spieler.eiswolf, "Datei rangliste/2026-W52.json"); gleich(tmpReste, []);
  const text = JSON.stringify(dateiNachher); wahr(!/127\.0\.0\.1|::1|x-forwarded|user-?agent/i.test(text), "keine Adresse/Browser-Kennung");
  gleich(Object.keys(dateiNachher.spieler.eiswolf).sort(), ["auffaellig", "bester", "name", "tage", "versuche"]);
  gleich(Object.keys(dateiNachher.spieler.eiswolf.bester).sort(), ["dauer_s", "spur", "wand_s", "wert", "zeit"]);
});

// ---------- Vorwoche: Top 3 mit Medaillen ----------
const W53 = T("2026-12-29T12:00:00+01:00");
const planZwei = { wochen: PLAN.wochen.slice(0, 2) };
const rlW53 = ranglisteLesen(AB, planZwei, "eiswolf", W53);
test("Vorwoche: Top 3 der alten Woche (Gleichstand = gleicher Platz), 🥇🥈🥉 am Namen in der neuen Tabelle", () => {
  gleich(rlW53.woche, "2026-W53"); gleich(rlW53.wertung.art, "ruhm_in_zeit");
  gleich(rlW53.vorwoche.woche, "2026-W52"); gleich(rlW53.vorwoche.titel_en, hS.titel_en);
  gleich(rlW53.vorwoche.top.map((x) => x.platz + ":" + x.name), ["1:Eiswolf", "1:BjornAT", "3:Runa"]);
  gleich(rlW53.ich.abzeichen, "🥇", "Eiswolf trägt das Abzeichen"); gleich(rlW53.top.length, 0, "neue Woche beginnt leer");
  gleich(topDrei("schnellster_sieg", AB.lies("2026-W52")).map((x) => x.name), ["Eiswolf", "BjornAT", "Runa"]);
});
// KW 53: Ruhm in Zeit (größer = besser); Spieler mit Abzeichen erscheinen mit Medaille in der Tabelle
const rEis = ergebnisAnnehmen(AB, planZwei, { name: "eiswolf", anzeige: "Eiswolf" }, { woche: "2026-W53", ...gut(hR, 80), v: "t" }, W53);
const rRuna = ergebnisAnnehmen(AB, planZwei, { name: "runa", anzeige: "Runa" }, { woche: "2026-W53", ...gut(hR, 120), v: "t" }, W53);
const rHal = ergebnisAnnehmen(AB, planZwei, { name: "halvard", anzeige: "Halvard" }, { woche: "2026-W53", ...gut(hR, 40), v: "t" }, W53);
const rHalBesser = ergebnisAnnehmen(AB, planZwei, { name: "halvard", anzeige: "Halvard" }, { woche: "2026-W53", ...gut(hR, 100), v: "t" }, W53);
const rHalSchlechter = ergebnisAnnehmen(AB, planZwei, { name: "halvard", anzeige: "Halvard" }, { woche: "2026-W53", ...gut(hR, 60), v: "t" }, W53);
const rlW53b = ranglisteLesen(AB, planZwei, "halvard", W53);
test("Ruhm in Zeit: größer ist besser, bester Versuch zählt, Medaillen aus der Vorwoche stehen an den Namen", () => {
  gleich(rEis.platzNachher, 1); gleich(rRuna.platzNachher, 1); gleich(rEis.teilnehmer, 1); gleich(rRuna.teilnehmer, 2);
  gleich(rHal.platzNachher, 3); gleich(rHalBesser.neuerBestwert, true); gleich(rHalBesser.platzVorher, 3); gleich(rHalBesser.platzNachher, 2); gleich(rHalSchlechter.neuerBestwert, false); gleich(rHalSchlechter.bestwert, 100);
  gleich(rlW53b.top.map((z) => z.name + ":" + z.wert + ":" + z.platz + ":" + (z.abzeichen || "-")), ["Runa:120:1:🥉", "Halvard:100:2:-", "Eiswolf:80:3:🥇"]);
  gleich(rlW53b.ich.platz, 2); gleich(rlW53b.ich.versuche, 3);
});
test("Eigener Platz außerhalb der Top 10: erscheint trotzdem mit Platz (Lücke wird vom Fenster gezeichnet)", () => {
  const abl = ranglisteAblage(mkdtempSync(join(tmpdir(), "skf-rl-viele-")));
  for (let i = 0; i < 15; i++) ergebnisAnnehmen(abl, PLAN, { name: "s" + i, anzeige: "S" + i }, wertBody(1000 + i * 10), W52);
  const r = ranglisteLesen(abl, PLAN, "s13", W52);
  gleich(r.top.length, 10); gleich(r.teilnehmer, 15); gleich(r.ich.platz, 14); gleich(r.ich.bestwert, 1130); wahr(!r.top.some((z) => z.name === "S13"));
  gleich(ranglisteLesen(abl, PLAN, "s2", W52).ich.platz, 3);
});

// ---------- Aufräumen ----------
test("Aufräumen: Wochen, die länger als 12 Monate vorbei sind, werden gelöscht – jüngere bleiben (Gegenprobe)", () => {
  const abl = ranglisteAblage(mkdtempSync(join(tmpdir(), "skf-rl-alt-")));
  for (const w of ["2024-W10", "2025-W40", "2025-W52", "2026-W52"]) abl.schreibe(w, { woche: w, spieler: { x: { name: "X", bester: { wert: 1 }, versuche: 1 } } });
  writeFileSync(join(abl.ordner, "kaputt.json"), "{}");   // fremde Dateien bleiben unberührt
  const weg = ranglisteAufraeumen(abl, T("2026-12-21T03:00:00+01:00"));
  gleich(weg, ["2024-W10", "2025-W40"]); gleich(abl.wochen(), ["2025-W52", "2026-W52"]); wahr(existsSync(join(abl.ordner, "kaputt.json")));
  gleich(ranglisteAufraeumen(abl, T("2027-01-05T00:00:00+01:00")), ["2025-W52"], "ein Jahr später ist auch KW 52/2025 weg");
  gleich(ranglisteAufraeumen(abl, T("2027-12-30T00:00:00+01:00")), ["2026-W52"]);
});
test("Ablage: kaputte oder fehlende Wochen-Datei gibt eine leere Woche (kein Absturz); ungültige Wochennamen schreiben nichts", () => {
  const abl = ranglisteAblage(mkdtempSync(join(tmpdir(), "skf-rl-leer-")));
  gleich(abl.lies("2026-W52").spieler, {}); writeFileSync(join(abl.ordner, "2026-W53.json"), "kein json"); gleich(abl.lies("2026-W53").spieler, {});
  let fehler = null; try { abl.schreibe("../boese", {}); } catch (e) { fehler = e; } wahr(fehler, "ungültiger Name wird abgelehnt");
  gleich(abl.lies("../x").spieler, {});
});

// ---------- Land: beim Öffnen merken, wählen, „Kein Land zeigen“ ----------
for (const n of ["Landa", "Landb", "Landc"]) {
  const r = registrieren(KA, { name: n, passwort: "geheim-" + n + "-1", email: n.toLowerCase() + "@beispiel.test", agb: true, datenschutz: true });
  if (!r.ok) throw new Error("Konto: " + r.grund);
  COOKIE[n] = "skaldenfeld_sitzung=" + sitzungStarten(KA, r.name);
}
const landPost = (n, body, kopf = {}) => http("POST", "/api/rangliste/land", { kopf: { ...X, ...(n ? { Cookie: COOKIE[n] } : {}), ...kopf }, body });
const landKonto = (n) => KA.konten()[n.toLowerCase()];
const ichLand = async (n) => (await lesen(n)).json.ich;
// Landa: Öffnen → geraten; der erste Wert bleibt; Wahl überschreibt; geratener Wert überschreibt die Wahl nicht
const l1 = await landPost("Landa", { art: "raten", land: "AT" });
const l1ich = await ichLand("Landa");
const l2 = await landPost("Landa", { art: "raten", land: "DE" });
const l2k = landKonto("Landa").land;
const l3 = await landPost("Landa", { art: "wahl", land: "NO" });
const l4 = await landPost("Landa", { art: "raten", land: "AT" });
const l4ich = await ichLand("Landa");
// Landa sendet danach ein Ergebnis mit anderem Land: die Wahl bleibt
await senden("Landa", wertBody(1000, { land: "FR" }));
const l5ich = await ichLand("Landa");
// Landb: „Kein Land zeigen“ hält, auch gegen Raten und gegen ein Ergebnis mit Land
const k0 = await landPost("Landb", { art: "wahl", land: null });
const k1 = await landPost("Landb", { art: "raten", land: "AT" });
await senden("Landb", wertBody(1100, { land: "AT" }));
const k2 = await lesen("Landb"), kT = (await lesen(null)).json.top.find((z) => z.name === "Landb");
// danach wieder ein Land wählen: wirkt
const k3 = await landPost("Landb", { art: "wahl", land: "se" });
// Fehlerfälle
const f1 = await landPost("Landc", { art: "raten", land: "ZZ" }), f2 = await landPost("Landc", { art: "wahl", land: "Deutschland" }), f3 = await landPost("Landc", { art: "wahl", land: 12 });
const f4 = await landPost("Landc", { art: "x", land: "AT" }), f5 = await landPost("Landc", [1, 2]);
const fOhneSitzung = await landPost(null, { art: "raten", land: "AT" });
const fOhneKopf = await landPost("Landc", { art: "raten", land: "AT" }, { "X-Skaldenfeld": "0" });
const fFremd = await landPost("Landc", { art: "raten", land: "AT" }, { Origin: "https://boese.example", "X-Skaldenfeld": "" });
const fGross = await http("POST", "/api/rangliste/land", { kopf: { ...X, Cookie: COOKIE.Landc }, roh: JSON.stringify({ art: "raten", land: "AT", x: "a".repeat(2000) }) });
const fGet = await http("GET", "/api/rangliste/land", { kopf: { Cookie: COOKIE.Landc } });
const fEn = await landPost("Landc", { art: "raten", land: "ZZ" }, { "X-Sprache": "en" });
const landcOhne = landKonto("Landc");
test("Land: beim Öffnen gemerkt, der erste bleibt, Wahl überschreibt, Raten überschreibt Wahl nie", () => {
  gleich(l1.status, 200); gleich(l1.json.gespeichert, true); gleich(l1.json.land, "AT");
  gleich(l1ich.land, "AT", "die Zeile zeigt sofort das Land");
  gleich(l2.json.gespeichert, false); gleich(l2k, "AT", "der erste erratene Wert bleibt");
  gleich(l3.json, { ok: true, land: "NO", kein: false }); gleich(landKonto("Landa").land, "NO"); gleich(landKonto("Landa").landWahl, "NO");
  gleich(l4.json.gespeichert, false); gleich(l4ich.land, "NO", "Raten überschreibt die Wahl nicht");
  gleich(l5ich.land, "NO", "ein Ergebnis mit anderem Land überschreibt die Wahl nicht");
});
test("Land: „Kein Land zeigen“ hält (auch gegen Raten, Ergebnis und Ersatz aus dem Wocheneintrag)", () => {
  gleich(k0.json, { ok: true, land: null, kein: true }); gleich(k1.json.gespeichert, false); gleich(k1.json.kein, true);
  gleich(k2.json.ich.land, null); gleich(k2.json.ich.landKein, true); gleich(kT?.land, null, "auch in der Tabelle keine Flagge");
  // Ersatz aus dem Wocheneintrag darf bei „kein Land“ nicht einspringen; ohne Wahl springt er ein (Gegenprobe)
  const abl = ranglisteAblage(mkdtempSync(join(tmpdir(), "skf-rl-landkein-")));
  abl.schreibe("2026-W52", { woche: "2026-W52", spieler: { a: { name: "A", versuche: 1, bester: { wert: 100, zeit: 1 }, land: "DE" }, b: { name: "B", versuche: 1, bester: { wert: 200, zeit: 1 }, land: "DE" } } });
  const kl = (id) => (id === "a" ? "-" : null);
  const r = ranglisteLesen(abl, PLAN, "a", W52, kl);
  gleich(r.top.find((z) => z.name === "A").land, null, "kein Land: kein Ersatz"); gleich(r.top.find((z) => z.name === "B").land, "DE", "ohne Wahl springt der Eintrag ein");
  gleich(r.ich.land, null); gleich(r.ich.landKein, true);
  gleich(k3.json, { ok: true, land: "SE", kein: false }); gleich(landKonto("Landb").land, "SE");
});
test("Land: ungültiger Code, fehlende Sitzung, fehlender Kopf (fremde Herkunft), zu groß, falsche Methode werden abgelehnt", () => {
  gleich([f1.status, f2.status, f3.status, f4.status, f5.status], [400, 400, 400, 400, 400]);
  gleich(fOhneSitzung.status, 401); gleich(fOhneKopf.status, 403); gleich(fFremd.status, 403); gleich(fGross.status, 413); gleich(fGet.status, 405);
  gleich(fEn.json.fehler, "Invalid country"); gleich(f1.json.fehler, "Ungültiges Land");
  wahr(landcOhne.land === undefined && landcOhne.landWahl === undefined, "nichts gespeichert");
});
test("Land: altes Konto nur mit `land` bleibt gültig; Wahl und Raten am Konto (Logik, Gegenprobe)", () => {
  const ord = mkdtempSync(join(tmpdir(), "skf-rl-landkonto-")), ka = kontoAblage(ord);
  const r = registrieren(ka, { name: "Altkonto", passwort: "geheim-alt-1", email: "alt@beispiel.test", agb: true, datenschutz: true });
  const k = ka.konten(); k[r.name].land = "IT"; ka.kontenSchreiben(k);   // altes Format: nur `land`
  gleich(kontoLandWert(ka.konten()[r.name]), "IT"); gleich(kontoLandSetzen(ka, r.name, "FR"), false); gleich(ka.konten()[r.name].land, "IT");
  gleich(kontoLandWaehlen(ka, r.name, "FR"), true); gleich(kontoLandWert(ka.konten()[r.name]), "FR");
  gleich(kontoLandWaehlen(ka, r.name, null), true); gleich(kontoLandWert(ka.konten()[r.name]), "-"); gleich(kontoLandSetzen(ka, r.name, "DE"), false);
  gleich(kontoLandWaehlen(ka, r.name, "x1"), false); gleich(kontoLandWaehlen(ka, "gibtesnicht", "DE"), false);
  gleich(kontoLandWert(null), null); gleich(kontoLandWert({}), null); gleich(kontoLandWert({ land: "xx" }), null);
});

server.close();
rmSync(ordner, { recursive: true, force: true });
