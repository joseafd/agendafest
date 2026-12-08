import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FestivalEdition } from '../../src/data/festivalData';
import { GlobalHome } from '../../src/components/GlobalHome';
import { editions as baseEditions } from './fixtures';

const makeEdition = (
  id: string,
  name: string,
  startDate: string,
  endDate: string,
): FestivalEdition => ({
  ...baseEditions[0],
  config: {
    ...baseEditions[0].config,
    edicionId: id,
    festivalId: id.replace(/-\d{4}$/, ''),
    festivalName: name,
    visibleName: name,
    startDate,
    endDate,
  },
});

describe('Explorar y seguir festivales', () => {
  const roadburn = makeEdition('roadburn-2027', 'Roadburn 2027', '2027-04-15', '2027-04-18');
  const resu = makeEdition('resurrection-fest-2027', 'Resurrection Fest 2027', '2027-06-30', '2027-07-03');
  const pastResu = makeEdition('resurrection-fest-2026', 'Resurrection Fest 2026', '2026-07-01', '2026-07-04');
  const getExplorer = () => within(screen.getByRole('region', { name: 'Explorar festivales' }));
  const showHome = (editions = [roadburn, resu, pastResu], onSelectEdition = vi.fn()) =>
    render(<GlobalHome editions={editions} onSelectEdition={onSelectEdition} language="es" onChangeLanguage={vi.fn()} />);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 12, 0, 0));
    window.localStorage.clear();
  });

  afterEach(() => vi.useRealTimers());

  it('combina país, provincia, mes y género sin mezclar ediciones', () => {
    showHome();
    const explorer = getExplorer();
    const country = explorer.getByRole('combobox', { name: 'País' });
    const region = explorer.getByRole('combobox', { name: 'Provincia o región' });
    fireEvent.change(country, { target: { value: 'ES' } });
    expect(explorer.queryByRole('option', { name: 'Noord-Brabant' })).toBeNull();
    fireEvent.change(region, { target: { value: 'Lugo' } });
    fireEvent.change(explorer.getByRole('combobox', { name: 'Mes' }), { target: { value: '7' } });
    fireEvent.change(explorer.getByRole('combobox', { name: 'Género' }), { target: { value: 'punk' } });
    expect(explorer.getAllByRole('listitem')).toHaveLength(1);
    expect(explorer.getByRole('button', { name: /^Resurrection Fest 2027/ })).toBeTruthy();
    fireEvent.click(explorer.getByRole('checkbox', { name: 'Incluir finalizados' }));
    expect(explorer.getAllByRole('listitem')).toHaveLength(2);
    expect((region as HTMLSelectElement).value).toBe('Lugo');
    fireEvent.change(country, { target: { value: 'NL' } });
    expect((region as HTMLSelectElement).value).toBe('');
    expect(explorer.queryAllByRole('listitem')).toHaveLength(0);
    fireEvent.click(explorer.getByRole('button', { name: 'Limpiar filtros' }));
    expect(explorer.getAllByRole('listitem')).toHaveLength(2);
  });

  it('recuerda el último festival seguido que se abrió y relega los filtros', () => {
    const onSelectEdition = vi.fn();
    const first = showHome(undefined, onSelectEdition);
    const explorer = getExplorer();
    fireEvent.click(explorer.getByRole('button', { name: 'Seguir Roadburn 2027' }));
    fireEvent.click(explorer.getByRole('button', { name: 'Seguir Resurrection Fest 2027' }));
    fireEvent.click(explorer.getByRole('button', { name: /^Resurrection Fest 2027/ }));
    expect(onSelectEdition).toHaveBeenLastCalledWith('resurrection-fest-2027');
    first.unmount();

    showHome();
    const preferred = within(screen.getByRole('region', { name: 'Tu festival' }));
    expect(preferred.getByRole('button', { name: /^Resurrection Fest 2027\./ })).toBeTruthy();
    expect(getExplorer().queryByRole('combobox', { name: 'País' })).toBeNull();
    expect(getExplorer().getByRole('button', { name: 'Explorar festivales' }).getAttribute('aria-expanded')).toBe('false');
    expect(within(document.getElementById('my-festivals-section')!).getByRole('button', { name: /^Roadburn 2027\./ })).toBeTruthy();
    fireEvent.click(preferred.getByRole('button', { name: 'Dejar de seguir Resurrection Fest 2027' }));
    expect(within(screen.getByRole('region', { name: 'Tu festival' })).getByRole('button', { name: /^Roadburn 2027\./ })).toBeTruthy();
  });

  it('conserva el seguimiento al pasar a la siguiente edición', () => {
    window.localStorage.setItem('af_followed_editions', JSON.stringify([pastResu.config.edicionId]));
    showHome();
    expect(within(screen.getByRole('region', { name: 'Tu festival' })).getByRole('button', { name: /^Resurrection Fest 2027\./ })).toBeTruthy();
  });

  it('pagina 300 festivales y busca también entre los que todavía no se muestran', () => {
    showHome(Array.from({ length: 300 }, (_, index) =>
      makeEdition(`festival-${index}-2027`, `Festival ${index}`, '2027-06-01', '2027-06-03')));
    const explorer = getExplorer();
    expect(explorer.getByText('Festivales encontrados · 300')).toBeTruthy();
    expect(explorer.getAllByRole('listitem')).toHaveLength(12);
    fireEvent.click(explorer.getByRole('button', { name: 'Ver más festivales' }));
    expect(explorer.getAllByRole('listitem')).toHaveLength(24);
    fireEvent.change(explorer.getByRole('searchbox'), { target: { value: 'Festival 299' } });
    expect(explorer.getAllByRole('listitem')).toHaveLength(1);
    expect(explorer.getByRole('button', { name: /^Festival 299/ })).toBeTruthy();
  });
});

