// Heerfahrt 2: der Frost erobert Gebiete (Vormarsch, Frostland, eingefrorene Gebäude, Zurückerobern)
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, gebietNachId } from "../src/logik/gebietskarte.js";
import { neueWirtschaft, wohnplaetze, setzeArbeiter } from "../src/logik/wirtschaft.js";
import { armeeAnlegen, armeeTakt, einheitErzeugen, lebend, verteidiger, frostKannBesetzen, istFrostland } from "../src/logik/armee.js";
import { kiAnlegen, kiTakt } from "../src/logik/ki.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const M = lies("../src/daten/karten/espenhain_tal.json");
const T = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json");
const E = lies("../src/daten/einheiten.json");
const K = erzeugeKarte(M, T);

// Frost-Vormarsch eingeschaltet, schnell; Rabenclan ruhig; keine eigenen Truppen (niemand wehrt ab)
function start(besetzen = true) {
  const z = neueWirtschaft(K, M, D);
  armeeAnlegen(K, z, E, T); kiAnlegen(K, z, D, E, T, M);
  z.ki.raben.naechsterAngriff = 1e9; z.ki.raben.naechsteErweiterung = 1e9;
  z.ki.frost.naechste = 1e9;   // keine Überfälle, nur Vormarsch
  z.ki.frost.cfg = { ...z.ki.frost.cfg, besetzen, besetzen_erste_s: 5, besetzen_abstand_s: 1e9, warnung_s: 3, besetzen_trupp: 4 };
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.seite !== "spieler");
  return z;
}
function lauf(z, sek) {
  const ev = [];
  for (let t = 0; t < sek - 1e-9; t += 0.1) ev.push(...armeeTakt(K, z, D, E, T, 0.1), ...kiTakt(K, z, D, E, T, 0.1));
  return ev;
}
const langhausGid = (z) => Object.keys(z.bebaut).find((gid) => z.bebaut[gid].some((b) => b?.typ === "langhaus"));

console.log("Frost erobert (Heerfahrt 2):");

test("Vormarsch besetzt ein angrenzendes Gebiet: es wird Frostland, die Eroberer bleiben als Wächter", () => {
  const z = start();
  const ev = lauf(z, 120);
  const v = ev.find((e) => e.art === "frostVormarsch");
  wahr(!!v, "Vormarsch gestartet: " + ev.filter((e) => /frost/i.test(e.art)).map((e) => e.art).join(","));
  wahr(ev.some((e) => e.art === "frostVormarschWarnung"), "vorher gewarnt");
  const b = ev.find((e) => e.art === "frostBesetzt");
  wahr(!!b, "besetzt: " + ev.filter((e) => /frost|eroberung/i.test(e.art)).map((e) => e.art + ":" + (e.gid || e.ziel)).join(","));
  gleich(b.gid, v.ziel, "das Ziel des Vormarschs");
  wahr(istFrostland(z, b.gid), "Frostland");
  gleich(z.besitz[b.gid], "neutral");
  wahr(verteidiger(z, b.gid).length >= 1, "Frost-Wächter im Gebiet: " + verteidiger(z, b.gid).length);
  wahr(!lebend(z).some((u) => u.rolle === "eroberer"), "kein Eroberer mehr unterwegs");
});

