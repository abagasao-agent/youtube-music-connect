// @ts-ignore - socket.io library loaded from lib folder
import { io } from './lib/socket.io.esm.min.js';

// The relay server always runs on this same PC; only the phone needs the LAN address.
const SERVER_URL = 'http://127.0.0.1:3737';

let socket: any | null = null;
let currentCode: string | null = null;
let phoneUrls: string[] = [];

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

function setBadge(text: string, color: string) {
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
}

function connectToServer() {
  if (socket) return;

  socket = io(SERVER_URL, {
    // Service workers have no XMLHttpRequest, so long-polling cannot work here.
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: Infinity
  });

  socket.on('connect', () => {
    chrome.storage.local.get(['sessionId'], (result) => {
      socket.emit('pc:register', { sessionId: result.sessionId });
    });
  });

  socket.on('pc:registered', (data: { sessionId: string; code: string; phoneUrls?: string[] }) => {
    currentCode = data.code;
    phoneUrls = data.phoneUrls ?? [];
    chrome.storage.local.set({ sessionId: data.sessionId, phoneUrls });
    setBadge(currentCode, '#ff0000');
  });

  socket.on('command', (command: any) => {
    if (currentState?.tabId) {
      chrome.tabs.sendMessage(currentState.tabId, {
        type: 'CONTROL',
        action: command.action,
        value: command.value
      }).catch((err) => {
        console.warn('Failed to send command to YouTube Music tab:', err);
      });
    }
  });

  socket.on('disconnect', () => {
    currentCode = null;
    setBadge('!', '#888888');
  });

  socket.on('connect_error', () => {
    currentCode = null;
    setBadge('!', '#888888');
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'STATE_UPDATE' && sender.tab?.id) {
    currentState = { tabId: sender.tab.id, ...message.data };
    if (socket?.connected) {
      socket.emit('pc:state', message.data);
    }
  } else if (message.type === 'GET_STATUS') {
    sendResponse({
      connected: Boolean(socket?.connected),
      code: currentCode,
      phoneUrls,
      hasMusicTab: Boolean(currentState)
    });
  }
});

setBadge('!', '#888888');
connectToServer();
