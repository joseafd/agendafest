import { expect, it } from 'vitest';
import { loadArtistDirectory } from '../../src/services/artistDirectory';
import { buildBandLibrary } from '../../src/services/bandLibrary';
import { bandReferenceKey, type FollowedBand } from '../../src/services/bandFollowing';
import { catalogEdition, type CatalogEntry } from '../../src/services/festivalCatalog';
import { roadburnEdition } from '../../src/services/roadburnFeed';
import { agendaSelectionKey, readAnnouncedAgenda, toggleAgendaAppearance } from '../../src/services/agendaSelections';
import audit from '../../docs/AUDITORIA_IDENTIDADES_20261225.json';

it('conserva todas las referencias exactas y los identificadores retirados del lote manual', async () => {
  const d = await loadArtistDirectory();
  const cases = [
    { id: 'af-b3d0dc22d7460cbcff89', name: 'Bad Religion', slug: 'bad-religion', old: 'af-5389ec9bd25268ba92c5',
      fields: { genre: 'Punk rock', country: 'Estados Unidos', facebookUrl: 'https://facebook.com/badreligion' } },
    { id: 'af-3b4f2ef4b6d0c8a1fb1a', name: 'Cage Fight', slug: 'cage-fight', old: 'af-f7498c9450ae86574929',
      fields: { facebookUrl: 'https://facebook.com/cagefightldn' } },
    { id: 'af-86b0467bb6b54ef573a0', name: 'Novelists', slug: 'novelists', old: 'af-69f23b7761ed465f057d',
      fields: { facebookUrl: 'https://facebook.com/novelistfr' } },
  ];
  for (const c of cases) {
    expect(d.findAnnounced(c.name, 'https://www.graspop.be/en/bands/' + c.slug)?.id).toBe(c.id);
    expect(d.findAnnounced(c.name.toUpperCase(), 'https://hellfest.fr/artiste/' + c.slug)?.id).toBe(c.id);
    expect(d.findById(c.old)?.id).toBe(c.id);
    expect(d.all.some(a => a.id === c.old)).toBe(false);
    expect(d.findById(c.id)?.fields).toMatchObject(c.fields);
    expect(d.findAnnounced(c.name, 'https://example.test/artist')).toBeUndefined();
  }
  const primordial = d.findAnnounced('PRIMORDIAL', 'https://hellfest.fr/artiste/primordial');
  expect(primordial?.id).toBe('af-0640477976d2c8ad557f');
  expect(d.findAnnounced('Primordial', 'https://www.wacken.com/en/line-ups/bands/#/bandfilter/primordial#artistdetail')).toBe(primordial);
  expect(primordial?.fields.instagramUrl).toBe('https://instagram.com/primordial_official');
  const resu = d.findById('af-d5910949e444e945cadf')!;
  expect(d.findAnnounced(resu.sources[0].name, resu.sources[0].url)?.id).toBe(resu.id);
  // The pending Resurrection reference was subsequently corroborated by the
  // very same Songkick artist ID linked from all three festival lineups.
  expect(resu.id).toBe('af-86b0467bb6b54ef573a0');
});

it.each(audit.actions)('$name: conserva identidad, fuentes, actuaciones y seguimiento anterior', async row => {
  const d = await loadArtistDirectory();
  const record = d.findById(row.keptId)!;
  expect(record.id).toBe(row.keptId);
  expect(record.locked).toEqual(row.retainedLocks);
  // Only these unlocked fields in the historical audit contained the literal marker 124.
  const markers: Record<string, string[]> = {
    'af-da32a3be4515492a9984': ['tiktokUrl'],
    'af-095382c84dd50a34e8d4': ['imageUrl', 'spotifyUrl'],
    'af-67c8ac0953cfb7bad079': ['imageUrl', 'spotifyUrl', 'facebookUrl'],
    'af-443129fffb6b2ec885fc': ['imageUrl', 'spotifyUrl'],
  };
  const removed = markers[row.keptId] ?? [];
  const retained = row.retainedFields.filter(field => !removed.includes(field));
  expect(Object.keys(record.fields)).toEqual(expect.arrayContaining(retained));
  for (const field of retained) expect(record.fields[field as keyof typeof record.fields]).toBeTruthy();
  for (const field of removed) expect(record.fields).not.toHaveProperty(field);
  for (const id of row.retiredIds) {
    expect(d.findById(id)).toBe(record);
    expect(d.all.some(a => a.id === id)).toBe(false);
  }
  for (const ref of row.sources) expect(d.findAnnounced(ref.name, ref.url)).toBe(record);
  expect(record.scheduled).toEqual(row.scheduled);
  for (const raw of row.scheduled) {
    const [kind, editionOrSpotify, actOrName] = JSON.parse(raw);
    if (kind === 'act') expect(d.findScheduled(row.name, undefined, editionOrSpotify, actOrName)).toBe(record);
    else expect(d.findScheduled(actOrName, `https://open.spotify.com/artist/${editionOrSpotify}`)).toBe(record);
  }
  expect(d.findAnnounced(row.name, 'https://unrelated.example/artist')).toBeUndefined();
});

