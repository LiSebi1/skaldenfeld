// Bau-Menü (Wunsch 15.12.2026): nur, was an diesem Bauplatz wirklich geht – Einmaliges verschwindet, wenn es steht
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, bauMenueOptionen, baue , kannBauen } from "../src/logik/wirtschaft.js";
import { eignung } from "../src/logik/standort.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");

function allesMeins(kartenId) {
  const M = lies("../src/daten/karten/" + kartenId + ".json"), K = erzeugeKarte(M, T), z = neueWirtschaft(K, M, D);
  for (const g of K.gebiete) z.besitz[g.id] = "spieler";
  Object.assign(z.lager, { holz: 999, stein: 999, nahrung: 999, silber: 999 });
  return { K, z };
}
const typen = (K, z, gid, nr) => bauMenueOptionen(K, z, D, gid, nr, T).map((o) => o.typ);

console.log("Bau-Menü (nur, was hier geht):");

for (const kartenId of ["espenhain_tal", "nebelfjord"]) {
  test(kartenId + ": Mine nur mit Erz, Steinbruch nur mit Stein, Fischer nur mit Wasser, Hof nur auf Weideland – an jedem Bauplatz", () => {
    const { K, z } = allesMeins(kartenId);
    let geprueft = 0, mineDa = 0, fischerDa = 0;
    for (const g of K.gebiete) g.bauplaetze.forEach((_, nr) => {
      if (z.bebaut[g.id][nr]) return;
      if (g.bauplaetze[nr].kai) { gleich(typen(K, z, g.id, nr).filter((x) => x !== "handelsposten"), [], g.id + "/" + nr + " Kai: nur Handelsposten"); return; }
      const t = typen(K, z, g.id, nr), res = Object.keys(z.vorrat[g.id] || {});
      const erz = res.some((id) => /erz$/.test(id)), stein = res.includes("stein"), wasser = (eignung(K, g.id, nr, "fischer")?.anzahl || 0) >= D.gebaeude.fischer.umgebung.min;
      gleich(t.includes("mine"), erz, g.id + "/" + nr + " Mine (Erz: " + erz + ")");
      gleich(t.includes("steinmetz"), stein, g.id + "/" + nr + " Steinbruch (Stein: " + stein + ")");
      gleich(t.includes("fischer"), wasser, g.id + "/" + nr + " Fischer (Wasser: " + wasser + ")");
      gleich(t.includes("hof"), g.thema === "weide", g.id + "/" + nr + " Hof");
      wahr(!t.includes("langhaus"), "nie ein zweites Langhaus");
      geprueft++; if (erz) mineDa++; if (wasser) fischerDa++;
    });
    wahr(geprueft > 20 && mineDa > 0 && fischerDa > 0, "genug Plätze geprüft: " + geprueft + ", mit Mine " + mineDa + ", mit Fischer " + fischerDa);
  });
}

test("Schmiede und Handelsposten: sobald einer steht (auch im Bau), verschwinden sie aus allen Bau-Menüs", () => {
  const { K, z } = allesMeins("espenhain_tal");
  const frei = (gid) => z.bebaut[gid].findIndex((b) => !b);
  wahr(typen(K, z, "espenwald", frei("espenwald")).includes("schmiede"), "vorher da");
  wahr(baue(K, z, D, "espenwald", frei("espenwald"), "schmiede", T).ok, "Schmiede gebaut");
  for (const g of K.gebiete) { const nr = frei(g.id); if (nr >= 0) wahr(!typen(K, z, g.id, nr).includes("schmiede"), "keine zweite Schmiede in " + g.id); }
  // Handelsposten (nur am Kai, seit v0.7.96): im Hafenmarkt bauen, danach in keinem Bau-Menü mehr
  const H = allesMeins("nebelfjord"), kai = H.K.gebiete.find((g) => g.id === "hafenmarkt").bauplaetze.findIndex((q) => q.kai);
  H.z.lager.bronze = 5;   // Handelsposten kostet seit v0.7.85 auch Bronze
  wahr(typen(H.K, H.z, "hafenmarkt", kai).includes("handelsposten"), "am Kai im Menü");
  wahr(baue(H.K, H.z, D, "hafenmarkt", kai, "handelsposten", T).ok, "Handelsposten gebaut");
  for (const g of H.K.gebiete) g.bauplaetze.forEach((_, nr) => { if (!H.z.bebaut[g.id][nr]) wahr(!typen(H.K, H.z, g.id, nr).includes("handelsposten"), "kein zweiter Handelsposten: " + g.id + "/" + nr); });
});

