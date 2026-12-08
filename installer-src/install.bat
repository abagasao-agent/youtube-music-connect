@echo off
setlocal
title YouTube Music Connect - Installer
cd /d "%~dp0"

if not exist "%~dp0install.ps1" goto not_extracted
if not exist "%~dp0app\server\server.js" goto not_extracted

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
if errorlevel 1 goto failed
exit /b 0

:not_extracted
echo.
echo  The installer files were not found next to install.bat.
echo.
echo  Right-click the downloaded ZIP file, choose "Extract All...",
echo  then open the extracted folder and run install.bat from there.
echo.
pause
exit /b 1

:failed
echo.
echo  The installation did not finish. The reason is shown above.
echo.
pause
exit /b 1
