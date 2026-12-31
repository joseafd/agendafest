import { currentActId } from '../data/scheduledActAliases';
import { isArtistPlaceholder } from '../data/artistIdentity.mjs';
import { announcedAgendaKey, agendaSelectionKey, decodeAnnouncedAgenda } from './agendaSelections';
import { bandReferenceKey, followedBandsKey, parseFollowedBands, savedArtistId } from './bandFollowing';
import type { ArtistDirectory } from './artistDirectory';
import { preferredFestivalKey } from './festivalFollowing';
import { personalKey, type PersonalItem } from './personalSync';
import { durableSnapshot } from './storage';

const festivals = 'af_followed_festivals';
const editions = 'af_explicit_followed_editions';
const legacy = 'af_followed_editions';
const allowed = new Set([festivals, editions, legacy, preferredFestivalKey, followedBandsKey, announcedAgendaKey]);
const scheduled = /^af_(.+)_favorites$/;

function list(raw: string | undefined, key: string): string[] {
  const values: unknown = raw === undefined ? [] : JSON.parse(raw);
  if (!Array.isArray(values) || !values.every(id => typeof id === 'string' && id.trim())) {
    throw Error('Invalid selection: ' + key);
  }
  return values;
}

// Explicit preview only. Never change the existing keys or infer ownership of this device.
export function previewPersonalImport(festivalByEdition: ReadonlyMap<string, string>, directory?: ArtistDirectory) {
  const raw = durableSnapshot(key => allowed.has(key) || scheduled.test(key));
  const result = new Map<string, PersonalItem>();
  const add = (item: PersonalItem) => result.set(personalKey(item), item);
  const review: string[] = [];
  const previous = list(raw[legacy], legacy);
  const followed = raw[festivals] === undefined
    ? previous.flatMap(id => {
        const festival = festivalByEdition.get(id);
        if (!festival) review.push(id);
        return festival ? [festival] : [];
      })
    : list(raw[festivals], festivals);
  for (const id of followed) add({ kind: 'festival', id });
  for (const id of raw[editions] === undefined ? previous : list(raw[editions], editions)) {
    add({ kind: 'edition', id });
  }
  if (raw[preferredFestivalKey]) add({ kind: 'preferred', id: raw[preferredFestivalKey] });

  const bands = parseFollowedBands(raw[followedBandsKey] ?? null);
  const input: unknown = JSON.parse(raw[followedBandsKey] ?? '[]');
  if (!Array.isArray(input) || input.length !== bands.length) throw Error('Invalid followed bands');
  for (const band of bands) {
    const artist = directory && savedArtistId(band, directory);
    const id = artist ? JSON.stringify(['artist', artist]) : bandReferenceKey(band.reference);
    if (isArtistPlaceholder(band.reference.name)) review.push(id);
    else add({ kind: 'band', id });
  }

  const announced = decodeAnnouncedAgenda(raw[announcedAgendaKey] ?? null);
  if (!announced) throw Error('Invalid announced agenda');
  const excluded = new Set<string>();
  for (const item of announced) {
    const edition = item.editionId;
    const ref: PersonalItem = item.link
      ? { kind: 'act', edition, id: currentActId(edition, item.link.actId) }
      : { kind: 'announcement', edition, id: agendaSelectionKey(item) };
    if (item.cancelled || item.link?.suspended || isArtistPlaceholder(item.name)) {
      excluded.add(personalKey(ref));
      review.push(agendaSelectionKey(item));
    } else add(ref);
  }
  for (const [key, value] of Object.entries(raw)) {
    const edition = scheduled.exec(key)?.[1];
    if (!edition) continue;
    for (const id of list(value, key)) add({ kind: 'act', edition, id: currentActId(edition, id) });
  }
  for (const key of excluded) result.delete(key);
  return { items: [...result.values()], raw, review };
}
