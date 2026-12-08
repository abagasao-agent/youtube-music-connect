# v2 plan: search and library from the phone

v1 controls whatever is already playing. v2 lets the phone find something new and start it on the PC: search YouTube Music, browse your library (playlists, liked songs, albums, artists), and see and edit what plays next.

## How it works

The YouTube Music website gets search results and your library from its own internal API (`music.youtube.com/youtubei/v1/...`). Our content script already runs on that page, so it can make the same requests the site makes, signed in as you. No Google Cloud project, API key setup or separate login.

Checked on 2026-12-08:

- `youtubei/v1/search` without sign-in returns songs, videos, artists, albums and playlists with playable IDs, plus the Songs/Albums/Artists/Playlists filter chips.
- `youtubei/v1/browse` for the library (`FEmusic_liked_playlists` and similar) answers "sign in required" without your session. In your browser the request carries your cookies plus the `SAPISIDHASH` authorization header the site computes from the `SAPISID` cookie. This is the same approach the open-source `ytmusicapi` library uses.

Milestone 0 results, signed out, against the live site with the built extension (`extension/diagnostics.html`):

- Search through the page context: 27-30 results in about 400 ms.
- Dispatching `yt-navigate` with a `watchEndpoint` on `ytmusic-app` switches songs in about 1.8 s with no page reload. The player bar, URL and up-next list all update, and the original song is restored afterwards. `ytmusic-app.navigate()` and `movie_player.loadVideoById()` are also available as fallbacks.
- Up next: `next` with `playlistId: RDAMVM<videoId>` returns the 50-song radio queue (with only a videoId it returns 1). The page DOM shows the same queue.
- Not verifiable here: signed-in library requests and actual audio. From this server's IP, YouTube shows signed-out visitors "Sign in to confirm you're not a bot" instead of playing. These need one run of the check in a signed-in Chrome.

The official YouTube Data API v3 was considered and rejected. It needs a Google Cloud project and OAuth consent screen, and 10,000 quota units a day where one search costs 100. It has no YouTube Music library concepts (albums, artists, uploads), and it can't play anything, so we'd still need the tab.

## Request flow

```
phone  --controller:request {type, params} + ack-->  server  --> extension background
                                                                  --> content script in the YouTube Music tab
                                                                       --> page-context script: fetch youtubei, parse
phone  <--ack {ok, data | error}------------------  server  <--  pc:response
```

- The server forwards requests only to the PC in the phone's session and answers only that phone's ack. Requests time out after 15 s with a readable error.
- The heavy InnerTube JSON (often 200+ KB) is parsed on the PC into small, stable shapes (`Track`, `Album`, `Artist`, `Playlist`, `Shelf`), so the phone only receives what it renders.
- A script injected into the page's own JavaScript context (`world: "MAIN"`) reads the site's live config (`ytcfg`: client version, API key, signed-in account index), so we don't hard-code values that change weekly.

## Starting playback

Preferred: ask the YouTube Music app to navigate to a `watchEndpoint` (videoId + optional playlistId) the way its own links do. Playback starts without reloading the page, and the queue (radio or playlist) fills in normally.

Fallback: load `https://music.youtube.com/watch?v=<id>&list=<playlistId>` in the tab. This always works but reloads the page.

If no YouTube Music tab is open, the extension opens one.

## Phone UI

Bottom tabs: **Now Playing** (v1 screen), **Search**, **Library**.

- **Search:** a search box with suggestions and filter chips (All, Songs, Albums, Artists, Playlists). Tapping a song plays it. Tapping an album, artist or playlist opens its page.
- **Library:** Playlists (with Liked songs pinned first), Albums, Artists, Recently played. Detail pages have Play and Shuffle buttons.
- **Up next:** the current queue from the player, with Play next, Add to queue and Remove (milestone 3).
- A mini player stays pinned above the tabs on every screen.
- Loading skeletons, empty states ("No results for ..."), and clear errors ("Open YouTube Music on your PC and sign in").

## Security changes that come with this

With v2 a paired phone can read your library, not just press pause, so pairing gets stricter:

- Rate-limit `controller:join` per client IP (for example 5 wrong codes, then a 60 s lockout). Today the 6-digit code can be guessed without limit.
- After the first successful pairing, give the phone a long random device token and remember it. Re-pairing isn't needed, and the code can rotate.
- "Forget all phones" button in the extension popup.
- The server keeps listening on private networks only (the firewall rule is already private/domain).

## Milestones

**0. Spike (de-risk first, small).** A hidden debug command, run in your real signed-in Chrome, that confirms three things: a signed-in library request succeeds from the page context, the no-reload `watchEndpoint` navigation starts playback, and the player queue can be read. Everything else depends on these, and they can only be verified with your account.

**1. Search and play (shipped in 1.3.0).** Request/response channel (server and extension); search with filter chips and suggestions; play song, album or playlist via `yt-navigate`; Search tab + mini player on the phone; parser fixtures and tests.

**2. Library.** Playlists, Liked songs, Albums, Artists, Recently played; album, artist and playlist detail pages; Library tab.

**3. Queue and extras.** Up next list; play next, add to queue, remove; like and dislike; shuffle and repeat.

**4. Hardening and release.** Pairing rate limit and device tokens; open a YouTube Music tab automatically; after `install.bat` updates the files, the extension notices the new version and reloads itself (no manual reload in `chrome://extensions`); v2.0.0 release.

## Risks

| Risk | Mitigation |
| --- | --- |
| Google changes the internal API or response layout | Parsers live in one module, walk responses defensively instead of fixed paths, and are tested against saved fixture responses. A broken shelf hides itself instead of breaking the page. |
| Unofficial API use | Read-only browsing and playback on your own account, at human request rates, from your own browser session. Same footprint as using the site. |
| Signed-in request header (`SAPISIDHASH`) format changes | Covered by the milestone 0 spike. Fallback: drive the site's own search page and read the rendered results. |
| Large responses on slow Wi-Fi | Parse on the PC and send only compact results. Paginate with continuation tokens. |
