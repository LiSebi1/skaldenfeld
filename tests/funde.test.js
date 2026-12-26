import { test, gleich, wahr } from "./pruef.js";
import { readFileSync } from "node:fs";
import { fundeTakt, zielGebiet, findePlatz } from "../src/logik/funde.js";
import { hafenAnlage, hafenFelder } from "../src/logik/hafen.js";
import { alleBrocken } from "../src/logik/vorkommen.js";
import { karteVorbereiten, KARTEN } from "../src/logik/freiesspiel.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import * as W from "../src/logik/wirtschaft.js";

console.log("Neue Vorkommen im Freien Spiel (tests/funde.test.js):");

// Hilfsfunktion: Karte erstellen
function erstelleKarte() {
    const breite = 24;
    const hoehe = 12;
    const gebiete = [
        { id: "a", index: 0, bauplaetze: [{ x: 3, y: 5 }], ressourcen: { stein: 100 } },
        { id: "b", index: 1, bauplaetze: [{ x: 11, y: 5 }], ressourcen: {} },
        { id: "c", index: 2, bauplaetze: [{ x: 19, y: 5 }], ressourcen: {} }
    ];
    
    const gebietVon = new Array(breite * hoehe).fill(-1);
    for (let y = 0; y < hoehe; y++) {
        for (let x = 0; x < breite; x++) {
            const idx = y * breite + x;
            if (x < 8) gebietVon[idx] = 0;
            else if (x < 16) gebietVon[idx] = 1;
            else gebietVon[idx] = 2;
        }
    }
    
    const boden = new Array(breite * hoehe).fill(0); // 0 = gras
    
    return {
        breite,
        hoehe,
        saat: 42,
        gebiete,
        gebietVon,
        boden,
        deko: []
    };
}

function erstelleSpielstand() {
    return {
        besitz: {
            "a": "spieler",
            "b": "spieler",
            "c": "neutral"
        },
        vorrat: {
            "a": { stein: 0 },
            "b": {},
            "c": {}
        },
        bebaut: {
            "a": [null],
            "b": [null],
            "c": [null]
        }
    };
}

const summe = (z) => Object.values(z.vorrat).reduce((n, v) => n + (v.stein || 0), 0);
const leeren = (z) => { for (const v of Object.values(z.vorrat)) if (v.stein != null) v.stein = 0; };

