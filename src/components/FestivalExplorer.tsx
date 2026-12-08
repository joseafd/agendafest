import { useMemo, useState } from 'react';
import type { RefObject } from 'react';
import { Heart, SlidersHorizontal } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { festivalDiscovery } from '../data/festivalDiscovery';
import resurrectionLineup from '../data/resurrection2027Lineup.json';
import { formatDatesByLang, t } from '../utils/translations';
import type { Language } from '../utils/translations';
import { GlobalSearchBar } from './GlobalSearchBar';
import type { CatalogEntry } from '../services/festivalCatalog';

const pageSize = 12;

const copy = {
  es: { title: 'Explorar festivales', country: 'País', region: 'Provincia o región', month: 'Mes', genre: 'Género', all: 'Todos', clear: 'Limpiar filtros', past: 'Incluir finalizados', more: 'Ver más festivales', follow: 'Seguir', unfollow: 'Dejar de seguir', results: 'Festivales encontrados' },
  en: { title: 'Explore festivals', country: 'Country', region: 'Province or region', month: 'Month', genre: 'Genre', all: 'All', clear: 'Clear filters', past: 'Include past festivals', more: 'Show more festivals', follow: 'Follow', unfollow: 'Unfollow', results: 'Festivals found' },
  fr: { title: 'Explorer les festivals', country: 'Pays', region: 'Province ou région', month: 'Mois', genre: 'Genre', all: 'Tous', clear: 'Effacer les filtres', past: 'Inclure les festivals terminés', more: 'Voir plus de festivals', follow: 'Suivre', unfollow: 'Ne plus suivre', results: 'Festivals trouvés' },
};

interface FestivalExplorerProps {
  editions: FestivalEdition[];
  catalogEntries?: CatalogEntry[];
  language: Language;
  today: string;
  open: boolean;
  searchRef: RefObject<HTMLInputElement | null>;
  followedEditions: string[];
  onToggle: () => void;
  onSelectEdition: (id: string) => void;
  onToggleFollow: (id: string) => void;
}

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

function monthsCovered(start: string, end: string): number[] {
  const [year, month] = start.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  const span = (endYear - year) * 12 + endMonth - month;
  if (!Number.isInteger(span) || month < 1 || month > 12 || span < 0) return [];
  return Array.from({ length: Math.min(span + 1, 12) }, (_, index) => (month - 1 + index) % 12 + 1);
}

const uniqueOptions = (values: string[], language: Language) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b, language));

