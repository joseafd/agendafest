// Pilot only. The reviewed poster is the authority for assignments; a changed
// image or inconclusive official edition announcement must stop the review.
const { createHash } = require('node:crypto');
const { isPosterResponse } = require('./catalog-posters');
const { rockImperium: reviewed } = require('../src/data/testPilots2027.json');
const { rockImperium: profiles } = require('../src/data/testPilots2027Profiles.json');

const source = 'https://www.rockimperiumfestival.es/es/';
const announcement = source + 'rock-imperium-festival-2027-cierra-su-cartel-y-anuncia-la-distribucion-por-dias/';
// Official poster bytes downloaded on 2026-12-27 and visually checked against the reviewed archive.
const reviewedHash = '38b778e61314c02809181c91127b6dc6d69cba8708ebbdca85be921e16131762';

// Reviewed exceptions, not name matches. Both appearances were compared on the
// cited official sources: distinctive album titles (Manson), the same two
// musicians (Overkill), or the band's own dated tour listing (Helloween).
// Require the original directory ID and its previously accredited Spotify ID.
const corroborated = {
  'Marilyn Manson': { artistId: 'af-bb27c7d7af28c62c5403', spotifyId: '2VYQTNDsvvKN9wmU5W7xpj', prior: 'https://www.graspop.be/en/bands/marilyn-manson', witness: 'https://www.rockimperiumfestival.es/en/bandas/marilyn-manson-2/', reason: 'Coinciden los álbumes Antichrist Superstar, Mechanical Animals y Holy Wood.' },
  Igorrr: { artistId: 'af-da22cea2aafa96348cff', spotifyId: '2p2uE4i92Dn4DkThfoKIB9', prior: 'https://www.graspop.be/en/bands/igorrr', witness: 'https://www.rockimperiumfestival.es/es/bandas/igorrr/', extra: 'https://igorrr.com/', website: 'https://igorrr.com/', reason: 'Coinciden el músico Gautier Serre y Spirituality & Distortion con su web oficial.' },
  Cryptopsy: { artistId: 'af-402496cf9e4e7d658634', spotifyId: '29PgYwTelpNl6370XLqFtN', prior: 'https://hellfest.fr/artiste/cryptopsy', witness: 'https://www.rockimperiumfestival.es/es/bandas/cryptopsy/', extra: 'https://www.season-of-mist.com/bands/cryptopsy/', reason: 'Coinciden el batería Flo Mounier y An Insatiable Violence con el sello; Hellfest confirma origen y género.' },
  Overkill: { artistId: 'af-eb22854d5479ae52d5b1', spotifyId: '0NmYchKQ8JIR9QHYJA0FRe', prior: 'https://hellfest.fr/artiste/overkill', witness: 'https://www.rockimperiumfestival.es/es/bandas/overkill/', reason: 'Coinciden Bobby Ellsworth y D. D. Verni.' },
  'Calva Louise': { artistId: 'af-2eed203f2c57cf7c5836', spotifyId: '02nZLQtQ4vL5iHyp6atBrh', prior: 'https://www.graspop.be/en/bands/calva-louise', witness: 'https://www.rockimperiumfestival.es/en/bandas/calva-louise-2/', extra: 'https://calvalouise.myshopify.com/pages/bio', website: 'https://calvalouise.com/', reason: 'Coinciden Jess Allanic, Alizon, Ben Parker y Edge of the Abyss con la biografía oficial.' },
  Helloween: { artistId: 'af-021f7035ef58ff64da1e', spotifyId: '4pQN0GB0fNEEOfQCaWotsY', prior: 'https://www.graspop.be/en/bands/helloween', witness: 'https://www.helloween.org/', reason: 'La web oficial de la banda confirma el 4 de julio de 2027 en Rock Imperium.', website: 'https://www.helloween.org/' },
};

