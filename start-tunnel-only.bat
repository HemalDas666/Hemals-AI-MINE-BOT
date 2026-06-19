@echo off
title Cloudflare Tunnel - MC Bot

echo ========================================
echo  Starting Cloudflare Tunnel
echo  (Make sure the bot is already running)
echo ========================================
echo.
echo Share the URL below with anyone!
echo.
cloudflared.exe tunnel --url http://localhost:3000

pause
