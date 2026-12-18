#!/bin/sh
# Skaldenfeld – Konten und Spielstände aus einer Sicherung einspielen (auf dem Server, als root).
# Aufruf: sh wiederherstellen.sh /pfad/konten-JJJJ-MM-TT_HHMM.tar.gz
# Die bisherigen Daten werden vorher nach /var/lib/skaldenfeld/kontodaten.vorher-<Zeit> verschoben (nichts geht verloren).
set -e
SICHERUNG="$1"
DATEN=/var/lib/skaldenfeld
[ -f "$SICHERUNG" ] || { echo "Sicherung nicht gefunden: $SICHERUNG"; exit 1; }
tar -tzf "$SICHERUNG" | grep -q '^kontodaten/konten.json$' || { echo "Das ist keine Skaldenfeld-Sicherung (kontodaten/konten.json fehlt)"; exit 1; }
systemctl stop skaldenfeld 2>/dev/null || true
mkdir -p "$DATEN"
if [ -d "$DATEN/kontodaten" ]; then mv "$DATEN/kontodaten" "$DATEN/kontodaten.vorher-$(date +%F_%H%M%S)"; fi
tar -xzf "$SICHERUNG" -C "$DATEN"
chown -R skaldenfeld:skaldenfeld "$DATEN"
chmod 600 "$DATEN/kontodaten/konten.json"
systemctl start skaldenfeld
echo "Eingespielt: $(basename "$SICHERUNG") – $(ls "$DATEN/kontodaten/spielstaende" 2>/dev/null | wc -l) Spielstände. Spiel: $(systemctl is-active skaldenfeld)"
