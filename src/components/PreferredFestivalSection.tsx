import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Heart } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import resurrectionLineup from '../data/resurrection2027Lineup.json';
import type { CatalogEntry } from '../services/festivalCatalog';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';
import { fetchRoadburnFeed, getCachedRoadburnFeed, roadburnEdition, roadburnWebsite } from '../services/roadburnFeed';
import { formatDatesByLang } from '../utils/translations';
import type { Language } from '../utils/translations';
import { FestivalPosterArtwork } from './FestivalPosterArtwork';

const copy = {
  es: { title: 'Tu festival', choose: 'Cambiar festival', unfollow: 'Dejar de seguir', view: 'Ver festival', lineup: 'Ver cartel', news: 'Novedades', agenda: 'Mi agenda', source: 'Del organizador', schedule: 'Horarios no disponibles en AgendaFest', announced: (n: number) => `${n} artistas en el primer anuncio`, additions: (n: number) => n === 1 ? '1 incorporación detectada' : `${n} incorporaciones detectadas` },
  en: { title: 'Your festival', choose: 'Switch festival', unfollow: 'Unfollow', view: 'View festival', lineup: 'View lineup', news: 'Updates', agenda: 'My schedule', source: 'From the organiser', schedule: 'Set times are unavailable in AgendaFest', announced: (n: number) => `${n} artists in the first announcement`, additions: (n: number) => n === 1 ? '1 addition detected' : `${n} additions detected` },
  fr: { title: 'Ton festival', choose: 'Changer de festival', unfollow: 'Ne plus suivre', view: 'Voir le festival', lineup: 'Voir le programme', news: 'Nouveautés', agenda: 'Mon agenda', source: 'De la part du festival', schedule: 'Horaires indisponibles dans AgendaFest', announced: (n: number) => `${n} artistes dans la première annonce`, additions: (n: number) => n === 1 ? '1 ajout détecté' : `${n} ajouts détectés` },
};

export type FestivalHomeDestination = 'overview' | 'lineup' | 'news' | 'agenda';

interface PreferredFestivalSectionProps {
  edition: FestivalEdition;
  choices: FestivalEdition[];
  catalogEntry?: CatalogEntry;
  resurrectionWatch?: ResurrectionLineupWatch;
  language: Language;
  visible: boolean;
  hasSavedAgenda: boolean;
  onChoose: (id: string) => void;
  onOpen: (id: string, destination: FestivalHomeDestination) => void;
  onUnfollow: () => void;
}

export function PreferredFestivalSection({
  edition, choices, catalogEntry, resurrectionWatch, language, visible, hasSavedAgenda, onChoose, onOpen, onUnfollow,
}: PreferredFestivalSectionProps) {
  const { config, days, noticias } = edition;
  const id = config.edicionId;
  const isRoadburn = id === roadburnEdition.config.edicionId;
  const isResurrection = id === 'resurrection-fest-2027';
  const hasProgram = days.some(day => day.acts.length > 0);
  const [roadburnFeed, setRoadburnFeed] = useState(getCachedRoadburnFeed);
  const labels = copy[language];
  const date = formatDatesByLang(language, config.startDate, config.endDate);
  const monitored = catalogEntry?.lineupWatch;
  const latestCatalogUpdate = monitored?.updates[0];
  const latestResurrection = resurrectionWatch?.changes.at(-1);
  const announcement = isResurrection ? (latestResurrection
    ? { title: `${labels.news}: ${latestResurrection.artist}`, url: latestResurrection.source }
    : { title: labels.announced(resurrectionLineup.artists.length), url: resurrectionLineup.source })
    : isRoadburn ? roadburnFeed?.announcements[0]
    : latestCatalogUpdate && catalogEntry?.lineup ? { title: labels.additions(latestCatalogUpdate.urls.length), url: catalogEntry.lineup } : undefined;
  const hasNews = Boolean(announcement) || isRoadburn || Boolean(monitored) || noticias.length > 0;
  const externalLineup = !hasProgram && !monitored && (catalogEntry?.lineup || (isRoadburn && roadburnWebsite));
  const internalLineup = hasProgram || isResurrection || Boolean(monitored);

  useEffect(() => {
    if (!isRoadburn || !visible) return;
    const request = new AbortController();
    const timeout = window.setTimeout(() => request.abort(), 8000);
    fetchRoadburnFeed(request.signal).then(feed => {
      if (!request.signal.aborted) setRoadburnFeed(feed);
    }).catch(() => { /* Keep the last official announcement if the source is unavailable. */ })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      request.abort();
    };
  }, [isRoadburn, visible]);

  return (
    <section id="af-preferred-festival" className="af-preferred-festival" aria-labelledby="af-preferred-heading" hidden={!visible}>
      <div className="af-preferred-toolbar">
        <h2 id="af-preferred-heading">{labels.title}</h2>
        {choices.length > 1 && (
          <label className="af-preferred-choose">
            <span>{labels.choose}</span>
            <select value={id} onChange={event => onChoose(event.target.value)}>
              {choices.map(({ config: choice }) => <option key={choice.edicionId} value={choice.edicionId}>{choice.visibleName}</option>)}
            </select>
          </label>
        )}
      </div>
      <article className="af-programme-ticket">
        <div className="af-programme-ticket-header">
          <span>{config.year} / FESTIVAL</span>
          <button type="button" className="af-programme-heart" aria-label={`${labels.unfollow} ${config.visibleName}`}
            aria-pressed="true" onClick={onUnfollow}><Heart size={20} fill="currentColor" aria-hidden="true" /></button>
        </div>
        <button type="button" className="af-programme-ticket-name" onClick={() => onOpen(id, 'overview')}
          aria-label={`${config.visibleName}. ${date}. ${labels.view}`}>
          <strong>{config.visibleName}</strong><ArrowRight size={22} aria-hidden="true" />
          <FestivalPosterArtwork festival={config} size="detail" showPlaceholder={false} />
        </button>
        <div className="af-programme-ticket-stub"><span>{date}</span><span>{config.location}</span></div>
      </article>
      <div className="af-programme-actions">
        {externalLineup ? <a className="af-programme-primary" href={externalLineup} target="_blank" rel="noopener noreferrer">
          {labels.lineup}<ArrowUpRight size={17} aria-hidden="true" />
        </a> : <button type="button" className="af-programme-primary"
          onClick={() => onOpen(id, hasProgram ? 'lineup' : 'overview')}>
          {internalLineup ? labels.lineup : labels.view}<ArrowRight size={17} aria-hidden="true" />
        </button>}
        {isResurrection ? <a href={latestResurrection?.source ?? resurrectionLineup.source} target="_blank" rel="noopener noreferrer">
          {labels.news}<ArrowUpRight size={17} aria-hidden="true" />
        </a> : hasNews && <button type="button" onClick={() => onOpen(id, (isRoadburn || (monitored && !hasProgram)) ? 'overview' : 'news')}>
          {labels.news}<ArrowRight size={17} aria-hidden="true" />
        </button>}
        {hasSavedAgenda && <button type="button" onClick={() => onOpen(id, 'agenda')}>
          {labels.agenda}<ArrowRight size={17} aria-hidden="true" />
        </button>}
      </div>
      {announcement && (
        <section className="af-programme-story" aria-labelledby="af-programme-source">
          <h3 id="af-programme-source">{labels.source}</h3>
          <a href={announcement.url} target="_blank" rel="noopener noreferrer">
            <strong>{announcement.title}</strong><ArrowUpRight size={18} aria-hidden="true" />
          </a>
        </section>
      )}
      {!hasProgram && <p className="af-programme-note">{labels.schedule}</p>}
    </section>
  );
}
