// „Echte Besucher“ in der Besucher-Statistik (server/statistik.js + web/zaehler.js): aktiv, Scrolltiefe, Verweildauer.
// Server: direkt über statistikAblage mit einspeisbarer Uhr (Wegwerf-Ordner). Zähl-Skript: Nachbau des Browsers mit steuerbarer Zeit.
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, request } from "node:http";
import vm from "node:vm";
import { test, gleich, wahr } from "./pruef.js";
import { statistikAblage, zaehlerHandler, dauerEimer } from "../server/statistik.js";

console.log("Echte Besucher (Statistik): aktiv, Scrolltiefe, Verweildauer:");

const UA_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const UA_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const UA_BOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const ordner = mkdtempSync(join(tmpdir(), "skf-echt-"));
let zeit = Date.parse("2026-12-10T12:00:00+01:00");
const stat = statistikAblage(ordner, { jetzt: () => zeit, autoSpeichern: false });
const ev = (ip, e, ua = UA_WIN) => stat.zaehlen({ ip, ua, e });
const web = (extra) => ({ o: "web", s: "/", l: "de-AT", b: "gross", tp: 0, ...extra });
const seite = (ip, extra = {}, ua) => ev(ip, web({ e: "seite", ...extra }), ua);
const aktiv = (ip, extra = {}, ua) => ev(ip, web({ e: "aktiv", ...extra }), ua);
const tiefe = (ip, t, extra = {}, ua) => ev(ip, web({ e: "tiefe", t, ...extra }), ua);
const dauer = (ip, d, extra = {}, ua) => ev(ip, web({ e: "dauer", d, ...extra }), ua);
const klick = (ip, extra = {}, ua) => ev(ip, web({ e: "jetzt_spielen", ...extra }), ua);
const heute = () => stat.tagDaten("2026-12-10").web;

// ---------- Annahme und Ablehnung ----------
test("Neue Ereignisse: gültige Werte werden angenommen", () => {
  seite("1.0.0.1");
  gleich(aktiv("1.0.0.1").ok, true);
  for (const t of [25, 50, 75, 100]) gleich(tiefe("1.0.0.1", t).ok, true, "t=" + t);
  for (const d of [0, 7, 3600]) gleich(dauer("1.0.0.1", d).ok, true, "d=" + d);
});
test("Neue Ereignisse: ungültige Werte → 400 (Gegenprobe)", () => {
  for (const t of [0, 10, 26, 101, -25, "25", null, undefined, 25.5, NaN]) { const r = tiefe("1.0.0.2", t); gleich([r.ok, r.code], [false, 400], "t=" + String(t)); }
  for (const d of [-1, 3601, 99999, "5", null, undefined, NaN, Infinity]) { const r = dauer("1.0.0.2", d); gleich([r.ok, r.code], [false, 400], "d=" + String(d)); }
  gleich(ev("1.0.0.2", { e: "aktiv", o: "spiel" }).code, 400, "nur Website");
  gleich(ev("1.0.0.2", { e: "tiefe", o: "spiel", t: 25 }).code, 400, "nur Website");
  gleich(ev("1.0.0.2", { e: "dauer", o: "spiel", d: 5 }).code, 400, "nur Website");
  gleich(ev("1.0.0.2", { e: "aktiv" }).code, 400, "Bereich fehlt");
  gleich(ev("1.0.0.2", web({ e: "bewegung" })).code, 400, "unbekannte Art");
});
test("Neue Ereignisse: Bots werden still nicht gezählt", () => {
  const vor = JSON.stringify(heute());
  const r = aktiv("1.0.0.3", {}, UA_BOT); gleich([r.ok, r.gezaehlt], [true, false]);
  gleich(JSON.stringify(heute()), vor);
});

