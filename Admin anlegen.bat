@echo off
REM ============================================================
REM  Skaldenfeld: Admin-Konto fuer admin.skaldenfeld.com anlegen
REM  oder Admin-Passwort aendern. Doppelklicken, Name und Passwort
REM  eingeben (das Passwort wird nicht angezeigt, mind. 12 Zeichen).
REM  Verbindet sich per SSH mit dem Server und legt das Konto dort an.
REM  Neues Handy fuer Google Authenticator:  Admin anlegen.bat --2fa-neu
REM ============================================================
"%SystemRoot%\System32\OpenSSH\ssh.exe" -t -i "%USERPROFILE%\.ssh\skaldenfeld_server" root@62.83.185.217 "sudo -u skaldenfeld SKALDENFELD_DATEN=/var/lib/skaldenfeld/kontodaten node /opt/skaldenfeld/server/admin-anlegen.js %*"
echo(
pause
