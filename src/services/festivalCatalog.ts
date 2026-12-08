import initialCatalog from '../data/festivalCatalogSeed.json';
import type { FestivalEdition } from '../data/festivalData';
import { storage } from './storage';

const feedUrl = 'https://raw.githubusercontent.com/joseafd/agendafest/refs/heads/festival-catalog-state/festival-catalog.json';
const cacheKey = 'af_festival_catalog_v1';

export interface CatalogEntry {
  id: string;
  festivalId: string;
  name: string;
  startDate: string;
  endDate: string;
  locality: string;
  venue: string;
  country: string;
  region: string;
  timezone: string;
  genres: string[];
  source: string;
  lineup: string;
  evidence: { dates: string; location: string; region?: string; genres?: string };
}

const dateIsValid = (date: string) => {
  const parsed = new Date(date + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date;
};

function isHttps(input: unknown): input is string {
  if (typeof input !== 'string' || input.length > 300) return false;
  try {
    const url = new URL(input);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isCatalogEntry(input: unknown): input is CatalogEntry {
  if (!input || typeof input !== 'object') return false;
  const entry = input as Partial<CatalogEntry>;
  if (!entry.festivalId || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.festivalId) ||
      typeof entry.startDate !== 'string' || typeof entry.endDate !== 'string' ||
      !dateIsValid(entry.startDate) || !dateIsValid(entry.endDate) ||
      entry.id !== entry.festivalId + '-' + entry.startDate.slice(0, 4)) return false;
  const span = (Date.parse(entry.endDate) - Date.parse(entry.startDate)) / 86400000;
  if (span < 0 || span > 30 || !entry.name || !entry.locality ||
      ![entry.name, entry.locality, entry.venue, entry.region, entry.timezone].every(value =>
        typeof value === 'string' && value.length <= 150) ||
      !entry.country || !/^[A-Z]{2}$/.test(entry.country) || !isHttps(entry.source) ||
      (entry.lineup !== '' && (!isHttps(entry.lineup) || new URL(entry.lineup).origin !== new URL(entry.source).origin)) ||
      !entry.evidence || !isHttps(entry.evidence.dates) || !isHttps(entry.evidence.location) ||
      (entry.evidence.region !== undefined && !isHttps(entry.evidence.region)) ||
      (entry.evidence.genres !== undefined && !isHttps(entry.evidence.genres)) ||
      !Array.isArray(entry.genres) || entry.genres.length > 20 ||
      !entry.genres.every(genre => typeof genre === 'string' && /^[a-z][a-z -]{0,40}$/.test(genre))) return false;
  return true;
}

export function readFestivalCatalog(input: unknown): CatalogEntry[] | null {
  if (!input || typeof input !== 'object') return null;
  const record = input as { version?: unknown; editions?: unknown };
  if (record.version !== 1 || !Array.isArray(record.editions) || !record.editions.length ||
      record.editions.length > 1000 || !record.editions.every(isCatalogEntry) ||
      new Set(record.editions.map(entry => entry.id)).size !== record.editions.length) return null;
  return record.editions;
}

const mergeCatalogs = (...lists: CatalogEntry[][]) =>
  [...new Map(lists.flat().map(entry => [entry.id, entry])).values()];

export function getInitialFestivalCatalog(): CatalogEntry[] {
  return mergeCatalogs(readFestivalCatalog(initialCatalog) ?? [], readFestivalCatalog(storage.getJson(cacheKey, null)) ?? []);
}

export async function fetchFestivalCatalog(signal: AbortSignal): Promise<CatalogEntry[]> {
  const response = await fetch(feedUrl, { signal, cache: 'no-cache' });
  if (!response.ok) throw new Error('No se pudo consultar el catálogo.');
  const feed = readFestivalCatalog(await response.json());
  if (!feed) throw new Error('El catálogo no es válido.');
  const editions = mergeCatalogs(getInitialFestivalCatalog(), feed);
  storage.setJson(cacheKey, { version: 1, editions });
  return editions;
}

export function catalogEdition(entry: CatalogEntry): FestivalEdition {
  return {
    config: {
      festivalId: entry.festivalId, edicionId: entry.id, festivalName: entry.name, visibleName: entry.name,
      year: Number(entry.startDate.slice(0, 4)), startDate: entry.startDate, endDate: entry.endDate,
      location: [entry.venue, entry.locality, entry.region || entry.country].filter(Boolean).join(', '),
      timezone: entry.timezone, logo: '', cartel: '', mapa: '', dayStartHour: 0, dayEndHour: 0, aftermovieUrl: '',
    },
    days: [], stages: [], noticias: [],
  };
}
