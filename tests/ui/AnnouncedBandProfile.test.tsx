import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AnnouncedBandDetail } from '../../src/components/AnnouncedBandDetail';
import { BandProfile } from '../../src/components/BandProfile';
import { resolveAnnouncedBandProfile } from '../../src/services/announcedBandProfiles';
import resurrection from '../../src/data/resurrection2027Lineup.json';

it('abre el perfil completo verificado sin tener una actuación programada', async () => {
  const url = 'https://www.graspop.be/en/bands/calva-louise';
  render(<AnnouncedBandDetail band={{ name: 'Calva Louise', source: { type: 'artist', url } }}
    festival="Graspop · 2027" language="es" onClose={() => {}} />);

  const panel = within(screen.getByRole('dialog', { name: 'Calva Louise' }));
  expect(panel.getByText('Horario y escenario aún no disponibles en AgendaFest.')).toBeTruthy();
  expect(await panel.findByText(/Jess Allanic/)).toBeTruthy();
  expect(panel.getByRole('link', { name: 'Escuchar en Spotify' }).getAttribute('href')).toBe('https://open.spotify.com/artist/02nZLQtQ4vL5iHyp6atBrh');
  expect(panel.getByRole('link', { name: 'Web oficial' }).getAttribute('href')).toBe('https://calvalouise.com/');
  expect(panel.getByRole('figure').querySelector('img')?.getAttribute('src')).toMatch(/^https:\/\//);
  expect(panel.queryByRole('button', { name: 'Añadir a favoritos' })).toBeNull();
  expect(panel.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(url);
});

it('reutiliza una sola biografía en dos festivales y no busca por nombre solamente', async () => {
  const graspop = await resolveAnnouncedBandProfile('Calva Louise', 'https://www.graspop.be/en/bands/calva-louise');
  const resu = await resolveAnnouncedBandProfile('CALVA LOUISE', resurrection.source);
  expect(graspop?.description).toBeTruthy();
  expect(resu).toEqual(graspop);
  expect(await resolveAnnouncedBandProfile('Calva Louise', 'https://www.graspop.be/en/bands/otra-banda')).toBeUndefined();
  expect(await resolveAnnouncedBandProfile('Otra banda', 'https://www.graspop.be/en/bands/calva-louise')).toBeUndefined();
});

it('usa el enlace de Spotify contrastado de Converge y no arrastra la imagen de otro perfil', async () => {
  const converge = await resolveAnnouncedBandProfile('CONVERGE', 'https://hellfest.fr/artiste/converge');
  expect(converge?.spotifyUrl).toBe('https://open.spotify.com/artist/4Cz4HidFRpnL44uyFYomoe');
  expect(converge?.imageUrl).toBeUndefined();
  expect(converge?.youtubeUrl).toBe('https://www.youtube.com/watch?v=qxelfxGa2oo');
});

it('presenta la ficha de Antropoceno y carga el vídeo solo si se pulsa', async () => {
  const url = 'https://roadburn.com/band/antropoceno/';
  render(<AnnouncedBandDetail band={{ name: 'Antropoceno', source: { type: 'artist', url } }}
    festival="Roadburn · 2027" language="es" onClose={() => {}} />);
  const panel = within(screen.getByRole('dialog', { name: 'Antropoceno' }));
  expect(await panel.findByText('Brasil')).toBeTruthy();
  expect(panel.queryByTitle('Vídeo de la banda')).toBeNull();
  fireEvent.click(panel.getByRole('button', { name: 'Ver vídeo' }));
  expect(panel.getByTitle('Vídeo de la banda').getAttribute('src')).toContain('youtube-nocookie.com/embed/7dXZ86U5hd8');
});

it('solo muestra la web y las redes si tienen enlaces HTTP válidos', () => {
  const { rerender } = render(<BandProfile language="es" profile={{
    officialWebsite: 'https://', tiktokUrl: 'javascript:alert(1)', xUrl: 'https://user:pass@x.com/banda',
  }} />);
  expect(screen.queryAllByRole('link')).toHaveLength(0);

  rerender(<BandProfile language="es" profile={{
    officialWebsite: 'https://banda.example/', instagramUrl: 'https://instagram.com/banda', facebookUrl: 'https://facebook.com/banda',
    tiktokUrl: 'https://www.tiktok.com/@banda', xUrl: 'https://x.com/banda', youtubeUrl: 'https://www.youtube.com/@banda',
    spotifyUrl: 'https://open.spotify.com/artist/1234567890123456789012', bandcampUrl: 'https://banda.bandcamp.com/',
  }} />);
  const links = within(screen.getByRole('group', { name: 'Enlaces de la banda' }));
  expect(links.getAllByRole('link')).toHaveLength(8);
  for (const name of ['Web oficial', 'Instagram', 'Facebook', 'TikTok', 'X', 'YouTube', 'Escuchar en Spotify', 'Bandcamp']) {
    const link = links.getByRole('link', { name, exact: true });
    expect(link.textContent).toBe('');
    expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  }
});

it('abre los datos del seguimiento en una banda que no tiene ficha revisada', async () => {
  const url = 'https://hellfest.fr/artiste/banda-nueva';
  render(<AnnouncedBandDetail band={{ name: 'Banda nueva', source: { type: 'artist', url },
    profile: { genre: 'Doom', country: 'France', instagramUrl: 'https://instagram.com/bandanueva' } }}
    festival="Hellfest · 2027" language="es" onClose={() => {}} />);
  const panel = within(screen.getByRole('dialog', { name: 'Banda nueva' }));
  expect(await panel.findByText('Doom')).toBeTruthy();
  expect(panel.getByText('France')).toBeTruthy();
  expect(panel.getByRole('link', { name: 'Instagram' }).getAttribute('href')).toBe('https://instagram.com/bandanueva');
  expect(panel.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(url);
});

it('completa un campo vacío sin sobrescribir enlaces revisados ni mezclar identidades', async () => {
  const url = 'https://roadburn.com/band/antropoceno/';
  const enriched = await resolveAnnouncedBandProfile('Antropoceno', url, {
    bandcampUrl: 'https://antropoceno.bandcamp.com/', youtubeUrl: 'https://www.youtube.com/watch?v=zzzzzzzzzzz',
  });
  expect(enriched?.bandcampUrl).toBe('https://antropoceno.bandcamp.com/');
  expect(enriched?.youtubeUrl).toBe('https://www.youtube.com/watch?v=7dXZ86U5hd8');
  const rejected = await resolveAnnouncedBandProfile('Calva Louise', 'https://www.graspop.be/en/bands/calva-louise', {
    spotifyUrl: 'https://open.spotify.com/artist/1234567890123456789012', bandcampUrl: 'https://another.bandcamp.com/',
  });
  expect(rejected?.spotifyUrl).toBe('https://open.spotify.com/artist/02nZLQtQ4vL5iHyp6atBrh');
  expect(rejected?.bandcampUrl).toBeUndefined();
});
