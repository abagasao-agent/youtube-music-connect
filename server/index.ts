import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { nanoid } from 'nanoid';
import fs from 'fs';
import os from 'os';
import path from 'path';

const PORT = Number(process.env.PORT) || 3737;

// Installed layout: <dir>/server/server.js + <dir>/web. Dev layout: dist/server + web-dist.
function resolveWebDir(): string {
  const candidates = [
    process.env.YTMC_WEB_DIR,
    path.join(__dirname, '..', 'web'),
    path.join(__dirname, '..', '..', 'web-dist'),
    path.join(process.cwd(), 'web-dist'),
  ].filter((p): p is string => Boolean(p));
  return candidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) ?? candidates[0];
}

function lanAddresses(): string[] {
  const addresses: string[] = [];
  for (const iface of Object.values(os.networkInterfaces())) {
    for (const addr of iface ?? []) {
      if (addr.family === 'IPv4' && !addr.internal && !addr.address.startsWith('169.254.')) {
        addresses.push(addr.address);
      }
    }
  }
  // Prefer typical home-network ranges first.
  const rank = (ip: string) =>
    ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3;
  return addresses.sort((a, b) => rank(a) - rank(b));
}

function phoneUrls(): string[] {
  return lanAddresses().map((ip) => `http://${ip}:${PORT}`);
}

const webDir = resolveWebDir();
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());
app.get('/api/info', (_req, res) => {
  res.json({ ok: true, port: PORT, phoneUrls: phoneUrls(), webAvailable: fs.existsSync(path.join(webDir, 'index.html')) });
});
app.use(express.static(webDir));

interface Session {
  id: string;
  code: string;
  pcSocketId: string | null;
  controllerSocketIds: Set<string>;
  currentState: any;
  createdAt: number;
}

const sessions = new Map<string, Session>();
const socketToSession = new Map<string, string>();

type RequestReply = { ok: true; data: unknown } | { ok: false; error: string };
const REQUEST_TIMEOUT_MS = 15000;
const pendingRequests = new Map<string, { ack: (reply: RequestReply) => void; timer: NodeJS.Timeout; pcSocketId: string }>();

// Generate a 6-digit pairing code
function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Find session by code
function findSessionByCode(code: string): Session | undefined {
  for (const session of sessions.values()) {
    if (session.code === code) {
      return session;
    }
  }
  return undefined;
}

// Clean up old sessions (older than 24 hours)
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now - session.createdAt > 24 * 60 * 60 * 1000) {
      sessions.delete(id);
      console.log(`Cleaned up old session ${id}`);
    }
  }
}, 60 * 60 * 1000); // Run every hour

