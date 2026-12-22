import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FestivalEdition } from '../../src/data/festivalData';
import { GlobalHome } from '../../src/components/GlobalHome';
import { FestivalPosterContext } from '../../src/data/festivalArtwork';
import { editions as baseEditions } from './fixtures';

const makeEdition = (
  id: string,
  name: string,
  startDate: string,
  endDate: string,
): FestivalEdition => ({
  ...baseEditions[0],
  config: {
    ...baseEditions[0].config,
    edicionId: id,
    festivalId: id.replace(/-\d{4}$/, ''),
    festivalName: name,
    visibleName: name,
    year: Number(startDate.slice(0, 4)),
    startDate,
    endDate,
  },
});

describe('Explorar y seguir festivales', () => {
  const roadburn = makeEdition('roadburn-2027', 'Roadburn 2027', '2027-04-15', '2027-04-18');
  const resu = makeEdition('resurrection-fest-2027', 'Resurrection Fest 2027', '2027-06-30', '2027-07-03');
  const pastResu = makeEdition('resurrection-fest-2026', 'Resurrection Fest 2026', '2026-07-01', '2026-07-04');
  const getExplorer = () => within(screen.getByRole('region', { name: 'Explorar festivales' }));
  const showHome = (editions = [roadburn, resu, pastResu], onSelectEdition = vi.fn()) =>
    render(<GlobalHome editions={editions} onSelectEdition={onSelectEdition} language="es" onChangeLanguage={vi.fn()} />);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 12, 0, 0));
    window.localStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Sin conexión')));
  });

  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('combina país, provincia, mes y género sin mezclar ediciones', () => {
    showHome();
    const explorer = getExplorer();
    const country = explorer.getByRole('combobox', { name: 'País' });
    const region = explorer.getByRole('combobox', { name: 'Provincia o región' });
    fireEvent.change(country, { target: { value: 'ES' } });
    expect(explorer.queryByRole('option', { name: 'Noord-Brabant' })).toBeNull();
    fireEvent.change(region, { target: { value: 'Lugo' } });
    fireEvent.change(explorer.getByRole('combobox', { name: 'Mes' }), { target: { value: '7' } });
    fireEvent.change(explorer.getByRole('combobox', { name: 'Género' }), { target: { value: 'punk' } });
    expect(explorer.getAllByRole('listitem')).toHaveLength(1);
    expect(explorer.getByRole('button', { name: /^Resurrection Fest 2027/ })).toBeTruthy();
    expect(explorer.getByText('30 / 03')).toBeTruthy();
    fireEvent.click(explorer.getByRole('checkbox', { name: 'Incluir finalizados' }));
    expect(explorer.getAllByRole('listitem')).toHaveLength(2);
    expect(explorer.getAllByRole('listitem').map(row => row.querySelector('.af-programme-year')?.textContent)).toEqual(['2027', '2026']);
    expect((region as HTMLSelectElement).value).toBe('Lugo');
    fireEvent.change(country, { target: { value: 'NL' } });
    expect((region as HTMLSelectElement).value).toBe('');
    expect(explorer.queryAllByRole('listitem')).toHaveLength(0);
    fireEvent.click(explorer.getByRole('button', { name: 'Limpiar filtros' }));
    expect(explorer.getAllByRole('listitem')).toHaveLength(2);
  });

  it('usa el cartel local de cada edición histórica en Explorar sin confundir años', () => {
    const historicalResu = { ...pastResu, config: { ...pastResu.config, cartel: 'cartelresu2026.jpg' } };
    const historicalLeyendas = makeEdition('leyendas-del-rock-2026', 'Leyendas 2026', '2026-08-05', '2026-08-08');
    historicalLeyendas.config.cartel = 'cartelleyendas2026.jpg';
    const newEdition = makeEdition('festival-nuevo-2028', 'Festival nuevo', '2028-07-01', '2028-07-03');
    newEdition.config.cartel = 'cartel-nuevo.jpg';
    showHome([resu, historicalResu, historicalLeyendas, newEdition]);
    const explorer = getExplorer();
    fireEvent.click(explorer.getByRole('checkbox', { name: 'Incluir finalizados' }));
    const poster = (name: RegExp) => explorer.getByRole('button', { name }).querySelector('img');
    expect(poster(/^Resurrection Fest 2026/)?.getAttribute('src')).toBe('./images/cartelresu2026.jpg?v=3');
    expect(poster(/^Leyendas 2026/)?.getAttribute('src')).toBe('./images/cartelleyendas2026.jpg?v=3');
    expect(poster(/^Resurrection Fest 2027/)?.getAttribute('src')).not.toContain('cartelresu2026');
    expect(poster(/^Festival nuevo/)?.getAttribute('src')).toBe('./images/cartel-nuevo.jpg?v=3');
    fireEvent.error(poster(/^Leyendas 2026/)!);
    expect(poster(/^Leyendas 2026/)).toBeNull();
    expect(explorer.getByRole('button', { name: /^Leyendas 2026/ }).querySelector('.af-festival-artwork-thumb-slot')).toBeTruthy();
  });

  it('recuerda el último festival seguido que se abrió y relega los filtros', () => {
    const onSelectEdition = vi.fn();
    const first = showHome(undefined, onSelectEdition);
    const explorer = getExplorer();
    fireEvent.click(explorer.getByRole('button', { name: 'Seguir Roadburn 2027' }));
    fireEvent.click(explorer.getByRole('button', { name: 'Seguir Resurrection Fest 2027' }));
    fireEvent.click(explorer.getByRole('button', { name: /^Resurrection Fest 2027/ }));
    expect(onSelectEdition).toHaveBeenLastCalledWith('resurrection-fest-2027');
    first.unmount();

    showHome();
    const preferred = within(screen.getByRole('region', { name: 'Tu festival' }));
    expect(preferred.getByRole('button', { name: /^Resurrection Fest 2027\./ })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Explorar festivales' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tu festival' }).getAttribute('aria-current')).toBe('page');
    expect(within(document.getElementById('my-festivals-section')!).getByRole('button', { name: /^Roadburn 2027\./ })).toBeTruthy();
    fireEvent.click(preferred.getByRole('button', { name: 'Dejar de seguir Resurrection Fest 2027' }));
    expect(within(screen.getByRole('region', { name: 'Tu festival' })).getByRole('button', { name: /^Roadburn 2027\./ })).toBeTruthy();
  });

  it('muestra el cartel actualizado en Mis festivales y Tu festival aunque no haya fichero local', () => {
    const config = { ...resu.config, cartel: '' };
    const image = 'https://www.resurrectionfest.es/wp-content/uploads/2026/12/RF27-Cartel-Logos-v8-nuevo.jpg';
    const latest = { editionId: config.edicionId, image, source: 'https://www.resurrectionfest.es/artistas/', detectedOn: '2026-12-10' };
    const selectEdition = vi.fn();
    window.localStorage.setItem('af_followed_festivals', JSON.stringify([config.festivalId]));
    render(
      <FestivalPosterContext.Provider value={new Map([[latest.editionId, latest]])}>
        <GlobalHome editions={[{ ...resu, config }]} onSelectEdition={selectEdition} language="es" onChangeLanguage={vi.fn()} />
      </FestivalPosterContext.Provider>,
    );

    const saved = within(document.getElementById('my-festivals-section')!);
    const preferred = within(screen.getByRole('region', { name: 'Tu festival' }));
    for (const section of [saved, preferred]) {
      const card = section.getByRole('button', { name: /^Resurrection Fest 2027\./ });
      const poster = card.querySelector('img')!;
      expect(poster.getAttribute('src')).toBe(image);
      expect(poster.getAttribute('loading')).toBe('lazy');
      fireEvent.error(poster);
      expect(card.querySelector('img')?.getAttribute('src')).toContain('RF27-Cartel-Logos-v7');
      fireEvent.click(card);
      expect(selectEdition).toHaveBeenLastCalledWith(config.edicionId);
    }
  });

  it('cambia de festival y de portada sin perder los filtros ni abrir otra pantalla', () => {
    window.localStorage.setItem('af_followed_festivals', JSON.stringify(['roadburn', 'resurrection-fest']));
    const onSelectEdition = vi.fn();
    showHome(undefined, onSelectEdition);
    fireEvent.click(screen.getByRole('button', { name: 'Explorar' }));
    fireEvent.change(getExplorer().getByRole('combobox', { name: 'País' }), { target: { value: 'ES' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tu festival' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Cambiar festival' }), { target: { value: 'resurrection-fest-2027' } });
    expect(window.localStorage.getItem('af_preferred_festival')).toBe('resurrection-fest');
    expect(onSelectEdition).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Explorar' }));
    expect((getExplorer().getByRole('combobox', { name: 'País' }) as HTMLSelectElement).value).toBe('ES');
    fireEvent.click(screen.getByRole('button', { name: 'Tu festival' }));
    const programme = within(screen.getByRole('region', { name: 'Tu festival' }));
    expect(programme.getByRole('button', { name: /^Resurrection Fest 2027\./ })).toBeTruthy();
  });

  it('usa el anuncio oficial y el cartel interno del Resu sin inventar horarios', () => {
    const onSelectEdition = vi.fn();
    window.localStorage.setItem('af_followed_festivals', JSON.stringify(['resurrection-fest']));
    showHome([{ ...resu, days: [] }], onSelectEdition);
    const programme = within(screen.getByRole('region', { name: 'Tu festival' }));
    const announcement = programme.getByRole('link', { name: '72 artistas en el primer anuncio' });
    expect(announcement.getAttribute('href')).toMatch(/^https:\/\/www.resurrectionfest.es\//);
    expect(programme.queryByRole('link', { name: 'Novedades' })).toBeNull();
    expect(programme.queryByRole('button', { name: 'Ver cartel' })).toBeNull();
    expect(programme.getByText('Horarios no disponibles en AgendaFest')).toBeTruthy();
    fireEvent.click(programme.getByRole('button', { name: /^Resurrection Fest 2027.*Ver festival/ }));
    expect(onSelectEdition).toHaveBeenLastCalledWith('resurrection-fest-2027');
    expect(window.localStorage.getItem('af_resurrection-fest-2027_open_lineup')).toBeNull();
  });

  it('mantiene visibles las novedades oficiales de Roadburn cuando no hay conexión', () => {
    const onSelectEdition = vi.fn();
    window.localStorage.setItem('af_followed_festivals', JSON.stringify(['roadburn']));
    window.localStorage.setItem('af_roadburn_2027_feed', JSON.stringify({
      version: 1, edition: 'roadburn-2027', checkedAt: '2026-12-07T08:37:00Z',
      announcements: [{ title: 'NØ MAN joins the line-up', url: 'https://roadburn.com/no-man-joins-the-line-up' }],
    }));
    showHome([{ ...roadburn, days: [] }], onSelectEdition);
    const programme = within(screen.getByRole('region', { name: 'Tu festival' }));
    expect(programme.queryByRole('link', { name: 'Ver cartel' })).toBeNull();
    expect(programme.getByRole('link', { name: 'NØ MAN joins the line-up' })).toBeTruthy();
    expect(programme.queryByRole('button', { name: 'Novedades' })).toBeNull();
    fireEvent.click(programme.getByRole('button', { name: /^Roadburn 2027.*Ver festival/ }));
    expect(onSelectEdition).toHaveBeenLastCalledWith('roadburn-2027');
  });

  it('conserva el acceso directo a la ficha y a los favoritos de una agenda con horarios', () => {
    const edition = makeEdition('festival-prueba-2027', 'Festival de prueba', '2027-07-01', '2027-07-02');
    const onSelectEdition = vi.fn();
    window.localStorage.setItem('af_followed_festivals', JSON.stringify(['festival-prueba']));
    window.localStorage.setItem('af_festival-prueba-2027_favorites', JSON.stringify(['favorita']));
    showHome([edition], onSelectEdition);
    const programme = within(screen.getByRole('region', { name: 'Tu festival' }));
    fireEvent.click(programme.getByRole('button', { name: /^Festival de prueba.*Ver festival/ }));
    expect(window.localStorage.getItem('af_festival-prueba-2027_open_lineup')).toBeNull();
    fireEvent.click(programme.getByRole('button', { name: 'Mi agenda' }));
    expect(onSelectEdition).toHaveBeenLastCalledWith('festival-prueba-2027');
    expect(window.localStorage.getItem('af_festival-prueba-2027_open_agenda_favs')).toBe('true');
    expect(window.localStorage.getItem('af_festival-prueba-2027_favorites')).toBe('["favorita"]');
  });

  it('conserva el seguimiento al pasar a la siguiente edición', () => {
    window.localStorage.setItem('af_followed_editions', JSON.stringify([pastResu.config.edicionId]));
    showHome();
    expect(within(screen.getByRole('region', { name: 'Tu festival' })).getByRole('button', { name: /^Resurrection Fest 2027\./ })).toBeTruthy();
  });

  it('pagina 300 festivales y busca también entre los que todavía no se muestran', () => {
    showHome(Array.from({ length: 300 }, (_, index) =>
      makeEdition(`festival-${index}-2027`, `Festival ${index}`, '2027-06-01', '2027-06-03')));
    const explorer = getExplorer();
    expect(explorer.getByText('Festivales encontrados · 300')).toBeTruthy();
    expect(explorer.getAllByRole('listitem')).toHaveLength(12);
    fireEvent.click(explorer.getByRole('button', { name: 'Ver más festivales' }));
    expect(explorer.getAllByRole('listitem')).toHaveLength(24);
    fireEvent.change(explorer.getByRole('searchbox'), { target: { value: 'Festival 299' } });
    expect(explorer.getAllByRole('listitem')).toHaveLength(1);
    expect(explorer.getByRole('button', { name: /^Festival 299/ })).toBeTruthy();
  });

  it('lleva de la portada a los filtros y deja sitio a los resultados al buscar', () => {
    showHome();
    const explorer = getExplorer();
    const spotlight = explorer.getByRole('region', { name: 'Próximos festivales' });
    expect(within(spotlight).getByRole('button', { name: /^Roadburn 2027\./ })).toBeTruthy();
    fireEvent.click(explorer.getByRole('button', { name: 'Explorar festivales' }));
    expect(document.activeElement).toBe(explorer.getByRole('combobox', { name: 'País' }));
    const search = explorer.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'Evanescence' } });
    expect(explorer.queryByRole('region', { name: 'Próximos festivales' })).toBeNull();
    expect(explorer.getAllByRole('listitem')).toHaveLength(1);
    expect(explorer.getByRole('button', { name: /^Resurrection Fest 2027 / })).toBeTruthy();
    fireEvent.change(search, { target: { value: '' } });
    expect(explorer.getByRole('region', { name: 'Próximos festivales' })).toBeTruthy();
  });

  it('permite seguir un festival desde su cartel sin abrir la ficha', () => {
    const onSelectEdition = vi.fn();
    showHome(undefined, onSelectEdition);
    const spotlight = within(screen.getByRole('region', { name: 'Próximos festivales' }));
    const follow = spotlight.getByRole('button', { name: 'Añadir a mis festivales: Resurrection Fest 2027' });
    expect(follow.classList.contains('af-spotlight-follow')).toBe(true);
    expect(follow.parentElement?.querySelector('.af-spotlight-art')).toBeTruthy();
    fireEvent.click(follow);
    expect(onSelectEdition).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('af_preferred_festival')).toBe('resurrection-fest');
  });
});

