# Anhörseite für die Teststimmen bauen: stimmen-test.html im Projektordner (vom Spiel-Server ausgeliefert, nicht in Git).
# Die Aufnahmen stecken in der Seite selbst; beim Öffnen werden daraus Blob-Adressen (audio/wav) – das spielt auch Safari/iPad.
# Start: werkzeuge\stimme\.venv\Scripts\python.exe werkzeuge\stimme\anhoerseite.py
import base64, glob, html, os
from pathlib import Path

HIER = Path(__file__).resolve().parent
ZIEL = HIER.parent.parent / "stimmen-test.html"
# Chatterbox-Proben (Runde 2): Klang gemeinfreier LibriVox-Vorleser, gesprochen wird Deutsch
INFO = {
    "schwede-a":      ("A · Schwede", "Tiefer schwedischer Vorleser – spricht Deutsch mit seinem Klang."),
    "schwede-a-tief": ("A · Schwede – tiefer", "Wie A, 2 Halbtöne tiefer, ganz wenig Hall."),
    "daene":          ("B · Däne", "Dänischer Vorleser – spricht Deutsch mit seinem Klang."),
    "daene-tief":     ("B · Däne – tiefer", "Wie B, 2 Halbtöne tiefer, ganz wenig Hall."),
    "deutsch-b":      ("C · Deutscher Erzähler", "Tiefer deutscher Märchen-Vorleser."),
    "deutsch-b-tief": ("C · Deutscher Erzähler – tiefer", "Wie C, 2 Halbtöne tiefer, ganz wenig Hall."),
    "schwede-b":      ("D · Schwede 2", "Zweiter schwedischer Vorleser."),
    "deutsch-a":      ("E · Deutscher Erzähler 2", "Tiefer deutscher Vorleser (Kafka-Hörbuch)."),
    "deutsch-d":      ("F · Deutscher Erzähler 3", "Weiterer tiefer deutscher Vorleser."),
}
REIHE = list(INFO)
TEXT = ("„Die Raben greifen an. Hrafnkel will die Esse – und das Tal. Halte deine Grenzen, baue Wachtürme und sammle ein Heer. "
        "Der Rabenfels ist gefallen – doch Hrafnkel entkommt in die Berge.“")

karten = []
for name in REIHE:
    p = HIER / "proben" / "cb" / f"{name}.wav"
    titel, text = INFO[name]
    b64 = base64.b64encode(Path(p).read_bytes()).decode()
    karten.append(f'<section><h2>{html.escape(titel)}</h2><p>{html.escape(text)}</p>'
                  f'<audio controls preload="none"></audio><script type="text/plain" class="ton">{b64}</script></section>')

seite = f"""<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Erzählerstimme – Proben</title><style>
:root{{color-scheme:dark}} body{{margin:0;padding:16px;background:#1a1512;color:#f2e6cf;font:16px/1.45 system-ui,sans-serif}}
h1{{color:#e6bc52;font-size:22px;margin:4px 0 6px}} .hin{{color:#b8a990;margin:0 0 14px;max-width:640px}}
section{{background:#2b2420;border:2px solid #4a3c2e;border-radius:12px;padding:12px 14px;margin:10px 0;max-width:640px}}
h2{{margin:0 0 2px;font-size:17px;color:#f0c960}} p{{margin:0 0 8px;color:#cbbda4;font-size:14px}} audio{{width:100%}}
</style></head><body><h1>🎙️ Erzählerstimme – Proben</h1>
<p class="hin">Runde 2 – KI-Stimme (Chatterbox) im Klang echter nordischer und deutscher Vorleser. Alle lesen denselben Text aus Mission 3. Sag mir den Buchstaben (z. B. „A tiefer“) – oder was dir an der besten noch fehlt.</p>
<p class="hin"><i>{html.escape(TEXT)}</i></p>
{''.join(karten)}
<script>
for (const s of document.querySelectorAll("script.ton")) {{
  const bin = atob(s.textContent.trim()), b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  s.previousElementSibling.src = URL.createObjectURL(new Blob([b], {{ type: "audio/wav" }}));
}}
</script></body></html>"""
ZIEL.write_text(seite, encoding="utf-8")
print(ZIEL.name, round(len(seite) / 1e6, 1), "MB,", len(karten), "Proben")
