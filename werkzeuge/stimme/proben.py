# Teststimmen für den Erzähler erzeugen (werkzeuge/stimme/proben/*.wav) – zum Anhören und Aussuchen.
# Start: werkzeuge\stimme\.venv\Scripts\python.exe werkzeuge\stimme\proben.py
from stimme import sprechen, erzaehler, normalisieren, wav_schreiben, HIER

TEXT = ("Die Raben greifen an. Hrafnkel will die Esse – und das Tal. "
        "Halte deine Grenzen, baue Wachtürme und sammle ein Heer. "
        "Der Rabenfels ist gefallen – doch Hrafnkel entkommt in die Berge.")

# (Datei, Modell, Sprecher, Tempo, Erzähler-Einstellungen oder None = natürlich)
PROBEN = [
    ("1-thorsten-natuerlich",        "de_DE-thorsten-high", None, 1.05, None),
    ("2-thorsten-erzaehler",         "de_DE-thorsten-high", None, 1.0,  dict(halbtoene=-2, hall=0.22)),
    ("3-thorsten-riese",             "de_DE-thorsten-high", None, 0.95, dict(halbtoene=-4, hall=0.30, hall_s=2.2)),
    ("4-karlsson-erzaehler",         "de_DE-karlsson-low",  None, 1.0,  dict(halbtoene=-2, hall=0.22)),
    ("5-pavoque-erzaehler",          "de_DE-pavoque-low",   None, 1.0,  dict(halbtoene=-2, hall=0.22)),
    ("6-thorsten-ruhig-erzaehler",   "de_DE-thorsten_emotional-medium", 4, 1.0, dict(halbtoene=-2, hall=0.22)),
    ("7-karlsson-riese",             "de_DE-karlsson-low",  None, 0.95, dict(halbtoene=-4, hall=0.30, hall_s=2.2)),
]

if __name__ == "__main__":
    for datei, modell, sprecher, tempo, fx in PROBEN:
        sig, sr = sprechen(modell, TEXT, sprecher=sprecher, tempo=tempo)
        sig = erzaehler(sig, sr, **fx) if fx else normalisieren(sig)
        p = wav_schreiben(HIER / "proben" / f"{datei}.wav", sig, sr)
        print(f"{p.name}: {len(sig) / sr:.1f} s, {p.stat().st_size // 1024} KB")
