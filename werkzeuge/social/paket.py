# Social-Pakete (Instagram/TikTok) erzeugen – läuft am PC, nicht am Server.
#
#   python werkzeuge/social/paket.py release 0.7.148        # Paket aus dem Neuigkeiten-Eintrag dieser Version
#   python werkzeuge/social/paket.py rangliste 2026-W52     # Paket zur Wochen-Herausforderung
#   python werkzeuge/social/paket.py post <kennung> [--musik] [--sprache de|en] [--server URL]   # eigener Beitrag (anlass "post") nach der Beschreibung
#                                              werkzeuge/social/beitraege/<kennung>.json (Texte DE/EN, YouTube-Teil, Dateien, Erzeuger-Skript für Bilder/Clip)
#   python werkzeuge/social/paket.py pruefe social-pakete/<id>   # Paket gegen die Schnittstelle prüfen
#   python werkzeuge/social/paket.py rahmen <clip.mp4> <ordner> [n]   # n Einzelbilder als PNG (zum Ansehen)
#   Option --server http://localhost:<port>   fertigen Wegwerf-Server benutzen (sonst startet das Werkzeug selbst einen
#                                              auf einem freien Port ≠ 8137 mit Wegwerf-Datenordner und beendet ihn danach über die eigene PID)
#
# Ergebnis: social-pakete/<id>/ mit paket.json, clip-n.mp4 (1080x1920, H.264, stumm), bild-n.jpg, vorschau-clip-n.jpg.
# Jedes Release-Paket enthält zusätzlich den Abschnitt "youtube" in paket.json: ein YouTube-Short (der beste vorhandene 9:16-Clip,
# höchstens 60 s, wird nicht doppelt gespeichert), Titel/Beschreibung DE+EN, Schlagwörter, Vorschlag für den angepinnten Kommentar.
# Umgebungsvariablen (nur für Versuche): SKALDENFELD_MUSIK = andere WAV-Datei für --musik, SKALDENFELD_PAKETE = anderer Ausgabeordner statt social-pakete/, SKALDENFELD_VENV_PY = anderes
# Python mit PyAV, falls dieser Arbeitsordner keine eigene werkzeuge/stimme/.venv-cb hat.
# Schnittstelle: siehe Auftrag (paket.json v1). Nur Spieler-Inhalte: Bot-Leiste, Melder und Konto werden vor der Aufnahme
# ausgeblendet, es wird kein Spielername gezeigt (Titelbalken oben + Logo unten sind ins Spiel eingefügte DOM-Elemente).
# Playwright (System-Python) nimmt auf; PyAV (venv werkzeuge/stimme/.venv-cb) wandelt WebM → MP4 (libx264) um.
import argparse, json, os, random, re, secrets, shutil, socket, subprocess, sys, tempfile, time
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

WURZEL = Path(__file__).resolve().parents[2]
AUSGABE = Path(os.environ["SKALDENFELD_PAKETE"]).resolve() if os.environ.get("SKALDENFELD_PAKETE") else WURZEL / "social-pakete"
VENV_PY = Path(os.environ["SKALDENFELD_VENV_PY"]) if os.environ.get("SKALDENFELD_VENV_PY") else WURZEL / "werkzeuge" / "stimme" / ".venv-cb" / "Scripts" / "python.exe"
WIEN = ZoneInfo("Europe/Vienna")
BREITE, HOEHE = 1080, 1920          # Clips
VIEW_B, VIEW_H = 540, 960           # Spielfenster (Handy hochkant), wird 2x hochskaliert
FPS = 30
CLIP_MIN, CLIP_MAX = 15.0, 30.0
BEITRAEGE = Path(__file__).resolve().parent / "beitraege"   # Beschreibungen eigener Beiträge (anlass "post")
MUSIK_DATEI = Path(os.environ["SKALDENFELD_MUSIK"]) if os.environ.get("SKALDENFELD_MUSIK") else WURZEL / "film-vorschau" / "musik" / "titel_s101.wav"   # Titelmelodie für --musik (SKALDENFELD_MUSIK = andere Datei)
MUSIK_PEGEL, MUSIK_EIN_S, MUSIK_AUS_S, MUSIK_SPITZE_MAX = 0.45, 1.2, 2.4, 0.95   # leise unterlegt; Spitze (nach AAC gemessen) höchstens 0,95
TEXT_DE_CTA = "Kostenlos im Browser spielen – Link im Profil."
TEXT_EN_CTA = "Play free in your browser – link in bio."
TAGS_DE = "#skaldenfeld #indiegame #strategie #wikinger #browsergame #gamedev"
TAGS_EN = "#skaldenfeld #indiegame #strategygame #vikings #browsergame #gamedev"
ID_MUSTER = re.compile(r"^\d{4}-\d{2}-\d{2}-[a-z0-9.-]+$")
# YouTube-Short (Grenzen wie server/social.js, YOUTUBE_GRENZEN)
SHORT_MAX = 60.0
YT_TITEL_MAX, YT_BESCHR_MAX, YT_KOMMENTAR_MAX, YT_TAGS_MAX, YT_TAG_MAX, YT_TAGS_SUMME = 100, 4000, 500, 15, 30, 400
YT_SPIEL, YT_DISCORD, YT_INSTAGRAM = "https://spiel.skaldenfeld.com", "https://discord.gg/DJ2pAPMkG8", "https://www.instagram.com/skaldenfeld/"
YT_TITEL_ENDE = {"de": " – Skaldenfeld #Shorts", "en": " – Skaldenfeld #Shorts"}
YT_TAGS = ["Skaldenfeld", "Indie Game", "Browsergame", "Strategiespiel", "Aufbauspiel", "Wikinger", "Nordisch", "Gamedev"]   # nur passende, keine Namen anderer Spiele
FREMDE_SPIELE = ["northgard", "stronghold", "runescape", "ageofempires", "warcraft", "starcraft", "civilization", "clashofclans", "minecraft", "factorio",
                 "rimworld", "banished", "settlers", "totalwar", "anno1800", "valheim", "diablo", "skyrim", "pokemon"]   # wie server/social.js
