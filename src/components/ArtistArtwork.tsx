import { useState } from 'react';
import './ArtistArtwork.css';

const agendaFestBolt = './icon.svg';

interface ArtworkProps {
  photos?: (string | undefined)[];
  logo?: string;
  alt?: string;
  mode?: 'tile' | 'detail' | 'compact';
  width?: number;
  height?: number;
  uncroppedPhoto?: string;
}

export function ArtistArtwork(props: ArtworkProps) {
  const photo = [...new Set((props.photos ?? []).filter((src): src is string => !!src && src !== agendaFestBolt && src !== props.logo))];
  const candidates = [...photo.map(src => ({ src, kind: 'photo' })),
    ...(props.logo && props.logo !== agendaFestBolt ? [{ src: props.logo, kind: 'logo' }] : []),
    { src: agendaFestBolt, kind: 'bolt' }];
  return <ArtworkImage key={JSON.stringify(candidates)} candidates={candidates} {...props} />;
}

function ArtworkImage({ candidates, alt = '', mode = 'tile', width, height, uncroppedPhoto }: ArtworkProps & { candidates: { src: string; kind: string }[] }) {
  const [index, setIndex] = useState(0);
  const { src, kind } = candidates[index];
  return <img
    key={src}
    className="af-artist-artwork"
    data-review-photo={src === uncroppedPhoto || undefined}
    data-artwork-kind={kind}
    data-artwork-mode={mode}
    style={src === uncroppedPhoto ? { objectFit: 'contain' } : undefined}
    src={src}
    alt={alt}
    width={kind === 'photo' ? width : undefined}
    height={kind === 'photo' ? height : undefined}
    loading={mode === 'detail' ? undefined : 'lazy'}
    decoding="async"
    onError={index < candidates.length - 1 ? () => setIndex(current => Math.min(current + 1, candidates.length - 1)) : undefined}
  />;
}
