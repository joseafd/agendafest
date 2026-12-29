import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AnnouncedBandDetail } from '../../src/components/AnnouncedBandDetail';
import { resurrection2027 } from '../../src/data/resurrection2027';
import { applyArtistProfile, indexArtistDirectory, loadArtistDirectory } from '../../src/services/artistDirectory';
import { followedBandsKey, readFollowedBands } from '../../src/services/bandFollowing';
import type { BandReference, FollowedBand } from '../../src/services/bandFollowing';
import { buildBandLibrary } from '../../src/services/bandLibrary';
import { catalogEdition } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';
import { getResurrectionArtists } from '../../src/services/resurrectionLineup';
import { roadburnEdition } from '../../src/services/roadburnFeed';

const cases: { name: string; website: string; graspop: string; copenhell?: string; wacken?: boolean; slug?: string;
  resu: boolean; id: string; oldIds: string[] }[] = [
  { name: 'Parkway Drive', website: 'https://www.parkwaydriverock.com/', graspop: 'Parkway Drive', copenhell: 'parkway-drive', resu: true,
    id: 'af-8ca0efceb4eeaaab9190', oldIds: ['af-36c052c62a54d9b53fdf', 'af-f94bf9f2516e30796d08'] },
  { name: 'GWAR', website: 'https://gwar.net/', graspop: 'Gwar', copenhell: 'gwar-2', resu: true,
    id: 'af-8e08aaf959b4713463e2', oldIds: ['af-f28883be01984392c5d6', 'af-f8c43aaeb492287b27ad'] },
  { name: 'Brutus', website: 'https://www.wearebrutus.be/', graspop: 'Brutus', copenhell: 'brutus-2', resu: false,
    id: 'af-ad4b980b69b4f5f85fb0', oldIds: ['af-2cde1fcb6275205ef358'] },
  { name: 'Blue Medusa', website: 'https://bluemedusa.com/', graspop: 'Blue Medusa', wacken: true, resu: true,
    id: 'af-adaef574bfdf1cb0602b', oldIds: ['af-5359e274e818279a089e', 'af-98a5f64cfef1551ede34'] },
  { name: 'Motionless In White', website: 'https://www.motionlessinwhite.net/', graspop: 'Motionless In White', copenhell: 'motionless-in-white-2', resu: true,
    id: 'af-9c964f3c4ad21855f5d6', oldIds: ['af-9b3b2e3d95347abdebb2', 'af-a055abd225b89d0aa9c7'] },
  { name: 'THE DARK.FM', website: 'https://thedark.fm/', graspop: 'The Dark.FM', slug: 'the-dark-fm', copenhell: 'the-dark-fm', resu: true,
    id: 'af-481405e95281299f16ef', oldIds: ['af-67d8e0da9e49355a753f', 'af-b9df969394ecba4cab57'] },
];

it.each(cases)('$name: comparte ficha y corazón sin perder seguimientos antiguos', async ({ name, website, graspop, copenhell, wacken, slug: officialSlug, resu, id, oldIds }) => {
  const directory = await loadArtistDirectory();
  const slug = officialSlug ?? name.toLowerCase().replaceAll(' ', '-');
  const announcedName = name.toUpperCase();
  const catalog: CatalogEntry[] = [
    ...(copenhell ? [{ festivalId: 'copenhell', name: 'Copenhell', source: 'https://copenhell.dk/', artistName: announcedName,
      url: `https://copenhell.dk/artist/${copenhell}` }] : []),
    ...(wacken ? [{ festivalId: 'wacken-open-air', name: 'Wacken Open Air', source: 'https://www.wacken.com/', artistName: name,
      url: `https://www.wacken.com/en/line-ups/bands/#/bandfilter/${slug}#artistdetail` }] : []),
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
    { reference: refs[0], savedAt: 456 }, // seguimiento previo de la aparición, sin identidad de directorio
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
    if (ref === refs.at(-1)) {
      fireEvent.click(heart);
      expect(await dialog.findByRole('button', { name: 'Seguir banda', pressed: false })).toBeTruthy();
    }
    view.unmount();
  }
  expect(readFollowedBands().map(entry => entry.reference)).toEqual([unrelated]);
});

