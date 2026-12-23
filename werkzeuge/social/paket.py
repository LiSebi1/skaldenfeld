# Social-Pakete (Instagram/TikTok) erzeugen – läuft am PC, nicht am Server.
#
#   python werkzeuge/social/paket.py release 0.7.148        # Paket aus dem Neuigkeiten-Eintrag dieser Version
#   python werkzeuge/social/paket.py rangliste 2026-W52     # Paket zur Wochen-Herausforderung
#   python werkzeuge/social/paket.py pruefe social-pakete/<id>   # Paket gegen die Schnittstelle prüfen
#   python werkzeuge/social/paket.py rahmen <clip.mp4> <ordner> [n]   # n Einzelbilder als PNG (zum Ansehen)
#   Option --server http://localhost:<port>   fertigen Wegwerf-Server benutzen (sonst startet das Werkzeug selbst einen
#                                              auf einem freien Port ≠ 8137 mit Wegwerf-Datenordner und beendet ihn danach über die eigene PID)
#
# Ergebnis: social-pakete/<id>/ mit paket.json, clip-n.mp4 (1080x1920, H.264, stumm), bild-n.jpg, vorschau-clip-n.jpg.
# Schnittstelle: siehe Auftrag (paket.json v1). Nur Spieler-Inhalte: Bot-Leiste, Melder und Konto werden vor der Aufnahme
# ausgeblendet, es wird kein Spielername gezeigt (Titelbalken oben + Logo unten sind ins Spiel eingefügte DOM-Elemente).
# Playwright (System-Python) nimmt auf; PyAV (venv werkzeuge/stimme/.venv-cb) wandelt WebM → MP4 (libx264) um.
import argparse, json, os, random, re, secrets, shutil, socket, subprocess, sys, tempfile, time
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

WURZEL = Path(__file__).resolve().parents[2]
AUSGABE = WURZEL / "social-pakete"
VENV_PY = WURZEL / "werkzeuge" / "stimme" / ".venv-cb" / "Scripts" / "python.exe"
WIEN = ZoneInfo("Europe/Vienna")
BREITE, HOEHE = 1080, 1920          # Clips
VIEW_B, VIEW_H = 540, 960           # Spielfenster (Handy hochkant), wird 2x hochskaliert
FPS = 30
CLIP_MIN, CLIP_MAX = 15.0, 30.0
TEXT_DE_CTA = "Kostenlos im Browser spielen – Link im Profil."
TEXT_EN_CTA = "Play free in your browser – link in bio."
TAGS_DE = "#skaldenfeld #indiegame #strategie #wikinger #browsergame #gamedev"
TAGS_EN = "#skaldenfeld #indiegame #strategygame #vikings #browsergame #gamedev"
ID_MUSTER = re.compile(r"^\d{4}-\d{2}-\d{2}-[a-z0-9.-]+$")


def melde(*a):
    print(*a, flush=True)


# ====================================================================== Teil A: PyAV (läuft im venv-Python)
def mit_av_neu_starten():
    """Braucht der Befehl PyAV und es fehlt im aktuellen Python → dasselbe Skript im venv-Python ausführen."""
    try:
        import av  # noqa: F401
        return None
    except ImportError:
        if not VENV_PY.exists():
            raise SystemExit("PyAV nicht gefunden: " + str(VENV_PY))
        return subprocess.call([str(VENV_PY), str(Path(__file__).resolve())] + sys.argv[1:])


def umwandeln(quelle, ziel, von, bis, tempo):
    """WebM-Aufnahme → MP4 (H.264, yuv420p, 30 fps, 1080x1920, stumm). Schneidet [von, bis) Sekunden, spielt mit `tempo`-facher
    Geschwindigkeit ab (Bilder werden ausgelassen). Gibt (Bildzahl, Dauer_s) zurück."""
    import av
    from fractions import Fraction
    ein = av.open(str(quelle))
    vs = ein.streams.video[0]
    aus = av.open(str(ziel), "w", options={"movflags": "+faststart"})
    st = aus.add_stream("libx264", rate=FPS)
    st.width, st.height, st.pix_fmt = BREITE, HOEHE, "yuv420p"
    st.options = {"crf": "19", "preset": "medium"}
    n = 0
    for fr in ein.decode(vs):
        t = float(fr.pts * vs.time_base)
        if t < von:
            continue
        if t >= bis:
            break
        ot = (t - von) / tempo
        while n / FPS <= ot:
            neu = fr.reformat(width=BREITE, height=HOEHE, format="yuv420p", interpolation="LANCZOS")
            neu.pts = n
            neu.time_base = Fraction(1, FPS)
            for p in st.encode(neu):
                aus.mux(p)
            n += 1
    for p in st.encode():
        aus.mux(p)
    aus.close(); ein.close()
    return n, n / FPS


