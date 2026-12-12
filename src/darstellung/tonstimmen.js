// Klang-Stimmen für Skaldenfeld – alles per Web-Audio-Synthese erzeugt (Oszillatoren, Rauschen, Filter, Hüllkurven).
// Keine Audiodateien, keine fremden Quellen: die Klänge sind frei erfunden und frei verwendbar.
// erzeugeStimmen(ctx, rauschen) → { axt(t0, o), … }. Jede Stimme: (t0, o = { ziel, laut, hoehe }) → Dauer in Sekunden.
//   ctx: AudioContext oder OfflineAudioContext; rauschen: AudioBuffer (2 s weißes Rauschen, Mono) vom Aufrufer.
//   o.ziel: Knoten, an den die Stimme ihr Ende hängt; o.laut: 0..1 (Standard 1); o.hoehe: Tonhöhenfaktor um 1.
// Tonart der Oberfläche: D-Moll/dorisch (D A D, F, E, G, B). Kein Hall hier – den macht der Aufrufer.

export const STIMMEN = [
  "axt", "pickel", "klopfen", "amboss", "sense", "schere", "werfen", "knistern",
  "muh", "maeh", "meck", "grunz", "vogel",
  "schwert", "treffer", "pfeilAb", "pfeilEin", "zischen", "fall", "horn",
  "klick", "bauStart", "bauFertig", "ziel", "meldung", "warnung", "sieg", "niederlage",
];

// Ausgangspegel je Stimme (Spitze bei laut = 1 grob 0.35–0.75; Arbeitsgeräusche bewusst leiser, sie laufen oft).
const PEGEL = {
  axt: 0.52, pickel: 0.58, klopfen: 0.46, amboss: 0.52, sense: 1.2, schere: 1, werfen: 0.6, knistern: 0.9,
  muh: 0.87, maeh: 1, meck: 1, grunz: 0.55, vogel: 0.85,
  schwert: 0.55, treffer: 0.78, pfeilAb: 1.1, pfeilEin: 0.66, zischen: 1.1, fall: 0.75, horn: 1,
  klick: 0.65, bauStart: 0.6, bauFertig: 0.7, ziel: 0.8, meldung: 0.7, warnung: 0.65, sieg: 0.55, niederlage: 0.93,
};

const MIN = 0.0001; // exponentielle Rampen nie auf 0

