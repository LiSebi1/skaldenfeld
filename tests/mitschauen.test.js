// Mitschauen im Spiel (src/darstellung/mitschauen.js): Code-Parameter, Kamera, Zeiger, Ereignis-Puffer, Prüfwert, Bandtext
import { test, gleich, wahr } from "./pruef.js";
import { zuschauParam, zuschauLink, kameraDaten, kameraGeaendert, kameraFuer, zeigerDaten, zeigerZiel, ereignisPuffer, standDiagnose, bandText } from "../src/darstellung/mitschauen.js";

console.log("Mitschauen (src/darstellung/mitschauen.js):");

test("?zuschauen=CODE: gültig (auch klein), ungültig, fehlt", () => {
  gleich(zuschauParam("?zuschauen=qf62nv"), { code: "QF62NV" });
  gleich(zuschauParam("?mission=m1&zuschauen=ABC234"), { code: "ABC234" });
  gleich(zuschauParam("?zuschauen=ABC10O"), { ungueltig: true }, "0/O/1/I gibt es nicht");
  gleich(zuschauParam("?zuschauen=ABC"), { ungueltig: true }); gleich(zuschauParam("?zuschauen="), { ungueltig: true });
  gleich(zuschauParam("?mission=m1"), null); gleich(zuschauParam(""), null);
  gleich(zuschauLink("https://spiel.skaldenfeld.com/", "ABC234"), "https://spiel.skaldenfeld.com/?zuschauen=ABC234");
});
test("Kamera: relativer Zoom statt absolutem, auf anderem Gerät in dessen Grenzen", () => {
  gleich(kameraDaten({ x: 10.12345, y: 20, zoom: 2, fit: 0.5 }), { x: 10.123, y: 20, zoom: 2, rel: 4 });
  gleich(kameraDaten(null), null); gleich(kameraDaten({ x: NaN, y: 1, zoom: 1 }), null);
  wahr(!kameraGeaendert({ x: 1, y: 1, rel: 2 }, { x: 1.2, y: 1.1, rel: 2.003 }), "Kleinigkeiten zählen nicht");
  wahr(kameraGeaendert({ x: 1, y: 1, rel: 2 }, { x: 5, y: 1, rel: 2 }) && kameraGeaendert({ x: 1, y: 1, rel: 2 }, { x: 1, y: 1, rel: 2.5 }) && kameraGeaendert(null, { x: 1, y: 1, rel: 1 }));
  const eigen = { x: 0, y: 0, zoom: 0.3, fit: 0.3, min: 0.25, max: 3 };
  const k = kameraFuer(eigen, { x: 50, y: 60, rel: 4 }, (z) => z, 400, 800, {});
  gleich([k.x, k.y, Math.round(k.zoom * 100) / 100], [50, 60, 1.2], "rel 4 × eigene Übersicht");
  gleich(kameraFuer(eigen, { x: 1, y: 1, rel: 99 }, (z) => z).zoom, 3, "nicht über das eigene Maximum");
  gleich(kameraFuer(eigen, { x: 1, y: 1, rel: 0.1 }, (z) => z).zoom, 0.25, "nicht unter das eigene Minimum");
});
test("Zeiger: Anteil am Fenster, über der Karte die Kachel; beim Zuschauer wieder zum Bildschirmpunkt", () => {
  gleich(zeigerDaten("zeiger", { x: 700, y: 450 }, 1400, 900, null), { art: "zeiger", fx: 0.5, fy: 0.5 });
  gleich(zeigerDaten("klick", { x: 700, y: 450 }, 1400, 900, { x: 3.5, y: 4 }), { art: "klick", fx: 0.5, fy: 0.5, kx: 3.5, ky: 4 });
  gleich(zeigerDaten("zeiger", null, 1, 1), null); gleich(zeigerDaten("zeiger", { x: 1, y: 1 }, 0, 0), null);
  gleich(zeigerZiel({ fx: 0.5, fy: 0.25 }, 400, 800, null, null), { x: 200, y: 200 }, "ohne Kachel: Anteil");
  gleich(zeigerZiel({ fx: 0.5, fy: 0.5, kx: 2, ky: 3 }, 400, 800, { left: 10, top: 20 }, (x, y) => ({ x: x * 10, y: y * 10 })), { x: 30, y: 50 }, "mit Kachel: Karte + Pixel");
  gleich(zeigerZiel({}, 1, 1), null);
});
test("Ereignis-Puffer: Zeiger/Kamera/Tempo nur neuester Wert, Klicks alle in Reihenfolge, höchstens 40 je Paket", () => {
  const p = ereignisPuffer();
  p.schiebe({ art: "zeiger", fx: 0, fy: 0 }); p.schiebe({ art: "klick", fx: 0.1, fy: 0.1 }); p.schiebe({ art: "zeiger", fx: 0.9, fy: 0.9 });
  p.schiebe({ art: "tempo", tempo: 2 }); p.schiebe({ art: "tempo", tempo: 0 }); p.schiebe({ art: "klick", fx: 0.2, fy: 0.2 }); p.schiebe(null);
  const a = p.nimm();
  gleich(a.map((e) => e.art + (e.tempo !== undefined ? e.tempo : "")), ["zeiger", "klick", "tempo0", "klick"]); gleich(a[0].fx, 0.9);
  gleich(p.laenge(), 0);
  for (let i = 0; i < 100; i++) p.schiebe({ art: "klick", fx: 0, fy: 0 });
  gleich(p.nimm().length, 40); gleich(p.laenge(), 60);
  const q = ereignisPuffer(); q.schiebe({ art: "klick", fx: 0, fy: 0 }); const b = q.nimm(); q.schiebe({ art: "klick", fx: 1, fy: 1 }); q.zurueck(b); gleich(q.nimm().map((e) => e.fx), [0, 1], "Fehlgeschlagenes kommt wieder nach vorn");
});
test("Prüfwert: Spielzeit-, Einheiten- und Gebäude-Differenz (eigen − Leiter)", () => {
  const W = { alleGebaeude: (z) => z.g }, A = { spielerEinheiten: (z) => z.e };
  gleich(standDiagnose(W, A, { zeit: 110.04, g: [1, 2, 3], e: [1] }, { zeit: 100, g: [1, 2], e: [1, 2, 3] }), { dSpielzeit: 10, dEinheiten: -2, dGebaeude: 1 });
  gleich(standDiagnose(W, A, null, { zeit: 5, g: [], e: [] }).dSpielzeit, -5);
});
test("Bandtext: „👀 Du schaust zu · Lauf CODE · Bot spielt (normal)“, Pause, Ende", () => {
  gleich(bandText({ code: "ABC234", bot: { an: true, stil: "normal" }, tempo: 2 }), "👀 Du schaust zu · Lauf ABC234 · Bot spielt (normal)");
  gleich(bandText({ code: "ABC234", bot: { an: false }, tempo: 0 }), "👀 Du schaust zu · Lauf ABC234 · Mensch spielt · Pause");
  gleich(bandText({ code: "ABC234", ende: { grund: "Mission beendet (Sieg)" } }), "👀 Du schaust zu · Lauf ABC234 · beendet: Mission beendet (Sieg)");
  gleich(bandText({ code: "ABC234" }), "👀 Du schaust zu · Lauf ABC234");
});
