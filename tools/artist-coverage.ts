import { announcedArtistKey, spotifyArtistId } from '../src/data/artistIdentity.mjs';
import { getOfficialFestivalPhoto } from '../src/data/officialFestivalPhotos';
import { indexArtistDirectory } from '../src/services/artistDirectory';
import type { ArtistRecord } from '../src/services/artistDirectory';
import { announcedProfile } from '../src/services/announcedBandProfiles';
import { readCatalogArtistProfile } from '../src/services/festivalCatalog';
import { artistCountries, genreLabels } from '../src/utils/artistLabels';
import type { CatalogArtistProfile } from '../src/services/festivalCatalog';

const fields = ['genre', 'country', 'imageUrl', 'logoUrl', 'description', 'officialWebsite', 'spotifyUrl',
  'youtubeUrl', 'instagramUrl', 'facebookUrl', 'tiktokUrl', 'xUrl', 'bandcampUrl'] as const;
type Field = typeof fields[number];
type Appearance = { edition: string; name: string; url: string; profile?: CatalogArtistProfile };
type TextFact = { value: string; paragraph: number; rule: string };
type Narrative = { facts: Partial<Record<'country' | 'genre' | 'formedYear', TextFact>>; description?: string };
type Observation = { url: string; state: string; profile?: CatalogArtistProfile; conflicts?: string[]; narrative?: Narrative };
type Directory = { artists: ArtistRecord[]; redirects?: Record<string, string> };

function available(field: Field, value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim() || value === '124') return false;
  if (!field.endsWith('Url') && field !== 'officialWebsite') return true;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password;
  } catch { return false; }
}

// Compare the same country and genre equivalences used by AgendaFest; never truncate for verification.
function equivalentText(field: Field, current: string | undefined, candidate: string): boolean {
  if (!current) return false;
  const keys = (value: string) => field === 'country' ? artistCountries(value).map(item => item.key) :
    field === 'genre' ? genreLabels(value) : [value];
  const a = [...new Set(keys(current))].sort(), b = [...new Set(keys(candidate))].sort();
  return a.length > 0 && JSON.stringify(a) === JSON.stringify(b);
}

