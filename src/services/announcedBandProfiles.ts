import { getOfficialFestivalPhoto } from '../data/officialFestivalPhotos';
import type { BandProfileData } from '../components/BandProfile';
import { applyArtistProfile, isArtistFieldSuppressed, loadArtistDirectory } from './artistDirectory';
import type { ArtistRecord } from './artistDirectory';
import { readCatalogArtistProfile } from './festivalCatalog';
import type { CatalogArtistProfile } from './festivalCatalog';
import { spotifyArtistId } from '../data/artistIdentity.mjs';

type ResolvedAnnouncedProfile = BandProfileData & { fallbackImageUrl?: string; detailImageUrl?: string };

export async function resolveAnnouncedBandProfile(name: string, officialUrl: string, official?: CatalogArtistProfile, photo?: string, preferLineupPhoto = false): Promise<ResolvedAnnouncedProfile | undefined> {
  const officialProfile = readCatalogArtistProfile(official, officialUrl);
  const artist = (await loadArtistDirectory()).findAnnounced(name, officialUrl, officialProfile.spotifyUrl);
  return announcedProfile(officialProfile, artist, photo, preferLineupPhoto);
}

export function announcedProfile(official: CatalogArtistProfile, artist?: ArtistRecord, photo?: string, preferLineupPhoto = false): ResolvedAnnouncedProfile | undefined {
  const { imageUrl, thumbnailUrl, ...facts } = official;
  const sourcedImage = preferLineupPhoto ? thumbnailUrl ?? imageUrl : imageUrl;
  const candidate = { ...facts, ...(sourcedImage && { imageUrl: sourcedImage }) };
  const detailFallback = preferLineupPhoto && imageUrl ? { detailImageUrl: imageUrl } : {};
  if (!artist) return photo ? { ...candidate, imageUrl: photo, fallbackImageUrl: sourcedImage, ...detailFallback } : Object.keys(candidate).length ? { ...candidate, ...detailFallback } : undefined;
  const conflicting = artist.verifiedSpotify && candidate.spotifyUrl && artist.verifiedSpotify !== spotifyArtistId(candidate.spotifyUrl);
  const profile = applyArtistProfile(conflicting ? {} : candidate, artist, true);
  if (conflicting || isArtistFieldSuppressed(artist, 'imageUrl') || artist.locked.includes('imageUrl')) return profile;
  const resolved = { ...profile, ...detailFallback };
  const linkedPhoto = photo ?? artist.sources.map(source => getOfficialFestivalPhoto(source.name, source.url)?.image).find(Boolean);
  if (!linkedPhoto) return resolved;
  if (preferLineupPhoto && photo) return { ...resolved, imageUrl: linkedPhoto, fallbackImageUrl: profile.imageUrl };
  return profile.imageUrl ? { ...resolved, fallbackImageUrl: linkedPhoto } : { ...resolved, imageUrl: linkedPhoto };
}
