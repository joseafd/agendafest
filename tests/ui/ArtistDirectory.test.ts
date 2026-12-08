import { expect, it } from 'vitest';
import { applyArtistProfile, indexArtistDirectory, loadArtistDirectory } from '../../src/services/artistDirectory';
import { scheduledArtistKey } from '../../src/data/artistIdentity.mjs';
import resurrection from '../../src/data/resurrection2027Lineup.json';

it('Calva Louise tiene el mismo identificador en Graspop, Resu y en una edición con horarios', async () => {
  const directory = await loadArtistDirectory();
  const graspop = directory.findAnnounced('Calva Louise', 'https://www.graspop.be/en/bands/calva-louise');
  const resu = directory.findAnnounced('CALVA LOUISE', resurrection.source);
  const scheduled = directory.findScheduled('CALVA LOUISE', 'https://open.spotify.com/artist/02nZLQtQ4vL5iHyp6atBrh');
  expect(graspop?.id).toBeTruthy();
  expect(graspop?.id).toBe(resu?.id);
  expect(graspop?.id).toBe(scheduled?.id);
  expect(directory.findAnnounced('Calva Louise', 'https://elsewhere.test/artist/calva-louise')).toBeUndefined();
});

it('aplica las correcciones y los borrados bloqueados a ambas apariciones y no une por nombre', () => {
  const spotify = 'https://open.spotify.com/artist/1111111111111111111111';
  const a = { id: 'af-a', name: 'Alpha', fields: { instagramUrl: 'https://instagram.com/correcta', youtubeUrl: null as null },
    locked: ['instagramUrl', 'youtubeUrl'] as ('instagramUrl' | 'youtubeUrl')[], verifiedSpotify: '1111111111111111111111',
    scheduled: [scheduledArtistKey('Alpha', spotify)], sources: [{ name: 'Alpha', url: 'https://a.example/alpha' }] };
  const b = { id: 'af-b', name: 'Alpha', fields: { country: 'Suecia' }, locked: [], scheduled: [],
    sources: [{ name: 'Alpha', url: 'https://b.example/alpha' }] };
  const dir = indexArtistDirectory([a, b]);
  for (const artist of [dir.findAnnounced('Alpha', 'https://a.example/alpha'), dir.findScheduled('ALPHA', spotify)]) {
    expect(artist?.id).toBe('af-a');
    expect(applyArtistProfile({ instagramUrl: 'https://instagram.com/automatic', youtubeUrl: 'https://youtu.be/abcdefghijk' }, artist!))
      .toEqual({ instagramUrl: 'https://instagram.com/correcta' });
  }
  expect(dir.findAnnounced('Alpha', 'https://b.example/alpha', spotify)?.id).toBe('af-b');
  expect(dir.findAnnounced('Otra banda', 'https://c.example/band', spotify)).toBeUndefined();
});
