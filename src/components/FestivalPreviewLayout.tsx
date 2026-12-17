import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { EdicionConfig, FestivalEdition } from '../data/festivalData';
import { useFestivalArtworkCandidates } from '../data/festivalArtwork';
import { editionHeroVideo } from '../data/festivalEditionPresentation';
import { readFollowedFestivals, toggleFollowedFestival } from '../services/festivalFollowing';
import { storage } from '../services/storage';
import { festivalStartInstant } from '../utils/festivalCountdown';
import { formatDatesByLang } from '../utils/translations';
import type { Language } from '../utils/translations';
import { FestivalArtwork } from './FestivalArtwork';
import { FestivalEditionHero } from './FestivalEditionHero';
import './FestivalProgramme.css';

const sections = ['cartel', 'bandas', 'agenda', 'novedades', 'recinto', 'historico'] as const;
export type FestivalSection = typeof sections[number];
export const editionLabels = {
  es: { sections: ['Cartel', 'Bandas', 'Agenda', 'Novedades', 'Recinto', 'Histórico'], nav: 'Apartados del festival', back: 'Volver a festivales', pending: 'Horarios pendientes de publicación', pendingMap: 'Plano de esta edición no disponible en AgendaFest', info: 'Información oficial del recinto', poster: 'Cartel gráfico no disponible en AgendaFest', artists: 'Aún no hay artistas disponibles en AgendaFest.', updates: 'No hay novedades registradas.', archive: 'No hay ediciones anteriores guardadas.', website: 'Web oficial' },
  en: { sections: ['Poster', 'Artists', 'Schedule', 'Updates', 'Venue', 'Archive'], nav: 'Festival sections', back: 'Back to festivals', pending: 'Set times are pending', pendingMap: 'The map for this edition is not available in AgendaFest', info: 'Official venue information', poster: 'No poster is available in AgendaFest', artists: 'No artists are available in AgendaFest yet.', updates: 'No updates have been recorded.', archive: 'No previous editions have been saved.', website: 'Official website' },
  fr: { sections: ['Affiche', 'Artistes', 'Horaires', 'Actualités', 'Site', 'Historique'], nav: 'Rubriques du festival', back: 'Retour aux festivals', pending: 'Horaires en attente de publication', pendingMap: 'Le plan de cette édition n’est pas disponible dans AgendaFest', info: 'Informations officielles sur le site', poster: 'L’affiche n’est pas disponible dans AgendaFest', artists: 'Aucun artiste n’est disponible dans AgendaFest.', updates: 'Aucune actualité enregistrée.', archive: 'Aucune édition précédente enregistrée.', website: 'Site officiel' },
};

const shortcuts = { lineup: 'bandas', agenda_favs: 'agenda', news: 'novedades', map: 'recinto' } as const;
const noEditions: readonly FestivalEdition[] = [];

export function readFestivalSection(editionId: string): FestivalSection {
  for (const [destination, section] of Object.entries(shortcuts)) {
    const key = `af_${editionId}_open_${destination}`;
    if (storage.getString(key) !== 'true') continue;
    storage.remove(key);
    return section;
  }
  return 'cartel';
}

interface FestivalPreviewLayoutProps {
  config: EdicionConfig;
  language: Language;
  onBack: () => void;
  editions?: readonly FestivalEdition[];
  onOpenEdition?: (id: string) => void;
  onOpenSection?: (section: FestivalSection) => boolean;
  initialSection?: FestivalSection;
  panels?: Partial<Record<FestivalSection, ReactNode | ((openSection: (section: FestivalSection) => void) => ReactNode)>>;
  country?: string;
  place?: string;
  website?: string;
  venueInfo?: string;
  tickets?: string;
  logo?: string;
  heroImage?: string;
  video?: string;
  artworkFallback?: ReactNode;
  posterExtra?: ReactNode;
}

