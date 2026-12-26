// Prüft alle Module unter src/ ohne sie auszuführen (Wunsch 26.12.2026: beim Zusammenführen ging ein Import verloren, kein Test merkte es):
// 1. jede eingebundene Datei gibt es, 2. jeder importierte Name wird dort exportiert (auch W.name bei „import * as W“),
// 3. jeder benutzte Name ist irgendwo in der Datei eingeführt oder ein bekannter Name des Browsers.
// Kein vollständiger JavaScript-Leser: Im Zweifel gilt ein Name als eingeführt. Sichtbarkeit (Blöcke) wird nicht geprüft, ein Fund ist dafür immer ein echter Fehler.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";

const W = new URL("../src/", import.meta.url);

// ---------- Zerleger: Kommentare, Texte und Regex weg, ${…} in Vorlagen bleibt erhalten ----------
const WORT = /[\p{L}\p{N}_$]/u, VOR_REGEX = new Set(["return", "typeof", "case", "in", "of", "new", "delete", "void", "throw", "else", "do", "await", "yield"]);
export function zerlege(text) {
  const T = []; let i = 0, zeile = 1, bis = 0;
  const zeileVon = (a) => { for (; bis < a; bis++) if (text[bis] === "\n") zeile++; return zeile; };
  const ende = () => T[T.length - 1];
  const regexHier = () => { const e = ende(); return !e || (e.art === "wort" ? VOR_REGEX.has(e.w) && T[T.length - 2]?.w !== "." : e.art === "zeichen" && e.w !== ")" && e.w !== "]" && e.w !== "}"); };
  const vorlage = () => {   // i steht hinter dem Gravis
    T.push({ art: "text", w: "`" });
    for (; i < text.length; i++) {
      if (text[i] === "\\") i++;
      else if (text[i] === "`") { i++; T.push({ art: "text", w: "`" }); return; }
      else if (text[i] === "$" && text[i + 1] === "{") { i += 2; T.push({ art: "zeichen", w: "(" }); code(true); T.push({ art: "zeichen", w: ")" }); i--; }
    }
  };
  function code(innen) {
    for (let tiefe = 0; i < text.length;) {
      const c = text[i], d = text[i + 1];
      if (/\s/.test(c)) { i++; continue; }
      if (c === "/" && d === "/") { while (i < text.length && text[i] !== "\n") i++; continue; }
      if (c === "/" && d === "*") { i = text.indexOf("*/", i + 2) + 2; if (i < 2) i = text.length; continue; }
      if (c === '"' || c === "'") { const a = ++i; while (i < text.length && text[i] !== c) i += text[i] === "\\" ? 2 : 1; T.push({ art: "text", w: text.slice(a, i++) }); continue; }
      if (c === "`") { i++; vorlage(); continue; }
      if (c === "/" && regexHier()) {
        for (let k = false; ++i < text.length;) { if (text[i] === "\\") i++; else if (text[i] === "[") k = true; else if (text[i] === "]") k = false; else if (text[i] === "/" && !k) break; }
        i++; while (i < text.length && WORT.test(text[i])) i++; T.push({ art: "text", w: "/" }); continue;
      }
      if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(d || ""))) { const m = /^(0[xob][\da-f_]+n?|[\d_]*\.?[\d_]*(e[+-]?\d+)?n?)/i.exec(text.slice(i, i + 60)); i += m[0].length; T.push({ art: "zahl", w: m[0] }); continue; }
      if (WORT.test(c) || c === "#") { const a = i++; while (i < text.length && WORT.test(text[i])) i++; T.push({ art: "wort", w: text.slice(a, i), zeile: zeileVon(a) }); continue; }
      if (innen) { if (c === "{") tiefe++; else if (c === "}" && tiefe-- === 0) { i++; return; } }
      const z = ["...", "=>", "?.", "??", "++", "--"].find((s) => text.startsWith(s, i) && !(s === "?." && /[0-9]/.test(text[i + 2] || ""))) || c; i += z.length; T.push({ art: "zeichen", w: z });
    }
  }
  code(false);
  return T;
}
const AUF = { "(": ")", "[": "]", "{": "}" }, ZU = { ")": "(", "]": "[", "}": "{" };
const istZ = (x, w) => x?.art === "zeichen" && x.w === w, istW = (x, w) => x?.art === "wort" && x.w === w;
function vor(T, i) { let n = 0; for (; i < T.length; i++) if (T[i].art === "zeichen") { if (AUF[T[i].w]) n++; else if (ZU[T[i].w] && --n === 0) return i; } return T.length - 1; }     // Klammer ab i schließt bei …
function zurueck(T, i) { let n = 0; for (; i >= 0; i--) if (T[i].art === "zeichen") { if (ZU[T[i].w]) n++; else if (AUF[T[i].w] && --n === 0) return i; } return 0; }

