const identity = import('../src/data/festivalNewsSources.mjs');
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
const cardLayouts = {
  'leyendas-del-rock': { card: 'article.post_item', title: 'h2.lc_post_title', link: 'a[href]', image: 'img.wp-post-image', date: '.blog_meta_post_date' },
  hellfest: { card: 'a.article-card[href]', title: '.article-card-title', image: '.article-card-img', date: '.article-card-date' },
  'graspop-metal-meeting': { card: 'a.news__link[href]', title: '.news__title', image: '.news__image' },
  copenhell: { card: 'article', title: '.entry-title', link: 'a[href]', image: 'img', date: 'time[datetime]' },
  'wacken-open-air': { card: '.card', title: '.card-body [itemprop="headline"]', link: '.card-body a[href]', image: '.card-img-top', date: 'time[itemprop="datePublished"]' },
  roadburn: { card: '.tmb', title: '.t-entry-title a', link: '.t-entry-title a[href]', image: '.t-entry-visual img' },
  'resurrection-fest': { card: 'a.section__news-item[href]', title: '.news-item-title h3', image: '.news-item-image img' },
  'rock-imperium': { card: 'article.type-post.status-publish.category-noticias', title: 'h2.entry-title', link: 'h2.entry-title a[href][rel="bookmark"]', image: '.blog-media img', date: '.entry-meta time.entry-date[datetime]', density: true },
};
const generic = { card: 'main article', title: 'h2, h3', link: 'h2 a[href], h3 a[href]', image: 'img', date: 'time[datetime]' };
const months = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

async function findNewsArchive(home, edition) {
  const { officialNewsArchives, newsArchiveUrl } = await identity;
  if (Object.hasOwn(officialNewsArchives, edition.festivalId)) return newsArchiveUrl(officialNewsArchives[edition.festivalId], edition);
  if (!home) return '';
  const candidates = new Set();
  home('header a[href], nav a[href]').each((_, node) => {
    const link = home(node);
    const title = clean(link.text() || link.attr('aria-label'));
    if (!/^(?:news|latest news|actualités|noticias|novedades|nieuws|nyheder|news & infos|all news)$/iu.test(title)) return;
    const url = newsArchiveUrl(link.attr('href'), edition);
    if (url && url !== edition.source) candidates.add(url);
  });
  return candidates.size === 1 ? [...candidates][0] : '';
}

