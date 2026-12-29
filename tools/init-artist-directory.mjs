// One-time migration. Exclusive creation prevents re-running it over Studio edits.
import { createHash } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { agendaFestData } from '../src/data/festivalData.ts';
import { getArtistSocialLinks } from '../src/data/artistSocialLinks.ts';
import { announcedArtistKey, artistFields, isArtistPlaceholder, canonicalArtistSource, normalizeArtistName, scheduledArtistKey, spotifyArtistId } from '../src/data/artistIdentity.mjs';

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const reviewed = read('../src/data/announcedBandLinks.json');
const resu = read('../src/data/resurrection2027Lineup.json');
const artists = new Map();
const bySpotify = new Map();
const idFor = key => 'af-' + createHash('sha256').update(key).digest('hex').slice(0, 20);
const pack = profile => Object.fromEntries(Object.keys(artistFields).filter(field => typeof profile[field] === 'string' && profile[field].trim() && !(field === 'tiktokUrl' && profile[field].trim() === '124'))
  .map(field => [field, profile[field]]));

for (const edition of Object.values(agendaFestData)) for (const day of edition.days) for (const act of day.acts) {
  if (isArtistPlaceholder(act.band)) continue;
  const key = scheduledArtistKey(act.band, act.bio?.spotifyUrl, edition.config.edicionId, act.id);
  const spotifyId = spotifyArtistId(act.bio?.spotifyUrl);
  const fields = pack({ ...act.bio, ...getArtistSocialLinks(act.band) });
  let artist = artists.get(key);
  if (!artist) {
    artist = { id: idFor(key), name: act.band, scheduled: [key], sources: [], fields, locked: [] };
    artists.set(key, artist);
    if (spotifyId) bySpotify.set(spotifyId, [...(bySpotify.get(spotifyId) ?? []), artist]);
  } else {
    artist.fields = { ...fields, ...artist.fields };
  }
}

function addReviewedSource(name, url, pointer, spotifyId, video) {
  const matches = bySpotify.get(pointer) ?? [];
  if (matches.length !== 1) throw Error(`Identidad de migración ambigua: ${name}`);
  const artist = matches[0];
  artist.sources.push({ name, url });
  if (spotifyId) {
    artist.verifiedSpotify = spotifyId;
    artist.fields.spotifyUrl = `https://open.spotify.com/artist/${spotifyId}`;
    if (!artist.locked.includes('spotifyUrl')) artist.locked.push('spotifyUrl');
    if (spotifyId !== pointer) {
      artist.fields.imageUrl = null;
      if (!artist.locked.includes('imageUrl')) artist.locked.push('imageUrl');
    }
  }
  if (video) {
    artist.fields.youtubeUrl = `https://www.youtube.com/watch?v=${video}`;
    if (!artist.locked.includes('youtubeUrl')) artist.locked.push('youtubeUrl');
  }
}

for (const [url, link] of Object.entries(reviewed)) addReviewedSource(link.name, url, link.libraryArtist, link.spotifyArtist, link.video);
for (const [name, id] of [['CALVA LOUISE', '02nZLQtQ4vL5iHyp6atBrh'], ['HELLOWEEN – 40TH ANNIVERSARY SHOW', '4pQN0GB0fNEEOfQCaWotsY']]) {
  addReviewedSource(name, resu.source, id, id);
}

for (const [name, url, fields] of [
  ['16 HORSEPOWER', 'https://hellfest.fr/artiste/16-horsepower', { country: 'Estados Unidos', genre: 'Country alternativo, folk gótico',
    description: 'El grupo de David Eugene Edwards mezcla la tradición del folk estadounidense con country oscuro, rock y una marcada intensidad vocal.', youtubeUrl: 'https://www.youtube.com/watch?v=f-vpAn15-vE' }],
  ['Antropoceno', 'https://roadburn.com/band/antropoceno', { country: 'Brasil', genre: 'Música experimental',
    description: 'Proyecto brasileño que combina música pesada y experimental con tradiciones locales. Su disco No Ritmo da Terra es una puerta de entrada a su sonido.', youtubeUrl: 'https://www.youtube.com/watch?v=7dXZ86U5hd8' }],
  ['Emma Ruth Rundle', 'https://roadburn.com/band/emmaruthrundle', { genre: 'Rock alternativo',
    description: 'Compositora y guitarrista que cruza pasajes acústicos e íntimos con arreglos de rock de mayor intensidad. Además de su carrera en solitario, formó parte de Marriages.',
    officialWebsite: 'https://www.emmaruthrundle.com/', youtubeUrl: 'https://www.youtube.com/watch?v=jTfCvMEG8e4' }],
  ['EVANESCENCE', resu.source, { country: 'Estados Unidos', genre: 'Rock alternativo, metal alternativo',
    description: 'Banda liderada por Amy Lee que combina guitarras pesadas, arreglos de piano y melodías vocales. Fallen, su primer álbum de estudio, incluye Bring Me to Life y My Immortal.',
    officialWebsite: 'https://www.evanescence.com/' }],
]) {
  const key = announcedArtistKey(name, url);
  artists.set(key, { id: idFor(key), name, scheduled: [], sources: [{ name, url }], fields, locked: Object.keys(fields) });
}

