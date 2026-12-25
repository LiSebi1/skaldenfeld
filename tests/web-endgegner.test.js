// Webseite: Endgegner-Bühnen „Das Frostherz“ (Akt 1) und „Der Eisriese“ (Akt 2) in beiden Sprachfassungen. Nur lesend.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { test, gleich, wahr } from "./pruef.js";

console.log("Website, Endgegner-Bühne:");
const WEB = join(dirname(fileURLToPath(import.meta.url)), "..", "web");
const lies = (n) => readFileSync(join(WEB, n), "utf8");
const buehne = (h, id = "endgegner") => (h.match(new RegExp(String.raw`<div class="boss[a-z -]* reveal" id="` + id + String.raw`">[\s\S]*?\n\s*</div>\r?\n\s*(?:<div class="boss[a-z -]* reveal"|<p class="acts-note)`)) || [""])[0];

const BUEHNEN = [
  { id: "endgegner-akt1", bild: "frostherz", breite: 1200, hoehe: 1275, mission: /Missionen 4 und 5 · Akt 1|Missions 4 and 5 · Act 1/, herz: true },
  { id: "endgegner", bild: "eisriese", breite: 1500, hoehe: 1043, mission: "Mission 10", herz: false },
];
for (const [datei, lang, namen, knoepfe, href] of [["index.html", "de", ["Frostherz", "Eisriese"], ["Zerschlag es", "Stell dich ihm"], "https://spiel.skaldenfeld.com"], ["en.html", "en", ["Frostheart", "Ice Giant"], ["Shatter it", "Face him"], "https://spiel.skaldenfeld.com/?lang=en"]]) {
  BUEHNEN.forEach((bu, i) => test(datei + ": Bühne " + bu.id + " vorhanden, im Abschnitt Kampagne, Bilder da, Knopf wie die anderen Spielknöpfe", () => {
    const h = lies(datei), b = buehne(h, bu.id), name = namen[i], knopf = knoepfe[i];
    wahr(b.length > 200, "Bühne gefunden");
    const abschnitt = h.slice(h.indexOf('id="kampagne"'), h.indexOf('id="spielweise"'));
    wahr(abschnitt.includes('id="' + bu.id + '"') && abschnitt.indexOf("act-grid") < abschnitt.indexOf('id="' + bu.id + '"'), "unter den Akt-Karten");
    wahr(abschnitt.indexOf('id="endgegner-akt1"') < abschnitt.indexOf('id="endgegner"'), "Frostherz vor Eisriese");
    wahr(abschnitt.indexOf('id="endgegner"') < abschnitt.indexOf('class="acts-note'), "Hinweis nach den Bühnen");
    wahr(b.includes(name) && b.includes(knopf));
    wahr(b.includes('<a class="btn btn-primary" href="' + href + '" target="_blank" rel="noopener">' + knopf + "</a>"));
    const bilder = [...b.matchAll(/(?:src|srcset)="(\/web\/bilder\/[^"]+)"/g)].map((m) => m[1]);
    gleich(bilder.length, 2);
    for (const p of bilder) wahr(existsSync(join(WEB, "..", p)), "Datei fehlt: " + p);
    wahr(b.includes("/web/bilder/" + bu.bild + "-gross.webp") && b.includes("/web/bilder/" + bu.bild + "-klein.webp"));
    wahr(new RegExp('<img [^>]*width="' + bu.breite + '" height="' + bu.hoehe + '" alt="[^"]{20,}" loading="lazy"').test(b), "Bild mit Größe, alt und lazy");
    wahr(bu.mission instanceof RegExp ? bu.mission.test(b) : b.includes(bu.mission), "Mission genannt");
    wahr(bu.herz === b.includes("boss-herz"), "Zusatzklasse boss-herz nur beim Frostherz");
    wahr(h.includes("prefers-reduced-motion:reduce){ .boss"), "Ruhe bei reduzierter Bewegung");
    wahr(h.includes('querySelectorAll(".boss")'), "Skript beobachtet alle Bühnen");
  }));
  test(datei + ": keine doppelten ids", () => {
    const ids = [...lies(datei).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    gleich(ids.length, new Set(ids).size, "doppelte ids: " + ids.filter((x, i) => ids.indexOf(x) !== i).join(","));
  });
}
test("Bilddateien der Endgegner sind klein genug (≤ 200 KB)", () => {
  for (const n of ["eisriese-gross.webp", "eisriese-klein.webp", "frostherz-gross.webp", "frostherz-klein.webp"]) wahr(readFileSync(join(WEB, "bilder", n)).length <= 200000, n);
});
test("beide Sprachfassungen haben gleich viele Elemente in den Bühnen", () => {
  for (const id of ["endgegner-akt1", "endgegner"]) {
    const z = (h) => (buehne(h, id).match(/<[a-z]+\b/g) || []).length;
    wahr(z(lies("index.html")) > 10, id);
    gleich(z(lies("index.html")), z(lies("en.html")), id);
  }
});
