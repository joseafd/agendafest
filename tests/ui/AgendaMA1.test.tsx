import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { PersonalAgenda } from '../../src/components/PersonalPillars';
import { GlobalHome } from '../../src/components/GlobalHome';
import { catalogEdition } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';
import { announcedAgendaKey, agendaSelectionKey, readAnnouncedAgenda, refreshAgendaSnapshots, resolveAgendaSelections, toggleAgendaAppearance, agendaStorageIssue } from '../../src/services/agendaSelections';
import { storage } from '../../src/services/storage';
import { followedBandsKey } from '../../src/services/bandFollowing';
import { editions, acts } from './fixtures';
import seed from '../../src/data/festivalCatalogSeed.json';

const base = seed.editions.find(entry => entry.festivalId === 'graspop-metal-meeting')!;
const url = 'https://www.graspop.be/en/bands/probe-a';
const source = { name: 'Probe A', url, programme: { date: '2027-06-17', stage: 'Metal Dome', updatedOn: '2026-12-20' } };
const entry: CatalogEntry = { ...base, lineupWatch: { artists: [source, { name: 'Probe B', url: 'https://www.graspop.be/en/bands/probe-b' }], updates: [] } };
const edition = catalogEdition(entry);
const ref = { editionId: entry.id, festival: 'Graspop · 2027', ...source };
const historicKey = 'af_festival-norte-2026_favorites';
const preview = () => <CatalogFestivalPreview entry={entry} config={edition.config} language="es" onBack={vi.fn()} />;
const agenda = (onOpen = vi.fn(), data: CatalogEntry[] = [entry]) => <PersonalAgenda active editions={[edition, ...editions]} language="es" today="2026-12-22" onOpen={onOpen} onExplore={vi.fn()} catalog={data} />;

beforeEach(() => { storage.remove(announcedAgendaKey); vi.setSystemTime(new Date(2026, 11, 22, 12)); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); storage.remove(announcedAgendaKey); });

