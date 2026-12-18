#!/bin/sh
# Skaldenfeld – nächtliche Sicherung der Konten und Spielstände (auf dem Server).
# Läuft über skaldenfeld-sichern.timer (01:30). Ergebnis: /var/backups/skaldenfeld/konten-JJJJ-MM-TT_HHMM.tar.gz,
# dazu „neueste.tar.gz“ als Verweis. Aufbewahrt werden 14 Tage. Sebastians PC holt die Sicherungen jede Nacht ab
# (backup/backup.ps1) – so liegen sie auch außerhalb des Rechenzentrums.
set -e
DATEN=/var/lib/skaldenfeld
ZIEL=/var/backups/skaldenfeld
mkdir -p "$ZIEL" && chmod 700 "$ZIEL"
STEMPEL=$(date +%F_%H%M)
DATEI="$ZIEL/konten-$STEMPEL.tar.gz"
tar -czf "$DATEI.teil" -C "$DATEN" kontodaten
tar -tzf "$DATEI.teil" >/dev/null            # Archiv lesbar? Sonst bricht set -e hier ab
mv "$DATEI.teil" "$DATEI"
ln -sf "konten-$STEMPEL.tar.gz" "$ZIEL/neueste.tar.gz"
find "$ZIEL" -name 'konten-*.tar.gz' -mtime +14 -delete
logger -t skaldenfeld "Sicherung $(basename "$DATEI") ($(du -h "$DATEI" | cut -f1), $(tar -tzf "$DATEI" | grep -c 'spielstaende/.*\.json') Spielstände)"
/usr/local/bin/skaldenfeld-status || true   # Admin-Bereich: Liste der Sicherungen
