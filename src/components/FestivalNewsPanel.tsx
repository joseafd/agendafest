import { useId, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Language } from '../utils/translations';
import { AnnouncedBandDetail } from './AnnouncedBandDetail';
import type { AnnouncedBand } from './AnnouncedBandDetail';
import type { OfficialFestivalNews } from '../data/festivalNewsSources.mjs';

export interface FestivalNews {
  items?: readonly { title: string; url: string; date?: string; image?: string }[];
  lineupItems?: readonly { title: string; url: string; date?: string }[];
  groups?: readonly { detectedOn: string; bands: readonly AnnouncedBand[] }[];
  checkedAt?: string;
  status?: 'loading' | 'error' | 'ready';
  cached?: boolean;
  archive?: { title: string; url: string };
}

const copy = {
  es: { title: 'Novedades', archive: 'Ver todas las noticias oficiales', lineup: 'Anuncios del cartel', empty: 'No hay novedades registradas.', loading: 'Consultando las novedades…', error: 'No se han podido consultar las novedades.', cached: 'Mostrando la última copia disponible.', latest: 'Última consulta', detected: 'Detectadas el', additions: (n: number) => n === 1 ? '1 incorporación' : `${n} incorporaciones` },
  en: { title: 'Updates', archive: 'View all official news', lineup: 'Lineup announcements', empty: 'No updates have been recorded.', loading: 'Checking for updates…', error: 'Unable to load updates.', cached: 'Showing the last available copy.', latest: 'Last checked', detected: 'Detected on', additions: (n: number) => n === 1 ? '1 addition' : `${n} additions` },
  fr: { title: 'Actualités', archive: 'Voir toutes les actualités officielles', lineup: 'Annonces de la programmation', empty: 'Aucune actualité enregistrée.', loading: 'Recherche des nouveautés…', error: 'Impossible de charger les nouveautés.', cached: 'Affichage de la dernière copie disponible.', latest: 'Dernière consultation', detected: 'Détectés le', additions: (n: number) => n === 1 ? '1 ajout' : `${n} ajouts` },
};

function NewsPhoto({ image }: { image: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? null : <img className="af-official-news-photo" src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

export function FestivalNewsPanel({ news, official, language, festival, editionId }: { news?: FestivalNews; official?: OfficialFestivalNews; language: Language; festival: string; editionId: string }) {
  const titleId = useId();
  const labels = copy[language];
  const [selected, setSelected] = useState<AnnouncedBand | null>(null);
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' });
  const items = (official?.items ?? news?.items ?? []).slice(0, 3);
  const groups = news?.groups ?? [];
  const status = official ? 'ready' : news?.status ?? 'ready';
  const checkedAt = official?.checkedAt ?? news?.checkedAt;
  const archive = official ? { title: labels.archive, url: official.archive } : news?.archive;
  const urlKey = (url: string) => url.replace(/\/$/, '').replace(/%[\da-f]{2}/gi, value => value.toUpperCase());
  const articleKey = (item: { title: string; url: string }) => JSON.stringify([urlKey(item.url), item.title]);
  const shown = new Set(items.map(articleKey));
  const otherAnnouncements = (news?.lineupItems ?? []).filter(item => !shown.has(articleKey(item)));
  return <section className="af-catalog-updates" aria-labelledby={titleId}>
    <h2 id={titleId}>{labels.title}</h2>
    {checkedAt && <p className="af-official-news-checked">{labels.latest} · <time dateTime={checkedAt}>{new Intl.DateTimeFormat(language, {
      dateStyle: 'medium', timeStyle: 'short',
    }).format(new Date(checkedAt))}</time></p>}
    {!official && news?.cached && <p role="status">{labels.cached}</p>}
    {!items.length && !groups.length && <p role="status">{status === 'ready' ? labels.empty : labels[status]}</p>}
    {!!items.length && <ul className="af-official-news-list">{items.map(item => <li key={JSON.stringify([item.url, item.title, item.date])}>
      <a className="af-official-news-card" href={item.url} target="_blank" rel="noopener noreferrer" aria-label={item.title}>
        {item.image && <NewsPhoto key={item.image} image={item.image} />}
        <span className="af-official-news-copy"><strong>{item.title}</strong>
          {item.date && <time dateTime={item.date}>{date.format(new Date(item.date))}</time>}
        </span><ArrowRight size={17} aria-hidden="true" />
      </a>
    </li>)}</ul>}
    {archive && <a className="af-official-news-archive" href={archive.url} target="_blank" rel="noopener noreferrer">{archive.title}</a>}
    {!!otherAnnouncements.length && <details><summary>{labels.lineup}</summary><ul>
      {otherAnnouncements.map(item => <li key={JSON.stringify([item.url, item.title, item.date])}>
        <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>
        {item.date && <>{' · '}<time dateTime={item.date}>{date.format(new Date(item.date))}</time></>}
      </li>)}
    </ul></details>}
    {groups.map((group, index) => <details key={group.detectedOn} open={index === 0 && group.bands.length <= 8}>
      <summary>{labels.additions(group.bands.length)} · {labels.detected} <time dateTime={group.detectedOn}>{date.format(new Date(group.detectedOn + 'T00:00:00Z'))}</time></summary>
      <ul>{group.bands.map(band => <li key={JSON.stringify([band.name, band.source.url])}><button type="button" className="af-announced-band-button" aria-haspopup="dialog"
        onClick={() => setSelected(band)}>{band.name}<ArrowRight size={16} aria-hidden="true" /></button></li>)}</ul>
    </details>)}
    {selected && <AnnouncedBandDetail band={selected} festival={festival} editionId={editionId} language={language} onClose={() => setSelected(null)} />}
  </section>;
}
