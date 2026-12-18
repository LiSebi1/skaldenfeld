// Tests für server/mail/imap.js mit lokalem Fake-IMAP-Server (net, unverschlüsselt – nur im Test).
// pruef.js prüft nur synchron: die Abläufe laufen vorab (top-level await), die Tests werten die Ergebnisse aus.
import net from "node:net";
import { test, gleich, wahr } from "./pruef.js";
import { imapVerbinden, ordnerKodieren, ordnerDekodieren, imapDatum } from "../server/mail/imap.js";

const NL = "\r\n";
// Mail 1 enthält absichtlich Zeilen, die wie IMAP-Antworten aussehen (Literal-Test)
const MAIL1 = Buffer.from("From: Anna <anna@example.org>" + NL + "Subject: Frage" + NL + NL + "Zeile {5}" + NL + "A0003 OK fake sagt fertig" + NL + "* 1 FETCH (UID 99 FLAGS ())" + NL + ")" + NL + "Umlaut: äöü" + NL, "utf8");
const MAIL2 = Buffer.from("From: bob@example.org" + NL + "Subject: Zwei" + NL + NL + "Text zwei" + NL, "utf8");

// Fake-IMAP. opt: move, uidplus, pw, still (keine Begrüßung)
function fakeImap({ move = true, uidplus = true, pw = "pw", still = false } = {}) {
  const log = { befehle: [], literale: [], ordner: ["INBOX", "Skaldenfeld", "Spezial ü"], appends: [] };
  const mails = new Map([[1, { roh: MAIL1, flags: [] }], [2, { roh: MAIL2, flags: ["\\Seen"] }]]);
  const server = net.createServer((s) => {
    if (!still) s.write("* OK [CAPABILITY IMAP4rev1] fake bereit" + NL);
    let puffer = Buffer.alloc(0), akt = null;          // akt: { text, erwartet, lits }
    const ok = (tag, t = "OK fertig") => s.write(`${tag} ${t}${NL}`);
    const wert = (str, lits) => {                       // erster Wert: "…" | <LIT:i> | atom -> [wert, rest]
      str = str.trim();
      if (str[0] === '"') { let w = ""; let i = 1; for (; str[i] !== '"'; i++) { if (str[i] === "\\") i++; w += str[i]; } return [w, str.slice(i + 1)]; }
      const l = /^<LIT:(\d+)>/.exec(str);
      if (l) return [lits[Number(l[1])].toString("utf8"), str.slice(l[0].length)];
      const a = /^\S+/.exec(str)[0]; return [a, str.slice(a.length)];
    };
    const verarbeite = (text, lits) => {
      log.befehle.push(text);
      const m = /^(\S+) (\S+)(?: ([\s\S]*))?$/.exec(text);
      const tag = m[1], verb = m[2].toUpperCase(), rest = m[3] || "";
      if (verb === "CAPABILITY") { s.write(`* CAPABILITY IMAP4rev1 ${uidplus ? "UIDPLUS " : ""}${move ? "MOVE " : ""}IDLE${NL}`); return ok(tag); }
      if (verb === "LOGIN") {
        const [b, r] = wert(rest, lits); const [p] = wert(r, lits);
        log.login = { benutzer: b, passwort: p };
        return p === pw ? ok(tag, "OK Anmeldung ok") : ok(tag, "NO [AUTHENTICATIONFAILED] falsches Passwort");
      }
      if (verb === "LIST") {
        const [, r] = wert(rest, lits); const [muster] = wert(r, lits);
        if (muster === "") { s.write(`* LIST (\\Noselect) "." ""${NL}`); return ok(tag); }
        for (const o of log.ordner) {
          const roh = o === "Spezial ü" ? "Spezial &APw-" : o;
          if (o === "Skaldenfeld") s.write(`* LIST (\\HasChildren) "." ${roh}${NL}`);                       // Atom ohne Anführungszeichen
          else if (roh.startsWith("Spezial")) s.write(`* LIST (\\HasNoChildren) "." {${roh.length}}${NL}${roh}${NL}`);   // Name als Literal
          else s.write(`* LIST (\\HasNoChildren) "." "${roh}"${NL}`);
        }
        return ok(tag);
      }
      if (verb === "CREATE") { const [n] = wert(rest, lits); log.ordner.push(ordnerDekodieren(n)); return ok(tag); }
      if (verb === "SELECT") { s.write(`* 2 EXISTS${NL}* OK [UIDVALIDITY 4711] ok${NL}* OK [UIDNEXT 3] ok${NL}`); return ok(tag, "OK [READ-WRITE] SELECT fertig"); }
      if (verb === "UID") {
        const [u, r2] = wert(rest, lits); const sub = u.toUpperCase();
        if (sub === "SEARCH") {
          const ids = /UNSEEN/.test(r2) ? [...mails].filter(([, v]) => !v.flags.includes("\\Seen")).map(([k]) => k) : [...mails.keys()];
          s.write(`* SEARCH ${ids.join(" ")}${NL}`); return ok(tag);
        }
        if (sub === "FETCH") {
          const [menge, r3] = wert(r2, lits);
          const teil = /BODY\.PEEK\[(HEADER)?\](?:<0\.(\d+)>)?/.exec(r3);
          for (const n of menge.split(",").map(Number)) {
            const v = mails.get(n); if (!v) continue;
            let daten = v.roh;
            if (teil[1]) daten = v.roh.slice(0, v.roh.indexOf(NL + NL) + 4);
            if (teil[2]) daten = daten.slice(0, Number(teil[2]));
            const bezeichner = teil[1] ? "BODY[HEADER]" : teil[2] ? "BODY[]<0>" : "BODY[]";
            s.write(Buffer.concat([Buffer.from(`* ${n} FETCH (UID ${n} FLAGS (${v.flags.join(" ")}) RFC822.SIZE ${v.roh.length} ${bezeichner} {${daten.length}}${NL}`), daten, Buffer.from(")" + NL)]));
          }
          return ok(tag);
        }
        if (sub === "STORE") { const [menge, r3] = wert(r2, lits); for (const n of menge.split(",")) { const v = mails.get(Number(n)); if (v) v.flags.push(/\\Deleted/.test(r3) ? "\\Deleted" : "\\Seen"); } return ok(tag); }
        if (sub === "MOVE") { if (!move) return ok(tag, "BAD MOVE unbekannt"); return ok(tag); }
        if (sub === "COPY") return ok(tag);
        if (sub === "EXPUNGE") return ok(tag);
      }
      if (verb === "EXPUNGE") return ok(tag);
      if (verb === "APPEND") { const [n, r2] = wert(rest, lits); log.appends.push({ ordner: n, flags: /\(([^)]*)\)/.exec(r2)[1], daten: lits[0].toString("utf8") }); return ok(tag, "OK [APPENDUID 4711 3] angehaengt"); }
      if (verb === "LOGOUT") { s.write(`* BYE tschuess${NL}`); ok(tag, "OK LOGOUT fertig"); return s.end(); }
      return ok(tag, "BAD unbekannt");
    };
    const lauf = () => {
      for (;;) {
        if (akt && akt.erwartet != null) {
          if (puffer.length < akt.erwartet) return;
          akt.lits.push(puffer.slice(0, akt.erwartet)); log.literale.push(puffer.slice(0, akt.erwartet).toString("utf8"));
          akt.text += `<LIT:${akt.lits.length - 1}>`; puffer = puffer.slice(akt.erwartet); akt.erwartet = null; continue;
        }
        const i = puffer.indexOf(NL); if (i < 0) return;
        const zeile = puffer.slice(0, i).toString("utf8"); puffer = puffer.slice(i + 2);
        akt = akt || { text: "", lits: [], erwartet: null };
        const l = /\{(\d+)\}$/.exec(zeile);
        if (l) { akt.text += zeile.slice(0, l.index); akt.erwartet = Number(l[1]); s.write("+ los" + NL); continue; }
        akt.text += zeile; const fertig = akt; akt = null; verarbeite(fertig.text, fertig.lits);
      }
    };
    s.on("data", (d) => { puffer = Buffer.concat([puffer, d]); lauf(); });
    s.on("error", () => {});
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ port: server.address().port, log, zu: () => server.close() })));
}
const fang = async (p) => { try { await p; return null; } catch (e) { return e; } };
const verb = (f, extra = {}) => imapVerbinden({ host: "127.0.0.1", port: f.port, benutzer: "kontakt@skaldenfeld.com", passwort: "pw", ...extra }, { unverschluesselt: true, zeitlimit: 3000 });

