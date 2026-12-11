import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AnnouncedBandDetail } from '../../src/components/AnnouncedBandDetail';
import { resurrection2027 } from '../../src/data/resurrection2027';
import { loadArtistDirectory } from '../../src/services/artistDirectory';
import { followedBandsKey, readFollowedBands } from '../../src/services/bandFollowing';
import type { BandReference, FollowedBand } from '../../src/services/bandFollowing';
import { buildBandLibrary } from '../../src/services/bandLibrary';
import { catalogEdition } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';
import { getResurrectionArtists } from '../../src/services/resurrectionLineup';

const cases = [
  { name: 'Parkway Drive', website: 'https://www.parkwaydriverock.com/', graspop: 'Parkway Drive', copenhell: 'parkway-drive', resu: true,
    id: 'af-8ca0efceb4eeaaab9190', oldIds: ['af-36c052c62a54d9b53fdf', 'af-f94bf9f2516e30796d08'] },
  { name: 'GWAR', website: 'https://gwar.net/', graspop: 'Gwar', copenhell: 'gwar-2', resu: true,
    id: 'af-8e08aaf959b4713463e2', oldIds: ['af-f28883be01984392c5d6', 'af-f8c43aaeb492287b27ad'] },
  { name: 'Brutus', website: 'https://www.wearebrutus.be/', graspop: 'Brutus', copenhell: 'brutus-2', resu: false,
    id: 'af-ad4b980b69b4f5f85fb0', oldIds: ['af-2cde1fcb6275205ef358'] },
];

it.each(cases)('$name: comparte ficha y corazón sin perder seguimientos antiguos', async ({ name, website, graspop, copenhell, resu, id, oldIds }) => {
  const directory = await loadArtistDirectory();
  const slug = name.toLowerCase().replaceAll(' ', '-');
  const announcedName = name.toUpperCase();
  const catalog: CatalogEntry[] = [
    { festivalId: 'copenhell', name: 'Copenhell', source: 'https://copenhell.dk/', artistName: announcedName,
      url: `https://copenhell.dk/artist/${copenhell}` },
    { festivalId: 'graspop-metal-meeting', name: 'Graspop Metal Meeting', source: 'https://www.graspop.be/', artistName: graspop,
      url: `https://www.graspop.be/en/bands/${slug}` },
    { festivalId: 'hellfest', name: 'Hellfest', source: 'https://hellfest.fr/', artistName: announcedName,
      url: `https://hellfest.fr/artiste/${slug}` },
  ].map(item => ({
    ...item, id: `${item.festivalId}-2027`, startDate: '2027-06-17', endDate: '2027-06-20', locality: '', venue: '',
    region: '', country: '', timezone: 'Europe/Madrid', genres: [], lineup: item.source, evidence: { dates: '', location: '' },
    lineupWatch: { artists: [{ name: item.artistName, url: item.url }], updates: [] },
  }));
  const refs = catalog.map(({ id: editionId, lineupWatch }): Extract<BandReference, { kind: 'announced' }> =>
    ({ kind: 'announced', editionId, ...lineupWatch!.artists[0] }));
  if (resu) {
    const artist = getResurrectionArtists().find(artist => artist.name === announcedName)!;
    refs.push({ kind: 'announced', editionId: 'resurrection-fest-2027', name: artist.name, url: artist.source });
  }
  const unrelated = { kind: 'announced', editionId: 'otro-2027', name, url: 'https://example.test/artist' } as const;
  expect(directory.findAnnounced(unrelated.name, unrelated.url)).toBeUndefined();
  expect(directory.findAnnounced('Otra banda', refs[0].url)).toBeUndefined();
  for (const ref of refs) expect(directory.findAnnounced(ref.name, ref.url)?.id).toBe(id);
  for (const oldId of oldIds) {
    expect(directory.findById(oldId)?.id).toBe(id);
    expect(directory.all.some(record => record.id === oldId)).toBe(false);
  }

  const saved: FollowedBand[] = [
    ...oldIds.map(artistId => ({ reference: { kind: 'directory' as const, editionId: '', name, artistId }, savedAt: 123 })),
    { reference: refs[0], savedAt: 456 }, // antes no había identidad de directorio para Copenhell
    { reference: unrelated, savedAt: 789 },
  ];
  window.localStorage.setItem(followedBandsKey, JSON.stringify(saved));
  const library = buildBandLibrary({ editions: [...catalog.map(catalogEdition), resurrection2027], catalog, roadburn: [], directory,
    saved: readFollowedBands(), today: '2026-12-11', discover: false });
  const followed = library.filter(band => band.artistId === id);
  expect(followed).toHaveLength(1);
  expect(followed[0].savedAt).toBe(456);
  expect(followed[0].appearances.map(appearance => appearance.config.edicionId).sort())
    .toEqual(refs.map(ref => ref.editionId).sort());
  expect(followed[0].appearances.every(appearance => !appearance.show)).toBe(true);

  for (const ref of refs) {
    const type = ref.editionId === 'resurrection-fest-2027' ? 'announcement' : 'artist';
    const view = render(<AnnouncedBandDetail band={{ name: ref.name, source: { type, url: ref.url } }}
      festival={ref.editionId} editionId={ref.editionId} language="es" onClose={() => {}} />);
    const dialog = within(screen.getByRole('dialog'));
    const heart = await dialog.findByRole('button', { name: 'Seguir banda' });
    expect(dialog.getByRole('heading', { name })).toBeTruthy();
    expect(heart.getAttribute('aria-pressed')).toBe('true');
    expect(dialog.getByRole('link', { name: 'Web oficial' }).getAttribute('href')).toBe(website);
    const sourceLabel = type === 'announcement' ? 'Anuncio oficial del cartel' : 'Perfil oficial en el festival';
    expect(dialog.getByRole('link', { name: sourceLabel }).getAttribute('href')).toBe(ref.url);
    if (ref === refs.at(-1)) fireEvent.click(heart);
    view.unmount();
  }
  expect(readFollowedBands().map(entry => entry.reference)).toEqual([unrelated]);
});
