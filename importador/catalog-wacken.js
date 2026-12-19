const { wackenBandsUrl, wackenTicketsUrl, wackenArtistUrl } = require('../src/data/wackenIdentity.mjs');
const { officialArtistImage } = require('../src/data/officialArtistMedia.mjs');
const { classifyLink, allowedText } = require('./catalog-artist-profiles');

const origin = 'https://www.wacken.com';
const urls = Object.freeze({
  tickets: wackenTicketsUrl,
  bands: wackenBandsUrl,
  baseline: `${origin}/en/news-infos/news-details/der-bullhead-spricht-ein-letztes-mal/`,
  additions: `${origin}/en/news-infos/news-details/20-new-bands-for-wacken-open-air-2027/`,
  wackinger: `${origin}/en/news-infos/news-details/20-heavy-hitting-acts-in-your-st-nicholas-boot-the-wackinger-village-2027-grows/`,
});
const newsUrl = `${origin}/en/news-infos/all-news/`;
const concertsUrl = `${origin}/fileadmin/Json/bandlist-concert.json`;
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
const key = value => clean(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  .replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');
// Only these editorial variants were explicitly checked against this year's
// announcement and concert card; don't infer identity from a partial name.
const aliases = new Map([
  ['john5', 'john5andthecreatures'], ['johnbushcelebratingthesongsofanthrax', 'johnbush'],
  ['bulentceylan', 'bulentceylanandband'], ['primalfearanniversaryshow', 'primalfear'],
  ['darktranquillity', 'darktranquility'], ['victorious', 'victorius'],
  ['john5andthecreaturesfeatwednesday13', 'john5andthecreatures'],
]);

const commaList = value => clean(value).split(/\s*,\s*/u);
const validName = name => name.length >= 2 && name.length <= 150 && !!key(name) &&
  /^[\p{L}\p{M}\p{N} &.'’!+–—/_()\-]+$/u.test(name);

function readAnnouncement($) {
  const article = $('.news-single .article');
  if (article.length !== 1) return null;
  const title = clean(article.find('h1').first().text());
  const date = article.find('time[datetime]').first().attr('datetime');
  const iso = new Date(`${date}T00:00:00Z`);
  if (!/^20\d\d-\d\d-\d\d$/.test(date ?? '') || !Number.isFinite(iso.getTime()) ||
      iso.toISOString().slice(0, 10) !== date || date < '2026-07-01' || date > '2027-07-31') return null;
  const expectedMain = /^(\d{1,3}) New Bands for Wacken Open Air 2027[!.]?$/i.exec(title)?.[1];
  const expectedVillage = /^(\d{1,3})\b.*\bWackinger Village 2027\b/i.exec(title)?.[1];
  const paragraphs = article.find('.news-text-wrap p');
  let names;
  let kind;
  if (expectedVillage) {
    kind = 'wackinger';
    const start = paragraphs.toArray().findIndex(node => new RegExp(`\\b${expectedVillage} new acts for the Wackinger Village at W:O:A 2027\\b`, 'i').test(clean($(node).text())));
    if (start < 0) return null;
    names = [];
    for (const node of paragraphs.toArray().slice(start + 1)) {
      const highlights = $(node).children('strong');
      if (!highlights.length) break;
      names.push(...highlights.toArray().flatMap(mark => commaList($(mark).text())));
    }
  } else if (expectedMain) {
    kind = 'additions';
    const items = paragraphs.toArray();
    const start = items.findIndex(node => /^here are a few highlights:$/i.test(clean($(node).text())));
    const more = items.findIndex(node => /^also joining the line-up:$/i.test(clean($(node).children('strong').first().text())));
    if (start < 0 || more <= start + 1) return null;
    const headlines = items.slice(start + 1, more).map(node => /^(.+):$/u.exec(clean($(node).children('strong').first().text()))?.[1] ?? '');
    const list = clean($(items[more]).text()).replace(/^also joining the line-up:\s*/i, '')
      .replace(/\s+(?:and|und)\s+(?=[^,]+$)/iu, ', ').replace(/\.$/u, '');
    names = [...headlines, ...commaList(list)];
  } else if (title === 'The Bullhead speaks one last time') {
    kind = 'baseline';
    const anchor = article.find('p').filter((_, node) => /^already confirmed bands \(in alphabetical order\):$/i.test(clean($(node).text())));
    if (anchor.length !== 1 || !anchor.next().is('p') || !/\bWacken Open Air 2027 will take place\b/i.test(clean(article.text()))) return null;
    names = commaList(clean(anchor.next().text()).replace(/\s+and many more(?:…|\.{3})?$/iu, ''));
  } else return null;
  const count = expectedMain ?? expectedVillage;
  if (names.length < 2 || names.length > 200 || (count && names.length !== Number(count)) ||
      !names.every(validName) || new Set(names.map(key)).size !== names.length) return null;
  return { kind, date, names };
}

function readConcertSource($) {
  const scripts = $('script:not([src])').toArray().map(node => $(node).text());
  const settings = scripts.filter(source => /\bconst pString\s*=\s*'1';/.test(source) &&
    /if\s*\(\s*pString\s*===\s*'1'\s*\)\s*\{\s*t3vue\.ajaxUrls\.list\s*=\s*'https:\/\/www\.wacken\.com\/fileadmin\/Json\/bandlist-concert\.json';\s*\}/.test(source));
  if (settings.length !== 1) throw new Error('El listado de Wacken no confirma el origen de los conciertos.');
  const pageEventId = /\bt3vue\.festival\s*=\s*'(\d+)';/.exec(settings[0])?.[1];
  return { source: concertsUrl, pageEventId: pageEventId ? Number(pageEventId) : null };
}

function readConcertProfile(row, url, identityEvidence = false) {
  const profile = {};
  const countries = new Set((Array.isArray(row.artist.country) ? row.artist.country : [])
    .map(item => clean(item?.shortNameEn)).filter(country => country && allowedText(country)));
  if (countries.size === 1) [profile.country] = countries;
  const image = officialArtistImage(row.thumbnail, url);
  if (image) profile.imageUrl = profile.thumbnailUrl = image;
  if (typeof row.spotifyartist === 'string' && /^[A-Za-z0-9]{22}$/.test(row.spotifyartist)) {
    profile.spotifyUrl = 'https://open.spotify.com/artist/' + row.spotifyartist;
  }
  const video = classifyLink(row.externalMediaSource, '', { root: origin });
  if (video?.[0] === 'youtubeUrl') profile.youtubeUrl = video[1];
  const fields = new Map([['Homepage', 'officialWebsite'], ['Facebook', 'facebookUrl'], ['Instagram', 'instagramUrl'],
    ['Twitter', 'xUrl'], ['TikTok', 'tiktokUrl']]);
  const socials = new Map();
  for (const item of Array.isArray(row.networkuri) ? row.networkuri : []) {
    const field = fields.get(item?.socialnetwork?.title);
    if (!field) continue;
    const link = classifyLink(item.uri, field === 'officialWebsite' ? 'website' : '', { root: origin });
    if (link?.[0] !== field) continue;
    if (!socials.has(field)) socials.set(field, new Set());
    socials.get(field).add(link[1]);
  }
  for (const [field, values] of socials) if (values.size === 1) [profile[field]] = values;
  if (identityEvidence) return { profile, conflicts: [...socials].filter(([, values]) => values.size > 1).map(([field]) => field) };
  return Object.keys(profile).length ? profile : undefined;
}

function readConcerts(input, { identityEvidence = false } = {}) {
  if (!Array.isArray(input) || !input.length || input.length > 600) throw new Error('El listado de conciertos está vacío o no es utilizable.');
  const artists = new Map();
  const slugs = new Set();
  const ids = new Set();
  const linkYears = new Set();
  const eventIds = new Set();
  for (const row of input) {
    const { artist, festival, performance, detailLink } = row ?? {};
    const name = clean(artist?.title);
    const url = wackenArtistUrl(artist?.pathSegment);
    const id = artist?.uid;
    if (!validName(name) || !url ||
        !Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(festival?.uid) || festival.uid < 1 ||
        !Array.isArray(performance) || performance.length !== 1 || performance[0]?.uid !== 1 || performance[0]?.title !== 'Concert' ||
        artists.has(key(name)) || slugs.has(url) || ids.has(id)) {
      throw new Error('El listado contiene una ficha de concierto ambigua o repetida.');
    }
    eventIds.add(festival.uid);
    const linkYear = /\/((?:20)\d{2})\//.exec(detailLink ?? '')?.[1];
    if (linkYear) linkYears.add(linkYear);
    // The band's public UI uses this link, not the detailLink field (2026).
    const result = readConcertProfile(row, url, identityEvidence);
    const profile = identityEvidence ? result.profile : result;
    artists.set(key(name), { name, url, ...(profile && { profile }), ...(identityEvidence && { identityConflicts: result.conflicts }) });
    slugs.add(url);
    ids.add(id);
  }
  if (eventIds.size !== 1) throw new Error('El listado de conciertos contiene más de una edición.');
  return { artists, dataEventId: [...eventIds][0], detailLinkYears: [...linkYears].sort() };
}

function readWackenDates(tickets) {
  const title = clean(tickets('.video-overlay h2').first().next('p').text());
  const dates = /^([1-9]\d?)[–-]([1-9]\d?) July 2027 \| Wacken, Germany$/iu.exec(title);
  if (!dates || Number(dates[1]) > Number(dates[2]) || Number(dates[2]) > 31) throw new Error('La fuente oficial no confirma julio de 2027 en Wacken.');
  return { title, from: Number(dates[1]), to: Number(dates[2]) };
}

function findArtist(artists, name) {
  const id = key(name);
  return artists.get(id) ?? artists.get(aliases.get(id));
}

function corroboratedName(artists, name) {
  const artist = findArtist(artists, name);
  if (!artist) throw new Error(`El listado oficial no corrobora la ficha de «${name}».`);
  return artist;
}

function readNewsCandidates(archive) {
  const items = new Map();
  archive('.card-body a[href]').each((_, node) => {
    const title = clean(archive(node).find('h1,h2,h3,h4').first().text());
    if (!/^(?:\d{1,3} New Bands for Wacken Open Air 2027[!.]?|\d{1,3}\b.*\bWackinger Village 2027\b.*)$/i.test(title)) return;
    let url;
    try { url = new URL(archive(node).attr('href'), origin); } catch { return; }
    if (url.origin !== origin || url.username || url.password || url.search || url.hash ||
        !/^\/en\/(?:news-infos\/)?news-details\/[a-z0-9-]+\/$/.test(url.pathname) ||
        [urls.baseline, urls.additions, urls.wackinger].includes(url.href.replace('/en/news-details/', '/en/news-infos/news-details/'))) return;
    items.set(url.href, title);
  });
  return [...items.keys()].slice(0, 4);
}

async function observeWacken({ tickets, getPage, getJson, today, previousEventId, identityEvidence = false }) {
  readWackenDates(tickets);
  const [bands, base, main, village, archive] = await Promise.all(
    [urls.bands, urls.baseline, urls.additions, urls.wackinger, newsUrl].map(url => getPage(url)));
  const { source } = readConcertSource(bands);
  const { artists, dataEventId } = readConcerts(await getJson(source), { identityEvidence });
  if (previousEventId !== undefined && dataEventId !== previousEventId) {
    throw new Error('El listado de conciertos ha cambiado de edición interna; se conserva el último cartel.');
  }
  const anchors = [[base, 'baseline'], [main, 'additions'], [village, 'wackinger']].map(([page, kind]) => {
    const announcement = readAnnouncement(page);
    if (announcement?.kind !== kind || announcement.date > today) throw new Error('No se pudo corroborar uno de los anuncios de Wacken 2027.');
    return announcement;
  });
  const ticketNames = tickets('#page-content h2.woa-bandlist .band').toArray()
    .map(node => clean(tickets(node).text()).replace(/\s*·\s*$/u, '')).filter(validName);
  const matches = names => [...new Map(names.map(name => findArtist(artists, name)).filter(Boolean).map(artist => [artist.url, artist])).values()];
  const dated = matches(anchors.flatMap(item => item.names));
  const ticketActs = matches(ticketNames);
  if (anchors.some(item => matches(item.names).length < Math.ceil(item.names.length * (previousEventId === undefined ? 1 : 0.8))) ||
      !ticketNames.length || ticketActs.length < Math.ceil(new Set(ticketNames.map(key)).size * 0.8)) {
    throw new Error('El listado no coincide suficientemente con el cartel de 2027; se conserva el último registro válido.');
  }

  const official = new Map([...dated, ...ticketActs].map(artist => [artist.url, artist]));
  const areas = new Set(matches(anchors[2].names).map(artist => artist.url));
  let needsReview = 0;
  for (const url of readNewsCandidates(archive)) {
    let announcement;
    try { announcement = readAnnouncement(await getPage(url)); } catch { /* Leave established artists unchanged. */ }
    if (!announcement || announcement.date > today || announcement.kind === 'baseline') {
      needsReview++;
      continue;
    }
    const names = matches(announcement.names);
    if (names.length !== announcement.names.length) {
      needsReview++;
      continue;
    }
    for (const artist of names) {
      official.set(artist.url, artist);
      if (announcement.kind === 'wackinger') areas.add(artist.url);
    }
  }
  return {
    dataEventId, pending: artists.size - official.size, announcementsNeedingReview: needsReview,
    artists: [...official.values()].map(artist => areas.has(artist.url) ? { ...artist, area: 'wackinger-village' } : artist)
      .sort((a, b) => a.url < b.url ? -1 : a.url > b.url ? 1 : 0),
  };
}

module.exports = { origin, urls, newsUrl, concertsUrl, key, readAnnouncement, readWackenDates, readConcertSource, readConcerts, corroboratedName, observeWacken };
