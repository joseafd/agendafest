import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalHome } from '../../src/components/GlobalHome';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { catalogEdition, fetchFestivalCatalog, getInitialFestivalCatalog, getInitialFestivalPosters, readFestivalCatalog } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';
import seed from '../../src/data/festivalCatalogSeed.json';
import { loadArtistDirectory } from '../../src/services/artistDirectory';
import { getInitialResurrectionWatch } from '../../src/services/resurrectionLineup';
import { ResurrectionPreview } from '../../src/components/ResurrectionPreview';
import { resurrection2027 } from '../../src/data/resurrection2027';
import { wackenArtistUrl, wackenBandsUrl, wackenTicketsUrl } from '../../src/data/wackenIdentity.mjs';
import { FestivalNewsContext } from '../../src/services/festivalNews';
import { officialNewsArchives } from '../../src/data/festivalNewsSources.mjs';

vi.mock('../../src/data/catalogArtistPhotos.json', () => ({ default: [
  {
    editionId: 'graspop-metal-meeting-2027', artistUrl: 'https://www.graspop.be/en/bands/arch-enemy',
    name: 'Arch Enemy', file: 'fixture-approved-v1.jpg', width: 330, height: 250,
    source: 'https://example.test/press.jpg', permissionReference: 'test approval',
    presentation: 'crop-and-overlay-without-credit',
  },
  {
    editionId: 'graspop-metal-meeting-2027', artistUrl: 'https://www.graspop.be/en/bands/converge',
    name: 'Converge', file: 'fixture-unapproved-v1.jpg', width: 330, height: 250,
    source: 'https://example.test/unapproved.jpg', permissionReference: '',
    presentation: 'crop-and-overlay-without-credit',
  },
] }));

