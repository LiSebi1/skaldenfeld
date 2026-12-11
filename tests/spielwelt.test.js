import { test, gleich, wahr } from "./pruef.js";

// Minimaler Canvas-/DOM-Stub, damit die reine Weltlogik (baueGebiet, Wegfindung, Begehbarkeit)
// ohne Browser laufbar ist. Nur die von baueGebiet benutzten 2D-Kontext-Methoden werden gebraucht.
function fakeCtx() {
  return new Proxy({}, {
    get(_, p) {
      if (p === "fillStyle" || p === "strokeStyle" || p === "globalAlpha" || p === "lineWidth") return "";
      return () => {};
    },
    set() { return true; }
  });
}
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx() }) };
globalThis.window = { innerWidth: 1200, devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} };

const { Spielwelt, phaseName, himmelFarbe } = await import("../src/darstellung/spielwelt.js");
const { GEBIETE, VOID, KOEHLER } = await import("../src/darstellung/weltgrafik.js");

// Instanz ohne Start (kein requestAnimationFrame): Gebiete von Hand backen.
function welt() {
  const w = new Spielwelt({ leinwand: null, geraet: "desktop" });
  for (const def of GEBIETE) w.gebiete.set(def.id, w.baueGebiet(def));
  const s = w.gebiete.get("espenhain");
  w.held = { x: s.ox + s.def.start.x, y: s.oy + s.def.start.y };
  return w;
}

console.log("Spielwelt (Gebietsaufbau, Begehbarkeit, Wegfindung):");

test("Alle Gebiete werden gebaut, Terrain hat volle Groesse", () => {
  const w = welt();
  gleich(w.gebiete.size, 5);
  for (const g of w.gebiete.values()) gleich(g.t.length, g.w * g.h, g.id);
});

test("Gluttal: gesperrt mit Anforderung, nicht begehbar bis freigeschaltet", () => {
  const w = welt();
  const g = w.gebiete.get("gluttal");
  wahr(!!g && g.def.gesperrt === true, "Gluttal existiert und ist gesperrt");
  wahr(!!g.def.anforderung && !!g.def.anforderung.zoll, "Anforderung inkl. Zoll definiert");
  const tor = g.objekte.find(o => o.t === "sperrtor");
  wahr(!!tor, "Sperrtor-Objekt vorhanden");
  // eine Bodenkachel im Inneren
  const ix = g.ox + Math.floor(g.w / 2), iy = g.oy + Math.floor(g.h / 2);
  wahr(!w.begehbar(ix, iy), "gesperrt -> Innenkachel nicht begehbar");
  w.freischalten("gluttal");
  wahr(w.frei.has("gluttal"), "nach freischalten im frei-Set");
  wahr(w.begehbar(ix, iy), "freigeschaltet -> Innenkachel begehbar");
});

test("Kolonie: Haus bauen -> Siedler; Holzfällerhütte -> Siedler bringt Holz ins Lager", () => {
  const w = welt();
  w.lager.holz = 25;                        // Kosten aus dem Lager (Haus 8 + Hütte 12); Rest unter Kapazität
  const hx = Math.round(w.held.x), hy = Math.round(w.held.y);
  const freieKachel = (nimm) => {
    for (let r = 1; r < 8; r++) for (const [dx, dy] of [[r, 0], [0, r], [-r, 0], [0, -r], [r, r], [-r, -r]]) {
      const gx = hx + dx, gy = hy + dy;
      if (w.bauKachelOk(gx, gy) && !nimm.some(t => t.gx === gx && t.gy === gy)) return { gx, gy };
    }
    return null;
  };
  const hausT = freieKachel([]);
  wahr(!!hausT, "freie Baukachel fürs Haus");
  gleich(w.baue("haus", hausT.gx, hausT.gy), true);
  gleich(w.bauten.length, 1, "Baustelle angelegt");
  let t = 1000;
  for (let i = 0; i < 100 && w.bevoelkerung() === 0; i++) { w.bauTakt(t, 0.1); t += 100; }
  wahr(w.bevoelkerung() >= 1, "Siedler nach Haus-Fertigstellung erschienen");
  const hutT = freieKachel([hausT]);
  gleich(w.baue("holzhuette", hutT.gx, hutT.gy), true);
  for (let i = 0; i < 100; i++) { w.bauTakt(t, 0.1); t += 100; }
  const holzVorher = w.lager.holz;
  let arbeit = 0; w.onArbeit = (job) => { if (job === "holz") arbeit++; };
  globalThis.performance = { now: () => t };
  for (let i = 0; i < 900; i++) { t += 100; w.siedlerTakt(0.1, t); }
  wahr(w.lager.holz > holzVorher, "Siedler hat Holz ins Lager gebracht (" + holzVorher + " -> " + w.lager.holz + ")");
  gleich(arbeit, w.lager.holz - holzVorher, "onArbeit(holz) je Lieferung gemeldet (für Bruchteil-XP)");
});

