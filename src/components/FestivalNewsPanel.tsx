import { useId, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Language } from '../utils/translations';
import type { OfficialFestivalNews } from '../data/festivalNewsSources.mjs';

export interface FestivalNews {
  items?: readonly { title: string; url: string; date?: string; image?: string }[];
  checkedAt?: string;
  reviewedOn?: string; // Manual source review, calendar date only; never imply automated polling.
  archiveUnavailable?: boolean; // Reviewed source has no identified dated archive.
  status?: 'loading' | 'error' | 'ready';
  cached?: boolean;
  archive?: { title: string; url: string };
}

const copy = {
  es: { title: 'Novedades', archive: 'Ver todas las noticias oficiales', empty: 'No hay novedades registradas.', loading: 'Consultando las novedades…', error: 'No se han podido consultar las novedades.', cached: 'Mostrando la última copia disponible.', latest: 'Última consulta', reviewed: 'Última revisión' },
  en: { title: 'Updates', archive: 'View all official news', empty: 'No updates have been recorded.', loading: 'Checking for updates…', error: 'Unable to load updates.', cached: 'Showing the last available copy.', latest: 'Last checked', reviewed: 'Last reviewed' },
  fr: { title: 'Actualités', archive: 'Voir toutes les actualités officielles', empty: 'Aucune actualité enregistrée.', loading: 'Recherche des nouveautés…', error: 'Impossible de charger les nouveautés.', cached: 'Affichage de la dernière copie disponible.', latest: 'Dernière consultation', reviewed: 'Dernière vérification' },
};

function NewsPhoto({ image }: { image: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? null : <img className="af-official-news-photo" src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

/** A valid but older/partial monitor response must not conceal a complete,
 * more recent manual source review. Prefer the monitor on equal dates. */
export function selectOfficialFestivalNews(news?: FestivalNews, official?: OfficialFestivalNews) {
  if (!official || !news?.reviewedOn || !news.archive || !news.items?.length) return official;
  if (news.items.length >= official.items.length && news.reviewedOn > official.checkedAt.slice(0, 10)) return undefined;
  if (news.items.length === 3 && official.items.length < 3) return undefined;
  return official;
}

export function FestivalNewsPanel({ news, official, language }: { news?: FestivalNews; official?: OfficialFestivalNews; language: Language }) {
  official = selectOfficialFestivalNews(news, official);
  const titleId = useId();
  const labels = copy[language];
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' });
  const items = (official?.items ?? news?.items ?? []).slice(0, 3);
  const status = official ? 'ready' : news?.status ?? 'ready';
  const checkedAt = official?.checkedAt ?? news?.checkedAt;
  const reviewedOn = !official && !checkedAt ? news?.reviewedOn : undefined;
  const archive = official ? { title: labels.archive, url: official.archive } : news?.archive;
  return <section className="af-catalog-updates" aria-labelledby={titleId}>
    <h2 id={titleId}>{labels.title}</h2>
    {checkedAt && <p className="af-official-news-checked">{labels.latest} · <time dateTime={checkedAt}>{new Intl.DateTimeFormat(language, {
      dateStyle: 'medium', timeStyle: 'short',
    }).format(new Date(checkedAt))}</time></p>}
    {reviewedOn && <p className="af-official-news-checked">{labels.reviewed} · <time dateTime={reviewedOn}>{date.format(new Date(reviewedOn))}</time></p>}
    {!official && news?.archiveUnavailable && <p className="af-official-news-checked">{{ es: 'No se ha localizado un archivo de noticias oficial con fechas. Se muestran los anuncios comprobados.', en: 'No dated official news archive has been found. Verified announcements are shown.', fr: 'Aucune archive officielle datée n’a été trouvée. Les annonces vérifiées sont affichées.' }[language]}</p>}
    {!official && news?.cached && <p role="status">{labels.cached}</p>}
    {!items.length && <p role="status">{status === 'ready' ? labels.empty : labels[status]}</p>}
    {!!items.length && <ul className="af-official-news-list">{items.map(item => <li key={JSON.stringify([item.url, item.title, item.date])}>
      <a className="af-official-news-card" href={item.url} target="_blank" rel="noopener noreferrer" aria-label={item.title}>
        {item.image && <NewsPhoto key={item.image} image={item.image} />}
        <span className="af-official-news-copy"><strong>{item.title}</strong>
          {item.date && <time dateTime={item.date}>{date.format(new Date(item.date))}</time>}
        </span><ArrowRight size={17} aria-hidden="true" />
      </a>
    </li>)}</ul>}
    {archive && <a className="af-official-news-archive" href={archive.url} target="_blank" rel="noopener noreferrer">{archive.title.trim() || labels.archive}</a>}
  </section>;
}
