# YouTube Music Connect - uninstaller. Windows PowerShell 5.1+, ASCII-only.
[CmdletBinding()]
param(
    [string]$InstallDir,
    [switch]$Unattended
)

$ErrorActionPreference = 'Stop'
$AppName = 'YouTube Music Connect'
$OnWindows = [Environment]::OSVersion.Platform -eq 'Win32NT'

if (-not $InstallDir) {
    $InstallDir = Join-Path $env:LOCALAPPDATA 'YouTubeMusicConnect'
}

Write-Host ''
Write-Host "  $AppName - Uninstall" -ForegroundColor White
Write-Host "  This removes the app from $InstallDir"
Write-Host ''
if (-not $Unattended) {
    $answer = Read-Host '  Continue? [y/N]'
    if ($answer -notmatch '^(y|yes)$') {
        Write-Host '  Nothing was changed.'
        exit 0
    }
}

try {
    # The uninstaller itself may live in $InstallDir; step out so the folder can be deleted.
    Set-Location ([IO.Path]::GetTempPath())

    if ($OnWindows) {
        $pattern = [regex]::Escape((Join-Path $InstallDir 'server'))
        Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
            Where-Object { $_.CommandLine -match $pattern } |
            ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
        Write-Host '  Stopped the server (if it was running).'

        $links = @(
            (Join-Path ([Environment]::GetFolderPath('Desktop')) "$AppName.lnk"),
            (Join-Path ([Environment]::GetFolderPath('Startup')) "$AppName.lnk"),
            (Join-Path ([Environment]::GetFolderPath('Programs')) $AppName)
        )
        foreach ($link in $links) {
            if (Test-Path $link) { Remove-Item -Recurse -Force $link }
        }
        Write-Host '  Removed shortcuts.'

        & netsh advfirewall firewall show rule name="$AppName" > $null 2>&1
        if ($LASTEXITCODE -eq 0) {
            try {
                Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', "netsh advfirewall firewall delete rule name=`"$AppName`"" -Verb RunAs -Wait -WindowStyle Hidden
                Write-Host '  Removed the firewall rule.'
            } catch {
                Write-Host "  The firewall rule '$AppName' was left in place (permission declined)." -ForegroundColor Yellow
            }
        }
    }

    # Give Windows a moment to release files held by the stopped server.
    Start-Sleep -Milliseconds 500
    if (Test-Path $InstallDir) { Remove-Item -Recurse -Force $InstallDir }
    Write-Host '  Removed app files.'

    Write-Host ''
    Write-Host '  Done. To finish, remove the extension in Chrome:' -ForegroundColor Green
    Write-Host '  open chrome://extensions and click Remove on YouTube Music Connect.'
    Write-Host ''
    if (-not $Unattended) { Read-Host '  Press Enter to close this window' | Out-Null }
    exit 0
} catch {
    Write-Host ''
    Write-Host "  Uninstall failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ''
    if (-not $Unattended) { Read-Host '  Press Enter to close this window' | Out-Null }
    exit 1
}
