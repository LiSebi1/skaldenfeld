@echo off
REM ============================================================
REM  Skaldenfeld - Datensicherung (Entwickler-Menue)
REM  Doppelklick: Pfad/Uhrzeit einstellen, sofort sichern,
REM  Zeitplan (taegliche ZIP-Sicherung) eintragen/entfernen.
REM ============================================================
title Skaldenfeld Datensicherung
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0backup\menu.ps1"
