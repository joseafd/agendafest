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
  const byName = new Map(profiles.filter(record => record.url === reviewed.poster).map(record => [record.name, record.profile]));
  const artists = reviewed.artists.map(artist => ({ name: artist.name, ...(byName.has(artist.name) && { profile: byName.get(artist.name) }),
    programme: { date: artist.date, updatedOn: reviewed.reviewedOn } }));
  return { home, edition: { id: 'rock-imperium-2027', festivalId: 'rock-imperium', name: 'Rock Imperium Festival',
    startDate: '2027-07-01', endDate: '2027-07-04', locality: 'Cartagena', venue: 'Parque El Batel', country: 'ES', region: 'Murcia', timezone: 'Europe/Madrid', genres: ['metal', 'rock'],
    source, lineup: reviewed.source, reviewOnly: true, evidence: { dates: announcement, location: announcement, genres: announcement },
    posterLineup: { source: reviewed.poster, reviewedOn: reviewed.reviewedOn, artists } } };
}

module.exports = { source, announcement, reviewedHash, isRockImperiumReviewUrl, verifyReviewedPoster, reviewRockImperium };
