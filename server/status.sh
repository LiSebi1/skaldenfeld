#!/bin/sh
# Skaldenfeld – Statusdateien für den Admin-Bereich (admin.skaldenfeld.com → Server-Kasten):
#   platte.json, sicherungen.json, aktualisierung.json (Code-Stand), aktualisierungen.json (die letzten 10 Updates)
# Aufgerufen von skaldenfeld-aktualisieren (alle 2 min) und skaldenfeld-sichern; „--aktualisiert <alt>“ trägt ein Update ein.
ST=/var/lib/skaldenfeld/status
mkdir -p "$ST"
TMP=$(mktemp "$ST/.neu.XXXXXX")
df -BG --output=size,avail /var/lib/skaldenfeld | tail -1 | tr -d 'G' | awk '{printf "{\"gesamtGB\":%d,\"freiGB\":%d}\n",$1,$2}' > "$TMP" && mv "$TMP" "$ST/platte.json"
TMP=$(mktemp "$ST/.neu.XXXXXX")
{ printf '['; ERST=1
  for f in $(ls -1t /var/backups/skaldenfeld/konten-*.tar.gz 2>/dev/null | head -14); do
    [ $ERST = 1 ] || printf ','; ERST=0
    printf '{"datei":"%s","zeit":"%s","kb":%d}' "$(basename "$f")" "$(date -u -r "$f" +%FT%TZ)" "$(( $(stat -c %s "$f") / 1024 ))"
  done; printf ']\n'; } > "$TMP" && mv "$TMP" "$ST/sicherungen.json"
cd /opt/skaldenfeld
TMP=$(mktemp "$ST/.neu.XXXXXX")
git log -1 --format='%h%n%cI%n%s' | node -e '
  let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
    const [commit, zeit, ...t] = s.trim().split("\n");
    process.stdout.write(JSON.stringify({ commit, zeit, text: t.join(" ").slice(0, 120) }) + "\n"); });' > "$TMP" && mv "$TMP" "$ST/aktualisierung.json"
if [ "${1:-}" = "--aktualisiert" ]; then
  ALT="${2:-}" node -e '
    const fs = require("fs"), p = "/var/lib/skaldenfeld/status/aktualisierungen.json";
    let l = []; try { l = JSON.parse(fs.readFileSync(p, "utf8")); } catch {}
    const a = JSON.parse(fs.readFileSync("/var/lib/skaldenfeld/status/aktualisierung.json", "utf8"));
    l.unshift({ zeit: new Date().toISOString(), von: process.env.ALT, nach: a.commit, text: a.text });
    fs.writeFileSync(p + ".neu", JSON.stringify(l.slice(0, 10)) + "\n"); fs.renameSync(p + ".neu", p);'
fi
chmod 755 "$ST"; chmod 644 "$ST"/*.json 2>/dev/null || true
