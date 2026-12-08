export {};

type Status = 'run' | 'pass' | 'fail' | 'warn';

const ICONS: Record<Status, string> = { run: '…', pass: '✓', fail: '✗', warn: '!' };
const NAV_METHODS = ['yt-navigate', 'app.navigate', 'player.loadVideoById'];
const AUTH_MODES = ['none', 'sapisid', 'sapisid-1p3p'] as const;

const runButton = document.getElementById('run') as HTMLButtonElement;
const againButton = document.getElementById('again') as HTMLButtonElement;
const copyButton = document.getElementById('copy') as HTMLButtonElement;
const allowPlayback = document.getElementById('allow-playback') as HTMLInputElement;
const stepsCard = document.getElementById('steps-card')!;
const stepsList = document.getElementById('steps')!;
const reportCard = document.getElementById('report-card')!;
const reportEl = document.getElementById('report')!;

function step(title: string) {
  const li = document.createElement('li');
  li.className = 'run';
  li.innerHTML = '<span class="icon"></span><div><div class="title"></div><div class="detail"></div></div>';
  li.querySelector('.icon')!.textContent = ICONS.run;
  li.querySelector('.title')!.textContent = title;
  stepsList.appendChild(li);
  return (status: Status, detail = '') => {
    li.className = status;
    li.querySelector('.icon')!.textContent = ICONS[status];
    li.querySelector('.detail')!.textContent = detail;
  };
}

