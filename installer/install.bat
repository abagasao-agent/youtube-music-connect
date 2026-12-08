@echo off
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
if %ERRORLEVEL% NEQ 0 (
    color 0C
    echo [ERROR] Node.js is not installed!
    echo.
    echo YouTube Music Connect requires Node.js 18 or higher.
    echo.
    echo Installation Options:
    echo.
    echo 1. Auto-install Node.js (Recommended - uses winget)
    echo 2. Manual download (opens browser)
    echo 3. Cancel installation
    echo.
    choice /C 123 /N /M "Enter your choice (1, 2, or 3): "
    
    if errorlevel 3 (
        echo.
        echo Installation cancelled.
        pause
        exit /b 1
    )
    
    if errorlevel 2 (
        echo.
        echo Opening Node.js download page...
        start https://nodejs.org/
        echo.
        echo Please install Node.js and run this installer again.
        pause
        exit /b 1
    )
    
    if errorlevel 1 (
        echo.
        echo Installing Node.js automatically...
        echo This may take a few minutes.
        echo.
        
        REM Try winget first (Windows 10/11)
        where winget >nul 2>nul
        if %ERRORLEVEL% EQU 0 (
            echo Using Windows Package Manager (winget)...
            echo.
            echo Installing Node.js LTS... This may take 2-3 minutes.
            echo Please wait...
            echo.
            
            REM Run winget with output visible
            winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
            
            if %ERRORLEVEL% EQU 0 (
                color 0A
                echo.
                echo ========================================
                echo   Node.js Installation Complete!
                echo ========================================
                echo.
                echo IMPORTANT: To use Node.js, you must:
                echo 1. Close this window
                echo 2. Open a NEW Command Prompt or PowerShell
                echo 3. Run this installer again
                echo.
                echo The installer will automatically restart in 5 seconds...
                echo Press any key to restart now, or close to restart manually.
                echo.
                
                REM Wait 5 seconds then try to restart installer
                timeout /t 5
                
                REM Try to restart the installer
                echo Restarting installer...
                start "" "%~f0"
                exit /b 0
            ) else (
                color 0E
                echo.
                echo ========================================
                echo   Installation Issue
                echo ========================================
                echo.
                echo Winget installation did not complete successfully.
                echo.
                echo Possible reasons:
                echo - Node.js is already installed (check: node --version)
                echo - Network connection issue
                echo - Windows Package Manager needs update
                echo.
                echo Please try:
                echo 1. Close this window
                echo 2. Open PowerShell as Administrator
                echo 3. Run: winget install OpenJS.NodeJS.LTS
                echo.
                echo Or install manually from: https://nodejs.org/
                echo.
                pause
                exit /b 1
            )
        ) else (
            REM Fallback: Download and run MSI installer
            echo Downloading Node.js installer...
            echo.
            
            set NODE_INSTALLER=%TEMP%\node-installer.msi
            
            REM Download latest LTS using PowerShell
            powershell -Command "& {Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.11.0/node-v20.11.0-x64.msi' -OutFile '%NODE_INSTALLER%'}"
            
            if exist "%NODE_INSTALLER%" (
                echo.
                echo Running Node.js installer...
                echo Please follow the installation wizard.
                echo.
                
                REM Run MSI installer (will show UI)
                msiexec /i "%NODE_INSTALLER%" /passive
                
                echo.
                echo Installation completed!
                echo.
                echo Please close this window and run the YouTube Music Connect installer again.
                echo Node.js will be available in a fresh command prompt.
                echo.
                
                REM Cleanup
                del "%NODE_INSTALLER%" 2>nul
                
                pause
                exit /b 0
            ) else (
                color 0C
                echo.
                echo [ERROR] Failed to download Node.js installer.
                echo.
                echo Please install manually from: https://nodejs.org/
                echo.
                pause
                exit /b 1
            )
        )
    )
)

REM Check Node.js version
for /f "tokens=*" %%i in ('node -v') do set NODE_VERSION=%%i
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
    echo The installer will continue, but you may encounter issues.
    echo Consider updating Node.js from https://nodejs.org/
    echo.
    pause
)

echo.
echo All requirements met!
color 0A
echo.
pause

set INSTALL_DIR=%LOCALAPPDATA%\YouTubeMusicConnect

echo.
echo Creating installation directory...
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"

echo Copying files...
xcopy /E /I /Y extension "%INSTALL_DIR%\extension" > nul
xcopy /E /I /Y web "%INSTALL_DIR%\web" > nul
xcopy /E /I /Y bin "%INSTALL_DIR%\bin" > nul

echo.
echo Installing server dependencies...
echo This may take 1-2 minutes. Please wait...
cd /d "%INSTALL_DIR%\bin"
call npm install --omit=dev --quiet
if %ERRORLEVEL% NEQ 0 (
    color 0E
    echo.
    echo [WARNING] Failed to install dependencies automatically.
    echo Please run manually: cd "%INSTALL_DIR%\bin" ^&^& npm install
    echo.
    pause
) else (
    echo Dependencies installed successfully!
)

echo.
echo Creating shortcuts...
set DESKTOP=%USERPROFILE%\Desktop
set START_MENU=%APPDATA%\Microsoft\Windows\Start Menu\Programs

:: Create start-server.bat
(
echo @echo off
echo title YouTube Music Connect Server
echo cd /d "%INSTALL_DIR%\bin"
echo node server\index.js
echo pause
) > "%INSTALL_DIR%\start-server.bat"

:: Create desktop shortcut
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

:: Create start menu shortcut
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

:: Create README shortcut
copy README.txt "%INSTALL_DIR%\" > nul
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

:: Open Chrome extensions page
echo.
echo ===============================================
echo   Installation Complete!
echo ===============================================
echo.
echo Installation location: %INSTALL_DIR%
echo.
echo Desktop shortcut created: YouTube Music Connect
echo.
echo NEXT STEPS:
echo 1. Install the Chrome extension from:
echo    %INSTALL_DIR%\extension
echo.
echo 2. Run "YouTube Music Connect" from your desktop
echo.
echo 3. Follow the README for setup instructions
echo.
echo Opening Chrome extensions page...
echo.
timeout /t 3 > nul
start chrome://extensions/
explorer "%INSTALL_DIR%"

echo.
echo Press any key to exit...
pause > nul
