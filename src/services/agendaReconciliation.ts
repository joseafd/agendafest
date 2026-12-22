import type { Act, FestivalEdition } from '../data/festivalData';
import { getActStartTime, getActEndTime } from './favoriteReminders';
import type { ArtistDirectory, ArtistRecord } from './artistDirectory';
import type { AgendaSelection, ScheduledLink } from './agendaSelections';
import { announcedArtistKey, normalizeArtistName, scheduledArtistKey, spotifyArtistId } from '../data/artistIdentity.mjs';

export interface AgendaCandidate {
  act: Act;
  day: string;
  verified: boolean;
}

export function linkFor(candidate: AgendaCandidate, manual = false): ScheduledLink {
  const { act, day } = candidate;
  return { actId: act.id, day, band: act.band, stage: act.stage, start: act.start, end: act.end, manual };
}

const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export function validScheduledAct(act: Act): boolean {
  return !!act.id && !!act.band && !!act.stage && clock.test(act.start) && clock.test(act.end)
    && Number.isFinite(act.startMinutes) && Number.isFinite(act.endMinutes) && act.endMinutes > act.startMinutes;
}

type Claims = Map<string, ArtistRecord[]>;
const claims = new WeakMap<ArtistDirectory, { sources: Claims; scheduled: Claims; spotify: Claims }>();
function claimIndex(directory: ArtistDirectory) {
  const cached = claims.get(directory);
  if (cached) return cached;
  const index = { sources: new Map<string, ArtistRecord[]>(), scheduled: new Map<string, ArtistRecord[]>(), spotify: new Map<string, ArtistRecord[]>() };
  const append = (map: Claims, key: string, record: ArtistRecord) => {
    if (!key) return;
    const records = map.get(key) ?? [];
    if (!records.includes(record)) map.set(key, [...records, record]);
  };
  for (const record of directory.all) {
    for (const source of record.sources) append(index.sources, announcedArtistKey(source.name, source.url), record);
    for (const key of record.scheduled) append(index.scheduled, key, record);
    if (record.verifiedSpotify) append(index.spotify, record.verifiedSpotify, record);
  }
  claims.set(directory, index);
  return index;
}

export function validVenueAct(act: Act, day: string, edition: FestivalEdition) {
  return validScheduledAct(act) && day >= edition.config.startDate && day <= edition.config.endDate &&
    Number.isFinite(getActStartTime(act, edition.config.dayEndHour, edition.config.timezone, day).getTime()) &&
    Number.isFinite(getActEndTime(act, edition.config.dayEndHour, edition.config.timezone, day).getTime());
}

// Only an exact source claim and an exact act claim (or corroborated Spotify
// identity) support an automatic link. A matching name is a manual suggestion.
export function findAgendaCandidates(selection: AgendaSelection, edition: FestivalEdition, directory: ArtistDirectory): AgendaCandidate[] {
  if (selection.editionId !== edition.config.edicionId || selection.cancelled) return [];
  const key = announcedArtistKey(selection.name, selection.url);
  const index = claimIndex(directory);
  const owners = index.sources.get(key) ?? [];
  const owner = owners.length === 1 ? owners[0] : undefined;
  const aliases = new Set([selection.name, ...(owner ? [owner.name, owner.fields.displayName ?? '', ...owner.sources.map(source => source.name)] : [])].map(normalizeArtistName).filter(Boolean));
  const result: AgendaCandidate[] = [];
  const counts = new Map<string, number>();
  for (const day of edition.days) for (const act of day.acts) counts.set(act.id, (counts.get(act.id) ?? 0) + 1);
  for (const day of edition.days) for (const act of day.acts) {
    if (counts.get(act.id) !== 1 || !validVenueAct(act, day.id, edition)) continue;
    const exactKey = scheduledArtistKey(act.band, undefined, selection.editionId, act.id);
    const exactOwners = index.scheduled.get(exactKey) ?? [];
    const spotify = spotifyArtistId(act.bio?.spotifyUrl);
    const spotifyOwners = spotify ? index.spotify.get(spotify) ?? [] : [];
    const matchingAlias = aliases.has(normalizeArtistName(act.band));
    const verified = !!owner && (exactOwners.length === 1 && exactOwners[0].id === owner.id ||
      !exactOwners.length && matchingAlias && spotifyOwners.length === 1 && spotifyOwners[0].id === owner.id);
    // A conflicting exact identity is not a candidate, even with the same name.
    const contradicted = !!owner && (exactOwners.some(record => record.id !== owner.id) ||
      spotifyOwners.some(record => record.id !== owner.id));
    if (!contradicted && (verified || matchingAlias)) result.push({ act, day: day.id, verified });
  }
  return result.sort((a, b) => a.day.localeCompare(b.day) || a.act.startMinutes - b.act.startMinutes || a.act.id.localeCompare(b.act.id));
}
