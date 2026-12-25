import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { catalogEdition, fetchFestivalCatalog, getCatalogArtists, getInitialFestivalCatalog, readFestivalCatalog } from '../../src/services/festivalCatalog';
import type { CatalogArtist, CatalogEntry } from '../../src/services/festivalCatalog';
import seed from '../../src/data/festivalCatalogSeed.json';
import { followedBandsKey } from '../../src/services/bandFollowing';
import { GlobalHome } from '../../src/components/GlobalHome';

const base = seed.editions.find(entry => entry.festivalId === 'graspop-metal-meeting')!;
const artists: CatalogArtist[] = [
  { name: 'Probe A', url: 'https://www.graspop.be/en/bands/probe-a', programme: { date: '2027-06-17', stage: 'Metal Dome', updatedOn: '2026-12-20' } },
  { name: 'Probe B', url: 'https://www.graspop.be/en/bands/probe-b', programme: { date: '2027-06-17', stage: 'Marquee', updatedOn: '2026-12-20' } },
  { name: 'Probe C', url: 'https://www.graspop.be/en/bands/probe-c', programme: { date: '2027-06-18', updatedOn: '2026-12-20' } },
  { name: 'Probe D', url: 'https://www.graspop.be/en/bands/probe-d' },
];
const entry = (list: CatalogArtist[] = artists): CatalogEntry => ({ ...base, lineupWatch: { artists: list, updates: [] } });
const preview = (item: CatalogEntry) => <CatalogFestivalPreview entry={item} config={catalogEdition(item).config} language="es" onBack={vi.fn()} />;
const payload = (list: CatalogArtist[]) => ({ version: 1, editions: [entry(list)] });
beforeEach(() => { localStorage.clear(); vi.setSystemTime(new Date(2026, 11, 20, 12)); });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('presenta fechas y escenarios oficiales en Agenda, deja horas pendientes y conserva los favoritos de banda', async () => {
  render(preview(entry()));
  fireEvent.click(screen.getByRole('button', { name: 'Horarios' }));
  const panel = within(screen.getByRole('region', { name: 'Programación por días' }));
  expect(panel.queryByText('Programación por días')).toBeNull();
  expect(panel.getByText('Horarios pendientes de publicación')).toBeTruthy();
  expect(panel.getByRole('button', { name: 'Cuadrícula' }).getAttribute('aria-pressed')).toBe('true');
  const card = panel.getByRole('button', { name: /Probe A.*Metal Dome/ });
  expect([...card.querySelectorAll('small')].map(node => node.textContent)).toEqual(['Horario pendiente', 'Metal Dome']);
  fireEvent.click(panel.getByRole('button', { name: 'Lista' }));
  expect(panel.getByRole('button', { name: 'Lista' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(panel.getByRole('button', { name: 'Cuadrícula' }));
  expect(panel.getByText('1 banda aún sin día confirmado.')).toBeTruthy();
  expect(panel.getByRole('button', { name: /Probe A.*Metal Dome/ })).toBeTruthy();
  expect(panel.getByRole('button', { name: /Probe B.*Marquee/ })).toBeTruthy();
  expect(panel.queryByRole('button', { name: /Probe [CD]/ })).toBeNull();
  fireEvent.click(within(panel.getByRole('navigation', { name: 'Escenario' })).getByRole('button', { name: 'Metal Dome' }));
  expect(panel.queryByRole('button', { name: /Probe B/ })).toBeNull();
  const follow = await panel.findByRole('button', { name: 'Seguir banda: Probe A' });
  fireEvent.click(follow);
  expect(follow.getAttribute('aria-pressed')).toBe('true');
  expect(JSON.parse(localStorage.getItem(followedBandsKey)!)).toHaveLength(1);
  expect(localStorage.getItem(`af_${base.id}_favorites`)).toBeNull();
  fireEvent.click(panel.getByRole('button', { name: /Probe A.*Metal Dome/ }));
  const dialog = within(screen.getByRole('dialog', { name: 'Probe A' }));
  expect(dialog.getByText(/jueves.*17.*junio.*Metal Dome/i)).toBeTruthy();
  expect(dialog.getByText(/Horario pendiente de publicación/).querySelectorAll('br')).toHaveLength(2);
  expect(dialog.getByText(/Horario pendiente de publicación/)).toBeTruthy();
});

it('cambia de día, permite día sin escenario y mantiene todas las bandas en su listado', () => {
  render(preview(entry()));
  fireEvent.click(screen.getByRole('button', { name: 'Horarios' }));
  fireEvent.click(screen.getByRole('button', { name: 'viernes, 18 de junio' }));
  expect(screen.getByRole('button', { name: /^Probe C/ })).toBeTruthy();
  expect(within(screen.getByRole('navigation', { name: 'Escenario' })).getAllByRole('button').map(button => button.textContent)).toEqual(['Todos']);
  expect(screen.queryByRole('button', { name: /Probe A/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Bandas' }));
  expect(screen.getByRole('heading', { name: '4 bandas anunciadas' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Probe D' })).toBeTruthy();
});

it('conserva la agenda pendiente de festivales sin reparto', () => {
  render(preview(entry([artists[3]])));
  fireEvent.click(screen.getByRole('button', { name: 'Horarios' }));
  expect(screen.getByText('Horarios no disponibles')).toBeTruthy();
  expect(within(screen.getByRole('navigation', { name: 'Día' })).getAllByRole('button').map(button => button.textContent)).toEqual(['Día pendiente']);
});

it('descarta asignaciones inválidas sin rechazar el cartel válido y conserva la última versión ante copias antiguas o falta de red', async () => {
  const malformed = artists.map((a, i) => i === 0 ? { ...a, programme: { date: '2026-06-17', stage: 'A', updatedOn: '2026-12-20' } } : a);
  const decoded = readFestivalCatalog(payload(malformed));
  expect(decoded?.[0].lineupWatch?.artists[0].programme).toBeUndefined();
  expect(decoded?.[0].lineupWatch?.artists[1].programme).toEqual(artists[1].programme);
  const newer = artists.map((a, i) => i === 0 ? { ...a, programme: { date: '2027-06-19', stage: 'North Stage', updatedOn: '2026-12-21' } } : a);
  const older = artists.map(a => ({ name: a.name, url: a.url }));
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(Response.json(payload(newer)))
    .mockResolvedValueOnce(Response.json(payload(artists)))
    .mockResolvedValueOnce(Response.json(payload(older)))
    .mockRejectedValueOnce(new Error('Sin red')));
  const signal = new AbortController().signal;
  for (let i = 0; i < 3; i++) await fetchFestivalCatalog(signal);
  await expect(fetchFestivalCatalog(signal)).rejects.toThrow('Sin red');
  const cached = getInitialFestivalCatalog().find(item => item.id === base.id)!;
  expect(cached.lineupWatch?.artists[0].programme).toEqual(newer[0].programme);
  expect(cached.lineupWatch?.updates).toEqual([]);
});


it('muestra la fecha confirmada en Mis bandas sin guardar una actuación con horas', async () => {
  const view = render(preview(entry()));
  fireEvent.click(screen.getByRole('button', { name: 'Bandas' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Seguir banda: Probe A' }));
  view.unmount();
  render(<GlobalHome editions={[catalogEdition(entry())]} catalog={[entry()]} language="es" onSelectEdition={vi.fn()} onChangeLanguage={vi.fn()} />);
  const home = within(screen.getByRole('region', { name: 'Mis bandas' }));
  fireEvent.click(await home.findByRole('button', { name: /Probe A.*Graspop/ }));
  const dialog = within(screen.getByRole('dialog', { name: 'Probe A' }));
  expect(dialog.getByText(/17 jun/)).toBeTruthy();
  expect(dialog.getByText('Metal Dome')).toBeTruthy();
  expect(localStorage.getItem(`af_${base.id}_favorites`)).toBeNull();
});

it('acepta un cartel compartido, distingue las bandas y conserva el último cartel revisado', async () => {
  const source = 'https://www.leyendasdelrockfestival.com/line-up/';
  const item: CatalogEntry = {
    ...base, id: 'leyendas-del-rock-2027', festivalId: 'leyendas-del-rock', name: 'Leyendas del Rock',
    source: 'https://www.leyendasdelrockfestival.com/', lineup: source,
    startDate: '2027-08-11', endDate: '2027-08-14', lineupWatch: undefined,
    posterLineup: { source, reviewedOn: '2026-12-20', artists: [
      { name: 'Probe A', programme: { date: '2027-08-11', stage: 'New Rock Stage', updatedOn: '2026-12-20' } },
      { name: 'Probe B', programme: { date: '2027-08-11', updatedOn: '2026-12-20' } },
    ] },
  };
  const raw = (entry: CatalogEntry) => ({ version: 1, editions: [entry] });
  const valid = readFestivalCatalog(raw(item))![0];
  expect(getCatalogArtists(valid)?.map(artist => [artist.name, artist.url, artist.sourceType])).toEqual([
    ['Probe A', source, 'announcement'], ['Probe B', source, 'announcement'],
  ]);
  const invalid = { ...item, posterLineup: { ...item.posterLineup!, source: 'https://example.com/' } };
  expect(getCatalogArtists(readFestivalCatalog(raw(invalid))![0])).toBeUndefined();
  render(preview(valid));
  fireEvent.click(screen.getByRole('button', { name: 'Horarios' }));
  const panel = within(screen.getByRole('region', { name: 'Programación por días' }));
  fireEvent.click(await panel.findByRole('button', { name: 'Seguir banda: Probe A' }));
  fireEvent.click(await panel.findByRole('button', { name: 'Seguir banda: Probe B' }));
  expect(JSON.parse(localStorage.getItem(followedBandsKey)!)).toHaveLength(2);
  fireEvent.click(panel.getByRole('button', { name: /Probe A.*New Rock Stage/ }));
  expect(within(screen.getByRole('dialog', { name: 'Probe A' })).getByRole('link', { name: /Anuncio oficial del cartel/ }).getAttribute('href')).toBe(source);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(raw(item))).mockResolvedValueOnce(Response.json(raw(invalid))));
  const signal = new AbortController().signal;
  await fetchFestivalCatalog(signal);
  await fetchFestivalCatalog(signal);
  expect(getCatalogArtists(getInitialFestivalCatalog().find(entry => entry.id === item.id))).toHaveLength(2);
});
