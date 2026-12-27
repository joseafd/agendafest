import { formatFestivalLocation } from '../utils/festivalLocation';
import { ChevronRight, Heart } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { formatDatesByLang, t } from '../utils/translations';
import type { Language } from '../utils/translations';
import { FestivalPosterArtwork } from './FestivalPosterArtwork';
import { homeFestivalLimit } from '../data/homeFestivalLimit';

interface UpcomingFestivalsSectionProps {
  editions: FestivalEdition[];
  language: Language;
  onSelectEdition: (id: string) => void;
  onShowAll: () => void;
  followedEditions: string[];
  onToggleFollow: (id: string) => void;
}

const followCopy = {
  es: ['Añadir a mis festivales', 'Quitar de mis festivales'],
  en: ['Add to my festivals', 'Remove from my festivals'],
  fr: ['Ajouter à mes festivals', 'Retirer de mes festivals'],
};

export function UpcomingFestivalsSection({
  editions, language, onSelectEdition, onShowAll, followedEditions, onToggleFollow,
}: UpcomingFestivalsSectionProps) {
  return (
    <section id="upcoming-festivals-section" className="af-upcoming-section" aria-labelledby="af-upcoming-heading">
      <div className="af-spotlight-heading">
        <h2 id="af-upcoming-heading">{t(language, 'upcomingFestivals')}</h2>
        {editions.length > 0 && (
          <button type="button" className="af-text-button af-home-section-more" aria-haspopup="dialog" onClick={onShowAll}>
            {t(language, 'verTodos')} <ChevronRight size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      {editions.length === 0 ? (
        <p className="af-empty-state">{t(language, 'noUpcomingFestivals')}</p>
      ) : (
        <div className="af-home-poster-rail af-spotlight-grid">
          {editions.slice(0, homeFestivalLimit).map(({ config }) => {
            const id = config.edicionId;
            const followed = followedEditions.includes(id);
            const dates = [!config.startDate && config.year, formatDatesByLang(language, config.startDate, config.endDate), formatFestivalLocation(config.location, language)].filter(Boolean).join(' · ');
            return (
              <article className="af-spotlight-card" key={id}>
                <button type="button" className="af-spotlight-open" onClick={() => onSelectEdition(id)}
                  aria-label={`${config.visibleName}. ${dates}`}>
                  <FestivalPosterArtwork festival={config} />
                  <strong>{config.visibleName}</strong>
                  <span>{dates}</span>
                </button>
                <button type="button" className="af-explorer-follow af-spotlight-follow"
                  aria-label={`${followCopy[language][Number(followed)]}: ${config.visibleName}`}
                  aria-pressed={followed} onClick={() => onToggleFollow(id)}>
                  <Heart size={20} fill={followed ? 'currentColor' : 'none'} aria-hidden="true" />
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
