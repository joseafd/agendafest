import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { HomeHeader } from '../../src/components/HomeHeader';
import type { Language } from '../../src/utils/translations';

it('muestra iconos gráficos locales de España, Reino Unido y Francia, con etiquetas accesibles', () => {
  function Example() {
    const [language, setLanguage] = useState<Language>('es');
    return <HomeHeader language={language} onChangeLanguage={setLanguage} onOpenPwaGuide={vi.fn()}
      onScrollToSection={vi.fn()} onFocusSearch={vi.fn()} onOpenBands={vi.fn()} onOpenQuickAgenda={vi.fn()}
      onOpenLastNews={vi.fn()} onOpenCredits={vi.fn()} />;
  }
  render(<Example />);
  for (const [label, lang] of [['Cambiar idioma', 'es'], ['Change language', 'en'], ['Changer de langue', 'fr']]) {
    const button = screen.getByRole('button', { name: label });
    expect(button.querySelector(`.af-language-flag--${lang}`)?.getAttribute('aria-hidden')).toBe('true');
    expect(button.textContent).toBe('');
    fireEvent.click(button);
  }
  expect(screen.getByRole('button', { name: 'Cambiar idioma' }).querySelector('.af-language-flag--es')).toBeTruthy();
});

it('agrupa accesos y devuelve el foco al cerrar el menú con Escape', () => {
  const onOpenBands = vi.fn();
  render(<HomeHeader language="es" onChangeLanguage={vi.fn()} onOpenPwaGuide={vi.fn()}
    onScrollToSection={vi.fn()} onFocusSearch={vi.fn()} onOpenBands={onOpenBands}
    onOpenQuickAgenda={vi.fn()} onOpenLastNews={vi.fn()} onOpenCredits={vi.fn()} />);
  const trigger = screen.getByRole('button', { name: 'Abrir menú' });
  fireEvent.click(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cerrar menú' }));
  fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Créditos' }));
  fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cerrar menú' }));
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Mis bandas', exact: true }));
  expect(onOpenBands).toHaveBeenCalledWith('saved');
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Explorar bandas', exact: true }));
  expect(onOpenBands).toHaveBeenCalledWith('discover');
});