// { importe: [{ von, name, als }], alles: [{ von, als }], exporte: Set, weiter: [von] }
export function verbindungen(T) {
  const importe = [], alles = [], exporte = new Set(), weiter = [];
  const liste = (i, tun) => { const e = vor(T, i); for (let k = i + 1; k < e; k++) { if (T[k].art !== "wort") continue; const name = T[k].w; let als = name; if (istW(T[k + 1], "as")) { als = T[k + 2].w; k += 2; } tun(name, als); } return e; };
  for (let i = 0; i < T.length; i++) {
    if (istZ(T[i - 1], ".") || istZ(T[i - 1], "?.")) continue;
    if (istW(T[i], "import") && !istZ(T[i + 1], ".")) {
      if (istZ(T[i + 1], "(")) {   // const { a, b } = await import("./x.js")
        if (T[i + 2]?.art !== "text" || T[i + 2].w === "`") continue;
        const von = T[i + 2].w; importe.push({ von, name: null });
        if (istW(T[i - 1], "await") && istZ(T[i - 2], "=") && istZ(T[i - 3], "}")) for (let a = zurueck(T, i - 3), k = a + 1, tiefe = 0; k < i - 3; k++) { if (AUF[T[k].w] && T[k].art === "zeichen") tiefe++; else if (ZU[T[k].w] && T[k].art === "zeichen") tiefe--; else if (!tiefe && T[k].art === "wort" && (istZ(T[k - 1], "{") || istZ(T[k - 1], ","))) importe.push({ von, name: T[k].w }); }
        continue;
      }
      let k = i + 1; const neu = [], stern = [];
      for (; k < T.length && T[k].art !== "text"; k++) {
        if (istZ(T[k], "{")) k = liste(k, (name) => neu.push(name));
        else if (istZ(T[k], "*")) { stern.push(T[k + 2].w); k += 2; }
        else if (T[k].art === "wort" && T[k].w !== "from") neu.push("default");
      }
      const von = T[k]?.w; importe.push({ von, name: null }, ...neu.map((name) => ({ von, name }))); alles.push(...stern.map((als) => ({ von, als }))); i = k;
    } else if (istW(T[i], "export")) {
      const n = T[i + 1];
      if (istZ(n, "{")) { const namen = [], e = liste(i + 1, (name, als) => namen.push([name, als])), von = istW(T[e + 1], "from") ? T[e + 2].w : null; for (const [name, als] of namen) { exporte.add(als); if (von) importe.push({ von, name }); } if (von) importe.push({ von, name: null }); i = e; }
      else if (istZ(n, "*")) { const als = istW(T[i + 2], "as"); if (als) exporte.add(T[i + 3].w); const von = T[i + (als ? 5 : 3)].w; importe.push({ von, name: null }); if (!als) weiter.push(von); }
      else if (istW(n, "default")) exporte.add("default");
      else if (istW(n, "const") || istW(n, "let") || istW(n, "var")) for (const x of gebunden(T, i + 2)) exporte.add(x);
      else { let k = i + 1; while (istW(T[k], "async") || istW(T[k], "function") || istW(T[k], "class") || istZ(T[k], "*")) k++; exporte.add(T[k].w); }
    }
  }
  return { importe, alles, exporte, weiter };
}

// Namen einer Deklaration ab i (hinter const/let/var): einfache Namen und Muster, mehrere durch Komma
function gebunden(T, i) {
  const aus = [];
  for (; i < T.length; i++) {
    if (istZ(T[i], "{") || istZ(T[i], "[")) { const e = vor(T, i); aus.push(...muster(T, i, e)); i = e + 1; } else if (T[i]?.art === "wort") { aus.push(T[i].w); i++; } else break;
    for (; i < T.length; i++) { if (T[i].art !== "zeichen") { if (istW(T[i], "of") || istW(T[i], "in")) return aus; continue; } if (AUF[T[i].w]) i = vor(T, i); else if (ZU[T[i].w] || T[i].w === ";") return aus; else if (T[i].w === ",") break; }
  }
  return aus;
}
// Alle Namen in einem Muster oder einer Parameterliste (Schlüssel vor „:“ und Felder hinter „.“ zählen nicht)
function muster(T, a, e) { const l = []; for (let k = a + 1; k < e; k++) if (T[k].art === "wort" && !istZ(T[k + 1], ":") && !istZ(T[k - 1], ".") && !istZ(T[k - 1], "?.")) l.push(T[k].w); return l; }

