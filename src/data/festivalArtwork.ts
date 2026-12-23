import { createContext, useContext } from 'react';
import leyendasPoster from '../assets/leyendas-2027-poster.webp';
import leyendasThumb from '../assets/leyendas-2027-thumb.webp';
import zLiveThumb from '../assets/z-live-2027-thumb.webp';
import graspopThumb from '../assets/graspop-2027-thumb.webp';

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
  /** Trusted bundled review assets; the remote feed parser never accepts this field. */
  reviewCopy?: { image: string; small: string };
}

export const FestivalPosterContext = createContext<ReadonlyMap<string, WatchedFestivalPoster>>(new Map());

export const resurrectionPosterRevision = (image: string) => Number(/\/RF\d{2}[-_]Cartel[-_]Logos[-_]v(\d+)[-_]/i.exec(image)?.[1]) || 0;

const artwork: Record<string, FestivalArtwork> = {
  'z-live-2027': {
    image: 'https://zliverock.com/wp-content/uploads/escenarios_zlive_1350_1080-1.jpg',
    small: zLiveThumb,
    source: 'https://zliverock.com/', kind: 'poster',
  },
  'leyendas-del-rock-2027': {
    // Reviewed official image; keep a bundled copy because the remote image fails in production.
    image: leyendasPoster,
    small: leyendasThumb,
    source: 'https://www.leyendasdelrockfestival.com/line-up/', kind: 'poster',
  },
  'resurrection-fest-2027': {
    image: 'https://www.resurrectionfest.es/wp-content/uploads/2026/11/RF27-Cartel-Logos-v7-1920x1080-WEB-16.9-V2-1024x576.jpg',
    small: 'https://www.resurrectionfest.es/wp-content/uploads/2026/11/RF27-Cartel-Logos-v7-1920x1080-WEB-16.9-V2-768x432.jpg',
    original: 'https://www.resurrectionfest.es/wp-content/uploads/2026/11/RF27-Cartel-Logos-v7-1920x1080-WEB-16.9-V2.jpg',
    source: 'https://www.resurrectionfest.es/artistas/', kind: 'poster',
  },
  'graspop-metal-meeting-2027': {
    image: 'https://www.graspop.be/media/cache/default_history/upload/media/default/22aa/1a/ada5f9b03a4a3edeebc697eafb9fdbd409ad0fb7.webp',
    small: graspopThumb,
    source: 'https://www.graspop.be/en/line-up/poster', kind: 'poster',
  },
  'hellfest-2027': {
    image: 'https://hellfest-bucket.fra1.digitaloceanspaces.com/medium_FULL_LINE_UP_ABSOLUTE_EDITION_2027_2160x2880px_1_26e79b64d6.jpg',
    small: 'https://hellfest-bucket.fra1.digitaloceanspaces.com/small_FULL_LINE_UP_ABSOLUTE_EDITION_2027_2160x2880px_1_26e79b64d6.jpg',
    original: 'https://hellfest-bucket.fra1.digitaloceanspaces.com/FULL_LINE_UP_ABSOLUTE_EDITION_2027_2160x2880px_1_26e79b64d6.jpg',
    source: 'https://hellfest.fr/', kind: 'poster',
  },
  'roadburn-2027': {
    image: 'https://roadburn.com/wp-content/uploads/2026/11/Malleus4RB_1080x1350_CX-350x438.jpg',
    small: 'https://roadburn.com/wp-content/uploads/2026/11/Malleus4RB_1080x1350_CX-240x300.jpg',
    original: 'https://roadburn.com/wp-content/uploads/2026/11/Malleus4RB_1080x1350_CX.jpg',
    source: 'https://roadburn.com/the-second-panel-of-malleus-triptych/', kind: 'artwork',
  },
  'copenhell-2027': {
    image: 'https://prismic-images.tmol.io/ticketmaster-tm-global/O4LvKQgKjz8fcF9l_COPENHELL27_TM_HEADER.jpg?auto=format,compress&rect=0,0,2479,1046&w=1024',
    small: 'https://prismic-images.tmol.io/ticketmaster-tm-global/O4LvKQgKjz8fcF9l_COPENHELL27_TM_HEADER.jpg?auto=format,compress&rect=607,0,1265,1046&w=375&h=310',
    original: 'https://prismic-images.tmol.io/ticketmaster-tm-global/O4LvKQgKjz8fcF9l_COPENHELL27_TM_HEADER.jpg?auto=format,compress&rect=0,0,2479,1046&w=2048&h=864',
    source: 'https://copenhell.dk/en/tickets/', kind: 'artwork',
  },
  'wacken-open-air-2027': {
    image: 'https://www.wacken.com/fileadmin/_processed_/0/e/csm_woa_27_bandposter_261204_16-9_highlights_19f7813205.jpg',
    original: 'https://www.wacken.com/fileadmin/_processed_/0/e/csm_woa_27_bandposter_261204_16-9_highlights_3f26c2d5f7.jpg',
    source: 'https://www.wacken.com/en/news-infos/news-details/20-heavy-hitting-acts-in-your-st-nicholas-boot-the-wackinger-village-2027-grows/', kind: 'poster',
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
    if (watched?.reviewCopy) chosen.push({ ...watched.reviewCopy, source: watched.source, kind: 'poster' });
    if (watched) chosen.push({ image: watched.image, source: watched.source, kind: 'poster' });
    if (bundled) chosen.push(bundled);
  }
  if (local) chosen.push({ image: local, source: local, kind: 'poster' });
  return chosen;
}
