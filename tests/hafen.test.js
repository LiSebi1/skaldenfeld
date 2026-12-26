// Hafen-Gebiete (Heerfahrt 2): Steg, Marktstände, Kran und Handelsschiffe (rein dekorativ, belegen keine Bauplätze)
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte, BODEN } from "../src/logik/gebietskarte.js";
import { hafenAnlage, schiffZustand, istHafen, LIEGEZEIT , arbeiterZustand } from "../src/logik/hafen.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json");
const KARTEN = [["nebelfjord", "hafenmarkt"], ["eiskueste", "silberhafen"]];
const geladen = KARTEN.map(([k, gid]) => { const K = erzeugeKarte(lies("../src/daten/karten/" + k + ".json"), T); return { k, gid, K, A: hafenAnlage(K, T) }; });
const wasser = (K, x, y) => x >= 0 && y >= 0 && x < K.breite && y < K.hoehe && BODEN[K.boden[y * K.breite + x]] === "wasser";
// offenes Meer: Wasserkachel oder jenseits des Kartenrands (dorthin fahren die Fernfahrer, v0.7.83)
const meer = (K, x, y) => x < 0 || y < 0 || x >= K.breite || y >= K.hoehe || wasser(K, x, y);
const begehbar = (K, x, y) => !wasser(K, x, y) && T.boeden[BODEN[K.boden[y * K.breite + x]]].begehbar !== false;
const gebietVon = (K, x, y) => K.gebietVon[y * K.breite + x];

console.log("Hafen (Steg, Stände, Kran, Handelsschiffe):");

test("beide Hafen-Gebiete haben eine Anlage mit Steg, 2 Ständen, Kran und 2–3 Schiffen", () => {
  for (const { gid, A } of geladen) {
    const a = A[gid];
    wahr(a, gid + ": keine Anlage");
    wahr(a.steg.kacheln.length >= 2, gid + ": Steg zu kurz");
    gleich(a.staende.length, 2, gid + " Stände");
    wahr(a.kran && Number.isInteger(a.kran.x), gid + " Kran");
    wahr(a.schiffe.length >= 2 && a.schiffe.length <= 3, gid + ": Schiffszahl " + a.schiffe.length);
  }
});

test("nur Gebiete mit bonus.hafen haben eine Anlage", () => {
  for (const { K, gid, A } of geladen) {
    gleich(Object.keys(A), [gid]);
    for (const g of K.gebiete) gleich(istHafen(g), g.id === gid, g.id);
  }
  // ohne Hafen-Bonus: keine Anlage
  const M = lies("../src/daten/karten/espenhain_tal.json");
  gleich(hafenAnlage(erzeugeKarte(M, T), T), {});
});

test("Steg beginnt an einer Uferkachel des Gebiets und liegt sonst auf Wasser", () => {
  for (const { K, gid, A } of geladen) {
    const g = K.gebiete.find((q) => q.id === gid), s = A[gid].steg, [w, ...rest] = s.kacheln;
    gleich(gebietVon(K, w.x, w.y), g.index, gid + " Wurzel im Gebiet");
    wahr(begehbar(K, w.x, w.y), gid + ": Wurzel ist kein Land");
    wahr(rest.length >= 1 && rest.every((k) => wasser(K, k.x, k.y)), gid + ": Steg nicht auf Wasser");
    wahr(wasser(K, w.x + s.richtung.dx, w.y + s.richtung.dy), gid + ": Wurzel grenzt nicht ans Wasser");
    // Kacheln liegen in einer Reihe
    rest.forEach((k, i) => gleich([k.x, k.y], [w.x + s.richtung.dx * (i + 1), w.y + s.richtung.dy * (i + 1)], gid + " Reihe"));
  }
});

