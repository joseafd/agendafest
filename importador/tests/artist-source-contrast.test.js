const assert = require('node:assert/strict');
const { test } = require('node:test');
const { load } = require('../html-reader');
const { reviewArtistIdentities } = require('../artist-identity-review');
const { readProfile, contrastSources, summarizeContrast } = require('../artist-source-contrast');

const wayfarer = { edition: 'roadburn-2027', name: 'WAYFARER', url: 'https://roadburn.com/band/wayfarer/' };
const clutch = { edition: 'copenhell-2027', name: 'Clutch', url: 'https://copenhell.dk/en/artist/clutch/' };
const expectedSpotify = 'https://open.spotify.com/artist/3RZV54dRzoxH5cRuRBntGt';
const artistInstagram = 'https://instagram.com/wayfarerband';
const artistFacebook = 'https://facebook.com/wayfarerband';
const link = (url) => `<a href="${url}">Link</a>`;
const canonical = a => `<link rel="canonical" href="${a.url}">`;
const ref = ({ edition, name, url }) => JSON.stringify([edition, name, url]);
const playlist = 'https://open.spotify.com/playlist/3RZV54dRzoxH5cRuRBntGt';

test('reads only exact Roadburn artist sections and handles locale in a Spotify artist link without requesting Spotify', async () => {
  const $ = load(`${canonical(wayfarer)}
    <nav>${link('https://instagram.com/roadburnfest')}</nav>
    <div class="portfolio-body"><div class="post-content">
      <h1>Wayfarer</h1>
      <div class="uncode_text_column instagram">${link(artistInstagram)}</div>
      <div class="uncode_text_column spotify">${link('https://open.spotify.com/intl-nl/artist/3RZV54dRzoxH5cRuRBntGt?si=example')}${link(playlist)}</div>
      <div class="uncode_text_column">${link('https://facebook.com/other-band')}</div>
    </div></div>`);
  assert.deepEqual(await readProfile(wayfarer, $),
    { state: 'read', profile: { instagramUrl: artistInstagram, spotifyUrl: expectedSpotify }, conflicts: [] });
  assert.equal((await readProfile({ ...wayfarer, name: 'different artist' }, $)).state, 'unconfirmed');
  assert.equal((await readProfile({ ...wayfarer, url: 'https://roadburn.com/band/wayfarer-2026/' }, $)).state, 'unconfirmed');
});

test('rejects repeated festival links, related artist cards and ambiguous same-platform links', async () => {
  const $ = load(`${canonical(clutch)}
    <nav>${link('https://instagram.com/copenhell')}</nav>
    <main><article><header><h1>CLUTCH</h1></header>
      <p>${link('https://instagram.com/copenhell')}</p>
      <aside>${link('https://facebook.com/relatedband')}</aside>
      <p>${link('https://x.com/clutch')}${link('https://x.com/otherclutch')}</p>
    </article></main>`);
  assert.deepEqual(await readProfile(clutch, $), { state: 'read', profile: {}, conflicts: ['xUrl'] });
});

test('marks multiple accounts on a Hellfest artist page and festival-wide reused accounts as conflicts', async () => {
  const a = { edition: 'hellfest-2027', name: 'Wayfarer', url: 'https://hellfest.fr/artiste/wayfarer' };
  const $ = load(`${canonical(a)}<nav>${link('https://x.com/hellfest')}</nav>
    <div class="artist__head"><h1 class="artist__title">Wayfarer</h1></div>
    <div class="artist__socials">${link(artistInstagram)}${link('https://instagram.com/otherwayfarer')}${link(artistFacebook)}${link('https://x.com/hellfest')}</div>`);
  const evidence = await readProfile(a, $);
  assert.deepEqual(evidence.profile, { facebookUrl: artistFacebook });
  assert.deepEqual(evidence.conflicts.sort(), ['instagramUrl', 'xUrl']);
});

test('preserves the exact edition reference for a Roadburn billing with a percent-encoded name', async () => {
  const a = { edition: 'roadburn-2027', name: '† The Lord †', url: 'https://roadburn.com/band/%e2%80%a0-the-lord-%e2%80%a0' };
  const $ = load('<link rel="canonical" href="https://roadburn.com/band/%E2%80%A0-the-lord-%E2%80%A0/">' +
    '<div class="portfolio-body"><div class="post-content"><h1>† The Lord †</h1></div></div>');
  assert.equal((await readProfile(a, $)).state, 'read');
  assert.equal((await readProfile({ ...a, name: a.name + ' & Lisa Bella Donna' }, $)).state, 'unconfirmed');
});

