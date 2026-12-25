// Review-only Alcatraz extractor. No scheduled monitor or production writes.
// The caller supplies the official page loader; missing/ambiguous facts are not guessed.
const { classifyLink, allowedText } = require('./catalog-artist-profiles');
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
const identity = value => clean(value).normalize('NFKC').toLowerCase();
const origin = 'https://www.alcatraz.be';
function profileSlug(value) {
  try {
    const url = new URL(value);
    if (url.origin !== origin || url.username || url.password || url.search || url.hash) return;
    return /^\/en\/bands\/([a-z0-9'&-]+)\/?$/.exec(decodeURIComponent(url.pathname))?.[1];
  } catch { /* malformed URL */ }
}
function officialImage(value, artistUrl) {
  try {
    const url = new URL(value, artistUrl);
    const slug = profileSlug(artistUrl);
    if (url.origin !== origin || url.username || url.password || url.search || url.hash || !slug) return;
    const match = /^\/img\/bands\/([a-z0-9'&-]+)\.(?:jpe?g|png|webp)$/i.exec(decodeURIComponent(url.pathname));
    if (match?.[1] === slug) return url.href;
  } catch { /* malformed URL */ }
}
function normalizeObservation(artist, observation) {
  if (!profileSlug(artist.url) || observation.url !== artist.url || identity(observation.name) !== identity(artist.name) ||
      observation.date !== artist.date || observation.stage !== artist.stage) return;
  const country = clean(observation.country);
  const genre = clean(observation.genre).split(/\s*(?:\/|,)\s*/).filter(Boolean).slice(0, 2).join(', ');
  const image = officialImage(observation.imageUrl, artist.url);
  const video = classifyLink(observation.youtubeUrl, '', { root: origin });
  if (!allowedText(country) || !allowedText(genre)) return;
  return { country, genre, ...(image && { imageUrl: image }), ...(video?.[0] === 'youtubeUrl' && { youtubeUrl: video[1] }) };
}
function readAlcatrazReviewProfile(artist, $) {
  if (!profileSlug(artist.url) || !/^2027-08-0[5-8]$/.test(artist.date) || !/^[a-z-]+$/.test(artist.stage) ||
      $('h1').length !== 1 || identity($('h1').text()) !== identity(artist.name)) return;
  const canonical = $('link[rel="canonical"]').attr('href');
  if (canonical && profileSlug(canonical) !== profileSlug(artist.url)) return;
  const facts = {};
  $('h5,h6,dt').each((_, node) => {
    const key = identity($(node).text());
    if (key !== 'genre' && key !== 'country') return;
    const value = clean($(node).next().text()) || clean($(node).parent().next().text());
    if (allowedText(value)) facts[key] = Object.hasOwn(facts, key) && facts[key] !== value ? null : value;
  });
  const editionLabels = $('h5,h6,dt').filter((_, node) => identity($(node).text()) === 'alcatraz 2027');
  if (editionLabels.length !== 1) return;
  // The live page includes a first-appearance badge and a hidden 00:00-00:00 placeholder.
  // Ignore only these exact decorations; unexpected time/edition data still needs review.
  function programmeText(element) {
    const copy = element.clone();
    copy.find('span.badge').filter((_, node) => identity($(node).text()) === 'first time').remove();
    copy.find('span.d-none').filter((_, node) => clean($(node).text()) === '00:00-00:00').remove();
    return clean(copy.text());
  }
  const programme = programmeText(editionLabels.next()) || programmeText(editionLabels.parent().next());
  const day = +artist.date.slice(-2);
  const weekday = ['Thursday', 'Friday', 'Saturday', 'Sunday'][day - 5];
  if (!new RegExp('^' + weekday + '\\s+August\\s+' + day + '\\s+' + artist.stage + '$', 'i').test(programme)) return;
  const images = new Set($('img[src]').map((_, node) => officialImage($(node).attr('src'), artist.url)).get().filter(Boolean));
  const videos = new Set($('iframe[src]').map((_, node) => {
    const link = classifyLink($(node).attr('src'), '', { root: origin });
    return link?.[0] === 'youtubeUrl' ? link[1] : undefined;
  }).get().filter(Boolean));
  return normalizeObservation(artist, {
    name: $('h1').text(), url: artist.url, date: artist.date, stage: artist.stage,
    country: facts.country, genre: facts.genre,
    imageUrl: images.size === 1 ? [...images][0] : undefined,
    youtubeUrl: videos.size === 1 ? [...videos][0] : undefined,
  });
}
// Review proposals only. The caller chooses when to run and whether to accept.
// No generated files, cache, monitor state or locked artist fields are modified.
async function reviewAlcatrazBatch(artists, readPage) {
  const results = [];
  for (const artist of artists) {
    if (!profileSlug(artist.url)) {
      results.push({ name: artist.name, url: artist.url, status: 'invalid-source' });
      continue;
    }
    try {
      const $ = await readPage(artist.url);
      const profile = readAlcatrazReviewProfile(artist, $);
      results.push({ name: artist.name, url: artist.url, status: profile ? 'review' : 'unconfirmed',
        ...(profile && { profile }) });
    } catch {
      results.push({ name: artist.name, url: artist.url, status: 'unavailable' });
    }
  }
  return results;
}

async function fetchOfficialPage(url) {
  const { load } = require('./html-reader');
  if (!profileSlug(url)) throw new Error('Unapproved source');
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html') || !response.body)
    throw new Error('Invalid response');
  const limit = 2 * 1024 * 1024;
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) throw new Error('Page too large');
      chunks.push(Buffer.from(value));
    }
  } finally { await reader.cancel(); }
  return load(Buffer.concat(chunks).toString('utf8'));
}

if (require.main === module) {
  const snapshot = require('../src/data/testPilots2027.json');
  reviewAlcatrazBatch(snapshot.alcatraz.artists, fetchOfficialPage).then(results => {
    console.log(JSON.stringify({ reviewedOn: new Date().toISOString().slice(0, 10), results }, null, 2));
    if (results.some(result => result.status !== 'review')) process.exitCode = 1;
  }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { normalizeObservation, readAlcatrazReviewProfile, officialImage, reviewAlcatrazBatch };
