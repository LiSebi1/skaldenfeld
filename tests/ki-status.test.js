import { test, gleich, wahr } from "./pruef.js";
import { kiPruefen, kiNeu, kiAufnehmen, kiAnsicht, KI_GRENZEN } from "../server/ki-status.js";

console.log("Lokale KI, Stand am Server (tests/ki-status.test.js):");

const JETZT = Date.UTC(2026, 11, 25, 17, 30);

function gueltigeMeldung() {
  return {
    rechner: [{
      id: "cluster",
      zustand: "arbeitet",
      modell: "Test-Modell",
      gruppen: [{
        name: "Gruppe A",
        karten: [{
          name: "GPU 0",
          last: 50,
          belegt: 10,
          gesamt: 24,
          temperatur: 60,
          benutzt: true,
          fehler: null
        }]
      }]
    }],
    auftraege: [{
      id: "auftrag1",
      titel: "Testauftrag",
      rechner: "cluster",
      start: JETZT - 3600000,
      fertig: JETZT - 1800000,
      ergebnis: "uebernommen",
      verlauf: [{ art: "ok", text: "Fertig" }]
    }]
  };
}

test("Gültige Meldung", () => {
  const res = kiPruefen(gueltigeMeldung(), JETZT);
  wahr(res.ok, "Meldung sollte gültig sein");
  gleich(res.stand.rechner.length, 1, "Ein Rechner");
  gleich(res.stand.auftraege.length, 1, "Ein Auftrag");
});

test("Unbekannte Felder verschwinden", () => {
  const b = gueltigeMeldung();
  b.rechner[0].unbekannt = "test";
  b.auftraege[0].unbekannt = "test";
  const res = kiPruefen(b, JETZT);
  wahr(res.ok, "Meldung sollte gültig sein");
  wahr(!("unbekannt" in res.stand.rechner[0]), "Unbekanntes Feld bei Rechner fehlt");
  wahr(!("unbekannt" in res.stand.auftraege[0]), "Unbekanntes Feld bei Auftrag fehlt");
});

test("Unbekannte Rechner-ID abgelehnt", () => {
  const b = gueltigeMeldung();
  b.rechner[0].id = "unbekannt";
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "Unbekannte Rechner-ID.", "Grund korrekt");
});

test("Unbekannter Zustand abgelehnt", () => {
  const b = gueltigeMeldung();
  b.rechner[0].zustand = "unbekannt";
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "Unbekannter Zustand.", "Grund korrekt");
});

test("Zu viele Rechner abgelehnt", () => {
  const b = gueltigeMeldung();
  b.rechner.push({ id: "ki3", zustand: "frei", modell: "M", gruppen: [] });
  b.rechner.push({ id: "pc", zustand: "aus", modell: "M", gruppen: [] });
  b.rechner.push({ id: "cluster", zustand: "frei", modell: "M", gruppen: [] });
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "Zu viele Rechner.", "Grund korrekt");
});

test("Zu viele Gruppen abgelehnt", () => {
  const b = gueltigeMeldung();
  b.rechner[0].gruppen = Array.from({ length: 5 }, (_, i) => ({ name: `G${i}`, karten: [] }));
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "Zu viele Gruppen.", "Grund korrekt");
});

test("Zu viele Karten abgelehnt", () => {
  const b = gueltigeMeldung();
  b.rechner[0].gruppen[0].karten = Array.from({ length: 13 }, (_, i) => ({ name: `K${i}` }));
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "Zu viele Karten.", "Grund korrekt");
});

test("Zu viele Aufträge abgelehnt", () => {
  const b = gueltigeMeldung();
  b.auftraege = Array.from({ length: 5 }, (_, i) => ({
    id: `a${i}`, titel: `T${i}`, rechner: "cluster",
    start: JETZT - 1000, fertig: JETZT, ergebnis: "uebernommen", verlauf: []
  }));
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "Zu viele Aufträge.", "Grund korrekt");
});

test("Unbekannte Verlaufsart abgelehnt", () => {
  const b = gueltigeMeldung();
  b.auftraege[0].verlauf[0].art = "unbekannt";
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "Unbekannte Verlaufsart.", "Grund korrekt");
});

test("Unbekanntes Ergebnis abgelehnt", () => {
  const b = gueltigeMeldung();
  b.auftraege[0].ergebnis = "unbekannt";
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "Unbekanntes Ergebnis.", "Grund korrekt");
});