export function erzeugeStimmen(ctx, rauschen) {
  // ---- Bausteine -------------------------------------------------------------------------------------------
  // Hüllkurve auf einen Gain-Parameter: Anstieg (linear) auf spitze, danach exponentieller Abfall bis t+dauer.
  const huell = (p, t, spitze, an, dauer) => {
    p.setValueAtTime(MIN, t);
    p.linearRampToValueAtTime(Math.max(MIN, spitze), t + Math.max(0.002, an));
    p.exponentialRampToValueAtTime(MIN, t + dauer);
  };
  // Einzelner Ton: Oszillator → Gain(Hüllkurve) → aus. f0 → f1 (exponentiell, falls f1 abweicht).
  const ton = (aus, typ, f0, f1, t, an, dauer, spitze) => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = typ;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dauer);
    huell(g.gain, t, spitze, an, dauer);
    osc.connect(g); g.connect(aus);
    osc.start(t); osc.stop(t + dauer + 0.02);
    return osc;
  };
  // Rauschquelle mit zufälligem Startversatz, durch ein Filter (typ, f0 → f1, q), mit Hüllkurve oder Impulsen.
  // impulse: optional Liste [zeitOffset, spitze] → mehrere kurze Stöße (je ~ stoss Sekunden) statt einer Hüllkurve.
  const gerausch = (aus, typ, f0, f1, q, t, an, dauer, spitze, impulse, stoss = 0.02) => {
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = rauschen;
    fl.type = typ; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) fl.frequency.exponentialRampToValueAtTime(f1, t + dauer);
    if (impulse) {
      g.gain.setValueAtTime(MIN, t);
      for (const [dt, sp] of impulse) {
        const a = t + dt;
        g.gain.linearRampToValueAtTime(MIN, a);
        g.gain.linearRampToValueAtTime(Math.max(MIN, sp * spitze), a + 0.003);
        g.gain.exponentialRampToValueAtTime(MIN, a + stoss);
      }
    } else huell(g.gain, t, spitze, an, dauer);
    src.connect(fl); fl.connect(g); g.connect(aus);
    const versatz = Math.random() * Math.max(0, Math.min(1.5, (rauschen.duration || 2) - dauer - 0.05));
    src.start(t, versatz); src.stop(t + dauer + 0.02);
  };
  // Tiefpass-Hornton (zwei Sägezähne, Grundton + Quinte) mit weichem Ein- und Ausschwingen.
  const hornton = (aus, f, t, dauer, spitze, an, tief = 900) => {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = "lowpass"; lp.frequency.value = tief; lp.Q.value = 0.7;
    g.gain.setValueAtTime(MIN, t);
    g.gain.linearRampToValueAtTime(spitze, t + an);
    g.gain.setValueAtTime(spitze, t + Math.max(an, dauer - 0.35));
    g.gain.exponentialRampToValueAtTime(MIN, t + dauer);
    lp.connect(g); g.connect(aus);
    for (const [r, s] of [[1, 1], [1.5, 0.55]]) {
      const osc = ctx.createOscillator(), og = ctx.createGain();
      osc.type = "sawtooth"; og.gain.value = s * 0.5;
      osc.frequency.setValueAtTime(f * r * 0.97, t);
      osc.frequency.exponentialRampToValueAtTime(f * r, t + 0.12);
      osc.connect(og); og.connect(lp);
      osc.start(t); osc.stop(t + dauer + 0.02);
    }
  };
  // Trommelschlag: tiefer Sinus-Abfall + kurzer Rauschanteil.
  const trommel = (aus, t, spitze, f = 110) => {
    ton(aus, "sine", f, f * 0.4, t, 0.004, 0.35, spitze);
    gerausch(aus, "lowpass", 600, 200, 0.7, t, 0.003, 0.12, spitze * 0.5);
  };
  // Holzklopfer (weich): Sinus-Abfall + kurzes helleres Dreieck.
  const holz = (aus, t, f, spitze, hoehe) => {
    ton(aus, "sine", f * hoehe, f * hoehe * 0.55, t, 0.003, 0.12, spitze);
    ton(aus, "triangle", f * 2.3 * hoehe, f * 1.7 * hoehe, t, 0.002, 0.05, spitze * 0.5);
  };
  // Glocke/Harfe: Grundton + Oktave + leicht unharmonischer Oberton.
  const glocke = (aus, t, f, spitze, dauer, hoehe) => {
    ton(aus, "sine", f * hoehe, 0, t, 0.004, dauer, spitze);
    ton(aus, "sine", f * hoehe * 2, 0, t, 0.003, dauer * 0.6, spitze * 0.35);
    ton(aus, "sine", f * hoehe * 3.01, 0, t, 0.002, dauer * 0.3, spitze * 0.15);
  };
  const harfe = (aus, t, f, spitze, dauer, hoehe) => {
    ton(aus, "triangle", f * hoehe, 0, t, 0.003, dauer, spitze);
    ton(aus, "sine", f * hoehe * 2, 0, t, 0.002, dauer * 0.5, spitze * 0.3);
  };
  // Formant-Stimme (Tier): Sägezahn → zwei Bandpässe parallel → Hüllkurve. Optional Vibrato (lfoHz, lfoTiefe in Hz).
  const stimme = (aus, t, f0, f1, dauer, spitze, an, formante, lfoHz = 0, lfoTiefe = 0, mitte = null) => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(f0, t);
    if (mitte) osc.frequency.linearRampToValueAtTime(mitte, t + dauer * 0.3);
    osc.frequency.linearRampToValueAtTime(f1, t + dauer);
    g.gain.setValueAtTime(MIN, t);
    g.gain.linearRampToValueAtTime(spitze, t + an);
    g.gain.setValueAtTime(spitze, t + Math.max(an, dauer - 0.12));
    g.gain.linearRampToValueAtTime(MIN, t + dauer);
    for (const [f, q, s] of formante) {
      const bp = ctx.createBiquadFilter(), bg = ctx.createGain();
      bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = q; bg.gain.value = s;
      osc.connect(bp); bp.connect(bg); bg.connect(g);
    }
    g.connect(aus);
    if (lfoHz) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = lfoHz; lg.gain.value = lfoTiefe;
      lfo.connect(lg); lg.connect(osc.frequency);
      lfo.start(t); lfo.stop(t + dauer + 0.02);
    }
    osc.start(t); osc.stop(t + dauer + 0.02);
  };

  // ---- Stimmen: jede (aus, t0, h) → Dauer ----------------------------------------------------------------------
  const bau = {
    // Arbeit
    axt(aus, t, h) {
      ton(aus, "sine", 170 * h, 65 * h, t, 0.003, 0.14, 0.9);
      ton(aus, "triangle", 330 * h, 210 * h, t, 0.002, 0.07, 0.35);
      gerausch(aus, "bandpass", 2400 * h, 1500 * h, 1.2, t + 0.012, 0.004, 0.09, 0.3, [[0, 1], [0.035, 0.6], [0.06, 0.4]], 0.025);
      return 0.25;
    },
    pickel(aus, t, h) {
      ton(aus, "square", 1900 * h, 1350 * h, t, 0.001, 0.05, 0.22);
      ton(aus, "sine", 900 * h, 600 * h, t, 0.001, 0.07, 0.4);
      gerausch(aus, "highpass", 3500 * h, 0, 0.8, t, 0.002, 0.2, 0.35, [[0, 1], [0.045, 0.5], [0.08, 0.35], [0.12, 0.2]], 0.03);
      return 0.25;
    },
    klopfen(aus, t, h) {
      holz(aus, t, 300, 0.85, h);
      gerausch(aus, "lowpass", 1200, 0, 0.7, t, 0.002, 0.04, 0.25);
      return 0.2;
    },
    amboss(aus, t, h) {
      const f = 1050 * h;
      ton(aus, "sine", f, 0, t, 0.001, 0.45, 0.5);
      ton(aus, "sine", f * 2.76, 0, t, 0.001, 0.25, 0.3);
      ton(aus, "sine", f * 5.4, 0, t, 0.001, 0.12, 0.2);
      gerausch(aus, "highpass", 3000, 0, 0.7, t, 0.001, 0.03, 0.3);
      return 0.5;
    },
    sense(aus, t, h) {
      gerausch(aus, "bandpass", 500 * h, 3200 * h, 1.4, t, 0.1, 0.32, 0.8);
      return 0.34;
    },
    schere(aus, t, h) {
      gerausch(aus, "bandpass", 5500 * h, 0, 3, t, 0.002, 0.2, 0.7, [[0, 1], [0.09, 0.85]], 0.045);
      return 0.2;
    },
    werfen(aus, t, h) {
      ton(aus, "sine", 95 * h, 45 * h, t, 0.004, 0.3, 0.8);
      gerausch(aus, "lowpass", 400, 180, 0.8, t, 0.002, 0.3, 0.6, [[0, 1], [0.05, 0.6], [0.11, 0.7], [0.17, 0.35]], 0.08);
      gerausch(aus, "bandpass", 700 * h, 1900 * h, 0.9, t + 0.12, 0.05, 0.4, 0.3);
      return 0.55;
    },
    knistern(aus, t, h) {
      gerausch(aus, "bandpass", 4200 * h, 0, 1.5, t, 0.001, 0.12, 0.7, [[0, 1], [0.025, 0.4]], 0.015);
      ton(aus, "square", 1500 * h, 700 * h, t, 0.001, 0.015, 0.1);
      return 0.13;
    },
    // Tiere
    muh(aus, t, h) {
      stimme(aus, t, 105 * h, 85 * h, 1.05, 1.4, 0.12, [[480, 4, 1.2], [1050, 5, 0.7]], 0, 0, 132 * h);
      return 1.1;
    },
    maeh(aus, t, h) {
      stimme(aus, t, 330 * h, 300 * h, 0.7, 1.5, 0.05, [[850, 6, 1.1], [1700, 7, 0.8]], 7, 14 * h, 380 * h);
      return 0.72;
    },
    meck(aus, t, h) {
      stimme(aus, t, 480 * h, 430 * h, 0.55, 1.4, 0.03, [[1000, 6, 1], [2100, 8, 0.9]], 14, 40 * h, 560 * h);
      return 0.58;
    },
    grunz(aus, t, h) {
      const osc = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      osc.type = "sawtooth"; lp.type = "lowpass"; lp.frequency.value = 520; lp.Q.value = 3;
      g.gain.setValueAtTime(MIN, t);
      const zeiten = [0, 0.19, 0.36].slice(0, 2 + (Math.random() < 0.5 ? 1 : 0));
      zeiten.forEach((dt, i) => {
        const a = t + dt, f = (95 - i * 8) * h;
        osc.frequency.setValueAtTime(f * 1.15, a);
        osc.frequency.linearRampToValueAtTime(f * 0.8, a + 0.13);
        g.gain.linearRampToValueAtTime(MIN, a);
        g.gain.linearRampToValueAtTime(0.9, a + 0.02);
        g.gain.linearRampToValueAtTime(MIN, a + 0.14);
      });
      osc.connect(lp); lp.connect(g); g.connect(aus);
      const ende = t + zeiten[zeiten.length - 1] + 0.16;
      osc.start(t); osc.stop(ende);
      gerausch(aus, "bandpass", 300, 0, 1, t, 0.01, ende - t - 0.02, 0.15);
      return ende - t;
    },
    vogel(aus, t, h) {
      const n = 2 + Math.floor(Math.random() * 3);
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = "sine";
      g.gain.setValueAtTime(MIN, t);
      let a = t;
      for (let i = 0; i < n; i++) {
        const f = (2500 + Math.random() * 2500) * h, d = 0.05 + Math.random() * 0.04;
        osc.frequency.setValueAtTime(f * 0.85, a);
        osc.frequency.linearRampToValueAtTime(f, a + d);
        g.gain.linearRampToValueAtTime(MIN, a);
        g.gain.linearRampToValueAtTime(0.7, a + 0.012);
        g.gain.linearRampToValueAtTime(MIN, a + d);
        a += d + 0.025;
      }
      osc.connect(g); g.connect(aus);
      osc.start(t); osc.stop(a + 0.02);
      return a - t;
    },
    // Kampf
    schwert(aus, t, h) {
      const f = 820 * h;
      ton(aus, "sine", f, 0, t, 0.001, 0.6, 0.35);
      ton(aus, "sine", f * 2.32, 0, t, 0.001, 0.4, 0.3);
      ton(aus, "sine", f * 4.25, 0, t, 0.001, 0.25, 0.2);
      ton(aus, "sine", f * 6.63, 0, t, 0.001, 0.12, 0.12);
      gerausch(aus, "highpass", 3500, 0, 0.7, t, 0.001, 0.06, 0.5);
      return 0.65;
    },
    treffer(aus, t, h) {
      ton(aus, "sine", 140 * h, 50 * h, t, 0.003, 0.18, 0.9);
      gerausch(aus, "lowpass", 500, 250, 0.8, t, 0.002, 0.1, 0.55);
      return 0.22;
    },
    pfeilAb(aus, t, h) {
      const o = ton(aus, "triangle", 430 * h, 190 * h, t, 0.002, 0.3, 0.55);
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 38; lg.gain.value = 18 * h;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 0.32);
      gerausch(aus, "bandpass", 3000 * h, 1800 * h, 1.1, t + 0.03, 0.03, 0.18, 0.35);
      return 0.35;
    },
    pfeilEin(aus, t, h) {
      ton(aus, "sine", 250 * h, 110 * h, t, 0.002, 0.07, 0.8);
      ton(aus, "triangle", 700 * h, 400 * h, t, 0.001, 0.04, 0.3);
      gerausch(aus, "lowpass", 1800, 0, 0.7, t, 0.001, 0.03, 0.25);
      return 0.14;
    },
    zischen(aus, t, h) {
      gerausch(aus, "bandpass", 5200 * h, 2600 * h, 5, t, 0.12, 0.6, 1);
      gerausch(aus, "highpass", 6500 * h, 0, 0.7, t + 0.05, 0.15, 0.5, 0.35);
      const o = ton(aus, "sine", 2300 * h, 1500 * h, t + 0.05, 0.2, 0.5, 0.06);
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 9; lg.gain.value = 60;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 0.58);
      return 0.62;
    },
    fall(aus, t, h) {
      ton(aus, "sine", 95 * h, 38 * h, t, 0.004, 0.4, 0.9);
      gerausch(aus, "lowpass", 300, 120, 0.7, t, 0.004, 0.4, 0.5, [[0, 1], [0.07, 0.5], [0.15, 0.3]], 0.15);
      return 0.5;
    },
    horn(aus, t, h) {
      const f = 146.83 * h, dauer = 2.5;
      const lp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      lp.type = "lowpass"; lp.frequency.setValueAtTime(380, t);
      lp.frequency.linearRampToValueAtTime(1100, t + 0.5);
      lp.frequency.linearRampToValueAtTime(700, t + dauer);
      lp.Q.value = 0.8;
      g.gain.setValueAtTime(MIN, t);
      g.gain.linearRampToValueAtTime(0.9, t + 0.4);
      g.gain.setValueAtTime(0.9, t + 1.7);
      g.gain.exponentialRampToValueAtTime(MIN, t + dauer);
      lfo.frequency.value = 5; lg.gain.value = 1.6 * h;
      lfo.connect(lg);
      for (const [r, s] of [[1, 0.5], [1.5, 0.28]]) {
        const osc = ctx.createOscillator(), og = ctx.createGain();
        osc.type = "sawtooth"; og.gain.value = s;
        osc.frequency.setValueAtTime(f * r * 0.94, t);
        osc.frequency.exponentialRampToValueAtTime(f * r, t + 0.25);
        lg.connect(osc.frequency);
        osc.connect(og); og.connect(lp);
        osc.start(t); osc.stop(t + dauer + 0.02);
      }
      lp.connect(g); g.connect(aus);
      lfo.start(t); lfo.stop(t + dauer + 0.02);
      return dauer;
    },
    // Oberfläche
    klick(aus, t, h) {
      ton(aus, "triangle", 760 * h, 380 * h, t, 0.002, 0.04, 0.8);
      return 0.045;
    },
    bauStart(aus, t, h) {
      holz(aus, t, 280, 0.85, h);
      holz(aus, t + 0.15, 330, 0.85, h);
      return 0.35;
    },
    bauFertig(aus, t, h) {
      glocke(aus, t, 440, 0.5, 0.9, h);
      glocke(aus, t + 0.2, 587.33, 0.55, 1.1, h);
      return 1.3;
    },
    ziel(aus, t, h) {
      harfe(aus, t, 293.66, 0.55, 0.9, h);
      harfe(aus, t + 0.15, 440, 0.55, 0.9, h);
      harfe(aus, t + 0.3, 587.33, 0.6, 1.1, h);
      return 1.45;
    },
    meldung(aus, t, h) {
      ton(aus, "sine", 880 * h, 0, t, 0.005, 0.35, 0.6);
      ton(aus, "sine", 1760 * h, 0, t, 0.005, 0.15, 0.12);
      return 0.38;
    },
    warnung(aus, t, h) {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 900; lp.connect(aus);
      ton(lp, "triangle", 220 * h, 0, t, 0.01, 0.3, 0.8);
      ton(lp, "triangle", 164.81 * h, 0, t + 0.24, 0.01, 0.4, 0.85);
      ton(lp, "sine", 110 * h, 0, t + 0.24, 0.01, 0.4, 0.4);
      return 0.68;
    },
    sieg(aus, t, h) {
      hornton(aus, 146.83 * h, t, 0.9, 0.7, 0.12);
      hornton(aus, 220 * h, t + 0.5, 0.9, 0.7, 0.12);
      hornton(aus, 293.66 * h, t + 1, 2.0, 0.8, 0.15, 1200);
      hornton(aus, 146.83 * h, t + 1, 2.0, 0.5, 0.15, 800);
      for (const dt of [0, 0.5, 1, 1.25, 1.5]) trommel(aus, t + dt, dt >= 1 ? 0.75 : 0.6, 100 * h);
      return 3;
    },
    niederlage(aus, t, h) {
      hornton(aus, 220 * h, t, 0.9, 0.55, 0.15, 650);
      hornton(aus, 174.61 * h, t + 0.6, 0.9, 0.55, 0.15, 600);
      hornton(aus, 164.81 * h, t + 1.2, 0.9, 0.55, 0.15, 560);
      hornton(aus, 110 * h, t + 1.8, 1.2, 0.7, 0.2, 500);
      trommel(aus, t + 1.8, 0.7, 75 * h);
      trommel(aus, t + 2.3, 0.5, 65 * h);
      return 3;
    },
  };

  // Hülle: Ausgangs-Gain (Pegel × laut) → o.ziel, Tonhöhenfaktor und Dauer weiterreichen.
  const stimmen = {};
  for (const name of STIMMEN) {
    stimmen[name] = (t0, o = {}) => {
      const laut = o.laut == null ? 1 : o.laut, h = o.hoehe || 1;
      const aus = ctx.createGain();
      aus.gain.value = Math.max(0, laut) * PEGEL[name];
      aus.connect(o.ziel || ctx.destination);
      return bau[name](aus, t0, h);
    };
  }
  return stimmen;
}