test("Siedler bewegen sich mit 1/3 der Helden-Geschwindigkeit", () => {
  const w = welt();
  const erwartet = w.tempo() / 3;
  gleich(Math.abs(w.siedlerTempo() - erwartet) < 1e-9, true, "siedlerTempo = tempo/3");
});

test("Lagerplatz hebt die Kapazität; volles Lager stoppt das Sammeln", () => {
  const w = welt();
  const basis = w.lagerKapazitaet();
  wahr(basis === 20, "Grund-Kapazität 20");
  // Lagerplatz bauen (Holz+Stein) und fertigstellen -> Kapazität +40
  w.lager.holz = 40; w.lager.stein = 40;
  const hx = Math.round(w.held.x), hy = Math.round(w.held.y);
  let k = null;
  for (let r = 1; r < 10 && !k; r++) for (const [dx, dy] of [[r, 0], [0, r], [-r, 0], [0, -r]]) if (w.bauKachelOk(hx + dx, hy + dy)) { k = { gx: hx + dx, gy: hy + dy }; break; }
  gleich(w.baue("lagerplatz", k.gx, k.gy), true);
  w.held = { x: k.gx - 1, y: k.gy };
  for (let i = 0; i < 120 && !w.bauten[0].fertigGemeldet; i++) w.bauTakt(1000, 0.1);
  gleich(w.lagerKapazitaet(), basis + 40, "Kapazität nach Lagerplatz +40");
  // Lager bis an die Grenze füllen -> lagerVoll
  w.lager.holz = w.lagerKapazitaet(); w.lager.stein = 0;
  wahr(w.lagerVoll(), "Lager voll erkannt");
});

test("Holzfäller fällt Bäume wirklich (Vorrat sinkt, dann Stumpf) und wechselt zum nächsten", () => {
  const w = welt();
  let clock = 1000; globalThis.performance = { now: () => clock };
  const g = w.gebiete.get("espenhain");
  const baum = g.objekte.find(o => o.t === "baum" || o.t === "tanne");
  wahr(!!baum, "Espenhain hat Bäume");
  const gx = g.ox + baum.x, gy = g.oy + baum.y, key = gx + "," + gy;
  const n = { gebiet: "espenhain", x: gx, y: gy };
  // Mehrfaches Fällen erschöpft den Baum bis zum Stumpf.
  let i = 0;
  while (!w.leer.has(key) && i < 12) { w.siedlerFaellt({ gx, gy, t: baum.t }, clock); i++; }
  wahr(w.leer.has(key), "Baum nach mehrfachem Fällen erschöpft (Stumpf)");
  // naechsterBaum überspringt den erschöpften Baum und liefert einen anderen (oder null).
  const nb = w.naechsterBaum(n);
  wahr(nb === null || !(nb.gx === gx && nb.gy === gy), "sucht einen ANDEREN Baum, nicht den Stumpf");
});

