import { useId, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, LayoutGrid, List, Search } from 'lucide-react';
import { announcedProfile } from '../services/announcedBandProfiles';
import { useArtistDirectory } from '../hooks/useArtistDirectory';
import { readCatalogArtistProfile } from '../services/festivalCatalog';
import type { Language } from '../utils/translations';
import { BandDetailExternalLink, BandDetailFrame } from './BandDetailFrame';
import { BandProfile } from './BandProfile';
import { ArtistArtwork } from './ArtistArtwork';
import { BandFollowButton, BandFollowToggle } from './BandFollowButton';
import { useFollowedBands } from '../services/bandFollowing';
import type { CatalogArtistProfile, CatalogProgramme } from '../services/festivalCatalog';
import { getOfficialFestivalPhoto } from '../data/officialFestivalPhotos';
import { getCatalogArtistPhoto } from '../data/catalogArtistPhotos';
import { artistSearchKey } from '../utils/artistLabels';
import { LineupThumbnail } from './LineupThumbnail';
import { AgendaAppearanceToggle, AgendaStorageNotice } from './AgendaAppearanceToggle';
import { useAnnouncedAgenda } from '../services/agendaSelections';
import './LineupThumbnail.css';
import './CatalogFestivalPreview.css';

export interface AnnouncedBand {
  name: string;
  source: { type: 'artist' | 'announcement'; url: string };
  profile?: CatalogArtistProfile;
  area?: 'wackinger-village';
  programme?: CatalogProgramme;
}

export const formatProgrammeDay = (date: string, language: Language) =>
  new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));

const copy = {
  es: { schedule: 'Horario y escenario aún no disponibles en AgendaFest.', timePending: 'Horario pendiente de publicación', artist: 'Perfil oficial en el festival', announcement: 'Anuncio oficial del cartel' },
  en: { schedule: 'Set time and stage are not yet available in AgendaFest.', timePending: 'Set time not yet published', artist: 'Official festival profile', announcement: 'Official lineup announcement' },
  fr: { schedule: 'Horaire et scène pas encore disponibles dans AgendaFest.', timePending: 'Horaire non encore publié', artist: 'Fiche officielle du festival', announcement: 'Annonce officielle de la programmation' },
};

export function AnnouncedBandDetail({ band, festival, editionId, language, onClose }: {
  band: AnnouncedBand; festival: string; editionId?: string; language: Language; onClose: () => void;
}) {
  const labels = copy[language];
  const agenda = useAnnouncedAgenda();
  const directory = useArtistDirectory();
  const { name, source: { url, type }, profile: officialProfile } = band;
  const photo = getOfficialFestivalPhoto(name, url)?.image;
  const official = readCatalogArtistProfile(officialProfile, url);
  const artist = directory?.findAnnounced(name, url, official.spotifyUrl);
  const profile = directory && announcedProfile(official, artist, photo);
  const artwork = directory && <ArtistArtwork mode="detail" photos={[profile?.imageUrl, profile?.fallbackImageUrl]} logo={profile?.logoUrl} />;
  return (
    <BandDetailFrame name={profile?.displayName || name} festival={festival} language={language} onClose={onClose} artwork={artwork}
      artworkAction={editionId && directory && <BandFollowButton compact reference={{ kind: 'announced', editionId, name, url }}
        directory={directory} artistId={artist?.id} language={language} />}>
      <BandProfile profile={profile} language={language} />
      <p className="af-band-detail-note">{band.programme
        ? <>{formatProgrammeDay(band.programme.date, language)}{band.programme.stage && <><br />{band.programme.stage}</>}<br />{labels.timePending}</>
        : labels.schedule}</p>
      {editionId && <><AgendaAppearanceToggle appearance={{ editionId, name, url, festival, programme: band.programme }} selected={agenda} language={language} /><AgendaStorageNotice language={language} /></>}
      <BandDetailExternalLink href={url}>
        {labels[type]} <ArrowUpRight size={16} aria-hidden="true" />
      </BandDetailExternalLink>
    </BandDetailFrame>
  );
}

