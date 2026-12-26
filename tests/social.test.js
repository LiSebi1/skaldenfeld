// Social-Pakete (server/social.js): Paket-Prüfung, Reihenfolge, ZIP, Range, Gepostet-Stand, Zugang für Muse (Schlüssel, Bremse), Trennung vom Admin.
// Echter HTTP-Weg gegen adminHandler + socialHandler, alles in einem Wegwerf-Ordner (nie kontodaten/).
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import { test, gleich, wahr } from "./pruef.js";
import { kontoAblage } from "../server/konto.js";
import { adminAblage, adminAnlegen, adminHandler } from "../server/admin.js";
import { socialHandler, paketeLesen, paketPruefen, zipBauen, zipAusEintraegen, crc32, rangeLesen, museBremse, SOCIAL_GRENZEN, MUSE_FEHLVERSUCHE_PRO_STUNDE, paketStatus, kanaeleFuer } from "../server/social.js";

console.log("Social (Pakete, ZIP, Muse-Zugang):");
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const ordner = mkdtempSync(join(tmpdir(), "skf-social-"));
const daten = join(ordner, "daten"), social = join(ordner, "social");
mkdirSync(daten); mkdirSync(social);
const K = kontoAblage(daten), A = adminAblage(daten);

// ---- Test-Pakete aus Bytes (kleines JPG, kleines MP4) ----
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from("JFIF-test-bild-ä"), Buffer.from([0xff, 0xd9])]);
const MP4 = Buffer.alloc(3000); for (let i = 0; i < MP4.length; i++) MP4[i] = (i * 7 + 3) & 0xff;
Buffer.from("ftypisom").copy(MP4, 4);
function paketAnlegen(id, aendern = (p) => p, dateien = { "clip-1.mp4": MP4, "bild-1.jpg": JPG, "vorschau-clip-1.jpg": JPG }) {
  const p = { v: 1, id, anlass: "release", version: "0.7.148", zeit: "2026-12-20T21:07:00+01:00", titel: "Einführung für neue Jarls", titel_en: "Introduction for new Jarls",
    texte: { de: "Neu: die Einführung 🔥\n#skaldenfeld", en: "New: the introduction 🔥\n#skaldenfeld" },
    dateien: [{ name: "clip-1.mp4", art: "clip", breite: 1080, hoehe: 1920, dauer_s: 18, beschriftung: "Einführung" }, { name: "bild-1.jpg", art: "bild", breite: 1080, hoehe: 1350, beschriftung: "Nahaufnahme" },
      { name: "vorschau-clip-1.jpg", art: "vorschau", zu: "clip-1.mp4" }] };
  const q = aendern(p);
  mkdirSync(join(social, id), { recursive: true });
  for (const [n, d] of Object.entries(dateien)) writeFileSync(join(social, id, n), d);
  writeFileSync(join(social, id, "paket.json"), typeof q === "string" ? q : JSON.stringify(q));
  return q;
}
paketAnlegen("2026-12-20-v0.7.148");
paketAnlegen("2026-12-21-rangliste-kw52", (p) => ({ ...p, id: "2026-12-21-rangliste-kw52", anlass: "rangliste", version: undefined, zeit: "2026-12-21T09:00:00+01:00", titel: "Wochen-Rangliste" }));
paketAnlegen("2026-12-10-aelter", (p) => ({ ...p, id: "2026-12-10-aelter", zeit: "2026-12-10T12:00:00Z", titel: "Älter" }));
// kaputte Pakete
paketAnlegen("kaputt-json", () => "{ das ist kein json");
paketAnlegen("kaputt-feld", (p) => ({ ...p, id: "kaputt-feld", geheim: "x" }));
paketAnlegen("kaputt-id", (p) => ({ ...p, id: "ganz-anders" }));
paketAnlegen("kaputt-pfad", (p) => ({ ...p, id: "kaputt-pfad", dateien: [{ name: "../bild-1.jpg", art: "bild" }] }));
paketAnlegen("kaputt-unterordner", (p) => ({ ...p, id: "kaputt-unterordner", dateien: [{ name: "a/b.jpg", art: "bild" }] }));
paketAnlegen("kaputt-gross-buchstaben", (p) => ({ ...p, id: "kaputt-gross-buchstaben", dateien: [{ name: "Bild-1.JPG", art: "bild" }] }), { "Bild-1.JPG": JPG });
paketAnlegen("kaputt-fehlt", (p) => ({ ...p, id: "kaputt-fehlt", dateien: [{ name: "gibts-nicht.jpg", art: "bild" }] }));
paketAnlegen("kaputt-art", (p) => ({ ...p, id: "kaputt-art", dateien: [{ name: "bild-1.jpg", art: "clip" }] }));
paketAnlegen("kaputt-vorschau", (p) => ({ ...p, id: "kaputt-vorschau", dateien: [{ name: "bild-1.jpg", art: "vorschau", zu: "weg.mp4" }] }));
paketAnlegen("kaputt-ordner-statt-datei", (p) => ({ ...p, id: "kaputt-ordner-statt-datei", dateien: [{ name: "ordner.jpg", art: "bild" }] }), {});
mkdirSync(join(social, "kaputt-ordner-statt-datei", "ordner.jpg"));
paketAnlegen("kaputt-ohne-dateien", (p) => ({ ...p, id: "kaputt-ohne-dateien", dateien: [] }));
mkdirSync(join(social, "ohne-paketjson"));
// Paket mit Datei, die NICHT in „dateien“ steht (fremde Datei): Paket ist gut, die Datei darf aber nie ausgeliefert werden
paketAnlegen("2026-12-19-fremd", (p) => ({ ...p, id: "2026-12-19-fremd", zeit: "2026-12-19T10:00:00Z" }), { "clip-1.mp4": MP4, "bild-1.jpg": JPG, "vorschau-clip-1.jpg": JPG, "geheim.jpg": Buffer.from("GEHEIMER-INHALT") });
writeFileSync(join(social, "nebenbei.txt"), "keine Ordnung");   // Datei im Social-Ordner (kein Paket)

const gesamt = paketeLesen(social);
const idsGut = gesamt.pakete.map((p) => p.id), grundVon = (id) => (gesamt.uebersprungen.find((u) => u.id === id) || {}).grund;

