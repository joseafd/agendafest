import type { BandProfileData } from '../components/BandProfile';
import { announcedArtistKey, normalizeArtistName, isArtistPlaceholder, scheduledArtistKey, spotifyArtistId } from '../data/artistIdentity.mjs';
import artistRedirects from '../data/artistRedirects.json';

type ProfileFields = { [K in keyof BandProfileData]?: string | null };
export interface ArtistRecord {
  id: string;
  name: string;
  scheduled: string[];
  sources: { name: string; url: string }[];
  fields: ProfileFields;
  locked: (keyof ProfileFields)[];
  verifiedSpotify?: string;
  biographyId?: string;
}

export function indexArtistDirectory(artists: ArtistRecord[], batchRedirects: Record<string, string> = {}) {
  artists = artists.filter(artist => !isArtistPlaceholder(artist.name));
  const byId = new Map(artists.map(artist => [artist.id, artist]));
  const redirects: Record<string, string> = { ...artistRedirects, ...batchRedirects };
  const announced = new Map<string, ArtistRecord>();
  const scheduled = new Map<string, ArtistRecord>();
  const spotify = new Map<string, ArtistRecord>();
  for (const artist of artists) {
    for (const source of artist.sources) {
      const key = announcedArtistKey(source.name, source.url);
      if (key) announced.set(key, artist);
    }
    for (const key of artist.scheduled) scheduled.set(key, artist);
    if (artist.verifiedSpotify) spotify.set(artist.verifiedSpotify, artist);
  }
  function byVerifiedSpotify(name: string, url?: string) {
    const artist = spotify.get(spotifyArtistId(url));
    const key = normalizeArtistName(name);
    if (artist && [artist.name, artist.fields.displayName, ...artist.sources.map(source => source.name)]
      .some(alias => alias && normalizeArtistName(alias) === key)) return artist;
  }
  function findById(id: string) {
    const visited = new Set<string>();
    while (!visited.has(id)) {
      const artist = byId.get(id);
      if (artist) return artist;
      if (!Object.hasOwn(redirects, id)) return;
      visited.add(id);
      id = redirects[id];
    }
  }
  return {
    all: artists,
    findById,
    findAnnounced: (name: string, url: string, spotifyUrl?: string) =>
      announced.get(announcedArtistKey(name, url)) ?? byVerifiedSpotify(name, spotifyUrl),
    findScheduled: (name: string, spotifyUrl?: string, editionId?: string, actId?: string) =>
      scheduled.get(scheduledArtistKey(name, undefined, editionId, actId)) ??
      scheduled.get(scheduledArtistKey(name, spotifyUrl, editionId, actId)) ?? byVerifiedSpotify(name, spotifyUrl),
  };
}

export type ArtistDirectory = ReturnType<typeof indexArtistDirectory>;

let index: Promise<ReturnType<typeof indexArtistDirectory>> | undefined;
let reviewIndex: Promise<ArtistDirectory> | undefined;
export const loadArtistDirectory = () => {
  const loadBase = () => import('../data/artistProfiles.json').then(
    ({ default: raw }) => raw as { artists: ArtistRecord[]; redirects?: Record<string, string> },
  );
  if (import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('pilotos2027') === '1') {
    return reviewIndex ??= Promise.all([loadBase(), import('../data/reviewArtistIdentity')]).then(([dir, review]) =>
      indexArtistDirectory(review.withReviewIdentityLinks(dir.artists), dir.redirects),
    ).catch(error => { reviewIndex = undefined; throw error; });
  }
  return index ??= loadBase().then(dir => indexArtistDirectory(dir.artists, dir.redirects))
    .catch(error => { index = undefined; throw error; });
};

export const isArtistFieldSuppressed = (artist: ArtistRecord | undefined, field: keyof ProfileFields) =>
  !!artist && (artist.fields[field] === null || (artist.locked.includes(field) && !Object.hasOwn(artist.fields, field)));

function isSpotifyImage(value: string) {
  try { return /(^|\.)(scdn\.co|spotifycdn\.com|spotify\.com)$/i.test(new URL(value).hostname); }
  catch { return false; }
}

export function applyArtistProfile(fallback: BandProfileData, artist: ArtistRecord, isAnnounced = false): BandProfileData {
  const profile = { ...fallback };
  if (artist.biographyId) profile.biographyId = artist.biographyId;
  for (const [field, value] of Object.entries(artist.fields)) {
    const key = field as keyof BandProfileData;
    // Legacy spreadsheet placeholders are not evidence and must not hide official links.
    if (value === '124' && (key.endsWith('Url') || key === 'officialWebsite') && !artist.locked.includes(key)) continue;
    // Historic Spotify IDs or covers are not corroborated simply by an official lineup association.
    if (value !== null && isAnnounced && !artist.verifiedSpotify && artist.scheduled.length && !artist.locked.includes(key)) {
      if (key === 'spotifyUrl' || (key === 'imageUrl' && value && isSpotifyImage(value))) continue;
    }
    if (typeof value === 'string') profile[key] = value;
    else if (value === null) delete profile[key];
  }
  for (const key of artist.locked) if (!Object.hasOwn(artist.fields, key)) delete profile[key];
  return profile;
}
