// Aufstieg im Freien Spiel: jedes Ziel ist auf jeder echten Karte erreichbar, Speichern/Laden, Einbau im Spiel
import { readFileSync } from "fs";
import { test, gleich, wahr } from "./pruef.js";
import { karteVorbereiten, KARTEN } from "../src/logik/freiesspiel.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import * as W from "../src/logik/wirtschaft.js";
import * as AF from "../src/logik/aufstieg.js";
import { FELDER, START, RAENGE } from "../src/logik/aufstiegdaten.js";
const lies = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8"), j = (p) => JSON.parse(lies("src/daten/" + p));
const D = j("gebaeude.json"), T = j("gebietsthemen.json"), E = j("einheiten.json");
console.log("Aufstieg, Ablauf (tests/aufstieg-ablauf.test.js):");
const start = (id, platz) => { const def = karteVorbereiten(j("karten/" + id + ".json"), { karte: id, platz, vorrat: "normal" }), karte = erzeugeKarte(def, T), z = W.neueWirtschaft(karte, def, D); return { def, karte, z }; };

test("Alle Felder frei = genau das, was „Alles offen“ auf jeder Karte erlaubt", () => {
  for (const k of KARTEN) {
    const soll = j("karten/" + k.id + ".json").freigeschaltet, ist = AF.freiAus(FELDER.map((f) => f.id)), s = (o) => Object.keys(o).sort().map((x) => x + o[x]).join();
    gleich(s(ist), s(soll), k.id);
  }
  for (const f of FELDER) for (const typ of Object.keys(f.gibt)) wahr(D.gebaeude[typ] || E.einheiten[typ], typ);
  for (const f of FELDER) wahr(f.name && f.name_en && f.nutzen && f.nutzen_en && (f.bild.gebaeude ? D.gebaeude[f.bild.gebaeude[0]] : E.einheiten[f.bild.einheit[0]]), f.id);
  for (const r of RAENGE) wahr(r.name_en && r.farben.length === 2);
});
test("Jedes Ziel ist auf jeder Karte und jedem Startplatz erreichbar (Gebiete, Erz, Hafen, Lagerplatz im jeweiligen Rang)", () => {
  for (const k of KARTEN) for (let platz = 0; platz < k.plaetze; platz++) {
    const { karte, z } = start(k.id, platz);
    AF.aufstiegStarten(z);
    for (const g of karte.gebiete) z.besitz[g.id] = "spieler";
    for (const f of FELDER) {
      const b = f.bedingung, p = AF.fortschritt(b, z, karte);
      if (b.art === "gebiete" || b.art === "merkmal") wahr(p.erfuellt, k.id + ": " + f.id);
      if (b.art === "gebiete") wahr(b.n < karte.gebiete.length, k.id + ": nicht die ganze Karte nötig");
      if (b.art === "lager") {
        wahr(T.ressourcen[b.ware], b.ware);
        // Lagerplatz aus Langhaus + zwei Lagerhäusern auf der Stufe, die beim Erreichen des Felds sicher frei ist
        const vor = FELDER.filter((x) => x.rang < f.rang).map((x) => x.id), frei = AF.freiAus(vor), platzJe = D.gebaeude.langhaus.stufen[frei.langhaus - 1].lager + 2 * D.gebaeude.lager.stufen[frei.lager - 1].lager;
        wahr(!W.istBegrenzt(D, b.ware) || platzJe >= b.n, k.id + ": " + f.id + " braucht " + b.n + " Platz, da sind " + platzJe);
      }
    }
  }
});
test("Zu Beginn ist nur der Anfang baubar, nach dem Freischalten mehr; Speichern und Laden behalten den Baum", () => {
  const { karte, z } = start("zwillingsufer", 0);
  AF.aufstiegStarten(z);
  gleich(z.freigeschaltet, START);
  const gid = karte.gebiete.find((g) => z.besitz[g.id] === "spieler").id, geht = () => W.bauMenueOptionen(karte, z, D, gid, 1).map((o) => o.typ);
  wahr(!geht().includes("kriegerhalle") && geht().includes("haus"), geht().join()); gleich(W.maxStufe(z, D, "hof"), 0);
  z.siedler = 8; gleich(AF.aufstiegTakt(z, karte), ["ackerbau"]); z.siedler = 6;
  wahr(AF.freischalten(z, karte, "ackerbau").ok, "einmal erreicht bleibt erreicht"); gleich(W.maxStufe(z, D, "hof"), 1);
  z.aufstieg.ziel.push("krieger"); wahr(AF.freischalten(z, karte, "krieger").ok && geht().includes("kriegerhalle"), geht().join());
  const neu = W.laden(W.speichern(z), karte); neu.freigeschaltet = { quatsch: 9 }; AF.aufstiegLaden(neu);
  gleich(neu.aufstieg, z.aufstieg); gleich(neu.freigeschaltet, z.freigeschaltet);
  const alt = start("zwillingsufer", 0).z, vor = JSON.stringify(alt); AF.aufstiegLaden(alt); gleich(JSON.stringify(alt), vor, "alter Stand ohne Aufstieg bleibt unberührt");
});
test("Hinweis bei gesperrter Stufe nennt das richtige Feld", () => {
  gleich([AF.fehlt("haus", 2).id, AF.fehlt("haus", 3).id, AF.fehlt("mine", 2).id, AF.fehlt("langhaus", 3).id, AF.fehlt("haus", 4)], ["steinbau", "meister", "stollen", "grosse_halle", null]);
});
test("Einbau: Knopf nur im Freien Spiel mit Aufstieg, Neustart legt den Baum neu an", () => {
  const h = lies("src/darstellung/heerfahrt.js"), html = lies("heerfahrt.html");
  wahr(html.includes('id="b-aufstieg"') && html.includes('id="aufstieg-knopf"'));
  wahr(h.includes("const an = !!(freiWahl && zustand.aufstieg)") && /zustand = neuerStand\(\);\r?\n    freiAnlegen\(\);/.test(h));
});