test("Dein Gebiet wird besetzt: Gebäude frieren ein (keine Wohnplätze, keine Arbeiter) – zurückerobert tauen sie auf", () => {
  const z = start();
  const lh = langhausGid(z);
  // ein Gebiet an der Frostgrenze dir geben (nicht das Langhaus-Gebiet) und ein Wohnhaus hineinstellen
  const ziel = K.gebiete.map((g) => g.id).find((gid) => { if (gid === lh || z.besitz[gid] !== "neutral" || verteidiger(z, gid).length) return false;
    const alt = z.besitz[gid]; z.besitz[gid] = "spieler"; const ok = frostKannBesetzen(K, z, gid); z.besitz[gid] = alt; return ok; });
  wahr(!!ziel, "es gibt ein Gebiet an der Frostgrenze");
  for (const g of K.gebiete) if (g.id !== ziel && g.id !== lh && z.besitz[g.id] === "neutral" && !verteidiger(z, g.id).length) z.besitz[g.id] = "gesperrt";   // nur dieses als Ziel
  z.besitz[ziel] = "spieler";
  z.bebaut[ziel][0] = { typ: "haus", stufe: 1, bau: null, arbeiter: 0, bezahlt: {}, lage: 0 };
  const wohnVorher = wohnplaetze(z, D);
  const ev = lauf(z, 150);
  const b = ev.find((e) => e.art === "frostBesetzt");
  wahr(!!b && b.gid === ziel && b.warDeins, "dein Gebiet besetzt: " + JSON.stringify(b));
  wahr(z.bebaut[ziel][0].eingefroren, "Wohnhaus eingefroren");
  wahr(wohnplaetze(z, D) < wohnVorher, "Wohnplätze weg: " + wohnVorher + " → " + wohnplaetze(z, D));
  gleich(setzeArbeiter(z, D, ziel, 0, 3), 0, "keine Arbeiter zuteilbar");
  // zurückerobern: Wächter besiegen, dann mit einem Krieger im Gebiet stehen
  for (const u of verteidiger(z, ziel)) u.lp = 0;
  armeeTakt(K, z, D, E, T, 0.1);
  const g = gebietNachId(K, ziel);
  einheitErzeugen(z, E, "krieger", { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 });
  // das Nachbargebiet muss deins sein (Grenze) – das Langhaus-Gebiet grenzt nicht unbedingt an: Nachbarn dir geben
  const nb = g.nachbarn.find((id) => z.besitz[id] !== "gegner" && !verteidiger(z, id).length && !istFrostland(z, id));
  wahr(!!nb, "ein freies Nachbargebiet");
  z.besitz[nb] = "spieler";   // (oben gesperrt, damit der Frost nur dieses Ziel hatte)
  const ev2 = lauf(z, 45);
  gleich(z.besitz[ziel], "spieler", "zurückerobert: " + ev2.filter((e) => /erobert|aufgetaut|eroberung/i.test(e.art)).map((e) => e.art).join(","));
  wahr(!z.bebaut[ziel][0].eingefroren, "aufgetaut");
  wahr(!istFrostland(z, ziel), "kein Frostland mehr");
  wahr(ev2.some((e) => e.art === "frostAufgetaut" && e.gebaeude === 1), "Meldung aufgetaut");
});

test("Das Langhaus-Gebiet ist nie Ziel des Vormarschs", () => {
  const z = start();
  gleich(frostKannBesetzen(K, z, langhausGid(z)), false);
});

test("Gluttal (M5): auch wenn Felsen das Frostland teilen, findet der Vormarsch einen Weg und besetzt", () => {
  const KA = lies("../src/daten/kampagne.json");
  const such = (o) => { if (o && typeof o === "object") { if (o.id === "m5_gluttal") return o; for (const v of Object.values(o)) { const x = such(v); if (x) return x; } } return null; };
  const mis = such(KA), M5 = lies("../src/daten/karten/" + mis.karte + ".json"), K5 = erzeugeKarte(M5, T);
  const z = neueWirtschaft(K5, M5, D);
  armeeAnlegen(K5, z, E, T); kiAnlegen(K5, z, D, E, T, M5, mis);
  z.ki.raben.naechsterAngriff = 1e9; z.ki.raben.naechsteErweiterung = 1e9; z.ki.frost.naechste = 1e9;
  z.ki.frost.cfg = { ...z.ki.frost.cfg, besetzen: true, besetzen_erste_s: 5, besetzen_abstand_s: 1e9, warnung_s: 3, besetzen_trupp: 4 };
  z.armee.einheiten = z.armee.einheiten.filter((u) => u.seite !== "spieler");
  const ev = [];
  for (let t = 0; t < 150; t += 0.1) ev.push(...armeeTakt(K5, z, D, E, T, 0.1), ...kiTakt(K5, z, D, E, T, 0.1));
  wahr(ev.some((e) => e.art === "frostVormarsch"), "Vormarsch gestartet");
  const b = ev.find((e) => e.art === "frostBesetzt");
  wahr(!!b && istFrostland(z, b.gid), "besetzt: " + ev.filter((e) => /frost/i.test(e.art)).map((e) => e.art + ":" + (e.gid || e.ziel || "")).join(","));
});

test("Ohne Einschalten (Heerfahrt 1) gibt es keinen Vormarsch", () => {
  const z = start(false);
  const ev = lauf(z, 300);
  gleich(ev.filter((e) => /frostVormarsch|frostBesetzt/.test(e.art)).length, 0);
  gleich((z.ki.frost.land || []).length, 0);
});
