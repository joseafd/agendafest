const assert = require('node:assert/strict');
const { test } = require('node:test');
const { canonicalSocial, collectAppearances, reviewArtistIdentities } = require('../artist-identity-review');

const make = (edition, name, profile) => ({ edition, name, url: `https://${edition}.example/artist`, profile });
const record = (id, artist, fields = {}, locked = []) => ({
  id, name: artist.name, sources: [{ name: artist.name, url: artist.url }], scheduled: [], fields, locked,
});
const insta = 'https://instagram.com/theband';
const facebook = 'https://facebook.com/thebandmusic';
const x = 'https://x.com/thebandrocks';
const official = { instagramUrl: insta, facebookUrl: facebook };

test('canonicalizes only artist profiles, not videos, login pages or generic URLs', () => {
  assert.equal(canonicalSocial('instagramUrl', 'https://www.instagram.com/TheBand/?igsh=abc#tag'), insta);
  assert.equal(canonicalSocial('facebookUrl', 'https://m.facebook.com/profile.php?id=123&ref=xyz'), 'https://facebook.com/profile.php?id=123');
  assert.equal(canonicalSocial('xUrl', 'https://twitter.com/TheBandRocks/'), x);
  for (const [field, url] of [
    ['instagramUrl', 'https://instagram.com/p/ABC/'],
    ['instagramUrl', 'https://instagram.com/accounts'],
    ['instagramUrl', 'https://instagram.com.evil.example/theband'],
    ['instagramUrl', 'https://instagram.com@evil.example/theband'],
    ['facebookUrl', 'https://facebook.com/profile.php?id=123&id=456'],
    ['bandcampUrl', 'https://theband.bandcamp.com/track/one'],
    ['youtubeUrl', 'https://www.youtube.com/watch?v=abcdefghijk'],
  ]) assert.equal(canonicalSocial(field, url), '');
});

test('proposes two independent social profiles despite punctuation, case and accents without writing or mutating inputs', async () => {
  const a = make('one', 'Mötley Crüe', official);
  const b = make('two', 'MÖTLEY-CRÜE', { instagramUrl: 'https://www.instagram.com/TheBand/?igsh=abc', facebookUrl: facebook, country: 'USA', genre: 'Rock' });
  const keep = record('verified', a, { description: 'Verified biography' }, ['description']);
  keep.scheduled.push('2026-unchanged');
  const sources = [a, b], directory = [keep, record('richer', b)];
  const before = structuredClone({ sources, directory });
  const result = await reviewArtistIdentities(sources, directory);
  assert.deepEqual({ sources, directory }, before);
  assert.equal(result.mode, 'proposal-only');
  assert.equal(result.summary.strong, 1);
  assert.deepEqual(result.proposals[0].sharedProfiles, [facebook, insta]);
  assert.equal(result.proposals[0].recommended.id, 'verified');
  assert.deepEqual(result.proposals[0].recommended.lockedFields, ['description']);
  assert.equal(result.proposals[0].recommended.scheduledReferences, 1);
  assert.deepEqual(result.proposals[0].identities.flatMap(i => i.appearances.map(a => a.edition)), ['one', 'two']);
  assert.equal((await reviewArtistIdentities([b, a], directory)).proposals[0].recommended.id, 'verified');
});

test('keeps homonyms and protected differences pending even when they share another account', async () => {
  const a = make('one', 'DOGMA', official);
  const b = make('two', 'DOGMA', { ...official, instagramUrl: 'https://instagram.com/otherdogma' });
  const result = await reviewArtistIdentities([a, b], []);
  assert.equal(result.proposals.length, 0);
  assert.deepEqual(result.pending[0].conflicts, ['instagramUrl']);
  assert.deepEqual(result.pending[0].identities.map(i => i.appearances[0].observedProfiles.instagramUrl),
    [insta, 'https://instagram.com/otherdogma']);
  const suppression = record('kept', a, { instagramUrl: null }, ['instagramUrl']);
  const other = record('other', b, { description: 'alternate' }, ['description']);
  const protectedLinks = await reviewArtistIdentities([a, make('two', 'DOGMA', official)], [suppression, other]);
  assert.deepEqual(protectedLinks.pending[0].conflicts, ['instagramUrl']);
  const locked = await reviewArtistIdentities([a, make('two', 'DOGMA', official)],
    [record('kept', a, { description: 'approved' }, ['description']), other]);
  assert.deepEqual(locked.pending[0].conflicts, ['description']);
});

