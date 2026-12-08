import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalHome } from '../../src/components/GlobalHome';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { catalogEdition, fetchFestivalCatalog, getInitialFestivalCatalog, readFestivalCatalog } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';
import seed from '../../src/data/festivalCatalogSeed.json';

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

  it('enlaza el cartel sin presentar horarios ni ocultar la procedencia', () => {
    const entry = getInitialFestivalCatalog().find(item => item.festivalId === 'hellfest')!;
    render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
    expect(screen.getByText(/Horarios no disponibles en AgendaFest/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Consultar cartel en la web del festival' }).getAttribute('href')).toBe(entry.lineup);
    fireEvent.click(screen.getByText('Fuentes de la ficha'));
    expect(screen.getByRole('link', { name: /Loire-Atlantique/ }).getAttribute('href')).toBe(entry.evidence.region);
  });

  it('mantiene la estructura y diferencia ambos festivales con su foto de archivo acreditada', () => {
    const [graspop, hellfest] = getInitialFestivalCatalog();
    const back = vi.fn();
    const renderEntry = (entry: CatalogEntry) => <CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={back} />;
    const { container, rerender } = render(renderEntry(hellfest));
    expect(screen.getByRole('heading', { name: 'Hellfest', level: 1 })).toBeTruthy();
    expect(container.querySelector('.af-catalog-photo img')?.getAttribute('src')).toBe('./images/hellfest-archive.jpg');
    expect(screen.getByText('191')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ir al cartel' }));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Cartel oficial' }));
    fireEvent.click(screen.getByRole('button', { name: 'Volver a festivales' }));
    expect(back).toHaveBeenCalledOnce();
    rerender(renderEntry(graspop));
    expect(screen.getByRole('heading', { name: 'Graspop Metal Meeting', level: 1 })).toBeTruthy();
    expect(container.querySelector('.af-catalog-photo img')?.getAttribute('src')).toBe('./images/graspop-archive.jpg');
    expect(screen.getByText('Foto de archivo · 2014')).toBeTruthy();
    fireEvent.click(screen.getByText('Fuentes de la ficha'));
    expect(screen.getByRole('link', { name: /DirkVE/ }).getAttribute('href')).toContain('commons.wikimedia.org');
    expect(screen.getByRole('link', { name: 'CC BY-SA 3.0' }).getAttribute('href')).toBe('https://creativecommons.org/licenses/by-sa/3.0/');
  });

  it('muestra la primera lectura como cartel, permite paginar y buscar, y no la anuncia como incorporación', () => {
    const entry = hellfestWithLineup();
    render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
    expect(screen.queryByRole('region', { name: 'Novedades del cartel' })).toBeNull();
    const lineup = within(screen.getByRole('region', { name: 'Cartel oficial · 41' }));
    expect(lineup.getAllByRole('listitem')).toHaveLength(40);
    fireEvent.click(lineup.getByRole('button', { name: 'Ver más artistas' }));
    expect(lineup.getAllByRole('listitem')).toHaveLength(41);
    fireEvent.change(lineup.getByRole('searchbox', { name: 'Buscar artista' }), { target: { value: 'orbita' } });
    expect(lineup.getByRole('button', { name: 'Mosaico' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(lineup.getByRole('button', { name: 'Lista' }));
    expect(lineup.getByRole('button', { name: 'Lista' }).getAttribute('aria-pressed')).toBe('true');
    expect(lineup.getByRole('list').getAttribute('data-layout')).toBe('list');
    expect(lineup.getAllByRole('listitem')).toHaveLength(1);
    expect(lineup.getByRole('link', { name: 'Órbita' }).getAttribute('href')).toBe(entry.lineupWatch!.artists[0].url);
  });

  it('solo monta miniaturas autorizadas y visibles en el mosaico, nunca en la lista', () => {
    const callbacks: IntersectionObserverCallback[] = [];
    vi.stubGlobal('IntersectionObserver', class {
      observe = vi.fn();
      disconnect = vi.fn();
      constructor(callback: IntersectionObserverCallback) { callbacks.push(callback); }
    });
    const seedEntry = getInitialFestivalCatalog().find(item => item.festivalId === 'graspop-metal-meeting')!;
    const entry: CatalogEntry = { ...seedEntry, lineupWatch: { artists: [
      { name: 'Arch Enemy', url: 'https://www.graspop.be/en/bands/arch-enemy' },
      { name: 'Converge', url: 'https://www.graspop.be/en/bands/a-different-converge' },
    ], updates: [] } };
    const { container } = render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
    const thumbnail = () => container.querySelector('img[src*="artist-thumbnails"]');
    const reportVisibility = (ratio: number) => act(() => callbacks[0](
      [{ isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    ));

    expect(callbacks).toHaveLength(1);
    expect(thumbnail()).toBeNull();
    reportVisibility(0.05);
    expect(thumbnail()).toBeNull();
    reportVisibility(0.2);
    expect(thumbnail()?.getAttribute('src')).toBe('./images/artist-thumbnails/graspop-arch-enemy-v1.jpg');
    expect(screen.getByRole('link', { name: 'Sven Mandel' }).getAttribute('href')).toContain('commons.wikimedia.org');
    expect(screen.getByRole('link', { name: 'CC BY-SA 4.0' }).getAttribute('href')).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
    fireEvent.error(thumbnail()!);
    expect(thumbnail()).toBeNull();
    expect(screen.getByText('Foto no disponible')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Lista' }));
    expect(thumbnail()).toBeNull();
    expect(callbacks).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Sven Mandel' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Arch Enemy' })).toBeTruthy();
  });

  it('muestra las incorporaciones fechadas con su enlace oficial y deja encontrarlas desde la portada', () => {
    const entry = hellfestWithLineup(true);
    const preview = render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
    const updates = within(screen.getByRole('region', { name: 'Novedades del cartel' }));
    expect(updates.getByRole('link', { name: 'Órbita' }).getAttribute('href')).toBe(entry.lineupWatch!.artists[0].url);
    expect(updates.getByText('8 dic 2026').getAttribute('datetime')).toBe('2026-12-08');
    preview.unmount();
    render(<GlobalHome editions={[catalogEdition(entry)]} catalog={[entry]} language="es" onSelectEdition={vi.fn()} onChangeLanguage={vi.fn()} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'orbita' } });
    expect(within(screen.getByRole('region', { name: 'Explorar festivales' })).getByRole('button', { name: /^Hellfest / })).toBeTruthy();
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
