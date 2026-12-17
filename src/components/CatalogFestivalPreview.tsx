import { useMemo, useState } from 'react';
import { ArrowRight, LayoutGrid, List, Search } from 'lucide-react';
import { getCatalogFestivalIdentity } from '../data/catalogFestivalIdentity';
import { getCatalogArtistPhoto } from '../data/catalogArtistPhotos';
import { getOfficialFestivalPhoto } from '../data/officialFestivalPhotos';
import { FestivalPreviewLayout, editionLabels } from './FestivalPreviewLayout';
import { editionTicketPage } from '../data/festivalEditionPresentation';
import { LineupThumbnail } from './LineupThumbnail';
import type { EdicionConfig, FestivalEdition } from '../data/festivalData';
import type { CatalogArtist, CatalogEntry } from '../services/festivalCatalog';
import type { Language } from '../utils/translations';
import { AnnouncedBandDetail } from './AnnouncedBandDetail';
import { BandFollowToggle } from './BandFollowButton';
import { useArtistDirectory } from '../hooks/useArtistDirectory';
import { useFollowedBands } from '../services/bandFollowing';
import { artistSearchKey } from '../utils/artistLabels';
import './CatalogFestivalPreview.css';

const copy = {
  es: ['Cartel oficial', 'Consultar cartel en la web del festival', 'Fuentes de la ficha', 'Fecha y lugar', 'Provincia o región', 'Géneros', 'Sin clasificar', 'Horarios no disponibles en AgendaFest'],
  en: ['Official lineup', 'View the lineup on the festival website', 'Sources', 'Date and venue', 'Province or region', 'Genres', 'Unclassified', 'Set times are not available in AgendaFest'],
  fr: ['Programmation officielle', 'Voir la programmation sur le site du festival', 'Sources', 'Date et lieu', 'Région ou département', 'Genres', 'Non classé', 'Horaires indisponibles dans AgendaFest'],
};

const watchCopy = {
  es: { updates: 'Novedades del cartel', detected: 'Detectadas el', artists: 'Artistas anunciados', search: 'Buscar artista', more: 'Ver más artistas', noResults: 'No se encontraron artistas.', additions: (n: number) => n === 1 ? '1 incorporación' : `${n} incorporaciones` },
  en: { updates: 'Lineup updates', detected: 'Detected on', artists: 'Announced artists', search: 'Find an artist', more: 'Show more artists', noResults: 'No artists found.', additions: (n: number) => n === 1 ? '1 addition' : `${n} additions` },
  fr: { updates: 'Nouveautés de la programmation', detected: 'Détectés le', artists: 'Artistes annoncés', search: 'Rechercher un artiste', more: 'Voir plus d’artistes', noResults: 'Aucun artiste trouvé.', additions: (n: number) => n === 1 ? '1 ajout' : `${n} ajouts` },
};

const designCopy = {
  es: { archive: 'Foto de archivo', grid: 'Mosaico', list: 'Lista' },
  en: { archive: 'Archive photo', grid: 'Grid', list: 'List' },
  fr: { archive: 'Photo d’archive', grid: 'Mosaïque', list: 'Liste' },
};

const rosterCopy = {
  es: { loading: 'Cargando las bandas anunciadas…', error: 'No se ha podido cargar el cartel de bandas.', retry: 'Volver a intentar', pending: 'Aún no hay una lista de bandas disponible en AgendaFest.' },
  en: { loading: 'Loading announced artists…', error: 'Unable to load the artist lineup.', retry: 'Try again', pending: 'There is no artist lineup available in AgendaFest yet.' },
  fr: { loading: 'Chargement des artistes annoncés…', error: 'Impossible de charger la programmation.', retry: 'Réessayer', pending: 'La liste des artistes n’est pas encore disponible dans AgendaFest.' },
};

const pageSize = 40;
const areaCopy = {
  es: { label: 'Zona del festival', all: 'Todos los artistas' },
  en: { label: 'Festival area', all: 'All artists' },
  fr: { label: 'Zone du festival', all: 'Tous les artistes' },
};
const village = 'Wackinger Village';

