"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const cors_1 = __importDefault(require("cors"));
const nanoid_1 = require("nanoid");
const app = (0, express_1.default)();
const httpServer = (0, http_1.createServer)(app);
const io = new socket_io_1.Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use(express_1.default.static('web-dist'));
const sessions = new Map();
const socketToSession = new Map();
// Generate a 6-digit pairing code
function generateCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}
// Find session by code
function findSessionByCode(code) {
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
    socket.on('pc:register', (data) => {
        let session;
        if (data.sessionId && sessions.has(data.sessionId)) {
            // Rejoin existing session
            session = sessions.get(data.sessionId);
            session.pcSocketId = socket.id;
            console.log(`PC rejoined session ${session.id} with code ${session.code}`);
        }
        else {
            // Create new session
            const code = generateCode();
            session = {
                id: (0, nanoid_1.nanoid)(),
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
        if (!sessionId)
            return;
        const session = sessions.get(sessionId);
        if (!session)
            return;
        session.currentState = state;
        // Broadcast to all controllers
        session.controllerSocketIds.forEach(controllerId => {
            io.to(controllerId).emit('state:update', state);
        });
    });
    // Controller connects with pairing code
    socket.on('controller:join', (data) => {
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
        if (!sessionId)
            return;
        const session = sessions.get(sessionId);
        if (!session || !session.pcSocketId)
            return;
        // Forward command to PC
        io.to(session.pcSocketId).emit('command', command);
    });
    // Handle disconnection
    socket.on('disconnect', () => {
        console.log(`Client disconnected: ${socket.id}`);
        const sessionId = socketToSession.get(socket.id);
        if (!sessionId)
            return;
        const session = sessions.get(sessionId);
        if (!session)
            return;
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