it('Eyehategod comparte favorito pero mantiene las dos apariciones y selecciones de Roadburn', async () => {
  const d = await loadArtistDirectory();
  const row = audit.actions.find(a => a.key === 'eyehategod')!;
  const saved: FollowedBand[] = row.retiredIds.map(artistId => ({ reference: { kind: 'directory', editionId: '', name: row.name, artistId }, savedAt: 123 }));
  const library = buildBandLibrary({ editions: [roadburnEdition], catalog: [], roadburn: row.sources.map(ref => ({ title: ref.name, url: ref.url })), directory: d, saved, today: '2026-12-25', discover: false });
  expect(library).toHaveLength(1);
  expect(library[0].artistId).toBe(row.keptId);
  expect(library[0].savedAt).toBe(123);
  expect(library[0].appearances).toHaveLength(2);
  const selections = row.sources.map(ref => ({ ...ref, editionId: roadburnEdition.config.edicionId, festival: 'Roadburn' }));
  expect(new Set(selections.map(agendaSelectionKey)).size).toBe(2);
  for (const item of selections) toggleAgendaAppearance(item);
  expect(readAnnouncedAgenda().filter(item => item.editionId === roadburnEdition.config.edicionId)).toHaveLength(2);
  toggleAgendaAppearance(selections[0]);
  expect(readAnnouncedAgenda().filter(item => item.editionId === roadburnEdition.config.edicionId)).toHaveLength(1);
});

it('Neurosis mantiene dos actuaciones distintas de Roadburn y una de Hellfest con una sola identidad y favoritos antiguos', async () => {
  const d = await loadArtistDirectory();
  const id = 'af-cc8ef88eff9f1cab07a8';
  const urls = ['https://roadburn.com/band/neurosis-fri', 'https://roadburn.com/band/neurosis-sat'];
  const hellfest: CatalogEntry = {
    id: 'hellfest-2027', festivalId: 'hellfest', name: 'Hellfest', source: 'https://hellfest.fr/',
    startDate: '2027-06-17', endDate: '2027-06-20', locality: 'Clisson', venue: '', region: '', country: 'FR',
    timezone: 'Europe/Paris', genres: [], lineup: 'https://hellfest.fr/', evidence: { dates: '', location: '' },
    lineupWatch: { artists: [{ name: 'NEUROSIS', url: 'https://hellfest.fr/artiste/neurosis' }], updates: [] },
  };
  const oldIds = ['af-51f214e14ef01b8e1773', 'af-526c0887bf1ad6b333f3'];
  for (const url of urls) expect(d.findAnnounced('Neurosis', url)?.id).toBe(id);
  for (const oldId of oldIds) {
    expect(d.findById(oldId)?.id).toBe(id);
    const saved: FollowedBand[] = [{ reference: { kind: 'directory', editionId: '', name: 'Neurosis', artistId: oldId }, savedAt: 123 }];
    const library = buildBandLibrary({ editions: [roadburnEdition, catalogEdition(hellfest)], catalog: [hellfest],
      roadburn: urls.map(url => ({ title: 'Neurosis', url })), directory: d, saved, today: '2026-12-19', discover: false });
    expect(library).toHaveLength(1);
    expect(library[0].artistId).toBe(id);
    expect(library[0].savedAt).toBe(123);
    const appearances = library[0].appearances;
    expect(appearances).toHaveLength(3);
    expect(new Set(appearances.map(a => bandReferenceKey(a.reference))).size).toBe(3);
    expect(appearances.filter(a => a.config.edicionId === roadburnEdition.config.edicionId)).toHaveLength(2);
    expect(appearances.every(a => !a.show)).toBe(true);
  }
});