// ---------- Abläufe vorab ----------
// A: Server mit MOVE
const fa = await fakeImap();
const ca = await verb(fa);
const faehig = ca.faehigkeiten.slice();
const ordnerListe = await ca.liste("*");
const ord1 = await ca.ordnerSicherstellen("Skaldenfeld/Tickets");
const ord2 = await ca.ordnerSicherstellen("Skaldenfeld/Übersicht");
const ord2b = await ca.ordnerSicherstellen("Skaldenfeld/Übersicht");           // zweiter Aufruf: nichts mehr anlegen
const ord3 = await ca.ordnerSicherstellen("Skaldenfeld/Automatisch erledigt");
const createsA = fa.log.befehle.filter((b) => / CREATE /.test(b));
const sel = await ca.waehle("INBOX");
const ungelesen = await ca.sucheUngelesen();
const alle = await ca.sucheSeit(new Date(Date.UTC(2026, 11, 1)));
const suchBefehl = fa.log.befehle.filter((b) => /UID SEARCH/.test(b));
const ganz = await ca.hole([1, 2]);
const teil = await ca.hole(1, { maxBytes: 20 });
const koepfe = await ca.holeKoepfe([1, 2]);
await ca.markiereGelesen(1);
const wegA = await ca.verschiebe([1], "Skaldenfeld/Tickets");
await ca.anhaengen("Sent", "Subject: Gesendet\r\n\r\nHallo ä\r\n.\r\n", { flags: ["\\Seen"] });
const injektion = await fang(ca.suche("ALL\r\nA9 DELETE INBOX"));
await ca.abmelden();
fa.zu();