const SPRACHE = new Set(("break case catch class const continue debugger default delete do else export extends false finally for function if import in instanceof let new null return super switch this throw true try typeof var void while with yield await async of get set static from as arguments undefined").split(" "));
// Browser-Namen, die im Spiel ohne „window.“ benutzt werden (Node kennt sie nicht oder nicht in jeder Version). Neue hier ergänzen.
const BROWSER = new Set(("window document navigator location history screen localStorage sessionStorage indexedDB caches fetch Request Response Headers FormData Blob File FileReader Image Audio AudioContext Path2D OffscreenCanvas ImageData DOMMatrix DOMParser XMLSerializer createImageBitmap matchMedia getComputedStyle requestAnimationFrame cancelAnimationFrame requestIdleCallback addEventListener removeEventListener dispatchEvent "
  + "Event CustomEvent KeyboardEvent PointerEvent MouseEvent TouchEvent WheelEvent MessageChannel ResizeObserver IntersectionObserver MutationObserver HTMLElement HTMLCanvasElement Element Node NodeFilter innerWidth innerHeight devicePixelRatio scrollTo visualViewport alert confirm prompt open close performance crypto structuredClone queueMicrotask setTimeout clearTimeout setInterval clearInterval URL URLSearchParams TextEncoder TextDecoder AbortController btoa atob self top parent CSS Worker speechSynthesis Notification WebSocket EventSource CompressionStream DecompressionStream").split(" "));
const EINGEBAUT = new Set(Object.getOwnPropertyNames(globalThis));

// Benutzte Namen, die in der Datei nie eingeführt werden: [{ name, zeile }]
export function unbekannt(T) {
  const da = new Set(), benutzt = [], KOPF = new Set(["if", "for", "while", "switch", "with"]);
  for (let i = 0; i < T.length; i++) {
    const x = T[i], davor = T[i - 1], danach = T[i + 1];
    if (istZ(x, "=>")) { if (istZ(davor, ")")) for (const n of muster(T, zurueck(T, i - 1), i - 1)) da.add(n); else if (davor?.art === "wort") da.add(davor.w); }
    if (x.art !== "wort") continue;
    const feld = istZ(davor, ".") || istZ(davor, "?.") || x.w[0] === "#";
    if (!feld && (x.w === "const" || x.w === "let" || x.w === "var")) { for (const n of gebunden(T, i + 1)) da.add(n); continue; }
    if (!feld && (x.w === "function" || x.w === "class")) { let k = i + 1; if (istZ(T[k], "*")) k++; if (T[k]?.art === "wort" && T[k].w !== "extends") { da.add(T[k].w); k++; } if (istZ(T[k], "(")) for (const n of muster(T, k, vor(T, k))) da.add(n); continue; }
    if (!feld && x.w === "import" && !istZ(danach, "(") && !istZ(danach, ".")) { for (i++; i < T.length && T[i].art !== "text"; i++) if (T[i].art === "wort" && !istW(T[i + 1], "as")) da.add(T[i].w); continue; }
    if (!feld && x.w === "export" && istZ(danach, "{")) { i = vor(T, i + 1); continue; }
    if (istZ(danach, "(") && !KOPF.has(x.w)) {   // Methode oder catch: name(…) {
      const e = vor(T, i + 1); if (istZ(T[e + 1], "{")) { for (const n of muster(T, i + 1, e)) da.add(n); if (istZ(davor, "{") || istZ(davor, ",") || istZ(davor, "}") || istZ(davor, ";") || istW(davor, "async") || istW(davor, "get") || istW(davor, "set") || istW(davor, "static") || istZ(davor, "*")) continue; }
    }
    if (feld || SPRACHE.has(x.w) || (istZ(danach, ":") && (istZ(davor, "{") || istZ(davor, ",") || istZ(davor, ";") || istZ(davor, "}") || istZ(davor, ")")))) continue;   // Feld, Schlüssel, Sprungmarke
    benutzt.push({ name: x.w, zeile: x.zeile });
  }
  return benutzt.filter((b) => !da.has(b.name) && !BROWSER.has(b.name) && !EINGEBAUT.has(b.name));
}

