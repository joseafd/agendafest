import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalHome } from '../../src/components/GlobalHome';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { catalogEdition, fetchFestivalCatalog, getInitialFestivalCatalog, readFestivalCatalog } from '../../src/services/festivalCatalog';
import seed from '../../src/data/festivalCatalogSeed.json';

describe('Catálogo automático', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 12, 0));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('filtra las fichas que llegan del catálogo sin depender de la lista manual', () => {
    const catalog = getInitialFestivalCatalog();
    render(<GlobalHome editions={catalog.map(catalogEdition)} catalog={catalog} language="es" onSelectEdition={vi.fn()} onChangeLanguage={vi.fn()} />);
    const explorer = within(screen.getByRole('region', { name: 'Explorar festivales' }));
    fireEvent.change(explorer.getByRole('combobox', { name: 'País' }), { target: { value: 'FR' } });
    fireEvent.change(explorer.getByRole('combobox', { name: 'Provincia o región' }), { target: { value: 'Loire-Atlantique' } });
    fireEvent.change(explorer.getByRole('combobox', { name: 'Género' }), { target: { value: 'metal' } });
    expect(explorer.getByRole('button', { name: /^Hellfest / })).toBeTruthy();
    expect(explorer.queryByRole('button', { name: /^Graspop / })).toBeNull();
  });

  it('enlaza el cartel sin presentar horarios ni ocultar la procedencia', () => {
    const entry = getInitialFestivalCatalog().find(item => item.festivalId === 'hellfest')!;
    render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} language="es" onBack={vi.fn()} />);
    expect(screen.getByText(/Horarios no disponibles en AgendaFest/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Consultar cartel en la web del festival' }).getAttribute('href')).toBe(entry.lineup);
    expect(screen.getByRole('link', { name: /Loire-Atlantique/ }).getAttribute('href')).toBe(entry.evidence.region);
  });

  it('no reemplaza el registro válido por una consulta fallida o por enlaces inseguros', async () => {
    const newcomer = {
      ...seed.editions[0], id: 'auto-festival-example-2027', festivalId: 'auto-festival-example',
      name: 'Festival Ejemplo', source: 'https://festival.example/', lineup: '',
    };
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ version: 1, editions: [newcomer] }) })
      .mockResolvedValueOnce({ ok: false });
    vi.stubGlobal('fetch', fetch);
    const { signal } = new AbortController();
    expect(await fetchFestivalCatalog(signal)).toHaveLength(3);
    await expect(fetchFestivalCatalog(signal)).rejects.toThrow();
    expect(getInitialFestivalCatalog().map(entry => entry.id)).toContain(newcomer.id);
    expect(readFestivalCatalog({ version: 1, editions: [{ ...newcomer, lineup: 'javascript:alert(0)' }] })).toBeNull();
    expect(readFestivalCatalog({ version: 1, editions: [{ ...newcomer, startDate: '2027-02-31' }] })).toBeNull();
  });
});