function reviewedIdentity(edition, appearance, directory) {
  if (!edition.reviewOnly || edition.id !== 'rock-imperium-2027' || edition.posterLineup?.source !== reviewed.poster) return;
  const proof = Object.hasOwn(corroborated, appearance.name) && corroborated[appearance.name];
  if (!proof || appearance.url && appearance.url !== reviewed.poster || !reviewed.artists.some(row => row.name === appearance.name && row.date === appearance.programme?.date)) return;
  const owners = directory.filter(row => row.verifiedSpotify === proof.spotifyId);
  if (owners.length !== 1 || owners[0].id !== proof.artistId || !owners[0].sources?.some(row => row.url === proof.prior) ||
      (proof.website && owners[0].fields?.officialWebsite !== proof.website)) return;
  return proof;
}

function isRockImperiumReviewUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.search &&
      /^(www\.)?rockimperiumfestival\.es$/.test(url.hostname) && /^\/(?:es(?:\/artistas)?\/?)?$/.test(url.pathname);
  } catch { return false; }
}

function verifyReviewedPoster(response, expected = reviewedHash) {
  return isPosterResponse(response) && createHash('sha256').update(response.body).digest('hex') === expected;
}

async function reviewRockImperium({ getPage, download, expectedHash = reviewedHash }) {
  const home = await getPage(source);
  const article = await getPage(announcement);
  const text = article('body').text().replace(/\s+/g, ' ');
  if (!/\b2027\b/.test(home('title').text()) || !/Rock Imperium Festival 2027/i.test(text) ||
      !/\b1\s+al\s+4\s+de\s+julio\b/i.test(text) || !/Parque El Batel de Cartagena/i.test(text) || !/cartel completo/i.test(text)) {
    throw new Error('Rock Imperium: el anuncio oficial no confirma la edición de 2027 y sus fechas.');
  }
  const poster = await download(reviewed.poster, 6 * 1024 * 1024, 0, new URL(reviewed.poster).origin);
  if (!verifyReviewedPoster(poster, expectedHash)) {
    const observed = isPosterResponse(poster) ? ` SHA-256 observado: ${createHash('sha256').update(poster.body).digest('hex')}.` : ' Respuesta de imagen no válida.';
    throw new Error('Rock Imperium: el cartel oficial no coincide byte a byte con la copia original revisada. Es necesario contrastar su distribución; no se ha creado ninguna ficha.' + observed);
  }
  const byName = new Map(profiles.filter(record => record.url === reviewed.poster).map(record => [record.name, record]));
  const artists = reviewed.artists.map(artist => {
    const record = byName.get(artist.name);
    const userSpotify = artist.name === 'Órbita Kadáver';
    return { name: artist.name, ...(artist.name === 'Erik Grönwall' && { spotifyAliases: ['GRÖNWALL'] }), ...(record && { profile: { ...record.profile }, biographySource: record.evidence?.[0] }),
      ...(userSpotify && { userSpotify: true, profile: { ...record?.profile,
        spotifyUrl: 'https://open.spotify.com/artist/6JGo4i8m9MBDkSChwssEHJ', instagramUrl: 'https://www.instagram.com/orbitakadaver',
        description: 'ÓRBITA KADÁVER surgió en España en 2025 y se mueve entre el death rock y el punk rock. En Spotify figura como ORBITA KADAVER.' },
        biographyEvidence: 'Aportación del usuario (27/12/2026); género y país: ficha del festival.' }),
      programme: { date: artist.date, updatedOn: reviewed.reviewedOn } };
  });
  return { home, edition: { id: 'rock-imperium-2027', festivalId: 'rock-imperium', name: 'Rock Imperium Festival',
    startDate: '2027-07-01', endDate: '2027-07-04', locality: 'Cartagena', venue: 'Parque El Batel', country: 'ES', region: 'Murcia', timezone: 'Europe/Madrid', genres: ['metal', 'rock'],
    source, lineup: reviewed.source, reviewOnly: true, evidence: { dates: announcement, location: announcement, genres: announcement },
    posterLineup: { source: reviewed.poster, reviewedOn: reviewed.reviewedOn, artists } } };
}

module.exports = { source, announcement, reviewedHash, isRockImperiumReviewUrl, verifyReviewedPoster, reviewRockImperium, reviewedIdentity };
