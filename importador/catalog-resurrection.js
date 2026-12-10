const seed = require('../src/data/resurrection2027Lineup.json');
const { normalizeArtistName } = require('../src/data/artistIdentity.mjs');

const editionId = 'resurrection-fest-2027';
const origin = 'https://www.resurrectionfest.es';
const archive = origin + '/category/resurrection-fest/';
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
const ascii = value => clean(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const editionPattern = /\bresurrection fest(?:\s+(?:eg|estrella galicia))?\s+2027\b/;
const changeLimit = 400;

function sourceUrl(value) {
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || url.username || url.password || url.search || url.hash ||
        !/^\/[^/]+\/$/.test(url.pathname) || url.href.length > 300) return '';
    return url.href.replace(/%[\da-f]{2}/gi, chunk => chunk.toUpperCase());
  } catch { return ''; }
}

function name(value) {
  return clean(value).replace(/(?:\s+\([^()]*\b(?:only show|final show|anniversary|special guest|exclusive|unico concierto)\b[^()]*\))+$/iu, '');
}

function announcementKind(title) {
  const text = ascii(title);
  if (!editionPattern.test(text) || /\b(?:route resurrection|gira|encuesta|firmas?)\b/.test(text)) return null;
  if (/\b(?:cancel\w*|bajas?|no actuara\w*|no estara\w*|no podra\w* actuar|sustitu\w*)\b/.test(text)) return 'cancellation';
  return /\b(?:(?:primer\w*|segund\w*|tercer\w*|nuev\w*|ultim\w*|mas)\s+(?:bandas|artistas|nombres|confirmaciones)|incorporaciones|(?:complet\w*|cerr\w*)\s+(?:el\s+)?cartel|cartel completo|(?:se suma|se incorpora|se une|confirmad\w*)\b)/.test(text)
    ? 'addition' : null;
}

