import { expect, it } from 'vitest';
import { applyArtistProfile, loadArtistDirectory } from '../../src/services/artistDirectory';
import { agendaFestData } from '../../src/data/festivalData';
import evidence from '../../docs/AUDITORIA_METADATOS_20261225.json';

it('descarta la fila conjunta sin renumerar actuaciones ni atribuir perfiles de terceros', async () => {
  const directory = await loadArtistDirectory();
  const day = agendaFestData['sun-thunder-fest-2026'].days[0];
  expect(day.acts.some(a => a.band === 'DEBLER SIDDHARTA')).toBe(false);
  expect(day.acts.find(a => a.band === 'SOVENGAR')?.id).toBe('2026-08-27-SunStage-sovengar-17');
  for (const [edition, name, id, spotify] of [
    ['sun-thunder-fest-2026', 'SIDDHARTA', 'af-e364201489e1605da875', '3cKwcxoMODQSeM1rvqYEmB'],
    ['sun-thunder-fest-2026', 'DEBLER', 'af-71deaa33052c6481d315', '0jZBqCceX0I9JTo0ZQJfL3'],
    ['resurrection-fest-2026', 'DOWN TO SUFFER', 'af-f8fbcde249772b15769e', '6B6vcNzJuQKR1BeyYtNrY8'],
    ['leyendas-del-rock-2026', 'JORDI WILD DJ SET', 'af-f082267187372fe9ad6a', ''],
    ['rockstadt-extreme-fest-2026', 'SVENTEVITH', 'af-7e12ac03b016f5bf2166', ''],
  ]) {
    const act = agendaFestData[edition].days.flatMap(d => d.acts).find(a => a.band === name)!;
    const artist = directory.findScheduled(name, act.bio?.spotifyUrl, edition, act.id);
    expect(artist?.id).toBe(id);
    const url = spotify ? 'https://open.spotify.com/artist/' + spotify : undefined;
    expect(artist?.fields.spotifyUrl).toBe(url);
    expect(act.bio?.spotifyUrl).toBe(url);
  }
});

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
