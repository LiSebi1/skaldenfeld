#!/bin/sh
# Skaldenfeld – neuen Stand von GitHub holen (nur Vorwärts-Updates) und das Spiel neu starten, aber nur wenn sich etwas
# geändert hat. Bis zum offiziellen Start gewünscht (Sebastian, 18.12.2026). Läuft über skaldenfeld-aktualisieren.timer alle 2 Minuten.
set -e
cd /opt/skaldenfeld
git fetch -q origin master
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/master)" ] && exit 0
ALT=$(git rev-parse --short HEAD)
git merge -q --ff-only origin/master
systemctl restart skaldenfeld
logger -t skaldenfeld "aktualisiert $ALT -> $(git rev-parse --short HEAD) ($(git log -1 --format=%s | cut -c1-80))"
