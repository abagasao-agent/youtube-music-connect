// @ts-ignore - socket.io library loaded from lib folder
import { io } from './lib/socket.io.esm.min.js';

let SERVER_URL = 'http://localhost:3737';
let socket: any | null = null;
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

// Initialize - load configuration and connect
async function initialize() {
  // Load server IP from storage
  const result = await chrome.storage.local.get(['serverIP', 'setupComplete']);
  
  if (result.setupComplete && result.serverIP) {
    SERVER_URL = `http://${result.serverIP}:3737`;
    console.log('Using configured server:', SERVER_URL);
    connectToServer();
  } else {
    // Show setup page on first install
    console.log('Setup required - opening setup page');
    chrome.action.setBadgeText({ text: '!' });
    chrome.action.setBadgeBackgroundColor({ color: '#fbbf24' });
  }
}

// Listen for storage changes (when setup is completed)
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.serverIP) {
    SERVER_URL = `http://${changes.serverIP.newValue}:3737`;
    console.log('Server URL updated:', SERVER_URL);
    
    // Reconnect with new URL
    if (socket) {
      socket.disconnect();
    }
    connectToServer();
  }
});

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

  socket.on('connect_error', (error: any) => {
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

// Start initialization
initialize();

console.log('YouTube Music Connect background service worker loaded');
