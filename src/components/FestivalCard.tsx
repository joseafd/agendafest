import { formatFestivalLocation } from '../utils/festivalLocation';
import { Heart } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { formatDatesByLang, t } from '../utils/translations';
import type { Language } from '../utils/translations';
import { readScheduledAgenda } from '../services/agendaSelections';
import { FestivalPosterArtwork } from './FestivalPosterArtwork';

interface FestivalCardProps {
  edition: FestivalEdition;
  language: Language;
  onClick: () => void;
  isFollowed?: boolean;
  onToggleFollow?: () => void;
}

const followCopy = {
  es: ['Seguir', 'Dejar de seguir'],
  en: ['Follow', 'Unfollow'],
  fr: ['Suivre', 'Ne plus suivre'],
};

export function FestivalCard({
  edition,
  language,
  onClick,
  isFollowed = false,
  onToggleFollow,
}: FestivalCardProps) {
  const { config, days } = edition;
  const hasFavorites = readScheduledAgenda(config.edicionId).length > 0;

  const getStatus = () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    if (!config.startDate) return { label: String(config.year), tone: 'neutral' };
    if (todayStr > config.endDate) return { label: t(language, 'finalizado'), tone: 'neutral' };
    if (todayStr >= config.startDate) return { label: t(language, 'enVivo'), tone: 'live' };

    const start = new Date(`${config.startDate}T00:00:00`);
    const daysUntil = Math.ceil((start.getTime() - today.getTime()) / 86_400_000);
    if (daysUntil > 0) {
      const label = language === 'es'
        ? `Empieza en ${daysUntil} ${daysUntil === 1 ? 'día' : 'días'}`
        : language === 'en'
          ? `Starts in ${daysUntil} ${daysUntil === 1 ? 'day' : 'days'}`
          : `Commence dans ${daysUntil} ${daysUntil === 1 ? 'jour' : 'jours'}`;
      return { label, tone: 'upcoming' };
    }
    if (hasFavorites) return { label: t(language, 'agendaSaved'), tone: 'saved' };

    const hasActs = days?.some((day) => day.acts?.length > 0);
    if (hasActs) return { label: t(language, 'hoursAvailable'), tone: 'warning' };
    return { label: edition.stages?.length ? t(language, 'hoursPending') : t(language, 'lineupAnnounced'), tone: 'warning' };
  };

  const title = config.visibleName.includes(String(config.year)) ? config.visibleName : config.visibleName + ' ' + config.year;
  const status = getStatus();
  const dates = formatDatesByLang(language, config.startDate, config.endDate);

  return (
    <article className="af-spotlight-card">
      <button className="af-spotlight-open" type="button" onClick={onClick}
        aria-label={`${title}. ${dates} · ${formatFestivalLocation(config.location, language)}. ${status.label}`}>
        <FestivalPosterArtwork festival={config} />
        <strong>{title}</strong>
        <span className="af-saved-card-status" data-tone={status.tone}>{status.label}</span>
        <span>{[dates, formatFestivalLocation(config.location, language)].filter(Boolean).join(' · ')}</span>
      </button>

      {onToggleFollow && (
        <button
          type="button"
          className="af-explorer-follow af-spotlight-follow"
          onClick={onToggleFollow}
          aria-pressed={isFollowed}
          aria-label={status.label === t(language, 'finalizado') ? `${{ es: ['Guardar edición histórica', 'Quitar edición histórica'], en: ['Save past edition', 'Remove past edition'], fr: ['Enregistrer l’édition passée', 'Retirer l’édition passée'] }[language][Number(isFollowed)]}: ${config.visibleName} · ${config.year}` : `${followCopy[language][Number(isFollowed)]} ${config.visibleName}`}
        >
          <Heart size={20} fill={isFollowed ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      )}
    </article>
  );
}
