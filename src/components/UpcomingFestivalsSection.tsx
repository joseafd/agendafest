import { useState } from 'react';
import { CalendarDays, ChevronRight, Heart } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { getFestivalArtwork } from '../data/festivalArtwork';
import { formatDatesByLang, t } from '../utils/translations';
import type { Language } from '../utils/translations';

interface UpcomingFestivalsSectionProps {
  editions: FestivalEdition[];
  language: Language;
  onSelectEdition: (id: string) => void;
  onShowAll: () => void;
  followedEditions: string[];
  onToggleFollow: (id: string) => void;
}

const spotlightSize = 4;
const followCopy = {
  es: ['Añadir a mis festivales', 'Quitar de mis festivales'],
  en: ['Add to my festivals', 'Remove from my festivals'],
  fr: ['Ajouter à mes festivals', 'Retirer de mes festivals'],
};

function SpotlightArtwork({ source }: { source?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="af-spotlight-art" aria-hidden="true">
      {source && !failed
        ? <img src={source} alt="" decoding="async" loading="lazy" onError={() => setFailed(true)} />
        : <CalendarDays size={34} strokeWidth={1.4} />}
    </span>
  );
}

export function UpcomingFestivalsSection({
  editions, language, onSelectEdition, onShowAll, followedEditions, onToggleFollow,
}: UpcomingFestivalsSectionProps) {
  return (
    <section id="upcoming-festivals-section" className="af-upcoming-section" aria-labelledby="af-upcoming-heading">
      <div className="af-spotlight-heading">
        <h2 id="af-upcoming-heading">{t(language, 'upcomingFestivals')}</h2>
        {editions.length > 0 && (
          <button type="button" className="af-text-button" onClick={onShowAll}>
            {t(language, 'verTodos')} <ChevronRight size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      {editions.length === 0 ? (
        <p className="af-empty-state">{t(language, 'noUpcomingFestivals')}</p>
      ) : (
        <div className="af-spotlight-grid">
          {editions.slice(0, spotlightSize).map(({ config }) => {
            const id = config.edicionId;
            const followed = followedEditions.includes(id);
            const dates = formatDatesByLang(language, config.startDate, config.endDate);
            const art = getFestivalArtwork(id);
            const thumbnail = art?.small ?? (config.cartel ? `./images/${config.cartel}?v=3` : undefined);
            return (
              <article className="af-spotlight-card" key={id}>
                <button type="button" className="af-spotlight-open" onClick={() => onSelectEdition(id)}
                  aria-label={`${config.visibleName}. ${dates} · ${config.location}`}>
                  <SpotlightArtwork key={thumbnail} source={thumbnail} />
                  <strong>{config.visibleName}</strong>
                  <span>{dates} · {config.location}</span>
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
