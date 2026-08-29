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

  exit 0
}
catch {
  Write-Log ("FEHLER: {0}" -f $_.Exception.Message)
  exit 1
}