ABKUERZUNGEN = {"z", "b", "u", "a", "d", "h", "o", "ä", "bzw", "ca", "usw", "etc", "nr", "vgl", "evtl", "ggf", "inkl", "max", "min", "vs", "e", "g", "i", "ev"}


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
         "codec": v.codec_context.name, "bilder": n, "audio": len(c.streams.audio), "fps": float(v.average_rate),
         "audio_codec": c.streams.audio[0].codec_context.name if c.streams.audio else None}
    c.close()
    if r["audio"]:
        r["audio_spitze"] = round(audio_spitze(mp4), 4)
    return r


def audio_spitze(mp4):
    """Größter Betrag (0..1) in der Tonspur, nach dem Dekodieren gemessen."""
    import av
    import numpy as np
    c = av.open(str(mp4)); sp = 0.0
    for fr in c.decode(c.streams.audio[0]):
        a = fr.to_ndarray()
        if a.dtype.kind == "i":
            a = a.astype("float32") / float(np.iinfo(a.dtype).max)
        if a.size:
            sp = max(sp, float(np.abs(a).max()))
    c.close()
    return sp


def frames_zu_mp4(ordner, ziel):
    """Alle *.jpg/*.png eines Ordners (nach Namen sortiert, 1080x1920) → MP4 (H.264, yuv420p, 30 fps, stumm). Gibt (Bildzahl, Dauer_s) zurück."""
    import av
    from fractions import Fraction
    from PIL import Image
    dateien = sorted(x for x in Path(ordner).iterdir() if x.suffix.lower() in (".jpg", ".png"))
    aus = av.open(str(ziel), "w", options={"movflags": "+faststart"})
    st = aus.add_stream("libx264", rate=FPS)
    st.width, st.height, st.pix_fmt = BREITE, HOEHE, "yuv420p"
    st.options = {"crf": "18", "preset": "medium"}
    for n, d in enumerate(dateien):
        im = Image.open(d).convert("RGB")
        if im.size != (BREITE, HOEHE):
            im = im.resize((BREITE, HOEHE), Image.LANCZOS)
        fr = av.VideoFrame.from_image(im).reformat(format="yuv420p")
        fr.pts = n; fr.time_base = Fraction(1, FPS)
        for p in st.encode(fr):
            aus.mux(p)
    for p in st.encode():
        aus.mux(p)
    aus.close()
    return len(dateien), len(dateien) / FPS


