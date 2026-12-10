import { useState } from 'react';
import type { ReactNode } from 'react';
import { useFestivalArtworkCandidates } from '../data/festivalArtwork';
import type { FestivalArtwork as Artwork } from '../data/festivalArtwork';
import type { Language } from '../utils/translations';
import './FestivalArtwork.css';

const labels = {
  es: { poster: 'Cartel oficial', artwork: 'Ilustración oficial', source: 'Ver en la web del festival' },
  en: { poster: 'Official poster', artwork: 'Official artwork', source: 'View on the festival website' },
  fr: { poster: 'Affiche officielle', artwork: 'Illustration officielle', source: 'Voir sur le site du festival' },
};

interface ArtworkProps {
  editionId: string;
  name: string;
  year: number;
  language: Language;
  localPoster?: string;
  fallback?: ReactNode;
}

export function FestivalArtwork(props: ArtworkProps) {
  const candidates = useFestivalArtworkCandidates(props.editionId, props.localPoster);
  return <ArtworkForEdition key={JSON.stringify(candidates)} candidates={candidates} {...props} />;
}

function ArtworkForEdition({ candidates, name, year, language, fallback }: ArtworkProps & { candidates: Artwork[] }) {
  const [index, setIndex] = useState(0);
  const art = candidates[index];
  if (!art) return fallback ?? null;
  const copy = labels[language];
  return (
    <figure className="af-festival-artwork">
      <a href={art.source} aria-label={art.source.startsWith('https:') ? `${copy[art.kind]} · ${copy.source}` : copy[art.kind]} target="_blank" rel="noopener noreferrer">
        <img key={art.image} src={art.image} alt={`${copy[art.kind]} · ${name} ${year}`} decoding="async" loading="lazy" onError={() => setIndex(index + 1)} />
      </a>
      {art.kind === 'artwork' && <figcaption>{copy.artwork}</figcaption>}
    </figure>
  );
}

export function FestivalArtworkThumb({ editionId }: { editionId: string }) {
  const candidates = useFestivalArtworkCandidates(editionId);
  const sources = [...new Set(candidates.map(art => art.small ?? art.image))];
  return <ArtworkThumbForEdition key={JSON.stringify(sources)} sources={sources} />;
}

function ArtworkThumbForEdition({ sources }: { sources: string[] }) {
  const [index, setIndex] = useState(0);
  const source = sources[index];
  return (
    <span className="af-festival-artwork-thumb-slot" aria-hidden="true">
      {source && <img key={source} className="af-festival-artwork-thumb" src={source} alt="" decoding="async" loading="lazy" onError={() => setIndex(index + 1)} />}
    </span>
  );
}
