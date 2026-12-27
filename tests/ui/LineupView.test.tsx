import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LineupView } from '../../src/components/LineupView';
import { acts, days, stages } from './fixtures';

describe('LINE-UP', () => {
  it('muestra la selección de actuaciones con fotos y permite volver a todos los horarios', () => {
    function Harness() {
      const [personal, setPersonal] = useState(true);
      return <LineupView days={days} stages={stages} selectedDayId={days[0].id} onSelectDay={vi.fn()} onSelectAct={vi.fn()} favorites={[acts.alpha.id]} onToggleFavorite={vi.fn()} onBackToHome={vi.fn()} festivalName="Festival" language="es" agendaMode personal={personal} onChangePersonal={setPersonal} />;
    }
    render(<Harness />);
    expect(screen.getByRole('button', { name: 'Mi selección' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Alpha, 18:00/ }).querySelector('.af-artist-card-media')).toBeTruthy();
    expect(screen.queryByText('Beta')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Horarios completos' }));
    expect(screen.getByText('Beta')).toBeTruthy();
  });
  it('muestra la agenda fotográfica con horario real, escenario y acceso a la vista horaria', () => {
    const timetable = vi.fn();
    const select = vi.fn();
    render(<LineupView days={days} stages={stages} selectedDayId={days[0].id} onSelectDay={vi.fn()}
      onSelectAct={select} favorites={[acts.alpha.id]} onToggleFavorite={vi.fn()} onBackToHome={vi.fn()}
      festivalName="Festival de prueba" editionId="prueba-2026" language="es" agendaMode onScheduleChange={timetable} />);
    expect(screen.getByRole('heading', { name: 'Horarios' })).toBeTruthy();
    const card = screen.getByRole('button', { name: /Alpha, 18:00/ });
    const rows = [...card.querySelectorAll('.lineup-card-copy > span')];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toMatch(/18:00.*19:00/);
    expect(rows[1].textContent).toBe('Principal');
    expect(screen.getByRole('button', { name: 'Quitar actuación de Mi agenda: Alpha' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Principal' }));
    expect(screen.queryByText('Beta')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cronología' }));
    expect(timetable).toHaveBeenCalledWith('stages');
    expect(select).not.toHaveBeenCalled();
  });
  it('cambia de día, restablece TODOS y muestra únicamente las actuaciones correctas', async () => {
    const user = userEvent.setup();

    function Harness() {
      const [selectedDayId, setSelectedDayId] = useState(days[0].id);
      return (
        <LineupView
          days={days}
          stages={stages}
          selectedDayId={selectedDayId}
          onSelectDay={setSelectedDayId}
          onSelectAct={vi.fn()}
          favorites={[]}
          onToggleFavorite={vi.fn()}
          onBackToHome={vi.fn()}
          festivalName="Festival de prueba"
          language="es"
        />
      );
    }

    render(<Harness />);

    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(screen.getByText('Beta')).toBeTruthy();
    const alphaCard = screen.getByRole('button', { name: /Alpha, 18:00/ });
    const metadata = () => [...screen.getByRole('button', { name: /Alpha, 18:00/ }).querySelectorAll('.lineup-card-copy > span')].map(element => element.textContent);
    expect(metadata()).toEqual([new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(days[0].id + 'T00:00:00Z')), 'Principal', '18:00 · 19:00']);
    expect(alphaCard.querySelector('.lineup-card-stage')?.textContent).toBe('Principal');

    await user.click(screen.getByRole('button', { name: 'Principal' }));
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(screen.queryByText('Beta')).toBeNull();
    expect(metadata()[1]).toBe('Principal');

    const sunday = screen.getByRole('button', { name: /domingo/i });
    expect(sunday.textContent?.match(/domingo/gi)).toHaveLength(1);
    expect(sunday.textContent).toContain('2');
    await user.click(sunday);

    expect(screen.queryByText('Alpha')).toBeNull();
    expect(screen.getByText('Gamma')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'TODOS' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('permite abrir una banda y alternar su estado de favorita', async () => {
    const user = userEvent.setup();
    const onSelectAct = vi.fn();

    function Harness() {
      const [favorites, setFavorites] = useState<string[]>([]);
      return (
        <LineupView
          days={days}
          stages={stages}
          selectedDayId={days[0].id}
          onSelectDay={vi.fn()}
          onSelectAct={onSelectAct}
          favorites={favorites}
          onToggleFavorite={(id) => {
            setFavorites((current) => current.includes(id)
              ? current.filter((favoriteId) => favoriteId !== id)
              : [...current, id]);
          }}
          onBackToHome={vi.fn()}
          festivalName="Festival de prueba"
          editionId="prueba-2026"
          language="es"
        />
      );
    }

    render(<Harness />);

    const follow = await screen.findByRole('button', { name: 'Seguir banda: Alpha' });
    await user.click(follow);
    expect(follow.getAttribute('aria-pressed')).toBe('true');
    const card = follow.closest('article');
    expect(card?.querySelector('.af-artist-card-media')?.nextElementSibling?.classList.contains('lineup-card-copy')).toBe(true);
    expect(onSelectAct).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Guardar actuación en Mi agenda: Alpha' }));
    expect(screen.getByRole('button', { name: 'Quitar actuación de Mi agenda: Alpha' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Alpha, 18:00/ }));
    expect(onSelectAct).toHaveBeenCalledWith(acts.alpha);

    fireEvent.error(screen.getByAltText('Alpha'));
    expect(screen.getByAltText('Alpha').getAttribute('src')).toContain('icon.svg');
  });
});