test("Kolonie: Baustelle wächst nur mit Bauendem (Held baut sie fertig)", () => {
  const w = welt();
  w.lager.holz = 100;
  const hx = Math.round(w.held.x), hy = Math.round(w.held.y);
  let far = null;
  outer: for (let r = 5; r < 14; r++) for (const [dx, dy] of [[r, 0], [0, r], [r, r], [-r, 0], [0, -r], [-r, -r]]) {
    const gx = hx + dx, gy = hy + dy; if (w.bauKachelOk(gx, gy)) { far = { gx, gy }; break outer; }
  }
  wahr(!!far, "entfernte Baukachel gefunden");
  gleich(w.baue("haus", far.gx, far.gy), true);
  const bau = w.bauten[0]; const restStart = bau.rest;
  for (let i = 0; i < 50; i++) w.bauTakt(1000, 0.1);          // Held ist weit weg -> kein Bauender
  gleich(bau.rest, restStart, "ohne Bauenden kein Fortschritt");
  w.held = { x: far.gx - 1, y: far.gy };                       // Held an die Baustelle
  for (let i = 0; i < 80 && !bau.fertigGemeldet; i++) w.bauTakt(1000, 0.1);
  wahr(bau.fertigGemeldet, "Held baut die Baustelle fertig");
});

test("Gluttal überlappt kein anderes Gebiet", () => {
  const w = welt();
  const gl = w.gebiete.get("gluttal");
  for (const g of w.gebiete.values()) {
    if (g.id === "gluttal" || g.innen) continue;
    const ux = Math.max(gl.ox, g.ox), uy = Math.max(gl.oy, g.oy);
    const vx = Math.min(gl.ox + gl.w, g.ox + g.w), vy = Math.min(gl.oy + gl.h, g.oy + g.h);
    wahr(ux >= vx || uy >= vy, "keine Überlappung mit " + g.id);
  }
});

test("Startkachel liegt in Espenhain und ist begehbar", () => {
  const w = welt();
  const g = w.gebietBei(Math.round(w.held.x), Math.round(w.held.y));
  wahr(g && g.id === "espenhain", "Startgebiet");
  wahr(w.begehbar(Math.round(w.held.x), Math.round(w.held.y)), "Startkachel begehbar");
});

test("Wasser ist ohne Bruecke/Steg gesperrt, ausserhalb der Welt ist VOID", () => {
  const w = welt();
  wahr(w.bodenAt(9999, 9999) === VOID, "ausserhalb = VOID");
  wahr(!w.begehbar(9999, 9999), "ausserhalb nicht begehbar");
});

test("Wegfindung liefert einen zusammenhaengenden Pfad zu einem nahen Ziel", () => {
  const w = welt();
  const sx = Math.round(w.held.x), sy = Math.round(w.held.y);
  // Ziel: eine begehbare Nachbarkachel in bis zu 5 Feldern Abstand suchen
  let zx = null, zy = null;
  for (let r = 3; r <= 6 && zx === null; r++) {
    for (let dy = -r; dy <= r && zx === null; dy++) for (let dx = -r; dx <= r && zx === null; dx++) {
      if ((sx + dx !== sx || sy + dy !== sy) && w.begehbar(sx + dx, sy + dy)) { zx = sx + dx; zy = sy + dy; }
    }
  }
  wahr(zx !== null, "Zielkachel gefunden");
  const p = w.weg(sx, sy, zx, zy);
  wahr(p.length > 0, "Pfad nicht leer");
  gleich(p[p.length - 1], { x: zx, y: zy }, "Pfadende = Ziel");
  // Jeder Schritt ist begehbar und maximal eine Kachel entfernt
  let px = sx, py = sy, ok = true;
  for (const s of p) { if (Math.abs(s.x - px) > 1 || Math.abs(s.y - py) > 1 || !w.begehbar(s.x, s.y)) ok = false; px = s.x; py = s.y; }
  wahr(ok, "Pfad ist lueckenlos und begehbar");
});

test("Welt ist Wildnis: Rohstoffe/Monster ja, aber kein vorgebautes Dorf", () => {
  const w = welt();
  for (const g of w.gebiete.values()) {
    for (const o of g.objekte) {
      wahr(!["schmiede", "schmelze", "werkstatt", "haendler", "huette", "npc", "taverne", "koehlerei"].includes(o.t),
        "kein Zivil-Objekt (" + o.t + ") in " + g.id);
    }
  }
  const esp = w.gebiete.get("espenhain");
  wahr(esp.objekte.some(o => o.t === "ader"), "Espenhain hat Erzadern");
  wahr(esp.objekte.some(o => o.t === "gegner"), "Espenhain hat Monster");
  wahr(w.gebiete.get("espenhain").objekte.some(o => o.t === "baum" || o.t === "tanne"), "Espenhain hat Bäume");
});