def messen(mp4):
    """Misst Breite/Höhe/Dauer/Codec aus der Datei (nicht angenommen)."""
    import av
    c = av.open(str(mp4))
    v = c.streams.video[0]
    n = 0
    for _ in c.decode(v):
        n += 1
    dauer = c.duration / 1_000_000 if c.duration else n / float(v.average_rate)
    r = {"breite": v.codec_context.width, "hoehe": v.codec_context.height, "dauer_s": round(dauer, 2),
         "codec": v.codec_context.name, "bilder": n, "audio": len(c.streams.audio), "fps": float(v.average_rate)}
    c.close()
    return r


def standbild(mp4, jpg, anteil=0.4):
    import av
    c = av.open(str(mp4)); v = c.streams.video[0]
    ziel = max(1, int(measure_frames(mp4) * anteil)); k = 0
    for fr in c.decode(v):
        k += 1
        if k >= ziel:
            fr.to_image().convert("RGB").save(str(jpg), "JPEG", quality=88)
            break
    c.close()


def measure_frames(mp4):
    import av
    c = av.open(str(mp4)); n = sum(1 for _ in c.decode(c.streams.video[0])); c.close(); return n


def rahmen(mp4, ordner, n=6):
    """n gleichmäßig verteilte Einzelbilder als PNG (zum Ansehen und Prüfen)."""
    import av
    ordner = Path(ordner); ordner.mkdir(parents=True, exist_ok=True)
    gesamt = measure_frames(mp4)
    pos = {int(i * (gesamt - 1) / max(1, n - 1)) for i in range(n)}
    c = av.open(str(mp4)); k = 0; out = []
    for fr in c.decode(c.streams.video[0]):
        if k in pos:
            p = ordner / (Path(mp4).stem + "-%04d.png" % k)
            fr.to_image().save(str(p)); out.append(str(p))
        k += 1
    c.close(); return out


# ====================================================================== Teil B: Wegwerf-Server
class Server:
    def __init__(self, url=None):
        self.url, self.proc, self.tmp = url, None, None

    def __enter__(self):
        if self.url:
            if re.search(r":8137(/|$)", self.url):
                raise SystemExit("Port 8137 ist tabu.")
            return self
        s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
        if port == 8137:
            raise SystemExit("zufällig Port 8137 – bitte erneut starten")
        self.tmp = tempfile.mkdtemp(prefix="skd-social-")
        env = dict(os.environ, SKALDENFELD_DATEN=self.tmp, SKALDENFELD_PORT=str(port), SKALDENFELD_RAETSEL_BITS="2")
        self.proc = subprocess.Popen(["node", "tests/statischer-server.js"], cwd=str(WURZEL), env=env,
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.url = "http://localhost:%d" % port
        for _ in range(60):
            try:
                socket.create_connection(("127.0.0.1", port), 0.5).close(); break
            except OSError:
                time.sleep(0.25)
        else:
            raise SystemExit("Wegwerf-Server startet nicht")
        melde("Wegwerf-Server:", self.url, "(PID %d)" % self.proc.pid)
        return self

    def __exit__(self, *a):
        if self.proc:                       # nur die eigene PID beenden
            self.proc.terminate()
            try:
                self.proc.wait(10)
            except Exception:
                self.proc.kill()
        if self.tmp:
            shutil.rmtree(self.tmp, ignore_errors=True)


# ====================================================================== Teil C: Aufnahme (Playwright)
OVERLAY_JS = """(a) => {
  const st = document.createElement('style');
  st.textContent = `
  #zb-menue,#zb-leiste,#zb-mit,#b-bot,#b-melder{display:none!important}
  .sp-balken{position:fixed;left:0;right:0;z-index:2147483000;pointer-events:none;display:flex;align-items:center;justify-content:center;box-sizing:border-box}
  .sp-oben{top:0;height:56px;padding:0 14px;background:linear-gradient(180deg,rgba(14,10,7,.97),rgba(34,24,15,.93));border-bottom:2px solid #e6bc52;color:#e6bc52;font-family:'Grenze Gotisch',Georgia,serif;font-weight:800;white-space:nowrap;text-shadow:0 2px 6px rgba(0,0,0,.7)}
  .sp-unten{bottom:0;height:50px;gap:10px;background:linear-gradient(0deg,rgba(14,10,7,.97),rgba(34,24,15,.93));border-top:2px solid #e6bc52;color:#f0e7d6;font:800 17px Nunito,system-ui,sans-serif}
  .sp-unten img{height:34px;width:34px;border-radius:8px}
  .sp-unten b{font-family:'Grenze Gotisch',Georgia,serif;color:#e6bc52;font-size:26px;font-weight:800}`;
  document.head.append(st);
  const o = document.createElement('div'); o.className = 'sp-balken sp-oben';
  const s = document.createElement('span'); s.textContent = a.titel; o.append(s);
  const u = document.createElement('div'); u.className = 'sp-balken sp-unten';
  const img = document.createElement('img'); img.src = '/icons/logo.svg'; img.alt = '';
  const b = document.createElement('b'); b.textContent = 'Skaldenfeld';
  const t = document.createElement('span'); t.textContent = a.adresse;
  u.append(img, b, t);
  document.body.append(o, u);
  let px = 34; s.style.fontSize = px + 'px';
  while (s.scrollWidth > o.clientWidth - 28 && px > 16) { px -= 1; s.style.fontSize = px + 'px'; }
}"""


def konto_anlegen(browser, server):
    """Wegwerf-Konto (Name zufällig, wird nie gezeigt) → Anmelde-Zustand (Cookies) für die Aufnahme-Fenster."""
    ctx = browser.new_context(viewport={"width": VIEW_B, "height": VIEW_H}, locale="de-DE")
    pg = ctx.new_page()
    pg.goto(server + "/?konto=pflicht")
    pg.wait_for_selector("input[name=name]:visible", timeout=30000)
    pg.fill("input[name=name]:visible", "wegwerf" + secrets.token_hex(3))
    pg.fill("input[name=email]:visible", "x@example.invalid")
    pg.fill("input[name=passwort]:visible", secrets.token_urlsafe(12))
    pg.check("input[name=agb]:visible")
    pg.get_by_role("button", name="Alpha-Tester werden").last.click()
    pg.wait_for_timeout(8000)
    zustand = ctx.storage_state()
    ctx.close()
    return zustand


def aufnehmen(browser, server, query, titel, treiber, ordner, zustand=None):
    """Nimmt eine Spielszene auf. Rückgabe: (webm, bereit_s, ende_s, marken). Titelbalken + Logo werden als DOM ins Spiel gesetzt."""
    opt = dict(viewport={"width": VIEW_B, "height": VIEW_H}, locale="de-DE",
               record_video_dir=str(ordner), record_video_size={"width": VIEW_B, "height": VIEW_H})   # Playwright skaliert nicht hoch → in PyAV auf 1080x1920 (Lanczos)
    if zustand:
        opt["storage_state"] = zustand
    ctx = browser.new_context(**opt)
    if "filmszene=" in query:   # Filmszenen späterer Missionen: Kampagne im Test-Browser als geschafft eintragen, sonst ist die Mission gesperrt
        ids = [m["id"] for h in lade_json("src/daten/kampagne.json")["heerfahrten"] for m in h.get("missionen", [])]
        stand = {"version": 1, "clanRuhm": 0, "missionen": {i: {"sterne": 3, "ruhm": 60} for i in ids}}
        ctx.add_init_script("try{localStorage.setItem('skaldenfeld-kampagne'," + json.dumps(json.dumps(stand)) + ")}catch(e){}")
    t0 = time.time()
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: melde("  Seitenfehler:", e))
    pg.goto(server + "/" + query)
    pg.wait_for_selector("#info, #ef, .statusband, #karte", timeout=30000)
    pg.evaluate("document.fonts.load(\"800 30px 'Grenze Gotisch'\")")
    pg.evaluate(OVERLAY_JS, {"titel": titel, "adresse": "spiel.skaldenfeld.com"})
    pg.wait_for_timeout(1200)
    bereit = time.time() - t0
    marken = {}
    treiber(pg, lambda n: marken.__setitem__(n, time.time() - t0))
    pg.wait_for_timeout(400)
    ende = time.time() - t0
    video = pg.video
    pg.close(); ctx.close()
    return Path(video.path()), bereit, ende, marken


