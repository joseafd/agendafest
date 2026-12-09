const sources = require('../src/data/festivalPosterSources.json');

const resurrection2027 = { id: 'resurrection-fest-2027', festivalId: 'resurrection-fest', endDate: '2027-07-03' };
const maxPage = 3 * 1024 * 1024;
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

function imageUrl(value, profile) {
  if (!value) return null;
  try {
    const url = new URL(value, profile.source);
    if (url.protocol !== 'https:' || url.host !== profile.imageHost || url.username || url.password ||
        url.hash || url.href.length > 300 || !/\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname)) return null;
    return url;
  } catch {
    return null;
  }
}

function isPosterResponse({ statusCode, contentType = '', body }) {
  if (statusCode !== 200 || !Buffer.isBuffer(body) || body.length < 12 ||
      (contentType && !/^(?:image\/(?:jpeg|png|webp|avif)|application\/octet-stream)(?:\s*;|$)/i.test(contentType))) return false;
  const first = body.subarray(0, 8).toString('hex');
  return first.startsWith('ffd8ff') || first === '89504e470d0a1a0a' ||
    (first.startsWith('52494646') && body.toString('ascii', 8, 12) === 'WEBP') ||
    /^ftypavi[fs]$/.test(body.toString('ascii', 4, 12));
}

function resurrectionRevision(url, year) {
  return Number(new RegExp(`/RF${year.slice(2)}[-_]Cartel[-_]Logos[-_]v(\\d+)[-_]`, 'i').exec(url.pathname)?.[1]) || 0;
}

function readResurrection($, profile, year, previous) {
  const candidates = new Map();
  for (const element of $('#lineup img[alt="Lineup"]').toArray()) {
    const img = $(element);
    const url = imageUrl(img.attr('data-lazy-src') || img.attr('src'), profile);
    if (!url || !url.pathname.startsWith('/wp-content/uploads/')) continue;
    const revision = resurrectionRevision(url, year);
    if (revision) candidates.set(url.href, { url, revision, mobile: img.hasClass('d-lg-none') });
  }
  // The desktop and mobile images can be on different revisions. Never prefer
  // a portrait image just because this consultation is for a mobile client.
  const [chosen] = [...candidates.values()].sort((a, b) => b.revision - a.revision || Number(b.mobile) - Number(a.mobile));
  if (!chosen || (previous && chosen.revision < resurrectionRevision(new URL(previous.image), year))) return null;
  return chosen.url;
}

function readPoster($, edition, previous) {
  const profile = sources[edition.festivalId];
  if (!profile) return null;
  const year = edition.id.slice(-4);
  let url;
  if (edition.festivalId === 'resurrection-fest') {
    url = readResurrection($, profile, year, previous);
  } else {
    let candidates;
    if (edition.festivalId === 'hellfest') {
      if (!new RegExp(`\\b${year}\\b`).test(clean($('title').text()))) return null;
      candidates = $('img.content__home-img[src]').toArray().map(node => imageUrl($(node).attr('src'), profile))
        .filter(candidate => candidate && new RegExp(`/(?:medium_|small_|large_)?FULL_LINE_UP_(?:[^/]*[_-])?${year}(?:_|-)`, 'i').test(candidate.pathname));
    } else if (edition.festivalId === 'graspop-metal-meeting') {
      if (clean($('meta[property="og:title"]').attr('content')) !== year) return null;
      candidates = $('.act-poster img[src]').toArray().map(node => imageUrl($(node).attr('src'), profile))
        .filter(candidate => candidate && /^\/media\/cache\/[^/]+\/upload\/media\//.test(candidate.pathname));
    } else {
      return null;
    }
    const unique = [...new Set(candidates.map(candidate => candidate.href))];
    if (unique.length === 1) url = new URL(unique[0]);
  }
  return url ? { editionId: edition.id, image: url.href, source: profile.source } : null;
}

async function refreshPosters(editions, previous, today, getPage, verifyImage) {
  const byId = new Map((previous ?? []).map(entry => [entry.editionId, entry]));
  const active = new Map([...editions, resurrection2027].filter(edition =>
    Object.hasOwn(sources, edition.festivalId) && edition.endDate >= today)
    .map(edition => [edition.festivalId, edition]));
  const failures = [];
  for (const edition of active.values()) {
    const { source } = sources[edition.festivalId];
    try {
      const saved = byId.get(edition.id);
      if (saved?.detectedOn > today) continue;
      const observed = readPoster(await getPage(source, maxPage), edition, saved);
      if (!observed) {
        failures.push({ source, message: 'No se encontró un cartel inequívoco para esta edición. Se conserva el último válido.', needsReview: false });
        continue;
      }
      if (observed.image !== saved?.image || observed.source !== saved?.source) {
        if (verifyImage && !await verifyImage(observed.image)) {
          failures.push({ source, message: 'El cartel nuevo no carga como imagen. Se conserva el último válido.', needsReview: false });
          continue;
        }
        byId.set(edition.id, { ...observed, detectedOn: today });
      }
    } catch (error) {
      failures.push({ source, message: error.message, needsReview: false });
    }
  }
  const posters = [...byId.values()].sort((a, b) => a.editionId.localeCompare(b.editionId));
  return { posters, failures };
}

module.exports = { isPosterResponse, readPoster, refreshPosters };
