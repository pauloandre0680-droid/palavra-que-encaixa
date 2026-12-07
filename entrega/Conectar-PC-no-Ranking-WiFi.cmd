@echo off
chcp 65001 >nul
title Ranking da Familia - Ponte PC + Wi-Fi
echo =========================================================
echo   PALAVRA QUE ENCAIXA - Ponte Wi-Fi para jogar no PC
echo   (Nos celulares Android nao precisa abrir isto: eles ja
echo    sincronizam direto entre si pelo Wi-Fi de casa!)
echo =========================================================
node "%~dp0..\qa\pc-wifi-bridge.cjs"
pause
