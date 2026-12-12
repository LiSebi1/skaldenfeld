@echo off
REM ============================================================
REM  Skaldenfeld: Konto anlegen oder Passwort aendern
REM  Doppelklicken, Name und Passwort eingeben.
REM  Das Passwort wird nicht angezeigt und nur verschluesselt
REM  (als Hash) in kontodaten\konten.json gespeichert.
REM ============================================================
cd /d "C:\Linecker\Skaldenfeld"
node server\konto-anlegen.js
echo(
pause