describe('Catálogo automático', () => {
  const hellfestWithLineup = (updated = false): CatalogEntry => {
    const artists = Array.from({ length: 41 }, (_, i) => ({
      name: i === 0 ? 'Órbita' : `Artista ${String(i).padStart(2, '0')}`,
      url: `https://hellfest.fr/artiste/artista-${i}`,
    }));
    return {
      ...seed.editions.find(entry => entry.festivalId === 'hellfest')!,
      lineupWatch: { artists, updates: updated ? [{ detectedOn: '2026-12-08', urls: [artists[0].url] }] : [] },
    };
  };
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 12, 0));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('muestra la incorporación del Resu desde el registro y la conserva al volver a la ficha sin red', async () => {
    const source = 'https://www.resurrectionfest.es/alta-de-prueba/';
    const change = { kind: 'addition', artist: 'Prueba Ámbar', source, publishedOn: '2026-12-08', detectedOn: '2026-12-08' };
    const payload = (changes: unknown[]) => ({ ...seed, resurrectionLineup: { editionId: 'resurrection-fest-2027', changes } });
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json(payload([change])))
      .mockResolvedValueOnce(Response.json(payload([])))
      .mockResolvedValueOnce(Response.json(payload([change, change])))
      .mockRejectedValueOnce(new Error('Sin red')));
    const signal = new AbortController().signal;
    for (let i = 0; i < 3; i++) await fetchFestivalCatalog(signal);
    await expect(fetchFestivalCatalog(signal)).rejects.toThrow('Sin red');
    const watch = getInitialResurrectionWatch();
    expect(watch?.changes).toEqual([change]);

    const { unmount } = render(<ResurrectionPreview language="es" watch={watch} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
    expect(screen.getByRole('link', { name: 'Incorporación: Prueba Ámbar' }).getAttribute('href')).toBe(source);
    fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
    expect(screen.getByRole('heading', { name: '73 bandas anunciadas' })).toBeTruthy();
    const list = within(screen.getByRole('region', { name: '73 bandas anunciadas' }));
    fireEvent.change(list.getByRole('searchbox', { name: 'Buscar banda' }), { target: { value: 'prueba ambar' } });
    await act(async () => { fireEvent.click(list.getByRole('button', { name: 'Prueba Ámbar' })); });
    const panel = within(screen.getByRole('dialog', { name: 'Prueba Ámbar' }));
    expect(panel.getByText('Horario y escenario aún no disponibles en AgendaFest.')).toBeTruthy();
    expect(panel.getByRole('link', { name: /anuncio oficial/i }).getAttribute('href')).toBe(source);
    unmount();
    render(<GlobalHome editions={[resurrection2027]} resurrectionWatch={watch} language="es" onSelectEdition={vi.fn()} onChangeLanguage={vi.fn()} />);
    const explorer = within(screen.getByRole('region', { name: 'Explorar festivales' }));
    fireEvent.change(explorer.getByRole('searchbox'), { target: { value: 'prueba ámbar' } });
    expect(explorer.getByRole('button', { name: /^Resurrection Fest EG .*2027.*Viveiro/i })).toBeTruthy();
  });

  it('filtra las fichas que llegan del catálogo sin depender de la lista manual', () => {
    const catalog = getInitialFestivalCatalog();
    render(<GlobalHome editions={catalog.map(catalogEdition)} catalog={catalog} language="es" onSelectEdition={vi.fn()} onChangeLanguage={vi.fn()} />);
    const explorer = within(screen.getByRole('region', { name: 'Explorar festivales' }));
    fireEvent.change(explorer.getByRole('combobox', { name: 'País' }), { target: { value: 'FR' } });
    fireEvent.change(explorer.getByRole('combobox', { name: 'Provincia o región' }), { target: { value: 'Loire-Atlantique' } });
    fireEvent.change(explorer.getByRole('combobox', { name: 'Género' }), { target: { value: 'metal' } });
    expect(explorer.getByRole('button', { name: /^Hellfest / })).toBeTruthy();
    expect(explorer.queryByRole('button', { name: /^Graspop / })).toBeNull();
  });

  it('carga Copenhell desde el catálogo público y muestra la incorporación en Bandas, no en Novedades', async () => {
    const source = 'https://copenhell.dk/en/front-page/';
    const parkway = { name: 'PARKWAY DRIVE', url: 'https://copenhell.dk/artist/parkway-drive' };
    const addition = { name: 'Alta de prueba', url: 'https://copenhell.dk/artist/alta-prueba' };
    const initial: CatalogEntry = { id: 'copenhell-2027', festivalId: 'copenhell', name: 'Copenhell',
      startDate: '2027-06-23', endDate: '2027-06-26', locality: 'Copenhagen', venue: 'Refshaleøen', country: 'DK',
      region: 'Hovedstaden', timezone: 'Europe/Copenhagen', genres: ['metal'], source, lineup: 'https://copenhell.dk/program/',
      evidence: { dates: source, location: 'https://copenhell.dk/en/practical-information/' },
      lineupWatch: { artists: [parkway], updates: [] } };
    const updated: CatalogEntry = { ...initial, lineupWatch: { artists: [parkway, addition],
      updates: [{ detectedOn: '2026-12-10', urls: [addition.url] }] } };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ version: 1, editions: [initial] }))
      .mockResolvedValueOnce(Response.json({ version: 1, editions: [updated] })));
    const signal = new AbortController().signal;
    const first = (await fetchFestivalCatalog(signal)).find(entry => entry.id === initial.id)!;
    expect(first.lineupWatch?.updates).toEqual([]);
    const preview = (entry: CatalogEntry) => <CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />;
    const view = render(preview(first));
    expect(screen.getByRole('heading', { level: 1, name: 'Copenhell' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
    expect(within(screen.getByRole('region', { name: 'Novedades' })).getByText('No hay novedades registradas.')).toBeTruthy();
    const next = (await fetchFestivalCatalog(signal)).find(entry => entry.id === initial.id)!;
    view.rerender(preview(next));
    const news = within(screen.getByRole('region', { name: 'Novedades' }));
    expect(next.lineupWatch?.updates).toEqual(updated.lineupWatch?.updates);
    expect(news.getByText('No hay novedades registradas.')).toBeTruthy();
    expect(news.queryByRole('button', { name: addition.name })).toBeNull();
    expect(news.queryByRole('button', { name: parkway.name })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
    const bands = within(screen.getByRole('region', { name: '2 bandas anunciadas' }));
    await act(async () => { fireEvent.click(bands.getByRole('button', { name: addition.name })); });
    const dialog = within(screen.getByRole('dialog', { name: addition.name }));
    expect(dialog.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(addition.url);
    expect(dialog.getByText('Horario y escenario aún no disponibles en AgendaFest.')).toBeTruthy();
  });

  it('carga el programa de Wacken, separa Wackinger y conserva el catálogo ante un enlace inválido', async () => {
    const park = { name: 'Limp Bizkit', url: wackenArtistUrl('limp-bizkit') };
    const folk = { name: 'Finntroll', url: wackenArtistUrl('finntroll'), area: 'wackinger-village' } as const;
    const entry: CatalogEntry = { id: 'wacken-open-air-2027', festivalId: 'wacken-open-air', name: 'Wacken Open Air',
      startDate: '2027-07-28', endDate: '2027-07-31', locality: 'Wacken', venue: '', country: 'DE',
      region: 'Schleswig-Holstein', timezone: 'Europe/Berlin', genres: ['metal'], source: wackenTicketsUrl, lineup: wackenBandsUrl,
      evidence: { dates: wackenTicketsUrl, location: wackenTicketsUrl }, lineupWatch: { artists: [park, folk], updates: [] } };
    const good = { ...seed, wacken2027: entry };
    const invalid = (url: string) => ({ ...good, wacken2027: { ...entry, lineupWatch: { artists: [park, { ...folk, url }], updates: [] } } });
    for (const bad of [wackenArtistUrl('finntroll') + '?go=away', 'https://www.wacken.com/de/2026/line-up/band/finntroll/',
      'https://evil.example/en/line-ups/bands/#/bandfilter/finntroll#artistdetail', `${wackenBandsUrl}#/bandfilter/../#artistdetail`]) {
      expect(readFestivalCatalog(invalid(bad))).toEqual(seed.editions);
    }
    expect(readFestivalCatalog({ ...seed, editions: [...seed.editions, entry] })).toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(good)).mockResolvedValueOnce(Response.json(invalid('https://evil.example/'))));
    const signal = new AbortController().signal;
    await fetchFestivalCatalog(signal);
    const verified = (await fetchFestivalCatalog(signal)).find(item => item.id === entry.id)!;
    expect(verified.lineupWatch?.artists.map(artist => artist.area)).toEqual([undefined, 'wackinger-village']);
    expect(getInitialFestivalCatalog().find(item => item.id === entry.id)?.lineupWatch?.artists).toEqual(verified.lineupWatch?.artists);
    expect(JSON.parse(localStorage.getItem('af_festival_catalog_v1')!).editions).toEqual(seed.editions);

    render(<CatalogFestivalPreview entry={verified} config={catalogEdition(verified).config} language="es" onBack={vi.fn()} />);
    expect(screen.queryByRole('region', { name: 'Novedades' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
    const lineup = within(screen.getByRole('region', { name: '2 bandas anunciadas' }));
    fireEvent.click(lineup.getByRole('button', { name: 'Wackinger Village · 1' }));
    expect(lineup.queryByRole('button', { name: 'Limp Bizkit' })).toBeNull();
    await act(async () => { fireEvent.click(lineup.getByRole('button', { name: /^Finntroll/ })); });
    const dialog = within(screen.getByRole('dialog', { name: 'Finntroll' }));
    expect(dialog.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(folk.url);
    expect(dialog.getByText('Horario y escenario aún no disponibles en AgendaFest.')).toBeTruthy();
  });

  it('enlaza el cartel y conserva la información oficial del recinto sin desplegable técnico', () => {
    const entry = getInitialFestivalCatalog().find(item => item.festivalId === 'hellfest')!;
    render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
    expect(screen.queryByText('Horarios no disponibles')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ampliar cartel' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
    expect(screen.queryByRole('link', { name: 'Consultar cartel en la web del festival' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Recinto' }));
    expect(screen.queryByText('Fuentes de la ficha')).toBeNull();
    expect(screen.getByRole('link', { name: 'Información oficial del recinto' }).getAttribute('href')).toBe(entry.evidence.location);
  });

  it('muestra el cartel de la edición y conserva la foto de archivo acreditada como respaldo', () => {
    const [graspop, hellfest] = getInitialFestivalCatalog();
    const back = vi.fn();
    const renderEntry = (entry: CatalogEntry) => <CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={back} />;
    const { container, rerender } = render(renderEntry(hellfest));
    expect(screen.getByRole('heading', { name: 'Hellfest', level: 1 })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ampliar cartel' }));
    expect(screen.getByRole('dialog', { name: 'Cartel oficial' })).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    fireEvent.error(screen.getByRole('img', { name: 'Cartel oficial · Hellfest 2027' }));
    expect(screen.getByRole('img', { name: 'Cartel oficial · Hellfest 2027' }).getAttribute('src')).toContain('medium_');
    fireEvent.error(screen.getByRole('img', { name: 'Cartel oficial · Hellfest 2027' }));
    expect(container.querySelector('.af-catalog-photo img')?.getAttribute('src')).toBe('./images/hellfest-archive.jpg');
    expect(screen.getByRole('timer')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver a festivales' }));
    expect(back).toHaveBeenCalledOnce();
    rerender(renderEntry(graspop));
    expect(screen.getByRole('heading', { name: 'Graspop Metal Meeting', level: 1 })).toBeTruthy();
    fireEvent.error(screen.getByRole('img', { name: 'Cartel oficial · Graspop Metal Meeting 2027' }));
    expect(container.querySelector('.af-catalog-photo img')?.getAttribute('src')).toBe('./images/graspop-archive.jpg');
    expect(screen.getByText('Foto de archivo · 2014')).toBeTruthy();
    expect(screen.getByRole('link', { name: /DirkVE/ }).getAttribute('href')).toContain('commons.wikimedia.org');
    expect(screen.getByRole('link', { name: 'CC BY-SA 3.0' }).getAttribute('href')).toBe('https://creativecommons.org/licenses/by-sa/3.0/');
  });

  it('muestra la primera lectura como cartel, permite paginar y buscar, y no la anuncia como incorporación', () => {
    const entry = hellfestWithLineup();
    render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
    expect(within(screen.getByRole('region', { name: 'Novedades' })).getByText('No hay novedades registradas.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
    const lineup = within(screen.getByRole('region', { name: '41 bandas anunciadas' }));
    expect(lineup.getAllByRole('listitem')).toHaveLength(40);
    fireEvent.click(lineup.getByRole('button', { name: 'Ver más bandas' }));
    expect(lineup.getAllByRole('listitem')).toHaveLength(41);
    fireEvent.change(lineup.getByRole('searchbox', { name: 'Buscar banda' }), { target: { value: 'orbita' } });
    expect(lineup.getByRole('button', { name: 'Cuadrícula' }).getAttribute('aria-pressed')).toBe('true');
    expect(lineup.getByRole('list').classList.contains('af-artist-mosaic')).toBe(true);
    fireEvent.click(lineup.getByRole('button', { name: 'Lista' }));
    expect(lineup.getByRole('button', { name: 'Lista' }).getAttribute('aria-pressed')).toBe('true');
    expect(lineup.getByRole('list').getAttribute('data-layout')).toBe('list');
    expect(lineup.getByRole('list').classList.contains('af-artist-mosaic')).toBe(false);
    expect(lineup.getAllByRole('listitem')).toHaveLength(1);
    const band = lineup.getByRole('button', { name: 'Órbita' });
    band.focus();
    fireEvent.click(band);
    const dialog = within(screen.getByRole('dialog', { name: 'Órbita' }));
    expect(dialog.getByText('Hellfest · 2027')).toBeTruthy();
    expect(dialog.getByText(/Horario y escenario aún no disponibles/)).toBeTruthy();
    expect(dialog.queryByRole('link', { name: 'Escuchar en Spotify' })).toBeNull();
    expect(dialog.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(entry.lineupWatch!.artists[0].url);
    const back = dialog.getByRole('button', { name: 'Volver al cartel' });
    expect(document.activeElement).toBe(back);
    fireEvent.keyDown(back, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(dialog.getByRole('link', { name: 'Perfil oficial en el festival' }));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(band);
    expect(lineup.getByRole('searchbox', { name: 'Buscar banda' })).toHaveProperty('value', 'orbita');
    expect(lineup.getByRole('button', { name: 'Lista' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('carga solo las imágenes visibles, mantiene la foto aprobada y no copia una foto al homónimo', async () => {
    await loadArtistDirectory();
    const callbacks: IntersectionObserverCallback[] = [];
    vi.stubGlobal('IntersectionObserver', class {
      observe = vi.fn();
      disconnect = vi.fn();
      constructor(callback: IntersectionObserverCallback) { callbacks.push(callback); }
    });
    const seedEntry = getInitialFestivalCatalog().find(item => item.festivalId === 'graspop-metal-meeting')!;
    const entry: CatalogEntry = { ...seedEntry, lineupWatch: { artists: [
      { name: 'Arch Enemy', url: 'https://www.graspop.be/en/bands/arch-enemy' },
      { name: 'Converge', url: 'https://www.graspop.be/en/bands/converge' },
      { name: 'Arch Enemy', url: 'https://www.graspop.be/en/bands/a-different-arch-enemy' },
      { name: 'Calva Louise', url: 'https://www.graspop.be/en/bands/calva-louise' },
    ], updates: [] } };
    const { container } = render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
    const thumbnail = () => container.querySelector('img[src*="artist-thumbnails"]');
    const reportVisibility = (ratio: number, index = 0) => act(async () => {
      callbacks[index]([{ isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry], {} as IntersectionObserver);
    });

    expect(callbacks).toHaveLength(4);
    expect(thumbnail()).toBeNull();
    await reportVisibility(0.05);
    expect(thumbnail()).toBeNull();
    await reportVisibility(0.2);
    expect(thumbnail()?.getAttribute('src')).toBe('./images/artist-thumbnails/fixture-approved-v1.jpg');
    const tile = thumbnail()?.closest('button');
    expect(tile?.querySelector('.af-catalog-artist-title')?.textContent).toBe('Arch Enemy');
    expect([...tile!.querySelectorAll('.af-catalog-artist-area')].map(node => node.textContent)).toEqual(['Día pendiente', 'Escenario pendiente']);
    const media = tile?.querySelector('.af-artist-card-media');
    const caption = tile?.querySelector('.af-catalog-artist-name');
    expect(media?.nextElementSibling).toBe(caption);
    expect(caption?.querySelector('svg')).toBeNull();
    expect(tile?.parentElement?.querySelectorAll('a')).toHaveLength(0);
    fireEvent.click(thumbnail()!);
    const dialog = within(screen.getByRole('dialog', { name: 'Arch Enemy' }));
    expect(dialog.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(entry.lineupWatch!.artists[0].url);
    fireEvent.click(dialog.getByRole('button', { name: 'Volver al cartel' }));
    fireEvent.error(thumbnail()!);
    expect(thumbnail()).toBeNull();
    expect(tile?.querySelector('.af-catalog-artist-title')?.textContent).toBe('Arch Enemy');
    await reportVisibility(0.2, 1);
    expect(container.querySelector('.af-catalog-artist-photo img[src="./icon.svg"]')).toBeTruthy();
    await reportVisibility(0.2, 2);
    expect(screen.getByRole('button', { name: 'Calva Louise' }).querySelector('img')?.getAttribute('src')).toContain('graspop.be');
    await reportVisibility(0.2, 3);
    expect(screen.getByRole('button', { name: 'Converge' }).querySelector('img')?.getAttribute('src')).toBe('./icon.svg');
    expect(container.querySelector('img[src*="fixture-unapproved"]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Lista' }));
    expect(thumbnail()).toBeNull();
    expect(container.querySelector('.af-catalog-artist-photo img')).toBeNull();
    expect(callbacks).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: 'Arch Enemy' })).toHaveLength(2);
  });

  it('mantiene la incorporación y su enlace oficial en Bandas y deja encontrarla desde la portada', () => {
    const entry = hellfestWithLineup(true);
    const preview = render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
    const updates = within(screen.getByRole('region', { name: 'Novedades' }));
    expect(updates.getByText('No hay novedades registradas.')).toBeTruthy();
    expect(updates.queryByRole('button', { name: 'Órbita' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar banda' }), { target: { value: 'orbita' } });
    fireEvent.click(screen.getByRole('button', { name: 'Órbita' }));
    const detail = within(screen.getByRole('dialog', { name: 'Órbita' }));
    expect(detail.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(entry.lineupWatch!.artists[0].url);
    preview.unmount();
    render(<GlobalHome editions={[catalogEdition(entry)]} catalog={[entry]} language="es" onSelectEdition={vi.fn()} onChangeLanguage={vi.fn()} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'orbita' } });
    expect(within(screen.getByRole('region', { name: 'Explorar festivales' })).getByRole('button', { name: /^Hellfest / })).toBeTruthy();
  });

  it('termina las noticias de Wacken con el enlace al archivo aunque existan cinco incorporaciones detectadas', () => {
    const artists = Array.from({ length: 5 }, (_, i) => ({ name: `Banda nueva ${i}`, url: wackenArtistUrl(`banda-nueva-${i}`) }));
    const entry: CatalogEntry = { id: 'wacken-open-air-2027', festivalId: 'wacken-open-air', name: 'Wacken Open Air',
      startDate: '2027-07-28', endDate: '2027-07-31', locality: 'Wacken', venue: '', country: 'DE',
      region: 'Schleswig-Holstein', timezone: 'Europe/Berlin', genres: ['metal'], source: wackenTicketsUrl, lineup: wackenBandsUrl,
      evidence: { dates: wackenTicketsUrl, location: wackenTicketsUrl },
      lineupWatch: { artists, updates: [{ detectedOn: '2026-12-17', urls: artists.map(artist => artist.url) }] } };
    const archive = officialNewsArchives['wacken-open-air'];
    const items = [1, 2, 3].map(n => ({ title: `Noticia ${n}`, url: new URL(`/news-details/noticia-${n}/`, archive).href }));
    render(<FestivalNewsContext.Provider value={new Map([[entry.id, { editionId: entry.id, archive, items, checkedAt: '2026-12-19T10:00:00Z' }]])}>
      <CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />
    </FestivalNewsContext.Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
    const news = within(screen.getByRole('region', { name: 'Novedades' }));
    expect(news.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([...items.map(item => item.url), archive]);
    expect(news.queryByText(/incorporaciones|Detectadas el/)).toBeNull();
    expect(news.getByRole('link', { name: 'Ver todas las noticias oficiales' }).nextElementSibling).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
    expect(screen.getByRole('heading', { name: '5 bandas anunciadas' })).toBeTruthy();
  });

  it('mantiene el cartel local si la copia remota es antigua y rechaza enlaces que no sean del festival', async () => {
    const entry = hellfestWithLineup(true);
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ version: 1, editions: [entry] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => seed });
    vi.stubGlobal('fetch', mockFetch);
    const { signal } = new AbortController();
    await fetchFestivalCatalog(signal);
    const retained = (await fetchFestivalCatalog(signal)).find(item => item.id === entry.id);
    expect(retained?.lineupWatch).toEqual(entry.lineupWatch);
    expect(readFestivalCatalog({ version: 1, editions: [{ ...entry, lineupWatch: {
      artists: [{ name: 'No oficial', url: 'https://otro.example/artist' }], updates: [],
    } }] })).toBeNull();
    expect(readFestivalCatalog({ version: 1, editions: [{ ...entry, lineupWatch: {
      artists: entry.lineupWatch!.artists, updates: [{ detectedOn: '2026-12-08', urls: ['https://hellfest.fr/artiste/no-existe'] }],
    } }] })).toBeNull();
  });

  it('conserva una ficha enriquecida cuando llega el mismo cartel sin esos datos', async () => {
    const raw = hellfestWithLineup();
    const full = { ...raw, lineupWatch: { ...raw.lineupWatch!, artists: raw.lineupWatch!.artists.map((artist, index) => index ? artist : {
      ...artist, profile: { genre: 'Doom', instagramUrl: 'https://instagram.com/orbita', xUrl: 'https://unrelated.example/orbita' },
    }) } };
    const json = (entry: CatalogEntry) => ({ ok: true, json: async () => ({ version: 1, editions: [entry] }) });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json(full)).mockResolvedValueOnce(json(raw)));
    const { signal } = new AbortController();
    await fetchFestivalCatalog(signal);
    const retained = (await fetchFestivalCatalog(signal)).find(item => item.id === raw.id);
    expect(retained?.lineupWatch?.artists[0].profile).toEqual({ genre: 'Doom', instagramUrl: 'https://instagram.com/orbita' });
  });

  it('guarda el cartel publicado y no permite una regresión o una imagen de otro origen', async () => {
    const editionId = 'resurrection-fest-2027';
    const source = 'https://www.resurrectionfest.es/artistas/';
    const current = { editionId, source, image: 'https://www.resurrectionfest.es/wp-content/uploads/2026/12/RF27-Cartel-Logos-v8-nuevo.jpg', detectedOn: '2026-12-10' };
    const old = { ...current, image: current.image.replace('v8-', 'v7-'), detectedOn: '2026-12-11' };
    const otherOrigin = { ...current, image: current.image.replace('www.resurrectionfest.es', 'example.com'), detectedOn: '2026-12-12' };
    const wrongEdition = { ...current, editionId: 'resurrection-fest-2026' };
    const response = (posters: unknown[]) => ({ ok: true, json: async () => ({ ...seed, posters }) });
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(response([current]))
      .mockResolvedValueOnce(response([old, otherOrigin, wrongEdition]))
      .mockResolvedValueOnce({ ok: false }));
    const signal = new AbortController().signal;
    const onPosters = vi.fn();
    await fetchFestivalCatalog(signal, onPosters);
    await fetchFestivalCatalog(signal, onPosters);
    await expect(fetchFestivalCatalog(signal)).rejects.toThrow();
    expect(onPosters).toHaveBeenLastCalledWith(new Map([[editionId, current]]));
    expect([...getInitialFestivalPosters().values()]).toEqual([current]);
  });

  it('no reemplaza el registro válido por una consulta fallida o por enlaces inseguros', async () => {
    const newcomer = {
      ...seed.editions[0], id: 'auto-festival-example-2027', festivalId: 'auto-festival-example',
      name: 'Festival Ejemplo', source: 'https://festival.example/', lineup: '',
    };
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ version: 1, editions: [newcomer] }) })
      .mockResolvedValueOnce({ ok: false });
    vi.stubGlobal('fetch', fetch);
    const { signal } = new AbortController();
    expect(await fetchFestivalCatalog(signal)).toHaveLength(3);
    await expect(fetchFestivalCatalog(signal)).rejects.toThrow();
    expect(getInitialFestivalCatalog().map(entry => entry.id)).toContain(newcomer.id);
    expect(readFestivalCatalog({ version: 1, editions: [{ ...newcomer, lineup: 'javascript:alert(0)' }] })).toBeNull();
    expect(readFestivalCatalog({ version: 1, editions: [{ ...newcomer, startDate: '2027-02-31' }] })).toBeNull();
  });
});
