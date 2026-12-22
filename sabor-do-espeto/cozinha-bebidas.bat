@echo off
chcp 65001 >nul
title Sabor do Espeto - Bebidas com impressora
rem Abre a tela da cozinha como programa e imprime os pedidos direto na impressora padrao,
rem sem janela de impressao (opcao --kiosk-printing do Chrome/Edge).
set "URL=https://sabor-do-espeto.vercel.app/cozinha.html?imprimir=1&area=bebidas"
set "PERFIL=%LOCALAPPDATA%\SaborEspetoBebidas"
set "NAV="
reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>&1 && set "NAV=chrome"
if not defined NAV reg query "HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>&1 && set "NAV=chrome"
if not defined NAV set "NAV=msedge"
start "" %NAV% --kiosk-printing --app="%URL%" --user-data-dir="%PERFIL%" --no-first-run --autoplay-policy=no-user-gesture-required

set "INICIO=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\cozinha-bebidas.bat"
if exist "%INICIO%" exit /b
echo.
echo  Pronto! A tela da cozinha abriu.
echo.
echo  Quer que ela abra sozinha toda vez que ligar o computador?
choice /c SN /m "  S = sim, N = nao"
if errorlevel 2 exit /b
copy /y "%~f0" "%INICIO%" >nul && echo  Feito. Ela vai abrir sozinha ao ligar o computador.
timeout /t 4 >nul