test('never links announcements by name only, ignores unlocked historic social links and separates one link from two', async () => {
  const a = make('one', 'Artist', { instagramUrl: insta });
  const b = make('two', 'ARTIST');
  const legacy = record('legacy', b, official);
  const absent = await reviewArtistIdentities([a, b], [legacy]);
  assert.equal(absent.summary.insufficient, 1);
  const verified = { ...legacy, locked: ['instagramUrl'] };
  const single = await reviewArtistIdentities([a, b], [verified]);
  assert.equal(single.summary.single, 1);
  assert.equal(single.proposals.length, 0);
});

test('an opposite Spotify identity vetoes two matching social profiles; a shared Spotify ID alone never corroborates', async () => {
  const first = 'https://open.spotify.com/artist/1D0MStnRzJeelcnDjeBo8O';
  const second = 'https://open.spotify.com/artist/0cc6vw3VN8YlIcvr1v7tBL';
  const a = make('one', 'Artist', { ...official, spotifyUrl: first });
  const b = make('two', 'Artist', { ...official, spotifyUrl: second });
  const result = await reviewArtistIdentities([a, b], []);
  assert.deepEqual(result.pending[0].conflicts, ['spotifyUrl']);
  const same = await reviewArtistIdentities([make('one', 'Artist', { spotifyUrl: first }), make('two', 'Artist', { spotifyUrl: first })], []);
  assert.equal(same.summary.insufficient, 1);
});

test('sets aside reused accounts, partial matches and chains without a profile shared by all', async () => {
  const a = make('one', 'Artist', official);
  const b = make('two', 'Artist', official);
  const c = make('three', 'ARTIST');
  const d = make('three', 'Different billing', official);
  const partial = await reviewArtistIdentities([a, b, c], []);
  assert.equal(partial.summary.partial, 1);
  assert.deepEqual(partial.pending[0].identities.map(i => i.corroborated), [true, true, false]);
  const reused = await reviewArtistIdentities([a, b, c, d], []);
  assert.equal(reused.summary.insufficient, 1);
  assert.deepEqual(reused.pending[0].discardedSharedProfiles, [facebook, insta]);
  const chain = await reviewArtistIdentities([
    a,
    { ...b, profile: { ...official, xUrl: x } },
    { ...c, profile: { xUrl: x } },
  ], []);
  assert.deepEqual(chain.pending[0].conflicts, ['coincidencias-no-transitivas']);
});

test('does not propose aliases already using one identity or compare names within a single festival', async () => {
  const a = make('one', 'A.A. Williams', official);
  const b = make('two', 'A.A WILLIAMS', official);
  const artist = record('existing', a);
  artist.sources.push({ name: b.name, url: b.url });
  const sameId = await reviewArtistIdentities([a, b], [artist]);
  assert.equal(sameId.summary.alreadyLinked, 1);
  assert.equal(sameId.proposals.length, 0);
  assert.equal((await reviewArtistIdentities([a, { ...b, edition: a.edition }], [])).proposals.length, 0);
});

test('only includes active tracked editions and honors explicit changes to the Resurrection lineup', async () => {
  const a = make('wacken', 'VERY SPECIAL GUEST');
  const old = make('old', 'Historical');
  const modern = {
    id: 'modern-2027', endDate: '2027-06-08', lineup: a.url,
    lineupWatch: { artists: [a, make('other-origin', 'Not this festival')] },
  };
  const catalog = {
    version: 1,
    editions: [{ id: 'old-2026', endDate: '2026-07-03', lineup: old.url, lineupWatch: { artists: [old] } }],
    wacken2027: modern,
    resurrectionLineup: { editionId: 'resurrection-fest-2027', changes: [
      { kind: 'cancellation', artist: 'Mötley Crüe', source: 'https://www.resurrectionfest.es/cancellation/' },
      { kind: 'addition', artist: 'New addition', source: 'https://www.resurrectionfest.es/announcement/' },
    ] },
  };
  const roadburn = { version: 1, edition: 'roadburn-2027', artists: [{ title: 'Roadburn Artist', url: 'https://roadburn.com/band/test/' }] };
  const rows = await collectAppearances(catalog, roadburn, '2026-12-16');
  assert.equal(rows.some(row => row.name === 'Historical' || row.name === 'Not this festival' || /mötley/i.test(row.name)), false);
  assert.equal(rows.some(row => row.name === 'New addition'), true);
  assert.equal(rows.some(row => row.edition === roadburn.edition), true);
  assert.equal((await reviewArtistIdentities(rows, [])).excluded, 1);
});

