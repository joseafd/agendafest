import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnnouncedBandDetail } from '../../src/components/AnnouncedBandDetail';
import { GlobalHome } from '../../src/components/GlobalHome';
import { resurrection2027 } from '../../src/data/resurrection2027';
import { getResurrectionArtists } from '../../src/services/resurrectionLineup';
import { catalogEdition } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';
import { followedBandsKey } from '../../src/services/bandFollowing';

const graspopId = 'graspop-2027';
const calvaUrl = 'https://www.graspop.be/en/bands/calva-louise';
const resuCalva = getResurrectionArtists().find(artist => artist.name === 'CALVA LOUISE')!;
const graspop: CatalogEntry = {
  id: graspopId, festivalId: 'graspop', name: 'Graspop Metal Meeting',
  startDate: '2027-06-17', endDate: '2027-06-20', locality: 'Dessel', venue: '', country: 'BE', region: '', timezone: 'Europe/Brussels',
  genres: [], source: 'https://www.graspop.be/', lineup: 'https://www.graspop.be/en/line-up', evidence: { dates: '', location: '' },
  lineupWatch: {
    artists: [{ name: 'Calva Louise', url: calvaUrl }, { name: 'Cruce', url: 'https://www.graspop.be/en/bands/cruce' }],
    updates: [{ detectedOn: '2026-12-10', urls: [calvaUrl] }],
  },
};
const second: CatalogEntry = {
  ...graspop, id: 'segundo-2027', festivalId: 'segundo', name: 'Segundo Festival',
  lineupWatch: { artists: [{ name: 'Cruce', url: 'https://example.test/artist/cruce' }], updates: [] },
};
const openHome = () => render(<GlobalHome editions={[resurrection2027, catalogEdition(graspop), catalogEdition(second)]}
  catalog={[graspop, second]} onSelectEdition={vi.fn()} language="es" onChangeLanguage={vi.fn()} />);

