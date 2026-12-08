import { io, Socket } from 'socket.io-client';

const SERVER_URL = window.location.origin;

let socket: Socket | null = null;
let sessionId: string | null = null;
let isDraggingProgress = false;
let volumeHoldUntil = 0;
let currentState: any = null;
let activeTab: 'now' | 'search' = 'now';
let lastQuery = '';
let lastParams: string | null = null;
let suggestTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

const pairingScreen = document.getElementById('pairing-screen')!;
const controllerScreen = document.getElementById('controller-screen')!;
const codeInput = document.getElementById('code-input') as HTMLInputElement;
const connectBtn = document.getElementById('connect-btn') as HTMLButtonElement;
const errorMessage = document.getElementById('error-message')!;
const pcStatus = document.getElementById('pc-status')!;
const pcStatusText = document.getElementById('pc-status-text')!;
const disconnectBtn = document.getElementById('disconnect-btn')!;
const thumbnail = document.getElementById('thumbnail') as HTMLImageElement;
const trackTitle = document.getElementById('track-title')!;
const trackArtist = document.getElementById('track-artist')!;
const currentTimeEl = document.getElementById('current-time')!;
const durationEl = document.getElementById('duration')!;
const progressFill = document.getElementById('progress-fill') as HTMLElement;
const progressHandle = document.getElementById('progress-handle') as HTMLElement;
const progressBar = document.getElementById('progress-bar')!;
const playPauseBtn = document.getElementById('play-pause-btn')!;
const playIcon = document.getElementById('play-icon')!;
const pauseIcon = document.getElementById('pause-icon')!;
const prevBtn = document.getElementById('prev-btn')!;
const nextBtn = document.getElementById('next-btn')!;
const volumeSlider = document.getElementById('volume-slider') as HTMLInputElement;
const volumeValue = document.getElementById('volume-value')!;
const nowPanel = document.getElementById('now-playing-panel')!;
const searchPanel = document.getElementById('search-panel')!;
const searchForm = document.getElementById('search-form') as HTMLFormElement;
const searchInput = document.getElementById('search-input') as HTMLInputElement;
const suggestionsEl = document.getElementById('suggestions')!;
const chipsEl = document.getElementById('chips')!;
const searchStatus = document.getElementById('search-status')!;
const searchResults = document.getElementById('search-results')!;
const miniPlayer = document.getElementById('mini-player')!;
const miniThumb = document.getElementById('mini-thumb') as HTMLImageElement;
const miniTitle = document.getElementById('mini-title')!;
const miniArtist = document.getElementById('mini-artist')!;
const miniPlay = document.getElementById('mini-play')!;
const miniPlayIcon = document.getElementById('mini-play-icon')!;
const miniPauseIcon = document.getElementById('mini-pause-icon')!;
const toastEl = document.getElementById('toast')!;
const tabNow = document.getElementById('tab-now')!;
const tabSearch = document.getElementById('tab-search')!;

interface MediaItem {
  kind: string;
  title: string;
  subtitle: string;
  thumbnail: string | null;
  play: { videoId?: string; playlistId?: string; params?: string } | null;
  browseId: string | null;
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function showError(message: string) {
  errorMessage.textContent = message;
  setTimeout(() => { errorMessage.textContent = ''; }, 3000);
}

function showToast(message: string) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
    toastEl.classList.remove('show');
  }, 2200);
}

function sendCommand(action: string, value?: number) {
  if (!socket?.connected) return;
  socket.emit('controller:command', { action, value });
}

function request<T = unknown>(type: string, params?: object): Promise<T> {
  return new Promise((resolve, reject) => {
    if (!socket?.connected) {
      reject(new Error('Not connected'));
      return;
    }
    socket.emit('controller:request', { type, params }, (reply: { ok: boolean; data?: T; error?: string }) => {
      if (reply?.ok) resolve(reply.data as T);
      else reject(new Error(reply?.error || 'Request failed'));
    });
  });
}

function setPcConnected(connected: boolean) {
  if (connected) {
    pcStatus.classList.add('connected');
    pcStatusText.textContent = 'PC Connected';
  } else {
    pcStatus.classList.remove('connected');
    pcStatusText.textContent = 'PC Disconnected';
  }
}

function setPlayingIcons(isPlaying: boolean) {
  playIcon.style.display = isPlaying ? 'none' : 'block';
  pauseIcon.style.display = isPlaying ? 'block' : 'none';
  miniPlayIcon.style.display = isPlaying ? 'none' : 'block';
  miniPauseIcon.style.display = isPlaying ? 'block' : 'none';
}