// B: Server ohne MOVE (mit UIDPLUS) und C: ohne MOVE und ohne UIDPLUS
const fb = await fakeImap({ move: false });
const cb = await verb(fb); await cb.waehle("INBOX");
const wegB = await cb.verschiebe([2], "Skaldenfeld"); await cb.abmelden(); fb.zu();
const fc = await fakeImap({ move: false, uidplus: false });
const cc = await verb(fc); await cc.waehle("INBOX");
const wegC = await cc.verschiebe([2], "Skaldenfeld"); await cc.abmelden(); fc.zu();

// D: falsches Passwort; E: Zeitlimit; F: Sonderzeichen im Passwort (quoten) und Umlaut (Literal)
const fd = await fakeImap();
const ed = await fang(verb(fd, { passwort: "falsch" })); fd.zu();
const fe = await fakeImap({ still: true });
const t0 = Date.now();
const ee = await fang(imapVerbinden({ host: "127.0.0.1", port: fe.port, benutzer: "u", passwort: "pw", zeitlimit: 250 }, { unverschluesselt: true })); fe.zu();
const dauerE = Date.now() - t0;
const ff = await fakeImap({ pw: 'p"w\\x' });
const cf = await verb(ff, { passwort: 'p"w\\x' }); await cf.abmelden(); ff.zu();
const fg = await fakeImap({ pw: "päss" });
const cg = await verb(fg, { passwort: "päss" }); await cg.abmelden(); fg.zu();
const fh = await fakeImap();
const eh = await fang(imapVerbinden({ host: "127.0.0.1", port: 1, benutzer: "u", passwort: "pw" }, { unverschluesselt: true, zeitlimit: 1000 })); fh.zu();

