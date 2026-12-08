@echo off
title Push to GitHub
color 0A

echo.
echo ========================================
echo   Push YouTube Music Connect to GitHub
echo ========================================
echo.

REM Check if Git is installed
where git >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    color 0C
    echo [ERROR] Git is not installed!
    echo.
    echo Please install Git for Windows from:
    echo https://git-scm.com/download/win
    echo.
    pause
    exit /b 1
)

echo [OK] Git is installed
echo.

echo Adding GitHub remote...
git remote add github https://github.com/abagasao-agent/youtube-music-connect.git
if %ERRORLEVEL% NEQ 0 (
    echo Remote 'github' might already exist, that's OK!
)

echo.
echo Pushing to GitHub...
echo You may be prompted for GitHub credentials.
echo.
git push github main

if %ERRORLEVEL% EQU 0 (
    echo.
    echo [SUCCESS] Code pushed to GitHub!
    echo.
    echo Creating version tag...
    git tag -a v1.0.0 -m "Initial release - YouTube Music Connect"
    git push github v1.0.0
    
    echo.
    color 0A
    echo ========================================
    echo   SUCCESS! Repository is now on GitHub
    echo ========================================
    echo.
    echo View it at:
    echo https://github.com/abagasao-agent/youtube-music-connect
    echo.
) else (
    color 0C
    echo.
    echo [ERROR] Failed to push to GitHub
    echo.
    echo Make sure you have access to the repository.
    echo You may need to authenticate with GitHub.
    echo.
)

pause
