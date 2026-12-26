// Computer-Gegner im Freien Spiel („1 gegen 1“, Wunsch Sebastian 26.12.2026): Ränge, Spielwerte je Rang und Sieg. Reine Logik, deterministisch.
// Bauen, Ausbreiten und Angreifen macht weiterhin ki.js (Rabenclan); hier steht, was er in welchem Rang darf.
// Auswahl: z.frei.gegner = { platz, fraktion, tempo }. Laufender Zustand: z.gegner = { fraktion, tempo, platz, rang, kampf, besiegt, ausbau }.
import { RAENGE } from "./aufstiegdaten.js";
import { rangName } from "./aufstieg.js";
import { bauPlatzPasst } from "./ki.js";
import { einheitErzeugen, begehbar } from "./armee.js";
import { naechsteBegehbare } from "./wege.js";
import { t } from "../sprache.js";

export const RANG_MAX = RAENGE.length;
// faktor: so schnell läuft seine Zeit (Ränge, Einnahmen, Pausen); krieger: Anteil an der Heeresgröße des Rangs
export const TEMPO = { langsam: { faktor: 0.7, krieger: 0.75 }, gleich: { faktor: 1, krieger: 1 }, schnell: { faktor: 1.35, krieger: 1.2 } };
// Punkte = Spielminuten × faktor + sein Anteil am übrigen Land × 16 (jede Kartengröße gleich); ab so vielen Punkten beginnt Rang 1, 2, 3, 4
const RANG_AB = [0, 12, 30, 52], PUNKTE_LAND = 16;
const NIE = 999999;                 // „kein Angriff geplant“ (wie in den Missionen)
export const ERSTER_ANGRIFF_S = 720;   // bei „gleich“ (langsam gut 17 Minuten, schnell knapp 9)
const VORLAUF_S = 60;               // nach dem Aufstieg zum Dorf so lange noch Ruhe
const AUSBAU_S = 25;                // so oft baut er höchstens ein Gebäude aus (÷ faktor)

// Je Rang: Heer (ohne Wachen und Besatzungen), kleinstes Heer für einen Angriff, Pause danach, Gebiete durch Besetzen (Anteil der Karte), höchste Gebäudestufe, Zuschlag im Kampf, neue Wachen am Stammsitz beim Aufstieg
const RANG = [
  { krieger: 2, angriff_ab: 99, pause: 300, anteil: 0.25, stufe: 1, kampf: { angriff: 0, ruestung: 0 }, besetzen: { holz: 40, nahrung: 40 } },
  { krieger: 6, angriff_ab: 4, pause: 330, anteil: 0.4, stufe: 2, kampf: { angriff: 1, ruestung: 0 }, besetzen: { holz: 60, nahrung: 60 }, wache: 1 },
  { krieger: 10, angriff_ab: 5, pause: 300, anteil: 0.55, stufe: 2, kampf: { angriff: 2, ruestung: 1 }, besetzen: { holz: 80, nahrung: 80, stein: 30 }, wache: 1 },
  { krieger: 15, angriff_ab: 6, pause: 270, anteil: 1, stufe: 3, kampf: { angriff: 4, ruestung: 1 }, besetzen: { holz: 100, nahrung: 100, stein: 50 }, wache: 2 }
];
const START_GEBAEUDE = ["holzfaeller", "jaeger"];
export const START_WACHE = ["gegner_jarl", "gegner_krieger", "gegner_krieger", "gegner_krieger", "gegner_krieger"];   // Jarl Hrafnkel und seine Wache am Stammsitz

const tempoVon = (tempo) => TEMPO[tempo] || TEMPO.gleich;
// Ab dieser Spielminute kann er frühestens angreifen (für Texte: Kriegsrat, Regeln)
export const ersterAngriffMin = (tempo) => Math.round(ERSTER_ANGRIFF_S / tempoVon(tempo).faktor / 60);
const runde = (x) => Math.round(x * 1000) / 1000;

// Name und Anführer für die Anzeige
export function gegnerName(fraktion) {
  return fraktion === "frost" ? { name: t("Frostwesen", "Frost Creatures"), anfuehrer: t("Nebelhauch", "Mistbreath") } : { name: t("Rabenclan", "Raven Clan"), anfuehrer: "Jarl Hrafnkel" };
}

// Was der Rang erlaubt, als Einstellungen für ki.js
export function rangWerte(rang, tempo, gebieteGesamt) {
  const r = RANG[Math.max(1, Math.min(RANG_MAX, rang)) - 1], T = tempoVon(tempo);
  return { max_krieger: Math.round(r.krieger * T.krieger), min_heer_angriff: r.angriff_ab, angriff_pause_s: Math.round(r.pause / T.faktor), max_gebiete: Math.max(2, Math.round(gebieteGesamt * r.anteil)), besetzen_kosten: r.besetzen };
}

