const assert = require('node:assert/strict');
const { test } = require('node:test');
const { reviewSpotifyPhotos, selectPhotos, createSpotifyIntakeReviewer } = require('../catalog-spotify-photos');
const { getSpotifyArtistById, findSpotifyArtistCandidates } = require('../spotify');

const a = 'A'.repeat(22), b = 'B'.repeat(22), c = 'C'.repeat(22);
const spotify = id => `https://open.spotify.com/artist/${id}`;
const source = name => `https://festival.example/artists/${name.toLowerCase()}`;
const photo = size => `https://i.scdn.co/image/test-${size}`;
const response = id => ({ id, images: [640, 160, 300].map(width => ({ width, height: width, url: photo(width) })) });
const appearance = (name, id, fields = {}) => ({ name, url: source(name), profile: { ...fields, ...(id && { spotifyUrl: spotify(id) }) } });
const edition = artists => ({ lineupWatch: { artists } });
const artist = (name, id, fields = {}, locked = []) => ({ name, sources: [{ name, url: source(name) }],
  fields: { ...fields, ...(id && { spotifyUrl: spotify(id) }) }, locked, ...(id && { verifiedSpotify: id }) });

test('Spotify selects suitable sizes only from the matching ID and trusted CDN', () => {
  assert.deepEqual(selectPhotos(response(a), a), { spotifyUrl: spotify(a), imageUrl: photo(640), thumbnailUrl: photo(300) });
  assert.equal(selectPhotos(response(b), a), undefined);
  assert.equal(selectPhotos({ id: a, images: [{ url: 'https://i.scdn.co.evil.example/a', width: 640, height: 640 }] }, a), undefined);
});

test('Spotify overrides an unlocked photo only in the proposal; no mutation or repeated ID requests', async () => {
  const record = artist('Alpha', a, { imageUrl: 'https://festival.example/alpha.jpg' });
  const lineup = edition([appearance('Alpha', a), { ...appearance('Alpha', a), url: source('alpha-second') }]);
  const original = JSON.stringify([lineup, record]);
  const calls = [];
  const report = await reviewSpotifyPhotos(lineup, [record], { lookup: async id => { calls.push(id); return response(id); } });
  assert.deepEqual(calls, [a]);
  assert.deepEqual(report.counts, { spotify: 2 });
  assert.equal(report.results[0].preferredPhoto, photo(640));
  assert.equal(report.results[0].fallbackPhoto, record.fields.imageUrl);
  assert.equal(JSON.stringify([lineup, record]), original);
});

test('locked/suppressed photos, legacy unconfirmed links and collisions are not queried', async () => {
  const locked = artist('Lock', a, { imageUrl: 'https://festival.example/lock.jpg' }, ['imageUrl']);
  const suppressed = artist('Hide', b, { imageUrl: null });
  const legacy = artist('Legacy', undefined, { spotifyUrl: spotify(c) });
  const report = await reviewSpotifyPhotos(edition([appearance('Lock', a), appearance('Hide', b), appearance('Legacy'),
    appearance('Other', a)]), [locked, suppressed, legacy], { lookup: async () => assert.fail('Unexpected lookup') });
  assert.equal(report.results[0].status, 'protected');
  assert.equal(report.results[1].preferredPhoto, undefined);
  assert.equal(report.results[2].status, 'needs-identity');
  assert.equal(report.results[3].status, 'identity-conflict');
  assert.equal(report.requests, 0);
});

test('official reference without a directory record works; mismatches and limits preserve fallback', async () => {
  const lineup = edition([appearance('Alpha', a, { imageUrl: 'https://festival.example/alpha.jpg' }), appearance('Beta', b), appearance('Gamma', c)]);
  const report = await reviewSpotifyPhotos(lineup, [], { limit: 2, lookup: async id => id === a ? response(b) : response(id) });
  assert.deepEqual(report.counts, { 'identity-conflict': 1, spotify: 1, deferred: 1 });
  assert.equal(report.results[0].fallbackPhoto, lineup.lineupWatch.artists[0].profile.imageUrl);
  assert.equal(report.results[0].preferredPhoto, undefined);
});

test('rate limit stops the batch without removing a festival photo', async () => {
  const report = await reviewSpotifyPhotos(edition([appearance('Alpha', a, { imageUrl: 'https://festival.example/alpha.jpg' }), appearance('Beta', b)]), [], {
    lookup: async () => { throw Object.assign(new Error('rate limit'), { status: 429 }); },
  });
  assert.deepEqual(report.counts, { unavailable: 1, deferred: 1 });
  assert.equal(report.requests, 1);
  assert.ok(report.results[0].fallbackPhoto);
});

