// Smoke: phone Search tab asks the PC over the relay and renders results.
const { chromium } = require('/tmp/pw/node_modules/playwright');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { io } = require('socket.io-client');

const PORT = 38741;
const URL = `http://127.0.0.1:${PORT}`;
const SERVER = path.join(__dirname, '..', 'installer', 'app', 'server', 'server.js');

async function main() {
  const server = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${URL}/api/info`)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }

  const pc = io(URL, { transports: ['websocket'] });
  pc.emit('pc:register', {});
  const { code } = await new Promise((resolve) => pc.once('pc:registered', resolve));
  pc.on('request', (req) => {
    if (req.type === 'search') {
      pc.emit('pc:response', {
        id: req.id,
        controllerId: req.controllerId,
        ok: true,
        data: {
          chips: [{ label: 'Songs', params: 'abc', selected: false }],
          top: { kind: 'song', title: 'Midnight City', subtitle: 'M83', thumbnail: null, play: { videoId: 'dX3k_QDnzHE' }, browseId: null },
          items: [{ kind: 'artist', title: 'M83', subtitle: 'Artist', thumbnail: null, play: null, browseId: 'UC0' }],
        },
      });
    } else if (req.type === 'play') {
      pc.emit('pc:response', { id: req.id, controllerId: req.controllerId, ok: true, data: { started: true } });
    } else {
      pc.emit('pc:response', { id: req.id, controllerId: req.controllerId, ok: false, error: 'unexpected' });
    }
  });

  const browser = await chromium.launch({ channel: 'chromium', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(URL);
  await page.fill('#code-input', code);
  await page.click('#connect-btn');
  await page.waitForSelector('#controller-screen', { state: 'visible' });
  await page.click('#tab-search');
  await page.fill('#search-input', 'midnight city');
  await page.click('.search-go');
  await page.waitForSelector('.result-row.top');
  const titles = await page.$$eval('.result-title', (els) => els.map((e) => e.textContent));
  if (!titles.includes('Midnight City') || !titles.includes('M83')) throw new Error(`bad titles: ${titles}`);
  await page.click('.result-row.top');
  await page.waitForSelector('#toast:not([hidden])');
  await page.waitForSelector('#now-playing-panel:not([hidden])');
  console.log('phone-search smoke ok');
  await browser.close();
  pc.close();
  server.kill();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
