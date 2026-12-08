import type { BandProfileData } from '../components/BandProfile';
import type { Act } from '../data/festivalData';
import links from '../data/announcedBandLinks.json';
import resurrection from '../data/resurrection2027Lineup.json';
import { readCatalogArtistProfile } from './festivalCatalog';
import type { CatalogArtistProfile } from './festivalCatalog';

interface ReviewedReference {
  name: string;
  libraryArtist: string;
  spotifyArtist?: string;
  video?: string;
}

const byOfficialPage: Readonly<Record<string, ReviewedReference>> = links;
const resurrectionReferences: ReviewedReference[] = [
  { name: 'CALVA LOUISE', libraryArtist: '02nZLQtQ4vL5iHyp6atBrh', spotifyArtist: '02nZLQtQ4vL5iHyp6atBrh' },
  { name: 'HELLOWEEN – 40TH ANNIVERSARY SHOW', libraryArtist: '4pQN0GB0fNEEOfQCaWotsY', spotifyArtist: '4pQN0GB0fNEEOfQCaWotsY' },
];

const reviewedOriginals = new Map<string, { name: string; profile: BandProfileData }>([
  ['https://hellfest.fr/artiste/16-horsepower', { name: '16 HORSEPOWER', profile: {
    country: 'Estados Unidos', genre: 'Country alternativo, folk gótico',
    description: 'El grupo de David Eugene Edwards mezcla la tradición del folk estadounidense con country oscuro, rock y una marcada intensidad vocal.',
    youtubeUrl: 'https://www.youtube.com/watch?v=f-vpAn15-vE',
  } }],
  ['https://roadburn.com/band/antropoceno', { name: 'Antropoceno', profile: {
    country: 'Brasil', genre: 'Música experimental',
    description: 'Proyecto brasileño que combina música pesada y experimental con tradiciones locales. Su disco No Ritmo da Terra es una puerta de entrada a su sonido.',
    youtubeUrl: 'https://www.youtube.com/watch?v=7dXZ86U5hd8',
  } }],
  ['https://roadburn.com/band/emmaruthrundle', { name: 'Emma Ruth Rundle', profile: {
    genre: 'Rock alternativo',
    description: 'Compositora y guitarrista que cruza pasajes acústicos e íntimos con arreglos de rock de mayor intensidad. Además de su carrera en solitario, formó parte de Marriages.',
    officialWebsite: 'https://www.emmaruthrundle.com/', youtubeUrl: 'https://www.youtube.com/watch?v=jTfCvMEG8e4',
  } }],
]);

const evanescence: BandProfileData = {
  country: 'Estados Unidos', genre: 'Rock alternativo, metal alternativo',
  description: 'Banda liderada por Amy Lee que combina guitarras pesadas, arreglos de piano y melodías vocales. Fallen, su primer álbum de estudio, incluye Bring Me to Life y My Immortal.',
  officialWebsite: 'https://www.evanescence.com/',
};
const normalize = (name: string) => name.normalize('NFKC').trim().toLowerCase();

function getSpotifyId(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.origin === 'https://open.spotify.com') return /^\/artist\/([A-Za-z0-9]{22})\/?$/.exec(url.pathname)?.[1];
  } catch {
    return undefined;
  }
}

function isSpotifyImage(value?: string) {
  try {
    return /(^|\.)(scdn\.co|spotifycdn\.com|spotify\.com)$/i.test(new URL(value ?? '').hostname);
  } catch {
    return false;
  }
}

let libraryPromise: Promise<Map<string, BandProfileData>> | undefined;
const getLibrary = () => libraryPromise ??= Promise.all([
  import('../data/festivalData'), import('../data/artistSocialLinks'),
]).then(([{ agendaFestData }, { getArtistSocialLinks }]) => {
  const choices = new Map<string, Act>();
  for (const edition of Object.values(agendaFestData)) for (const day of edition.days) for (const act of day.acts) {
    const id = getSpotifyId(act.bio?.spotifyUrl);
    if (id && (!choices.has(id) || (!choices.get(id)?.bio?.description && act.bio?.description))) choices.set(id, act);
  }
  const library = new Map<string, BandProfileData>();
  for (const [id, act] of choices) {
    const { title, description, country, genre, imageUrl, youtubeUrl, instagramUrl, facebookUrl } = act.bio!;
    library.set(id, { title, description, country, genre, imageUrl, youtubeUrl, instagramUrl, facebookUrl, ...getArtistSocialLinks(act.band) });
  }
  return library;
});

async function resolveReviewedProfile(name: string, officialUrl: string): Promise<BandProfileData | undefined> {
  const canonicalUrl = officialUrl.replace(/\/$/, '');
  const original = reviewedOriginals.get(canonicalUrl);
  if (original && normalize(original.name) === normalize(name)) return original.profile;
  if (officialUrl === resurrection.source && normalize(name) === 'evanescence') return evanescence;
  // A similar or identical band name is not enough: only a reviewed official page/announcement can select a profile.
  const reference = officialUrl === resurrection.source
    ? resurrectionReferences.find(item => normalize(item.name) === normalize(name))
    : byOfficialPage[canonicalUrl];
  if (!reference || normalize(reference.name) !== normalize(name)) return;
  const profile = (await getLibrary()).get(reference.libraryArtist);
  if (!profile) return;
  const sameSpotifyArtist = reference.spotifyArtist === reference.libraryArtist;
  return {
    ...profile,
    imageUrl: (reference.spotifyArtist && !sameSpotifyArtist) || (!sameSpotifyArtist && isSpotifyImage(profile.imageUrl))
      ? undefined
      : profile.imageUrl,
    spotifyUrl: reference.spotifyArtist ? `https://open.spotify.com/artist/${reference.spotifyArtist}` : undefined,
    youtubeUrl: reference.video ? `https://www.youtube.com/watch?v=${reference.video}` : profile.youtubeUrl,
  };
}

export async function resolveAnnouncedBandProfile(name: string, officialUrl: string, official?: CatalogArtistProfile): Promise<BandProfileData | undefined> {
  const reviewed = await resolveReviewedProfile(name, officialUrl);
  const candidate = readCatalogArtistProfile(official);
  if (reviewed?.spotifyUrl && candidate.spotifyUrl && reviewed.spotifyUrl !== candidate.spotifyUrl) return reviewed;
  if (!Object.keys(candidate).length) return reviewed;
  const profile: BandProfileData = { ...candidate };
  for (const [field, value] of Object.entries(reviewed ?? {})) {
    if (value) profile[field as keyof BandProfileData] = value;
  }
  return profile;
}