const bandListCopy = {
  es: { title: 'Bandas anunciadas', count: (n: number) => `${n} ${n === 1 ? 'banda anunciada' : 'bandas anunciadas'}`, search: 'Buscar banda', grid: 'Cuadrícula', list: 'Lista', more: 'Ver más bandas', noResults: 'No hay bandas con ese nombre.', loading: 'Cargando las bandas anunciadas…', error: 'No se ha podido cargar el cartel de bandas.', pending: 'Aún no hay una lista de bandas disponible.', retry: 'Volver a intentar', area: 'Zona del festival', all: 'Todas las bandas' },
  en: { title: 'Announced artists', count: (n: number) => `${n} announced ${n === 1 ? 'artist' : 'artists'}`, search: 'Find an artist', grid: 'Grid', list: 'List', more: 'Show more artists', noResults: 'No artists match your search.', loading: 'Loading announced artists…', error: 'Unable to load the artist lineup.', pending: 'No artist lineup is available yet.', retry: 'Try again', area: 'Festival area', all: 'All artists' },
  fr: { title: 'Artistes annoncés', count: (n: number) => `${n} ${n === 1 ? 'artiste annoncé' : 'artistes annoncés'}`, search: 'Rechercher un groupe', grid: 'Mosaïque', list: 'Liste', more: 'Voir plus d’artistes', noResults: 'Aucun groupe ne correspond à la recherche.', loading: 'Chargement des artistes annoncés…', error: 'Impossible de charger la programmation.', pending: 'La liste des artistes n’est pas encore disponible.', retry: 'Réessayer', area: 'Zone du festival', all: 'Tous les artistes' },
};
const pageSize = 40;
const village = 'Wackinger Village';
export interface AnnouncedLineup {
  artists?: readonly AnnouncedBand[];
  status?: 'loading' | 'ready' | 'error';
  onRetry?: () => void;
}
export interface BandListView {
  query: string;
  limit: number;
  layout: 'grid' | 'list';
  villageOnly: boolean;
}
export const initialBandListView: BandListView = { query: '', limit: pageSize, layout: 'grid', villageOnly: false };

