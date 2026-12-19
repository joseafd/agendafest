import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import studioHtml from '../../importador/public/index.html?raw';
import studioScript from '../../importador/public/artist-studio.js?raw';

it('permite buscar, revisar y guardar una corrección desde la interfaz de Studio', async () => {
  const parsed = new DOMParser().parseFromString(studioHtml, 'text/html');
  const card = parsed.querySelector('#artistSearchForm')?.parentElement;
  document.body.append(card!);
  const artist = { id: 'af-12345678901234567890', name: 'Alpha', sources: [], fields: { instagramUrl: 'https://instagram.com/alpha' }, locked: [] };
  const fields = { displayName: ['Nombre visible', 150], instagramUrl: ['Instagram', 500], genre: ['Géneros (máximo 2, separados por coma)', 150] };
  const mock = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ total: 1, artists: [artist] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ artist, fields, revision: 'original' }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ artist: { ...artist, fields: { instagramUrl: 'https://instagram.com/alphaofficial' }, locked: ['instagramUrl'] }, fields, revision: 'saved' }) });
  vi.stubGlobal('fetch', mock);
  try {
    new Function(studioScript)();
    const form = within(document.getElementById('artistSearchForm')!);
    fireEvent.change(form.getByRole('searchbox', { name: 'Buscar una banda' }), { target: { value: 'Alpha' } });
    fireEvent.submit(document.getElementById('artistSearchForm')!);
    fireEvent.click(await screen.findByRole('button', { name: 'Alpha', exact: true }));
    const input = await screen.findByRole('textbox', { name: 'Instagram', exact: true });
    expect(screen.getByRole('link', { name: 'Abrir Instagram para comprobar' }).getAttribute('href')).toBe('https://instagram.com/alpha');
    fireEvent.change(input, { target: { value: 'https://instagram.com/alphaofficial' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Géneros (máximo 2, separados por coma)' }), { target: { value: 'Post-metal, Doom metal' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Instagram: verificado y bloqueado' }));
    fireEvent.submit(document.getElementById('artistEditor')!);
    expect(await screen.findByText(/Ficha guardada en local/)).toBeTruthy();
    expect(mock).toHaveBeenLastCalledWith('/api/artists/' + artist.id, expect.objectContaining({ method: 'PUT' }));
    expect(JSON.parse(mock.mock.calls.at(-1)?.[1].body)).toEqual({ revision: 'original', patch: { instagramUrl: 'https://instagram.com/alphaofficial', genre: 'Post-metal, Doom metal' }, locked: ['instagramUrl'], source: null });
  } finally { card?.remove(); vi.unstubAllGlobals(); }
});
