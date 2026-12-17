import { useMemo } from 'react';
import { getCatalogFestivalIdentity } from '../data/catalogFestivalIdentity';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import { editionTicketPage } from '../data/festivalEditionPresentation';
import type { EdicionConfig, FestivalEdition } from '../data/festivalData';
import type { CatalogArtist, CatalogEntry } from '../services/festivalCatalog';
import type { Language } from '../utils/translations';
import type { AnnouncedBand } from './AnnouncedBandDetail';
import './CatalogFestivalPreview.css';

const copy = {
  es: { sources: 'Fuentes de la ficha', dates: 'Fecha y lugar', region: 'Provincia o región', genres: 'Géneros', unknown: 'Sin clasificar', archive: 'Foto de archivo' },
  en: { sources: 'Sources', dates: 'Date and venue', region: 'Province or region', genres: 'Genres', unknown: 'Unclassified', archive: 'Archive photo' },
  fr: { sources: 'Sources', dates: 'Date et lieu', region: 'Région ou département', genres: 'Genres', unknown: 'Non classé', archive: 'Photo d’archive' },
};

const announced = (artist: CatalogArtist): AnnouncedBand => ({
  name: artist.name, source: { type: 'artist', url: artist.url }, profile: artist.profile, area: artist.area,
});

export function CatalogFestivalPreview({ entry, config, language, onBack, editions, onOpenEdition, catalogStatus = 'ready', onRetryCatalog }: {
  entry: CatalogEntry; config: EdicionConfig; language: Language; onBack: () => void;
  editions?: readonly FestivalEdition[]; onOpenEdition?: (id: string) => void;
  catalogStatus?: 'loading' | 'ready' | 'error'; onRetryCatalog?: () => void;
}) {
  const labels = copy[language];
  const identity = getCatalogFestivalIdentity(entry.festivalId);
  const archive = identity && <figure className="af-catalog-photo">
    <img src={`./images/${identity.photo}`} alt="" loading="lazy" decoding="async" />
    <figcaption>{labels.archive} · {identity.year}</figcaption>
  </figure>;
  const watch = entry.lineupWatch;
  const country = new Intl.DisplayNames(language, { type: 'region' }).of(entry.country) ?? entry.country;
  const artists = useMemo(() => watch?.artists.map(announced), [watch]);
  const updates = useMemo(() => {
    const byUrl = new Map(watch?.artists.map(artist => [artist.url, artist]));
    return watch?.updates.map(batch => ({ detectedOn: batch.detectedOn, bands: batch.urls.flatMap(url => {
      const artist = byUrl.get(url);
      return artist ? [announced(artist)] : [];
    }) }));
  }, [watch]);

  return <FestivalPreviewLayout config={config} language={language} onBack={onBack} editions={editions} onOpenEdition={onOpenEdition}
      place={[entry.locality, entry.region].filter(Boolean).join(', ')} country={country} website={entry.source}
      venuePlace={[entry.venue, entry.locality, entry.region].filter(Boolean).join(' · ')} venueInfo={entry.evidence.location}
      tickets={editionTicketPage(entry.id)} artworkFallback={archive || undefined} schedulePending
      announcedLineup={{ artists, status: catalogStatus, onRetry: onRetryCatalog }} news={{ groups: updates, status: watch ? 'ready' : catalogStatus }}
      venueDetails={<details className="af-catalog-sources">
        <summary>{labels.sources}</summary>
        <ul>
          <li><a href={entry.evidence.dates} target="_blank" rel="noopener noreferrer">{labels.dates}</a></li>
          {entry.evidence.region && <li><a href={entry.evidence.region} target="_blank" rel="noopener noreferrer">{labels.region}: {entry.region}</a></li>}
          <li>{entry.evidence.genres
            ? <a href={entry.evidence.genres} target="_blank" rel="noopener noreferrer">{labels.genres}: {entry.genres.join(', ')}</a>
            : <>{labels.genres}: {labels.unknown}</>}
          </li>
          {identity && <li>{labels.archive} · {identity.year} · <a href={identity.source} target="_blank" rel="noopener noreferrer">{identity.author} (Wikimedia Commons)</a> · <a href={identity.license} target="_blank" rel="noopener noreferrer">{identity.licenseName}</a></li>}
        </ul>
      </details>}
    />;
}
