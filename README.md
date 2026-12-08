# YouTube Music Connect

Control YouTube Music playing on your PC from your phone - just like Spotify Connect!

## Features

- 🎵 **Cross-Device Control**: Control your PC's YouTube Music from your phone
- 📱 **Mobile-First**: Beautiful, touch-optimized interface for your phone
- 🔄 **Real-Time Sync**: Instant updates between devices via WebSocket
- 🎛️ **Full Control**: Play, pause, skip, seek, and adjust volume
- 🔗 **Easy Pairing**: Simple 6-digit code to connect devices
- 🌐 **No Account Required**: Works completely locally on your network

## How It Works

1. **Server**: Relay server that connects your PC and phone
2. **Chrome Extension**: Runs on your PC, monitors and controls YouTube Music
3. **Web Controller**: Mobile-friendly web app you access from your phone

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Build Everything

```bash
npm run build
```

### 3. Start the Server

```bash
npm run server:start
```

The server will start on `http://localhost:3737`

### 4. Install Chrome Extension

1. Build the extension (if you haven't already):
   ```bash
   npm run extension:build
   ```

2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" (toggle in top right)
4. Click "Load unpacked"
5. Select the `extension-dist/` folder

### 5. Connect Your Phone

1. Make sure your phone is on the same network as your PC
2. Click the extension icon in Chrome to see your 6-digit pairing code
3. On your phone's browser, navigate to `http://YOUR-PC-IP:3737`
4. Enter the 6-digit code
5. Start controlling your music!

## Development

Run everything in watch mode:

```bash
npm run dev
```

This will start:
- Server with hot reload
- Extension TypeScript compiler in watch mode  
- Vite dev server for the web controller

### Project Structure

```
├── server/           # WebSocket relay server
│   └── index.ts
├── extension/        # Chrome extension
│   ├── background.ts # Service worker (connects to server)
│   ├── content.ts    # Injected into YouTube Music
│   ├── popup.ts      # Shows pairing code
│   └── popup.html
├── web/              # Mobile web controller
│   ├── index.html
│   ├── style.css
│   └── main.ts
└── manifest.json     # Chrome extension manifest
```

## Network Setup

### Local Network Access

For your phone to connect to the server on your PC:

1. **Find your PC's local IP**:
   - Windows: `ipconfig` (look for IPv4 Address)
   - Mac/Linux: `ifconfig` or `ip addr`

2. **Update the SERVER_URL** in `extension/background.ts`:
   ```typescript
   const SERVER_URL = 'http://YOUR-PC-IP:3737';
   ```

3. **Rebuild the extension**:
   ```bash
   npm run extension:build
   ```

4. **Reload the extension** in Chrome

### Port Forwarding (Optional)

To access from outside your network:

1. Forward port 3737 on your router to your PC
2. Use your public IP or set up a domain
3. Consider adding HTTPS with a reverse proxy like Caddy or nginx

## Security Notes

- This runs on your local network with no authentication
- For production use, add:
  - HTTPS/TLS encryption
  - User authentication
  - Rate limiting
  - Session expiration

## Technical Details

### Communication Flow

```
YouTube Music Tab (PC)
  ↓ Player state
Content Script
  ↓ Chrome messaging
Background Worker
  ↓ WebSocket
Server (Relay)
  ↓ WebSocket
Phone Browser
```

### Technologies

- **Server**: Node.js, Express, Socket.io
- **Extension**: TypeScript, Chrome Extension Manifest V3
- **Web Controller**: TypeScript, Vite, Socket.io-client
- **Real-time**: WebSocket via Socket.io

## Troubleshooting

### Extension not connecting to server

- Check that the server is running
- Verify SERVER_URL in `extension/background.ts` matches your PC's IP
- Check browser console for errors

### Phone can't reach the server

- Ensure phone and PC are on the same network
- Check firewall settings allow port 3737
- Try accessing `http://YOUR-PC-IP:3737` from your PC's browser first

### YouTube Music not responding

- Make sure you're on `music.youtube.com` (not regular YouTube)
- Reload the YouTube Music tab
- Check content script is injected (inspect the page and look for console messages)

## Future Enhancements

- [ ] Multiple PC support (control different PCs)
- [ ] Queue management
- [ ] Lyrics display
- [ ] Offline mode detection
- [ ] PWA support for phone app
- [ ] Desktop notifications
- [ ] Keyboard shortcuts
- [ ] Chrome/Firefox support

## License

MIT License - feel free to use and modify!

## Contributing

Pull requests welcome! Feel free to open issues for bugs or feature requests.
