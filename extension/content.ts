console.log('YouTube Music Connect content script loaded');

let lastState = {
  title: '',
  artist: '',
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 100,
  thumbnail: ''
};

function getPlayer(): HTMLVideoElement | null {
  return document.querySelector('video');
}

function getTitle(): string {
  const titleElement = document.querySelector('.title.style-scope.ytmusic-player-bar');
  return titleElement?.textContent?.trim() || 'Unknown';
}

function getArtist(): string {
  const artistElement = document.querySelector('.byline.style-scope.ytmusic-player-bar');
  return artistElement?.textContent?.trim() || 'Unknown';
}

function getThumbnail(): string {
  const img = document.querySelector('#song-image img') as HTMLImageElement;
  return img?.src || '';
}

function getPlayPauseButton(): HTMLElement | null {
  return document.querySelector('#play-pause-button');
}

function getNextButton(): HTMLElement | null {
  return document.querySelector('.next-button');
}

function getPreviousButton(): HTMLElement | null {
  return document.querySelector('.previous-button');
}

function getVolume(): number {
  // Prefer the YouTube Music slider; the <video> volume alone is not the source of truth.
  const slider = document.querySelector('#volume-slider') as HTMLInputElement | null;
  if (slider && slider.value !== '' && !Number.isNaN(Number(slider.value))) {
    return Number(slider.value);
  }
  const player = getPlayer();
  return player ? player.volume * 100 : 100;
}

function extractState() {
  const player = getPlayer();
  if (!player) return null;

  return {
    title: getTitle(),
    artist: getArtist(),
    isPlaying: !player.paused,
    currentTime: player.currentTime,
    duration: player.duration,
    volume: getVolume(),
    thumbnail: getThumbnail()
  };
}

function sendStateUpdate() {
  const state = extractState();
  if (!state) return;

  const hasChanged = 
    state.title !== lastState.title ||
    state.artist !== lastState.artist ||
    state.isPlaying !== lastState.isPlaying ||
    Math.abs(state.currentTime - lastState.currentTime) > 1 ||
    Math.abs(state.volume - lastState.volume) > 1;

  if (hasChanged) {
    lastState = state;
    chrome.runtime.sendMessage({
      type: 'STATE_UPDATE',
      data: state
    }).catch(() => {
      console.log('Failed to send state update');
    });
  }
}

// Relay to page-bridge.js, which runs in the page's own context.
const bridgeCalls = new Map<string, (reply: any) => void>();
window.addEventListener('message', (event) => {
  if (event.source !== window || event.data?.source !== 'ytmc-page') return;
  bridgeCalls.get(event.data.id)?.(event.data);
  bridgeCalls.delete(event.data.id);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'BRIDGE') return;
  const id = Math.random().toString(36).slice(2);
  bridgeCalls.set(id, sendResponse);
  window.postMessage({ source: 'ytmc-content', id, cmd: message.cmd, args: message.args }, location.origin);
  return true;
});

// Listen for control commands
chrome.runtime.onMessage.addListener((message) => {
  if (message.type !== 'CONTROL') return;

  const player = getPlayer();
  if (!player) return;

  switch (message.action) {
    case 'PLAY_PAUSE':
      const playPauseBtn = getPlayPauseButton();
      playPauseBtn?.click();
      break;

    case 'NEXT':
      const nextBtn = getNextButton();
      nextBtn?.click();
      break;

    case 'PREVIOUS':
      const prevBtn = getPreviousButton();
      prevBtn?.click();
      break;

    case 'SEEK':
      player.currentTime = message.value;
      break;

    case 'VOLUME': {
      // Ask the page-context bridge so YTM's own player keeps the new level.
      const id = Math.random().toString(36).slice(2);
      bridgeCalls.set(id, () => setTimeout(sendStateUpdate, 150));
      window.postMessage({ source: 'ytmc-content', id, cmd: 'setVolume', args: [message.value] }, location.origin);
      return;
    }
  }

  setTimeout(sendStateUpdate, 100);
});

// Monitor player state
const player = getPlayer();
if (player) {
  player.addEventListener('play', sendStateUpdate);
  player.addEventListener('pause', sendStateUpdate);
  player.addEventListener('timeupdate', sendStateUpdate);
  player.addEventListener('volumechange', sendStateUpdate);
  player.addEventListener('loadedmetadata', sendStateUpdate);
}

// Watch for DOM changes
const observer = new MutationObserver(sendStateUpdate);
const playerBar = document.querySelector('ytmusic-player-bar');
if (playerBar) {
  observer.observe(playerBar, {
    childList: true,
    subtree: true,
    characterData: true
  });
}

setTimeout(sendStateUpdate, 1000);
setInterval(sendStateUpdate, 2000);
