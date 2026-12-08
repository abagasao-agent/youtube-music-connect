# Direct Download Instructions

Since you're having authentication issues, here's how to get the installer without Git:

## Option 1: Using Origin CLI (If you have it)

```powershell
# Install Origin CLI (if not already installed)
npm install -g @cursor/origin-cli

# Login to Origin
origin auth login

# Then clone
origin clone andrei-bagasao/tmp-137cc1a88c670c59 youtube-music-connect
cd youtube-music-connect
```

## Option 2: Download Just the Installer

The installer ZIP is in the repository. You can:

1. Ask someone with access to send you the ZIP
2. Or upload it to a file-sharing service
3. Or create a GitHub release with it attached

## Option 3: Build From Scratch on Your PC

If you want to skip the download entirely:

```powershell
# 1. Create a new folder
mkdir youtube-music-connect
cd youtube-music-connect

# 2. Download this repository from GitHub (once pushed)
# Visit: https://github.com/abagasao-agent/youtube-music-connect
# Click "Code" → "Download ZIP"

# 3. Extract and use
```

## What You Actually Need

You only need ONE file: `YouTubeMusicConnect-Windows-Installer.zip` (49 KB)

This contains:
- Chrome extension
- Server
- Web controller
- Installation scripts

Everything else is source code and documentation.
