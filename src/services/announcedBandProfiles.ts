import type { BandProfileData } from '../components/BandProfile';
import { applyArtistProfile, loadArtistDirectory } from './artistDirectory';
import { readCatalogArtistProfile } from './festivalCatalog';
import type { CatalogArtistProfile } from './festivalCatalog';
import { spotifyArtistId } from '../data/artistIdentity.mjs';

export async function resolveAnnouncedBandProfile(name: string, officialUrl: string, official?: CatalogArtistProfile): Promise<BandProfileData | undefined> {
  const candidate = readCatalogArtistProfile(official);
  const artist = (await loadArtistDirectory()).findAnnounced(name, officialUrl, candidate.spotifyUrl);
  if (!artist) return Object.keys(candidate).length ? candidate : undefined;
  const conflicting = artist.verifiedSpotify && candidate.spotifyUrl && artist.verifiedSpotify !== spotifyArtistId(candidate.spotifyUrl);
  return applyArtistProfile(conflicting ? {} : candidate, artist, true);
}
