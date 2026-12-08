# 🪟 Windows Installer - YouTube Music Connect

## Download and Install

The Windows installer package is now ready! It includes everything you need.

### What's Included

- ✅ Chrome Extension (pre-built, ready to load)
- ✅ Web Controller (mobile interface)
- ✅ Server Application (Node.js)
- ✅ Automatic installer script
- ✅ Desktop shortcut creator
- ✅ Uninstaller

### Installation Steps

1. **Download** `YouTubeMusicConnect-Windows-Installer.zip`

2. **Extract** the ZIP file to any folder

3. **Run** `install.bat` (double-click it)
   - It will install to: `%LOCALAPPDATA%\YouTubeMusicConnect`
   - Creates desktop shortcut: "YouTube Music Connect"
   - Creates Start Menu entries

4. **Install Chrome Extension**
   - The installer will open Chrome extensions page
   - Enable "Developer mode" (top-right toggle)
   - Click "Load unpacked"
   - Browse to: `%LOCALAPPDATA%\YouTubeMusicConnect\extension`
   - Click "Select Folder"

5. **Configure Extension** (Important!)
   - Find your PC's IP address:
     ```
     Win+R → cmd → ipconfig
     ```
     Look for "IPv4 Address" (e.g., 192.168.1.100)
   
   - Edit the extension file:
     - Open: `%LOCALAPPDATA%\YouTubeMusicConnect\extension\background.js`
     - Find line 3: `const SERVER_URL = 'http://localhost:3737';`
     - Change to: `const SERVER_URL = 'http://YOUR-PC-IP:3737';`
     - Save the file
   
   - Reload extension:
     - Go to `chrome://extensions/`
     - Find "YouTube Music Connect"
     - Click the refresh icon 🔄

6. **Start the Server**
   - Double-click "YouTube Music Connect" on your desktop
   - OR: Start Menu → YouTube Music Connect → Start Server
   - Server window will open showing: "Server running on http://localhost:3737"
   - **Keep this window open!**

7. **Get Pairing Code**
   - Click the YouTube Music Connect extension icon in Chrome
   - You'll see a 6-digit code (e.g., 123456)

8. **Connect from Phone**
   - Make sure your phone is on the same WiFi as your PC
   - Open your phone's browser
   - Go to: `http://YOUR-PC-IP:3737`
   - Enter the 6-digit code
   - Start playing music on YouTube Music!

## Uninstall

Simply run `uninstall.bat` from the installer folder or Start Menu.

## Troubleshooting

### "Windows protected your PC" message
- Click "More info" → "Run anyway"
- This is normal for unsigned batch files

### Server won't start
- Make sure Node.js is installed: https://nodejs.org/
- Check if port 3737 is already in use

### Phone can't connect
1. **Check WiFi**: Both devices on same network
2. **Windows Firewall**: Allow port 3737
   - Windows Security → Firewall → Advanced Settings
   - New Inbound Rule → Port → TCP → 3737 → Allow
3. **Test locally first**: Open `http://localhost:3737` on your PC

### Extension not connecting
- Verify server is running (window is open)
- Check you edited `background.js` with correct IP
- Reload the extension in Chrome

## Requirements

- Windows 10 or Windows 11
- Node.js 18 or higher (download from nodejs.org)
- Chrome browser
- Same WiFi network for PC and phone

## Features

- ▶️ Play/Pause
- ⏭️ Skip tracks
- 🎚️ Volume control
- ⏱️ Seek/scrub timeline
- 🖼️ Album artwork
- 📱 Works on any phone browser
- 🔄 Real-time sync

## File Locations

- **Installation**: `%LOCALAPPDATA%\YouTubeMusicConnect`
- **Desktop Shortcut**: `%USERPROFILE%\Desktop\YouTube Music Connect.lnk`
- **Start Menu**: `Start Menu\Programs\YouTube Music Connect`

## Security Note

This runs locally on your network with no external connections. The pairing code is temporary and changes each time the server restarts.

## Support

For issues or questions, check the GitHub repository or README files.