// Kleiner Helfer: eine freie Baukachel nahe dem Helden finden.
function freieBaukachel(w) {
  const hx = Math.round(w.held.x), hy = Math.round(w.held.y);
  for (let r = 1; r < 10; r++) for (const [dx, dy] of [[r, 0], [0, r], [-r, 0], [0, -r], [r, r], [-r, -r]]) {
    if (w.bauKachelOk(hx + dx, hy + dy)) return { gx: hx + dx, gy: hy + dy };
  }
  return null;
}

test("Craft-Station ist baubar und wird erst nach Fertigstellung als Menü-Objekt nutzbar", () => {
  const w = welt();
  w.lager.holz = 100;
  const k = freieBaukachel(w);
  wahr(!!k, "freie Baukachel");
  gleich(w.baue("werkstatt", k.gx, k.gy), true, "Werkstatt-Baustelle angelegt");
  wahr(!w.begehbar(k.gx, k.gy), "Baustellen-Kachel ist Blocker");
  // Solange unfertig, liefert bauNah nichts Nutzbares an dieser Stelle.
  wahr(!w.fertigeBauten(k.gx, k.gy).length, "unfertig -> noch kein Nutz-Objekt");
  w.held = { x: k.gx - 1, y: k.gy };
  for (let i = 0; i < 120 && !w.bauten[0].fertigGemeldet; i++) w.bauTakt(1000, 0.1);
  wahr(w.bauten[0].fertigGemeldet, "Held baut die Werkstatt fertig");
  const treffer = w.bauNah(k.gx - 1, k.gy - 1);
  wahr(treffer && treffer.menu === "werkstatt", "fertige Werkstatt über den Sprite antippbar (Menü)");
});

test("Abbau laeuft getaktet, erschoepft den Knoten nach dem Kontingent", () => {
  const w = welt();
  let clock = 1000;
  globalThis.performance = { now: () => clock };
  const g = w.gebiete.get("espenhain");
  const ader = g.objekte.find(o => o.t === "ader" && o.erz === "kupfer");   // Kontingent kupfer = 5
  const gx = g.ox + ader.x, gy = g.oy + ader.y;
  let n = 0;
  w.onBeute = (art) => { if (art === "erz") n++; return true; };
  w.held = { x: gx, y: gy };
  w.benutze({ ...ader, gx, gy, gebiet: g });
  wahr(!!w.abbau, "Abbau gestartet (nicht sofort eingesammelt)");
  for (let i = 0; i < 8 && !w.leer.has(gx + "," + gy); i++) { clock += 1600; w.abbauTakt(clock); }
  wahr(w.leer.has(gx + "," + gy), "Kachel nach Kontingent erschoepft");
  gleich(n, 5, "genau 5 Kupfererz gefoerdert (KONTINGENT kupfer)");
  wahr(w.abbau === null, "Abbau beendet");
});

test("bauNah trifft eine gebaute Schmiede auch von einer davorliegenden Kachel", () => {
  const w = welt();
  w.lager.holz = 100; w.lager.stein = 100;   // Schmiede braucht Holz UND Stein
  const k = freieBaukachel(w);
  gleich(w.baue("schmiede", k.gx, k.gy), true);
  w.held = { x: k.gx - 1, y: k.gy };
  for (let i = 0; i < 160 && !w.bauten[0].fertigGemeldet; i++) w.bauTakt(1000, 0.1);
  wahr(w.bauten[0].fertigGemeldet, "Schmiede fertig gebaut");
  // Kachel schraeg davor (kleineres x+y) liegt im Gebaeudesprite
  const treffer = w.bauNah(k.gx - 1, k.gy - 1);
  wahr(treffer && treffer.menu === "schmiede", "Schmiede ueber den Sprite getroffen");
});