test('a live link fills a gap in the report only, while a different profile vetoes the proposal', async () => {
  const a = { ...wayfarer, profile: { instagramUrl: artistInstagram, facebookUrl: artistFacebook } };
  const b = { ...a, edition: 'hellfest-2027', url: 'https://hellfest.fr/artiste/wayfarer' };
  const rows = [a, b], baseline = await reviewArtistIdentities(rows, []);
  const read = new Map([
    [ref(a), { state: 'read', profile: { ...a.profile, spotifyUrl: expectedSpotify } }],
    [ref(b), { state: 'read', profile: { ...b.profile, instagramUrl: 'https://instagram.com/different' } }],
  ]);
  const { enriched, coverage, checks } = summarizeContrast(rows, baseline, read);
  assert.equal(a.profile.spotifyUrl, undefined);
  assert.equal(enriched[0].savedSpotifyUrl, '');
  assert.equal(enriched[0].profile.spotifyUrl, expectedSpotify);
  assert.equal(enriched[1].profile.instagramUrl, artistInstagram);
  assert.deepEqual(enriched[1].sourceConflicts, ['instagramUrl']);
  assert.equal(coverage['hellfest-2027'].disagreements, 1);
  assert.equal(checks[0].status, 'conflict');
  assert.equal((await reviewArtistIdentities(enriched, [])).summary.conflict, 1);
});

test('confirms two accounts on the original pages, but not a missing or unavailable source', async () => {
  const a = { ...wayfarer, profile: { instagramUrl: artistInstagram, facebookUrl: artistFacebook } };
  const b = { ...a, edition: 'hellfest-2027', url: 'https://hellfest.fr/artiste/wayfarer' };
  const rows = [a, b], baseline = await reviewArtistIdentities(rows, []);
  const fresh = new Map(rows.map(row => [ref(row), { state: 'read', profile: row.profile }]));
  assert.equal(summarizeContrast(rows, baseline, fresh).checks[0].status, 'confirmed');
  fresh.delete(ref(b));
  assert.equal(summarizeContrast(rows, baseline, fresh).checks[0].status, 'incomplete');
});

test('only queries allowlisted exact artist pages and does not search for names elsewhere', async () => {
  const untrusted = { ...wayfarer, url: 'https://www.example.org/band/wayfarer/' };
  const generalAnnouncement = { ...wayfarer, edition: 'resurrection-fest-2027', url: 'https://www.resurrectionfest.es/announcement/' };
  const rows = [wayfarer, untrusted, generalAnnouncement], baseline = await reviewArtistIdentities(rows, []);
  const fetched = [];
  await contrastSources(rows, baseline, {
    catalog: {}, today: '2026-12-16', pause: async () => {},
    getPage: async url => { fetched.push(url); return load(''); }
  });
  assert.deepEqual(fetched, [wayfarer.url]);
});

test('checking newly improved candidates reuses previous reads and only queries missing artist pages', async () => {
  const a = { ...wayfarer, profile: { instagramUrl: artistInstagram, facebookUrl: artistFacebook } };
  const b = { ...a, edition: 'hellfest-2027', url: 'https://hellfest.fr/artiste/wayfarer' };
  const other = { ...wayfarer, name: 'Another artist', url: 'https://roadburn.com/band/another-band/' };
  const rows = [a, b, other], baseline = await reviewArtistIdentities(rows, []);
  const previous = new Map([[ref(a), { state: 'read', profile: a.profile }]]);
  const fetched = [];
  const read = await contrastSources(rows, baseline, {
    catalog: {}, today: '2026-12-16', previous, onlyProposals: true, pause: async () => {},
    getPage: async url => { fetched.push(url); return load(''); }
  });
  assert.deepEqual(fetched, [b.url]);
  assert.equal(read.get(ref(a)).state, 'read');
  assert.equal(previous.size, 1);
});

