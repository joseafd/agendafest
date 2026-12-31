import type { Act } from '../data/festivalData';
import { isArtistFieldSuppressed } from '../services/artistDirectory';
import type { ArtistRecord } from '../services/artistDirectory';

export const localImage = (band: string) => {
  const filename = band.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9\s-]/g, '').trim().replace(/[\s-]+/g, ' ');
  return filename ? `./images/${filename}.jpg` : undefined;
};

export const scheduledPhotos = (act: Act, record: ArtistRecord | undefined, image: string | undefined) =>
  isArtistFieldSuppressed(record, 'imageUrl') ? [] :
    [image, record?.locked.includes('imageUrl') ? undefined : localImage(act.band)];
