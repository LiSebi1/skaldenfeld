// Minimaler Webserver ohne Abhängigkeiten: liefert das Spiel aus und bietet unter /api/ Anmeldung und
// Spielstände (server/konto.js), damit man auf jedem Gerät weiterspielt.
// Start: npm start   ->   http://localhost:8137   (Port/Datenordner für Tests: SKALDENFELD_PORT, SKALDENFELD_DATEN)
// Weitere Einstellungen (alle optional): SKALDENFELD_HOST=127.0.0.1 (nur von diesem Rechner erreichbar – auf dem Live-Server hinter Caddy),
// SKALDENFELD_RAETSEL_BITS (Schwierigkeit des Registrier-Rätsels, Standard 15), SKALDENFELD_REG_WARNUNG (Warnschwelle im Admin, Standard 10 je Stunde)
import { createServer } from "node:http";
import { kontoAblage, apiHandler } from "../server/konto.js";
import { adminAblage, adminHandler, meldeHandler, nutzungMerken, meldungenAufraeumenPlanen, sitzungenAufraeumenPlanen, aufgabeLaufStumm } from "../server/admin.js";
import { externHandler } from "../server/extern.js";
import { statusHandler, statusAufraeumenPlanen } from "../server/social-status.js";
import { kiHandler } from "../server/ki-status.js";
import { socialHandler } from "../server/social.js";
import { discordPlanen } from "../server/discord.js";
import { laufVerwaltung, laufHandler } from "../server/lauf.js";
import { statistikAblage, zaehlerHandler, statistikAufraeumenPlanen } from "../server/statistik.js";
import { ranglisteAblage, ranglisteHandler, ranglisteAufraeumenPlanen, planLader } from "../server/rangliste.js";
import { erweiterungLaden, erweiterungApi } from "../server/erweiterung.js";
import { readFile, stat, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname, normalize } from "node:path";

// Globale Version = neueste Aenderungszeit im gesamten src-Baum (+ index.html).
// Aendert sich IRGENDEINE Datei, springt die Version -> alle ?v=-URLs aendern sich ->
// der Browser (auch Brave/WebKit am iPad) laedt den kompletten Modulbaum frisch.
let _ver = { t: 0, v: 0 };
async function globaleVersion() {
  const jetzt = Date.now();
  if (jetzt - _ver.t < 500) return _ver.v;   // kurz cachen: ein Seitenladen feuert viele Requests
  let max = 0;
  const lauf = async (d) => {
    let eintraege;
    try { eintraege = await readdir(d, { withFileTypes: true }); } catch { return; }
    for (const e of eintraege) {
      const p = join(d, e.name);
      if (e.isDirectory()) await lauf(p);
      else if (/\.(js|json|html)$/.test(e.name)) { try { const s = await stat(p); if (s.mtimeMs > max) max = s.mtimeMs; } catch { /* ignor. */ } }
    }
  };
  await lauf(join(wurzel, "src"));
  try { const s = await stat(join(wurzel, "index.html")); if (s.mtimeMs > max) max = s.mtimeMs; } catch { /* ignor. */ }
  _ver = { t: jetzt, v: Math.round(max) };
  return _ver.v;
}
// An jede relative Modul-/Skript-URL (.js) die globale Version anhaengen (Cache-Buster).
async function versioniere(text) {
  const v = await globaleVersion();
  return text.replace(/(from\s*["']|import\(\s*["']|src=["'])(\.\.?\/[^"']+?\.js)(["'])/g,
    (ganz, pre, p, post) => pre + p + "?v=" + v + post);
}

const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.SKALDENFELD_PORT) || 8137;
// SKALDENFELD_COOKIE_SECURE=1 auf dem Server (HTTPS): Anmelde-Cookie nur über HTTPS
const DATEN = process.env.SKALDENFELD_DATEN || join(wurzel, "kontodaten");
const SICHER = process.env.SKALDENFELD_COOKIE_SECURE === "1";
// SKALDENFELD_HOST=127.0.0.1: nur lokal lauschen (Caddy davor); ohne Angabe wie bisher auf allen Adressen (PC-Testserver über Tailscale)
const HOST = (process.env.SKALDENFELD_HOST || "").trim();
const kontoAbl = kontoAblage(DATEN), adminAbl = adminAblage(DATEN);
const stumm = (f) => (...a) => { try { f(...a); } catch { /* Statistik darf das Spiel nie stören */ } };
const statistik = statistikAblage(DATEN);   // eigene Besucher-Statistik (server/statistik.js): nur Tageszahlen, keine IP/Browser-Kennung auf der Platte
statistikAufraeumenPlanen(statistik);   // Tagesdateien nach 25 Monaten löschen: beim Start und täglich
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => { try { statistik.flush(); } catch { /* ignorieren */ } process.exit(0); });
const zaehler = zaehlerHandler(statistik);
const api = apiHandler(kontoAbl, { sicher: SICHER, raetselOptionen: { bits: Number(process.env.SKALDENFELD_RAETSEL_BITS) || undefined },
  beiRegistriert: stumm((e) => statistik.registriert(e)),
  beiAktiv: stumm((name, art) => nutzungMerken(adminAbl, name, art)),
  beiPuls: stumm((name, art) => nutzungMerken(adminAbl, name, art)),   // Lebenszeichen jede Minute → Spielzeiten
  beiSpeichern: stumm((name) => nutzungMerken(adminAbl, name, undefined)) });
