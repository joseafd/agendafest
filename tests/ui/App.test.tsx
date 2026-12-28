import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import catalogSeed from '../../src/data/festivalCatalogSeed.json';

vi.mock('../../src/data/festivalData', () => ({
  agendaFestData: {
    'festival-prueba-2026': {
      config: {
        edicionId: 'festival-prueba-2026',
        visibleName: 'Festival de prueba',
      },
      stages: [],
      days: [],
      noticias: [],
    },
  },
}));

vi.mock('../../src/components/GlobalHome', () => ({
  GlobalHome: ({ onSelectEdition }: { onSelectEdition: (id: string) => void }) => (
    <>
      <button onClick={() => onSelectEdition('festival-prueba-2026')}>
        Abrir festival de prueba
      </button>
      <button onClick={() => onSelectEdition('resurrection-fest-2027')}>
        Abrir Resurrection Fest 2027
      </button>
      <button onClick={() => onSelectEdition('hellfest-2027')}>
        Abrir Hellfest 2027
      </button>
    </>
  ),
}));

vi.mock('../../src/components/FestivalDashboard', () => ({
  FestivalDashboard: ({ onBackToSelector }: { onBackToSelector: () => void }) => (
    <div>
      <span>Panel del festival</span>
      <button onClick={onBackToSelector}>Volver a festivales</button>
    </div>
  ),
}));

describe('Carga progresiva de AgendaFest', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(catalogSeed)));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('carga el registro también en desarrollo y recupera Bandas al reintentar sin salir de la ficha', async () => {
    const hellfest = catalogSeed.editions.find(entry => entry.id === 'hellfest-2027')!;
    const payload = { version: 1, editions: [{ ...hellfest, lineupWatch: {
      artists: [{ name: 'Artista de prueba', url: 'https://hellfest.fr/artiste/prueba' }], updates: [],
    } }] };
    const request = vi.fn().mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValueOnce(Response.json(payload));
    vi.stubGlobal('fetch', request);
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Abrir Hellfest 2027' }));
    await user.click(await screen.findByRole('button', { name: 'Line Up' }));
    expect(await screen.findByText('No se ha podido cargar el cartel de bandas.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Volver a intentar' }));
    expect(await screen.findByRole('button', { name: 'Artista de prueba' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Line Up' }).getAttribute('aria-pressed')).toBe('true');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('carga la portada y abre el panel del festival bajo demanda', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Abrir festival de prueba' }));
    expect(await screen.findByText('Panel del festival')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Volver a festivales' }));
    expect(await screen.findByRole('button', { name: 'Abrir festival de prueba' })).toBeTruthy();
  });

  it('siempre arranca en la Home aunque exista una edición guardada anteriormente', async () => {
    window.localStorage.setItem('af_selected_edition_id', 'festival-prueba-2026');

    render(<App />);

    expect(await screen.findByRole('button', { name: 'Abrir festival de prueba' })).toBeTruthy();
    expect(screen.queryByText('Panel del festival')).toBeNull();
    expect(window.localStorage.getItem('af_selected_edition_id')).toBeNull();
  });

  it('abre el cartel anunciado del Resurrection sin tratarlo como un horario', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Abrir Resurrection Fest 2027' }));
    const title = await screen.findByRole('heading', { name: 'Resurrection Fest Estrella Galicia' });
    const hero = title.closest('header')!;
    expect(within(hero).getByText(/España/)).toBeTruthy();
    expect(within(hero).getAllByRole('button')).toHaveLength(1);
    expect(within(hero).getByRole('link', { name: 'Entradas' }).getAttribute('href')).toBe('https://tickets.resurrectionfest.es/es/resurrection-fest-2027');
    const follow = within(hero).getByRole('button', { name: 'Seguir festival' });
    await user.click(follow);
    expect(follow.getAttribute('aria-pressed')).toBe('true');
    expect(window.localStorage.getItem('af_followed_festivals')).toBe('["resurrection-fest"]');
    expect(screen.queryByRole('link', { name: 'Fuente oficial' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Ampliar cartel' }));
    const poster = screen.getByRole('dialog', { name: 'Cartel oficial' });
    expect(within(poster).queryByRole('link', { name: 'Fuente oficial' })).toBeNull();
    await user.click(within(poster).getByRole('button', { name: 'Ampliar' }));
    expect(within(poster).getByRole('img').style.width).toBe('150%');
    await user.click(within(poster).getByRole('button', { name: 'Volver al cartel' }));
    await user.click(screen.getByRole('button', { name: 'Horarios' }));
    expect(screen.getByText('Horarios no disponibles')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Line Up' }));
    expect(await screen.findByRole('heading', { name: '72 bandas anunciadas' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(40);
    await user.click(screen.getByRole('button', { name: 'Ver más bandas' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(72);
    expect(screen.getByText('EVANESCENCE')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Ver el anuncio oficial' })).toBeNull();
    expect(screen.queryByText('Primer anuncio del cartel')).toBeNull();
    expect(screen.queryByText('Panel del festival')).toBeNull();
    const direct = await screen.findByRole('button', { name: 'Seguir banda: EVANESCENCE' });
    await user.click(direct);
    expect(direct.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'EVANESCENCE' }));
    const band = within(screen.getByRole('dialog', { name: 'EVANESCENCE' }));
    expect(band.getByText('Resurrection Fest EG · 2027')).toBeTruthy();
    expect(band.getByRole('link', { name: 'Anuncio oficial del cartel' }).getAttribute('href')).toMatch(/^https:\/\/www\.resurrectionfest\.es\//);
    expect(band.queryByRole('button', { name: 'Añadir a favoritos' })).toBeNull();
    const followBand = await band.findByRole('button', { name: 'Seguir banda' });
    expect(followBand.getAttribute('aria-pressed')).toBe('true');
    expect(window.localStorage.getItem('af_followed_bands_v1')).toContain('EVANESCENCE');
    expect(window.localStorage.getItem('af_resurrection-fest-2027_favorites')).toBeNull();
    await user.click(band.getByRole('button', { name: 'Volver al cartel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
