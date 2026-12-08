import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft } from 'lucide-react';
import { platform } from '../services/platform';
import type { Language } from '../utils/translations';
import './BandDetailFrame.css';

const copy = {
  es: { back: 'Volver al cartel', spotify: 'Escuchar en Spotify' },
  en: { back: 'Back to the lineup', spotify: 'Listen on Spotify' },
  fr: { back: 'Retour à la programmation', spotify: 'Écouter sur Spotify' },
};

interface BandDetailFrameProps {
  name: string;
  festival: string;
  language: Language;
  onClose: () => void;
  suspended?: boolean;
  artwork?: ReactNode;
  children: ReactNode;
}

export function BandDetailFrame({ name, festival, language, onClose, suspended = false, artwork, children }: BandDetailFrameProps) {
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (!suspended && !panel.current?.contains(document.activeElement)) back.current?.focus({ preventScroll: true });
  }, [suspended]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
    if (event.key !== 'Tab' || !panel.current) return;
    const controls = Array.from(panel.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], iframe, [tabindex]:not([tabindex="-1"])',
    )).filter(control => control.tabIndex >= 0);
    const first = controls[0];
    const last = controls.at(-1);
    if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  return createPortal(
    <div className="af-band-detail-overlay" onClick={onClose} inert={suspended}>
      <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="af-band-detail" onClick={event => event.stopPropagation()} onKeyDown={onKeyDown}>
        <header className="af-band-detail-header">
          <button ref={back} type="button" className="af-band-detail-back" onClick={onClose}>
            <ArrowLeft size={17} aria-hidden="true" /> {copy[language].back}
          </button>
          <p>{festival}</p>
          <h2 id={titleId}>{name}</h2>
        </header>
        <div className="af-band-detail-body">
          {artwork && <figure className="af-band-detail-artwork">{artwork}</figure>}
          {children}
        </div>
      </section>
    </div>,
    document.body,
  );
}

export function BandDetailExternalLink({ href, children }: { href: string; children: ReactNode }) {
  function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    platform.openExternalUrl(event.currentTarget.href, 'new-window');
  }
  return <a className="af-band-detail-link" href={href} target="_blank" rel="noopener noreferrer" onClick={open}>{children}</a>;
}

export function BandDetailSpotifyLink({ href, language }: { href: string; language: Language }) {
  return (
    <BandDetailExternalLink href={href}>
      <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true">
        <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.563.387-.857.207-2.377-1.454-5.37-1.783-8.892-.982-.336.076-.67-.135-.746-.47-.077-.337.135-.67.47-.747 3.847-.876 7.143-.5 9.818 1.137.294.18.386.563.207.855zm1.223-2.723c-.226.367-.707.487-1.074.26-2.72-1.672-6.87-2.157-10.08-1.182-.413.125-.847-.107-.972-.52-.125-.413.107-.847.52-.972 3.676-1.115 8.243-.57 11.346 1.334.367.227.487.707.26 1.08zm.106-2.833C14.384 8.71 8.563 8.402 5.176 9.547c-.528.16-1.083-.14-1.243-.67-.16-.527.14-1.082.67-1.243 3.882-1.178 10.315-.956 14.39 1.462.476.282.63.896.347 1.372-.283.475-.897.63-1.373.348z" />
      </svg>
      {copy[language].spotify}
    </BandDetailExternalLink>
  );
}
