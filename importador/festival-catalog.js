const fs = require('node:fs/promises');
const path = require('node:path');
const { load } = require('./html-reader');
const { secureDownload } = require('./scraper');
const { validateUrl } = require('./security');
const { supportsLineup, readLineup, mergeLineup } = require('./catalog-lineup');
const { enrichArtistProfiles, mergeObservedArtistProfiles } = require('./catalog-artist-profiles');
const { isPosterResponse, refreshPosters } = require('./catalog-posters');
const { refreshResurrection } = require('./catalog-resurrection');
const { refreshFestivalNews, reviewFestivalNews } = require('./catalog-news');
const { urls: copenhellUrls, year: copenhellYear, readEdition: readCopenhellEdition } = require('./catalog-copenhell');
const { urls: wackenUrls, readWackenDates, observeWacken, key: wackenNameKey } = require('./catalog-wacken');

const spanish = require('./catalog-spanish');
const { isRockImperiumReviewUrl, reviewRockImperium } = require('./catalog-rock-imperium-review');
const { reviewOfficialSites } = require('./intake-official-sites');

const baselinePath = path.join(__dirname, '../src/data/festivalCatalogSeed.json');
const maxEntries = 1000;
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const ascii = value => clean(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const slug = value => ascii(value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
class CatalogConflict extends Error {}
const genresFromText = value => {
  const text = ascii(value);
  return [
    [/\bmetal\b/, 'metal'], [/\brock\b/, 'rock'], [/\bpunk\b/, 'punk'],
    [/\bhardcore\b/, 'hardcore'], [/\bjazz\b/, 'jazz'], [/\bblues\b/, 'blues'],
  ].filter(([pattern]) => pattern.test(text)).map(([, name]) => name);
};

// Official localities are read from the venue evidence. These reference entries
// resolve administrative areas by locality, never by artist origin or domain.
const municipalities = {
  'FR:clisson': { region: 'Loire-Atlantique', timezone: 'Europe/Paris', reference: 'https://www.insee.fr/fr/metadonnees/geographie/commune/44043-clisson' },
  'BE:dessel': { region: 'Antwerpen', timezone: 'Europe/Brussels', reference: 'https://www.vlaanderen.be/organisaties/gemeente-dessel' },
  'DK:copenhagen': { region: 'Hovedstaden', timezone: 'Europe/Copenhagen', reference: 'https://commission.europa.eu/system/files/2023-11/styleguide_english_dgt_country_compendium_en.pdf#page=45' },
};

const sources = {
  'hellfest.fr': {
    id: 'hellfest', source: 'https://hellfest.fr/', lineup: 'https://hellfest.fr/lineup',
  },
  'graspop.be': {
    id: 'graspop-metal-meeting', source: 'https://www.graspop.be/en',
    venuePage: 'https://www.graspop.be/en/info/festival-essentials',
    lineup: 'https://www.graspop.be/en/line-up/list',
  },
  'copenhell.dk': { id: 'copenhell', source: copenhellUrls.home, lineup: copenhellUrls.program },
  'wacken.com': { id: 'wacken-open-air', source: wackenUrls.tickets, lineup: wackenUrls.bands },
};
const months = ['jan(?:uary|vier)', 'f(?:e|é)v(?:rier)|february', 'march|mars', 'april|avril', 'may|mai', 'june|juin', 'july|juillet', 'august|août', 'september|septembre', 'october|octobre', 'november|novembre', 'december|décembre'];
const monthPattern = months.map(month => '(?:' + month + ')').join('|');

function sourceProfile(value) {
  const input = clean(value);
  if (!input || input.length > 300) throw new Error('Introduce una URL oficial válida.');
  validateUrl(input);
  const url = new URL(input);
  if (url.protocol !== 'https:' || url.port || url.search) {
    throw new Error('Introduce la URL oficial en HTTPS y sin parámetros.');
  }
  url.hash = '';
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'copenhell.dk' && !['/', '/en', '/front-page', '/en/front-page', '/program', '/en/program'].includes(url.pathname.replace(/\/$/, '') || '/')) {
    throw new Error('Para Copenhell usa la portada o el programa de la edición principal, no la URL de una noticia o un evento paralelo.');
  }
  if (host === 'wacken.com' && !['/', '/en', '/en/tickets-shop/tickets-2027', '/en/line-ups/bands'].includes(url.pathname.replace(/\/$/, '') || '/')) {
    throw new Error('Para Wacken usa la portada, las entradas de 2027 o el listado oficial de conciertos.');
  }
  if (Object.hasOwn(spanish.profiles, host)) return spanish.profiles[host];
  if (Object.hasOwn(sources, host)) return sources[host];
  return { id: 'auto-' + slug(host + url.pathname), source: url.href };
}

function isoDate(year, month, day) {
  const iso = [year, month, day].map((part, i) => String(part).padStart(i ? 2 : 4, '0')).join('-');
  const date = new Date(iso + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new Error('La fuente no confirma fechas de calendario válidas.');
  }
  return iso;
}

function range(start, end) {
  const days = (Date.parse(end) - Date.parse(start)) / 86400000;
  if (!Number.isInteger(days) || days < 0 || days > 30) throw new Error('El intervalo de la edición no es válido.');
  return { startDate: start, endDate: end };
}

function shortRange(first, last, name, year) {
  const month = months.findIndex(part => new RegExp('^(?:' + part + ')$', 'i').test(name)) + 1;
  return range(isoDate(year, month, first), isoDate(year, month, last));
}

async function getPage(url, download, maxSize = 2 * 1024 * 1024) {
  const response = await download(url, maxSize, 0, new URL(url).origin);
  if (response.statusCode !== 200 || !/^(?:text\/html|application\/xhtml\+xml)\b/i.test(response.contentType)) {
    throw new Error(`No se pudo leer una página HTML oficial de esta fuente: ${new URL(url).origin + new URL(url).pathname} (HTTP ${response.statusCode}).`);
  }
  return load(response.body.toString('utf8'));
}

async function getConcertJson(url, download) {
  const response = await download(url, 4 * 1024 * 1024, 0, new URL(url).origin);
  if (response.statusCode !== 200 || !/^application\/json\b/i.test(response.contentType)) {
    throw new Error('Wacken no devolvió un listado de conciertos utilizable.');
  }
  return JSON.parse(response.body.toString('utf8'));
}

function readHellfest($, profile) {
  const description = clean($('meta[property="og:description"]').attr('content'));
  const dates = new RegExp('\\bdu (\\d{1,2}) au (\\d{1,2}) (' + monthPattern + ') (20\\d{2}) à (.{1,70}?) en France\\b', 'i').exec(description);
  if (!dates || !/\bfestival Hellfest\b/i.test(description)) throw new Error('Hellfest no confirma la edición en su portada.');
  const [, first, last, month, year, locality] = dates;
  const title = clean($('title').text());
  const headline = new RegExp('\\b(\\d{1,2})\\s*[-–>]\\s*(\\d{1,2})\\s+(' + monthPattern + ')\\s+(20\\d{2})\\b', 'i').exec(title);
  const period = shortRange(first, last, month, year);
  if (headline) {
    const titlePeriod = shortRange(...headline.slice(1));
    if (titlePeriod.startDate !== period.startDate || titlePeriod.endDate !== period.endDate) {
      throw new CatalogConflict('La portada de Hellfest ofrece fechas contradictorias.');
    }
  }
  return { ...period, name: 'Hellfest', locality, venue: '', country: 'FR', genres: genresFromText(description), evidence: profile.source, genreSource: profile.source };
}

function readGraspop($, home, profile) {
  const pattern = new RegExp('\\bGraspop Metal Meeting (20\\d{2}) takes place from (\\d{1,2}) (?:through|to) (\\d{1,2}) (' + monthPattern + ') in (.{1,100}?), (.{1,70}?) \\(Belgium\\)', 'i');
  const statements = $('main p').toArray().map(node => pattern.exec(clean($(node).text()))).filter(Boolean);
  if (statements.length > 1) throw new CatalogConflict('La ficha práctica de Graspop anuncia más de una fecha de edición.');
  if (!statements.length) throw new Error('La ficha práctica de Graspop no confirma una edición.');
  const [, year, first, last, month, venue, locality] = statements[0];
  return {
    ...shortRange(first, last, month, year), name: 'Graspop Metal Meeting', venue, locality, country: 'BE',
    genres: genresFromText(home('meta[property="og:description"]').attr('content')),
    evidence: profile.venuePage, genreSource: profile.source,
  };
}

function readStructured($, profile) {
  const candidates = [];
  let hasFestivalEvent = false;
  function visit(value) {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== 'object') return;
    if (value['@graph']) visit(value['@graph']);
    const types = [value['@type']].flat().map(type => String(type).split('/').pop());
    if (!types.some(type => type === 'Festival' || type === 'MusicFestival' ||
      (['Event', 'MusicEvent'].includes(type) && /\bfestival\b/i.test(clean(value.name))))) return;
    hasFestivalEvent = true;
    if (/EventCancelled|EventPostponed|EventMovedOnline/i.test(String(value.eventStatus ?? ''))) return;
    const venue = value.location;
    const address = venue?.address;
    const country = clean(address?.addressCountry?.identifier ?? address?.addressCountry?.name ?? address?.addressCountry).toUpperCase();
    const locality = clean(address?.addressLocality);
    const name = clean(value.name).replace(/\s+20\d{2}$/, '');
    const parse = date => {
      const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(clean(date));
      if (!match) throw new Error('La fuente no confirma el inicio y fin de la edición.');
      return isoDate(...match.slice(1));
    };
    if (!name || !locality || !/^[A-Z]{2}$/.test(country) || !value.startDate || !value.endDate) return;
    candidates.push({
      ...range(parse(value.startDate), parse(value.endDate)), name, locality, country, venue: clean(venue.name),
      region: clean(address.addressRegion), genres: genresFromText([value.genre].flat().join(' ')),
      evidence: profile.source, genreSource: profile.source,
    });
  }
  $('script[type="application/ld+json"]').each((_, script) => {
    let value;
    try { value = JSON.parse($(script).text()); } catch { return; }
    visit(value);
  });
  const unique = [...new Map(candidates.map(entry => [JSON.stringify(entry), entry])).values()];
  if (unique.length > 1) throw new CatalogConflict('La fuente anuncia varias ediciones y no identifica una única edición.');
  if (!unique.length) {
    const error = new Error('Studio no confirma automáticamente una edición con fechas y localidad a partir de los datos estructurados de la web.');
    error.noFestivalSchema = !hasFestivalEvent;
    throw error;
  }
  return unique[0];
}

