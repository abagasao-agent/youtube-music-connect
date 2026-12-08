# YouTube Music Connect - Architecture

## Overview

This project enables cross-device control of YouTube Music, allowing you to control playback on your PC from your phone's browser, similar to Spotify Connect.

## System Components

### 1. Relay Server (`server/`)
**Technology:** Node.js, Express, Socket.io  
**Purpose:** WebSocket relay to bridge PC and phone

**Responsibilities:**
- Manage WebSocket connections from both PC extension and phone browsers
- Generate and validate 6-digit pairing codes
- Route messages between devices
- Track session state (which PC is paired with which controllers)
- Handle device disconnections gracefully

**Key Features:**
- Real-time bidirectional communication
- Session persistence (up to 24 hours)
- Multiple controllers can connect to same PC
- Automatic cleanup of stale sessions

### 2. Chrome Extension (`extension/`)
**Technology:** TypeScript, Chrome Manifest V3, Socket.io-client

**Components:**

#### Background Worker (`background.ts`)
- Maintains WebSocket connection to server
- Manages session ID and pairing code
- Routes commands between server and content script
- Displays pairing code in extension badge
- Handles reconnection logic

#### Content Script (`content.ts`)
- Injected into YouTube Music tabs (`music.youtube.com`)
- Monitors DOM for playback state changes
- Extracts: title, artist, thumbnail, play state, time, volume
- Executes playback commands by simulating clicks
- Sends state updates every 2 seconds

#### Popup (`popup.html/ts`)
- Shows current 6-digit pairing code
- Displays connection status
- Provides instructions for pairing

### 3. Web Controller (`web/`)
**Technology:** TypeScript, Vite, Socket.io-client

**Features:**
- Mobile-first responsive design
- Touch-optimized controls
- Real-time state synchronization
- Pairing code entry screen
- Full playback controller with:
  - Album artwork display
  - Track info (title, artist)
  - Play/pause button
  - Previous/next track buttons
  - Seekable progress bar
  - Volume slider
  - PC connection status indicator

## Data Flow

```
┌─────────────────────┐
│   YouTube Music     │
│   (PC Browser Tab)  │
└──────────┬──────────┘
           │ DOM Events
           ↓
┌─────────────────────┐
│  Content Script     │
│  - Monitors state   │
│  - Executes commands│
└──────────┬──────────┘
           │ Chrome Messages
           ↓
┌─────────────────────┐
│  Background Worker  │◄──┐
│  - Socket.io client │   │
└──────────┬──────────┘   │
           │ WebSocket    │ Reconnection
           ↓              │
┌─────────────────────┐   │
│   Relay Server      │───┘
│   - Session mgmt    │
│   - Message routing │
└──────────┬──────────┘
           │ WebSocket
           ↓
┌─────────────────────┐
│  Web Controller     │
│  (Phone Browser)    │
│  - Socket.io client │
└─────────────────────┘
```

## Message Types

### PC → Server
- `pc:register` - Register/rejoin with session ID
- `pc:state` - Send current playback state

### Server → PC
- `pc:registered` - Confirm registration with session ID and code
- `command` - Forward control command from phone

### Phone → Server
- `controller:join` - Join session with 6-digit code
- `controller:command` - Send playback command

### Server → Phone
- `controller:joined` - Confirm connection
- `controller:error` - Report invalid code
- `state:update` - Forward playback state from PC
- `pc:status` - Notify of PC connection status

### Content Script Commands
- `PLAY_PAUSE` - Toggle playback
- `NEXT` - Skip to next track
- `PREVIOUS` - Skip to previous track
- `SEEK` - Seek to position (seconds)
- `VOLUME` - Set volume (0-100)

## State Management

### Server State
```typescript
interface Session {
  id: string;              // nanoid
  code: string;            // 6-digit number
  pcSocketId: string | null;
  controllerSocketIds: Set<string>;
  currentState: PlayerState | null;
  createdAt: number;
}
```

### Player State
```typescript
interface PlayerState {
  title: string;
  artist: string;
  isPlaying: boolean;
  currentTime: number;     // seconds
  duration: number;        // seconds
  volume: number;          // 0-100
  thumbnail: string;       // URL
}
```

## Security Considerations

### Current Implementation
- **No authentication** - Anyone with the code can connect
- **No encryption** - Uses plain HTTP and WebSocket
- **Local network only** - Designed for same WiFi

### Production Recommendations
1. **Add HTTPS/WSS** - Use TLS encryption
2. **Authentication** - User accounts or at minimum code expiration
3. **Rate limiting** - Prevent abuse
4. **CORS policies** - Restrict origins
5. **Input validation** - Sanitize all messages
6. **Code complexity** - Use longer codes or add timeout
7. **Session limits** - Max controllers per PC

## Network Requirements

### Ports
- **3737** - HTTP server and WebSocket (configurable via PORT env var)

### Firewall
- PC must allow incoming connections on port 3737
- Both devices must be on same local network (or use port forwarding)

### Bandwidth
- **Minimal** - Only state updates (~1KB every 2 seconds)
- WebSocket provides efficient bidirectional communication

## Extension Permissions

```json
{
  "permissions": ["tabs", "storage"],
  "host_permissions": ["https://music.youtube.com/*"]
}
```

- **tabs** - Query and message YouTube Music tabs
- **storage** - Persist session ID for reconnection
- **host_permissions** - Inject content script into YouTube Music

## Build Process

1. **Extension**: TypeScript → JavaScript (ES2020 modules)
2. **Server**: TypeScript → JavaScript (CommonJS)
3. **Web**: Vite bundles TypeScript + CSS → optimized static files

## Development vs Production

### Development (`npm run dev`)
- Server runs with tsx watch (auto-reload)
- Extension compiles in watch mode
- Web runs on Vite dev server (HMR)

### Production (`npm run build`)
- All TypeScript compiled to JavaScript
- Web app bundled and minified
- Ready for deployment

## Deployment Options

### Local Network (Current)
- Run server on PC
- Access from same WiFi

### Cloud Hosting
- Deploy server to VPS (Heroku, DigitalOcean, etc.)
- Update extension SERVER_URL to public endpoint
- Add HTTPS with reverse proxy

### Docker
```dockerfile
FROM node:20
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
RUN npm run build
EXPOSE 3737
CMD ["npm", "run", "server:start"]
```

## Future Enhancements

### Planned Features
- Multiple PC support
- Queue management
- Lyrics display
- Persistent sessions across browser restarts
- Native apps (Electron, React Native)
- Chromecast support
- Spotify integration

### Technical Improvements
- End-to-end encryption
- P2P WebRTC for lower latency
- Service worker for offline support
- Progressive Web App features
- Better error recovery
- Analytics and monitoring

## Browser Compatibility

### Chrome Extension
- Chrome 88+ (Manifest V3)
- Edge 88+ (Chromium-based)

### Web Controller
- Any modern mobile browser
- iOS Safari 13+
- Android Chrome 80+
- Firefox Mobile
- Samsung Internet

## Performance

### Latency
- **Command execution**: < 100ms typical
- **State updates**: 2 second polling interval
- **WebSocket overhead**: Minimal (~50 bytes per message)

### Resource Usage
- **Server**: < 50MB RAM idle
- **Extension**: < 20MB RAM
- **Web controller**: < 30MB RAM

### Scalability
- Current: Designed for single user (1 PC, multiple phones)
- Can scale to: 100s of users per server instance
- WebSocket connections are lightweight
