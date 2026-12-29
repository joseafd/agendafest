import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AnnouncedBandList } from '../../src/components/AnnouncedBandDetail';
import { indexArtistDirectory } from '../../src/services/artistDirectory';
import { buildBandLibrary } from '../../src/services/bandLibrary';
import { roadburnEdition } from '../../src/services/roadburnFeed';

it('un invitado pendiente figura en el cartel sin inflar el número de bandas ni crear ficha', () => {
  const name = 'VERY SPECIAL GUEST';
  const url = 'https://festival.example/guest';
  const source = { type: 'artist' as const, url };
  render(<AnnouncedBandList festival="Festival" language="es" artists={[{ name, source },
    { name: 'Guest House', source: { ...source, url: url + '-house' } }]} />);
  expect(screen.getByText('1 banda anunciada')).toBeTruthy();
  expect(screen.getByText(name).closest('button')).toBeNull();
  const directory = indexArtistDirectory([{ name, id: 'guest', sources: [source], fields: {}, scheduled: [], locked: [] }]);
  expect(directory.findAnnounced(name, url)).toBeUndefined();
  const bands = buildBandLibrary({ directory, catalog: [], editions: [roadburnEdition], saved: [],
    roadburn: [{ title: name, url }], today: '2026-12-29', discover: true });
  expect(bands.some(b => b.name === name)).toBe(false);
});