test('Copenhell proposal adapter validates identity and extracts only explicit, unambiguous fields', async () => {
  const { readCopenhellProfile } = require('../copenhell-profile-review');
  const html = `${canonical(clutch)}<main><article><header><h1>Clutch</h1></header>
    <dl><dt>Country</dt><dd>United States</dd><dt>Genre</dt><dd>Rock, Stoner rock</dd></dl>
    <p>${link('https://instagram.com/clutchband')}</p><aside><dl><dt>Genre</dt><dd>Jazz</dd></dl></aside>
    </article></main>`;
  assert.deepEqual(await readCopenhellProfile(clutch, html), { state: 'read', profile: {
    country: 'United States', genre: 'Rock, Stoner rock', instagramUrl: 'https://instagram.com/clutchband'
  }, conflicts: [] });
  assert.equal((await readCopenhellProfile({...clutch, name:'Another band'}, html)).state, 'unconfirmed');
  assert.equal((await readCopenhellProfile({...clutch, url:'https://example.test/artist/clutch/'}, html)).state, 'unsupported');
  assert.equal((await readCopenhellProfile(clutch, html.replace(canonical(clutch), ''))).state, 'unconfirmed');
});

test('Copenhell proposal adapter abstains on conflicting, missing or overly broad metadata', async () => {
  const { readCopenhellProfile } = require('../copenhell-profile-review');
  const html = `${canonical(clutch)}<main><article><header><h1>Clutch</h1></header>
    <p>American rock band</p><dl><dt>Country</dt><dd>US</dd><dt>Country</dt><dd>France</dd>
    <dt>Genre</dt><dd>Rock, Metal, Jazz</dd></dl></article></main>`;
  assert.deepEqual(await readCopenhellProfile(clutch, html), {state:'read', profile:{}, conflicts:['country']});
  assert.equal((await readCopenhellProfile(clutch, 'x'.repeat(2*1024*1024+1))).state, 'unsupported');
});

test('Copenhell extracts explicit narrative facts from the observed text block and constructs a short original biography', async () => {
  const { readCopenhellProfile } = require('../copenhell-profile-review');
  const html = `${canonical(clutch)}<main><article><header><h1>Clutch</h1></header>
    <div class="wysiwyg grid"><div><p>Amerikanske Clutch spiller rock og hardcore.</p>
    <p>Bandet blev dannet i Maryland i 1991.</p><aside><p>Danske Clutch spiller metalcore.</p></aside></div></div></article></main>`;
  const result = await readCopenhellProfile(clutch, html);
  assert.deepEqual(result.narrative.facts, {
    country: {value:'Estados Unidos', paragraph:1, rule:'nationality-before-exact-name'},
    genre: {value:'Rock, Hardcore', paragraph:1, rule:'explicit-controlled-genre-list'},
    formedYear: {value:'1991', paragraph:2, rule:'explicit-formation-year'},
  });
  assert.equal(result.narrative.description, 'Clutch es una banda originaria de Estados Unidos. Su música se encuadra en Rock, Hardcore. La formación se constituyó en 1991.');
  assert.deepEqual(result.profile,{});
});

test('Copenhell narrative abstains on ambiguous facts, other named subjects and non-primary prose', async () => {
  const { readCopenhellProfile } = require('../copenhell-profile-review');
  const html = `${canonical(clutch)}<main><article><header><h1>Clutch</h1></header>
    <p>Amerikanske Clutch spiller rock.</p><div class="wysiwyg"><p>Danske Other Band spiller rock.</p>
    <p>Lyden blander post-hardcore, post-metal og post-rock.</p><p>Bandet blev dannet i 1991.</p><p>Bandet blev dannet i 1992.</p></div></article></main>`;
  const result = await readCopenhellProfile(clutch,html);
  assert.deepEqual(result.conflicts,['formedYear','genre']);
  assert.equal(result.narrative,undefined);
});

test('Copenhell does not produce a biography using narrative fields conflicting with structured facts', async () => {
  const { readCopenhellProfile } = require('../copenhell-profile-review');
  const html = `${canonical(clutch)}<main><article><header><h1>Clutch</h1></header>
    <dl><dt>Country</dt><dd>France</dd></dl><div class="wysiwyg"><p>Amerikanske Clutch spiller rock.</p></div></article></main>`;
  const result=await readCopenhellProfile(clutch,html);
  assert.ok(result.conflicts.includes('country'));
  assert.equal(result.narrative.facts.country,undefined);
  assert.equal(result.narrative.description,undefined);
});
