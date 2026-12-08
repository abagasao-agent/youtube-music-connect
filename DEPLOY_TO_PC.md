# Deploy YouTube Music Connect to Your PC

## Quick Deploy Steps

### 1. Get the Code

**Option A: Clone with Git**
```bash
git clone https://origin.cursor.com/git/andrei-bagasao/tmp-137cc1a88c670c59.git youtube-music-connect
cd youtube-music-connect
```

**Option B: Download ZIP**
Download the repository as ZIP and extract it to a folder on your PC.

### 2. Install Node.js

If you don't have Node.js installed:
- Download from: https://nodejs.org/ (LTS version recommended)
- Install and verify: `node --version` (should show v18 or higher)

### 3. Install Dependencies

```bash
npm install
```

### 4. Build the Project

```bash
npm run build
```

This creates:
- `extension-dist/` - Chrome extension (ready to load)
- `web-dist/` - Web controller
- `dist/server/` - Server

### 5. Configure for Your PC

**Find your PC's local IP address:**

**Windows:**
```cmd
ipconfig
```
Look for "IPv4 Address" (e.g., 192.168.1.100)

**Mac/Linux:**
```bash
ifconfig
# or
ip addr show
```

**Update the extension:**

1. Open `extension/background.ts`
2. Line 3, change:
   ```typescript
   const SERVER_URL = 'http://localhost:3737';
   ```
   to:
   ```typescript
   const SERVER_URL = 'http://YOUR-PC-IP:3737';
   ```
   Replace YOUR-PC-IP with your actual IP address

3. Rebuild the extension:
   ```bash
   npm run extension:build
   ```

### 6. Start the Server

**Keep this terminal window open:**

```bash
npm run server:start
```

You should see:
```
🎵 YouTube Music Connect Server
Server running on http://localhost:3737
WebSocket ready for connections
```

### 7. Install Chrome Extension

1. Open Chrome
2. Go to `chrome://extensions/`
3. Enable "Developer mode" (top-right toggle)
4. Click "Load unpacked"
5. Select the `extension-dist/` folder
6. Click the extension icon to see your 6-digit pairing code

### 8. Test on Your Phone

1. Make sure your phone is on the same WiFi as your PC
2. Open your phone's browser
3. Go to: `http://YOUR-PC-IP:3737` (use your actual PC IP)
4. Enter the 6-digit code from the Chrome extension
5. Open YouTube Music on your PC and play a song
6. Control it from your phone! 🎉

## Troubleshooting

### Server won't start
- Check if port 3737 is already in use
- Try a different port: `PORT=3838 npm run server:start`
- Update extension with the new port

### Phone can't connect
- Verify both devices are on same WiFi
- Check Windows Firewall allows port 3737
- Test from PC browser first: `http://localhost:3737`

### Extension not connecting
- Check server is running
- Verify SERVER_URL in extension/background.ts
- Look at extension console (chrome://extensions/ → "service worker")

## Windows Firewall Setup

If your phone can't connect, you may need to allow the port:

1. Open Windows Defender Firewall
2. Advanced Settings → Inbound Rules → New Rule
3. Port → TCP → Specific local ports: 3737
4. Allow the connection
5. Apply to all profiles

## Production Tips

- Keep the server terminal window open while using
- Restart server if you change code
- Multiple phones can connect with the same code
- Code persists until server restarts

## Development Mode

For easier development with auto-reload:

```bash
npm run dev
```

This runs everything in watch mode.
