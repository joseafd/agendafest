import { readScheduledAgenda } from '../../src/services/agendaSelections';
import { storage } from '../../src/services/storage';
import { expect, it } from 'vitest';
import { applyArtistProfile, loadArtistDirectory } from '../../src/services/artistDirectory';
import { agendaFestData } from '../../src/data/festivalData';
import evidence from '../../docs/AUDITORIA_METADATOS_20261225.json';

it('descarta la fila conjunta sin renumerar actuaciones ni atribuir perfiles de terceros', async () => {
  const directory = await loadArtistDirectory();
  const day = agendaFestData['sun-thunder-fest-2026'].days[0];
  expect(day.acts.some(a => a.band === 'DEBLER SIDDHARTA')).toBe(false);
  expect(day.acts.map(a => a.start)).toEqual(['16:00','17:00','18:00','19:00','21:00','23:30']);
  expect(day.acts.find(a => a.band === 'SIDDHARTA')?.id).toBe('2026-08-27-SunStage-siddharta-0');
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

it('conserva selecciones duplicadas una sola vez en la fecha real', () => {
  const key = 'af_sun-thunder-fest-2026_favorites';
  const real = '2026-08-28-SunStage-sovengar-0';
  storage.setJson(key, ['2026-08-27-SunStage-sovengar-17', real, '2026-08-27-SunStage-soen-7']);
  try {
    expect(readScheduledAgenda('sun-thunder-fest-2026')).toEqual([real,'2026-08-29-SunStage-soen-4']);
  } finally { storage.setJson(key, []); }
});

it('incluye la bienvenida y las dos actuaciones de Heavens Gate sin horarios vacíos', () => {
  const {days} = agendaFestData['zurbaran-fest-2026'];
  expect(days.map(d => [d.id,d.acts.length])).toEqual([['2026-07-09',3],['2026-07-10',9],['2026-07-11',10]]);
  expect(days[2].acts.filter(a => a.band === 'Heavens Gate').map(a => a.start)).toEqual(['13:30','20:55']);
  for (const edition of Object.values(agendaFestData)) {
    const acts = edition.days.flatMap(d => d.acts);
    expect(new Set(acts.map(a => a.id)).size).toBe(acts.length);
    expect(acts.every(a => a.duration > 0)).toBe(true);
  }
});
