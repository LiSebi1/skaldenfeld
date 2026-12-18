# Skaldenfeld - taegliche Datensicherung des gesamten Projektordners als ZIP.
# Wird von der Windows-Aufgabenplanung aufgerufen (siehe menu.ps1). Liest backup-config.json.
$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root      = Split-Path -Parent $scriptDir
$cfgPfad   = Join-Path $scriptDir "backup-config.json"
$logPfad   = Join-Path $scriptDir "backup.log"

function Write-Log($text) {
  $zeile = "{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $text
  Add-Content -Path $logPfad -Value $zeile -Encoding utf8
  Write-Host $zeile
}

try {
  if (-not (Test-Path $cfgPfad)) { Write-Log "FEHLER: backup-config.json fehlt."; exit 1 }
  $cfg = Get-Content $cfgPfad -Raw -Encoding utf8 | ConvertFrom-Json

  if (-not $cfg.aktiviert) { Write-Log "Sicherung ist deaktiviert - uebersprungen."; exit 0 }

  $zielOrdner = [string]$cfg.pfad
  $behalten   = [int]$cfg.behalten
  if ($behalten -lt 1) { $behalten = 7 }

  if (-not (Test-Path $zielOrdner)) { New-Item -ItemType Directory -Path $zielOrdner -Force | Out-Null }

  $stempel = Get-Date -Format "yyyy-MM-dd_HHmm"
  $ziel    = Join-Path $zielOrdner ("Skaldenfeld-{0}.zip" -f $stempel)

  # Alle Eintraege des Projektordners inkl. versteckter (.git, .gitignore), ohne den Zielordner.
  $items = Get-ChildItem -LiteralPath $root -Force | Where-Object { $_.FullName -ne $zielOrdner }

  Compress-Archive -LiteralPath $items.FullName -DestinationPath $ziel -Force
  $groesse = [math]::Round((Get-Item $ziel).Length / 1MB, 2)
  Write-Log ("Gesichert: {0}  ({1} MB)" -f $ziel, $groesse)

  # Aufraeumen: nur die neuesten N ZIPs behalten, aeltere loeschen.
  $alte = Get-ChildItem -Path $zielOrdner -Filter "Skaldenfeld-*.zip" | Sort-Object LastWriteTime -Descending | Select-Object -Skip $behalten
  foreach ($a in $alte) { Remove-Item $a.FullName -Force; Write-Log ("Alt geloescht: {0}" -f $a.Name) }

  # Server-Sicherungen abholen (Konten + Spielstaende vom Skaldenfeld-Server, Sebastians Wunsch 18.12.2026): so liegen sie
  # auch ausserhalb des Rechenzentrums. Der Server sichert um 01:30 (server/sichern.sh), diese Aufgabe laeuft um 02:00.
  # Fehler hier brechen die PC-Sicherung oben nicht ab. Notfall-Anleitung: server/NEUER-SERVER.md
  if ($cfg.server) {
    try {
      $serverZiel = Join-Path $zielOrdner "Server"
      if (-not (Test-Path $serverZiel)) { New-Item -ItemType Directory -Path $serverZiel -Force | Out-Null }
      $schluessel = Join-Path $env:USERPROFILE ".sshskaldenfeld_server"
      $ssh  = Join-Path $env:WINDIR "System32OpenSSHssh.exe"
      $scp  = Join-Path $env:WINDIR "System32OpenSSHscp.exe"
      $opts = @("-i", $schluessel, "-o", "BatchMode=yes", "-o", "ConnectTimeout=20")
      $wer  = "root@" + [string]$cfg.server
      $liste = & $ssh @opts $wer "ls /var/backups/skaldenfeld/ | grep '^konten-.*tar.gz
  exit 0
}
catch {
  Write-Log ("FEHLER: {0}" -f $_.Exception.Message)
  exit 1
}
"
      if ($LASTEXITCODE -ne 0) { throw ("Server nicht erreichbar (ssh-Code {0})" -f $LASTEXITCODE) }
      $neu = 0
      foreach ($d in @($liste)) {
        $d = ([string]$d).Trim()
        if (-not $d) { continue }
        $lokal = Join-Path $serverZiel $d
        if (Test-Path $lokal) { continue }
        & $scp @opts ($wer + ":/var/backups/skaldenfeld/" + $d) $lokal
        if ($LASTEXITCODE -ne 0) { throw ("Abholen von {0} fehlgeschlagen" -f $d) }
        $neu++
      }
      $sb = [int]$cfg.serverBehalten
      if ($sb -lt 1) { $sb = 14 }
      $alteS = Get-ChildItem -Path $serverZiel -Filter "konten-*.tar.gz" | Sort-Object Name -Descending | Select-Object -Skip $sb
      foreach ($a in $alteS) { Remove-Item $a.FullName -Force; Write-Log ("Server-Sicherung alt geloescht: {0}" -f $a.Name) }
      Write-Log ("Server-Sicherungen abgeholt: {0} neu, {1} vorhanden in {2}" -f $neu, @(Get-ChildItem $serverZiel -Filter "konten-*.tar.gz").Count, $serverZiel)
    }
    catch { Write-Log ("FEHLER Server-Sicherung: {0}" -f $_.Exception.Message) }
  }

  exit 0
}
catch {
  Write-Log ("FEHLER: {0}" -f $_.Exception.Message)
  exit 1
}
