import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { FestivalNewsPanel } from '../../src/components/FestivalNewsPanel';
import { reviewedFestivalNews } from '../../src/data/reviewedFestivalNews';
import { FestivalPreviewLayout } from '../../src/components/FestivalPreviewLayout';
import { FestivalNewsContext, getInitialFestivalNews, readFestivalNews } from '../../src/services/festivalNews';
import { fetchFestivalCatalog } from '../../src/services/festivalCatalog';
import { officialNewsArchives } from '../../src/data/festivalNewsSources.mjs';
import type { OfficialFestivalNews } from '../../src/data/festivalNewsSources.mjs';
import { resurrection2027 } from '../../src/data/resurrection2027';
import seed from '../../src/data/festivalCatalogSeed.json';

const checkedAt = '2026-12-18T10:00:00.000Z';
const snapshot = (festivalId: string, archive: string): OfficialFestivalNews => ({
  editionId: festivalId + '-2027', archive, checkedAt,
  items: [1, 2, 3].map(n => ({ title: `Noticia oficial ${n}`, url: new URL(`/article-${n}`, archive).href,
    ...(n !== 2 && { image: new URL(`/photo-${n}.jpg`, archive).href }), date: `2026-12-${19-n}` })),
});

it.each(Object.entries(officialNewsArchives))('muestra en la plantilla común las tres noticias y la fecha de consulta: %s', (festivalId, archive) => {
  const news = snapshot(festivalId, archive);
  const config = { ...resurrection2027.config, festivalId, edicionId: news.editionId, visibleName: festivalId };
  const view = render(<FestivalNewsContext.Provider value={new Map([[news.editionId, news]])}>
    <FestivalPreviewLayout config={config} language="es" onBack={vi.fn()} news={{ items: [{ title: 'Anuncio anterior', url: archive }] }} />
  </FestivalNewsContext.Provider>);
  expect(view.container.querySelector('.af-official-news-photo')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  const panel = within(screen.getByRole('region', { name: 'Novedades' }));
  expect(panel.getByText(/Última consulta/)).toBeTruthy();
  expect(view.container.querySelector(`time[datetime="${checkedAt}"]`)).toBeTruthy();
  expect(panel.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([...news.items.map(item => item.url), archive]);
  expect(panel.getByRole('link', { name: 'Ver todas las noticias oficiales' }).nextElementSibling).toBeNull();
  expect(view.container.querySelector('.af-catalog-updates details')).toBeNull();
  expect(panel.queryByText('Anuncio anterior')).toBeNull();
  const photos = view.container.querySelectorAll<HTMLImageElement>('.af-official-news-photo');
  expect(photos).toHaveLength(2);
  expect(photos[0].getAttribute('loading')).toBe('lazy');
  expect(photos[0].getAttribute('src')).toBe(news.items[0].image);
  fireEvent.error(photos[0]);
  expect(view.container.querySelectorAll('.af-official-news-photo')).toHaveLength(1);
  expect(panel.getByRole('link', { name: 'Noticia oficial 1' })).toBeTruthy();
});

it('usa la misma plantilla para un festival nuevo, y no mezcla las noticias de otra edición con una histórica', () => {
  const news = snapshot('auto-festival', 'https://festival.example/news/');
  const config = { ...resurrection2027.config, festivalId: 'auto-festival', edicionId: news.editionId };
  const value = new Map([[news.editionId, news]]);
  const { rerender } = render(<FestivalNewsContext.Provider value={value}><FestivalPreviewLayout config={config} language="es" initialSection="novedades" onBack={vi.fn()} /></FestivalNewsContext.Provider>);
  expect(screen.getByRole('link', { name: 'Noticia oficial 1' })).toBeTruthy();
  rerender(<FestivalNewsContext.Provider value={value}><FestivalPreviewLayout config={{ ...config, year: 2026, edicionId: 'auto-festival-2026' }} language="es" initialSection="novedades" savedNews={<p>Noticia histórica guardada</p>} onBack={vi.fn()} /></FestivalNewsContext.Provider>);
  expect(screen.getByText('Noticia histórica guardada')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Noticia oficial 1' })).toBeNull();
});

it('no añade anuncios de cartel anteriores al archivo de noticias oficiales', () => {
  const news = snapshot('resurrection-fest', officialNewsArchives['resurrection-fest']);
  const other = { title: 'Incorporación confirmada', url: news.items[0].url };
  render(<FestivalNewsContext.Provider value={new Map([[news.editionId, news]])}>
    <FestivalPreviewLayout config={resurrection2027.config} language="es" initialSection="novedades" onBack={vi.fn()}
      news={{ items: [news.items[0], other] }} />
  </FestivalNewsContext.Provider>);
  expect(screen.getAllByRole('link', { name: news.items[0].title })).toHaveLength(1);
  expect(screen.queryByText('Anuncios del cartel')).toBeNull();
  expect(screen.queryByRole('link', { name: other.title })).toBeNull();
  expect(screen.getByRole('link', { name: 'Ver todas las noticias oficiales' }).nextElementSibling).toBeNull();
});

it('conserva el último registro válido si el catálogo está atrasado, incompleto o sin conexión', async () => {
  const news = snapshot('resurrection-fest', officialNewsArchives['resurrection-fest']);
  const old = { ...news, checkedAt: '2026-12-17T10:00:00.000Z', items: news.items.map(item => ({ ...item, title: 'Anterior' })) };
  const partial = { ...news, checkedAt: '2026-12-18T11:00:00.000Z', items: news.items.slice(0, 1) };
  const invalid = { ...news, checkedAt: '2026-12-18T12:00:00.000Z', items: [{ title: 'No oficial', url: 'https://elsewhere.example/article' }] };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ ...seed, news: [news] }))
    .mockResolvedValueOnce(Response.json({ ...seed, news: [old] }))
    .mockResolvedValueOnce(Response.json({ ...seed, news: [partial] }))
    .mockResolvedValueOnce(Response.json({ ...seed, news: [invalid] }))
    .mockResolvedValueOnce(Response.json(seed)).mockRejectedValueOnce(new Error('Sin red')));
  const signal = new AbortController().signal;
  try {
    for (let i = 0; i < 5; i++) await fetchFestivalCatalog(signal);
    await expect(fetchFestivalCatalog(signal)).rejects.toThrow('Sin red');
    expect(getInitialFestivalNews(seed.editions).get(news.editionId)).toEqual(news);
    expect(readFestivalNews([invalid], seed.editions).size).toBe(0);
    const unsafePhoto = { ...news, items: [{ ...news.items[0], image: 'https://elsewhere.example/photo.jpg' }] };
    expect(readFestivalNews([unsafePhoto], seed.editions).get(news.editionId)?.items[0].image).toBeUndefined();
  } finally { vi.unstubAllGlobals(); }
});