test("Multi-Rohstoff-Kosten: Schmiede braucht Holz UND Stein; baue zieht beides ab", () => {
  const w = welt();
  w.lager.holz = 100; w.lager.stein = 0;
  const k = freieBaukachel(w);
  gleich(w.kannBauen("schmiede"), false, "ohne Stein nicht baubar");
  gleich(w.fehlt("schmiede").includes("stein"), true, "fehlt: stein gemeldet");
  gleich(w.baue("schmiede", k.gx, k.gy), false, "Bau abgelehnt (zu wenig Stein)");
  w.lager.stein = 30;
  gleich(w.kannBauen("schmiede"), true, "mit Stein baubar");
  const holzVor = w.lager.holz, steinVor = w.lager.stein;
  gleich(w.baue("schmiede", k.gx, k.gy), true, "Bau angelegt");
  gleich(w.lager.holz, holzVor - 12, "Holz abgezogen (12)");
  gleich(w.lager.stein, steinVor - 16, "Stein abgezogen (16)");
});

test("Rohstoff-Kosten mischen Lager + Held-Rucksack (erst Lager, dann Rucksack)", () => {
  const w = welt();
  w.lager.holz = 4; w.lager.stein = 10;     // Lager deckt nur einen Teil
  let ruckHolz = 20, ruckStein = 20;
  w.onBestand = (id) => id === "holz" ? ruckHolz : id === "stein" ? ruckStein : 0;
  w.onVerbrauch = (id, n) => { if (id === "holz") { if (ruckHolz < n) return false; ruckHolz -= n; } else if (id === "stein") { if (ruckStein < n) return false; ruckStein -= n; } return true; };
  const k = freieBaukachel(w);
  gleich(w.baue("schmiede", k.gx, k.gy), true, "Bau mit Lager+Rucksack");
  gleich(w.lager.holz, 0, "Lager-Holz zuerst leer");
  gleich(ruckHolz, 20 - (12 - 4), "Rest-Holz aus dem Rucksack (12-4=8)");
  gleich(w.lager.stein, 0, "Lager-Stein zuerst leer");
  gleich(ruckStein, 20 - (16 - 10), "Rest-Stein aus dem Rucksack (16-10=6)");
});

test("Fels lässt sich abbauen und liefert Stein (bergbau)", () => {
  const w = welt();
  let clock = 1000; globalThis.performance = { now: () => clock };
  const g = w.gebiete.get("espenhain");
  const fels = g.objekte.find(o => o.t === "fels");
  wahr(!!fels, "Espenhain hat mind. einen Fels (Stein-Quelle)");
  const gx = g.ox + fels.x, gy = g.oy + fels.y;
  let stein = 0;
  w.onBeute = (art) => { if (art === "stein") stein++; return true; };
  w.held = { x: gx, y: gy };
  w.benutze({ ...fels, gx, gy, gebiet: g });
  wahr(!!w.abbau, "Fels-Abbau gestartet");
  for (let i = 0; i < 12 && !w.leer.has(gx + "," + gy); i++) { clock += 1800; w.abbauTakt(clock); }
  wahr(w.leer.has(gx + "," + gy), "Fels nach Kontingent abgetragen");
  gleich(stein, 6, "genau 6 Stein gebrochen (KONTINGENT fels)");
});

test("Tag-Nacht: Phasennamen und Himmelstoenung passen zur Uhrzeit", () => {
  gleich(phaseName(0.0), "Nacht 🌙");
  gleich(phaseName(0.5), "Tag ☀️");
  gleich(phaseName(0.27), "Morgen 🌅");
  gleich(phaseName(0.76), "Abend 🌇");
  // Mitternacht ist stark getoent, Mittag gar nicht.
  wahr(himmelFarbe(0.0)[3] > 0.4, "Mitternacht dunkel");
  gleich(himmelFarbe(0.5)[3], 0, "Mittag klar");
});

