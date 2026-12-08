@echo off
title YouTube Music Connect - Uninstaller

echo.
echo ===============================================
echo   YouTube Music Connect - Uninstaller
echo ===============================================
echo.
echo This will remove YouTube Music Connect from your PC.
echo.
pause

set INSTALL_DIR=%LOCALAPPDATA%\YouTubeMusicConnect
set DESKTOP=%USERPROFILE%\Desktop
set START_MENU=%APPDATA%\Microsoft\Windows\Start Menu\Programs

echo.
echo Removing files...
if exist "%INSTALL_DIR%" rmdir /S /Q "%INSTALL_DIR%"
if exist "%DESKTOP%\YouTube Music Connect.lnk" del "%DESKTOP%\YouTube Music Connect.lnk"
if exist "%START_MENU%\YouTube Music Connect" rmdir /S /Q "%START_MENU%\YouTube Music Connect"

echo.
echo ===============================================
echo   Uninstall Complete!
echo ===============================================
echo.
echo YouTube Music Connect has been removed.
echo.
echo Note: Please manually remove the Chrome extension:
echo 1. Go to chrome://extensions/
echo 2. Find "YouTube Music Connect"
echo 3. Click "Remove"
echo.
pause
