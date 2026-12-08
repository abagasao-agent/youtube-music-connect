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
    echo Would you like to download Node.js now?
    echo.
    echo 1. Yes - Open Node.js download page
    echo 2. No  - Exit installer
    echo.
    choice /C 12 /N /M "Enter your choice (1 or 2): "
    
    if errorlevel 2 (
        echo.
        echo Installation cancelled.
        echo Please install Node.js from https://nodejs.org/ and run this installer again.
        echo.
        echo TIP: You can also run check-requirements.bat to verify all requirements.
        pause
        exit /b 1
    )
    
    if errorlevel 1 (
        echo.
        echo Opening Node.js download page...
        start https://nodejs.org/
        echo.
        echo Please install Node.js and run this installer again.
        pause
        exit /b 1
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