function readCopenhell(home, profile) {
  const { from, to } = readCopenhellEdition(home);
  return {
    ...shortRange(from, to, 'June', copenhellYear), name: 'Copenhell', locality: 'Copenhagen', venue: 'Refshaleøen', country: 'DK',
    genres: genresFromText(home('title').text()), evidence: profile.source, locationEvidence: copenhellUrls.practical,
    genreSource: profile.source,
  };
}

function readWacken(home, profile) {
  const { from, to } = readWackenDates(home);
  const text = clean(home('#page-content').text());
  return {
    ...shortRange(from, to, 'July', '2027'), name: 'Wacken Open Air', locality: 'Wacken', venue: '', country: 'DE',
    region: /\bWacken, Schleswig-Holstein\b/i.test(text) ? 'Schleswig-Holstein' : '', timezone: 'Europe/Berlin',
    genres: /\bmetal\b/i.test(text) ? ['metal'] : [], evidence: profile.source, genreSource: profile.source,
  };
}

async function describeFestival(url, download, { reviewVisible = false } = {}) {
  const profile = sourceProfile(url);
  const home = await getPage(profile.source, download);
  if (Object.values(spanish.profiles).includes(profile)) {
    return { edition: await spanish.readSpanishEdition(profile, home, page => getPage(page, download), download), home };
  }
  let data;
  try { data = profile.id === 'hellfest' ? readHellfest(home, profile)
    : profile.id === 'graspop-metal-meeting' ? readGraspop(await getPage(profile.venuePage, download), home, profile)
    : profile.id === 'copenhell' ? readCopenhell(home, profile)
    : profile.id === 'wacken-open-air' ? readWacken(home, profile) : readStructured(home, profile);
  } catch (error) {
    if (!reviewVisible || !error.noFestivalSchema) throw error;
    const alternative = await require('./catalog-visible-review').reviewVisibleFestival(home, profile, page => getPage(page, download, 4 * 1024 * 1024));
    if (alternative) return alternative;
    throw new Error('Studio no ha podido interpretar automáticamente las fechas y localidad en esta web. No significa que la información no esté publicada.');
  }
  const place = municipalities[data.country + ':' + slug(data.locality)];
  const region = place?.region || data.region || '';
  const timezone = place?.timezone || data.timezone || '';
  if ([data.name, data.locality, data.venue, region].some(value => value.length > 150)) {
    throw new Error('La fuente devolvió campos de catálogo demasiado largos.');
  }
  const edition = {
    id: profile.id + '-' + data.startDate.slice(0, 4), festivalId: profile.id,
    name: data.name, startDate: data.startDate, endDate: data.endDate,
    locality: data.locality, venue: data.venue, country: data.country, region, timezone,
    genres: data.genres, source: profile.source, lineup: profile.lineup || '',
    evidence: { dates: data.evidence, location: data.locationEvidence ?? data.evidence, ...(region && { region: place?.reference || data.evidence }),
      ...(data.genres.length && { genres: data.genreSource }) },
  };
  return { edition, home };
}

