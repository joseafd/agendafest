import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { FestivalArtwork, FestivalArtworkThumb } from '../../src/components/FestivalArtwork';
import { FestivalPosterArtwork } from '../../src/components/FestivalPosterArtwork';
import { FestivalPosterContext } from '../../src/data/festivalArtwork';
import { AnnouncedBandList } from '../../src/components/AnnouncedBandDetail';
import { getOfficialFestivalPhoto } from '../../src/data/officialFestivalPhotos';
import { resolveAnnouncedBandProfile } from '../../src/services/announcedBandProfiles';
import resu from '../../src/data/resurrection2027Lineup.json';

it('muestra el cartel del Resu 2027 y no lo reutiliza para 2026', () => {
  const { rerender } = render(<FestivalArtwork editionId="resurrection-fest-2027" name="Resurrection Fest" year={2027} language="es" />);
  const poster = screen.getByRole('img', { name: 'Cartel oficial · Resurrection Fest 2027' });
  expect(poster.getAttribute('src')).toContain('RF27-Cartel-Logos-v7');
  expect(poster.getAttribute('loading')).toBe('lazy');
  rerender(<FestivalArtwork editionId="resurrection-fest-2026" name="Resurrection Fest" year={2026} language="es" />);
  expect(screen.queryByRole('img')).toBeNull();
});

it('usa el cartel, no el logotipo, en la tarjeta de Graspop', () => {
  const { container } = render(<FestivalPosterArtwork festival={{ edicionId: 'graspop-metal-meeting-2027', cartel: '' }} />);
  const preview = container.querySelector('img')!;
  expect(preview.getAttribute('src')).toContain('graspop-2027-thumb.webp');
  expect(preview.getAttribute('loading')).toBe('lazy');
  const detail = render(<FestivalPosterArtwork festival={{ edicionId: 'graspop-metal-meeting-2027', cartel: '' }} size="detail" />);
  expect(detail.container.querySelector('img')?.getAttribute('src')).toContain('graspop.be/media/cache/');
});

