import { readFileSync } from 'node:fs';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FestivalEditionHero } from '../../src/components/FestivalEditionHero';
import { watchedHeroVideo, festivalHeroLogo, editionHeroVideo } from '../../src/data/festivalEditionPresentation';
import { resurrection2027 } from '../../src/data/resurrection2027';

function renderHero() {
  return render(<FestivalEditionHero config={resurrection2027.config} country="España" language="es"
    video="/hero.mp4" logo="/logo.webp" followed={false} onFollow={() => {}} />);
}

describe('Vídeo de la cabecera de edición', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('usa recursos oficiales del piloto y solo acepta clips publicados por el monitor', () => {
    expect(editionHeroVideo('z-live-2027')).toContain('z-live-2027-hero.mp4');
    expect(festivalHeroLogo('z-live')).toContain('z-live-wordmark.webp');
    expect(festivalHeroLogo('graspop-metal-meeting')).toBeTruthy();
    expect(festivalHeroLogo('wacken-open-air')).toBeTruthy();
    expect(watchedHeroVideo('wacken-open-air-2027', true)).toContain('/festival-catalog-state/hero-media/wacken-open-air-2027.mp4');
    expect(watchedHeroVideo('wacken-open-air-2027', 'https://otro.example/video.mp4')).toBeUndefined();
    expect(watchedHeroVideo('../otro', true)).toBeUndefined();
  });

  it('reserva una zona estable para la identidad, sin cambiar al reproducir el vídeo', () => {
    const css = readFileSync('src/components/FestivalEditionHero.css', 'utf8');
    expect(css).toMatch(/\.af-edition-hero h1\s*\{[^}]*min-block-size:/);
    expect(css).toMatch(/\.af-edition-hero h1 img\s*\{[^}]*height: var\(--af-hero-logo-height\)/);
    expect(css).not.toMatch(/\.af-edition-hero[^{}]*:has\(video[^{}]*h1/);
  });

  it('solo monta el vídeo al entrar en pantalla y conserva el logotipo si falla', () => {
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
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/logo.webp');
    expect(screen.getByRole('heading', { name: resurrection2027.config.festivalName })).toBeTruthy();
  });

  it('sin clip muestra el logotipo y si falla muestra el nombre', () => {
    const { container } = render(<FestivalEditionHero config={resurrection2027.config} language="es"
      logo="/logo.webp" followed={false} onFollow={() => {}} />);
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelectorAll('img')).toHaveLength(1);
    fireEvent.error(container.querySelector('img')!);
    expect(screen.getByRole('heading', { name: resurrection2027.config.visibleName })).toBeTruthy();
  });

  it('no monta el vídeo si el usuario prefiere reducir el movimiento', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: true }));
    const { container } = renderHero();
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/logo.webp');
  });
});