async function discoverFestival(url, { download = secureDownload } = {}) {
  return (await describeFestival(url, download)).edition;
}

// Studio only: extend the existing one-URL intake with a photo proposal.
// The published-state workflow deliberately does not call this function.
async function previewFestivalIntake(url, { download = secureDownload, photoReview, identityReview, qualityReview, checkCompleteness = false, today = new Date().toISOString().slice(0, 10) } = {}) {
  sourceProfile(url); // Apply the same URL security checks to the review pilot.
  const { edition, home } = isRockImperiumReviewUrl(url) ? await reviewRockImperium({ download, getPage: page => getPage(page, download) }) : await describeFestival(url, download, { reviewVisible: true });
  if ((!photoReview && !identityReview && !qualityReview && !checkCompleteness) || edition.endDate < today) return { edition };
  const news = checkCompleteness ? await reviewFestivalNews(edition, home, today, page => getPage(page, download)) : undefined;
  let roster = edition.lineupWatch?.artists ?? edition.posterLineup?.artists;
  try {
    if (!roster && supportsLineup(edition.festivalId)) {
      roster = await readLineup(edition, (page, maxSize) => getPage(page, download, maxSize), { home });
      // Reuse the official metadata reader for Spotify links already provided
      // by the artist pages. Never search festival photos in this pass.
      const { registry } = await enrichArtistProfiles(edition, { artists: roster }, roster,
        today, page => getPage(page, download), 20);
      roster = registry.artists;
    }
    if (!roster && edition.festivalId === 'wacken-open-air') {
      const observed = await observeWacken({ tickets: home, today,
        getPage: page => getPage(page, download), getJson: page => getConcertJson(page, download) });
      roster = observed.artists;
    }
  } catch {
    // Keep an already verified roster even if its optional enrichment fails.
  }
  if (roster?.length) {
    const changes = require('../src/data/reviewedLineupChanges.json');
    roster = roster.filter(a => !changes.some(c => c.cancelled && c.editionId === edition.id &&
      c.url === a.url && c.name === a.name));
    if (edition.lineupWatch) edition.lineupWatch.artists = roster;
  }
  if (checkCompleteness && roster?.length) {
    const { reviewBiographies } = require('./intake-biography');
    const { composeIntakeBiographyFallback } = require('./gemini');
    roster = await reviewBiographies(roster, page => getPage(page, download, 1024 * 1024), today, {
      festivalSource: edition.source, getJson: url => getConcertJson(url, download), composeFallback: composeIntakeBiographyFallback,
    });
  }
  const withRoster = artists => edition.posterLineup ? { ...edition, lineupWatch: undefined, posterLineup: { ...edition.posterLineup, artists } } : { ...edition, lineupWatch: { artists } };
  let reviewEdition = roster ? withRoster(roster) : edition;
  let spotifyPhotoReview;
  let identities;
  let officialSiteReview;
  if (photoReview) {
    try {
      if (roster?.length) {
        const sites = await reviewOfficialSites(roster, page => getPage(page, download, 1024 * 1024));
        if (sites.summary.eligible) officialSiteReview = sites.summary;
        spotifyPhotoReview = await photoReview(withRoster(sites.artists), {
          getPage: page => getPage(page, download, 2 * 1024 * 1024),
          photoSources: require('./promotional-photos').photoNetwork(download)
        });
        const accepted = new Map((spotifyPhotoReview?.results ?? []).filter(row => row.websiteEvidence && row.spotifyUrl &&
          ['spotify', 'no-photo'].includes(row.status)).map(row => [JSON.stringify([row.name, row.url]), row]));
        const enriched = sites.artists.map((artist,index) => {
          const row = accepted.get(JSON.stringify([artist.name, artist.url ?? edition.posterLineup?.source]));
          const profile = { ...artist.officialSiteAccounts?.social, ...artist.profile };
          const review = spotifyPhotoReview?.results?.[index];
          if (review?.photoReviewed) {
            delete profile.thumbnailUrl;
            delete profile.imageUrl;
            if (review.fallbackPhoto) profile.imageUrl = review.fallbackPhoto;
          }
          return row ? { ...artist, profile: { ...row.socialProfiles, ...profile, spotifyUrl: row.spotifyUrl }, verifiedWebsiteAccount: row.websiteEvidence, ...(row.socialEvidence && { verifiedSocialAccount: row.socialEvidence }) } : { ...artist, profile };
        });
        reviewEdition = withRoster(enriched);
      } else spotifyPhotoReview = { unavailable: true };
    }
    catch { spotifyPhotoReview = { unavailable: true }; }
  }
  if (identityReview) {
    try { identities = roster?.length ? await identityReview(reviewEdition, { getPage: page => getPage(page, download, 1024 * 1024) }) : { unavailable: true }; }
    catch { identities = { unavailable: true }; }
  }
  let quality;
  if (qualityReview) {
    try { quality = roster?.length ? await qualityReview(reviewEdition, identities, spotifyPhotoReview) : { unavailable: true }; }
    catch { quality = { unavailable: true }; }
  }
  return { edition, ...(checkCompleteness && qualityReview && {
    report:require('./import-report').catalogReport(reviewEdition,quality,spotifyPhotoReview,identities),
  }), ...(photoReview && { spotifyPhotoReview }), ...(officialSiteReview && { officialSiteReview }), ...(identityReview && { identities }), ...(qualityReview && { quality }), ...(checkCompleteness && {
    intakeReview: describeIntakeCoverage(edition, roster, news, spotifyPhotoReview),
  }) };
}