test("Text wird gekürzt", () => {
  const b = gueltigeMeldung();
  b.rechner[0].modell = "a".repeat(5000);
  const res = kiPruefen(b, JETZT);
  wahr(res.ok, "Meldung sollte gültig sein");
  gleich(res.stand.rechner[0].modell.length, KI_GRENZEN.text, "Text gekürzt");
});

test("Steuerzeichen entfernt", () => {
  const b = gueltigeMeldung();
  b.rechner[0].modell = "a\u0000b\nc";
  const res = kiPruefen(b, JETZT);
  wahr(res.ok, "Meldung sollte gültig sein");
  gleich(res.stand.rechner[0].modell, "ab\nc", "Steuerzeichen entfernt, Zeilenumbruch bleibt");
});

test("Zahlen begrenzt", () => {
  const b = gueltigeMeldung();
  b.rechner[0].gruppen[0].karten[0].last = 150;
  b.rechner[0].gruppen[0].karten[0].belegt = 2000000;
  b.rechner[0].gruppen[0].karten[0].temperatur = 200;
  const res = kiPruefen(b, JETZT);
  wahr(res.ok, "Meldung sollte gültig sein");
  const k = res.stand.rechner[0].gruppen[0].karten[0];
  gleich(k.last, null, "last null wenn > 100");
  gleich(k.belegt, null, "belegt null wenn > 1 Million (Festplatten haben mehr als 1000 GB)");
  gleich(k.temperatur, null, "temperatur null wenn > 150");
});

test("Zwei laufende Aufträge auf einem Rechner abgelehnt", () => {
  const b = gueltigeMeldung();
  b.auftraege = [
    { id: "a1", titel: "T1", rechner: "cluster", start: JETZT - 1000, fertig: null, ergebnis: null, verlauf: [] },
    { id: "a2", titel: "T2", rechner: "cluster", start: JETZT - 1000, fertig: null, ergebnis: null, verlauf: [] }
  ];
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "Mehr als ein laufender Auftrag pro Rechner.", "Grund korrekt");
});

test("Start in der Zukunft abgelehnt", () => {
  const b = gueltigeMeldung();
  b.auftraege[0].start = JETZT + 7200000;
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "start darf nicht mehr als 1 Stunde in der Zukunft liegen.", "Grund korrekt");
});

test("Fertig in der Zukunft abgelehnt", () => {
  const b = gueltigeMeldung();
  b.auftraege[0].fertig = JETZT + 7200000;
  const res = kiPruefen(b, JETZT);
  wahr(!res.ok, "Sollte abgelehnt werden");
  gleich(res.grund, "fertig darf nicht mehr als 1 Stunde in der Zukunft liegen.", "Grund korrekt");
});

test("Verlauf wird auf 120 gekürzt", () => {
  const b = gueltigeMeldung();
  b.auftraege[0].verlauf = Array.from({ length: 130 }, (_, i) => ({ art: "ok", text: `V${i}` }));
  const res = kiPruefen(b, JETZT);
  wahr(res.ok, "Meldung sollte gültig sein");
  gleich(res.stand.auftraege[0].verlauf.length, 120, "Verlauf gekürzt");
  gleich(res.stand.auftraege[0].verlauf[0].text, "V10", "Letzte 120 behalten");
});

test("Gleiche ID ersetzt", () => {
  const z = kiNeu();
  const stand1 = { rechner: [], auftraege: [{ id: "a1", titel: "T1", rechner: "cluster", start: 1000, fertig: 2000, ergebnis: "uebernommen", verlauf: [] }] };
  kiAufnehmen(z, stand1, 3000);
  
  const stand2 = { rechner: [], auftraege: [{ id: "a1", titel: "T2", rechner: "cluster", start: 1000, fertig: 4000, ergebnis: "nachgebessert", verlauf: [] }] };
  kiAufnehmen(z, stand2, 5000);
  
  gleich(z.liste.length, 1, "Nur ein Eintrag");
  gleich(z.liste[0].titel, "T2", "Ersetzt");
  gleich(z.liste[0].ergebnis, "nachgebessert", "Ergebnis ersetzt");
});

