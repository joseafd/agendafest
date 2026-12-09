import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import { getFestivalArtwork } from '../data/festivalArtwork';

type FestivalPoster = Pick<FestivalEdition['config'], 'edicionId' | 'cartel'>;

export function FestivalPosterArtwork({ festival }: { festival: FestivalPoster }) {
  const artwork = getFestivalArtwork(festival.edicionId);
  const source = artwork?.small ?? artwork?.image ?? (festival.cartel ? `./images/${festival.cartel}?v=3` : undefined);
  return <PosterImage key={source} source={source} />;
}

function PosterImage({ source }: { source?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="af-spotlight-art" aria-hidden="true">
      {source && !failed
        ? <img src={source} alt="" decoding="async" loading="lazy" onError={() => setFailed(true)} />
        : <CalendarDays size={34} strokeWidth={1.4} />}
    </span>
  );
}
