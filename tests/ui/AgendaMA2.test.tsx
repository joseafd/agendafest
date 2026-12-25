import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AgendaReconciler } from '../../src/components/AgendaReconciler';
import { PersonalAgenda } from '../../src/components/PersonalPillars';
import { findAgendaCandidates } from '../../src/services/agendaReconciliation';
import { indexArtistDirectory, loadArtistDirectory } from '../../src/services/artistDirectory';
import { scheduledArtistKey } from '../../src/data/artistIdentity.mjs';
import { readAnnouncedAgenda, readScheduledAgenda, toggleAgendaAppearance, useScheduledAgenda } from '../../src/services/agendaSelections';
import { getActStartTime, getActEndTime } from '../../src/services/favoriteReminders';
import { getResurrectionArtists } from '../../src/services/resurrectionLineup';
import type { ResurrectionLineupWatch } from '../../src/services/resurrectionLineup';
import { acts, editions } from './fixtures';
import type { FestivalEdition } from '../../src/data/festivalData';

vi.mock('../../src/services/artistDirectory', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/services/artistDirectory')>();
  return { ...actual, loadArtistDirectory: vi.fn() };
});

const id = 'festival-norte-2027';
const day = '2027-08-01';
const alpha = { ...acts.alpha, id: day + '-alpha' };
const beta = { ...acts.beta, id: day + '-beta', start: '18:30', end: '19:30', startMinutes: 270, endMinutes: 330 };
const second = { ...alpha, id: day + '-alpha-2', stage: 'Segundo', start: '20:00', end: '21:00', startMinutes: 360, endMinutes: 420 };
const source = { name: 'Alpha', url: 'https://festival.example/lineup/' };
const ref = { ...source, editionId: id, festival: 'Festival Norte 2027' };
const edition = (list = [alpha, beta]): FestivalEdition => ({
  ...editions[0], config: { ...editions[0].config, visibleName: ref.festival, edicionId: id, year: 2027, startDate: day, endDate: '2027-08-02' },
  days: [{ ...editions[0].days[0], id: day, acts: list }],
});
const artist = (ids = [alpha.id]) => ({ id: 'alpha', name: 'Alpha', sources: [source], scheduled: ids.map(actId => scheduledArtistKey('Alpha', undefined, id, actId)), fields: {}, locked: [] });
const prepare = (ids = [alpha.id]) => {
  const dir = indexArtistDirectory([artist(ids)]);
  vi.mocked(loadArtistDirectory).mockResolvedValue(dir);
  return dir;
};
function Programme() {
  const [ids, set] = useScheduledAgenda(id);
  return <button onClick={() => set(current => current.filter(value => value !== alpha.id))}>Programa: {ids.join(',')}</button>;
}
function view(data = edition(), watch?: ResurrectionLineupWatch) {
  return <AgendaReconciler editions={[data]} watch={watch}><Programme /><PersonalAgenda
    editions={[data]} active language="es" today="2026-12-22" onOpen={vi.fn()} onExplore={vi.fn()} /></AgendaReconciler>;
}
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); prepare(); });

it('enlaza el horario oficial sin duplicar, detecta el solape y quita de ambas vistas', async () => {
  toggleAgendaAppearance(ref);
  localStorage.setItem('af_' + id + '_favorites', JSON.stringify([beta.id]));
  const screenView = render(view());
  await waitFor(() => expect(readScheduledAgenda(id)).toEqual([beta.id, alpha.id]));
  expect(readAnnouncedAgenda()[0].link?.actId).toBe(alpha.id);
  expect(JSON.parse(localStorage.getItem('af_' + id + '_favorites')!)).toEqual([beta.id]);
  expect(screen.getByRole('button', { name: /2 actuaciones guardadas/ })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /2 actuaciones guardadas/ }));
  expect(screen.getByText('Alpha / Beta · 30 min')).toBeTruthy();
  expect(screen.getByRole('link', { name: /fuente oficial/i }).getAttribute('href')).toBe(source.url);
  fireEvent.click(screen.getByRole('button', { name: /Programa:/ }));
  expect(readAnnouncedAgenda()).toHaveLength(0);
  expect(readScheduledAgenda(id)).toEqual([beta.id]);
  screenView.unmount();
  render(view());
  expect(readScheduledAgenda(id)).toEqual([beta.id]);
});

