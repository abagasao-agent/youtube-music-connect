const fs = require('fs');
const path = require('path');

console.log('Creating Windows installer package...\n');

// Create installer directory structure
const installerDir = 'installer';
const dirs = [
  installerDir,
  path.join(installerDir, 'extension'),
  path.join(installerDir, 'web'),
  path.join(installerDir, 'bin')
];

dirs.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Copy extension files
console.log('📦 Copying Chrome extension...');
copyRecursive('extension-dist', path.join(installerDir, 'extension'));

// Copy web files  
console.log('📦 Copying web controller...');
copyRecursive('web-dist', path.join(installerDir, 'web'));

// Copy helper scripts
console.log('📦 Copying helper scripts...');
const helperScripts = [
  'installer-scripts/check-requirements.bat',
  'installer-scripts/download-node.bat'
];

helperScripts.forEach(script => {
  if (fs.existsSync(script)) {
    fs.copyFileSync(script, path.join(installerDir, path.basename(script)));
    console.log(`  Copied ${path.basename(script)}`);
  }
});

// Copy server build
console.log('📦 Copying server...');
copyRecursive('dist/server', path.join(installerDir, 'bin', 'server'));

// Create package.json for server dependencies
console.log('📦 Creating server package.json...');
const serverPackageJson = {
  "name": "youtube-music-connect-server",
  "version": "1.0.0",
  "description": "YouTube Music Connect - Relay Server",
  "dependencies": {
    "cors": "^2.8.5",
    "express": "^4.18.2",
    "nanoid": "^3.3.7",
    "socket.io": "^4.7.2"
  }
};
fs.writeFileSync(
  path.join(installerDir, 'bin', 'package.json'),
  JSON.stringify(serverPackageJson, null, 2)
);
console.log('  Created package.json');

// Create install.bat
console.log('📝 Creating install.bat...');
const installBat = `@echo off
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
            
            set NODE_INSTALLER=%TEMP%\\node-installer.msi
            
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

set INSTALL_DIR=%LOCALAPPDATA%\\YouTubeMusicConnect

echo.
echo Creating installation directory...
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"

echo Copying files...
xcopy /E /I /Y extension "%INSTALL_DIR%\\extension" > nul
xcopy /E /I /Y web "%INSTALL_DIR%\\web" > nul
xcopy /E /I /Y bin "%INSTALL_DIR%\\bin" > nul

echo.
echo Installing server dependencies...
echo This may take 1-2 minutes. Please wait...
cd /d "%INSTALL_DIR%\\bin"
call npm install --omit=dev --quiet
if %ERRORLEVEL% NEQ 0 (
    color 0E
    echo.
    echo [WARNING] Failed to install dependencies automatically.
    echo Please run manually: cd "%INSTALL_DIR%\\bin" ^&^& npm install
    echo.
    pause
) else (
    echo Dependencies installed successfully!
)

echo.
echo Creating shortcuts...
set DESKTOP=%USERPROFILE%\\Desktop
set START_MENU=%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs

:: Create start-server.bat
(
echo @echo off
echo title YouTube Music Connect Server
echo cd /d "%INSTALL_DIR%\\bin"
echo node server\\index.js
echo pause
) > "%INSTALL_DIR%\\start-server.bat"

:: Create desktop shortcut
(
echo Set oWS = WScript.CreateObject^("WScript.Shell"^)
echo sLinkFile = "%DESKTOP%\\YouTube Music Connect.lnk"
echo Set oLink = oWS.CreateShortcut^(sLinkFile^)
echo oLink.TargetPath = "%INSTALL_DIR%\\start-server.bat"
echo oLink.WorkingDirectory = "%INSTALL_DIR%"
echo oLink.Description = "YouTube Music Connect Server"
echo oLink.Save
) > "%TEMP%\\create-shortcut.vbs"
cscript //nologo "%TEMP%\\create-shortcut.vbs"
del "%TEMP%\\create-shortcut.vbs"

:: Create start menu shortcut
if not exist "%START_MENU%\\YouTube Music Connect" mkdir "%START_MENU%\\YouTube Music Connect"
(
echo Set oWS = WScript.CreateObject^("WScript.Shell"^)
echo sLinkFile = "%START_MENU%\\YouTube Music Connect\\Start Server.lnk"
echo Set oLink = oWS.CreateShortcut^(sLinkFile^)
echo oLink.TargetPath = "%INSTALL_DIR%\\start-server.bat"
echo oLink.WorkingDirectory = "%INSTALL_DIR%"
echo oLink.Description = "Start YouTube Music Connect Server"
echo oLink.Save
) > "%TEMP%\\create-shortcut2.vbs"
cscript //nologo "%TEMP%\\create-shortcut2.vbs"
del "%TEMP%\\create-shortcut2.vbs"

:: Create README shortcut
copy README.txt "%INSTALL_DIR%\\" > nul
(
echo Set oWS = WScript.CreateObject^("WScript.Shell"^)
echo sLinkFile = "%START_MENU%\\YouTube Music Connect\\Setup Instructions.lnk"
echo Set oLink = oWS.CreateShortcut^(sLinkFile^)
echo oLink.TargetPath = "%INSTALL_DIR%\\README.txt"
echo oLink.WorkingDirectory = "%INSTALL_DIR%"
echo oLink.Save
) > "%TEMP%\\create-shortcut3.vbs"
cscript //nologo "%TEMP%\\create-shortcut3.vbs"
del "%TEMP%\\create-shortcut3.vbs"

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
echo    %INSTALL_DIR%\\extension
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
`;

