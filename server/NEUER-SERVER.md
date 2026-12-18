# Notfall: Skaldenfeld auf einen neuen Server umziehen

Wenn der Server ausfällt oder du den Anbieter wechselst. Dauer: etwa 30–60 Minuten, davon das meiste Warten.
Verlust: höchstens die Spielstände seit der letzten Nachtsicherung (01:30 Uhr).

## Wo liegen die Sicherungen?

- **Auf dem Server:** `/var/backups/skaldenfeld/` – jede Nacht um 01:30, 14 Tage lang. Bei einem Totalausfall weg.
- **Auf deinem PC:** `C:\Users\Sebastian Linecker\iCloudDrive\Claude\Skaldenfeld\Server\` – holt deine nächtliche
  Datensicherung (Aufgabe „Skaldenfeld Datensicherung“, 02:00) vom Server ab, 14 Tage lang. Durch iCloud auch in der Cloud.
  **Das ist die Sicherung für den Notfall.**

## 1. Neuen Server bestellen

- Ubuntu 24.04 LTS, mind. 2 Kerne, 4 GB RAM, ohne vorinstallierte Software (kein Plesk/cPanel).
- SSH-Zugang mit deinem Schlüssel `skaldenfeld_server` (öffentlicher Teil: `C:\Users\Sebastian Linecker\.ssh\skaldenfeld_server.pub`).
- Neue IP-Adresse notieren.

## 2. Server einrichten (ein Befehl)

Am PC (Git Bash oder PowerShell), `NEUE_IP` ersetzen:

```
ssh -i ~/.ssh/skaldenfeld_server root@NEUE_IP
apt-get update && apt-get install -y git && git clone https://github.com/LiSebi1/skaldenfeld.git /opt/skaldenfeld
bash /opt/skaldenfeld/server/einrichten.sh
```

Am Ende fordert das Skript dazu auf, eine **neue** SSH-Verbindung zu öffnen. Klappt sie, auf dem Server:
`systemctl stop fw-rueckfall.timer` (sonst schaltet sich die Firewall nach 10 Minuten zur Sicherheit wieder ab).

## 3. Letzte Sicherung einspielen

Am PC die neueste Datei aus `iCloudDrive\Claude\Skaldenfeld\Server\` hochladen:

```
scp -i ~/.ssh/skaldenfeld_server "C:/Users/Sebastian Linecker/iCloudDrive/Claude/Skaldenfeld/Server/konten-<DATUM>.tar.gz" root@NEUE_IP:/root/
ssh -i ~/.ssh/skaldenfeld_server root@NEUE_IP sh /opt/skaldenfeld/server/wiederherstellen.sh /root/konten-<DATUM>.tar.gz
```

## 4. Domain umstellen

Beim Domain-Anbieter (netcup) die A-Einträge `@`, `www`, `spiel` und `admin` von skaldenfeld.com auf `NEUE_IP` ändern.
Nach einigen Minuten bis Stunden holt sich der Server die HTTPS-Zertifikate selbst.

## 5. PC auf die neue IP umstellen

In `backup/backup-config.json` den Wert `"server"` auf die neue IP setzen, damit die Nachtsicherung wieder abholt.

## 6. Admin-Bereich

Die Admin-Konten (`admins.json`) stecken in der Sicherung und sind nach Schritt 3 wieder da, ebenso der Google-Authenticator-Schlüssel.
Der geheime Caddy-Schlüssel (`/etc/skaldenfeld/admin.env`) wird von `einrichten.sh` neu erzeugt – das ist richtig so.
In `Admin anlegen.bat` die IP auf `NEUE_IP` ändern. Neues Admin-Konto oder neues Handy: `Admin anlegen.bat` (bzw. mit `--2fa-neu`).

## Prüfen

- `http://NEUE_IP/heerfahrt.html` lädt das Spiel, Anmelden klappt mit dem bisherigen Konto.
- `https://admin.skaldenfeld.com` zeigt die Admin-Anmeldung, `https://spiel.skaldenfeld.com/admin/` dagegen „Nicht gefunden“.
- Auf dem Server: `journalctl -t skaldenfeld -n 20` zeigt Sicherungen und Aktualisierungen.