describe('Mis bandas', () => {
  beforeEach(() => vi.setSystemTime(new Date(2026, 11, 11, 12, 0)));
  afterEach(() => vi.useRealTimers());

  it('abre Mis bandas y Explorar bandas directamente desde el menú principal', async () => {
    openHome();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mis bandas', exact: true }));
    expect(await screen.findByRole('heading', { name: 'Mis bandas' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver a Inicio' }));
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Explorar bandas', exact: true }));
    expect(await screen.findByRole('searchbox', { name: 'Buscar banda' })).toBeTruthy();
  });

  it('guarda una banda sin horarios y la reconoce desde otro festival, sin guardar una actuación', async () => {
    const ref = render(<AnnouncedBandDetail band={{ name: resuCalva.name, source: { type: 'announcement', url: resuCalva.source } }}
      festival="Resurrection Fest EG · 2027" editionId="resurrection-fest-2027" language="es" onClose={() => {}} />);
    const follow = await screen.findByRole('button', { name: 'Seguir banda' });
    expect(follow.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(follow);
    expect(await screen.findByRole('button', { name: 'Seguir banda', pressed: true })).toBeTruthy();
    expect(window.localStorage.getItem('af_resurrection-fest-2027_favorites')).toBeNull();
    ref.unmount();
    const other = render(<AnnouncedBandDetail band={{ name: 'Calva Louise', source: { type: 'artist', url: calvaUrl } }}
      festival="Graspop Metal Meeting · 2027" editionId={graspopId} language="es" onClose={() => {}} />);
    expect(await screen.findByRole('button', { name: 'Seguir banda', pressed: true })).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem(followedBandsKey) ?? '[]')).toHaveLength(1);
    other.unmount();
    openHome();
    const home = within(screen.getByRole('region', { name: 'Mis bandas' }));
    fireEvent.click(await home.findByRole('button', { name: /calva louise.*nueva confirmación.*graspop/i }));
    const dialog = within(screen.getByRole('dialog', { name: /calva louise/i }));
    expect(dialog.getByRole('button', { name: /^resurrection fest/i })).toBeTruthy();
    expect(dialog.getByRole('button', { name: /^graspop/i })).toBeTruthy();
    expect(dialog.queryByText(/escenario/i)).toBeNull();
  });

  it('mantiene separados los homónimos y combina búsqueda, festival y género no clasificado', async () => {
    openHome();
    fireEvent.click(within(screen.getByRole('region', { name: 'Mis bandas' })).getByRole('button', { name: 'Explorar bandas' }));
    expect(await screen.findByRole('heading', { name: 'Explorar bandas' })).toBeTruthy();
    const search = await screen.findByRole('searchbox', { name: 'Buscar banda' });
    expect(screen.getAllByRole('listitem')).toHaveLength(24);
    fireEvent.change(search, { target: { value: 'zzzzsincoincidencias' } });
    expect(screen.getByText('No hay bandas con estos filtros.').classList.contains('af-explorer-empty')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect((search as HTMLInputElement).value).toBe('');
    fireEvent.change(search, { target: { value: 'crucé' } });
    expect(screen.getAllByRole('button', { name: /^Cruce/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Con próximos festivales' }));
    fireEvent.click(screen.getByText('Filtros', { selector: 'summary' }));
    fireEvent.click(screen.getByText('Festival', { selector: '.af-band-filter > span' }).parentElement!.querySelector('summary')!);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Graspop Metal Meeting' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Segundo Festival' }));
    expect(screen.getAllByRole('button', { name: /^Cruce/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Segundo Festival' }));
    fireEvent.click(screen.getByRole('button', { name: 'Seguir banda: Cruce' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Seguir banda: Cruce' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Segundo Festival' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Graspop Metal Meeting' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cruce Segundo Festival' }));
    const panel = within(screen.getByRole('dialog', { name: 'Cruce' }));
    expect(panel.getByRole('button', { name: 'Seguir banda' }).getAttribute('aria-pressed')).toBe('false');
    expect(panel.queryByRole('button', { name: /Graspop/ })).toBeNull();
    fireEvent.click(panel.getByRole('button', { name: 'Volver a las bandas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mis bandas', exact: true }));
    expect(screen.getByRole('button', { name: 'Cruce Graspop Metal Meeting' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cruce Segundo Festival' })).toBeNull();
  });

  it('ofrece el país con un solo nombre aunque las fuentes lo escriban de formas distintas', async () => {
    openHome();
    fireEvent.click(within(screen.getByRole('region', { name: 'Mis bandas' })).getByRole('button', { name: 'Explorar bandas' }));
    fireEvent.click(await screen.findByText('Filtros', { selector: 'summary' }));
    fireEvent.click(screen.getByText('País de origen', { selector: '.af-band-filter > span' }).parentElement!.querySelector('summary')!);
    const countries = within(screen.getByRole('group', { name: 'País de origen' }));
    expect(countries.getAllByRole('checkbox', { name: 'Estados unidos', exact: true })).toHaveLength(1);
    expect(countries.queryByRole('checkbox', { name: 'EEUU', exact: true })).toBeNull();
    expect(countries.getByRole('checkbox', { name: 'Origen sin confirmar' })).toBeTruthy();
  });

  it('ofrece un solo filtro de género para grafías equivalentes y respeta los subgéneros distintos', async () => {
    const festival = { ...graspop, lineupWatch: { updates: [], artists: [
      { name: 'Banda con género A', url: 'https://www.graspop.be/en/bands/ejemplo-a', profile: { genre: 'NU-METAL, Death metal, Género de prueba tercero' } },
      { name: 'Banda con género B', url: 'https://www.graspop.be/en/bands/ejemplo-b', profile: { genre: 'Nu Metal' } },
      { name: 'Banda con género C', url: 'https://www.graspop.be/en/bands/ejemplo-c', profile: { genre: 'Nu-Metalcore' } },
    ] } };
    render(<GlobalHome editions={[catalogEdition(festival)]} catalog={[festival]}
      onSelectEdition={vi.fn()} language="es" onChangeLanguage={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Explorar bandas' }));
    fireEvent.click(await screen.findByText('Filtros', { selector: 'summary' }));
    fireEvent.click(screen.getByText('Género', { selector: '.af-band-filter > span' }).parentElement!.querySelector('summary')!);
    const genres = within(screen.getByRole('group', { name: 'Género' }));
    expect(genres.getAllByRole('checkbox', { name: 'Nu metal', exact: true })).toHaveLength(1);
    expect(genres.queryByRole('checkbox', { name: 'Nu-metal', exact: true })).toBeNull();
    expect(genres.queryByRole('checkbox', { name: 'Género de prueba tercero', exact: true })).toBeNull();
    fireEvent.click(genres.getByRole('checkbox', { name: 'Nu metal', exact: true }));
    expect(screen.getByRole('button', { name: /^Banda con género A / })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Banda con género B / })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Banda con género C / })).toBeNull();
    fireEvent.click(genres.getByRole('checkbox', { name: 'Nu metal', exact: true }));
    fireEvent.click(genres.getByRole('checkbox', { name: 'Death metal', exact: true }));
    expect(screen.getByRole('button', { name: /^Banda con género A / })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Banda con género B / })).toBeNull();
  });

  it('busca variantes de A.A. Williams, filtra por inicial y limpia todas las selecciones', async () => {
    openHome();
    fireEvent.click(within(screen.getByRole('region', { name: 'Mis bandas' })).getByRole('button', { name: 'Explorar bandas' }));
    const search = await screen.findByRole('searchbox', { name: 'Buscar banda' });
    fireEvent.change(search, { target: { value: 'AA WILLIAMS' } });
    expect(screen.getAllByRole('button', { name: /^A\.A\. Williams/i })).toHaveLength(1);
    const initials = within(screen.getByRole('group', { name: 'Filtrar por inicial' }));
    fireEvent.click(initials.getByRole('button', { name: 'C', exact: true }));
    expect(screen.queryByRole('button', { name: /^A\.A\. Williams/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect((search as HTMLInputElement).value).toBe('');
    expect(initials.getByRole('button', { name: 'Todos' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('limita el carrusel a seis y mantiene guardadas las bandas sin cartel actual', async () => {
    const saved = Array.from({ length: 8 }, (_, index) => ({
      reference: { kind: 'announced', editionId: 'otro-2027', name: `Banda ${index}`, url: `https://example.test/banda-${index}` },
      savedAt: index + 1,
    }));
    window.localStorage.setItem(followedBandsKey, JSON.stringify(saved));
    openHome();
    const home = within(screen.getByRole('region', { name: 'Mis bandas' }));
    expect((await home.findAllByRole('listitem')).map(li => li.querySelector('.af-my-band-card-name')?.textContent)).toEqual(['Banda 7', 'Banda 6', 'Banda 5', 'Banda 4', 'Banda 3', 'Banda 2']);
    const card = home.getAllByRole('listitem')[0];
    expect(card.querySelector('.af-artist-card-media')?.nextElementSibling?.textContent).toBe('Banda 7');
    expect(home.getAllByText('Sin próximas fechas en AgendaFest')).toHaveLength(6);
    fireEvent.click(home.getByRole('button', { name: 'Ver todas' }));
    expect(await screen.findByRole('heading', { name: 'Mis bandas' })).toBeTruthy();
    expect((await screen.findAllByRole('listitem')).map(li => li.querySelector('strong')?.textContent)).toEqual(saved.map(item => item.reference.name));
    expect(screen.getAllByText('Sin próximas fechas en AgendaFest')).toHaveLength(8);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Con próximos festivales' }));
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});

it('oculta las ediciones anteriores de la ficha sin eliminar las próximas ni el favorito', async () => {
  vi.setSystemTime(new Date(2026, 11, 11, 12, 0));
  try {
    const past: CatalogEntry = { ...graspop, id: 'graspop-2025', startDate: '2025-06-19', endDate: '2025-06-22' };
    render(<GlobalHome editions={[catalogEdition(graspop), catalogEdition(past)]} catalog={[graspop, past]}
      onSelectEdition={vi.fn()} language="es" onChangeLanguage={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Explorar bandas' }));
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar banda' }), { target: { value: 'Calva Louise' } });
    fireEvent.click(await screen.findByRole('button', { name: /^Calva Louise Graspop/i }));
    const dialog = within(screen.getByRole('dialog', { name: /Calva Louise/i }));
    expect(dialog.getByRole('button', { name: /^Graspop Metal Meeting · 2027/i })).toBeTruthy();
    expect(dialog.queryByText('Ediciones anteriores')).toBeNull();
    expect(dialog.queryByRole('button', { name: /^Graspop Metal Meeting · 2025/i })).toBeNull();
    const heart = dialog.getByRole('button', { name: 'Seguir banda' });
    expect(heart.closest('figure.af-band-detail-artwork.af-band-quick-card')).toBeTruthy();
    expect(heart.classList.contains('af-band-quick-follow')).toBe(true);
    expect(heart.closest('header')).toBeNull();
    fireEvent.click(heart);
    expect(heart.getAttribute('aria-pressed')).toBe('true');
  } finally { vi.useRealTimers(); }
});
