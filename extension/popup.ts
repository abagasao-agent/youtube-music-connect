const codeElement = document.getElementById('code')!;
const statusElement = document.getElementById('status')!;
const phoneUrlElement = document.getElementById('phone-url')!;
const connectSteps = document.getElementById('connect-steps')!;
const serverHelp = document.getElementById('server-help')!;
const footer = document.getElementById('footer')!;

interface Status {
  connected: boolean;
  code: string | null;
  phoneUrls: string[];
  hasMusicTab: boolean;
}

function render(status: Status | undefined) {
  if (!status?.connected || !status.code) {
    codeElement.textContent = '------';
    statusElement.className = 'status disconnected';
    statusElement.textContent = '✗ Server not running on this PC';
    connectSteps.hidden = true;
    serverHelp.hidden = false;
    return;
  }

  codeElement.textContent = status.code;
  statusElement.className = 'status connected';
  statusElement.textContent = '✓ Ready for your phone';
  connectSteps.hidden = false;
  serverHelp.hidden = true;
  phoneUrlElement.textContent = status.phoneUrls[0]?.replace(/^http:\/\//, '') ?? 'this PC\'s IP address:3737';
  footer.textContent = status.hasMusicTab
    ? 'YouTube Music tab detected'
    : 'Open music.youtube.com in a tab on this PC';
}

function refresh() {
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (response: Status | undefined) => {
    if (chrome.runtime.lastError) {
      render(undefined);
      return;
    }
    render(response);
  });
}

refresh();
setInterval(refresh, 1500);