it('no decide entre dos actuaciones; permite elegir y conserva la selección', async () => {
  prepare([alpha.id, second.id]);
  toggleAgendaAppearance(ref);
  const mounted = render(view(edition([alpha, second])));
  fireEvent.click(screen.getByRole('button', { name: /1 actuación guardada/ }));
  const choose = await screen.findByRole('button', { name: /Alpha.*20:00–21:00/ });
  expect(readScheduledAgenda(id)).toEqual([]);
  fireEvent.click(choose);
  await waitFor(() => expect(readScheduledAgenda(id)).toEqual([second.id]));
  expect(readAnnouncedAgenda()[0].link?.manual).toBe(true);
  mounted.rerender(view(edition([alpha, beta])));
  await waitFor(() => expect(readAnnouncedAgenda()[0].link?.suspended).toBe(true));
  expect(readScheduledAgenda(id)).toEqual([]);
  expect(readAnnouncedAgenda()).toHaveLength(1);
});

it('no cruza ediciones ni homónimos; una coincidencia nominal no verifica identidad', () => {
  toggleAgendaAppearance(ref);
  const item = readAnnouncedAgenda()[0];
  const noClaims = indexArtistDirectory([artist([])]);
  expect(findAgendaCandidates(item, edition(), noClaims).map(c => c.verified)).toEqual([false]);
  expect(findAgendaCandidates({ ...item, editionId: 'festival-sur-2027' }, edition(), prepare())).toEqual([]);
  const other = { ...artist(), id: 'other', sources: [{ name: 'Alpha', url: 'https://another.example/' }] };
  expect(findAgendaCandidates(item, edition(), indexArtistDirectory([artist([]), other]))).toEqual([]);
});

it('actualiza el horario sin deshacer la selección y suspende si desaparece', async () => {
  toggleAgendaAppearance(ref);
  const mounted = render(view());
  await waitFor(() => expect(readScheduledAgenda(id)).toEqual([alpha.id]));
  mounted.rerender(view(edition([{ ...alpha, start: '21:00', end: '22:00', startMinutes: 420, endMinutes: 480 }, beta])));
  await waitFor(() => expect(readAnnouncedAgenda()[0].link?.start).toBe('21:00'));
  expect(readAnnouncedAgenda()[0].link?.changed).toBe(true);
  mounted.rerender(view(edition([beta])));
  await waitFor(() => expect(readAnnouncedAgenda()[0].link?.suspended).toBe(true));
  expect(readScheduledAgenda(id)).toEqual([]);
  expect(readAnnouncedAgenda()[0].link?.start).toBe('21:00');
});

it('registra una cancelación oficial de la edición exacta y conserva la fuente', async () => {
  const artist = getResurrectionArtists()[0];
  const editionId = 'resurrection-fest-2027';
  const cancelled = { name: artist.name, url: artist.source, editionId, festival: 'Resurrection Fest 2027' };
  const cancelUrl = 'https://www.resurrectionfest.es/cancelacion-prueba/';
  toggleAgendaAppearance(cancelled);
  toggleAgendaAppearance({ ...cancelled, editionId: id });
  const watch: ResurrectionLineupWatch = { editionId, changes: [{ artist: artist.name, kind: 'cancellation', source: cancelUrl, publishedOn: '2026-12-22', detectedOn: '2026-12-22' }] };
  render(view(edition(), watch));
  await waitFor(() => expect(readAnnouncedAgenda().find(item => item.editionId === editionId)?.cancelled).toBe(cancelUrl));
  expect(readAnnouncedAgenda().find(item => item.editionId === id)?.cancelled).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: /Resurrection Fest 2027.*1 actuación guardada/ }));
  expect(screen.getByText('Actuación cancelada')).toBeTruthy();
  expect(screen.getByRole('link', { name: /fuente oficial/i }).getAttribute('href')).toBe(cancelUrl);
});

it('calcula el instante del recinto, medianoche y no inventa horas ambiguas o inexistentes', () => {
  expect(getActStartTime(alpha, 4, 'Europe/Paris', day).toISOString()).toBe('2027-08-01T16:00:00.000Z');
  const late = { ...alpha, start: '23:30', end: '01:00' };
  expect(getActEndTime(late, 4, 'Europe/Paris', day).toISOString()).toBe('2027-08-01T23:00:00.000Z');
  const overnight = { ...alpha, start: '02:30' };
  expect(getActStartTime(overnight, 4, 'Europe/Paris', day).toISOString()).toBe('2027-08-02T00:30:00.000Z');
  expect(Number.isNaN(getActStartTime(overnight, 4, 'Europe/Paris', '2027-10-30').getTime())).toBe(true);
  expect(Number.isNaN(getActStartTime(overnight, 4, 'Europe/Paris', '2027-03-27').getTime())).toBe(true);
});