function updateUI(state: any) {
  currentState = state;
  trackTitle.textContent = state.title || 'Not Playing';
  trackArtist.textContent = state.artist || '-';
  miniTitle.textContent = state.title || 'Not Playing';
  miniArtist.textContent = state.artist || '-';

  if (state.thumbnail) {
    thumbnail.src = state.thumbnail;
    miniThumb.src = state.thumbnail;
  }

  currentTimeEl.textContent = formatTime(state.currentTime || 0);
  durationEl.textContent = formatTime(state.duration || 0);

  if (!isDraggingProgress) {
    const progress = state.duration > 0 ? (state.currentTime / state.duration) * 100 : 0;
    progressFill.style.width = `${progress}%`;
    progressHandle.style.left = `${progress}%`;
  }

  setPlayingIcons(Boolean(state.isPlaying));

  // Don't let PC state updates yank the slider while the user is still adjusting it.
  if (state.volume !== undefined && Date.now() >= volumeHoldUntil) {
    volumeSlider.value = state.volume.toString();
    volumeValue.textContent = Math.round(state.volume).toString();
  }
}

function setTab(tab: 'now' | 'search') {
  activeTab = tab;
  tabNow.classList.toggle('active', tab === 'now');
  tabSearch.classList.toggle('active', tab === 'search');
  nowPanel.hidden = tab !== 'now';
  searchPanel.hidden = tab !== 'search';
  miniPlayer.hidden = tab !== 'search';
  if (tab === 'search') searchInput.focus();
}

function connectToSession(code: string) {
  connectBtn.disabled = true;
  connectBtn.textContent = 'Connecting...';

  socket = io(SERVER_URL);

  socket.on('connect', () => {
    socket!.emit('controller:join', { code });
  });

  socket.on('controller:joined', (data: { sessionId: string; pcConnected: boolean }) => {
    sessionId = data.sessionId;
    localStorage.setItem('sessionId', sessionId);
    localStorage.setItem('code', code);
    pairingScreen.style.display = 'none';
    controllerScreen.style.display = 'flex';
    setPcConnected(data.pcConnected);
  });

  socket.on('controller:error', (data: { message: string }) => {
    showError(data.message);
    connectBtn.disabled = false;
    connectBtn.textContent = 'Connect';
  });

  socket.on('state:update', updateUI);
  socket.on('pc:status', (data: { connected: boolean }) => setPcConnected(data.connected));
  socket.on('disconnect', () => {
    pcStatus.classList.remove('connected');
    pcStatusText.textContent = 'Disconnected';
  });
}