// Coverage of the data obtained in this consultation, not of the entire live
// app/directory. Missing fields are review tasks, never invented values.
function describeIntakeCoverage(edition, roster, news, spotify) {
  const fields = {
    country: artist => artist.profile?.country,
    genre: artist => artist.profile?.genre,
    biography: artist => artist.profile?.description,
    music: artist => artist.profile?.spotifyUrl || artist.profile?.youtubeUrl || artist.profile?.bandcampUrl,
    website: artist => artist.profile?.officialWebsite,
    video: artist => artist.profile?.youtubeUrl,
    day: artist => artist.programme?.date,
    stage: artist => artist.programme?.stage,
  };
  const artists = Array.isArray(roster) ? roster : [];
  const coverage = Object.fromEntries(Object.entries(fields).map(([field, available]) => [field, {
    count: artists.filter(available).length, missing: artists.filter(artist => !available(artist)).map(artist => artist.name),
  }]));
  const photos = Array.isArray(spotify?.results) ? {
    accredited: spotify.results.filter(row => row.status === 'spotify').length,
    candidates: spotify.results.filter(row => row.searchState === 'candidate-photo').length,
    protected: spotify.results.filter(row => row.status === 'protected').length,
    fallback: spotify.results.filter(row => row.fallbackPhoto).length,
    pending: spotify.results.filter(row => row.status === 'deferred' || row.status === 'unavailable' || ['deferred', 'unavailable'].includes(row.searchState)).length,
  } : null;
  return { roster: artists.length || null, coverage, photos, news,
    festival: { dates: !!(edition.startDate && edition.endDate), locality: !!edition.locality, venue: !!edition.venue, genre: !!edition.genres?.length,
      // The URL preview has no generic verified readers for these resources.
      poster: edition.posterLineup ? 'verified' : 'pending', logo: 'pending', tickets: 'pending', aftermovie: 'pending', venueInfo: 'pending', history: 'pending' },
  };
}