async function bridge(tabId: number, cmd: string, ...args: unknown[]): Promise<any> {
  const reply = await Promise.race([
    chrome.tabs.sendMessage(tabId, { type: 'BRIDGE', cmd, args }),
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${cmd} timed out`)), 25000)),
  ]) as { ok: boolean; result?: any; error?: string } | undefined;
  if (!reply) throw new Error('No reply from the YouTube Music tab');
  if (!reply.ok) throw new Error(reply.error);
  return reply.result;
}

const usable = (r: any) => r && r.status === 200 && !r.signInRequired && !r.error;

// The report is meant to be shared, so drop anything that identifies a song.
function scrub(r: any) {
  const { firstSongVideoId, videoId, time, ...rest } = r ?? {};
  return rest;
}

async function run() {
  runButton.disabled = true;
  againButton.disabled = true;
  stepsList.innerHTML = '';
  stepsCard.hidden = false;
  reportCard.hidden = true;
  const report: Record<string, any> = {
    check: 'ytmc-v2-spike-1',
    extensionVersion: chrome.runtime.getManifest().version,
    chrome: navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] ?? 'unknown',
    ranAt: new Date().toISOString(),
  };

  try {
    const findTab = step('Find the YouTube Music tab');
    const tabs = await chrome.tabs.query({ url: 'https://music.youtube.com/*' });
    if (tabs.length === 0 || tabs[0].id === undefined) {
      findTab('fail', 'Open music.youtube.com in Chrome, sign in, and run the check again.');
      report.tabFound = false;
      return finish(report);
    }
    const tabId = tabs[0].id;
    report.tabFound = true;
    findTab('pass');

    const probeStep = step('Connect to the page and check sign-in');
    let probe: any;
    try {
      probe = await bridge(tabId, 'probe');
    } catch {
      probeStep('fail', 'Reload the YouTube Music tab (the extension was updated after it opened), then run again.');
      report.bridge = false;
      return finish(report);
    }
    report.bridge = true;
    report.probe = scrub(probe);
    probeStep(probe.loggedIn ? 'pass' : 'warn', probe.loggedIn ? `Signed in, site version ${probe.clientVersion}` : 'Not signed in: library checks will fail. Sign in to YouTube Music for a full result.');

    const searchStep = step('Search YouTube Music');
    const search = await bridge(tabId, 'innertube', 'search', { query: 'Midnight City M83' }, probe.loggedIn ? 'sapisid' : 'none');
    report.search = scrub(search);
    searchStep(search.status === 200 && search.listItems > 0 ? 'pass' : 'fail', `${search.listItems} results in ${search.ms} ms`);

    const authStep = step('Load your library (trying 3 ways of signing the request)');
    report.libraryAuth = {};
    let bestAuth: string | null = null;
    for (const mode of AUTH_MODES) {
      const r = await bridge(tabId, 'innertube', 'browse', { browseId: 'FEmusic_liked_playlists' }, mode);
      report.libraryAuth[mode] = scrub(r);
      if (!bestAuth && usable(r)) bestAuth = mode;
    }
    report.bestAuth = bestAuth;
    authStep(bestAuth ? 'pass' : 'fail', bestAuth ? `Works with "${bestAuth}"` : 'Every variant was refused. See report.');

    const libStep = step('Read liked songs and history');
    const mode = bestAuth ?? 'sapisid';
    const liked = await bridge(tabId, 'innertube', 'browse', { browseId: 'FEmusic_liked_videos' }, mode);
    const history = await bridge(tabId, 'innertube', 'browse', { browseId: 'FEmusic_history' }, mode);
    report.likedSongs = scrub(liked);
    report.history = scrub(history);
    const playlists = report.libraryAuth[mode] ?? { gridItems: 0, listItems: 0 };
    libStep(
      usable(liked) && usable(history) ? 'pass' : 'fail',
      `${playlists.gridItems + playlists.listItems} playlists, ${liked.listItems} liked songs, ${history.listItems} history items`
    );

    const testVideoId: string | null = search.firstSongVideoId;
    if (!allowPlayback.checked || !testVideoId) {
      step('Start a song without reloading the page')('warn', testVideoId ? 'Skipped (playback not allowed).' : 'Skipped (search found no song).');
      report.navigation = 'skipped';
    } else {
      const navStep = step('Start a song without reloading the page');
      const before = { videoId: probe.videoId, time: probe.time, paused: probe.paused };
      const nav = await bridge(tabId, 'navigate', testVideoId, NAV_METHODS);
      report.navigation = nav;
      const winner = nav.attempts.find((a: any) => a.playerHasVideo);
      const cleanWin = winner && winner.playerBarUpdated;
      navStep(
        winner && nav.pageDidNotReload ? (cleanWin ? 'pass' : 'warn') : 'fail',
        winner
          ? `Switched with "${winner.method}" in ${winner.ms} ms, ${winner.playing ? 'playing' : 'loaded but not playing'}${cleanWin ? '' : ', player bar did not update'}`
          : 'No method started the song.'
      );

      const queueStep = step('Read the up-next queue');
      // A song's radio queue is the RDAMVM<videoId> playlist, as the site's own song links use.
      const next = await bridge(tabId, 'innertube', 'next', { videoId: testVideoId, playlistId: `RDAMVM${testVideoId}` }, mode);
      report.queue = { api: scrub(next), domItems: nav.queueDomItems };
      queueStep(next.queueItems > 0 ? 'pass' : 'fail', `${next.queueItems} from the API, ${nav.queueDomItems} on the page`);

      const restoreStep = step('Go back to your song');
      if (before.videoId) {
        const restored = await bridge(tabId, 'restore', before.videoId, before.time, before.paused, winner?.method ?? null);
        report.restored = restored.restored;
        restoreStep(restored.restored ? 'pass' : 'warn', restored.restored ? '' : 'Could not switch back automatically.');
      } else {
        report.restored = 'nothing-was-playing';
        restoreStep('pass', 'Nothing was playing before the check.');
      }
    }
  } catch (err: any) {
    step('Unexpected error')('fail', String(err?.message ?? err));
    report.unexpectedError = String(err?.message ?? err);
  }
  finish(report);
}

function finish(report: Record<string, any>) {
  reportEl.textContent = JSON.stringify(report, null, 2);
  reportCard.hidden = false;
  runButton.disabled = false;
  againButton.disabled = false;
}

runButton.addEventListener('click', run);
againButton.addEventListener('click', run);
copyButton.addEventListener('click', async () => {
  await navigator.clipboard.writeText(reportEl.textContent ?? '');
  copyButton.textContent = 'Copied';
  setTimeout(() => (copyButton.textContent = 'Copy report'), 2000);
});
