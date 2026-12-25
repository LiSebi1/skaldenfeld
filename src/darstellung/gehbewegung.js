// Gehbewegung der Figuren (Wunsch Sebastian 25.12.2026): Schritte nach dem zurückgelegten Weg statt nach der Uhr – wer kaum vorankommt, trippelt
// nicht mehr auf der Stelle. Umdrehen nur bei klarer Richtung, sonst flackert der Blick beim fast senkrechten Gehen. Nur Darstellung, nichts wird gespeichert.
export const GANG_MS = 817;        // so viele ms der „Beinuhr“ sind ein ganzer Schrittzyklus (2π · 130 ms, siehe einheitengrafik.js)
export const GANG_WEG = 22;        // so viele Bildpunkte Weg gehören zu einem Schrittzyklus
export const GANG_MAX = 1.35;      // die Beinuhr läuft höchstens so viel schneller als die echte Zeit
export const DREH_ANTEIL = 0.3;    // umdrehen nur, wenn der waagerechte Anteil am Weg mindestens so groß ist …
export const DREH_MS = 140;        // … und die neue Richtung so lange anhält

export class Gehbewegung {
  constructor() {
    this.zu = new Map();
  }

  schritt(id, mx, my, blick, geht, jetzt, groesse = 1) {
    let eintrag = this.zu.get(id);

    if (!eintrag) {
      const startT = typeof id === 'number' ? (id * 173) % 817 : 0;
      eintrag = {
        x: mx,
        y: my,
        t: startT,
        blick: blick,
        warte: 0,
        zeit: jetzt
      };
      this.zu.set(id, eintrag);
      this._aufraeumen();
      return { t: eintrag.t, blick: eintrag.blick };
    }

    // LRU-Update: Eintrag ans Ende der Map setzen
    this.zu.delete(id);
    
    let dt = jetzt - eintrag.zeit;
    if (dt < 0 || dt > 500) {
      dt = 0;
    }

    let d = Math.hypot(mx - eintrag.x, my - eintrag.y);
    if (d > 40 * groesse) {
      d = 0;
    }

    if (dt === 0) {
      eintrag.x = mx;
      eintrag.y = my;
      eintrag.zeit = jetzt;   // auch nach einer Pause weiterzählen, sonst bliebe die Figur für immer stehen
      if (!geht) eintrag.blick = blick;
      this.zu.set(id, eintrag);
      return { t: eintrag.t, blick: eintrag.blick };
    }

    if (geht) {
      const ziel = (d / (GANG_WEG * groesse)) * GANG_MS;
      const zeitLimit = dt * GANG_MAX;
      eintrag.t += Math.min(ziel, zeitLimit);
    } else {
      eintrag.t += dt;
    }

    // Umdrehungslogik
    if (!geht) {
      eintrag.blick = blick;
      eintrag.warte = 0;
    } else {
      if (eintrag.blick !== blick) {
        const dx = mx - eintrag.x;
        const passt = (blick === 'rechts' && dx > 0) || (blick === 'links' && dx < 0);
        if (d > 0 && Math.abs(dx) >= DREH_ANTEIL * d && passt) {
          eintrag.warte += dt;
          if (eintrag.warte >= DREH_MS) {
            eintrag.blick = blick;
            eintrag.warte = 0;
          }
        } else {
          eintrag.warte = 0;
        }
      } else {
        eintrag.warte = 0;
      }
    }

    eintrag.x = mx;
    eintrag.y = my;
    eintrag.zeit = jetzt;

    this.zu.set(id, eintrag);

    return { t: eintrag.t, blick: eintrag.blick };
  }

  // lange nicht gezeichnete Figuren vergessen (stehen vorn in der Map)
  _aufraeumen() {
    if (this.zu.size <= 600) return;
    for (const id of [...this.zu.keys()].slice(0, 200)) this.zu.delete(id);
  }

  vergessen(id) {
    this.zu.delete(id);
  }
}
