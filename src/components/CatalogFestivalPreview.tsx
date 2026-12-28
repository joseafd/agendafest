import { formatPlaceParts } from '../utils/festivalLocation';
import { reviewedFestivalNews } from '../data/reviewedFestivalNews';
import { useMemo } from 'react';
import { getCatalogFestivalIdentity } from '../data/catalogFestivalIdentity';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import { editionTicketPage, watchedHeroVideo } from '../data/festivalEditionPresentation';
import type { EdicionConfig, FestivalEdition } from '../data/festivalData';
import { getCatalogArtists } from '../services/festivalCatalog';
import type { CatalogArtist, CatalogEntry } from '../services/festivalCatalog';
import type { Language } from '../utils/translations';
import type { AnnouncedBand } from './AnnouncedBandDetail';
import type { FestivalNews } from './FestivalNewsPanel';
import './CatalogFestivalPreview.css';

const copy = {
  es: { archive: 'Foto de archivo', aftermovie: 'Ver aftermovie oficial 2026' },
  en: { archive: 'Archive photo', aftermovie: 'Watch official 2026 aftermovie' },
  fr: { archive: 'Photo d’archive', aftermovie: 'Voir l’aftermovie officiel 2026' },
};

const announced = (artist: CatalogArtist): AnnouncedBand => ({
  name: artist.name, source: { type: artist.sourceType ?? 'artist', url: artist.url }, profile: artist.profile, area: artist.area, programme: artist.programme,
});

export function CatalogFestivalPreview({ entry, config, language, onBack, editions, onOpenEdition, catalogStatus = 'ready', onRetryCatalog, reviewMedia }: {
  reviewMedia?: { logo: string; aftermovie: string; tickets?: string; venueInfo?: string; historyInfo?: string; news?: FestivalNews };
  entry: CatalogEntry; config: EdicionConfig; language: Language; onBack: () => void;
  editions?: readonly FestivalEdition[]; onOpenEdition?: (id: string) => void;
  catalogStatus?: 'loading' | 'ready' | 'error'; onRetryCatalog?: () => void;
}) {
  const labels = copy[language];
  const identity = getCatalogFestivalIdentity(entry.festivalId);
  const archive = identity && <figure className="af-catalog-photo">
    <img src={`./images/${identity.photo}`} alt="" loading="lazy" decoding="async" />
    <figcaption>
      <span>{labels.archive} · {identity.year}</span> · <a href={identity.source} target="_blank" rel="noopener noreferrer">{identity.author} (Wikimedia Commons)</a> · <a href={identity.license} target="_blank" rel="noopener noreferrer">{identity.licenseName}</a>
    </figcaption>
  </figure>;
  const country = !entry.country ? '' : new Intl.DisplayNames(language, { type: 'region' }).of(entry.country) ?? entry.country;
  const venueInfo = entry.festivalId === 'z-live' ? 'https://zliverock.com/como-llegar/'
    : entry.festivalId === 'leyendas-del-rock' ? 'https://www.leyendasdelrockfestival.com/recinto/'
    : entry.festivalId === 'wacken-open-air' ? 'https://www.wacken.com/en/info/festival-abc-1/' : entry.evidence.location;
  const website = entry.festivalId === 'wacken-open-air' ? 'https://www.wacken.com/en/' : entry.source;
  const reviewedNews = reviewedFestivalNews(entry.id, language);
  const artists = useMemo(() => getCatalogArtists(entry)?.map(announced), [entry]);

  return <FestivalPreviewLayout config={config} language={language} onBack={onBack} editions={editions} onOpenEdition={onOpenEdition}
      place={formatPlaceParts([entry.locality, entry.region], language)} country={country} website={website}
      venuePlace={formatPlaceParts([entry.venue, entry.locality, entry.region], language, ' · ')} venueInfo={reviewMedia?.venueInfo ?? venueInfo} historyInfo={reviewMedia?.historyInfo}
      logo={reviewMedia?.logo} posterExtra={reviewMedia && <p><a href={reviewMedia.aftermovie} target="_blank" rel="noopener noreferrer">{labels.aftermovie}</a></p>}
      video={watchedHeroVideo(entry.id, entry.heroClip)} tickets={reviewMedia?.tickets ?? editionTicketPage(entry.id)} artworkFallback={entry.announcementYear ? <p className="af-edition-subtitle"><a href={entry.source} target="_blank" rel="noopener noreferrer">{{ es:'Anuncio oficial', en:'Official announcement', fr:'Annonce officielle' }[language]}</a></p> : archive || undefined}
      announcedLineup={{ artists, status: catalogStatus, onRetry: onRetryCatalog }} news={reviewMedia?.news ?? reviewedNews ?? { status: catalogStatus }}
    />;
}
