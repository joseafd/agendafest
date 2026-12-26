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
  assert.deepEqual(report.results[0].candidates, [{ name: 'Alpha', spotifyUrl: spotify(a), hasPhoto: true, thumbnailUrl: photo(300) }]);
  assert.equal(report.results[0].searchState, 'candidate-photo');
  assert.equal(report.results[0].preferredPhoto, undefined);
});

test('official website artist account distinguishes a band from a solo artist, playlists and spoofed links', async () => {
  const { load } = require('../html-reader');
  const { reviewOfficialSites } = require('../intake-official-sites');
  const lineup = [appearance('Alpha', undefined, { officialWebsite: 'https://alpha.example/' }),
    appearance('Beta', undefined, { officialWebsite: 'https://beta.example/' })];
  const pages = await reviewOfficialSites(lineup, async url => load(url.includes('alpha') ? `<title>Alpha | Official Website</title>
    <a href="${spotify(a)}?si=test">Alpha</a><a href="https://open.spotify.com/intl-de/artist/${b}">Singer</a>
    <a href="https://open.spotify.com/playlist/${c}">Playlist</a><iframe src="https://open.spotify.com.evil.example/artist/${c}"></iframe>` :
    `<title>Another band</title><a href="${spotify(c)}">Wrong</a>`));
  assert.deepEqual(pages.summary, { eligible: 2, checked: 2, failed: 0, found: 1, deferred: 0 });
  assert.deepEqual(pages.artists[0].officialSiteAccounts.ids, [a, b]);
  assert.equal(pages.artists[1].officialSiteAccounts, undefined);
  const report = await reviewSpotifyPhotos(edition(pages.artists), [], { search: async name => name === 'Alpha' ?
    [{ ...response(a), name }, { ...response(b), name: 'Singer' }, { ...response(c), name }] : [{ ...response(c), name }] });
  assert.equal(report.requests, 2);
  assert.equal(report.results[0].status, 'spotify');
  assert.equal(report.results[0].websiteEvidence, 'https://alpha.example');
  assert.equal(report.results[0].preferredPhoto, photo(640));
  assert.equal(report.results[1].status, 'needs-identity');
  assert.equal(lineup[0].officialSiteAccounts, undefined);
});

test('website evidence never chooses between two matching accounts or bypasses conflicts and locks', async () => {
  const input = { ...appearance('Alpha'), officialSiteAccounts: { url: 'https://alpha.example', ids: [a, b] } };
  const search = async () => [{ ...response(a), name: 'Alpha' }, { ...response(b), name: 'Alpha' }];
  const ambiguous = await reviewSpotifyPhotos(edition([input]), [], { search });
  assert.equal(ambiguous.results[0].searchState, 'ambiguous');
  const unique = { ...input, officialSiteAccounts: { ...input.officialSiteAccounts, ids: [a] } };
  const other = { ...artist('Alpha', b), sources: [] };
  assert.equal((await reviewSpotifyPhotos(edition([unique]), [other], { search })).results[0].status, 'identity-conflict');
  const locked = { ...artist('Alpha', undefined, { imageUrl: null }), sources: [] };
  assert.equal((await reviewSpotifyPhotos(edition([unique]), [locked], { search })).results[0].status, 'protected');
  const noPhoto = await reviewSpotifyPhotos(edition([unique]), [], { search: async () => [{ id: a, name: 'Alpha', images: [] }] });
  assert.equal(noPhoto.results[0].status, 'no-photo');
  assert.equal(noPhoto.results[0].spotifyUrl, spotify(a));
});

test('official website reviews are bounded and do not query shared domains', async () => {
  const { reviewOfficialSites } = require('../intake-official-sites');
  const roster = ['Alpha', 'Beta', 'Gamma', 'Delta'].map((name, i) => appearance(name, undefined,
    { officialWebsite: i < 2 ? `https://label.example/${name}` : `https://${name.toLowerCase()}.example/` }));
  const calls = [];
  const result = await reviewOfficialSites(roster, async url => { calls.push(url); throw Error('unavailable'); }, { limit: 1 });
  assert.deepEqual(calls, ['https://gamma.example']);
  assert.deepEqual(result.summary, { eligible: 2, checked: 1, failed: 1, found: 0, deferred: 1 });
});

test('website Spotify confirmation reconciles a matching stored legacy ID, never a nominal match', async () => {
  const { reviewIntakeIdentities } = require('../artist-directory');
  const record = { ...artist('Alpha', undefined, { spotifyUrl: spotify(a) }), id: 'legacy', sources: [] };
  const input = { ...appearance('Alpha', a), verifiedWebsiteAccount: 'https://alpha.example' };
  assert.equal((await reviewIntakeIdentities(edition([appearance('Alpha', a)]), [record])).results[0].status, 'review');
  const report = await reviewIntakeIdentities(edition([input]), [record]);
  assert.equal(report.results[0].status, 'verified-spotify');
  assert.equal(report.results[0].artistId, 'legacy');
  assert.equal(report.websiteAccredited, 1);
  const newArtist = await reviewIntakeIdentities(edition([input]), []);
  assert.equal(newArtist.results[0].status, 'new');
  assert.equal(newArtist.websiteAccredited, 1);
});

