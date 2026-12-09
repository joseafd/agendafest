import { createContext, useContext } from 'react';

export interface FestivalArtwork {
  image: string;
  small?: string;
  original?: string;
  source: string;
  kind: 'poster' | 'artwork';
}

export interface WatchedFestivalPoster {
  editionId: string;
  image: string;
  source: string;
  detectedOn: string;
}

export const FestivalPosterContext = createContext<ReadonlyMap<string, WatchedFestivalPoster>>(new Map());

export const resurrectionPosterRevision = (image: string) => Number(/\/RF\d{2}[-_]Cartel[-_]Logos[-_]v(\d+)[-_]/i.exec(image)?.[1]) || 0;

const artwork: Record<string, FestivalArtwork> = {
  'resurrection-fest-2027': {
    image: 'https://www.resurrectionfest.es/wp-content/uploads/2026/11/RF27-Cartel-Logos-v7-1920x1080-WEB-16.9-V2-1024x576.jpg',
    small: 'https://www.resurrectionfest.es/wp-content/uploads/2026/11/RF27-Cartel-Logos-v7-1920x1080-WEB-16.9-V2-300x169.jpg',
    original: 'https://www.resurrectionfest.es/wp-content/uploads/2026/11/RF27-Cartel-Logos-v7-1920x1080-WEB-16.9-V2.jpg',
    source: 'https://www.resurrectionfest.es/artistas/', kind: 'poster',
  },
  'graspop-metal-meeting-2027': {
    image: 'https://www.graspop.be/media/cache/default_history/upload/media/default/22aa/1a/ada5f9b03a4a3edeebc697eafb9fdbd409ad0fb7.webp',
    small: 'https://www.graspop.be/assets/website/components/header/logo-date.33110fee.webp',
    source: 'https://www.graspop.be/en/line-up/poster', kind: 'poster',
  },
  'hellfest-2027': {
    image: 'https://hellfest-bucket.fra1.digitaloceanspaces.com/medium_FULL_LINE_UP_ABSOLUTE_EDITION_2027_2160x2880px_1_26e79b64d6.jpg',
    small: 'https://hellfest-bucket.fra1.digitaloceanspaces.com/small_FULL_LINE_UP_ABSOLUTE_EDITION_2027_2160x2880px_1_26e79b64d6.jpg',
    source: 'https://hellfest.fr/', kind: 'poster',
  },
  'roadburn-2027': {
    image: 'https://roadburn.com/wp-content/uploads/2026/11/Malleus4RB_1080x1350_CX-350x438.jpg',
    small: 'https://roadburn.com/wp-content/uploads/2026/11/Malleus4RB_1080x1350_CX-240x300.jpg',
    source: 'https://roadburn.com/the-second-panel-of-malleus-triptych/', kind: 'artwork',
  },
};

export function useFestivalArtworkCandidates(editionId: string, localPoster?: string): FestivalArtwork[] {
  const observed = useContext(FestivalPosterContext).get(editionId);
  const bundled = Object.hasOwn(artwork, editionId) ? artwork[editionId] : undefined;
  const watched = observed && resurrectionPosterRevision(observed.image) >= resurrectionPosterRevision(bundled?.original ?? '')
    ? observed : undefined;
  const local = localPoster && `./images/${localPoster}?v=3`;
  const chosen: FestivalArtwork[] = [];
  if (watched && (watched.image === bundled?.image || watched.image === bundled?.original)) {
    chosen.push({ ...bundled, source: watched.source, kind: 'poster' });
  } else {
    if (watched) chosen.push({ image: watched.image, source: watched.source, kind: 'poster' });
    if (bundled) chosen.push(bundled);
  }
  if (local) chosen.push({ image: local, source: local, kind: 'poster' });
  return chosen;
}
