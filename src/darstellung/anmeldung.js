// Anmelde-/Ladebildschirm (1:1 nach Design-Handoff), lokal – kein Server.
// Kulissen-Durchlauf (Schmiede -> Frosttal -> Glut), Anmelden/Registrieren/Vergessen,
// zeitbasierter Ladebalken. Bei "Espenhain betreten" blendet sich das Fenster aus
// und meldet per Event "skaldenfeld:eingeloggt" (mit test-Flag) an das Spiel.

import { STANDARD_KONTEN, pruefeAnmeldung, registriere } from "../logik/konten.js";

const VERSION = "Skaldenfeld v0.7.3 · Espenhain-Patch";
const TIPPS = [
  "Kohle hebt das Glutbett, nicht die Hitze — die Hitze folgt der Glut.",
  "Barren entstehen nur im Schmelzofen, Waffen nur in der Schmiede.",
  "Ein Rucksackplatz je Stück: 24 Plätze, nichts stapelt sich.",
  "Froststahl kühlt den Schacht schneller aus. Vorher nachlegen.",
  "Der Frostkriecher im Frosttal schlägt langsam, aber tief.",
];
const SCHRITTE = ["Espenhain wird geladen", "Kacheln und Wege", "Glut wird entfacht", "Lager wird gelesen", "Willkommen in Espenhain"];
const KULISSEN = [["schmiede", "Schmiede"], ["frosttal", "Frosttal"], ["dunkel", "Glut"]];
const FOLGE = ["schmiede", "frosttal", "dunkel"];
const HIMMEL = { schmiede: ["#241b15", "#120e0b"], frosttal: ["#0e1b2b", "#16222f"], dunkel: ["#1b1310", "#0c0908"] };
const TOENUNG = { schmiede: "rgba(60,26,8,.14)", frosttal: "rgba(16,30,52,.34)", dunkel: "rgba(8,6,5,.34)" };

