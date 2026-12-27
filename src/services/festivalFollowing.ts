import { hasEnded } from '../utils/editionDates';
import type { FestivalEdition, EdicionConfig } from '../data/festivalData';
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

// Keep explicit edition selections independently of the continuous festival follow.
const explicitKey = 'af_explicit_followed_editions';
export function festivalToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
function explicitEditions(): string[] {
  const saved = storage.getJson<unknown>(explicitKey, null);
  const legacy = Array.isArray(saved) ? saved : storage.getJson<unknown>('af_followed_editions', []);
  return Array.isArray(legacy) ? legacy.filter((id): id is string => typeof id === 'string') : [];
}
export function readFollowedEditionIds(editions: readonly FestivalEdition[], today = festivalToday()): string[] {
  const followed = new Set(readFollowedFestivals(editions));
  const explicit = new Set(explicitEditions());
  return editions.filter(({ config }) => hasEnded(config, today)
    ? explicit.has(config.edicionId) : followed.has(config.festivalId)).map(({ config }) => config.edicionId);
}
export function toggleEditionFollow(config: EdicionConfig, editions: readonly FestivalEdition[], today = festivalToday()): string[] {
  const explicit = new Set(explicitEditions());
  if (hasEnded(config, today)) {
    if (explicit.has(config.edicionId)) explicit.delete(config.edicionId);
    else explicit.add(config.edicionId);
  } else {
    const followed = toggleFollowedFestival(config.festivalId, editions);
    if (followed.includes(config.festivalId)) explicit.add(config.edicionId);
    else {
      for (const { config: item } of editions) {
        if (item.festivalId === config.festivalId && !hasEnded(item, today)) explicit.delete(item.edicionId);
      }
      explicit.delete(config.edicionId);
    }
  }
  storage.setJson(explicitKey, [...explicit]);
  return readFollowedEditionIds(editions, today);
}
