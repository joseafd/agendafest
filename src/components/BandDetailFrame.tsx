import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft } from 'lucide-react';
import { platform } from '../services/platform';
import type { Language } from '../utils/translations';
import './FestivalProgramme.css';
import './BandDetailFrame.css';

const copy = {
  es: { back: 'Volver al cartel' },
  en: { back: 'Back to the lineup' },
  fr: { back: 'Retour à la programmation' },
};

interface BandDetailFrameProps {
  name: string;
  festival: string;
  language: Language;
  onClose: () => void;
  suspended?: boolean;
  artwork?: ReactNode;
  headerAction?: ReactNode;
  backLabel?: string;
  variant?: 'poster';
  children: ReactNode;
}

export function BandDetailFrame({ name, festival, language, onClose, suspended = false, artwork, headerAction, backLabel, variant, children }: BandDetailFrameProps) {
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
    <div className={`af-band-detail-overlay af-programme-palette${variant === 'poster' ? ' af-artwork-overlay' : ''}`} onClick={onClose} inert={suspended}>
      <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`af-band-detail${variant === 'poster' ? ' af-artwork-dialog' : ''}`} onClick={event => event.stopPropagation()} onKeyDown={onKeyDown}>
        <header className={`af-band-detail-header${headerAction ? " af-band-detail-header--action" : ""}`}>
          <button ref={back} type="button" className="af-band-detail-back" onClick={onClose}>
            <ArrowLeft size={17} aria-hidden="true" /> {backLabel ?? copy[language].back}
          </button>
          {headerAction && <div className="af-band-detail-header-action">{headerAction}</div>}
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

export function BandDetailExternalLink({ href, children, iconLabel }: { href: string; children: ReactNode; iconLabel?: string }) {
  function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    platform.openExternalUrl(event.currentTarget.href, 'new-window');
  }
  return <a className={iconLabel ? 'af-band-detail-link af-band-profile-icon' : 'af-band-detail-link'}
    href={href} target="_blank" rel="noopener noreferrer" aria-label={iconLabel} title={iconLabel} onClick={open}>{children}</a>;
}
