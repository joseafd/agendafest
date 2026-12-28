import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../../src/App';
import reviewedProfiles from '../../src/data/testPilots2027Profiles.json';
import directoryRaw from '../../src/data/artistProfiles.json';
import { indexArtistDirectory } from '../../src/services/artistDirectory';
import type { ArtistRecord } from '../../src/services/artistDirectory';
import { withReviewIdentityLinks } from '../../src/data/reviewArtistIdentity';
import catalogSeed from '../../src/data/festivalCatalogSeed.json';
import { testPilots2027 } from '../../src/data/testPilots2027';
import { FestivalPosterContext } from '../../src/data/festivalArtwork';
import { FestivalPosterArtwork } from '../../src/components/FestivalPosterArtwork';
import { FestivalArtwork } from '../../src/components/FestivalArtwork';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { PersonalAgenda } from '../../src/components/PersonalPillars';
import { catalogEdition, getCatalogArtists, readFestivalCatalog } from '../../src/services/festivalCatalog';
import { readAnnouncedAgenda, toggleAgendaAppearance } from '../../src/services/agendaSelections';


const [rockImperium, alcatraz] = testPilots2027.catalog;

it('conserva los 33 nombres de Rock Imperium, cuatro dias y ninguna hora o escenario inventado', () => {
  const validated = readFestivalCatalog({ version: 1, editions: [rockImperium, alcatraz] });
  expect(validated).not.toBeNull();
  const artists = getCatalogArtists(validated![0])!;
  expect(artists).toHaveLength(33);
  expect(new Set(artists.map(artist => artist.name)).size).toBe(33);
  expect([1, 2, 3, 4].map(day => artists.filter(artist => artist.programme?.date === '2027-07-0' + day).length)).toEqual([4, 10, 10, 9]);
  expect(artists.every(artist => artist.sourceType === 'announcement' && artist.programme &&
    !('stage' in artist.programme) && !('start' in artist.programme) && !('end' in artist.programme))).toBe(true);
  expect(catalogEdition(rockImperium).days.flatMap(day => day.acts)).toHaveLength(0);
});

