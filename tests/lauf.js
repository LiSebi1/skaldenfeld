// Sammel-Testlauf: importiert alle Testdateien und gibt am Ende den Bericht aus.
import { bericht } from "./pruef.js";

console.log("Skaldenfeld – Testlauf\n");

await import("./gebietskarte.test.js");
await import("./karten.test.js");
await import("./wirtschaft.test.js");
await import("./bewohner.test.js");
await import("./standort.test.js");
await import("./vorkommen.test.js");
await import("./armee.test.js");
await import("./hrafnkel.test.js");
await import("./erzkette.test.js");
await import("./ki.test.js");
await import("./mission.test.js");
await import("./flucht.test.js");
await import("./frosterobern.test.js");
await import("./weltkarte.test.js");
await import("./stahl.test.js");
await import("./handel.test.js");
await import("./hafen.test.js");
await import("./einheiten2.test.js");
await import("./grossekarte.test.js");
await import("./baumenue.test.js");
await import("./vollbild.test.js");
await import("./konto.test.js");
await import("./registrierung.test.js");
await import("./admin.test.js");
await import("./ton.test.js");
await import("./erzaehler.test.js");
await import("./treffer.test.js");
await import("./zugang.test.js");
await import("./grenze.test.js");
await import("./frostraben.test.js");
await import("./melder.test.js");
await import("./installieren.test.js");
await import("./neuigkeiten.test.js");
await import("./spur.test.js");
await import("./version.test.js");
await import("./gebietsangriff.test.js");
await import("./bot.test.js");
await import("./zuschaubot.test.js");
await import("./lauf-mitschauen.test.js");
await import("./mitschauen.test.js");
await import("./weg-eigenes-land.test.js");
await import("./faehigkeit-grafik.test.js");

bericht();
