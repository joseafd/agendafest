import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ArtistArtwork } from '../../src/components/ArtistArtwork';
import { AnnouncedBandList } from '../../src/components/AnnouncedBandDetail';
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

it('usa el logo oficial de Leprous sin foto y el rayo en una ficha sin material identificado', async () => {
  render(<AnnouncedBandList festival="Resurrection Fest 2027" language="es"
    artists={['LEPROUS', 'KEEPERS'].map(name => ({ name, source: { type: 'announcement', url: resu.source } }))} />);
  fireEvent.click(screen.getByRole('button', { name: 'LEPROUS' }));
  const leprous = within(screen.getByRole('dialog', { name: 'LEPROUS' }));
  const figure = await leprous.findByRole('figure');
  expect(figure.querySelector('img')?.getAttribute('data-artwork-kind')).toBe('logo');
  expect(figure.querySelector('img')?.getAttribute('src')).toContain('leprous.net');
  fireEvent.click(leprous.getByRole('button', { name: 'Volver al cartel' }));
  fireEvent.click(screen.getByRole('button', { name: 'KEEPERS' }));
  const keepers = within(screen.getByRole('dialog', { name: 'KEEPERS' }));
  expect((await keepers.findByRole('figure')).querySelector('img')?.getAttribute('src')).toBe('./icon.svg');
});

it('mantiene el fondo verde petróleo de la imagen de detalle independientemente del tipo de recurso', () => {
  const detailStyles = readFileSync('src/components/BandDetailFrame.css', 'utf8');
  expect(detailStyles).toMatch(/\.af-band-detail-artwork img\s*\{[^}]*background: var\(--af-petrol\)/);
  expect(detailStyles).toMatch(/\.af-band-detail-artwork\s*\{[^}]*background: var\(--af-petrol\)/);
  expect(detailStyles).not.toMatch(/\.af-band-detail-artwork img\[data-artwork-kind/);
});
