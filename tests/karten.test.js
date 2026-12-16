// Prüft alle Missionskarten (Format, Zusammenhang, Bauplätze, Vorkommen, Wächter, Startlage).
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, pruefeKartenDef, BODEN } from "../src/logik/gebietskarte.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const THEMEN = lies("../src/daten/gebietsthemen.json");
const EINHEITEN = lies("../src/daten/einheiten.json").einheiten;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Boss-/Gegnergebiete, neben denen der Start nicht liegen darf, und Besonderheiten je Karte
const KARTEN = [
  { id: "espenhain_tal", boss: ["rabenfels"] },
  { id: "frostpass", boss: ["frostherz", "eisengrube"], ohneRaben: true, winter: true },
  { id: "gluttal", boss: ["schwarzwacht", "glutspalte"], siegelNurUeber: ["flammenhang", "erzschlund"] },
  { id: "nebelfjord", boss: ["rabenschanze", "eisfeld"] },
  { id: "eiskueste", boss: ["rabenwacht", "riesengrab", "eisfjord"] },
];

console.log("Missionskarten (Format und Aufbau):");

for (const K of KARTEN) {
  const DEF = lies("../src/daten/karten/" + K.id + ".json");
  const karte = erzeugeKarte(DEF, THEMEN);
  const I = (x, y) => y * karte.breite + x;
  const begehbar = (k, x, y) => !!THEMEN.boeden[BODEN[karte.boden[I(x, y)]]]?.begehbar;
  const gid = (id) => karte.gebiete.find((g) => g.id === id);

  test(K.id + ": Kartendaten gültig, id passt zur Datei, Karte lässt sich erzeugen", () => {
    gleich(pruefeKartenDef(DEF, THEMEN), []);
    gleich(DEF.id, K.id);
    gleich(karte.gebiete.length, DEF.gebiete.length);
  });

  test(K.id + ": jedes Gebiet hat Kacheln und ist zusammenhängend", () => {
    for (const g of karte.gebiete) {
      wahr(g.kachelAnzahl >= 40, g.id + " hat nur " + g.kachelAnzahl + " Kacheln");
      const seen = new Set([I(g.zentrum.x, g.zentrum.y)]), st = [[g.zentrum.x, g.zentrum.y]];
      while (st.length) {
        const [x, y] = st.pop();
        for (const [dx, dy] of N4) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= karte.breite || ny >= karte.hoehe) continue;
          const j = I(nx, ny);
          if (seen.has(j) || karte.gebietVon[j] !== g.index) continue;
          seen.add(j); st.push([nx, ny]);
        }
      }
      gleich(seen.size, g.kachelAnzahl, g.id + " zusammenhängend");
    }
  });

  test(K.id + ": alle Bauplätze liegen im eigenen Gebiet auf begehbarem, bebaubaren Boden (volle Anzahl)", () => {
    for (const g of karte.gebiete) {
      gleich(g.bauplaetze.length, g.bauplatzZahl + (g.bonus?.hafen ? 1 : 0), g.id + " Bauplatzzahl (Häfen: + Kai)");
      for (const p of g.bauplaetze) {
        gleich(karte.gebietVon[I(p.x, p.y)], g.index, g.id + " Platz " + p.nr + " im Gebiet");
        wahr(begehbar(karte, p.x, p.y), g.id + " Platz " + p.nr + " nicht begehbar");
        wahr(THEMEN.boeden[BODEN[karte.boden[I(p.x, p.y)]]].bebaubar, g.id + " Platz " + p.nr + " nicht bebaubar");
      }
    }
  });

  test(K.id + ": Nachbarschaften verbinden alle Gebiete mit Bauplätzen bzw. Eroberung", () => {
    const frei = karte.gebiete.filter((g) => g.besitz !== "gesperrt");
    const seen = new Set([frei[0].id]), st = [frei[0]];
    while (st.length) {
      const g = st.pop();
      for (const nb of g.nachbarn) {
        const h = gid(nb);
        if (seen.has(nb) || h.besitz === "gesperrt") continue;
        seen.add(nb); st.push(h);
      }
    }
    for (const g of frei) wahr(seen.has(g.id), g.id + " ist nicht erreichbar");
    // gesperrte Gebiete grenzen an mindestens ein nicht gesperrtes (sonst nie erreichbar)
    for (const g of karte.gebiete.filter((x) => x.besitz === "gesperrt" && x.eroberung))
      wahr(g.nachbarn.some((nb) => gid(nb).besitz !== "gesperrt"), g.id + " ohne Zugang");
  });

  test(K.id + ": genau ein Startgebiet, dort steht das Langhaus auf einem gültigen Platz", () => {
    const start = karte.gebiete.filter((g) => g.besitz === "spieler");
    gleich(start.length, 1);
    const lh = (DEF.start.gebaeude || []).filter((b) => b.typ === "langhaus");
    gleich(lh.length, 1);
    gleich(lh[0].gebiet, start[0].id);
    wahr(lh[0].platz >= 0 && lh[0].platz < start[0].bauplatzZahl, "Langhaus-Platz im Gebiet");
  });

  test(K.id + ": Gebiete mit Stein/Erz haben sichtbare Vorkommen (Brocken in der Deko)", () => {
    const ROH = ["stein", "kupfererz", "zinnerz", "eisenerz", "gluterz"];
    for (const g of karte.gebiete) {
      for (const r of ROH) {
        if (!(g.ressourcen[r] > 0)) continue;
        wahr(g.vorkommen.some((v) => v.rohstoff === r), g.id + ": kein Vorkommen für " + r);
        wahr(karte.deko.some((d) => d.vorkommen === r && karte.gebietVon[I(d.x, d.y)] === g.index), g.id + ": keine Brocken für " + r);
      }
    }
  });

  test(K.id + ": Wächter-/Angriffs-Einheitentypen existieren in einheiten.json", () => {
    for (const g of karte.gebiete) {
      if (!g.eroberung || !g.eroberung.gegner) continue;
      wahr(g.eroberung.gegner.length > 0, g.id + " ohne Gegner");
      for (const t of g.eroberung.gegner) wahr(EINHEITEN[t], g.id + ": unbekannte Einheit " + t);
    }
  });

  test(K.id + ": Start grenzt nicht an Boss/Rabenclan-Stammsitz", () => {
    const start = karte.gebiete.find((g) => g.besitz === "spieler");
    for (const b of K.boss) wahr(!start.nachbarn.includes(b), "Start grenzt an " + b);
    for (const g of karte.gebiete.filter((x) => x.besitz === "gegner")) wahr(!start.nachbarn.includes(g.id), "Start grenzt an " + g.id);
  });
}

