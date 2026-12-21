import { getOfficialFestivalPhoto } from '../data/officialFestivalPhotos';
import type { BandProfileData } from '../components/BandProfile';
import { applyArtistProfile, isArtistFieldSuppressed, loadArtistDirectory } from './artistDirectory';
import type { ArtistRecord } from './artistDirectory';
import { readCatalogArtistProfile } from './festivalCatalog';
import type { CatalogArtistProfile } from './festivalCatalog';
import { spotifyArtistId } from '../data/artistIdentity.mjs';

export async function resolveAnnouncedBandProfile(name: string, officialUrl: string, official?: CatalogArtistProfile, photo?: string, preferLineupPhoto = false): Promise<(BandProfileData & { fallbackImageUrl?: string }) | undefined> {
  const officialProfile = readCatalogArtistProfile(official, officialUrl);
  const artist = (await loadArtistDirectory()).findAnnounced(name, officialUrl, officialProfile.spotifyUrl);
  return announcedProfile(officialProfile, artist, photo, preferLineupPhoto);
}

export function announcedProfile(official: CatalogArtistProfile, artist?: ArtistRecord, photo?: string, preferLineupPhoto = false): (BandProfileData & { fallbackImageUrl?: string }) | undefined {
  const { imageUrl, thumbnailUrl, ...facts } = official;
  const sourcedImage = preferLineupPhoto ? thumbnailUrl : imageUrl;
  const candidate = { ...facts, ...(sourcedImage && { imageUrl: sourcedImage }) };
  if (!artist) return photo ? { ...candidate, imageUrl: photo } : Object.keys(candidate).length ? candidate : undefined;
  const conflicting = artist.verifiedSpotify && candidate.spotifyUrl && artist.verifiedSpotify !== spotifyArtistId(candidate.spotifyUrl);
  const profile = applyArtistProfile(conflicting ? {} : candidate, artist, true);
  const linkedPhoto = photo ?? artist.sources.map(source => getOfficialFestivalPhoto(source.name, source.url)?.image).find(Boolean);
  if (!linkedPhoto || conflicting || isArtistFieldSuppressed(artist, 'imageUrl') || artist.locked.includes('imageUrl')) return profile;
  if (preferLineupPhoto && photo) return { ...profile, imageUrl: linkedPhoto, fallbackImageUrl: profile.imageUrl };
  return profile.imageUrl ? { ...profile, fallbackImageUrl: linkedPhoto } : { ...profile, imageUrl: linkedPhoto };
}
