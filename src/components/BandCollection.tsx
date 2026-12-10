import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { collectionCopy } from './MyBandsSection';
import type { MyBandsProps } from './MyBandsSection';
import { ArtistArtwork } from './ArtistArtwork';
import { BandProfile } from './BandProfile';
import { BandDetailFrame } from './BandDetailFrame';
import { BandFollowButton } from './BandFollowButton';
import { bandCountries, bandFilterKey, bandGenres, buildBandLibrary, filterLibraryBand, recentBandAppearance, unknownBandFilter, upcomingAppearance } from '../services/bandLibrary';
import type { LibraryBand } from '../services/bandLibrary';
import { loadArtistDirectory } from '../services/artistDirectory';
import type { ArtistDirectory } from '../services/artistDirectory';
import type { FollowedBand } from '../services/bandFollowing';
import { fetchRoadburnFeed, getCachedRoadburnFeed } from '../services/roadburnFeed';

const labels = {
  es: { back: 'Volver a Inicio', close: 'Volver a las bandas', search: 'Buscar banda', upcoming: 'Con próximos festivales', filters: 'Filtros', festival: 'Festival', country: 'País de origen', genre: 'Género', all: 'Todos', unknownOrigin: 'Origen sin confirmar', unknownGenre: 'Sin clasificar', more: 'Ver más bandas', clear: 'Limpiar filtros', results: 'Bandas encontradas', noResults: 'No hay bandas con estos filtros.', upcomingShows: 'Próximos festivales', previousShows: 'Ediciones anteriores', noShows: 'Sin próximos festivales confirmados en AgendaFest.', new: 'Nueva confirmación', error: 'No se pudieron cargar las fichas de bandas.', retry: 'Reintentar' },
  en: { back: 'Back to Home', close: 'Back to artists', search: 'Find an artist', upcoming: 'With upcoming festivals', filters: 'Filters', festival: 'Festival', country: 'Country of origin', genre: 'Genre', all: 'All', unknownOrigin: 'Origin not confirmed', unknownGenre: 'Unclassified', more: 'Show more artists', clear: 'Clear filters', results: 'Artists found', noResults: 'No artists match these filters.', upcomingShows: 'Upcoming festivals', previousShows: 'Past editions', noShows: 'No upcoming festivals confirmed in AgendaFest.', new: 'New lineup addition', error: 'Unable to load artist profiles.', retry: 'Try again' },
  fr: { back: 'Retour à l’accueil', close: 'Retour aux groupes', search: 'Rechercher un groupe', upcoming: 'Avec des festivals à venir', filters: 'Filtres', festival: 'Festival', country: 'Pays d’origine', genre: 'Genre', all: 'Tous', unknownOrigin: 'Origine non confirmée', unknownGenre: 'Non classé', more: 'Afficher plus de groupes', clear: 'Effacer les filtres', results: 'Groupes trouvés', noResults: 'Aucun groupe ne correspond aux filtres.', upcomingShows: 'Festivals à venir', previousShows: 'Éditions précédentes', noShows: 'Aucun prochain festival confirmé dans AgendaFest.', new: 'Nouvelle confirmation', error: 'Impossible de charger les fiches des groupes.', retry: 'Réessayer' },
};
const pageSize = 24;
const initialFilters = { query: '', upcoming: false, festival: '', country: '', genre: '' };
const emptyCatalog = [] as const;
let roadburnRefresh: Promise<ReturnType<typeof getCachedRoadburnFeed>> | undefined;

function refreshRoadburn() {
  return roadburnRefresh ??= fetchRoadburnFeed(AbortSignal.timeout(8000)).catch(() => {
    roadburnRefresh = undefined;
    return getCachedRoadburnFeed();
  });
}

