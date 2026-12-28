import reviewedChanges from '../data/reviewedLineupChanges.json';
import { announcedArtistKey } from '../data/artistIdentity.mjs';
import { formatPlaceParts } from '../utils/festivalLocation';
import initialCatalog from '../data/festivalCatalogSeed.json';
import type { FestivalEdition } from '../data/festivalData';
import { storage } from './storage';
import posterSources from '../data/festivalPosterSources.json';
import { resurrectionPosterRevision } from '../data/festivalArtwork';
import type { WatchedFestivalPoster } from '../data/festivalArtwork';
import { cacheResurrectionWatch } from './resurrectionLineup';
import type { ResurrectionLineupWatch } from './resurrectionLineup';
import { isWackenArtistUrl, wackenBandsUrl, wackenTicketsUrl } from '../data/wackenIdentity.mjs';
import { officialArtistImage } from '../data/officialArtistMedia.mjs';
import { cacheFestivalNews } from './festivalNews';
import type { OfficialFestivalNews } from '../data/festivalNewsSources.mjs';

const feedUrl = 'https://raw.githubusercontent.com/joseafd/agendafest/refs/heads/festival-catalog-state/festival-catalog.json';
const cacheKey = 'af_festival_catalog_v1';
const posterCacheKey = 'af_festival_posters_v1';

export interface CatalogArtist {
  name: string;
  url: string;
  profile?: CatalogArtistProfile;
  area?: 'wackinger-village';
  programme?: CatalogProgramme;
  sourceType?: 'announcement';
}

// An assignment is not a set time. It must not be turned into a timed Act.
export interface CatalogProgramme { date: string; stage?: string; updatedOn: string }

export type CatalogArtistProfile = Partial<Record<'country' | 'genre' | 'spotifyUrl' | 'youtubeUrl' |
  'officialWebsite' | 'instagramUrl' | 'facebookUrl' | 'tiktokUrl' | 'xUrl' | 'bandcampUrl' | 'imageUrl' | 'thumbnailUrl' | 'logoUrl', string>>;

export type LineupChange = typeof reviewedChanges[number];

export interface CatalogLineupWatch {
  changes?: LineupChange[];
  artists: CatalogArtist[];
  updates: { detectedOn: string; urls: string[] }[];
}

export interface CatalogEntry {
  announcementYear?: number;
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
  lineupWatch?: CatalogLineupWatch;
  posterLineup?: { source: string; reviewedOn: string; artists: { name: string; programme: CatalogProgramme; profile?: CatalogArtistProfile }[] };
  heroClip?: boolean;
  evidence: { dates: string; location: string; region?: string; genres?: string };
}