test('Biografías prioriza fuentes exactas, aparta bloqueos y conflictos y no altera el directorio', async () => {
  const {priorities,propose}=require('../biography-priorities');
  const {load}=require('../html-reader');
  const source={name:'Alpha',url:'https://one.example/bands/alpha'};
  const other={name:'Alpha',url:'https://two.example/bands/alpha'};
  const item={id:'a',name:'Alpha',sources:[source,other],fields:{country:'España',genre:'Heavy metal'},locked:[]};
  const artists=[item,{...item,id:'b',sources:[],locked:['description']},{...item,id:'c',sources:[]}];
  const before=structuredClone(artists);
  const catalog={version:1,editions:[source,other].map((s,i)=>({
    id:'festival-'+i,startDate:'2027-04-15',endDate:'2027-04-17',lineup:s.url,lineupWatch:{artists:[{...s}]}
  }))};
  const rank=()=>priorities(artists,catalog,{version:1,edition:'roadburn-2027',artists:[]},'2026-12-29');
  for (const name of ['VERY SPECIAL GUEST','TBA']) {
    const guest={name,url:'https://one.example/guest'};
    catalog.editions[0].lineupWatch.artists.push(guest);
    artists.push({...item,id:'guest',name,sources:[guest]});
    assert.ok(!(await rank()).some(r=>r.id==='guest'));
    artists.pop();
    catalog.editions[0].lineupWatch.artists.pop();
  }
  const rows=await rank();
  assert.deepEqual(rows.map(r=>r.priority),['varias ediciones','sin edición enlazada','protegida']);
  assert.match(rows[0].initial,/España/);
  await propose(rows,artists,'2026-12-29',async()=>load('<main><h1>Alpha</h1><p>Alpha is a metal band formed in 2005.</p></main>'));
  assert.match(rows[0].proposal.description,/2005/);
  assert.equal(rows[0].proposal.source,source.url);
  assert.deepEqual(artists,before);
  catalog.editions[0].lineupWatch.artists[0].profile={country:'FRANCE'};
  const [disputed]=await rank();
  assert.deepEqual(disputed.conflicts,['country']);
  assert.equal(disputed.initial,undefined);
});

test('La revisión conserva las 97 identidades y solo reconoce el valor ya contrastado en su fuente', async () => {
  await import('../../src/data/artistIdentity.mjs');
  const {contrast,labelSet}=require('../artist-field-review');
  const audit=require('../artist-review-20261229.json');
  const {artists}=require('../../src/data/artistProfiles.json');
  assert.equal(new Set(audit.map(r=>r.id)).size,97);
  assert.equal(audit.filter(r=>r.received).length,28);
  assert.equal(labelSet('genre','BLACK METAL SYMPHONIQUE').value,'Black metal sinfónico');
  assert.equal(labelSet('genre','Black Metal, Metal').key,labelSet('genre','Black metal').key);
  assert.equal(labelSet('genre','Doom, Black Metal').key,labelSet('genre','Black metal, Doom metal').key);
  for (const row of audit) {
    const artist=artists.find(a=>a.id===row.id);
    assert.equal(artist.name,row.name);
    assert.ok(artist.fields.description && row.sources.length);
    for (const s of row.received || []) {
      assert.ok(artist.sources.some(a=>a.url===s.url));
      assert.deepEqual(contrast(artist,s.url,s),[],row.name);
    }
  }
  const row=audit.find(r=>r.name==='Nailbomb');
  const band=artists.find(a=>a.id===row.id);
  const witness=row.received.find(r=>r.country==='BRESIL');
  assert.equal(band.fields.country,'Estados Unidos');
  assert.equal(contrast(band,witness.url,{country:'Francia'}).length,1);
  assert.equal(contrast(band,'https://different.example/',{country:'Brasil'}).length,1);
  assert.equal(contrast({...band,fields:{country:'España'}},witness.url,{country:'Brasil'}).length,1);
});