export function AnnouncedBandList({ artists, festival, editionId, language, status = 'ready', onRetry, view, onChangeView }: AnnouncedLineup & {
  festival: string; editionId?: string; language: Language; view?: BandListView; onChangeView?: (next: BandListView) => void;
}) {
  const titleId = useId();
  const labels = bandListCopy[language];
  const [selected, setSelected] = useState<AnnouncedBand | null>(null);
  const [localView, setLocalView] = useState(initialBandListView);
  const current = view ?? localView;
  const update = (next: Partial<BandListView>) => (onChangeView ?? setLocalView)({ ...current, ...next });
  const directory = useArtistDirectory(Boolean(editionId && artists?.length));
  const saved = useFollowedBands();
  const agenda = useAnnouncedAgenda();
  const sorted = useMemo(() => [...(artists ?? [])].sort((a, b) => a.name.localeCompare(b.name, language)), [artists, language]);
  const villageCount = sorted.filter(artist => artist.area === 'wackinger-village').length;
  const search = artistSearchKey(current.query);
  const filtered = sorted.filter(artist => (!current.villageOnly || !villageCount || artist.area === 'wackinger-village') &&
    (!search || artistSearchKey(artist.name).includes(search) || artistSearchKey(directory?.findAnnounced(artist.name, artist.source.url, artist.profile?.spotifyUrl)?.fields.displayName ?? '').includes(search)));
  return (
    <section className="af-catalog-lineup" aria-labelledby={titleId}>
      <h2 id={titleId}>{artists ? labels.count(artists.length) : labels.title}</h2>
      <div className="af-catalog-controls">
        <label className="af-catalog-find">
          <Search size={19} aria-hidden="true" />
          <input type="search" aria-label={labels.search} placeholder={labels.search} value={current.query}
            onChange={event => update({ query: event.target.value, limit: pageSize })} />
        </label>
        <div className="af-catalog-layout-switch">
          <button type="button" aria-label={labels.grid} aria-pressed={current.layout === 'grid'} onClick={() => update({ layout: 'grid' })}><LayoutGrid size={18} aria-hidden="true" /></button>
          <button type="button" aria-label={labels.list} aria-pressed={current.layout === 'list'} onClick={() => update({ layout: 'list' })}><List size={20} aria-hidden="true" /></button>
        </div>
      </div>
      {villageCount > 0 && <div className="af-catalog-areas af-catalog-layout-switch" role="group" aria-label={labels.area}>
        <button type="button" aria-pressed={!current.villageOnly} onClick={() => update({ villageOnly: false, limit: pageSize })}>{labels.all}</button>
        <button type="button" aria-pressed={current.villageOnly} onClick={() => update({ villageOnly: true, limit: pageSize })}>{village} · {villageCount}</button>
      </div>}
      {editionId && <AgendaStorageNotice language={language} />}
      {!artists ? <>
        <p role="status">{status === 'ready' ? labels.pending : labels[status]}</p>
        {status === 'error' && onRetry && <button className="af-catalog-load" type="button" onClick={onRetry}>{labels.retry}</button>}
      </> : !filtered.length ? <p role="status">{labels.noResults}</p> :
      <ul className={current.layout === 'grid' ? 'af-catalog-artists af-artist-mosaic' : 'af-catalog-artists'} data-layout={current.layout} role="list">
        {filtered.slice(0, current.limit).map(artist => {
          const photo = current.layout === 'grid' && editionId ? getCatalogArtistPhoto(editionId, { ...artist, url: artist.source.url }) : undefined;
          const src = current.layout === 'grid' ? (photo ? `./images/artist-thumbnails/${photo.file}` : getOfficialFestivalPhoto(artist.name, artist.source.url)?.image) : undefined;
          const record = directory?.findAnnounced(artist.name, artist.source.url, artist.profile?.spotifyUrl);
          const name = record?.fields.displayName ?? artist.name;
          return <li key={JSON.stringify([artist.name, artist.source.url])} className={current.layout === 'grid' ? 'af-catalog-artist-with-photo af-band-quick-card' : 'af-band-quick-row'}>
            <button type="button" aria-haspopup="dialog" onClick={() => setSelected(artist)}>
              {current.layout === 'grid' && <LineupThumbnail name={artist.name} officialUrl={artist.source.url} profile={artist.profile} src={src} width={photo?.width} height={photo?.height} />}
              <span className="af-catalog-artist-name"><span>{name}{artist.area === 'wackinger-village' && <small className="af-catalog-artist-area">{village}</small>}{artist.programme && <small className="af-catalog-artist-area">{formatProgrammeDay(artist.programme.date, language)}</small>}{artist.programme?.stage && <small className="af-catalog-artist-area">{artist.programme.stage}</small>}</span>{current.layout === 'list' && <ArrowRight size={16} aria-hidden="true" />}</span>
            </button>
            {editionId && <AgendaAppearanceToggle compact appearance={{ editionId, name: artist.name, url: artist.source.url, festival, programme: artist.programme }} selected={agenda} language={language} />}
            {editionId && directory && <BandFollowToggle compact name={name} language={language} directory={directory}
              artistId={record?.id} saved={saved} reference={{ kind: 'announced', editionId, name: artist.name, url: artist.source.url }} />}
          </li>;
        })}
      </ul>}
      {filtered.length > current.limit && <button className="af-catalog-load" type="button" onClick={() => update({ limit: current.limit + pageSize })}>{labels.more}</button>}
      {selected && <AnnouncedBandDetail band={selected} festival={festival} editionId={editionId} language={language} onClose={() => setSelected(null)} />}
    </section>
  );
}
