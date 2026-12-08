# YouTube Music Connect

Control YouTube Music playing in Chrome on your Windows PC from your phone's browser, like Spotify Connect.

It has three parts:

- **Chrome extension** (`extension/`): reads what's playing on `music.youtube.com`, runs search against YouTube Music's own signed-in session, and starts playback when your phone asks.
- **Relay server** (`server/`): a small Node.js server on the PC that pairs your phone with the extension using a 6-digit code.
- **Phone controller** (`web/`): the touch-friendly page your phone opens at `http://<your-pc-ip>:3737`, with **Now Playing** and **Search** tabs.

Everything stays on your home network. No accounts.

## Install on Windows

1. Download `YouTubeMusicConnect-Windows-Installer.zip` from this repository.
2. Right-click it, choose **Extract All...**, open the extracted folder and double-click **install.bat**.
3. When Chrome opens its Extensions page, turn on **Developer mode**, click **Load unpacked**, and paste the folder path the installer copied for you.

The installer:

- uses Node.js 18+ if you have it; otherwise downloads a private, checksum-verified copy just for this app (no admin rights, nothing added to PATH),
- installs to `%LOCALAPPDATA%\YouTubeMusicConnect`,
- adds Desktop and Start menu shortcuts, and optionally starts the server when you sign in,
- asks Windows once to allow phones on private networks through the firewall,
- starts the server and checks it responds.

Run `install.bat` again to update or repair. Uninstall from the Start menu.

## Use it

1. Start **YouTube Music Connect** from the Desktop or Start menu (skip this if it starts automatically).
2. Play something on `music.youtube.com` in Chrome.
3. Click the extension icon: it shows the pairing code and the address for your phone.
4. On your phone, on the same Wi-Fi, open that address and enter the code.
5. Use **Now Playing** for transport controls, or **Search** to find something and tap it to play on the PC.

After updating the extension files, click **Reload** on `chrome://extensions` and reload the YouTube Music tab.

## Develop

Requires Node.js 18+.

```bash
npm install
npm run dev               # server (tsx watch), extension (esbuild watch), phone UI (vite on :5174)
npm test                  # parser fixtures + relay protocol against the bundled server
npm run build:installer   # builds everything into installer/ and YouTubeMusicConnect-Windows-Installer.zip
```

Load `extension-dist/` as an unpacked extension in Chrome while developing.

Installer sources live in `installer-src/`. The build converts them to CRLF line endings and rejects non-ASCII characters, because `cmd.exe` misreads LF-only batch files and Windows PowerShell 5.1 reads BOM-less scripts as ANSI. The server ships as one esbuild bundle, so the installed app needs no `npm install`.

`npm run icons` regenerates the icons in `icons/`.
