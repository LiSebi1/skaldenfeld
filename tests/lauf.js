// Sammel-Testlauf: importiert alle Testdateien und gibt am Ende den Bericht aus.
import { bericht } from "./pruef.js";

console.log("Skaldenfeld – Testlauf\n");

await import("./levelkurve.test.js");
await import("./inventar.test.js");
await import("./skills.test.js");
await import("./schmieden.test.js");
await import("./kampf.test.js");
await import("./wegfindung.test.js");
await import("./kamera.test.js");
await import("./auftraege.test.js");
await import("./hitze.test.js");
await import("./konten.test.js");
await import("./weltkarte.test.js");
await import("./spielwelt.test.js");
await import("./spielerdaten.test.js");
await import("./wachter.test.js");
await import("./story.test.js");
await import("./gebietskarte.test.js");
await import("./karten.test.js");
await import("./wirtschaft.test.js");
await import("./bewohner.test.js");
await import("./standort.test.js");
await import("./vorkommen.test.js");
await import("./armee.test.js");
await import("./erzkette.test.js");
await import("./ki.test.js");
await import("./mission.test.js");
await import("./version.test.js");

bericht();
