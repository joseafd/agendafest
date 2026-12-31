import type { CatalogArtist } from '../services/festivalCatalog';
import approvedPhotos from './catalogArtistPhotos.json';

export interface CatalogArtistPhoto {
  file: string;
  width: number;
  height: number;
}

interface ApprovedPhoto extends CatalogArtistPhoto {
  editionId: string;
  artistUrl: string;
  name: string;
  source: string;
  permissionReference: string;
  presentation: string;
}

// Only register official promotional images reviewed for this exact
// presentation. Keep the source and permission reference off the card.
const getKey = (editionId: string, url: string) => JSON.stringify([editionId, url]);
const reviewedPhotos: readonly ApprovedPhoto[] = approvedPhotos;
const photosByArtist = new Map(reviewedPhotos
  .filter(photo => photo.presentation === 'crop-and-overlay-without-credit' && photo.permissionReference.trim())
  .map(photo => [getKey(photo.editionId, photo.artistUrl), photo]));

export function getCatalogArtistPhoto(editionId: string, artist: CatalogArtist): CatalogArtistPhoto | undefined {
  const photo = photosByArtist.get(getKey(editionId, artist.url));
  if (photo?.name === artist.name) return photo;
}

export function editionThumbnails(editionId: string) {
  return reviewedPhotos.filter(photo => photo.editionId === editionId &&
    photosByArtist.get(getKey(editionId,photo.artistUrl)) === photo)
    .map(photo => './images/artist-thumbnails/' + photo.file);
}