// ---------- echt = nur Kennungen mit aktiv ----------
const A = "2.0.0.1", B = "2.0.0.2", C = "2.0.0.3", D = "2.0.0.4";
const vorher = { ...heute(), tiefe: { ...heute().tiefe }, dauer: { ...heute().dauer } };
seite(A, { q: "tiktok" }); seite(B); seite(C); seite(D, {}, UA_IPHONE);
aktiv(A, { q: "tiktok" }); aktiv(D, { l: "en-US" }, UA_IPHONE); aktiv(D, { l: "en-US" }, UA_IPHONE);   // D zweimal
test("echt zählt nur Kennungen mit „aktiv“ – und jede nur einmal je Tag", () => {
  gleich(heute().echt - vorher.echt, 2, "A und D, nicht B/C; D doppelt nur einmal");
  gleich(heute().besucher - vorher.besucher, 4);
});
test("echt: Geräte, Länder, Quellen und Seiten der echten Besucher", () => {
  const w = heute();
  gleich(w.echtGeraete.iPhone, 1); wahr(w.echtGeraete.Windows >= 2, "A und 1.0.0.1");
  gleich(w.echtLaender.USA, 1); wahr(w.echtLaender["Österreich"] >= 2);
  wahr(w.echtQuellen.tiktok >= 1);
  wahr(w.echtSeiten["/"] >= 3);
});

// ---------- Klicks ----------
test("Klick ohne „aktiv“ zählt nicht als klicksEcht, nach „aktiv“ schon – und je Kennung einmal", () => {
  const v = heute().klicksEcht, k0 = stat.tagDaten("2026-12-10").klicks;
  klick(B); gleich(heute().klicksEcht, v, "B war nie aktiv");
  klick(A); klick(A);
  gleich(heute().klicksEcht, v + 1, "A aktiv, zweimal geklickt → einmal");
  gleich(stat.tagDaten("2026-12-10").klicks - k0, 3, "alle Klicks zählen weiter im Gesamtwert");
});
test("Klick VOR „aktiv“ derselben Kennung zählt nicht (Reihenfolge)", () => {
  const E = "2.0.0.5"; seite(E); const v = heute().klicksEcht;
  klick(E); aktiv(E);
  gleich(heute().klicksEcht, v);
});
test("klicksLaender zählt nur Klicks echter Besucher, mit dem Land des Klicks", () => {
  const w = heute(); gleich(w.klicksLaender["Österreich"], 1, "nur A (B ohne aktiv)");
  const F = "2.0.0.6"; seite(F, { l: "en-US" }); aktiv(F, { l: "en-US" }); klick(F, { l: "en-US" });
  gleich(heute().klicksLaender.USA, 1);
});

// ---------- Tiefe ----------
test("Tiefe: je Schwelle nur einmal je Kennung und Seite", () => {
  const G = "2.0.0.7"; const v = { ...heute().tiefe };
  seite(G); aktiv(G);
  tiefe(G, 25); tiefe(G, 25); tiefe(G, 50); tiefe(G, 50); tiefe(G, 50);
  gleich([heute().tiefe[25] - v[25], heute().tiefe[50] - v[50], heute().tiefe[75] - v[75], heute().tiefe[100] - v[100]], [1, 1, 0, 0]);
  // andere Seite, ebenfalls aktiv → zählt dort neu
  seite(G, { s: "/agb.html" }); aktiv(G, { s: "/agb.html" }); tiefe(G, 25, { s: "/agb.html" });
  gleich(heute().tiefe[25] - v[25], 2, "zweite Seite zählt extra");
  // zweiter Besucher
  const H = "2.0.0.8"; seite(H); aktiv(H); tiefe(H, 25);
  gleich(heute().tiefe[25] - v[25], 3);
});
test("Tiefe/Dauer ohne „aktiv“ (auf dieser Seite) werden ignoriert (Gegenprobe)", () => {
  const I = "2.0.0.9"; seite(I); const v = JSON.stringify([heute().tiefe, heute().dauer]);
  const r = tiefe(I, 100); gleich([r.ok, r.gezaehlt], [true, true]);
  dauer(I, 50);
  gleich(JSON.stringify([heute().tiefe, heute().dauer]), v, "I war nie aktiv");
  aktiv(I, { s: "/agb.html" }); tiefe(I, 100); dauer(I, 50);   // aktiv nur auf /agb.html, Tiefe/Dauer für „/“
  gleich(JSON.stringify([heute().tiefe, heute().dauer]), v, "aktiv auf anderer Seite genügt nicht");
});