fs.writeFileSync(path.join(installerDir, 'install.bat'), installBat);

// Create README.txt for installer
console.log('📝 Creating README.txt...');
const readmeTxt = `YouTube Music Connect - Setup Instructions
==========================================

Installation Complete!

STEP 1: Install Chrome Extension
---------------------------------
1. Open Chrome and go to: chrome://extensions/
2. Enable "Developer mode" (toggle in top-right)
3. Click "Load unpacked"
4. Select folder: ${path.resolve(path.join(installerDir, 'extension'))}

STEP 2: Configure Extension
----------------------------
Before using with your phone, you need to update the extension:

1. Find your PC's IP address:
   - Press Win+R, type "cmd", press Enter
   - Type: ipconfig
   - Look for "IPv4 Address" (e.g., 192.168.1.100)

2. Open: extension/background.js
3. Find line 3: const SERVER_URL = 'http://localhost:3737';
4. Change to: const SERVER_URL = 'http://YOUR-IP:3737';
   (Replace YOUR-IP with your actual IP address)
5. Save the file
6. Go to chrome://extensions/ and click the refresh icon on YouTube Music Connect

STEP 3: Start Server
---------------------
1. Double-click "YouTube Music Connect" on your desktop
   OR
   Run from Start Menu: YouTube Music Connect > Start Server

2. You should see: "Server running on http://localhost:3737"

3. Click the extension icon in Chrome to see your 6-digit pairing code

STEP 4: Connect from Phone
---------------------------
1. Make sure your phone is on the same WiFi as your PC
2. Open your phone's browser
3. Go to: http://YOUR-PC-IP:3737 (use the IP from Step 2)
4. Enter the 6-digit code from the Chrome extension
5. Open YouTube Music on your PC and play a song
6. Control it from your phone!

TROUBLESHOOTING
---------------

Phone can't connect?
- Check both devices are on same WiFi
- Allow port 3737 through Windows Firewall:
  Windows Security > Firewall > Advanced > Inbound Rules > New Rule
  Port > TCP > 3737 > Allow

Extension shows "Not connected"?
- Make sure server is running
- Check you updated the SERVER_URL in background.js
- Reload the extension

For more help, visit: https://github.com/your-repo

Installation Directory: %LOCALAPPDATA%\\YouTubeMusicConnect
`;

fs.writeFileSync(path.join(installerDir, 'README.txt'), readmeTxt);

// Create uninstall.bat
console.log('📝 Creating uninstall.bat...');
const uninstallBat = `@echo off
title YouTube Music Connect - Uninstaller

echo.
echo ===============================================
echo   YouTube Music Connect - Uninstaller
echo ===============================================
echo.
echo This will remove YouTube Music Connect from your PC.
echo.
pause

set INSTALL_DIR=%LOCALAPPDATA%\\YouTubeMusicConnect
set DESKTOP=%USERPROFILE%\\Desktop
set START_MENU=%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs

echo.
echo Removing files...
if exist "%INSTALL_DIR%" rmdir /S /Q "%INSTALL_DIR%"
if exist "%DESKTOP%\\YouTube Music Connect.lnk" del "%DESKTOP%\\YouTube Music Connect.lnk"
if exist "%START_MENU%\\YouTube Music Connect" rmdir /S /Q "%START_MENU%\\YouTube Music Connect"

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
`;

fs.writeFileSync(path.join(installerDir, 'uninstall.bat'), uninstallBat);

console.log('\n✅ Windows installer package created successfully!\n');
console.log('📂 Location: ./installer/\n');
console.log('📋 Contents:');
console.log('   - install.bat       (Run this to install)');
console.log('   - uninstall.bat     (Run this to uninstall)');
console.log('   - README.txt        (Setup instructions)');
console.log('   - extension/        (Chrome extension files)');
console.log('   - web/              (Web controller)');
console.log('   - bin/              (Server files)\n');
console.log('🎯 To create a distributable package:');
console.log('   1. Right-click the "installer" folder');
console.log('   2. Send to > Compressed (zipped) folder');
console.log('   3. Share: YouTubeMusicConnect-Windows-Installer.zip\n');

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`Warning: ${src} does not exist`);
    return;
  }
  
  if (fs.statSync(src).isDirectory()) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    fs.readdirSync(src).forEach(item => {
      copyRecursive(path.join(src, item), path.join(dest, item));
    });
  } else {
    fs.copyFileSync(src, dest);
  }
}
