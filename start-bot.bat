@echo off
title MC Bot Control + Cloudflare Tunnel

echo ========================================
echo  Starting MC Bot Control System...
echo ========================================

:: Start the bot server in a new window
start "MC Bot Server" cmd /c "node src\index.js"

:: Wait a few seconds for the server to start
timeout /t 3 /nobreak >nul

:: Start Cloudflare Tunnel
echo.
echo Starting Cloudflare Tunnel to localhost:3000...
echo Share the URL below with anyone!
echo.
cloudflared.exe tunnel --url http://localhost:3000

pause