// ---- reine Funktionen ----
test("Paket-Prüfung: gute Pakete werden gelesen, alle kaputten übersprungen (mit Grund)", () => {
  gleich(idsGut, ["2026-12-21-rangliste-kw52", "2026-12-20-v0.7.148", "2026-12-19-fremd", "2026-12-10-aelter"], "nur gute, neueste zuerst");
  for (const id of ["kaputt-json", "kaputt-feld", "kaputt-id", "kaputt-pfad", "kaputt-unterordner", "kaputt-gross-buchstaben", "kaputt-fehlt", "kaputt-art", "kaputt-vorschau", "kaputt-ordner-statt-datei", "kaputt-ohne-dateien", "ohne-paketjson"])
    wahr(grundVon(id), "übersprungen: " + id);
  wahr(/JSON/.test(grundVon("kaputt-json")) && /unbekannt/.test(grundVon("kaputt-feld")) && /Ordner/.test(grundVon("kaputt-id")) && /Dateiname/.test(grundVon("kaputt-pfad")) && /fehlt/.test(grundVon("kaputt-fehlt")), "Gründe benennen das Problem");
  wahr(!gesamt.uebersprungen.some((u) => idsGut.includes(u.id)), "Gegenprobe: kein gutes Paket steht bei den übersprungenen");
});
test("Paket-Prüfung: Dateiname mit .. oder Pfad, Großbuchstaben, Ordner statt Datei, Vorschau ohne Clip, Typ passt nicht", () => {
  for (const id of ["kaputt-pfad", "kaputt-unterordner", "kaputt-gross-buchstaben"]) wahr(/Dateiname ungültig/.test(grundVon(id)), id + ": " + grundVon(id));
  wahr(/keine einfache Datei/.test(grundVon("kaputt-ordner-statt-datei")), grundVon("kaputt-ordner-statt-datei"));
  wahr(/Clip/.test(grundVon("kaputt-vorschau")), grundVon("kaputt-vorschau"));
  wahr(/Dateityp/.test(grundVon("kaputt-art")), grundVon("kaputt-art"));
});
test("Paket-Prüfung: Verknüpfung (Symlink) auf eine fremde Datei wird nicht als Datei zugelassen", () => {
  paketAnlegen("2026-12-18-link", (p) => ({ ...p, id: "2026-12-18-link", dateien: [{ name: "bild-2.jpg", art: "bild" }] }), {});
  try { symlinkSync(join(social, "nebenbei.txt"), join(social, "2026-12-18-link", "bild-2.jpg")); } catch { return; }   // Windows ohne Rechte: nicht prüfbar
  wahr(!paketeLesen(social).pakete.some((p) => p.id === "2026-12-18-link"), "Symlink abgewiesen");
});
test("Paket-Prüfung: zu große Datei und zu großes Paket (Grenzen herabgesetzt) werden abgewiesen, Gegenprobe mit Standardgrenzen", () => {
  wahr(idsGut.includes("2026-12-20-v0.7.148"), "mit Standardgrenzen gut");
  const klein = paketeLesen(social, { ...SOCIAL_GRENZEN, datei: 2000 });
  wahr(!klein.pakete.some((p) => p.id === "2026-12-20-v0.7.148") && /zu groß/.test(klein.uebersprungen.find((u) => u.id === "2026-12-20-v0.7.148").grund), "Datei > Grenze");
  const eng = paketeLesen(social, { ...SOCIAL_GRENZEN, paket: 3000 });
  wahr(!eng.pakete.length || !eng.pakete.some((p) => p.id === "2026-12-20-v0.7.148"), "Paket > Grenze");
  const viele = paketeLesen(social, { ...SOCIAL_GRENZEN, dateien: 2 });
  wahr(!viele.pakete.some((p) => p.id === "2026-12-20-v0.7.148"), "zu viele Dateien");
});
test("Paket-Prüfung: Felder streng (Typen, Längen, Anlass, Zeit); direkter Aufruf", () => {
  const ok = JSON.parse(readFileSync(join(social, "2026-12-20-v0.7.148", "paket.json"), "utf8")), id = "2026-12-20-v0.7.148";
  wahr(paketPruefen(id, ok, social).paket, "Grundlage gültig");
  for (const [name, aend] of [["anlass", { anlass: "werbung" }], ["zeit", { zeit: "gestern" }], ["v", { v: 2 }], ["titel leer", { titel: "  " }], ["titel zu lang", { titel: "x".repeat(121) }],
    ["text zu lang", { texte: { de: "x".repeat(4001), en: "y" } }], ["text fehlt", { texte: { de: "x" } }], ["texte-Fremdfeld", { texte: { de: "x", en: "y", fr: "z" } }], ["version", { version: "../x" }], ["id Großbuchstaben", { id: "Abc" }]])
    wahr(!paketPruefen(id, { ...ok, ...aend }, social).paket, "abgewiesen: " + name);
  wahr(!paketPruefen(id, { ...ok, dateien: [{ ...ok.dateien[0], breite: -5 }] }, social).paket, "breite negativ");
  wahr(!paketPruefen(id, { ...ok, dateien: [{ ...ok.dateien[0], pfad: "/etc" }] }, social).paket, "Fremdfeld bei Datei");
  wahr(!paketPruefen(id, [], social).paket && !paketPruefen(id, null, social).paket, "kein Objekt");
});
test("Anlass „post“ (eigener Beitrag): wird angenommen, mit YouTube-Teil auch; unbekannte Anlässe (auch „Post“, „beitrag“, leer) werden abgelehnt; alte Anlässe release/rangliste bleiben gültig", () => {
  const ok = JSON.parse(readFileSync(join(social, "2026-12-20-v0.7.148", "paket.json"), "utf8")), id = "2026-12-20-v0.7.148";
  const post = paketPruefen(id, { ...ok, anlass: "post" }, social);
  wahr(post.paket && post.paket.anlass === "post", "post angenommen: " + post.grund);
  wahr(paketPruefen(id, { ...ok, anlass: "post", version: undefined }, social).paket, "post ohne Version");
  for (const a of ["Post", "beitrag", "", "release ", "werbung", null, 5]) wahr(!paketPruefen(id, { ...ok, anlass: a }, social).paket, "abgelehnt: " + JSON.stringify(a));
  gleich(paketPruefen(id, { ...ok, anlass: "post", x: 1 }, social).grund.startsWith("unbekanntes Feld"), true, "Fremdfeld bleibt verboten");
  wahr(/release, rangliste oder post/.test(paketPruefen(id, { ...ok, anlass: "x" }, social).grund), "Meldung nennt die erlaubten Anlässe");
  wahr(paketPruefen(id, ok, social).paket.anlass === "release", "Release unverändert");
  wahr(paketPruefen("2026-12-21-rangliste-kw52", JSON.parse(readFileSync(join(social, "2026-12-21-rangliste-kw52", "paket.json"), "utf8")), social).paket.anlass === "rangliste", "Rangliste unverändert");
  wahr(paketeLesen(social).pakete.some((p) => p.anlass === "release") && paketeLesen(social).pakete.some((p) => p.anlass === "rangliste"), "vorhandene Pakete werden weiter gelesen");
});
test("Reihenfolge: neueste zuerst (nach Zeit), Zeitzone wird beachtet", () => {
  gleich(idsGut[0], "2026-12-21-rangliste-kw52"); gleich(idsGut[idsGut.length - 1], "2026-12-10-aelter");
});

