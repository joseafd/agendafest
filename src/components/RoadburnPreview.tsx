import { useEffect, useState } from 'react';
import { fetchRoadburnFeed, getCachedRoadburnFeed, roadburnEdition, roadburnWebsite } from '../services/roadburnFeed';
import type { Language } from '../utils/translations';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import type { FestivalEdition } from '../data/festivalData';

export function RoadburnPreview({ language, onBack, editions, onOpenEdition }: {
  language: Language; onBack: () => void; editions?: readonly FestivalEdition[]; onOpenEdition?: (id: string) => void;
}) {
  const [feed, setFeed] = useState(getCachedRoadburnFeed);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { config } = roadburnEdition;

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
    <FestivalPreviewLayout config={config} language={language} onBack={onBack} website={roadburnWebsite} venueInfo="https://roadburn.com/faq/"
      editions={editions} onOpenEdition={onOpenEdition} place="Tilburg"
      country={new Intl.DisplayNames(language, { type: 'region' }).of('NL') ?? 'NL'}
      tickets="https://roadburn.com/tickets/"
      announcedLineup={{
        artists: feed?.artists.length ? feed.artists.map(artist => ({ name: artist.title, source: { type: 'artist', url: artist.url } })) : undefined,
        status: failed || feed ? 'error' : 'loading', onRetry: retry,
      }}
      news={{ items: feed?.announcements, checkedAt: feed?.checkedAt, cached: Boolean(feed && failed), status: feed ? 'ready' : failed ? 'error' : 'loading' }} />
  );
}