test("Vor 120 s passiert nichts, danach genau ein gleich großer Fund in einem anderen eigenen Gebiet, abseits vom Bauplatz", () => {
    const karte = erstelleKarte(), z = erstelleSpielstand();
    gleich(fundeTakt(karte, z, 60).length, 0); const [ev, mehr] = fundeTakt(karte, z, 60);
    gleich([ev.gid, ev.rohstoff, ev.menge, mehr], ["b", "stein", 100, undefined]); gleich(z.vorrat.b.stein, 100);
    const f = z.funde.liste[0]; gleich(f.brocken.reduce((n, b) => n + b.max, 0), 100); wahr(f.brocken.length >= 4 && f.brocken.length <= 6);
    for (const b of f.brocken) { gleich(karte.gebietVon[b.y * karte.breite + b.x], 1); wahr(Math.max(Math.abs(b.x - 11), Math.abs(b.y - 5)) >= 2, "Abstand zum Bauplatz"); }
    for (let i = 0; i < 10; i++) gleich(fundeTakt(karte, z, 60).length, 0, "aus derselben Stelle kein zweiter");
});
test("Eigene Gebiete vor neutralen; gehört nur eines dem Spieler, kommt der Fund in ein neutrales; Gegner und Gesperrte nie", () => {
    const karte = erstelleKarte(), z = erstelleSpielstand(); gleich(zielGebiet(karte, z, "a", "stein", 3), "b");
    z.besitz.b = "neutral"; z.besitz.c = "gegner"; gleich(zielGebiet(karte, z, "a", "stein", 3), "b"); z.besitz.b = "gesperrt"; gleich(zielGebiet(karte, z, "a", "stein", 3), null);
    gleich(fundeTakt(karte, z, 500).length, 0); z.besitz.b = "spieler"; gleich(fundeTakt(karte, z, 10).length, 1, "sobald es ein Ziel gibt");
});
test("Endlos: 40 Runden, immer woanders, die Menge auf der Karte bleibt genau gleich; auch nach Speichern und Laden, zweimal dasselbe Ergebnis", () => {
    const lauf = (speichern) => { const karte = erstelleKarte(); karte.gebiete[1].ressourcen = { stein: 70 }; let z = erstelleSpielstand(), aus = [], von = null; z.besitz.c = "spieler"; z.vorrat.a.stein = 100; z.vorrat.b = { stein: 70 };
        for (let i = 0; i < 40; i++) { leeren(z); if (speichern) z = JSON.parse(JSON.stringify(z)); const e = fundeTakt(karte, z, 120); aus.push(e.map((x) => x.gid + x.menge + "@" + x.x + "," + x.y).join("+")); wahr(e.length > 0, "Runde " + i); gleich(summe(z), 170, "Runde " + i); if (e.length === 1 && von) wahr(e[0].gid !== von, "woanders"); von = e.length === 1 ? e[0].gid : null; }
        return aus; };
    gleich(lauf(false), lauf(true));
});
test("Echte Karten: Steinbruch leer → neuer Fels im Nachbarland, dort baubar und sichtbar", () => {
    const j = (f) => JSON.parse(readFileSync(new URL("../src/daten/" + f, import.meta.url), "utf8")), T = j("gebietsthemen.json"), D = j("gebaeude.json");
    for (const k of KARTEN) {
        const def = karteVorbereiten(j("karten/" + k.id + ".json"), { karte: k.id, platz: 0, vorrat: "viel" }), karte = erzeugeKarte(def, T), z = W.neueWirtschaft(karte, def, D);
        for (const g of karte.gebiete) z.besitz[g.id] = "spieler"; for (const w of Object.keys(T.ressourcen)) z.lager[w] = 1e5; z.siedler = 99;
        const leer = karte.gebiete.find((g) => g.ressourcen.eisenerz > 0).id; z.vorrat[leer].eisenerz = 0; const [e] = fundeTakt(karte, z, 120);
        wahr(e && e.gid !== leer && e.rohstoff === "eisenerz", k.id); const nr = karte.gebiete.find((g) => g.id === e.gid).bauplaetze.findIndex((p, i) => !p.kai && !z.bebaut[e.gid][i]);
        gleich(W.kannBauen(karte, z, D, e.gid, nr, "mine", T).ok, true, k.id + ": Mine am neuen Ort"); wahr(alleBrocken(karte, z).some((b) => b.gid === e.gid && b.x === e.x && b.y === e.y && b.erz === "eisen" && b.rest > 0), "sichtbar");
    }
});
test("Echte Karten: neue Vorkommen entstehen nie im Hafen (Steg, Stände, Kran, Wege), auch ohne Platz dort bleibt jedes Hafen-Gebiet nutzbar", () => {
    const j = (f) => JSON.parse(readFileSync(new URL("../src/daten/" + f, import.meta.url), "utf8")), T = j("gebietsthemen.json"); let ohne = 0, haefen = 0;
    for (const k of KARTEN) {
        const karte = erzeugeKarte(karteVorbereiten(j("karten/" + k.id + ".json"), { karte: k.id, platz: 0 }), T), H = hafenAnlage(karte, T), zu = hafenFelder(karte, T), z = { funde: { liste: [] } };
        for (const gid of Object.keys(H)) {
            haefen++; const h = H[gid], fest = new Set([...h.steg.kacheln, ...h.staende, h.kran, ...h.kram].filter(Boolean).map((o) => Math.floor(o.y) * karte.breite + Math.floor(o.x)));
            for (let nr = 0; nr < 40; nr++) {
                if (findePlatz(karte, z, gid, nr)?.some((b) => fest.has(b.y * karte.breite + b.x))) ohne++;
                const l = findePlatz(karte, z, gid, nr, zu); wahr(l && l.length >= 4, k.id + "/" + gid + ": Platz neben dem Hafen");
                for (const b of l) wahr(!fest.has(b.y * karte.breite + b.x), k.id + "/" + gid + " Nr. " + nr);
            }
        }
    }
    wahr(haefen >= 5 && ohne > 0, "Gegenprobe: ohne Sperre lägen Steine im Hafen (" + ohne + " von " + haefen * 40 + ")");
});
