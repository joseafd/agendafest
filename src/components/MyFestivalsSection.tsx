import { dateOrder, hasEnded } from '../utils/editionDates';
import React, { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { FestivalCard } from './FestivalCard';
import { HomeSavedEmpty } from './HomeSavedEmpty';
import { t } from '../utils/translations';
import type { Language } from '../utils/translations';
import { storage } from '../services/storage';
import { homeFestivalLimit } from '../data/homeFestivalLimit';

interface MyFestivalsSectionProps {
  editions: FestivalEdition[];
  language: Language;
  onSelectEdition: (id: string) => void;
  onScrollToUpcoming: () => void;
  onShowAll: () => void;
  followedEditions: string[];
  onToggleFollow: (id: string) => void;
  standalone?: boolean;
  history?: boolean;
  revision?: number;
}

export const MyFestivalsSection: React.FC<MyFestivalsSectionProps> = ({
  editions,
  language,
  onSelectEdition,
  onScrollToUpcoming,
  onShowAll,
  followedEditions,
  onToggleFollow, standalone = false, history = false, revision = 0,
}) => {
  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  // Filter followed/favorited festivals of all time (past, active, or future)
  const allMyEditions = useMemo(() => {
    const filtered = editions.filter(ed => {
      const edId = ed.config.edicionId;
      const isFollowed = followedEditions.includes(edId);

      const favs = storage.getJson<unknown>(`af_${edId}_favorites`, []);
      const hasFavs = Array.isArray(favs) && favs.length > 0;

      return isFollowed || (!standalone && hasFavs);
    });

    return filtered.sort((a, b) => dateOrder(a.config, b.config));
  }, [editions, followedEditions, revision, standalone]);

  // Filter followed/favorited festivals that are active or upcoming (endDate >= todayStr)
  const myActiveOrFutureEditions = useMemo(() => {
    return allMyEditions.filter(ed => !hasEnded(ed.config, todayStr));
  }, [allMyEditions, todayStr]);

  const displayedMyFestivals = standalone ? (history ? allMyEditions.filter(ed => hasEnded(ed.config, todayStr)).reverse() : myActiveOrFutureEditions) : myActiveOrFutureEditions.slice(0, homeFestivalLimit);

  return (
    <section
      id="my-festivals-section"
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        marginBottom: '32px',
        animation: 'fadeIn 0.4s ease-out 0.2s both',
      }}
    >
      {/* Title block */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {!standalone && <h3 className="af-home-saved-heading">{t(language, 'myFestivals')}</h3>}

        {!standalone && myActiveOrFutureEditions.length > 1 && (
          <button
            type="button"
            onClick={onShowAll}
            aria-haspopup="dialog"
            className="af-text-button af-home-section-more"
          >
            {t(language, 'verTodos')} <ChevronRight size={17} aria-hidden="true" />
          </button>
        )}
      </div>

      {displayedMyFestivals.length === 0 ? (
        <HomeSavedEmpty message={history ? { es: 'No tienes ediciones finalizadas guardadas.', en: 'No past editions saved.', fr: 'Aucune édition terminée enregistrée.' }[language] : t(language, 'noSavedFestivals')}
          action={standalone ? { es: 'Explorar festivales', en: 'Explore festivals', fr: 'Explorer les festivals' }[language] : t(language, 'viewUpcomingFestivals')} onAction={onScrollToUpcoming} />
      ) : (
        <div className="af-home-poster-rail af-spotlight-grid">
          {displayedMyFestivals.map(ed => (
            <FestivalCard
              key={ed.config.edicionId}
              edition={ed}
              language={language}
              onClick={() => onSelectEdition(ed.config.edicionId)}
              isFollowed={followedEditions.includes(ed.config.edicionId)}
              onToggleFollow={() => onToggleFollow(ed.config.edicionId)}
            />
          ))}
        </div>
      )}
    </section>
  );
};
