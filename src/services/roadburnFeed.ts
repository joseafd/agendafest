import type { FestivalEdition } from '../data/festivalData';
import { storage } from './storage';

export const roadburnWebsite = 'https://roadburn.com/';
const source = 'https://raw.githubusercontent.com/joseafd/agendafest/refs/heads/roadburn-monitor-state/roadburn-2027.json';
const cacheKey = 'af_roadburn_2027_feed';

export const roadburnEdition: FestivalEdition = {
  config: {
    festivalId: 'roadburn',
    edicionId: 'roadburn-2027',
    festivalName: 'Roadburn Festival',
    visibleName: 'Roadburn Festival',
    year: 2027,
    startDate: '2027-04-15',
    endDate: '2027-04-18',
    location: 'Tilburg, Netherlands',
    timezone: 'Europe/Amsterdam',
    logo: '',
    cartel: '',
    mapa: '',
    dayStartHour: 0,
    dayEndHour: 0,
    aftermovieUrl: '',
  },
  stages: [],
  days: [],
  noticias: [],
};

interface RoadburnFeedEntry {
  title: string;
  url: string;
}

interface RoadburnFeed {
  checkedAt: string;
  announcements: RoadburnFeedEntry[];
  artists: RoadburnFeedEntry[];
}

function readEntries(input: unknown, artistProfiles = false): RoadburnFeedEntry[] | null {
  if (!Array.isArray(input) || input.length > 1000) return null;
  const entries = new Map<string, RoadburnFeedEntry>();
  const origin = new URL(roadburnWebsite).origin;
  for (const entry of input) {
    if (!entry || typeof entry.title !== 'string' || !entry.title.trim() || entry.title.length > 400 ||
      typeof entry.url !== 'string') return null;
    try {
      const url = new URL(entry.url);
      if (url.origin !== origin || url.username || url.password ||
          (artistProfiles && !/^\/band\/[^/]+\/?$/.test(url.pathname))) return null;
      entries.set(url.href, { title: entry.title, url: url.href });
    } catch {
      return null;
    }
  }
  return [...entries.values()];
}

export function readRoadburnFeed(value: unknown): RoadburnFeed | null {
  if (!value || typeof value !== 'object') return null;
  const feed = value as Record<string, unknown>;
  if (
    feed.version !== 1 || feed.edition !== roadburnEdition.config.edicionId ||
    typeof feed.checkedAt !== 'string' || !Number.isFinite(Date.parse(feed.checkedAt))
  ) return null;

  const announcements = readEntries(feed.announcements);
  if (!announcements) return null;
  // Versions previously cached by the app can have only news.
  return { checkedAt: feed.checkedAt, announcements, artists: readEntries(feed.artists, true) ?? [] };
}

export function getCachedRoadburnFeed(): RoadburnFeed | null {
  return readRoadburnFeed(storage.getJson<unknown>(cacheKey, null));
}

export async function fetchRoadburnFeed(signal: AbortSignal): Promise<RoadburnFeed> {
  const response = await fetch(source, { signal, cache: 'no-cache' });
  if (!response.ok) throw new Error('No se pudo consultar Roadburn.');
  const value: unknown = await response.json();
  const feed = readRoadburnFeed(value);
  if (!feed) throw new Error('El registro de Roadburn no es válido.');
  const cached = getCachedRoadburnFeed();
  if (cached && Date.parse(cached.checkedAt) > Date.parse(feed.checkedAt)) return cached;
  // Older or incomplete news-only records must not wipe a validated lineup.
  const result = cached?.artists.length && !feed.artists.length ? { ...feed, artists: cached.artists } : feed;
  storage.setJson(cacheKey, { version: 1, edition: roadburnEdition.config.edicionId, ...result });
  return result;
}
