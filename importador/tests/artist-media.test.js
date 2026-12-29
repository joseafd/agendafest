const assert = require('node:assert/strict');
const { test } = require('node:test');
const { incomingProfile } = require('../artist-metadata');
const { reviewIntakeQuality, reviewLegacyQuality } = require('../artist-quality');
const { reviewIntakeIdentities } = require('../artist-directory');
const { reviewSpotifyPhotos, selectPhotos } = require('../catalog-spotify-photos');

const id = 'A'.repeat(22);
const spotifyUrl = 'https://open.spotify.com/artist/' + id;
const cover = 'https://i.scdn.co/image/ab67616d0000b273577423cdfda786f123916edd';
const photo = 'https://i.scdn.co/image/ab6761610000e5eb05af20dff54bac9cfeb482c3';
const image = url => ({ url, width: 640, height: 640 });
const artist = (name, profile) => ({ name, url: 'https://festival.example/' + name, profile });
const edition = (...artists) => ({ lineupWatch: { artists } });

test('descarta portadas y enlaces de seguimiento sin perder otros campos', async () => {
  const profile = { imageUrl: cover, thumbnailUrl: cover.replace('ab', '%61b'),
    instagramUrl: 'https://instagram.com/p/post', facebookUrl: 'https://facebook.com/tr?id=1', spotifyUrl };
  assert.deepEqual(incomingProfile(profile, 'Alpha'), { spotifyUrl });
  assert.equal(selectPhotos({ id, images: [image(cover)] }, id), undefined);
  assert.equal(selectPhotos({ id, images: [image(cover), image(photo)] }, id).thumbnailUrl, photo);
  const input = edition(artist('Alpha', profile));
  const result = await reviewSpotifyPhotos(input, [], { lookup: async () => ({ id, name: 'Alpha', images: [image(cover)] }) });
  assert.equal(result.results[0].fallbackPhoto, undefined);
  assert.equal(result.results[0].status, 'no-photo');
  const quality = await reviewIntakeQuality(input, [], undefined, result);
  assert.ok(quality.results[0].issues.some(i => i.code === 'spotify-cover'));
});

test('un ID con otro nombre queda en conflicto salvo alias documentado', async () => {
  const entry = artist('Alpha', { spotifyUrl, imageUrl: photo });
  const lookup = async () => ({ id, name: 'Beta', images: [image(photo)] });
  const bad = await reviewSpotifyPhotos(edition(entry), [], { lookup });
  assert.equal(bad.results[0].status, 'identity-conflict');
  assert.equal(bad.results[0].preferredPhoto, undefined);
  const ok = await reviewSpotifyPhotos(edition({ ...entry, spotifyAliases: ['Beta'] }), [], { lookup });
  assert.equal(ok.results[0].preferredPhoto, photo);
});

test('excluye cuentas compartidas por el cartel o pertenecientes a otra ficha', async () => {
  const instagramUrl = 'https://instagram.com/festival';
  const facebookUrl = 'https://facebook.com/Other';
  const input = edition(artist('Alpha', { instagramUrl, facebookUrl }), artist('Beta', { instagramUrl }));
  const directory = [{ id: 'other', name: 'Other', fields: { facebookUrl }, sources: [], locked: [] }];
  const matches = await reviewIntakeIdentities(input, directory);
  assert.deepEqual(matches.results.map(r => r.incomingProfile), [{}, {}]);
  const quality = await reviewIntakeQuality(input, directory, matches);
  assert.ok(quality.results.every(r => r.issues.some(i => i.code === 'shared-social-in-lineup')));
  const legacy = await reviewLegacyQuality(input.lineupWatch.artists.map(a => ({ artistName: a.name, ...a.profile })), directory);
  assert.ok(legacy.every(r => r.issues.some(i => i.code === 'shared-social-in-lineup')));
  const photos = await reviewSpotifyPhotos(input, directory, { search: async () => [] });
  assert.ok(photos.results.every(r => !r.socialProfiles));
});
