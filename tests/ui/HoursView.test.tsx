import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HoursView } from '../../src/components/HoursView';
import type { Act } from '../../src/data/festivalData';
import { acts, days, stages } from './fixtures';

const nightActs: Act[] = [
  {
    id: '2026-08-01-late',
    band: 'Después de medianoche',
    stage: 'Segundo',
    start: '01:00',
    end: '02:00',
    startMinutes: 660,
    endMinutes: 720,
    duration: 60,
  },
  {
    id: '2026-08-01-before',
    band: 'Antes de medianoche',
    stage: 'Principal',
    start: '23:00',
    end: '00:00',
    startMinutes: 540,
    endMinutes: 600,
    duration: 60,
  },
];

describe('Agenda por horas', () => {
  it('mantiene el orden cronológico cuando el festival continúa pasada la medianoche', () => {
    render(
      <HoursView
        acts={nightActs}
        favorites={[]}
        onToggleFavorite={vi.fn()}
        onSelectAct={vi.fn()}
        currentTimeMinutes={0}
        shouldShowLive={false}
        conflictActIds={new Set()}
        dayStartHour={14}
        editionStages={stages}
        days={days}
      />,
    );

    const before = screen.getByText('Antes de medianoche');
    const after = screen.getByText('Después de medianoche');
    expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('separa la apertura de la ficha y la acción de guardar en Mi agenda', async () => {
    const user = userEvent.setup();
    const onSelectAct = vi.fn();
    const onToggleFavorite = vi.fn();

    render(
      <HoursView
        acts={[nightActs[0]]}
        favorites={[]}
        onToggleFavorite={onToggleFavorite}
        onSelectAct={onSelectAct}
        currentTimeMinutes={0}
        shouldShowLive={false}
        conflictActIds={new Set()}
        dayStartHour={14}
        editionStages={stages}
        days={days}
      />,
    );

    await user.click(screen.getByRole('button', { name: `Guardar en Mi agenda: ${nightActs[0].band} · ${nightActs[0].start}` }));
    expect(onToggleFavorite).toHaveBeenCalledOnce();
    expect(onSelectAct).not.toHaveBeenCalled();

    await user.click(screen.getByText('Después de medianoche'));
    expect(onSelectAct).toHaveBeenCalledWith(nightActs[0]);
  });

  it('no muestra DIRECTO fuera de las fechas del festival aunque coincida la hora', () => {
    render(
      <HoursView
        acts={[nightActs[0]]}
        favorites={[]}
        onToggleFavorite={vi.fn()}
        onSelectAct={vi.fn()}
        currentTimeMinutes={690}
        shouldShowLive={false}
        conflictActIds={new Set()}
        dayStartHour={14}
        editionStages={stages}
        days={days}
      />,
    );

    expect(screen.queryByText('● DIRECTO')).toBeNull();
  });
  it('distingue selección y solape y muestra los minutos coincidentes', () => {
    const second = { ...acts.beta, start: '18:55', startMinutes: 295 };
    const { container } = render(
      <HoursView acts={[acts.alpha, second]} favorites={[acts.alpha.id, second.id]}
        onToggleFavorite={vi.fn()} onSelectAct={vi.fn()} currentTimeMinutes={0} shouldShowLive={false}
        conflictActIds={new Set([acts.alpha.id, second.id])}
        conflicts={[{ first: acts.alpha, second, overlapMinutes: 5 }]}
        dayStartHour={14} editionStages={stages} days={days} />
    );
    expect(screen.getAllByText('Solape · 5 min')).toHaveLength(2);
    expect(container.querySelectorAll('[data-saved=true][data-clash=true]')).toHaveLength(2);
    expect(container.querySelector('.af-clash-detail')?.textContent).toBe('Beta');
  });
});
