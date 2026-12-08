const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { io } = require('socket.io-client');

const PORT = 38737;
const URL = `http://127.0.0.1:${PORT}`;
const SERVER = path.join(__dirname, '..', 'installer', 'app', 'server', 'server.js');
let server;

function once(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve));
}

before(async () => {
  server = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${URL}/api/info`)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server bundle did not start: ${SERVER}`);
});

after(() => server?.kill());

test('serves the phone page and server info', async () => {
  const info = await (await fetch(`${URL}/api/info`)).json();
  assert.strictEqual(info.port, PORT);
  assert.strictEqual(info.webAvailable, true);
  const page = await (await fetch(URL)).text();
  assert.match(page, /<title>YouTube Music Connect<\/title>/);
});

test('pairs a phone with the extension and relays state and commands', async () => {
  const pc = io(URL, { transports: ['websocket'] });
  const phone = io(URL);
  try {
    pc.emit('pc:register', {});
    const { code, phoneUrls } = await once(pc, 'pc:registered');
    assert.match(code, /^\d{6}$/);
    assert.ok(Array.isArray(phoneUrls));

    phone.emit('controller:join', { code: code === '000000' ? '111111' : '000000' });
    await once(phone, 'controller:error');

    phone.emit('controller:join', { code });
    const joined = await once(phone, 'controller:joined');
    assert.strictEqual(joined.pcConnected, true);

    pc.emit('pc:state', { title: 'Song', isPlaying: true });
    assert.strictEqual((await once(phone, 'state:update')).title, 'Song');

    phone.emit('controller:command', { action: 'NEXT' });
    assert.strictEqual((await once(pc, 'command')).action, 'NEXT');
  } finally {
    pc.close();
    phone.close();
  }
});
