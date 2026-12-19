const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { findArtists, getArtist, saveArtist } = require('../artist-directory');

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
  const added = await now({ source, patch: { country: 'Suecia', displayName: 'Alpha (Suecia)' } });
  assert.notEqual(added.artist.id, original.id);
  assert.equal((await findArtists('Alpha', file)).total, 2);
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
