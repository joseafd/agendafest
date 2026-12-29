import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { EditionBoundary } from '../../src/components/EditionBoundary';

function Unavailable(): never {
  throw new TypeError('Failed to fetch dynamically imported module');
}

it('aísla la ficha no descargada y permite abrir otra edición y recuperar la agenda', () => {
  const agenda = vi.fn(), retry = vi.fn();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const view = (missing: boolean) => <>
    <nav>AgendaFest</nav>
    <EditionBoundary key={missing ? 'roadburn' : 'karm'} language="es" onAgenda={agenda} onRetry={retry}>
      {missing ? <Unavailable /> : <h1>Karmøygeddon</h1>}
    </EditionBoundary>
  </>;
  try {
    const {rerender} = render(view(true));
    expect(screen.getByRole('navigation')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('sin conexión');
    fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));
    fireEvent.click(screen.getByRole('button',{name:'Volver a Mi agenda'}));
    expect(retry).toHaveBeenCalledOnce();
    expect(agenda).toHaveBeenCalledOnce();
    rerender(view(false));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Karmøygeddon')).toBeTruthy();
  } finally { error.mockRestore(); }
});