// ---------- Tests ----------
test("Ordnernamen: modified UTF-7 (Übersicht -> &ANw-bersicht, Erledigt unverändert, & -> &-)", () => {
  gleich(ordnerKodieren("Übersicht"), "&ANw-bersicht");
  gleich(ordnerKodieren("Erledigt"), "Erledigt");
  gleich(ordnerKodieren("Skaldenfeld/Automatisch erledigt"), "Skaldenfeld/Automatisch erledigt");
  gleich(ordnerKodieren("A & B"), "A &- B");
  gleich(ordnerKodieren("Grüße"), "Gr&APwA3w-e");
  gleich(ordnerKodieren("€"), "&IKw-");
  gleich(ordnerDekodieren("&ANw-bersicht"), "Übersicht");
  gleich(ordnerDekodieren("A &- B"), "A & B");
  for (const n of ["ÄÖÜ ß", "Tag €/😀 x", "plain", "&&&"]) gleich(ordnerDekodieren(ordnerKodieren(n)), n, "Rundlauf " + n);
});

test("Gegenprobe UTF-7: ohne Kodierung käme die Rohform nicht heraus", () => {
  wahr(ordnerKodieren("Übersicht") !== "Übersicht");
  wahr(/^[\x20-\x7e]*$/.test(ordnerKodieren("ÄÖü€")));
  wahr(ordnerDekodieren("&ANw-bersicht") !== "&ANw-bersicht");
});

test("IMAP: Anmeldung, CAPABILITY gelesen (MOVE, UIDPLUS)", () => {
  wahr(faehig.includes("MOVE") && faehig.includes("UIDPLUS") && faehig.includes("IMAP4REV1"), JSON.stringify(faehig));
});

test("IMAP: LIST liest Atom, Anführungszeichen und Literal-Namen; Trennzeichen aus LIST", () => {
  gleich(ordnerListe.map((o) => o.name), ["INBOX", "Skaldenfeld", "Spezial ü"]);
  gleich(ordnerListe[1].trenner, ".");
  gleich(ordnerListe[2].roh, "Spezial &APw-");
});

test("IMAP: Ordner anlegen mit Server-Trennzeichen „.“, Umlaut als UTF-7, nur Fehlendes, idempotent", () => {
  gleich(ord1, "Skaldenfeld.Tickets");
  gleich(ord2, "Skaldenfeld.Übersicht"); gleich(ord2b, ord2);
  gleich(ord3, "Skaldenfeld.Automatisch erledigt");
  gleich(createsA.map((b) => b.replace(/^A\d+ /, "")), ['CREATE "Skaldenfeld.Tickets"', 'CREATE "Skaldenfeld.&ANw-bersicht"', 'CREATE "Skaldenfeld.Automatisch erledigt"']);
});

test("IMAP: SELECT, UID SEARCH UNSEEN / ALL SINCE (Datum als 01-Dec-2026)", () => {
  gleich(sel, { existiert: 2, uidValidity: 4711, uidNext: 3 });
  gleich(ungelesen, [1]);
  gleich(alle, [1, 2]);
  wahr(suchBefehl[1].endsWith("UID SEARCH ALL SINCE 01-Dec-2026"), suchBefehl[1]);
  gleich(imapDatum(new Date(Date.UTC(2027, 0, 5))), "05-Jan-2027");
});

test("IMAP: FETCH liest Literale byte-genau, auch wenn der Inhalt wie IMAP-Antworten aussieht", () => {
  gleich(ganz.length, 2);
  wahr(ganz[0].quelle.equals(MAIL1), "Mail 1 verändert: " + ganz[0].quelle.toString());
  wahr(ganz[1].quelle.equals(MAIL2), "Mail 2 verändert");
  gleich(ganz.map((g) => g.uid), [1, 2]);
  gleich(ganz[0].flags, []); gleich(ganz[1].flags, ["\\Seen"]);
  gleich(ganz[0].groesse, MAIL1.length);
  wahr(ganz[0].quelle.toString("utf8").includes("äöü"), "Umlaute");
});

