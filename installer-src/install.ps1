# YouTube Music Connect - Windows installer.
# Runs on Windows PowerShell 5.1+. Keep this file ASCII-only: 5.1 reads BOM-less scripts as ANSI.
[CmdletBinding()]
param(
    [string]$InstallDir,
    # Answer every question with its default and never wait for a key press.
    [switch]$Unattended,
    [switch]$SkipFirewall,
    [switch]$NoLaunch
)

$ErrorActionPreference = 'Stop'
# Windows PowerShell 5.1 redraws its progress bar per chunk, which makes downloads crawl.
$ProgressPreference = 'SilentlyContinue'

$AppName = 'YouTube Music Connect'
$Port = 3737
$MinNodeMajor = 18
$FallbackNodeVersion = '22.12.0'
$OnWindows = [Environment]::OSVersion.Platform -eq 'Win32NT'
$PayloadDir = Join-Path $PSScriptRoot 'app'

if (-not $InstallDir) {
    $InstallDir = Join-Path $env:LOCALAPPDATA 'YouTubeMusicConnect'
}

$script:Warnings = New-Object System.Collections.Generic.List[string]
$script:StepNumber = 0
$TotalSteps = 7

function Write-Step([string]$Text) {
    $script:StepNumber++
    Write-Host ''
    Write-Host ("[{0}/{1}] {2}" -f $script:StepNumber, $TotalSteps, $Text) -ForegroundColor Cyan
}
function Write-Ok([string]$Text) { Write-Host "      OK   $Text" -ForegroundColor Green }
function Write-Info([string]$Text) { Write-Host "           $Text" }
function Write-Warn([string]$Text) {
    Write-Host "      WARN $Text" -ForegroundColor Yellow
    $script:Warnings.Add($Text)
}

function Read-YesNo([string]$Question, [bool]$Default = $true) {
    if ($Unattended) { return $Default }
    $hint = if ($Default) { '[Y/n]' } else { '[y/N]' }
    while ($true) {
        $answer = Read-Host "      $Question $hint"
        if ([string]::IsNullOrWhiteSpace($answer)) { return $Default }
        switch -Regex ($answer.Trim()) {
            '^(y|yes)$' { return $true }
            '^(n|no)$' { return $false }
        }
    }
}

function Get-NodeMajor([string]$NodeExe) {
    try {
        $version = (& $NodeExe -v 2>$null | Select-Object -First 1)
        if ($version -match '^v(\d+)\.') { return [int]$Matches[1] }
    } catch { }
    return 0
}

function Enable-Tls12 {
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    } catch { }
}

function Get-NodeArch {
    $arch = $env:PROCESSOR_ARCHITEW6432
    if (-not $arch) { $arch = $env:PROCESSOR_ARCHITECTURE }
    if ($arch -eq 'ARM64') { return 'arm64' }
    return 'x64'
}