test("Fehlen nur Rohstoffe, bleibt das Gebäude im Menü (grau, mit Grund)", () => {
  const { K, z } = allesMeins("espenhain_tal");
  z.lager = { holz: 0, stein: 0, nahrung: 0, silber: 0 };
  const o = bauMenueOptionen(K, z, D, "espenwald", z.bebaut.espenwald.findIndex((b) => !b), T).find((x) => x.typ === "haus");
  wahr(o && !o.ok && /Zu wenig/.test(o.grund), "Wohnhaus bleibt sichtbar: " + (o && o.grund));
});

// Wunsch 16.12.2026: Der Handelsposten braucht Metall – sonst ist M6 ohne Kampf zu lösen
test("Handelsposten braucht Metall: Stufe 1 Bronze, Stufe 2 Eisen, Stufe 3 Stahl (dazu Holz und Stein)", () => {
  const st = D.gebaeude.handelsposten.stufen.map((s) => s.kosten);
  gleich([st[0].bronze, st[1].eisen, st[2].stahl], [5, 5, 3]);
  const { K, z } = allesMeins("nebelfjord");
  const nr = K.gebiete.find((g) => g.id === "hafenmarkt").bauplaetze.findIndex((q) => q.kai);
  Object.assign(z.lager, { holz: 200, stein: 200, bronze: 0 });
  const ohne = kannBauen(K, z, D, "hafenmarkt", nr, "handelsposten", T);
  wahr(!ohne.ok && ohne.fehlt?.bronze === 5, "ohne Bronze nicht baubar: " + ohne.grund);
  z.lager.bronze = 5;
  wahr(kannBauen(K, z, D, "hafenmarkt", nr, "handelsposten", T).ok, "mit 5 Bronze baubar");
});

// Wunsch 17.12.2026: „Der Handelsposten soll generell nur auf bestimmten Plätzen möglich sein – wie bei M6 am Hafen.
// Den muss man erobern, sonst kann man nicht handeln (und nicht bauen).“ → nur auf einem Kai-Platz eines Hafen-Gebiets
test("Handelsposten nur am Kai: auf allen anderen Plätzen aller Karten nicht baubar (auch nicht im Menü)", () => {
  let kaiPlaetze = 0, andere = 0;
  for (const kartenId of ["espenhain_tal", "frostpass", "gluttal", "nebelfjord", "eiskueste"]) {
    const { K, z } = allesMeins(kartenId);
    Object.assign(z.lager, { bronze: 50 });
    for (const g of K.gebiete) g.bauplaetze.forEach((p, nr) => {
      if (z.bebaut[g.id][nr]) return;
      const r = kannBauen(K, z, D, g.id, nr, "handelsposten", T);
      if (p.kai) { kaiPlaetze++; wahr(r.ok, kartenId + " " + g.id + "/" + nr + " Kai: baubar (" + r.grund + ")"); }
      else { andere++; wahr(!r.ok && (r.ort || r.gesperrt), kartenId + " " + g.id + "/" + nr + ": kein Handelsposten abseits des Kais"); wahr(!typen(K, z, g.id, nr).includes("handelsposten"), kartenId + " " + g.id + "/" + nr + ": nicht im Menü"); }
    });
  }
  gleich(kaiPlaetze, 2, "Kais: Hafenmarkt (Nebelfjord) und Silberhafen (Eisküste)");
  wahr(andere > 100, "genug andere Plätze geprüft: " + andere);
  // gehört dir der Hafen nicht, geht es auch am Kai nicht
  const { K, z } = allesMeins("nebelfjord"); z.besitz.hafenmarkt = "neutral"; z.lager.bronze = 50;
  const kai = K.gebiete.find((g) => g.id === "hafenmarkt").bauplaetze.findIndex((q) => q.kai);
  wahr(!kannBauen(K, z, D, "hafenmarkt", kai, "handelsposten", T).ok, "ohne den Hafen zu besitzen: nicht baubar");
});
test("Missionen: Wo ein Handelsposten am Start steht, steht er am Kai", () => {
  const Kp = lies("../src/daten/kampagne.json");
  for (const h of Kp.heerfahrten) for (const m of h.missionen || []) for (const b of m.aendern?.start?.gebaeude || []) if (b.typ === "handelsposten") {
    const K = erzeugeKarte(lies("../src/daten/karten/" + m.karte + ".json"), T);
    wahr(!!K.gebiete.find((g) => g.id === b.gebiet)?.bauplaetze[b.platz]?.kai, m.id + ": Start-Handelsposten in " + b.gebiet + "/" + b.platz + " liegt am Kai");
  }
});
