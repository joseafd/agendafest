import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FestivalPreviewLayout } from '../../src/components/FestivalPreviewLayout';
import { FestivalDashboard } from '../../src/components/FestivalDashboard';
import { ResurrectionPreview } from '../../src/components/ResurrectionPreview';
import { RoadburnPreview } from '../../src/components/RoadburnPreview';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { catalogEdition } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';
import seed from '../../src/data/festivalCatalogSeed.json';
import { wackenArtistUrl, wackenBandsUrl, wackenTicketsUrl } from '../../src/data/wackenIdentity.mjs';
import { resurrection2027 } from '../../src/data/resurrection2027';
import { agendaFestData } from '../../src/data/festivalData';
import { editionHeroVideo, editionTicketPage } from '../../src/data/festivalEditionPresentation';
import { festivalStartInstant } from '../../src/utils/festivalCountdown';
import type { FestivalEdition } from '../../src/data/festivalData';
import { AppShell } from '../../src/components/AppShell';
import type { Language } from '../../src/utils/translations';
import { artistOriginLabel, profileGenreLabels } from '../../src/utils/artistLabels';

const sections = ['Cartel', 'Line Up', 'Horarios', 'Novedades', 'Recinto', 'Histórico'];
const earlier: FestivalEdition = { ...resurrection2027, config: {
  ...resurrection2027.config, year: 2026, edicionId: 'resurrection-fest-2026',
  startDate: '2026-07-01', endDate: '2026-07-04',
} };

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({})));
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ['es', 'Horarios', 'Mi agenda', 'Apartados del festival', 'Navegación principal'],
  ['en', 'Schedule', 'My schedule', 'Festival sections', 'Main navigation'],
  ['fr', 'Horaires', 'Mon agenda', 'Rubriques du festival', 'Navigation principale'],
] as const)('distingue el programa oficial y la agenda personal en %s', (language: Language, programme, personal, festivalNav, shellNav) => {
  const navigate = vi.fn();
  render(<AppShell language={language} active="festivals" onNavigate={navigate}>
    <FestivalPreviewLayout config={resurrection2027.config} language={language} onBack={vi.fn()} />
  </AppShell>);
  const nav = within(screen.getByRole('navigation', { name: festivalNav }));
  const personalButton = within(screen.getByRole('navigation', { name: shellNav })).getByRole('button', { name: personal });
  expect(personalButton.textContent).toBe(personal);
  expect(nav.queryByRole('button', { name: personal })).toBeNull();
  fireEvent.click(nav.getByRole('button', { name: programme }));
  expect(nav.getByRole('button', { name: programme }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(personalButton);
  expect(navigate).toHaveBeenCalledWith('agenda');
});

it('reuses the Resurrection structure for Roadburn without hiding different artwork behind the same logo', () => {
  const back = vi.fn();
  const views = [<ResurrectionPreview language="es" onBack={back} />, <RoadburnPreview language="es" onBack={back} />];
  const { rerender } = render(views[0]);
  function layout() {
    const nav = within(screen.getByRole('navigation', { name: 'Apartados del festival' }));
    return nav.getAllByRole('button').map(button => button.textContent);
  }
  expect(layout()).toEqual(sections);
  expect(screen.getByRole('heading', { name: 'Resurrection Fest Estrella Galicia' })).toBeTruthy();
  rerender(views[1]);
  expect(layout()).toEqual(sections);
  expect(screen.getByRole('heading', { name: 'Roadburn Festival' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Entradas' }).getAttribute('href')).toBe('https://roadburn.com/tickets/');
});

it('keeps the previous edition link, shares the festival favorite and has no invented sale button', () => {
  localStorage.setItem('af_followed_editions', JSON.stringify([earlier.config.edicionId]));
  const open = vi.fn();
  render(<FestivalPreviewLayout config={resurrection2027.config} language="es" editions={[earlier]} onOpenEdition={open} onBack={vi.fn()} />);
  const heart = screen.getByRole('button', { name: 'Seguir festival' });
  expect(heart.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(heart);
  expect(JSON.parse(localStorage.getItem('af_followed_festivals')!)).toEqual([]);
  expect(screen.queryByRole('link', { name: 'Entradas' })).toBeNull();
  expect(editionTicketPage(earlier.config.edicionId)).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
  fireEvent.click(screen.getByRole('button', { name: /Resurrection Fest EG · / }));
  expect(open).toHaveBeenCalledWith(earlier.config.edicionId);
});

it('gives saved editions the same entry screen and retains an existing real venue map', () => {
  const view = { ...earlier, config: { ...earlier.config, mapa: 'mapa-resu.jpg' } };
  render(<FestivalDashboard editionId={view.config.edicionId} edition={view} language="es" onBackToSelector={vi.fn()} onChangeLanguage={vi.fn()} />);
  expect(within(screen.getByRole('navigation', { name: 'Apartados del festival' })).getAllByRole('button').map(b => b.textContent)).toEqual(sections);
  expect(screen.queryByText('Horarios no disponibles')).toBeNull();
  expect(screen.queryByText('Ilustración oficial')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Recinto' }));
  const map = screen.getByRole('img', { name: /Recinto · Resurrection/ });
  expect(map.getAttribute('src')).toContain('mapa-resu.jpg');
  fireEvent.error(map);
  expect(screen.getByText('Plano de esta edición no disponible en AgendaFest')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  expect(screen.getByRole('region', { name: 'Novedades' })).toBeTruthy();
});

it('opens the actual legacy line-up and agenda without replacing scheduled favorites', () => {
  const view = agendaFestData[earlier.config.edicionId];
  const day = view.days[0];
  const saved = day.acts[0].id;
  const key = `af_${view.config.edicionId}_favorites`;
  localStorage.setItem(key, JSON.stringify([saved]));
  localStorage.setItem(`af_${view.config.edicionId}_only_favorites`, 'true');
  const preview = render(<FestivalDashboard editionId={view.config.edicionId} edition={view} language="es"
    onBackToSelector={vi.fn()} onChangeLanguage={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  expect(preview.container.querySelector('.lineup-sticky-shell')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Volver a la ficha del festival' }));
  fireEvent.click(screen.getByRole('button', { name: 'Horarios' }));
  expect(screen.queryByRole('navigation', { name: 'Apartados del festival' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Ver bandas' })).toBeNull();
  expect(preview.container.querySelectorAll('.schedule-heading .lineup-header button')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: /cambiar idioma|instalación y ayuda|compartir favoritos/i })).toBeNull();
  const mode = (name: string) => screen.getByRole('button', { name });
  for (const name of ['Cronología', 'Lista']) {
    expect(mode(name).textContent).toBe('');
    expect(mode(name).querySelector('svg')).toBeTruthy();
    expect(mode(name).title).toBe(name);
  }
  expect(mode('Cronología').getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(mode('Lista'));
  expect(mode('Lista').getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByRole('button', { name: 'Tarjetas' })).toBeNull();
  expect(preview.container.querySelector('.af-hours')).toBeTruthy();
  const dayButtons = preview.container.querySelectorAll<HTMLButtonElement>('.lineup-day-tabs button');
  expect(screen.queryByRole('button', { name: /Mi selección|Horarios completos/ })).toBeNull();
  fireEvent.click(dayButtons[0]);
  for (const name of ['Lista', 'Cronología']) {
    fireEvent.click(mode(name));
    expect(preview.container.querySelector('.af-show[data-saved="true"]')).toBeTruthy();
    expect(preview.container.querySelector('.af-show[data-saved="false"]')).toBeTruthy();
  }
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([saved]);
});

it('counts down to the local start of the first calendar day, including summer time', () => {
  expect(festivalStartInstant('2027-06-30', 'Europe/Madrid')).toBe('2027-06-29T22:00:00.000Z');
  expect(festivalStartInstant('2027-06-30', 'Europe/London')).toBe('2027-06-29T23:00:00.000Z');
  expect(festivalStartInstant('2027-03-28', 'Europe/Paris')).toBe('2027-03-27T23:00:00.000Z');
  expect(festivalStartInstant('2027-02-31', 'Europe/Paris')).toBeUndefined();
  expect(festivalStartInstant('2027-06-30', 'Not/A_Timezone')).toBeUndefined();
});

it('associates the official background clip only with its own edition', () => {
  for (const festival of ['roadburn', 'hellfest', 'copenhell']) {
    expect(editionHeroVideo(`${festival}-2027`)).toContain(`${festival}-2027-hero`);
    expect(editionHeroVideo(`${festival}-2026`)).toBeUndefined();
  }
  expect(editionHeroVideo('graspop-metal-meeting-2027')).toBeUndefined();
  expect(editionHeroVideo('wacken-open-air-2027')).toBeUndefined();
});

const testCatalog: CatalogEntry[] = [
  ...seed.editions.map(entry => ({ ...entry, lineupWatch: {
    artists: [{ name: 'Banda de prueba', url: new URL('/artiste/prueba', entry.source).href }], updates: [],
  } })),
  { id: 'copenhell-2027', festivalId: 'copenhell', name: 'Copenhell', startDate: '2027-06-23', endDate: '2027-06-26', locality: 'Copenhagen', venue: 'Refshaleøen', country: 'DK', region: 'Hovedstaden', timezone: 'Europe/Copenhagen', genres: ['metal'],
    source: 'https://copenhell.dk/en/front-page/', lineup: 'https://copenhell.dk/program/', evidence: { dates: 'https://copenhell.dk/en/front-page/', location: 'https://copenhell.dk/en/practical-information/' },
    lineupWatch: { artists: [{ name: 'Banda de prueba', url: 'https://copenhell.dk/artist/prueba' }], updates: [] } },
  { id: 'wacken-open-air-2027', festivalId: 'wacken-open-air', name: 'Wacken Open Air', startDate: '2027-07-28', endDate: '2027-07-31', locality: 'Wacken', venue: '', country: 'DE', region: 'Schleswig-Holstein', timezone: 'Europe/Berlin', genres: ['metal'],
    source: wackenTicketsUrl, lineup: wackenBandsUrl, evidence: { dates: wackenTicketsUrl, location: wackenTicketsUrl },
    lineupWatch: { artists: [{ name: 'Banda de prueba', url: wackenArtistUrl('prueba') }], updates: [] } },
];

it.each(['resurrection-fest-2027', 'roadburn-2027', 'hellfest-2027', 'graspop-metal-meeting-2027', 'copenhell-2027', 'wacken-open-air-2027'])(
  'usa los seis apartados y la misma cabecera de Bandas en %s', async editionId => {
    const back = vi.fn();
    const entry = testCatalog.find(edition => edition.id === editionId);
    const isResu = editionId === 'resurrection-fest-2027';
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ version: 1, edition: 'roadburn-2027', checkedAt: '2026-12-17T10:00:00Z',
      announcements: [{ title: 'Noticia de prueba', url: 'https://roadburn.com/noticia/' }], artists: [{ title: 'Banda de prueba', url: 'https://roadburn.com/band/prueba/' }] })));
    render(entry ? <CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={back} /> :
      isResu ? <ResurrectionPreview language="es" onBack={back} editions={[earlier]} onOpenEdition={vi.fn()} /> : <RoadburnPreview language="es" onBack={back} />);
    const nav = within(screen.getByRole('navigation', { name: 'Apartados del festival' }));
    expect(nav.getAllByRole('button').map(button => button.textContent)).toEqual(sections);
    expect(screen.queryByText('Horarios no disponibles')).toBeNull();
    expect(screen.queryByText('Ilustración oficial')).toBeNull();
    const poster = screen.getByRole('button', { name: /Ampliar (cartel|imagen)/ });
    fireEvent.click(poster);
    expect(within(screen.getByRole('dialog')).queryByRole('link')).toBeNull();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Volver al cartel' }));

    fireEvent.click(nav.getByRole('button', { name: 'Line Up' }));
    const title = isResu ? '72 bandas anunciadas' : '1 banda anunciada';
    const region = await screen.findByRole('region', { name: title });
    const bands = within(region);
    expect(bands.getAllByRole('heading')).toHaveLength(1);
    expect(bands.queryByRole('link')).toBeNull();
    expect(bands.getByRole('button', { name: 'Cuadrícula' }).getAttribute('aria-pressed')).toBe('true');
    expect(bands.getByRole('list').getAttribute('data-layout')).toBe('grid');
    fireEvent.click(bands.getByRole('button', { name: 'Lista' }));
    fireEvent.change(bands.getByRole('searchbox', { name: 'Buscar banda' }), { target: { value: isResu ? 'evanescence' : 'prueba' } });
    expect(bands.getByRole('list').getAttribute('data-layout')).toBe('list');
    expect(bands.getAllByRole('listitem')).toHaveLength(1);

    fireEvent.click(nav.getByRole('button', { name: 'Horarios' }));
    const agenda = within(screen.getByRole('region', { name: 'Horarios no disponibles' }));
    expect(agenda.queryByRole('list')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Guardar en Mi agenda:/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Mi selección|Horarios completos/ })).toBeNull();
    fireEvent.click(nav.getByRole('button', { name: 'Line Up' }));
    expect(within(screen.getByRole('region', { name: title })).getByRole('list').getAttribute('data-layout')).toBe('list');
    expect(within(screen.getByRole('region', { name: title })).getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(nav.getByRole('button', { name: 'Novedades' }));
    expect(screen.getByRole('region', { name: 'Novedades' })).toBeTruthy();
    fireEvent.click(nav.getByRole('button', { name: 'Recinto' }));
    const venue = within(screen.getByRole('region', { name: 'Recinto' }));
    expect(venue.getByText(editionId === 'graspop-metal-meeting-2027' ? 'Plano interior del recinto aún no disponible' : 'Plano de esta edición no disponible en AgendaFest')).toBeTruthy();
    expect(venue.getAllByRole('link').length).toBeGreaterThan(0);
    fireEvent.click(nav.getByRole('button', { name: 'Histórico' }));
    const history = within(screen.getByRole('region', { name: 'Histórico' }));
    if (isResu) expect(history.getByRole('button', { name: /Resurrection Fest EG/ })).toBeTruthy();
    else expect(history.getByText('No hay ediciones anteriores guardadas.')).toBeTruthy();
  });

it('aplica la plantilla simplificada a cualquier festival futuro sin configuración especial', () => {
  const config = { ...resurrection2027.config, festivalId: 'festival-nuevo', edicionId: 'festival-nuevo-2028', festivalName: 'Festival nuevo', visibleName: 'Festival nuevo', year: 2028,
    startDate: '2028-07-04', endDate: '2028-07-06', cartel: 'cartel-nuevo.jpg' };
  const openSection = vi.fn(() => false);
  render(<FestivalPreviewLayout config={config} language="es" onBack={vi.fn()} onOpenSection={openSection} />);
  const nav = within(screen.getByRole('navigation', { name: 'Apartados del festival' }));
  expect(nav.getAllByRole('button').map(button => button.textContent)).toEqual(sections);
  expect(screen.queryByText('Horarios no disponibles')).toBeNull();
  expect(screen.getByRole('img', { name: 'Cartel oficial · Festival nuevo 2028' }).getAttribute('src')).toContain('cartel-nuevo.jpg');
  fireEvent.click(nav.getByRole('button', { name: 'Recinto' }));
  expect(openSection).not.toHaveBeenCalled();
  fireEvent.click(nav.getByRole('button', { name: 'Horarios' }));
  expect(openSection).toHaveBeenCalledWith('agenda');
  expect(within(screen.getByRole('region', { name: 'Horarios no disponibles' })).queryByRole('button')).toBeNull();
});


it('diferencia la información del recinto de las entradas de Wacken', () => {
  const entry = testCatalog.find(edition => edition.id === 'wacken-open-air-2027')!;
  render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
  expect(screen.getByRole('link', { name: 'Entradas' }).getAttribute('href')).toBe(wackenTicketsUrl);
  fireEvent.click(screen.getByRole('button', { name: 'Recinto' }));
  const venue = within(screen.getByRole('region', { name: 'Recinto' }));
  expect(venue.getByRole('link', { name: 'Información oficial del recinto' }).getAttribute('href')).toBe('https://www.wacken.com/en/info/festival-abc-1/');
  expect(venue.getByRole('link', { name: 'Web oficial' }).getAttribute('href')).toBe('https://www.wacken.com/en/');
  expect(venue.getAllByRole('link').some(link => link.getAttribute('href') === wackenTicketsUrl)).toBe(false);
});

it('Karmøygeddon no hereda el plano genérico del Resu', () => {
  const view = agendaFestData['karm-ygeddon-metal-festival-2027'];
  expect(view.config.mapa).toBe('');
  render(<FestivalDashboard editionId={view.config.edicionId} edition={view} language="es" onBackToSelector={vi.fn()} onChangeLanguage={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', {name:'Recinto'}));
  expect(screen.getByText('Plano de esta edición no disponible en AgendaFest')).toBeTruthy();
  expect(screen.queryByRole('img', {name:/Recinto/})).toBeNull();
});

it('en Safari del iPhone explica la instalación en vez de atribuir un bloqueo', async () => {
  const view = agendaFestData['karm-ygeddon-metal-festival-2027'];
  const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS like Mac OS X)');
  try {
    render(<FestivalDashboard editionId={view.config.edicionId} edition={view} language="es" onBackToSelector={vi.fn()} onChangeLanguage={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', {name:'Horarios'}));
    fireEvent.click(screen.getByRole('button', {name:/filtros/i}));
    const panel = within(await screen.findByRole('dialog'));
    expect(panel.getByText(/Añadir a pantalla de inicio/)).toBeTruthy();
    expect(panel.getByText('Avisos con el móvil bloqueado')).toBeTruthy();
    expect(panel.getByRole('button', {name:'Ocultar escenario Ovenpaa'})).toBeTruthy();
    expect(panel.queryByText(/Permiso bloqueado/)).toBeNull();
    expect(panel.getByRole('checkbox', {name:'Avisarme 15 min antes'}).hasAttribute('disabled')).toBe(true);
    fireEvent.click(panel.getByRole('button', {name:'Guardar'}));
    expect(screen.queryByRole('dialog')).toBeNull();
  } finally { agent.mockRestore(); }
});

it('separa países y estilos al filtrar y conserva los filtros de versiones anteriores', async () => {
  const view = agendaFestData['karm-ygeddon-metal-festival-2027'];
  const id = view.config.edicionId;
  localStorage.setItem('af_' + id + '_selected_countries', JSON.stringify(['Noruega / Suecia']));
  localStorage.setItem('af_' + id + '_selected_genres', JSON.stringify(['Black metal, Viking metal']));
  const {container} = render(<FestivalDashboard editionId={id} edition={view}
    language="es" onBackToSelector={vi.fn()} onChangeLanguage={vi.fn()} />);
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  click('Horarios');
  click('Lista');
  click(/filtros/i);
  const panel = within(await screen.findByRole('dialog'));
  expect(panel.queryByText(/Guía de instalación/i)).toBeNull();
  fireEvent.click(panel.getByText(/Países de origen/i));
  fireEvent.click(panel.getByText(/Estilos \/ Géneros/i));
  expect(panel.getByText('Francia')).toBeTruthy();
  expect(panel.getByText('Reino Unido')).toBeTruthy();
  expect(panel.queryByText(/FRANCE|Noruega \/ Suecia|Black metal,/)).toBeNull();
  for (const name of ['Noruega', 'Suecia', 'Black metal', 'Viking metal']) {
    expect(panel.getByRole('button', {name}).getAttribute('aria-pressed')).toBe('true');
  }
  click('Noruega');
  click('Black metal');
  click('Guardar');
  expect(container.querySelector('.af-hours')?.textContent).toContain('BLOOD FIRE DEATH');
  expect(container.querySelector('.af-hours')?.textContent).not.toContain('BLODØRN');
  expect(JSON.parse(localStorage.getItem('af_' + id + '_selected_countries')!)).toEqual(['SE']);
  expect(JSON.parse(localStorage.getItem('af_' + id + '_selected_genres')!)).toEqual(['viking metal']);
});

it('traduce orígenes y limita los estilos después de normalizar y eliminar duplicados', () => {
  expect(artistOriginLabel('FRANCE / UK', 'es')).toBe('Francia · Reino Unido');
  expect(artistOriginLabel('Espa��a', 'en')).toBe('Spain');
  expect(artistOriginLabel('Túnez', 'fr')).toBe('Tunisie');
  expect(profileGenreLabels('Metalcore/Electronic')).toEqual(['metalcore', 'electrónica']);
  expect(profileGenreLabels('Metalcore, Metal-core, Thrash metal, Folk')).toEqual(['metalcore', 'thrash metal']);
});

it('Karmøygeddon permite cancelar, mantener o sustituir un solape de cinco minutos y recuperar el plan', () => {
  const view = agendaFestData['karm-ygeddon-metal-festival-2027'];
  const open = () => render(<FestivalDashboard editionId={view.config.edicionId} edition={view}
    language="es" onBackToSelector={vi.fn()} onChangeLanguage={vi.fn()} />);
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', {name}));
  const first = open();
  click('Horarios');
  click(/^Guardar en Mi agenda: Sylosis · 22:05/i);
  const addFury = /^Guardar en Mi agenda: Fury · 23:05/i;
  const removeFury = /^Quitar de Mi agenda: Fury · 23:05/i;
  const removeSylosis = /^Quitar de Mi agenda: Sylosis · 22:05/i;
  click(addFury);
  expect(within(screen.getByRole('dialog')).getByText('5 minutos de solape')).toBeTruthy();
  click('Cancelar');
  expect(screen.getByRole('button',{name:removeSylosis})).toBeTruthy();
  click(addFury);
  click('Mantener todas');
  expect(screen.getByRole('button',{name:removeSylosis})).toBeTruthy();
  click(removeFury);
  click(addFury);
  click('Sustituir las bandas en conflicto');
  first.unmount();
  open();
  click('Horarios');
  expect(screen.getByRole('button',{name:removeFury})).toBeTruthy();
  expect(screen.getByRole('button',{name:/^Guardar en Mi agenda: Sylosis · 22:05/i})).toBeTruthy();
});

it('distingue la jornada de todos los días sin superponer fechas en Cronología', () => {
  const view = agendaFestData['karm-ygeddon-metal-festival-2027'];
  const { container } = render(<FestivalDashboard editionId={view.config.edicionId} edition={view}
    language="es" onBackToSelector={vi.fn()} onChangeLanguage={vi.fn()} />);
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  click('Horarios');
  click(/^Buscar banda/);
  click(/^Vie/i);
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'sylosis' } });
  expect(screen.getByRole('status').textContent).toContain('Resultados · 0');
  click('Todos');
  expect(screen.getByRole('status').textContent).toContain('Resultados · 1');
  expect(screen.getByRole('heading', { name: view.days[0].dayLabel })).toBeTruthy();
  expect(container.querySelector('.af-timeline')).toBeNull();
  expect(container.querySelector('.af-hours')?.textContent).toContain('SYLOSIS');
  fireEvent.change(input, { target: { value: '' } });
  expect(container.querySelectorAll('.af-hours section')).toHaveLength(view.days.length);
  click(/^Jue/i);
  expect(container.querySelector('.af-timeline')).toBeTruthy();
  click('Todos');
  click('Cerrar búsqueda');
  expect(container.querySelector('.af-timeline')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Todos' })).toBeNull();
});
