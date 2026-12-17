import { useState } from 'react';
import type { ReactNode } from 'react';
import { useFestivalArtworkCandidates } from '../data/festivalArtwork';
import type { FestivalArtwork as Artwork } from '../data/festivalArtwork';
import type { Language } from '../utils/translations';
import { BandDetailExternalLink, BandDetailFrame } from './BandDetailFrame';
import './FestivalArtwork.css';

const labels = {
  es: { poster: 'Cartel oficial', artwork: 'Ilustración oficial', source: 'Ver en la web del festival' },
  en: { poster: 'Official poster', artwork: 'Official artwork', source: 'View on the festival website' },
  fr: { poster: 'Affiche officielle', artwork: 'Illustration officielle', source: 'Voir sur le site du festival' },
};
const viewerCopy = {
  es: { open: 'Ampliar cartel', artwork: 'Ampliar ilustración', zoom: 'Ampliar', reduce: 'Reducir', source: 'Fuente oficial' },
  en: { open: 'Open poster', artwork: 'Open artwork', zoom: 'Zoom in', reduce: 'Zoom out', source: 'Official source' },
  fr: { open: 'Agrandir l’affiche', artwork: 'Agrandir l’illustration', zoom: 'Agrandir', reduce: 'Réduire', source: 'Source officielle' },
};

interface ArtworkProps {
  editionId: string;
  name: string;
  year: number;
  language: Language;
  localPoster?: string;
  fallback?: ReactNode;
  viewer?: boolean;
}

export function FestivalArtwork(props: ArtworkProps) {
  const candidates = useFestivalArtworkCandidates(props.editionId, props.localPoster);
  return <ArtworkForEdition key={JSON.stringify(candidates)} candidates={candidates} {...props} />;
}

function ArtworkForEdition({ candidates, name, year, language, fallback, viewer }: ArtworkProps & { candidates: Artwork[] }) {
  const [index, setIndex] = useState(0);
  const [detail, setDetail] = useState(false);
  const [zoom, setZoom] = useState(false);
  const art = candidates[index];
  if (!art) return fallback ?? null;
  const copy = labels[language];
  const actions = viewerCopy[language];
  const viewerLabel = art.kind === 'artwork' ? actions.artwork : actions.open;
  const alt = `${copy[art.kind]} · ${name} ${year}`;
  const artworkImage = <img key={art.image} src={art.image} alt={alt} decoding="async" loading="lazy"
    onError={() => {setDetail(false);setIndex(index + 1);}} />;
  return (
    <figure className="af-festival-artwork">
      {viewer ? <button type="button" className="af-artwork-open" aria-label={viewerLabel} aria-haspopup="dialog"
        onClick={() => {setZoom(false);setDetail(true);}}>
        {artworkImage}<span>{viewerLabel}</span>
      </button> : <a href={art.source} aria-label={art.source.startsWith('https:') ? `${copy[art.kind]} · ${copy.source}` : copy[art.kind]} target="_blank" rel="noopener noreferrer">
        {artworkImage}
      </a>}
      {art.kind === 'artwork' && <figcaption>{copy.artwork}</figcaption>}
      {detail && <BandDetailFrame name={copy[art.kind]} festival={`${name} · ${year}`} language={language} onClose={() => setDetail(false)}>
        <div className="af-artwork-viewer" data-zoom={zoom}>
          <img src={art.original ?? art.image} alt={alt}
            onError={event => { if (art.original && event.currentTarget.getAttribute('src') !== art.image) event.currentTarget.src = art.image; }} />
        </div>
        <div className="af-artwork-viewer-actions">
          <button type="button" className="af-band-detail-link" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? actions.reduce : actions.zoom}</button>
          {art.source.startsWith('https:') && <BandDetailExternalLink href={art.source}>{actions.source}</BandDetailExternalLink>}
        </div>
      </BandDetailFrame>}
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
