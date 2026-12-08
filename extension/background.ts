import { io, type Socket } from 'socket.io-client';

// The relay server always runs on this same PC; only the phone needs the LAN address.
const SERVER_URL = 'http://127.0.0.1:3737';

let socket: Socket | null = null;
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

interface PhoneRequest {
  id: string;
  controllerId: string;
  type: string;
  params?: any;
}

let currentState: PlayerState | null = null;

// Phone request type -> page bridge command and its arguments. Nothing else reaches the page.
const REQUESTS: Record<string, (p: any) => unknown[]> = {
  search: (p) => [String(p?.query ?? '').slice(0, 200), p?.params ?? null],
  suggest: (p) => [String(p?.input ?? '').slice(0, 200)],
  play: (p) => [{ videoId: p?.videoId, playlistId: p?.playlistId, params: p?.params }],
};

function setBadge(text: string, color: string) {
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
}

async function findMusicTab(): Promise<number | null> {
  if (currentState?.tabId) {
    try {
      const tab = await chrome.tabs.get(currentState.tabId);
      if (tab.url?.startsWith('https://music.youtube.com/')) return currentState.tabId;
    } catch { /* tab was closed */ }
  }
  const tabs = await chrome.tabs.query({ url: 'https://music.youtube.com/*' });
  return tabs.find((t) => t.audible)?.id ?? tabs[0]?.id ?? null;
}

async function handleRequest(req: PhoneRequest): Promise<unknown> {
  const toArgs = REQUESTS[req.type];
  if (!toArgs) throw new Error(`Unknown request: ${req.type}`);
  const tabId = await findMusicTab();
  if (tabId === null) throw new Error('Open music.youtube.com in Chrome on your PC');
  let reply: any;
  try {
    reply = await chrome.tabs.sendMessage(tabId, { type: 'BRIDGE', cmd: req.type, args: toArgs(req.params) });
  } catch {
    throw new Error('Reload the YouTube Music tab on your PC, then try again');
  }
  if (!reply) throw new Error('Reload the YouTube Music tab on your PC, then try again');
  if (!reply.ok) throw new Error(reply.error || 'YouTube Music could not do that');
  return reply.result;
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
      socket?.emit('pc:register', { sessionId: result.sessionId });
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

  socket.on('request', async (req: PhoneRequest) => {
    try {
      const data = await handleRequest(req);
      socket?.emit('pc:response', { id: req.id, controllerId: req.controllerId, ok: true, data });
    } catch (err: any) {
      socket?.emit('pc:response', { id: req.id, controllerId: req.controllerId, ok: false, error: String(err?.message ?? err) });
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