it('guarda desde programa y ficha, también día pendiente, separado del corazón y persistente entre vistas', async () => {
  const view = render(preview());
  fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
  fireEvent.click(screen.getByRole('button', { name: /^Guardar en Mi agenda: Probe A/ }));
  expect(screen.getByRole('button', { name: /^Quitar de Mi agenda: Probe A/ }).getAttribute('aria-pressed')).toBe('true');
  expect(localStorage.getItem(followedBandsKey)).toBeNull();
  const follow = await screen.findByRole('button', { name: 'Seguir banda: Probe A' });
  fireEvent.click(follow);
  expect(readAnnouncedAgenda()).toHaveLength(1);
  fireEvent.change(screen.getByRole('combobox', { name: 'Día' }), { target: { value: '__af_pending_day' } });
  fireEvent.click(screen.getByRole('button', { name: 'Probe B' }));
  const detail = within(screen.getByRole('dialog', { name: 'Probe B' }));
  fireEvent.click(detail.getByRole('button', { name: /^Guardar en Mi agenda: Probe B/ }));
  expect(readAnnouncedAgenda()).toHaveLength(2);
  view.unmount();
  const open = vi.fn();
  const global = render(agenda(open));
  expect(screen.getByRole('heading', { name: 'jueves, 17 de junio' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Día pendiente' })).toBeTruthy();
  expect(screen.getAllByText('Horario pendiente')).toHaveLength(2);
  expect(screen.getByText('Metal Dome')).toBeTruthy();
  expect(screen.getByText('Escenario pendiente')).toBeTruthy();
  expect(screen.getByRole('button', { name: /2 actuaciones guardadas/ })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /2 actuaciones guardadas/ }));
  expect(open).toHaveBeenCalledWith(entry.id);
  fireEvent.click(screen.getByRole('button', { name: /^Quitar de Mi agenda: Probe B/ }));
  expect(readAnnouncedAgenda()).toHaveLength(1);
  global.unmount();
  storage.setString(`af_${entry.id}_open_agenda_favs`, 'true');
  render(preview());
  expect(screen.getByRole('button', { name: 'Mi selección' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('Probe A')).toBeTruthy();
  expect(screen.queryByText('Probe B')).toBeNull();
  expect(localStorage.getItem(followedBandsKey)).not.toBeNull();
});

it('permite guardar desde el catálogo global de bandas', async () => {
  const view = render(preview());
  fireEvent.click(screen.getByRole('button', { name: 'Bandas' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Seguir banda: Probe A' }));
  view.unmount();
  render(<GlobalHome editions={[edition]} catalog={[entry]} language="es" onSelectEdition={vi.fn()} onChangeLanguage={vi.fn()} />);
  fireEvent.click(await within(screen.getByRole('region', { name: 'Mis bandas' })).findByRole('button', { name: /Probe A.*Graspop/ }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Probe A' })).getByRole('button', { name: /^Guardar en Mi agenda: Probe A/ }));
  expect(readAnnouncedAgenda().map(item => item.editionId)).toEqual([entry.id]);
});

it('distingue cartel compartido, ediciones y actualización exacta sin borrar selecciones ausentes', () => {
  const samePoster = 'https://www.leyendasdelrockfestival.com/line-up/';
  const a = { ...ref, url: samePoster };
  const b = { ...a, name: 'Probe B' };
  const c = { ...a, editionId: 'other-2027' };
  for (const item of [a, b, c]) expect(toggleAgendaAppearance(item)).toBe('saved');
  expect(new Set(readAnnouncedAgenda().map(agendaSelectionKey)).size).toBe(3);
  const updated = { ...a, programme: { ...source.programme, date: '2027-06-18', stage: 'North Stage' } };
  refreshAgendaSnapshots([updated]);
  const result = resolveAgendaSelections(readAnnouncedAgenda(), [updated]);
  expect(result.map(item => [item.date, item.stage, item.unavailable])).toEqual([
    ['2027-06-18', 'North Stage', false], ['2027-06-17', 'Metal Dome', true], ['2027-06-17', 'Metal Dome', true],
  ]);
  expect(readAnnouncedAgenda()).toHaveLength(3);
});

it('conserva horarios existentes, histórico y referencias desconocidas hasta retirar explícitamente', () => {
  localStorage.setItem(historicKey, JSON.stringify([acts.alpha.id, 'reference-missing']));
  toggleAgendaAppearance(ref);
  render(agenda());
  expect(screen.getByText('Probe A')).toBeTruthy();
  expect(screen.queryByText('Alpha')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
  expect(screen.getByText('Alpha')).toBeTruthy();
  expect(screen.getByText(/18:00–19:00 · Principal/)).toBeTruthy();
  expect(screen.queryByText('Probe A')).toBeNull();
  expect(screen.getByText('reference-missing')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Quitar de Mi agenda: reference-missing' }));
  expect(JSON.parse(localStorage.getItem(historicKey)!)).toEqual([acts.alpha.id]);
  expect(readAnnouncedAgenda()).toHaveLength(1);
});

it('no sobrescribe datos de una versión desconocida ni almacenamiento dañado', () => {
  const invalid = '{"version": 2, "items": []}';
  localStorage.setItem(announcedAgendaKey, invalid);
  expect(toggleAgendaAppearance(ref)).toBe('invalid');
  expect(agendaStorageIssue()).toBe('invalid');
  expect(localStorage.getItem(announcedAgendaKey)).toBe(invalid);
});

it('mantiene nuevas selecciones de sesión si la escritura falla pero la lectura funciona', () => {
  expect(toggleAgendaAppearance(ref)).toBe('saved');
  const failure = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Cuota', 'QuotaExceededError'); });
  expect(toggleAgendaAppearance({ ...ref, name: 'Probe B' })).toBe('session');
  expect(agendaStorageIssue()).toBe('session');
  expect(readAnnouncedAgenda()).toHaveLength(2);
  expect(JSON.parse(localStorage.getItem(announcedAgendaKey)!).items).toHaveLength(1);
  failure.mockRestore();
  expect(toggleAgendaAppearance({ ...ref, name: 'Probe C' })).toBe('saved');
  expect(readAnnouncedAgenda()).toHaveLength(3);
  expect(agendaStorageIssue()).toBeUndefined();
});