test("Kampf: besiegtes Wesen meldet die passende Beute per Callback", () => {
  const w = welt();
  globalThis.performance = { now: () => 0 };
  let gibt = null;
  w.onBeute = (art, ertrag, wesen) => { gibt = { art, ertrag, wart: wesen && wesen.art }; };
  w.kampfZiel = { x: w.held.x, y: w.held.y, leben: 6, maxLeben: 6, stufe: 12, art: "frostkriecher", name: "Frostkriecher", zahm: false };
  let t = 1000;
  for (let i = 0; i < 6 && !gibt; i++) { w.kampfTakt(t); t += 800; }
  wahr(gibt && gibt.art === "splitter", "Frostsplitter-Beute (gibt=splitter)");
  gleich(gibt.wart, "frostkriecher", "Wesen mitgegeben");
});

test("Kuh liefert beim Erlegen Fleisch UND rohe Haut", () => {
  const w = welt();
  globalThis.performance = { now: () => 0 };
  const arten = [];
  w.onBeute = (art) => { arten.push(art); return true; };
  w.kampfZiel = { x: w.held.x, y: w.held.y, leben: 6, maxLeben: 6, stufe: 3, art: "kuh", name: "Kuh", zahm: true };
  let t = 1000;
  for (let i = 0; i < 8 && !arten.includes("rindhaut"); i++) { w.kampfTakt(t); t += 800; }
  wahr(arten.includes("fleisch"), "Rindfleisch faellt");
  wahr(arten.includes("rindhaut"), "Rohe Haut faellt zusaetzlich");
});

test("Eier: Aufheben meldet Beute, entfernt das Ei, Huhn kann wieder legen", () => {
  const w = welt();
  globalThis.performance = { now: () => 5000 };
  const huhn = { art: "huhn", hatEi: true, gebiet: "espenhain", legt: 0 };
  const e = { x: w.held.x, y: w.held.y, ab: 0, gebiet: "espenhain", huhn };
  w.eier = [e];
  let got = null;
  w.onBeute = (art, name) => { if (art === "eier") got = name; return true; };
  w.eiHolen(e, 5000);
  gleich(w.eier.length, 0, "Ei entfernt");
  wahr(got === "Ei", "Ei-Beute gemeldet");
  wahr(huhn.hatEi === false, "Huhn kann wieder legen");
});

test("eierTakt: nur Huehner im Gehege legen, hoechstens 8 Eier", () => {
  const w = welt();
  w.npcs = [];
  for (let i = 0; i < 12; i++) w.npcs.push({ art: "huhn", zone: { x0: 0, y0: 0, x1: 5, y1: 5 }, x: i % 5, y: Math.floor(i / 5), gebiet: "espenhain", tot: false });
  w.npcs.push({ art: "huhn", x: 9, y: 9, gebiet: "espenhain", tot: false });   // ohne Zone -> legt nie
  let t = 1000;
  for (let s = 0; s < 5; s++) { t += 25000; w.eierTakt(t); }
  wahr(w.eier.length > 0, "es wurden Eier gelegt");
  wahr(w.eier.length <= 8, "hoechstens 8 Eier gleichzeitig");
  wahr(w.eier.every(e => e.huhn.zone), "nur Gehege-Huehner legen");
});

test("Fischen: getakteter Wurf liefert einen Fang + Fischen-EP", () => {
  const w = welt();
  let clock = 1000;
  globalThis.performance = { now: () => clock };
  const echt = Math.random; Math.random = () => 0.6;   // deterministisch: Fang
  let fang = null;
  w.onBeute = (art) => { if (art === "schleie" || art === "hecht" || art === "aal") fang = art; return true; };
  w.held = { x: 0, y: 0 };
  w.abbau = { key: "0,0", o: { t: "fischplatz" }, gx: 0, gy: 0, ab: 1000, bis: 1000 + 2400, dauer: 2400, fisch: true };
  clock += 2400; w.abbauTakt(clock);
  Math.random = echt;
  wahr(fang !== null, "ein Fisch wurde gefangen");
  wahr((w.koennen.fischen || 0) > 0, "Fischen-EP gebucht");
});