{
  const frost = erzeugeKarte(lies("../src/daten/karten/frostpass.json"), THEMEN);
  const def = lies("../src/daten/karten/frostpass.json");
  test("frostpass: Winterkarte ohne Rabenclan, Frost-Einstellungen gesetzt, Missionsziele vorhanden", () => {
    gleich(def.winter, true);
    wahr(!frost.gebiete.some((g) => g.besitz === "gegner"), "kein Gegner-Gebiet");
    gleich(def.ki.frost, { erste_s: 300, abstand_s: 240, basis: 3, zuwachs: 0 });
    wahr(frost.gebiete.find((g) => g.id === "frostherz").eroberung.gegner.includes("fjordbestie"), "Boss Fjordbestie");
    wahr(frost.gebiete.find((g) => g.id === "eisengrube").ressourcen.eisenerz > 0, "Eisenerz in der Eisengrube");
    wahr(frost.gebiete.find((g) => g.id === "ahnenstein").bonus.ruhm === 1, "Ruhm-Bonus");
  });
}

{
  const def = lies("../src/daten/karten/gluttal.json");
  const glut = erzeugeKarte(def, THEMEN);
  test("gluttal: Rabenclan sitzt in der Schwarzwacht, das Siegel ist nur über Flammenhang/Erzschlund erreichbar", () => {
    gleich(def.ki.raben.heim, "schwarzwacht");
    const s = glut.gebiete.find((g) => g.id === "schwarzwacht");
    gleich(s.besitz, "gegner");
    gleich(s.eroberung.gegner.length, 6);
    const siegel = glut.gebiete.find((g) => g.id === "glutspalte");
    gleich(siegel.besitz, "gesperrt");
    gleich(siegel.eroberung, { art: "story", schritt: "siegel" });
    for (const nb of siegel.nachbarn) wahr(["flammenhang", "erzschlund"].includes(nb), "Siegel grenzt an " + nb);
    gleich(siegel.nachbarn.length, 2);
  });
}

