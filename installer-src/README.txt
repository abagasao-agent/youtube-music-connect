YouTube Music Connect
=====================

Control YouTube Music playing on this PC from your phone's browser.


INSTALL
-------
1. Right-click the downloaded ZIP and choose "Extract All...".
2. Open the extracted folder and double-click install.bat.
   - If Node.js 18 or newer is not installed, the installer downloads a
     private copy for this app. No admin rights or extra installs needed.
   - Windows asks once for permission to let your phone through the
     firewall. Click Yes.
3. When Chrome opens its Extensions page:
   - Turn on "Developer mode" (top right).
   - Click "Load unpacked" and choose the folder the installer shows
     (it is copied to your clipboard; paste it with Ctrl+V).


USE
---
1. Make sure the server is running: double-click "YouTube Music Connect"
   on your Desktop or in the Start menu. A window opens; keep it open.
   (If you chose automatic start, it is already running, minimized.)
2. Open music.youtube.com in Chrome and play something.
3. Click the extension icon. It shows a 6-digit code and the address to
   open on your phone, for example http://192.168.0.239:3737
4. On your phone (same Wi-Fi as the PC), open that address and enter
   the code.


TROUBLESHOOTING
---------------
- Extension says "Server not running": start "YouTube Music Connect"
  from the Desktop or Start menu.
- Phone can't open the address: check the phone is on the same Wi-Fi,
  and that the PC's network is set to Private
  (Settings > Network & internet > Wi-Fi > your network > Private).
- Run install.bat again at any time to repair or update.


UNINSTALL
---------
Start menu > YouTube Music Connect > Uninstall YouTube Music Connect.
Then remove the extension from chrome://extensions.
