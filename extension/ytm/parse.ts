// Turns YouTube Music's internal API responses into the small shapes the phone renders.
// Responses change layout often, so items are found by walking the tree for known renderers
// and typed by YouTube's own markers (musicVideoType / pageType), not by display text.

export type ItemKind = 'song' | 'video' | 'episode' | 'album' | 'artist' | 'playlist' | 'podcast' | 'profile' | 'other';

export interface PlayTarget {
  videoId?: string;
  playlistId?: string;
  params?: string;
}

export interface MediaItem {
  kind: ItemKind;
  title: string;
  subtitle: string;
  thumbnail: string | null;
  play: PlayTarget | null;
  browseId: string | null;
}

export interface SearchChip {
  label: string;
  params: string | null;
  selected: boolean;
}

export interface SearchResults {
  chips: SearchChip[];
  top: MediaItem | null;
  items: MediaItem[];
}

const VIDEO_TYPES: Record<string, ItemKind> = {
  MUSIC_VIDEO_TYPE_ATV: 'song',
  MUSIC_VIDEO_TYPE_OMV: 'video',
  MUSIC_VIDEO_TYPE_UGC: 'video',
  MUSIC_VIDEO_TYPE_OFFICIAL_SOURCE_MUSIC: 'video',
  MUSIC_VIDEO_TYPE_PODCAST_EPISODE: 'episode',
};

const PAGE_TYPES: Record<string, ItemKind> = {
  MUSIC_PAGE_TYPE_ALBUM: 'album',
  MUSIC_PAGE_TYPE_AUDIOBOOK: 'album',
  MUSIC_PAGE_TYPE_ARTIST: 'artist',
  MUSIC_PAGE_TYPE_LIBRARY_ARTIST: 'artist',
  MUSIC_PAGE_TYPE_PLAYLIST: 'playlist',
  MUSIC_PAGE_TYPE_USER_CHANNEL: 'profile',
  MUSIC_PAGE_TYPE_PODCAST_SHOW_DETAIL_PAGE: 'podcast',
  MUSIC_PAGE_TYPE_NON_MUSIC_AUDIO_TRACK_PAGE: 'episode',
};

function* walk(node: any, key: string): Generator<any> {
  const stack = [node];
  while (stack.length) {
    const cur = stack.pop();
    if (Array.isArray(cur)) {
      for (let i = cur.length - 1; i >= 0; i--) stack.push(cur[i]);
    } else if (cur && typeof cur === 'object') {
      if (key in cur) {
        yield cur[key];
        continue;
      }
      const values = Object.values(cur);
      for (let i = values.length - 1; i >= 0; i--) stack.push(values[i]);
    }
  }
}

function text(node: any): string {
  if (!node) return '';
  if (typeof node.simpleText === 'string') return node.simpleText;
  return (node.runs ?? []).map((r: any) => r.text ?? '').join('');
}

function bestThumbnail(node: any): string | null {
  const thumbs = [...walk(node, 'thumbnails')][0] as any[] | undefined;
  if (!thumbs?.length) return null;
  const best = thumbs.reduce((a, b) => ((b.width ?? 0) > (a.width ?? 0) ? b : a));
  return best.url ?? null;
}

function playTarget(endpoint: any): PlayTarget | null {
  const watch = endpoint?.watchEndpoint;
  if (watch?.videoId) {
    return { videoId: watch.videoId, playlistId: watch.playlistId, params: watch.params };
  }
  const watchPlaylist = endpoint?.watchPlaylistEndpoint;
  if (watchPlaylist?.playlistId) {
    return { playlistId: watchPlaylist.playlistId, params: watchPlaylist.params };
  }
  return null;
}

function kindOf(play: any, browse: any): ItemKind {
  const videoType = play?.watchEndpoint?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType;
  if (videoType && VIDEO_TYPES[videoType]) return VIDEO_TYPES[videoType];
  const pageType = browse?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;
  if (pageType && PAGE_TYPES[pageType]) return PAGE_TYPES[pageType];
  if (play?.watchEndpoint?.videoId) return 'song';
  if (play?.watchPlaylistEndpoint) return 'playlist';
  return 'other';
}

