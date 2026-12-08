import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RoadburnPreview } from '../../src/components/RoadburnPreview';

const feed = {
  version: 1,
  edition: 'roadburn-2027',
  checkedAt: '2026-12-07T20:41:35.000Z',
  announcements: [{ title: 'New Artist joins the line-up', url: 'https://roadburn.com/new-artist/' }],
  artists: [{ title: 'New Artist', url: 'https://roadburn.com/band/new-artist/' }],
};

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

it('muestra la novedad oficial y conserva la última consulta si falla la red', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(feed)).mockRejectedValueOnce(new Error('Offline'));
  vi.stubGlobal('fetch', fetch);
  const firstView = render(<RoadburnPreview language="es" onBack={() => {}} />);
  expect(screen.getByText('Horarios pendientes de publicación', { exact: false })).toBeTruthy();
  const link = await screen.findByRole('link', { name: feed.announcements[0].title });
  expect(link.getAttribute('href')).toBe(feed.announcements[0].url);
  fireEvent.click(screen.getByRole('button', { name: 'New Artist' }));
  const detail = within(screen.getByRole('dialog', { name: 'New Artist' }));
  expect(detail.getByText('Roadburn Festival · 2027')).toBeTruthy();
  expect(detail.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(feed.artists[0].url);

  firstView.unmount();
  render(<RoadburnPreview language="es" onBack={() => {}} />);
  expect(await screen.findByText('Mostrando la última copia disponible.')).toBeTruthy();
  expect(screen.getByRole('link', { name: feed.announcements[0].title })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'New Artist' })).toBeTruthy();
});

it('conserva los anuncios si la lista opcional de bandas no contiene perfiles oficiales', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
    ...feed,
    artists: [{ title: 'No es un perfil', url: 'https://roadburn.com/news/' }],
  })));
  render(<RoadburnPreview language="es" onBack={() => {}} />);
  expect(await screen.findByRole('link', { name: feed.announcements[0].title })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'No es un perfil' })).toBeNull();
});

it('no presenta como oficial un enlace que apunta a otro dominio', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
    ...feed,
    announcements: [{ title: 'Anuncio incorrecto', url: 'https://example.com/false' }],
  })));
  render(<RoadburnPreview language="es" onBack={() => {}} />);
  expect(await screen.findByText('No se han podido consultar las novedades.')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Anuncio incorrecto' })).toBeNull();
});
