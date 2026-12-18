#!/bin/bash
# Skaldenfeld – einen frischen Ubuntu-24.04-Server komplett einrichten (als root). Mehrfach ausführbar: was schon da ist,
# bleibt, wie es ist. Anleitung für den Notfall (Server ausgefallen): server/NEUER-SERVER.md
#
# Aufruf auf dem neuen Server:
#   apt-get update && apt-get install -y git && git clone https://github.com/LiSebi1/skaldenfeld.git /opt/skaldenfeld
#   bash /opt/skaldenfeld/server/einrichten.sh
set -euo pipefail
# Alles in einem Block: Bash liest ihn vollständig ein, bevor er läuft. Schritt 4 holt per git pull eine neue Fassung
# dieses Skripts – ohne Block würde Bash mitten im Lauf in der neuen Datei weiterlesen (am 18.12.2026 passiert).
{
REPO=https://github.com/LiSebi1/skaldenfeld.git
IP=$(hostname -I | awk '{print $1}')
export DEBIAN_FRONTEND=noninteractive
schritt() { echo; echo "== $*"; }

schritt "1/6 Updates und Grundpakete"
apt-get update -qq
apt-get -y -qq -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold upgrade
apt-get -y -qq install unattended-upgrades fail2ban git curl ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https ufw
printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' > /etc/apt/apt.conf.d/20auto-upgrades
systemctl enable --now fail2ban >/dev/null

schritt "2/6 Firewall (nur 22, 80, 443) – mit Rückfall: schaltet sich in 10 Minuten wieder ab, falls du dich aussperrst"
systemctl stop fw-rueckfall.timer 2>/dev/null || true
systemd-run --quiet --unit=fw-rueckfall --on-active=600 /usr/sbin/ufw --force disable
ufw default deny incoming >/dev/null; ufw default allow outgoing >/dev/null
ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

schritt "3/6 Node 22 und Caddy"
if ! node -v 2>/dev/null | grep -q '^v22'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq && apt-get install -y -qq caddy
fi

schritt "4/6 Benutzer, Datenordner und Code"
id skaldenfeld >/dev/null 2>&1 || useradd --system --home-dir /var/lib/skaldenfeld --create-home --shell /usr/sbin/nologin skaldenfeld
mkdir -p /var/lib/skaldenfeld/kontodaten /var/lib/skaldenfeld/status /var/backups/skaldenfeld
chown -R skaldenfeld:skaldenfeld /var/lib/skaldenfeld && chmod 750 /var/lib/skaldenfeld && chmod 700 /var/backups/skaldenfeld
if [ -d /opt/skaldenfeld/.git ]; then git -C /opt/skaldenfeld pull -q --ff-only; else git clone -q "$REPO" /opt/skaldenfeld; fi

schritt "5/6 Dienste: Spiel, Aktualisierung (alle 2 min), Sicherung (täglich 01:30), Admin-Schlüssel"
install -m 755 /opt/skaldenfeld/server/aktualisieren.sh /usr/local/bin/skaldenfeld-aktualisieren
install -m 755 /opt/skaldenfeld/server/sichern.sh /usr/local/bin/skaldenfeld-sichern
install -m 755 /opt/skaldenfeld/server/status.sh /usr/local/bin/skaldenfeld-status
# Admin-Bereich: geheimer Schlüssel, den nur Caddy für admin.skaldenfeld.com mitschickt (einmal erzeugt, bleibt erhalten)
mkdir -p /etc/skaldenfeld && chmod 700 /etc/skaldenfeld
if [ ! -s /etc/skaldenfeld/admin.env ]; then
  ( umask 077; echo "SKALDENFELD_ADMIN_SCHLUESSEL=$(openssl rand -hex 32)" > /etc/skaldenfeld/admin.env )
fi
chmod 600 /etc/skaldenfeld/admin.env
mkdir -p /etc/systemd/system/caddy.service.d
printf '[Service]
EnvironmentFile=/etc/skaldenfeld/admin.env
' > /etc/systemd/system/caddy.service.d/skaldenfeld-admin.conf
cat > /etc/systemd/system/skaldenfeld.service <<'EOF'
[Unit]
Description=Skaldenfeld (Spiel + Konten-API)
After=network.target

[Service]
User=skaldenfeld
Group=skaldenfeld
WorkingDirectory=/opt/skaldenfeld
Environment=SKALDENFELD_PORT=8137
Environment=SKALDENFELD_DATEN=/var/lib/skaldenfeld/kontodaten
Environment=SKALDENFELD_COOKIE_SECURE=1
Environment=SKALDENFELD_STATUS=/var/lib/skaldenfeld/status
EnvironmentFile=/etc/skaldenfeld/admin.env
ExecStart=/usr/bin/node tests/statischer-server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/skaldenfeld

[Install]
WantedBy=multi-user.target
EOF
cat > /etc/systemd/system/skaldenfeld-aktualisieren.service <<'EOF'
[Unit]
Description=Skaldenfeld: neuen Stand von GitHub holen

[Service]
Type=oneshot
ExecStart=/usr/local/bin/skaldenfeld-aktualisieren
EOF
cat > /etc/systemd/system/skaldenfeld-aktualisieren.timer <<'EOF'
[Unit]
Description=Skaldenfeld alle 2 Minuten aktualisieren (bis zum offiziellen Start)

[Timer]
OnBootSec=2min
OnUnitActiveSec=2min

[Install]
WantedBy=timers.target
EOF
cat > /etc/systemd/system/skaldenfeld-sichern.service <<'EOF'
[Unit]
Description=Skaldenfeld: Konten und Spielstände sichern

[Service]
Type=oneshot
ExecStart=/usr/local/bin/skaldenfeld-sichern
EOF
cat > /etc/systemd/system/skaldenfeld-sichern.timer <<'EOF'
[Unit]
Description=Skaldenfeld: tägliche Sicherung um 01:30

[Timer]
OnCalendar=*-*-* 01:30:00
Persistent=true

[Install]
WantedBy=timers.target
EOF

schritt "6/6 Caddy (HTTPS automatisch, sobald die Domains auf $IP zeigen)"
[ -f /etc/caddy/Caddyfile.original ] || cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.original
cat > /etc/caddy/Caddyfile <<EOF
# Skaldenfeld – HTTPS automatisch, sobald die Domains auf diesen Server zeigen

# Website: nur Dateien aus /web/ (Landingpage auf /, online seit 18.12.2026)
(webseite) {
	encode gzip
	root * /opt/skaldenfeld
	@start path /
	rewrite @start /web/index.html
	@sonst not path /web/*
	respond @sonst "Nicht gefunden" 404
	file_server
}

skaldenfeld.com {
	import webseite
}

www.skaldenfeld.com {
	redir https://skaldenfeld.com{uri} permanent
}

# Spiel (ein von außen mitgeschickter Admin-Kopf wird entfernt)
spiel.skaldenfeld.com {
	encode gzip
	reverse_proxy 127.0.0.1:8137 {
		header_up -X-Skaldenfeld-Admin
	}
}

# Admin-Bereich: nur /admin/… (und die Schriften); Caddy schickt den geheimen Schlüssel mit, sonst antwortet das Spiel 404
admin.skaldenfeld.com {
	encode gzip
	@sonst not path /admin /admin/* /web/schrift/*
	redir @sonst /admin/
	reverse_proxy 127.0.0.1:8137 {
		header_up X-Skaldenfeld-Admin {env.SKALDENFELD_ADMIN_SCHLUESSEL}
	}
}

# Direkt über die IP: weiter zum Spiel mit HTTPS (das Anmelde-Cookie gilt nur über HTTPS)
http://$IP {
	redir https://spiel.skaldenfeld.com{uri}
}

# nur zum Prüfen auf dem Server selbst (von außen nicht erreichbar)
http://127.0.0.1:8081 {
	import webseite
}
EOF
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || { echo "Caddyfile ungültig"; exit 1; }
systemctl daemon-reload
systemctl enable --now skaldenfeld skaldenfeld-aktualisieren.timer skaldenfeld-sichern.timer >/dev/null 2>&1
systemctl restart skaldenfeld
systemctl restart caddy   # restart statt reload: Caddy muss den Admin-Schlüssel (EnvironmentFile) neu einlesen
/usr/local/bin/skaldenfeld-status || true

echo
echo "== Fertig. Spiel: $(systemctl is-active skaldenfeld) · Caddy: $(systemctl is-active caddy) · Firewall: $(ufw status | head -1)"
echo "   WICHTIG: Öffne jetzt eine NEUE SSH-Verbindung. Klappt sie, beende den Firewall-Rückfall mit:"
echo "            systemctl stop fw-rueckfall.timer"
echo "   Sonst schaltet sich die Firewall in 10 Minuten von selbst wieder ab."
exit 0
}
