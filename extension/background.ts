import { io, Socket } from 'socket.io-client';

const SERVER_URL = 'http://localhost:3737';

let socket: Socket | null = null;
let sessionId: string | null = null;
let currentCode: string | null = null;

interface PlayerState {
  tabId: number;
  title: string;
  artist: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  thumbnail: string;
}

let currentState: PlayerState | null = null;

// Connect to server
function connectToServer() {
  if (socket?.connected) return;

  console.log('Connecting to server...');
  socket = io(SERVER_URL, {
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 10
  });

  socket.on('connect', () => {
    console.log('Connected to server');
    
    // Register this PC (rejoin if we have a session)
    chrome.storage.local.get(['sessionId'], (result) => {
      socket!.emit('pc:register', { sessionId: result.sessionId });
    });
  });

  socket.on('pc:registered', (data: { sessionId: string; code: string }) => {
    sessionId = data.sessionId;
    currentCode = data.code;
    
    // Save session ID for reconnection
    chrome.storage.local.set({ sessionId });
    
    console.log(`Registered with session ${sessionId}, code: ${currentCode}`);
    
    // Update badge with code
    chrome.action.setBadgeText({ text: currentCode });
    chrome.action.setBadgeBackgroundColor({ color: '#ff0000' });
  });

  socket.on('command', (command: any) => {
    console.log('Received command:', command);
    
    // Forward command to YouTube Music tab
    if (currentState?.tabId) {
      chrome.tabs.sendMessage(currentState.tabId, {
        type: 'CONTROL',
        action: command.action,
        value: command.value
      }).catch(err => {
        console.error('Failed to send command to tab:', err);
      });
    }
  });

  socket.on('disconnect', () => {
    console.log('Disconnected from server');
    chrome.action.setBadgeText({ text: '!' });
    chrome.action.setBadgeBackgroundColor({ color: '#888888' });
  });

  socket.on('connect_error', (error) => {
    console.error('Connection error:', error);
  });
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type === 'STATE_UPDATE' && sender.tab?.id) {
    currentState = {
      tabId: sender.tab.id,
      ...message.data
    };
    
    // Send state to server
    if (socket?.connected) {
      socket.emit('pc:state', message.data);
    }
  } else if (message.type === 'GET_CODE') {
    return Promise.resolve({ code: currentCode });
  }
});

// Start connection
connectToServer();

console.log('YouTube Music Connect background service worker loaded');