// ---------- Dauer ----------
test("Dauer-Eimer: Grenzen 9/10/29/30/119/120 s", () => {
  gleich([9, 10, 29, 30, 119, 120, 0, 3600, 9.9].map(dauerEimer), ["u10", "u30", "u30", "u120", "u120", "ue120", "u10", "ue120", "u10"]);
  const v = { ...heute().dauer };
  [9, 10, 29, 30, 119, 120].forEach((d, i) => { const ip = "3.0.0." + i; seite(ip); aktiv(ip); dauer(ip, d); });
  gleich({ u10: heute().dauer.u10 - v.u10, u30: heute().dauer.u30 - v.u30, u120: heute().dauer.u120 - v.u120, ue120: heute().dauer.ue120 - v.ue120 }, { u10: 1, u30: 2, u120: 2, ue120: 1 });
});
test("Dauer: je Kennung und Seite nur einmal", () => {
  const J = "3.0.1.1"; seite(J); aktiv(J); const v = heute().dauer.u10;
  dauer(J, 3); dauer(J, 4); dauer(J, 5);
  gleich(heute().dauer.u10 - v, 1);
});

// ---------- Auswertung, alte Dateien, Datenschutz ----------
// zwei frühere Tage anlegen: einer im alten Format (ohne neue Felder), einer mit neuen Feldern
mkdirSync(join(ordner, "statistik"), { recursive: true });
writeFileSync(join(ordner, "statistik", "2026-12-08.json"), JSON.stringify({ v: 1, tag: "2026-12-08", reg: 1, klicks: 2,
  web: { besucher: 5, aufrufe: 6, seiten: { "/": 6 }, geraete: { Windows: 5 }, laender: { USA: 5 }, bildschirme: {}, quellen: { direkt: 5 }, kampagnen: {}, stdB: new Array(24).fill(0), stdA: new Array(24).fill(0) } }));
writeFileSync(join(ordner, "statistik", "2026-12-09.json"), JSON.stringify({ v: 1, tag: "2026-12-09", web: { besucher: 3, aufrufe: 3, echt: 2, echtSeiten: { "/": 2, "/en.html": 1 }, echtGeraete: { iPhone: 2 }, echtLaender: { USA: 2 }, echtQuellen: { google: 2 },
  tiefe: { 25: 2, 50: 1, 75: 1, 100: 0 }, dauer: { u10: 1, u30: 0, u120: 1, ue120: 0 }, klicksEcht: 1, klicksLaender: { USA: 1 } } }));
const aus = stat.auswertung({ tage: 7, bereich: "web" });
const alt = stat.auswertung({ tage: 1, bereich: "web" });
test("Alte Tagesdatei ohne die neuen Felder: alles 0, kein Absturz", () => {
  const d = stat.tagDaten("2026-12-08").web;
  gleich([d.echt, d.klicksEcht, d.echtSeiten, d.echtGeraete, d.echtLaender, d.echtQuellen, d.klicksLaender], [0, 0, {}, {}, {}, {}, {}]);
  gleich(d.tiefe, { 25: 0, 50: 0, 75: 0, 100: 0 }); gleich(d.dauer, { u10: 0, u30: 0, u120: 0, ue120: 0 });
  gleich(d.besucher, 5, "alte Zahlen bleiben");
});
test("auswertung(): neue Felder werden über den Zeitraum summiert", () => {
  const w = heute(), e = aus.echt;
  gleich(e.besucher, w.echt + 2, "heute + 9.12.");
  gleich(e.klicks, w.klicksEcht + 1);
  gleich(e.tiefe[25], w.tiefe[25] + 2); gleich(e.tiefe[50], w.tiefe[50] + 1); gleich(e.tiefe[75], w.tiefe[75] + 1); gleich(e.tiefe[100], w.tiefe[100]);
  gleich(e.dauer.u10, w.dauer.u10 + 1); gleich(e.dauer.u120, w.dauer.u120 + 1);
  gleich(e.seiten.find((x) => x.name === "/en.html").n, 1);
  gleich(e.laender.find((x) => x.name === "USA").n, (w.echtLaender.USA || 0) + 2);
  gleich(e.klicksLaender.find((x) => x.name === "USA").n, (w.klicksLaender.USA || 0) + 1);
  gleich(e.quellen.find((x) => x.name === "google").n, 2);
  gleich(e.basisSeiten, Object.values(w.echtSeiten).reduce((s, x) => s + x, 0) + 3);
  gleich(aus.aktuell.echt, e.besucher); gleich(aus.aktuell.klicksEcht, e.klicks);
  gleich(aus.aktuell.webBesucher, w.besucher + 8, "heute + 5 + 3");
});
test("auswertung(): Heute-Ansicht und Spiel-Bereich", () => {
  gleich(alt.echt.besucher, heute().echt);
  const sp = stat.auswertung({ tage: 7, bereich: "spiel" });
  gleich(sp.aktuell.webBesucher >= 0, true);   // Felder sind vorhanden; Oberfläche blendet die Kästen im Spiel aus
});
test("Datei auf der Platte: neue Felder da, aber keine Kennung, IP oder User-Agent", () => {
  stat.flush();
  const inhalt = readFileSync(join(ordner, "statistik", "2026-12-10.json"), "utf8");
  const j = JSON.parse(inhalt);
  gleich(j.web.echt, heute().echt); wahr(j.web.tiefe && j.web.dauer && "klicksEcht" in j.web && j.web.klicksLaender);
  wahr(!/[0-9a-f]{16}/.test(inhalt), "keine Kennung (16 Hex-Zeichen)");
  wahr(!/\d+\.\d+\.\d+\.\d+/.test(inhalt), "keine IP"); wahr(!/Mozilla|Chrome|Safari/.test(inhalt), "kein User-Agent");
  wahr(!inhalt.includes("|"), "keine Schlüssel mit Kennung (id|seite)");
  gleich(readdirSync(join(ordner, "statistik")).filter((n) => n.endsWith(".tmp")), []);
});
test("Tageswechsel: Kennungen sind weg – dieselbe Person zählt am Folgetag neu, Klick ohne neues „aktiv“ nicht echt", () => {
  zeit = Date.parse("2026-12-11T10:00:00+01:00");
  seite(A); klick(A);
  gleich(stat.tagDaten("2026-12-11").web.klicksEcht, 0);
  aktiv(A); gleich(stat.tagDaten("2026-12-11").web.echt, 1);
});

