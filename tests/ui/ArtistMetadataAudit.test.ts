import { expect, it } from 'vitest';
import { applyArtistProfile, loadArtistDirectory } from '../../src/services/artistDirectory';
import evidence from '../../docs/AUDITORIA_METADATOS_20261225.json';

it('retiene las correcciones acreditadas del lote en las fichas efectivas', async () => {
  const directory = await loadArtistDirectory();
  for (const row of evidence.changes) {
    const artist = directory.findById(row.id);
    expect(artist, row.name).toBeDefined();
    expect(artist?.id).toBe(row.id);
    expect(artist?.fields).toMatchObject(row.corrected);
    const effective = applyArtistProfile({description: 'Biografía antigua incorrecta'}, artist!, true);
    expect(effective).toMatchObject(row.corrected);
  }
});