it('Lorna Shore: conserva favoritos de las tres identidades anteriores y reúne Resu, Hellfest y Graspop', async () => {
  const directory = await loadArtistDirectory();
  const id = 'af-5002137ebcc566bc8e59';
  const name = 'LORNA SHORE';
  const catalog: CatalogEntry[] = [
    { festivalId: 'hellfest', source: 'https://hellfest.fr/', name: 'Hellfest', artistUrl: 'https://hellfest.fr/artiste/lorna-shore' },
    { festivalId: 'graspop-metal-meeting', source: 'https://www.graspop.be/', name: 'Graspop', artistUrl: 'https://www.graspop.be/en/bands/lorna-shore' },
  ].map(item => ({ ...item, id: `${item.festivalId}-2027`, startDate: '2027-06-17', endDate: '2027-06-20', locality: '', venue: '', region: '', country: '', timezone: 'Europe/Madrid', genres: [], lineup: item.source, evidence: { dates: '', location: '' }, lineupWatch: { artists: [{ name, url: item.artistUrl }], updates: [] } }));
  const source = getResurrectionArtists().find(artist => artist.name === name)!;
  expect(directory.findAnnounced(name, source.source)?.id).toBe(id);
  for (const entry of catalog) expect(directory.findAnnounced(name, entry.lineupWatch!.artists[0].url)?.id).toBe(id);
  expect(directory.findAnnounced(name, 'https://example.test/other')).toBeUndefined();
  for (const artistId of [id, 'af-186c1ca87ff0b420d5c6', 'af-fb037a6894383c727ab6']) {
    const saved: FollowedBand[] = [{ reference: { kind: 'directory', editionId: '', name, artistId }, savedAt: 123 }];
    expect(directory.findById(artistId)?.id).toBe(id);
    const library = buildBandLibrary({ editions: [...catalog.map(catalogEdition), resurrection2027], catalog, roadburn: [], directory, saved, today: '2026-12-25', discover: false });
    const lorna = library.filter(band => band.artistId === id);
    expect(lorna).toHaveLength(1);
    expect(lorna[0].savedAt).toBe(123);
    expect(lorna[0].appearances.map(appearance => appearance.config.edicionId).sort()).toEqual(['graspop-metal-meeting-2027', 'hellfest-2027', 'resurrection-fest-2027']);
  }
});

it('vincula Copenhell a la ficha existente de Cryptopsy sin cambiar la identidad histórica ni los enlaces bloqueados', async () => {
  const directory = await loadArtistDirectory();
  const source = 'https://copenhell.dk/artist/cryptopsy';
  const spotifyUrl = 'https://open.spotify.com/artist/29PgYwTelpNl6370XLqFtN';
  const youtubeUrl = 'https://www.youtube.com/watch?v=MYjdfXLFHqA';
  const record = directory.findAnnounced('CRYPTOPSY', source)!;
  expect(record.id).toBe('af-402496cf9e4e7d658634');
  expect(directory.findScheduled('Cryptopsy', spotifyUrl)?.id).toBe(record.id);
  expect(record.locked).toEqual(['spotifyUrl', 'youtubeUrl']);
  expect(applyArtistProfile({ spotifyUrl: 'https://example.test/otro', youtubeUrl: 'https://example.test/video' }, record, true))
    .toMatchObject({ spotifyUrl, youtubeUrl });
});