function compact(item: MediaItem): MediaItem {
  if (item.play) {
    for (const key of Object.keys(item.play) as (keyof PlayTarget)[]) {
      if (item.play[key] === undefined) delete item.play[key];
    }
  }
  return item;
}

export function parseListItem(r: any): MediaItem | null {
  const columns = (r.flexColumns ?? []).map((c: any) => c.musicResponsiveListItemFlexColumnRenderer?.text);
  const title = text(columns[0]);
  if (!title) return null;
  const titleRun = columns[0]?.runs?.[0]?.navigationEndpoint;
  const overlayPlay = r.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint;
  const playEndpoint = overlayPlay ?? (titleRun?.watchEndpoint ? titleRun : null) ??
    (r.playlistItemData?.videoId ? { watchEndpoint: { videoId: r.playlistItemData.videoId } } : null);
  const browseEndpoint = r.navigationEndpoint?.browseEndpoint ? r.navigationEndpoint : titleRun?.browseEndpoint ? titleRun : null;
  return compact({
    kind: kindOf(playEndpoint, browseEndpoint),
    title,
    subtitle: columns.slice(1).map(text).filter(Boolean).join(' • '),
    thumbnail: bestThumbnail(r.thumbnail),
    play: playTarget(playEndpoint),
    browseId: browseEndpoint?.browseEndpoint?.browseId ?? null,
  });
}

function parseTopCard(card: any): MediaItem | null {
  const title = text(card.title);
  if (!title) return null;
  const titleEndpoint = card.title?.runs?.[0]?.navigationEndpoint;
  const playButton = [...walk(card.buttons ?? [], 'buttonRenderer')].find((b: any) => b.icon?.iconType === 'PLAY_ARROW' || b.icon?.iconType === 'MUSIC_SHUFFLE');
  const playEndpoint = playButton?.command ?? (titleEndpoint?.watchEndpoint ? titleEndpoint : null);
  const browseEndpoint = titleEndpoint?.browseEndpoint ? titleEndpoint : null;
  return compact({
    kind: kindOf(titleEndpoint?.watchEndpoint ? titleEndpoint : playEndpoint, browseEndpoint),
    title,
    subtitle: text(card.subtitle),
    thumbnail: bestThumbnail(card.thumbnail),
    play: playTarget(playEndpoint),
    browseId: browseEndpoint?.browseEndpoint?.browseId ?? null,
  });
}

export function parseSearch(response: any): SearchResults {
  const chips: SearchChip[] = [];
  for (const chip of walk(response, 'chipCloudChipRenderer')) {
    const label = text(chip.text);
    if (!label) continue;
    chips.push({
      label,
      params: chip.navigationEndpoint?.searchEndpoint?.params ?? null,
      selected: Boolean(chip.isSelected),
    });
  }

  const card = [...walk(response, 'musicCardShelfRenderer')][0];
  const top = card ? parseTopCard(card) : null;

  const seen = new Set<string>();
  const items: MediaItem[] = [];
  for (const raw of walk(response, 'musicResponsiveListItemRenderer')) {
    const item = parseListItem(raw);
    if (!item || item.kind === 'other') continue;
    const key = item.play?.videoId ?? item.browseId ?? item.play?.playlistId ?? item.title;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  // The top card's own track usually repeats as the first row.
  if (top) {
    const topKey = top.play?.videoId ?? top.browseId;
    const dup = items.findIndex((i) => (i.play?.videoId ?? i.browseId) === topKey);
    if (dup !== -1) items.splice(dup, 1);
  }
  return { chips, top, items };
}

export function parseSuggestions(response: any): string[] {
  const out: string[] = [];
  for (const s of walk(response, 'searchSuggestionRenderer')) {
    const query = s.navigationEndpoint?.searchEndpoint?.query ?? text(s.suggestion);
    if (query && !out.includes(query)) out.push(query);
  }
  return out.slice(0, 8);
}

// The endpoint YouTube Music's own links use to start playback.
export function watchEndpointFor(target: PlayTarget): object {
  if (target.videoId) {
    return { watchEndpoint: { videoId: target.videoId, playlistId: target.playlistId, params: target.params } };
  }
  return { watchPlaylistEndpoint: { playlistId: target.playlistId, params: target.params } };
}