it('permite filtrar Rock Imperium por dia sin atribuir escenarios', () => {
  render(<CatalogFestivalPreview entry={rockImperium} config={catalogEdition(rockImperium).config} language="es" onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Horarios' }));
  expect(screen.getByText('Horarios no disponibles')).toBeTruthy();
  expect(screen.queryByRole('list')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  const panel = within(screen.getByRole('region', { name: 'Programación por días' }));
  fireEvent.click(panel.getByRole('button', { name: 'sábado, 3 de julio' }));
  expect(panel.getByRole('button', { name: /^Bruce Dickinson/i })).toBeTruthy();
  expect(panel.queryByRole('button', { name: /Evanescence/i })).toBeNull();
  expect(panel.queryByRole('navigation', { name: 'Escenario' })).toBeNull();
});

it('mantiene selecciones distintas de un cartel compartido, sin enlaces horarios automaticos', () => {
  const artists = getCatalogArtists(rockImperium)!;
  for (const name of ['Bruce Dickinson', 'Evanescence']) {
    const artist = artists.find(item => item.name === name)!;
    toggleAgendaAppearance({ ...artist, editionId: rockImperium.id, festival: rockImperium.name });
  }
  expect(readAnnouncedAgenda()).toHaveLength(2);
  expect(readAnnouncedAgenda().every(item => !item.link && !item.stage)).toBe(true);
  expect(localStorage.getItem('af_' + rockImperium.id + '_favorites')).toBeNull();
});

it('rechaza una fuente de cartel no autorizada para Rock Imperium sin invalidar Alcatraz', () => {
  const invalid = { ...rockImperium, posterLineup: { ...rockImperium.posterLineup!, source: 'https://example.com/poster.jpg' } };
  const validated = readFestivalCatalog({ version: 1, editions: [invalid, alcatraz] });
  expect(validated).not.toBeNull();
  expect(getCatalogArtists(validated![0])).toBeUndefined();
  expect(getCatalogArtists(validated![1])).toHaveLength(120);
});

it('valida los 120 artistas de Alcatraz, sus URLs oficiales, cuatro días y cuatro escenarios sin horas', () => {
  const validated = readFestivalCatalog({ version: 1, editions: [rockImperium, alcatraz] });
  expect(validated).not.toBeNull();
  const artists = getCatalogArtists(validated![1])!;
  expect(artists).toHaveLength(120);
  expect(new Set(artists.map(artist => artist.url)).size).toBe(120);
  // Every source is the actual individual official URL, not a search-result annotation.
  expect(artists.every(artist => /^https:\/\/www\.alcatraz\.be\/en\/bands\/[a-z0-9'&-]+$/.test(artist.url))).toBe(true);
  for (const [name, slug] of [
    ["MASTER'S HAMMER", "master's-hammer"],
    ["BACHT'N DE VULLE MOANE", "bacht'n-de-vulle-moane"],
    ["UNCLE ACID & THE DEADBEATS", "uncle-acid-&-the-deadbeats"],
  ]) expect(artists.find(artist => artist.name === name)?.url).toBe('https://www.alcatraz.be/en/bands/' + slug);
  expect([5, 6, 7, 8].map(day => artists.filter(artist => artist.programme?.date === '2027-08-0' + day).length)).toEqual([14, 35, 36, 35]);
  expect(new Set(artists.map(artist => artist.programme?.stage)).size).toBe(4);
  expect(artists.every(artist => artist.profile?.country && artist.profile?.genre && artist.profile?.imageUrl)).toBe(true);
  expect(artists.filter(artist => artist.profile?.youtubeUrl)).toHaveLength(119);
  expect(artists.find(artist => artist.name === 'EUROPE')?.profile).toMatchObject({
    country: 'Sweden', genre: 'HARD ROCK', imageUrl: 'https://www.alcatraz.be/img/bands/europe.jpg',
    youtubeUrl: 'https://www.youtube.com/watch?v=p-IOsjOJpnA',
  });
  expect(artists.every(artist => artist.programme && !('start' in artist.programme) && !('end' in artist.programme))).toBe(true);
  expect(catalogEdition(alcatraz).days.flatMap(day => day.acts)).toHaveLength(0);
});

it('permite explorar el día y escenario confirmado de Alcatraz sin crear horarios', () => {
  render(<CatalogFestivalPreview entry={alcatraz} config={catalogEdition(alcatraz).config} language="es" onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Horarios' }));
  expect(screen.getByText('Horarios no disponibles')).toBeTruthy();
  expect(screen.queryByRole('list')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Line Up' }));
  const panel = within(screen.getByRole('region', { name: 'Programación por días' }));
  fireEvent.click(panel.getByRole('button', { name: 'sábado, 7 de agosto' }));
  fireEvent.click(within(panel.getByRole('navigation', { name: 'Escenario' })).getByRole('button', { name: 'Prison' }));
  expect(panel.getByRole('button', { name: /THE CULT.*prison/i })).toBeTruthy();
  expect(panel.queryByRole('button', { name: /EUROPE.*prison/i })).toBeNull();
});

it('guarda una aparición real de Alcatraz sin certificar solapes ni inventar un Act', () => {
  const artist = getCatalogArtists(alcatraz)!.find(item => item.name === 'EUROPE')!;
  toggleAgendaAppearance({ ...artist, editionId: alcatraz.id, festival: alcatraz.name });
  expect(readAnnouncedAgenda()[0]).toMatchObject({ name: 'EUROPE', date: '2027-08-05', stage: 'prison' });
  expect(readAnnouncedAgenda()[0].link).toBeUndefined();
  render(<PersonalAgenda editions={[catalogEdition(alcatraz)]} catalog={[alcatraz]} active language="es" today="2026-12-22" onOpen={vi.fn()} onExplore={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /1 actuación guardada/ }));
  expect(screen.getByText(/solapes.*pendientes|horarios.*pendientes/i)).toBeTruthy();
  expect(localStorage.getItem('af_' + alcatraz.id + '_favorites')).toBeNull();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.history.replaceState({}, '', '/');
});

it('carga ambos festivales únicamente en el modo de revisión y abre sus fichas reales', async () => {
  vi.setSystemTime(new Date(2026, 11, 22, 12));
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(catalogSeed)));
  window.history.replaceState({}, '', '/?pilotos2027=1');
  const view = render(<App />);
  expect(await screen.findByText(/Datos de prueba.*Rock Imperium y Alcatraz/)).toBeTruthy();
  const explorer = () => within(screen.getByRole('region', { name: 'Explorar festivales' }));
  await screen.findByRole('region', { name: 'Explorar festivales' });
  fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Kobe' } });
  expect(explorer().queryByRole('button', { name: /ROCK.N.ROLL CIRCUS KOBE/i })).toBeNull();
  fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Rock Imperium' } });
  fireEvent.click(explorer().getByRole('button', { name: /^Rock Imperium Festival/i }));
  expect(await screen.findByRole('heading', { name: /^Rock Imperium Festival/i })).toBeTruthy();
  expect(within(screen.getByRole('heading', { name: /^Rock Imperium Festival/i })).getByRole('img').getAttribute('src')).toBe(testPilots2027.media[rockImperium.id].logo);
  expect(screen.getAllByRole('img', { name: /Cartel oficial.*Rock Imperium Festival 2027/i }).some(img => img.getAttribute('src') === testPilots2027.media[rockImperium.id].poster.reviewCopy?.image)).toBe(true);
  expect(screen.getByRole('link', { name: 'Ver aftermovie oficial 2026' }).getAttribute('href')).toBe(testPilots2027.media[rockImperium.id].aftermovie);
  fireEvent.click(screen.getByRole('button', { name: /Volver a festivales/i }));
  fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Alcatraz' } });
  fireEvent.click(explorer().getByRole('button', { name: /^Alcatraz Open Air/i }));
  expect(await screen.findByRole('heading', { name: 'Alcatraz Open Air' })).toBeTruthy();
  expect(within(screen.getByRole('heading', { name: 'Alcatraz Open Air' })).getByRole('img').getAttribute('src')).toBe(testPilots2027.media[alcatraz.id].logo);
  expect(screen.getAllByRole('img', { name: /Cartel oficial.*Alcatraz Open Air 2027/i }).some(img => img.getAttribute('src') === testPilots2027.media[alcatraz.id].poster.reviewCopy?.image)).toBe(true);
  expect(screen.getByRole('link', { name: 'Ver aftermovie oficial 2026' }).getAttribute('href')).toBe(testPilots2027.media[alcatraz.id].aftermovie);
  expect(document.querySelector('.af-edition-hero video')).toBeNull();
  view.unmount();
  window.history.replaceState({}, '', '/');
  render(<App />);
  await screen.findByRole('region', { name: 'Explorar festivales' });
  expect(screen.queryByText(/Datos de prueba.*Rock Imperium y Alcatraz/)).toBeNull();
  fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Alcatraz' } });
  expect(explorer().queryByRole('button', { name: /^Alcatraz Open Air/i })).toBeNull();
  fireEvent.change(explorer().getByRole('searchbox'), { target: { value: 'Rock Imperium' } });
  expect(explorer().queryByRole('button', { name: /^Rock Imperium Festival/i })).toBeNull();
});

it('uses the reviewed local poster and thumbnail for Rock Imperium, with an official remote fallback', () => {
  const poster = testPilots2027.media[rockImperium.id].poster;
  const { container } = render(<FestivalPosterContext.Provider value={new Map([[rockImperium.id, poster]])}>
    <FestivalPosterArtwork festival={{ edicionId: rockImperium.id, cartel: '' }} />
    <FestivalArtwork editionId={rockImperium.id} name={rockImperium.name} year={2027} language="es" viewer />
  </FestivalPosterContext.Provider>);
  const thumb = container.querySelector('.af-spotlight-art img')!;
  expect(thumb.getAttribute('src')).toBe(poster.reviewCopy?.small);
  const detail = screen.getByRole('img', { name: /Cartel oficial/ });
  expect(detail.getAttribute('src')).toBe(poster.reviewCopy?.image);
  fireEvent.error(thumb);
  fireEvent.error(detail);
  expect(container.querySelector('.af-spotlight-art img')?.getAttribute('src')).toBe(poster.image);
  expect(screen.getByRole('img', { name: /Cartel oficial/ }).getAttribute('src')).toBe(poster.image);
  expect(testPilots2027.media[alcatraz.id].poster.reviewCopy?.image).toContain('alcatraz-2027-review-poster');
});
it('completa 33 perfiles Rock Imperium en revision, sin cambiar referencias ni aceptar perfil remoto de cartel', () => {
  const artists = getCatalogArtists(rockImperium)!;
  expect(artists.every(artist => artist.profile?.country && artist.profile?.genre)).toBe(true);
  expect(artists.every(artist => artist.url === rockImperium.posterLineup!.source)).toBe(true);
  const remote = readFestivalCatalog({ version: 1, editions: [rockImperium] })!;
  expect(getCatalogArtists(remote[0])!.every(artist => !artist.profile)).toBe(true);
  expect(reviewedProfiles.rockImperium.every(detail => detail.evidence.length >= 1)).toBe(true);
  expect(artists.find(a => a.name === 'Overkill')?.profile?.genre).toBe('Thrash metal');
});

it('vincula solo identidades con evidencia en el directorio de revision y preserva bloqueos y claves', () => {
  const base = directoryRaw.artists as ArtistRecord[];
  const normal = indexArtistDirectory(base);
  const reviewed = withReviewIdentityLinks(base);
  const overlay = indexArtistDirectory(reviewed);
  expect(reviewedProfiles.identityReview).toHaveLength(42);
  expect(reviewedProfiles.identityLinks).toHaveLength(20);
  expect(reviewed).toHaveLength(base.length);
  for (const link of reviewedProfiles.identityLinks) {
    const saved = normal.findAnnounced(link.name, link.url);
    if (link.url.includes('es_2027_rif_poster_web_1.jpg')) expect(saved?.id).toBe(link.artistId);
    else expect(saved).toBeUndefined();
    expect(overlay.findAnnounced(link.name, link.url)?.id).toBe(link.artistId);
    expect(overlay.findById(link.artistId)?.fields).toBe(normal.findById(link.artistId)?.fields);
    expect(overlay.findById(link.artistId)?.locked).toBe(normal.findById(link.artistId)?.locked);
  }
  for (const pending of reviewedProfiles.identityReview.filter(item => item.status === 'pending')) {
    // The Rock Imperium candidates were resolved in Studio after this audit.
    const saved = normal.findAnnounced(pending.name, pending.url);
    if (pending.festival === 'rockImperium') {
      expect(saved).toBeDefined();
      expect(pending.candidateIds).toContain(saved?.id);
    } else expect(saved).toBeUndefined();
    expect(overlay.findAnnounced(pending.name, pending.url)?.id).toBe(saved?.id);
  }
});
