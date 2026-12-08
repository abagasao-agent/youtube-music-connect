import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { nanoid } from 'nanoid';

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
app.use(express.static('web-dist'));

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
      code: session.code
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

const PORT = process.env.PORT || 3737;

httpServer.listen(PORT, () => {
  console.log(`\n🎵 YouTube Music Connect Server`);
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`WebSocket ready for connections\n`);
});
