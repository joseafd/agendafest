import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../../src/App';
import catalogSeed from '../../src/data/festivalCatalogSeed.json';
import { testPilots2027 } from '../../src/data/testPilots2027';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { PersonalAgenda } from '../../src/components/PersonalPillars';
import { catalogEdition, getCatalogArtists, readFestivalCatalog } from '../../src/services/festivalCatalog';
import { findAgendaCandidates, validVenueAct } from '../../src/services/agendaReconciliation';
import { indexArtistDirectory } from '../../src/services/artistDirectory';
import { getActStartTime } from '../../src/services/favoriteReminders';
import { readAnnouncedAgenda, toggleAgendaAppearance } from '../../src/services/agendaSelections';

const [kobe, alcatraz] = testPilots2027.catalog;
const edition = testPilots2027.editions[kobe.id];
const acts = edition.days.flatMap(day => day.acts);

it('conserva las 110 actuaciones reales, 109 nombres, siete recintos y la hora local japonesa', () => {
  expect(edition.days.map(day => day.acts.length)).toEqual([55, 55]);
  expect(edition.stages).toHaveLength(7);
  expect(new Set(acts.map(act => act.band)).size).toBe(109);
  expect(new Set(acts.map(act => act.id)).size).toBe(110);
  expect(edition.days.every(day => day.acts.every(act => validVenueAct(act, day.id, edition)))).toBe(true);
  expect(acts.some(act => /[\u3040-\u30ff\u3400-\u9fff]/u.test(act.band))).toBe(true);
  expect(getActStartTime(acts[0], edition.config.dayEndHour, edition.config.timezone, edition.days[0].id).toISOString()).toBe('2027-01-09T04:00:00.000Z');
});

it('mantiene separados dos pases reales de THE NEATBEATS y no reconcilia automáticamente por nombre', () => {
  const name = 'THE NEATBEATS';
  const selection = { editionId: kobe.id, name, url: kobe.lineup, festival: kobe.name, savedAt: 0 };
  const candidates = findAgendaCandidates(selection, edition, indexArtistDirectory([]));
  expect(candidates.map(candidate => [candidate.day, candidate.act.start, candidate.verified])).toEqual([
    ['2027-01-09', '20:45', false], ['2027-01-10', '20:45', false],
  ]);
  expect(candidates[0].act.id).not.toBe(candidates[1].act.id);
});

it('muestra en Mi agenda el solape real de 15 minutos entre dos salas de Kobe', () => {
  const first = acts.find(act => act.band === '肉球ポコポコ団')!;
  const second = acts.find(act => act.band === 'ザ・あどばん')!;
  localStorage.setItem('af_' + kobe.id + '_favorites', JSON.stringify([first.id, second.id]));
  render(<PersonalAgenda editions={[edition]} active language="es" today="2026-12-22" onOpen={vi.fn()} onExplore={vi.fn()} />);
  expect(screen.getByText('肉球ポコポコ団 / ザ・あどばん · 15 min')).toBeTruthy();
});

it('valida los 120 artistas de Alcatraz, sus URLs oficiales, cuatro días y cuatro escenarios sin horas', () => {
  const validated = readFestivalCatalog({ version: 1, editions: [kobe, alcatraz] });
  expect(validated).not.toBeNull();
  const artists = getCatalogArtists(validated![1])!;
  expect(artists).toHaveLength(120);
  expect(new Set(artists.map(artist => artist.url)).size).toBe(120);
  expect([5, 6, 7, 8].map(day => artists.filter(artist => artist.programme?.date === '2027-08-0' + day).length)).toEqual([14, 35, 36, 35]);
  expect(new Set(artists.map(artist => artist.programme?.stage)).size).toBe(4);
  expect(artists.every(artist => artist.programme && !('start' in artist.programme) && !('end' in artist.programme))).toBe(true);
  expect(catalogEdition(alcatraz).days.flatMap(day => day.acts)).toHaveLength(0);
});

it('permite explorar el día y escenario confirmado de Alcatraz sin crear horarios', () => {
  render(<CatalogFestivalPreview entry={alcatraz} config={catalogEdition(alcatraz).config} language="es" onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
  const panel = within(screen.getByRole('region', { name: 'Programación por días' }));
  expect(panel.getByText('Horarios pendientes de publicación')).toBeTruthy();
  fireEvent.change(panel.getByRole('combobox', { name: 'Día' }), { target: { value: '2027-08-07' } });
  fireEvent.change(panel.getByRole('combobox', { name: 'Escenario' }), { target: { value: 'prison' } });
  expect(panel.getByRole('button', { name: /THE CULT.*prison/i })).toBeTruthy();
  expect(panel.queryByRole('button', { name: /EUROPE.*prison/i })).toBeNull();
});

it('guarda una aparición real de Alcatraz sin certificar solapes ni inventar un Act', () => {
  const artist = getCatalogArtists(alcatraz)!.find(item => item.name === 'EUROPE')!;
  toggleAgendaAppearance({ ...artist, editionId: alcatraz.id, festival: alcatraz.name });
  expect(readAnnouncedAgenda()[0]).toMatchObject({ name: 'EUROPE', date: '2027-08-05', stage: 'prison' });
  expect(readAnnouncedAgenda()[0].link).toBeUndefined();
  render(<PersonalAgenda editions={[catalogEdition(alcatraz)]} catalog={[alcatraz]} active language="es" today="2026-12-22" onOpen={vi.fn()} onExplore={vi.fn()} />);
  expect(screen.getByText(/solapes.*pendientes|horarios.*pendientes/i)).toBeTruthy();
  expect(localStorage.getItem('af_' + alcatraz.id + '_favorites')).toBeNull();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.history.replaceState({}, '', '/');
});

it('carga ambos festivales únicamente en el modo de revisión y abre sus fichas reales', async () => {
  vi.setSystemTime(new Date(2026, 11, 22, 12));
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(catalogSeed)));
  window.history.replaceState({}, '', '/?pilotos2027=1');
  const view = render(<App />);
  expect(await screen.findByText(/Datos de prueba.*Kobe y Alcatraz/)).toBeTruthy();
  const explorer = () => within(screen.getByRole('region', { name: 'Explorar festivales' }));
  await screen.findByRole('region', { name: 'Explorar festivales' });
  fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Kobe' } });
  fireEvent.click(explorer().getByRole('button', { name: /^ROCK'N'ROLL CIRCUS KOBE/i }));
  expect(await screen.findByRole('heading', { name: /^ROCK'N'ROLL CIRCUS KOBE/i })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Volver a festivales/i }));
  fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Alcatraz' } });
  fireEvent.click(explorer().getByRole('button', { name: /^Alcatraz Open Air/i }));
  expect(await screen.findByRole('heading', { name: 'Alcatraz Open Air' })).toBeTruthy();
  view.unmount();
  window.history.replaceState({}, '', '/');
  render(<App />);
  await screen.findByRole('region', { name: 'Explorar festivales' });
  expect(screen.queryByText(/Datos de prueba.*Kobe y Alcatraz/)).toBeNull();
  fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Alcatraz' } });
  expect(explorer().queryByRole('button', { name: /^Alcatraz Open Air/i })).toBeNull();
});
