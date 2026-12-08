# YouTube Music Connect - Setup Guide

Control YouTube Music on your PC from your phone's browser! This guide will walk you through the complete setup.

## Prerequisites

- **PC**: Chrome browser with YouTube Music
- **Phone**: Any smartphone with a web browser
- **Network**: Both devices on the same local network (WiFi)
- **Node.js**: Version 18 or higher

## Step-by-Step Setup

### 1. Install and Build

```bash
# Install dependencies
npm install

# Build everything (server, extension, web app)
npm run build
```

### 2. Start the Server

```bash
npm run server:start
```

You should see:
```
🎵 YouTube Music Connect Server
Server running on http://localhost:3737
WebSocket ready for connections
```

**Keep this terminal window open!**

### 3. Find Your PC's Local IP Address

You need this so your phone can connect to the server.

**Windows:**
```bash
ipconfig
```
Look for "IPv4 Address" under your active network adapter (usually starts with 192.168.x.x or 10.0.x.x)

**Mac/Linux:**
```bash
ifconfig
# or
ip addr show
```
Look for "inet" address (not 127.0.0.1)

Example: `192.168.1.100`

### 4. Update Extension Configuration

**Important:** You need to update the server URL in the extension code.

Open `extension/background.ts` and change line 3:

```typescript
const SERVER_URL = 'http://localhost:3737';
```

to:

```typescript
const SERVER_URL = 'http://YOUR-PC-IP:3737';  // e.g., http://192.168.1.100:3737
```

Then rebuild the extension:
```bash
npm run extension:build
```

### 5. Install Chrome Extension

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **"Developer mode"** (toggle in top-right corner)
3. Click **"Load unpacked"**
4. Select the `extension-dist/` folder from this project
5. The extension icon should appear in your Chrome toolbar

### 6. Get Your Pairing Code

1. Click the YouTube Music Connect extension icon in Chrome
2. You'll see a **6-digit pairing code** (e.g., `123456`)
3. The extension badge will also show this code

**Note:** The extension needs to connect to the server first. If you see "------" or an error:
- Make sure the server is running
- Check that you updated the SERVER_URL correctly
- Look at the Chrome extension console for errors (Inspect views → service worker)

### 7. Connect from Your Phone

1. Open your phone's browser (Safari, Chrome, Firefox, etc.)
2. Navigate to: `http://YOUR-PC-IP:3737` (use the IP from step 3)
3. Enter the 6-digit code from the extension
4. Click **"Connect"**

You should now see the controller interface!

### 8. Play Music on YouTube Music

1. On your PC, open [YouTube Music](https://music.youtube.com)
2. Start playing a song
3. Your phone should now show:
   - Album artwork
   - Song title and artist
   - Playback controls

## Using the Controller

Once connected, you can:

- **Play/Pause**: Tap the center button
- **Skip**: Use next/previous buttons
- **Seek**: Tap or drag the progress bar
- **Volume**: Use the volume slider at the bottom
- **Switch to Tab**: Tap "Switch to tab" to open the YouTube Music tab on your PC

## Troubleshooting

### Extension shows "Not connected" or "------"

**Check the server is running:**
```bash
# In another terminal
curl http://localhost:3737
```

**Check the extension console:**
1. Go to `chrome://extensions/`
2. Find YouTube Music Connect
3. Click "Inspect views" → "service worker"
4. Look for connection errors

**Verify SERVER_URL:**
- Make sure you updated `extension/background.ts` with your PC's IP
- Rebuild: `npm run extension:build`
- Reload the extension in Chrome

### Phone can't connect to the server

**Test from your PC first:**
```bash
# Open in your PC's browser
http://YOUR-PC-IP:3737
```
If this doesn't work:
- Check your PC's firewall allows port 3737
- Verify both devices are on the same WiFi network
- Try using your PC's hostname instead of IP

**Check your phone's browser:**
- Make sure you're using `http://` (not `https://`)
- Try opening the URL in incognito/private mode
- Clear browser cache if you had previous failed attempts

### "Invalid code" error on phone

- Double-check you entered the code correctly
- Make sure the extension is still connected (check the badge)
- Try refreshing the extension popup to get a new code

### YouTube Music not responding

- Make sure you're on `music.youtube.com` (not regular YouTube)
- Reload the YouTube Music tab
- Check the browser console on the YouTube Music tab for errors
- The content script should log "YouTube Music Connect content script loaded"

### Controls work but state doesn't update

- Check the YouTube Music tab is in focus or at least loaded
- Try pausing and playing from YouTube Music itself
- Reload the YouTube Music tab

## Development Mode

For easier development, run everything in watch mode:

```bash
npm run dev
```

This starts:
- Server with auto-reload (tsx watch)
- Extension TypeScript compiler in watch mode
- Vite dev server for the web app (port 5174)

## Network Configuration

### Local Network Only (Recommended)

This is the simplest and most secure setup. Both devices just need to be on the same WiFi.

### Remote Access (Advanced)

To access from outside your local network:

1. **Port Forward** port 3737 on your router to your PC
2. **Use Your Public IP** or set up a domain name
3. **Add HTTPS** using a reverse proxy:
   ```bash
   # Example with Caddy
   caddy reverse-proxy --from your-domain.com --to localhost:3737
   ```
4. **Update URLs** in both extension and phone browser

**Security Warning:** Remote access exposes your music controls. Consider adding:
- Authentication
- Rate limiting  
- VPN instead of public exposure

## Tips

- **Keep browser tab active**: The YouTube Music tab must stay loaded (but can be in background)
- **Multiple controllers**: Multiple phones can connect with the same code
- **Reconnection**: If disconnected, the phone will try to reconnect automatically
- **Battery**: The web controller keeps a WebSocket open, which uses some battery

## Next Steps

- Customize the UI colors in `web/style.css`
- Add more controls (shuffle, repeat, etc.)
- Create a Progressive Web App (PWA) for phone home screen
- Add multiple PC support

Enjoy controlling your music! 🎵
