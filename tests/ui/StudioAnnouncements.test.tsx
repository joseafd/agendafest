import { render, screen, fireEvent } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { includeAnnouncements } from '../../src/services/studioAnnouncements';
import { catalogEdition, getCatalogArtists } from '../../src/services/festivalCatalog';
import { readFollowedEditionIds } from '../../src/services/festivalFollowing';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { GlobalHome } from '../../src/components/GlobalHome';

const source = 'https://example.org/official';
const initial = {
  id:'prueba-2099',festivalId:'prueba',name:'Prueba',year:2099,source,
  location:'',startDate:'',endDate:'',timezone:'',reviewedOn:'2026-12-27',artists:[]
};
it('muestra el primer anuncio sin calendario ficticio y conserva el seguimiento al completar el programa', () => {
  localStorage.clear();
  const catalog = includeAnnouncements([],null,[initial]);
  const edition = catalogEdition(catalog[0]);
  expect(edition.config.year).toBe(2099);
  expect(edition.days).toEqual([]);
  const home = render(<GlobalHome editions={[edition]} catalog={catalog} language="es" onSelectEdition={vi.fn()} onChangeLanguage={vi.fn()} />);
  expect(screen.getAllByText(/Fechas por confirmar/).length).toBeGreaterThan(0);
  expect(document.body.textContent).not.toMatch(/Invalid Date|undefined|NaN|Finalizado/);
  fireEvent.click(screen.getByRole('button',{name:'Seguir Prueba'}));
  home.unmount();
  const page = render(<CatalogFestivalPreview entry={catalog[0]} config={edition.config} language="es" onBack={vi.fn()} />);
  expect(screen.getByText('Fechas por confirmar')).toBeTruthy();
  expect(screen.getByText('Anuncio oficial').getAttribute('href')).toBe(source);
  page.unmount();
  const updated = {...initial,startDate:'2099-06-07',endDate:'2099-06-08',location:'Avilés',timezone:'Europe/Madrid',
    artists:[{name:'Grupo',source,day:'2099-06-07',stage:'Principal'}]};
  const [entry] = includeAnnouncements([],{},[updated]);
  expect(readFollowedEditionIds([catalogEdition(entry)])).toContain(initial.id);
  expect(getCatalogArtists(entry)?.[0].programme).toEqual({date:updated.startDate,stage:'Principal',updatedOn:initial.reviewedOn});
  expect(includeAnnouncements([entry],{},[initial])).toEqual([entry]);
  expect(includeAnnouncements([],{[initial.id]:edition},[initial])).toEqual([]);
  localStorage.clear();
});
