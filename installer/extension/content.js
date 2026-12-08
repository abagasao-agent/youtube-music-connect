"use strict";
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
function getPlayer() {
    return document.querySelector('video');
}
function getTitle() {
    const titleElement = document.querySelector('.title.style-scope.ytmusic-player-bar');
    return titleElement?.textContent?.trim() || 'Unknown';
}
function getArtist() {
    const artistElement = document.querySelector('.byline.style-scope.ytmusic-player-bar');
    return artistElement?.textContent?.trim() || 'Unknown';
}
function getThumbnail() {
    const img = document.querySelector('#song-image img');
    return img?.src || '';
}
function getPlayPauseButton() {
    return document.querySelector('#play-pause-button');
}
function getNextButton() {
    return document.querySelector('.next-button');
}
function getPreviousButton() {
    return document.querySelector('.previous-button');
}
function extractState() {
    const player = getPlayer();
    if (!player)
        return null;
    return {
        title: getTitle(),
        artist: getArtist(),
        isPlaying: !player.paused,
        currentTime: player.currentTime,
        duration: player.duration,
        volume: player.volume * 100,
        thumbnail: getThumbnail()
    };
}
function sendStateUpdate() {
    const state = extractState();
    if (!state)
        return;
    const hasChanged = state.title !== lastState.title ||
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
// Listen for control commands
chrome.runtime.onMessage.addListener((message) => {
    if (message.type !== 'CONTROL')
        return;
    const player = getPlayer();
    if (!player)
        return;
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
        case 'VOLUME':
            player.volume = message.value / 100;
            break;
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