// Admin-Bereich /admin/ (server/admin.js): auf dem Server nur mit Caddy-Kopf (SKALDENFELD_ADMIN_SCHLUESSEL), am PC nur von localhost
// Wochen-Rangliste (server/rangliste.js): Ablage <Datenordner>/rangliste/<woche>.json, Plan aus src/daten/herausforderungen.json.
// SKALDENFELD_UHR=<ISO-Zeit> stellt die Uhr der Rangliste NUR FÜR TESTS (Browser-Prüfung einer laufenden Woche) – sie läuft von dort an normal weiter.
// Auf dem echten Server (Secure-Cookie = SKALDENFELD_COOKIE_SECURE=1) wird die Einstellung ignoriert.
const uhrStart = !SICHER && process.env.SKALDENFELD_UHR ? Date.parse(process.env.SKALDENFELD_UHR) : NaN, uhrReal = Date.now();
const ranglisteJetzt = Number.isFinite(uhrStart) ? () => uhrStart + (Date.now() - uhrReal) : () => Date.now();
const ranglisteAbl = ranglisteAblage(DATEN);
ranglisteAufraeumenPlanen(ranglisteAbl, { jetzt: ranglisteJetzt });   // Wochen älter als 1 Jahr löschen: beim Start und täglich
const ranglistePlan = planLader(join(wurzel, "src", "daten", "herausforderungen.json"));
const ranglisteApi = ranglisteHandler(kontoAbl, ranglisteAbl, ranglistePlan, { jetzt: ranglisteJetzt });
const ranglisteQuelle = { ablage: ranglisteAbl, plan: ranglistePlan, jetzt: ranglisteJetzt };   // für Admin (Wochenplan, Auffällige) und Discord-Wochenpost
// Optionale Erweiterung (server/erweiterung.js): SKALDENFELD_ERWEITERUNG oder /var/lib/skaldenfeld/erweiterung/index.js; ohne Datei passiert nichts. Bei gestellter Test-Uhr nicht geladen.
if (!Number.isFinite(uhrStart)) await erweiterungLaden(erweiterungApi({ kontoAbl, ranglisteAbl, ranglistePlan, jetzt: ranglisteJetzt, wurzel, daten: DATEN }));
const laeufe = laufVerwaltung();   // Mitschauen: Läufe nur im Arbeitsspeicher (server/lauf.js)
const laufApi = laufHandler(kontoAbl, laeufe, { sicher: SICHER });
// Social-Pakete (server/social.js): Ordner SKALDENFELD_SOCIAL, Standard = Geschwister-Ordner „social“ neben dem Datenordner (live /var/lib/skaldenfeld/social)
const SOCIAL = process.env.SKALDENFELD_SOCIAL || join(DATEN, "..", "social");
const social = socialHandler(adminAbl, { ordner: SOCIAL });
const kiStatus = kiHandler(adminAbl);   // Auslastung der lokalen KI: POST /api/extern/ki-status (server/ki-status.js)
const admin = adminHandler(kontoAbl, adminAbl, { wurzel, lokaleKi: kiStatus.ansicht, social, laeufe, statistik, sicher: SICHER, regWarnSchwelle: Number(process.env.SKALDENFELD_REG_WARNUNG) || undefined, schluessel: process.env.SKALDENFELD_ADMIN_SCHLUESSEL || "",
  statusOrdner: process.env.SKALDENFELD_STATUS || null, rangliste: ranglisteQuelle });
