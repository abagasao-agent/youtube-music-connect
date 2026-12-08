@echo off
echo Starting installer... > install-debug.log
echo Current directory: %CD% >> install-debug.log
echo. >> install-debug.log

SETLOCAL EnableDelayedExpansion
echo SETLOCAL successful >> install-debug.log

title YouTube Music Connect - Installer
color 0A

echo.
echo ===============================================
echo   YouTube Music Connect - Windows Installer
echo   (Debug Mode - Creating log file)
echo ===============================================
echo.

echo Checking for Node.js... >> install-debug.log

REM Check for Node.js
where node >nul 2>nul
set NODE_CHECK=%ERRORLEVEL%
echo Node.js check result: %NODE_CHECK% >> install-debug.log

if %NODE_CHECK% NEQ 0 (
    echo Node.js NOT found >> install-debug.log
    echo [ERROR] Node.js is not installed!
    echo.
    echo Please install Node.js first from: https://nodejs.org/
    echo.
    echo Press any key to open download page...
    pause >nul
    start https://nodejs.org/
    exit /b 1
) else (
    echo Node.js found >> install-debug.log
    
    REM Get version
    for /f "tokens=*" %%i in ('node -v 2^>nul') do set NODE_VERSION=%%i
    echo Node.js version: !NODE_VERSION! >> install-debug.log
    echo [OK] Node.js detected: !NODE_VERSION!
)

echo.
echo All requirements met!
echo.
echo Press any key to start installation...
pause >nul

cls
color 0B
echo.
echo ========================================
echo   Installing YouTube Music Connect
echo ========================================
echo.
echo Starting installation... >> install-debug.log

set INSTALL_DIR=%LOCALAPPDATA%\YouTubeMusicConnect
echo Install directory: !INSTALL_DIR! >> install-debug.log

echo [1/6] Creating installation directory...
if not exist "!INSTALL_DIR!" mkdir "!INSTALL_DIR!"
echo       !INSTALL_DIR!
echo       [OK]
echo Created directory >> install-debug.log
echo.

echo [2/6] Checking for extension files...
echo Checking for extension folder... >> install-debug.log
if not exist "extension" (
    echo ERROR: Extension folder not found! >> install-debug.log
    echo Current directory contents: >> install-debug.log
    dir /B >> install-debug.log
    
    color 0C
    echo [ERROR] Extension folder not found!
    echo.
    echo Current directory: %CD%
    echo.
    echo Files in current directory:
    dir /B
    echo.
    echo Please extract the ZIP file and run install.bat from inside the installer folder.
    echo.
    echo A debug log has been created: install-debug.log
    echo.
    pause
    exit /b 1
)

echo Copying extension files... >> install-debug.log
xcopy /E /I /Y /Q extension "!INSTALL_DIR!\extension" >nul
echo       [OK]
echo Extension copied >> install-debug.log
echo.

echo [3/6] Copying web controller files...
echo Copying web files... >> install-debug.log
xcopy /E /I /Y /Q web "!INSTALL_DIR!\web" >nul
echo       [OK]
echo Web files copied >> install-debug.log
echo.

echo [4/6] Copying server files...
echo Copying server files... >> install-debug.log
xcopy /E /I /Y /Q bin "!INSTALL_DIR!\bin" >nul
echo       [OK]
echo Server files copied >> install-debug.log
echo.

echo [5/6] Creating shortcuts...
echo Creating shortcuts... >> install-debug.log
set DESKTOP=%USERPROFILE%\Desktop
set START_MENU=%APPDATA%\Microsoft\Windows\Start Menu\Programs

REM Create start-server.bat
(
echo @echo off
echo title YouTube Music Connect Server
echo cd /d "!INSTALL_DIR!\bin"
echo node server\index.js
echo pause
) > "!INSTALL_DIR!\start-server.bat"

REM Create desktop shortcut
(
echo Set oWS = WScript.CreateObject^("WScript.Shell"^)
echo sLinkFile = "%DESKTOP%\YouTube Music Connect.lnk"
echo Set oLink = oWS.CreateShortcut^(sLinkFile^)
echo oLink.TargetPath = "!INSTALL_DIR!\start-server.bat"
echo oLink.WorkingDirectory = "!INSTALL_DIR!"
echo oLink.Description = "YouTube Music Connect Server"
echo oLink.Save
) > "%TEMP%\create-shortcut.vbs"
cscript //nologo "%TEMP%\create-shortcut.vbs" >> install-debug.log 2>&1
del "%TEMP%\create-shortcut.vbs"
echo       [OK]
echo Shortcuts created >> install-debug.log
echo.

echo [6/6] Opening extension folder...
echo Opening folders... >> install-debug.log
timeout /t 1 >nul
start chrome://extensions/
explorer "!INSTALL_DIR!\extension"
echo       [OK]
echo Folders opened >> install-debug.log
echo.

color 0A
echo.
echo ============================================================
echo            Installation Complete! 
echo ============================================================
echo.
echo Installation location:
echo   !INSTALL_DIR!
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
echo    - Click "Developer mode" (top right)
echo    - Click "Load unpacked"
echo    - Select: !INSTALL_DIR!\extension
echo.
echo 2. START THE SERVER:
echo    - Double-click "YouTube Music Connect" on your Desktop
echo.
echo 3. OPEN YOUTUBE MUSIC:
echo    - Go to https://music.youtube.com
echo    - Click the extension icon
echo    - Follow the setup wizard
echo.
echo 4. CONNECT YOUR PHONE:
echo    - On phone, go to: http://[your-pc-ip]:3737
echo    - Enter the 6-digit code
echo.
echo ============================================================
echo.
echo Installation completed successfully! >> install-debug.log
echo.
echo Press any key to finish...
pause >nul
echo.
echo You can close this window now.
echo.
timeout /t 3
ENDLOCAL
