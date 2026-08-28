@echo off
REM ============================================================
REM  Skaldenfeld starten (Server + externer Zugriff via Tailscale)
REM  Einfach doppelklicken. Fenster offen lassen = Spiel laeuft.
REM ============================================================
cd /d "C:\Linecker\Skaldenfeld"

echo(
echo   Skaldenfeld
echo   Lokal:   http://localhost:8137
echo   Extern:  https://desktop-rabg6j8.taila43477.ts.net:10000
echo(

REM Externen Zugriff (Tailscale Funnel, Port 10000 -^> lokal 8137) sicherstellen.
REM Idempotent: schadet nicht, wenn schon aktiv.
"C:\Program Files\Tailscale\tailscale.exe" funnel --bg --https=10000 http://127.0.0.1:8137

echo   Server startet. Zum Beenden dieses Fenster schliessen.
echo(
node tests\statischer-server.js
pause
