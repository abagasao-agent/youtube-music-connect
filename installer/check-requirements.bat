@echo off
REM Quick requirements checker - can be run standalone

title YouTube Music Connect - Requirements Check
color 0F

echo.
echo ===============================================
echo   YouTube Music Connect - Requirements Check
echo ===============================================
echo.

REM Check Node.js
echo [1/3] Checking for Node.js...
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo   [X] Node.js NOT FOUND
    echo.
    echo   Required: Node.js 18 or higher
    echo   Download: https://nodejs.org/
    set /a MISSING+=1
) else (
    for /f "tokens=*" %%i in ('node -v') do set NODE_VERSION=%%i
    echo   [OK] Node.js found: %NODE_VERSION%
    
    REM Check version
    set NODE_MAJOR=%NODE_VERSION:~1%
    for /f "delims=." %%a in ("%NODE_MAJOR%") do set NODE_MAJOR=%%a
    
    if %NODE_MAJOR% LSS 18 (
        echo   [!] Warning: Version is older than v18
        set /a WARNINGS+=1
    )
)

echo.

REM Check Chrome
echo [2/3] Checking for Chrome...
set CHROME_FOUND=0

REM Check common Chrome paths
if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    set CHROME_FOUND=1
)
if exist "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" (
    set CHROME_FOUND=1
)
if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" (
    set CHROME_FOUND=1
)

if %CHROME_FOUND% EQU 1 (
    echo   [OK] Chrome found
) else (
    echo   [!] Chrome not found in common locations
    echo   Required: Google Chrome or Chromium-based browser
    echo   Download: https://www.google.com/chrome/
    set /a WARNINGS+=1
)

echo.

REM Check network connectivity
echo [3/3] Checking network connectivity...
ping -n 1 8.8.8.8 >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo   [!] No network connection detected
    echo   Required for phone to connect to PC
    set /a WARNINGS+=1
) else (
    echo   [OK] Network connection available
)

echo.
echo ===============================================
echo   Summary
echo ===============================================

if defined MISSING (
    echo.
    echo [X] MISSING REQUIREMENTS: %MISSING%
    echo.
    echo Installation cannot proceed without required software.
    echo Please install the missing requirements and try again.
    echo.
) else if defined WARNINGS (
    echo.
    echo [!] WARNINGS: %WARNINGS%
    echo.
    echo Installation can proceed, but you may encounter issues.
    echo.
) else (
    echo.
    echo [OK] All requirements met!
    echo You are ready to install YouTube Music Connect.
    echo.
)

pause
