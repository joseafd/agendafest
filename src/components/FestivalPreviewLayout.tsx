import { useContext, useEffect, useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { EdicionConfig, FestivalEdition } from '../data/festivalData';
import { editionHeroVideo, festivalHeroLogo, editionAccessPlan } from '../data/festivalEditionPresentation';
import { readFollowedEditionIds, toggleEditionFollow } from '../services/festivalFollowing';
import { storage } from '../services/storage';
import { festivalStartInstant } from '../utils/festivalCountdown';
import { formatDatesByLang, t } from '../utils/translations';
import type { Language } from '../utils/translations';
import { FestivalArtwork } from './FestivalArtwork';
import { FestivalEditionHero } from './FestivalEditionHero';
import { AnnouncedBandList, initialBandListView } from './AnnouncedBandDetail';
import type { AnnouncedLineup } from './AnnouncedBandDetail';
import { FestivalNewsPanel } from './FestivalNewsPanel';
import { PartialFestivalProgramme } from './PartialFestivalProgramme';
import type { FestivalNews } from './FestivalNewsPanel';
import { FestivalNewsContext } from '../services/festivalNews';
import { useAnnouncedAgenda, resolveAgendaSelections, refreshAgendaSnapshots } from '../services/agendaSelections';
import { AgendaSelectionList } from './AgendaSelectionList';
import { AgendaStorageNotice, agendaLabels } from './AgendaAppearanceToggle';
import './FestivalProgramme.css';

const sections = ['cartel', 'bandas', 'agenda', 'novedades', 'recinto', 'historico'] as const;
export type FestivalSection = typeof sections[number];
export const editionLabels = {
  es: { sections: ['Cartel', 'Bandas', t('es', 'tabAgenda'), 'Novedades', 'Recinto', 'Histórico'], nav: 'Apartados del festival', back: 'Volver a festivales', pending: 'Horarios no disponibles', pendingMap: 'Plano de esta edición no disponible en AgendaFest', info: 'Información oficial del recinto', poster: 'Cartel gráfico no disponible en AgendaFest', artists: 'Aún no hay artistas disponibles en AgendaFest.', updates: 'No hay novedades registradas.', archive: 'No hay ediciones anteriores guardadas.', website: 'Web oficial' },
  en: { sections: ['Poster', 'Artists', t('en', 'tabAgenda'), 'Updates', 'Venue', 'Archive'], nav: 'Festival sections', back: 'Back to festivals', pending: 'Set times unavailable', pendingMap: 'The map for this edition is not available in AgendaFest', info: 'Official venue information', poster: 'No poster is available in AgendaFest', artists: 'No artists are available in AgendaFest yet.', updates: 'No updates have been recorded.', archive: 'No previous editions have been saved.', website: 'Official website' },
  fr: { sections: ['Affiche', 'Artistes', t('fr', 'tabAgenda'), 'Actualités', 'Site', 'Historique'], nav: 'Rubriques du festival', back: 'Retour aux festivals', pending: 'Horaires indisponibles', pendingMap: 'Le plan de cette édition n’est pas disponible dans AgendaFest', info: 'Informations officielles sur le site', poster: 'L’affiche n’est pas disponible dans AgendaFest', artists: 'Aucun artiste n’est disponible dans AgendaFest.', updates: 'Aucune actualité enregistrée.', archive: 'Aucune édition précédente enregistrée.', website: 'Site officiel' },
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
  onOpenSection?: (section: 'bandas' | 'agenda') => boolean;
  initialSection?: FestivalSection;
  savedNews?: ReactNode;
  country?: string;
  place?: string;
  website?: string;
  venueInfo?: string;
  historyInfo?: string;
  venuePlace?: string;
  announcedLineup?: AnnouncedLineup;
  news?: FestivalNews;
  tickets?: string;
  logo?: string;
  video?: string;
  artworkFallback?: ReactNode;
  posterExtra?: ReactNode;
}

export function FestivalPreviewLayout(props: FestivalPreviewLayoutProps) {
  return <EditionPage key={props.config.edicionId} {...props} />;
}

function EditionPage({ config, language, onBack, editions = noEditions, onOpenEdition, onOpenSection, initialSection,
  savedNews, country, place, website, venueInfo, historyInfo, venuePlace, announcedLineup, news, tickets, logo, video, artworkFallback, posterExtra }: FestivalPreviewLayoutProps) {
  const text = editionLabels[language];
  const panelId = useId();
  const followingEditions = editions.some(edition => edition.config.edicionId === config.edicionId) ? editions : [...editions, { config, days: [], stages: [], noticias: [] }];
  const [personal, setPersonal] = useState(() => storage.getString(`af_${config.edicionId}_open_agenda_favs`) === 'true');
  const [section, setSection] = useState(() => initialSection ?? readFestivalSection(config.edicionId));
  const [followed, setFollowed] = useState(() => readFollowedEditionIds(followingEditions).includes(config.edicionId));
  const [bandView, setBandView] = useState(initialBandListView);
  const savedAgenda = useAnnouncedAgenda();
  const agendaText = agendaLabels[language];
  const editionAgenda = useMemo(() => savedAgenda.filter(item => item.editionId === config.edicionId), [savedAgenda, config.edicionId]);
  const appearances = useMemo(() => (announcedLineup?.artists ?? []).map(artist => ({
    editionId: config.edicionId, name: artist.name, url: artist.source.url, festival: `${config.visibleName} · ${config.year}`, programme: artist.programme, profile: artist.profile, sourceType: artist.source.type,
  })), [announcedLineup?.artists, config.edicionId, config.visibleName, config.year]);
  useEffect(() => { if (editionAgenda.length) refreshAgendaSnapshots(appearances); }, [appearances, editionAgenda.length]);
  const resolvedAgenda = useMemo(() => resolveAgendaSelections(editionAgenda, appearances), [editionAgenda, appearances]);
  const officialNews = useContext(FestivalNewsContext).get(config.edicionId);
  const archive = editions.filter(edition => edition.config.festivalId === config.festivalId && edition.config.year < config.year)
    .sort((a, b) => b.config.year - a.config.year);
  const start = config.startDate && config.timezone ? festivalStartInstant(config.startDate, config.timezone) : undefined;
  const accessPlan = editionAccessPlan(config.edicionId);
  const interiorPending = { es: 'Plano interior del recinto aún no disponible', en: 'Detailed festival grounds map not yet available', fr: 'Plan détaillé du site pas encore disponible' }[language];
  const accessPlanLabel = { es: 'Plano oficial de accesos y campings', en: 'Official access and camping map', fr: 'Plan officiel des accès et campings' }[language];
  const open = (next: FestivalSection) => {
    // Only the real, scheduled programme may open its dedicated views.
    // The remaining sections are always rendered by this shared template.
    if ((next === 'bandas' || next === 'agenda') && onOpenSection?.(next)) return;
    setSection(next);
  };
  const defaults = () => {
    switch (section) {
      case 'cartel':
        return <>
          <FestivalArtwork editionId={config.edicionId} name={config.visibleName} year={config.year} language={language}
            localPoster={config.cartel} viewer fallback={artworkFallback ?? <p className="af-edition-subtitle">{text.poster}</p>} />
          {posterExtra}
        </>;
      case 'bandas': return <AnnouncedBandList {...announcedLineup} festival={`${config.visibleName} · ${config.year}`}
        editionId={config.edicionId} language={language} view={bandView} onChangeView={setBandView} />;
      case 'agenda': {
        const hasArtists = Boolean(announcedLineup?.artists?.length);
        const programme = announcedLineup?.artists?.some(artist => artist.programme);
        if (!hasArtists && !resolvedAgenda.length) return <section aria-labelledby={`${panelId}-agenda`}><h2 id={`${panelId}-agenda`}>{text.pending}</h2></section>;
        return <>
          <div className="af-pillar-tabs af-agenda-edition-tabs">
            <button type="button" aria-pressed={personal} onClick={() => setPersonal(true)}>{agendaText.selected}</button>
            <button type="button" aria-pressed={!personal} onClick={() => setPersonal(false)}>{agendaText.complete}</button>
          </div>
          {personal ? <section className="af-programme-selection" aria-label={agendaText.selected}>
            <AgendaStorageNotice language={language} />
            {resolvedAgenda.length ? <AgendaSelectionList festivalCards items={resolvedAgenda} language={language} appearances={appearances} /> : <p>{agendaText.empty}</p>}
          </section> : hasArtists && announcedLineup?.artists
            ? <>{!programme && <p className="af-edition-subtitle">{text.pending}</p>}<PartialFestivalProgramme artists={announcedLineup.artists} festival={`${config.visibleName} · ${config.year}`} editionId={config.edicionId} language={language} /></>
            : <section aria-labelledby={`${panelId}-agenda`}><h2 id={`${panelId}-agenda`}>{text.pending}</h2>
              <AnnouncedBandList programmeView {...announcedLineup} festival={`${config.visibleName} · ${config.year}`} editionId={config.edicionId} language={language} />
            </section>}
        </>;
      }
      case 'novedades': return officialNews || !savedNews ? <FestivalNewsPanel news={news} official={officialNews} language={language} /> : savedNews;
      case 'recinto':
        return <section aria-labelledby={`${panelId}-venue`}>
          <h2 id={`${panelId}-venue`}>{text.sections[4]}</h2>
          <p>{[venuePlace ?? place ?? config.location, country].filter(Boolean).join(' · ')}</p>
          {config.mapa ? <img className="af-edition-map" src={`./images/${config.mapa}?v=2`} alt={`${text.sections[4]} · ${config.visibleName}`} />
            : <p>{accessPlan ? interiorPending : text.pendingMap}</p>}
          {accessPlan && <p><a href={accessPlan} target="_blank" rel="noopener noreferrer">{accessPlanLabel} · {config.year}</a></p>}
          {venueInfo && <a href={venueInfo} target="_blank" rel="noopener noreferrer">{text.info}</a>}
          {website && website !== venueInfo && <>{venueInfo && ' · '}<a href={website} target="_blank" rel="noopener noreferrer">{text.website}</a></>}
        </section>;
      case 'historico':
        return <section aria-labelledby={`${panelId}-history`}>
          <h2 id={`${panelId}-history`}>{text.sections[5]}</h2>
          {onOpenEdition && archive.length ? <ul>
            {archive.map(({ config: past }) => <li key={past.edicionId}><button className="af-text-button" type="button"
              onClick={() => onOpenEdition(past.edicionId)}>{past.visibleName} · {formatDatesByLang(language, past.startDate, past.endDate)}</button></li>)}
          </ul> : <p>{text.archive}</p>}
          {historyInfo && <p><a href={historyInfo} target="_blank" rel="noopener noreferrer">{{ es: 'Consultar histórico oficial', en: 'View official festival history', fr: 'Consulter l’historique officiel' }[language]}</a></p>}
        </section>;
    }
  };

  return <main className="af-programme-palette af-festival-preview af-edition-preview">
    <button className="af-text-button af-edition-back" type="button" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />{text.back}</button>
    {section === 'agenda' ? <h1 className="af-agenda-edition-heading">{config.visibleName} · {config.year}</h1> : <FestivalEditionHero config={config} country={country} place={place} language={language} logo={logo ?? (config.logo ? `./images/${config.logo}` : festivalHeroLogo(config.festivalId))}
      video={video ?? editionHeroVideo(config.edicionId)} startsAt={start} tickets={tickets} followed={followed}
      onFollow={() => setFollowed(toggleEditionFollow(config, followingEditions).includes(config.edicionId))} />}
    <nav className="af-edition-tabs" aria-label={text.nav}>
      {sections.map((key, index) => <button key={key} type="button" aria-pressed={section === key}
        aria-controls={panelId} onClick={() => open(key)}>{text.sections[index]}</button>)}
    </nav>
    <div id={panelId} className="af-edition-panel">
      {defaults()}
    </div>
  </main>;
}
