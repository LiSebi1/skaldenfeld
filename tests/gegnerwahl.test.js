// Freies Spiel, „1 gegen 1“ im Kriegsrat: Bedienhilfen und Texte (src/logik/gegnerwahl.js)
import { test, gleich, wahr } from "./pruef.js";
import { neueAuswahl, auswahlPruefen, GEGNER_ARTEN, TEMPI } from "../src/logik/freiesspiel.js";
import { adresse, ausAdresse, waehleGegner, waehleKarte, waehlePlatz } from "../src/logik/kriegsrat.js";
import { ersterAngriffMin } from "../src/logik/gegner.js";
import { regeln } from "../src/logik/freiregeln.js";
import * as GW from "../src/logik/gegnerwahl.js";
import { spracheFestlegen } from "../src/sprache.js";

console.log("Gegner wählen, Kriegsrat (tests/gegnerwahl.test.js):");

const kamp = { missionen: { m5_gluttal: { sterne: 1 }, m10_eisriese: { sterne: 1 } } };
const L = {   // Lage der Startplätze wie in darstellung/kriegsrat.js
  zwillingsufer: [[0.2176, 0.4646], [0.7667, 0.5051]],
  dreibund: [[0.4683, 0.2857], [0.7095, 0.6461], [0.2651, 0.6351]],
  vierwinde: [[0.5102, 0.257], [0.8069, 0.5297], [0.5205, 0.776], [0.2136, 0.5121]]
};
const auf = (karte, platz) => waehlePlatz(waehleKarte(neueAuswahl(), karte, kamp), platz, kamp);
const raben = (a, platz, tempo = "gleich") => waehleGegner(a, { platz, fraktion: "raben", tempo }, kamp);

test("passenderPlatz: der am weitesten entfernte freie Platz, nie der eigene", () => {
  for (const [id, lagen] of Object.entries(L)) for (let i = 0; i < lagen.length; i++) { const p = GW.passenderPlatz(i, lagen); wahr(p !== i && p >= 0 && p < lagen.length, id + " " + i); }
  gleich(GW.passenderPlatz(0, L.zwillingsufer), 1);
  gleich([0, 1, 2].map((i) => GW.passenderPlatz(i, L.vierwinde)), [2, 3, 0], "gegenüber:"); gleich(GW.passenderPlatz(3, L.vierwinde), 1);
  gleich(GW.passenderPlatz(0, [[0.5, 0.5]]), null, "nur ein Platz");
});

test("1 gegen 1: ohne Vorgabe Rabenclan auf passendem Platz, Tempo wie du", () => {
  gleich(GW.setzeGegner(auf("dreibund", 1), {}, L.dreibund, kamp).gegner, { platz: 0, fraktion: "raben", tempo: "gleich" });
});

test("setzeGegner: umsetzen, Tempo ändern, eigener Platz wird umgangen", () => {
  const a = raben(auf("vierwinde", 0), 2, "schnell");
  gleich(GW.setzeGegner(a, { platz: 3 }, L.vierwinde, kamp).gegner, { platz: 3, fraktion: "raben", tempo: "schnell" });
  gleich(GW.setzeGegner(a, { tempo: "langsam" }, L.vierwinde, kamp).gegner, { platz: 2, fraktion: "raben", tempo: "langsam" });
  gleich(GW.setzeGegner(a, { platz: 0 }, L.vierwinde, kamp).gegner.platz, 2, "eigener Platz:");
  gleich(a.gegner, { platz: 2, fraktion: "raben", tempo: "schnell" }, "Eingabe unverändert:");
});

test("zieheUm: freier Platz, Tausch mit dem Gegner, friedlich", () => {
  const a = raben(auf("dreibund", 0), 1, "langsam");
  let n = GW.zieheUm(a, 2, kamp); gleich([n.platz, n.gegner.platz, n.gegner.tempo], [2, 1, "langsam"]);
  n = GW.zieheUm(a, 1, kamp); gleich([n.platz, n.gegner.platz, n.gegner.fraktion, n.gegner.tempo], [1, 0, "raben", "langsam"], "Tausch:");
  n = GW.zieheUm(auf("dreibund", 0), 2, kamp); gleich(n.platz, 2); wahr(!n.gegner, "bleibt friedlich");
});

test("wechsleKarte: der Gegner kommt mit und hat immer einen gültigen, eigenen Platz", () => {
  let n = GW.wechsleKarte(raben(auf("vierwinde", 3), 2, "schnell"), "zwillingsufer", L.zwillingsufer, kamp);
  gleich([n.karte, n.platz, n.gegner.platz, n.gegner.tempo], ["zwillingsufer", 0, 1, "schnell"]);
  n = GW.wechsleKarte(raben(auf("dreibund", 0), 1), "vierwinde", L.vierwinde, kamp); gleich([n.platz, n.gegner.platz], [0, 1], "Platz bleibt:");
  for (const von of Object.keys(L)) for (const nach of Object.keys(L)) for (let i = 0; i < L[von].length; i++) for (let j = 0; j < L[von].length; j++) if (i !== j) {
    n = GW.wechsleKarte(raben(auf(von, i), j), nach, L[nach], kamp); wahr(n.karte === nach && n.gegner && n.gegner.platz !== n.platz && n.gegner.platz < L[nach].length, [von, i, j, nach].join(" "));
  }
  const zu = raben(neueAuswahl(), 1); n = GW.wechsleKarte(zu, "vierwinde", L.vierwinde, { missionen: {} }); gleich([n.karte, n.gegner.platz], ["zwillingsufer", 1], "gesperrte Karte:");
  wahr(!GW.wechsleKarte(neueAuswahl(), "dreibund", L.dreibund, kamp).gegner, "friedlich bleibt friedlich");
});

