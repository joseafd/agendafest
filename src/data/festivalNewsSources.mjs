// Published archives, confirmed from the organizers' own navigation.
export const officialNewsArchives = {
  hellfest: 'https://hellfest.fr/news',
  'leyendas-del-rock': 'https://www.leyendasdelrockfestival.com/noticias/',
  'graspop-metal-meeting': 'https://www.graspop.be/en/news',
  copenhell: 'https://copenhell.dk/en/news/',
  'wacken-open-air': 'https://www.wacken.com/en/news-infos/all-news/',
  roadburn: 'https://roadburn.com/news/',
  'resurrection-fest': 'https://www.resurrectionfest.es/category/resurrection-fest/',
  'rock-imperium': 'https://www.rockimperiumfestival.es/es/category/noticias/',
};

// These two editions are not part of the ordinary catalog's editions list.
export const newsPilotEditions = [
  { id: 'roadburn-2027', festivalId: 'roadburn', endDate: '2027-04-18', source: 'https://roadburn.com/' },
  { id: 'resurrection-fest-2027', festivalId: 'resurrection-fest', endDate: '2027-07-03', source: 'https://www.resurrectionfest.es/' },
];

const cleanHttps = (value, base) => {
  if (typeof value !== 'string' || !value || value.length > 700) return;
  try {
    const url = new URL(value, base);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash && url.href.length <= 700) return url;
  } catch { /* malformed URL */ }
};

export function newsArchiveUrl(value, edition) {
  const site = cleanHttps(edition.source);
  const url = site && cleanHttps(value, site);
  if (!url || url.origin !== site.origin || url.search) return '';
  const known = Object.hasOwn(officialNewsArchives, edition.festivalId) ? officialNewsArchives[edition.festivalId] : undefined;
  if (known && url.href !== known) return '';
  return url.href;
}

export function newsArticleUrl(value, archive) {
  const source = cleanHttps(archive), url = source && cleanHttps(value, source);
  if (!url || url.origin !== source.origin || url.search || url.pathname === source.pathname || url.pathname === '/') return '';
  return url.href;
}

export function newsPhotoUrl(value, archive) {
  const source = cleanHttps(archive), url = source && cleanHttps(value, source);
  if (!url || !/\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname)) return '';
  if (url.origin === source.origin) return url.href;
  if (source.origin === 'https://hellfest.fr' &&
      ['https://hellfest-bucket.fra1.digitaloceanspaces.com', 'https://hellfest-bucket.fra1.cdn.digitaloceanspaces.com'].includes(url.origin)) return url.href;
  return '';
}

export function validNewsDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function readOfficialNews(value, edition) {
  if (!value || typeof value !== 'object' || value.editionId !== edition.id) return;
  const archive = newsArchiveUrl(value.archive, edition);
  const checkedAt = value.checkedAt;
  if (!archive || archive !== value.archive || typeof checkedAt !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(checkedAt) || !Number.isFinite(Date.parse(checkedAt)) ||
      !validNewsDate(checkedAt.slice(0, 10)) || !Array.isArray(value.items) || !value.items.length || value.items.length > 3) return;
  const items = [], urls = new Set();
  for (const item of value.items) {
    if (!item || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 250) return;
    const url = newsArticleUrl(item.url, archive), key = url.replace(/\/$/, '');
    if (!url || url !== item.url || urls.has(key)) return;
    urls.add(key);
    const image = newsPhotoUrl(item.image, archive);
    items.push({ title: item.title.trim(), url, ...(image && { image }),
      ...(validNewsDate(item.date) && item.date <= checkedAt.slice(0, 10) && { date: item.date }) });
  }
  return { editionId: edition.id, archive, checkedAt, items };
}
