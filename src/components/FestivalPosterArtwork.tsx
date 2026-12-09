import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { useFestivalArtworkCandidates } from '../data/festivalArtwork';

type FestivalPoster = Pick<FestivalEdition['config'], 'edicionId' | 'cartel'>;

export function FestivalPosterArtwork({ festival }: { festival: FestivalPoster }) {
  const candidates = useFestivalArtworkCandidates(festival.edicionId, festival.cartel);
  const sources = [...new Set(candidates.map(art => art.small ?? art.image))];
  return <PosterImage key={JSON.stringify(sources)} sources={sources} />;
}

function PosterImage({ sources }: { sources: string[] }) {
  const [index, setIndex] = useState(0);
  const src = sources[index];
  return (
    <span className="af-spotlight-art" aria-hidden="true">
      {src
        ? <img key={src} src={src} alt="" decoding="async" loading="lazy" onError={() => setIndex(index + 1)} />
        : <CalendarDays size={34} strokeWidth={1.4} />}
    </span>
  );
}
