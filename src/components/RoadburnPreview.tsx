import { useEffect, useState } from 'react';
import { fetchRoadburnFeed, getCachedRoadburnFeed, roadburnEdition, roadburnWebsite } from '../services/roadburnFeed';
import { formatDatesByLang } from '../utils/translations';
import type { Language } from '../utils/translations';

const copy = {
  es: {
    back: 'Volver a festivales',
    updates: 'Novedades del cartel',
    schedule: 'Horarios pendientes de publicación',
    official: 'Web oficial',
    loading: 'Consultando las novedades…',
    unavailable: 'No se han podido consultar las novedades.',
    empty: 'Aún no hay incorporaciones en el seguimiento.',
    latest: 'Última consulta',
    cached: 'Mostrando la última copia disponible.',
  },
  en: {
    back: 'Back to festivals',
    updates: 'Line-up updates',
    schedule: 'Set times are pending',
    official: 'Official website',
    loading: 'Checking for updates…',
    unavailable: 'Unable to load updates.',
    empty: 'No additions have been tracked yet.',
    latest: 'Last checked',
    cached: 'Showing the last available copy.',
  },
  fr: {
    back: 'Retour aux festivals',
    updates: 'Nouveautés de la programmation',
    schedule: 'Horaires en attente de publication',
    official: 'Site officiel',
    loading: 'Recherche des nouveautés…',
    unavailable: 'Impossible de charger les nouveautés.',
    empty: 'Aucun ajout détecté pour le moment.',
    latest: 'Dernière consultation',
    cached: 'Affichage de la dernière copie disponible.',
  },
};

export function RoadburnPreview({ language, onBack }: { language: Language; onBack: () => void }) {
  const [feed, setFeed] = useState(getCachedRoadburnFeed);
  const [failed, setFailed] = useState(false);
  const { config } = roadburnEdition;
  const labels = copy[language];

  useEffect(() => {
    const request = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => request.abort(), 8000);
    fetchRoadburnFeed(request.signal)
      .then(result => { if (active) setFeed(result); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      window.clearTimeout(timeout);
      request.abort();
    };
  }, []);

  return (
    <main className="af-roadburn-preview">
      <button className="af-text-button" onClick={onBack}>← {labels.back}</button>
      <header className="af-section-heading">
        <div>
          <h1>{config.visibleName}</h1>
          <p>{formatDatesByLang(language, config.startDate, config.endDate)} · {config.location}</p>
        </div>
      </header>
      <p>{labels.schedule} · <a href={roadburnWebsite} target="_blank" rel="noopener noreferrer">{labels.official}</a></p>
      <section aria-labelledby="roadburn-updates">
        <h2 id="roadburn-updates">{labels.updates}</h2>
        {feed ? (
          <>
            <p>{labels.latest} · <time dateTime={feed.checkedAt}>{new Intl.DateTimeFormat(language, {
              dateStyle: 'medium', timeStyle: 'short',
            }).format(new Date(feed.checkedAt))}</time></p>
            {failed && <p role="status">{labels.cached}</p>}
            {feed.announcements.length ? (
              <ul>
                {feed.announcements.map(announcement => (
                  <li key={announcement.url}>
                    <a href={announcement.url} target="_blank" rel="noopener noreferrer">{announcement.title}</a>
                  </li>
                ))}
              </ul>
            ) : <p>{labels.empty}</p>}
          </>
        ) : <p role="status">{failed ? labels.unavailable : labels.loading}</p>}
      </section>
    </main>
  );
}