def _schritt(pg):
    return pg.evaluate("""()=>{const r=document.querySelector('#ef .ef-ring');const w=document.querySelector('#ef .ef-weiter');
      const s=document.querySelector('#ef .ef-punkte span');
      const m=b=>[b.x+b.width/2,b.y+b.height/2];
      return {ring:r?m(r.getBoundingClientRect()):null,weiter:(w&&w.getBoundingClientRect().width>0)?m(w.getBoundingClientRect()):null,
              nr:s?parseInt((s.textContent.match(/\\d+/)||[0])[0]):0}}""")


def treiber_einfuehrung(bis_schritt, nachlauf_s, min_s, max_s, tempo4=False):
    """Folgt dem Lichtkegel der geführten Einführung (klickt genau dorthin, wo das Spiel hinweist)."""
    def lauf(pg, marke):
        if tempo4:
            try:
                pg.locator("#tempo button", has_text="4×").first.click(timeout=3000)
            except Exception:
                pass
        t0 = time.time(); ziel_t = None
        while time.time() - t0 < max_s:
            i = _schritt(pg)
            if i["nr"] >= bis_schritt and ziel_t is None:
                ziel_t = time.time(); marke("ziel")
            if ziel_t and time.time() - ziel_t >= nachlauf_s and time.time() - t0 >= min_s:
                break
            if not ziel_t or True:
                if i["weiter"]:
                    pg.mouse.click(*i["weiter"])
                elif i["ring"]:
                    pg.mouse.click(i["ring"][0], i["ring"][1])
            pg.wait_for_timeout(1000)
    return lauf


def treiber_filmszene(max_s=45, nachlauf_s=3.5):
    """Wartet, bis die Filmszene (#filmszene) erscheint und wieder verschwindet – nichts anklicken, die Szene läuft von selbst."""
    def lauf(pg, marke):
        # für Social: Überspringen-Knopf und Pause-Schild nicht mit aufnehmen
        pg.add_style_tag(content=".fs-skip,#pause-schild{display:none!important}")
        t0 = time.time()
        while time.time() - t0 < 15 and not pg.locator("#filmszene").count():
            pg.wait_for_timeout(200)
        marke("start")
        while time.time() - t0 < max_s and pg.locator("#filmszene").count():
            pg.wait_for_timeout(250)
        marke("ende")
        pg.wait_for_timeout(int(nachlauf_s * 1000))   # danach kurz die Karte stehen lassen (Reels mindestens 15 s)
    return lauf