test('one historical official festival source can corroborate an otherwise empty directory identity', async () => {
  const { reviewIntakeIdentities } = require('../artist-directory');
  const { load } = require('../html-reader');
  const priorUrl = 'https://hellfest.fr/artiste/alpha';
  const record = { ...artist('Alpha'), id: 'legacy', sources: [{ name: 'Alpha', url: priorUrl }] };
  const input = { ...appearance('Alpha', a), verifiedWebsiteAccount: 'https://alpha.example' };
  const calls = [];
  const getPage = async url => { calls.push(url); return load(`<div class="artist__head"><h1 class="artist__title">Alpha</h1></div><div class="artist__socials"><a title="Website" href="https://alpha.example/">Website</a></div>`); };
  const report = await reviewIntakeIdentities(edition([input]), [record], { getPage });
  assert.deepEqual(calls, [priorUrl]);
  assert.equal(report.results[0].status, 'verified-spotify');
  assert.equal(report.results[0].evidence.prior, priorUrl);
  const mismatch = await reviewIntakeIdentities(edition([input]), [record], { getPage: async () => load(`<div class="artist__head"><h1 class="artist__title">Alpha</h1></div><div class="artist__socials"><a title="Website" href="https://another.example/">Website</a></div>`) });
  assert.equal(mismatch.results[0].status, 'review');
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

test('photo coverage distinguishes existing, accredited gaps, name candidates, protected and conflicts without double-counting', async () => {
  const lineup = edition([appearance('Existing', a, { imageUrl: 'https://festival.example/a.jpg' }), appearance('Accredited', b),
    appearance('Nominal'), appearance('Protected'), appearance('Unknown')]);
  const protectedRecord = artist('Protected', undefined, { imageUrl: null });
  const report = await reviewSpotifyPhotos(lineup, [protectedRecord], { lookup: async id => response(id),
    search: async name => name === 'Nominal' ? [{ ...response(c), name }] : [] });
  assert.equal(report.coverage.current, 1);
  assert.equal(report.coverage.accreditedNew, 1);
  assert.equal(report.coverage.candidateNew, 1);
  assert.equal(report.coverage.protectedMissing, 1);
  assert.equal(report.coverage.counts.missing, 1);
  assert.equal(Object.values(report.coverage.counts).reduce((total, n) => total + n, 0), 5);
  assert.equal(report.results[2].preferredPhoto, undefined);
});

test('Studio still reports existing photos and pending gaps with no Spotify credentials', async () => {
  const lineup = edition([appearance('Existing', a, { imageUrl: 'https://festival.example/a.jpg' }), appearance('Pending', b), appearance('NoId')]);
  const report = await reviewSpotifyPhotos(lineup, [], { enabled: false, lookup: async () => assert.fail('Unexpected lookup'), search: async () => assert.fail('Unexpected search') });
  assert.equal(report.notConfigured, true);
  assert.equal(report.requests, 0);
  assert.equal(report.coverage.current, 1);
  assert.equal(report.coverage.counts.pending, 2);
});

test('invalid placeholders and non-accredited Spotify artwork do not count as available photos', async () => {
  const report = await reviewSpotifyPhotos(edition([appearance('Placeholder'), appearance('Unverified', undefined, { imageUrl: photo(300) }), appearance('Protected')]),
    [artist('Placeholder', undefined, { imageUrl: '124' }), artist('Protected', undefined, { imageUrl: '124' }, ['imageUrl'])], { enabled: false });
  assert.equal(report.coverage.current, 0);
  assert.equal(report.coverage.counts.pending, 2);
  assert.equal(report.coverage.protectedMissing, 1);
});

test('Studio photo panel shows only review tasks by default, allows all rows and renders a linked candidate thumbnail', async () => {
  const { JSDOM } = require('jsdom');
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://127.0.0.1:3030/' });
  try {
    const report = await reviewSpotifyPhotos(edition([appearance('Existing', a, { imageUrl: 'https://festival.example/a.jpg' }), appearance('Candidate')]), [],
      { lookup: async id => response(id), search: async name => [{ ...response(b), name }] });
    dom.window.fetch = async endpoint => endpoint === '/api/catalog/preview' ? { ok: true, json: async () => ({
      edition: { name: 'Festival', source: 'https://festival.example/', startDate: '2027-07-01', endDate: '2027-07-04', country: 'ES', genres: ['metal'], reviewOnly: true },
      publishEnabled: false, spotifyPhotoReview: report }) } : { ok: false, status: 503 };
    dom.window.eval(script);
    const doc = dom.window.document;
    doc.getElementById('catalogUrl').value = 'https://festival.example/';
    doc.getElementById('catalogForm').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    await new Promise(resolve => setImmediate(resolve));
    const rows = [...doc.querySelectorAll('#catalogSpotifyResults > li')];
    assert.equal(rows.length, 2);
    assert.equal(rows[0].hidden, true);
    assert.equal(rows[1].hidden, false);
    assert.equal(rows[1].querySelector('a').href, spotify(b));
    assert.equal(rows[1].querySelector('img').src, photo(300));
    assert.match(doc.getElementById('catalogPhotoCoverage').textContent, /1\/2/);
    assert.equal(doc.getElementById('catalogFollow').hidden, true);
    const filter = doc.getElementById('catalogPhotoFilter');
    filter.value = 'all'; filter.dispatchEvent(new dom.window.Event('change'));
    assert.ok(rows.every(row => !row.hidden));
  } finally { dom.window.close(); }
});