function publishedDate(node, festivalId, validNewsDate) {
  const raw = node.attr('datetime');
  if (raw && validNewsDate(raw.slice(0, 10))) return raw.slice(0, 10);
  if (festivalId === 'leyendas-del-rock') {
    const match = /(?:^|\s)(\d{1,2}) de ([a-z]+) de (20\d{2})$/i.exec(clean(node.text()));
    const spanishMonths = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const month = match ? spanishMonths.indexOf(match[2].toLowerCase()) + 1 : 0;
    if (month) {
      const date = `${match[3]}-${String(month).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
      if (validNewsDate(date)) return date;
    }
  }
  if (festivalId === 'hellfest') {
    const match = /^(\d{1,2})\s+(\p{L}+)\s+(20\d{2})$/u.exec(clean(node.text()).toLowerCase());
    const month = match ? months.indexOf(match[2]) + 1 : 0;
    if (month) {
      const date = `${match[3]}-${String(month).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
      if (validNewsDate(date)) return date;
    }
  }
  return '';
}

function choosePhoto(node, archive, newsPhotoUrl, density = false) {
  const sizes = ['data-lazy-srcset', 'data-srcset', 'srcset'].flatMap(attr => String(node.attr(attr) ?? '').split(',').map(part => {
    const match = /^(\S+)\s+(\d+)w$/.exec(part.trim());
    return match && { url: newsPhotoUrl(match[1], archive), width: Number(match[2]) };
  })).filter(item => item && item.url && item.width > 0 && item.width <= 640);
  if (sizes.length) return sizes.sort((a, b) => Math.abs(a.width - 480) - Math.abs(b.width - 480))[0].url;
  if (density) {
    const normal = ['data-lazy-srcset', 'data-srcset', 'srcset'].flatMap(attr => String(node.attr(attr) ?? '').split(',').map(part => {
      const match = /^(\S+)\s+1x$/.exec(part.trim());
      return match && newsPhotoUrl(match[1], archive);
    })).find(Boolean);
    if (normal) return normal;
  }
  return ['data-lazy-src', 'data-src', 'src'].map(attr => newsPhotoUrl(node.attr(attr), archive)).find(Boolean) ?? '';
}

// Dedicated adapters use the ordered cards in the official archive. The
// generic reader is deliberately limited to dated, linked article cards.
async function readNewsArchive($, edition, archive, today) {
  const { newsArchiveUrl, newsArticleUrl, newsPhotoUrl, validNewsDate } = await identity;
  if (newsArchiveUrl(archive, edition) !== archive) throw new Error('Archivo de noticias no oficial.');
  const known = Object.hasOwn(cardLayouts, edition.festivalId);
  const layout = known ? cardLayouts[edition.festivalId] : generic;
  const items = [], seen = new Set();
  $(layout.card).slice(0, 100).each((_, node) => {
    const card = $(node), titleNode = card.find(layout.title).first();
    const title = clean(titleNode.text());
    const href = layout.link ? card.find(layout.link).first().attr('href') || titleNode.closest('a[href]').attr('href') : card.attr('href');
    const url = newsArticleUrl(href, archive), key = url.replace(/\/$/, '');
    if (!title || title.length > 250 || !url || seen.has(key)) return;
    // Keep known adapters within the actual archive's article route.
    const route = new URL(url).pathname;
    if (edition.festivalId === 'leyendas-del-rock' && !/^\/[a-z0-9-]+\/$/.test(route) ||
        edition.festivalId === 'hellfest' && !/^\/news\/[^/]+\/?$/.test(route) ||
        edition.festivalId === 'graspop-metal-meeting' && !/^\/en\/news\/[^/]+\/?$/.test(route) ||
        edition.festivalId === 'wacken-open-air' && !/^\/en\/(?:news-infos\/)?news-details\/[^/]+\/?$/.test(route) ||
        edition.festivalId === 'rock-imperium' && !/^\/es\/[a-z0-9-]+\/$/.test(route)) return;
    const date = layout.date ? publishedDate(card.find(layout.date).first(), edition.festivalId, validNewsDate) : '';
    if (((!known || edition.festivalId === 'leyendas-del-rock' || edition.festivalId === 'rock-imperium') && !date) || (date && date > today)) return;
    seen.add(key);
    const image = choosePhoto(card.find(layout.image).first(), archive, newsPhotoUrl, layout.density);
    items.push({ title, url, ...(date && { date }), ...(image && { image }) });
  });
  if (!items.length) throw new Error('El archivo no devuelve noticias reconocibles.');
  // The known archives are delivered newest first; don't infer a year from
  // a day/month label. Generic markup must provide an explicit date.
  if (!known || items.every(item => item.date)) items.sort((a, b) => b.date.localeCompare(a.date));
  return items.slice(0, 3);
}

// Studio preview: report the actual outcome even when the archive cannot be
// discovered or parsed. No state publication or daily monitor is involved.
async function reviewFestivalNews(edition, home, today, getPage) {
  try {
    const archive = await findNewsArchive(home, edition);
    if (!archive) return { status: 'no-archive', items: [] };
    try {
      const items = await readNewsArchive(await getPage(archive), edition, archive, today);
      return { status: items.length === 3 ? 'complete' : 'partial', archive, items };
    } catch { return { status: 'unavailable', archive, items: [] }; }
  } catch { return { status: 'unavailable', items: [] }; }
}

async function refreshFestivalNews(editions, previous, today, getPage, { homes = new Map(), now = () => new Date().toISOString(), shouldCheck = () => true } = {}) {
  const { newsPilotEditions, readOfficialNews, newsArchiveUrl } = await identity;
  const sources = new Map([...newsPilotEditions, ...editions].map(edition => [edition.id, edition]));
  const latest = new Map(), snapshots = new Map(), failures = [];
  for (const edition of sources.values()) {
    if (edition.endDate < today) continue;
    const old = latest.get(edition.festivalId);
    if (!old || old.endDate < edition.endDate) latest.set(edition.festivalId, edition);
  }
  for (const stored of Array.isArray(previous) ? previous : []) {
    const edition = sources.get(stored?.editionId);
    const valid = edition && readOfficialNews(stored, edition);
    if (valid && (!snapshots.has(edition.id) || Date.parse(snapshots.get(edition.id).checkedAt) < Date.parse(valid.checkedAt))) snapshots.set(edition.id, valid);
  }
  for (const edition of latest.values()) {
    if (!shouldCheck(edition)) continue;
    const previous = snapshots.get(edition.id);
    const archive = await findNewsArchive(homes.get(edition.id), edition) || (previous && newsArchiveUrl(previous.archive, edition));
    if (!archive) continue;
    try {
      const items = await readNewsArchive(await getPage(archive), edition, archive, today);
      if (previous && items.length < previous.items.length) throw new Error('Consulta parcial; se conserva la última copia de noticias.');
      const snapshot = readOfficialNews({ editionId: edition.id, archive, checkedAt: now(), items }, edition);
      if (!snapshot) throw new Error('Consulta de noticias no válida.');
      if (!previous || Date.parse(snapshot.checkedAt) >= Date.parse(previous.checkedAt)) snapshots.set(edition.id, snapshot);
    } catch (error) {
      failures.push({ edition: edition.id, source: archive, message: error.message, needsReview: false });
    }
  }
  return { news: [...snapshots.values()].sort((a, b) => a.editionId.localeCompare(b.editionId)), failures };
}

module.exports = { findNewsArchive, readNewsArchive, refreshFestivalNews, reviewFestivalNews };