// ---- ZIP ----
// Eigener, unabhängiger CRC und Leser für das Zentralverzeichnis
const crcTab = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crcAnders = (b) => { let c = 0xFFFFFFFF; for (const x of b) c = crcTab[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipLesen(z) {
  let e = z.length - 22; while (e >= 0 && z.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error("kein Zentralverzeichnis-Ende");
  const n = z.readUInt16LE(e + 10), zgroesse = z.readUInt32LE(e + 12), zpos = z.readUInt32LE(e + 16);
  if (zpos + zgroesse !== e) throw new Error("Zentralverzeichnis passt nicht zur Länge");
  const aus = []; let p = zpos;
  for (let i = 0; i < n; i++) {
    if (z.readUInt32LE(p) !== 0x02014b50) throw new Error("Zentralverzeichnis-Eintrag kaputt");
    const methode = z.readUInt16LE(p + 10), crc = z.readUInt32LE(p + 16), gz = z.readUInt32LE(p + 20), gu = z.readUInt32LE(p + 24), nl = z.readUInt16LE(p + 28), el = z.readUInt16LE(p + 30), kl = z.readUInt16LE(p + 32), lp = z.readUInt32LE(p + 42);
    const name = z.slice(p + 46, p + 46 + nl).toString("utf8");
    if (z.readUInt32LE(lp) !== 0x04034b50) throw new Error("lokaler Kopf kaputt: " + name);
    const lnl = z.readUInt16LE(lp + 26), lel = z.readUInt16LE(lp + 28), ds = lp + 30 + lnl + lel, daten = z.slice(ds, ds + gz);
    aus.push({ name, methode, crc, gz, gu, daten, crcOk: crcAnders(daten) === crc && z.readUInt32LE(lp + 14) === crc });
    p += 46 + nl + el + kl;
  }
  return aus;
}
const paket1 = gesamt.pakete.find((p) => p.id === "2026-12-20-v0.7.148");
const zip1 = await zipBauen(paket1, social);
test("ZIP: Zentralverzeichnis lesbar, Namen/Größen stimmen, CRC stimmt (unabhängig nachgerechnet), ohne Kompression", () => {
  const e = zipLesen(zip1);
  gleich(e.map((x) => x.name), ["clip-1.mp4", "bild-1.jpg", "text-de.txt", "text-en.txt"], "Clips und Bilder + Texte, ohne Vorschaubild");
  wahr(e.every((x) => x.crcOk && x.methode === 0 && x.gz === x.gu), "CRC und Größen");
  wahr(e[0].daten.equals(MP4) && e[1].daten.equals(JPG), "Inhalt gleich dem Original");
  wahr(e[2].daten.toString("utf8").includes("Neu: die Einführung 🔥"), "Text in UTF-8");
});
test("ZIP: crc32 stimmt mit dem Prüfwert (123456789 → CBF43926), leere Eingabe, und die Gegenprobe (kaputtes Byte) fällt auf", () => {
  gleich(crc32(Buffer.from("123456789")), 0xCBF43926); gleich(crc32(Buffer.alloc(0)), 0);
  const z = Buffer.from(zip1); const e0 = zipLesen(z)[0]; z[z.indexOf(e0.daten)] ^= 1;
  wahr(!zipLesen(z)[0].crcOk, "geändertes Byte → CRC passt nicht mehr");
  const klein = zipAusEintraegen([{ name: "a.txt", daten: Buffer.from("x") }]);
  gleich(zipLesen(klein).map((x) => [x.name, x.crcOk]), [["a.txt", true]]);
});

// ---- HTTP ----
adminAnlegen(A, "chef", "sehr-geheimes-pw-1");
{ const a = A.admins(); a.chef.totp = "ABCDEFGH"; A.adminsSchreiben(a); }
const token = "admin-token-social", cookie = "skaldenfeld_admin=" + token;
A.sitzungenSchreiben({ [createHash("sha256").update(token).digest("hex")]: { name: "chef", bis: Date.now() + 3600e3 } });
const bremse = museBremse();
const soc = socialHandler(A, { ordner: social, bremse });
const admin = adminHandler(K, A, { wurzel, sicher: false, social: soc });
const server = createServer(async (req, res) => { try { if (await admin(req, res)) return; if (await soc.muse(req, res)) return; res.writeHead(404).end("?"); } catch { res.writeHead(500).end("x"); } });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;
let ipZaehler = 0;
const hole = (pfad, { methode = "GET", mitCookie = false, body, kopf = {}, ip } = {}) => new Promise((ok, nein) => {
  const roh = body === undefined ? null : JSON.stringify(body);
  const r = request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: { Host: "localhost:" + port, ...(ip || !pfad.startsWith("/admin/") ? { "X-Forwarded-For": ip || "10.0.0." + (++ipZaehler % 200 + 1) } : {}), ...(mitCookie ? { Cookie: cookie } : {}),
    ...(methode === "POST" ? { "X-Skaldenfeld": "1", "Content-Type": "application/json" } : {}), ...kopf } },
  (res) => { const t = []; res.on("data", (c) => t.push(c)); res.on("end", () => { const buf = Buffer.concat(t), s = buf.toString("utf8"); let daten = null; try { daten = JSON.parse(s); } catch { /* kein JSON */ } ok({ code: res.statusCode, kopf: res.headers, buf, text: s, daten }); }); });
  r.on("error", nein); r.end(roh);
});
const adm = (weg, o = {}) => hole("/admin/api/social" + weg, { mitCookie: true, ...o });
const ID1 = "2026-12-20-v0.7.148", ID2 = "2026-12-21-rangliste-kw52";

// Admin: Ansicht, Datei, ZIP, 401
const a1 = await adm(""), a1ohne = await hole("/admin/api/social");
const d1 = await adm("/datei?id=" + ID1 + "&name=bild-1.jpg"), d1ohne = await hole("/admin/api/social/datei?id=" + ID1 + "&name=bild-1.jpg");
const dp = await adm("/datei?id=" + ID1 + "&name=paket.json"), dg = await adm("/datei?id=2026-12-19-fremd&name=geheim.jpg"), dpf = await adm("/datei?id=" + ID1 + "&name=" + encodeURIComponent("../2026-12-10-aelter/bild-1.jpg")), dpf2 = await adm("/datei?id=" + encodeURIComponent("../social/" + ID1) + "&name=bild-1.jpg");
const dk = await adm("/datei?id=kaputt-fehlt&name=gibts-nicht.jpg"), dl = await adm("/datei?id=" + ID1 + "&name=bild-1.jpg&dl=1");
const z1 = await adm("/zip?id=" + ID1), z1ohne = await hole("/admin/api/social/zip?id=" + ID1), zx = await adm("/zip?id=gibts-nicht"), zk = await adm("/zip?id=kaputt-json");
test("Admin: GET social liefert Pakete (neueste zuerst) mit Stand und Status, dazu die übersprungenen mit Grund und den Muse-Status", () => {
  gleich(a1.code, 200);
  gleich(a1.daten.pakete.map((p) => p.id), idsGut);
  wahr(a1.daten.pakete.every((p) => p.status === "neu" && !Object.keys(p.stand).length), "alle neu");
  gleich([a1.daten.neu, a1.daten.muse], [4, { gesetzt: false, an: false, erstellt: null }]);
  wahr(a1.daten.uebersprungen.length >= 12 && a1.daten.uebersprungen.every((u) => u.id && u.grund), "übersprungene genannt");
  wahr(a1.daten.pakete[1].dateien.some((d) => d.name === "clip-1.mp4" && d.art === "clip" && d.dauer_s === 18), "Dateien mit Angaben");
});
test("Admin: ohne Anmeldung 401 auf allen Social-Wegen (Gegenprobe: mit Anmeldung 200)", () => {
  gleich([a1ohne.code, d1ohne.code, z1ohne.code], [401, 401, 401]);
  gleich([a1.code, d1.code, z1.code], [200, 200, 200]);
});
test("Admin: Einzeldatei mit richtigem Content-Type, inline bzw. als Download, nur Dateien aus „dateien“", () => {
  gleich([d1.code, d1.kopf["content-type"], d1.kopf["content-disposition"], d1.kopf["accept-ranges"]], [200, "image/jpeg", 'inline; filename="bild-1.jpg"', "bytes"]);
  wahr(d1.buf.equals(JPG), "Inhalt");
  gleich(dl.kopf["content-disposition"], 'attachment; filename="bild-1.jpg"');
  gleich([dp.code, dg.code, dpf.code, dpf2.code, dk.code], [404, 404, 404, 404, 404], "paket.json, fremde Datei, ../, Pfad in id, Datei eines kaputten Pakets");
  wahr(!dg.text.includes("GEHEIMER-INHALT"), "fremde Datei nie ausgeliefert");
});
test("Admin: ZIP-Download mit Dateiname skaldenfeld-<id>.zip, gültigem Inhalt; unbekanntes oder kaputtes Paket 404", () => {
  gleich([z1.code, z1.kopf["content-type"], z1.kopf["content-disposition"], Number(z1.kopf["content-length"])], [200, "application/zip", 'attachment; filename="skaldenfeld-' + ID1 + '.zip"', z1.buf.length]);
  gleich(zipLesen(z1.buf).map((x) => [x.name, x.crcOk]), [["clip-1.mp4", true], ["bild-1.jpg", true], ["text-de.txt", true], ["text-en.txt", true]]);
  gleich([zx.code, zk.code], [404, 404]);
});

// Range (Safari braucht 206)
const r0 = await adm("/datei?id=" + ID1 + "&name=clip-1.mp4"), r1 = await adm("/datei?id=" + ID1 + "&name=clip-1.mp4", { kopf: { Range: "bytes=0-99" } });
const r2 = await adm("/datei?id=" + ID1 + "&name=clip-1.mp4", { kopf: { Range: "bytes=2900-" } }), r3 = await adm("/datei?id=" + ID1 + "&name=clip-1.mp4", { kopf: { Range: "bytes=-50" } });
const r4 = await adm("/datei?id=" + ID1 + "&name=clip-1.mp4", { kopf: { Range: "bytes=5000-6000" } }), r5 = await adm("/datei?id=" + ID1 + "&name=clip-1.mp4", { kopf: { Range: "bytes=abc" } });
const r6 = await adm("/datei?id=" + ID1 + "&name=clip-1.mp4", { kopf: { Range: "bytes=0-0" } }), r7 = await adm("/datei?id=" + ID1 + "&name=clip-1.mp4", { kopf: { Range: "bytes=2990-99999" } });
test("Range: ohne Range 200 mit Accept-Ranges; bytes=a-b, a-, -n liefern 206 mit richtigem Content-Range und Inhalt", () => {
  gleich([r0.code, r0.kopf["content-type"], r0.kopf["accept-ranges"], r0.buf.length], [200, "video/mp4", "bytes", 3000]);
  gleich([r1.code, r1.kopf["content-range"], r1.buf.length, r1.buf.equals(MP4.slice(0, 100))], [206, "bytes 0-99/3000", 100, true]);
  gleich([r2.code, r2.kopf["content-range"], r2.buf.equals(MP4.slice(2900))], [206, "bytes 2900-2999/3000", true]);
  gleich([r3.code, r3.kopf["content-range"], r3.buf.equals(MP4.slice(2950))], [206, "bytes 2950-2999/3000", true]);
  gleich([r6.code, r6.buf.length, r7.code, r7.kopf["content-range"]], [206, 1, 206, "bytes 2990-2999/3000"], "ein Byte; Ende über die Datei hinaus wird gekappt");
});
test("Range: außerhalb der Datei und Unsinn → 416 mit Content-Range */Größe (Gegenprobe: gültige Range bleibt 206)", () => {
  gleich([r4.code, r4.kopf["content-range"], r5.code], [416, "bytes */3000", 416]);
  gleich(r1.code, 206);
  gleich([rangeLesen("bytes=5-3", 10), rangeLesen("bytes=-", 10), rangeLesen("bytes=-0", 10), rangeLesen(undefined, 10), rangeLesen("bytes=0-1,5-6", 10)], ["falsch", "falsch", "falsch", null, "falsch"]);
});

// Gepostet-Stand (Admin)
const g1 = await adm("/gepostet", { methode: "POST", body: { id: ID1, kanal: "tiktok", gepostet: true } });
const g2 = await adm("/gepostet", { methode: "POST", body: { id: ID1, kanal: "instagram", gepostet: true } });
const g3 = await adm("/gepostet", { methode: "POST", body: { id: ID1, kanal: "instagram", gepostet: false } });
const gBad = [await adm("/gepostet", { methode: "POST", body: { id: ID1, kanal: "facebook", gepostet: true } }), await adm("/gepostet", { methode: "POST", body: { id: "gibts-nicht", kanal: "tiktok", gepostet: true } }),
  await adm("/gepostet", { methode: "POST", body: { id: "kaputt-json", kanal: "tiktok", gepostet: true } }), await adm("/gepostet", { methode: "POST", body: { id: ID1, kanal: "tiktok", gepostet: "ja" } }),
  await adm("/gepostet", { methode: "POST", body: { id: "__proto__", kanal: "tiktok", gepostet: true } })];
const gOhne = await hole("/admin/api/social/gepostet", { methode: "POST", body: { id: ID1, kanal: "tiktok", gepostet: true } });
const standDatei = () => JSON.parse(readFileSync(join(daten, "social-stand.json"), "utf8"));
test("Gepostet (Admin): Haken mit Zeit und Name des Admins, Status nur nach aktiven Kanälen (TikTok vorerst aus), Zähler, Abhaken wieder wegnehmbar", () => {
  gleich(g1.code, 200);
  gleich(g1.daten.kanaele, ["instagram", "youtube", "discord"], "Instagram, YouTube und Discord sind aktiv, TikTok nicht");
  gleich(g1.daten.pakete.find((x) => x.id === ID1).kanaele, ["instagram"], "dieses alte Paket hat keinen YouTube-Teil: für es zählt nur Instagram");
  const p = g1.daten.pakete.find((x) => x.id === ID1);
  gleich([p.status, Object.keys(p.stand), p.stand.tiktok.von, g1.daten.neu], ["neu", ["tiktok"], "chef", 4], "TikTok-Haken wird gespeichert, zählt aber nicht");
  wahr(Math.abs(Date.parse(p.stand.tiktok.zeit) - Date.now()) < 60e3, "Zeit ist jetzt");
  gleich(g2.daten.pakete.find((x) => x.id === ID1).status, "fertig");
  gleich([g3.daten.pakete.find((x) => x.id === ID1).status, Object.keys(g3.daten.pakete.find((x) => x.id === ID1).stand)], ["neu", ["tiktok"]], "Instagram wieder weg");
  gleich([paketStatus({ tiktok: {}, instagram: {} }, ["tiktok", "instagram"]), paketStatus({ tiktok: {} }, ["tiktok", "instagram"])], ["fertig", "halb"], "Gegenprobe: mit beiden Kanälen aktiv gibt es wieder „halb“");
  gleich(Object.keys(standDatei()[ID1]), ["tiktok"], "in social-stand.json");
});
test("Gepostet: ungültige Kanäle/Pakete/Werte, kaputtes Paket und __proto__ werden abgewiesen; ohne Anmeldung 401", () => {
  gleich(gBad.map((r) => r.code), [400, 404, 404, 400, 404]);
  gleich(gOhne.code, 401);
  wahr(!Object.keys(standDatei()).includes("__proto__") && !standDatei()["kaputt-json"], "nichts Falsches gespeichert");
});

// Zugang für Muse
const m0 = [await hole("/social/?k=irgendwas"), await hole("/social/"), await hole("/api/social?k=irgendwas"), await hole("/api/social")];
const mStatus0 = await adm("");
const s1 = await adm("/schluessel", { methode: "POST", body: {} }), schluessel1 = s1.daten.schluessel;
const link1 = (s1.daten.pfad || "").slice("/social/?k=".length);
const s1ohne = await hole("/admin/api/social/schluessel", { methode: "POST", body: {} });
const m1 = await hole("/social/?k=" + schluessel1), m1api = await hole("/api/social?k=" + schluessel1), m1falsch = await hole("/social/?k=" + schluessel1 + "x"), m1leer = await hole("/social/?k=");
const m1datei = await hole("/api/social/datei?k=" + schluessel1 + "&id=" + ID1 + "&name=clip-1.mp4", { kopf: { Range: "bytes=0-9" } }), m1zip = await hole("/api/social/zip?k=" + schluessel1 + "&id=" + ID1);
const m1dateiFalsch = await hole("/api/social/datei?k=falsch&id=" + ID1 + "&name=clip-1.mp4");
const m1fremd = await hole("/api/social/datei?k=" + schluessel1 + "&id=2026-12-19-fremd&name=geheim.jpg"), m1pj = await hole("/api/social/datei?k=" + schluessel1 + "&id=" + ID1 + "&name=paket.json");
const mStatus1 = await adm("");
const dateiInhalt = readFileSync(join(daten, "social-muse.json"), "utf8");
test("Muse: ohne Schlüssel gibt es 404 auf Seite und API (verrät nichts), auch bevor je einer erzeugt wurde", () => {
  gleich(m0.map((r) => r.code), [404, 404, 404, 404]);
  gleich(mStatus0.daten.muse.gesetzt, false);
  wahr(!/Social|Skaldenfeld/.test(m0[0].text), "keine Seitenreste");
});
test("Anzeige: Muse-Seite und Admin-Ansicht nennen einen eigenen Beitrag „Beitrag“ (nicht „Release“/„Rangliste“); Release und Rangliste zeigen sich wie bisher", () => {
  wahr(m1.text.includes('p.anlass==="post"?"Beitrag"') && m1.text.includes('"Release"+(p.version?" v"+esc(p.version)') && m1.text.includes(':"Rangliste")'), "Muse-Seite");
  const js = readFileSync(join(wurzel, "admin", "admin.js"), "utf8");
  gleich(js.split('p.anlass === "post" ? "Beitrag" : "Wochen-Rangliste"').length - 1, 2, "Admin: Nächstes und Vergangenes");
  wahr(js.includes('"Release" + (p.version ? " v" + p.version : "")') && js.includes('(p.version ? "v" + p.version : "Release")'), "Admin: Release unverändert");
});
test("Muse-Schlüssel: Erzeugen gibt den Link einmal zurück (≥ 32 Zeichen); die Ansicht danach nie wieder; auf Platte nur die Prüfsumme", () => {
  gleich([s1.code, s1ohne.code], [200, 401]);
  wahr(schluessel1.length >= 32 && link1 === schluessel1 && s1.daten.an === true, "Schlüssel und Pfad");
  gleich(mStatus1.daten.muse.an, true);
  wahr(!mStatus1.text.includes(schluessel1), "GET social enthält den Schlüssel nicht");
  wahr(!dateiInhalt.includes(schluessel1), "Schlüssel nicht im Klartext gespeichert");
  gleich(JSON.parse(dateiInhalt).hash, createHash("sha256").update(schluessel1).digest("hex"));
});
test("Muse: mit richtigem Schlüssel Seite (noindex, kein Cache) und API; falscher/leerer/verlängerter Schlüssel 404", () => {
  gleich([m1.code, m1api.code, m1falsch.code, m1leer.code], [200, 200, 404, 404]);
  wahr(/noindex/.test(m1.kopf["x-robots-tag"]) && /noindex/.test(m1.text) && /no-store/.test(m1.kopf["cache-control"]) && /frame-ancestors 'none'/.test(m1.kopf["content-security-policy"]), "Kopfzeilen");
  wahr(/Skaldenfeld Social/.test(m1.text) && m1.kopf["content-type"].startsWith("text/html"), "Seite");
  gleich(m1api.daten.pakete.map((p) => p.id), idsGut, "gleiche Pakete, neueste zuerst");
  wahr(!("muse" in m1api.daten) && !("uebersprungen" in m1api.daten), "Muse sieht keine Admin-Angaben");
  gleich([m1dateiFalsch.code], [404]);
});
test("Muse: Datei mit Range (206) und ZIP gehen mit Schlüssel; fremde Datei und paket.json nicht", () => {
  gleich([m1datei.code, m1datei.kopf["content-range"], m1datei.buf.equals(MP4.slice(0, 10))], [206, "bytes 0-9/3000", true]);
  gleich(zipLesen(m1zip.buf).map((x) => x.crcOk), [true, true, true, true]);
  gleich([m1fremd.code, m1pj.code], [404, 404]);
});
// Gepostet durch Muse
const mg = await hole("/api/social/gepostet?k=" + schluessel1, { methode: "POST", body: { id: ID2, kanal: "instagram", gepostet: true } });
const mgFalsch = await hole("/api/social/gepostet?k=nein", { methode: "POST", body: { id: ID2, kanal: "tiktok", gepostet: true } });
const mgOhneKopf = await hole("/api/social/gepostet?k=" + schluessel1, { methode: "POST", body: { id: ID2, kanal: "tiktok", gepostet: true }, kopf: { "X-Skaldenfeld": "" } });
const mgBad = await hole("/api/social/gepostet?k=" + schluessel1, { methode: "POST", body: { id: "gibts-nicht", kanal: "tiktok", gepostet: true } });
const mgAb = await hole("/api/social/gepostet?k=" + schluessel1, { methode: "POST", body: { id: ID2, kanal: "instagram", gepostet: false } });
const mg2 = await hole("/api/social/gepostet?k=" + schluessel1, { methode: "POST", body: { id: ID2, kanal: "tiktok", gepostet: true } });
const aNach = await adm("");
test("Gepostet (Muse): Haken mit „Muse“ und Zeit; falscher Schlüssel 404, ohne Kopf 403, unbekanntes Paket 404; Abhaken geht; Admin sieht es", () => {
  gleich(mg.code, 200); gleich(mg.daten.pakete.find((p) => p.id === ID2).stand.instagram.von, "Muse");
  wahr(Math.abs(Date.parse(mg.daten.pakete.find((p) => p.id === ID2).stand.instagram.zeit) - Date.now()) < 60e3, "Zeit");
  gleich([mgFalsch.code, mgOhneKopf.code, mgBad.code], [404, 403, 404]);
  gleich(Object.keys(mgAb.daten.pakete.find((p) => p.id === ID2).stand), [], "Abhaken geht");
  gleich(aNach.daten.pakete.find((p) => p.id === ID2).stand.tiktok.von, "Muse", "Admin sieht den Haken von Muse");
  gleich(aNach.daten.pakete.find((p) => p.id === ID1).stand.tiktok.von, "chef", "und den von sich selbst");
  wahr(mg2.code === 200, "tiktok");
});

// Muse kommt nicht an Admin-Daten
const mAdmin = [await hole("/admin/api/uebersicht?k=" + schluessel1), await hole("/admin/api/social?k=" + schluessel1), await hole("/admin/api/spieler?k=" + schluessel1), await hole("/admin/api/extern?k=" + schluessel1),
  await hole("/admin/api/social/zip?k=" + schluessel1 + "&id=" + ID1), await hole("/admin/api/social/schluessel", { methode: "POST", body: {}, kopf: { Cookie: "skaldenfeld_admin=" + schluessel1 } }),
  await hole("/admin/api/social/gepostet?k=" + schluessel1, { methode: "POST", body: { id: ID1, kanal: "tiktok", gepostet: true } })];
const mMehr = [await hole("/api/social/schluessel?k=" + schluessel1, { methode: "POST", body: {} }), await hole("/api/social/schluessel/aus?k=" + schluessel1, { methode: "POST", body: {} }), await hole("/api/social/uebersicht?k=" + schluessel1),
  await hole("/api/extern/meldung?k=" + schluessel1), await hole("/api/social/datei?k=" + schluessel1 + "&id=" + encodeURIComponent("../daten") + "&name=admins.json"), await hole("/social/admins.json?k=" + schluessel1)];
test("Muse kommt nicht an Admin-Wege: Schlüssel im Link zählt dort nicht (401), Social-Schlüsselwege gibt es für Muse nicht (404)", () => {
  gleich(mAdmin.map((r) => r.code), [401, 401, 401, 401, 401, 401, 401]);
  wahr(mMehr.slice(0, 3).every((r) => r.code === 404), "keine Schlüssel-/Admin-Wege über /api/social: " + mMehr.map((r) => r.code));
  wahr(mMehr[4].code === 404 && mMehr[5].code === 404, "kein Pfad aus dem Ordner heraus");
  wahr(!mAdmin.some((r) => /chef|totp|passwort/i.test(r.text)), "keine Admin-Daten in den Antworten");
});

// Neu erzeugen / ausschalten
const s2 = await adm("/schluessel", { methode: "POST", body: {} }), schluessel2 = s2.daten.schluessel;
const alt = await hole("/social/?k=" + schluessel1), altApi = await hole("/api/social?k=" + schluessel1), neu = await hole("/social/?k=" + schluessel2), neuApi = await hole("/api/social?k=" + schluessel2);
const aus = await adm("/schluessel/aus", { methode: "POST", body: {} }), nachAus = await hole("/social/?k=" + schluessel2), nachAusApi = await hole("/api/social?k=" + schluessel2);
const ausOhne = await hole("/admin/api/social/schluessel/aus", { methode: "POST", body: {} }), aStatus = await adm("");
test("Muse-Schlüssel neu erzeugen macht den alten sofort ungültig (404); der neue geht; Ausschalten sperrt auch den neuen", () => {
  wahr(schluessel1 !== schluessel2, "anderer Schlüssel");
  gleich([alt.code, altApi.code, neu.code, neuApi.code], [404, 404, 200, 200]);
  gleich([aus.code, aus.daten.an, aus.daten.gesetzt], [200, false, true]);
  gleich([nachAus.code, nachAusApi.code], [404, 404], "ausgeschaltet = nicht erreichbar, verrät nichts");
  gleich(ausOhne.code, 401);
  wahr(!aStatus.text.includes(schluessel2) && !aus.text.includes(schluessel2), "Schlüssel taucht nie wieder auf");
});

// Bremse gegen Raten
const s3 = await adm("/schluessel", { methode: "POST", body: {} }), schluessel3 = s3.daten.schluessel;
const ratenIp = "203.0.113.77", ratenCodes = [];
for (let i = 0; i < MUSE_FEHLVERSUCHE_PRO_STUNDE + 2; i++) ratenCodes.push((await hole("/social/?k=falsch" + i, { ip: ratenIp })).code);
const gesperrtRichtig = await hole("/social/?k=" + schluessel3, { ip: ratenIp }), andereIp = await hole("/social/?k=" + schluessel3, { ip: "203.0.113.78" });
let uhr = 0; const b2 = museBremse(() => uhr);
for (let i = 0; i < MUSE_FEHLVERSUCHE_PRO_STUNDE; i++) b2.fehlversuch("x");
const gesperrtVorher = b2.gesperrt("x"); uhr = 3600e3 + 1; const gesperrtNachher = b2.gesperrt("x");
test("Bremse: nach 20 Fehlversuchen je Adresse und Stunde 429 (auch mit richtigem Schlüssel), andere Adresse unberührt, nach einer Stunde wieder frei", () => {
  gleich(ratenCodes.slice(0, MUSE_FEHLVERSUCHE_PRO_STUNDE), new Array(MUSE_FEHLVERSUCHE_PRO_STUNDE).fill(404), "bis dahin 404");
  gleich(ratenCodes.slice(MUSE_FEHLVERSUCHE_PRO_STUNDE), [429, 429]);
  gleich([gesperrtRichtig.code, andereIp.code], [429, 200]);
  gleich([gesperrtVorher, gesperrtNachher], [true, false]);
});

// keine Geheimnisse
const alleAntworten = [a1, d1, z1, m1api, mg, aNach, aStatus].map((r) => r.text).join("\n") + [a1, aNach].map((r) => JSON.stringify(r.kopf)).join("");
test("Keine Geheimnisse in Antworten: weder Pfade, Datenordner, Prüfsumme, Admin-Token noch Schlüssel; Fehlerantworten ohne Pfad", () => {
  const hash = JSON.parse(readFileSync(join(daten, "social-muse.json"), "utf8")).hash;
  for (const verboten of [ordner, tmpdir(), "kontodaten", "admin-token-social", schluessel1, schluessel2, schluessel3, hash, "sehr-geheimes", "ABCDEFGH", "GEHEIMER-INHALT"])
    wahr(!alleAntworten.includes(verboten) && !dpf.text.includes(verboten) && !m1fremd.text.includes(verboten), "enthält: " + String(verboten).slice(0, 12));
  wahr(!m1api.text.includes(social.replace(/\\/g, "\\\\")), "Social-Ordner nicht genannt");
});

// ---- YouTube-Kanal (neuer Teil „youtube“ in paket.json) ----
const YT = () => ({ datei: "clip-1.mp4", titel: { de: "Einführung für neue Jarls #Shorts", en: "Introduction for new Jarls #Shorts" },
  beschreibung: { de: "Neu in Skaldenfeld: Einführung.\n\nKostenlos im Browser: https://spiel.skaldenfeld.com", en: "New in Skaldenfeld: introduction.\n\nFree in your browser: https://spiel.skaldenfeld.com" },
  tags: ["Skaldenfeld", "Indie Game", "Strategie", "Wikinger"], kommentar: { de: "Mehr im Discord", en: "More on Discord" } });
const YID = "2026-12-22-v0.7.169";
paketAnlegen(YID, (p) => ({ ...p, id: YID, zeit: "2026-12-22T12:00:00+01:00", titel: "Neu mit YouTube", youtube: YT() }));
mkdirSync(join(social, "x"), { recursive: true }); writeFileSync(join(social, "x", "clip-1.mp4"), MP4);   // „x“ hat kein paket.json: wird als kaputt übersprungen, gebraucht nur für paketPruefen
const ytBadP = (f) => paketPruefen("x", { v: 1, id: "x", anlass: "release", version: "1.0.0", zeit: "2026-12-22T12:00:00+01:00", titel: "T", texte: { de: "a", en: "b" },
  dateien: [{ name: "clip-1.mp4", art: "clip", breite: 1080, hoehe: 1920, dauer_s: 18 }], youtube: f(YT()) }, social);
test("YouTube: Paket mit youtube-Teil wird gelesen (normalisiert), alte Pakete ohne den Teil bleiben unverändert (kein youtube-Feld)", () => {
  const l = paketeLesen(social).pakete, y = l.find((p) => p.id === YID), alt = l.find((p) => p.id === ID1);
  wahr(y && y.youtube && y.youtube.datei === "clip-1.mp4" && y.youtube.tags.length === 4, "youtube gelesen");
  wahr(alt && !("youtube" in alt), "altes Paket hat kein youtube-Feld");
});
test("YouTube: ungültige Teile werden abgelehnt (Titel > 100, ohne #Shorts, mehrzeilig, kein Clip, unbekanntes Feld, Schlagwörter mit fremden Spielen usw.)", () => {
  const f = (f2) => (ytBadP(f2) || {}).grund || "";
  wahr(ytBadP((y) => y).paket, "Gegenprobe: gültig");
  wahr(f((y) => ({ ...y, titel: { ...y.titel, de: "x".repeat(95) + " #Shorts" } })).includes("titel"), "Titel 103 Zeichen");
  wahr(ytBadP((y) => ({ ...y, titel: { ...y.titel, de: "x".repeat(92) + " #Shorts" } })).paket, "genau 100 Zeichen geht");
  wahr(f((y) => ({ ...y, titel: { ...y.titel, en: "Ohne Kennzeichen" } })).includes("#Shorts"), "ohne #Shorts");
  wahr(f((y) => ({ ...y, titel: { ...y.titel, de: "Zwei\nZeilen #Shorts" } })).includes("mehrzeilig"), "mehrzeiliger Titel");
  wahr(f((y) => ({ ...y, datei: "bild-1.jpg" })).includes("keinen Clip"), "Datei ist kein Clip");
  wahr(f((y) => ({ ...y, datei: "gibts-nicht.mp4" })).includes("keinen Clip"), "Datei unbekannt");
  wahr(f((y) => ({ ...y, extra: 1 })).includes("unbekanntes Feld"), "unbekanntes Feld");
  wahr(f((y) => ({ ...y, tags: ["Skaldenfeld", "Northgard"] })).includes("anderes Spiel"), "Schlagwort mit fremdem Spiel");
  wahr(f((y) => ({ ...y, tags: ["Stronghold Crusader"] })).includes("anderes Spiel"), "Schlagwort mit fremdem Spiel (zwei Wörter)");
  wahr(f((y) => ({ ...y, tags: ["Rune-Scape".replace("-", "")] })).includes("anderes Spiel"), "RuneScape-Schreibweise");
  wahr(f((y) => ({ ...y, tags: ["#skaldenfeld"] })).includes("Schlagwort"), "# im Schlagwort");
  wahr(f((y) => ({ ...y, tags: ["a", "A"] })).includes("doppelt"), "doppelte Schlagwörter");
  wahr(f((y) => ({ ...y, tags: [] })).includes("tags"), "keine Schlagwörter");
  wahr(f((y) => ({ ...y, tags: new Array(16).fill(0).map((_, i) => "t" + i) })).includes("zu viele"), "16 Schlagwörter");
  wahr(f((y) => ({ ...y, tags: ["x".repeat(31)] })).includes("Schlagwort"), "Schlagwort 31 Zeichen");
  wahr(f((y) => ({ ...y, beschreibung: { de: "x", en: "" } })).includes("beschreibung"), "Beschreibung EN leer");
  wahr(f((y) => ({ ...y, beschreibung: { de: "x".repeat(4001), en: "y" } })).includes("beschreibung"), "Beschreibung zu lang");
  wahr(f((y) => ({ ...y, kommentar: { de: "x".repeat(501) } })).includes("kommentar"), "Kommentar zu lang");
  wahr(f(() => "text").includes("youtube"), "kein Objekt");
});
const ytClip = (clip) => paketPruefen("x", { v: 1, id: "x", anlass: "release", version: "1.0.0", zeit: "2026-12-22T12:00:00+01:00", titel: "T", texte: { de: "a", en: "b" }, dateien: [{ name: "clip-1.mp4", art: "clip", ...clip }], youtube: YT() }, social);
test("YouTube: Short höchstens 60 s und genau 1080x1920 (9:16); ohne gemessene Dauer abgelehnt", () => {
  wahr(ytClip({ breite: 1080, hoehe: 1920, dauer_s: 60 }).paket, "60 s gehen");
  wahr(ytClip({ breite: 1080, hoehe: 1920, dauer_s: 60.5 }).grund.includes("60"), "60,5 s zu lang");
  wahr(ytClip({ breite: 1080, hoehe: 1920 }).grund.includes("60"), "ohne dauer_s");
  wahr(ytClip({ breite: 1920, hoehe: 1080, dauer_s: 20 }).grund.includes("9:16"), "Querformat");
  wahr(ytClip({ dauer_s: 20 }).grund.includes("9:16"), "ohne Maße");
});
const ytVid = (yt = {}, clip = {}, bild = "bild") => paketPruefen("x", { v: 1, id: "x", anlass: "post", zeit: "2026-12-25T12:00:00+01:00", titel: "T", texte: { de: "a", en: "b" },
  dateien: [{ name: "clip-1.mp4", art: "clip", breite: 1920, hoehe: 1080, dauer_s: 70.7, ...clip }, { name: "thumb.jpg", art: bild }], youtube: { ...YT(), titel: { de: "Alpha-Trailer", en: "Alpha trailer" }, art: "video", vorschaubild: "thumb.jpg", ...yt } }, social);
writeFileSync(join(social, "x", "thumb.jpg"), MP4);
test("YouTube: normales Video (art „video“): 1920x1080, bis 10 min, ohne #Shorts, mit Vorschaubild; zählt nur für YouTube", () => {
  const p = ytVid().paket; wahr(p, ytVid().grund); gleich([p.youtube.art, p.youtube.vorschaubild], ["video", "thumb.jpg"]); gleich(kanaeleFuer(p), ["youtube"]);
  gleich(paketStatus({ youtube: {} }, kanaeleFuer(p)), "fertig", "ein Haken genügt");
  wahr(ytVid({ titel: { de: "T #Shorts", en: "T" } }).grund.includes("#Shorts"), "#Shorts im Titel");
  wahr(ytVid({}, { breite: 1080, hoehe: 1920 }).grund.includes("16:9"), "Hochformat"); wahr(ytVid({}, { dauer_s: 601 }).grund, "zu lang"); wahr(ytVid({}, { dauer_s: undefined }).grund.includes("600"), "ohne Dauer");
  wahr(ytVid({ vorschaubild: "fehlt.jpg" }).grund.includes("vorschaubild") && ytVid({ vorschaubild: "clip-1.mp4" }).grund.includes("vorschaubild"), "Vorschaubild muss ein Bild des Pakets sein");
  wahr(ytVid({ art: "film" }).grund.includes("art"), "unbekannte Art"); wahr(ytVid({ vorschaubild: undefined }).paket, "Vorschaubild ist freiwillig");
  wahr(ytBadP((y) => ({ ...y, vorschaubild: "clip-1.mp4" })).grund.includes("vorschaubild"), "Short hat kein Vorschaubild");
  const s = ytBadP((y) => ({ ...y, art: "short" })).paket; wahr(s && !("art" in s.youtube), "art short = wie bisher"); gleich(kanaeleFuer(s), ["instagram", "youtube"]);
});
const yA = await adm(""), yAlt = yA.daten.pakete.find((p) => p.id === ID1), yNeu = yA.daten.pakete.find((p) => p.id === YID);
const yI1 = await adm("/gepostet", { methode: "POST", body: { id: YID, kanal: "instagram", gepostet: true } });
const yY1 = await adm("/gepostet", { methode: "POST", body: { id: YID, kanal: "youtube", gepostet: true } });
const yY0 = await adm("/gepostet", { methode: "POST", body: { id: YID, kanal: "youtube", gepostet: false } });
const yAltI = await adm("/gepostet", { methode: "POST", body: { id: ID1, kanal: "instagram", gepostet: true } });
await adm("/gepostet", { methode: "POST", body: { id: ID1, kanal: "instagram", gepostet: false } });
const yNein = await adm("/gepostet", { methode: "POST", body: { id: ID1, kanal: "youtube", gepostet: true } });
test("YouTube Status: Paket mit YouTube-Teil braucht beide Haken (neu → halb → fertig), altes Paket zählt YouTube nicht", () => {
  gleich([yNeu.kanaele, yNeu.status, yAlt.kanaele, yAlt.status], [["instagram", "youtube"], "neu", ["instagram"], "neu"]);
  gleich(yI1.daten.pakete.find((p) => p.id === YID).status, "halb", "nur Instagram = halb");
  const py = yY1.daten.pakete.find((p) => p.id === YID);
  gleich([py.status, py.stand.youtube.von], ["fertig", "chef"]);
  gleich(yY1.daten.neu, yA.daten.neu - 1, "Zähler im Menü: ein Paket weniger „neu“");
  gleich(yY0.daten.pakete.find((p) => p.id === YID).status, "halb", "Haken weg = wieder halb");
  gleich(yAltI.daten.pakete.find((p) => p.id === ID1).status, "fertig", "altes Paket ist mit Instagram allein fertig (nie halb wegen YouTube)");
  gleich(yNein.code, 400, "YouTube-Haken bei einem Paket ohne YouTube-Teil wird abgelehnt");
  gleich(paketStatus({ youtube: {} }, ["instagram", "youtube"]), "halb");
});
const yZip = await hole("/admin/api/social/zip?id=" + YID, { mitCookie: true });
const yMuseApi = await hole("/api/social?k=" + schluessel3), yMuseSeite = await hole("/social/?k=" + schluessel3);
const yMuseHaken = await hole("/api/social/gepostet?k=" + schluessel3, { methode: "POST", body: { id: YID, kanal: "youtube", gepostet: true } });
const yMuseAlt = await hole("/api/social/gepostet?k=" + schluessel3, { methode: "POST", body: { id: ID1, kanal: "youtube", gepostet: true } });
const yMuseNicht = [await hole("/api/extern/social-status?k=" + schluessel3, { methode: "POST", body: {} }), await hole("/admin/api/social?k=" + schluessel3), await hole("/api/social/schluessel?k=" + schluessel3, { methode: "POST", body: {} }), await hole("/admin/api/social-status?k=" + schluessel3)];
test("YouTube Muse: sieht den youtube-Teil, kann den YouTube-Haken setzen (Name „Muse“), Paket ohne YouTube-Teil abgelehnt; Zugang bleibt auf Social beschränkt", () => {
  const p = yMuseApi.daten.pakete.find((x) => x.id === YID);
  gleich([yMuseApi.code, p.youtube.titel.de, p.kanaele], [200, "Einführung für neue Jarls #Shorts", ["instagram", "youtube"]]);
  wahr(yMuseSeite.text.includes("▶️ YouTube") && yMuseSeite.text.includes("'+W+' herunterladen") && yMuseSeite.text.includes("yt:tags"), "Muse-Seite zeigt YouTube");
  gleich([yMuseHaken.code, yMuseHaken.daten.pakete.find((x) => x.id === YID).stand.youtube.von, yMuseAlt.code], [200, "Muse", 400]);
  wahr(yMuseNicht.every((r) => r.code === 401 || r.code === 404 || r.code === 403 || r.code === 405), "Muse kommt nicht an Status-Schnittstelle, Admin oder Schlüsselwege: " + yMuseNicht.map((r) => r.code));
});
test("YouTube ZIP: youtube-de.txt und youtube-en.txt mit Titel, Beschreibung, Schlagwörtern, Kommentar; altes Paket ohne diese Dateien", () => {
  const e = zipLesen(yZip.buf);
  wahr(e.some((x) => x.name === "youtube-de.txt") && e.some((x) => x.name === "youtube-en.txt"), "Dateien: " + e.map((x) => x.name));
  const de = e.find((x) => x.name === "youtube-de.txt").daten.toString("utf8");
  wahr(de.includes("Einführung für neue Jarls #Shorts") && de.includes("Skaldenfeld, Indie Game") && de.includes("Mehr im Discord"), "Inhalt");
  gleich(zipLesen(zip1).map((x) => x.name).filter((n) => n.startsWith("youtube")), [], "altes Paket: keine YouTube-Dateien");
});

await new Promise((ok) => server.close(ok));
rmSync(ordner, { recursive: true, force: true });
