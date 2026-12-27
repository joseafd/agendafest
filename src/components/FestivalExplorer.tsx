import { dateOrder, hasEnded } from '../utils/editionDates';
import { formatFestivalLocation } from '../utils/festivalLocation';
import { useMemo, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Heart } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { festivalDiscovery } from '../data/festivalDiscovery';
import { getResurrectionArtists } from '../services/resurrectionLineup';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';
import { formatDatesByLang, t } from '../utils/translations';
import type { Language } from '../utils/translations';
import { FestivalArtworkThumb } from './FestivalArtwork';
import { GlobalSearchBar } from './GlobalSearchBar';
import { getCatalogArtists } from '../services/festivalCatalog';
import type { CatalogEntry } from '../services/festivalCatalog';

const pageSize = 12;

const copy = {
  es: { title: 'Explorar festivales', heading: 'Festivales', editionDates: 'Próximas fechas', dates: 'Fechas', country: 'País', region: 'Provincia o región', month: 'Mes', genre: 'Género', all: 'Todos', clear: 'Limpiar filtros', past: 'Incluir finalizados', more: 'Ver más festivales', follow: 'Seguir', unfollow: 'Dejar de seguir', results: 'Festivales encontrados' },
  en: { title: 'Explore festivals', heading: 'Festivals', editionDates: 'Upcoming dates', dates: 'Dates', country: 'Country', region: 'Province or region', month: 'Month', genre: 'Genre', all: 'All', clear: 'Clear filters', past: 'Include past festivals', more: 'Show more festivals', follow: 'Follow', unfollow: 'Unfollow', results: 'Festivals found' },
  fr: { title: 'Explorer les festivals', heading: 'Festivals', editionDates: 'Prochaines dates', dates: 'Dates', country: 'Pays', region: 'Province ou région', month: 'Mois', genre: 'Genre', all: 'Tous', clear: 'Effacer les filtres', past: 'Inclure les festivals terminés', more: 'Voir plus de festivals', follow: 'Suivre', unfollow: 'Ne plus suivre', results: 'Festivals trouvés' },
};
const discoveryCopy = {
  es: { headline: 'Descubre tu próximo festival', explore: 'Explorar festivales', filters: 'Filtros de festivales' },
  en: { headline: 'Discover your next festival', explore: 'Explore festivals', filters: 'Festival filters' },
  fr: { headline: 'Découvrez votre prochain festival', explore: 'Explorer les festivals', filters: 'Filtres des festivals' },
};

