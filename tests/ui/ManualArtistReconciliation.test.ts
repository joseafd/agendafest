import { expect, it } from 'vitest';
import { loadArtistDirectory } from '../../src/services/artistDirectory';
import { buildBandLibrary } from '../../src/services/bandLibrary';
import { bandReferenceKey, type FollowedBand } from '../../src/services/bandFollowing';
import { catalogEdition, type CatalogEntry } from '../../src/services/festivalCatalog';
import { roadburnEdition } from '../../src/services/roadburnFeed';

it('conserva todas las referencias exactas y los identificadores retirados del lote manual', async () => {
  const d = await loadArtistDirectory();
  const cases = [
    { id: 'af-b3d0dc22d7460cbcff89', name: 'Bad Religion', slug: 'bad-religion', old: 'af-5389ec9bd25268ba92c5',
      fields: { genre: 'Punk rock', country: 'United States', facebookUrl: 'https://facebook.com/badreligion' } },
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
  expect(resu.id).not.toBe('af-86b0467bb6b54ef573a0');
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
