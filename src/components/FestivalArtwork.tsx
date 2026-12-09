import { useState } from 'react';
import type { ReactNode } from 'react';
import { getFestivalArtwork } from '../data/festivalArtwork';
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
  fallback?: ReactNode;
}

export function FestivalArtwork(props: ArtworkProps) {
  return <ArtworkForEdition key={props.editionId} {...props} />;
}

function ArtworkForEdition({ editionId, name, year, language, fallback }: ArtworkProps) {
  const [failed, setFailed] = useState(false);
  const art = getFestivalArtwork(editionId);
  if (!art || failed) return fallback ?? null;
  const copy = labels[language];
  return (
    <figure className="af-festival-artwork">
      <a href={art.source} aria-label={`${copy[art.kind]} · ${copy.source}`} target="_blank" rel="noopener noreferrer">
        <img src={art.image} alt={`${copy[art.kind]} · ${name} ${year}`} decoding="async" loading="lazy" onError={() => setFailed(true)} />
      </a>
      {art.kind === 'artwork' && <figcaption>{copy.artwork}</figcaption>}
    </figure>
  );
}

export function FestivalArtworkThumb({ editionId }: { editionId: string }) {
  return <ArtworkThumbForEdition key={editionId} editionId={editionId} />;
}

function ArtworkThumbForEdition({ editionId }: { editionId: string }) {
  const art = getFestivalArtwork(editionId);
  const [failed, setFailed] = useState(false);
  if (!art?.small || failed) return null;
  return <img className="af-festival-artwork-thumb" src={art.small} alt="" decoding="async" loading="lazy" onError={() => setFailed(true)} />;
}
