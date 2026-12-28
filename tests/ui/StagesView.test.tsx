import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StagesView } from '../../src/components/StagesView';
import { acts, stages } from './fixtures';

describe('Agenda por escenarios', () => {
  it('oculta la línea horaria y LIVE fuera de las fechas del festival', () => {
    const { container } = render(
      <StagesView
        acts={[acts.alpha, { ...acts.beta, start: '00:00', end: '00:00', duration: 0 }]}
        stages={['Principal']}
        favorites={[]}
        onToggleFavorite={vi.fn()}
        onSelectAct={vi.fn()}
        currentTimeMinutes={270}
        shouldShowLive={false}
        conflictActIds={new Set()}
        dayStartHour={14}
        dayEndHour={4}
        editionStages={stages}
      />,
    );

    expect(container.querySelector('#timeline-now-marker')).toBeNull();
    expect(screen.queryByText('● LIVE')).toBeNull();
    expect(screen.getByText('Sin horario confirmado')).toBeTruthy();
    expect(container.querySelector('.af-stage-pending')?.textContent).toContain('Beta');
    expect(screen.queryByText('00:00 - 00:00')).toBeNull();
  });
  it('distingue selección y solape y muestra los minutos coincidentes', () => {
    const second = { ...acts.beta, start: '18:55', startMinutes: 295 };
    const { container } = render(
      <StagesView acts={[acts.alpha, second]} favorites={[acts.alpha.id, second.id]}
        onToggleFavorite={vi.fn()} onSelectAct={vi.fn()} currentTimeMinutes={0} shouldShowLive={false}
        conflictActIds={new Set([acts.alpha.id, second.id])}
        conflicts={[{ first: acts.alpha, second, overlapMinutes: 5 }]}
        dayStartHour={14} editionStages={stages} dayEndHour={4} stages={['Principal', 'Segundo']} />
    );
    expect(screen.getAllByText('Solape · 5 min')).toHaveLength(2);
    expect(container.querySelectorAll('[data-saved=true][data-clash=true]')).toHaveLength(2);
    expect(container.querySelectorAll('.af-overlap-segment')).toHaveLength(2);
  });
});
