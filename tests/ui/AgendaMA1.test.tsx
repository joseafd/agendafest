import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  fireEvent.click(screen.getByRole('button', { name: /^Guardar en Mi agenda: Probe A/ }));
  expect(screen.getByRole('button', { name: /^Quitar de Mi agenda: Probe A/ }).getAttribute('aria-pressed')).toBe('true');
  expect(localStorage.getItem(followedBandsKey)).toBeNull();
  const follow = await screen.findByRole('button', { name: 'Seguir banda: Probe A' });
  fireEvent.click(follow);
  expect(readAnnouncedAgenda()).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Día pendiente' }));
  fireEvent.click(screen.getByRole('button', { name: /^Probe B/ }));
  const detail = within(screen.getByRole('dialog', { name: 'Probe B' }));
  fireEvent.click(detail.getByRole('button', { name: /^Guardar en Mi agenda: Probe B/ }));
  expect(readAnnouncedAgenda()).toHaveLength(2);
  fireEvent.keyDown(document, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'jueves, 17 de junio' }));
  const heart = await screen.findByRole('button', { name: 'Seguir banda: Probe A' });
  expect(heart.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(heart);
  expect(heart.getAttribute('aria-pressed')).toBe('false');
  expect(readAnnouncedAgenda()).toHaveLength(2);
  view.unmount();
  const open = vi.fn();
  const global = render(agenda(open));
  expect(screen.queryByText('Probe A')).toBeNull();
  expect(screen.getByRole('heading', { name: 'junio de 2027' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /2 actuaciones guardadas/ }));
  expect(open).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { name: 'jueves, 17 de junio' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Día pendiente' })).toBeTruthy();
  expect(screen.getAllByText('Horario pendiente')).toHaveLength(2);
  const agendaHeart = await screen.findByRole('button', { name: 'Seguir banda: Probe A' });
  expect(agendaHeart.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(agendaHeart);
  expect(agendaHeart.getAttribute('aria-pressed')).toBe('true');
  expect(readAnnouncedAgenda()).toHaveLength(2);
  expect(screen.getByText('Metal Dome')).toBeTruthy();
  expect(screen.getByText('Escenario pendiente')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'jueves, 17 de junio' }));
  expect(screen.getByText('Probe A')).toBeTruthy();
  expect(screen.queryByText('Probe B')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Todos los días' }));
  expect(screen.getByText('Probe B')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Ver horarios del festival' }));
  expect(open).toHaveBeenCalledWith(entry.id);
  fireEvent.click(screen.getByRole('button', { name: /^Quitar de Mi agenda: Probe B/ }));
  expect(readAnnouncedAgenda()).toHaveLength(1);
  global.unmount();
  storage.setString(`af_${entry.id}_open_agenda_favs`, 'true');
  render(preview());
  expect(screen.queryByRole('button', { name: /Mi selección|Horarios completos/ })).toBeNull();
  expect(screen.getByRole('button', { name: /^Quitar de Mi agenda: Probe A/ }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: /^Probe A/ }));
  expect(screen.getByRole('dialog', { name: 'Probe A' })).toBeTruthy();
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Probe A' }), { key: 'Escape' });
  expect(screen.getByRole('button', {name: /^Guardar en Mi agenda: Probe B/})).toBeTruthy();
  expect(localStorage.getItem(followedBandsKey)).not.toBeNull();
});

it('reutiliza una fotografía admitida de la fuente oficial en Line Up', async () => {
  const artist = { name: 'Probe Photo', url: 'https://copenhell.dk/artist/probe-photo/', profile: { imageUrl: 'https://copenhell.dk/wp-content/uploads/2026/11/probe-photo.jpg' } };
  const fixture: CatalogEntry = { ...base, id: 'copenhell-2027', festivalId: 'copenhell', lineupWatch: { artists: [artist], updates: [] } };
  toggleAgendaAppearance({ ...artist, editionId: fixture.id, festival: 'Copenhell' });
  storage.setString(`af_${fixture.id}_open_agenda_favs`, 'true');
  render(<CatalogFestivalPreview entry={fixture} config={catalogEdition(fixture).config} language="es" onBack={vi.fn()} />);
  expect(screen.getByRole('button', { name: /^Quitar de Mi agenda: Probe Photo/ })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  const card = screen.getByRole('button', { name: 'Probe Photo' });
  await waitFor(() => expect(card.querySelector('img')?.getAttribute('src')).toBe(artist.profile.imageUrl));
});

it('permite guardar desde el catálogo global de bandas', async () => {
  const view = render(preview());
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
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

it('conserva horarios existentes, histórico y referencias desconocidas hasta retirar explícitamente', async () => {
  localStorage.setItem(historicKey, JSON.stringify([acts.alpha.id, 'reference-missing']));
  toggleAgendaAppearance(ref);
  render(agenda());
  expect(screen.getByRole('button', { name: /Graspop.*1 actuación guardada/ })).toBeTruthy();
  expect(screen.queryByText('Probe A')).toBeNull();
  expect(screen.queryByText('Alpha')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
  fireEvent.click(screen.getByRole('button', { name: /2 actuaciones guardadas/ }));
  expect(screen.getByText('Alpha')).toBeTruthy();
  expect(screen.getByText('18:00-19:00')).toBeTruthy();
  const follow = await screen.findByRole('button', { name: 'Seguir banda: Alpha' });
  fireEvent.click(follow);
  expect(follow.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: 'Quitar de Mi agenda: Alpha' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('Principal')).toBeTruthy();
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

it('agrupa ediciones por mes, avisa de fechas coincidentes y vuelve al resumen al retirar la última selección', () => {
  const other = { ...edition, config: { ...edition.config, edicionId: 'other-2027', festivalId: 'other', visibleName: 'Otro festival', startDate: '2027-06-18', endDate: '2027-06-22' } };
  toggleAgendaAppearance(ref);
  toggleAgendaAppearance({ ...ref, editionId: other.config.edicionId, festival: 'Otro festival', name: 'Probe C', programme: { ...ref.programme, date: '2027-06-18' } });
  render(<PersonalAgenda active editions={[other, edition]} language="es" today="2026-12-22" onOpen={vi.fn()} onExplore={vi.fn()} catalog={[entry]} />);
  const month = screen.getByRole('heading', { name: 'junio de 2027' }).closest('section')!;
  const cards = within(month).getAllByRole('button');
  expect(cards).toHaveLength(2);
  expect(cards[0].getAttribute('aria-label')).toMatch(/Graspop/);
  expect(cards[1].getAttribute('aria-label')).toMatch(/Otro festival/);
  expect(screen.getByRole('region', { name: 'Festivales con fechas coincidentes' })).toBeTruthy();
  expect(screen.queryByText('Probe A')).toBeNull();
  fireEvent.click(cards[0]);
  expect(screen.getByText('Probe A')).toBeTruthy();
  expect(screen.queryByText('Probe C')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Volver a Mi agenda' }));
  expect(screen.getByRole('heading', { name: 'Mi agenda' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Graspop.*1 actuación guardada/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Quitar de Mi agenda: Probe A/ }));
  expect(screen.getByRole('heading', { name: 'Mi agenda' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Festivales con fechas coincidentes' })).toBeNull();
  expect(screen.getByRole('button', { name: /Otro festival.*1 actuación guardada/ })).toBeTruthy();
  expect(readAnnouncedAgenda().map(item => item.name)).toEqual(['Probe C']);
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