// ---------- HTTP-Weg (vorab geladen, weil der Runner nur synchron prüft) ----------
const api = zaehlerHandler(stat);
const srv = createServer(async (req, res) => { if (!(await api(req, res))) res.writeHead(404).end(); });
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
const post = (body) => new Promise((ok, nein) => {
  const d = JSON.stringify(body), r = request({ host: "127.0.0.1", port: srv.address().port, method: "POST", path: "/api/zaehler", headers: { "Content-Type": "text/plain", "Content-Length": Buffer.byteLength(d), "User-Agent": UA_WIN, "X-Forwarded-For": "9.9.9.9" } }, (res) => { res.resume(); res.on("end", () => ok(res.statusCode)); });
  r.on("error", nein); r.end(d);
});
const httpAntworten = [await post(web({ e: "tiefe", t: 30 })), await post(web({ e: "tiefe", t: 50 })), await post(web({ e: "dauer", d: 4000 })), await post(web({ e: "dauer", d: 12 })), await post(web({ e: "aktiv" }))];
srv.close();
test("HTTP: ungültige Werte 400, gültige 204", () => { gleich(httpAntworten, [400, 204, 400, 204, 204]); });

// ---------- Zähl-Skript: reine Logik ----------
const quelle = readFileSync(new URL("../web/zaehler.js", import.meta.url), "utf8");
function browser({ host = "skaldenfeld.com", pfad = "/", docH = 4000, ansichtH = 800, ua = UA_WIN, links = [] } = {}) {
  const gesendet = [], fenster = {}, dok = {}, timer = [];
  let t = 1e6;
  const sb = {
    navigator: { userAgent: ua, webdriver: false, language: "de-AT", maxTouchPoints: 0, sendBeacon: (u, x) => { gesendet.push(JSON.parse(x)); return true; } },
    location: { hostname: host, pathname: pfad, search: "", hash: "" },
    document: { referrer: "", hidden: false, readyState: "complete", querySelectorAll: () => links, documentElement: { scrollHeight: docH, scrollTop: 0 }, body: { scrollHeight: docH },
      addEventListener: (n, f) => { (dok[n] = dok[n] || []).push(f); } },
    sessionStorage: { getItem: () => null, setItem: () => {} }, history: { state: null, replaceState: () => {} },
    fetch: (u, o) => { gesendet.push(JSON.parse(o.body)); return Promise.resolve(); },
    setInterval: (f, ms) => { timer.push({ f, ms, letzte: 1e6 }); return timer.length; },
    addEventListener: (n, f) => { (fenster[n] = fenster[n] || []).push(f); },
    Date: { now: () => t }, URL, URLSearchParams, JSON, Promise, Math, pageYOffset: 0, innerHeight: ansichtH, innerWidth: 1280, window: null,
  };
  sb.window = sb; vm.createContext(sb); vm.runInContext(quelle, sb);
  const alle = (n) => [...(fenster[n] || []), ...(dok[n] || [])];
  return {
    sb, gesendet,
    arten: () => gesendet.map((x) => x.e + (x.e === "tiefe" ? ":" + x.t : "")),
    warte(ms) { for (let i = 0; i < ms / 1000; i++) { t += 1000; timer.forEach((x) => { if (t - x.letzte >= x.ms) { x.letzte = t; x.f(); } }); } },   // Sekundentakt wie setInterval(…, 1000)
    scroll(y) { sb.pageYOffset = y; alle("scroll").forEach((f) => f({})); },
    ereignis(n, e = {}) { alle(n).forEach((f) => f(e)); },
    sichtbar(an) { sb.document.hidden = !an; if (!an) t += 0; alle("visibilitychange").forEach((f) => f({})); },
    klick(href) { const a = { href }; (dok.click || []).forEach((f) => f({ target: { closest: () => a } })); },
  };
}
const L = browser().sb.window.skaldenZaehlerLogik;

