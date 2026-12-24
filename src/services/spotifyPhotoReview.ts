import { useEffect, useState } from 'react';
import { announcedArtistKey, spotifyArtistId } from '../data/artistIdentity.mjs';
import { isArtistFieldSuppressed } from './artistDirectory';
import type { ArtistRecord } from './artistDirectory';

export type SpotifyReviewPhoto = { editionId: string; name: string; url: string; spotifyUrl: string; imageUrl: string; thumbnailUrl: string };
type ReviewIndex = Map<string, SpotifyReviewPhoto>;
const key = (editionId: string, name: string, url: string) => JSON.stringify([editionId, announcedArtistKey(name, url)]);
function safePhoto(value: unknown): value is string {
  try {
    if (typeof value !== 'string') return false;
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && /(^|\.)(scdn\.co|spotifycdn\.com)$/.test(url.hostname);
  } catch { return false; }
}
export function readSpotifyReview(input: unknown): ReviewIndex {
  const index: ReviewIndex = new Map(), duplicates = new Set<string>();
  const source = input as { rows?: unknown } | null;
  if (!Array.isArray(source?.rows) || source.rows.length > 1000) return index;
  for (const row of source.rows) {
    if (!row || typeof row.editionId !== 'string' || typeof row.name !== 'string' || typeof row.url !== 'string' ||
        !announcedArtistKey(row.name, row.url) || !spotifyArtistId(row.spotifyUrl) || !safePhoto(row.imageUrl) || !safePhoto(row.thumbnailUrl)) continue;
    const ref = key(row.editionId, row.name, row.url);
    if (index.has(ref) || duplicates.has(ref)) { duplicates.add(ref); index.delete(ref); continue; }
    index.set(ref, { editionId: row.editionId, name: row.name, url: row.url, spotifyUrl: row.spotifyUrl, imageUrl: row.imageUrl, thumbnailUrl: row.thumbnailUrl });
  }
  return index;
}

export function selectSpotifyReviewPhoto(index: ReviewIndex | undefined, editionId: string | undefined, name: string, url: string,
  record: ArtistRecord | undefined, existing?: { imageUrl?: string; fallbackImageUrl?: string; detailImageUrl?: string; spotifyUrl?: string }): SpotifyReviewPhoto | undefined {
  if (!index || !editionId || record?.locked.includes('imageUrl') || isArtistFieldSuppressed(record, 'imageUrl') ||
      record?.locked.includes('spotifyUrl') || isArtistFieldSuppressed(record, 'spotifyUrl') ||
      existing?.imageUrl || existing?.fallbackImageUrl || existing?.detailImageUrl) return;
  const candidate = index.get(key(editionId, name, url));
  const id = spotifyArtistId(candidate?.spotifyUrl);
  if ([record?.verifiedSpotify, spotifyArtistId(record?.fields.spotifyUrl), spotifyArtistId(existing?.spotifyUrl)].some(value => value && value !== id)) return;
  return candidate;
}

let pending: Promise<ReviewIndex> | undefined;
export function useSpotifyPhotoReview(): { enabled: boolean; index?: ReviewIndex; unavailable?: boolean } {
  const enabled = import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('spotifyReview') === '1';
  const [index, setIndex] = useState<ReviewIndex>();
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    if (!import.meta.env.DEV || !enabled) return;
    let active = true;
    pending ??= fetch('/__agendafest_local_spotify_review', { cache: 'no-store' }).then(response => {
      if (!response.ok) throw Error('Review unavailable');
      return response.json().then(readSpotifyReview);
    }).catch(error => { pending = undefined; throw error; });
    void pending.then(result => { if (active) setIndex(result); }).catch(() => { if (active) setUnavailable(true); });
    return () => { active = false; };
  }, [enabled]);
  return { enabled, index: enabled ? index : undefined, unavailable: enabled && unavailable };
}