io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // PC Extension connects and creates/rejoins session
  socket.on('pc:register', (data: { sessionId?: string }) => {
    let session: Session | undefined;

    if (data.sessionId && sessions.has(data.sessionId)) {
      // Rejoin existing session
      session = sessions.get(data.sessionId)!;
      session.pcSocketId = socket.id;
      console.log(`PC rejoined session ${session.id} with code ${session.code}`);
    } else {
      // Create new session
      const code = generateCode();
      session = {
        id: nanoid(),
        code,
        pcSocketId: socket.id,
        controllerSocketIds: new Set(),
        currentState: null,
        createdAt: Date.now()
      };
      sessions.set(session.id, session);
      console.log(`PC created new session ${session.id} with code ${code}`);
    }

    socketToSession.set(socket.id, session.id);
    
    socket.emit('pc:registered', {
      sessionId: session.id,
      code: session.code,
      phoneUrls: phoneUrls()
    });

    // Notify all controllers
    session.controllerSocketIds.forEach(controllerId => {
      io.to(controllerId).emit('pc:status', { connected: true });
    });
  });

  // PC sends state updates
  socket.on('pc:state', (state) => {
    const sessionId = socketToSession.get(socket.id);
    if (!sessionId) return;

    const session = sessions.get(sessionId);
    if (!session) return;

    session.currentState = state;

    // Broadcast to all controllers
    session.controllerSocketIds.forEach(controllerId => {
      io.to(controllerId).emit('state:update', state);
    });
  });

  // Controller connects with pairing code
  socket.on('controller:join', (data: { code: string }) => {
    const session = findSessionByCode(data.code);
    
    if (!session) {
      socket.emit('controller:error', { message: 'Invalid code' });
      return;
    }

    session.controllerSocketIds.add(socket.id);
    socketToSession.set(socket.id, session.id);

    console.log(`Controller ${socket.id} joined session ${session.id}`);

    socket.emit('controller:joined', {
      sessionId: session.id,
      pcConnected: session.pcSocketId !== null
    });

    // Send current state if available
    if (session.currentState) {
      socket.emit('state:update', session.currentState);
    }

    // Notify controller of PC status
    socket.emit('pc:status', { connected: session.pcSocketId !== null });
  });

  // Controller sends control commands
  socket.on('controller:command', (command) => {
    const sessionId = socketToSession.get(socket.id);
    if (!sessionId) return;

    const session = sessions.get(sessionId);
    if (!session || !session.pcSocketId) return;

    // Forward command to PC
    io.to(session.pcSocketId).emit('command', command);
  });

  // Controller asks the PC for data (search, play, ...) and waits for the answer via ack.
  socket.on('controller:request', (req: { type?: string; params?: unknown }, ack?: (reply: RequestReply) => void) => {
    if (typeof ack !== 'function') return;
    const session = sessions.get(socketToSession.get(socket.id) ?? '');
    if (!session || !session.controllerSocketIds.has(socket.id)) {
      ack({ ok: false, error: 'Not paired. Enter the code from your PC again.' });
      return;
    }
    if (!session.pcSocketId) {
      ack({ ok: false, error: 'Your PC is offline' });
      return;
    }
    const id = nanoid();
    const timer = setTimeout(() => {
      pendingRequests.delete(id);
      ack({ ok: false, error: 'Your PC did not answer in time' });
    }, REQUEST_TIMEOUT_MS);
    pendingRequests.set(id, { ack, timer, pcSocketId: session.pcSocketId });
    io.to(session.pcSocketId).emit('request', { id, controllerId: socket.id, type: req?.type, params: req?.params });
  });

  socket.on('pc:response', (res: { id?: string; ok?: boolean; data?: unknown; error?: string }) => {
    const pending = pendingRequests.get(res?.id ?? '');
    if (!pending || pending.pcSocketId !== socket.id) return;
    pendingRequests.delete(res.id!);
    clearTimeout(pending.timer);
    pending.ack(res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error || 'Request failed' });
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
    
    const sessionId = socketToSession.get(socket.id);
    if (!sessionId) return;

    const session = sessions.get(sessionId);
    if (!session) return;

    // Check if it was the PC
    if (session.pcSocketId === socket.id) {
      session.pcSocketId = null;
      console.log(`PC disconnected from session ${session.id}`);
      
      // Notify all controllers
      session.controllerSocketIds.forEach(controllerId => {
        io.to(controllerId).emit('pc:status', { connected: false });
      });
    }

    // Check if it was a controller
    if (session.controllerSocketIds.has(socket.id)) {
      session.controllerSocketIds.delete(socket.id);
      console.log(`Controller disconnected from session ${session.id}`);
    }

    socketToSession.delete(socket.id);
  });
});

httpServer.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. YouTube Music Connect may already be running in another window.`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});

httpServer.listen(PORT, '0.0.0.0', () => {
  const urls = phoneUrls();
  console.log('');
  console.log('YouTube Music Connect server is running.');
  console.log('');
  if (urls.length > 0) {
    console.log('On your phone (same Wi-Fi), open:');
    urls.forEach((url) => console.log(`  ${url}`));
  } else {
    console.log('No network connection found. Connect this PC to Wi-Fi or Ethernet so your phone can reach it.');
  }
  console.log('');
  console.log('Keep this window open while you use it. Close it to stop the server.');
  console.log('');
});
