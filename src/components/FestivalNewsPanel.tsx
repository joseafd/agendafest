import { useId, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Language } from '../utils/translations';
import { AnnouncedBandDetail } from './AnnouncedBandDetail';
import type { AnnouncedBand } from './AnnouncedBandDetail';

export interface FestivalNews {
  items?: readonly { title: string; url: string; date?: string }[];
  groups?: readonly { detectedOn: string; bands: readonly AnnouncedBand[] }[];
  checkedAt?: string;
  status?: 'loading' | 'error' | 'ready';
  cached?: boolean;
  archive?: { title: string; url: string };
}

const copy = {
  es: { title: 'Novedades', empty: 'No hay novedades registradas.', loading: 'Consultando las novedades…', error: 'No se han podido consultar las novedades.', cached: 'Mostrando la última copia disponible.', latest: 'Última consulta', detected: 'Detectadas el', additions: (n: number) => n === 1 ? '1 incorporación' : `${n} incorporaciones` },
  en: { title: 'Updates', empty: 'No updates have been recorded.', loading: 'Checking for updates…', error: 'Unable to load updates.', cached: 'Showing the last available copy.', latest: 'Last checked', detected: 'Detected on', additions: (n: number) => n === 1 ? '1 addition' : `${n} additions` },
  fr: { title: 'Actualités', empty: 'Aucune actualité enregistrée.', loading: 'Recherche des nouveautés…', error: 'Impossible de charger les nouveautés.', cached: 'Affichage de la dernière copie disponible.', latest: 'Dernière consultation', detected: 'Détectés le', additions: (n: number) => n === 1 ? '1 ajout' : `${n} ajouts` },
};

export function FestivalNewsPanel({ news, language, festival, editionId }: { news?: FestivalNews; language: Language; festival: string; editionId: string }) {
  const titleId = useId();
  const labels = copy[language];
  const [selected, setSelected] = useState<AnnouncedBand | null>(null);
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' });
  const items = news?.items ?? [];
  const groups = news?.groups ?? [];
  const status = news?.status ?? 'ready';
  return <section className="af-catalog-updates" aria-labelledby={titleId}>
    <h2 id={titleId}>{labels.title}</h2>
    {news?.checkedAt && <p>{labels.latest} · <time dateTime={news.checkedAt}>{new Intl.DateTimeFormat(language, {
      dateStyle: 'medium', timeStyle: 'short',
    }).format(new Date(news.checkedAt))}</time></p>}
    {news?.cached && <p role="status">{labels.cached}</p>}
    {!items.length && !groups.length && <p role="status">{status === 'ready' ? labels.empty : labels[status]}</p>}
    {!!items.length && <ul>{items.map(item => <li key={JSON.stringify([item.url, item.title, item.date])}>
      <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>
      {item.date && <>{' · '}<time dateTime={item.date}>{date.format(new Date(item.date))}</time></>}
    </li>)}</ul>}
    {groups.map((group, index) => <details key={group.detectedOn} open={index === 0 && group.bands.length <= 8}>
      <summary>{labels.additions(group.bands.length)} · {labels.detected} <time dateTime={group.detectedOn}>{date.format(new Date(group.detectedOn + 'T00:00:00Z'))}</time></summary>
      <ul>{group.bands.map(band => <li key={JSON.stringify([band.name, band.source.url])}><button type="button" className="af-announced-band-button" aria-haspopup="dialog"
        onClick={() => setSelected(band)}>{band.name}<ArrowRight size={16} aria-hidden="true" /></button></li>)}</ul>
    </details>)}
    {news?.archive && <a href={news.archive.url} target="_blank" rel="noopener noreferrer">{news.archive.title}</a>}
    {selected && <AnnouncedBandDetail band={selected} festival={festival} editionId={editionId} language={language} onClose={() => setSelected(null)} />}
  </section>;
}
