@echo off
REM Helper script to download and install Node.js

title Node.js Installer Helper
color 0E

echo.
echo ===============================================
echo   Node.js Installation Helper
echo ===============================================
echo.
echo This script will help you download and install Node.js.
echo.
echo Recommended version: LTS (Long Term Support)
echo Minimum required: v18.0.0
echo.
pause

echo.
echo Opening Node.js download page...
echo.
echo Please:
echo 1. Download the Windows Installer (.msi)
echo 2. Run the installer
echo 3. Follow the installation wizard
echo 4. Use default settings (recommended)
echo 5. Run the YouTube Music Connect installer again
echo.
timeout /t 3 >nul

start https://nodejs.org/en/download/

echo.
echo Node.js download page should now be open in your browser.
echo.
echo After installing Node.js, you may need to restart your terminal
echo or reboot your PC for the changes to take effect.
echo.
pause
