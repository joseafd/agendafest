const { incomingProfile } = require('./artist-metadata');
// The official roster defines the identity of each appearance. A missing
// link cannot be interpreted as a cancellation.
const { readCopenhellLineup } = require('./catalog-copenhell');
const { withHellfestMedia } = require('./catalog-hellfest-media');
const { withGraspopProgramme, withHellfestProgramme, mergeProgramme } = require('./catalog-programme');
const maxArtists = 600;
const maxUpdates = 12;
const maxLineupPage = 4 * 1024 * 1024;
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const nameKey = name => clean(name).normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, '');
const supportsLineup = festivalId => ['hellfest', 'graspop-metal-meeting', 'copenhell'].includes(festivalId);

function readArtists($, url, selector, pathPattern, getName) {
  const origin = new URL(url).origin;
  const byUrl = new Map();
  const names = new Set();
  $(selector).each((_, node) => {
    const link = $(node);
    const name = clean(getName(link));
    const key = nameKey(name);
    if (!key || name.length > 150) return;
    let profile;
    try { profile = new URL(link.attr('href'), url); } catch { return; }
    if (profile.origin !== origin || profile.username || profile.password || !pathPattern.test(profile.pathname)) return;
    profile.search = '';
    profile.hash = '';
    profile.pathname = profile.pathname.replace(/\/$/, '');
    if (profile.href.length > 300 || byUrl.has(profile.href) || names.has(key)) return;
    byUrl.set(profile.href, { name, url: profile.href });
    names.add(key);
  });
  return [...byUrl.values()].sort((a, b) => a.url < b.url ? -1 : a.url > b.url ? 1 : 0);
}

async function readLineup(edition, getPage, { home, bootstrap = true } = {}) {
  const year = edition.startDate.slice(0, 4);
  const $ = await getPage(edition.lineup, maxLineupPage);
  let artists;
  if (edition.festivalId === 'hellfest') {
    const editions = new Set($('.device-content .subtitle').toArray()
      .map(node => /^hellfest\s+(20\d{2})$/i.exec(clean($(node).text()))?.[1]).filter(Boolean));
    if (editions.size !== 1 || !editions.has(year)) throw new Error('El cartel de Hellfest no confirma el año de la ficha.');
    artists = readArtists($, edition.lineup, 'a.lineup__stage-artist-img[href], a.lineup__stage-artist-name[href]',
      /^\/artiste\/[^/]+\/?$/, link => link.find('img[alt]').first().attr('alt') || link.text());
    artists = withHellfestProgramme($, edition, withHellfestMedia($, year, artists));
  } else if (edition.festivalId === 'graspop-metal-meeting') {
    // Graspop's global title/footer can be stale. Use its dated poster plus
    // the roster mirrored on the current homepage to corroborate the list.
    const posterUrl = new URL('./poster', edition.lineup).href;
    const [poster, home] = await Promise.all([getPage(posterUrl), getPage(edition.source)]);
    if (clean(poster('meta[property="og:title"]').attr('content')) !== year) {
      throw new Error('El cartel de Graspop no confirma el año de la ficha.');
    }
    const from = (page, url) => readArtists(page, url, 'a.artist__link[href]',
      /^\/en\/bands\/[^/]+\/?$/, link => link.find('.artist__name').first().text());
    artists = from($, edition.lineup);
    const homeArtists = from(home, edition.source);
    const listUrls = new Set(artists.map(artist => artist.url));
    const overlap = homeArtists.filter(artist => listUrls.has(artist.url)).length;
    if (!homeArtists.length || overlap < Math.ceil(Math.min(homeArtists.length, artists.length) * 0.75)) {
      throw new Error('El listado de Graspop no coincide con los artistas de su portada.');
    }
    artists = withGraspopProgramme($, edition, artists);
  } else if (edition.festivalId === 'copenhell') {
    artists = await readCopenhellLineup($, home ?? await getPage(edition.source), getPage, bootstrap);
  } else {
    throw new Error('El seguimiento de cartel no está disponible para esta fuente.');
  }
  if (!artists.length || artists.length > maxArtists) throw new Error('La fuente no devolvió un cartel utilizable.');
  return artists;
}

function mergeLineup(previous, observed, today) {
  const stamp = artist => {
    const next = artist.programme ? { ...artist, programme: mergeProgramme(undefined, artist.programme, today) } : artist;
    return artist.profile ? { ...next, profile: incomingProfile(artist.profile, artist.name) } : next;
  };
  if (!previous) return { registry: { artists: observed.map(stamp), updates: [] }, additions: 0 };
  const existingUrls = new Set(previous.artists.map(artist => artist.url));
  const existingNames = new Set(previous.artists.map(artist => nameKey(artist.name)));
  const retained = observed.filter(artist => existingUrls.has(artist.url) || existingNames.has(nameKey(artist.name))).length;
  if (retained < Math.ceil(previous.artists.length * 0.65)) {
    throw new Error('La nueva consulta no conserva suficientes artistas conocidos; se mantiene la última copia.');
  }
  const additions = observed.filter(artist => !existingUrls.has(artist.url) && !existingNames.has(nameKey(artist.name)));
  const byUrl = new Map(observed.map(artist => [artist.url, artist]));
  const saved = previous.artists.map(artist => {
    const fresh = byUrl.get(artist.url);
    if (!fresh || fresh.name !== artist.name || !fresh.programme) return artist;
    const programme = mergeProgramme(artist.programme, fresh.programme, today);
    return programme && programme !== artist.programme ? { ...artist, programme } : artist;
  });
  if (!additions.length) return { registry: saved.some((artist, index) => artist !== previous.artists[index])
    ? { ...previous, artists: saved } : previous, additions: 0 };
  const artists = [...saved, ...additions.map(stamp)].sort((a, b) => a.url < b.url ? -1 : a.url > b.url ? 1 : 0);
  if (artists.length > maxArtists) throw new Error('El cartel supera el máximo de artistas del seguimiento.');
  const [last, ...older] = previous.updates;
  if (last && today < last.detectedOn) throw new Error('La fecha de consulta es anterior a la última incorporación registrada.');
  const urls = additions.map(artist => artist.url);
  const updates = last?.detectedOn === today
    ? [{ detectedOn: today, urls: [...last.urls, ...urls] }, ...older]
    : [{ detectedOn: today, urls }, ...previous.updates];
  return { registry: { artists, updates: updates.slice(0, maxUpdates) }, additions: additions.length };
}

module.exports = { supportsLineup, readLineup, mergeLineup };
