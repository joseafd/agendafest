import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FestivalEditionHero } from '../../src/components/FestivalEditionHero';
import { resurrection2027 } from '../../src/data/resurrection2027';

function renderHero() {
  return render(<FestivalEditionHero config={resurrection2027.config} country="España" language="es"
    video="/hero.mp4" poster="/fallback.jpg" followed={false} onFollow={() => {}} />);
}

describe('Vídeo de la cabecera de edición', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('solo monta el vídeo al entrar en pantalla y conserva la imagen si falla', () => {
    let updateVisibility: (visible: boolean) => void = () => { throw new Error('Cabecera no observada'); };
    vi.stubGlobal('matchMedia', () => new EventTarget());
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) {
        updateVisibility = visible => callback([{ isIntersecting: visible } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
      }
      observe() {}
      disconnect() {}
    });
    const { container } = renderHero();
    expect(container.querySelector('video')).toBeNull();
    act(() => updateVisibility(true));
    const video = container.querySelector('video')!;
    expect(video).toBeTruthy();
    expect(video.muted && video.loop && video.playsInline).toBe(true);
    fireEvent.playing(video);
    expect(video.dataset.playing).toBe('true');
    act(() => updateVisibility(false));
    expect(container.querySelector('video')).toBeNull();
    act(() => updateVisibility(true));
    const resumed = container.querySelector('video')!;
    expect(resumed.dataset.playing).toBe('false');
    fireEvent.error(resumed);
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/fallback.jpg');
    expect(screen.getByRole('heading', { name: resurrection2027.config.visibleName })).toBeTruthy();
  });

  it('no monta el vídeo si el usuario prefiere reducir el movimiento', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: true }));
    const { container } = renderHero();
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/fallback.jpg');
  });
});
