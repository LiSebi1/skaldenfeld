// Julzeit auf der Website (web/index.html + web/en.html): Gruß und Abschnitt „Julzeit im Spiel“, standardmäßig versteckt,
// Datumsregel der Seite = julZeit() aus dem Spiel. Nur lesend, kein Netzwerk.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { test, gleich, wahr } from "./pruef.js";
import { julZeit } from "../src/logik/weihnachten.js";

console.log("Website Julzeit:");
const WEB = join(dirname(fileURLToPath(import.meta.url)), "..", "web");
const SEITEN = { "index.html": "Frohe Weihnachten", "en.html": "Merry Christmas" };
const lies = (n) => readFileSync(join(WEB, n), "utf8");

test("beide Seiten haben den Gruß (versteckt) im Kopfbereich", () => {
  for (const [n, text] of Object.entries(SEITEN)) {
    const h = lies(n);
    const hero = h.slice(h.indexOf('<section class="hero">'), h.indexOf("</section>", h.indexOf('<section class="hero">')));
    const m = hero.match(/<p class="jul-gruss" id="jul-gruss"( hidden)?>([^<]*)<\/p>/);
    wahr(m, n + ": Gruß fehlt im Kopfbereich");
    wahr(m[1], n + ": Gruß nicht standardmäßig hidden");
    wahr(m[2].includes("Gleðileg jól") && m[2].includes(text), n + ": Grußtext falsch: " + m[2]);
  }
});
test("beide Seiten haben den Abschnitt Julzeit (hidden, Bild nur per data-src, Spielknopf, ids einmalig)", () => {
  for (const n of Object.keys(SEITEN)) {
    const h = lies(n);
    const m = h.match(/<section class="section jul" id="julzeit" hidden[\s\S]*?<\/section>/);
    wahr(m, n + ": Abschnitt fehlt oder nicht hidden");
    wahr(/<img data-src="\/web\/bilder\/neu\/0\.7\.169-julbaum\.jpg"/.test(m[0]) && !/\ssrc=/.test(m[0]), n + ": Bild muss per data-src kommen");
    wahr(existsSync(join(WEB, "bilder/neu/0.7.169-julbaum.jpg")), "Bild fehlt");
    wahr(/<a class="btn btn-primary" href="https:\/\/spiel\.skaldenfeld\.com[^"]*" target="_blank" rel="noopener">/.test(m[0]), n + ": Spielknopf fehlt");
    const ids = [...h.matchAll(/\bid="([^"]+)"/g)].map((x) => x[1]);
    gleich(ids.length, new Set(ids).size, n + ": doppelte id");
  }
});
test("Datumsregel der Seite stimmt mit julZeit() überein (19.12., 20.12., 6.1., 7.1. und alle Tage des Jahres)", () => {
  for (const n of Object.keys(SEITEN)) {
    const h = lies(n);
    const f = h.match(/function julZeit\(d\)\{[^\n]*\}/);
    wahr(f, n + ": julZeit fehlt im Seitenskript");
    const seite = vm.runInNewContext("(" + f[0].replace("function julZeit", "function") + ")");
    for (const [y, m, t] of [[2026, 11, 19], [2026, 11, 20], [2027, 0, 6], [2027, 0, 7]]) {
      const d = new Date(y, m, t, 12);
      gleich(seite(d), julZeit(d), n + " " + t + "." + (m + 1) + ".");
    }
    gleich([seite(new Date(2026, 11, 19)), seite(new Date(2026, 11, 20)), seite(new Date(2027, 0, 6)), seite(new Date(2027, 0, 7))], [false, true, true, false], n);
    for (let i = 0; i < 366; i++) { const d = new Date(2027, 0, 1 + i, 12); gleich(seite(d), julZeit(d), n + " Tag " + i); }
  }
});