test('name search only proposes review links, even a unique exact name never attaches a photo', async () => {
  const report = await reviewSpotifyPhotos({ posterLineup: { source: 'https://festival.example/poster', artists: [{ name: 'Alpha' }] } }, [], {
    lookup: async () => assert.fail('Name-only lookup'),
    search: async () => [{ id: a, name: 'Alpha', images: response(a).images }, { id: b, name: 'Not Alpha' }],
  });
  assert.equal(report.results[0].status, 'needs-identity');
  assert.deepEqual(report.results[0].candidates, [{ name: 'Alpha', spotifyUrl: spotify(a), hasPhoto: true }]);
  assert.equal(report.results[0].searchState, 'candidate-photo');
  assert.equal(report.results[0].preferredPhoto, undefined);
});

test('nominal search prioritizes gaps and distinguishes ambiguity, absent artwork and pending budget', async () => {
  const lineup = edition([appearance('Existing', undefined, { thumbnailUrl: 'https://festival.example/existing.jpg' }),
    appearance('Multiple'), appearance('Without'), appearance('Not found')]);
  const calls = [];
  const report = await reviewSpotifyPhotos(lineup, [], { limit: 3, search: async name => {
    calls.push(name);
    if (name === 'Multiple') return [{ ...response(a), name }, { id: b, name, images: [] }];
    if (name === 'Without') return [{ id: c, name, images: [] }];
    return [];
  } });
  assert.deepEqual(calls, ['Multiple', 'Without', 'Not found']);
  assert.deepEqual(report.searchCounts, { deferred: 1, ambiguous: 1, 'no-photo': 1, 'no-match': 1 });
  assert.ok(report.results.every(result => !result.preferredPhoto));
  assert.equal(report.results[0].fallbackPhoto, lineup.lineupWatch.artists[0].profile.thumbnailUrl);
});

test('search failure stops remaining calls and marks unsearched names as deferred', async () => {
  const report = await reviewSpotifyPhotos(edition([appearance('Alpha'), appearance('Beta')]), [], {
    search: async () => { throw Object.assign(new Error('rate limit'), { status: 429 }); },
  });
  assert.deepEqual(report.searchCounts, { unavailable: 1, deferred: 1 });
  assert.equal(report.requests, 1);
});

test('Studio reviews more than 25 names, reuses the temporary cache and expires it without persisting', async () => {
  let time = 0, calls = 0;
  const reviewer = createSpotifyIntakeReviewer({ now: () => time, ttlMs: 100 });
  const lineup = { id: 'large-2027', ...edition(Array.from({ length: 60 }, (_, i) => appearance('Band' + i))) };
  const search = async name => { calls++; return [{ ...response(a), name }]; };
  const first = await reviewer(lineup, [], { search });
  assert.equal(first.requests, 60); assert.equal(first.searchCounts['candidate-photo'], 60);
  const repeat = await reviewer(lineup, [], { search });
  assert.equal(repeat.requests, 0); assert.equal(repeat.reused, 60); assert.equal(calls, 60);
  assert.ok(repeat.results.every(row => !row.preferredPhoto));
  time = 101;
  assert.equal((await reviewer(lineup, [], { search })).requests, 60);
});

test('Studio retry after a transient failure continues from cached successes', async () => {
  const reviewer = createSpotifyIntakeReviewer();
  const lineup = { id: 'retry-2027', ...edition([appearance('Alpha'), appearance('Beta'), appearance('Gamma')]) };
  const calls = [];
  let fail = true;
  const search = async name => { calls.push(name); if (fail && name === 'Beta') throw Error('temporary'); return []; };
  assert.equal((await reviewer(lineup, [], { search })).stopped, true);
  fail = false;
  const result = await reviewer(lineup, [], { search });
  assert.equal(result.stopped, false); assert.equal(result.requests, 2); assert.equal(result.reused, 1);
  assert.deepEqual(calls, ['Alpha', 'Beta', 'Beta', 'Gamma']);
});

test('real API functions use fixed HTTPS endpoints, independently of mock AI mode', async () => {
  const urls = [];
  const deps = { token: async () => 'test-only', request: async (url, options) => {
    urls.push(url); assert.equal(options.headers.Authorization, 'Bearer test-only'); assert.equal(options.redirect, 'error');
    return { ok: true, json: async () => url.includes('/search?') ? { artists: { items: [] } } : response(a) };
  } };
  assert.equal((await getSpotifyArtistById(a, deps)).id, a);
  assert.deepEqual(await findSpotifyArtistCandidates('Alpha & Beta', deps), []);
  assert.equal(urls[0], `https://api.spotify.com/v1/artists/${a}`);
  assert.equal(new URL(urls[1]).searchParams.get('q'), 'Alpha & Beta');
  await assert.rejects(getSpotifyArtistById('../other', deps), /ID de Spotify/);
});