// Grundeinstellung für karte.ki (freiesspiel.js karteVorbereiten): eigene Wirtschaft des Rabenclans im Takt des Tempos, keine Frost-Überfälle (dafür fehlen die Eishöhlen)
export function gegnerKi(heim, tempo, gebieteGesamt) {
  const f = tempoVon(tempo).faktor, mal = (o) => Object.fromEntries(Object.entries(o).map(([k, n]) => [k, runde(n * f)]));
  return { raben: { heim, start_heer: 0, erster_angriff_s: NIE, erweitern_ab_s: Math.round(240 / f), pause_nach_eroberung_s: Math.round(210 / f), wachstum_s: Math.round(45 / f), entscheidung_s: 8,
    grund_je_gebiet: mal({ holz: 0.09, nahrung: 0.06 }),
    je_gebaeude: Object.fromEntries(Object.entries({ holzfaeller: { holz: 0.15 }, jaeger: { nahrung: 0.1 }, hof: { nahrung: 0.13 }, getreidefarm: { nahrung: 0.12 }, fischer: { nahrung: 0.1 }, steinmetz: { stein: 0.1 } }).map(([k, o]) => [k, mal(o)])),
    stufen_ertrag: 0.35, wohnen_je_stufe: 2, naechstes_zuerst: true, land_zuerst: true, heer_vor_sparen: 2, verteidigen: true, rueckzug_anteil: 0.4, vorsicht: 0.4, ungeduld_s: Math.round(360 / f), nur_heer_zaehlt: true, kai_frei: true,
    ...rangWerte(1, tempo, gebieteGesamt) } };
}

const seineGebiete = (z) => Object.keys(z.besitz || {}).filter((id) => z.besitz[id] === "gegner");
// Rang des Gegners (1 Siedlung … 4 Stadt); 0 = es gibt keinen Gegner
export function gegnerRang(z) { return z.gegner ? z.gegner.rang || 1 : 0; }
// Rang, den er nach Spielzeit, Gebieten und Tempo verdient hat (gegnerTakt lässt ihn nie sinken)
export function rangVerdient(z) {
  const p = ((z.ki?.zeit || 0) / 60) * tempoVon(z.gegner?.tempo).faktor + PUNKTE_LAND * Math.max(0, seineGebiete(z).length - 1) / Math.max(1, Object.keys(z.besitz || {}).length - 1);
  let r = 1; while (r < RANG_MAX && p >= RANG_AB[r]) r++;
  return r;
}
export function gegnerBesiegt(z) { return !!z.gegner?.besiegt; }

function rangAnwenden(karte, z) {
  const g = z.gegner, r = z.ki.raben;
  Object.assign(r.cfg, rangWerte(g.rang, g.tempo, karte.gebiete.length));
  g.kampf = { ...RANG[g.rang - 1].kampf };   // wirkt in armee.js (wirksameWerte) auf alle seine Krieger
}

// Nach kiAnlegen aufrufen, bei neuem und bei geladenem Dorf. Ohne Gegner passiert nichts.
export function gegnerAnlegen(karte, z, D) {
  const w = z.frei?.gegner;
  if (!w || !z.ki?.raben) return null;
  if (!z.gegner) {
    z.gegner = { fraktion: w.fraktion, tempo: w.tempo, platz: w.platz, rang: 1, besiegt: false, ausbau: AUSBAU_S };
    const heim = karte.gebiete.find((g) => g.id === z.ki.raben.heim), liste = heim && z.ki.bebaut[heim.id];
    if (z.ki.raben.aktiv) for (const typ of START_GEBAEUDE) {
      const nr = liste.findIndex((b, i) => !b && bauPlatzPasst(karte, z, D, heim, i, typ) > 0);
      if (nr >= 0) liste[nr] = { typ, stufe: 1, bau: null, clan: "raben" };
    }
  }
  if (!z.gegner.besiegt) rangAnwenden(karte, z);   // kiAnlegen setzt beim Laden die Grundwerte
  return z.gegner;
}

// Aufstieg: mehr Wachen am Stammsitz (sie bleiben dort und verteidigen ihn)
function wacheVerstaerken(karte, z, E, themen) {
  const heim = karte.gebiete.find((g) => g.id === z.ki.raben.heim), n = RANG[z.gegner.rang - 1].wache || 0;
  if (!heim || !z.armee || z.besitz[heim.id] !== "gegner") return;
  const ok = begehbar(karte, themen, z), drin = (x, y) => ok(x, y) && karte.gebietVon[y * karte.breite + x] === heim.index;
  for (let i = 0; i < n; i++) {
    const w = (i / n) * Math.PI * 2 + z.gegner.rang, p = naechsteBegehbare(karte.breite, karte.hoehe, drin, heim.mitte.x + 0.5 + Math.cos(w) * 1.6, heim.mitte.y + 0.5 + Math.sin(w) * 1.6, 6);
    if (p) einheitErzeugen(z, E, "gegner_krieger", p, { clan: "raben", rolle: "garnison", heim: heim.id, wache: { x: p.x, y: p.y } });
  }
}

