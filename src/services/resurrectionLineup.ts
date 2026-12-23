import seed from '../data/resurrection2027Lineup.json';
import { normalizeArtistName } from '../data/artistIdentity.mjs';
import { storage } from './storage';

const editionId = 'resurrection-fest-2027';
const cacheKey = 'af_resurrection_lineup_v1';

interface LineupChange {
  kind: 'addition' | 'cancellation';
  artist: string;
  source: string;
  publishedOn: string;
  detectedOn: string;
}

export interface ResurrectionLineupWatch {
  editionId: typeof editionId;
  changes: LineupChange[];
}

function safeSource(input: unknown): input is string {
  if (typeof input !== 'string' || input.length > 300) return false;
  try {
    const url = new URL(input);
    return url.origin === 'https://www.resurrectionfest.es' && !url.username && !url.password &&
      !url.search && !url.hash && /^\/[^/]+\/$/.test(url.pathname);
  } catch { return false; }
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const seedArtists = new Map(seed.artists.map(name => [normalizeArtistName(name), { name, source: seed.source }]));

export function readResurrectionWatch(input: unknown): ResurrectionLineupWatch | undefined {
  const watch = input as Partial<ResurrectionLineupWatch> | undefined;
  if (watch?.editionId !== editionId || !Array.isArray(watch.changes) || watch.changes.length > 400) return;
  const changes: LineupChange[] = [];
  const active = new Set(seedArtists.keys());
  const seen = new Set<string>();
  const lastPublished = new Map<string, string>();
  for (const raw of watch.changes) {
    if (!raw || typeof raw !== 'object') return;
    const { kind, artist, source, publishedOn, detectedOn } = raw;
    if ((kind !== 'addition' && kind !== 'cancellation') || typeof artist !== 'string' ||
      artist.length > 100 || !safeSource(source) || source === seed.source || !validDate(publishedOn) ||
      !validDate(detectedOn) || publishedOn < '2026-07-01' || publishedOn > '2027-07-03' || publishedOn > detectedOn) return;
    const id = normalizeArtistName(artist);
    const key = JSON.stringify([source, kind, id]);
    if (!id || seen.has(key) || active.has(id) === (kind === 'addition') ||
      (lastPublished.get(id) ?? '') >= publishedOn) return;
    seen.add(key);
    lastPublished.set(id, publishedOn);
    if (kind === 'addition') active.add(id);
    else active.delete(id);
    changes.push({ kind, artist, source, publishedOn, detectedOn });
  }
  return { editionId, changes };
}

export const getInitialResurrectionWatch = () => readResurrectionWatch(storage.getJson(cacheKey, null));

export function cacheResurrectionWatch(input: unknown) {
  const saved = getInitialResurrectionWatch();
  const incoming = readResurrectionWatch(input);
  if (!incoming || saved?.changes.some((change, index) =>
    JSON.stringify(change) !== JSON.stringify(incoming.changes[index]))) return saved;
  storage.setJson(cacheKey, incoming);
  return incoming;
}

export function getResurrectionArtists(watch?: ResurrectionLineupWatch) {
  const artists = new Map(seedArtists);
  for (const change of watch?.changes ?? []) {
    const id = normalizeArtistName(change.artist);
    if (change.kind === 'cancellation') artists.delete(id);
    else artists.set(id, seedArtists.get(id) ?? { name: change.artist, source: change.source });
  }
  return [...artists.values()];
}
