import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Search, LayoutGrid, List, CalendarCheck } from 'lucide-react';
import { collectionCopy } from './MyBandsSection';
import type { MyBandsProps } from './MyBandsSection';
import { ArtistArtwork } from './ArtistArtwork';
import { BandProfile } from './BandProfile';
import { BandDetailFrame } from './BandDetailFrame';
import { BandFollowButton, BandFollowToggle } from './BandFollowButton';
import { BandMultiFilter } from './BandMultiFilter';
import { bandCountries, bandGenres, buildBandLibrary, filterLibraryBand, recentBandAppearance, unknownBandFilter, upcomingAppearance } from '../services/bandLibrary';
import { artistCountryLabel, artistInitial, bandFilterKey, displayArtistLabel } from '../utils/artistLabels';
import type { BandFilters, LibraryBand } from '../services/bandLibrary';
import { loadArtistDirectory } from '../services/artistDirectory';
import type { ArtistDirectory } from '../services/artistDirectory';
import type { FollowedBand } from '../services/bandFollowing';
import { fetchRoadburnFeed, getCachedRoadburnFeed } from '../services/roadburnFeed';
import { AgendaAppearanceToggle, AgendaStorageNotice, agendaLabels } from './AgendaAppearanceToggle';
import { useAnnouncedAgenda, useScheduledAgenda } from '../services/agendaSelections';
import './CatalogFestivalPreview.css';
import './LineupThumbnail.css';

const labels = {
  es: { back: 'Volver a Inicio', close: 'Volver a las bandas', search: 'Buscar banda', upcoming: 'Con próximos festivales', filters: 'Filtros', festival: 'Festival', country: 'País de origen', genre: 'Género', all: 'Todos', unknownOrigin: 'Origen sin confirmar', unknownGenre: 'Sin clasificar', more: 'Ver más bandas', clear: 'Limpiar filtros', results: 'Bandas encontradas', noResults: 'No hay bandas con estos filtros.', upcomingShows: 'Próximos festivales', noShows: 'Sin próximos festivales confirmados en AgendaFest.', noUpcomingShort: 'Sin próximas fechas en AgendaFest', new: 'Nueva confirmación', error: 'No se pudieron cargar las fichas de bandas.', retry: 'Reintentar' },
  en: { back: 'Back to Home', close: 'Back to artists', search: 'Find an artist', upcoming: 'With upcoming festivals', filters: 'Filters', festival: 'Festival', country: 'Country of origin', genre: 'Genre', all: 'All', unknownOrigin: 'Origin not confirmed', unknownGenre: 'Unclassified', more: 'Show more artists', clear: 'Clear filters', results: 'Artists found', noResults: 'No artists match these filters.', upcomingShows: 'Upcoming festivals', noShows: 'No upcoming festivals confirmed in AgendaFest.', noUpcomingShort: 'No upcoming dates in AgendaFest', new: 'New lineup addition', error: 'Unable to load artist profiles.', retry: 'Try again' },
  fr: { back: 'Retour à l’accueil', close: 'Retour aux groupes', search: 'Rechercher un groupe', upcoming: 'Avec des festivals à venir', filters: 'Filtres', festival: 'Festival', country: 'Pays d’origine', genre: 'Genre', all: 'Tous', unknownOrigin: 'Origine non confirmée', unknownGenre: 'Non classé', more: 'Afficher plus de groupes', clear: 'Effacer les filtres', results: 'Groupes trouvés', noResults: 'Aucun groupe ne correspond aux filtres.', upcomingShows: 'Festivals à venir', noShows: 'Aucun prochain festival confirmé dans AgendaFest.', noUpcomingShort: 'Aucune date à venir dans AgendaFest', new: 'Nouvelle confirmation', error: 'Impossible de charger les fiches des groupes.', retry: 'Réessayer' },
};
const pageSize = 24;
const initialFilters: BandFilters = { query: '', initial: '', upcoming: false, festival: [], country: [], genre: [] };
const extraCopy = {
  es: { initials: 'Filtrar por inicial', clear: 'Limpiar filtro' },
  en: { initials: 'Filter by initial', clear: 'Clear filter' },
  fr: { initials: 'Filtrer par initiale', clear: 'Effacer le filtre' },
};
const emptyCatalog = [] as const;
let roadburnRefresh: Promise<ReturnType<typeof getCachedRoadburnFeed>> | undefined;

function refreshRoadburn() {
  return roadburnRefresh ??= fetchRoadburnFeed(AbortSignal.timeout(8000)).catch(() => {
    roadburnRefresh = undefined;
    return getCachedRoadburnFeed();
  });
}

