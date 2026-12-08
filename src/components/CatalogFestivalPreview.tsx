import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import type { EdicionConfig } from '../data/festivalData';
import type { CatalogEntry } from '../services/festivalCatalog';
import type { Language } from '../utils/translations';

const copy = {
  es: ['Cartel oficial', 'Consultar cartel en la web del festival', 'Fuentes de la ficha', 'Fecha y lugar', 'Provincia o región', 'Géneros', 'Sin clasificar', 'Horarios no disponibles en AgendaFest'],
  en: ['Official lineup', 'View the lineup on the festival website', 'Sources', 'Date and venue', 'Province or region', 'Genres', 'Unclassified', 'Set times are not available in AgendaFest'],
  fr: ['Programmation officielle', 'Voir la programmation sur le site du festival', 'Sources', 'Date et lieu', 'Région ou département', 'Genres', 'Non classé', 'Horaires indisponibles dans AgendaFest'],
};

export function CatalogFestivalPreview({ entry, config, language, onBack }: {
  entry: CatalogEntry; config: EdicionConfig; language: Language; onBack: () => void;
}) {
  const [lineup, view, sources, dates, region, genres, unknown, schedule] = copy[language];
  return (
    <FestivalPreviewLayout config={config} language={language} onBack={onBack} website={entry.source} scheduleLabel={schedule}>
      {entry.lineup && <section><h2>{lineup}</h2><a href={entry.lineup} target="_blank" rel="noopener noreferrer">{view}</a></section>}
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