const dateIsValid = (date: string) => {
  const parsed = new Date(date + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date;
};

export function readCatalogProgramme(input: unknown, startDate: string, endDate: string): CatalogProgramme | undefined {
  if (!input || typeof input !== 'object') return;
  const { date, stage, updatedOn } = input as Partial<CatalogProgramme>;
  if (typeof date !== 'string' || !dateIsValid(date) || date < startDate || date > endDate ||
      typeof updatedOn !== 'string' || !dateIsValid(updatedOn) ||
      (stage !== undefined && (typeof stage !== 'string' || !stage.trim() || stage.length > 100 ||
        !/^[\p{L}\p{M}\p{N}\s&()+.'’/–-]+$/u.test(stage)))) return;
  return { date, ...(stage && { stage }), updatedOn };
}

// An unreadable optional assignment must not invalidate an otherwise valid cartel.
function sanitizeProgramme(entry: CatalogEntry): CatalogEntry {
  const { posterLineup, ...rest } = entry;
  const lineupSources: Record<string, { lineup: string; poster: string }> = {
    'leyendas-del-rock-2027': { lineup: 'https://www.leyendasdelrockfestival.com/line-up/', poster: 'https://www.leyendasdelrockfestival.com/line-up/' },
    'rock-imperium-2027': { lineup: 'https://www.rockimperiumfestival.es/es/artistas/', poster: 'https://www.madnesslive.es/img/cms/posters/es_2027_rif_poster_web_1.jpg' },
  };
  const allowed = lineupSources[entry.id];
  const names = new Set<string>();
  if (allowed && entry.lineup === allowed.lineup &&
      posterLineup?.source === allowed.poster && typeof posterLineup.reviewedOn === 'string' &&
      dateIsValid(posterLineup.reviewedOn) && Array.isArray(posterLineup.artists) &&
      posterLineup.artists.length > 0 && posterLineup.artists.length <= 600 &&
      posterLineup.artists.every(artist => {
        if (!artist || typeof artist.name !== 'string' || !artist.name.trim() || artist.name.length > 150) return false;
        const key = artist.name.trim().normalize('NFC').toLowerCase();
        if (names.has(key)) return false;
        names.add(key);
        return readCatalogProgramme(artist.programme, entry.startDate, entry.endDate)?.updatedOn === posterLineup.reviewedOn;
      })) {
    entry = { ...rest, posterLineup: { source: allowed.poster, reviewedOn: posterLineup.reviewedOn,
      artists: posterLineup.artists.map(artist => ({ name: artist.name,
        programme: readCatalogProgramme(artist.programme, entry.startDate, entry.endDate)! })) } };
  } else entry = rest;
  if (!entry.lineupWatch) return entry;
  return { ...entry, lineupWatch: { ...entry.lineupWatch, artists: entry.lineupWatch.artists.map(artist => {
    const { programme, sourceType: _sourceType, ...rest } = artist;
    const valid = readCatalogProgramme(programme, entry.startDate, entry.endDate);
    return valid ? { ...rest, programme: valid } : rest;
  }) } };
}

// Keep withdrawal evidence separately from the active programme. Never let
// an older or longer cached roster silently restore a cancelled appearance.
export function lineupChanges(entry: CatalogEntry, saved?: CatalogLineupWatch) {
  const events = new Map<string, LineupChange>();
  for (const list of [reviewedChanges, saved?.changes, entry.lineupWatch?.changes]) {
    if (!Array.isArray(list)) continue;
    for (const change of list) {
      if (!change || change.editionId !== entry.id || typeof change.cancelled !== 'boolean' ||
          typeof change.name !== 'string' || typeof change.date !== 'string' || !dateIsValid(change.date) ||
          !isHttps(change.source) || !isHttps(entry.source) ||
          new URL(change.source).origin !== new URL(entry.source).origin) continue;
      const key = announcedArtistKey(change.name, change.url);
      if (key && (!events.has(key) || events.get(key)!.date < change.date)) events.set(key, change);
    }
  }
  return events;
}

// Keep poster references stable; trusted development review profiles may supplement them.
export function getCatalogArtists(entry?: CatalogEntry): CatalogArtist[] | undefined {
  if (entry?.lineupWatch) {
    const changes = lineupChanges(entry);
    return changes.size ? entry.lineupWatch.artists.filter(a => !changes.get(announcedArtistKey(a.name,a.url))?.cancelled)
      : entry.lineupWatch.artists;
  }
  return entry?.posterLineup?.artists.map(artist => ({ ...artist, url: entry.posterLineup!.source, sourceType: 'announcement' }));
}

function isHttps(input: unknown): input is string {
  if (typeof input !== 'string' || input.length > 300) return false;
  try {
    const url = new URL(input);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function readCatalogArtistProfile(input: unknown, artistUrl = ''): CatalogArtistProfile {
  if (!input || typeof input !== 'object') return {};
  const record = input as Record<string, unknown>;
  const profile: CatalogArtistProfile = {};
  for (const field of ['country', 'genre'] as const) {
    const value = record[field];
    if (typeof value === 'string' && /^[\p{L}\p{M}\p{N}\s.,&()/'’+–-]{1,100}$/u.test(value) && value.trim()) profile[field] = value;
  }
  const links = {
    spotifyUrl: /^https:\/\/open\.spotify\.com\/artist\/[A-Za-z0-9]{22}$/,
    youtubeUrl: /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/,
    instagramUrl: /^https:\/\/instagram\.com\/[\w.]+$/,
    facebookUrl: /^https:\/\/facebook\.com\/[\w.-]+$/,
    tiktokUrl: /^https:\/\/tiktok\.com\/@[\w.-]+$/,
    xUrl: /^https:\/\/x\.com\/\w+$/,
    bandcampUrl: /^https:\/\/[\w-]+\.bandcamp\.com\/$/,
  };
  for (const field of Object.keys(links) as (keyof typeof links)[]) {
    const value = record[field];
    if (isHttps(value) && links[field].test(value)) profile[field] = value;
  }
  const website = record.officialWebsite;
  if (isHttps(website)) {
    const url = new URL(website);
    if (!url.port && !url.search && !url.hash) profile.officialWebsite = url.href;
  }
  for (const field of ['imageUrl', 'thumbnailUrl', 'logoUrl'] as const) {
    const url = officialArtistImage(record[field], artistUrl);
    if (url) profile[field] = url;
  }
  return profile;
}

function isLineupWatch(input: unknown, lineupUrl: string, wacken: boolean): input is CatalogLineupWatch {
  if (!input || typeof input !== 'object' || !isHttps(lineupUrl)) return false;
  const { artists, updates } = input as Partial<CatalogLineupWatch>;
  if (!Array.isArray(artists) || !artists.length || artists.length > 600 ||
      !Array.isArray(updates) || updates.length > 12) return false;
  const source = new URL(lineupUrl);
  const artistUrls = new Set<string>();
  for (const artist of artists) {
    if (!artist || typeof artist.name !== 'string' || !artist.name.trim() || artist.name.length > 150 ||
        !isHttps(artist.url) || artistUrls.has(artist.url)) return false;
    const url = new URL(artist.url);
    if (wacken ? !isWackenArtistUrl(artist.url) : (url.origin !== source.origin || !!url.search || !!url.hash)) return false;
    if (artist.area !== undefined && (!wacken || artist.area !== 'wackinger-village')) return false;
    artistUrls.add(artist.url);
  }
  const reported = new Set<string>();
  let latest = '';
  for (const batch of updates) {
    if (!batch || typeof batch.detectedOn !== 'string' || !dateIsValid(batch.detectedOn) ||
        (latest && batch.detectedOn >= latest) || !Array.isArray(batch.urls) ||
        !batch.urls.length || batch.urls.length > artists.length) return false;
    for (const url of batch.urls) {
      if (!artistUrls.has(url) || reported.has(url)) return false;
      reported.add(url);
    }
    latest = batch.detectedOn;
  }
  return true;
}

function isCatalogEntry(input: unknown, wacken = false): input is CatalogEntry {
  if (!input || typeof input !== 'object') return false;
  const entry = input as Partial<CatalogEntry>;
  if (wacken ? (entry.id !== 'wacken-open-air-2027' || entry.festivalId !== 'wacken-open-air' ||
      entry.source !== wackenTicketsUrl || entry.lineup !== wackenBandsUrl || !entry.lineupWatch)
    : entry.festivalId === 'wacken-open-air') return false;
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
      (entry.lineupWatch !== undefined && !isLineupWatch(entry.lineupWatch, entry.lineup ?? '', wacken)) ||
      !entry.evidence || !isHttps(entry.evidence.dates) || !isHttps(entry.evidence.location) ||
      (entry.evidence.region !== undefined && !isHttps(entry.evidence.region)) ||
      (entry.evidence.genres !== undefined && !isHttps(entry.evidence.genres)) ||
      !Array.isArray(entry.genres) || entry.genres.length > 20 ||
      !entry.genres.every(genre => typeof genre === 'string' && /^[a-z][a-z -]{0,40}$/.test(genre))) return false;
  return true;
}

export function readFestivalCatalog(input: unknown): CatalogEntry[] | null {
  if (!input || typeof input !== 'object') return null;
  const record = input as { version?: unknown; editions?: unknown; wacken2027?: unknown };
  if (record.version !== 1 || !Array.isArray(record.editions) || !record.editions.length ||
      record.editions.length > 1000 || !record.editions.every(entry => isCatalogEntry(entry)) ||
      new Set(record.editions.map(entry => entry.id)).size !== record.editions.length) return null;
  // Wacken uses a same-page path with a fragment in the official portal.
  // Validate this optional slot independently so other festivals (including
  // older clients) remain usable if Wacken's data is absent or outdated.
  return (isCatalogEntry(record.wacken2027, true) ? [...record.editions, record.wacken2027] : record.editions).map(sanitizeProgramme);
}

function mergeCatalogs(...lists: CatalogEntry[][]) {
  const byId = new Map<string, CatalogEntry>();
  for (const entry of lists.flat()) {
    const previous = byId.get(entry.id);
    if (previous?.posterLineup && previous.lineup === entry.lineup &&
        (!entry.posterLineup || entry.posterLineup.reviewedOn < previous.posterLineup.reviewedOn ||
          (entry.posterLineup.reviewedOn === previous.posterLineup.reviewedOn &&
            entry.posterLineup.artists.length < previous.posterLineup.artists.length))) {
      byId.set(entry.id, { ...entry, posterLineup: previous.posterLineup });
      continue;
    }
    const savedWatch = previous?.lineupWatch;
    // The pilot never removes an artist because of an incomplete consultation.
    // Keep a newer local roster if the feed briefly serves a previous copy.
    if (savedWatch && previous?.lineup === entry.lineup) {
      const currentWatch = entry.lineupWatch;
      const roster = !currentWatch || savedWatch.artists.length > currentWatch.artists.length ? savedWatch : currentWatch;
      const before = new Map(savedWatch.artists.map(artist => [artist.url, artist]));
      const incoming = new Map((currentWatch?.artists ?? []).map(artist => [artist.url, artist]));
      const artists = roster.artists.map(artist => {
        const old = before.get(artist.url);
        const fresh = incoming.get(artist.url);
        const stored = old?.name === artist.name ? readCatalogArtistProfile(old.profile, artist.url) : {};
        const observed = fresh?.name === artist.name ? readCatalogArtistProfile(fresh.profile, artist.url) : {};
        const conflict = stored.spotifyUrl && observed.spotifyUrl && stored.spotifyUrl !== observed.spotifyUrl;
        const profile = { ...(conflict ? {} : stored), ...observed };
        const area = artist.area ?? (old?.name === artist.name ? old?.area : undefined);
        const savedProgramme = old?.name === artist.name ? readCatalogProgramme(old.programme, entry.startDate, entry.endDate) : undefined;
        const observedProgramme = fresh?.name === artist.name ? readCatalogProgramme(fresh.programme, entry.startDate, entry.endDate) : undefined;
        const programme = observedProgramme && (!savedProgramme || observedProgramme.updatedOn >= savedProgramme.updatedOn)
          ? observedProgramme : savedProgramme;
        return { ...artist, ...(area && { area }), programme, profile: Object.keys(profile).length ? profile : undefined };
      });
      const changes = [...lineupChanges(entry, savedWatch).values()];
      byId.set(entry.id, { ...entry, lineupWatch: { ...roster, artists, ...(changes.length && { changes }) } });
    } else {
      byId.set(entry.id, entry);
    }
  }
  return [...byId.values()];
}

export function getInitialFestivalCatalog(): CatalogEntry[] {
  return mergeCatalogs(readFestivalCatalog(initialCatalog) ?? [], readFestivalCatalog(storage.getJson(cacheKey, null)) ?? []);
}

function readFestivalPosters(raw: unknown) {
  const byId = new Map<string, WatchedFestivalPoster>();
  if (!Array.isArray(raw) || raw.length > 1000) return byId;
  for (const candidate of raw) {
    if (!candidate || typeof candidate !== 'object') continue;
    const { editionId, source, image, detectedOn } = candidate as Partial<WatchedFestivalPoster>;
    if (typeof editionId !== 'string' || typeof detectedOn !== 'string' || !dateIsValid(detectedOn) ||
        !isHttps(image)) continue;
    const match = /^([a-z0-9]+(?:-[a-z0-9]+)*)-(20\d{2})$/.exec(editionId);
    if (!match || !Object.hasOwn(posterSources, match[1])) continue;
    const profile = posterSources[match[1] as keyof typeof posterSources];
    const url = new URL(image);
    if (source !== profile.source || url.host !== profile.imageHost || url.hash ||
        !/\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname)) continue;
    if (match[1] === 'resurrection-fest' && !new RegExp(`/RF${match[2].slice(2)}[-_]Cartel[-_]Logos[-_]v\\d+[-_]`, 'i').test(url.pathname)) continue;
    const previous = byId.get(editionId);
    if (!previous || previous.detectedOn <= detectedOn) byId.set(editionId, { editionId, source, image, detectedOn });
  }
  return byId;
}

export const getInitialFestivalPosters = () => readFestivalPosters(storage.getJson(posterCacheKey, []));

export async function fetchFestivalCatalog(signal: AbortSignal, onPosters?: (posters: Map<string, WatchedFestivalPoster>) => void,
  onResurrection?: (watch: ResurrectionLineupWatch | undefined) => void,
  onNews?: (news: Map<string, OfficialFestivalNews>) => void, onTimetable?: (value:unknown) => void): Promise<CatalogEntry[]> {
  const response = await fetch(feedUrl, { signal, cache: 'no-cache' });
  if (!response.ok) throw new Error('No se pudo consultar el catálogo.');
  const payload = await response.json();
  const feed = readFestivalCatalog(payload);
  if (!feed) throw new Error('El catálogo no es válido.');
  const editions = mergeCatalogs(getInitialFestivalCatalog(), feed);
  const wacken2027 = editions.find(entry => entry.id === 'wacken-open-air-2027');
  storage.setJson(cacheKey, { version: 1, editions: editions.filter(entry => entry !== wacken2027), ...(wacken2027 && { wacken2027 }) });
  const posters = getInitialFestivalPosters();
  for (const [id, poster] of readFestivalPosters(payload.posters)) {
    const previous = posters.get(id);
    if (!previous || (previous.detectedOn <= poster.detectedOn &&
      resurrectionPosterRevision(previous.image) <= resurrectionPosterRevision(poster.image))) posters.set(id, poster);
  }
  if (posters.size) storage.setJson(posterCacheKey, [...posters.values()]);
  if (!signal.aborted) {
    onPosters?.(posters);
    const resurrection = cacheResurrectionWatch(payload.resurrectionLineup);
    onResurrection?.(resurrection);
    const news = cacheFestivalNews(payload.news, editions);
    onNews?.(news);
    if (payload.timetable) onTimetable?.(payload.timetable);
  }
  return editions;
}

export function catalogEdition(entry: CatalogEntry): FestivalEdition {
  return {
    config: {
      festivalId: entry.festivalId, edicionId: entry.id, festivalName: entry.name, visibleName: entry.name,
      year: entry.announcementYear ?? Number(entry.startDate.slice(0, 4)), startDate: entry.startDate, endDate: entry.endDate,
      location: formatPlaceParts([entry.venue, entry.locality, entry.region || entry.country]),
      timezone: entry.timezone, logo: '', cartel: '', mapa: '', dayStartHour: 0, dayEndHour: 0, aftermovieUrl: '',
    },
    days: [], stages: [], noticias: [],
  };
}