function resultButton(item: MediaItem, isTop = false): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'result-row' + (isTop ? ' top' : '');
  btn.innerHTML = `
    <img class="result-thumb" alt="" ${item.thumbnail ? `src="${item.thumbnail.replace(/"/g, '')}"` : ''}>
    <div class="result-text">
      <div class="result-title"></div>
      <div class="result-sub"></div>
    </div>
    <div class="result-kind"></div>
  `;
  btn.querySelector('.result-title')!.textContent = item.title;
  btn.querySelector('.result-sub')!.textContent = item.subtitle;
  btn.querySelector('.result-kind')!.textContent = item.kind;
  btn.addEventListener('click', () => onResultTap(item));
  return btn;
}

async function onResultTap(item: MediaItem) {
  if (item.play) {
    showToast(`Playing on your PC…`);
    try {
      await request('play', item.play);
      showToast(`Playing “${item.title}”`);
      setTab('now');
    } catch (err: any) {
      showToast(err.message || 'Could not play');
    }
    return;
  }
  if (item.kind === 'artist') {
    searchInput.value = item.title;
    await runSearch(item.title, null);
    return;
  }
  showToast('Open that on your PC for now');
}

function renderChips(chips: { label: string; params: string | null; selected: boolean }[]) {
  chipsEl.innerHTML = '';
  if (!chips.length) {
    chipsEl.hidden = true;
    return;
  }
  chipsEl.hidden = false;
  for (const chip of chips) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (chip.selected ? ' selected' : '');
    btn.textContent = chip.label;
    btn.addEventListener('click', () => {
      if (!lastQuery) return;
      runSearch(lastQuery, chip.params);
    });
    chipsEl.appendChild(btn);
  }
}

function renderResults(data: { chips: any[]; top: MediaItem | null; items: MediaItem[] }) {
  searchResults.innerHTML = '';
  renderChips(data.chips || []);
  if (data.top) searchResults.appendChild(resultButton(data.top, true));
  for (const item of data.items || []) searchResults.appendChild(resultButton(item));
  if (!data.top && !(data.items || []).length) {
    searchStatus.textContent = 'No results';
  }
}

async function runSearch(query: string, params: string | null) {
  const q = query.trim();
  if (!q) return;
  lastQuery = q;
  lastParams = params;
  suggestionsEl.hidden = true;
  suggestionsEl.innerHTML = '';
  searchStatus.classList.remove('error');
  searchStatus.textContent = 'Searching…';
  searchResults.innerHTML = '';
  try {
    const data = await request<{ chips: any[]; top: MediaItem | null; items: MediaItem[] }>('search', { query: q, params });
    searchStatus.textContent = data.items?.length || data.top
      ? `${(data.items?.length || 0) + (data.top ? 1 : 0)} results`
      : 'No results';
    renderResults(data);
  } catch (err: any) {
    searchStatus.classList.add('error');
    searchStatus.textContent = err.message || 'Search failed';
  }
}

async function loadSuggestions(input: string) {
  if (input.trim().length < 2) {
    suggestionsEl.hidden = true;
    suggestionsEl.innerHTML = '';
    return;
  }
  try {
    const list = await request<string[]>('suggest', { input });
    suggestionsEl.innerHTML = '';
    if (!list?.length) {
      suggestionsEl.hidden = true;
      return;
    }
    for (const text of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'suggestion';
      btn.textContent = text;
      btn.addEventListener('click', () => {
        searchInput.value = text;
        suggestionsEl.hidden = true;
        runSearch(text, null);
      });
      suggestionsEl.appendChild(btn);
    }
    suggestionsEl.hidden = false;
  } catch {
    suggestionsEl.hidden = true;
  }
}

connectBtn.addEventListener('click', () => {
  const code = codeInput.value.trim();
  if (code.length !== 6) {
    showError('Please enter a 6-digit code');
    return;
  }
  connectToSession(code);
});

codeInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') connectBtn.click();
});

codeInput.addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement;
  input.value = input.value.replace(/[^0-9]/g, '');
});

disconnectBtn.addEventListener('click', () => {
  socket?.disconnect();
  localStorage.removeItem('sessionId');
  localStorage.removeItem('code');
  pairingScreen.style.display = 'flex';
  controllerScreen.style.display = 'none';
  codeInput.value = '';
  connectBtn.disabled = false;
  connectBtn.textContent = 'Connect';
  setTab('now');
});

tabNow.addEventListener('click', () => setTab('now'));
tabSearch.addEventListener('click', () => setTab('search'));
miniPlayer.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('#mini-play')) return;
  setTab('now');
});
miniPlay.addEventListener('click', (e) => {
  e.stopPropagation();
  sendCommand('PLAY_PAUSE');
});

searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  runSearch(searchInput.value, null);
});

searchInput.addEventListener('input', () => {
  if (suggestTimer) clearTimeout(suggestTimer);
  suggestTimer = setTimeout(() => loadSuggestions(searchInput.value), 280);
});

playPauseBtn.addEventListener('click', () => sendCommand('PLAY_PAUSE'));
prevBtn.addEventListener('click', () => sendCommand('PREVIOUS'));
nextBtn.addEventListener('click', () => sendCommand('NEXT'));

progressBar.addEventListener('touchstart', (e) => {
  isDraggingProgress = true;
  e.preventDefault();
});

progressBar.addEventListener('touchmove', (e) => {
  if (!isDraggingProgress || !currentState) return;
  e.preventDefault();
  const touch = e.touches[0];
  const rect = progressBar.getBoundingClientRect();
  const percent = Math.max(0, Math.min(1, (touch.clientX - rect.left) / rect.width));
  progressFill.style.width = `${percent * 100}%`;
  progressHandle.style.left = `${percent * 100}%`;
});

progressBar.addEventListener('touchend', (e) => {
  if (!isDraggingProgress || !currentState) return;
  e.preventDefault();
  const touch = e.changedTouches[0];
  const rect = progressBar.getBoundingClientRect();
  const percent = Math.max(0, Math.min(1, (touch.clientX - rect.left) / rect.width));
  sendCommand('SEEK', percent * currentState.duration);
  isDraggingProgress = false;
});

progressBar.addEventListener('click', (e) => {
  if (!currentState) return;
  const rect = progressBar.getBoundingClientRect();
  const percent = (e.clientX - rect.left) / rect.width;
  sendCommand('SEEK', percent * currentState.duration);
});

volumeSlider.addEventListener('input', (e) => {
  const volume = parseInt((e.target as HTMLInputElement).value);
  volumeValue.textContent = volume.toString();
  volumeHoldUntil = Date.now() + 2500;
  sendCommand('VOLUME', volume);
});

const savedCode = localStorage.getItem('code');
if (savedCode) {
  codeInput.value = savedCode;
  setTimeout(() => connectBtn.click(), 500);
}