async function readCatalog(file) {
  try {
    const value = JSON.parse(await fs.readFile(file, 'utf8'));
    if (value.version !== 1 || !Array.isArray(value.editions) || value.editions.length > maxEntries ||
        !value.editions.every(entry => entry && typeof entry.source === 'string' && typeof entry.id === 'string') ||
        new Set(value.editions.map(entry => entry.id)).size !== value.editions.length) throw new Error('Catálogo no válido.');
    return value;
  } catch (error) {
    if (error.code === 'ENOENT') return { version: 1, editions: [] };
    throw error;
  }
}

function mergeEdition(previous, next, today = new Date().toISOString().slice(0, 10)) {
  const current = previous.editions.find(entry => entry.id === next.id);
  if (next.endDate < today && !current) throw new Error('La fuente apunta a una edición ya finalizada.');
  if (previous.editions.some(entry => entry.festivalId === next.festivalId && entry.startDate.slice(0, 4) > next.startDate.slice(0, 4))) {
    throw new Error('La fuente ha vuelto a una edición anterior. Se conserva el registro.');
  }
  if (current && !['source', 'name', 'startDate', 'endDate', 'locality', 'country', 'region', 'venue'].every(key =>
    !current[key] || !next[key] || ascii(current[key]) === ascii(next[key]))) {
    throw new CatalogConflict('La fuente contradice los datos de la edición registrada. Se conserva el registro.');
  }
  const saved = current ? {
    ...next, name: current.name, region: next.region || current.region, venue: next.venue || current.venue,
    timezone: next.timezone || current.timezone, genres: next.genres.length ? next.genres : current.genres,
    evidence: { ...current.evidence, ...next.evidence },
    ...(current.lineupWatch && { lineupWatch: current.lineupWatch }),
    ...(current.heroClip === true && current.heroClipSource && { heroClip: true, heroClipSource: current.heroClipSource }),
  } : next;
  const editions = [...previous.editions.filter(entry => entry.id !== saved.id), saved].sort((a, b) => a.id.localeCompare(b.id));
  if (editions.length > maxEntries) throw new Error('El catálogo ha alcanzado su capacidad configurada.');
  return { ...previous, editions };
}