def treiber_herausforderung(pg, marke):
    """Scripted: Hütten bauen, Spiel mit 4-fachem Tempo laufen lassen (die Herausforderung hat keinen Bot)."""
    pg.locator("#tempo button", has_text="4×").first.click(timeout=5000)

    def bauen(typ):
        for _ in range(3):
            k = pg.locator("#info .kachel.frei")
            if k.count() and k.first.is_visible():
                break
            z = pg.get_by_text("Zum Gebiet").first
            if z.count() and z.is_visible():
                z.click()
            else:
                pg.mouse.click(200, 490)
            pg.wait_for_timeout(700)
        pg.locator("#info .kachel.frei").first.click(); pg.wait_for_timeout(700)
        b = pg.locator('[data-bot="bauen:%s"]' % typ).first
        if b.count() and b.is_enabled():
            b.click()
        pg.wait_for_timeout(1500)
    pg.wait_for_timeout(1500)
    for typ in ("holzfaeller", "haus", "jaeger", "haus"):
        bauen(typ)
    pg.wait_for_timeout(7000)


def clip_machen(browser, server, query, titel, treiber, ordner, ziel_mp4, zustand=None, ziel_dauer=24.0,
                max_tempo=4.5, fenster_max=None):
    """Nimmt auf, schneidet (0,6 s Rand weg, kein Ladebildschirm) und wandelt über PyAV um. Rückgabe: Messwerte."""
    webm, bereit, ende, marken = aufnehmen(browser, server, query, titel, treiber, ordner, zustand)
    von, bis = bereit + 0.6, ende - 0.5
    roh = bis - von
    tempo = min(max_tempo, max(1.0, roh / ziel_dauer))
    if fenster_max and roh / tempo > fenster_max:      # zu lang trotz Höchsttempo: hinteren Teil nehmen
        von = bis - fenster_max * tempo
    melde("  Aufnahme %.1f s roh, Tempo %.2fx" % (roh, tempo))
    r = subprocess.run([str(VENV_PY), str(Path(__file__).resolve()), "_umwandeln", str(webm), str(ziel_mp4),
                        "%.3f" % von, "%.3f" % bis, "%.3f" % tempo], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit("Umwandeln fehlgeschlagen:\n" + r.stdout + r.stderr)
    return roh, tempo


# ====================================================================== Teil D: Bilder (HTML → JPG)
SCHRIFT = (WURZEL / "web" / "schrift").as_uri()
LOGO = (WURZEL / "icons" / "logo.svg").as_uri()
BILD_CSS = """
@font-face{font-family:'Grenze Gotisch';font-weight:700 800;src:url('%(s)s/GrenzeGotisch-latin.woff2') format('woff2')}
@font-face{font-family:'Nunito';font-weight:400 900;src:url('%(s)s/Nunito-latin.woff2') format('woff2')}
*{box-sizing:border-box;margin:0}
body{width:1080px;background:radial-gradient(120%% 80%% at 50%% 0%%,#1d3249 0%%,#0f1a26 45%%,#0b0908 100%%);color:#f0e7d6;font-family:Nunito,sans-serif;overflow:hidden;position:relative}
.logo{position:absolute;left:0;right:0;bottom:0;height:96px;display:flex;align-items:center;justify-content:center;gap:18px;background:linear-gradient(0deg,#0b0908,rgba(11,9,8,.85));border-top:3px solid #e6bc52;font-weight:800;font-size:34px}
.logo img{width:62px;height:62px;border-radius:14px}
.logo b{font-family:'Grenze Gotisch',serif;color:#e6bc52;font-size:50px;font-weight:800}
.gold{font-family:'Grenze Gotisch',serif;font-weight:800;color:#e6bc52;text-shadow:0 3px 12px rgba(0,0,0,.6)}
.klein{font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:#ffb35c;font-size:28px}
.rahmen{border:4px solid #e6bc52;border-radius:18px;box-shadow:0 14px 40px rgba(0,0,0,.6);overflow:hidden;background:#000}
.rahmen img{display:block;width:100%%}
p.txt{font-weight:700;font-size:34px;line-height:1.38;color:#eadfca}
""" % {"s": SCHRIFT}


def html_zu_jpg(html, pfad, b, h, browser):
    """Rendert HTML (mit lokalen Schriften/Bildern über file://) → JPG in b×h."""
    tmp = Path(tempfile.mkdtemp(prefix="skd-bild-"))
    try:
        f = tmp / "bild.html"; f.write_text(html, encoding="utf-8")
        ctx = browser.new_context(viewport={"width": b, "height": h}, device_scale_factor=1)
        pg = ctx.new_page(); pg.goto(f.as_uri()); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(500)
        pg.screenshot(path=str(tmp / "s.png"))
        ctx.close()
        from PIL import Image
        Image.open(tmp / "s.png").convert("RGB").save(str(pfad), "JPEG", quality=90)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def esc(t):
    return (str(t).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


def seiten_html(h, inhalt):
    return "<!doctype html><meta charset=utf-8><style>%s body{height:%dpx}</style><body>%s<div class=logo><img src='%s'><b>Skaldenfeld</b><span>spiel.skaldenfeld.com</span></div>" % (BILD_CSS, h, inhalt, LOGO)


def karte_bild(kopf, titel, bild_pfad, text, b, h):
    """Karte: kleine Kopfzeile, großer Titel, eingepasstes Bild, Untertext – auf dunklem Spielhintergrund mit Logo."""
    bild = Path(bild_pfad).resolve().as_uri()
    quadrat = (h == b)
    tgr = 82 if len(titel) <= 22 else 66 if len(titel) <= 34 else 54
    inhalt = ("<div style='padding:%dpx 60px 0'>"
              "<div class=klein>%s</div><div class=gold style='font-size:%dpx;line-height:1.05;margin:10px 0 %dpx'>%s</div>"
              "<div class=rahmen><img src='%s'></div>%s</div>") % (
        50 if not quadrat else 36, esc(kopf), tgr, 26 if not quadrat else 16, esc(titel), bild,
        ("<p class=txt style='margin-top:28px'>%s</p>" % esc(text)) if text and not quadrat else "")
    return seiten_html(h, inhalt)


def tageskarte_bild(png_pfad, h=1350):
    """Oberer Teil der Tageskarte (1200 px breit → 1080 px), bis zur Logozeile; schneidet zwischen zwei Einträgen."""
    bild = Path(png_pfad).resolve().as_uri()
    sichtbar = h - 96
    inhalt = "<div style='height:%dpx;overflow:hidden'><img src='%s' style='width:1080px;display:block'></div>" % (sichtbar, bild)
    return "<!doctype html><meta charset=utf-8><style>%s body{height:%dpx;background:#0b0908}</style><body>%s<div class=logo><img src='%s'><b>Skaldenfeld</b><span>spiel.skaldenfeld.com</span></div>" % (BILD_CSS, h, inhalt, LOGO)


# ====================================================================== Teil E: Texte, Paketdaten
def erster_satz(s, maxlen=220):
    s = s.strip()
    m = re.match(r"(.+?(?<!\d)[.!?])(\s|$)", s)   # kein Satzende nach Zahl („6. Jänner“, „1. Akt“)
    satz = m.group(1) if m else s
    if len(satz) > maxlen:
        satz = satz[:maxlen].rsplit(" ", 1)[0].rstrip(",;:–- ") + " …"
    return satz


def eintrag_text(e, sprache):
    sfx = "" if sprache == "de" else "_en"
    for art in ("neu", "verbessert", "behoben"):
        liste = e.get(art + sfx) or e.get(art) or []
        if liste:
            return liste[0]
    return ""


def texte_release(e):
    de = "Neu in Skaldenfeld: %s 🔥 %s\n%s\n%s" % (e["titel"], erster_satz(eintrag_text(e, "de")), TEXT_DE_CTA, TAGS_DE)
    en = "New in Skaldenfeld: %s 🔥 %s\n%s\n%s" % (e.get("titel_en") or e["titel"], erster_satz(eintrag_text(e, "en")), TEXT_EN_CTA, TAGS_EN)
    return de, en


def texte_rangliste(h):
    de = "Neue Wochen-Herausforderung in Skaldenfeld 🏆 %s – %s\n%s\n%s #rangliste" % (h["titel"], h["regel"], TEXT_DE_CTA, TAGS_DE)
    en = "New weekly challenge in Skaldenfeld 🏆 %s – %s\n%s\n%s #leaderboard" % (h.get("titel_en") or h["titel"], h.get("regel_en") or h["regel"], TEXT_EN_CTA, TAGS_EN)
    return de, en


def paket_schreiben(ordner, pid, anlass, version, zeit, titel, titel_en, de, en, dateien):
    if not version:   # Rangliste: die Spielversion zum Zeitpunkt des Pakets (der Server verlangt eine gültige Version)
        version = re.search(r'VERSION = "([0-9.]+)"', (WURZEL / "src" / "version.js").read_text(encoding="utf-8")).group(1)
    daten = {"v": 1, "id": pid, "anlass": anlass, "version": version, "zeit": zeit, "titel": titel, "titel_en": titel_en,
             "texte": {"de": de, "en": en}, "dateien": dateien}
    (ordner / "paket.json").write_text(json.dumps(daten, ensure_ascii=False, indent=2), encoding="utf-8")


def jetzt_iso():
    return datetime.now(WIEN).replace(microsecond=0).isoformat()


def lade_json(rel):
    return json.loads((WURZEL / rel).read_text(encoding="utf-8"))


def tag_fuer(e):
    """Tageskarte, die den Eintrag enthält: Post um 18:00 Wien – nach 18:00 gilt der Folgetag."""
    from datetime import timedelta
    z = datetime.strptime(e["datum"] + " " + (e.get("uhrzeit") or "12:00"), "%Y-%m-%d %H:%M")
    d = z.date() if z.hour < 18 else z.date() + timedelta(days=1)
    return d.isoformat()


# ====================================================================== Teil F: Pakete bauen
def starte_playwright():
    from playwright.sync_api import sync_playwright
    return sync_playwright()


def bauen_release(version, server_url, filmszene=None):
    e = next((x for x in lade_json("src/daten/neuigkeiten.json")["versionen"] if x["version"] == version), None)
    if not e:
        raise SystemExit("Version nicht in neuigkeiten.json: " + version)
    pid = "%s-v%s" % (e["datum"], version)
    ordner = AUSGABE / pid
    if ordner.exists():
        shutil.rmtree(ordner)
    ordner.mkdir(parents=True)
    dateien = []
    tmp = Path(tempfile.mkdtemp(prefix="skd-aufn-"))
    try:
        with Server(server_url) as srv, starte_playwright() as pw:
            br = pw.chromium.launch()
            # Clip 1: erste Schritte der geführten Einführung (Karte, Gebiet, Holzfällerhütte, Arbeiter) – ruhiges Tempo
            # Clip 2: die ganze Einführung bis zum ersten Kampf, mit Tempo bis 4,5x
            clips = [
                ("clip-1.mp4", "Einführung: die ersten Schritte", "?einfuehrung=1", treiber_einfuehrung(5, 3, 19, 70), 24.0, 2.0, None),
                ("clip-2.mp4", "Vom Holzfäller bis zum ersten Kampf", "?einfuehrung=1", treiber_einfuehrung(11, 8, 30, 170, tempo4=True), 24.0, 4.5, 29.5),
            ]
            if filmszene:   # --filmszene <mission-id>: die Filmszenen (Anfang/Ende) dieser Mission statt der Einführung, in Echtzeit
                clips = [
                    ("clip-1.mp4", "Filmszene: Anfang der Mission", "?mission=%s&filmszene=anfang" % filmszene, treiber_filmszene(), 28.0, 1.35, None),   # Szenen bis 40 s → für Reels (≤ 30 s) leicht beschleunigt
                    ("clip-2.mp4", "Filmszene: Ende der Mission", "?mission=%s&filmszene=ende" % filmszene, treiber_filmszene(), 28.0, 1.35, None),
                ]
            for name, beschr, query, treiber, zd, mt, fm in clips:
                melde("Clip", name, "…")
                sub = tmp / name; sub.mkdir()
                clip_machen(br, srv.url, query, e["titel"], treiber, sub, ordner / name, ziel_dauer=zd, max_tempo=mt, fenster_max=fm)
                dateien.append({"name": name, "art": "clip", "beschriftung": beschr})
            br.close()
            # Bilder
            br = pw.chromium.launch()
            bilder = [WURZEL / b for b in e.get("bilder", []) if (WURZEL / b).exists()]
            kopf = "Neu in Skaldenfeld · v" + version
            text = erster_satz(eintrag_text(e, "de"), 230)
            if not bilder:       # Ersatz: Standbild aus Clip 1
                standbild_py(ordner / "clip-1.mp4", tmp / "ersatz.jpg"); bilder = [tmp / "ersatz.jpg"]
            html_zu_jpg(karte_bild(kopf, e["titel"], bilder[0], text, 1080, 1350), ordner / "bild-1.jpg", 1080, 1350, br)
            dateien.append({"name": "bild-1.jpg", "art": "bild", "beschriftung": "Neuerung"})
            tk = WURZEL / "web" / "bilder" / "neu" / ("tag-%s.jpg" % tag_fuer(e))
            nr = 2
            if tk.exists():
                f = tmp / "tk.html"
                html_zu_jpg(tageskarte_bild(tk), ordner / ("bild-%d.jpg" % nr), 1080, 1350, br)
                dateien.append({"name": "bild-%d.jpg" % nr, "art": "bild", "beschriftung": "Tageskarte"}); nr += 1
            html_zu_jpg(karte_bild(kopf, e["titel"], bilder[0], "", 1080, 1080), ordner / ("bild-%d.jpg" % nr), 1080, 1080, br)
            dateien.append({"name": "bild-%d.jpg" % nr, "art": "bild", "beschriftung": "Neuerung quadratisch"})
            br.close()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    de, en = texte_release(e)
    zeit = datetime.strptime(e["datum"] + " " + (e.get("uhrzeit") or "12:00"), "%Y-%m-%d %H:%M").replace(tzinfo=WIEN).isoformat()
    abschliessen(ordner, pid, "release", version, zeit, e["titel"], e.get("titel_en") or e["titel"], de, en, dateien)
    return ordner


def bauen_rangliste(woche, server_url):
    hf = next((w for w in lade_json("src/daten/herausforderungen.json")["wochen"] if w["woche"] == woche), None)
    if not hf:
        raise SystemExit("Woche nicht in herausforderungen.json: " + woche)
    j, w = woche.split("-W")
    montag = date.fromisocalendar(int(j), int(w), 1).isoformat()
    pid = "%s-rangliste-kw%s" % (montag, w)
    ordner = AUSGABE / pid
    if ordner.exists():
        shutil.rmtree(ordner)
    ordner.mkdir(parents=True)
    dateien = []
    tmp = Path(tempfile.mkdtemp(prefix="skd-aufn-"))
    try:
        with Server(server_url) as srv, starte_playwright() as pw:
            br = pw.chromium.launch()
            melde("Wegwerf-Konto …")
            zustand = konto_anlegen(br, srv.url)
            melde("Clip clip-1.mp4 …")
            sub = tmp / "c1"; sub.mkdir()
            clip_machen(br, srv.url, "?herausforderung=" + woche, "Diese Woche: " + hf["titel"], treiber_herausforderung,
                        sub, ordner / "clip-1.mp4", zustand=zustand, ziel_dauer=19.0, max_tempo=1.0)
            dateien.append({"name": "clip-1.mp4", "art": "clip", "beschriftung": "Herausforderung"})
            br.close()
            br = pw.chromium.launch()
            bild = WURZEL / "web" / "bilder" / hf.get("bild", "")
            if not bild.is_file():
                standbild_py(ordner / "clip-1.mp4", tmp / "e.jpg"); bild = tmp / "e.jpg"
            kopf = "Diese Woche · KW " + w
            html_zu_jpg(karte_bild(kopf, hf["titel"], bild, hf["regel"], 1080, 1350), ordner / "bild-1.jpg", 1080, 1350, br)
            dateien.append({"name": "bild-1.jpg", "art": "bild", "beschriftung": "Wochen-Herausforderung KW " + w})
            html_zu_jpg(karte_bild(kopf, hf["titel"], bild, "", 1080, 1080), ordner / "bild-2.jpg", 1080, 1080, br)
            dateien.append({"name": "bild-2.jpg", "art": "bild", "beschriftung": "KW %s quadratisch" % w})
            br.close()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    de, en = texte_rangliste(hf)
    abschliessen(ordner, pid, "rangliste", "", jetzt_iso(), "Wochen-Rangliste: " + hf["titel"],
                 "Weekly leaderboard: " + (hf.get("titel_en") or hf["titel"]), de, en, dateien)
    return ordner


def standbild_py(mp4, jpg):
    subprocess.run([str(VENV_PY), str(Path(__file__).resolve()), "_standbild", str(mp4), str(jpg)], check=True)


def abschliessen(ordner, pid, anlass, version, zeit, titel, titel_en, de, en, dateien):
    """Vorschaubilder, Messwerte aus den Dateien, paket.json schreiben, danach Selbstprüfung."""
    out = []
    for d in dateien:
        p = ordner / d["name"]
        if d["art"] == "clip":
            r = json.loads(subprocess.run([str(VENV_PY), str(Path(__file__).resolve()), "_messen", str(p)], capture_output=True, text=True, check=True).stdout)
            d.update({"breite": r["breite"], "hoehe": r["hoehe"], "dauer_s": round(r["dauer_s"], 1)})
            n = d["name"].split("-")[1].split(".")[0]
            vn = "vorschau-clip-%s.jpg" % n
            standbild_py(p, ordner / vn)
            out.append(d); out.append({"name": vn, "art": "vorschau", "zu": d["name"]})
        else:
            from PIL import Image
            b, h = Image.open(p).size
            d.update({"breite": b, "hoehe": h}); out.append(d)
    out.sort(key=lambda d: {"clip": 0, "bild": 1, "vorschau": 2}[d["art"]])
    paket_schreiben(ordner, pid, anlass, version, zeit, titel, titel_en, de, en, out)
    fehler = pruefen(ordner)
    melde("Paket:", ordner)
    if fehler:
        melde("PRÜFUNG ROT:"); [melde(" -", f) for f in fehler]
        raise SystemExit(1)
    melde("Prüfung grün.")


# ====================================================================== Teil G: Selbsttest gegen die Schnittstelle
def pruefen(ordner):
    ordner = Path(ordner); f = []
    pj = ordner / "paket.json"
    if not pj.is_file():
        return ["paket.json fehlt"]
    try:
        p = json.loads(pj.read_text(encoding="utf-8"))
    except Exception as x:
        return ["paket.json ungültig: %s" % x]
    for k in ("v", "id", "anlass", "version", "zeit", "titel", "titel_en", "texte", "dateien"):
        if k not in p:
            f.append("Feld fehlt: " + k)
    if f:
        return f
    if p["v"] != 1: f.append("v ≠ 1")
    if not ID_MUSTER.match(p["id"]): f.append("id passt nicht zum Muster: " + p["id"])
    if p["id"] != ordner.name: f.append("id ≠ Ordnername")
    if p["anlass"] not in ("release", "rangliste"): f.append("anlass unbekannt")
    if not re.match(r"^\d+\.\d+\.\d+$", str(p["version"])): f.append("version fehlt/ungültig")
    try: datetime.fromisoformat(p["zeit"])
    except Exception: f.append("zeit kein ISO-Zeitstempel")
    if not p["titel"] or not p["titel_en"]: f.append("Titel leer")
    for sp, cta in (("de", "Link im Profil"), ("en", "link in bio")):
        t = p["texte"].get(sp, "")
        if not t: f.append("Text %s fehlt" % sp); continue
        tags = re.findall(r"#\w+", t)
        if not 5 <= len(tags) <= 8: f.append("Text %s: %d Hashtags (5–8 erwartet)" % (sp, len(tags)))
        if cta not in t: f.append("Text %s ohne Aufruf '%s'" % (sp, cta))
    namen = set(); clips = bilder = 0
    for d in p["dateien"]:
        n = d.get("name", "")
        namen.add(n)
        pf = ordner / n
        if not pf.is_file(): f.append("Datei fehlt: " + n); continue
        art = d.get("art")
        if art == "clip":
            clips += 1
            m = mess_py(pf)
            if m["codec"] != "h264": f.append("%s: Codec %s ≠ h264" % (n, m["codec"]))
            if (m["breite"], m["hoehe"]) != (1080, 1920): f.append("%s: Maße %dx%d" % (n, m["breite"], m["hoehe"]))
            if not CLIP_MIN <= m["dauer_s"] <= CLIP_MAX: f.append("%s: Dauer %.1f s außerhalb 15–30 s" % (n, m["dauer_s"]))
            if abs(m["dauer_s"] - d.get("dauer_s", -99)) > 0.6: f.append("%s: dauer_s %s ≠ gemessen %.1f" % (n, d.get("dauer_s"), m["dauer_s"]))
            if (d.get("breite"), d.get("hoehe")) != (m["breite"], m["hoehe"]): f.append(n + ": breite/hoehe im JSON falsch")
            if m["audio"]: f.append(n + ": hat Tonspur (stumm erwartet)")
        elif art == "bild":
            bilder += 1
            from PIL import Image
            im = Image.open(pf)
            if im.format != "JPEG": f.append(n + ": kein JPEG")
            if im.size not in ((1080, 1350), (1080, 1080)): f.append("%s: Maße %s" % (n, im.size))
            if (d.get("breite"), d.get("hoehe")) != im.size: f.append(n + ": breite/hoehe im JSON falsch")
        elif art == "vorschau":
            if d.get("zu") not in [x.get("name") for x in p["dateien"] if x.get("art") == "clip"]: f.append(n + ": 'zu' zeigt auf keinen Clip")
            from PIL import Image
            if Image.open(pf).format != "JPEG": f.append(n + ": kein JPEG")
        else:
            f.append("%s: unbekannte art %r" % (n, art))
    if clips < 1: f.append("kein Clip")
    if bilder < 1: f.append("kein Bild")
    for x in ordner.iterdir():
        if x.name != "paket.json" and x.name not in namen: f.append("fremde Datei im Paket: " + x.name)
    for d in p["dateien"]:
        if d.get("art") == "clip" and ("vorschau-" + d["name"].replace(".mp4", ".jpg")) not in namen:
            f.append("Vorschaubild fehlt zu " + d["name"])
    return f


def mess_py(mp4):
    r = subprocess.run([str(VENV_PY), str(Path(__file__).resolve()), "_messen", str(mp4)], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


# ====================================================================== Einstieg
def main():
    a = sys.argv[1:]
    if a and a[0] == "_umwandeln":
        n, d = umwandeln(a[1], a[2], float(a[3]), float(a[4]), float(a[5])); print(n, d); return 0
    if a and a[0] == "_messen":
        print(json.dumps(messen(a[1]))); return 0
    if a and a[0] == "_standbild":
        standbild(a[1], a[2]); return 0
    if a and a[0] == "rahmen":
        rc = mit_av_neu_starten()
        if rc is not None: return rc
        n = int(a[3]) if len(a) > 3 else 6
        for p in rahmen(a[1], a[2], n): print(p)
        return 0
    ap = argparse.ArgumentParser(description="Social-Pakete erzeugen und prüfen")
    ap.add_argument("befehl", choices=["release", "rangliste", "pruefe"])
    ap.add_argument("ziel", help="Version (0.7.148), Woche (2026-W52) bzw. Paketordner")
    ap.add_argument("--filmszene", help="nur bei release: Mission-ID, deren Filmszenen als Clips aufgenommen werden (z. B. m1_ankunft)")
    ap.add_argument("--server", help="fertiger Wegwerf-Server, z. B. http://localhost:8282 (sonst startet das Werkzeug einen eigenen)")
    o = ap.parse_args(a)
    if o.befehl == "pruefe":
        fehler = pruefen(o.ziel)
        if fehler:
            print("ROT:"); [print(" -", x) for x in fehler]; return 1
        print("grün:", o.ziel); return 0
    AUSGABE.mkdir(exist_ok=True)
    if o.befehl == "release":
        bauen_release(o.ziel, o.server, o.filmszene)
    else:
        bauen_rangliste(o.ziel, o.server)
    return 0


if __name__ == "__main__":
    sys.exit(main())
