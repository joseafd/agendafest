// Cross-check the 2027 announcements with the public concerts list. This
// rehearsal deliberately does not register a source or write a catalog.
const { load } = require('./html-reader');
const { secureDownload } = require('./scraper');
const { mergeLineup } = require('./catalog-lineup');

const { origin, urls, concertsUrl, readWackenDates, readAnnouncement, readConcertSource, readConcerts, corroboratedName } = require('./catalog-wacken');

async function replayWacken(getPage, getJson) {
  const [tickets, bands, basePage, mainPage, villagePage] = await Promise.all(Object.values(urls).map(url => getPage(url)));
  const { title: dateLabel } = readWackenDates(tickets);
  const baseline = readAnnouncement(basePage);
  const additions = readAnnouncement(mainPage);
  const village = readAnnouncement(villagePage);
  if (baseline?.kind !== 'baseline' || additions?.kind !== 'additions' || village?.kind !== 'wackinger' ||
      baseline.date >= additions.date || additions.date >= village.date) throw new Error('No se pudieron leer por separado los tres anuncios de 2027.');

  const { source, pageEventId } = readConcertSource(bands);
  const { artists, dataEventId, detailLinkYears } = readConcerts(await getJson(source));
  const lookup = group => group.names.map(name => corroboratedName(artists, name));
  const previous = lookup(baseline);
  const main = lookup(additions);
  const separate = lookup(village);
  const cohortUrls = new Set([...previous, ...main, ...separate].map(artist => artist.url));
  if (cohortUrls.size !== previous.length + main.length + separate.length) throw new Error('Una ficha aparece en más de un bloque de esta prueba; hay que revisar su clasificación.');
  const beginning = mergeLineup(undefined, previous, baseline.date);
  const snapshot = [...previous, ...main];
  const newer = mergeLineup(beginning.registry, snapshot, additions.date);
  const repeated = mergeLineup(newer.registry, snapshot, additions.date);
  if (beginning.additions || newer.additions !== main.length || repeated.additions || repeated.registry !== newer.registry) {
    throw new Error('La comparación no reproduce una sola alta por artista nuevo.');
  }
  return {
    edition: 'wacken-open-air-2027', dates: dateLabel, baseline: previous.length, additions: newer.additions,
    replayTotal: newer.registry.artists.length, duplicatesOnRepeat: repeated.additions, separateWackinger: separate.length,
    publicConcerts: artists.size, withoutCohortInThisCheck: [...artists.values()].filter(item => !cohortUrls.has(item.url)).map(item => item.name),
    pageEventId, dataEventId, detailLinkYears, profileExample: main[0],
    evidence: { ...urls, concerts: source },
  };
}

if (require.main === module) {
  const download = async (url, mime) => {
    const response = await secureDownload(url, 4 * 1024 * 1024, 0, origin);
    if (response.statusCode !== 200 || !mime.test(response.contentType)) throw new Error(`Respuesta de Wacken no utilizable: ${url}`);
    return response.body.toString('utf8');
  };
  replayWacken(async url => load(await download(url, /^text\/html\b/i)), async url => JSON.parse(await download(url, /^application\/json\b/i)))
    .then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { urls, concertsUrl, readAnnouncement, replayWacken };