async function refreshWackenEdition(previous, next, home, today, download) {
  const { editions: [edition] } = mergeEdition({ editions: previous ? [previous] : [] }, next, today);
  if (edition.endDate < today) return { edition: previous };
  const observed = await observeWacken({ tickets: home, today, previousEventId: previous?.dataEventId,
    getPage: url => getPage(url, download), getJson: url => getConcertJson(url, download) });
  const before = new Map(edition.lineupWatch?.artists.map(artist => [artist.url, artist]));
  for (const artist of observed.artists) {
    const saved = before.get(artist.url);
    if (saved && wackenNameKey(saved.name) !== wackenNameKey(artist.name)) {
      throw new CatalogConflict('Wacken ha cambiado el artista asociado a una ficha; se conserva el último cartel.');
    }
  }
  const { registry: lineup, additions } = mergeLineup(edition.lineupWatch, observed.artists, today);
  const { registry } = mergeObservedArtistProfiles(lineup, observed.artists);
  const village = new Set(observed.artists.filter(artist => artist.area === 'wackinger-village').map(artist => artist.url));
  edition.lineupWatch = { ...registry, artists: registry.artists.map(artist =>
    !artist.area && village.has(artist.url) ? { ...artist, area: 'wackinger-village' } : artist) };
  edition.dataEventId = observed.dataEventId;
  return { edition, observed: observed.artists, stats: { edition: edition.id, artists: registry.artists.length, additions,
    wackinger: edition.lineupWatch.artists.filter(artist => artist.area === 'wackinger-village').length,
    pending: observed.pending, announcementsNeedingReview: observed.announcementsNeedingReview } };
}

