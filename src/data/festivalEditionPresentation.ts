import { wackenTicketsUrl } from './wackenIdentity.mjs';
import roadburnClip from '../assets/roadburn-2027-hero.mp4';
import hellfestClip from '../assets/hellfest-2027-hero.mp4';
import copenhellClip from '../assets/copenhell-2027-hero.mp4';

// Links are tied to the edition. Never reuse a previous year's sale page.
const tickets = new Map([
  ['hellfest-2027', 'https://hellfest.fr/infos-pratiques/billetterie-hellfest-2027'],
  ['graspop-metal-meeting-2027', 'https://www.graspop.be/en/tickets'],
  ['copenhell-2027', 'https://copenhell.dk/en/tickets/'],
  ['wacken-open-air-2027', wackenTicketsUrl],
]);

export const editionTicketPage = (editionId: string) => tickets.get(editionId);

// Small, silent excerpts of each festival's own official homepage footage.
// Missing or unverified footage always uses the existing edition artwork.
const videos = new Map([
  ['roadburn-2027', roadburnClip],
  ['hellfest-2027', hellfestClip],
  ['copenhell-2027', copenhellClip],
]);

export const editionHeroVideo = (editionId: string) => videos.get(editionId);
