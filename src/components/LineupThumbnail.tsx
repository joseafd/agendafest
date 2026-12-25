import { useEffect, useRef, useState } from 'react';
import { ArtistArtwork } from './ArtistArtwork';
import { resolveAnnouncedBandProfile } from '../services/announcedBandProfiles';
import type { CatalogArtistProfile } from '../services/festivalCatalog';

interface ThumbnailProps {
  name: string;
  officialUrl: string;
  profile?: CatalogArtistProfile;
  src?: string;
  width?: number;
  height?: number;
  reviewPhoto?: string;
}

export function LineupThumbnail(props: ThumbnailProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    if (typeof IntersectionObserver === 'undefined') { setShouldLoad(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.15)) return;
      observer.disconnect();
      setShouldLoad(true);
    }, { threshold: 0.15 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={ref} className="af-catalog-artist-photo af-artist-card-media" aria-hidden="true">
      {shouldLoad && <VisibleLineupArtwork {...props} />}
    </span>
  );
}

function VisibleLineupArtwork({ name, officialUrl, profile, src, width, height, reviewPhoto }: ThumbnailProps) {
  const [visual, setVisual] = useState<{ imageUrl?: string; fallbackImageUrl?: string; detailImageUrl?: string; logoUrl?: string }>();
  useEffect(() => {
    let active = true;
    void resolveAnnouncedBandProfile(name, officialUrl, profile, src, true).then(result => {
      if (active) setVisual(result ?? {});
    }).catch(() => { if (active) setVisual({}); });
    return () => { active = false; };
  }, [name, officialUrl, profile, src]);
  return visual ? <ArtistArtwork photos={[visual.imageUrl, visual.fallbackImageUrl, visual.detailImageUrl, reviewPhoto]} logo={visual.logoUrl} width={width} height={height} uncroppedPhoto={reviewPhoto} /> : null;
}
