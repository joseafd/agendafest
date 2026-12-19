import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { BandDetailModal } from '../../src/components/BandDetailModal';
import { acts, days, stages } from './fixtures';

it('presenta la misma ficha interna con datos de actuación y la acción de Spotify separada', async () => {
  const favorite = vi.fn();
  const onClose = vi.fn();
  const locate = vi.fn();
  const url = 'https://open.spotify.com/artist/1234567890123456789012';
  render(<BandDetailModal act={{ ...acts.alpha, bio: {
    name: 'Alpha', title: 'Biografía', description: 'Texto de prueba.',
    spotifyUrl: url, imageUrl: 'https://example.test/alpha.jpg',
  } }} isOpen isFavorite={false} onToggleFavorite={favorite} onClose={onClose} onLocateStage={locate}
    festival="Festival Norte · 2026" editionId="festival-norte-2026" days={days} editionStages={stages} language="es" />);

  const dialog = within(screen.getByRole('dialog', { name: 'Alpha' }));
  expect(dialog.getByText('Festival Norte · 2026')).toBeTruthy();
  expect(dialog.getByText(/18:00 - 19:00/)).toBeTruthy();
  expect(dialog.getByText('Escenario Principal')).toBeTruthy();
  expect(await dialog.findByText('Texto de prueba.')).toBeTruthy();
  const heart = await dialog.findByRole('button', { name: 'Seguir banda' });
  expect(heart.closest('figure.af-band-detail-artwork.af-band-quick-card')).toBeTruthy();
  expect(heart.classList.contains('af-band-quick-follow')).toBe(true);
  expect(heart.closest('header')).toBeNull();
  const logo = dialog.getByRole('link', { name: 'Escuchar en Spotify' });
  expect(logo.getAttribute('href')).toBe(url);
  expect(logo.textContent).toBe('');
  expect(logo.querySelector('svg')).toBeTruthy();
  expect(screen.getByRole('figure').querySelectorAll('a')).toHaveLength(0);
  fireEvent.click(dialog.getByRole('button', { name: 'Guardar actuación en Mi agenda' }));
  expect(favorite).toHaveBeenCalledWith(acts.alpha.id);
  fireEvent.click(dialog.getByRole('button', { name: /Ubicar/ }));
  expect(locate).toHaveBeenCalledWith(acts.alpha.stage);
  expect(onClose).toHaveBeenCalledOnce();
});