test("Höchstzahl der Liste", () => {
  const z = kiNeu();
  const stand = { rechner: [], auftraege: [] };
  for (let i = 0; i < 250; i++) {
    stand.auftraege.push({ id: `a${i}`, titel: `T${i}`, rechner: "cluster", start: 1000 + i, fertig: 2000 + i, ergebnis: "uebernommen", verlauf: [] });
  }
  kiAufnehmen(z, stand, 3000);
  
  gleich(z.liste.length, KI_GRENZEN.liste, "Maximal 200 Einträge");
  gleich(z.liste[0].id, "a249", "Neueste zuerst");
});

test("Laufend leer nach 90 s", () => {
  const z = kiNeu();
  const stand = { rechner: [], auftraege: [{ id: "a1", titel: "T1", rechner: "cluster", start: 1000, fertig: null, ergebnis: null, verlauf: [] }] };
  kiAufnehmen(z, stand, 1000);
  
  const ansicht1 = kiAnsicht(z, 1000 + 89000);
  gleich(ansicht1.laufend.length, 1, "Laufend sichtbar nach 89s");
  
  const ansicht2 = kiAnsicht(z, 1000 + 91000);
  gleich(ansicht2.laufend.length, 0, "Laufend leer nach 91s");
});

test("Heute und Stunden mit festen Zeiten", () => {
  const z = kiNeu();
  const stand = { rechner: [], auftraege: [
    { id: "a1", titel: "T1", rechner: "cluster", start: Date.UTC(2026, 11, 25, 16, 0), fertig: Date.UTC(2026, 11, 25, 17, 0), ergebnis: "uebernommen", verlauf: [] },
    { id: "a2", titel: "T2", rechner: "cluster", start: Date.UTC(2026, 11, 25, 17, 0), fertig: Date.UTC(2026, 11, 25, 18, 0), ergebnis: "nachgebessert", verlauf: [] }
  ] };
  kiAufnehmen(z, stand, JETZT);
  
  const ansicht = kiAnsicht(z, JETZT);
  
  gleich(ansicht.heute.anzahl, 2, "Zwei Aufträge heute");
  gleich(ansicht.heute.minuten, 120, "120 Minuten");
  gleich(ansicht.heute.uebernommen, 1, "Ein uebernommen");
  gleich(ansicht.heute.nachgebessert, 1, "Ein nachgebessert");
  
  const idx17 = 23;   // laufende Stunde
  const idx16 = 22;
  
  wahr(ansicht.stunden[idx17] >= 0.5 && ansicht.stunden[idx17] <= 60.5, "Stunde 17 hat Minuten");
  wahr(ansicht.stunden[idx16] >= 0.5 && ansicht.stunden[idx16] <= 60.5, "Stunde 16 hat Minuten");
});

test("Auftrag über eine Stundengrenze", () => {
  const z = kiNeu();
  const stand = { rechner: [], auftraege: [
    { id: "a1", titel: "T1", rechner: "cluster", start: Date.UTC(2026, 11, 25, 16, 30), fertig: Date.UTC(2026, 11, 25, 17, 30), ergebnis: "uebernommen", verlauf: [] }
  ] };
  kiAufnehmen(z, stand, JETZT);
  
  const ansicht = kiAnsicht(z, JETZT);
  
  const idx17 = 23;   // laufende Stunde
  const idx16 = 22;
  
  gleich(ansicht.stunden[idx17], 30, "30 Minuten in Stunde 17");
  gleich(ansicht.stunden[idx16], 30, "30 Minuten in Stunde 16");
});

test("Auswahl Cluster oder KI 3: Zahlen und Stunden je Rechner, zusammen wie bisher", () => {
  const J = Date.UTC(2026, 11, 25, 17, 30), z = kiNeu(), u = (h, m) => Date.UTC(2026, 11, 25, h, m);
  kiAufnehmen(z, { rechner: [], auftraege: [{ id: "a", titel: "A", rechner: "cluster", start: u(16, 0), fertig: u(16, 30), ergebnis: "uebernommen", verlauf: [] }, { id: "b", titel: "B", rechner: "ki3", start: u(17, 0), fertig: u(17, 20), ergebnis: "verworfen", verlauf: [] }] }, J);
  const v = kiAnsicht(z, J), c = v.nach.cluster, k = v.nach.ki3;
  gleich([v.heute.anzahl, c.heute.anzahl, c.heute.minuten, c.heute.uebernommen, k.heute.minuten, k.heute.verworfen, c.stunden[22], k.stunden[23], v.stunden[22]].join(), "2,1,30,1,20,1,30,20,30");
  gleich(c.stunden[23], 0); gleich(k.heute.uebernommen, 0);
});
