import { expect, it } from 'vitest';
import { applyArtistProfile, indexArtistDirectory, loadArtistDirectory } from '../../src/services/artistDirectory';
import { scheduledArtistKey } from '../../src/data/artistIdentity.mjs';
import resurrection from '../../src/data/resurrection2027Lineup.json';
import { savedArtistId, toggleFollowedBand, readFollowedBands, followedBandsKey } from '../../src/services/bandFollowing';
import { buildBandLibrary } from '../../src/services/bandLibrary';
import { roadburnEdition } from '../../src/services/roadburnFeed';
import { catalogEdition } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';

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

it('resuelve identificadores retirados y redirecciones encadenadas sin perder favoritos ni apariciones', () => {
  const name = 'Alpha', id = 'af-primary';
  const roadburn = { title: name, url: 'https://roadburn.com/band/alpha' };
  const hellfest: CatalogEntry = { id: 'hellfest-2027', festivalId: 'hellfest', name: 'Hellfest', source: 'https://hellfest.fr/',
    startDate: '2027-06-17', endDate: '2027-06-20', locality: 'Clisson', venue: '', region: '', country: 'FR',
    timezone: 'Europe/Paris', genres: [], lineup: 'https://hellfest.fr/', evidence: { dates: '', location: '' },
    lineupWatch: { artists: [{ name: 'ALPHA', url: 'https://hellfest.fr/artiste/alpha' }], updates: [] } };
  const reference = { kind: 'announced', editionId: roadburnEdition.config.edicionId, name, url: roadburn.url } as const;
  const other = { kind: 'announced', editionId: 'other-2027', name, url: 'https://example.test/alpha' } as const;
  const record = { id, name, sources: [{ name, url: roadburn.url }, hellfest.lineupWatch!.artists[0]], scheduled: [], fields: {}, locked: [] };
  const dir = indexArtistDirectory([record], { 'af-retired': id, 'af-older': 'af-retired', 'af-cycle-a': 'af-cycle-b', 'af-cycle-b': 'af-cycle-a' });
  const old = { reference: { kind: 'directory' as const, editionId: '', name, artistId: 'af-older' }, savedAt: 123 };
  const previous = { reference, artistId: 'af-retired', savedAt: 456 };
  expect(savedArtistId(old, dir)).toBe(id);
  expect(savedArtistId(previous, dir)).toBe(id);
  expect(dir.findById('af-cycle-a')).toBeUndefined();
  expect(dir.findAnnounced(name, other.url)).toBeUndefined();
  window.localStorage.setItem(followedBandsKey, JSON.stringify([old, previous, { reference: other, savedAt: 789 }]));
  const result = buildBandLibrary({ editions: [roadburnEdition, catalogEdition(hellfest)], catalog: [hellfest], roadburn: [roadburn],
    directory: dir, saved: readFollowedBands(), today: '2026-12-18', discover: false });
  const linked = result.filter(band => band.artistId === id);
  expect(linked).toHaveLength(1);
  expect(linked[0].appearances.map(a => a.config.edicionId)).toEqual(['roadburn-2027', 'hellfest-2027']);
  expect(linked[0].savedAt).toBe(456);
  expect(result).toHaveLength(2);
  toggleFollowedBand({ kind: 'announced', editionId: hellfest.id, ...hellfest.lineupWatch!.artists[0] }, dir, id);
  expect(readFollowedBands().map(entry => entry.reference)).toEqual([other]);
});

it('un marcador de enlace heredado no oculta un enlace oficial válido ni altera los bloqueos', () => {
  const artist = {
    id: 'af-legacy', name: 'Alpha', sources: [], scheduled: [],
    fields: { tiktokUrl: '124', officialWebsite: '124', xUrl: '124', youtubeUrl: null },
    locked: ['xUrl', 'youtubeUrl'] as ('xUrl' | 'youtubeUrl')[],
  };
  const official = {
    tiktokUrl: 'https://www.tiktok.com/@alpha',
    officialWebsite: 'https://alpha.example/',
    xUrl: 'https://x.com/alpha',
    youtubeUrl: 'https://www.youtube.com/@alpha',
  };
  expect(applyArtistProfile(official, artist, true)).toEqual({
    tiktokUrl: official.tiktokUrl, officialWebsite: official.officialWebsite, xUrl: '124',
  });
  expect(applyArtistProfile({}, artist, true)).toEqual({ xUrl: '124' });
});

it('reúne ambos pases de Heavens Gate sin perder los favoritos antiguos ni confundir Heaven Shall Burn', async () => {
  const directory = await loadArtistDirectory();
  const url = 'https://www.wacken.com/en/line-ups/bands/#/bandfilter/heaven-shall-burn-1#artistdetail';
  const band = directory.findAnnounced('Heavens Gate', url);
  expect(band).toBeDefined();
  expect(directory.findAnnounced('Heaven Shall Burn', url)?.id).not.toBe(band?.id);
  const editionId = 'zurbaran-fest-2026';
  const acts = ['2026-07-11-FundacinCrculo-heavensgate-0', '2026-07-11-DiariodeBurgos-heavensgate-5'];
  const saved = acts.map(actId => ({reference:{kind:'scheduled' as const, editionId, actId, name:'Heavens Gate'}, savedAt:123}));
  for (const entry of saved) expect(savedArtistId(entry, directory)).toBe(band?.id);
  const { agendaFestData } = await import('../../src/data/festivalData');
  const cards = buildBandLibrary({editions:[agendaFestData[editionId]], directory, saved, catalog:[],
    roadburn:[], today:'2027-01-01', discover:false});
  const matches = cards.filter(card => card.artistId === band?.id);
  expect(matches).toHaveLength(1);
  expect(matches[0].appearances.filter(a => a.show)).toHaveLength(2);
  expect(matches[0].savedAt).toBe(123);
});

it('reconoce la grafía de Wacken de Dark Tranquillity solo en la fuente revisada', async () => {
  const directory = await loadArtistDirectory();
  const url = 'https://www.wacken.com/en/line-ups/bands/#/bandfilter/dark-tranquility#artistdetail';
  const old = directory.findAnnounced('DARK TRANQUILLITY','https://hellfest.fr/artiste/dark-tranquillity');
  expect(old).toBeDefined();
  expect(directory.findAnnounced('Dark Tranquility',url)?.id).toBe(old?.id);
  expect(directory.findAnnounced('Dark Tranquility','https://example.org/other')).toBeUndefined();
});
