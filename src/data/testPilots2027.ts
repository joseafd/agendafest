// Official programme snapshots for manual and automated regression tests only.
// The module is loaded only with the explicit development query flag.
import snapshot from './testPilots2027.json';
import reviewedProfiles from './testPilots2027Profiles.json';
import { readCatalogArtistProfile } from '../services/festivalCatalog';
import rockPoster from '../assets/rock-imperium-2027-review-poster.jpg';
import rockThumb from '../assets/rock-imperium-2027-review-thumb.jpg';
import alcatrazPoster from '../assets/alcatraz-2027-review-poster.jpg';
import alcatrazThumb from '../assets/alcatraz-2027-review-thumb.jpg';
import type { FestivalEdition } from './festivalData';
import type { WatchedFestivalPoster } from './festivalArtwork';
import type { CatalogEntry } from '../services/festivalCatalog';

const alcatrazId = 'alcatraz-open-air-2027';
const alcatrazProfiles = new Map(reviewedProfiles.alcatraz.map(record => [
  JSON.stringify([record.name, record.url]), readCatalogArtistProfile(record.profile, record.url),
]));
const rockProfiles = new Map(reviewedProfiles.rockImperium.map(record => [
  JSON.stringify([record.name, record.url]), readCatalogArtistProfile(record.profile, record.url),
]));
const rockImperium: CatalogEntry = {
  id: 'rock-imperium-2027', festivalId: 'rock-imperium', name: 'Rock Imperium Festival',
  startDate: '2027-07-01', endDate: '2027-07-04', locality: 'Cartagena', venue: 'Parque El Batel',
  country: 'ES', region: 'Murcia', timezone: snapshot.rockImperium.timeZone, genres: ['metal', 'rock'],
  source: 'https://www.rockimperiumfestival.es/es/', lineup: snapshot.rockImperium.source,
  evidence: { dates: snapshot.rockImperium.source, location: snapshot.rockImperium.source },
  posterLineup: {
    source: snapshot.rockImperium.poster, reviewedOn: snapshot.rockImperium.reviewedOn,
    artists: snapshot.rockImperium.artists.map(artist => ({
      name: artist.name,
      profile: rockProfiles.get(JSON.stringify([artist.name, snapshot.rockImperium.poster])),
      programme: { date: artist.date, updatedOn: snapshot.rockImperium.reviewedOn },
    })),
  },
};
const alcatraz: CatalogEntry = {
  id: alcatrazId, festivalId: 'alcatraz-open-air', name: 'Alcatraz Open Air',
  startDate: '2027-08-05', endDate: '2027-08-08', locality: 'Kortrijk', venue: '',
  country: 'BE', region: '', timezone: snapshot.alcatraz.timeZone, genres: ['metal', 'rock'],
  source: 'https://www.alcatraz.be/en/', lineup: snapshot.alcatraz.source,
  evidence: { dates: snapshot.alcatraz.source, location: snapshot.alcatraz.source },
  lineupWatch: { artists: snapshot.alcatraz.artists.map(artist => ({
    name: artist.name, url: artist.url,
    profile: alcatrazProfiles.get(JSON.stringify([artist.name, artist.url])),
    programme: { date: artist.date, stage: artist.stage, updatedOn: snapshot.reviewedOn },
  })), updates: [] },
};

// Media reviewed 23 December 2026. Keep these out of the production catalogue.
// The official previous-edition video is an external link, not an autoplay clip.
const media: Record<string, { logo: string; aftermovie: string; poster: WatchedFestivalPoster }> = {
  [rockImperium.id]: {
    logo: 'https://www.rockimperiumfestival.es/wp-content/uploads/2026/11/web_2027_logo_300.png',
    aftermovie: 'https://www.youtube.com/watch?v=KXAXFJZmaz0',
    poster: { editionId: rockImperium.id, image: snapshot.rockImperium.poster,
      reviewCopy: { image: rockPoster, small: rockThumb },
      source: 'https://www.madnesslive.es/es/pagina/377-rock-imperium-festival-2027', detectedOn: '2026-12-23' },
  },
  [alcatraz.id]: {
    logo: 'https://www.alcatraz.be/img/logo-navbar.svg',
    aftermovie: 'https://www.youtube.com/watch?v=2rmOQsZ1trs',
    poster: { editionId: alcatraz.id, image: 'https://www.alcatraz.be/img/poster.jpg',
      reviewCopy: { image: alcatrazPoster, small: alcatrazThumb },
      source: 'https://www.alcatraz.be/en/line-up/poster', detectedOn: '2026-12-23' },
  },
};

export const testPilots2027 = { media, label: 'Datos de prueba · Rock Imperium y Alcatraz 2027 · 23/12/2026', catalog: [rockImperium, alcatraz], editions: {} as Record<string, FestivalEdition> };
