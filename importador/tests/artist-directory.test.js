const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { findArtists, getArtist, saveArtist, reviewIntakeIdentities } = require('../artist-directory');

const url = 'https://festival.example/artist/alpha';
const original = {
  id: 'af-12345678901234567890', name: 'Alpha', scheduled: ['known-act'], sources: [{ name: 'Alpha', url }],
  fields: { instagramUrl: 'https://instagram.com/alpha', spotifyUrl: 'https://open.spotify.com/artist/1234567890123456789012' },
  locked: ['spotifyUrl'], verifiedSpotify: '1234567890123456789012',
};

async function fixture(t) {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'af-artist-directory-'));
  const file = path.join(tmp, 'artists.json');
  await fs.writeFile(file, JSON.stringify({ version: 1, artists: [original] }));
  t.after(async () => { await fs.unlink(file); await fs.rmdir(tmp); });
  return file;
}

test('Studio guarda un campo bloqueado una vez y añade otra aparición sin tocar la identidad antigua', async t => {
  const file = await fixture(t);
  const first = await getArtist(original.id, file);
  const saved = await saveArtist(original.id, {
    revision: first.revision, patch: { instagramUrl: 'https://instagram.com/newalpha', imageUrl: null },
    locked: ['spotifyUrl', 'instagramUrl', 'imageUrl'], source: { name: 'ALPHA', url: 'https://second.example/2027/alpha/' },
  }, file);
  const second = await getArtist(original.id, file);
  assert.notEqual(saved.revision, first.revision);
  assert.deepEqual(second.artist.scheduled, original.scheduled);
  assert.equal(second.artist.verifiedSpotify, original.verifiedSpotify);
  assert.equal(second.artist.sources.length, 2);
  assert.equal(second.artist.sources[1].url, 'https://second.example/2027/alpha');
  assert.equal(second.artist.fields.instagramUrl, 'https://instagram.com/newalpha');
  assert.equal(second.artist.fields.imageUrl, null);
  assert.ok(second.artist.locked.includes('instagramUrl'));
  assert.equal((await findArtists('alpha', file)).total, 1);
  await assert.rejects(saveArtist(original.id, { revision: first.revision, patch: {}, locked: [] }, file), { status: 409 });
});

test('prohíbe duplicar una aparición o un identificador verificado pero permite homónimos acreditados por otra fuente', async t => {
  const file = await fixture(t);
  const { revision } = await getArtist('new', file);
  const now = patch => saveArtist('new', { revision, patch: {}, locked: [], ...patch }, file);
  await assert.rejects(now({ source: { name: 'ALPHA', url: url + '/' } }), { status: 409 });
  const source = { name: 'Alpha', url: 'https://different.example/artist/alpha' };
  await assert.rejects(now({ source, patch: { spotifyUrl: original.fields.spotifyUrl }, locked: ['spotifyUrl'] }), { status: 409 });
  await assert.rejects(now({ source, patch: { instagramUrl: 'https://another.example/alpha' } }), { status: 400 });
  await assert.rejects(now({ source, patch: { country: 'Suecia', displayName: 'Alpha (Suecia)' } }), { status: 409 });
  const distinctIdentity = { url: 'https://different.example/artist/alpha', reason: 'Identidad contrastada; grupo distinto de Suecia.' };
  const added = await now({ source, patch: { country: 'Suecia', displayName: 'Alpha (Suecia)' }, distinctIdentity });
  assert.notEqual(added.artist.id, original.id);
  assert.equal((await findArtists('Alpha', file)).total, 2);
  const stored = JSON.parse(await fs.readFile(file, 'utf8'));
  assert.deepEqual(stored.homonymReviews[0].candidates, [original.id]);
  assert.equal(stored.homonymReviews[0].artistId, added.artist.id);
  assert.equal(stored.homonymReviews[0].url, distinctIdentity.url);
});

test('el alta detecta identidades por fuente, Spotify acreditado, posibles homónimos y conflicto sin escribir fichas', async () => {
  const spotifyUrl = original.fields.spotifyUrl;
  const roster = [
    { name: 'ALPHA', url },
    { name: 'alpha', url: 'https://second.example/artist/alpha' },
    { name: 'Alpha', url: 'https://third.example/artist/alpha', profile: { spotifyUrl } },
    { name: 'Otra banda', url: 'https://fourth.example/artist/other', profile: { spotifyUrl } },
    { name: 'Nueva', url: 'https://festival.example/artist/new' },
  ];
  const directory = [structuredClone(original)];
  const report = await reviewIntakeIdentities({ lineupWatch: { artists: roster.filter((_, index) => index !== 3) } }, directory);
  assert.deepEqual(report.results.map(row => row.status), ['linked', 'review', 'verified-spotify', 'new']);
  assert.equal(report.results[1].candidates[0].id, original.id);
  assert.equal(report.results[1].artistId, undefined);
  assert.equal(report.results[2].artistId, original.id);
  const conflict = await reviewIntakeIdentities({ lineupWatch: { artists: roster } }, directory);
  assert.deepEqual(conflict.results.slice(2, 4).map(row => row.status), ['conflict', 'conflict']);
  assert.equal(conflict.results[3].artistId, undefined);
  assert.deepEqual(directory, [original]);
  const duplicate = { ...original, id: 'af-22222222222222222222', sources: [{ name: 'Alpha', url: 'https://second.example/artist/alpha' }], verifiedSpotify: undefined };
  const known = await reviewIntakeIdentities({ lineupWatch: { artists: [roster[0]] } }, [...directory, duplicate]);
  assert.equal(known.results[0].status, 'review');
  assert.equal(known.results[0].candidates.length, 2);
});

test('Studio acepta dos géneros, rechaza tres y conserva los datos y bloqueos existentes', async t => {
  const file = await fixture(t);
  const first = await getArtist(original.id, file);
  await assert.rejects(saveArtist(original.id, {
    revision: first.revision, patch: { genre: 'Metal, Rock, Punk' }, locked: original.locked,
  }, file), { status: 400 });
  const saved = await saveArtist(original.id, {
    revision: first.revision, patch: { genre: 'Post-metal, Doom metal' }, locked: [...original.locked, 'genre'],
  }, file);
  assert.equal(saved.artist.fields.genre, 'Post-metal, Doom metal');
  assert.deepEqual(saved.artist.scheduled, original.scheduled);
  assert.deepEqual(saved.artist.sources, original.sources);
  assert.deepEqual(saved.artist.locked, ['spotifyUrl', 'genre']);
});