it.each(['roadburn-2027', 'copenhell-2027'])('muestra la imagen de %s sin el rótulo de ilustración oficial', (editionId) => {
  render(<FestivalArtwork editionId={editionId} name="Festival" year={2027} language="es" viewer />);
  expect(screen.queryByText('Ilustración oficial')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Ampliar imagen' }));
  expect(screen.getByRole('dialog', { name: 'Imagen' })).toBeTruthy();
  expect(screen.queryByText('Ilustración oficial')).toBeNull();
});

it('abre el cartel original al tocarlo, amplía en dos ejes sin salir de AgendaFest y vuelve a ajustar al cerrar', () => {
  render(<FestivalArtwork editionId="hellfest-2027" name="Hellfest" year={2027} language="es" viewer />);
  const opener = screen.getByRole('button', { name: 'Ampliar cartel' });
  expect(opener.textContent).toBe('');
  expect(opener.querySelector('img')?.getAttribute('src')).toContain('/FULL_LINE_UP_');
  fireEvent.click(opener);
  const panel = screen.getByRole('dialog', { name: 'Cartel oficial' });
  expect(panel.closest('.af-band-detail-overlay')?.classList.contains('af-programme-palette')).toBe(true);
  const dialog = within(panel);
  expect(dialog.queryByRole('link')).toBeNull();
  const region = dialog.getByRole('region', { name: 'Visor de imagen ampliable' });
  const image = within(region).getByRole('img');
  expect(image.style.width).toBe('100%');
  fireEvent.click(dialog.getByRole('button', { name: 'Ampliar' }));
  expect(image.style.width).toBe('150%');
  fireEvent.touchStart(region, { touches: [{ clientX: 50, clientY: 100 }, { clientX: 150, clientY: 100 }] });
  fireEvent.touchMove(region, { touches: [{ clientX: 0, clientY: 100 }, { clientX: 200, clientY: 100 }] });
  expect(image.style.width).toBe('300%');
  fireEvent.touchEnd(region, { touches: [] });
  fireEvent.click(dialog.getByRole('button', { name: 'Reducir' }));
  expect(image.style.width).toBe('250%');
  fireEvent.click(dialog.getByRole('button', { name: 'Volver al cartel' }));
  fireEvent.click(opener);
  expect(within(screen.getByRole('dialog')).getByRole('img').style.width).toBe('100%');
});

it('reserva el mismo espacio para todas las miniaturas, incluso si una imagen falla', () => {
  const { container } = render(<>
    <FestivalArtworkThumb editionId="copenhell-2027" />
    <FestivalArtworkThumb editionId="wacken-open-air-2027" />
    <FestivalArtworkThumb editionId="copenhell-2026" />
  </>);
  const slots = container.querySelectorAll('.af-festival-artwork-thumb-slot');
  expect(slots).toHaveLength(3);
  expect(slots[0].querySelector('img')?.src).toContain('COPENHELL27');
  expect(slots[1].querySelector('img')?.src).toContain('woa_27_bandposter');
  expect(slots[2].querySelector('img')).toBeNull();
  fireEvent.error(slots[0].querySelector('img')!);
  expect(slots[0].querySelector('img')).toBeNull();
  expect(slots[0]).toBe(container.firstElementChild);
});

it('usa el nuevo cartel publicado y vuelve al último incluido si la imagen falla', () => {
  const editionId = 'resurrection-fest-2027';
  const source = 'https://www.resurrectionfest.es/artistas/';
  const candidate = (revision: number) => ({
    editionId, source, image: `https://www.resurrectionfest.es/wp-content/uploads/2026/12/RF27-Cartel-Logos-v${revision}-nuevo.jpg`, detectedOn: '2026-12-10',
  });
  const renderEdition = (revision: number) => (
    <FestivalPosterContext.Provider value={new Map([[editionId, candidate(revision)]])}>
      <FestivalArtwork editionId={editionId} name="Resurrection Fest" year={2027} language="es" />
    </FestivalPosterContext.Provider>
  );
  const { rerender } = render(renderEdition(6));
  const getPoster = () => screen.getByRole('img', { name: /Cartel oficial/ });
  expect(getPoster().getAttribute('src')).toContain('Logos-v7');
  rerender(renderEdition(8));
  expect(getPoster().getAttribute('src')).toBe(candidate(8).image);
  fireEvent.error(getPoster());
  expect(getPoster().getAttribute('src')).toContain('Logos-v7');
});

it('prioriza la foto guardada de Calva Louise sobre su logo y mantiene el acceso a la ficha', async () => {
  const name = 'CALVA LOUISE';
  const expected = getOfficialFestivalPhoto(name, resu.source)?.image;
  expect(expected).toContain('graspop.be');
  render(<AnnouncedBandList artists={[{ name, source: { type: 'announcement', url: resu.source } }]}
    festival="Resurrection Fest · 2027" language="es" />);
  const card = screen.getByRole('button', { name, exact: true });
  expect(screen.getByRole('list').classList.contains('af-artist-mosaic')).toBe(true);
  expect(card.querySelector('a')).toBeNull();
  fireEvent.click(card);
  const panel = within(screen.getByRole('dialog', { name }));
  await panel.findByText(/Jess Allanic/);
  const image = panel.getByRole('figure').querySelector('img')!;
  expect(image.getAttribute('src')).toBe('https://i.scdn.co/image/ab676161000051743a00156967b538abe9a749e4');
  fireEvent.error(image);
  const fallback = panel.getByRole('figure').querySelector('img')!;
  expect(fallback.getAttribute('src')).toBe(expected);
  fireEvent.error(fallback);
  expect(panel.getByRole('figure').querySelector('img')?.getAttribute('data-artwork-kind')).toBe('logo');
});

it('no toma una foto de un homónimo ni sustituye una imagen bloqueada en Studio', async () => {
  expect(getOfficialFestivalPhoto('Calva Louise', 'https://other.example/calva')).toBeUndefined();
  const profile = await resolveAnnouncedBandProfile('CONVERGE', 'https://hellfest.fr/artiste/converge', undefined, 'https://example.test/artist.jpg');
  expect(profile?.imageUrl).toBeUndefined();
  expect(profile?.fallbackImageUrl).toBeUndefined();
});

it('recupera miniatura, cartel y visor de Leyendas sin depender de un servidor externo', () => {
  const { container } = render(<>
    <FestivalPosterArtwork festival={{ edicionId: 'leyendas-del-rock-2027', cartel: '' }} />
    <FestivalArtworkThumb editionId="leyendas-del-rock-2027" />
    <FestivalArtwork editionId="leyendas-del-rock-2027" name="Leyendas del Rock" year={2027} language="es" viewer />
  </>);
  expect(container.querySelector('.af-spotlight-art img')?.getAttribute('src')).toContain('leyendas-2027-thumb.webp');
  expect(container.querySelector('.af-festival-artwork-thumb-slot img')?.getAttribute('src')).toContain('leyendas-2027-thumb.webp');
  const poster = screen.getByRole('img', { name: 'Cartel oficial · Leyendas del Rock 2027' });
  expect(poster.getAttribute('src')).toContain('leyendas-2027-poster.webp');
  fireEvent.click(screen.getByRole('button', { name: 'Ampliar cartel' }));
  expect(within(screen.getByRole('dialog')).getByRole('img').getAttribute('src')).toBe(poster.getAttribute('src'));
});