describe('Próximos festivales', () => {
  const dialogPrototype = window.HTMLDialogElement.prototype;
  const dialogPolyfills = {
    showModal(this: HTMLDialogElement) { this.open = true; },
    close(this: HTMLDialogElement) { this.open = false; },
  };
  const polyfilledMethods = (Object.keys(dialogPolyfills) as (keyof typeof dialogPolyfills)[])
    .filter(method => typeof dialogPrototype[method] !== 'function');
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 4, 12, 0, 0));
    window.localStorage.clear();
    // jsdom does not implement native modal dialogs.
    for (const method of polyfilledMethods) {
      Object.defineProperty(dialogPrototype, method, { configurable: true, value: dialogPolyfills[method] });
    }
  });

  afterEach(() => {
    cleanup();
    for (const method of polyfilledMethods) Reflect.deleteProperty(dialogPrototype, method);
    vi.useRealTimers();
  });

  it('muestra carteles vigentes en Ver todos, excluye finalizados y permite abrir una ficha', () => {
    const festivalEditions = [
      makeEdition('festival-finalizado-2026', 'Festival finalizado', '2026-07-01', '2026-07-03'),
      makeEdition('festival-en-curso-2026', 'Festival en curso', '2026-08-03', '2026-08-05'),
      makeEdition('roadburn-2027', 'Roadburn 2027', '2027-04-15', '2027-04-18'),
      makeEdition('festival-proximo-b-2026', 'Festival próximo B', '2026-09-10', '2026-09-11'),
    ];

    const selectEdition = vi.fn();
    render(
      <GlobalHome
        editions={festivalEditions}
        onSelectEdition={selectEdition}
        language="es"
        onChangeLanguage={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));

    const dialog = screen.getByRole('dialog', { name: 'Próximos festivales' });
    expect(within(dialog).getByText('Festival en curso')).toBeTruthy();
    expect(within(dialog).getByText('Roadburn 2027')).toBeTruthy();
    expect(within(dialog).getByText('Festival próximo B')).toBeTruthy();
    expect(within(dialog).queryByText('Festival finalizado')).toBeNull();
    const roadburn = within(dialog).getByRole('button', { name: /^Roadburn 2027\./ });
    expect(roadburn.querySelector('img')?.getAttribute('src')).toMatch(/roadburn\.com/);
    expect(roadburn.querySelector('img')?.getAttribute('loading')).toBe('lazy');
    fireEvent.click(roadburn);
    expect(selectEdition).toHaveBeenCalledWith('roadburn-2027');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('permite cerrar la lista de carteles sin abrir una ficha', () => {
    const selectEdition = vi.fn();
    render(<GlobalHome editions={[makeEdition('roadburn-2027', 'Roadburn 2027', '2027-04-15', '2027-04-18')]}
      onSelectEdition={selectEdition} language="es" onChangeLanguage={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(selectEdition).not.toHaveBeenCalled();
  });

  it('presenta hasta seis festivales vigentes o futuros, en orden de fecha', () => {
    const festivalEditions = [
      makeEdition('festival-finalizado-2026', 'Festival finalizado', '2026-07-01', '2026-07-03'),
      makeEdition('festival-proximo-b-2026', 'Festival próximo B', '2026-09-10', '2026-09-11'),
      makeEdition('festival-proximo-a-2026', 'Festival próximo A', '2026-08-10', '2026-08-11'),
      makeEdition('festival-proximo-c-2026', 'Festival próximo C', '2026-10-10', '2026-10-11'),
      makeEdition('festival-proximo-d-2026', 'Festival próximo D', '2026-11-10', '2026-11-11'),
      makeEdition('festival-proximo-e-2026', 'Festival próximo E', '2026-12-10', '2026-12-11'),
      makeEdition('festival-proximo-f-2027', 'Festival próximo F', '2027-01-10', '2027-01-11'),
      makeEdition('festival-proximo-g-2027', 'Festival próximo G', '2027-02-10', '2027-02-11'),
    ];

    render(
      <GlobalHome
        editions={festivalEditions}
        onSelectEdition={vi.fn()}
        language="es"
        onChangeLanguage={vi.fn()}
      />,
    );

    const upcomingSection = document.getElementById('upcoming-festivals-section');
    expect(upcomingSection).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Próximos festivales' })).toBeTruthy();
    expect(within(upcomingSection!).getAllByRole('article').map(article =>
      within(article).getByRole('button', { name: /^Festival próximo/ }).textContent,
    )).toEqual(['A', 'B', 'C', 'D', 'E', 'F'].map(letter => expect.stringMatching(new RegExp(`^Festival próximo ${letter}`))));
    expect(within(upcomingSection!).queryByRole('button', { name: /^Festival finalizado\./ })).toBeNull();
  });

  it('presenta los dos estados vacíos con un mismo componente y sus acciones propias', () => {
    render(<GlobalHome editions={[makeEdition('prueba-2027', 'Prueba', '2027-04-15', '2027-04-18')]} onSelectEdition={vi.fn()} language="es" onChangeLanguage={vi.fn()} />);
    const festivals = document.getElementById('my-festivals-section')!;
    const bands = screen.getByRole('region', { name: 'Mis bandas' });
    expect(festivals.querySelector('.af-home-saved-empty')).toBeTruthy();
    expect(bands.querySelector('.af-home-saved-empty')).toBeTruthy();
    expect(within(festivals).getByRole('button', { name: 'Ver próximos festivales' })).toBeTruthy();
    expect(within(bands).getByRole('button', { name: 'Explorar bandas' })).toBeTruthy();
  });

  it('ofrece seis carteles guardados y conserva la historia en Explorar sin un carrusel de finalizados', () => {
    const saved = Array.from({ length: 7 }, (_, index) =>
      makeEdition(`guardado-${index}-2027`, `Guardado ${index}`, '2027-04-15', '2027-04-18'));
    const past = Array.from({ length: 7 }, (_, index) =>
      makeEdition(`pasado-${index}-2026`, `Pasado ${index}`, '2026-07-01', '2026-07-04'));
    window.localStorage.setItem('af_followed_festivals', JSON.stringify(saved.map(edition => edition.config.festivalId)));
    render(<GlobalHome editions={[...saved, ...past]} onSelectEdition={vi.fn()} language="es" onChangeLanguage={vi.fn()} />);
    const section = within(document.getElementById('my-festivals-section')!);
    expect(section.getAllByRole('article')).toHaveLength(6);
    expect(document.getElementById('my-festivals-section')?.querySelector('.af-spotlight-grid')).toBeTruthy();
    fireEvent.click(section.getByRole('button', { name: 'Ver todos' }));
    const list = within(screen.getByRole('dialog', { name: 'Mis festivales' }));
    expect(list.getAllByRole('listitem')).toHaveLength(7);
    fireEvent.click(list.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('heading', { name: 'Festivales finalizados' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Mis bandas' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Explorar', exact: true }));
    const explorer = within(screen.getByRole('region', { name: 'Explorar festivales' }));
    fireEvent.click(explorer.getByRole('checkbox', { name: 'Incluir finalizados' }));
    fireEvent.change(explorer.getByRole('searchbox'), { target: { value: 'Pasado 0' } });
    expect(explorer.getByRole('button', { name: /^Pasado 0/ })).toBeTruthy();
  });

  it('oculta Ver todos en Mis festivales cuando solo hay festivales finalizados guardados', () => {
    const festivalEditions = [
      makeEdition('festival-finalizado-a-2026', 'Festival finalizado A', '2026-07-01', '2026-07-03'),
      makeEdition('festival-finalizado-b-2026', 'Festival finalizado B', '2026-07-05', '2026-07-07'),
      makeEdition('festival-finalizado-c-2026', 'Festival finalizado C', '2026-07-10', '2026-07-12'),
    ];
    window.localStorage.setItem(
      'af_followed_editions',
      JSON.stringify(festivalEditions.map((edition) => edition.config.edicionId)),
    );

    render(
      <GlobalHome
        editions={festivalEditions}
        onSelectEdition={vi.fn()}
        language="es"
        onChangeLanguage={vi.fn()}
      />,
    );

    const myFestivalsSection = document.getElementById('my-festivals-section');
    expect(myFestivalsSection).not.toBeNull();
    expect(within(myFestivalsSection!).queryByRole('button', { name: 'Ver todos' })).toBeNull();
  });
});