function compactName(value, upperOnly) {
  const candidate = name(value);
  return /^(?=.*\p{L})[\p{L}\p{M}\p{N} &.'’!+–—/_()\-]{2,100}$/u.test(candidate) &&
    (!upperOnly || candidate === candidate.toUpperCase()) &&
    !/\b(?:ARTISTAS|ENTRADAS|TICKETS|LINE.UP|RESURRECTION FEST|CARTEL|PRONTO|GRACIAS)\b/iu.test(candidate)
    ? candidate : '';
}

function explicitNames($, body, title, source) {
  const desired = /\b(?:las |los )?(\d{1,3})\s+(?:nuevas?\s+)?(?:bandas|artistas|nombres|confirmaciones)\b/.exec(ascii(title + ' ' + body.text()))?.[1];
  const count = desired ? Number(desired) : undefined;
  const lists = [];
  for (const element of body.find('ul, ol').toArray()) {
    const items = $(element).children('li').toArray().map(item => compactName($(item).text(), false));
    const label = ascii($(element).prev('h2, h3, h4, p').text());
    if (items.length && items.every(Boolean) &&
        (count === items.length || /^.{0,30}(?:bandas|artistas|nombres|confirmaciones) (?:nuev\w*|confirmad\w*|anunciad\w*)\b/.test(label))) {
      lists.push(items);
    }
  }
  // The actual first announcement uses a final block of standalone uppercase
  // paragraphs. For later news this shape is trusted only with a matching count.
  const paragraphs = body.children('p').toArray();
  const tail = [];
  for (let i = paragraphs.length - 1; i >= 0; i--) {
    const value = compactName($(paragraphs[i]).text(), true);
    if (!value) {
      if (tail.length) break;
      continue;
    }
    tail.unshift(value);
  }
  if (tail.length && (count === tail.length || (source === seed.source && tail.length >= seed.artists.length))) lists.push(tail);
  const titles = clean(title).replace(/^.*?resurrection fest(?:\s+(?:eg|estrella galicia))?\s+2027\s*[:–—-]\s*/iu, '');
  const single = /^(.{2,100}?)\s+(?:se suma|se incorpora|se une) (?:al cartel|a l[ao]s? (?:bandas|artistas))/iu.exec(titles)?.[1];
  // For a prose-only announcement, the same exact name must also be highlighted
  // by the organiser in the article. Don't extract names from passing mentions.
  if (!lists.length && single && body.find('strong').toArray().some(element =>
    normalizeArtistName(name($(element).text())) === normalizeArtistName(name(single)))) {
    const candidate = compactName(single, false);
    if (candidate) lists.push([candidate]);
  }
  const unique = [...new Map(lists.map(list => [JSON.stringify(list.map(normalizeArtistName)), list])).values()];
  if (unique.length !== 1 || new Set(unique[0].map(normalizeArtistName)).size !== unique[0].length) return [];
  return unique[0];
}

function readAnnouncement($, source) {
  const title = clean($('main h1.section__title, main h2.section__title').first().text() ||
    $('meta[property="og:title"]').attr('content')).slice(0, 180);
  const body = $('main .content__wrapper').first();
  const published = $('meta[property="article:published_time"]').attr('content')?.slice(0, 10);
  const parsedDate = new Date(published + 'T00:00:00Z');
  if (!body.length || !published || !/^20\d{2}-\d{2}-\d{2}$/.test(published) ||
      !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== published ||
      published < '2026-07-01' || published > '2027-07-03') return { title, records: [], reason: 'fecha o texto sin confirmar' };
  const kind = announcementKind(title);
  if (!kind || !editionPattern.test(ascii(title))) return { title, records: [], reason: 'edición o anuncio sin confirmar' };
  if (kind === 'addition') {
    const artists = explicitNames($, body, title, source);
    return { title, published, records: artists.map(artist => ({ kind, artist })),
      ...(artists.length === 0 && { reason: 'sin lista de nombres inequívoca' }) };
  }
  const headline = title.replace(/^.*?resurrection fest(?:\s+(?:eg|estrella galicia))?\s+2027\s*[:–—-]\s*/iu, '');
  const withdrawal = /^(.{2,100}?)\s+(?:cancelan?\s+(?:su|sus)\s+actuaci[oó]n|no\s+(?:(?:podr[aá]n? )?actuar(?:[aá]n?)?|estar[aá]n? en (?:el festival|el cartel|resurrection fest)))(?:[\s.!:]|$)/iu.exec(headline)?.[1];
  const corroborated = withdrawal && body.find('strong').toArray().some(element =>
    normalizeArtistName(name($(element).text())) === normalizeArtistName(name(withdrawal)));
  return corroborated && compactName(withdrawal, false)
    ? { title, published, records: [{ kind, artist: name(withdrawal) }] }
    : { title, published, records: [], reason: 'baja o sustitución sin un nombre inequívoco' };
}

async function refreshResurrection(previous, today, getPage) {
  const hadPrevious = previous?.editionId === editionId;
  const saved = hadPrevious ? previous : { editionId, changes: [], pending: [] };
  if (today > '2027-07-03') return { state: saved, failures: [] };
  const failures = [];
  const candidates = new Map([[seed.source, 'Primer anuncio oficial']]);
  try {
    const $ = await getPage(archive);
    const links = $('main .section__news-item[href]').toArray();
    if (!links.length) throw new Error('El archivo oficial no devolvió noticias reconocibles.');
    for (const link of links) {
      const title = clean($(link).find('.news-item-title').text()).slice(0, 180);
      const source = sourceUrl($(link).attr('href'));
      if (source && announcementKind(title)) candidates.set(source, title);
    }
  } catch (error) {
    failures.push({ source: archive, message: error.message, needsReview: false });
  }
  const changes = [...saved.changes];
  const pending = new Map(saved.pending.map(item => [item.source, item]));
  const seen = new Set(changes.map(item => JSON.stringify([item.source, item.kind, normalizeArtistName(item.artist)])));
  const active = new Map(seed.artists.map(artist => [normalizeArtistName(artist), artist]));
  for (const item of changes) {
    const key = normalizeArtistName(item.artist);
    if (item.kind === 'addition') active.set(key, item.artist);
    else active.delete(key);
  }
  const observations = [];
  for (const [source, title] of [...candidates].slice(0, 12)) {
    try {
      const observed = readAnnouncement(await getPage(source), source);
      if (observed.published > today || !observed.records.length) {
        pending.set(source, { source, title: observed.title || title, reason: observed.reason ?? 'fecha futura' });
        continue;
      }
      if (source !== seed.source) observations.push({ ...observed, source });
      else pending.delete(source);
    } catch (error) {
      failures.push({ source, message: error.message, needsReview: false });
    }
  }
  observations.sort((a, b) => a.published.localeCompare(b.published));
  for (const { published, records, source, title } of observations) {
    pending.delete(source);
    const actualSeed = source === seed.source;
    for (const event of records) {
      const id = normalizeArtistName(event.artist);
      const key = JSON.stringify([source, event.kind, id]);
      if (seen.has(key)) continue;
      if (event.kind === 'addition' && active.has(id)) continue;
      // Re-reading the seed after a cancellation must not reactivate it.
      if (actualSeed && seed.artists.some(artist => normalizeArtistName(artist) === id)) continue;
      if (event.kind === 'cancellation' && !active.has(id)) {
        pending.set(source, { source, title, reason: 'la baja no coincide con un artista activo' });
        continue;
      }
      const last = changes.findLast(item => normalizeArtistName(item.artist) === id);
      if (last && last.publishedOn >= published) continue;
      if (changes.length === changeLimit) {
        pending.set(source, { source, title, reason: 'límite del registro alcanzado' });
        break;
      }
      changes.push({ ...event, artist: active.get(id) ?? event.artist, source, publishedOn: published, detectedOn: today });
      seen.add(key);
      if (event.kind === 'addition') active.set(id, event.artist);
      else active.delete(id);
    }
  }
  return { state: { editionId, changes, pending: [...pending.values()].sort((a, b) => a.source.localeCompare(b.source)).slice(0, 30) }, failures };
}

module.exports = { archive, editionId, readAnnouncement, refreshResurrection };
