import { useMemo, useState } from 'react';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import type { EdicionConfig } from '../data/festivalData';
import type { CatalogEntry } from '../services/festivalCatalog';
import type { Language } from '../utils/translations';

const copy = {
  es: ['Cartel oficial', 'Consultar cartel en la web del festival', 'Fuentes de la ficha', 'Fecha y lugar', 'Provincia o región', 'Géneros', 'Sin clasificar', 'Horarios no disponibles en AgendaFest'],
  en: ['Official lineup', 'View the lineup on the festival website', 'Sources', 'Date and venue', 'Province or region', 'Genres', 'Unclassified', 'Set times are not available in AgendaFest'],
  fr: ['Programmation officielle', 'Voir la programmation sur le site du festival', 'Sources', 'Date et lieu', 'Région ou département', 'Genres', 'Non classé', 'Horaires indisponibles dans AgendaFest'],
};

const watchCopy = {
  es: { updates: 'Novedades del cartel', detected: 'Detectadas el', artists: 'Artistas anunciados', none: 'Aún no se han registrado incorporaciones desde la primera consulta.', search: 'Buscar artista', more: 'Ver más artistas', noResults: 'No se encontraron artistas.', additions: (n: number) => n === 1 ? '1 incorporación' : `${n} incorporaciones` },
  en: { updates: 'Lineup updates', detected: 'Detected on', artists: 'Announced artists', none: 'No additions have been recorded since the first check.', search: 'Find an artist', more: 'Show more artists', noResults: 'No artists found.', additions: (n: number) => n === 1 ? '1 addition' : `${n} additions` },
  fr: { updates: 'Nouveautés de la programmation', detected: 'Détectés le', artists: 'Artistes annoncés', none: 'Aucun ajout enregistré depuis la première consultation.', search: 'Rechercher un artiste', more: 'Voir plus d’artistes', noResults: 'Aucun artiste trouvé.', additions: (n: number) => n === 1 ? '1 ajout' : `${n} ajouts` },
};

const pageSize = 40;
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

export function CatalogFestivalPreview({ entry, config, language, onBack }: {
  entry: CatalogEntry; config: EdicionConfig; language: Language; onBack: () => void;
}) {
  const [lineup, view, sources, dates, region, genres, unknown, schedule] = copy[language];
  const labels = watchCopy[language];
  const watch = entry.lineupWatch;
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const artists = useMemo(() => [...(watch?.artists ?? [])].sort((a, b) => a.name.localeCompare(b.name, language)), [watch, language]);
  const byUrl = useMemo(() => new Map(artists.map(artist => [artist.url, artist.name])), [artists]);
  const search = normalize(query);
  const filtered = search ? artists.filter(artist => normalize(artist.name).includes(search)) : artists;
  const dateFormat = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' });
  return (
    <FestivalPreviewLayout config={config} language={language} onBack={onBack} website={entry.source} scheduleLabel={schedule}>
      {watch && (
        <section className="af-catalog-watch" aria-labelledby="af-catalog-updates">
          <h2 id="af-catalog-updates">{labels.updates}</h2>
          {watch.updates.length === 0 ? <p>{labels.none}</p> : watch.updates.map((batch, index) => (
            <details key={batch.detectedOn} open={index === 0 && batch.urls.length <= 8}>
              <summary>{labels.additions(batch.urls.length)} · {labels.detected} <time dateTime={batch.detectedOn}>
                {dateFormat.format(new Date(batch.detectedOn + 'T00:00:00Z'))}
              </time></summary>
              <ul>
                {batch.urls.map(url => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{byUrl.get(url)}</a></li>)}
              </ul>
            </details>
          ))}
        </section>
      )}
      {entry.lineup && (
        <section className="af-catalog-watch" aria-labelledby="af-catalog-lineup">
          <h2 id="af-catalog-lineup">{lineup}{watch ? ` · ${artists.length}` : ''}</h2>
          <a href={entry.lineup} target="_blank" rel="noopener noreferrer">{view}</a>
          {watch && (
            <>
              <label className="af-catalog-search">
                {labels.search}
                <input type="search" value={query} onChange={event => { setQuery(event.target.value); setLimit(pageSize); }} />
              </label>
              <p className="af-catalog-count" aria-live="polite">
                {filtered.length ? `${labels.artists} · ${filtered.length}` : labels.noResults}
              </p>
              {!!filtered.length && <ul className="af-announced-artists">
                {filtered.slice(0, limit).map(artist => <li key={artist.url}><a href={artist.url} target="_blank" rel="noopener noreferrer">{artist.name}</a></li>)}
              </ul>}
              {filtered.length > limit && <button className="af-text-button af-catalog-more" type="button" onClick={() => setLimit(size => size + pageSize)}>
                {labels.more}
              </button>}
            </>
          )}
        </section>
      )}
      <section>
        <h2>{sources}</h2>
        <ul>
          <li><a href={entry.evidence.dates} target="_blank" rel="noopener noreferrer">{dates}</a></li>
          {entry.evidence.region && <li><a href={entry.evidence.region} target="_blank" rel="noopener noreferrer">{region}: {entry.region}</a></li>}
          <li>{entry.evidence.genres
            ? <a href={entry.evidence.genres} target="_blank" rel="noopener noreferrer">{genres}: {entry.genres.join(', ')}</a>
            : <>{genres}: {unknown}</>}
          </li>
        </ul>
      </section>
    </FestivalPreviewLayout>
  );
}
