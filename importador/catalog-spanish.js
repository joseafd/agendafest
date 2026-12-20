const { createHash } = require('node:crypto');
const { isPosterResponse } = require('./catalog-posters');

// Reviewed against the organisers' 2027 posters, 20 December 2026.
// A graphical change must be reviewed before changing any assignments.
const reviewedOn = '2026-12-20';
const z = {
  id: 'z-live', name: 'Z! Live', source: 'https://zliverock.com/',
  lineup: 'https://zliverock.com/artistas/', posterPage: 'https://zliverock.com/',
  image: 'https://zliverock.com/wp-content/uploads/escenarios_zlive_1350_1080-1.jpg',
  hash: 'd3cf6781d9a93cbcdb6f560cc9d37d99256087b095bec1f74b0114277c21b13f',
  startDate: '2027-06-17', endDate: '2027-06-19', locality: 'Zamora', region: 'Zamora', venue: 'IFEZA',
  locationEvidence: 'https://my.weezevent.com/z-live-2027',
  groups: [
    ['2027-06-17', 'Silver Stage', 'Arch Enemy|Nestor|Conception|Bloodhunter|Ironwill'],
    ['2027-06-17', 'Copper Stage', 'Virgin Steele|Grave Digger|Gama Bomb|Daeria|Lecks Inc.'],
    ['2027-06-18', 'Silver Stage', 'Amon Amarth|Stratovarius|Battlebeast|Korpiklaani|Mr Weather'],
    ['2027-06-18', 'Copper Stage', 'Sôber|Yoth Iria|Vendetta FM|An Endless Path|Klanghor'],
    ['2027-06-19', 'Silver Stage', 'Edguy|Symphony X|The Night Flight Orchestra|Trollfest|Sobredosis'],
    ['2027-06-19', 'Copper Stage', 'Leize|Primordial|K-OS|Almost Dead|Astray Valley'],
  ],
};
const leyendas = {
  id: 'leyendas-del-rock', name: 'Leyendas del Rock', source: 'https://www.leyendasdelrockfestival.com/',
  lineup: 'https://www.leyendasdelrockfestival.com/line-up/',
  posterPage: 'https://www.leyendasdelrockfestival.com/line-up/',
  image: 'https://www.leyendasdelrockfestival.com/wp-content/uploads/2026/11/Leyendas-Final-Poster-819x1024.png',
  hash: '38c167e664e50c94be8fd492101ec073e871c2d2ef98aac349f273bf3638f621',
  startDate: '2027-08-11', endDate: '2027-08-14', locality: 'Villena', region: 'Alicante', venue: 'Polideportivo Municipal',
  locationEvidence: 'https://www.leyendasdelrockfestival.com/cartel-completo-leyendas-del-rock-2027/',
  // The main section of the poster does not give the individual main-stage names.
  groups: [
    ['2027-08-11', '', 'Mercyful Fate|Halestorm|Saltatio Mortis|Shadow of Intent|Celtian|Gutalax|Asomvel|Opera Magna'],
    ['2027-08-11', 'New Rock Stage', 'PeelingFlesh|Stormkeep|Fractvls|Rainover|The Fall of Atlantis|Vendetta FM|Finnway'],
    ['2027-08-12', '', 'Knocked Loose|Beast in Black|Skillet|DevilDriver|Gloryhammer|Atreyu|Vindicta|El Altar del Holocausto'],
    ['2027-08-12', 'New Rock Stage', 'Jero Ramiro|Left to Suffer|Dalriada|Bloodhunter|Fuet!|Zenobia|Elizabeth Amoedo'],
    ['2027-08-13', '', 'Architects|Alestorm|Angelus Apatrida|Doro|Dethklok|Tierra Santa|Leo Jiménez|Party Cannon'],
    ['2027-08-13', 'New Rock Stage', 'Ars Amandi|Roses of Thieves|False Reality|Glasya|Against the Waves|Reino de Hades|Khelleden'],
    ['2027-08-14', '', 'Saxon|Wind Rose|Amaranthe|Therion|Make Them Suffer|Blue Medusa|Twilight Force|Prom Kinks'],
    ['2027-08-14', 'New Rock Stage', 'Oceans Ate Alaska|Revnoir|V.B.O.|Astray Valley|Radity|Kinnia|DRKX DJ Set'],
  ],
};
const profiles = { 'zliverock.com': z, 'leyendasdelrockfestival.com': leyendas };
const inputs = Object.values(profiles).map(profile => profile.source);
class PosterReviewRequired extends Error {}
const review = () => { throw new PosterReviewRequired('El cartel o listado oficial ha cambiado; revisar la distribución antes de actualizar. Se conserva el último registro válido.'); };
const assignments = profile => profile.groups.flatMap(([date, stage, names]) => names.split('|').map(name => ({
  name, programme: { date, ...(stage && { stage }), updatedOn: reviewedOn },
})));

async function readSpanishEdition(profile, home, getPage, download) {
  const page = profile.posterPage === profile.source ? home : await getPage(profile.posterPage);
  if (!/\b2027\b/.test(home('title').text()) || !page('img').toArray().some(node =>
    ['src', 'data-src', 'data-lazy-src'].some(attr => page(node).attr(attr) === profile.image))) review();
  const response = await download(profile.image, 6 * 1024 * 1024, 0, new URL(profile.image).origin);
  if (!isPosterResponse(response) || createHash('sha256').update(response.body).digest('hex') !== profile.hash) review();
  const artists = assignments(profile);
  const edition = {
    id: profile.id + '-2027', festivalId: profile.id, name: profile.name,
    startDate: profile.startDate, endDate: profile.endDate, locality: profile.locality,
    venue: profile.venue, country: 'ES', region: profile.region, timezone: 'Europe/Madrid', genres: ['metal', 'rock'],
    source: profile.source, lineup: profile.lineup,
    evidence: { dates: profile.posterPage, location: profile.locationEvidence, region: profile.locationEvidence, genres: profile.source },
  };
  if (profile === z) {
    const roster = await getPage(profile.lineup);
    if (!/\b2027\b/.test(roster('title').text())) review();
    const urls = new Map();
    const seen = new Set();
    roster('a[rel="bookmark"]').each((_, node) => {
      const name = (roster(node).attr('title') || '').replace(/^Más info /, '').trim();
      const url = roster(node).attr('href');
      if (!name || !/^https:\/\/zliverock\.com\/artistas\/[a-z0-9-]+\/$/.test(url || '') ||
          urls.has(name) || seen.has(url)) review();
      urls.set(name, url); seen.add(url);
    });
    if (urls.size !== artists.length || artists.some(artist => !urls.has(artist.name))) review();
    edition.lineupWatch = { artists: artists.map(artist => ({ ...artist, url: urls.get(artist.name) })), updates: [] };
  } else {
    edition.posterLineup = { source: profile.lineup, reviewedOn, artists };
  }
  return edition;
}

module.exports = { profiles, inputs, PosterReviewRequired, readSpanishEdition };