const melde = meldeHandler(kontoAbl, adminAbl);
sitzungenAufraeumenPlanen(adminAbl);   // Spielzeiten (Sitzungen) nach 90 Tagen löschen: beim Start und täglich
meldungenAufraeumenPlanen(adminAbl);   // Meldungen 12 Monate nach „erledigt/verworfen“ löschen: beim Start und täglich
discordPlanen(adminAbl, { wurzel, rangliste: { ablage: ranglisteAbl, plan: ranglistePlan }, beiLauf: (ok, text) => aufgabeLaufStumm(adminAbl, "discord", ok, text) });   // tägliche Discord-Zusammenfassung der Neuigkeiten um 18:00 (Wien) + montags die Wochen-Rangliste, nur wenn im Admin eingeschaltet
const socialStatus = statusHandler(adminAbl);   // Social-Status von Muse: POST /api/extern/social-status (eigener Schlüssel im Admin)
statusAufraeumenPlanen(adminAbl);   // Namen/Texte nach 90 Tagen löschen: beim Start und täglich
const extern = externHandler(adminAbl);   // Melden von außen: /melden?k=… und /api/extern/meldung (Schlüssel im Admin)
// Nie ausliefern: Kontodaten, Git, Archive, Server-Code, Sicherungs-Skripte, Referenz – alles, was mit . oder _ beginnt
const GESPERRT = /^\/(kontodaten|server|backup|referenz|logs|node_modules|werkzeuge|privat|social-pakete)(\/|$)|\/[._][^/]*|\.(bat|zip|ps1|md|log)$/i;
const typen = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

createServer(async (req, res) => {
  try {
    if (await admin(req, res)) return;
    if (await melde(req, res)) return;
    if (await socialStatus(req, res)) return;
    if (await kiStatus(req, res)) return;
    if (await extern(req, res)) return;
    if (await social.muse(req, res)) return;   // Zugang für Muse: /social/?k=… und /api/social… (nur mit gültigem Schlüssel, sonst 404)
    if (await zaehler(req, res)) return;
    if (await laufApi(req, res)) return;
    if (await ranglisteApi(req, res)) return;
    if (await api(req, res)) return;
    let pfad = decodeURIComponent(req.url.split("?")[0]).replace(/\\/g, "/");
    if (pfad === "/") pfad = "/heerfahrt.html";   // Startseite = Spiel (Adresse ohne Dateinamen: /?mission=…)
    if (pfad === "/admin/") pfad = "/admin/index.html";
    if (GESPERRT.test(pfad)) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Nicht gefunden"); return; }
    // Ausbruch aus dem Projektordner verhindern.
    const datei = normalize(join(wurzel, pfad));
    if (!datei.startsWith(wurzel)) {
      res.writeHead(403).end("Verboten");
      return;
    }
    const ext = extname(datei);
    let inhalt = await readFile(datei);
    // In HTML/JS die Modul-URLs mit ?v=mtime versehen (Cache-Buster fuer iPad/Brave).
    if (ext === ".html" || ext === ".js") inhalt = await versioniere(inhalt.toString("utf8"));
    res.writeHead(200, {
      "Content-Type": typen[ext] ?? "application/octet-stream",
      // Immer frisch laden – kein Browser-Cache, damit Änderungen sofort erscheinen.
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Pragma": "no-cache",
      "Expires": "0",
      ...(pfad.startsWith("/admin/") ? { "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" } : {}),
    });
    res.end(inhalt);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Nicht gefunden");
  }
}).listen(...(HOST ? [PORT, HOST] : [PORT]), () => {
  console.log(`Skaldenfeld läuft auf http://${HOST || "localhost"}:${PORT}`);
});