// ---------- Prüfung über alle Module ----------
const alleDateien = (wo) => readdirSync(wo, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? alleDateien(new URL(d.name + "/", wo)) : /\.m?js$/.test(d.name) ? [new URL(d.name, wo)] : []));
const speicher = new Map();
const lade = (url) => { const k = url.href; if (!speicher.has(k)) { const T = zerlege(readFileSync(url, "utf8")); speicher.set(k, { T, ...verbindungen(T) }); } return speicher.get(k); };
const exporteVon = (url, weg = new Set()) => { if (weg.has(url.href)) return new Set(); weg.add(url.href); const m = lade(url), s = new Set(m.exporte); for (const v of m.weiter) for (const n of exporteVon(new URL(v, url), weg)) if (n !== "default") s.add(n); return s; };
const kurz = (url) => decodeURIComponent(url.href.slice(W.href.length));
export function modulFehler(url, m = lade(url)) {
  const fehler = [], da = (von) => { const ziel = new URL(von.split("?")[0], url); return existsSync(ziel) ? ziel : null; };
  for (const { von, name } of m.importe) {
    if (!/^\.{0,2}\//.test(von)) continue;   // node:…
    const ziel = da(von); if (!ziel) { if (name === null) fehler.push(`${kurz(url)}: Datei ${von} fehlt`); continue; }
    if (name !== null && /\.m?js$/.test(ziel.pathname) && !exporteVon(ziel).has(name)) fehler.push(`${kurz(url)}: „${name}“ gibt es in ${von} nicht`);
  }
  for (const { von, als } of m.alles) {
    const ziel = /^\.{0,2}\//.test(von) && da(von); if (!ziel || neuBelegt(m.T, als)) continue;   // derselbe Name wird in der Datei auch anders benutzt: nicht sicher prüfbar
    const E = exporteVon(ziel), T = m.T;
    for (let i = 0; i < T.length; i++) if (istW(T[i], als) && !istZ(T[i - 1], ".") && !istZ(T[i - 1], "?.") && istZ(T[i + 1], ".") && T[i + 2]?.art === "wort" && !E.has(T[i + 2].w)) fehler.push(`${kurz(url)}:${T[i].zeile}: „${als}.${T[i + 2].w}“ gibt es in ${von} nicht`);
  }
  return fehler;
}
function neuBelegt(T, name) {
  for (let i = 0; i < T.length; i++) {
    if (istW(T[i], "const") || istW(T[i], "let") || istW(T[i], "var")) { if (gebunden(T, i + 1).includes(name)) return true; }
    else if (istZ(T[i], "=>") && (istZ(T[i - 1], ")") ? muster(T, zurueck(T, i - 1), i - 1).includes(name) : istW(T[i - 1], name))) return true;
    else if (T[i].art === "wort" && T[i].w !== "if" && T[i].w !== "while" && T[i].w !== "for" && T[i].w !== "switch" && istZ(T[i + 1], "(")) { const e = vor(T, i + 1); if (istZ(T[e + 1], "{") && muster(T, i + 1, e).includes(name)) return true; }
  }
  return false;
}

const module = alleDateien(W);
test("Module: jede eingebundene Datei gibt es, jeder importierte Name wird dort exportiert (auch über „import * as“)", () => {
  wahr(module.length > 80, "Module gefunden: " + module.length);
  wahr(module.reduce((s, u) => s + lade(u).importe.filter((x) => x.name).length, 0) > 500, "Importe gelesen");
  gleich(module.flatMap((u) => modulFehler(u)), []);
});
test("Module: kein benutzter Name, der nie eingeführt wurde (vergessener Import)", () => {
  gleich(module.flatMap((u) => unbekannt(lade(u).T).map((b) => `${kurz(u)}:${b.zeile}: „${b.name}“`)), []);
});
test("Module, Gegenprobe: vergessener Import, falscher Name, falsches W.name und fehlende Datei fallen auf; Regex, Vorlagen, Muster und Felder nicht", () => {
  const url = new URL("logik/probe.js", W), pruefe = (text) => { const T = zerlege(text), v = verbindungen(T); return [...modulFehler(url, { T, ...v }), ...unbekannt(T).map((b) => b.name)]; };
  gleich(pruefe(`import { t } from "../sprache.js"; export const x = t("a", "b") + rangName(2);`), ["rangName"]);
  gleich(pruefe(`import { gibtsNicht, KARTEN } from "./freiesspiel.js"; gibtsNicht(KARTEN);`), ["logik/probe.js: „gibtsNicht“ gibt es in ./freiesspiel.js nicht"]);
  gleich(pruefe(`import * as W from "./wirtschaft.js"; W.takt(); W.gibtsNicht();`), ["logik/probe.js:1: „W.gibtsNicht“ gibt es in ./wirtschaft.js nicht"]);
  gleich(pruefe(`import { a } from "./fehlt.js"; a();`), ["logik/probe.js: Datei ./fehlt.js fehlt"]);
  gleich(pruefe("const a = `x ${fehltHier(`y ${auchHier}`)} z`;"), ["fehltHier", "auchHier"], "auch in Vorlagen");
  gleich(pruefe("const { a, b: c = 1, ...d } = {}, [e, , f] = []; let g; for (const h of [c]) g = /[/\\]a]b\"/g.test(h) ? { a, neu: d, [e]: f, m(p) { return p; } } : ((q, { r } = {}) => q / r / 2)(g); try { g(); } catch (err) { throw err; } // unbekannt1\n/* unbekannt2 */ const s = 'unbekannt3' + a.unbekannt4?.unbekannt5;"), []);
});
