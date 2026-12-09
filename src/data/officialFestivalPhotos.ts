import photos from './officialFestivalPhotos.json';
import { announcedArtistKey } from './artistIdentity.mjs';

const byAppearance = new Map(photos.map(photo => [announcedArtistKey(photo.name, photo.url), photo]));

export const getOfficialFestivalPhoto = (name: string, url: string) => byAppearance.get(announcedArtistKey(name, url));