function Install-PortableNode([string]$RuntimeDir) {
    Enable-Tls12
    $arch = Get-NodeArch
    $version = $FallbackNodeVersion
    try {
        $index = Invoke-RestMethod -UseBasicParsing -Uri 'https://nodejs.org/dist/index.json' -TimeoutSec 30
        $lts = $index | Where-Object { $_.lts -and ($_.files -contains "win-$arch-zip") } | Select-Object -First 1
        if ($lts) { $version = $lts.version.TrimStart('v') }
    } catch {
        Write-Info "Could not look up the latest Node.js LTS version; using $FallbackNodeVersion."
    }

    $name = "node-v$version-win-$arch"
    $baseUrl = "https://nodejs.org/dist/v$version"
    $tempRoot = Join-Path ([IO.Path]::GetTempPath()) ("ytmc-node-" + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null
    $zipPath = Join-Path $tempRoot "$name.zip"

    try {
        Write-Info "Downloading Node.js $version (about 30 MB)... this can take a minute."
        Invoke-WebRequest -UseBasicParsing -Uri "$baseUrl/$name.zip" -OutFile $zipPath -TimeoutSec 600

        $sums = (Invoke-WebRequest -UseBasicParsing -Uri "$baseUrl/SHASUMS256.txt" -TimeoutSec 60).Content
        $expected = ($sums -split "`n" | Where-Object { $_ -match "\s$([regex]::Escape("$name.zip"))\s*$" } | Select-Object -First 1)
        if (-not $expected) { throw "Checksum for $name.zip was not published." }
        $expectedHash = ($expected -split '\s+')[0].ToLowerInvariant()
        $actualHash = (Get-FileHash -Algorithm SHA256 -Path $zipPath).Hash.ToLowerInvariant()
        if ($expectedHash -ne $actualHash) { throw 'The Node.js download is corrupted (checksum mismatch). Please run the installer again.' }
        Write-Info 'Download verified.'

        Write-Info 'Unpacking...'
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [IO.Compression.ZipFile]::ExtractToDirectory($zipPath, $tempRoot)

        if (Test-Path $RuntimeDir) { Remove-Item -Recurse -Force $RuntimeDir }
        Move-Item -Path (Join-Path $tempRoot $name) -Destination $RuntimeDir
    } finally {
        Remove-Item -Recurse -Force $tempRoot -ErrorAction SilentlyContinue
    }

    $nodeExe = Join-Path $RuntimeDir 'node.exe'
    if (-not (Test-Path $nodeExe)) { throw 'Node.js was downloaded but node.exe is missing.' }
    return $version
}

function Stop-RunningServer {
    if (-not $OnWindows) { return }
    try {
        $pattern = [regex]::Escape((Join-Path $InstallDir 'server'))
        Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
            Where-Object { $_.CommandLine -match $pattern } |
            ForEach-Object {
                Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
                Write-Info 'Stopped the running server so it can be updated.'
            }
    } catch { }
}

function Write-CrlfFile([string]$Path, [string[]]$Lines) {
    [IO.File]::WriteAllText($Path, (($Lines -join "`r`n") + "`r`n"), [Text.Encoding]::ASCII)
}

function New-Shortcut([string]$Path, [string]$Target, [string]$Description, [int]$WindowStyle = 1) {
    $shell = New-Object -ComObject WScript.Shell
    $link = $shell.CreateShortcut($Path)
    $link.TargetPath = $Target
    $link.WorkingDirectory = $InstallDir
    $link.Description = $Description
    $link.WindowStyle = $WindowStyle
    $iconPath = Join-Path $InstallDir 'app.ico'
    if (Test-Path $iconPath) { $link.IconLocation = $iconPath }
    $link.Save()
}

function Test-IsAdmin {
    if (-not $OnWindows) { return $false }
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    return (New-Object Security.Principal.WindowsPrincipal $identity).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Wait-ForServer([int]$TimeoutSeconds = 20) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            return Invoke-RestMethod -UseBasicParsing -Uri "http://127.0.0.1:$Port/api/info" -TimeoutSec 2
        } catch {
            Start-Sleep -Milliseconds 500
        }
    }
    return $null
}

