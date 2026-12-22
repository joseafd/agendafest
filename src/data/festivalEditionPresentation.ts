import { wackenTicketsUrl } from './wackenIdentity.mjs';
import roadburnLogo from '../assets/roadburn-logo.webp';
import copenhellLogo from '../assets/copenhell-logo.webp';
import resuLogo from '../assets/resu-wordmark.png';
import graspopLogo from '../assets/graspop-logo.webp';
import wackenLogo from '../assets/wacken-logo.webp';
import zLiveLogo from '../assets/z-live-wordmark.webp';
import hellfestLogo from '../assets/hellfest-logo.webp';
import leyendasLogo from '../assets/leyendas-logo.webp';
import zLiveClip from '../assets/z-live-2027-hero.mp4';
import roadburnClip from '../assets/roadburn-2027-hero.mp4';
import hellfestClip from '../assets/hellfest-2027-hero.mp4';
import copenhellClip from '../assets/copenhell-2027-hero.mp4';

// Links are tied to the edition. Never reuse a previous year's sale page.
const tickets = new Map([
  ['z-live-2027', 'https://my.weezevent.com/z-live-2027'],
  ['leyendas-del-rock-2027', 'https://www.leyendasdelrockfestival.com/tickets/'],
  ['hellfest-2027', 'https://hellfest.fr/infos-pratiques/billetterie-hellfest-2027'],
  ['graspop-metal-meeting-2027', 'https://www.graspop.be/en/tickets'],
  ['copenhell-2027', 'https://copenhell.dk/en/tickets/'],
  ['wacken-open-air-2027', wackenTicketsUrl],
]);

export const editionTicketPage = (editionId: string) => tickets.get(editionId);

// Small, silent excerpts of each festival's own official homepage footage.
// Missing or unverified footage uses the festival logo, never the line-up poster.
const videos = new Map([
  ['z-live-2027', zLiveClip],
  ['roadburn-2027', roadburnClip],
  ['hellfest-2027', hellfestClip],
  ['copenhell-2027', copenhellClip],
]);

export const editionHeroVideo = (editionId: string) => videos.get(editionId);


// Official website header logos (festival identity, not edition posters).
const logos = new Map([
  ['z-live', zLiveLogo],
  ['hellfest', hellfestLogo],
  ['leyendas-del-rock', leyendasLogo],
  ['resurrection-fest', resuLogo],
  ['roadburn', roadburnLogo],
  ['copenhell', copenhellLogo],
  ['graspop-metal-meeting', graspopLogo],
  ['wacken-open-air', wackenLogo],
]);
export const festivalHeroLogo = (festivalId: string) => logos.get(festivalId);

// The monitor publishes only validated, locally transcoded clips. No URL from HTML reaches the client.
export function watchedHeroVideo(editionId: string, available: unknown) {
  if (available !== true || !/^(?:graspop-metal-meeting|wacken-open-air)-20[0-9]{2}$/.test(editionId)) return undefined;
  return `https://raw.githubusercontent.com/joseafd/agendafest/refs/heads/festival-catalog-state/hero-media/${editionId}.mp4`;
}

// Only maps explicitly marked for the relevant edition. This is the access/camping plan, not an interior stage map.
export const editionAccessPlan = (editionId: string): string | undefined =>
  editionId === 'graspop-metal-meeting-2027' ? 'https://www.graspop.be/gallery/overview/download/839c5a26-d6d1-11f1-a8b5-5254317ae09c#page=1' : undefined;
