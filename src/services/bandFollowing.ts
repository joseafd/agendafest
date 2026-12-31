import { currentActId } from '../data/scheduledActAliases';
import { useMemo, useSyncExternalStore } from 'react';
import { announcedArtistKey } from '../data/artistIdentity.mjs';
import type { ArtistDirectory } from './artistDirectory';
import { storage } from './storage';

export type BandReference = { editionId: string; name: string } & (
  { kind: 'announced'; url: string } | { kind: 'scheduled'; actId: string } | { kind: 'directory'; artistId: string }
);
export interface FollowedBand { reference: BandReference; artistId?: string; savedAt: number }
export const followedBandsKey = 'af_followed_bands_v1';
const changeEvent = 'af-followed-bands-change';

export function bandReferenceKey(ref: BandReference) {
  if (ref.kind === 'directory') return ref.artistId ? JSON.stringify(['artist', ref.artistId]) : '';
  if (ref.kind === 'scheduled') return ref.editionId && ref.actId ? JSON.stringify(['act', ref.editionId, currentActId(ref.editionId, ref.actId)]) : '';
  const link = announcedArtistKey(ref.name, ref.url);
  return ref.editionId && link ? JSON.stringify(['source', ref.editionId, link]) : '';
}

const readFollowedBandsSnapshot = () => storage.getString(followedBandsKey);
const emptyFollowedBandsSnapshot = () => null;

function parseFollowedBands(snapshot: string | null): FollowedBand[] {
  if (!snapshot) return [];
  let raw: unknown;
  try { raw = JSON.parse(snapshot); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is FollowedBand => {
    const ref = item?.reference;
    return typeof ref?.name === 'string' && !!ref.name.trim() && typeof ref.editionId === 'string' &&
      Number.isFinite(item.savedAt) && (item.artistId === undefined || typeof item.artistId === 'string') &&
      ((ref.kind === 'announced' && typeof ref.url === 'string') ||
        (ref.kind === 'scheduled' && typeof ref.actId === 'string') ||
        (ref.kind === 'directory' && typeof ref.artistId === 'string')) && !!bandReferenceKey(ref);
  });
}

export function readFollowedBands() {
  return parseFollowedBands(readFollowedBandsSnapshot());
}

export function savedArtistId(saved: FollowedBand, directory: ArtistDirectory) {
  const ref = saved.reference;
  const explicit = ref.kind === 'announced' ? directory.findAnnounced(ref.name, ref.url) :
    ref.kind === 'scheduled' ? directory.findScheduled(ref.name, undefined, ref.editionId, currentActId(ref.editionId, ref.actId)) : directory.findById(ref.artistId);
  return explicit?.id ?? (saved.artistId ? directory.findById(saved.artistId)?.id : undefined);
}

export function matchesFollowedBand(saved: FollowedBand, ref: BandReference, directory: ArtistDirectory, artistId?: string) {
  return bandReferenceKey(saved.reference) === bandReferenceKey(ref) ||
    (Boolean(artistId) && savedArtistId(saved, directory) === artistId);
}

export function toggleFollowedBand(ref: BandReference, directory: ArtistDirectory, artistId?: string) {
  if (!bandReferenceKey(ref)) return;
  const current = readFollowedBands();
  const matches = (entry: FollowedBand) => matchesFollowedBand(entry, ref, directory, artistId);
  const next = current.some(matches) ? current.filter(entry => !matches(entry)) :
    [...current, { reference: ref, artistId, savedAt: Date.now() }];
  storage.setJson(followedBandsKey, next);
  window.dispatchEvent(new Event(changeEvent));
}

function subscribeToFollowedBands(refresh: () => void) {
  const onStorage = (event: StorageEvent) => { if (!event.key || event.key === followedBandsKey) refresh(); };
  window.addEventListener(changeEvent, refresh);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(changeEvent, refresh);
    window.removeEventListener('storage', onStorage);
  };
}

export function useFollowedBands() {
  const snapshot = useSyncExternalStore(subscribeToFollowedBands, readFollowedBandsSnapshot, emptyFollowedBandsSnapshot);
  return useMemo(() => parseFollowedBands(snapshot), [snapshot]);
}

export { parseFollowedBands };