export function CatalogFestivalPreview({ entry, config, language, onBack, editions, onOpenEdition, catalogStatus = 'ready', onRetryCatalog }: {
  entry: CatalogEntry; config: EdicionConfig; language: Language; onBack: () => void;
  editions?: readonly FestivalEdition[]; onOpenEdition?: (id: string) => void;
  catalogStatus?: 'loading' | 'ready' | 'error'; onRetryCatalog?: () => void;
}) {
  const [lineup, view, sources, dates, region, genres, unknown, schedule] = copy[language];
  const labels = watchCopy[language];
  const roster = rosterCopy[language];
  const design = designCopy[language];
  const identity = getCatalogFestivalIdentity(entry.festivalId);
  const archive = identity && <figure className="af-catalog-photo">
    <img src={`./images/${identity.photo}`} alt="" loading="lazy" decoding="async" />
    <figcaption>{design.archive} · {identity.year}</figcaption>
  </figure>;
  const watch = entry.lineupWatch;
  const directory = useArtistDirectory(Boolean(watch?.artists.length));
  const saved = useFollowedBands();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [villageOnly, setVillageOnly] = useState(false);
  const [selectedArtist, setSelectedArtist] = useState<CatalogArtist | null>(null);
  const country = new Intl.DisplayNames(language, { type: 'region' }).of(entry.country) ?? entry.country;
  const artists = useMemo(() => [...(watch?.artists ?? [])].sort((a, b) => a.name.localeCompare(b.name, language)), [watch, language]);
  const byUrl = useMemo(() => new Map(artists.map(artist => [artist.url, artist])), [artists]);
  const search = artistSearchKey(query);
  const villageCount = artists.filter(artist => artist.area === 'wackinger-village').length;
  const filtered = artists.filter(artist => (!villageOnly || !villageCount || artist.area === 'wackinger-village') &&
    (!search || artistSearchKey(artist.name).includes(search)));
  const dateFormat = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' });
  return (
    <>
    <FestivalPreviewLayout config={config} language={language} onBack={onBack} editions={editions} onOpenEdition={onOpenEdition}
      place={[entry.locality, entry.region].filter(Boolean).join(', ')} country={country} website={entry.source}
      tickets={editionTicketPage(entry.id)} artworkFallback={archive || undefined}
      posterExtra={<p className="af-edition-subtitle">{schedule}</p>}
      panels={{
      novedades: watch && watch.updates.length > 0 ? (
        <section className="af-catalog-updates" aria-labelledby="af-catalog-updates">
          <h2 id="af-catalog-updates">{labels.updates}</h2>
          {watch.updates.map((batch, index) => (
            <details key={batch.detectedOn} open={index === 0 && batch.urls.length <= 8}>
              <summary>{labels.additions(batch.urls.length)} · {labels.detected} <time dateTime={batch.detectedOn}>
                {dateFormat.format(new Date(batch.detectedOn + 'T00:00:00Z'))}
              </time></summary>
              <ul>
                {batch.urls.map(url => {
                  const artist = byUrl.get(url);
                  return artist && <li key={url}><button type="button" className="af-announced-band-button" aria-haspopup="dialog"
                    onClick={() => setSelectedArtist(artist)}>{artist.name}<ArrowRight size={16} aria-hidden="true" /></button></li>;
                })}
              </ul>
            </details>
          ))}
        </section>
      ) : undefined,
      bandas: (
        <section className="af-catalog-lineup" aria-labelledby="af-catalog-lineup">
          <h2 id="af-catalog-lineup">{watch ? labels.artists : lineup}{watch && <> {' '}<span className="af-catalog-lineup-total">· {artists.length}</span></>}</h2>
          {entry.lineup && <a href={entry.lineup} target="_blank" rel="noopener noreferrer">{view}</a>}
          {!watch && <>
            <p role="status">{catalogStatus === 'ready' ? roster.pending : roster[catalogStatus]}</p>
            {catalogStatus === 'error' && onRetryCatalog && <button className="af-catalog-load" type="button" onClick={onRetryCatalog}>{roster.retry}</button>}
          </>}
          {watch && (
            <>
              <div className="af-catalog-controls">
                <label className="af-catalog-find">
                  <Search size={19} aria-hidden="true" />
                  <input aria-label={labels.search} placeholder={labels.search} type="search" value={query} onChange={event => { setQuery(event.target.value); setLimit(pageSize); }} />
                </label>
                <div className="af-catalog-layout-switch">
                  <button type="button" aria-label={design.grid} aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><LayoutGrid size={18} aria-hidden="true" /></button>
                  <button type="button" aria-label={design.list} aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={20} aria-hidden="true" /></button>
                </div>
              </div>
              {villageCount > 0 && <div className="af-catalog-areas af-catalog-layout-switch" role="group" aria-label={areaCopy[language].label}>
                <button type="button" aria-pressed={!villageOnly} onClick={() => { setVillageOnly(false); setLimit(pageSize); }}>{areaCopy[language].all}</button>
                <button type="button" aria-pressed={villageOnly} onClick={() => { setVillageOnly(true); setLimit(pageSize); }}>{village} · {villageCount}</button>
              </div>}
              <p className="af-catalog-count" aria-live="polite">
                {filtered.length ? `${labels.artists} · ${filtered.length}` : labels.noResults}
              </p>
              {!!filtered.length && <ul className={layout === 'grid' ? 'af-catalog-artists af-artist-mosaic' : 'af-catalog-artists'} data-layout={layout} role="list">
                {filtered.slice(0, limit).map(artist => {
                  const photo = layout === 'grid' ? getCatalogArtistPhoto(entry.id, artist) : undefined;
                  const src = layout === 'grid' ? (photo ? `./images/artist-thumbnails/${photo.file}` : getOfficialFestivalPhoto(artist.name, artist.url)?.image) : undefined;
                  const record = directory?.findAnnounced(artist.name, artist.url, artist.profile?.spotifyUrl);
                  const visibleName = record?.fields.displayName ?? artist.name;
                  return (
                    <li key={artist.url} className={layout === 'grid' ? 'af-catalog-artist-with-photo af-band-quick-card' : 'af-band-quick-row'}>
                      <button type="button" aria-haspopup="dialog" onClick={() => setSelectedArtist(artist)}>
                        {layout === 'grid' && <LineupThumbnail name={artist.name} officialUrl={artist.url} profile={artist.profile}
                          src={src} width={photo?.width} height={photo?.height} />}
                        <span className="af-catalog-artist-name">
                          <span>{visibleName}{artist.area === 'wackinger-village' && <small className="af-catalog-artist-area">{village}</small>}</span>
                          <ArrowRight size={16} aria-hidden="true" />
                        </span>
                      </button>
                      {directory && <BandFollowToggle compact name={visibleName} directory={directory} language={language}
                        artistId={record?.id} saved={saved} reference={{ kind: 'announced', editionId: config.edicionId, name: artist.name, url: artist.url }} />}
                    </li>
                  );
                })}
              </ul>}
              {filtered.length > limit && <button className="af-catalog-load" type="button" onClick={() => setLimit(size => size + pageSize)}>
                {labels.more}
              </button>}
            </>
          )}
        </section>
      ),
      recinto: <section>
      <h2>{editionLabels[language].sections[4]}</h2>
      <p>{[entry.venue, entry.locality, entry.region, country].filter(Boolean).join(' · ')}</p>
      <p>{editionLabels[language].pendingMap}</p>
      <a href={entry.evidence.location} target="_blank" rel="noopener noreferrer">{editionLabels[language].info}</a>
      {' · '}<a href={entry.source} target="_blank" rel="noopener noreferrer">{editionLabels[language].website}</a>
      <details className="af-catalog-sources">
        <summary>{sources}</summary>
        <ul>
          <li><a href={entry.evidence.dates} target="_blank" rel="noopener noreferrer">{dates}</a></li>
          {entry.evidence.region && <li><a href={entry.evidence.region} target="_blank" rel="noopener noreferrer">{region}: {entry.region}</a></li>}
          <li>{entry.evidence.genres
            ? <a href={entry.evidence.genres} target="_blank" rel="noopener noreferrer">{genres}: {entry.genres.join(', ')}</a>
            : <>{genres}: {unknown}</>}
          </li>
          {identity && <li>{design.archive} · {identity.year} · <a href={identity.source} target="_blank" rel="noopener noreferrer">{identity.author} (Wikimedia Commons)</a> · <a href={identity.license} target="_blank" rel="noopener noreferrer">{identity.licenseName}</a></li>}
        </ul>
      </details>
      </section>,
      }}
    />
      {selectedArtist && <AnnouncedBandDetail band={{ name: selectedArtist.name, source: { type: 'artist', url: selectedArtist.url }, profile: selectedArtist.profile }}
        festival={`${config.visibleName} · ${config.year}`} editionId={config.edicionId} language={language} onClose={() => setSelectedArtist(null)} />}
    </>
  );
}
