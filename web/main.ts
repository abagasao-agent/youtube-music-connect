import { io, Socket } from 'socket.io-client';

const SERVER_URL = window.location.origin;

let socket: Socket | null = null;
let sessionId: string | null = null;
let isDraggingProgress = false;

// Screens
const pairingScreen = document.getElementById('pairing-screen')!;
const controllerScreen = document.getElementById('controller-screen')!;

// Pairing elements
const codeInput = document.getElementById('code-input') as HTMLInputElement;
const connectBtn = document.getElementById('connect-btn') as HTMLButtonElement;
const errorMessage = document.getElementById('error-message')!;

// Controller elements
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

let currentState: any = null;

function formatTime(seconds: number): string {
  if (!isFinite(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function showError(message: string) {
  errorMessage.textContent = message;
  setTimeout(() => {
    errorMessage.textContent = '';
  }, 3000);
}

function sendCommand(action: string, value?: number) {
  if (!socket?.connected) return;
  socket.emit('controller:command', { action, value });
}

function updateUI(state: any) {
  currentState = state;
  
  trackTitle.textContent = state.title || 'Not Playing';
  trackArtist.textContent = state.artist || '-';
  
  if (state.thumbnail) {
    thumbnail.src = state.thumbnail;
  }
  
  currentTimeEl.textContent = formatTime(state.currentTime || 0);
  durationEl.textContent = formatTime(state.duration || 0);
  
  if (!isDraggingProgress) {
    const progress = state.duration > 0 ? (state.currentTime / state.duration) * 100 : 0;
    progressFill.style.width = `${progress}%`;
    progressHandle.style.left = `${progress}%`;
  }
  
  if (state.isPlaying) {
    playIcon.style.display = 'none';
    pauseIcon.style.display = 'block';
  } else {
    playIcon.style.display = 'block';
    pauseIcon.style.display = 'none';
  }
  
  if (state.volume !== undefined) {
    volumeSlider.value = state.volume.toString();
    volumeValue.textContent = Math.round(state.volume).toString();
  }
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
    controllerScreen.style.display = 'block';
    
    if (data.pcConnected) {
      pcStatus.classList.add('connected');
      pcStatusText.textContent = 'PC Connected';
    } else {
      pcStatus.classList.remove('connected');
      pcStatusText.textContent = 'PC Disconnected';
    }
  });
  
  socket.on('controller:error', (data: { message: string }) => {
    showError(data.message);
    connectBtn.disabled = false;
    connectBtn.textContent = 'Connect';
  });
  
  socket.on('state:update', (state) => {
    updateUI(state);
  });
  
  socket.on('pc:status', (data: { connected: boolean }) => {
    if (data.connected) {
      pcStatus.classList.add('connected');
      pcStatusText.textContent = 'PC Connected';
    } else {
      pcStatus.classList.remove('connected');
      pcStatusText.textContent = 'PC Disconnected';
    }
  });
  
  socket.on('disconnect', () => {
    pcStatus.classList.remove('connected');
    pcStatusText.textContent = 'Disconnected';
  });
}

// Event listeners
connectBtn.addEventListener('click', () => {
  const code = codeInput.value.trim();
  if (code.length !== 6) {
    showError('Please enter a 6-digit code');
    return;
  }
  connectToSession(code);
});

codeInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    connectBtn.click();
  }
});

codeInput.addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement;
  input.value = input.value.replace(/[^0-9]/g, '');
});

disconnectBtn.addEventListener('click', () => {
  if (socket) {
    socket.disconnect();
  }
  localStorage.removeItem('sessionId');
  localStorage.removeItem('code');
  pairingScreen.style.display = 'flex';
  controllerScreen.style.display = 'none';
  codeInput.value = '';
});

playPauseBtn.addEventListener('click', () => {
  sendCommand('PLAY_PAUSE');
});

prevBtn.addEventListener('click', () => {
  sendCommand('PREVIOUS');
});

nextBtn.addEventListener('click', () => {
  sendCommand('NEXT');
});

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
  const newTime = percent * currentState.duration;
  
  sendCommand('SEEK', newTime);
  isDraggingProgress = false;
});

progressBar.addEventListener('click', (e) => {
  if (!currentState) return;
  
  const rect = progressBar.getBoundingClientRect();
  const percent = (e.clientX - rect.left) / rect.width;
  const newTime = percent * currentState.duration;
  
  sendCommand('SEEK', newTime);
});

volumeSlider.addEventListener('input', (e) => {
  const volume = parseInt((e.target as HTMLInputElement).value);
  volumeValue.textContent = volume.toString();
  sendCommand('VOLUME', volume);
});

// Auto-reconnect if we have a saved session
const savedCode = localStorage.getItem('code');
if (savedCode) {
  codeInput.value = savedCode;
  setTimeout(() => {
    connectBtn.click();
  }, 500);
}