const { due, localDay } = require('./watch-window');
async function refreshCatalog({ file, mode = 'daily', now = new Date(), inputs = [], download = secureDownload, today = new Date().toISOString().slice(0, 10), profileBudget = 0, watchPosters = false, watchResurrection = false, watchNews = false } = {}) {
  let state = await readCatalog(file);
  const initial = JSON.stringify(state);
  const shouldCheck = e => due(e, mode, now);
  const known = [...state.editions, ...(state.wacken2027 ? [state.wacken2027] : [])];
  const urls = [...new Set([...known.filter(shouldCheck).map(entry => entry.source), ...inputs])];
  const failures = [];
  const lineups = [];
  const refreshed = new Set();
  const homes = new Map();
  const observations = new Map();
  const previousChanges = new Map(known.map(e => [e.id,e.lineupWatch?.changes]));
  // Consult sources independently without unlimited parallel requests to public sites.
  for (const url of urls) {
    let discovered, home, observed;
    try {
      const knownSpanish = state.editions.find(entry => entry.source === url &&
        Object.values(spanish.profiles).some(profile => profile.id === entry.festivalId));
      if (knownSpanish && knownSpanish.endDate < today) continue;
      ({ edition: discovered, home } = await describeFestival(url, download));
      if (refreshed.has(discovered.id)) continue;
      if (Object.values(spanish.profiles).some(profile => profile.id === discovered.festivalId)) {
        const previous = state.editions.find(item => item.id === discovered.id);
        const next = mergeEdition(state, discovered, today);
        const saved = next.editions.find(item => item.id === discovered.id);
        if (discovered.lineupWatch) {
          const { registry, additions } = mergeLineup(previous?.lineupWatch, discovered.lineupWatch.artists, today);
          observations.set(discovered.id, discovered.lineupWatch.artists);
          saved.lineupWatch = registry;
          lineups.push({ edition: saved.id, artists: registry.artists.length, additions,
            programme: { observed: discovered.lineupWatch.artists.length, retained: registry.artists.filter(a => a.programme).length } });
        } else {
          saved.posterLineup = discovered.posterLineup;
          const count = saved.posterLineup.artists.length;
          lineups.push({ edition: saved.id, artists: count, additions: 0, programme: { observed: count, retained: count } });
        }
        state = next;
        refreshed.add(discovered.id);
        if (watchNews) homes.set(discovered.id, home);
        continue;
      }
      if (discovered.festivalId === 'wacken-open-air') {
        // Keep this roster out of the v1 list: older clients would reject
        // the entire feed if it included official artist URLs with fragments.
        const { edition, stats, observed: fresh } = await refreshWackenEdition(state.wacken2027, discovered, home, today, download);
        if (edition) state.wacken2027 = edition;
        if (stats) lineups.push(stats);
        if (fresh) observations.set(discovered.id, fresh);
        refreshed.add(discovered.id);
        continue;
      }
      if (discovered.festivalId === 'copenhell' && discovered.endDate >= today &&
          !state.editions.some(item => item.id === discovered.id && item.lineupWatch)) {
        // Never publish the first Copenhell record until its roster is verified.
        observed = await readLineup(discovered, (page, maxSize) => getPage(page, download, maxSize), { home });
      }
      state = mergeEdition(state, discovered, today);
      refreshed.add(discovered.id);
      if (watchNews) homes.set(discovered.id, home);
    } catch (error) {
      failures.push({ source: url, message: error.message, needsReview: error instanceof CatalogConflict || error instanceof spanish.PosterReviewRequired });
      continue;
    }
    if (!discovered.lineup || !supportsLineup(discovered.festivalId) || discovered.endDate < today) continue;
    const edition = state.editions.find(entry => entry.id === discovered.id);
    try {
      observed ??= await readLineup(edition, (page, maxSize) => getPage(page, download, maxSize), { home, bootstrap: !edition.lineupWatch });
      const { registry: lineup, additions } = mergeLineup(edition.lineupWatch, observed, today);
      const { registry } = mergeObservedArtistProfiles(lineup, observed);
      edition.lineupWatch = registry;
      observations.set(edition.id, observed);
      const stats = { edition: edition.id, artists: registry.artists.length, additions };
      const assigned = registry.artists.filter(artist => artist.programme).length;
      if (assigned) stats.programme = { observed: observed.filter(artist => artist.programme).length, retained: assigned };
      lineups.push(stats);
      if (profileBudget > 0) {
        const { registry: withProfiles, ...profiles } = await enrichArtistProfiles(edition, registry, observed, today,
          page => getPage(page, download), Math.min(20, profileBudget));
        edition.lineupWatch = withProfiles;
        stats.profiles = profiles;
      }
    } catch (error) {
      failures.push({ source: discovered.lineup, message: error.message, needsReview: false });
    }
  }
  if (process.env.CATALOG_SCHEDULED === '1' && today <= '2027-05-01') {
    const {readProgramme,source,editionId} = require('./karmoy-programme');
    if (shouldCheck({id:editionId})) {
      try {
        const rows = readProgramme(await getPage(source, download, 6 * 1024 * 1024));
        if (JSON.stringify(state.timetable?.rows) !== JSON.stringify(rows)) {
          state.timetable = {editionId,source,rows,updatedAt:now.toISOString()};
        }
      } catch (error) { failures.push({source,message:error.message,needsReview:true}); }
    }
  }
  if (watchPosters) {
    const { posters, failures: posterFailures } = await refreshPosters(state.editions, state.posters, today,
      (url, maxSize) => getPage(url, download, maxSize),
      async url => isPosterResponse(await download(url, 6 * 1024 * 1024, 0, new URL(url).origin)));
    if (posters.length) state.posters = posters;
    failures.push(...posterFailures);
  }
  if (watchResurrection && shouldCheck({ id: 'resurrection-fest-2027' })) {
    const watch = await refreshResurrection(state.resurrectionLineup, today, url => getPage(url, download));
    state.resurrectionLineup = watch.state;
    failures.push(...watch.failures);
  }
  if (watchNews) {
    const news = await refreshFestivalNews([...state.editions, ...(state.wacken2027 ? [state.wacken2027] : [])], state.news, today,
      url => getPage(url, download), { homes, shouldCheck });
    if (news.news.length) state.news = news.news;
    failures.push(...news.failures);
  }
  for (const entry of [...state.editions, ...(state.wacken2027 ? [state.wacken2027] : [])]) {
    if (entry.lineupWatch && previousChanges.get(entry.id)?.length)
      entry.lineupWatch.changes = previousChanges.get(entry.id);
    const observed = observations.get(entry.id);
    if (!observed) continue;
    const watch = entry.lineupWatch;
    const previous = known.find(e => e.id === entry.id)?.lineupWatch;
    if (previous?.changes) watch.changes = previous.changes;
    require('./lineup-changes').reconcileLineup(entry, observed, state.news?.find(n => n.editionId === entry.id), failures);
  }
  const changed = initial !== JSON.stringify(state);
  if (changed) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const next = file + '.next';
    await fs.writeFile(next, JSON.stringify(state, null, 2) + '\n', 'utf8');
    await fs.rename(next, file);
  }
  return { changed, failures, count: state.editions.length + Number(!!state.wacken2027), lineups,
    ...(watchResurrection && state.resurrectionLineup && { resurrection: { changes: state.resurrectionLineup.changes.length, pending: state.resurrectionLineup.pending } }),
    ...(watchNews && { news: (state.news ?? []).map(snapshot => ({ edition: snapshot.editionId, checkedAt: snapshot.checkedAt, count: snapshot.items.length })) }) };
}