export function BandCollection({ editions, catalog = emptyCatalog, resurrectionWatch, language, today, view, onView, saved, onSelectEdition }: MyBandsProps & {
  saved: readonly FollowedBand[];
}) {
  const text = labels[language];
  const shared = collectionCopy[language];
  const [directory, setDirectory] = useState<ArtistDirectory>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [roadburn, setRoadburn] = useState(getCachedRoadburnFeed);
  const [selected, setSelected] = useState<LibraryBand | null>(null);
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
  useEffect(() => { if (view) heading.current?.focus(); }, [view]);

  const discover = view === 'discover';
  const bands = useMemo(() => directory ? buildBandLibrary({ editions, catalog, resurrectionWatch, roadburn: roadburn?.artists ?? [],
    directory, saved, today, discover }) : [], [editions, catalog, resurrectionWatch, roadburn, directory, saved, today, discover]);
  const savedBands = bands.filter(band => band.savedAt !== undefined);
  const railBands = useMemo(() => savedBands.map(band => ({ band, recent: recentBandAppearance(band, today) }))
    .sort((a, b) => (b.recent?.detectedOn ?? '').localeCompare(a.recent?.detectedOn ?? '') ||
      (b.band.savedAt ?? 0) - (a.band.savedAt ?? 0)).slice(0, 6), [savedBands, today]);
  const status = failed ? <p role="status">{text.error}{' '}<button className="af-my-bands-text" type="button"
    onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>{text.retry}</button></p> : <p role="status">{shared.loading}</p>;
  const detail = selected && directory && <LibraryDetail band={bands.find(band => band.id === selected.id) ?? selected}
    language={language} directory={directory} festivalLabel={view === 'discover' ? shared.discover : shared.saved}
    onSelectEdition={onSelectEdition} onClose={() => setSelected(null)} />;

  if (!view) return <>
    {!directory ? status : <ul className="af-my-bands-rail" role="list">
      {railBands.map(({ band, recent }) => {
        const event = recent ?? upcomingAppearance(band);
        return <li key={band.id}><button type="button" aria-haspopup="dialog" className="af-my-band-card" onClick={() => setSelected(band)}>
          <div className="af-my-band-card-media">
            <Artwork band={band} mode="tile" />
            <span>{band.name}</span>
          </div>
          {event && <small>{recent && <strong>{text.new} · </strong>}{event.config.visibleName}</small>}
        </button></li>;
      })}
    </ul>}
    {detail}
  </>;

  return <main className="af-band-library af-home-page af-programme-home">
    <div className="responsive-content af-home-content">
      <button type="button" className="af-my-bands-text af-library-back" onClick={() => onView(null)}>
        <ArrowLeft size={18} aria-hidden="true" />{text.back}
      </button>
      <h1 ref={heading} tabIndex={-1}>{discover ? shared.discover : shared.saved}</h1>
      <nav className="af-library-nav" aria-label={`${shared.saved} / ${shared.discover}`}>
        <button type="button" aria-pressed={!discover} onClick={() => onView('saved')}>{shared.saved}</button>
        <button type="button" aria-pressed={discover} onClick={() => onView('discover')}>{shared.discover}</button>
      </nav>
      {!directory ? status : <BandList key={view} bands={discover ? bands : savedBands} language={language} onOpen={setSelected} />}
    </div>
    {detail}
  </main>;
}

function Artwork({ band, mode }: { band: LibraryBand; mode: 'tile' | 'compact' | 'detail' }) {
  const art = mode === 'detail' ? band.profile : band.cover;
  return <ArtistArtwork mode={mode} photos={[art.imageUrl, art.fallbackImageUrl]} logo={art.logoUrl} />;
}

