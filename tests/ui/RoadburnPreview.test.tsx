import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RoadburnPreview } from '../../src/components/RoadburnPreview';
import { FestivalNewsContext } from '../../src/services/festivalNews';
import { officialNewsArchives } from '../../src/data/festivalNewsSources.mjs';

const feed = {
  version: 1,
  edition: 'roadburn-2027',
  checkedAt: '2026-12-07T20:41:35.000Z',
  announcements: [{ title: 'New Artist joins the line-up', url: 'https://roadburn.com/new-artist/' }],
  artists: [{ title: 'New Artist', url: 'https://roadburn.com/band/new-artist/' }],
};

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

it('muestra exclusivamente las tres noticias oficiales aunque haya anuncios anteriores del cartel', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(feed)));
  const archive = officialNewsArchives.roadburn;
  const items = [1, 2, 3].map(n => ({ title: `Noticia ${n}`, url: new URL(`/noticia-${n}/`, archive).href }));
  render(<FestivalNewsContext.Provider value={new Map([[feed.edition, { editionId: feed.edition, archive, items, checkedAt: feed.checkedAt }]])}>
    <RoadburnPreview language="es" onBack={() => {}} />
  </FestivalNewsContext.Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  expect(await screen.findByRole('button', { name: 'New Artist' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  const news = within(screen.getByRole('region', { name: 'Novedades' }));
  expect(news.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([...items.map(item => item.url), archive]);
  expect(news.queryByText('Anuncios del cartel')).toBeNull();
  expect(news.queryByText(feed.announcements[0].title)).toBeNull();
  expect(news.getByRole('link', { name: 'Ver todas las noticias oficiales' }).nextElementSibling).toBeNull();
});

it('muestra la novedad oficial y conserva la última consulta si falla la red', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(feed)).mockRejectedValueOnce(new Error('Offline'));
  vi.stubGlobal('fetch', fetch);
  const firstView = render(<RoadburnPreview language="es" onBack={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Horarios' }));
  expect(screen.getByText('Horarios no disponibles')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  const link = await screen.findByRole('link', { name: feed.announcements[0].title });
  expect(link.getAttribute('href')).toBe(feed.announcements[0].url);
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  fireEvent.click(screen.getByRole('button', { name: 'New Artist' }));
  const detail = within(screen.getByRole('dialog', { name: 'New Artist' }));
  expect(detail.getByText('Roadburn Festival · 2027')).toBeTruthy();
  expect(detail.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(feed.artists[0].url);

  firstView.unmount();
  render(<RoadburnPreview language="es" onBack={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  expect(await screen.findByText('Mostrando la última copia disponible.')).toBeTruthy();
  expect(screen.getByRole('link', { name: feed.announcements[0].title })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  expect(screen.getByRole('button', { name: 'New Artist' })).toBeTruthy();
});

it('conserva los anuncios si la lista opcional de bandas no contiene perfiles oficiales', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
    ...feed,
    artists: [{ title: 'No es un perfil', url: 'https://roadburn.com/news/' }],
  })));
  render(<RoadburnPreview language="es" onBack={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  expect(await screen.findByRole('link', { name: feed.announcements[0].title })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  expect(screen.queryByRole('button', { name: 'No es un perfil' })).toBeNull();
});

it('no pierde un cartel validado al recibir una consulta posterior sin bandas', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(feed)).mockResolvedValueOnce(Response.json({
    ...feed, checkedAt: '2026-12-08T20:41:35.000Z', artists: [],
  })));
  const firstView = render(<RoadburnPreview language="es" onBack={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  expect(await screen.findByRole('button', { name: 'New Artist' })).toBeTruthy();
  firstView.unmount();
  render(<RoadburnPreview language="es" onBack={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  expect(await screen.findByText(/8 dic 2026/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  expect(screen.getByRole('button', { name: 'New Artist' })).toBeTruthy();
  expect(JSON.parse(localStorage.getItem('af_roadburn_2027_feed')!).artists).toEqual(feed.artists);
});

it('no presenta como oficial un enlace que apunta a otro dominio', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
    ...feed,
    announcements: [{ title: 'Anuncio incorrecto', url: 'https://example.com/false' }],
  })));
  render(<RoadburnPreview language="es" onBack={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  expect(await screen.findByText('No se han podido consultar las novedades.')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Anuncio incorrecto' })).toBeNull();
});