export function BandCollection({ editions, catalog = emptyCatalog, resurrectionWatch, language, today, view, onView, saved, onSelectEdition, embedded, visible = true }: MyBandsProps & {
  saved: readonly FollowedBand[];
}) {
  const text = labels[language];
  const shared = collectionCopy[language];
  const [directory, setDirectory] = useState<ArtistDirectory>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [roadburn, setRoadburn] = useState(getCachedRoadburnFeed);
  const [selected, setSelected] = useState<LibraryBand | null>(null);
  const searchRequested = useRef(false);
  const tabs = {es:['Seguidas','Explorar'],en:['Following','Explore'],fr:['Suivis','Explorer']}[language];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let active = true;
    void loadArtistDirectory().then(result => { if (active) setDirectory(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let active = true;
    void refreshRoadburn().then(result => {
      if (active && result) setRoadburn(current => current && current.checkedAt > result.checkedAt ? current : result);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => { if (visible && view) { if (view === "discover" && searchRequested.current) { searchRequested.current=false; heading.current?.parentElement?.querySelector<HTMLInputElement>("input[type=search]")?.focus(); } else heading.current?.focus({ preventScroll: true }); } }, [view, visible]);
  useEffect(() => { if (!visible) setSelected(null); }, [visible]);

  const discover = view === 'discover';
  const bands = useMemo(() => directory ? buildBandLibrary({ editions, catalog, resurrectionWatch, roadburn: roadburn?.artists ?? [],
    directory, saved, today, discover }) : [], [editions, catalog, resurrectionWatch, roadburn, directory, saved, today, discover]);
  const savedBands = bands.filter(band => band.savedAt !== undefined);
  const railBands = useMemo(() => savedBands.map(band => ({ band, recent: recentBandAppearance(band, today) }))
    .sort((a, b) => (b.recent?.detectedOn ?? '').localeCompare(a.recent?.detectedOn ?? '') ||
      (b.band.savedAt ?? 0) - (a.band.savedAt ?? 0)).slice(0, 6), [savedBands, today]);
  const status = failed ? <p role="status">{text.error}{' '}<button className="af-my-bands-text" type="button"
    onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>{text.retry}</button></p> : <p role="status">{shared.loading}</p>;
  const detail = visible && selected && directory && <LibraryDetail band={bands.find(band => band.id === selected.id) ?? selected}
    language={language} directory={directory} festivalLabel={view === 'discover' ? shared.discover : shared.saved}
    onSelectEdition={id => { setSelected(null); onSelectEdition(id); }} onClose={() => setSelected(null)} />;

  if (!view) return <>
    {!directory ? status : <ul className="af-my-bands-rail" role="list">
      {railBands.map(({ band, recent }) => {
        const event = recent ?? upcomingAppearance(band);
        return <li key={band.id} className="af-band-quick-card"><button type="button" aria-haspopup="dialog" className="af-my-band-card" onClick={() => setSelected(band)}>
          <div className="af-my-band-card-media af-artist-card-media">
            <Artwork band={band} mode="tile" />
          </div>
          <span className="af-my-band-card-name">{band.name}</span>
          <small>{event ? <>{recent && <strong>{text.new} · </strong>}{event.config.visibleName}</> : text.noUpcomingShort}</small>
        </button><BandFollowToggle compact name={band.name} reference={band.reference} artistId={band.artistId}
          language={language} directory={directory} saved={saved} /></li>;
      })}
    </ul>}
    {detail}
  </>;

  return <main className="af-band-library af-home-page af-programme-home">
    <div className="responsive-content af-home-content">
      {!embedded && <button type="button" className="af-my-bands-text af-library-back" onClick={() => onView(null)}>
        <ArrowLeft size={18} aria-hidden="true" />{text.back}
      </button>}
      <h1 ref={heading} tabIndex={-1}>{embedded ? shared.saved : discover ? shared.discover : shared.saved}</h1>
      <nav className="af-library-nav af-pillar-tabs" aria-label={`${shared.saved} / ${shared.discover}`}>
        <button type="button" aria-pressed={!discover} onClick={() => onView('saved')}>{embedded ? tabs[0] : shared.saved}</button>
        <button type="button" aria-pressed={discover} onClick={() => onView('discover')}>{embedded ? tabs[1] : shared.discover}</button>
      </nav>
      {!directory ? status : embedded && !discover && !savedBands.length ?
        <div className="af-pillar-panel"><p>{shared.empty}</p>
          <button type="button" className="af-explore-cta" onClick={()=>{searchRequested.current=true;onView('discover');}}>
            <Search size={18} aria-hidden="true"/>{text.search}
          </button>
        </div> : <BandList key={view} bands={discover ? bands : savedBands} language={language} onOpen={setSelected}
        directory={directory} saved={saved} showNoUpcoming={!discover} />}
    </div>
    {detail}
  </main>;
}

function Artwork({ band, mode }: { band: LibraryBand; mode: 'tile' | 'compact' | 'detail' }) {
  const art = mode === 'detail' ? band.profile : band.cover;
  return <ArtistArtwork mode={mode} photos={[art.imageUrl, art.fallbackImageUrl]} logo={art.logoUrl} />;
}

function BandList({ bands, language, onOpen, directory, saved, showNoUpcoming }: { bands: LibraryBand[]; language: MyBandsProps['language'];
  onOpen: (band: LibraryBand) => void; directory: ArtistDirectory; saved: readonly FollowedBand[]; showNoUpcoming: boolean }) {
  const [filters, setFilters] = useState(initialFilters);
  const [limit, setLimit] = useState(pageSize);
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const layoutLabels = { es: ['Cuadrícula', 'Lista'], en: ['Grid', 'List'], fr: ['Mosaïque', 'Liste'] }[language];
  const text = labels[language];
  const extra = extraCopy[language];
  const collator = useMemo(() => new Intl.Collator(language, { sensitivity: 'base', numeric: true }), [language]);
  const sorted = useMemo(() => [...bands].sort((a, b) => collator.compare(a.name, b.name)), [bands, collator]);
  const visible = sorted.filter(band => filterLibraryBand(band, filters));
  const initials = useMemo(() => new Set(sorted.map(band => artistInitial(band.name))), [sorted]);
  const options = useMemo(() => {
    const countries = new Map<string, string>();
    const genres = new Map<string, string>();
    const festivals = new Map<string, string>();
    for (const band of sorted) {
      for (const country of bandCountries(band)) {
        countries.set(country.key, artistCountryLabel(country.label, country.code, language));
      }
      for (const genre of bandGenres(band)) genres.set(bandFilterKey(genre), displayArtistLabel(genre, language));
      for (const appearance of band.appearances) if (appearance.upcoming) {
        festivals.set(appearance.config.festivalId, appearance.config.visibleName);
      }
    }
    const byLabel = (entries: Map<string, string>) => [...entries].sort((a, b) => collator.compare(a[1], b[1]));
    if (sorted.some(band => !bandCountries(band).length)) countries.set(unknownBandFilter, text.unknownOrigin);
    if (sorted.some(band => !bandGenres(band).length)) genres.set(unknownBandFilter, text.unknownGenre);
    return { country: byLabel(countries), genre: byLabel(genres), festival: byLabel(festivals) };
  }, [sorted, collator, language, text]);
  const change = <K extends keyof typeof filters,>(key: K, value: (typeof filters)[K]) => {
    setFilters(current => ({ ...current, [key]: value })); setLimit(pageSize);
  };
  const hasFilters = Boolean(filters.query || filters.initial || filters.upcoming || filters.festival.length || filters.genre.length || filters.country.length);
  if (!bands.length) return <p className="af-explorer-empty">{collectionCopy[language].empty}</p>;
  return <>
    <div className="af-catalog-controls"><label className="af-library-search af-catalog-find"><Search size={20} aria-hidden="true" />
      <input type="search" aria-label={text.search} placeholder={text.search} value={filters.query} onChange={event => change('query', event.target.value)} />
    </label><div className="af-catalog-layout-switch"><button type="button" aria-label={layoutLabels[0]} aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><LayoutGrid size={18} aria-hidden="true" /></button><button type="button" aria-label={layoutLabels[1]} aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={20} aria-hidden="true" /></button></div></div>
    <div className="af-band-initials" role="group" aria-label={extra.initials}>
      <button type="button" aria-pressed={!filters.initial} onClick={() => change('initial', '')}>{text.all}</button>
      {[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map(letter => <button key={letter} type="button" disabled={!initials.has(letter)}
        aria-pressed={filters.initial === letter} onClick={() => change('initial', filters.initial === letter ? '' : letter)}>{letter}</button>)}
    </div>
    <label className="af-library-check">
      <input type="checkbox" checked={filters.upcoming} onChange={event => change('upcoming', event.target.checked)} />{text.upcoming}
    </label>
    <details className="af-library-filters">
      <summary>{text.filters}</summary>
      <div className="af-explorer-filters af-band-filters">
        {(['festival', 'country', 'genre'] as const).map(key => <BandMultiFilter key={key} label={text[key]} all={text.all}
          clear={extra.clear} options={options[key]} selected={filters[key]} onChange={values => change(key, values)} />)}
      </div>
    </details>
    <div className="af-library-result-bar">
      <p role="status">{text.results} · {visible.length}</p>
      {hasFilters && <button type="button" className="af-my-bands-text" onClick={() => { setFilters(initialFilters); setLimit(pageSize); }}>{text.clear}</button>}
    </div>
    {!visible.length ? <p className="af-explorer-empty">{text.noResults}</p> : <ul className={layout === 'grid' ? 'af-library-grid af-artist-mosaic' : 'af-library-list'} data-layout={layout} role="list">
      {visible.slice(0, limit).map(band => {
        const next = upcomingAppearance(band);
        const date = next?.show?.day ?? next?.programme?.date;
        const stage = next?.show?.stage ?? next?.programme?.stage;
        return <li key={band.id} className={layout === 'grid' ? 'af-band-quick-card' : 'af-band-quick-row'}><button type="button" className={layout === 'grid' ? 'af-my-band-card' : undefined} aria-haspopup="dialog" onClick={() => onOpen(band)}>
          <span className={layout === 'grid' ? 'af-artist-card-media' : 'af-library-thumb'}><Artwork band={band} mode={layout === 'grid' ? 'tile' : 'compact'} /></span>
          <span><strong>{band.name}</strong>{next ? <> {date && <small>{new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'))}</small>}{stage && <small>{stage}</small>}<small>{next.config.visibleName}</small></> : showNoUpcoming && <> <small>{text.noUpcomingShort}</small></>}</span>
        </button><BandFollowToggle compact name={band.name} reference={band.reference} artistId={band.artistId}
          language={language} directory={directory} saved={saved} /></li>;
      })}
    </ul>}
    {visible.length > limit && <button type="button" className="af-library-more" onClick={() => setLimit(value => value + pageSize)}>{text.more}</button>}
  </>;
}

function SavedScheduledAppearance({ editionId, actId, name, language }: { editionId: string; actId: string; name: string; language: MyBandsProps['language'] }) {
  const [ids, setIds] = useScheduledAgenda(editionId);
  if (!ids.includes(actId)) return null;
  const label = agendaLabels[language].remove;
  return <button type="button" className="af-agenda-toggle" aria-pressed="true" aria-label={label + ': ' + name} onClick={() => setIds(current => current.filter(id => id !== actId))}><CalendarCheck size={20} aria-hidden="true" /><span>{label}</span></button>;
}

function LibraryDetail({ band, festivalLabel, language, directory, onSelectEdition, onClose }: {
  band: LibraryBand; festivalLabel: string; language: MyBandsProps['language']; directory: ArtistDirectory;
  onSelectEdition: (id: string) => void; onClose: () => void;
}) {
  const text = labels[language];
  const upcoming = band.appearances.filter(appearance => appearance.upcoming);
  const agenda = useAnnouncedAgenda();
  const date = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const renderAppearances = (items: LibraryBand['appearances']) => <ul className="af-library-appearances">
    {items.map(({ reference, config, show, programme }) => <li key={JSON.stringify(reference)}>
      <button type="button" className="af-my-bands-text" onClick={() => onSelectEdition(config.edicionId)}>
        {config.visibleName} · {config.year}<ArrowRight size={15} aria-hidden="true" />
      </button>
      {show ? <><small>{date.format(new Date(show.day + 'T00:00:00Z'))} · {show.start}–{show.end}</small><small>{show.stage}</small></> : programme ?
        <><small>{date.format(new Date(programme.date + 'T00:00:00Z'))}</small>{programme.stage && <small>{programme.stage}</small>}</> :
        <small>{text.festival}: {!config.startDate ? config.year : date.formatRange(new Date(config.startDate + 'T00:00:00Z'), new Date(config.endDate + 'T00:00:00Z'))}</small>}
      {reference.kind === 'scheduled' && <SavedScheduledAppearance editionId={reference.editionId} actId={reference.actId} name={reference.name} language={language} />}
      {reference.kind === 'announced' && <AgendaAppearanceToggle appearance={{ editionId: reference.editionId, name: reference.name, url: reference.url, festival: `${config.visibleName} · ${config.year}`, programme }} selected={agenda} language={language} />}
    </li>)}
  </ul>;
  return <BandDetailFrame name={band.name} festival={festivalLabel} language={language} onClose={onClose} backLabel={text.close}
    artwork={<Artwork band={band} mode="detail" />}
    artworkAction={<BandFollowButton compact reference={band.reference} artistId={band.artistId} directory={directory} language={language} />}>
    <BandProfile profile={band.profile} language={language} beforeBiography={<section className="af-library-show-section">
      <h3>{text.upcomingShows}</h3>
      {upcoming.length ? renderAppearances(upcoming) : <p>{text.noShows}</p>}
      <AgendaStorageNotice language={language} />
    </section>} />
  </BandDetailFrame>;
}
