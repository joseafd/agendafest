import photos from './officialFestivalPhotos.json';
import { announcedArtistKey } from './artistIdentity.mjs';

// Small official thumbnails reviewed on 2026-12-22. Keep the generated collection
// authoritative; these exact appearances fill gaps until its collector covers them.
const reviewedRoadburnPhotos = [
  {
    name: 'A Hawk and a Hacksaw',
    url: 'https://roadburn.com/band/a-hawk-and-a-hacksaw',
    image: 'https://roadburn.com/wp-content/uploads/2029/12/A-Hawk-and-A-Hacksaw-promo-pic_1_Square-Jeremy-Campos-e1796888573643-350x260.jpeg',
    source: 'https://roadburn.com/band/a-hawk-and-a-hacksaw/',
  },
  {
    name: 'Erosion',
    url: 'https://roadburn.com/band/erosion',
    image: 'https://roadburn.com/wp-content/uploads/2029/12/EROSION3-350x295.jpg',
    source: 'https://roadburn.com/band/erosion/',
  },
  {
    name: 'Hedonist',
    url: 'https://roadburn.com/band/hedonist',
    image: 'https://roadburn.com/wp-content/uploads/2026/12/IMG_2098-350x245.jpg',
    source: 'https://roadburn.com/band/hedonist/',
  },
];

const byAppearance = new Map([...reviewedRoadburnPhotos, ...photos].map(photo => [announcedArtistKey(photo.name, photo.url), photo]));

export const getOfficialFestivalPhoto = (name: string, url: string) => byAppearance.get(announcedArtistKey(name, url));