function zuf(x, s) {
  let h = ((x + 7) * 374761393 + (s || 0) * 1442695040) >>> 0;
  h = ((h ^ (h >>> 13)) * 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// eigene Keyframes (an-*) injizieren, damit sie nicht mit den Ofen-Keyframes kollidieren
const kf = document.createElement("style");
kf.textContent = `
@keyframes an-glut{0%,100%{opacity:.34}50%{opacity:.8}}
@keyframes an-glut2{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes an-funken{0%{opacity:0;transform:translate(0,0) scale(1)}18%{opacity:1}100%{opacity:0;transform:translate(6px,-46px) scale(.3)}}
@keyframes an-rauch{0%{opacity:0;transform:translate(0,0) scale(1)}25%{opacity:.5}100%{opacity:0;transform:translate(-14px,-90px) scale(2.4)}}
@keyframes an-schnee{0%{opacity:0;transform:translate(0,-20px)}12%{opacity:.9}100%{opacity:0;transform:translate(26px,520px)}}
@keyframes an-stern{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes an-schweben{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes an-schimmer{0%,100%{opacity:.18}50%{opacity:.5}}
@keyframes an-flug{from{transform:translateX(-58px) scale(1.09)}to{transform:translateX(52px) scale(1.09)}}
@keyframes an-flug-nah{from{transform:translateX(-104px) scale(1.12)}to{transform:translateX(96px) scale(1.12)}}
@keyframes an-polarlicht{0%,100%{opacity:.16;transform:translateX(-30px) skewX(-6deg)}50%{opacity:.48;transform:translateX(30px) skewX(6deg)}}
@keyframes an-steigen{0%{opacity:0;transform:translateY(0) scale(1)}20%{opacity:.9}100%{opacity:0;transform:translateY(-190px) scale(.35)}}`;
document.head.appendChild(kf);

// ---- Kulissen-SVG ----
function grads(ho, hu) {
  return `<radialGradient id="anGlut" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffb95c" stop-opacity=".55"/><stop offset="55%" stop-color="#f0872c" stop-opacity=".2"/><stop offset="100%" stop-color="#f0872c" stop-opacity="0"/></radialGradient>
    <radialGradient id="anMond" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#cfe6f5" stop-opacity=".4"/><stop offset="60%" stop-color="#7fb4d4" stop-opacity=".12"/><stop offset="100%" stop-color="#7fb4d4" stop-opacity="0"/></radialGradient>
    <linearGradient id="anHimmel" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${ho}"/><stop offset="100%" stop-color="${hu}"/></linearGradient>
    <radialGradient id="anVignette" cx="50%" cy="42%" r="72%"><stop offset="0%" stop-color="#000" stop-opacity="0"/><stop offset="70%" stop-color="#000" stop-opacity=".38"/><stop offset="100%" stop-color="#000" stop-opacity=".8"/></radialGradient>`;
}
function schmiedeInhalt() {
  let steine = "";
  for (let y = 0; y < 7; y++) for (let x = 0; x < 11; x++) {
    const r = zuf(x * 17 + y, 20);
    const farbe = r < .4 ? "#211b17" : r < .75 ? "#28211c" : "#1c1714";
    steine += `<rect x="${x * 122 + (y % 2 ? -60 : 0)}" y="${y * 58 + 24}" width="118" height="54" rx="3" fill="${farbe}" stroke="#171310" stroke-width="1.5" opacity=".9"/>`;
  }
  return `<g style="animation:an-flug 50s ease-in-out infinite alternate"><rect x="0" y="0" width="1200" height="720" fill="#1a1512"/><path d="M0 470 L1200 470 L1200 720 L0 720 Z" fill="#241b15"/>${steine}
    <g transform="translate(205,470)"><circle cx="0" cy="-70" r="130" fill="url(#anGlut)" style="animation:an-glut2 3.8s ease-in-out infinite"/><path d="M-96 0 L-80 -74 L-4 -74 L12 0 Z" fill="#3b352d"/><path d="M-96 0 L12 0 L12 30 L-96 30 Z" fill="#2d2822"/><ellipse cx="-42" cy="-74" rx="40" ry="16" fill="#17120e"/><ellipse cx="-42" cy="-78" rx="31" ry="12" fill="#ffd88a" opacity=".92" style="animation:an-glut2 2.1s ease-in-out infinite"/><path d="M-80 -74 L-4 -74 L2 -104 L-86 -104 Z" fill="#4b4740"/><circle cx="-40" cy="-96" r="9" fill="#ffb95c" opacity=".5" style="animation:an-funken 2.4s ease-out infinite"/><circle cx="-56" cy="-96" r="6" fill="#f0872c" opacity=".5" style="animation:an-funken 3.2s ease-out .6s infinite"/><ellipse cx="-40" cy="-110" rx="26" ry="14" fill="#6b625a" opacity=".22" style="animation:an-rauch 6.5s ease-out infinite"/><ellipse cx="-52" cy="-110" rx="20" ry="11" fill="#6b625a" opacity=".18" style="animation:an-rauch 8s ease-out 2.4s infinite"/></g>
    <g transform="translate(1035,500)"><path d="M-64 44 L64 44 L46 70 L-46 70 Z" fill="#33373a"/><path d="M-22 44 L22 44 L16 -2 L-16 -2 Z" fill="#5b6165"/><path d="M-68 -22 L60 -22 L46 -2 L-54 -2 Z" fill="#8b9197"/><path d="M-68 -22 L0 -22 L0 -2 L-54 -2 Z" fill="#b6bdc2"/><ellipse cx="-8" cy="-30" rx="30" ry="9" fill="#ff9d3c" opacity=".8" style="animation:an-glut2 1.6s ease-in-out infinite"/><circle cx="-14" cy="-40" r="4" fill="#ffd88a" style="animation:an-funken 1.3s ease-out infinite"/><circle cx="4" cy="-42" r="3" fill="#ffb95c" style="animation:an-funken 1.7s ease-out .4s infinite"/></g>
    <g transform="translate(1010,132)"><path d="M-140 0 L140 0" stroke="#2a241f" stroke-width="8"/><path d="M-90 0 L-90 76 M-24 0 L-24 62 M44 0 L44 88" stroke="#3a332c" stroke-width="4"/><path d="M-104 76 L-76 76 L-82 116 L-98 116 Z" fill="#6b7175"/><path d="M-40 62 L-8 62 L-8 74 L-40 74 Z" fill="#8b9197"/><path d="M30 88 L58 88 L52 118 L36 118 Z" fill="#7a7a7a"/></g></g>`;
}
function frosttalInhalt() {
  let sterne = "";
  for (let i = 0; i < 40; i++) sterne += `<circle cx="${Math.round(zuf(i, 3) * 1200)}" cy="${Math.round(zuf(i, 4) * 430)}" r="${(0.9 + zuf(i, 5) * 1.6).toFixed(1)}" fill="#e8f4ff" style="animation:an-stern ${(2.4 + zuf(i, 6) * 4).toFixed(1)}s ease-in-out ${(zuf(i, 7) * 3).toFixed(1)}s infinite"/>`;
  let tannen = "";
  for (let i = 0; i < 9; i++) tannen += `<g transform="translate(${Math.round(50 + zuf(i, 11) * 1120)},${Math.round(540 + zuf(i, 12) * 150)})" opacity="${(0.5 + zuf(i, 13) * 0.5).toFixed(2)}"><path d="M0 -70 L20 -12 L-20 -12 Z" fill="#16242c"/><path d="M0 -48 L16 0 L-16 0 Z" fill="#1b2b33"/><path d="M0 -70 L20 -12 L0 -12 Z" fill="#1e2f38"/><path d="M0 -70 L11 -42 L-11 -42 Z" fill="#c9e2f2" opacity=".28"/></g>`;
  let flocken = "";
  for (let i = 0; i < 34; i++) flocken += `<circle cx="${Math.round(zuf(i, 21) * 1200)}" cy="${Math.round(zuf(i, 22) * 200)}" r="${(1.2 + zuf(i, 23) * 1.8).toFixed(1)}" fill="#dff0fb" style="animation:an-schnee ${(7 + zuf(i, 24) * 9).toFixed(1)}s linear ${(zuf(i, 25) * 8).toFixed(1)}s infinite"/>`;
  return `<g>
    <g style="animation:an-flug 46s ease-in-out infinite alternate">${sterne}
      <path d="M-140 230 C 160 120, 420 250, 700 150 C 940 66, 1120 180, 1340 118 L1340 300 C 1100 340, 900 250, 660 300 C 400 356, 180 300, -140 350 Z" fill="#3fa08d" style="animation:an-polarlicht 17s ease-in-out infinite"/>
      <path d="M-140 300 C 200 200, 460 320, 760 230 C 1000 158, 1160 260, 1340 210 L1340 340 C 1120 384, 880 300, 620 350 C 380 396, 140 350, -140 400 Z" fill="#6d8fd6" style="animation:an-polarlicht 23s ease-in-out 3s infinite"/>
      <circle cx="940" cy="150" r="150" fill="url(#anMond)"/><circle cx="940" cy="150" r="46" fill="#e4f1fa" opacity=".92"/><circle cx="922" cy="140" r="46" fill="#0f1a26" opacity=".55"/>
      <path d="M-140 520 L180 380 L330 520 L470 400 L640 520 L800 360 L980 520 L1340 420 L1340 720 L-140 720 Z" fill="#16222f"/>
      <path d="M470 400 L520 436 L470 452 L430 430 Z" fill="#2b3d4c" opacity=".8"/>
      <path d="M800 360 L862 404 L800 424 L748 396 Z" fill="#2b3d4c" opacity=".8"/>
      <path d="M180 380 L226 414 L180 430 L142 410 Z" fill="#2b3d4c" opacity=".8"/>
    </g>
    <g style="animation:an-flug-nah 46s ease-in-out infinite alternate">
      <path d="M-140 600 L200 500 L420 600 L640 520 L900 620 L1340 540 L1340 720 L-140 720 Z" fill="#101a24"/>
      <path d="M-140 664 C 180 620, 340 700, 620 662 C 860 630, 1080 690, 1340 656 L1340 720 L-140 720 Z" fill="#1b3040" opacity=".85"/>
      <path d="M-40 690 L120 672 L182 694 L34 706 Z" fill="#5f8ba3" opacity=".5"/>
      <path d="M340 678 L470 664 L520 686 L392 698 Z" fill="#5f8ba3" opacity=".42"/>
      <path d="M760 692 L900 674 L962 698 L818 710 Z" fill="#5f8ba3" opacity=".46"/>${tannen}
      <g transform="translate(268,596)"><path d="M-52 0 L52 0 L52 -40 L0 -68 L-52 -40 Z" fill="#1d1a17"/><path d="M-60 -38 L0 -76 L60 -38 L52 -30 L0 -64 L-52 -30 Z" fill="#e6f2fa" opacity=".72"/><rect x="-16" y="-30" width="26" height="22" rx="2" fill="#ffb95c" opacity=".85" style="animation:an-glut 5.4s ease-in-out infinite"/><path d="M28 -52 L34 -52 L34 -72 L28 -72 Z" fill="#15120f"/><ellipse cx="31" cy="-80" rx="12" ry="7" fill="#8ea3ad" opacity=".2" style="animation:an-rauch 9s ease-out infinite"/></g>
      <g transform="translate(690,640)" opacity=".9"><path d="M-38 0 L-30 -54 L-16 0 Z" fill="#243542"/><path d="M-4 0 L6 -74 L22 0 Z" fill="#2b3f4e"/><path d="M6 -74 L14 -40 L0 -40 Z" fill="#d6e9f6" opacity=".3"/><path d="M34 0 L44 -42 L58 0 Z" fill="#243542"/></g>
    </g>${flocken}</g>`;
}
function dunkelInhalt() {
  let stuecke = "";
  for (let i = 0; i < 15; i++) {
    const x = Math.round(180 + zuf(i, 31) * 860), y = Math.round(560 + zuf(i, 32) * 120), fx = Math.round(-8 + zuf(i, 33) * 16);
    stuecke += `<g transform="translate(${x},${y})"><path d="M-22 6 L-13 -16 L6 -20 L22 -6 L15 12 L-8 18 Z" fill="#221f1e"/><path d="M-13 -16 L6 -20 L9 -4 L-8 0 Z" fill="#3a3634"/><path d="M-4 -8 L3 -2" stroke="#f0872c" stroke-width="3" stroke-linecap="round" opacity=".8" style="animation:an-glut2 ${(1.4 + zuf(i, 34) * 2.2).toFixed(1)}s ease-in-out infinite"/><circle cx="${fx}" cy="-16" r="4" fill="#ffb95c" opacity=".6" style="animation:an-funken ${(2 + zuf(i, 35) * 2.4).toFixed(1)}s ease-out infinite"/></g>`;
  }
  let aschen = "";
  for (let i = 0; i < 22; i++) {
    aschen += `<circle cx="${Math.round(zuf(i, 41) * 1200)}" cy="${Math.round(560 + zuf(i, 42) * 150)}" r="${(1 + zuf(i, 43) * 2).toFixed(1)}" fill="${zuf(i, 44) < .45 ? "#ffb95c" : "#8a7b6d"}" style="animation:an-steigen ${(6 + zuf(i, 45) * 7).toFixed(1)}s ease-out ${(zuf(i, 46) * 7).toFixed(1)}s infinite"/>`;
  }
  return `<g>
    <g style="animation:an-flug 52s ease-in-out infinite alternate">
      <path d="M-140 430 L60 300 L200 380 L360 250 L560 380 L740 270 L920 390 L1120 300 L1340 400 L1340 720 L-140 720 Z" fill="#191412"/>
      <path d="M360 250 L400 292 L340 306 L318 280 Z" fill="#2a221e"/>
      <path d="M740 270 L788 316 L724 330 L698 300 Z" fill="#2a221e"/>
      <path d="M-140 486 C 140 450, 320 500, 600 470 C 860 442, 1080 496, 1340 462 L1340 560 L-140 560 Z" fill="#120e0c"/>
      <path d="M-40 500 L1240 470" stroke="#f0872c" stroke-width="3" opacity=".24" style="animation:an-glut 8s ease-in-out infinite"/>
      <g transform="translate(892,430)" opacity=".92"><path d="M-96 0 L-78 -128 L-52 -128 L-64 0 Z" fill="#221b17"/><path d="M52 0 L64 -128 L90 -128 L104 0 Z" fill="#221b17"/><path d="M-84 -128 C -52 -186, 52 -186, 90 -128 L64 -128 C 40 -166, -50 -166, -78 -128 Z" fill="#2c241e"/><path d="M0 -172 L4 -140" stroke="#15110e" stroke-width="4"/><ellipse cx="2" cy="-134" rx="14" ry="9" fill="#f0872c" opacity=".55" style="animation:an-glut2 4.6s ease-in-out infinite"/></g>
      <g transform="translate(212,440)" opacity=".9"><path d="M-70 0 L-58 -96 L-38 -96 L-46 0 Z" fill="#1e1815"/><path d="M-58 -96 L46 -84 L44 -74 L-58 -86 Z" fill="#241d19"/><path d="M-18 -80 L-16 -46" stroke="#161210" stroke-width="3"/><path d="M-24 -46 L-8 -46 L-12 -30 L-20 -30 Z" fill="#4a443c"/><path d="M22 -78 L24 -56" stroke="#161210" stroke-width="3"/><circle cx="23" cy="-50" r="5" fill="#6b625a"/></g>
    </g>
    <circle cx="600" cy="620" r="360" fill="url(#anGlut)" opacity=".55" style="animation:an-glut 6.5s ease-in-out infinite"/>
    <g style="animation:an-flug-nah 52s ease-in-out infinite alternate">
      <path d="M-140 560 C 160 528, 380 578, 660 548 C 920 520, 1120 574, 1340 544 L1340 720 L-140 720 Z" fill="#0f0b09"/>
      <path d="M-60 626 C 180 600, 360 654, 620 630 C 840 610, 1040 656, 1260 636" stroke="#f0872c" stroke-width="7" fill="none" opacity=".5" style="animation:an-glut 5.6s ease-in-out infinite"/>
      <path d="M-60 626 C 180 600, 360 654, 620 630 C 840 610, 1040 656, 1260 636" stroke="#ffd88a" stroke-width="2.5" fill="none" opacity=".55" style="animation:an-glut2 3.4s ease-in-out infinite"/>
      <path d="M120 700 C 300 676, 420 712, 600 694" stroke="#ff9d3c" stroke-width="4" fill="none" opacity=".38" style="animation:an-glut 7.2s ease-in-out infinite"/>
      <g transform="translate(430,586)"><path d="M-38 0 L38 0 L30 22 L-30 22 Z" fill="#26211d"/><path d="M-14 0 L14 0 L10 -26 L-10 -26 Z" fill="#3a342d"/><path d="M-44 -46 L36 -46 L26 -26 L-34 -26 Z" fill="#4e4741"/><path d="M-44 -46 L0 -46 L0 -26 L-34 -26 Z" fill="#6a625a"/><ellipse cx="-6" cy="-52" rx="20" ry="6" fill="#ff9d3c" opacity=".45" style="animation:an-glut2 3.8s ease-in-out infinite"/></g>${stuecke}
    </g>${aschen}</g>`;
}
function kulisseSvg(k) {
  const [ho, hu] = HIMMEL[k];
  const inhalt = k === "schmiede" ? schmiedeInhalt() : k === "frosttal" ? frosttalInhalt() : dunkelInhalt();
  return `<svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%;display:block">
    <defs>${grads(ho, hu)}</defs><rect x="0" y="0" width="1200" height="720" fill="url(#anHimmel)"/>${inhalt}
    <rect x="0" y="0" width="1200" height="720" fill="url(#anVignette)" pointer-events="none"/>
    <rect x="0" y="0" width="1200" height="720" fill="${TOENUNG[k]}" pointer-events="none"/></svg>`;
}

// ---- Zustand ----
const S = { modus: "anmelden", kulisse: null, konto: "", email: "", pw: "", pw2: "", merken: false, meldung: null, meldungArt: "fehler", lade: 0, tipp: 0, aktKonto: null };
let liste = [...STANDARD_KONTEN, ...(JSON.parse(localStorage.getItem("skaldenfeld-konten") || "[]"))];
let cycleTimer = null, ladeTimer = null, ladeStart = 0;
const WECHSEL_MS = 16000;   // Durchlauf-Tempo wie im Design (wechselSekunden 16 s)
const anzeige = () => S.kulisse ?? FOLGE[Math.floor((Date.now() / WECHSEL_MS)) % FOLGE.length];

const root = document.getElementById("anmeldung");

function startCycle() {
  clearInterval(cycleTimer);
  if (S.kulisse === null) cycleTimer = setInterval(() => zeichneKulisse(), WECHSEL_MS);
}
function zeichneKulisse() {
  const k = anzeige();
  document.getElementById("an-kulisse").innerHTML = kulisseSvg(k);
  document.getElementById("an-pillen").innerHTML = pillenHtml();
}

function pillenHtml() {
  const aktiv = S.kulisse;
  const mk = (id, name, an) => `<button data-kulisse="${id}" style="padding:6px 11px;border-radius:999px;border:1px solid ${an ? "#6b5636" : "#33291c"};cursor:pointer;font-family:'Nunito',sans-serif;font-size:10.5px;font-weight:800;letter-spacing:.04em;background:${an ? "rgba(74,58,38,.92)" : "rgba(12,11,8,.66)"};color:${an ? "#f0e7d6" : "#9a8a70"}">${name}</button>`;
  return mk("", "Durchlauf", aktiv === null) + KULISSEN.map(([id, name]) => mk(id, name, aktiv === id)).join("");
}

// ---- Karte ----
const LBL = "font-size:10px;font-weight:900;letter-spacing:1.1px;color:#b6a488;text-transform:uppercase";
function feld(label, key, typ, platz, pad, rand) {
  return `<label style="display:flex;flex-direction:column;gap:5px"><span style="${LBL}">${label}</span>
    <input data-feld="${key}" type="${typ}" value="${S[key]}" placeholder="${platz}" autocomplete="off" style="width:100%;box-sizing:border-box;padding:${pad};border-radius:9px;border:2px solid ${rand};background:#191108;color:#f2e6cf;font-size:13.5px;font-weight:700;box-shadow:inset 0 2px 4px rgba(0,0,0,.55)"/></label>`;
}
function zeichneKarte() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const handy = vw < 720;
  const kompakt = vh < 700, winzig = vh < 580;
  const pad = winzig ? "8px 11px" : "10px 12px";
  const rand = (S.meldung && S.meldungArt === "fehler") ? "#5a3a2a" : "#2c2018";
  const laden = S.modus === "laden";
  const zeigeReiter = !laden && S.modus !== "vergessen";
  let felder = "";
  if (S.modus === "anmelden") felder = feld("Konto oder E-Mail", "konto", "text", "skaldenschmied", pad, rand) + feld("Passwort", "pw", "password", "••••••••", pad, rand);
  else if (S.modus === "registrieren") {
    const gitter = !handy ? `display:grid;grid-template-columns:1fr 1fr;gap:${winzig ? "8px 10px" : "11px 12px"}` : `display:flex;flex-direction:column;gap:${winzig ? "8px" : "11px"}`;
    felder = `<div style="${gitter}">${feld("Kontoname", "konto", "text", "Wie nennt man dich?", pad, rand)}${feld("E-Mail", "email", "email", "du@espenhain.de", pad, rand)}${feld("Passwort", "pw", "password", "mindestens 6 Zeichen", pad, rand)}${feld("Passwort wiederholen", "pw2", "password", "••••••••", pad, rand)}</div>`;
  } else if (S.modus === "vergessen") felder = feld("E-Mail des Kontos", "email", "email", "du@espenhain.de", pad, rand);

  const untertitel = S.modus === "registrieren" ? "Neues Konto in Espenhain" : S.modus === "vergessen" ? "Zugang wiederherstellen" : S.modus === "laden" ? "Die Esse wird angeheizt" : "Die Schmiede von Espenhain erwartet dich";
  const reiter = zeigeReiter ? `<div style="flex:none;display:flex;gap:4px;padding:3px;margin-bottom:13px;border-radius:999px;background:rgba(12,11,8,.6);border:1px solid #33291c">
    ${[["anmelden", "Anmelden"], ["registrieren", "Registrieren"]].map(([m, n]) => `<button data-modus="${m}" style="flex:1;padding:8px 10px;border:0;border-radius:999px;cursor:pointer;font-family:'Nunito',sans-serif;font-size:12px;font-weight:800;background:${S.modus === m ? "linear-gradient(180deg,#4a3a26,#33281a)" : "transparent"};color:${S.modus === m ? "#f0e7d6" : "#8f8069"}">${n}</button>`).join("")}</div>` : "";

  const merken = S.modus === "anmelden" ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:11px">
    <button data-act="merken" style="display:flex;align-items:center;gap:8px;padding:0;border:0;background:transparent;cursor:pointer;font-family:'Nunito',sans-serif;font-size:11.5px;font-weight:800;color:#b6a488">
      <span style="width:19px;height:19px;flex:none;display:flex;align-items:center;justify-content:center;border-radius:5px;border:2px solid ${S.merken ? "#7a3d10" : "#3a2f24"};background:${S.merken ? "linear-gradient(180deg,#ffc061,#f0872c)" : "#191108"};color:#2a1607;font-size:12px;font-weight:900">${S.merken ? "✓" : ""}</span>Angemeldet bleiben</button>
    <button data-act="vergessen" style="padding:0;border:0;background:transparent;cursor:pointer;font-family:'Nunito',sans-serif;font-size:11.5px;font-weight:800;color:#e6bc52">Passwort vergessen?</button></div>` : "";

  const ladeBlock = laden ? `<div style="display:flex;flex-direction:column;gap:11px">
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px"><span style="${LBL}" id="an-ladeSchritt">${SCHRITTE[Math.min(4, Math.floor(S.lade / 25))]}</span><span style="font-family:'Jersey 15',sans-serif;font-size:23px;line-height:1;color:#efc04a" id="an-ladeProzent">${Math.floor(S.lade)} %</span></div>
    <div style="position:relative;height:14px;border-radius:7px;background:#100b07;border:1px solid #0a0705;box-shadow:inset 0 2px 4px rgba(0,0,0,.6)"><div id="an-ladeBreite" style="position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:linear-gradient(90deg,#7a3d10,#f0872c 62%,#ffd88a);box-shadow:0 0 12px rgba(240,135,44,.5);width:${S.lade}%"></div></div>
    <div style="padding:10px 12px;border-radius:9px;background:rgba(230,188,82,.06);border:1px solid #3a2c1e;font-size:11.5px;line-height:1.45;color:#a99a82"><span style="font-size:10px;font-weight:900;letter-spacing:1.1px;color:#efc04a;text-transform:uppercase;display:block;margin-bottom:4px">Rat der Schmiede</span>${TIPPS[S.tipp]}</div></div>` : "";

  const knopfLabel = laden ? (S.lade >= 100 ? "Espenhain betreten" : "Lädt …") : S.modus === "registrieren" ? "Konto anlegen" : S.modus === "vergessen" ? "Zugang zurücksetzen" : "Einloggen";
  const knopfAus = laden && S.lade < 100;
  const knopf = `<button data-act="absenden" style="position:relative;overflow:hidden;flex:none;width:100%;margin-top:${winzig ? "11px" : "15px"};padding:${winzig ? "10px" : "13px"};font-family:'Jersey 15',sans-serif;font-size:${winzig ? "20px" : "23px"};font-weight:400;letter-spacing:1px;border-radius:11px;cursor:${knopfAus ? "progress" : "pointer"};color:${knopfAus ? "#8a7d6c" : "#2a1607"};background:${knopfAus ? "linear-gradient(180deg,#4a4038,#332b25)" : "linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c)"};border:2px solid ${knopfAus ? "#1c1712" : "#7a3d10"};box-shadow:${knopfAus ? "none" : "0 3px 0 #7a3d10,0 6px 15px rgba(240,135,44,.4),inset 0 2px 0 rgba(255,255,255,.3)"}">${knopfLabel}</button>`;

  const meld = `<div style="flex:none;text-align:center;font-size:11.5px;font-weight:800;margin-top:8px;min-height:${winzig ? "0" : "16px"};line-height:1.35;color:${S.meldungArt === "gut" ? "#68c258" : "#e0574a"}">${S.meldung || ""}</div>`;

  const wechselText = laden ? "Zu lange?" : S.modus === "anmelden" ? "Noch kein Konto?" : S.modus === "registrieren" ? "Schon ein Konto?" : "Passwort wieder da?";
  const wechselKnopf = laden ? "Abbrechen" : S.modus === "anmelden" ? "Konto anlegen" : "Zur Anmeldung";
  const wechselAttr = laden ? `data-act="abbrechen"` : `data-modus="${S.modus === "anmelden" ? "registrieren" : "anmelden"}"`;
  const wechsel = `<div style="flex:none;display:flex;align-items:center;justify-content:center;gap:6px;margin-top:${winzig ? "6px" : "9px"};font-size:11.5px;font-weight:800"><span style="color:#8f8069">${wechselText}</span><button ${wechselAttr} style="padding:0;border:0;background:transparent;cursor:pointer;font-family:'Nunito',sans-serif;font-size:11.5px;font-weight:900;color:#e6bc52">${wechselKnopf}</button></div>`;

  const kartePad = winzig ? "13px 14px 14px" : kompakt ? "16px 18px 17px" : "20px 22px 21px";
  document.getElementById("an-karte").style.padding = kartePad;
  document.getElementById("an-karte").innerHTML = `
    <div style="flex:none;display:flex;align-items:center;gap:11px;margin-bottom:${winzig ? "9px" : "15px"}">
      <div style="width:44px;height:44px;flex:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 34%,#55402c,#2a1d13);border:2px solid #12100c;border-radius:10px;box-shadow:inset 0 2px 3px rgba(255,200,140,.25)"><svg width="26" height="26" viewBox="-12 -14 24 28"><path d="M-9 8 L9 8 L7 11 L-7 11 Z" fill="#4a453c"/><path d="M-8 8 L-6 -6 L6 -6 L8 8 Z" fill="#5b554a"/><path d="M-5 -6 L-4 -12 L4 -12 L5 -6 Z" fill="#3f3a32"/><path d="M-4 6 L-3 -2 L3 -2 L4 6 Z" fill="#f0872c" style="animation:an-glut2 2.4s ease-in-out infinite"/><ellipse cx="0" cy="-12" rx="4.6" ry="1.8" fill="#ffb95c" opacity=".85"/></svg></div>
      <div style="min-width:0"><h1 style="font-family:'Jersey 15',sans-serif;font-weight:400;font-size:${winzig ? 28 : 36}px;color:#efc04a;text-shadow:0 2px 0 #1a120b,0 0 16px rgba(239,192,74,.28);line-height:1;margin:0;letter-spacing:.5px">Skaldenfeld</h1><div style="font-size:11.5px;color:#b6a488;margin-top:2px">${untertitel}</div></div>
    </div>
    ${reiter}${felder}${merken}${ladeBlock}${knopf}${meld}${wechsel}`;
}

// ---- Aktionen ----
function setMeldung(text, art = "fehler") { S.meldung = text; S.meldungArt = art; zeichneKarte(); }
function absenden() {
  if (S.modus === "laden") { if (S.lade >= 100) betrete(); return; }
  if (S.modus === "anmelden") {
    if (!S.konto.trim()) return setMeldung("Trage deinen Kontonamen oder deine E-Mail ein.");
    if (S.pw.length < 4) return setMeldung("Das Passwort ist zu kurz — mindestens 4 Zeichen.");
    const res = pruefeAnmeldung(liste, S.konto, S.pw);
    if (!res.ok) return setMeldung(res.grund === "passwort" ? "Falsches Passwort." : "Dieses Konto kennt die Halle nicht.");
    S.aktKonto = res.konto; starteLaden();
  } else if (S.modus === "registrieren") {
    if (S.konto.trim().length < 3) return setMeldung("Der Kontoname braucht mindestens 3 Zeichen.");
    if (!/.+@.+\..+/.test(S.email)) return setMeldung("Diese E-Mail sieht nicht gültig aus.");
    if (S.pw.length < 6) return setMeldung("Wähle ein Passwort mit mindestens 6 Zeichen.");
    if (S.pw !== S.pw2) return setMeldung("Die beiden Passwörter stimmen nicht überein.");
    const res = registriere(liste, S.konto, S.email, S.pw);
    if (!res.ok) return setMeldung(res.grund === "email_vergeben" ? "Diese E-Mail ist schon vergeben." : "Dieser Kontoname ist vergeben.");
    liste.push(res.konto);
    localStorage.setItem("skaldenfeld-konten", JSON.stringify(liste.filter((k) => !STANDARD_KONTEN.includes(k))));
    S.aktKonto = res.konto; starteLaden();
  } else if (S.modus === "vergessen") {
    if (!/.+@.+\..+/.test(S.email)) return setMeldung("Trage die E-Mail deines Kontos ein.");
    setMeldung("✓ Ein Zugangsschlüssel liegt in deinem Postfach.", "gut");
  }
}
function starteLaden() {
  S.modus = "laden"; S.lade = 0; S.meldung = null; S.tipp = Math.floor(zuf(Date.now() % 9973, 99) * TIPPS.length);
  ladeStart = Date.now(); zeichneKarte();
  clearInterval(ladeTimer);
  ladeTimer = setInterval(() => {
    S.lade = Math.min(100, (Date.now() - ladeStart) / 4200 * 100);
    const pz = document.getElementById("an-ladeProzent"), br = document.getElementById("an-ladeBreite"), st = document.getElementById("an-ladeSchritt");
    if (pz) pz.textContent = Math.floor(S.lade) + " %";
    if (br) br.style.width = S.lade + "%";
    if (st) st.textContent = SCHRITTE[Math.min(4, Math.floor(S.lade / 25))];
    if (S.lade >= 100) { clearInterval(ladeTimer); zeichneKarte(); }
  }, 80);
}
function betrete() {
  localStorage.setItem("skaldenfeld-profil", JSON.stringify({ konto: S.aktKonto.konto, test: !!S.aktKonto.test, merken: S.merken }));
  clearInterval(ladeTimer); clearInterval(cycleTimer);
  root.style.display = "none";   // hidden-Attribut würde vom inline display:flex überschrieben
  window.dispatchEvent(new CustomEvent("skaldenfeld:eingeloggt", { detail: { test: !!S.aktKonto.test, konto: S.aktKonto.konto } }));
}

// ---- Aufbau + Events ----
function aufbau() {
  const vw = window.innerWidth;
  const handy = vw < 760;
  root.style.cssText = `position:fixed;inset:0;z-index:200;background:#0d0b09;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:${handy ? "7px 0" : "10px 14px 12px"};overflow:hidden`;
  root.innerHTML = `<div id="an-buehne" style="position:relative;flex:1;min-height:0;width:100%;max-width:1600px;overflow:hidden;display:flex;align-items:center;justify-content:center;${handy ? "border-top:2px solid #0e0a07" : "border:3px solid #0e0a07;border-radius:16px;box-shadow:0 0 0 2px #4a3524,0 16px 38px rgba(0,0,0,.62)"}">
    <div id="an-kulisse" style="position:absolute;inset:0"></div>
    <div id="an-pillen" style="position:absolute;top:12px;left:12px;z-index:2;display:flex;gap:5px;flex-wrap:wrap;max-width:70%"></div>
    <div style="position:absolute;bottom:12px;right:12px;z-index:2;display:flex;align-items:center;gap:10px">
      <div style="display:flex;gap:4px;padding:3px;border-radius:999px;background:rgba(12,11,8,.72);border:1px solid #33291c">
        <button style="padding:5px 10px;border:0;border-radius:999px;cursor:pointer;font-family:'Nunito',sans-serif;font-size:10.5px;font-weight:900;letter-spacing:.06em;background:linear-gradient(180deg,#4a3a26,#33281a);color:#f0e7d6">DE</button>
        <button style="padding:5px 10px;border:0;border-radius:999px;cursor:pointer;font-family:'Nunito',sans-serif;font-size:10.5px;font-weight:900;letter-spacing:.06em;background:transparent;color:#8f8069">EN</button></div>
      <span style="font-size:10.5px;font-weight:800;color:#8f8069;letter-spacing:.04em">${VERSION}</span></div>
    <div id="an-karte" style="position:relative;z-index:1;width:100%;max-width:424px;max-height:100%;overflow:auto;border:3px solid #0e0a07;border-radius:15px;background:linear-gradient(180deg,rgba(58,42,30,.97),rgba(28,20,16,.97));box-shadow:0 0 0 2px #4a3524,0 18px 44px rgba(0,0,0,.7),inset 0 2px 0 rgba(255,220,170,.12);display:flex;flex-direction:column;box-sizing:border-box"></div>
  </div>`;
  zeichneKulisse(); zeichneKarte();

  root.addEventListener("input", (e) => { const f = e.target.dataset?.feld; if (f) S[f] = e.target.value; });
  root.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset?.feld) { e.preventDefault(); absenden(); } });
  root.addEventListener("click", (e) => {
    const kb = e.target.closest("[data-kulisse]");
    if (kb) { S.kulisse = kb.dataset.kulisse || null; zeichneKulisse(); startCycle(); return; }
    const mb = e.target.closest("[data-modus]");
    if (mb) { clearInterval(ladeTimer); S.modus = mb.dataset.modus; S.meldung = null; S.lade = 0; zeichneKarte(); return; }
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "merken") { S.merken = !S.merken; zeichneKarte(); }
    else if (act === "vergessen") { S.modus = "vergessen"; S.meldung = null; zeichneKarte(); }
    else if (act === "abbrechen") { clearInterval(ladeTimer); S.modus = "anmelden"; S.lade = 0; S.meldung = null; zeichneKarte(); }
    else if (act === "absenden") absenden();
  });
  window.addEventListener("resize", () => { if (root.style.display !== "none") { aufbauNeu(); } });
}
let aufbauLock = false;
function aufbauNeu() { if (aufbauLock) return; aufbauLock = true; requestAnimationFrame(() => { aufbauLock = false; const vw = window.innerWidth < 760; root.querySelector("#an-buehne"); zeichneKarte(); }); }

// ---- Start: Auto-Login bei "Angemeldet bleiben" ----
const profil = JSON.parse(localStorage.getItem("skaldenfeld-profil") || "null");
// Test-Konto bleibt immer eingeloggt (kein erneutes Anmelden), sonst nur mit "Angemeldet bleiben".
if (profil && (profil.merken || profil.test)) {
  root.style.display = "none";
  window.dispatchEvent(new CustomEvent("skaldenfeld:eingeloggt", { detail: { test: !!profil.test, konto: profil.konto } }));
} else {
  aufbau();
  startCycle();
}
