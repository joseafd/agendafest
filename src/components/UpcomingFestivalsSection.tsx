import React, { useMemo } from 'react';
import { ArrowRight, Heart } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { formatDatesByLang, t } from '../utils/translations';
import type { Language } from '../utils/translations';
import { FestivalArtworkThumb } from './FestivalArtwork';

interface UpcomingFestivalsSectionProps {
  editions: FestivalEdition[];
  language: Language;
  onSelectEdition: (id: string) => void;
  onShowAll: () => void;
  followedEditions: string[];
  onToggleFollow: (id: string) => void;
}

export const UpcomingFestivalsSection: React.FC<UpcomingFestivalsSectionProps> = ({
  editions,
  language,
  onSelectEdition,
  onShowAll,
  followedEditions,
  onToggleFollow,
}) => {
  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const upcomingEditions = useMemo(() => editions
    .filter((edition) => edition.config.endDate >= todayStr)
    .sort((a, b) => a.config.startDate.localeCompare(b.config.startDate)), [editions, todayStr]);

  const [nextEdition] = upcomingEditions;
  const next = nextEdition?.config;
  const nextFollowed = Boolean(next && followedEditions.includes(next.edicionId));
  const dates = next && formatDatesByLang(language, next.startDate, next.endDate);
  const follow = nextFollowed
    ? (language === 'es' ? 'Dejar de seguir' : language === 'en' ? 'Unfollow' : 'Ne plus suivre')
    : (language === 'es' ? 'Seguir' : language === 'en' ? 'Follow' : 'Suivre');
  const title = language === 'es' ? 'Tu próxima cita' : language === 'en' ? 'Your next festival' : 'Votre prochain festival';

  return (
    <section id="upcoming-festivals-section" className="af-upcoming-section">
      <div className="af-section-heading af-programme-next-heading">
        <h2>{title}</h2>
        {upcomingEditions.length > 2 && (
          <button className="af-text-button" onClick={onShowAll}>{t(language, 'verTodos')}</button>
        )}
      </div>

      {!next ? (
        <div className="af-empty-state">{t(language, 'noUpcomingFestivals')}</div>
      ) : (
        <article className="af-programme-next">
          <button type="button" className="af-programme-ticket-name" onClick={() => onSelectEdition(next.edicionId)}
            aria-label={`${next.visibleName}. ${dates}`}>
            <FestivalArtworkThumb editionId={next.edicionId} />
            <span className="af-programme-result-copy"><strong>{next.visibleName}</strong><span>{dates} · {next.location}</span></span>
            <ArrowRight size={19} aria-hidden="true" />
          </button>
          <button type="button" className="af-explorer-follow" aria-label={`${follow} ${next.visibleName}`}
            aria-pressed={nextFollowed} onClick={() => onToggleFollow(next.edicionId)}>
            <Heart size={20} fill={nextFollowed ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        </article>
      )}
    </section>
  );
};
