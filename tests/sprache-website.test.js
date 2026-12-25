// Englische Website (web/en.html + web/*-en.html), Sprach-Umschalter DE | EN und die Automatik auf web/index.html.
// Alles nur lesend (Dateien in web/), keine Netzwerk- und keine Server-Zugriffe.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { test, gleich, wahr } from "./pruef.js";

console.log("Website auf Englisch:");
const WEB = join(dirname(fileURLToPath(import.meta.url)), "..", "web");
const lies = (n) => readFileSync(join(WEB, n), "utf8");
const EN = ["en.html", "agb-en.html", "datenschutz-en.html", "impressum-en.html"];
const RECHT = EN.slice(1);
const DE_RECHT = ["agb.html", "datenschutz.html", "impressum.html"];

// ---------- Hilfen ----------
// Sichtbarer Text: ohne Skripte, Stile, Kommentare und ohne Elemente, die ausdrücklich lang="de" tragen (Link auf die deutsche Fassung, „DE“);
// dazu die sichtbaren Attribute alt, aria-label, title, data-text.
function sichtbar(html) {
  let h = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  h = h.replace(/<a\b[^>]*\blang="de"[^>]*>[\s\S]*?<\/a>/gi, " ");
  const attr = [];
  h.replace(/\b(?:alt|aria-label|title|data-text)="([^"]*)"/gi, (_, v) => { attr.push(v); return ""; });
  const text = h.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/gi, " ");
  return text + " " + attr.join(" ");
}
// Begründete Ausnahmen: Name der österreichischen Aufsichtsbehörde (Eigenname), deutsches Stichwort „Datenschutzerklärung“ als Fachbegriff in Klammern
const AUSNAHMEN = ["Österreichische Datenschutzbehörde", "Datenschutzerklärung"];
function deutscheZeichen(html) {
  let t = sichtbar(html);
  for (const a of AUSNAHMEN) t = t.split(a).join(" ");
  return t.match(/[äöüÄÖÜß]/g) || [];
}
function verweise(html) {   // alle internen Ziele (href/src/srcset/data-gross) ohne Query/Hash
  const ziele = new Set();
  const h = html.replace(/<!--[\s\S]*?-->/g, " ");
  h.replace(/\b(?:href|src|data-gross|data-gross-klein)="([^"]+)"/gi, (_, v) => { ziele.add(v); return ""; });
  h.replace(/\bsrcset="([^"]+)"/gi, (_, v) => { v.split(",").forEach((s) => ziele.add(s.trim().split(/\s+/)[0])); return ""; });
  return [...ziele].filter((z) => z.startsWith("/")).map((z) => z.split("#")[0].split("?")[0]);
}
const dateiZu = (pfad) => (pfad === "/" ? "index.html" : pfad.replace(/^\/web\//, ""));
function kaputteVerweise(html) {
  return verweise(html).filter((z) => z !== "" && !(z.startsWith("/web/") || z === "/") ? true : (z === "" ? false : !existsSync(join(WEB, dateiZu(z)))));
}
function ids(html) { const s = new Set(); html.replace(/\bid="([^"]+)"/g, (_, v) => { s.add(v); return ""; }); return s; }
function anker(html) { const s = new Set(); html.replace(/\bhref="#([^"]+)"/g, (_, v) => { s.add(v); return ""; }); return s; }

// ---------- Dateien und Grundgerüst ----------
test("en.html und die drei *-en.html existieren und haben lang=\"en\"", () => {
  for (const n of EN) {
    wahr(existsSync(join(WEB, n)), n + " fehlt");
    wahr(/<html lang="en">/.test(lies(n)), n + ": lang=\"en\" fehlt");
  }
});
test("Deutsche Seiten behalten lang=\"de\"", () => {
  for (const n of ["index.html", ...DE_RECHT]) wahr(/<html lang="de">/.test(lies(n)), n);
});
test("hreflang: de, en und x-default auf Landingpage und Rechtstexten, in beiden Sprachfassungen", () => {
  for (const n of ["index.html", ...EN, ...DE_RECHT]) {
    const h = lies(n);
    for (const l of ["de", "en", "x-default"]) wahr(new RegExp(`<link rel="alternate" hreflang="${l}" href="https://skaldenfeld\\.com/[^"]*">`).test(h), n + ": hreflang " + l);
  }
  wahr(/hreflang="en" href="https:\/\/skaldenfeld\.com\/web\/en\.html"/.test(lies("index.html")));
  wahr(/hreflang="en" href="https:\/\/skaldenfeld\.com\/web\/agb-en\.html"/.test(lies("agb.html")));
  wahr(/hreflang="de" href="https:\/\/skaldenfeld\.com\/web\/agb\.html"/.test(lies("agb-en.html")));
});
test("en.html: englische Meta-/OG-Texte, og:locale en_GB, gleiches Teilen-Bild, Canonical", () => {
  const h = lies("en.html");
  wahr(/<title>Skaldenfeld – Your Clan\. Your Fortress\. Your Saga\.<\/title>/.test(h));
  wahr(/<meta name="description" content="Skaldenfeld: a Norse/.test(h));
  wahr(/<meta property="og:locale" content="en_GB">/.test(h));
  wahr(/<meta property="og:image" content="https:\/\/skaldenfeld\.com\/web\/bilder\/teilen\.jpg">/.test(h));
  wahr(/<link rel="canonical" href="https:\/\/skaldenfeld\.com\/web\/en\.html">/.test(h));
  wahr(/<meta property="og:locale" content="de_AT">/.test(lies("index.html")));
});
test("Rechtstexte: Bindungshinweis oben, Link zur deutschen Fassung, Umschalter oben und in der Fußzeile", () => {
  for (const [en, de] of [["agb-en.html", "agb.html"], ["datenschutz-en.html", "datenschutz.html"], ["impressum-en.html", "impressum.html"]]) {
    const h = lies(en);
    wahr(h.includes("This is a translation for your convenience. Only the German version is legally binding."), en + ": Hinweis");
    wahr(h.indexOf("legally binding") < h.indexOf("<h1>"), en + ": Hinweis muss vor der Überschrift stehen");
    wahr(h.includes(`href="/web/${de}" hreflang="de" lang="de">Zur deutschen Fassung`), en + ": Link zur deutschen Fassung");
    wahr((h.match(/data-sprache="de"/g) || []).length === 2 && (h.match(/data-sprache="en"/g) || []).length === 2, en + ": Umschalter oben und unten");
    wahr(/<footer[^>]*>[\s\S]*data-sprache="de"[\s\S]*<\/footer>/.test(h), en + ": Umschalter in der Fußzeile");
    const d = lies(de);
    wahr(/<footer[^>]*>[\s\S]*data-sprache="en"[\s\S]*<\/footer>/.test(d), de + ": Umschalter in der Fußzeile");
  }
});
test("Umschalter: DE | EN in der Navigation beider Landingpages, Wahl wird unter skaldenfeld-sprache gemerkt", () => {
  for (const n of ["index.html", "en.html"]) {
    const h = lies(n);
    wahr(/<header class="nav">[\s\S]*class="sprache"[\s\S]*>DE<\/a>[\s\S]*>EN<\/a>[\s\S]*<\/header>/.test(h), n + ": Umschalter in der Navigation");
    wahr(h.includes('localStorage.setItem("skaldenfeld-sprache",a.getAttribute("data-sprache"))'), n + ": merkt die Wahl");
  }
  for (const n of [...RECHT, ...DE_RECHT]) wahr(lies(n).includes('"skaldenfeld-sprache"'), n);
  wahr(/data-sprache="en" hreflang="en" lang="en" aria-current="true"/.test(lies("en.html")), "en.html: EN ist aktiv markiert");
  wahr(/data-sprache="de" hreflang="de" lang="de" aria-current="true"/.test(lies("index.html")), "index.html: DE ist aktiv markiert");
});

// ---------- Sprache der Texte ----------
test("Keine deutschen Umlaute/ß im sichtbaren Text der englischen Seiten (Ausnahmen: Behörden-Eigenname, Fachbegriff)", () => {
  for (const n of EN) gleich(deutscheZeichen(lies(n)), [], n);
});
test("Gegenprobe: dieselbe Prüfung findet Umlaute in den deutschen Seiten und in einer präparierten englischen", () => {
  wahr(deutscheZeichen(lies("index.html")).length > 20);
  wahr(deutscheZeichen(lies("datenschutz.html")).length > 20);
  wahr(deutscheZeichen(lies("en.html").replace("<h2>Build. Forge. Conquer.</h2>", "<h2>Bäue. Schmiede. Erober.</h2>")).length === 1);
  wahr(deutscheZeichen(lies("agb-en.html").replace('alt=""', '').replace("<h1>", '<h1 title="Größe">')).length === 2);
  gleich(deutscheZeichen('<p lang="en">Die <a lang="de" href="/x">Gebühr</a> ist ok</p>'), [], "lang=\"de\" ist ausgenommen");
});
test("Keine deutschen Kernwörter in en.html (Jetzt spielen, Kampagne, Spielstand, Akt …)", () => {
  const t = sichtbar(lies("en.html"));
  for (const w of ["Jetzt spielen", "Dein Clan", "Kampagne", "Spielstand", "Missionen", "Siedlung ", "Früh dabei", "Fragen", "Geplant", "Schließen"]) wahr(!t.includes(w), "deutsch geblieben: " + w);
  wahr(/Play now/.test(t) && /Embers Beneath the Frost/.test(t) && /Campaign Espenhain/.test(t) && /Hrafnkel's Revenge/.test(t));
  wahr(/Hrafnkel the Frostbound/.test(t) && /Raven Clan/.test(t) && /Ice Giant/.test(t) && /Ancestral Hearth-Fire/.test(t), "Glossar");
});
test("Rechtstexte: gleiche Gliederung wie das Deutsche (Paragrafen, Überschriften)", () => {
  const paras = (h) => (h.match(/<h2>§ \d+/g) || []).length;
  gleich(paras(lies("agb-en.html")), paras(lies("agb.html")));
  gleich(paras(lies("agb-en.html")), 13);
  const h2 = (h) => (h.match(/<h2>/g) || []).length;
  for (const [en, de] of [["agb-en.html", "agb.html"], ["datenschutz-en.html", "datenschutz.html"], ["impressum-en.html", "impressum.html"]]) {
    gleich(h2(lies(en)), h2(lies(de)), en + " Überschriften");
    gleich((lies(en).match(/<li>/g) || []).length, (lies(de).match(/<li>/g) || []).length, en + " Listenpunkte");
    gleich((lies(en).match(/<p[ >]/g) || []).length, (lies(de).match(/<p[ >]/g) || []).length + 1, en + " Absätze (+1: Bindungshinweis)");
  }
  wahr(lies("impressum-en.html").includes("Eckbauerstrasse 5<br>4786 Brunnenthal<br>Austria"));
  wahr(lies("impressum-en.html").includes("https://discord.gg/DJ2pAPMkG8"));
});

// ---------- Links, Bilder, Anker ----------
test("Alle internen Links und Bilder der englischen Seiten zeigen auf existierende Dateien", () => {
  for (const n of [...EN, "index.html", ...DE_RECHT]) gleich(kaputteVerweise(lies(n)), [], n);
  wahr(verweise(lies("en.html")).filter((z) => z.startsWith("/web/bilder/")).length >= 20, "Bilder werden gefunden");
});
test("Gegenprobe: ein kaputter Link wird erkannt", () => {
  gleich(kaputteVerweise('<a href="/web/gibt-es-nicht-en.html">x</a><img src="/web/bilder/nix.webp">'), ["/web/gibt-es-nicht-en.html", "/web/bilder/nix.webp"]);
  gleich(kaputteVerweise('<a href="/web/agb-en.html#x">x</a><a href="https://example.com/a">y</a>'), []);
});
test("en.html: gleiche Bilder wie die deutsche Seite; Anker (#…) zeigen auf vorhandene Abschnitte", () => {
  const bd = verweise(lies("index.html")).filter((z) => z.startsWith("/web/bilder/")).sort();
  const be = verweise(lies("en.html")).filter((z) => z.startsWith("/web/bilder/")).sort();
  gleich(be, bd);
  const h = lies("en.html"), vorhanden = ids(h);
  for (const a of anker(h)) wahr(vorhanden.has(a) || a === "top", "Anker ohne Ziel: #" + a);
  gleich([...ids(h)].sort(), [...ids(lies("index.html"))].sort(), "gleiche Abschnitts-IDs wie Deutsch (Animation/Skripte hängen daran)");
});
test("en.html: Rechtstexte verlinken die englischen Fassungen, Kopf-/Fußlinks bleiben in Englisch", () => {
  const h = lies("en.html");
  for (const n of RECHT) wahr(h.includes(`href="/web/${n}"`), n);
  for (const n of DE_RECHT) wahr(!h.includes(`href="/web/${n}"`), "en.html verlinkt deutsch: " + n);
  for (const n of RECHT) { const t = lies(n); wahr(t.includes('href="/web/en.html"'), n + ": Start → en.html"); wahr(!/href="\/"/.test(t), n + ": kein Link auf deutsche Startseite"); }
});
test("„Play now“: führt zu spiel.skaldenfeld.com mit lang=en, neuer Tab, alle Spiel-Links gleich", () => {
  const h = lies("en.html");
  const links = [...h.matchAll(/<a\b[^>]*href="https:\/\/spiel\.skaldenfeld\.com[^"]*"[^>]*>/g)].map((m) => m[0]);
  gleich(links.length, 9);   // inkl. Knopf im Abschnitt „Julzeit im Spiel“, „Shatter it“ (Endgegner Akt 1) und „Face him“ (Endgegner Akt 2)
  for (const l of links) { wahr(l.includes('href="https://spiel.skaldenfeld.com/?lang=en"'), l); wahr(/target="_blank" rel="noopener"/.test(l), l); }
  wahr(/id="spielen"[^>]*lang=en|id="spielen"/.test(h) && /<a class="btn btn-primary puls" id="spielen" href="https:\/\/spiel\.skaldenfeld\.com\/\?lang=en"/.test(h));
  wahr(/Play now/.test(h));
  // Deutsch bleibt ohne lang=
  wahr(!lies("index.html").includes("lang=en\""));
});
test("Herkunfts-Weitergabe: en.html lädt zaehler.js, der Spiel-Links per ?von= markiert und lang=en erhält", () => {
  wahr(lies("en.html").includes('<script src="/web/zaehler.js" defer></script>'));
  const z = lies("zaehler.js");
  wahr(z.includes('u.searchParams.set("von", v)') && z.includes('hostVon(a.href) === "spiel.skaldenfeld.com"'), "zaehler.js hängt von= an und lässt die übrige Adresse stehen");
  wahr(/\/\^\\\/web\(\\\/\|\$\)\/\.test\(pfad\)/.test(z), "Seiten unter /web/ zählen als Website (auch /web/en.html)");
  // Der Zähler selbst bleibt unverändert: keine Seitenliste darin
  wahr(!/en\.html/.test(z));
});

// ---------- Automatik auf index.html ----------
const weiter = (() => {   // das kleine Weiterleitungs-Skript aus dem <head> von index.html
  const h = lies("index.html");
  const kopf = h.slice(0, h.indexOf("</head>"));
  const m = kopf.match(/<script>\s*\/\* Automatik[\s\S]*?<\/script>/);
  wahr(m, "Weiterleitungs-Skript im <head> fehlt");
  return m[0].replace(/^<script>/, "").replace(/<\/script>$/, "");
})();
function laeuft(opts) {   // führt das Skript mit gespielter Browser-Umgebung aus; Ergebnis: Ziel der Weiterleitung oder null
  let ziel = null;
  const speicher = opts.gespeichert === undefined ? null : opts.gespeichert;
  const navigator = { userAgent: opts.ua || "Mozilla/5.0 (X11) Chrome/120", language: opts.sprachen ? opts.sprachen[0] : "", languages: opts.sprachen || [] };
  const localStorage = opts.kaputt ? { getItem() { throw new Error("gesperrt"); } } : { getItem: (k) => (k === "skaldenfeld-sprache" ? speicher : "FALSCH") };
  const location = { search: opts.q || "", hash: opts.hash || "", replace: (u) => { ziel = u; } };
  vm.runInNewContext(weiter, { navigator, localStorage, location });
  return ziel;
}
test("Automatik: englischer Browser (en-GB) auf /web/index.html → /web/en.html, Query und Hash bleiben", () => {
  gleich(laeuft({ sprachen: ["en-GB"] }), "/web/en.html");
  gleich(laeuft({ sprachen: ["en-GB", "en"], q: "?von=tiktok~juli&utm_source=x", hash: "#faq" }), "/web/en.html?von=tiktok~juli&utm_source=x#faq");
  gleich(laeuft({ sprachen: ["fr-FR"] }), "/web/en.html");
  gleich(laeuft({ sprachen: [] }), "/web/en.html");
});
test("Automatik: deutscher Browser (de-AT, de, auch nur als zweite Sprache) bleibt auf Deutsch", () => {
  gleich(laeuft({ sprachen: ["de-AT"] }), null);
  gleich(laeuft({ sprachen: ["de"] }), null);
  gleich(laeuft({ sprachen: ["en-US", "DE-ch"] }), null);
});
test("Automatik: gemerkte Wahl gewinnt (de → bleibt, en → geht auf Englisch), kaputter Speicher stört nicht", () => {
  gleich(laeuft({ sprachen: ["en-GB"], gespeichert: "de" }), null);
  gleich(laeuft({ sprachen: ["de-AT"], gespeichert: "en" }), "/web/en.html");
  gleich(laeuft({ sprachen: ["en-GB"], gespeichert: "quatsch" }), "/web/en.html");
  gleich(laeuft({ sprachen: ["de-AT"], gespeichert: "quatsch" }), null);
  gleich(laeuft({ sprachen: ["en-GB"], kaputt: true }), "/web/en.html");
  gleich(laeuft({ sprachen: ["de-AT"], kaputt: true }), null);
});
test("Automatik: Suchmaschinen-Bots (bot|crawl|spider) werden nicht weitergeleitet", () => {
  for (const ua of ["Mozilla/5.0 (compatible; Googlebot/2.1)", "Mozilla/5.0 (compatible; bingbot/2.0)", "Baiduspider/2.0", "SomeCrawler/1.0", "Mozilla/5.0 (compatible; YandexBot/3.0)"]) gleich(laeuft({ sprachen: ["en-GB"], ua }), null, ua);
});
test("Keine Zwangsumleitung von en.html auf Deutsch; die Automatik steht nur auf index.html", () => {
  for (const n of [...EN, ...DE_RECHT]) wahr(!/location\.replace|location\.href\s*=/.test(lies(n).replace(/<script src[^>]*><\/script>/g, "")), n + ": darf nicht weiterleiten");
  wahr(/location\.replace\("\/web\/en\.html"/.test(lies("index.html")));
});
test("zaehler.js ist unverändert in seiner Zähl-Logik: Seitenname kommt aus dem Pfad (/web/en.html wird als Website gezählt)", () => {
  const z = lies("zaehler.js");
  wahr(z.includes('var ort = (/^(www\\.)?skaldenfeld\\.com$/.test(host) || /^\\/web(\\/|$)/.test(pfad)) ? "web" : "spiel";'));
  wahr(z.includes("s: pfad"));
});
