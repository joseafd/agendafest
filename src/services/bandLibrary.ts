import { hasEnded } from '../utils/editionDates';
import { isArtistPlaceholder } from '../data/artistIdentity.mjs';
import type { Act, FestivalEdition } from '../data/festivalData';
import type { BandProfileData } from '../components/BandProfile';
import type { ArtistDirectory, ArtistRecord } from './artistDirectory';
import { applyArtistProfile } from './artistDirectory';
import { announcedProfile } from './announcedBandProfiles';
import { bandReferenceKey, savedArtistId } from './bandFollowing';
import type { BandReference, FollowedBand } from './bandFollowing';
import { getCatalogArtists, readCatalogArtistProfile } from './festivalCatalog';
import type { CatalogArtistProfile, CatalogEntry, CatalogProgramme } from './festivalCatalog';
import { getResurrectionArtists } from './resurrectionLineup';
import type { ResurrectionLineupWatch } from './resurrectionLineup';
import { getCatalogArtistPhoto } from '../data/catalogArtistPhotos';
import { getOfficialFestivalPhoto } from '../data/officialFestivalPhotos';
import { scheduledPhotos } from '../utils/artistArtwork';
import { artistCountries, artistInitial, artistSearchKey, bandFilterKey, profileGenreLabels } from '../utils/artistLabels';

type Profile = BandProfileData & { fallbackImageUrl?: string };
export interface BandAppearance {
  reference: BandReference;
  config: FestivalEdition['config'];
  upcoming: boolean;
  detectedOn?: string;
  programme?: CatalogProgramme;
  show?: { day: string; start: string; end: string; stage: string };
}
export interface LibraryBand {
  id: string;
  reference: BandReference;
  artistId?: string;
  name: string;
  aliases: Set<string>;
  profile: Profile;
  cover: Profile;
  appearances: BandAppearance[];
  savedAt?: number;
}

const identityKey = (id: string) => JSON.stringify(['artist', id]);
const dayOrder = (a: BandAppearance, b: BandAppearance) => Number(b.upcoming) - Number(a.upcoming) ||
  (a.upcoming ? 1 : -1) * a.config.startDate.localeCompare(b.config.startDate) ||
  (a.show?.day ?? a.programme?.date ?? '').localeCompare(b.show?.day ?? b.programme?.date ?? '') || (a.show?.start ?? '').localeCompare(b.show?.start ?? '');