test("IMAP: Teilabruf mit Größenlimit <0.n> und Nur-Kopf-Abruf", () => {
  gleich(teil[0].quelle.length, 20);
  wahr(MAIL1.slice(0, 20).equals(teil[0].quelle));
  wahr(koepfe[0].kopf.toString().startsWith("From: Anna") && !koepfe[0].kopf.toString().includes("Zeile {5}"), koepfe[0].kopf.toString());
  gleich(koepfe[1].groesse, MAIL2.length);
});

test("IMAP: Gegenprobe Literal – naives Zeilenlesen würde die Mail zerschneiden", () => {
  const naiv = ganz[0].quelle.toString().split("\r\n").filter((z) => /^A\d+ OK/.test(z) || /^\* \d+ FETCH/.test(z));
  wahr(naiv.length === 2, "Testmail enthält keine Fallen");
  wahr(ganz[0].quelle.length === MAIL1.length, "Parser hat Fallen nicht überstanden");
});

test("IMAP: MOVE-fähiger Server -> UID MOVE (ein Befehl, Zielordner UTF-7)", () => {
  gleich(wegA, "MOVE");
  wahr(fa.log.befehle.some((b) => /UID MOVE 1 "Skaldenfeld\/Tickets"$/.test(b)), JSON.stringify(fa.log.befehle.slice(-6)));
  wahr(!fa.log.befehle.some((b) => /UID COPY/.test(b)));
});

test("IMAP: ohne MOVE -> COPY + \\Deleted + UID EXPUNGE (mit UIDPLUS), sonst EXPUNGE", () => {
  gleich(wegB, "COPY"); gleich(wegC, "COPY");
  const b = fb.log.befehle.map((x) => x.replace(/^A\d+ /, ""));
  wahr(b.includes('UID COPY 2 "Skaldenfeld"') && b.includes("UID STORE 2 +FLAGS.SILENT (\\Deleted)") && b.includes("UID EXPUNGE 2"), JSON.stringify(b));
  wahr(!b.some((x) => /UID MOVE/.test(x)));
  const c = fc.log.befehle.map((x) => x.replace(/^A\d+ /, ""));
  wahr(c.includes("EXPUNGE") && !c.some((x) => /UID EXPUNGE/.test(x)), JSON.stringify(c));
});

test("IMAP: markiereGelesen sendet UID STORE +FLAGS.SILENT (\\Seen)", () => {
  wahr(fa.log.befehle.some((b) => /UID STORE 1 \+FLAGS\.SILENT \(\\Seen\)$/.test(b)));
});

test("IMAP: APPEND schickt die Nachricht als Literal mit Markierung", () => {
  gleich(fa.log.appends.length, 1);
  gleich(fa.log.appends[0], { ordner: "Sent", flags: "\\Seen", daten: "Subject: Gesendet\r\n\r\nHallo ä\r\n.\r\n" });
});

test("IMAP: Befehls-Injection über Suchkriterium abgelehnt, Server sieht nichts davon", () => {
  wahr(injektion instanceof Error && injektion.code === "UNGUELTIG");
  wahr(!fa.log.befehle.some((b) => /DELETE/.test(b)));
});

test("IMAP: falsches Passwort -> Error mit Code NO", () => {
  wahr(ed instanceof Error); gleich(ed.code, "NO");
  wahr(/AUTHENTICATIONFAILED/.test(ed.antwort));
});

test("IMAP: Zeitlimit ohne Begrüßung -> ZEITLIMIT; unerreichbarer Port -> Error", () => {
  gleich(ee && ee.code, "ZEITLIMIT"); wahr(dauerE < 2000, "dauerte " + dauerE);
  wahr(eh instanceof Error && typeof eh.code === "string");
});

test("IMAP: Passwort mit \" und \\ wird gequotet, mit Umlaut als Literal gesendet", () => {
  gleich(ff.log.login.passwort, 'p"w\\x');
  wahr(ff.log.befehle[0 + ff.log.befehle.findIndex((b) => / LOGIN /.test(b))].includes('"p\\"w\\\\x"'), "Quotierung");
  gleich(fg.log.login.passwort, "päss");
  gleich(fg.log.literale, ["päss"]);
});