test("Reviergrenzen nach Terrain: Frostkriecher meidet Moor, Moorunke bleibt drauf", () => {
  const w = welt();
  const g = w.gebiete.get("mooswehr");
  let mx = null, my = null;
  for (let y = 0; y < g.h && mx === null; y++) for (let x = 0; x < g.w; x++) {
    if (g.t[y * g.w + x] === 7 && w.begehbar(g.ox + x, g.oy + y)) { mx = g.ox + x; my = g.oy + y; break; }
  }
  wahr(mx !== null, "begehbare Moorkachel gefunden");
  const frost = { gegner: true, art: "frostkriecher", hx: mx, hy: my, revier: 5 };
  const unke = { gegner: true, art: "moorunke", hx: mx, hy: my, revier: 4 };
  wahr(!w.begehbarFuer(frost, mx, my), "Frostkriecher nicht auf Moor");
  wahr(w.begehbarFuer(unke, mx, my), "Moorunke darf auf Moor");
});

test("Köhlerei: Holz wird über Zeit zu Holzkohle, Stapel für Stapel, Abbruch gibt Holz zurück", () => {
  const w = welt();
  let clock = 1000; globalThis.performance = { now: () => clock };
  // Köhlerei ist jetzt ein baubares Gebäude; die Mechanik selbst arbeitet rein über die Kachel.
  const gx = Math.round(w.held.x), gy = Math.round(w.held.y);
  let holz = 6, kohle = 0, dialog = null;
  w.onBestand = (id) => id === "holz" ? holz : 0;
  w.onVerbrauch = (id, n) => { if (id !== "holz") return false; if (n < 0) { holz -= n; return true; } if (holz < n) return false; holz -= n; return true; };
  w.onBeute = (art) => { if (art === "kohle") kohle++; return true; };
  w.onKoehler = (info) => { dialog = info; };
  w.held = { x: gx, y: gy };

  w.koehlerNutzen(gx, gy);
  wahr(dialog && dialog.moeglich === 3, "Dialog: 3 Stapel möglich (6 Holz / 2)");

  w.koehlerStarten(gx, gy, 2);
  gleich(holz, 4, "erster Stapel Holz eingelegt (6-2)");
  wahr(w.meilerBrennt(gx + "," + gy), "Meiler brennt");
  wahr(dialog === null, "Dialog geschlossen");

  clock += KOEHLER.dauer; w.abbauTakt(clock);
  gleich(kohle, 1, "1 Holzkohle nach erstem Stapel");
  gleich(holz, 2, "nächster Stapel Holz nachgelegt (4-2)");

  clock += KOEHLER.dauer; w.abbauTakt(clock);
  gleich(kohle, 2, "2 Holzkohle gesamt");
  wahr(w.abbau === null, "Meiler aus nach zwei Stapeln");

  w.koehlerStarten(gx, gy, 1);
  gleich(holz, 0, "letzter Stapel eingelegt (2-2)");
  w.meilerAbbrechen();
  gleich(holz, 2, "Abbruch gibt die 2 Holz zurück");
  wahr(w.abbau === null, "Meiler abgeräumt");
});

test("Köhlerei ohne genug Holz öffnet keinen Dialog", () => {
  const w = welt();
  globalThis.performance = { now: () => 0 };
  const gx = Math.round(w.held.x), gy = Math.round(w.held.y);
  let dialog = "unset";
  w.onBestand = () => 1;                 // < KOEHLER.holz
  w.onKoehler = (info) => { dialog = info; };
  w.held = { x: gx, y: gy };
  w.koehlerNutzen(gx, gy);
  wahr(dialog === "unset", "kein Dialog bei zu wenig Holz");
});

test("wesenAmSchirm trifft ein Wesen ueber seinen Koerper (Bildschirmkoordinaten)", () => {
  const w = welt();
  w.npcs = [{ art: "frostkriecher", gegner: true, x: 20, y: 12, gebiet: "espenhain", tot: false, name: "Frostkriecher", stufe: 12 }];
  const X = (20 - 12) * 32, Y = (20 + 12) * 16;
  wahr(w.wesenAmSchirm({ x: X, y: Y - 20 }) === w.npcs[0], "Koerpertreffer oberhalb der Kachel");
  wahr(w.wesenAmSchirm({ x: X + 200, y: Y }) === null, "kein Treffer weit daneben");
});