describe('Próximos festivales', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 4, 12, 0, 0));
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('excluye los festivales finalizados del modal Ver todos', async () => {
    const festivalEditions = [
      makeEdition('festival-finalizado-2026', 'Festival finalizado', '2026-07-01', '2026-07-03'),
      makeEdition('festival-en-curso-2026', 'Festival en curso', '2026-08-03', '2026-08-05'),
      makeEdition('festival-proximo-a-2026', 'Festival próximo A', '2026-08-10', '2026-08-11'),
      makeEdition('festival-proximo-b-2026', 'Festival próximo B', '2026-09-10', '2026-09-11'),
    ];

    render(
      <GlobalHome
        editions={festivalEditions}
        onSelectEdition={vi.fn()}
        language="es"
        onChangeLanguage={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));

    const dialog = screen.getByRole('dialog', { name: 'Próximos festivales' });
    expect(within(dialog).getByText('Festival en curso')).toBeTruthy();
    expect(within(dialog).getByText('Festival próximo A')).toBeTruthy();
    expect(within(dialog).getByText('Festival próximo B')).toBeTruthy();
    expect(within(dialog).queryByText('Festival finalizado')).toBeNull();
  });

  it('presenta como próxima cita el festival vigente o futuro más cercano', () => {
    const festivalEditions = [
      makeEdition('festival-finalizado-2026', 'Festival finalizado', '2026-07-01', '2026-07-03'),
      makeEdition('festival-proximo-b-2026', 'Festival próximo B', '2026-09-10', '2026-09-11'),
      makeEdition('festival-proximo-a-2026', 'Festival próximo A', '2026-08-10', '2026-08-11'),
    ];

    render(
      <GlobalHome
        editions={festivalEditions}
        onSelectEdition={vi.fn()}
        language="es"
        onChangeLanguage={vi.fn()}
      />,
    );

    const upcomingSection = document.getElementById('upcoming-festivals-section');
    expect(upcomingSection).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Tu próxima cita' })).toBeTruthy();
    expect(within(upcomingSection!).getAllByText(/tu próxima cita/i)).toHaveLength(1);
    expect(within(upcomingSection!).getByRole('button', { name: /^Festival próximo A\./ })).toBeTruthy();
    expect(within(upcomingSection!).queryByRole('button', { name: /^Festival finalizado\./ })).toBeNull();
  });

  it('oculta Ver todos en Mis festivales cuando solo hay festivales finalizados guardados', () => {
    const festivalEditions = [
      makeEdition('festival-finalizado-a-2026', 'Festival finalizado A', '2026-07-01', '2026-07-03'),
      makeEdition('festival-finalizado-b-2026', 'Festival finalizado B', '2026-07-05', '2026-07-07'),
      makeEdition('festival-finalizado-c-2026', 'Festival finalizado C', '2026-07-10', '2026-07-12'),
    ];
    window.localStorage.setItem(
      'af_followed_editions',
      JSON.stringify(festivalEditions.map((edition) => edition.config.edicionId)),
    );

    render(
      <GlobalHome
        editions={festivalEditions}
        onSelectEdition={vi.fn()}
        language="es"
        onChangeLanguage={vi.fn()}
      />,
    );

    const myFestivalsSection = document.getElementById('my-festivals-section');
    expect(myFestivalsSection).not.toBeNull();
    expect(within(myFestivalsSection!).queryByRole('button', { name: 'Ver todos' })).toBeNull();
  });
});