interface FestivalExplorerProps {
  editions: FestivalEdition[];
  catalogEntries?: CatalogEntry[];
  resurrectionWatch?: ResurrectionLineupWatch;
  language: Language;
  today: string;
  open: boolean;
  searchRef: RefObject<HTMLInputElement | null>;
  followedEditions: string[];
  onSelectEdition: (id: string) => void;
  onToggleFollow: (id: string) => void;
  spotlight?: ReactNode;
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

export function FestivalExplorer({ editions, catalogEntries, resurrectionWatch, language, today, open, searchRef, followedEditions, onSelectEdition, onToggleFollow, spotlight }: FestivalExplorerProps) {
  const labels = copy[language];
  const discovery = discoveryCopy[language];
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState('');
  const [region, setRegion] = useState('');
  const [month, setMonth] = useState('');
  const [genre, setGenre] = useState('');
  const [includePast, setIncludePast] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const countryNames = useMemo(() => new Intl.DisplayNames(language, { type: 'region' }), [language]);
  const monthNames = useMemo(() => new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }), [language]);
  const shortMonthNames = useMemo(() => new Intl.DateTimeFormat(language, { month: 'short', timeZone: 'UTC' }), [language]);
  const metadataByEdition = useMemo(() => new Map(catalogEntries?.map(entry => [entry.id, entry])), [catalogEntries]);
  const resurrectionNames = useMemo(() => getResurrectionArtists(resurrectionWatch).map(artist => artist.name), [resurrectionWatch]);

  const catalog = useMemo(() => editions.map(edition => {
    const { config } = edition;
    const metadata = metadataByEdition.get(config.edicionId) ?? festivalDiscovery[config.festivalId];
    const previewNames = config.edicionId === 'resurrection-fest-2027' ? resurrectionNames : [];
    const bands = edition.days.flatMap(day => day.acts.map(act => act.band));
    const monitored = getCatalogArtists(metadataByEdition.get(config.edicionId))?.map(artist => artist.name) ?? [];
    return {
      config,
      country: metadata?.country ?? '',
      region: metadata?.region ?? '',
      genres: metadata?.genres ?? [],
      months: monthsCovered(config.startDate, config.endDate),
      searchText: normalize([config.festivalName, config.visibleName, String(config.year), config.location, ...previewNames, ...bands, ...monitored].join(' ')),
      past: hasEnded(config, today),
    };
  }).sort((a, b) => Number(a.past) - Number(b.past) ||
    (a.past ? b.config.startDate.localeCompare(a.config.startDate) : dateOrder(a.config, b.config))), [editions, metadataByEdition, resurrectionNames, today]);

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
    <section className="af-explorer" id="festival-explorer" aria-label={labels.title} hidden={!open}>
        {open && <>
          <div className="af-discovery-hero">
            <h1 className="af-programme-title">{spotlight ? discovery.headline : labels.heading}</h1>
            <GlobalSearchBar inputRef={searchRef} value={query} onChange={value => { setQuery(value); setLimit(pageSize); }} language={language} />
          </div>
          {spotlight && !changed && <>
            {spotlight}
            <div className="af-explore-cta-row">
              <button className="af-explore-cta" type="button" onClick={() => {
                document.getElementById('af-filter-country')?.focus();
              }}>{discovery.explore}</button>
            </div>
          </>}
          <div className="af-explorer-filter-panel">
          <div className="af-explorer-filters" role="group" aria-label={discovery.filters}>
            <label>{labels.country}
              <select id="af-filter-country" value={country} onChange={event => { setCountry(event.target.value); setRegion(''); setLimit(pageSize); }}>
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
          </div>
          <div className="af-programme-index">
            <h2>{includePast ? labels.dates : labels.editionDates}</h2>
            <p className="af-explorer-count" aria-live="polite">{labels.results} · {results.length}</p>
          </div>
          {results.length === 0 ? <p className="af-explorer-empty">{t(language, 'noResultsFound')}</p> : (
            <ul className="af-explorer-results">
              {results.slice(0, limit).map(({ config, past }) => {
                const id = config.edicionId;
                const followed = followedEditions.includes(id);
                const dates = formatDatesByLang(language, config.startDate, config.endDate);
                const start = new Date(config.startDate + 'T00:00:00Z');
                const end = new Date(config.endDate + 'T00:00:00Z');
                const day = start.getUTCDate();
                const lastDay = end.getUTCDate();
                const sameMonth = start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear();
                const valid = Number.isFinite(start.getTime()) && Number.isFinite(end.getTime());
                const startMonth = valid ? shortMonthNames.format(start).replace('.', '') : '';
                const endMonth = valid ? shortMonthNames.format(end).replace('.', '') : '';
                return (
                  <li key={id} className="af-explorer-row">
                    <button className="af-explorer-festival" type="button" onClick={() => onSelectEdition(id)}
                      aria-label={`${config.visibleName} ${[!valid && config.year, dates, formatFestivalLocation(config.location, language)].filter(Boolean).join(' · ')}${past ? ' · ' + t(language, 'finalizado') : ''}`}>
                      <span className="af-programme-date" aria-hidden="true">
                        <b>{valid ? (config.startDate === config.endDate ? day : sameMonth ? `${day}–${lastDay}` : `${day} / ${String(lastDay).padStart(2, '0')}`) : config.year}</b>
                        <span>{sameMonth ? startMonth : valid ? `${startMonth} / ${endMonth}` : ''}</span>
                        {valid && <span className="af-programme-year">{start.getUTCFullYear() === end.getUTCFullYear() ? start.getUTCFullYear() : `${start.getUTCFullYear()}–${end.getUTCFullYear()}`}</span>}
                      </span>
                      <FestivalArtworkThumb editionId={id} localPoster={config.cartel} />
                      <span className="af-programme-result-copy">
                        <strong>{config.visibleName}</strong>
                        <span>{!valid && dates}{!valid && config.location && " · "}{formatFestivalLocation(config.location, language)}{past ? ' · ' + t(language, 'finalizado') : ''}</span>
                      </span>
                    </button>
                    <button className="af-explorer-follow" type="button" aria-pressed={followed}
                      aria-label={past ? `${{ es: ['Guardar edición histórica', 'Quitar edición histórica'], en: ['Save past edition', 'Remove past edition'], fr: ['Enregistrer l’édition passée', 'Retirer l’édition passée'] }[language][Number(followed)]}: ${config.visibleName} · ${config.year}` : `${followed ? labels.unfollow : labels.follow} ${config.visibleName}`}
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
    </section>
  );
}
