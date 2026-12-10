import type { ReactNode } from 'react';
import type { EdicionConfig } from '../data/festivalData';
import { formatDatesByLang } from '../utils/translations';
import type { Language } from '../utils/translations';
import { FestivalArtwork } from './FestivalArtwork';

const copy = {
  es: ['Volver a festivales', 'Horarios pendientes de publicación', 'Web oficial'],
  en: ['Back to festivals', 'Set times are pending', 'Official website'],
  fr: ['Retour aux festivals', 'Horaires en attente de publication', 'Site officiel'],
};

interface FestivalPreviewLayoutProps {
  config: EdicionConfig;
  language: Language;
  onBack: () => void;
  website: string;
  scheduleLabel?: string;
  editionHeader?: ReactNode;
  children: ReactNode;
}

export function FestivalPreviewLayout({ config, language, onBack, website, scheduleLabel, editionHeader, children }: FestivalPreviewLayoutProps) {
  const [back, schedule, official] = copy[language];
  return (
    <main className={editionHeader ? 'af-festival-preview af-edition-preview' : 'af-festival-preview'}>
      <button className="af-text-button" onClick={onBack}>← {back}</button>
      {editionHeader ?? <>
        <header className="af-section-heading">
          <div>
            <h1>{config.visibleName}</h1>
            <p>{formatDatesByLang(language, config.startDate, config.endDate)} · {config.location}</p>
          </div>
        </header>
        <FestivalArtwork editionId={config.edicionId} name={config.visibleName} year={config.year} language={language} localPoster={config.cartel} />
        <p>{scheduleLabel ?? schedule} · <a href={website} target="_blank" rel="noopener noreferrer">{official}</a></p>
      </>}
      {children}
    </main>
  );
}