it.each(['z-live-2027', 'leyendas-del-rock-2027'])('distingue la revisión manual de la consulta automática en %s', editionId => {
  const news = reviewedFestivalNews(editionId, 'es')!;
  const { container } = render(<FestivalNewsPanel news={news} language="es" />);
  expect(screen.getByText(/Última revisión/)).toBeTruthy();
  expect(container.querySelector(`time[datetime="${news.reviewedOn}"]`)).toBeTruthy();
  expect(screen.queryByText(/Última consulta/)).toBeNull();
  if (editionId.startsWith('leyendas')) {
    expect(screen.getByRole('link', { name: 'Ver todas las noticias oficiales' }).getAttribute('href')).toBe('https://www.leyendasdelrockfestival.com/noticias/');
  } else {
    expect(screen.queryByRole('link', { name: 'Ver todas las noticias oficiales' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Compra a plazos anunciada por Z! Live' }).getAttribute('href')).toBe('https://my.weezevent.com/z-live-2027');
  }
});

it('prioriza la consulta automática reciente sobre la revisión manual y conserva esta si la consulta es anterior o parcial', () => {
  const news = reviewedFestivalNews('leyendas-del-rock-2027', 'es')!;
  const official = snapshot('leyendas-del-rock', news.archive!.url);
  const recent = { ...official, checkedAt: '2026-12-23T10:00:00.000Z' };
  const { rerender } = render(<FestivalNewsPanel news={news} official={recent} language="es" />);
  expect(screen.getByText(/Última consulta/)).toBeTruthy();
  expect(screen.queryByText(/Última revisión/)).toBeNull();
  rerender(<FestivalNewsPanel news={news} official={official} language="es" />);
  expect(screen.getByText(/Última revisión/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Noticia oficial 1' })).toBeNull();
  rerender(<FestivalNewsPanel news={news} official={{ ...recent, items: recent.items.slice(0, 1) }} language="es" />);
  expect(screen.getByText(/Última revisión/)).toBeTruthy();
  expect(screen.getAllByRole('link')).toHaveLength(4);
});
