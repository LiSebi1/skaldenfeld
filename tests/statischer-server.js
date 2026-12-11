// Minimaler statischer Webserver ohne Abhängigkeiten – nur zum lokalen Spielen.
// Start: npm start   ->   http://localhost:8080
import { createServer } from "node:http";
import { readFile, appendFile, mkdir, stat, readdir } from "node:fs/promises";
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
const PORT = 8137;
const LOG = join(wurzel, "logs", "laufzeitfehler.log");
const FEEDBACK = join(wurzel, "logs", "tester-feedback.jsonl");

// Tester-Feedback (Ideen/Fehler aus dem Spiel) als JSON-Zeile ins Protokoll schreiben.
async function feedbackAnnehmen(req, res) {
  let roh = "";
  req.on("data", (c) => { roh += c; if (roh.length > 1e6) req.destroy(); });
  req.on("end", async () => {
    try {
      const e = JSON.parse(roh || "{}");
      e.zeit = e.zeit || new Date().toISOString();
      await mkdir(dirname(FEEDBACK), { recursive: true });
      await appendFile(FEEDBACK, JSON.stringify(e) + "\n", "utf8");
      console.log(`💡 Feedback [${e.art || "?"}] ${String(e.text || "").slice(0, 90)}`);
    } catch { /* kaputtes JSON ignorieren */ }
    res.writeHead(204).end();
  });
}

// Laufzeit-Meldungen des Wächters entgegennehmen und ins Log schreiben.
async function fehlerAnnehmen(req, res) {
  let roh = "";
  req.on("data", (c) => { roh += c; if (roh.length > 1e6) req.destroy(); });
  req.on("end", async () => {
    try {
      const e = JSON.parse(roh || "{}");
      const zeile = `[${e.zeit || new Date().toISOString()}] ${e.art || "?"} :: ${e.text || ""}` +
        (e.quelle ? ` (${e.quelle}:${e.zeile ?? "?"}:${e.spalte ?? "?"})` : "") +
        (e.stack ? `\n    ${String(e.stack).split("\n").slice(0, 4).join("\n    ")}` : "") + "\n";
      await mkdir(dirname(LOG), { recursive: true });
      await appendFile(LOG, zeile, "utf8");
      console.log("🐞 " + zeile.trimEnd());
    } catch { /* kaputtes JSON ignorieren */ }
    res.writeHead(204).end();
  });
}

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
    let pfad = decodeURIComponent(req.url.split("?")[0]);
    if (req.method === "POST" && pfad === "/fehler") { await fehlerAnnehmen(req, res); return; }
    if (req.method === "POST" && pfad === "/feedback") { await feedbackAnnehmen(req, res); return; }
    if (pfad === "/") pfad = "/index.html";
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