export function FestivalPreviewLayout(props: FestivalPreviewLayoutProps) {
  return <EditionPage key={props.config.edicionId} {...props} />;
}

function EditionPage({ config, language, onBack, editions = noEditions, onOpenEdition, onOpenSection, initialSection,
  panels, country, place, website, venueInfo, tickets, logo, heroImage, video, artworkFallback, posterExtra }: FestivalPreviewLayoutProps) {
  const text = editionLabels[language];
  const panelId = useId();
  const followingEditions = editions.length ? editions : [{ config, days: [], stages: [], noticias: [] }];
  const [section, setSection] = useState(() => initialSection ?? readFestivalSection(config.edicionId));
  const [followed, setFollowed] = useState(() => readFollowedFestivals(followingEditions).includes(config.festivalId));
  const artwork = useFestivalArtworkCandidates(config.edicionId, config.cartel);
  const background = heroImage ?? (artwork[0]?.small ?? artwork[0]?.image);
  const archive = editions.filter(edition => edition.config.festivalId === config.festivalId && edition.config.year < config.year)
    .sort((a, b) => b.config.year - a.config.year);
  const start = festivalStartInstant(config.startDate, config.timezone);
  const open = (next: FestivalSection) => {
    if (!onOpenSection?.(next)) setSection(next);
  };
  const panel = panels?.[section];
  const defaults = () => {
    switch (section) {
      case 'cartel':
        return <>
          <FestivalArtwork editionId={config.edicionId} name={config.visibleName} year={config.year} language={language}
            localPoster={config.cartel} viewer fallback={artworkFallback ?? <p className="af-edition-subtitle">{text.poster}</p>} />
          {posterExtra}
        </>;
      case 'bandas': return <p>{text.artists}</p>;
      case 'agenda': return <section><h2>{text.pending}</h2></section>;
      case 'novedades': return <section><h2>{text.sections[3]}</h2><p>{text.updates}</p></section>;
      case 'recinto':
        return <section>
          <h2>{text.sections[4]}</h2>
          <p>{[place ?? config.location, country].filter(Boolean).join(' · ')}</p>
          {config.mapa ? <img className="af-edition-map" src={`./images/${config.mapa}?v=2`} alt={`${text.sections[4]} · ${config.visibleName}`} />
            : <p>{text.pendingMap}</p>}
          {venueInfo ? <a href={venueInfo} target="_blank" rel="noopener noreferrer">{text.info}</a>
            : website && <a href={website} target="_blank" rel="noopener noreferrer">{text.website}</a>}
        </section>;
      case 'historico':
        return <section>
          <h2>{text.sections[5]}</h2>
          {onOpenEdition && archive.length ? <ul>
            {archive.map(({ config: past }) => <li key={past.edicionId}><button className="af-text-button" type="button"
              onClick={() => onOpenEdition(past.edicionId)}>{past.visibleName} · {formatDatesByLang(language, past.startDate, past.endDate)}</button></li>)}
          </ul> : <p>{text.archive}</p>}
        </section>;
    }
  };

  return <main className="af-programme-palette af-festival-preview af-edition-preview">
    <button className="af-text-button" type="button" onClick={onBack}><span aria-hidden="true">←</span> {text.back}</button>
    <FestivalEditionHero config={config} country={country} place={place} language={language} logo={logo}
      poster={background} video={video ?? editionHeroVideo(config.edicionId)} startsAt={start} tickets={tickets} followed={followed}
      onFollow={() => setFollowed(toggleFollowedFestival(config.festivalId, followingEditions).includes(config.festivalId))} />
    <nav className="af-edition-tabs" aria-label={text.nav}>
      {sections.map((key, index) => <button key={key} type="button" aria-pressed={section === key}
        aria-controls={panelId} onClick={() => open(key)}>{text.sections[index]}</button>)}
    </nav>
    <div id={panelId} className="af-edition-panel">
      {typeof panel === 'function' ? panel(open) : panel ?? defaults()}
    </div>
  </main>;
}
