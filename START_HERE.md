# 🎵 YouTube Music Connect - Quick Start

Control YouTube Music on your PC from your phone!

## ⚡ Quick Start (5 minutes)

### 1️⃣ Install & Build
```bash
npm install
npm run build
```

### 2️⃣ Start Server
```bash
npm run server:start
```
Leave this running! You should see: `Server running on http://localhost:3737`

### 3️⃣ Install Chrome Extension
1. Open Chrome → `chrome://extensions/`
2. Enable "Developer mode" (top-right toggle)
3. Click "Load unpacked"
4. Select the `extension-dist/` folder
5. Click the extension icon to see your **6-digit code**

### 4️⃣ Connect from Phone
1. Find your PC's IP address:
   - Windows: Run `ipconfig` → look for IPv4 Address
   - Mac/Linux: Run `ifconfig` → look for inet address
   
2. On your phone's browser, go to: `http://YOUR-PC-IP:3737`
   
3. Enter the 6-digit code from the extension

4. Open YouTube Music on your PC and play a song

5. Control it from your phone! 🎉

## ⚠️ Important First-Time Setup

**Before using on your phone**, update the extension:

1. Open `extension/background.ts`
2. Change line 3 from:
   ```typescript
   const SERVER_URL = 'http://localhost:3737';
   ```
   to:
   ```typescript
   const SERVER_URL = 'http://YOUR-PC-IP:3737';  // e.g., 192.168.1.100
   ```
3. Rebuild:
   ```bash
   npm run extension:build
   ```
4. Reload the extension in Chrome (click the refresh icon)

## 📖 Need More Help?

See `SETUP_GUIDE.md` for detailed instructions and troubleshooting.

## 🎯 What You Can Do

- ▶️ Play/Pause
- ⏭️ Skip tracks (next/previous)
- 🎚️ Adjust volume
- ⏱️ Seek to any position
- 🖼️ See album artwork and track info

Enjoy! 🎶