// Baut nach und nach seine Gebäude aus, soweit der Rang es erlaubt und das Lager reicht (Langhaus zuerst, sonst die niedrigste Stufe)
function ausbauen(z, D) {
  const r = z.ki.raben, max = RANG[z.gegner.rang - 1].stufe;
  let best = null;
  for (const gid of seineGebiete(z)) if (!z.eroberung?.[gid]) for (const b of z.ki.bebaut[gid] || []) {
    if (!b || b.bau || b.lager) continue;
    const def = D.gebaeude[b.typ]?.stufen[b.stufe]; if (!def || b.stufe >= max) continue;
    const wert = b.stufe * 10 - (b.typ === "langhaus" ? 5 : b.typ === "haus" ? 1 : 0);
    if ((!best || wert < best.wert) && Object.entries(def.kosten).every(([id, n]) => (r.lager[id] || 0) >= n)) best = { b, def, wert };
  }
  if (!best) return;
  for (const [id, n] of Object.entries(best.def.kosten)) r.lager[id] -= n;
  best.b.stufe++; best.b.bau = { rest: best.def.bauzeit, dauer: best.def.bauzeit };
}

// Stammsitz verloren, aber noch Land übrig: Er sammelt sich in seinem größten Gebiet
function stammsitzPruefen(karte, z) {
  const r = z.ki.raben; if (z.besitz[r.heim] === "gegner") return;
  const neu = karte.gebiete.filter((g) => z.besitz[g.id] === "gegner").sort((a, b) => b.bauplaetze.length - a.bauplaetze.length || a.index - b.index)[0];
  if (neu) r.heim = neu.id;
}

function besiegt(z) {
  z.gegner.besiegt = true;
  const r = z.ki.raben;
  r.aktiv = false; r.besiegt = true; r.feldzug = null; r.ausbildung = []; z.ki.uebernahmen = [];
  // Wer von ihm noch auf der Karte steht, zieht ab: Er kommt nicht zurück. Der fliehende Jarl läuft noch davon.
  if (z.armee) z.armee.einheiten = z.armee.einheiten.filter((u) => u.clan !== "raben");
  for (const [gid, e] of Object.entries(z.eroberung || {})) if (e.von === "raben") delete z.eroberung[gid];
}

// Nach kiTakt aufrufen (dt = Spielsekunden). Ereignisse: { art: "gegnerRang", rang }, { art: "gegnerBesiegt" } (einmalig)
export function gegnerTakt(karte, z, D, E, themen, dt) {
  const g = z.gegner, ev = [];
  if (!g || g.besiegt || !z.ki?.raben) return ev;
  if (!seineGebiete(z).length) { besiegt(z); ev.push({ art: "gegnerBesiegt" }); return ev; }
  stammsitzPruefen(karte, z);
  const r = rangVerdient(z), f = tempoVon(g.tempo).faktor;
  while (g.rang < r) {
    g.rang++; rangAnwenden(karte, z); wacheVerstaerken(karte, z, E, themen);
    if (g.rang === 2) z.ki.raben.naechsterAngriff = Math.round(Math.max(ERSTER_ANGRIFF_S / f, z.ki.zeit + VORLAUF_S));
    ev.push({ art: "gegnerRang", rang: g.rang });
  }
  g.ausbau -= dt;
  if (g.ausbau <= 0) { g.ausbau = AUSBAU_S / f; if (!z.ki.raben.spart) ausbauen(z, D); }   // spart er auf Land oder ein Gebäude, wartet der Ausbau
  return ev;
}

// Alles für die Anzeige; null = kein Gegner
export function gegnerInfo(karte, z) {
  const g = z.gegner; if (!g) return null;
  const r = z.ki.raben, krieger = (z.armee?.einheiten || []).filter((u) => u.clan === "raben" && u.lp > 0), rang = gegnerRang(z);
  return { fraktion: g.fraktion, ...gegnerName(g.fraktion), tempo: g.tempo, platz: g.platz, heim: r.heim, rang, rangName: rangName(rang), gebiete: seineGebiete(z), krieger: krieger.length, besiegt: g.besiegt,
    greiftAn: r.feldzug?.art === "angriff" ? r.feldzug.gid : null, angriffIn: g.besiegt || rang < 2 ? null : Math.max(0, Math.round(r.naechsterAngriff - z.ki.zeit)) };
}

// Kurze Zeilen für die Zielliste im Spiel; info = gegnerInfo(), ort(gid) = Name des Gebiets. null = kein Gegner (mehr)
export function gegnerZeilen(info, ort) {
  if (!info || info.besiegt) return null;
  const n = info.gebiete.length, min = Math.floor((info.angriffIn || 0) / 60);
  return { stand: `${info.name}: ${info.rangName} (${t("Rang", "rank")} ${info.rang}), ${n} ${n === 1 ? t("Gebiet", "territory") : t("Gebiete", "territories")}`, greiftAn: !!info.greiftAn,
    angriff: info.greiftAn ? t("Greift an: ", "Attacking: ") + ort(info.greiftAn) : info.angriffIn === null ? t("Plant noch keinen Angriff", "No attack planned yet")
      : info.angriffIn <= 0 ? t("Kann jederzeit angreifen", "May attack at any time") : min < 1 ? t("Angriff frühestens in weniger als 1 min", "Attack possible in less than 1 min") : t(`Angriff frühestens in ${min} min`, `Attack no sooner than in ${min} min`) };
}