{
  // Heerfahrt 2: größere Karte mit Fjorden
  const def = lies("../src/daten/karten/nebelfjord.json"), K = erzeugeKarte(def, THEMEN);
  const nb = (a, b) => K.gebiete.find((g) => g.id === a).nachbarn.includes(b);
  test("nebelfjord: 60×44 mit 14 Gebieten; der Fjord trennt Hafenmarkt und Nebelmoor, West und Ost hängen nur im Norden zusammen", () => {
    gleich([K.breite, K.hoehe, K.gebiete.length], [60, 44, 14]);
    for (const [x, y] of [[29, 41], [29, 36], [31, 30], [30, 24]]) gleich(K.gebietVon[y * K.breite + x], -1, "Fjord bei " + x + "," + y);
    wahr(!nb("hafenmarkt", "nebelmoor") && !nb("hafenmarkt", "runenhain") && !nb("fjordweide", "runenhain"), "über den Fjord keine Nachbarschaft");
    const west = new Set(["nebelwald", "fjordweide", "hafenmarkt", "grauklippe", "kupferkuppe", "nebelsenke"]);
    const bruecken = K.gebiete.filter((g) => west.has(g.id)).flatMap((g) => g.nachbarn.filter((n) => !west.has(n)).map((n) => g.id + "→" + n));
    wahr(bruecken.length >= 1 && bruecken.every((b) => /kupferkuppe|nebelsenke/.test(b.split("→")[0])), "Verbindung nur über den Norden: " + bruecken.join(", "));
    wahr(K.gebiete.find((g) => g.id === "nebelsenke").thema === "frost" && K.gebiete.find((g) => g.id === "eisfeld").thema === "frost", "zwei Frost-Nester");
  });
  test("Fjorde: zentrum im Fjord wird abgelehnt, fehlerhafte punkte auch", () => {
    let fehler = "";
    try { erzeugeKarte({ ...def, fjorde: [{ punkte: [[9, 30], [9, 20]], breite: 3 }] }, THEMEN); } catch (e) { fehler = e.message; }
    wahr(/nebelwald – zentrum liegt im Fjord/.test(fehler), fehler);
    wahr(pruefeKartenDef({ ...def, fjorde: [{ punkte: [[1, 1]] }] }, THEMEN).some((t) => /fjord 1/.test(t)), "zu wenige Punkte");
  });
}

// Wunsch 16.12.2026: Fels darf kein Gebiet in Inseln teilen und Nachbarn nicht ganz trennen (M6: Kupferkuppe ↔ Nebelwald,
// Kupferkuppe ↔ Grauklippe) – sonst laufen Truppen weite Umwege. Ausnahme: nur Wasser/Glut dazwischen.
test("Pässe: jedes Gebiet hängt in sich zusammen, Nachbarn haben einen begehbaren Übergang (außer über Wasser/Glut)", () => {
  for (const datei of KARTEN.map((k) => k.id)) {
    const K = erzeugeKarte(lies("../src/daten/karten/" + datei + ".json"), THEMEN), W = K.breite, H = K.hoehe;
    const plaetze = new Set(K.gebiete.flatMap((g) => g.bauplaetze.map((p) => p.y * W + p.x)));
    const geht = (i) => !!THEMEN.boeden[BODEN[K.boden[i]]]?.begehbar;
    const frei = (i) => K.gebietVon[i] >= 0 && geht(i) && !plaetze.has(i);
    const fels = (i) => K.gebietVon[i] >= 0 && BODEN[K.boden[i]] === "fels" && !plaetze.has(i);
    // Zusammenhang in einer Kachelmenge (erlaubt), ab Start
    const flut = (start, erlaubt) => { const seen = new Set(start), q = [...start];
      while (q.length) { const j = q.pop(), x = j % W, y = (j - x) / W;
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, k = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(k) || !erlaubt(k)) continue; seen.add(k); q.push(k); } }
      return seen; };
    const fehler = [];
    for (const g of K.gebiete) {
      const teil = []; for (let i = 0; i < W * H; i++) if (K.gebietVon[i] === g.index && frei(i)) teil.push(i);
      if (!teil.length) continue;
      // Inseln, die nur Fels trennt (Wasser/Glut dürfen trennen, z. B. Inseln an der Fjordküste)
      const erreicht = flut([teil[0]], (k) => K.gebietVon[k] === g.index && frei(k));
      const mitFelsG = flut([teil[0]], (k) => K.gebietVon[k] === g.index && (frei(k) || fels(k)));
      if (teil.some((i) => !erreicht.has(i) && mitFelsG.has(i))) fehler.push(g.id + " in Inseln (Fels)");
      for (const nid of g.nachbarn) {
        const h = K.gebiete[K.index.get(nid)]; if (h.index < g.index) continue;
        const inAB = (k) => K.gebietVon[k] === g.index || K.gebietVon[k] === h.index;
        const ziel = (set) => [...set].some((k) => K.gebietVon[k] === h.index);
        const begehbar = ziel(flut(teil, (k) => inAB(k) && frei(k)));
        const mitFels = ziel(flut(teil, (k) => inAB(k) && (frei(k) || fels(k))));
        if (mitFels && !begehbar) fehler.push(g.id + "↔" + h.id + " nur durch Fels getrennt");
      }
    }
    gleich(fehler, [], datei);
  }
});
