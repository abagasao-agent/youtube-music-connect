@echo off
setlocal
title YouTube Music Connect - Uninstall

if not exist "%~dp0uninstall.ps1" goto missing

rem The uninstaller deletes the folder holding this file, so hand off to a temp copy
rem in its own window and finish here before anything is removed.
copy /y "%~dp0uninstall.ps1" "%TEMP%\ytmc-uninstall.ps1" >nul
cd /d "%TEMP%"
start "YouTube Music Connect - Uninstall" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\ytmc-uninstall.ps1" %*
exit /b 0

:missing
echo.
echo  uninstall.ps1 was not found next to uninstall.bat.
echo.
pause
exit /b 1
