@echo off
SETLOCAL EnableDelayedExpansion
title YouTube Music Connect - Installer
color 0A

echo.
echo ===============================================
echo   YouTube Music Connect - Windows Installer
echo ===============================================
echo.

REM Check for Node.js
echo Checking requirements...
echo.

where node >nul 2>nul
if errorlevel 1 goto NO_NODEJS

REM Node.js is installed, check version
for /f "tokens=*" %%i in ('node -v 2^>nul') do set NODE_VERSION=%%i
echo [OK] Node.js detected: %NODE_VERSION%

REM Extract major version
set NODE_MAJOR=%NODE_VERSION:~1%
for /f "delims=." %%a in ("%NODE_MAJOR%") do set NODE_MAJOR=%%a

if %NODE_MAJOR% LSS 18 (
    color 0E
    echo.
    echo [WARNING] Node.js version is older than v18
    echo Current version: %NODE_VERSION%
    echo Recommended: v18 or higher
    echo.
    echo Installation will continue, but you may encounter issues.
    echo.
    pause
)

echo.
echo All requirements met!
color 0A
echo.
goto INSTALL_APP

:NO_NODEJS
color 0C
echo [ERROR] Node.js is not installed!
echo.
echo YouTube Music Connect requires Node.js 18 or higher.
echo.
echo Installation Options:
echo.
echo 1. Auto-install Node.js (uses winget - Windows 10/11)
echo 2. Manual download (opens browser)
echo 3. Cancel installation
echo.

choice /C 123 /N /M "Enter your choice (1, 2, or 3): "
set CHOICE_RESULT=%ERRORLEVEL%

if %CHOICE_RESULT%==3 goto CANCEL
if %CHOICE_RESULT%==2 goto MANUAL
if %CHOICE_RESULT%==1 goto AUTO_INSTALL

:CANCEL
echo.
echo Installation cancelled.
pause
exit /b 1

:MANUAL
echo.
echo Opening Node.js download page...
start https://nodejs.org/
echo.
echo Please install Node.js and run this installer again.
pause
exit /b 1

:AUTO_INSTALL
echo.
echo ===============================================
echo   Auto-Installing Node.js
echo ===============================================
echo.

REM Check if winget is available
where winget >nul 2>nul
if errorlevel 1 goto WINGET_NOT_FOUND

echo [OK] Windows Package Manager (winget) found
echo.
echo Installing Node.js LTS...
echo This will take 2-3 minutes. Please wait...
echo.
echo ===============================================
echo.

REM Run winget install
winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements

set WINGET_RESULT=%ERRORLEVEL%
echo.
echo ===============================================
echo.

if %WINGET_RESULT%==0 goto INSTALL_SUCCESS

REM Installation failed
color 0E
echo [WARNING] Installation completed with errors (code: %WINGET_RESULT%)
echo.
echo Possible issues:
echo - Node.js may already be installed
echo - Requires Administrator rights
echo - Network connection problem
echo.
echo Please check if Node.js is installed:
echo   Open a new Command Prompt and type: node --version
echo.
echo If not installed, try manually:
echo   1. Right-click this file
echo   2. Select "Run as administrator"
echo.
echo Or install from: https://nodejs.org/
echo.
pause
exit /b 1

:INSTALL_SUCCESS
color 0A
echo.
echo ========================================
echo   Node.js Installation Complete!
echo ========================================
echo.
echo SUCCESS! Node.js has been installed.
echo.
echo IMPORTANT NEXT STEPS:
echo 1. CLOSE this window
echo 2. Open a NEW Command Prompt or PowerShell
echo 3. Run this installer again
echo.
echo (The PATH must be refreshed in a new terminal)
echo.
echo Auto-restarting in 5 seconds...
timeout /t 5 >nul

REM Try to restart installer
echo Attempting to restart installer...
start "" "%~f0"
exit /b 0

:WINGET_NOT_FOUND
color 0E
echo [ERROR] Windows Package Manager (winget) not found!
echo.
echo Winget is not available on this system.
echo.
echo Options:
echo 1. Update Windows (Settings > Update ^& Security)
echo 2. Install from Microsoft Store: "App Installer"
echo 3. Install Node.js manually from: https://nodejs.org/
echo.
echo Attempting fallback: Downloading Node.js installer...
echo.
goto DOWNLOAD_INSTALLER

:DOWNLOAD_INSTALLER
set NODE_INSTALLER=%TEMP%\node-installer.msi
echo Downloading Node.js v20.11.0 LTS...
echo.

powershell -Command "Write-Host 'Downloading...'; try { Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.11.0/node-v20.11.0-x64.msi' -OutFile '%NODE_INSTALLER%'; Write-Host 'Download complete!' } catch { Write-Host 'Download failed!'; exit 1 }"

if errorlevel 1 goto DOWNLOAD_FAILED

if not exist "%NODE_INSTALLER%" goto DOWNLOAD_FAILED

echo.
echo Download successful!
echo.
echo Running Node.js installer...
echo Please follow the installation wizard.
echo.

REM Run MSI with UI
msiexec /i "%NODE_INSTALLER%" /qb

echo.
echo Installation wizard completed!
echo.
echo Please CLOSE this window and run the installer again.
echo Node.js will be available in a new Command Prompt.
echo.
pause
del "%NODE_INSTALLER%" 2>nul
exit /b 0