def musik_unterlegen(video, wav, ziel, pegel=MUSIK_PEGEL, ein_s=MUSIK_EIN_S, aus_s=MUSIK_AUS_S):
    """Legt `wav` leise unter `video` (Bild wird nur kopiert, nicht neu kodiert): Ton auf Videolänge gekürzt, am Anfang ein-, am Ende ausgeblendet,
    Pegel `pegel`, Spitze nach dem Kodieren höchstens MUSIK_SPITZE_MAX. Tonspur: AAC, 44,1 kHz, Stereo. Gibt die gemessene Spitze zurück."""
    import av
    import numpy as np
    from fractions import Fraction
    RATE = 44100
    ein = av.open(str(video)); vs = ein.streams.video[0]
    dauer = float(ein.duration) / 1_000_000
    quelle = av.open(str(wav)); rs = av.AudioResampler(format="fltp", layout="stereo", rate=RATE)
    teile = []
    for fr in quelle.decode(quelle.streams.audio[0]):
        for o in rs.resample(fr):
            teile.append(o.to_ndarray())
    for o in rs.resample(None):
        teile.append(o.to_ndarray())
    quelle.close()
    ton = np.concatenate(teile, axis=1)
    n = int(dauer * RATE)
    if ton.shape[1] < n:   # zu kurz: wiederholen
        ton = np.tile(ton, (1, n // ton.shape[1] + 1))
    ton = ton[:, :n].copy()
    t = np.arange(n) / RATE
    huell = np.minimum(1.0, t / ein_s) * np.minimum(1.0, (dauer - t) / aus_s)
    ton *= (huell * pegel).astype("float32")
    spitze = float(np.abs(ton).max())
    if spitze > MUSIK_SPITZE_MAX - 0.03:   # Reserve für AAC
        ton *= (MUSIK_SPITZE_MAX - 0.03) / spitze
    aus = av.open(str(ziel), "w", options={"movflags": "+faststart"})
    vo = aus.add_stream_from_template(vs)
    ao = aus.add_stream("aac", rate=RATE); ao.layout = "stereo"; ao.bit_rate = 160000
    for pk in ein.demux(vs):
        if pk.dts is None:
            continue
        pk.stream = vo
        aus.mux(pk)
    for i in range(0, n, 1024):
        blk = np.ascontiguousarray(ton[:, i:i + 1024])
        fr = av.AudioFrame.from_ndarray(blk, format="fltp", layout="stereo"); fr.sample_rate = RATE; fr.pts = i; fr.time_base = Fraction(1, RATE)
        for p in ao.encode(fr):
            aus.mux(p)
    for p in ao.encode():
        aus.mux(p)
    aus.close(); ein.close()
    return audio_spitze(ziel)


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
def satz_ende(s):
    """Position hinter dem ersten echten Satzende (sonst len(s)). Kein Satzende: Punkt nach einer Zahl („6. Jänner“, „1. Akt“),
    nach einer Abkürzung oder einem einzelnen Buchstaben („z. B.“, „bzw.“) und Punkt, nach dem klein weitergeschrieben wird."""
    for m in re.finditer(r"[.!?]+(?=\s|$)", s):
        if m.group()[0] == ".":
            w = re.search(r"(\S+)$", s[:m.start()])
            wort = w.group(1) if w else ""
            if re.search(r"\d$", wort):
                continue
            kern = re.sub(r"\W", "", wort).lower()
            if kern in ABKUERZUNGEN or len(kern) == 1:
                continue
            nach = s[m.end():].lstrip()
            if nach and nach[0].islower():
                continue
        return m.end()
    return len(s)


def kuerzen(text, maxlen, auslass="…"):
    """Kürzt auf höchstens maxlen Zeichen (inklusive Auslassungszeichen), nie mitten im Wort (nur wenn es kein Leerzeichen gibt)."""
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= maxlen:
        return text
    platz = maxlen - len(auslass)
    kopf = text[:platz]
    if text[platz:platz + 1] != " " and " " in kopf:
        kopf = kopf.rsplit(" ", 1)[0]
    return kopf.rstrip(" ,;:–-") + auslass


def erster_satz(s, maxlen=220):
    s = re.sub(r"\s+", " ", s).strip()
    satz = s[:satz_ende(s)].strip()
    return kuerzen(satz, maxlen, " …") if len(satz) > maxlen else satz


def fremder_spielname(t):
    n = re.sub(r"[^a-z0-9]", "", str(t).lower())
    return any(x in n for x in FREMDE_SPIELE)


def yt_titel(titel, sprache):
    """„<Titel> – Skaldenfeld #Shorts“ (ohne das zweite „Skaldenfeld“, wenn der Titel es schon nennt), höchstens 100 Zeichen."""
    ende = YT_TITEL_ENDE[sprache] if "skaldenfeld" not in titel.lower() else " #Shorts"
    return kuerzen(titel, YT_TITEL_MAX - len(ende)) + ende


def yt_beschreibung(titel, version, satz, sprache):
    de = sprache == "de"
    kopf = ("Neu in Skaldenfeld (v%s): %s" if de else "New in Skaldenfeld (v%s): %s") % (version, titel)
    zeilen = [kopf] + ([satz] if satz else []) + ["",
        ("Kostenlos im Browser: " if de else "Free in your browser: ") + YT_SPIEL, "Discord: " + YT_DISCORD, "Instagram: " + YT_INSTAGRAM, "",
        "#Shorts #skaldenfeld #indiegame"]
    return "\n".join(zeilen)   # Satz höchstens 300 Zeichen, Titel höchstens ~200: weit unter dem Limit von YT_BESCHR_MAX


def yt_kommentar(sprache):
    if sprache == "de":
        return "Kostenlos im Browser ausprobieren: %s – und im Discord (%s) erzählt ihr uns, was als Nächstes kommen soll." % (YT_SPIEL, YT_DISCORD)
    return "Try it free in your browser: %s – and tell us on Discord (%s) what should come next." % (YT_SPIEL, YT_DISCORD)


def beste_short_datei(dateien):
    """Der längste Clip, der als Short taugt (höchstens 60 s, 1080x1920); gleich lange: der spätere. None, wenn keiner taugt."""
    ok = [d for d in dateien if d.get("art") == "clip" and 0 < d.get("dauer_s", 0) <= SHORT_MAX and (d.get("breite"), d.get("hoehe")) == (BREITE, HOEHE)]
    return max(ok, key=lambda d: (d["dauer_s"], d["name"]))["name"] if ok else None


def youtube_teil(e, dateien):
    """Abschnitt "youtube" für paket.json aus dem Neuigkeiten-Eintrag e und den (gemessenen) Dateieinträgen; None, wenn kein Clip als Short taugt."""
    datei = beste_short_datei(dateien)
    if not datei:
        return None
    titel = {"de": e["titel"], "en": e.get("titel_en") or e["titel"]}
    satz = {s: erster_satz(eintrag_text(e, s), 300) for s in ("de", "en")}
    return {"datei": datei,
            "titel": {s: yt_titel(titel[s], s) for s in ("de", "en")},
            "beschreibung": {s: yt_beschreibung(titel[s], e["version"], satz[s], s) for s in ("de", "en")},
            "tags": list(YT_TAGS),
            "kommentar": {s: yt_kommentar(s) for s in ("de", "en")}}


def pruefe_youtube(y, dateien, mess):
    """Prüft den Abschnitt "youtube" (Liste von Fehlern). dateien = Dateieinträge aus paket.json, mess = {name: Messwerte aus messen()}."""
    f = []
    if not isinstance(y, dict):
        return ["youtube: kein Objekt"]
    for k in y:
        if k not in ("datei", "titel", "beschreibung", "tags", "kommentar"):
            f.append("youtube: unbekanntes Feld " + k)
    clip = next((d for d in dateien if d.get("name") == y.get("datei") and d.get("art") == "clip"), None)
    if not clip:
        f.append("youtube: datei verweist auf keinen Clip")
    else:
        m = mess.get(clip["name"])
        if m:
            if m["dauer_s"] > SHORT_MAX: f.append("youtube: Short %.1f s ist länger als %d s" % (m["dauer_s"], SHORT_MAX))
            if (m["breite"], m["hoehe"]) != (BREITE, HOEHE): f.append("youtube: Short %dx%d statt %dx%d" % (m["breite"], m["hoehe"], BREITE, HOEHE))
            if m["codec"] != "h264": f.append("youtube: Short-Codec %s ≠ h264" % m["codec"])
            if m["audio"] and m.get("audio_codec") != "aac": f.append("youtube: Short-Tonspur %s ≠ aac" % m.get("audio_codec"))
        elif clip.get("dauer_s", 999) > SHORT_MAX:
            f.append("youtube: Short länger als %d s" % SHORT_MAX)
    for feld, maxlen in (("titel", YT_TITEL_MAX), ("beschreibung", YT_BESCHR_MAX)):
        o = y.get(feld)
        if not isinstance(o, dict) or set(o) != {"de", "en"}:
            f.append("youtube: %s braucht de und en" % feld); continue
        for s in ("de", "en"):
            t = o[s]
            if not isinstance(t, str) or not t.strip(): f.append("youtube: %s.%s leer" % (feld, s)); continue
            if len(t) > maxlen: f.append("youtube: %s.%s hat %d Zeichen (höchstens %d)" % (feld, s, len(t), maxlen))
            if feld == "titel":
                if "#shorts" not in t.lower(): f.append("youtube: titel.%s ohne #Shorts" % s)
                if "\n" in t: f.append("youtube: titel.%s mehrzeilig" % s)
            else:
                for link in (YT_SPIEL, YT_DISCORD, YT_INSTAGRAM):
                    if link not in t: f.append("youtube: beschreibung.%s ohne %s" % (s, link))
    tags = y.get("tags")
    if not isinstance(tags, list) or not 1 <= len(tags) <= YT_TAGS_MAX:
        f.append("youtube: tags fehlt oder nicht 1–%d Einträge" % YT_TAGS_MAX)
    else:
        for t in tags:
            if not isinstance(t, str) or not t.strip() or len(t) > YT_TAG_MAX or re.search(r"[#,\n]", t): f.append("youtube: Schlagwort ungültig: %r" % t)
            elif fremder_spielname(t): f.append("youtube: Schlagwort nennt ein anderes Spiel: " + t)
        if len({str(t).lower() for t in tags}) != len(tags): f.append("youtube: Schlagwörter doppelt")
        if sum(len(str(t)) + 1 for t in tags) > YT_TAGS_SUMME: f.append("youtube: Schlagwörter zusammen länger als %d Zeichen" % YT_TAGS_SUMME)
    k = y.get("kommentar")
    if k is not None:
        if not isinstance(k, dict) or not set(k) <= {"de", "en"}: f.append("youtube: kommentar ungültig")
        else:
            for s, t in k.items():
                if not isinstance(t, str) or len(t) > YT_KOMMENTAR_MAX: f.append("youtube: kommentar.%s ungültig oder länger als %d" % (s, YT_KOMMENTAR_MAX))
    return f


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


def paket_schreiben(ordner, pid, anlass, version, zeit, titel, titel_en, de, en, dateien, youtube=None):
    if not version:   # Rangliste: die Spielversion zum Zeitpunkt des Pakets (der Server verlangt eine gültige Version)
        version = re.search(r'VERSION = "([0-9.]+)"', (WURZEL / "src" / "version.js").read_text(encoding="utf-8")).group(1)
    daten = {"v": 1, "id": pid, "anlass": anlass, "version": version, "zeit": zeit, "titel": titel, "titel_en": titel_en,
             "texte": {"de": de, "en": en}, "dateien": dateien}
    if youtube:   # nur Release-Pakete; ältere Pakete ohne diesen Abschnitt bleiben gültig
        daten["youtube"] = youtube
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
    abschliessen(ordner, pid, "release", version, zeit, e["titel"], e.get("titel_en") or e["titel"], de, en, dateien, e)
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


# ---------------------------------------------------------------------- eigene Beiträge (anlass "post")
BEITRAG_FELDER = {"id", "datum", "uhrzeit", "titel", "titel_en", "texte", "youtube", "erzeuger", "dateien"}


def beitrag_fehler(b, kennung=None):
    """Prüft eine Beschreibung (geladenes JSON) und gibt die Liste der Fehler zurück (leer = in Ordnung)."""
    f = []
    if not isinstance(b, dict):
        return ["Beschreibung ist kein Objekt"]
    for k in BEITRAG_FELDER - {"uhrzeit"}:
        if k not in b: f.append("Feld fehlt: " + k)
    for k in b:
        if k not in BEITRAG_FELDER: f.append("unbekanntes Feld: " + k)
    if f:
        return f
    if not isinstance(b["id"], str) or not ID_MUSTER.match(b["id"]) or not b["id"].startswith(str(b["datum"]) + "-"): f.append("id muss <datum>-<name> sein (Datum JJJJ-MM-TT)")
    try: datetime.strptime(str(b["datum"]) + " " + (b.get("uhrzeit") or "12:00"), "%Y-%m-%d %H:%M")
    except ValueError: f.append("datum/uhrzeit ungültig")
    if not b["titel"] or not b["titel_en"]: f.append("Titel leer")
    if not isinstance(b["texte"], dict) or set(b["texte"]) != {"de", "en"}:
        f.append("texte braucht de und en")
    else:
        for sp in ("de", "en"):
            f += text_fehler(sp, b["texte"][sp])
            if fremder_spielname(b["texte"][sp]): f.append("Text %s nennt ein anderes Spiel" % sp)
    if not isinstance(b["dateien"], list) or not b["dateien"]:
        f.append("dateien leer")
    else:
        for d in b["dateien"]:
            if not isinstance(d, dict) or set(d) - {"name", "art", "beschriftung", "musik"} or d.get("art") not in ("clip", "bild") or not re.fullmatch(r"(clip|bild)-\d+\.(mp4|jpg)", str(d.get("name", ""))):
                f.append("Dateieintrag ungültig: %r" % (d,))
        namen = [d.get("name") for d in b["dateien"] if isinstance(d, dict)]
        if len(set(namen)) != len(namen): f.append("Dateinamen doppelt")
        if isinstance(b["youtube"], dict):
            clips = [{"name": d["name"], "art": "clip", "dauer_s": 20.0, "breite": BREITE, "hoehe": HOEHE} for d in b["dateien"] if isinstance(d, dict) and d.get("art") == "clip" and "name" in d]
            f += pruefe_youtube(b["youtube"], clips, {})
        else:
            f.append("youtube ist kein Objekt")
    if not isinstance(b["erzeuger"], str) or not re.fullmatch(r"[a-z0-9_]+\.py", b["erzeuger"]) or not (BEITRAEGE / b["erzeuger"]).is_file(): f.append("erzeuger fehlt: " + str(b["erzeuger"]))
    return f


def lade_beitrag(kennung):
    """Liest und prüft werkzeuge/social/beitraege/<kennung>.json. Gibt (beschreibung, erzeuger_pfad) zurück; bricht bei Fehlern ab."""
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,40}", kennung or ""):
        raise SystemExit("Kennung ungültig (nur a-z, 0-9, Bindestrich): %r" % kennung)
    pj = BEITRAEGE / (kennung + ".json")
    if not pj.is_file():
        raise SystemExit("Beschreibung fehlt: " + str(pj))
    b = json.loads(pj.read_text(encoding="utf-8"))
    f = beitrag_fehler(b)
    if f:
        raise SystemExit("Beschreibung %s ungültig:\n - %s" % (pj.name, "\n - ".join(f)))
    return b, BEITRAEGE / b["erzeuger"]


def bauen_post(kennung, server_url, musik=False, medien=None, behalte=None, sprache="de"):
    """Baut ein Paket aus einer Beschreibung. Das Erzeuger-Skript der Beschreibung legt Bilder (bild-n.jpg) und Clips (clip-n.mp4, ohne Ton) in einen Ordner;
    `medien` = dieser Ordner schon fertig (Erzeuger wird übersprungen); `behalte` = Ordner, in den die erzeugten Medien zusätzlich kopiert werden.
    Mit `musik` bekommen die Clips mit "musik": true die Titelmelodie leise unterlegt (Ton AAC, ein-/ausgeblendet)."""
    b, erzeuger = lade_beitrag(kennung)
    ordner = AUSGABE / b["id"]
    if ordner.exists():
        shutil.rmtree(ordner)
    ordner.mkdir(parents=True)
    tmp = Path(tempfile.mkdtemp(prefix="skd-post-"))
    try:
        if medien:
            quelle = Path(medien)
        else:
            quelle = tmp / "medien"; quelle.mkdir()
            with Server(server_url) as srv:
                r = subprocess.run([sys.executable, "-B", str(erzeuger), "--ziel", str(quelle), "--server", srv.url, "--sprache", sprache, "--venv-python", str(VENV_PY)])
                if r.returncode != 0:
                    raise SystemExit("Erzeuger fehlgeschlagen (Code %d)" % r.returncode)
        if behalte and not medien:
            shutil.copytree(quelle, Path(behalte), dirs_exist_ok=True)
        dateien = []
        for d in b["dateien"]:
            q = quelle / d["name"]
            if not q.is_file():
                raise SystemExit("Erzeuger hat %s nicht geliefert" % d["name"])
            ziel = ordner / d["name"]
            if d["art"] == "clip" and musik and d.get("musik"):
                if not MUSIK_DATEI.is_file():
                    raise SystemExit("Musikdatei fehlt: " + str(MUSIK_DATEI))
                r = subprocess.run([str(VENV_PY), str(Path(__file__).resolve()), "_musik", str(q), str(MUSIK_DATEI), str(ziel)], capture_output=True, text=True)
                if r.returncode != 0:
                    raise SystemExit("Musik unterlegen fehlgeschlagen:\n" + r.stdout + r.stderr)
                melde("  Musik unterlegt, Tonspitze", r.stdout.strip())
            else:
                shutil.copy(q, ziel)
            dateien.append({k: v for k, v in d.items() if k != "musik"})
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    zeit = datetime.strptime(b["datum"] + " " + (b.get("uhrzeit") or "12:00"), "%Y-%m-%d %H:%M").replace(tzinfo=WIEN).isoformat()
    abschliessen(ordner, b["id"], "post", "", zeit, b["titel"], b["titel_en"], b["texte"]["de"], b["texte"]["en"], dateien, youtube=b["youtube"])
    return ordner


def standbild_py(mp4, jpg):
    subprocess.run([str(VENV_PY), str(Path(__file__).resolve()), "_standbild", str(mp4), str(jpg)], check=True)


def abschliessen(ordner, pid, anlass, version, zeit, titel, titel_en, de, en, dateien, e=None, youtube=None):
    """Vorschaubilder, Messwerte aus den Dateien, paket.json schreiben (bei Releases mit YouTube-Teil, e = Neuigkeiten-Eintrag), danach Selbstprüfung."""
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
    yt = youtube   # Beiträge (anlass "post") bringen ihren YouTube-Teil selbst mit
    if anlass == "release" and e:
        yt = youtube_teil(e, out)
        if yt:
            melde("YouTube-Short:", yt["datei"])
        else:
            melde("Hinweis: kein Clip taugt als YouTube-Short (höchstens %d s, %dx%d) – Paket ohne YouTube-Teil." % (SHORT_MAX, BREITE, HOEHE))
    paket_schreiben(ordner, pid, anlass, version, zeit, titel, titel_en, de, en, out, yt)
    hinweise = []
    fehler = pruefen(ordner, hinweise)
    for h in hinweise:
        melde("Hinweis:", h)
    melde("Paket:", ordner)
    if fehler:
        melde("PRÜFUNG ROT:"); [melde(" -", f) for f in fehler]
        raise SystemExit(1)
    melde("Prüfung grün.")


# ====================================================================== Teil G: Selbsttest gegen die Schnittstelle
def pruefen(ordner, hinweise=None):
    """Prüft ein Paket gegen die Schnittstelle. Rückgabe: Liste der Fehler. Dinge, die nur gemeldet werden (z. B. Short ohne Tonspur), kommen in `hinweise`."""
    ordner = Path(ordner); f = []
    hinweise = hinweise if hinweise is not None else []
    mess = {}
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
    if p["anlass"] not in ("release", "rangliste", "post"): f.append("anlass unbekannt")
    if not re.match(r"^\d+\.\d+\.\d+$", str(p["version"])): f.append("version fehlt/ungültig")
    try: datetime.fromisoformat(p["zeit"])
    except Exception: f.append("zeit kein ISO-Zeitstempel")
    if not p["titel"] or not p["titel_en"]: f.append("Titel leer")
    for sp in ("de", "en"):
        f += text_fehler(sp, p["texte"].get(sp, ""))
    namen = set(); clips = bilder = 0
    for d in p["dateien"]:
        n = d.get("name", "")
        namen.add(n)
        pf = ordner / n
        if not pf.is_file(): f.append("Datei fehlt: " + n); continue
        art = d.get("art")
        if art == "clip":
            clips += 1
            m = mess_py(pf); mess[n] = m
            if m["codec"] != "h264": f.append("%s: Codec %s ≠ h264" % (n, m["codec"]))
            if (m["breite"], m["hoehe"]) != (1080, 1920): f.append("%s: Maße %dx%d" % (n, m["breite"], m["hoehe"]))
            if not CLIP_MIN <= m["dauer_s"] <= CLIP_MAX: f.append("%s: Dauer %.1f s außerhalb 15–30 s" % (n, m["dauer_s"]))
            if abs(m["dauer_s"] - d.get("dauer_s", -99)) > 0.6: f.append("%s: dauer_s %s ≠ gemessen %.1f" % (n, d.get("dauer_s"), m["dauer_s"]))
            if (d.get("breite"), d.get("hoehe")) != (m["breite"], m["hoehe"]): f.append(n + ": breite/hoehe im JSON falsch")
            if m["audio"] and n != (p.get("youtube") or {}).get("datei"): f.append(n + ": hat Tonspur (stumm erwartet)")
            if m["audio"] and m.get("audio_spitze", 0) > MUSIK_SPITZE_MAX: f.append("%s: Tonspitze %.3f über %.2f" % (n, m["audio_spitze"], MUSIK_SPITZE_MAX))   # beim Short ist eine Tonspur erlaubt (dann AAC, siehe pruefe_youtube)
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
    if p["anlass"] == "post" and "youtube" not in p: f.append("Beitrag ohne youtube-Teil")
    if clips < 1: f.append("kein Clip")
    if bilder < 1: f.append("kein Bild")
    if "youtube" in p:
        f += pruefe_youtube(p["youtube"], p["dateien"], mess)
        m = mess.get((p["youtube"] or {}).get("datei")) if isinstance(p["youtube"], dict) else None
        if m and not m["audio"]:
            hinweise.append("Der Short %s hat keine Tonspur – YouTube nimmt ihn trotzdem an (Musik/Ton lässt sich dort beim Hochladen ergänzen)." % p["youtube"]["datei"])
    for x in ordner.iterdir():
        if x.name != "paket.json" and x.name not in namen: f.append("fremde Datei im Paket: " + x.name)
    for d in p["dateien"]:
        if d.get("art") == "clip" and ("vorschau-" + d["name"].replace(".mp4", ".jpg")) not in namen:
            f.append("Vorschaubild fehlt zu " + d["name"])
    return f


def text_fehler(sprache, t):
    """Regeln für den Instagram-Text (Release, Rangliste und Beitrag gleich): 5–8 Hashtags, Aufruf „Link im Profil“ / „link in bio“."""
    cta = "Link im Profil" if sprache == "de" else "link in bio"
    if not t:
        return ["Text %s fehlt" % sprache]
    f = []
    tags = re.findall(r"#\w+", t)
    if not 5 <= len(tags) <= 8: f.append("Text %s: %d Hashtags (5–8 erwartet)" % (sprache, len(tags)))
    if cta not in t: f.append("Text %s ohne Aufruf '%s'" % (sprache, cta))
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
    if a and a[0] == "_frames":
        n, d = frames_zu_mp4(a[1], a[2]); print(n, d); return 0
    if a and a[0] == "_musik":
        print(musik_unterlegen(a[1], a[2], a[3])); return 0
    if a and a[0] == "rahmen":
        rc = mit_av_neu_starten()
        if rc is not None: return rc
        n = int(a[3]) if len(a) > 3 else 6
        for p in rahmen(a[1], a[2], n): print(p)
        return 0
    ap = argparse.ArgumentParser(description="Social-Pakete erzeugen und prüfen")
    ap.add_argument("befehl", choices=["release", "rangliste", "post", "pruefe"])
    ap.add_argument("ziel", help="Version (0.7.148), Woche (2026-W52), Beitrags-Kennung (endgegner-eisriese) bzw. Paketordner")
    ap.add_argument("--filmszene", help="nur bei release: Mission-ID, deren Filmszenen als Clips aufgenommen werden (z. B. m1_ankunft)")
    ap.add_argument("--musik", action="store_true", help="nur bei post: Titelmelodie leise unter die Clips legen (sonst stumm)")
    ap.add_argument("--sprache", choices=["de", "en"], default="de", help="nur bei post: Sprache der erzeugten Bilder/Clips (das Paket selbst nimmt Deutsch; Englisch nur zum Ansehen)")
    ap.add_argument("--medien", help="nur bei post: Ordner mit schon erzeugten bild-n.jpg/clip-n.mp4 (Erzeuger wird übersprungen)")
    ap.add_argument("--behalte", help="nur bei post: erzeugte Medien zusätzlich in diesen Ordner kopieren")
    ap.add_argument("--server", help="fertiger Wegwerf-Server, z. B. http://localhost:8282 (sonst startet das Werkzeug einen eigenen)")
    o = ap.parse_args(a)
    if o.befehl == "pruefe":
        hinweise = []
        fehler = pruefen(o.ziel, hinweise)
        for h in hinweise:
            print("Hinweis:", h)
        if fehler:
            print("ROT:"); [print(" -", x) for x in fehler]; return 1
        print("grün:", o.ziel); return 0
    AUSGABE.mkdir(exist_ok=True)
    if o.befehl == "post":
        bauen_post(o.ziel, o.server, o.musik, o.medien, o.behalte, o.sprache)
    elif o.befehl == "release":
        bauen_release(o.ziel, o.server, o.filmszene)
    else:
        bauen_rangliste(o.ziel, o.server)
    return 0


if __name__ == "__main__":
    sys.exit(main())
