import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GlobalHome } from '../../src/components/GlobalHome';
import { readFollowedEditionIds, readFollowedFestivals, toggleEditionFollow } from '../../src/services/festivalFollowing';
import { resurrection2027 } from '../../src/data/resurrection2027';
import { agendaFestData } from '../../src/data/festivalData';
const past = agendaFestData['resurrection-fest-2026'];
const upcoming = resurrection2027;
const editions = [past, upcoming];
const today = '2026-12-22';
beforeEach(() => { localStorage.clear(); vi.setSystemTime(new Date(2026, 11, 22, 12)); });
afterEach(() => { vi.useRealTimers(); });

it('seguir Resu 2027 no marca 2026 y guardar o retirar el histórico no modifica el seguimiento futuro', () => {
  expect(toggleEditionFollow(upcoming.config, editions, today)).toEqual([upcoming.config.edicionId]);
  expect(toggleEditionFollow(past.config, editions, today)).toEqual([past.config.edicionId, upcoming.config.edicionId]);
  expect(toggleEditionFollow(past.config, editions, today)).toEqual([upcoming.config.edicionId]);
  expect(readFollowedFestivals(editions)).toEqual([upcoming.config.festivalId]);
  expect(readFollowedEditionIds(editions, '2027-07-04')).toEqual([upcoming.config.edicionId]);
});

it('conserva las ediciones explícitas antiguas y no inventa histórico para favoritos modernos ambiguos', () => {
  localStorage.setItem('af_followed_editions', JSON.stringify([past.config.edicionId]));
  expect(readFollowedEditionIds(editions, today)).toEqual([past.config.edicionId, upcoming.config.edicionId]);
  localStorage.clear();
  localStorage.setItem('af_followed_festivals', JSON.stringify([upcoming.config.festivalId]));
  expect(readFollowedEditionIds(editions, today)).toEqual([upcoming.config.edicionId]);
});

it('separa Seguidos e Histórico y no arrastra el cartel de 2026 al seguir el de 2027', () => {
  const props = { editions, language: 'es' as const, section: 'festivals' as const, onNavigate: vi.fn(), onSelectEdition: vi.fn(), onChangeLanguage: vi.fn() };
  render(<GlobalHome {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Explorar', exact: true }));
  const explorer = within(screen.getByRole('region', { name: 'Explorar festivales' }));
  fireEvent.click(explorer.getByRole('button', { name: /^Seguir Resurrection/ }));
  fireEvent.click(explorer.getByRole('checkbox', { name: 'Incluir finalizados' }));
  const oldHeart = explorer.getByRole('button', { name: /Guardar edición histórica: Resurrection.*2026/ });
  expect(oldHeart.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Seguidos' }));
  const section = () => within(document.getElementById('my-festivals-section')!);
  expect(section().getAllByRole('article')).toHaveLength(1);
  fireEvent.click(section().getByRole('button', { name: /^Resurrection/ }));
  expect(props.onSelectEdition).toHaveBeenLastCalledWith(upcoming.config.edicionId);
  fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
  expect(section().getByText('No tienes ediciones finalizadas guardadas.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Explorar', exact: true }));
  fireEvent.click(explorer.getByRole('button', { name: /Guardar edición histórica: Resurrection.*2026/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
  expect(section().getAllByRole('article')).toHaveLength(1);
  fireEvent.click(section().getByRole('button', { name: /^Resurrection/ }));
  expect(props.onSelectEdition).toHaveBeenLastCalledWith(past.config.edicionId);
});
