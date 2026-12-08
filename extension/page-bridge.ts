// Runs in the YouTube Music page's own JavaScript context (manifest world: MAIN), where the
// site's config (ytcfg) and player API exist. Talks to the content script via window.postMessage.
import { parseSearch, parseSuggestions, watchEndpointFor, type PlayTarget } from './ytm/parse';

(() => {
  const FROM_CONTENT = 'ytmc-content';
  const FROM_PAGE = 'ytmc-page';
  const ORIGIN = 'https://music.youtube.com';

  type Auth = 'none' | 'sapisid' | 'sapisid-1p3p';

  const w = window as any;

  function cfg(key: string): any {
    return w.ytcfg?.get?.(key);
  }

  function cookie(name: string): string | null {
    const match = document.cookie.match(new RegExp('(?:^|;\\s*)' + name.replace(/[.$]/g, '\\$&') + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : null;
  }

  async function sha1Hex(text: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function authHeader(mode: Auth): Promise<string | null> {
    if (mode === 'none') return null;
    const sapisid = cookie('SAPISID') ?? cookie('__Secure-3PAPISID');
    if (!sapisid) return null;
    const ts = Math.floor(Date.now() / 1000);
    const hash = async (secret: string) => `${ts}_${await sha1Hex(`${ts} ${secret} ${ORIGIN}`)}`;
    const parts = [`SAPISIDHASH ${await hash(sapisid)}`];
    if (mode === 'sapisid-1p3p') {
      const p1 = cookie('__Secure-1PAPISID');
      const p3 = cookie('__Secure-3PAPISID');
      if (p1) parts.push(`SAPISID1PHASH ${await hash(p1)}`);
      if (p3) parts.push(`SAPISID3PHASH ${await hash(p3)}`);
    }
    return parts.join(' ');
  }

  function count(node: any, key: string): number {
    let n = 0;
    const stack = [node];
    while (stack.length) {
      const cur = stack.pop();
      if (cur && typeof cur === 'object') {
        if (key in cur) n++;
        for (const value of Object.values(cur)) stack.push(value);
      }
    }
    return n;
  }

  function firstSongVideoId(node: any): string | null {
    const stack = [node];
    while (stack.length) {
      const cur = stack.shift();
      if (cur && typeof cur === 'object') {
        const item = cur.musicResponsiveListItemRenderer;
        const id = item?.playlistItemData?.videoId;
        const subtitle = JSON.stringify(item?.flexColumns?.[1] ?? '');
        if (id && subtitle.includes('Song')) return id;
        for (const value of Object.values(cur)) stack.push(value);
      }
    }
    return null;
  }

  async function innertube(endpoint: string, body: object, auth: Auth) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Goog-AuthUser': String(cfg('SESSION_INDEX') ?? 0),
      'X-Origin': ORIGIN,
      'X-Youtube-Client-Name': String(cfg('INNERTUBE_CONTEXT_CLIENT_NAME') ?? 67),
      'X-Youtube-Client-Version': String(cfg('INNERTUBE_CLIENT_VERSION') ?? ''),
    };
    const authorization = await authHeader(auth);
    if (authorization) headers['Authorization'] = authorization;
    const started = performance.now();
    const res = await fetch(`/youtubei/v1/${endpoint}?prettyPrint=false`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ context: cfg('INNERTUBE_CONTEXT'), ...body }),
    });
    const text = await res.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* summarized below */ }
    const listItems = json ? count(json, 'musicResponsiveListItemRenderer') : 0;
    const gridItems = json ? count(json, 'musicTwoRowItemRenderer') : 0;
    const queueItems = json ? count(json, 'playlistPanelVideoRenderer') : 0;
    return {
      status: res.status,
      ms: Math.round(performance.now() - started),
      kb: Math.round(text.length / 1024),
      sentAuthHeader: Boolean(authorization),
      // Signed-out pages contain sign-in buttons too; only an empty page that asks for sign-in is a refusal.
      signInRequired: listItems + gridItems + queueItems === 0 && text.includes('signInEndpoint'),
      listItems,
      gridItems,
      queueItems,
      firstSongVideoId: json ? firstSongVideoId(json) : null,
      error: json?.error?.status ?? null,
    };
  }

  function player(): any {
    return document.getElementById('movie_player');
  }

  function playerState() {
    const p = player();
    return {
      videoId: p?.getVideoData?.()?.video_id ?? null,
      time: p?.getCurrentTime?.() ?? 0,
      paused: (document.querySelector('video') as HTMLVideoElement | null)?.paused ?? true,
    };
  }

  function probe() {
    const p = player();
    const app = document.querySelector('ytmusic-app') as any;
    const fnNames = (obj: any, pattern: RegExp) => {
      const names = new Set<string>();
      for (let o = obj; o && o !== Object.prototype && o !== HTMLElement.prototype; o = Object.getPrototypeOf(o)) {
        for (const name of Object.getOwnPropertyNames(o)) {
          try { if (pattern.test(name) && typeof obj[name] === 'function') names.add(name); } catch { /* getters */ }
        }
      }
      return [...names].sort();
    };
    return {
      hasYtcfg: Boolean(w.ytcfg?.get),
      loggedIn: Boolean(cfg('LOGGED_IN')),
      clientVersion: cfg('INNERTUBE_CLIENT_VERSION') ?? null,
      sessionIndexSet: cfg('SESSION_INDEX') !== undefined,
      hasSapisidCookie: Boolean(cookie('SAPISID') ?? cookie('__Secure-3PAPISID')),
      hasPlayer: Boolean(p),
      playerMethods: p ? fnNames(p, /^(loadVideoById|cueVideoById|getVideoData|getPlaylist|getPlaylistId|nextVideo|previousVideo|seekTo|playVideo|pauseVideo|getCurrentTime)$/) : [],
      appNavigateMethods: app ? fnNames(app, /navigate/i) : [],
      queueDomItems: document.querySelectorAll('ytmusic-player-queue-item').length,
      ...playerState(),
    };
  }

  function startNavigation(method: string, videoId: string): boolean {
    const app = document.querySelector('ytmusic-app') as any;
    const endpoint = { watchEndpoint: { videoId } };
    if (method === 'yt-navigate' && app) {
      app.dispatchEvent(new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail: { endpoint } }));
      return true;
    }
    if (method === 'app.navigate' && typeof app?.navigate === 'function') {
      app.navigate(endpoint);
      return true;
    }
    if (method === 'player.loadVideoById' && typeof player()?.loadVideoById === 'function') {
      player().loadVideoById(videoId);
      return true;
    }
    return false;
  }

  async function navigate(videoId: string, methods: string[]) {
    const marker = Math.random().toString(36).slice(2);
    w.__ytmcNoReloadMarker = marker;
    const attempts: any[] = [];
    for (const method of methods) {
      const started = performance.now();
      if (!startNavigation(method, videoId)) {
        attempts.push({ method, available: false });
        continue;
      }
      while (performance.now() - started < 8000) {
        await new Promise((r) => setTimeout(r, 250));
        if (playerState().videoId === videoId) break;
      }
      await new Promise((r) => setTimeout(r, 1500));
      const state = playerState();
      const barTitle = document.querySelector('.title.style-scope.ytmusic-player-bar')?.textContent?.trim() ?? '';
      const ok = state.videoId === videoId;
      attempts.push({
        method,
        available: true,
        playerHasVideo: ok,
        playing: !state.paused,
        playerBarUpdated: ok && barTitle.length > 0,
        urlUpdated: location.search.includes(videoId),
        ms: Math.round(performance.now() - started),
      });
      if (ok) break;
    }
    return { attempts, pageDidNotReload: w.__ytmcNoReloadMarker === marker, queueDomItems: document.querySelectorAll('ytmusic-player-queue-item').length };
  }

  async function restore(videoId: string | null, time: number, paused: boolean, method: string | null) {
    if (videoId && method && playerState().videoId !== videoId) {
      startNavigation(method, videoId);
      const started = performance.now();
      while (performance.now() - started < 8000 && playerState().videoId !== videoId) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    const p = player();
    if (time > 0) p?.seekTo?.(time, true);
    if (paused) p?.pauseVideo?.();
    return { restored: playerState().videoId === videoId };
  }

  async function api(endpoint: string, body: object): Promise<any> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Goog-AuthUser': String(cfg('SESSION_INDEX') ?? 0),
      'X-Origin': ORIGIN,
      'X-Youtube-Client-Name': String(cfg('INNERTUBE_CONTEXT_CLIENT_NAME') ?? 67),
      'X-Youtube-Client-Version': String(cfg('INNERTUBE_CLIENT_VERSION') ?? ''),
    };
    const authorization = cfg('LOGGED_IN') ? await authHeader('sapisid') : null;
    if (authorization) headers['Authorization'] = authorization;
    const res = await fetch(`/youtubei/v1/${endpoint}?prettyPrint=false`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ context: cfg('INNERTUBE_CONTEXT'), ...body }),
    });
    if (!res.ok) throw new Error(`YouTube Music answered ${res.status}`);
    return res.json();
  }

  async function search(query: string, params?: string | null) {
    const body: any = { query };
    if (params) body.params = params;
    return parseSearch(await api('search', body));
  }

  async function suggest(input: string) {
    return parseSuggestions(await api('music/get_search_suggestions', { input }));
  }

  function getVolume(): number {
    const p = player();
    if (typeof p?.getVolume === 'function') {
      const v = Number(p.getVolume());
      if (Number.isFinite(v)) return v;
    }
    const bar = document.querySelector('ytmusic-player-bar') as any;
    if (typeof bar?.getVolume === 'function') {
      const v = Number(bar.getVolume());
      if (Number.isFinite(v)) return v;
    }
    const slider = document.querySelector('#volume-slider') as any;
    if (slider?.value != null && slider.value !== '') return Number(slider.value);
    const video = document.querySelector('video') as HTMLVideoElement | null;
    return video ? Math.round(video.volume * 100) : 100;
  }

  function setVolume(volume: number) {
    const v = Math.max(0, Math.min(100, Math.round(Number(volume))));
    const bar = document.querySelector('ytmusic-player-bar') as any;
    // Prefer the player bar API so YouTube Music keeps the value (video.volume alone snaps back).
    if (typeof bar?.updateVolume === 'function') {
      bar.updateVolume(v);
      return { volume: getVolume() };
    }
    const p = player();
    if (typeof p?.setVolume === 'function') {
      p.setVolume(v);
      return { volume: getVolume() };
    }
    const video = document.querySelector('video') as HTMLVideoElement | null;
    if (video) video.volume = v / 100;
    return { volume: v };
  }

  async function play(target: PlayTarget) {
    if (!target?.videoId && !target?.playlistId) throw new Error('Nothing to play');
    const before = playerState().videoId;
    const app = document.querySelector('ytmusic-app') as any;
    const endpoint = watchEndpointFor(target);
    if (app) {
      app.dispatchEvent(new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail: { endpoint } }));
    } else if (target.videoId) {
      player()?.loadVideoById?.(target.videoId);
    } else {
      throw new Error('YouTube Music has not finished loading');
    }
    const started = performance.now();
    while (performance.now() - started < 10000) {
      await new Promise((r) => setTimeout(r, 250));
      const now = playerState().videoId;
      if (target.videoId ? now === target.videoId : now && now !== before) {
        return { started: true };
      }
    }
    // Replaying the song that is already loaded never changes the videoId.
    return { started: target.videoId ? playerState().videoId === target.videoId : false };
  }

  const handlers: Record<string, (...args: any[]) => any> = { probe, innertube, navigate, restore, search, suggest, play, setVolume, getVolume };

  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.source !== FROM_CONTENT) return;
    const { id, cmd, args } = event.data;
    try {
      const result = await handlers[cmd](...(args ?? []));
      window.postMessage({ source: FROM_PAGE, id, ok: true, result }, ORIGIN);
    } catch (err: any) {
      window.postMessage({ source: FROM_PAGE, id, ok: false, error: String(err?.message ?? err) }, ORIGIN);
    }
  });
})();
