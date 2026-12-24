import { getCatalogArtistPhoto } from '../data/catalogArtistPhotos';
import { getOfficialFestivalPhoto } from '../data/officialFestivalPhotos';
import { announcedProfile } from './announcedBandProfiles';
import type { ArtistDirectory } from './artistDirectory';
import { getCatalogArtists, readCatalogArtistProfile } from './festivalCatalog';
import type { CatalogArtist, CatalogEntry } from './festivalCatalog';
import type { FestivalNews } from '../components/FestivalNewsPanel';
import { selectSpotifyReviewPhoto } from './spotifyPhotoReview';
import type { SpotifyReviewPhoto } from './spotifyPhotoReview';

/** Read-only intake report. Missing means not available in the supplied snapshot,
 * not that the organizer has not published it. No identity joins by name alone. */
export interface FestivalIntakeMedia {
  logo?: string; poster?: unknown; tickets?: string; venueInfo?: string; historyInfo?: string;
  video?: string; aftermovie?: string; news?: FestivalNews;
}

export function auditFestivalIntake(entry: CatalogEntry, directory: ArtistDirectory, media: FestivalIntakeMedia, reviewIndex?: Map<string, SpotifyReviewPhoto>) {
  return auditAnnouncedIntake(entry.id, getCatalogArtists(entry) ?? [], directory, media, reviewIndex);
}

/** Also covers editions whose announced artists come from their own feed. */
export function auditAnnouncedIntake(editionId: string, artists: readonly CatalogArtist[], directory: ArtistDirectory, media: FestivalIntakeMedia, reviewIndex?: Map<string, SpotifyReviewPhoto>) {
  const missingPhotos: string[] = [], missingCountry: string[] = [], missingGenre: string[] = [], missingDate: string[] = [], missingStage: string[] = [];
  const missingBiography: string[] = [], missingVideo: string[] = [], missingWebsite: string[] = [], missingMusic: string[] = [], missingVisuals: string[] = [];
  let photos = 0, logos = 0;
  const reviewPhotos: string[] = [], missingAfterReview: string[] = [];
  for (const artist of artists) {
    const official = readCatalogArtistProfile(artist.profile, artist.url);
    const record = directory.findAnnounced(artist.name, artist.url, official.spotifyUrl);
    const local = getCatalogArtistPhoto(editionId, artist);
    const source = local ? `./images/artist-thumbnails/${local.file}` : getOfficialFestivalPhoto(artist.name, artist.url)?.image;
    const grid = announcedProfile(official, record, source, true);
    if (grid?.imageUrl || grid?.fallbackImageUrl || grid?.detailImageUrl) photos++;
    else {
      missingPhotos.push(artist.name);
      if (selectSpotifyReviewPhoto(reviewIndex, editionId, artist.name, artist.url, record, grid)) reviewPhotos.push(artist.name);
      else missingAfterReview.push(artist.name);
      if (grid?.logoUrl) logos++;
      else missingVisuals.push(artist.name);
    }
    if (!grid?.country) missingCountry.push(artist.name);
    if (!grid?.genre) missingGenre.push(artist.name);
    if (!grid?.description?.trim()) missingBiography.push(artist.name);
    if (!grid?.youtubeUrl) missingVideo.push(artist.name);
    if (!grid?.officialWebsite) missingWebsite.push(artist.name);
    if (!grid?.youtubeUrl && !grid?.spotifyUrl && !grid?.bandcampUrl) missingMusic.push(artist.name);
    if (!artist.programme?.date) missingDate.push(artist.name);
    if (!artist.programme?.stage) missingStage.push(artist.name);
  }
  const newsCount = Math.min(3, media.news?.items?.length ?? 0);
  // These are review queues, not assertions about what is published externally.
  // A dated programme and an exhaustive biography are not prerequisites for an announcement.
  const review = [
    ...(!artists.length ? ['roster'] : []),
    ...(missingVisuals.length ? ['artist-artwork'] : []),
    ...(missingGenre.length ? ['artist-genre'] : []),
    ...(missingMusic.length ? ['artist-music'] : []),
    ...(!media.logo ? ['festival-logo'] : []),
    ...(!media.poster ? ['festival-poster'] : []),
    ...(!media.tickets ? ['tickets'] : []),
    ...(!media.venueInfo ? ['venue'] : []),
    ...(newsCount === 0 || (newsCount < 3 && !media.news?.archiveUnavailable) ? ['news'] : []),
  ];
  return {
    id: editionId, roster: artists.length, photos, logos, missingPhotos, reviewPhotos, missingAfterReview, missingCountry, missingGenre, missingDate, missingStage,
    missingBiography, missingVideo, missingWebsite, missingMusic, missingVisuals, review,
    media: { logo: !!media.logo, poster: !!media.poster, tickets: !!media.tickets, venueInfo: !!media.venueInfo,
      historyInfo: !!media.historyInfo, video: !!media.video, aftermovie: !!media.aftermovie,
      news: newsCount, newsArchive: !!media.news?.archive, newsArchiveUnavailable: !!media.news?.archiveUnavailable },
  };
}
