"use strict";
const codeElement = document.getElementById('code');
const statusElement = document.getElementById('status');
const settingsLink = document.getElementById('settings-link');
// Check if setup is complete
chrome.storage.local.get(['setupComplete'], (result) => {
    if (!result.setupComplete) {
        // Show setup required message
        codeElement.textContent = '------';
        statusElement.className = 'status disconnected';
        statusElement.innerHTML = '⚠️ Setup required - <a href="#" id="open-setup" style="color: #ff0000;">Click here</a>';
        document.getElementById('open-setup')?.addEventListener('click', (e) => {
            e.preventDefault();
            chrome.runtime.openOptionsPage();
        });
        return;
    }
    // Request code from background
    chrome.runtime.sendMessage({ type: 'GET_CODE' }, (response) => {
        if (response?.code) {
            codeElement.textContent = response.code;
            statusElement.className = 'status connected';
            statusElement.textContent = '✓ Connected to server';
        }
        else {
            codeElement.textContent = '------';
            statusElement.className = 'status disconnected';
            statusElement.textContent = '✗ Not connected';
        }
    });
});
// Settings link
settingsLink.addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
});
