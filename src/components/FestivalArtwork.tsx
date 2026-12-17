import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useFestivalArtworkCandidates } from '../data/festivalArtwork';
import type { FestivalArtwork as Artwork } from '../data/festivalArtwork';
import type { Language } from '../utils/translations';
import { BandDetailFrame } from './BandDetailFrame';
import './FestivalArtwork.css';

const labels = {
  es: { poster: 'Cartel oficial', artwork: 'Ilustración oficial', source: 'Ver en la web del festival' },
  en: { poster: 'Official poster', artwork: 'Official artwork', source: 'View on the festival website' },
  fr: { poster: 'Affiche officielle', artwork: 'Illustration officielle', source: 'Voir sur le site du festival' },
};
const viewerCopy = {
  es: { open: 'Ampliar cartel', artwork: 'Ampliar ilustración', zoom: 'Ampliar', reduce: 'Reducir', area: 'Visor de imagen ampliable' },
  en: { open: 'Open poster', artwork: 'Open artwork', zoom: 'Zoom in', reduce: 'Zoom out', area: 'Zoomable image viewer' },
  fr: { open: 'Agrandir l’affiche', artwork: 'Agrandir l’illustration', zoom: 'Agrandir', reduce: 'Réduire', area: 'Visionneuse d’image agrandissable' },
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
  const [failedOriginal, setFailedOriginal] = useState<string>();
  const art = candidates[index];
  if (!art) return fallback ?? null;
  const copy = labels[language];
  const actions = viewerCopy[language];
  const viewerLabel = art.kind === 'artwork' ? actions.artwork : actions.open;
  const alt = `${copy[art.kind]} · ${name} ${year}`;
  const source = viewer && art.original && failedOriginal !== art.original ? art.original : art.image;
  const onImageError = () => {
    if (source !== art.image) { setFailedOriginal(source); return; }
    setDetail(false);
    setIndex(index + 1);
  };
  const artworkImage = <img key={source} src={source} alt={alt} decoding="async" loading="lazy" onError={onImageError} />;
  return (
    <figure className="af-festival-artwork">
      {viewer ? <button type="button" className="af-artwork-open" aria-label={viewerLabel} aria-haspopup="dialog"
        onClick={() => setDetail(true)}>
        {artworkImage}
      </button> : <a href={art.source} aria-label={art.source.startsWith('https:') ? `${copy[art.kind]} · ${copy.source}` : copy[art.kind]} target="_blank" rel="noopener noreferrer">
        {artworkImage}
      </a>}
      {art.kind === 'artwork' && <figcaption>{copy.artwork}</figcaption>}
      {detail && <BandDetailFrame variant="poster" name={copy[art.kind]} festival={`${name} · ${year}`} language={language} onClose={() => setDetail(false)}>
        <ArtworkViewer key={source} source={source} alt={alt} language={language} onImageError={onImageError} />
      </BandDetailFrame>}
    </figure>
  );
}

const clampZoom = (value: number) => Math.min(4, Math.max(1, value));

function ArtworkViewer({ source, alt, language, onImageError }: { source: string; alt: string; language: Language; onImageError: () => void }) {
  const viewport = useRef<HTMLDivElement>(null);
  const scale = useRef(1);
  const [zoom, setZoom] = useState(1);
  const offset = useRef<{ left: number; top: number } | null>(null);
  const copy = viewerCopy[language];

  useLayoutEffect(() => {
    const element = viewport.current;
    if (element && offset.current) {
      element.scrollLeft = offset.current.left;
      element.scrollTop = offset.current.top;
      offset.current = null;
    }
  }, [zoom]);

  function applyZoom(value: number, x: number, y: number, imageX: number, imageY: number) {
    const element = viewport.current;
    if (!element) return;
    const next = clampZoom(value);
    const position = { left: imageX * next - x, top: imageY * next - y };
    if (next === scale.current) {
      element.scrollLeft = position.left;
      element.scrollTop = position.top;
      return;
    }
    offset.current = position;
    scale.current = next;
    setZoom(next);
  }

  function stepZoom(change: number) {
    const element = viewport.current;
    if (!element) return;
    const x = element.clientWidth / 2;
    const y = element.clientHeight / 2;
    applyZoom(scale.current + change, x, y, (element.scrollLeft + x) / scale.current, (element.scrollTop + y) / scale.current);
  }

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    let pinch: { distance: number; scale: number; imageX: number; imageY: number } | null = null;
    function details(touches: TouchList) {
      const a = touches[0], b = touches[1];
      const bounds = element!.getBoundingClientRect();
      return { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        x: (a.clientX + b.clientX) / 2 - bounds.left, y: (a.clientY + b.clientY) / 2 - bounds.top };
    }
    const start = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      const { distance, x, y } = details(event.touches);
      if (distance <= 0) return;
      if (event.cancelable) event.preventDefault();
      pinch = { distance, scale: scale.current, imageX: (element.scrollLeft + x) / scale.current, imageY: (element.scrollTop + y) / scale.current };
    };
    const move = (event: TouchEvent) => {
      if (!pinch || event.touches.length !== 2) return;
      if (event.cancelable) event.preventDefault();
      const { distance, x, y } = details(event.touches);
      applyZoom(pinch.scale * distance / pinch.distance, x, y, pinch.imageX, pinch.imageY);
    };
    const end = () => { pinch = null; };
    element.addEventListener('touchstart', start, { passive: false });
    element.addEventListener('touchmove', move, { passive: false });
    element.addEventListener('touchend', end);
    element.addEventListener('touchcancel', end);
    return () => {
      element.removeEventListener('touchstart', start);
      element.removeEventListener('touchmove', move);
      element.removeEventListener('touchend', end);
      element.removeEventListener('touchcancel', end);
    };
  }, []);

  return <>
    <div className="af-artwork-viewer-actions">
      <button type="button" aria-label={copy.reduce} disabled={zoom <= 1} onClick={() => stepZoom(-0.5)}><Minus size={20} aria-hidden="true" /></button>
      <output>{Math.round(zoom * 100)}%</output>
      <button type="button" aria-label={copy.zoom} disabled={zoom >= 4} onClick={() => stepZoom(0.5)}><Plus size={20} aria-hidden="true" /></button>
    </div>
    <div ref={viewport} className="af-artwork-viewer" data-zoom={zoom} role="region" aria-label={copy.area} tabIndex={0}>
      <img src={source} alt={alt} style={{ width: `${zoom * 100}%` }} draggable={false} onError={onImageError} />
    </div>
  </>;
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
