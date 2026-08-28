// Minimaler statischer Webserver ohne Abhängigkeiten – nur zum lokalen Spielen.
// Start: npm start   ->   http://localhost:8080
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname, normalize } from "node:path";

const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8137;

const typen = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

createServer(async (req, res) => {
  try {
    let pfad = decodeURIComponent(req.url.split("?")[0]);
    if (pfad === "/") pfad = "/index.html";
    // Ausbruch aus dem Projektordner verhindern.
    const datei = normalize(join(wurzel, pfad));
    if (!datei.startsWith(wurzel)) {
      res.writeHead(403).end("Verboten");
      return;
    }
    const inhalt = await readFile(datei);
    res.writeHead(200, { "Content-Type": typen[extname(datei)] ?? "application/octet-stream" });
    res.end(inhalt);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Nicht gefunden");
  }
}).listen(PORT, () => {
  console.log(`Skaldenfeld läuft auf http://localhost:${PORT}`);
});