function BandList({ bands, language, onOpen }: { bands: LibraryBand[]; language: MyBandsProps['language']; onOpen: (band: LibraryBand) => void }) {
  const [filters, setFilters] = useState(initialFilters);
  const [limit, setLimit] = useState(pageSize);
  const text = labels[language];
  const collator = useMemo(() => new Intl.Collator(language, { sensitivity: 'base', numeric: true }), [language]);
  const sorted = useMemo(() => [...bands].sort((a, b) => collator.compare(a.name, b.name)), [bands, collator]);
  const visible = sorted.filter(band => filterLibraryBand(band, filters));
  const options = useMemo(() => {
    const countries = new Map<string, string>();
    const regionNames = new Intl.DisplayNames(language, { type: 'region' });
    const genres = new Map<string, string>();
    const festivals = new Map<string, string>();
    for (const band of sorted) {
      for (const country of bandCountries(band)) {
        countries.set(country.key, (country.code && regionNames.of(country.code)) || country.label);
      }
      for (const genre of bandGenres(band)) genres.set(bandFilterKey(genre), genre);
      for (const appearance of band.appearances) if (appearance.upcoming) {
        festivals.set(appearance.config.festivalId, appearance.config.visibleName);
      }
    }
    const byLabel = (entries: Map<string, string>) => [...entries].sort((a, b) => collator.compare(a[1], b[1]));
    return { countries: byLabel(countries), genres: byLabel(genres), festivals: byLabel(festivals),
      unknownCountry: sorted.some(band => !bandCountries(band).length), unknownGenre: sorted.some(band => !bandGenres(band).length) };
  }, [sorted, collator, language]);
  const change = <K extends keyof typeof filters,>(key: K, value: (typeof filters)[K]) => {
    setFilters(current => ({ ...current, [key]: value })); setLimit(pageSize);
  };
  const hasFilters = Object.values(filters).some(Boolean);
  if (!bands.length) return <p>{collectionCopy[language].empty}</p>;
  return <>
    <label className="af-library-search"><Search size={20} aria-hidden="true" />
      <input type="search" aria-label={text.search} placeholder={text.search} value={filters.query} onChange={event => change('query', event.target.value)} />
    </label>
    <label className="af-library-check">
      <input type="checkbox" checked={filters.upcoming} onChange={event => change('upcoming', event.target.checked)} />{text.upcoming}
    </label>
    <details className="af-library-filters">
      <summary>{text.filters}</summary>
      <div>
        <label>{text.festival}<select value={filters.festival} onChange={event => change('festival', event.target.value)}>
          <option value="">{text.all}</option>
          {options.festivals.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select></label>
        <label>{text.country}<select value={filters.country} onChange={event => change('country', event.target.value)}>
          <option value="">{text.all}</option>
          {options.countries.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          {options.unknownCountry && <option value={unknownBandFilter}>{text.unknownOrigin}</option>}
        </select></label>
        <label>{text.genre}<select value={filters.genre} onChange={event => change('genre', event.target.value)}>
          <option value="">{text.all}</option>
          {options.genres.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          {options.unknownGenre && <option value={unknownBandFilter}>{text.unknownGenre}</option>}
        </select></label>
      </div>
    </details>
    <div className="af-library-result-bar">
      <p role="status">{text.results} · {visible.length}</p>
      {hasFilters && <button type="button" className="af-my-bands-text" onClick={() => { setFilters(initialFilters); setLimit(pageSize); }}>{text.clear}</button>}
    </div>
    {!visible.length ? <p>{text.noResults}</p> : <ul className="af-library-list" role="list">
      {visible.slice(0, limit).map(band => {
        const next = upcomingAppearance(band);
        return <li key={band.id}><button type="button" aria-haspopup="dialog" onClick={() => onOpen(band)}>
          <span className="af-library-thumb"><Artwork band={band} mode="compact" /></span>
          <span><strong>{band.name}</strong>{next && <> <small>{next.config.visibleName}</small></>}</span>
          <ArrowRight size={17} aria-hidden="true" />
        </button></li>;
      })}
    </ul>}
    {visible.length > limit && <button type="button" className="af-library-more" onClick={() => setLimit(value => value + pageSize)}>{text.more}</button>}
  </>;
}

function LibraryDetail({ band, festivalLabel, language, directory, onSelectEdition, onClose }: {
  band: LibraryBand; festivalLabel: string; language: MyBandsProps['language']; directory: ArtistDirectory;
  onSelectEdition: (id: string) => void; onClose: () => void;
}) {
  const text = labels[language];
  const upcoming = band.appearances.filter(appearance => appearance.upcoming);
  const previous = band.appearances.filter(appearance => !appearance.upcoming);
  const date = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const renderAppearances = (items: LibraryBand['appearances']) => <ul className="af-library-appearances">
    {items.map(({ reference, config, show }) => <li key={JSON.stringify(reference)}>
      <button type="button" className="af-my-bands-text" onClick={() => onSelectEdition(config.edicionId)}>
        {config.visibleName} · {config.year}<ArrowRight size={15} aria-hidden="true" />
      </button>
      <small>{show ? `${date.format(new Date(show.day + 'T00:00:00Z'))} · ${show.start}–${show.end} · ${show.stage}` :
        `${text.festival}: ${date.formatRange(new Date(config.startDate + 'T00:00:00Z'), new Date(config.endDate + 'T00:00:00Z'))}`}</small>
    </li>)}
  </ul>;
  return <BandDetailFrame name={band.name} festival={festivalLabel} language={language} onClose={onClose} backLabel={text.close}
    artwork={<Artwork band={band} mode="detail" />}>
    <BandFollowButton reference={band.reference} artistId={band.artistId} directory={directory} language={language} />
    <section className="af-library-show-section">
      <h3>{text.upcomingShows}</h3>
      {upcoming.length ? renderAppearances(upcoming) : <p>{text.noShows}</p>}
    </section>
    <BandProfile profile={band.profile} language={language} />
    {!!previous.length && <details className="af-library-show-section"><summary>{text.previousShows}</summary>{renderAppearances(previous)}</details>}
  </BandDetailFrame>;
}
