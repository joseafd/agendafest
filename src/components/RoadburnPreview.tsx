import { useEffect, useState } from 'react';
import { fetchRoadburnFeed, getCachedRoadburnFeed, roadburnEdition, roadburnWebsite } from '../services/roadburnFeed';
import type { Language } from '../utils/translations';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import { AnnouncedBandList } from './AnnouncedBandDetail';
import type { FestivalEdition } from '../data/festivalData';

const copy = {
  es: {
    artists: 'Artistas anunciados',
    updates: 'Novedades del cartel',
    loading: 'Consultando las novedades…',
    loadingArtists: 'Cargando las bandas anunciadas…',
    unavailableArtists: 'No se ha podido cargar el cartel de bandas.',
    retry: 'Volver a intentar',
    unavailable: 'No se han podido consultar las novedades.',
    empty: 'Aún no hay incorporaciones en el seguimiento.',
    latest: 'Última consulta',
    cached: 'Mostrando la última copia disponible.',
  },
  en: {
    artists: 'Announced artists',
    updates: 'Line-up updates',
    loading: 'Checking for updates…',
    loadingArtists: 'Loading announced artists…',
    unavailableArtists: 'Unable to load the artist lineup.',
    retry: 'Try again',
    unavailable: 'Unable to load updates.',
    empty: 'No additions have been tracked yet.',
    latest: 'Last checked',
    cached: 'Showing the last available copy.',
  },
  fr: {
    artists: 'Artistes annoncés',
    updates: 'Nouveautés de la programmation',
    loading: 'Recherche des nouveautés…',
    loadingArtists: 'Chargement des artistes annoncés…',
    unavailableArtists: 'Impossible de charger la programmation.',
    retry: 'Réessayer',
    unavailable: 'Impossible de charger les nouveautés.',
    empty: 'Aucun ajout détecté pour le moment.',
    latest: 'Dernière consultation',
    cached: 'Affichage de la dernière copie disponible.',
  },
};

export function RoadburnPreview({ language, onBack, editions, onOpenEdition }: {
  language: Language; onBack: () => void; editions?: readonly FestivalEdition[]; onOpenEdition?: (id: string) => void;
}) {
  const [feed, setFeed] = useState(getCachedRoadburnFeed);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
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
  }, [attempt]);

  const retry = () => { setFailed(false); setAttempt(value => value + 1); };

  return (
    <FestivalPreviewLayout config={config} language={language} onBack={onBack} website={roadburnWebsite}
      editions={editions} onOpenEdition={onOpenEdition} place="Tilburg"
      country={new Intl.DisplayNames(language, { type: 'region' }).of('NL') ?? 'NL'}
      tickets="https://roadburn.com/tickets/" panels={{
      novedades: <section aria-labelledby="roadburn-updates">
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
      </section>,
      bandas: feed?.artists.length ? <section aria-labelledby="roadburn-announced-artists">
          <h2 id="roadburn-announced-artists">{labels.artists} · {feed.artists.length}</h2>
          <AnnouncedBandList artists={feed.artists.map(artist => ({ name: artist.title, source: { type: 'artist', url: artist.url } }))}
            festival={`${config.visibleName} · ${config.year}`} editionId={config.edicionId} language={language} />
        </section> : <section aria-labelledby="roadburn-announced-artists">
          <h2 id="roadburn-announced-artists">{labels.artists}</h2>
          <p role="status">{failed || feed ? labels.unavailableArtists : labels.loadingArtists}</p>
          {(failed || feed) && <button className="af-catalog-load" type="button" onClick={retry}>{labels.retry}</button>}
        </section>,
      }} />
  );
}
