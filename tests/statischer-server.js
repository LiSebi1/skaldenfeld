// Minimaler Webserver ohne Abhängigkeiten: liefert das Spiel aus und bietet unter /api/ Anmeldung und
// Spielstände (server/konto.js), damit man auf jedem Gerät weiterspielt.
// Start: npm start   ->   http://localhost:8137   (Port/Datenordner für Tests: SKALDENFELD_PORT, SKALDENFELD_DATEN)
import { createServer } from "node:http";
import { kontoAblage, apiHandler } from "../server/konto.js";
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
const api = apiHandler(kontoAblage(process.env.SKALDENFELD_DATEN || join(wurzel, "kontodaten")), { sicher: process.env.SKALDENFELD_COOKIE_SECURE === "1" });
// Nie ausliefern: Kontodaten, Git, Archive, Server-Code, Sicherungs-Skripte, Referenz – alles, was mit . oder _ beginnt
const GESPERRT = /^\/(kontodaten|server|backup|referenz|logs|node_modules|werkzeuge)(\/|$)|\/[._][^/]*|\.(bat|zip|ps1|md|log)$/i;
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
    if (await api(req, res)) return;
    let pfad = decodeURIComponent(req.url.split("?")[0]).replace(/\\/g, "/");
    if (pfad === "/") pfad = "/index.html";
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
    });
    res.end(inhalt);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Nicht gefunden");
  }
}).listen(PORT, () => {
  console.log(`Skaldenfeld läuft auf http://localhost:${PORT}`);
});
