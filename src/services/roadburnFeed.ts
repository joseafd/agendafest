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

interface RoadburnFeed {
  checkedAt: string;
  announcements: { title: string; url: string }[];
}

function readFeed(value: unknown): RoadburnFeed | null {
  if (!value || typeof value !== 'object') return null;
  const feed = value as Record<string, unknown>;
  if (
    feed.version !== 1 || feed.edition !== roadburnEdition.config.edicionId ||
    typeof feed.checkedAt !== 'string' || !Number.isFinite(Date.parse(feed.checkedAt)) ||
    !Array.isArray(feed.announcements)
  ) return null;

  const announcements: RoadburnFeed['announcements'] = [];
  for (const entry of feed.announcements) {
    if (!entry || typeof entry.title !== 'string' || !entry.title.trim() || typeof entry.url !== 'string') return null;
    try {
      const url = new URL(entry.url);
      if (url.origin !== new URL(roadburnWebsite).origin || url.username || url.password) return null;
      announcements.push({ title: entry.title, url: url.href });
    } catch {
      return null;
    }
  }
  return { checkedAt: feed.checkedAt, announcements };
}

export function getCachedRoadburnFeed(): RoadburnFeed | null {
  return readFeed(storage.getJson<unknown>(cacheKey, null));
}

export async function fetchRoadburnFeed(signal: AbortSignal): Promise<RoadburnFeed> {
  const response = await fetch(source, { signal, cache: 'no-cache' });
  if (!response.ok) throw new Error('No se pudo consultar Roadburn.');
  const value: unknown = await response.json();
  const feed = readFeed(value);
  if (!feed) throw new Error('El registro de Roadburn no es válido.');
  const cached = getCachedRoadburnFeed();
  if (cached && Date.parse(cached.checkedAt) > Date.parse(feed.checkedAt)) return cached;
  storage.setJson(cacheKey, value);
  return feed;
}