test("Stände, Kran und Kleinkram stehen auf begehbarem Land des Gebiets, nie auf/neben einem Bauplatz", () => {
  for (const { K, gid, A } of geladen) {
    const g = K.gebiete.find((q) => q.id === gid), a = A[gid];
    const nahe = (x, y) => g.bauplaetze.some((p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= 1);
    for (const o of [...a.staende, a.kran]) {
      wahr(begehbar(K, o.x, o.y), gid + ": " + o.x + "," + o.y + " kein Land");
      gleich(gebietVon(K, o.x, o.y), g.index, gid + " Gebiet");
      wahr(!nahe(o.x, o.y), gid + ": " + o.x + "," + o.y + " auf/neben Bauplatz");
    }
    for (const k of a.kram) {
      const x = Math.floor(k.x), y = Math.floor(k.y);
      wahr(begehbar(K, x, y) && gebietVon(K, x, y) === g.index, gid + ": Kleinkram nicht auf Gebietsland");
      wahr(!g.bauplaetze.some((p) => p.x === x && p.y === y), gid + ": Kleinkram auf Bauplatz");
    }
    gleich(new Set(a.staende.map((s) => s.x + "," + s.y)).size, a.staende.length, gid + " Stände verschieden");
  }
});

test("alle Routenpunkte liegen auf Wasser und nicht auf dem Steg", () => {
  for (const { K, gid, A } of geladen) {
    const a = A[gid], steg = new Set(a.steg.kacheln.slice(1).map((k) => k.x + "," + k.y));
    for (const s of a.schiffe) {
      wahr(s.route.length >= 2 && s.laenge > 1, gid + ": Route zu kurz");
      for (const p of s.route) {
        const x = Math.floor(p.x), y = Math.floor(p.y);
        wahr(meer(K, x, y), gid + ": Routenpunkt " + p.x + "," + p.y + " nicht auf Wasser");
        wahr(!steg.has(x + "," + y), gid + ": Routenpunkt auf dem Steg");
      }
    }
  }
});

test("Schiffe sind zu jeder Zeit auf Wasser (nie auf dem Steg) und fahren wirklich", () => {
  for (const { K, gid, A } of geladen) {
    const a = A[gid], steg = new Set(a.steg.kacheln.slice(1).map((k) => k.x + "," + k.y));
    for (const s of a.schiffe) {
      let weg = 0, vx = null, vy = null;
      for (let t = 0; t < a.zyklus * 2.2; t += 0.2) {
        const z = schiffZustand(a, s.nr, t), x = Math.floor(z.x), y = Math.floor(z.y);
        wahr(meer(K, x, y), gid + " Schiff " + s.nr + " t=" + t.toFixed(1) + " an Land (" + z.x.toFixed(2) + "," + z.y.toFixed(2) + ")");
        wahr(!steg.has(x + "," + y), gid + " Schiff " + s.nr + " auf dem Steg bei t=" + t.toFixed(1));
        wahr(Number.isFinite(z.kurs), "Kurs");
        if (vx != null) weg += Math.hypot(z.x - vx, z.y - vy);
        vx = z.x; vy = z.y;
      }
      wahr(weg > s.laenge * 2, gid + " Schiff " + s.nr + " bewegt sich kaum");
    }
  }
});

test("Schiffe liegen am Steg (einige Sekunden) und fahren dann wieder ab", () => {
  for (const { gid, A } of geladen) {
    const a = A[gid];
    for (const s of a.schiffe) {
      const t0 = -s.versatz;   // Zeit, zu der dieses Schiff gerade ankommt/anlegt (Zyklusbeginn)
      const L = a.liegeplaetze[s.liegeplatz];
      const z0 = schiffZustand(a, s.nr, t0 + 0.01), z1 = schiffZustand(a, s.nr, t0 + LIEGEZEIT - 0.05), z2 = schiffZustand(a, s.nr, t0 + LIEGEZEIT + (s.fahrzeit ?? a.fahrzeit) * 0.5);
      gleich(z0.phase, "liegt"); gleich(z1.phase, "liegt");
      wahr(Math.hypot(z0.x - L.px, z0.y - L.py) < 1e-6 && Math.hypot(z1.x - L.px, z1.y - L.py) < 1e-6, "liegt nicht am Liegeplatz");
      gleich(z2.phase, "hin");
      wahr(Math.hypot(z2.x - L.px, z2.y - L.py) > 1, "fährt nicht ab");
      // Liegeplatz grenzt an den Steg
      wahr(a.steg.kacheln.slice(1).some((k) => Math.abs(k.x - L.x) + Math.abs(k.y - L.y) === 1), "Liegeplatz nicht neben dem Steg");
    }
  }
});

test("Bewegung ist flüssig (keine Sprünge zwischen zwei Bildern) und der Kurs dreht stetig", () => {
  for (const { gid, A } of geladen) {
    const a = A[gid];
    for (const s of a.schiffe) {
      let p = schiffZustand(a, s.nr, 0);
      for (let t = 0.05; t < a.zyklus; t += 0.05) {
        const z = schiffZustand(a, s.nr, t);
        wahr(Math.hypot(z.x - p.x, z.y - p.y) < 0.12, gid + " Schiff " + s.nr + ": Sprung bei t=" + t.toFixed(2));
        let dk = Math.abs(z.kurs - p.kurs) % (2 * Math.PI); if (dk > Math.PI) dk = 2 * Math.PI - dk;
        wahr(dk < 0.45, gid + " Schiff " + s.nr + ": Kurssprung " + dk.toFixed(2) + " bei t=" + t.toFixed(2));
        p = z;
      }
    }
  }
});

test("Anlage ist deterministisch (zweimal gleich)", () => {
  for (const { K, A } of geladen) gleich(hafenAnlage(K, T), A);
});

// Meldung 16.12.2026 (iPad): „Die Masten von den Schiffen flackern komplett“ – am Steg liegt ein Schiff oft genau im
// Grenzwinkel; beim Schaukeln kippten Zeichenreihenfolge (Segel vor/hinter dem Mast), Bordwand-Seite und Rah hin und her.
const { zeichneHandelsschiff } = await import("../src/darstellung/hafengrafik.js");   // pruef.js ist synchron → vorab laden
test("Handelsschiff flackert nicht: pendelt der Kurs knapp um den Grenzwinkel, bleibt das Bild gleich aufgebaut", () => {
  const aufnahme = (kurs, merk) => {
    const spur = [];
    const ctx = new Proxy({}, {
      get: (o, k) => (k in o ? o[k] : () => {}),
      set: (o, k, v) => { if (k === "fillStyle" || k === "strokeStyle") spur.push(k[0] + ":" + v); o[k] = v; return true; },
    });
    zeichneHandelsschiff(ctx, 0, 0, { kurs, var: 0, stil: "frei", t: 1000, fahrt: false, einfach: false, merk });
    return spur.join("|");
  };
  for (const grenze of [3 * Math.PI / 4, -Math.PI / 4, Math.PI / 4, -3 * Math.PI / 4]) {
    const merk = {};
    const bilder = [0.02, -0.02, 0.05, -0.05, 0.01].map((d) => aufnahme(grenze + d, merk));
    gleich(new Set(bilder).size, 1, "Grenzwinkel " + grenze.toFixed(2) + ": gleiche Zeichenreihenfolge");
  }
  // Rah (Segelstange, Farbe #5e4228): ihre Richtung auf dem Bildschirm springt beim Pendeln nicht
  const rah = (kurs, merk) => {
    let pfad = [], pts = [];
    const ctx = new Proxy({}, {
      get: (o, k) => k === "beginPath" ? () => { pfad = []; } : (k === "moveTo" || k === "lineTo") ? (x, y) => { pfad.push([x, y]); }
        : k === "stroke" ? () => { if (o.strokeStyle === "#5e4228" && pfad.length === 2) pts = pfad.slice(); } : (k in o ? o[k] : () => {}),
      set: (o, k, v) => { o[k] = v; return true; },
    });
    zeichneHandelsschiff(ctx, 0, 0, { kurs, var: 0, stil: "frei", t: 1000, fahrt: false, einfach: false, merk });
    const [p, q] = pts.slice(-2); return Math.atan2(q[1] - p[1], q[0] - p[0]);
  };
  for (let g = -Math.PI; g < Math.PI; g += Math.PI / 64) {   // 128 Kurswinkel (der alte Code sprang an 6 davon)
    const merk = {}, w = [0.03, -0.03, 0.06, -0.06, 0].map((d) => rah(g + d, merk));
    const spanne = Math.max(...w.map((x) => Math.abs(Math.atan2(Math.sin(x - w[0]), Math.cos(x - w[0])))));
    wahr(spanne < 0.3, "Rah springt bei Kurs " + g.toFixed(2) + " (Spanne " + spanne.toFixed(2) + ")");
  }
  // ohne Gedächtnis (alte Zeichnung) unterscheiden sich die Bilder an derselben Stelle – die Prüfung greift also
  wahr(aufnahme(3 * Math.PI / 4 + 0.05, undefined) !== aufnahme(3 * Math.PI / 4 - 0.05, undefined), "ohne Gedächtnis kippt die Reihenfolge");
});

// Wunsch 16.12.2026: „Die Schiffe sollen auch außerhalb der Karte fahren, als ob sie von weiter Ferne kommen“
test("Fernfahrer: je Hafen fahren 2 Schiffe über den Kartenrand hinaus aufs offene Meer (≥ 8 Kacheln, verblassen dort), eins bleibt im Becken", () => {
  for (const { K, gid, A } of geladen) {
    const a = A[gid], fern = a.schiffe.filter((s) => s.fern);
    gleich(fern.length, 2, gid + ": zwei Fernfahrer");
    gleich(a.schiffe.filter((s) => !s.fern).length, 1, gid + ": ein Küstenschiff");
    for (const s of fern) {
      const e = s.route[s.route.length - 1];
      const draussen = Math.max(-e.x, -e.y, e.x - K.breite, e.y - K.hoehe);
      wahr(draussen >= 8, gid + " Schiff " + s.nr + ": nur " + draussen.toFixed(1) + " Kacheln über den Rand");   // dort längst verblasst (ab 6)
      // eigene Fahrzeit: Fernfahrer brauchen länger, das Küstenschiff bleibt flott
      wahr(s.fahrzeit > a.schiffe.find((x) => !x.fern).fahrzeit, gid + ": Fernfahrer langsamer unterwegs als das Küstenschiff");
    }
    // der Fernfahrer ist zur Wendezeit wirklich draußen
    const s = fern[0], tw = -s.versatz + a.liegezeit + s.fahrzeit + a.wendezeit / 2, z = schiffZustand(a, s.nr, tw);
    wahr(z.x < 0 || z.y < 0 || z.x >= K.breite || z.y >= K.hoehe, gid + ": bei der Wende außerhalb der Karte (" + z.x.toFixed(1) + "," + z.y.toFixed(1) + ")");
  }
});

// Wunsch 16.12.2026: „Der Hafen soll lebendiger sein (Personen ent-/beladen die Schiffe). Der zu bebauende Hafen soll
// woanders sein, und wenn er dort gebaut wird, soll auch alles gemacht werden.“
test("Kai-Hafen: im Hafenmarkt eigener Steg am Kai (mit Schiff und Arbeitern), getrennt vom Händler-Steg; Silberhafen teilt einen Steg", () => {
  const sm = geladen.find((x) => x.gid === "hafenmarkt"), a = sm.A.hafenmarkt, kai = sm.K.gebiete[sm.K.index.get("hafenmarkt")].bauplaetze.find((p) => p.kai);
  wahr(a.kai && a.kai.modus === "kai", "Hafenmarkt hat einen Kai-Hafen");
  const w = a.kai.steg.wurzel;
  gleich(Math.abs(w.x - kai.x) + Math.abs(w.y - kai.y), 1, "Kai-Steg beginnt am Kai");
  const hw = a.steg.wurzel;
  wahr(Math.max(Math.abs(hw.x - kai.x), Math.abs(hw.y - kai.y)) >= 4, "Händler-Steg mindestens 4 Felder vom Kai");
  const kk = new Set(a.kai.steg.kacheln.map((k) => k.x + "," + k.y));
  wahr(!a.steg.kacheln.some((k) => kk.has(k.x + "," + k.y)), "Stege überschneiden sich nicht");
  gleich([a.kai.schiffe.length, a.kai.staende.length, a.kai.kran], [1, 0, null], "Kai-Hafen: 1 Schiff, keine fremden Stände/Kran");
  wahr(a.kai.arbeiter.length >= 1 && a.kai.arbeiter.every((x) => x.zumKai), "Kai-Arbeiter tragen zum Handelsposten");
  // Schiffe fahren nicht durch den jeweils anderen Steg
  for (const [an, andere] of [[a, a.kai], [a.kai, a]]) {
    const sperr = new Set(andere.steg.kacheln.slice(1).map((k) => k.x + "," + k.y));
    for (const sh of an.schiffe) for (let t = 0; t < (sh.zyklus || an.zyklus); t += 0.25) { const z = schiffZustand(an, sh.nr, t); wahr(!sperr.has(Math.floor(z.x) + "," + Math.floor(z.y)), "Schiff fährt durch den anderen Steg"); }
  }
  const sh = geladen.find((x) => x.gid === "silberhafen").A.silberhafen;
  gleich([sh.modus, sh.kai ?? null], ["geteilt", null], "Silberhafen: ein gemeinsamer Steg (zu wenig offene Küste)");
  wahr(sh.arbeiter.some((x) => x.zumKai) && sh.arbeiter.some((x) => !x.zumKai), "dort Arbeiter für Händler und Kai");
});

test("Hafenarbeiter gehen am Kran vorbei und nicht ineinander (Meldung 26.12.2026)", () => {
  let kraene = 0;
  for (const { gid, A } of geladen) for (const an of [A[gid], A[gid].kai].filter(Boolean)) an.arbeiter.forEach((arb, i) => {
    for (let t = 0; t < 120; t += 0.1) {
      const z = arbeiterZustand(an, i, t);
      if (an.kran) { kraene++; wahr(Math.hypot(z.x - an.kran.x - 0.5, z.y - an.kran.y - 0.5) > 0.3, gid + ": Arbeiter " + i + " im Kran bei t=" + t.toFixed(1)); }
    }
    for (const b of an.arbeiter.slice(i + 1)) wahr(Math.hypot(arb.weg[0].x - b.weg[0].x, arb.weg[0].y - b.weg[0].y) > 0.05 || arb.zumKai !== b.zumKai || an.staende.length < 2, gid + ": gleiche Spur auf dem Steg");
  });
  wahr(kraene > 0);
  wahr(readFileSync(new URL("../src/darstellung/gebietskarte.js", import.meta.url), "utf8").includes("my: my - hoch"), "Füße auf Deckhöhe");
});
test("Hafenarbeiter: laden nur bei angelegtem Schiff, tragen dabei Kisten/Säcke, laufen auf Land/Steg und springen nie", () => {
  for (const { K, gid, A } of geladen) {
    for (const an of [A[gid], A[gid].kai].filter(Boolean)) {
      const steg = new Set(an.steg.kacheln.map((k) => k.x + "," + k.y));
      an.arbeiter.forEach((arb, i) => {
        let vor = null, arbeitete = false, trug = false;
        for (let t = 0; t < 400; t += 0.1) {
          const z = arbeiterZustand(an, i, t), x = Math.floor(z.x), y = Math.floor(z.y);
          wahr(steg.has(x + "," + y) || begehbar(K, x, y), gid + " Arbeiter " + i + " im Wasser bei t=" + t.toFixed(1));
          const liegt = an.schiffe.some((sh) => schiffZustand(an, sh.nr, t).phase === "liegt");
          if (z.arbeitet) { arbeitete = true; wahr(liegt, gid + " Arbeiter " + i + " arbeitet ohne Schiff bei t=" + t.toFixed(1)); }
          if (z.traegt) trug = true;
          if (vor) wahr(Math.hypot(z.x - vor.x, z.y - vor.y) < 0.3, gid + " Arbeiter " + i + " springt bei t=" + t.toFixed(1));
          vor = z;
        }
        wahr(arbeitete && trug, gid + " Arbeiter " + i + " lädt nie");
      });
    }
  }
});

// Meldung 16.12.2026: „Das Schiff fährt zu weit raus, das müsste gleich nach der Grenze immer mehr verblassen“ –
// die Karte setzt die Deckkraft, das Kielwasser stellte sie aber hart auf 1 zurück → Schiff blieb weit draußen voll sichtbar.
test("Handelsschiff hält die vorgegebene Deckkraft (auch in Fahrt mit Kielwasser)", () => {
  for (const fahrt of [false, true]) {
    let max = 0;
    const ctx = new Proxy({ globalAlpha: 0.3 }, {
      get: (o, k) => (k === "fill" || k === "stroke" || k === "fillRect" || k === "drawImage") ? () => { max = Math.max(max, o.globalAlpha); } : (k in o ? o[k] : () => {}),
      set: (o, k, v) => { o[k] = v; return true; },
    });
    zeichneHandelsschiff(ctx, 0, 0, { kurs: 0.4, var: 1, stil: "frei", t: 2000, fahrt, einfach: false, merk: {} });
    wahr(max <= 0.3 + 1e-9, (fahrt ? "in Fahrt" : "am Steg") + ": höchste Deckkraft " + max.toFixed(2) + " statt ≤ 0,30");
    wahr(max > 0, "es wurde gezeichnet");
  }
});

// Meldung 16.12.2026 (iPhone): „Personen bleiben einfach stehen, die sollen trotzdem was schlichten usw., auch wenn die
// Schiffe nicht da sind“ – zwischen den Schiffen räumen sie Ware ein, schlichten und stellen für das nächste Schiff bereit.
test("Hafenarbeiter stehen auch ohne Schiff nie untätig herum (einräumen, schlichten, bereitstellen)", () => {
  for (const { K, gid, A } of geladen) {
    for (const an of [A[gid], A[gid].kai].filter(Boolean)) {
      const steg = new Set(an.steg.kacheln.map((k) => k.x + "," + k.y));
      an.arbeiter.forEach((arb, i) => {
        let untaetig = 0, laengste = 0, ohneSchiffGetragen = false, ohneSchiffGeschlichtet = false, vor = null;
        for (let t = 0; t < 400; t += 0.1) {
          const z = arbeiterZustand(an, i, t), x = Math.floor(z.x), y = Math.floor(z.y);
          wahr(steg.has(x + "," + y) || begehbar(K, x, y), gid + " Arbeiter " + i + " im Wasser bei t=" + t.toFixed(1));
          if (vor) wahr(Math.hypot(z.x - vor.x, z.y - vor.y) < 0.3, gid + " Arbeiter " + i + " springt bei t=" + t.toFixed(1));
          vor = z;
          untaetig = z.pose === "stehen" && !z.traegt ? untaetig + 0.1 : 0;
          laengste = Math.max(laengste, untaetig);
          const liegt = an.schiffe.some((sh) => schiffZustand(an, sh.nr, t).phase === "liegt");
          if (!liegt && z.pose === "gehen" && z.traegt) ohneSchiffGetragen = true;
          if (!liegt && z.pose === "knien") ohneSchiffGeschlichtet = true;
        }
        wahr(laengste < 1.5, gid + " Arbeiter " + i + " steht " + laengste.toFixed(1) + " s untätig herum");
        wahr(ohneSchiffGetragen && ohneSchiffGeschlichtet, gid + " Arbeiter " + i + " trägt/schlichtet ohne Schiff nicht");
      });
    }
  }
});

test("Eigenes Schiff (eigen: true) hat ein blaues Segel in Spielerfarbe, Händlerschiffe nicht", () => {
  const fuell = (eigen, einfach, stil) => {
    const spur = [];
    const ctx = new Proxy({}, {
      get: (o, k) => (k in o ? o[k] : () => {}),
      set: (o, k, v) => { if (k === "fillStyle") spur.push(v); o[k] = v; return true; },
    });
    zeichneHandelsschiff(ctx, 0, 0, { kurs: 0.4, var: 0, stil, t: 1000, fahrt: false, einfach, eigen, merk: {} });
    return spur.filter((f) => f === "#3f6aa0").length;
  };
  for (const einfach of [false, true]) {
    wahr(fuell(true, einfach, "frei") > 0, "eigen: blaues Segel (einfach=" + einfach + ")");
    gleich(fuell(false, einfach, "frei"), 0, "ohne eigen kein Spielerblau (einfach=" + einfach + ")");
  }
  wahr(fuell(true, false, "spieler") >= fuell(false, false, "spieler") + 5, "eigen: mehrere blaue Flächen (Segel, Schilde, Wimpel)");
});
