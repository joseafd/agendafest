import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { acts } from './fixtures';
import catalogSeed from '../../src/data/festivalCatalogSeed.json';

vi.mock('../../src/data/festivalData', async () => {
  const { editions } = await import('./fixtures');
  return { agendaFestData: Object.fromEntries(editions.map(e => [e.config.edicionId, e])) };
});
const nav = () => within(screen.getByRole('navigation', { name: 'Navegación principal' }));
const go = (name: string) => fireEvent.click(nav().getByRole('button', { name, exact: true }));
const savedKey = 'af_festival-norte-2026_favorites';

describe('Navegación permanente de AgendaFest', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 11, 22, 12));
    window.localStorage.clear(); window.history.replaceState({}, '', '/');
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(catalogSeed)));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('muestra cinco destinos; amigos sin cuenta ni acciones ficticias y conserva favoritos', async () => {
    window.localStorage.setItem(savedKey, JSON.stringify([acts.alpha.id]));
    render(<App />);
    await screen.findByRole('navigation', { name: 'Navegación principal' });
    expect(nav().getAllByRole('button')).toHaveLength(5);
    expect(nav().getByRole('button', { name: 'Inicio' }).getAttribute('aria-current')).toBe('page');
    go('Mi agenda');
    expect(await screen.findByRole('heading', { name: 'Mi agenda' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(screen.queryByText('Alpha')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Festival Norte 2026.*1 actuación guardada/ }));
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(screen.getByText('18:00-19:00')).toBeTruthy();
    expect(screen.getByText('Principal')).toBeTruthy();
    go('Mis amigos');
    expect(screen.getByRole('heading', { name: 'Mis amigos' })).toBeTruthy();
    expect(screen.getByText(/todavía no está disponible/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /invitar|iniciar sesión|activar mis amigos/i })).toBeNull();
    expect(window.localStorage.getItem(savedKey)).toBe(JSON.stringify([acts.alpha.id]));
    go('Mi agenda');
    expect(screen.getByText('Alpha')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver a Mi agenda' }));
    expect(screen.getByRole('button', { name: 'Histórico' }).getAttribute('aria-pressed')).toBe('true');
    go('Mis festivales');
    expect(screen.queryByRole('button', { name: /^Festival Norte 2026/ })).toBeNull();
    expect(window.localStorage.getItem('af_followed_festivals')).toBeNull();
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it('reutiliza el explorador, conserva su filtro y vuelve a Mis festivales desde el detalle', async () => {
    render(<App />);
    await screen.findByRole('navigation', { name: 'Navegación principal' });
    go('Mis festivales');
    expect(await screen.findByRole('heading', { name: 'Mis festivales', level: 1 })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Explorar', exact: true }));
    const explorer = () => within(screen.getByRole('region', { name: 'Explorar festivales' }));
    fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Hellfest' } });
    fireEvent.click(explorer().getByRole('button', { name: /^Hellfest / }));
    await screen.findByRole('heading', { name: 'Hellfest' });
    expect(nav().getByRole('button', { name: 'Mis festivales' }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(screen.getByRole('button', { name: /Volver a festivales/i }));
    expect((await explorer().findByRole('searchbox') as HTMLInputElement).value).toBe('Hellfest');
    go('Mis amigos'); go('Mis festivales');
    expect((explorer().getByRole('searchbox') as HTMLInputElement).value).toBe('Hellfest');
  });

  it('destaca Festivales también desde Inicio y restaura contexto al volver', async () => {
    render(<App />);
    await screen.findByRole('navigation', { name: 'Navegación principal' });
    const explorer = () => within(screen.getByRole('region', { name: 'Explorar festivales' }));
    fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Hellfest' } });
    fireEvent.click(explorer().getByRole('button', { name: /^Hellfest / }));
    await screen.findByRole('heading', { name: 'Hellfest' });
    expect(nav().getByRole('button', { name: 'Mis festivales' }).getAttribute('aria-current')).toBe('page');
    expect(nav().getByRole('button', { name: 'Inicio' }).hasAttribute('aria-current')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Volver a festivales/i }));
    expect(nav().getByRole('button', { name: 'Inicio' }).getAttribute('aria-current')).toBe('page');
    expect((await explorer().findByRole('searchbox') as HTMLInputElement).value).toBe('Hellfest');
  });

  it('mantiene la biblioteca de bandas y la búsqueda al cambiar de pilar', async () => {
    render(<App />);
    await screen.findByRole('navigation', { name: 'Navegación principal' });
    go('Mis bandas');
    expect(await screen.findByRole('heading', { name: 'Mis bandas', level: 1 })).toBeTruthy();
    expect((await screen.findByRole('button', { name: 'Seguidas' })).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(await screen.findByRole('button', { name: 'Explorar', exact: true }));
    const search = await screen.findByRole('searchbox', { name: 'Buscar banda' });
    expect(screen.getByRole('button', { name: 'Cuadrícula' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.change(search, { target: { value: 'Alpha' } });
    go('Mis amigos'); go('Mis bandas');
    expect((screen.getByRole('searchbox', { name: 'Buscar banda' }) as HTMLInputElement).value).toBe('Alpha');
  });

  it('abre un enlace de favoritos existente y no regresa automáticamente al detalle tras salir', async () => {
    window.history.replaceState({}, '', `/?edition=festival-norte-2026&favs=${acts.alpha.id}`);
    render(<App />);
    const merge = await screen.findByRole('button', { name: 'Importar (Combinar con mis favoritos)' });
    fireEvent.click(merge);
    await waitFor(() => expect(window.localStorage.getItem(savedKey)).toContain(acts.alpha.id));
    go('Mi agenda');
    expect(await screen.findByRole('heading', { name: 'Mi agenda' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(screen.queryByText('Alpha')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Festival Norte 2026.*1 actuación guardada/ }));
    expect(screen.getByText('Alpha')).toBeTruthy();
  });

  it('permite volver con el historial del navegador y mantiene el idioma', async () => {
    render(<App />);
    await screen.findByRole('navigation', { name: 'Navegación principal' });
    go('Mis amigos'); go('Mi agenda');
    window.history.back();
    await waitFor(() => expect(nav().getByRole('button', { name: 'Mis amigos' }).getAttribute('aria-current')).toBe('page'));
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar idioma' }));
    expect(screen.getByRole('heading', { name: 'My friends' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeTruthy();
  });
});
