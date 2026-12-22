import { formatFestivalLocation } from '../utils/festivalLocation';
import { useLayoutEffect, useRef } from 'react';
import { ChevronRight, X } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { formatDatesByLang } from '../utils/translations';
import type { Language } from '../utils/translations';
import { FestivalPosterArtwork } from './FestivalPosterArtwork';

interface FestivalPosterListDialogProps {
  title: string;
  editions: FestivalEdition[];
  language: Language;
  onSelect: (id: string) => void;
  onDismiss: () => void;
}

const closeCopy = { es: 'Cerrar', en: 'Close', fr: 'Fermer' };

export function FestivalPosterListDialog({ title, editions, language, onSelect, onDismiss }: FestivalPosterListDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  const dismiss = () => {
    dialogRef.current?.close();
    onDismiss();
  };

  return (
    <dialog
      ref={dialogRef}
      className="af-poster-list-dialog"
      aria-labelledby="af-poster-list-title"
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
    >
      <div className="af-poster-list-panel">
        <header className="af-poster-list-header">
          <h2 id="af-poster-list-title">{title}</h2>
          <button className="af-icon-button" type="button" onClick={dismiss} aria-label={closeCopy[language]}>
            <X size={21} aria-hidden="true" />
          </button>
        </header>
        <ul className="af-poster-list">
          {editions.map(({ config }) => {
            const dates = formatDatesByLang(language, config.startDate, config.endDate);
            return (
              <li key={config.edicionId}>
                <button className="af-poster-list-entry" type="button"
                  aria-label={`${config.visibleName}. ${dates} · ${formatFestivalLocation(config.location, language)}`}
                  onClick={() => {
                    dialogRef.current?.close();
                    onSelect(config.edicionId);
                  }}>
                  <FestivalPosterArtwork festival={config} />
                  <span className="af-poster-list-copy">
                    <strong>{config.visibleName}</strong>
                    <span>{dates}</span>
                    <span>{formatFestivalLocation(config.location, language)}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </dialog>
  );
}
