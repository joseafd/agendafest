import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AnnouncedBandList } from '../../src/components/AnnouncedBandDetail';
import { readSpotifyReview, selectSpotifyReviewPhoto } from '../../src/services/spotifyPhotoReview';
import type { ArtistRecord } from '../../src/services/artistDirectory';

const candidate = {
  editionId: 'review-test-2027', name: 'Local review example', url: 'https://festival.example/artist/example',
  spotifyUrl: 'https://open.spotify.com/artist/1234567890123456789012',
  imageUrl: 'https://i.scdn.co/image/local-review-large', thumbnailUrl: 'https://i.scdn.co/image/local-review-small',
};
const index = readSpotifyReview({ rows: [candidate] });
const record: ArtistRecord = { id: 'example', name: candidate.name, scheduled: [], sources: [], fields: {}, locked: [] };

it('matches only the exact edition and appearance; never overwrites existing media or protected fields', () => {
  const get = (artist?: ArtistRecord, existing?: Parameters<typeof selectSpotifyReviewPhoto>[5]) =>
    selectSpotifyReviewPhoto(index, candidate.editionId, candidate.name, candidate.url, artist, existing);
  expect(get()).toEqual(candidate);
  expect(selectSpotifyReviewPhoto(index, 'different-2027', candidate.name, candidate.url, undefined)).toBeUndefined();
  expect(selectSpotifyReviewPhoto(index, candidate.editionId, candidate.name, 'https://festival.example/other', undefined)).toBeUndefined();
  expect(get(record, { imageUrl: 'official' })).toBeUndefined();
  expect(get(record, { fallbackImageUrl: 'official' })).toBeUndefined();
  expect(get({ ...record, fields: { imageUrl: null } })).toBeUndefined();
  expect(get({ ...record, locked: ['imageUrl'] })).toBeUndefined();
  expect(get(record, { spotifyUrl: 'https://open.spotify.com/artist/2222222222222222222222' })).toBeUndefined();
  expect(readSpotifyReview({ rows: [candidate,candidate] }).size).toBe(0);
  expect(readSpotifyReview({ rows: [{ ...candidate, imageUrl: 'https://i.scdn.co.evil.example/a' }] }).size).toBe(0);
});

it('requires explicit local review mode and displays the same candidate in both card and fiche without altering identity', async () => {
  const mock = vi.fn(async () => ({ ok: true, json: async () => ({ rows: [candidate] }) }));
  vi.stubGlobal('fetch', mock);
  vi.stubGlobal('IntersectionObserver', undefined);
  const args = { editionId: candidate.editionId, festival:'Local test', language:'es' as const,
    artists: [{ name: candidate.name, source: { type:'artist' as const, url: candidate.url } }] };
  try {
    window.history.replaceState({}, '', '/');
    const ordinary = render(<AnnouncedBandList {...args} />);
    expect(mock).not.toHaveBeenCalled();
    ordinary.unmount();
    window.history.replaceState({}, '', '/?spotifyReview=1');
    const { container } = render(<AnnouncedBandList {...args} />);
    const link = await screen.findByRole('link', { name: 'Spotify · foto por revisar' });
    expect(link.getAttribute('href')).toBe(candidate.spotifyUrl);
    const card = link.closest('li')!;
    expect(card.className).toBe('af-catalog-artist-with-photo af-band-quick-card');
    expect(card.dataset.cardActions).toBe('true');
    expect(link.classList.contains('af-spotify-review-credit')).toBe(true);
    expect(link.parentElement).toBe(card);
    expect(link.textContent).toBe('');
    expect(card.querySelector(':scope > .af-agenda-compact')).toBeTruthy();
    expect(card.querySelector(':scope > .af-band-quick-follow')).toBeTruthy();
    expect(card.querySelector('.af-spotify-review-actions')).toBeNull();
    expect(within(card).getByText('Día pendiente')).toBeTruthy();
    expect(within(card).getByText('Escenario pendiente')).toBeTruthy();
    fireEvent.click(card.querySelector<HTMLButtonElement>(':scope > .af-agenda-compact')!);
    expect(card.querySelector(':scope > .af-agenda-compact')?.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(card.querySelector<HTMLButtonElement>(':scope > .af-band-quick-follow')!);
    expect(card.querySelector(':scope > .af-band-quick-follow')?.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/Fotos previas: 0 · candidatas: 1 · sin foto: 0 · total: 1/)).toBeTruthy();
    await waitFor(() => expect(container.querySelector('img')?.getAttribute('src')).toBe(candidate.thumbnailUrl));
    expect(container.querySelector('img')?.style.objectFit).toBe('contain');
    fireEvent.click(screen.getByRole('button', { name: candidate.name }));
    const dialog = within(screen.getByRole('dialog', { name: candidate.name }));
    await waitFor(() => expect(dialog.getByRole('figure').querySelector('img')?.getAttribute('src')).toBe(candidate.imageUrl));
    expect(dialog.getByRole('link', { name: 'Spotify · foto por revisar' }).getAttribute('href')).toBe(candidate.spotifyUrl);
    expect(dialog.getByRole('button', { name: 'Seguir banda' }).closest('figure')).toBe(dialog.getByRole('figure'));
    expect(dialog.queryByRole('link', { name: 'Escuchar en Spotify' })).toBeNull();
    fireEvent.error(dialog.getByRole('figure').querySelector('img')!);
    expect(dialog.getByRole('figure').querySelector('img')?.getAttribute('src')).toBe('./icon.svg');
  } finally { window.history.replaceState({}, '', '/'); vi.unstubAllGlobals(); }
});
