
import { test, gleich, wahr } from "./pruef.js";
import { rundenPlan } from "../src/logik/forderungenrunde.js";

console.log("Freies Spiel, neue Anforderungen je Runde (tests/forderungenrunde.test.js):");

const karten = [
  {
    name: "A",
    karte: "zwillingsufer",
    platz: 0,
    start: "westufer",
    erz: ["westbruch", "ostbruch"],
    haefen: ["westwiese", "ostwiese"],
    ruhm: 0,
    nachbarn: {
      westufer: ["westwiese", "westbruch", "furtwest"],
      ostufer: ["ostwiese", "ostbruch", "furtost"],
      westwiese: ["westufer", "furtwest"],
      ostwiese: ["ostufer", "furtost"],
      westbruch: ["westufer", "furtwest"],
      ostbruch: ["ostufer", "furtost"],
      furtwest: ["westufer", "westwiese", "westbruch", "furtost"],
      furtost: ["ostufer", "ostwiese", "ostbruch", "furtwest"]
    }
  },
  {
    name: "B",
    karte: "vierwinde",
    platz: 0,
    start: "nordwind",
    erz: ["eiszinne", "glutkamm", "adlerfels", "wolfsfels"],
    haefen: ["nordweide", "suedweide", "ostmoor", "westhain"],
    ruhm: 400,
    nachbarn: {
      nordwind: ["gipfel", "eiszinne", "wolfsfels", "nordweide", "westhain"],
      ostwind: ["eiszinne", "adlerfels", "nordweide", "ostmoor"],
      suedwind: ["gipfel", "glutkamm", "adlerfels", "suedweide", "ostmoor"],
      westwind: ["gipfel", "glutkamm", "wolfsfels", "suedweide", "westhain"],
      gipfel: ["nordwind", "suedwind", "westwind", "eiszinne", "glutkamm", "adlerfels", "wolfsfels"],
      eiszinne: ["nordwind", "ostwind", "gipfel", "nordweide"],
      glutkamm: ["suedwind", "westwind", "gipfel", "suedweide"],
      adlerfels: ["ostwind", "suedwind", "gipfel", "ostmoor"],
      wolfsfels: ["nordwind", "westwind", "gipfel", "westhain"],
      nordweide: ["nordwind", "ostwind", "eiszinne"],
      suedweide: ["suedwind", "westwind", "glutkamm"],
      ostmoor: ["ostwind", "suedwind", "adlerfels"],
      westhain: ["nordwind", "westwind", "wolfsfels"]
    }
  }
];

// Hunderte gleiche Prüfungen: je Karte sammeln und einmal melden
const fehler = [];
let geprueft = 0;
const probe = (name, fn) => { geprueft++; try { fn(); } catch (e) { fehler.push(name + ": " + e.message); } };

karten.forEach(k => {
  const plaene = [];
  
  for (let runde = 1; runde <= 200; runde++) {
    const plan1 = rundenPlan({ ...k, runde });
    const plan2 = rundenPlan({ ...k, runde });
    
    // Determinismus
    probe(`Determinismus Runde ${runde}`, () => {
      gleich(plan1, plan2);
    });
    
    const { folge, stufen } = plan1;
    const alleGebiete = Object.keys(k.nachbarn);
    const erwartete = alleGebiete.filter(id => id !== k.start);
    
    // Folge enthält alle außer Start einmal
    probe(`Folge vollständig Runde ${runde}`, () => {
      const sortFolge = [...folge].sort();
      const sortErwartet = [...erwartete].sort();
      gleich(sortFolge, sortErwartet);
    });
    
    // Jedes Gebiet grenzt an Start oder früheres
    probe(`Grenzt an besetztes Runde ${runde}`, () => {
      const besetzt = new Set([k.start]);
      for (let i = 0; i < folge.length; i++) {
        const id = folge[i];
        const nachbarnId = k.nachbarn[id] || [];
        const grenzt = nachbarnId.some(n => besetzt.has(n));
        wahr(grenzt, `Gebiet ${id} grenzt nicht an besetztes`);
        besetzt.add(id);
      }
    });
    
    // Stufen gleich lang
    probe(`Stufen Länge Runde ${runde}`, () => {
      gleich(stufen.length, folge.length);
    });
    
    // Keine zwei gleichen Stufen
    probe(`Stufen eindeutig Runde ${runde}`, () => {
      const jsons = stufen.map(s => JSON.stringify(s));
      const unique = new Set(jsons);
      gleich(unique.size, jsons.length);
    });
    
    // Gebiete-Bedingung nie größer als i+1
    probe(`Gebiete-Bedingung Runde ${runde}`, () => {
      for (let i = 0; i < stufen.length; i++) {
        const s = stufen[i];
        const gebieteBed = s.braucht.find(b => b.art === "gebiete");
        if (gebieteBed) {
          wahr(gebieteBed.n <= i + 1, `Gebiete ${gebieteBed.n} > ${i + 1}`);
        }
      }
    });
    
    // Metall nur nach Erz
    probe(`Metall nur nach Erz Runde ${runde}`, () => {
      for (let i = 0; i < stufen.length; i++) {
        const s = stufen[i];
        const hatErz = folge.slice(0, i).some(id => k.erz.includes(id));
        const hatMetall = s.kosten.bronze || s.kosten.eisen || s.kosten.stahl;
        if (hatMetall) {
          wahr(hatErz, `Metall ohne Erz in Stufe ${i}`);
        }
      }
    });
    
    // Alle Zahlen ganz und > 0
    probe(`Zahlen ganz und > 0 Runde ${runde}`, () => {
      for (let i = 0; i < stufen.length; i++) {
        const s = stufen[i];
        Object.values(s.kosten).forEach(v => {
          wahr(Number.isInteger(v) && v > 0, `Kosten ${v} ungültig`);
        });
        s.braucht.forEach(b => {
          if (b.n !== undefined) {
            wahr(Number.isInteger(b.n) && b.n > 0, `Bedingung ${b.n} ungültig`);
          }
        });
      }
    });
    
    plaene.push(plan1);
  }
  
  // Diversität: Unter den ersten 10 Runden mindestens 9 verschiedene Pläne
  probe(`Diversität erste 10 Runden ${k.name}`, () => {
    const erste10 = plaene.slice(0, 10);
    const unique = new Set(erste10.map(p => JSON.stringify(p)));
    wahr(unique.size >= 9, `Nur ${unique.size} verschiedene Pläne`);
  });
  
  // Nicht immer dieselbe Folge
  probe(`Folge variiert ${k.name}`, () => {
    const folgen = plaene.map(p => JSON.stringify(p.folge));
    const uniqueFolgen = new Set(folgen);
    wahr(uniqueFolgen.size > 1, "Folge ist immer gleich");
  });
});

test("200 Runden auf zwei Karten: fest je Runde, vollständig, angrenzend, verschieden, Metall nur nach einem Erzgebiet", () => {
  wahr(geprueft > 2500, geprueft + " Prüfungen"); gleich(fehler.slice(0, 5), []);
});