export function FestivalExplorer({ editions, catalogEntries, language, today, open, searchRef, followedEditions, onToggle, onSelectEdition, onToggleFollow }: FestivalExplorerProps) {
  const labels = copy[language];
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState('');
  const [region, setRegion] = useState('');
  const [month, setMonth] = useState('');
  const [genre, setGenre] = useState('');
  const [includePast, setIncludePast] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const countryNames = useMemo(() => new Intl.DisplayNames(language, { type: 'region' }), [language]);
  const monthNames = useMemo(() => new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }), [language]);
  const metadataByEdition = useMemo(() => new Map(catalogEntries?.map(entry => [entry.id, entry])), [catalogEntries]);

  const catalog = useMemo(() => editions.map(edition => {
    const { config } = edition;
    const metadata = metadataByEdition.get(config.edicionId) ?? festivalDiscovery[config.festivalId];
    const previewNames = config.edicionId === 'resurrection-fest-2027' ? resurrectionLineup.artists : [];
    const bands = edition.days.flatMap(day => day.acts.map(act => act.band));
    return {
      config,
      country: metadata?.country ?? '',
      region: metadata?.region ?? '',
      genres: metadata?.genres ?? [],
      months: monthsCovered(config.startDate, config.endDate),
      searchText: normalize([config.festivalName, config.visibleName, config.location, ...previewNames, ...bands].join(' ')),
      past: config.endDate < today,
    };
  }).sort((a, b) => Number(a.past) - Number(b.past) ||
    (a.past ? b.config.startDate.localeCompare(a.config.startDate) : a.config.startDate.localeCompare(b.config.startDate))), [editions, metadataByEdition, today]);

  const candidates = catalog.filter(entry => includePast || !entry.past);
  const countries = [...new Set(candidates.flatMap(entry => entry.country ? [entry.country] : []))]
    .sort((a, b) => (countryNames.of(a) ?? a).localeCompare(countryNames.of(b) ?? b, language));
  const regions = uniqueOptions(candidates.flatMap(entry => entry.region && (!country || entry.country === country) ? [entry.region] : []), language);
  const months = [...new Set(candidates.flatMap(entry => entry.months))].sort((a, b) => a - b);
  const genres = uniqueOptions(candidates.flatMap(entry => entry.genres), language);
  const normalizedQuery = normalize(query);
  const results = candidates.filter(entry =>
    (!country || entry.country === country) && (!region || entry.region === region) &&
    (!month || entry.months.includes(Number(month))) && (!genre || entry.genres.includes(genre)) &&
    (!normalizedQuery || entry.searchText.includes(normalizedQuery)),
  );
  const changed = Boolean(query || country || region || month || genre || includePast);

  function clearFilters() {
    setQuery('');
    setCountry('');
    setRegion('');
    setMonth('');
    setGenre('');
    setIncludePast(false);
    setLimit(pageSize);
  }

  return (
    <section className="af-explorer" id="festival-explorer" aria-labelledby="festival-explorer-toggle">
      <button
        id="festival-explorer-toggle"
        className="af-explorer-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="festival-explorer-content"
        onClick={onToggle}
      >
        <SlidersHorizontal size={19} aria-hidden="true" />
        {labels.title}
      </button>
      <div id="festival-explorer-content" hidden={!open}>
        {open && <>
          <GlobalSearchBar inputRef={searchRef} value={query} onChange={value => { setQuery(value); setLimit(pageSize); }} language={language} />
          <div className="af-explorer-filters">
            <label>{labels.country}
              <select value={country} onChange={event => { setCountry(event.target.value); setRegion(''); setLimit(pageSize); }}>
                <option value="">{labels.all}</option>
                {countries.map(code => <option key={code} value={code}>{countryNames.of(code) ?? code}</option>)}
              </select>
            </label>
            <label>{labels.region}
              <select value={region} onChange={event => { setRegion(event.target.value); setLimit(pageSize); }}>
                <option value="">{labels.all}</option>
                {regions.map(name => <option key={name}>{name}</option>)}
              </select>
            </label>
            <label>{labels.month}
              <select value={month} onChange={event => { setMonth(event.target.value); setLimit(pageSize); }}>
                <option value="">{labels.all}</option>
                {months.map(value => <option key={value} value={value}>{monthNames.format(new Date(Date.UTC(2000, value - 1, 1)))}</option>)}
              </select>
            </label>
            <label>{labels.genre}
              <select value={genre} onChange={event => { setGenre(event.target.value); setLimit(pageSize); }}>
                <option value="">{labels.all}</option>
                {genres.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
              </select>
            </label>
          </div>
          <div className="af-explorer-controls">
            <label>
              <input type="checkbox" checked={includePast} onChange={event => {
                const include = event.target.checked;
                setIncludePast(include);
                if (!include) {
                  const upcoming = catalog.filter(entry => !entry.past);
                  if (country && !upcoming.some(entry => entry.country === country)) setCountry('');
                  if (region && !upcoming.some(entry => entry.region === region && (!country || entry.country === country))) setRegion('');
                  if (month && !upcoming.some(entry => entry.months.includes(Number(month)))) setMonth('');
                  if (genre && !upcoming.some(entry => entry.genres.includes(genre))) setGenre('');
                }
                setLimit(pageSize);
              }} />
              {labels.past}
            </label>
            {changed && <button className="af-text-button" type="button" onClick={clearFilters}>{labels.clear}</button>}
          </div>
          <p className="af-explorer-count" aria-live="polite">{labels.results} · {results.length}</p>
          {results.length === 0 ? <p className="af-empty-state">{t(language, 'noResultsFound')}</p> : (
            <ul className="af-explorer-results">
              {results.slice(0, limit).map(({ config, past }) => {
                const id = config.edicionId;
                const followed = followedEditions.includes(id);
                const dates = formatDatesByLang(language, config.startDate, config.endDate);
                return (
                  <li key={id} className="af-explorer-row">
                    <button className="af-explorer-festival" type="button" onClick={() => onSelectEdition(id)}
                      aria-label={`${config.visibleName} ${dates} · ${config.location}${past ? ' · ' + t(language, 'finalizado') : ''}`}>
                      <strong>{config.visibleName}</strong>
                      <span>{dates} · {config.location}</span>
                      {past && <span>{t(language, 'finalizado')}</span>}
                    </button>
                    <button className="af-explorer-follow" type="button" aria-pressed={followed}
                      aria-label={`${followed ? labels.unfollow : labels.follow} ${config.visibleName}`}
                      onClick={() => onToggleFollow(id)}>
                      <Heart size={20} fill={followed ? 'currentColor' : 'none'} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {results.length > limit && <button className="af-text-button" type="button" onClick={() => setLimit(limit + pageSize)}>{labels.more}</button>}
        </>}
      </div>
    </section>
  );
}