export function buildBandLibrary({ editions, catalog, resurrectionWatch, roadburn, directory, saved, today, discover }: {
  editions: readonly FestivalEdition[];
  catalog: readonly CatalogEntry[];
  resurrectionWatch?: ResurrectionLineupWatch;
  roadburn: readonly { title: string; url: string }[];
  directory: ArtistDirectory;
  saved: readonly FollowedBand[];
  today: string;
  discover: boolean;
}): LibraryBand[] {
  const cards = new Map<string, LibraryBand>();
  const byReference = new Map<string, LibraryBand>();
  const configs = new Map(editions.map(({ config }) => [config.edicionId, config]));

  function add(reference: BandReference, artist: ArtistRecord | undefined, makeProfiles: () => [Profile, Profile], appearance?: BandAppearance) {
    if (isArtistPlaceholder(reference.name)) return;
    const key = bandReferenceKey(reference);
    if (!key || (appearance && byReference.has(key))) return;
    const id = artist ? identityKey(artist.id) : key;
    const [profile, cover] = makeProfiles();
    let card = cards.get(id);
    if (!card) {
      card = { id, reference, artistId: artist?.id, name: profile.displayName ?? reference.name, aliases: new Set(), profile, cover, appearances: [] };
      cards.set(id, card);
    } else {
      card.profile = { ...profile, ...card.profile };
      if (!card.profile.imageUrl) card.profile.imageUrl = profile.imageUrl;
      if (!card.cover.imageUrl) {
        card.cover.imageUrl = cover.imageUrl;
        card.cover.fallbackImageUrl = cover.fallbackImageUrl;
      }
      if (!card.cover.logoUrl) card.cover.logoUrl = cover.logoUrl;
    }
    card.aliases.add(reference.name);
    if (artist?.name) card.aliases.add(artist.name);
    if (appearance) card.appearances.push(appearance);
    byReference.set(key, card);
  }

  function addAnnouncement(editionId: string, name: string, url: string, input?: CatalogArtistProfile, detectedOn?: string, programme?: CatalogProgramme) {
    const config = configs.get(editionId);
    if (!config) return;
    const reference: BandReference = { kind: 'announced', editionId, name, url };
    const official = readCatalogArtistProfile(input, url);
    const artist = directory.findAnnounced(name, url, official.spotifyUrl);
    add(reference, artist, () => {
      const photo = getOfficialFestivalPhoto(name, url)?.image;
      const thumbnail = getCatalogArtistPhoto(editionId, { name, url });
      const tiny = thumbnail ? `./images/artist-thumbnails/${thumbnail.file}` : photo;
      return [announcedProfile(official, artist, photo) ?? {}, announcedProfile(official, artist, tiny, true) ?? {}];
    }, { reference, config, upcoming: !hasEnded(config, today), detectedOn, programme });
  }

  const resuDates = new Map(resurrectionWatch?.changes.filter(change => change.kind === 'addition')
    .map(change => [JSON.stringify([change.artist, change.source]), change.detectedOn]));
  for (const artist of getResurrectionArtists(resurrectionWatch)) addAnnouncement('resurrection-fest-2027', artist.name, artist.source,
    undefined, resuDates.get(JSON.stringify([artist.name, artist.source])));
  for (const artist of roadburn) addAnnouncement('roadburn-2027', artist.title, artist.url);
  for (const entry of catalog) {
    const dates = new Map(entry.lineupWatch?.updates.flatMap(batch => batch.urls.map(url => [url, batch.detectedOn] as const)));
    for (const artist of getCatalogArtists(entry) ?? []) addAnnouncement(entry.id, artist.name, artist.url, artist.profile, dates.get(artist.url), artist.programme);
  }
  for (const { config, days } of editions) {
    for (const day of days ?? []) for (const act of day.acts) {
      const reference: BandReference = { kind: 'scheduled', editionId: config.edicionId, name: act.band, actId: act.id };
      const artist = directory.findScheduled(act.band, act.bio?.spotifyUrl, config.edicionId, act.id);
      add(reference, artist, () => scheduledProfiles(act, artist), { reference, config, upcoming: !hasEnded(config, today),
        show: { day: day.id, start: act.start, end: act.end, stage: act.stage } });
    }
  }
  if (discover) for (const artist of directory.all) {
    if (!cards.has(identityKey(artist.id))) {
      add({ kind: 'directory', editionId: '', name: artist.name, artistId: artist.id }, artist, () => {
        const profile = applyArtistProfile({}, artist, true);
        return [profile, profile];
      });
    }
  }
  for (const entry of saved) {
    if (isArtistPlaceholder(entry.reference.name)) continue;
    const refKey = bandReferenceKey(entry.reference);
    const artistId = savedArtistId(entry, directory);
    const artist = artistId ? directory.findById(artistId) : undefined;
    const id = artistId ? identityKey(artistId) : refKey;
    let card = byReference.get(refKey) ?? cards.get(id);
    if (!card) {
      const profile = artist ? applyArtistProfile({}, artist, true) : {};
      card = { id, reference: entry.reference, artistId, name: profile.displayName ?? artist?.name ?? entry.reference.name,
        aliases: new Set([entry.reference.name]), profile, cover: profile, appearances: [] };
      cards.set(id, card);
    }
    card.savedAt = Math.max(card.savedAt ?? 0, entry.savedAt);
  }
  for (const card of cards.values()) {
    const datedEditions = new Set(card.appearances.filter(item => item.show).map(item => item.config.edicionId));
    card.appearances = card.appearances.filter(item => item.show || !datedEditions.has(item.config.edicionId)).sort(dayOrder);
  }
  return [...cards.values()];
}

function scheduledProfiles(act: Act, artist?: ArtistRecord): [Profile, Profile] {
  const fallback: Profile = { ...act.bio };
  const profile = artist ? applyArtistProfile(fallback, artist) : fallback;
  const [imageUrl, fallbackImageUrl] = scheduledPhotos(act, artist, profile.imageUrl);
  const artwork = { ...profile, imageUrl, fallbackImageUrl };
  return [artwork, artwork];
}

export const bandGenres = (band: LibraryBand) => profileGenreLabels(band.profile.genre);
export const upcomingAppearance = (band: LibraryBand) => band.appearances.find(appearance => appearance.upcoming);
export const unknownBandFilter = '__af_unknown';

export const bandCountries = (band: LibraryBand) => artistCountries(band.profile.country);

export interface BandFilters {
  query: string; initial: string; upcoming: boolean; festival: string[]; country: string[]; genre: string[];
}

export function filterLibraryBand(band: LibraryBand, filters: BandFilters) {
  const query = artistSearchKey(filters.query);
  if (filters.initial && artistInitial(band.name) !== filters.initial) return false;
  if (query && ![band.name, ...band.aliases].some(alias => artistSearchKey(alias).includes(query))) return false;
  const countries = bandCountries(band).map(country => country.key);
  if (filters.country.length && !(countries.length ? countries : [unknownBandFilter]).some(key => filters.country.includes(key))) return false;
  const genres = bandGenres(band).map(bandFilterKey);
  if (filters.genre.length && !(genres.length ? genres : [unknownBandFilter]).some(key => filters.genre.includes(key))) return false;
  return !(filters.upcoming || filters.festival.length) ||
    band.appearances.some(appearance => appearance.upcoming && (!filters.festival.length || filters.festival.includes(appearance.config.festivalId)));
}

export function recentBandAppearance(band: LibraryBand, today: string) {
  const from = Date.parse(today + 'T00:00:00Z') - 30 * 86_400_000;
  return band.appearances.filter(appearance => appearance.upcoming && appearance.detectedOn &&
    appearance.detectedOn <= today && Date.parse(appearance.detectedOn) >= from)
    .sort((a, b) => (b.detectedOn ?? '').localeCompare(a.detectedOn ?? ''))[0] as BandAppearance | undefined;
}
