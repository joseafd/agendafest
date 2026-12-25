// Reproduce dos anuncios históricos sin tocar el catálogo ni la publicación.
const { load } = require('./html-reader');
const { secureDownload } = require('./scraper');
const { mergeLineup } = require('./catalog-lineup');

const { origin, year, urls, readAnnouncement, readProgram, matchArtists } = require('./catalog-copenhell');

async function replayCopenhell(getPage) {
  const [base, update, winter, artists, home] = await Promise.all(
    [urls.baseline, urls.additions, urls.winter, urls.program, urls.home].map(getPage));
  const baseline = readAnnouncement(base);
  const news = readAnnouncement(update);
  if (baseline?.kind !== 'baseline' || news?.kind !== 'additions' || baseline.date >= news.date ||
      readAnnouncement(winter)?.kind !== 'different-event') throw new Error('No se pudieron confirmar los dos anuncios y la exclusión del evento de invierno.');

  const program = readProgram(artists, home);
  const reference = mergeLineup(undefined, matchArtists(program, baseline.artists), baseline.date);
  const observed = [...new Map([...reference.registry.artists, ...matchArtists(program, news.artists, true)].map(artist => [artist.url, artist])).values()];
  const next = mergeLineup(reference.registry, observed, news.date);
  const repeated = mergeLineup(next.registry, observed, news.date);
  if (reference.additions !== 0 || next.additions !== news.artists.length || repeated.additions !== 0 || repeated.registry !== next.registry) {
    throw new Error('La comparación no reproduce una sola alta por banda nueva.');
  }
  return {
    edition: `copenhell-${year}`, baseline: reference.registry.artists.length, additions: next.additions,
    total: next.registry.artists.length, duplicatesOnRepeat: repeated.additions, winterAccepted: false,
    otherProgramEntries: program.size - next.registry.artists.length,
    evidence: { baseline: { url: urls.baseline, date: baseline.date }, additions: { url: urls.additions, date: news.date }, program: urls.program },
  };
}

if (require.main === module) {
  replayCopenhell(async url => {
    const response = await secureDownload(url, 2 * 1024 * 1024, 0, origin);
    if (response.statusCode !== 200 || !/^text\/html\b/i.test(response.contentType)) throw new Error(`Respuesta de Copenhell no utilizable: ${url}`);
    return load(response.body.toString('utf8'));
  }).then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { urls, readAnnouncement, replayCopenhell };