test("Logik: Scroll-Anteil und Schwellen", () => {
  gleich(L.anteil(0, 800, 4000), 20); gleich(L.anteil(1200, 800, 4000), 50); gleich(L.anteil(3200, 800, 4000), 100);
  gleich(L.anteil(0, 800, 800), 100, "Seite passt auf den Bildschirm"); gleich(L.anteil(0, 800, 810), 100, "~2 % Toleranz"); gleich(L.anteil(0, 800, 0), 100);
  gleich(L.schwellen(20), []); gleich(L.schwellen(25), [25]); gleich(L.schwellen(74.9), [25, 50]); gleich(L.schwellen(75), [25, 50, 75]);
  gleich(L.schwellen(97.9), [25, 50, 75], "unter 98 % noch nicht „unten“"); gleich(L.schwellen(98), [25, 50, 75, 100]); gleich(L.schwellen(100), [25, 50, 75, 100]);
});
test("Logik: aktiv braucht Interaktion UND ≥ 5 s, nur einmal", () => {
  gleich(L.bereitAktiv(true, 5000, false), true); gleich(L.bereitAktiv(true, 4999, false), false, "zu kurz");
  gleich(L.bereitAktiv(false, 60000, false), false, "ohne Interaktion"); gleich(L.bereitAktiv(true, 9000, true), false, "schon gesendet");
});
test("Logik: Dauer in ganzen Sekunden, höchstens 3600", () => {
  gleich([L.dauerSek(0), L.dauerSek(4400), L.dauerSek(4600), L.dauerSek(9e6), L.dauerSek(-5), L.dauerSek(NaN)], [0, 4, 5, 3600, 0, 0]);
});

