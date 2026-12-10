import type { Act, FestivalEdition } from '../data/festivalData';
import type { BandProfileData } from '../components/BandProfile';
import type { ArtistDirectory, ArtistRecord } from './artistDirectory';
import { applyArtistProfile } from './artistDirectory';
import { announcedProfile } from './announcedBandProfiles';
import { bandReferenceKey, savedArtistId } from './bandFollowing';
import type { BandReference, FollowedBand } from './bandFollowing';
import { readCatalogArtistProfile } from './festivalCatalog';
import type { CatalogArtistProfile, CatalogEntry } from './festivalCatalog';
import { getResurrectionArtists } from './resurrectionLineup';
import type { ResurrectionLineupWatch } from './resurrectionLineup';
import { getCatalogArtistPhoto } from '../data/catalogArtistPhotos';
import { getOfficialFestivalPhoto } from '../data/officialFestivalPhotos';
import { scheduledPhotos } from '../utils/artistArtwork';

type Profile = BandProfileData & { fallbackImageUrl?: string };
export interface BandAppearance {
  reference: BandReference;
  config: FestivalEdition['config'];
  upcoming: boolean;
  detectedOn?: string;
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
  (a.show?.day ?? '').localeCompare(b.show?.day ?? '') || (a.show?.start ?? '').localeCompare(b.show?.start ?? '');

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

  function addAnnouncement(editionId: string, name: string, url: string, input?: CatalogArtistProfile, detectedOn?: string) {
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
    }, { reference, config, upcoming: config.endDate >= today, detectedOn });
  }

  const resuDates = new Map(resurrectionWatch?.changes.filter(change => change.kind === 'addition')
    .map(change => [JSON.stringify([change.artist, change.source]), change.detectedOn]));
  for (const artist of getResurrectionArtists(resurrectionWatch)) addAnnouncement('resurrection-fest-2027', artist.name, artist.source,
    undefined, resuDates.get(JSON.stringify([artist.name, artist.source])));
  for (const artist of roadburn) addAnnouncement('roadburn-2027', artist.title, artist.url);
  for (const entry of catalog) {
    const dates = new Map(entry.lineupWatch?.updates.flatMap(batch => batch.urls.map(url => [url, batch.detectedOn] as const)));
    for (const artist of entry.lineupWatch?.artists ?? []) addAnnouncement(entry.id, artist.name, artist.url, artist.profile, dates.get(artist.url));
  }
  for (const { config, days } of editions) {
    for (const day of days ?? []) for (const act of day.acts) {
      const reference: BandReference = { kind: 'scheduled', editionId: config.edicionId, name: act.band, actId: act.id };
      const artist = directory.findScheduled(act.band, act.bio?.spotifyUrl, config.edicionId, act.id);
      add(reference, artist, () => scheduledProfiles(act, artist), { reference, config, upcoming: config.endDate >= today,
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

export const bandFilterKey = (value: string) => value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
const splitLabels = (value?: string) => value?.split(/[,;|]|\s+\/\s+/).map(item => item.trim()).filter(Boolean) ?? [];
export const bandGenres = (band: LibraryBand) => splitLabels(band.profile.genre);
export const upcomingAppearance = (band: LibraryBand) => band.appearances.find(appearance => appearance.upcoming);
export const unknownBandFilter = '__af_unknown';

const countryCodes = 'AR AT AU BA BE BG BR CA CH CL CN CO CZ DE DK ES FI FO FR GB GR HR HU ID IE IL IN IS IT JP KR LT LU LV MX NL NO NZ PE PL PT RO RS RU SE SI SK TR UA US ZA'.split(' ');
const locales = ['es', 'en', 'fr'] as const;
const countryAliases = new Map<string, string>([
  ['eeuu', 'US'], ['ee. uu.', 'US'], ['usa', 'US'], ['uk', 'GB'], ['england', 'GB'],
  ['inglaterra', 'GB'], ['royaume-uni', 'GB'], ['gran bretana', 'GB'], ['republica checa', 'CZ'],
]);
for (const language of locales) {
  const display = new Intl.DisplayNames(language, { type: 'region' });
  for (const code of countryCodes) {
    countryAliases.set(bandFilterKey(display.of(code) ?? code), code);
    countryAliases.set(code.toLowerCase(), code);
  }
}
export const bandCountries = (band: LibraryBand) => splitLabels(band.profile.country).filter(label => !label.includes('�')).map(label => {
  const normalized = bandFilterKey(label);
  const code = countryAliases.get(normalized);
  return { label, code, key: code ? `country:${code}` : normalized };
});

export function filterLibraryBand(band: LibraryBand, filters: { query: string; upcoming: boolean; festival: string; country: string; genre: string }) {
  const query = bandFilterKey(filters.query);
  if (query && ![band.name, ...band.aliases].some(alias => bandFilterKey(alias).includes(query))) return false;
  const countries = bandCountries(band).map(country => country.key);
  if (filters.country && !(countries.length ? countries : [unknownBandFilter]).includes(filters.country)) return false;
  const genres = bandGenres(band).map(bandFilterKey);
  if (filters.genre && !(genres.length ? genres : [unknownBandFilter]).includes(filters.genre)) return false;
  return !(filters.upcoming || filters.festival) ||
    band.appearances.some(appearance => appearance.upcoming && (!filters.festival || filters.festival === appearance.config.festivalId));
}

export function recentBandAppearance(band: LibraryBand, today: string) {
  const from = Date.parse(today + 'T00:00:00Z') - 30 * 86_400_000;
  return band.appearances.filter(appearance => appearance.upcoming && appearance.detectedOn &&
    appearance.detectedOn <= today && Date.parse(appearance.detectedOn) >= from)
    .sort((a, b) => (b.detectedOn ?? '').localeCompare(a.detectedOn ?? ''))[0] as BandAppearance | undefined;
}
