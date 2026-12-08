YouTube Music Connect - Setup Instructions
==========================================

Installation Complete!

STEP 1: Install Chrome Extension
---------------------------------
1. Open Chrome and go to: chrome://extensions/
2. Enable "Developer mode" (toggle in top-right)
3. Click "Load unpacked"
4. Select folder: /agent/repos/tmp-137cc1a88c670c59/installer/extension

STEP 2: Configure Extension
----------------------------
Before using with your phone, you need to update the extension:

1. Find your PC's IP address:
   - Press Win+R, type "cmd", press Enter
   - Type: ipconfig
   - Look for "IPv4 Address" (e.g., 192.168.1.100)

2. Open: extension/background.js
3. Find line 3: const SERVER_URL = 'http://localhost:3737';
4. Change to: const SERVER_URL = 'http://YOUR-IP:3737';
   (Replace YOUR-IP with your actual IP address)
5. Save the file
6. Go to chrome://extensions/ and click the refresh icon on YouTube Music Connect

STEP 3: Start Server
---------------------
1. Double-click "YouTube Music Connect" on your desktop
   OR
   Run from Start Menu: YouTube Music Connect > Start Server

2. You should see: "Server running on http://localhost:3737"

3. Click the extension icon in Chrome to see your 6-digit pairing code

STEP 4: Connect from Phone
---------------------------
1. Make sure your phone is on the same WiFi as your PC
2. Open your phone's browser
3. Go to: http://YOUR-PC-IP:3737 (use the IP from Step 2)
4. Enter the 6-digit code from the Chrome extension
5. Open YouTube Music on your PC and play a song
6. Control it from your phone!

TROUBLESHOOTING
---------------

Phone can't connect?
- Check both devices are on same WiFi
- Allow port 3737 through Windows Firewall:
  Windows Security > Firewall > Advanced > Inbound Rules > New Rule
  Port > TCP > 3737 > Allow

Extension shows "Not connected"?
- Make sure server is running
- Check you updated the SERVER_URL in background.js
- Reload the extension

For more help, visit: https://github.com/your-repo

Installation Directory: %LOCALAPPDATA%\YouTubeMusicConnect