export function reviewArtistCoverage(appearances: Appearance[], raw: Directory, observations: Observation[], reviewedOn: string) {
  const directory = indexArtistDirectory(raw.artists, raw.redirects);
  const owners = new Map<string, Set<string>>();
  for (const artist of raw.artists) for (const source of artist.sources) {
    const key = announcedArtistKey(source.name, source.url);
    if (!key) continue;
    if (!owners.has(key)) owners.set(key, new Set());
    owners.get(key)!.add(artist.id);
  }
  const observationMap = new Map<string, Observation>();
  for (const item of observations) {
    if (observationMap.has(item.url)) throw new Error('Observación duplicada');
    observationMap.set(item.url, item);
  }
  const candidates = new Map<string, Set<string>>();
  for (const a of appearances.filter(a => a.edition === 'copenhell-2027')) {
    const observation = observationMap.get(a.url);
    const profile = readCatalogArtistProfile(observation?.state === 'read' ? observation.profile : {}, a.url);
    const original = readCatalogArtistProfile(a.profile, a.url);
    for (const source of [original, profile]) for (const [field, value] of Object.entries(source)) {
      if (!['spotifyUrl', 'instagramUrl', 'facebookUrl', 'tiktokUrl', 'xUrl', 'bandcampUrl'].includes(field)) continue;
      const key = JSON.stringify([field, value.toLowerCase()]);
      if (!candidates.has(key)) candidates.set(key, new Set());
      candidates.get(key)!.add(a.url);
    }
  }
  const editions: Record<string, { appearances: number; ambiguous: number; fields: Record<string, { available: number; missing: number; protectedMissing: number }> }> = {};
  const observationsReviewed: { edition: string; name: string; url: string; reviewedOn: string; state: string }[] = [];
  const proposals: { edition: string; name: string; url: string; reviewedOn: string; field: Field; value?: string; status: string; narrative?: Narrative }[] = [];
  for (const a of appearances) {
    const official = readCatalogArtistProfile(a.profile, a.url);
    const record = directory.findAnnounced(a.name, a.url, official.spotifyUrl);
    const ambiguous = (owners.get(announcedArtistKey(a.name, a.url))?.size ?? 0) > 1 ||
      !!(record?.verifiedSpotify && official.spotifyUrl && record.verifiedSpotify !== spotifyArtistId(official.spotifyUrl));
    const photo = getOfficialFestivalPhoto(a.name, a.url)?.image;
    const profile = announcedProfile(official, record, photo);
    const stats = editions[a.edition] ??= { appearances: 0, ambiguous: 0, fields: Object.fromEntries(fields.map(f => [f, { available: 0, missing: 0, protectedMissing: 0 }])) };
    stats.appearances++;
    if (ambiguous) stats.ambiguous++;
    const observation = a.edition === 'copenhell-2027' ? observationMap.get(a.url) : undefined;
    const fresh = readCatalogArtistProfile(observation?.state === 'read' ? observation.profile : {}, a.url);
    const wouldMatch = directory.findAnnounced(a.name, a.url, fresh.spotifyUrl || official.spotifyUrl);
    const identityConflict = ambiguous || wouldMatch?.id !== record?.id ||
      !!(fresh.spotifyUrl && (record?.verifiedSpotify && record.verifiedSpotify !== spotifyArtistId(fresh.spotifyUrl) ||
        official.spotifyUrl && official.spotifyUrl !== fresh.spotifyUrl)) ||
      !!observation?.conflicts?.includes('spotifyUrl');
    if (observation) observationsReviewed.push({ edition: a.edition, name: a.name, url: a.url, reviewedOn, state: observation.state });
    const narrative = observation?.state === 'read' ? observation.narrative : undefined;
    // A biography is derived from the same extracted facts, never from arbitrary source prose.
    const narrativeConflict = (['country', 'genre'] as const).some(field => {
      const proposed = narrative?.facts[field]?.value;
      const current = profile?.[field];
      return !!proposed && (record?.fields[field] === null ||
        (!!record?.locked.includes(field) && !available(field, current)) ||
        (available(field, current) && !equivalentText(field, current, proposed)));
    });
    for (const field of fields) {
      const locked = record?.locked.includes(field) || record?.fields[field] === null;
      const effective = profile?.[field];
      if (available(field, effective)) stats.fields[field].available++;
      else if (locked) stats.fields[field].protectedMissing++;
      else stats.fields[field].missing++;
      if (observation?.state !== 'read') continue;
      const textValue = field === 'description' ? narrative?.description :
        field === 'country' || field === 'genre' ? narrative?.facts[field]?.value : undefined;
      if (textValue && (field === 'description' || !fresh[field as keyof CatalogArtistProfile])) {
        let status: string;
        if (locked) status = 'protected';
        else if (identityConflict || observation.conflicts?.includes(field) || (field === 'description' && narrativeConflict)) status = 'conflict';
        else if (available(field, effective)) status = equivalentText(field, effective, textValue) ? 'already-available' : 'retained-existing';
        else if (field !== 'description' && official[field as keyof CatalogArtistProfile]) status = 'retained-existing';
        else status = 'candidate-review';
        proposals.push({ edition: a.edition, name: a.name, url: a.url, reviewedOn, field, value: textValue, status, narrative });
        continue;
      }
      if (field === 'description') continue;
      const value = fresh[field as keyof CatalogArtistProfile];
      const conflict = observation.conflicts?.includes(field);
      if (!value && !conflict) continue;
      let status: string;
      if (locked) status = 'protected';
      else if (identityConflict || conflict || (value && (candidates.get(JSON.stringify([field, value.toLowerCase()]))?.size ?? 0) > 1)) status = 'conflict';
      else if (available(field, effective)) status = effective === value ? 'already-available' : 'retained-existing';
      else if (official[field as keyof CatalogArtistProfile]) status = 'retained-existing';
      else {
        const simulated = announcedProfile({ ...official, [field]: value }, record, photo);
        status = available(field, simulated?.[field]) && simulated?.[field] === value ? 'candidate' : 'not-effective';
      }
      proposals.push({ edition: a.edition, name: a.name, url: a.url, reviewedOn, field, ...(value && { value }), status });
    }
  }
  return { mode: 'proposal-only', reviewedOn, appearances: appearances.length, editions, observations: observationsReviewed, proposals };
}
