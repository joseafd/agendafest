import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { FestivalPreviewLayout } from '../../src/components/FestivalPreviewLayout';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { festivalHeroLogo, editionAccessPlan } from '../../src/data/festivalEditionPresentation';
import { formatFestivalLocation, formatPlaceParts } from '../../src/utils/festivalLocation';
import { agendaFestData } from '../../src/data/festivalData';
import { resurrection2027 } from '../../src/data/resurrection2027';
import { announcedProfile } from '../../src/services/announcedBandProfiles';
import type { ArtistRecord } from '../../src/services/artistDirectory';
import { getOfficialFestivalPhoto } from '../../src/data/officialFestivalPhotos';
import { reviewedFestivalNews } from '../../src/data/reviewedFestivalNews';
import { catalogEdition } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';
const z: CatalogEntry = { id: 'z-live-2027', festivalId: 'z-live', name: 'Z! Live', startDate: '2027-06-17', endDate: '2027-06-19', locality: 'Zamora', region: 'Zamora', venue: 'IFEZA', country: 'ES', timezone: 'Europe/Madrid', genres: ['metal'], source: 'https://zliverock.com/', lineup: 'https://zliverock.com/artistas/', evidence: { dates: 'https://zliverock.com/', location: 'https://my.weezevent.com/z-live-2027' } };
it('usa los logos oficiales sin sustituir el año y las fechas dinámicas', () => {
  expect(festivalHeroLogo('hellfest')).toContain('hellfest-logo.webp');
  expect(festivalHeroLogo('leyendas-del-rock')).toContain('leyendas-logo.webp');
  expect(festivalHeroLogo('z-live')).toContain('z-live-wordmark.webp');
  expect(festivalHeroLogo('festival-no-verificado')).toBeUndefined();
});
it('localiza y elimina duplicados sin modificar la fuente', () => {
  expect(formatPlaceParts(['IFEZA','Zamora','Zamora'], 'es')).toBe('IFEZA, Zamora');
  expect(formatFestivalLocation('Tilburg, Netherlands', 'es')).toBe('Tilburg, Países Bajos');
  expect(formatFestivalLocation('Copenhagen, Hovedstaden', 'fr')).toBe('Copenhague, Hovedstaden');
  expect(catalogEdition(z).config.location).toBe('IFEZA, Zamora');
  render(<CatalogFestivalPreview entry={z} config={catalogEdition(z).config} language="es" onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', {name:'Recinto'}));
  expect(screen.getByRole('link', {name:'Información oficial del recinto'}).getAttribute('href')).toBe('https://zliverock.com/como-llegar/');
  expect(screen.getByText('IFEZA · Zamora · España')).toBeTruthy();
});
it('permite abrir la edición real anterior sin inventar mapas o ediciones', () => {
  const open = vi.fn();
  render(<FestivalPreviewLayout config={resurrection2027.config} language="es" editions={Object.values(agendaFestData)} onOpenEdition={open} onBack={vi.fn()} initialSection="historico" />);
  fireEvent.click(within(screen.getByRole('region',{name:'Histórico'})).getByRole('button',{name:/Resurrection Fest E.G./}));
  expect(open).toHaveBeenCalledWith('resurrection-fest-2026');
});
it('usa noticias oficiales verificadas únicamente para la edición pertinente', () => {
  expect(reviewedFestivalNews('leyendas-del-rock-2027','es')?.items).toHaveLength(3);
  expect(reviewedFestivalNews('leyendas-del-rock-2026','es')).toBeUndefined();
  expect(reviewedFestivalNews('z-live-2027','es')?.items?.[0].date).toBeUndefined();
});
it('reutiliza una foto de una fuente de identidad vinculada y respeta los bloqueos', () => {
  const source = { name:'ARCH ENEMY',url:'https://hellfest.fr/artiste/arch-enemy' };
  const expected = getOfficialFestivalPhoto(source.name,source.url)?.image;
  expect(expected).toBeTruthy();
  const a: ArtistRecord = { id:'a', name:'ARCH ENEMY', scheduled:[], sources:[source], fields:{}, locked:[] };
  expect(announcedProfile({},a)?.imageUrl).toBe(expected);
  expect(announcedProfile({}, {...a, locked:['imageUrl']})?.imageUrl).toBeUndefined();
  expect(announcedProfile({}, {...a, fields:{imageUrl:'https://example.test/a.jpg'}},undefined,true)?.imageUrl).toBe('https://example.test/a.jpg');
  expect(announcedProfile({}, {...a, fields:{imageUrl:'https://example.test/a.jpg'}},undefined,true)?.fallbackImageUrl).toBe(expected);
});

it('distingue el plano de accesos y campings de Graspop de un mapa interior y de otras ediciones', () => {
  expect(editionAccessPlan('graspop-metal-meeting-2026')).toBeUndefined();
  expect(editionAccessPlan('wacken-open-air-2027')).toBeUndefined();
  const config = { ...resurrection2027.config, festivalId: 'graspop-metal-meeting', edicionId: 'graspop-metal-meeting-2027' };
  render(<FestivalPreviewLayout config={config} language="es" onBack={vi.fn()} initialSection="recinto" />);
  expect(screen.getByRole('link',{name:'Plano oficial de accesos y campings · 2027'}).getAttribute('href')).toBe(editionAccessPlan(config.edicionId));
  expect(screen.getByText('Plano interior del recinto aún no disponible')).toBeTruthy();
});
it('mantiene el histórico real de Leyendas 2026 a través del identificador del festival', () => {
  const config = { ...resurrection2027.config, festivalId:'leyendas-del-rock', edicionId:'leyendas-del-rock-2027' };
  const open = vi.fn();
  render(<FestivalPreviewLayout config={config} language="es" editions={Object.values(agendaFestData)} onOpenEdition={open} onBack={vi.fn()} initialSection="historico" />);
  fireEvent.click(within(screen.getByRole('region',{name:'Histórico'})).getByRole('button',{name:/Leyendas del Rock/}));
  expect(open).toHaveBeenCalledWith('leyendas-del-rock-2026');
});
