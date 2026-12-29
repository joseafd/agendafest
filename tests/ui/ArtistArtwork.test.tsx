import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ArtistArtwork } from '../../src/components/ArtistArtwork';
import { AnnouncedBandList } from '../../src/components/AnnouncedBandDetail';
import { getOfficialFestivalPhoto } from '../../src/data/officialFestivalPhotos';
import resu from '../../src/data/resurrection2027Lineup.json';

it('intenta fotos distintas antes del logotipo oficial y termina en el rayo sin reintentar', () => {
  const first = 'https://festival.example/alpha.jpg';
  const second = 'https://band.example/alpha.jpg';
  const logo = 'https://band.example/alpha-logo.svg';
  render(<ArtistArtwork alt="Alpha" photos={[first, first, second, logo]} logo={logo} />);
  const image = () => screen.getByRole('img', { name: 'Alpha' });
  expect(image().getAttribute('src')).toBe(first);
  fireEvent.error(image());
  expect(image().getAttribute('src')).toBe(second);
  fireEvent.error(image());
  expect(image().getAttribute('data-artwork-kind')).toBe('logo');
  expect(image().getAttribute('src')).toBe(logo);
  fireEvent.error(image());
  expect(image().getAttribute('src')).toBe('./icon.svg');
  fireEvent.error(image());
  expect(image().getAttribute('src')).toBe('./icon.svg');
});

it('muestra las fotos del directorio y recupera el logo de Leprous o el rayo de Keepers si fallan', async () => {
  render(<AnnouncedBandList festival="Resurrection Fest 2027" language="es"
    artists={['LEPROUS', 'KEEPERS'].map(name => ({ name, source: { type: 'announcement', url: resu.source } }))} />);
  fireEvent.click(screen.getByRole('button', { name: 'LEPROUS' }));
  const leprous = within(screen.getByRole('dialog', { name: 'LEPROUS' }));
  const figure = await leprous.findByRole('figure');
  const photo = figure.querySelector('img')!;
  expect(photo.getAttribute('data-artwork-kind')).toBe('photo');
  expect(photo.getAttribute('src')).toContain('fkpscorpio.de/');
  fireEvent.error(photo);
  expect(figure.querySelector('img')?.getAttribute('data-artwork-kind')).toBe('logo');
  expect(figure.querySelector('img')?.getAttribute('src')).toContain('leprous.net');
  fireEvent.click(leprous.getByRole('button', { name: 'Volver al cartel' }));
  fireEvent.click(screen.getByRole('button', { name: 'KEEPERS' }));
  const keepers = within(screen.getByRole('dialog', { name: 'KEEPERS' }));
  const keepersPhoto = (await keepers.findByRole('figure')).querySelector('img')!;
  expect(keepersPhoto.getAttribute('data-artwork-kind')).toBe('photo');
  expect(keepersPhoto.getAttribute('src')).toContain('lavozdegalicia.es/');
  fireEvent.error(keepersPhoto);
  expect((await keepers.findByRole('figure')).querySelector('img')?.getAttribute('src')).toBe('./icon.svg');
});

it('mantiene el fondo verde petróleo de la imagen de detalle independientemente del tipo de recurso', () => {
  const detailStyles = readFileSync('src/components/BandDetailFrame.css', 'utf8');
  expect(detailStyles).toMatch(/\.af-band-detail-artwork img\s*\{[^}]*background: var\(--af-petrol\)/);
  expect(detailStyles).toMatch(/\.af-band-detail-artwork\s*\{[^}]*background: var\(--af-petrol\)/);
  expect(detailStyles).not.toMatch(/\.af-band-detail-artwork img\[data-artwork-kind/);
});

it('define una cuadrícula de dos y tres columnas y un marco común verde sin texto superpuesto', () => {
  const grid = readFileSync('src/components/LineupThumbnail.css', 'utf8');
  const media = readFileSync('src/components/ArtistArtwork.css', 'utf8');
  const catalog = readFileSync('src/components/CatalogFestivalPreview.css', 'utf8');
  const home = readFileSync('src/components/FestivalProgramme.css', 'utf8');
  expect(grid).toMatch(/\.af-artist-mosaic\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
  expect(grid).toMatch(/@media \(min-width: 680px\)\s*\{\s*\.af-artist-mosaic\s*\{[^}]*repeat\(3, minmax\(0, 1fr\)\)/);
  expect(media).toMatch(/\.af-artist-card-media\s*\{[^}]*border-radius:[^}]*background: var\(--af-petrol/);
  expect(catalog).not.toMatch(/\.af-catalog-artist-with-photo \.af-catalog-artist-name\s*\{[^}]*linear-gradient/);
  expect(home).toMatch(/\.af-spotlight-follow\s*\{[^}]*inset: 5px 5px auto auto;[^}]*width: 44px/);
});

it('usa el mismo verde de favorito activo sobre imágenes de bandas y festivales y un verde oscuro en lista', () => {
  const frame = readFileSync('src/components/BandDetailFrame.css', 'utf8');
  const home = readFileSync('src/components/FestivalProgramme.css', 'utf8');
  const hero = readFileSync('src/components/FestivalEditionHero.css', 'utf8');
  expect(home).toContain('--af-follow-active-on-image: #84eed5');
  for (const css of [frame, home, hero]) {
    expect(css).toMatch(/aria-pressed='true'\]\s*\{\s*color: var\(--af-follow-active-on-image/);
    expect(css).not.toContain('#f3b39f');
  }
  expect(frame).toMatch(/\.af-band-quick-row \.af-band-quick-follow\[aria-pressed='true'\]\s*\{ color: var\(--af-accent/);
  expect(frame).not.toMatch(/\.af-catalog-artists \.af-band-quick-follow\[aria-pressed='true'\]/);
});

it('comparte el halo en las tarjetas y fichas de bandas sin reservar franjas sobre las fotos', () => {
  const css = (name: string) => readFileSync(`src/components/${name}.css`, 'utf8');
  const frame = css('BandDetailFrame');
  expect(frame).toMatch(/^\.af-band-quick-card > button:is\(\.af-band-quick-follow, [^)]*\)\[aria-pressed='true'\]\s*\{[^}]*box-shadow: 0 0 16px rgba\(255, 0, 60,/m);
  expect(css('LineupThumbnail')).not.toContain('padding-top: 54px');
  expect(css('PersonalAgenda')).not.toMatch(/\.af-agenda-itinerary-day > h2\s*\{[^}]*background:/);
  expect(css('AgendaSelection')).toMatch(/\.af-agenda-photo-grid \.af-agenda-photo-card\s*\{[^}]*padding: 0;/);
});

it('resuelve las fotos oficiales ligeras revisadas de Roadburn por actuación exacta', () => {
  const cases = [
    ['A Hawk and a Hacksaw', 'a-hawk-and-a-hacksaw', '350x260.jpeg'],
    ['Erosion', 'erosion', '350x295.jpg'],
    ['Hedonist', 'hedonist', '350x245.jpg'],
  ];
  for (const [name, slug, size] of cases) {
    const url = `https://roadburn.com/band/${slug}`;
    const photo = getOfficialFestivalPhoto(name, url);
    expect(photo?.image).toMatch(/^https:\/\/roadburn\.com\//);
    expect(photo?.image.endsWith(size)).toBe(true);
    expect(getOfficialFestivalPhoto(name, `${url}/`)).toEqual(photo);
    expect(getOfficialFestivalPhoto(name, 'https://example.com/other')).toBeUndefined();
  }
});
