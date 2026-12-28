const { normalizeArtistName } = require('../src/data/artistIdentity.mjs');
const { officialArtistImage } = require('../src/data/officialArtistMedia.mjs');

const origin = 'https://copenhell.dk';
const year = '2027';
const urls = Object.freeze({
  home: `${origin}/en/front-page/`,
  program: `${origin}/program/`,
  practical: `${origin}/en/practical-information/`,
  baseline: `${origin}/en/copenhell-tickets-are-now-available/`,
  additions: `${origin}/en/21-new-bands-ready-for-copenhell-2027-and-1-day-tickets-on-the-way/`,
  winter: `${origin}/en/when-copenhell-freezes-over-2027-tickets-on-sale-now/`,
});
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
const key = name => normalizeArtistName(name).replace(/[’‘]/gu, "'");
const edition = new RegExp(`\\bCOPENHELL ${year}\\b`, 'i');

function readEdition(home) {
  const title = clean(home('#hero h1').first().next().text());
  const dates = /^REFSHALEØEN\s+(\d{1,2})(?:\s*[-–—.]+\s*\d{1,2}){0,2}\s*[-–—.]+\s*(\d{1,2})\.?\s+JUNE (20\d{2})$/iu.exec(title);
  if (!dates || dates[3] !== year) throw new Error('La portada no confirma las fechas de Copenhell 2027 en Refshaleøen.');
  const from = Number(dates[1]);
  const to = Number(dates[2]);
  if (from < 1 || to > 30 || from > to) throw new Error('El intervalo de Copenhell no es válido.');
  return { from, to };
}

function readAnnouncement($) {
  const article = $('main article.h-entry').first();
  const title = clean(article.find('header h1').first().text());
  if (/\bfreezes over\b/i.test(title)) return { kind: 'different-event' };

  const date = article.find('header time[datetime]').first().attr('datetime')?.slice(0, 10);
  const dateObj = new Date(`${date}T00:00:00Z`);
  if (!/^2026-\d\d-\d\d$/.test(date ?? '') || !Number.isFinite(dateObj.getTime()) || dateObj.toISOString().slice(0, 10) !== date) return null;

  const expected = /^(\d{1,3}) NEW BANDS READY FOR COPENHELL 2027\b/i.exec(title)?.[1];
  const heading = expected ? article.find('p').filter((_, node) =>
    new RegExp(`^Today, COPENHELL can announce ${expected} new bands for the ${year} festival poster:$`, 'i').test(clean($(node).text())))
    : article.find('h2').filter((_, node) => edition.test(clean($(node).text())) && /These bands have been announced[^:]*:$/i.test(clean($(node).text())));
  if (heading.length !== 1 || !heading.next().is('p')) return null;
  const names = clean(heading.next().text());
  const artists = (expected ? names.replace(/\s+and\s+(?=[^,]+$)/u, ', ').split(/,\s*/u) : names.split(/\s+[–—]\s+/u))
    .map(clean);
  if (artists.length < 2 || artists.length > 200 || (expected && artists.length !== Number(expected)) ||
      artists.some(name => name.length > 100 || !/^[\p{Lu}\p{M}\p{N} &.'’!+–—/_()\-]+$/u.test(name) || !/\p{Lu}/u.test(name)) ||
      new Set(artists.map(key)).size !== artists.length) return null;
  return { kind: expected ? 'additions' : 'baseline', date, artists };
}

function readProgram($, home) {
  readEdition(home);
  const officialProgram = home('#hero a[href]').toArray().some(node => {
    try {
      // The official heading currently links via HTTP; we only read evidence
      // here and independently request the known HTTPS version above.
      const { protocol, host, pathname } = new URL(home(node).attr('href'), origin);
      return (protocol === 'http:' || protocol === 'https:') && host === 'copenhell.dk' && /^\/(?:en\/)?program\/?$/.test(pathname);
    } catch { return false; }
  });
  if (!officialProgram) {
    throw new Error('La portada no vincula el programa a la edición principal de junio de 2027.');
  }
  const links = new Map();
  const seenUrls = new Set();
  $('main .sort-lineup a[href]').each((_, node) => {
    const name = clean($(node).find('h3').first().text());
    if (!name || name.length > 150) return;
    let url;
    try { url = new URL($(node).attr('href'), origin); } catch { return; }
    if (url.origin !== origin || url.username || url.password || url.search || url.hash ||
        !/^\/artist\/[\w-]+\/?$/.test(url.pathname)) return;
    const identity = key(name);
    const href = url.href.replace(/\/$/, '');
    if (links.get(identity)?.url === href) return;
    if (links.has(identity) || seenUrls.has(href)) throw new Error('El programa devuelve dos fichas incompatibles para la misma banda.');
    const img = $(node).find('img').first();
    const sizes = (img.attr('srcset') || '').split(',').flatMap(item => {
      const match = /^(\S+)\s+(\d+)w$/.exec(item.trim());
      const url = match && officialArtistImage(match[1], href);
      return url ? [{ url, width: Number(match[2]) }] : [];
    }).sort((a, b) => a.width - b.width);
    const thumbnailUrl = sizes.find(item => item.width >= 240 && item.width <= 480)?.url;
    const imageUrl = sizes.find(item => item.width >= 600)?.url || officialArtistImage(img.attr('src'), href) || thumbnailUrl;
    links.set(identity, { name, url: href, ...(imageUrl && { profile: { imageUrl, ...(thumbnailUrl && { thumbnailUrl }) } }) });
    seenUrls.add(href);
  });
  return links;
}

function matchArtists(program, list, finalSentence = false) {
  return list.map((name, index) => {
    // A terminal dot can be the sentence punctuation or part of the name.
    // Prefer the exact artist card (e.g. WYATT E.) before removing it.
    const artist = program.get(key(name)) ?? (finalSentence && index === list.length - 1 && name.endsWith('.')
      ? program.get(key(name.slice(0, -1))) : undefined);
    if (!artist) throw new Error(`El programa oficial no confirma una ficha para «${name}».`);
    return artist;
  });
}

async function readCopenhellLineup($, home, getPage, bootstrap) {
  const program = readProgram($, home);
  const withdrawals = require('../src/data/reviewedLineupChanges.json').filter(c =>
    c.editionId === 'copenhell-' + year && c.cancelled);
  if (bootstrap) {
    // The program page itself has no year. Check its first roster against
    // both dated, edition-specific official announcements before registering it.
    const [base, update] = await Promise.all([urls.baseline, urls.additions].map(url => getPage(url)));
    const baseline = readAnnouncement(base);
    const additions = readAnnouncement(update);
    if (baseline?.kind !== 'baseline' || additions?.kind !== 'additions' || baseline.date >= additions.date) {
      throw new Error('No se pudieron verificar los dos anuncios que identifican el programa de Copenhell 2027.');
    }
    // These are historical announcements. An explicitly withdrawn act need
    // not appear on the current programme to verify the original roster.
    const historical = new Map(program);
    for (const change of withdrawals) if (!historical.has(key(change.name))) historical.set(key(change.name), change);
    const names = new Set([...matchArtists(historical, baseline.artists), ...matchArtists(historical, additions.artists, true)].map(artist => artist.url));
    if (names.size !== baseline.artists.length + additions.artists.length) {
      throw new Error('Los anuncios de Copenhell no separan inequívocamente las incorporaciones del cartel base.');
    }
  }
  return [...program.values()].sort((a, b) => a.url < b.url ? -1 : a.url > b.url ? 1 : 0);
}

module.exports = { origin, year, urls, readEdition, readAnnouncement, readProgram, matchArtists, readCopenhellLineup };