// A successful scheduled workflow can still preserve data from an unavailable
// source. Summarize actual consultation outcomes, not just the job exit code.
function formatConsultationSummary(result) {
  const cell = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/\|/g, '&#124;').replace(/[\r\n]+/g, ' ');
  const review = result.failures.some(failure => failure.needsReview);
  const status = review ? 'Revisión requerida' : result.failures.length ? 'Consulta parcial' : 'Sin fallos registrados';
  const lines = [
    '## Seguimiento de fuentes oficiales',
    '',
    `**${status}** · ${result.failures.length} incidencias de consulta · ${result.count} ediciones registradas en el catálogo.`,
    '',
    'Los registros válidos anteriores se conservan cuando una fuente falla. El estado del trabajo no acredita la cobertura completa.',
    '',
  ];
  if (result.failures.length) lines.push(
    '### Incidencias de fuentes',
    '| Fuente | Motivo | Revisión |',
    '| --- | --- | --- |',
    ...result.failures.map(failure => `| ${cell(failure.source)} | ${cell(failure.message)} | ${failure.needsReview ? 'Necesaria' : 'Próxima consulta'} |`),
    '',
  );
  if (result.lineups.length) lines.push(
    '### Carteles con consulta registrada',
    '| Edición | Entradas conservadas | Altas detectadas |',
    '| --- | ---: | ---: |',
    ...result.lineups.map(lineup => `| ${cell(lineup.edition)} | ${cell(lineup.artists)} | ${cell(lineup.additions)} |`),
    '',
  );
  const programmes = result.lineups.filter(lineup => lineup.programme);
  if (programmes.length) lines.push(
    '### Programación parcial: día confirmado (sin horarios)',
    '| Edición | Asignaciones leídas | Asignaciones conservadas |',
    '| --- | ---: | ---: |',
    ...programmes.map(lineup => `| ${cell(lineup.edition)} | ${cell(lineup.programme.observed)} | ${cell(lineup.programme.retained)} |`),
    '',
  );
  if (result.resurrection) lines.push(
    `**Resurrection Fest:** ${cell(result.resurrection.changes)} cambios acumulados; ${cell(result.resurrection.pending.length)} casos pendientes.`,
    '',
  );
  if (result.news?.length) lines.push(
    '### Noticias: último registro válido (UTC)',
    '| Edición | Fecha de consulta guardada | Noticias |',
    '| --- | --- | ---: |',
    ...result.news.map(snapshot => `| ${cell(snapshot.edition)} | ${cell(snapshot.checkedAt)} | ${cell(snapshot.count)} |`),
    '',
  );
  return lines.join('\n') + '\n';
}

if (require.main === module) {
  const [file = baselinePath, ...args] = process.argv.slice(2);
  const mode = process.env.CATALOG_WINDOW || 'daily';
  const inputs = [...args, ...(mode === 'daily' && process.env.CATALOG_SCHEDULED === '1' ? spanish.inputs : []), ...(process.env.CATALOG_SOURCE_URL ? [process.env.CATALOG_SOURCE_URL] : [])];
  refreshCatalog({ file, inputs, mode, today: localDay(new Date(), 'Europe/Madrid'),
    watchPosters: mode === 'daily' && process.env.CATALOG_POSTERS === '1',
    watchResurrection: process.env.CATALOG_RESURRECTION === '1',
    watchNews: process.env.CATALOG_NEWS === '1',
    profileBudget: mode === 'daily' && process.env.CATALOG_ARTIST_PROFILES === '1' ? 20 : 0 }).then(async result => {
    console.log(JSON.stringify(result, null, 2));
    if (process.env.GITHUB_STEP_SUMMARY) {
      await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, formatConsultationSummary(result), 'utf8');
      if (result.failures.length) console.log(`::warning::Consulta parcial del catálogo: ${result.failures.length} incidencias. Consultar el resumen.`);
    }
    if (result.failures.some(failure => failure.needsReview) ||
        (!process.env.CATALOG_SCHEDULED && result.failures.length)) process.exitCode = 1;
  }).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { baselinePath, discoverFestival, previewFestivalIntake, sourceProfile, readCatalog, mergeEdition, refreshCatalog, formatConsultationSummary };
