"use strict";
const codeElement = document.getElementById('code');
const statusElement = document.getElementById('status');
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