:DOWNLOAD_FAILED
color 0C
echo.
echo [ERROR] Failed to download Node.js installer.
echo.
echo Please install Node.js manually:
echo 1. Visit: https://nodejs.org/
echo 2. Download the Windows Installer (.msi)
echo 3. Run the installer
echo 4. Run this installer again
echo.
pause
exit /b 1

:INSTALL_APP
cls
color 0B
echo.
echo ========================================
echo   Installing YouTube Music Connect
echo ========================================
echo.

set INSTALL_DIR=%LOCALAPPDATA%\YouTubeMusicConnect

echo [1/6] Creating installation directory...
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"
echo       %INSTALL_DIR%
echo       [OK]
echo.

echo [2/6] Copying extension files...
if not exist "extension" (
    color 0C
    echo [ERROR] Extension folder not found!
    echo Please run this installer from the extracted folder.
    pause
    exit /b 1
)
xcopy /E /I /Y /Q extension "%INSTALL_DIR%\extension" >nul
echo       [OK]
echo.

echo [3/6] Copying web controller files...
xcopy /E /I /Y /Q web "%INSTALL_DIR%\web" >nul
echo       [OK]
echo.

echo [4/6] Copying server files...
xcopy /E /I /Y /Q bin "%INSTALL_DIR%\bin" >nul
echo       [OK]
echo.

echo [5/6] Creating shortcuts...
set DESKTOP=%USERPROFILE%\Desktop
set START_MENU=%APPDATA%\Microsoft\Windows\Start Menu\Programs

REM Create start-server.bat
(
echo @echo off
echo title YouTube Music Connect Server
echo cd /d "%INSTALL_DIR%\bin"
echo node server\index.js
echo pause
) > "%INSTALL_DIR%\start-server.bat"

REM Create desktop shortcut
(
echo Set oWS = WScript.CreateObject^("WScript.Shell"^)
echo sLinkFile = "%DESKTOP%\YouTube Music Connect.lnk"
echo Set oLink = oWS.CreateShortcut^(sLinkFile^)
echo oLink.TargetPath = "%INSTALL_DIR%\start-server.bat"
echo oLink.WorkingDirectory = "%INSTALL_DIR%"
echo oLink.Description = "YouTube Music Connect Server"
echo oLink.Save
) > "%TEMP%\create-shortcut.vbs"
cscript //nologo "%TEMP%\create-shortcut.vbs"
del "%TEMP%\create-shortcut.vbs"

REM Create start menu shortcut
if not exist "%START_MENU%\YouTube Music Connect" mkdir "%START_MENU%\YouTube Music Connect"
(
echo Set oWS = WScript.CreateObject^("WScript.Shell"^)
echo sLinkFile = "%START_MENU%\YouTube Music Connect\Start Server.lnk"
echo Set oLink = oWS.CreateShortcut^(sLinkFile^)
echo oLink.TargetPath = "%INSTALL_DIR%\start-server.bat"
echo oLink.WorkingDirectory = "%INSTALL_DIR%"
echo oLink.Description = "Start YouTube Music Connect Server"
echo oLink.Save
) > "%TEMP%\create-shortcut2.vbs"
cscript //nologo "%TEMP%\create-shortcut2.vbs"
del "%TEMP%\create-shortcut2.vbs"

REM Copy README
copy README.txt "%INSTALL_DIR%\" >nul 2>nul

REM Create README shortcut
(
echo Set oWS = WScript.CreateObject^("WScript.Shell"^)
echo sLinkFile = "%START_MENU%\YouTube Music Connect\Setup Instructions.lnk"
echo Set oLink = oWS.CreateShortcut^(sLinkFile^)
echo oLink.TargetPath = "%INSTALL_DIR%\README.txt"
echo oLink.WorkingDirectory = "%INSTALL_DIR%"
echo oLink.Save
) > "%TEMP%\create-shortcut3.vbs"
cscript //nologo "%TEMP%\create-shortcut3.vbs"
del "%TEMP%\create-shortcut3.vbs"
echo       [OK]
echo.

echo [6/6] Opening extension folder...
timeout /t 1 >nul
start chrome://extensions/
explorer "%INSTALL_DIR%\extension"
echo       [OK]
echo.

color 0A
echo.
echo ============================================================
echo            Installation Complete! 
echo ============================================================
echo.
echo Installation location:
echo   %INSTALL_DIR%
echo.
echo Desktop shortcut created:
echo   YouTube Music Connect.lnk
echo.
echo ============================================================
echo                    NEXT STEPS
echo ============================================================
echo.
echo 1. LOAD CHROME EXTENSION:
echo    - Chrome Extensions page should be open
echo    - Click "Load unpacked"
echo    - Select folder: %INSTALL_DIR%\extension
echo.
echo 2. START THE SERVER:
echo    - Double-click "YouTube Music Connect" on your Desktop
echo    - OR run from Start Menu
echo.
echo 3. OPEN YOUTUBE MUSIC:
echo    - Go to https://music.youtube.com
echo    - Click the extension icon
echo    - Follow the setup wizard
echo.
echo 4. CONNECT YOUR PHONE:
echo    - On your phone browser, go to: http://[your-pc-ip]:3737
echo    - Enter the 6-digit code from the extension
echo.
echo ============================================================
echo.
echo Press any key to finish installation...
pause >nul
echo.
echo Installation completed successfully!
echo You can now close this window.
echo.
timeout /t 3
ENDLOCAL