const target = new URL('../src/data/artistProfiles.json', import.meta.url);
const encode = () => JSON.stringify({ version: 1, artists: [...artists.values()]
  .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)) }, null, 2) + '\n';
const base = encode();
if (process.argv.includes('--include-announced')) {
  if (readFileSync(target, 'utf8') !== base) throw new Error('El directorio inicial cambió, no se sobrescribe.');
  const known = new Map([...artists.values()].flatMap(artist => artist.sources.map(source => [announcedArtistKey(source.name, source.url), artist])));
  const verified = new Map([...artists.values()].filter(artist => artist.verifiedSpotify).map(artist => [artist.verifiedSpotify, artist]));
  const prefixes = ['https://hellfest.fr/artiste/', 'https://www.graspop.be/en/bands/', 'https://roadburn.com/band/'];
  const raw = 'https://raw.githubusercontent.com/joseafd/agendafest/refs/heads/';
  const readFeed = async (path) => {
    const response = await fetch(raw + path, { signal: AbortSignal.timeout(8000), redirect: 'error' });
    if (!response.ok) throw new Error('Catálogo público no disponible.');
    return response.json();
  };
  const [catalog, roadburn] = await Promise.all([readFeed('festival-catalog-state/festival-catalog.json'), readFeed('roadburn-monitor-state/roadburn-2027.json')]);
  if (catalog.version !== 1 || roadburn.version !== 1 || roadburn.edition !== 'roadburn-2027') throw new Error('Catálogo público incompatible.');
  const allowedFields = ['country','genre','spotifyUrl','youtubeUrl','officialWebsite','instagramUrl','facebookUrl','tiktokUrl','xUrl','bandcampUrl'];
  const rows = [...catalog.editions.filter(edition => ['hellfest-2027', 'graspop-metal-meeting-2027'].includes(edition.id))
    .flatMap(edition => edition.lineupWatch?.artists ?? []),
    ...roadburn.artists.map(artist => ({ name: artist.title, url: artist.url })),
    ...resu.artists.map(name => ({ name, url: resu.source })),
  ];
  for (const { name, url: fullUrl, profile } of rows) {
    if (isArtistPlaceholder(name)) continue;
    const url = canonicalArtistSource(fullUrl);
    if (!url || typeof name !== 'string' || name.trim().length === 0 || name.length > 150 ||
        (fullUrl !== resu.source && !prefixes.some(prefix => url.startsWith(prefix) && /^[^/]+$/.test(url.slice(prefix.length))))) continue;
    const key = announcedArtistKey(name, url);
    if (known.has(key)) continue;
    const match = verified.get(spotifyArtistId(profile?.spotifyUrl));
    const artist = match && normalizeArtistName(match.name) === normalizeArtistName(name) ? match : {
      id: idFor(key), name, scheduled: [], sources: [], locked: [], fields: Object.fromEntries(allowedFields
        .filter(field => typeof profile?.[field] === 'string' && profile[field].length <= artistFields[field][1] &&
          (!field.endsWith('Url') || /^https:\/\//.test(profile[field])))
        .map(field => [field, profile[field]])),
    };
    artist.sources.push({ name, url });
    artists.set(key, artist);
    known.set(key, artist);
  }
  // A verified join may have introduced a second map entry for the same object.
  for (const [key, artist] of artists) if (key !== artist.scheduled[0] && artist.scheduled.length) artists.delete(key);
  if (readFileSync(target, 'utf8') !== base) throw new Error('Hubo una edición concurrente, no se sobrescribe.');
  const next = new URL('./artistProfiles.init.tmp', target);
  writeFileSync(next, encode(), { flag: 'wx' });
  renameSync(next, target);
  console.log(`Vinculadas ${known.size} apariciones de los cuatro festivales de prueba.`);
} else {
  writeFileSync(target, base, { flag: 'wx' });
}
console.log(`Inicializadas ${artists.size} fichas con identificador propio.`);
