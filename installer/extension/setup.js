"use strict";
// Setup page script - auto-detects IP and configures extension
const detectionStatus = document.getElementById('detection-status');
const ipDisplay = document.getElementById('ip-display');
const ipInput = document.getElementById('ip-input');
const saveBtn = document.getElementById('save-btn');
const setupView = document.getElementById('setup-view');
const successView = document.getElementById('success-view');
const doneBtn = document.getElementById('done-btn');
let detectedIP = null;
// Method 1: Use WebRTC to detect local IP
async function detectIPWebRTC() {
    return new Promise((resolve) => {
        const pc = new RTCPeerConnection({
            iceServers: []
        });
        pc.createDataChannel('');
        pc.onicecandidate = (event) => {
            if (!event.candidate) {
                pc.close();
                resolve(null);
                return;
            }
            const candidate = event.candidate.candidate;
            const ipRegex = /([0-9]{1,3}(\.[0-9]{1,3}){3})/;
            const match = ipRegex.exec(candidate);
            if (match) {
                const ip = match[1];
                // Filter out localhost and common non-local IPs
                if (!ip.startsWith('127.') && !ip.startsWith('0.')) {
                    pc.close();
                    resolve(ip);
                    return;
                }
            }
        };
        pc.createOffer()
            .then(offer => pc.setLocalDescription(offer))
            .catch(() => resolve(null));
        // Timeout after 3 seconds
        setTimeout(() => {
            pc.close();
            resolve(null);
        }, 3000);
    });
}
// Method 2: Try to get IP from local network request
async function detectIPFromServer() {
    try {
        // Try common gateway addresses
        const response = await fetch('http://localhost:3737/health', {
            method: 'GET',
            mode: 'no-cors'
        });
        // If server is running locally, we can't get IP this way
        return null;
    }
    catch {
        return null;
    }
}
// Auto-detect IP address
async function autoDetectIP() {
    console.log('Starting IP detection...');
    // Try WebRTC first
    const ip = await detectIPWebRTC();
    if (ip) {
        detectedIP = ip;
        showDetectedIP(ip);
        return;
    }
    // If WebRTC fails, provide manual entry
    showManualEntry();
}
function showDetectedIP(ip) {
    detectionStatus.innerHTML = `
    <span style="color: #4ade80;">✓</span>
    <span>Detected IP: <strong>${ip}</strong></span>
  `;
    ipInput.value = ip;
    ipDisplay.style.display = 'flex';
    saveBtn.disabled = false;
}
function showManualEntry() {
    detectionStatus.innerHTML = `
    <span style="color: #fbbf24;">⚠</span>
    <span>Couldn't auto-detect. Please enter your IP manually:</span>
  `;
    ipDisplay.style.display = 'flex';
    ipInput.placeholder = 'Enter your PC\'s IP (e.g., 192.168.1.100)';
    ipInput.focus();
}
// Validate IP address format
function isValidIP(ip) {
    const parts = ip.split('.');
    if (parts.length !== 4)
        return false;
    return parts.every(part => {
        const num = parseInt(part, 10);
        return num >= 0 && num <= 255 && part === num.toString();
    });
}
// Enable save button when valid IP is entered
ipInput.addEventListener('input', () => {
    const ip = ipInput.value.trim();
    saveBtn.disabled = !isValidIP(ip);
});
// Save configuration
saveBtn.addEventListener('click', async () => {
    const ip = ipInput.value.trim();
    if (!isValidIP(ip)) {
        alert('Please enter a valid IP address');
        return;
    }
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
        // Save to chrome storage
        await chrome.storage.local.set({
            serverIP: ip,
            setupComplete: true
        });
        // Show success
        setupView.style.display = 'none';
        successView.classList.add('show');
    }
    catch (error) {
        console.error('Failed to save configuration:', error);
        alert('Failed to save configuration. Please try again.');
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Configuration';
    }
});
// Done button - close setup and open popup
doneBtn.addEventListener('click', () => {
    chrome.action.openPopup();
    window.close();
});
// Start auto-detection on load
autoDetectIP();
// Check if already configured
chrome.storage.local.get(['setupComplete', 'serverIP'], (result) => {
    if (result.setupComplete && result.serverIP) {
        // Already configured, show current config
        detectedIP = result.serverIP;
        showDetectedIP(result.serverIP);
        detectionStatus.innerHTML = `
      <span style="color: #4ade80;">✓</span>
      <span>Current configuration: <strong>${result.serverIP}</strong></span>
    `;
    }
});