it('vincula Roadburn a Anna von Hausswolff sin perder la ficha, las dos apariciones ni los favoritos anteriores', async () => {
  const directory = await loadArtistDirectory();
  const id = 'af-d07d58081d73033fcc2d';
  const name = 'Anna von Hausswolff';
  const hellfest: CatalogEntry = {
    id: 'hellfest-2027', festivalId: 'hellfest', name: 'Hellfest', source: 'https://hellfest.fr/',
    startDate: '2027-06-17', endDate: '2027-06-20', locality: 'Clisson', venue: '', region: '', country: 'FR',
    timezone: 'Europe/Paris', genres: [], lineup: 'https://hellfest.fr/', evidence: { dates: '', location: '' },
    lineupWatch: { artists: [{ name: 'ANNA VON HAUSSWOLFF', url: 'https://hellfest.fr/artiste/anna-von-hausswolff' }], updates: [] },
  };
  const hellfestRef = { kind: 'announced', editionId: hellfest.id, ...hellfest.lineupWatch!.artists[0] } as const;
  const roadburnRef = { kind: 'announced', editionId: roadburnEdition.config.edicionId, name,
    url: 'https://roadburn.com/band/anna-von-hausswolff' } as const;
  const unrelated = { kind: 'announced', editionId: 'otro-2027', name, url: 'https://example.test/anna' } as const;
  const record = directory.findById(id)!;
  expect(record.fields).toEqual({ displayName: name, country: 'Suecia', genre: 'Darkwave neo classique',
    description: expect.stringContaining('Anna von Hausswolff nació en Gotemburgo'),
    youtubeUrl: 'https://www.youtube.com/watch?v=Nre0hcDz5TI', instagramUrl: 'https://instagram.com/annavonhausswolff',
    facebookUrl: 'https://facebook.com/annavonhausswolff', officialWebsite: 'https://annavonhausswolff.se/' });
  expect(record.locked).toEqual([]);
  expect(record.scheduled).toEqual([]);
  expect(directory.findAnnounced(hellfestRef.name, hellfestRef.url)).toBe(record);
  expect(directory.findAnnounced(roadburnRef.name, roadburnRef.url)).toBe(record);
  expect(directory.findAnnounced(unrelated.name, unrelated.url)).toBeUndefined();
  expect(directory.findAnnounced('Otra banda', roadburnRef.url)).toBeUndefined();

  // Recover the state before the link using the same two published appearances.
  const previous = indexArtistDirectory(directory.all.map(artist => artist.id === id ? {
    ...artist, sources: artist.sources.filter(source => source.url !== roadburnRef.url),
  } : artist));
  const saved: FollowedBand[] = [{ reference: roadburnRef, savedAt: 123 },
    { reference: { kind: 'directory', editionId: '', name, artistId: id }, savedAt: 456 },
    { reference: unrelated, savedAt: 789 }];
  const options = { editions: [roadburnEdition, catalogEdition(hellfest)], catalog: [hellfest],
    roadburn: [{ title: name, url: roadburnRef.url }], today: '2026-12-18', discover: false };
  const before = buildBandLibrary({ ...options, directory: previous, saved: [] });
  expect(before).toHaveLength(2);
  const after = buildBandLibrary({ ...options, directory, saved: [] });
  expect(after).toHaveLength(1);
  expect(after[0].artistId).toBe(id);
  expect(after[0].name).toBe(name);
  expect(after[0].appearances.map(appearance => appearance.reference)).toEqual([roadburnRef, hellfestRef]);
  expect(after[0].appearances.every(appearance => !appearance.show)).toBe(true);
  for (const previousFavorite of saved.slice(0, 2)) {
    const library = buildBandLibrary({ ...options, directory, saved: [previousFavorite] });
    expect(library).toHaveLength(1);
    expect(library[0].savedAt).toBe(previousFavorite.savedAt);
    expect(library[0].appearances).toHaveLength(2);
  }
  window.localStorage.setItem(followedBandsKey, JSON.stringify(saved));
  const library = buildBandLibrary({ ...options, directory, saved: readFollowedBands() });
  expect(library).toHaveLength(2);
  expect(library.filter(band => band.artistId === id)).toHaveLength(1);
  expect(library.find(band => band.artistId === id)?.savedAt).toBe(456);
  const homonym = library.find(band => band.reference.kind === 'announced' && band.reference.url === unrelated.url);
  expect(homonym).toBeTruthy();
  expect(homonym?.artistId).toBeUndefined();
  for (const ref of [roadburnRef, hellfestRef]) {
    const view = render(<AnnouncedBandDetail band={{ name: ref.name, source: { type: 'artist', url: ref.url } }}
      festival={ref.editionId} editionId={ref.editionId} language="es" onClose={() => {}} />);
    const dialog = within(screen.getByRole('dialog'));
    const heart = await dialog.findByRole('button', { name: 'Seguir banda' });
    expect(dialog.getByRole('heading', { name })).toBeTruthy();
    expect(heart.getAttribute('aria-pressed')).toBe('true');
    expect(dialog.getByRole('link', { name: 'Instagram' }).getAttribute('href')).toBe(record.fields.instagramUrl);
    expect(dialog.getByRole('link', { name: 'Facebook' }).getAttribute('href')).toBe(record.fields.facebookUrl);
    expect(dialog.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(ref.url);
    if (ref === hellfestRef) fireEvent.click(heart);
    view.unmount();
  }
  expect(readFollowedBands().map(entry => entry.reference)).toEqual([unrelated]);
});

const reconciledBetweenFestivals = [
  ['Armored Saint', 'ARMORED SAINT', 'armored-saint', 'af-c7e87287c8ed404b7955', 'af-c5f592eeef4fdf5b7467'],
  ['blink-182', 'BLINK-182', 'blink-182', 'af-a0691d03afec1d4bd7fb', 'af-982c9b63255ad69655b0'],
  ['Body Count Feat. Ice-T', 'BODY COUNT FEAT ICE-T', 'body-count-feat-ice-t', 'af-059867a1e1e49badd649', 'af-11f14740b81d7dbc4c20'],
  ['British Lion', 'BRITISH LION', 'british-lion', 'af-5a09c942a6d16b01b3df', 'af-50c25fe26d6d02cb9dce'],
  ['Dimmu Borgir', 'DIMMU BORGIR', 'dimmu-borgir', 'af-b55dd602f52da34d57cf', 'af-c53d1d520d626c7fde12'],
  ['Down', 'DOWN', 'down', 'af-297d9b2028b2f4e1bd35', 'af-9fd6293533501c39f109'],
  ['Forbidden', 'FORBIDDEN', 'forbidden', 'af-d50faadbe051a9b83564', 'af-2950e81c67a7fa1b2d4e'],
  ['Ghostemane', 'GHOSTEMANE', 'ghostemane', 'af-9e00d23cf5cd5dd434c7', 'af-53dbae7ebfe9a3b38bac'],
  ['Hot Milk', 'HOT MILK', 'hot-milk', 'af-a11200b35389f49888d1', 'af-a2d6c229065de50a7a56'],
  ['John Garcia', 'JOHN GARCIA', 'john-garcia', 'af-b6bea280eb8a4df11278', 'af-719127feb497675e5087'],
  ['Me And That Man', 'ME AND THAT MAN', 'me-and-that-man', 'af-874940df98674d4c9a5f', 'af-ff13d1bb64983f62b226'],
  ['Millencolin', 'MILLENCOLIN', 'millencolin', 'af-ac8c5f8c985f7cb66a9d', 'af-f0765a4c1a0c804e674b'],
  ['Simple Plan', 'SIMPLE PLAN', 'simple-plan', 'af-1b8a62e1d4f487459832', 'af-6f593e5de7f15757e813'],
  ['Tom Morello', 'TOM MORELLO', 'tom-morello', 'af-9b8133d2ef3aa92f091f', 'af-b71e2e96c249b54b1e7c'],
];

it('las 15 conciliaciones reales mantienen las dos fuentes y resuelven los identificadores retirados', async () => {
  const directory = await loadArtistDirectory();
  const cases = reconciledBetweenFestivals.map(([graspopName, hellfestName, slug, id, oldId]) => ({ id, oldId, refs: [
    { name: graspopName, url: `https://www.graspop.be/en/bands/${slug}` },
    { name: hellfestName, url: `https://hellfest.fr/artiste/${slug}` },
  ] }));
  cases.push({ id: 'af-0dae04e42c3c294bfdde', oldId: 'af-3dc6d402fd2b36572f1a', refs: [
    { name: 'Emma Ruth Rundle', url: 'https://roadburn.com/band/emmaruthrundle' },
    { name: 'EMMA RUTH RUNDLE', url: 'https://hellfest.fr/artiste/emma-ruth-rundle' },
  ] });
  for (const { id, oldId, refs } of cases) {
    const record = directory.findById(id)!;
    expect(directory.findById(oldId)).toBe(record);
    expect(directory.all.some(a => a.id === oldId)).toBe(false);
    // British Lion also appears on the reviewed Rock Imperium poster.
    if (id === 'af-5a09c942a6d16b01b3df') refs.push({ name: 'British Lion', url: 'https://www.madnesslive.es/img/cms/posters/es_2027_rif_poster_web_1.jpg' });
    expect(record.sources).toHaveLength(refs.length);
    for (const ref of refs) expect(directory.findAnnounced(ref.name, ref.url)).toBe(record);
    expect(directory.findAnnounced(refs[0].name, 'https://another.example/artist')).toBeUndefined();
  }
});
