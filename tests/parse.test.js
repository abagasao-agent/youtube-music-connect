const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const esbuild = require('esbuild');

// The parser is browser TypeScript; compile it once for Node.
const { outputFiles } = esbuild.buildSync({
  entryPoints: [path.join(__dirname, '..', 'extension', 'ytm', 'parse.ts')],
  bundle: true, platform: 'node', format: 'cjs', write: false,
});
const compiled = { exports: {} };
new Function('module', 'exports', outputFiles[0].text)(compiled, compiled.exports);
const parse = compiled.exports;

function fixture(name) {
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', `${name}.json.gz`))));
}

test('unfiltered search: top result, mixed items and filter chips', () => {
  const r = parse.parseSearch(fixture('search-all'));
  assert.ok(r.top, 'has a top result');
  assert.strictEqual(r.top.title, 'Midnight City');
  assert.ok(r.top.play?.videoId, 'top result is playable');
  assert.ok(r.items.length >= 15, `got ${r.items.length} items`);
  const kinds = new Set(r.items.map((i) => i.kind));
  for (const k of ['song', 'video', 'album', 'artist']) assert.ok(kinds.has(k), `includes a ${k}`);
  for (const label of ['Songs', 'Videos', 'Albums', 'Artists']) {
    assert.ok(r.chips.find((c) => c.label === label && c.params), `has a ${label} chip with params`);
  }
  for (const item of r.items) {
    assert.ok(item.title, 'every item has a title');
    assert.ok(item.play || item.browseId, `${item.kind} "${item.title}" is playable or browsable`);
  }
});

test('songs filter: every item is a playable song', () => {
  const r = parse.parseSearch(fixture('search-songs'));
  assert.ok(r.items.length >= 10);
  for (const item of r.items) {
    assert.strictEqual(item.kind, 'song');
    assert.match(item.play.videoId, /^[\w-]{11}$/);
    assert.ok(item.thumbnail?.startsWith('https://'));
    assert.ok(item.subtitle.includes(' • '), 'subtitle has artist and album');
  }
});

test('albums filter: albums play as a playlist and can be browsed', () => {
  const r = parse.parseSearch(fixture('search-albums'));
  assert.ok(r.items.length >= 10);
  for (const item of r.items) {
    assert.strictEqual(item.kind, 'album');
    assert.ok(item.play?.playlistId, 'album has a playlist to play');
    assert.ok(item.browseId?.startsWith('MPRE'), 'album has an album page');
  }
});

test('artists filter: artists are browsable', () => {
  const r = parse.parseSearch(fixture('search-artists'));
  assert.ok(r.items.length >= 5);
  for (const item of r.items) {
    assert.strictEqual(item.kind, 'artist');
    assert.ok(item.browseId?.startsWith('UC'));
  }
});

test('community playlists filter: playlists are playable', () => {
  const r = parse.parseSearch(fixture('search-community-playlists'));
  assert.ok(r.items.length >= 10);
  for (const item of r.items) {
    assert.strictEqual(item.kind, 'playlist');
    assert.ok(item.play?.playlistId);
  }
});

test('search suggestions', () => {
  const s = parse.parseSuggestions(fixture('suggestions'));
  assert.ok(s.length >= 3);
  assert.ok(s.every((q) => q.toLowerCase().startsWith('midni')));
});

test('watch endpoint for songs and playlists', () => {
  assert.deepStrictEqual(parse.watchEndpointFor({ videoId: 'abc' }), { watchEndpoint: { videoId: 'abc', playlistId: undefined, params: undefined } });
  assert.deepStrictEqual(parse.watchEndpointFor({ playlistId: 'PL1' }), { watchPlaylistEndpoint: { playlistId: 'PL1', params: undefined } });
});