// ---------- Zähl-Skript: Verhalten im nachgebauten Browser ----------
test("Skript: 7 s ohne Interaktion → nur „seite“, kein „aktiv“", () => {
  const b = browser(); b.warte(7000); gleich(b.arten(), ["seite"]);
  b.sichtbar(false); gleich(b.arten(), ["seite"], "auch beim Verlassen keine Dauer ohne aktiv");
});
test("Skript: Interaktion, aber unter 5 s → noch kein „aktiv“ (Gegenprobe); ab 5 s ja", () => {
  const b = browser(); b.warte(2000); b.ereignis("keydown"); b.warte(2000); gleich(b.arten(), ["seite"]);
  b.warte(2000); gleich(b.arten(), ["seite", "aktiv"]);
});
test("Skript: Mausbewegung zählt nur bei echter Bewegung; Scrollen nur bei geänderter Position", () => {
  const b = browser(); b.ereignis("pointermove", { clientX: 10, clientY: 10 }); b.ereignis("pointermove", { clientX: 10, clientY: 10 }); b.warte(8000); gleich(b.arten(), ["seite"], "keine Bewegung");
  b.ereignis("scroll"); b.warte(1000); gleich(b.arten(), ["seite"], "scroll ohne neue Position");
  b.ereignis("pointermove", { clientX: 40, clientY: 10 }); b.warte(1000); gleich(b.arten(), ["seite", "aktiv"]);
});
test("Skript: scrollen → aktiv, danach tiefe 25/50/75/100 je einmal in dieser Reihenfolge, beim Verlassen eine Dauer", () => {
  const b = browser();
  b.scroll(100); b.warte(6000);
  gleich(b.arten().slice(0, 2), ["seite", "aktiv"]);
  b.warte(1000); gleich(b.arten().filter((x) => x.startsWith("tiefe")), [], "bei y=100 sind erst ~22 % gesehen");
  b.scroll(400); b.warte(1000); gleich(b.arten().filter((x) => x.startsWith("tiefe")), ["tiefe:25"]);
  b.scroll(2200); b.warte(1000); b.scroll(3200); b.warte(2000);
  gleich(b.arten().filter((x) => x.startsWith("tiefe")), ["tiefe:25", "tiefe:50", "tiefe:75", "tiefe:100"]);
  b.scroll(0); b.scroll(3200); b.warte(2000); gleich(b.arten().filter((x) => x.startsWith("tiefe")).length, 4, "nichts doppelt");
  b.sichtbar(false); const d = b.gesendet.filter((x) => x.e === "dauer"); gleich(d.length, 1);
  wahr(d[0].d >= 12 && d[0].d <= 20, "Dauer " + d[0].d);
  b.ereignis("pagehide"); b.sichtbar(false); gleich(b.gesendet.filter((x) => x.e === "dauer").length, 1, "Dauer nur einmal");
});
test("Skript: tiefe wird nie vor „aktiv“ gesendet (Scrollen bis unten innerhalb der ersten 5 s)", () => {
  const b = browser(); b.scroll(3200); b.warte(3000); gleich(b.arten(), ["seite"]);
  b.warte(3000); const a = b.arten(); gleich(a[1], "aktiv"); gleich(a.indexOf("tiefe:25") > 1, true, "tiefe erst nach aktiv");
});
test("Skript: kurze Seite (passt auf den Bildschirm) → alle Schwellen, sobald aktiv", () => {
  const b = browser({ docH: 700 }); b.ereignis("pointerdown"); b.warte(7000);
  gleich(b.arten(), ["seite", "aktiv", "tiefe:25", "tiefe:50", "tiefe:75", "tiefe:100"]);
});
test("Skript: sichtbare Zeit zählt nur bei sichtbarem Tab (verborgene Zeit nicht)", () => {
  const b = browser(); b.ereignis("touchstart"); b.warte(5000);
  b.sichtbar(false); const d = b.gesendet.find((x) => x.e === "dauer"); gleich(d.d, 5);
  const c = browser(); c.ereignis("touchstart"); c.sichtbar(false); c.warte(20000); c.sichtbar(true); c.warte(2000);
  gleich(c.arten().includes("aktiv"), false, "versteckte Zeit zählt nicht – nach 2 s sichtbar noch kein aktiv");
});
test("Skript: Klick auf „Play now“ sendet vorher die Dauer (nur für echte Besucher)", () => {
  const links = [{ href: "https://spiel.skaldenfeld.com/" }];
  const b = browser({ links }); b.scroll(300); b.warte(8000);
  b.klick("https://spiel.skaldenfeld.com/");
  const a = b.arten(); const i = a.indexOf("dauer"), j = a.indexOf("jetzt_spielen");
  wahr(i > 0 && j > i, "Reihenfolge: " + a.join(","));
  const c = browser({ links }); c.warte(2000); c.klick("https://spiel.skaldenfeld.com/");
  gleich(c.arten(), ["seite", "jetzt_spielen"], "ohne aktiv keine Dauer");
});
test("Skript: im Spiel (nicht Website) werden die neuen Ereignisse nie gesendet", () => {
  const b = browser({ host: "spiel.skaldenfeld.com" }); b.scroll(300); b.ereignis("keydown"); b.warte(9000); b.sichtbar(false);
  gleich(b.arten().filter((x) => /^(aktiv|tiefe|dauer)/.test(x)), []);
});
test("Skript: gesendete Nutzlast der neuen Ereignisse enthält nur Standardfelder plus t bzw. d (keine Mausdaten)", () => {
  const b = browser(); b.scroll(300); b.ereignis("pointermove", { clientX: 1, clientY: 1 }); b.ereignis("pointermove", { clientX: 50, clientY: 90 }); b.warte(8000); b.sichtbar(false);
  const erlaubt = ["e", "o", "s", "q", "k", "ref", "l", "b", "tp", "t", "d"];
  for (const x of b.gesendet) for (const k of Object.keys(x)) wahr(erlaubt.includes(k), "unerwartetes Feld " + k);
});
