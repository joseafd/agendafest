import type { FestivalEdition } from '../data/festivalData';
import { storage } from './storage';

const followedKey = 'af_followed_festivals';
export const preferredFestivalKey = 'af_preferred_festival';

export function readFollowedFestivals(editions: readonly FestivalEdition[]): string[] {
  const saved = storage.getJson<unknown>(followedKey, null);
  if (Array.isArray(saved)) return saved.filter(id => typeof id === 'string');

  const legacy = storage.getJson<unknown>('af_followed_editions', []);
  if (!Array.isArray(legacy)) return [];
  return [...new Set(editions.filter(edition => legacy.includes(edition.config.edicionId))
    .map(edition => edition.config.festivalId))];
}

export function toggleFollowedFestival(festivalId: string, editions: readonly FestivalEdition[]): string[] {
  const followed = readFollowedFestivals(editions);
  const following = followed.includes(festivalId);
  const next = following ? followed.filter(id => id !== festivalId) : [...followed, festivalId];
  storage.setJson(followedKey, next);
  if (following && storage.getString(preferredFestivalKey) === festivalId) storage.remove(preferredFestivalKey);
  return next;
}
