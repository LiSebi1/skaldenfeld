// Webseite: Endgegner-Bühne „Der Eisriese“ (Akt 2) in beiden Sprachfassungen. Nur lesend.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { test, gleich, wahr } from "./pruef.js";

console.log("Website, Endgegner-Bühne:");
const WEB = join(dirname(fileURLToPath(import.meta.url)), "..", "web");
const lies = (n) => readFileSync(join(WEB, n), "utf8");
const buehne = (h) => (h.match(/<div class="boss reveal" id="endgegner">[\s\S]*?\n\s*<\/div>\r?\n\s*<p class="acts-note/) || [""])[0];

for (const [datei, lang, name, knopf, href] of [["index.html", "de", "Eisriese", "Stell dich ihm", "https://spiel.skaldenfeld.com"], ["en.html", "en", "Ice Giant", "Face him", "https://spiel.skaldenfeld.com/?lang=en"]]) {
  test(datei + ": Bühne vorhanden, im Abschnitt Kampagne, Bilder da, Knopf wie die anderen Spielknöpfe", () => {
    const h = lies(datei), b = buehne(h);
    wahr(b.length > 200, "Bühne gefunden");
    const abschnitt = h.slice(h.indexOf('id="kampagne"'), h.indexOf('id="spielweise"'));
    wahr(abschnitt.includes('id="endgegner"') && abschnitt.indexOf("act-grid") < abschnitt.indexOf('id="endgegner"'), "unter den Akt-Karten");
    wahr(b.includes(name) && b.includes(knopf));
    wahr(b.includes('<a class="btn btn-primary" href="' + href + '" target="_blank" rel="noopener">' + knopf + "</a>"));
    const bilder = [...b.matchAll(/(?:src|srcset)="(\/web\/bilder\/[^"]+)"/g)].map((m) => m[1]);
    gleich(bilder.length, 2);
    for (const p of bilder) wahr(existsSync(join(WEB, "..", p)), "Datei fehlt: " + p);
    wahr(/<img [^>]*width="1500" height="1043" alt="[^"]{20,}" loading="lazy"/.test(b), "Bild mit Größe, alt und lazy");
    wahr(b.includes("Mission 10"));
    wahr(h.includes("prefers-reduced-motion:reduce){ .boss"), "Ruhe bei reduzierter Bewegung");
  });
  test(datei + ": keine doppelten ids", () => {
    const ids = [...lies(datei).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    gleich(ids.length, new Set(ids).size, "doppelte ids: " + ids.filter((x, i) => ids.indexOf(x) !== i).join(","));
  });
}
test("Bilddateien des Eisriesen sind klein genug (≤ 200 KB)", () => {
  for (const n of ["eisriese-gross.webp", "eisriese-klein.webp"]) wahr(readFileSync(join(WEB, "bilder", n)).length <= 200000, n);
});
test("beide Sprachfassungen haben gleich viele Elemente in der Bühne", () => {
  const z = (h) => (buehne(h).match(/<[a-z]+\b/g) || []).length;
  gleich(z(lies("index.html")), z(lies("en.html")));
});