function Find-Chrome {
    $candidates = @(
        (Join-Path ${env:ProgramFiles} 'Google\Chrome\Application\chrome.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
        (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe')
    )
    foreach ($candidate in $candidates) {
        if ($candidate -and (Test-Path $candidate)) { return $candidate }
    }
    return $null
}

# ---------------------------------------------------------------------------

Write-Host ''
Write-Host '==============================================================' -ForegroundColor Red
Write-Host "  $AppName - Installer" -ForegroundColor White
Write-Host '  Control YouTube Music on this PC from your phone' -ForegroundColor Gray
Write-Host '==============================================================' -ForegroundColor Red
Write-Host "  Install location: $InstallDir"

try {
    Write-Step 'Checking installer files'
    foreach ($required in @('extension\manifest.json', 'server\server.js', 'web\index.html')) {
        if (-not (Test-Path (Join-Path $PayloadDir $required))) {
            throw "Missing installer file: app\$required. Extract the whole ZIP (right-click > Extract All...) and run install.bat from the extracted folder."
        }
    }
    Write-Ok 'All files present'

    Write-Step 'Checking for Node.js'
    $runtimeDir = Join-Path $InstallDir 'runtime'
    $nodeCommand = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    $systemMajor = 0
    if ($nodeCommand) { $systemMajor = Get-NodeMajor $nodeCommand.Path }
    $bundledNode = Join-Path $runtimeDir 'node.exe'

    if ($systemMajor -ge $MinNodeMajor) {
        $nodeExe = $nodeCommand.Path
        Write-Ok "Using installed Node.js v$systemMajor ($nodeExe)"
    } elseif ((Test-Path $bundledNode) -and (-not $OnWindows -or (Get-NodeMajor $bundledNode) -ge $MinNodeMajor)) {
        $nodeExe = $bundledNode
        Write-Ok 'Using the private Node.js copy from a previous install'
    } else {
        if ($systemMajor -gt 0) {
            Write-Info "Installed Node.js v$systemMajor is too old (need v$MinNodeMajor+)."
        } else {
            Write-Info 'Node.js was not found.'
        }
        Write-Info "Installing a private copy just for $AppName (no admin rights needed)."
        New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
        $version = Install-PortableNode $runtimeDir
        $nodeExe = $bundledNode
        Write-Ok "Node.js $version installed to $runtimeDir"
    }

    Write-Step 'Copying app files'
    Stop-RunningServer
    New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
    # Leftovers from installer versions 1.0.x.
    foreach ($legacy in @('bin', 'start-server.bat')) {
        $legacyPath = Join-Path $InstallDir $legacy
        if (Test-Path $legacyPath) { Remove-Item -Recurse -Force $legacyPath }
    }
    foreach ($folder in @('extension', 'server', 'web')) {
        $target = Join-Path $InstallDir $folder
        if (Test-Path $target) { Remove-Item -Recurse -Force $target }
        Copy-Item -Recurse -Path (Join-Path $PayloadDir $folder) -Destination $target
    }
    foreach ($file in @('uninstall.bat', 'uninstall.ps1', 'README.txt', 'app.ico')) {
        $source = Join-Path $PSScriptRoot $file
        if (Test-Path $source) { Copy-Item -Path $source -Destination $InstallDir -Force }
    }
    $startScript = Join-Path $InstallDir 'Start YouTube Music Connect.bat'
    Write-CrlfFile $startScript @(
        '@echo off',
        'title YouTube Music Connect',
        'cd /d "%~dp0"',
        'set "NODE_EXE=%~dp0runtime\node.exe"',
        'if not exist "%NODE_EXE%" set "NODE_EXE=node"',
        '"%NODE_EXE%" "%~dp0server\server.js"',
        'echo.',
        'echo The server has stopped. Press any key to close this window.',
        'pause >nul'
    )
    Write-Ok "Installed to $InstallDir"

    Write-Step 'Creating shortcuts'
    if ($OnWindows) {
        # GetFolderPath follows OneDrive folder redirection; %USERPROFILE%\Desktop does not.
        $desktop = [Environment]::GetFolderPath('Desktop')
        $programs = [Environment]::GetFolderPath('Programs')
        $startMenuDir = Join-Path $programs $AppName
        try {
            New-Shortcut (Join-Path $desktop "$AppName.lnk") $startScript 'Start the YouTube Music Connect server'
            Write-Ok "Desktop: $desktop"
        } catch {
            Write-Warn "Could not create the Desktop shortcut ($($_.Exception.Message)). Use the Start menu entry instead."
        }
        try {
            if (Test-Path $startMenuDir) { Remove-Item -Recurse -Force $startMenuDir }
            New-Item -ItemType Directory -Path $startMenuDir -Force | Out-Null
            New-Shortcut (Join-Path $startMenuDir "$AppName.lnk") $startScript 'Start the YouTube Music Connect server'
            New-Shortcut (Join-Path $startMenuDir "Uninstall $AppName.lnk") (Join-Path $InstallDir 'uninstall.bat') "Remove $AppName"
            Write-Ok "Start menu: $AppName"
        } catch {
            Write-Warn "Could not create Start menu shortcuts ($($_.Exception.Message))."
        }

        $startupLink = Join-Path ([Environment]::GetFolderPath('Startup')) "$AppName.lnk"
        if (Read-YesNo 'Start the server automatically when you sign in to Windows?' $true) {
            try {
                New-Shortcut $startupLink $startScript 'Start the YouTube Music Connect server' 7
                Write-Ok 'Will start automatically (minimized) when you sign in'
            } catch {
                Write-Warn "Could not set up automatic start ($($_.Exception.Message))."
            }
        } elseif (Test-Path $startupLink) {
            Remove-Item -Force $startupLink
        }
    } else {
        Write-Info 'Skipped (not running on Windows).'
    }

    Write-Step 'Allowing your phone through Windows Firewall'
    if ($SkipFirewall -or -not $OnWindows) {
        Write-Info 'Skipped.'
    } else {
        $ruleName = $AppName
        $nodePath = (Resolve-Path $nodeExe).Path
        $existingRule = (& netsh advfirewall firewall show rule name="$ruleName" verbose 2>$null) -join "`n"
        if ($LASTEXITCODE -eq 0 -and $existingRule.IndexOf($nodePath, [StringComparison]::OrdinalIgnoreCase) -ge 0) {
            Write-Ok 'Firewall rule already in place'
        } elseif (Read-YesNo "Allow phones on your home network to reach port $Port? (Windows will ask for permission)" $true) {
            $netshCommands = "netsh advfirewall firewall delete rule name=`"$ruleName`" >nul 2>&1 & " +
                "netsh advfirewall firewall add rule name=`"$ruleName`" dir=in action=allow protocol=TCP localport=$Port profile=private,domain program=`"$nodePath`""
            try {
                if (Test-IsAdmin) {
                    & cmd.exe /c $netshCommands | Out-Null
                } else {
                    Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', $netshCommands -Verb RunAs -Wait -WindowStyle Hidden
                }
                & netsh advfirewall firewall show rule name="$ruleName" > $null 2>&1
                if ($LASTEXITCODE -eq 0) {
                    Write-Ok 'Firewall rule added for private networks'
                } else {
                    Write-Warn 'The firewall rule was not added. If Windows asks about Node.js later, click Allow.'
                }
            } catch {
                Write-Warn 'Firewall permission was declined. If Windows asks about Node.js later, click Allow.'
            }
        } else {
            Write-Info 'Skipped. If Windows asks about Node.js later, click Allow.'
        }

        try {
            $publicProfiles = Get-NetConnectionProfile -ErrorAction Stop | Where-Object { $_.NetworkCategory -eq 'Public' }
            foreach ($netProfile in $publicProfiles) {
                Write-Warn "Your network '$($netProfile.Name)' is set to Public, which blocks phones. Switch it to Private in Settings > Network & internet > Wi-Fi (or Ethernet) > Network profile type."
            }
        } catch { }
    }

    Write-Step 'Starting the server'
    $serverInfo = $null
    if ($NoLaunch) {
        Write-Info 'Skipped.'
    } else {
        $existing = Wait-ForServer 1
        if (-not $existing) {
            if ($OnWindows) {
                Start-Process -FilePath $startScript -WorkingDirectory $InstallDir -WindowStyle Minimized
            } else {
                Start-Process -FilePath $nodeExe -ArgumentList (Join-Path $InstallDir 'server/server.js') -WorkingDirectory $InstallDir
            }
        }
        $serverInfo = Wait-ForServer 20
        if ($serverInfo) {
            Write-Ok "Server is running on port $Port"
        } else {
            Write-Warn "The server did not respond. Open '$AppName' from the Start menu to see what went wrong."
        }
    }

    Write-Step 'Opening Chrome so you can add the extension'
    $extensionDir = Join-Path $InstallDir 'extension'
    $copied = $false
    try { Set-Clipboard -Value $extensionDir; $copied = $true } catch { }
    if ($OnWindows -and -not $Unattended) {
        $chrome = Find-Chrome
        if ($chrome) {
            Start-Process -FilePath $chrome -ArgumentList 'chrome://extensions/'
            Write-Ok 'Chrome is opening its Extensions page'
        } else {
            Write-Warn 'Chrome was not found. Open Chrome and go to chrome://extensions'
        }
    }

    Write-Host ''
    Write-Host '==============================================================' -ForegroundColor Green
    Write-Host '  Installed! One last step in Chrome:' -ForegroundColor Green
    Write-Host '==============================================================' -ForegroundColor Green
    Write-Host '  1. On the chrome://extensions page, turn on "Developer mode" (top right).'
    Write-Host '  2. Click "Load unpacked" and choose this folder:'
    Write-Host "       $extensionDir" -ForegroundColor White
    if ($copied) {
        Write-Host '     (The path is already copied - paste it into the folder box with Ctrl+V.)' -ForegroundColor Gray
    }
    Write-Host '  3. Open music.youtube.com in Chrome and play something.'
    Write-Host '  4. Click the extension icon to see your pairing code.'
    Write-Host ''
    if ($serverInfo -and $serverInfo.phoneUrls -and @($serverInfo.phoneUrls).Count -gt 0) {
        Write-Host '  On your phone (same Wi-Fi), open:' -ForegroundColor Cyan
        foreach ($url in @($serverInfo.phoneUrls)) { Write-Host "       $url" -ForegroundColor White }
        Write-Host ''
    }
    Write-Host "  To start the server later, use the '$AppName' shortcut."
    if ($script:Warnings.Count -gt 0) {
        Write-Host ''
        Write-Host '  Things to check:' -ForegroundColor Yellow
        foreach ($warning in $script:Warnings) { Write-Host "   - $warning" -ForegroundColor Yellow }
    }
    Write-Host ''
    if (-not $Unattended) { Read-Host '  Press Enter to close this window' | Out-Null }
    exit 0
} catch {
    Write-Host ''
    Write-Host '==============================================================' -ForegroundColor Red
    Write-Host '  Installation failed' -ForegroundColor Red
    Write-Host '==============================================================' -ForegroundColor Red
    Write-Host "  $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ''
    exit 1
}
