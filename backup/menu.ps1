# Skaldenfeld - Entwickler-Menue fuer die Datensicherung.
# Einstellen von Pfad / Uhrzeit / Aufbewahrung, Sofort-Sicherung, Zeitplan an/aus.
$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfgPfad   = Join-Path $scriptDir "backup-config.json"
$backupPs1 = Join-Path $scriptDir "backup.ps1"
$taskName  = "Skaldenfeld Datensicherung"

function Lade-Cfg {
  if (-not (Test-Path $cfgPfad)) {
    return [pscustomobject]@{ pfad = "C:\Linecker\Backups"; uhrzeit = "03:00"; aktiviert = $true; behalten = 7 }
  }
  Get-Content $cfgPfad -Raw -Encoding utf8 | ConvertFrom-Json
}
function Speichere-Cfg($cfg) {
  ($cfg | ConvertTo-Json) | Out-File -FilePath $cfgPfad -Encoding utf8
}
function Task-Vorhanden {
  [bool](Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue)
}
function Zeitplan-Setzen($uhrzeit) {
  $action  = New-ScheduledTaskAction -Execute "powershell.exe" -Argument ('-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f $backupPs1)
  $trigger = New-ScheduledTaskTrigger -Daily -At $uhrzeit
  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Description "Taegliche ZIP-Sicherung des Skaldenfeld-Ordners" -Force | Out-Null
}
function Zeitplan-Entfernen {
  if (Task-Vorhanden) { Unregister-ScheduledTask -TaskName $taskName -Confirm:$false }
}

while ($true) {
  $cfg = Lade-Cfg
  $taskAn = if (Task-Vorhanden) { "EINGETRAGEN" } else { "nicht eingetragen" }
  $aktivText = if ($cfg.aktiviert) { "ja" } else { "nein" }
  Clear-Host
  Write-Host "=======================================================" -ForegroundColor DarkYellow
  Write-Host "   Skaldenfeld  -  Datensicherung (Entwickler-Menue)"   -ForegroundColor Yellow
  Write-Host "=======================================================" -ForegroundColor DarkYellow
  Write-Host ""
  Write-Host ("   Zielpfad      : {0}" -f $cfg.pfad)
  Write-Host ("   Uhrzeit       : {0} Uhr (taeglich)" -f $cfg.uhrzeit)
  Write-Host ("   Aufbewahrung  : {0} Tage (aeltere werden geloescht)" -f $cfg.behalten)
  Write-Host ("   Aktiviert     : {0}" -f $aktivText)
  Write-Host ("   Zeitplan      : {0}" -f $taskAn)
  Write-Host ""
  Write-Host "   [1] Zielpfad aendern"
  Write-Host "   [2] Uhrzeit aendern (HH:mm)"
  Write-Host "   [3] Aufbewahrung aendern (Tage)"
  Write-Host "   [4] Aktiviert an/aus"
  Write-Host "   [5] JETZT sichern"
  Write-Host "   [6] Zeitplan eintragen / aktualisieren"
  Write-Host "   [7] Zeitplan entfernen"
  Write-Host "   [0] Beenden"
  Write-Host ""
  $wahl = Read-Host "   Auswahl"

  switch ($wahl) {
    "1" {
      $p = Read-Host "   Neuer Zielpfad (z.B. D:\Backups\Skaldenfeld)"
      if ($p.Trim()) { $cfg.pfad = $p.Trim(); Speichere-Cfg $cfg }
    }
    "2" {
      $u = Read-Host "   Uhrzeit im Format HH:mm (z.B. 03:00)"
      if ($u -match '^([01]\d|2[0-3]):[0-5]\d$') {
        $cfg.uhrzeit = $u; Speichere-Cfg $cfg
        if (Task-Vorhanden) { Zeitplan-Setzen $u; Write-Host "   Zeitplan aktualisiert." -ForegroundColor Green; Start-Sleep 1 }
      } else { Write-Host "   Ungueltig. Bitte HH:mm." -ForegroundColor Red; Start-Sleep 2 }
    }
    "3" {
      $b = Read-Host "   Wie viele Tage aufbewahren"
      if ($b -match '^\d+$' -and [int]$b -ge 1) { $cfg.behalten = [int]$b; Speichere-Cfg $cfg } else { Write-Host "   Ungueltig." -ForegroundColor Red; Start-Sleep 2 }
    }
    "4" {
      $cfg.aktiviert = -not $cfg.aktiviert; Speichere-Cfg $cfg
    }
    "5" {
      Write-Host "   Sichere ..." -ForegroundColor Cyan
      & powershell -NoProfile -ExecutionPolicy Bypass -File $backupPs1
      Write-Host "   Fertig. Weiter mit Enter."; Read-Host | Out-Null
    }
    "6" {
      try { Zeitplan-Setzen $cfg.uhrzeit; Write-Host ("   Zeitplan eingetragen: taeglich {0} Uhr." -f $cfg.uhrzeit) -ForegroundColor Green }
      catch { Write-Host ("   Fehler: {0}" -f $_.Exception.Message) -ForegroundColor Red }
      Start-Sleep 2
    }
    "7" {
      try { Zeitplan-Entfernen; Write-Host "   Zeitplan entfernt." -ForegroundColor Green }
      catch { Write-Host ("   Fehler: {0}" -f $_.Exception.Message) -ForegroundColor Red }
      Start-Sleep 2
    }
    "0" { break }
    default { }
  }
}
