import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FestivalPreviewLayout } from '../../src/components/FestivalPreviewLayout';
import { FestivalDashboard } from '../../src/components/FestivalDashboard';
import { ResurrectionPreview } from '../../src/components/ResurrectionPreview';
import { RoadburnPreview } from '../../src/components/RoadburnPreview';
import { resurrection2027 } from '../../src/data/resurrection2027';
import { agendaFestData } from '../../src/data/festivalData';
import { editionHeroVideo, editionTicketPage } from '../../src/data/festivalEditionPresentation';
import { festivalStartInstant } from '../../src/utils/festivalCountdown';
import type { FestivalEdition } from '../../src/data/festivalData';

const sections = ['Cartel', 'Bandas', 'Agenda', 'Novedades', 'Recinto', 'Histórico'];
const earlier: FestivalEdition = { ...resurrection2027, config: {
  ...resurrection2027.config, year: 2026, edicionId: 'resurrection-fest-2026',
  startDate: '2026-07-01', endDate: '2026-07-04',
} };

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({})));
});
afterEach(() => vi.unstubAllGlobals());

it('reuses the Resurrection structure for Roadburn without hiding different artwork behind the same logo', () => {
  const back = vi.fn();
  const views = [<ResurrectionPreview language="es" onBack={back} />, <RoadburnPreview language="es" onBack={back} />];
  const { rerender } = render(views[0]);
  function layout() {
    const nav = within(screen.getByRole('navigation', { name: 'Apartados del festival' }));
    return nav.getAllByRole('button').map(button => button.textContent);
  }
  expect(layout()).toEqual(sections);
  expect(screen.getByRole('heading', { name: 'Resurrection Fest Estrella Galicia' })).toBeTruthy();
  rerender(views[1]);
  expect(layout()).toEqual(sections);
  expect(screen.getByRole('heading', { name: 'Roadburn Festival' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Entradas' }).getAttribute('href')).toBe('https://roadburn.com/tickets/');
});

it('keeps the previous edition link, shares the festival favorite and has no invented sale button', () => {
  localStorage.setItem('af_followed_editions', JSON.stringify([earlier.config.edicionId]));
  const open = vi.fn();
  render(<FestivalPreviewLayout config={resurrection2027.config} language="es" editions={[earlier]} onOpenEdition={open} onBack={vi.fn()} />);
  const heart = screen.getByRole('button', { name: 'Seguir festival' });
  expect(heart.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(heart);
  expect(JSON.parse(localStorage.getItem('af_followed_festivals')!)).toEqual([]);
  expect(screen.queryByRole('link', { name: 'Entradas' })).toBeNull();
  expect(editionTicketPage(earlier.config.edicionId)).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
  fireEvent.click(screen.getByRole('button', { name: /Resurrection Fest EG · / }));
  expect(open).toHaveBeenCalledWith(earlier.config.edicionId);
});

it('gives saved editions the same entry screen and retains an existing real venue map', () => {
  const view = { ...earlier, config: { ...earlier.config, mapa: 'mapa-resu.jpg' } };
  render(<FestivalDashboard editionId={view.config.edicionId} edition={view} language="es" onBackToSelector={vi.fn()} onChangeLanguage={vi.fn()} />);
  expect(within(screen.getByRole('navigation', { name: 'Apartados del festival' })).getAllByRole('button').map(b => b.textContent)).toEqual(sections);
  fireEvent.click(screen.getByRole('button', { name: 'Recinto' }));
  expect(screen.getByRole('img', { name: /Recinto · Resurrection/ }).getAttribute('src')).toContain('mapa-resu.jpg');
});

it('opens the actual legacy line-up and agenda without replacing scheduled favorites', () => {
  const view = agendaFestData[earlier.config.edicionId];
  const day = view.days[0];
  const saved = day.acts[0].id;
  const key = `af_${view.config.edicionId}_favorites`;
  localStorage.setItem(key, JSON.stringify([saved]));
  const preview = render(<FestivalDashboard editionId={view.config.edicionId} edition={view} language="es"
    onBackToSelector={vi.fn()} onChangeLanguage={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Bandas' }));
  expect(preview.container.querySelector('.lineup-sticky-shell')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /volver al inicio/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
  expect(screen.queryByRole('navigation', { name: 'Apartados del festival' })).toBeNull();
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([saved]);
});

it('counts down to the local start of the first calendar day, including summer time', () => {
  expect(festivalStartInstant('2027-06-30', 'Europe/Madrid')).toBe('2027-06-29T22:00:00.000Z');
  expect(festivalStartInstant('2027-06-30', 'Europe/London')).toBe('2027-06-29T23:00:00.000Z');
  expect(festivalStartInstant('2027-03-28', 'Europe/Paris')).toBe('2027-03-27T23:00:00.000Z');
  expect(festivalStartInstant('2027-02-31', 'Europe/Paris')).toBeUndefined();
  expect(festivalStartInstant('2027-06-30', 'Not/A_Timezone')).toBeUndefined();
});

it('associates the official background clip only with its own edition', () => {
  for (const festival of ['roadburn', 'hellfest', 'copenhell']) {
    expect(editionHeroVideo(`${festival}-2027`)).toContain(`${festival}-2027-hero`);
    expect(editionHeroVideo(`${festival}-2026`)).toBeUndefined();
  }
  expect(editionHeroVideo('graspop-metal-meeting-2027')).toBeUndefined();
  expect(editionHeroVideo('wacken-open-air-2027')).toBeUndefined();
});
