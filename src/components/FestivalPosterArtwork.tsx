import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { useFestivalArtworkCandidates } from '../data/festivalArtwork';

type FestivalPoster = Pick<FestivalEdition['config'], 'edicionId' | 'cartel'>;

interface FestivalPosterArtworkProps {
  festival: FestivalPoster;
  size?: 'thumbnail' | 'detail';
  showPlaceholder?: boolean;
}

export function FestivalPosterArtwork({ festival, size = 'thumbnail', showPlaceholder = true }: FestivalPosterArtworkProps) {
  const candidates = useFestivalArtworkCandidates(festival.edicionId, festival.cartel);
  const sources = [...new Set(candidates.map(art => size === 'detail' ? art.image : art.small ?? art.image))];
  return <PosterImage key={JSON.stringify(sources)} sources={sources} showPlaceholder={showPlaceholder} />;
}

function PosterImage({ sources, showPlaceholder }: { sources: string[]; showPlaceholder: boolean }) {
  const [index, setIndex] = useState(0);
  const src = sources[index];
  if (!src && !showPlaceholder) return null;
  return (
    <span className="af-spotlight-art" aria-hidden="true">
      {src
        ? <img key={src} src={src} alt="" decoding="async" loading="lazy" onError={() => setIndex(index + 1)} />
        : <CalendarDays size={34} strokeWidth={1.4} />}
    </span>
  );
}
