import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { catalogEdition, fetchFestivalCatalog, getInitialFestivalCatalog, readFestivalCatalog } from '../../src/services/festivalCatalog';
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
  fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
  const panel = within(screen.getByRole('region', { name: 'Programación por días' }));
  expect(panel.getByText('Horarios pendientes de publicación')).toBeTruthy();
  expect(panel.getByText('1 banda aún sin día confirmado.')).toBeTruthy();
  expect(panel.getByRole('button', { name: /Probe A.*Metal Dome/ })).toBeTruthy();
  expect(panel.getByRole('button', { name: /Probe B.*Marquee/ })).toBeTruthy();
  expect(panel.queryByRole('button', { name: /Probe [CD]/ })).toBeNull();
  fireEvent.change(panel.getByRole('combobox', { name: 'Escenario' }), { target: { value: 'Metal Dome' } });
  expect(panel.queryByRole('button', { name: /Probe B/ })).toBeNull();
  const follow = await panel.findByRole('button', { name: 'Seguir banda: Probe A' });
  fireEvent.click(follow);
  expect(follow.getAttribute('aria-pressed')).toBe('true');
  expect(JSON.parse(localStorage.getItem(followedBandsKey)!)).toHaveLength(1);
  expect(localStorage.getItem(`af_${base.id}_favorites`)).toBeNull();
  fireEvent.click(panel.getByRole('button', { name: /Probe A.*Metal Dome/ }));
  const dialog = within(screen.getByRole('dialog', { name: 'Probe A' }));
  expect(dialog.getByText(/jueves.*17.*junio.*Metal Dome/i)).toBeTruthy();
  expect(dialog.getByText(/Horario pendiente de publicación/)).toBeTruthy();
});

it('cambia de día, permite día sin escenario y mantiene todas las bandas en su listado', () => {
  render(preview(entry()));
  fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Día' }), { target: { value: '2027-06-18' } });
  expect(screen.getByRole('button', { name: /Probe C/ })).toBeTruthy();
  expect(screen.queryByRole('combobox', { name: 'Escenario' })).toBeNull();
  expect(screen.queryByRole('button', { name: /Probe A/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Bandas' }));
  expect(screen.getByRole('heading', { name: '4 bandas anunciadas' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Probe D' })).toBeTruthy();
});

it('conserva la agenda pendiente de festivales sin reparto', () => {
  render(preview(entry([artists[3]])));
  fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
  expect(screen.getByText('Horarios no disponibles')).toBeTruthy();
  expect(screen.queryByRole('combobox', { name: 'Día' })).toBeNull();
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
  expect(dialog.getByText(/17 jun.*Metal Dome/)).toBeTruthy();
  expect(localStorage.getItem(`af_${base.id}_favorites`)).toBeNull();
});