test("gleicherGegner", () => {
  const g = { platz: 1, fraktion: "raben", tempo: "gleich" };
  wahr(GW.gleicherGegner(null, undefined) && GW.gleicherGegner(g, { ...g }), "gleich");
  for (const x of [null, { ...g, platz: 2 }, { ...g, fraktion: "frost" }, { ...g, tempo: "schnell" }]) wahr(!GW.gleicherGegner(g, x), JSON.stringify(x));
});

test("Texte: Satz nennt Karte, Startplatz, Vorräte und Gegner, deutsch und englisch", () => {
  const a = { karte: "dreibund", platz: 0, vorrat: "viel", bauen: "offen", gegner: { platz: 1, fraktion: "raben", tempo: "gleich" } }, b = { ...a, bauen: "aufstieg", vorrat: "normal", gegner: { ...a.gegner, fraktion: "frost" } };
  spracheFestlegen("de");
  gleich(GW.gegnerSatz(a), "Dreibund-Tal, Startplatz 1, viele Vorräte. Gegen den Rabenclan (Mittel) auf Platz 2.");
  gleich(GW.gegnerSatz(b), "Dreibund-Tal, Startplatz 1, normale Vorräte. Im Aufstieg gegen den Frost (Mittel) auf Platz 2.");
  gleich(GW.dorfSatz(b, b.gegner), "Dreibund-Tal: Dein Dorf im Aufstieg gegen den Frost (Mittel) steht schon hier."); gleich(GW.anfuehrer("frost"), "Nebelhauch"); gleich(GW.anfuehrer("raben"), "Hrafnkel");
  const de = GW.gegnerTexte();
  spracheFestlegen("en");
  gleich(GW.gegnerSatz(a), "Threefold Vale, start spot 1, plenty of supplies. Against the Raven Clan (Medium) on spot 2.");
  gleich(GW.gegnerSatz(b), "Threefold Vale, start spot 1, normal supplies. Rise against the Frost (Medium) on spot 2."); gleich(GW.anfuehrer("frost"), "Mistbreath");
  const en = GW.gegnerTexte();
  spracheFestlegen("de");
  for (const k of Object.keys(de)) if (typeof de[k] === "string") wahr(de[k] !== en[k], "nicht übersetzt: " + k);
  for (const v of TEMPI) wahr(de.tempo[v] && de.tempoU[v] && en.tempo[v] !== de.tempo[v] && en.tempoU[v] !== de.tempoU[v] && de.tempoU[v].includes(ersterAngriffMin(v) + " Minuten") && en.tempoU[v].includes(ersterAngriffMin(v) + " minutes"), "Tempo " + v);
});

test("Stärke heißt überall Leicht, Mittel, Hart; innen, in der Adresse und im Spielstand bleiben langsam, gleich, schnell", () => {
  const alles = () => { const x = GW.gegnerTexte(), a = { karte: "dreibund", platz: 0, vorrat: "normal", bauen: "offen" }; return [x.staerke, ...Object.values(x.tempo), ...TEMPI.map((v) => GW.gegnerSatz({ ...a, gegner: { platz: 1, fraktion: "raben", tempo: v } })), ...regeln().find((r) => r.id === "gegner").punkte].join(" "); };
  spracheFestlegen("de"); gleich([GW.gegnerTexte().staerke, TEMPI.map(GW.staerkeName)], ["Stärke", ["Leicht", "Mittel", "Hart"]]); wahr(/überrennen/.test(GW.gegnerTexte().tempoU.schnell)); wahr(!/„(Langsam|Schnell|Gleich|Wie du)“|Tempo/.test(alles()) && /„Leicht“.*„Hart“/.test(alles()), alles());
  spracheFestlegen("en"); gleich([GW.gegnerTexte().staerke, TEMPI.map(GW.staerkeName)], ["Strength", ["Easy", "Medium", "Hard"]]); wahr(/overrun/.test(GW.gegnerTexte().tempoU.schnell)); wahr(!/“(Slowly|Fast|Like you)”|pace/i.test(alles()) && /“Easy”.*“Hard”/.test(alles()), alles()); spracheFestlegen("de");
  gleich(TEMPI, ["langsam", "gleich", "schnell"]); wahr(adresse(raben(auf("dreibund", 0), 1)).endsWith("&gegner=raben-2-gleich"));
});

test("Frost ist noch gesperrt: in der Auswahl zu sehen, aber weder wählbar noch über die Adresse startbar", () => {
  wahr(GW.FRAKTIONEN.includes("frost") && !GW.spielbar("frost")); const a = neueAuswahl(), g = { platz: 1, fraktion: "frost", tempo: "gleich" };
  wahr(!waehleGegner(a, g, kamp).gegner && !GW.setzeGegner(a, g, L.zwillingsufer, kamp).gegner, "wählbar"); gleich([ausAdresse("?frei=zwillingsufer&platz=1&gegner=frost-2-gleich", kamp).gegner, auswahlPruefen({ ...a, gegner: g }, kamp).gegner], [null, null]);
});

test("Jede spielbare Fraktion steht in der Auswahl", () => { wahr(GEGNER_ARTEN.length > 0 && GEGNER_ARTEN.every((f) => GW.FRAKTIONEN.includes(f)), GEGNER_ARTEN.join()); });
