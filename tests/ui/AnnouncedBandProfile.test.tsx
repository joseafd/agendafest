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
  const preview = panel.getByRole('button', { name: 'Reproducir vídeo' });
  expect(preview.querySelector('img')?.src).toContain('i.ytimg.com/vi/7dXZ86U5hd8/');
  fireEvent.click(preview);
  expect(panel.getByTitle('Vídeo de la banda').getAttribute('src')).toContain('youtube-nocookie.com/embed/7dXZ86U5hd8');
  expect(panel.queryByRole('link', { name: 'Abrir en YouTube' })).toBeNull();
});

it('sitúa día y escenario entre los datos de origen y género y la biografía', async () => {
  render(<AnnouncedBandDetail band={{ name: 'Calva Louise', source: { type: 'artist', url: 'https://www.graspop.be/en/bands/calva-louise' }, programme: { date: '2027-06-17', stage: 'metal dome', updatedOn: '2026-12-24' } }} festival="Graspop · 2027" language="es" onClose={() => {}} />);
  const panel = screen.getByRole('dialog');
  const bio = await within(panel).findByText(/Jess Allanic/);
  const facts = panel.querySelector('.af-band-profile-facts')!;
  const performance = panel.querySelector('.af-band-performance')!;
  expect(performance.textContent).toContain('jueves, 17 de junio');
  expect(performance.textContent).toContain('Metal dome');
  expect(facts.compareDocumentPosition(performance) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(performance.compareDocumentPosition(bio) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
    profile: { genre: 'DEATH METAL, POST HARDCORE, ROCK', country: 'FRANCE, UNITED STATES', instagramUrl: 'https://instagram.com/bandanueva' } }}
    festival="Hellfest · 2027" editionId="hellfest-2027" language="es" onClose={() => {}} />);
  const element = screen.getByRole('dialog', { name: 'Banda nueva' });
  const panel = within(element);
  expect(await panel.findByText('Death metal · Post-hardcore')).toBeTruthy();
  expect(element.closest('.af-programme-palette')).toBeTruthy();
  const heart = await panel.findByRole('button', { name: 'Seguir banda' });
  expect(heart.closest('figure.af-band-detail-artwork.af-band-quick-card')).toBeTruthy();
  expect(heart.classList.contains('af-band-quick-follow')).toBe(true);
  expect(heart.closest('header')).toBeNull();
  expect(heart.textContent).toBe('');
  expect(panel.queryByText('Información de la banda')).toBeNull();
  expect(panel.queryByText(/Post-hardcore · Rock/)).toBeNull();
  expect(panel.getByText('Francia · Estados Unidos')).toBeTruthy();
  expect(panel.getByRole('link', { name: 'Instagram' }).getAttribute('href')).toBe('https://instagram.com/bandanueva');
  expect(panel.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(url);
});

it('abre la ficha de Copenhell con su foto incluso sin miniatura ni horario', async () => {
  const url = 'https://copenhell.dk/artist/banda-nueva';
  const profile = { imageUrl: 'https://copenhell.dk/wp-content/uploads/2026/11/banda.jpg',
    thumbnailUrl: 'https://otro.example/wp-content/uploads/2026/11/banda.jpg' };
  expect((await resolveAnnouncedBandProfile('Banda nueva', url, profile, undefined, true))?.imageUrl).toBe(profile.imageUrl);
  render(<AnnouncedBandDetail band={{ name: 'Banda nueva', source: { type: 'artist', url }, profile }}
    festival="Copenhell · 2027" language="es" onClose={() => {}} />);
  const panel = within(screen.getByRole('dialog', { name: 'Banda nueva' }));
  expect(await panel.findByText('Biografía aún no disponible en AgendaFest.')).toBeTruthy();
  expect(panel.getByRole('figure').querySelector('img')?.src).toBe(profile.imageUrl);
  expect(panel.getByRole('link', { name: 'Perfil oficial en el festival' }).getAttribute('href')).toBe(url);
});

it('muestra la foto oficial de Hellfest y vuelve al logo de la misma banda si falla', async () => {
  const url = 'https://hellfest.fr/artiste/banda-nueva';
  const imageUrl = 'https://assets.fragolabs.com/signed-token/rs:fit:1000:0:0/plain/upload/362d8ede-7c2a-49e8-b16c-53e3058c26ab.jpg@jpg';
  const logoUrl = 'https://hellfest-bucket.fra1.digitaloceanspaces.com/small_banda.png';
  render(<AnnouncedBandDetail band={{ name: 'Banda nueva', source: { type: 'artist', url },
    profile: { imageUrl, thumbnailUrl: imageUrl, logoUrl } }}
    festival="Hellfest · 2027" language="es" onClose={() => {}} />);
  const panel = within(screen.getByRole('dialog', { name: 'Banda nueva' }));
  const figure = await panel.findByRole('figure');
  expect(figure.querySelector('img')?.src).toBe(imageUrl);
  fireEvent.error(figure.querySelector('img')!);
  expect(figure.querySelector('img')?.src).toBe(logoUrl);
});

it('abre la misma ficha para una banda de Wackinger Village con foto, vídeo y enlaces', async () => {
  const url = 'https://www.wacken.com/en/line-ups/bands/#/bandfilter/banda-nueva#artistdetail';
  const imageUrl = 'https://www.wacken.com/fileadmin/_processed_/a/b/banda.jpg';
  render(<AnnouncedBandDetail band={{ name: 'Banda nueva', source: { type: 'artist', url },
    profile: { imageUrl, country: 'Finland', youtubeUrl: 'https://www.youtube.com/watch?v=abcd1234ABC',
      spotifyUrl: 'https://open.spotify.com/artist/1234567890123456789012' } }}
    festival="Wacken · 2027" language="es" onClose={() => {}} />);
  const panel = within(screen.getByRole('dialog', { name: 'Banda nueva' }));
  expect(await panel.findByText('Finlandia')).toBeTruthy();
  expect(panel.getByRole('figure').querySelector('img')?.src).toBe(imageUrl);
  expect(panel.getByRole('link', { name: 'Escuchar en Spotify' })).toBeTruthy();
  expect(panel.getByRole('button', { name: 'Reproducir vídeo' })).toBeTruthy();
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
  expect(rejected?.bandcampUrl).toBe('https://calvalouise.bandcamp.com/');
});
