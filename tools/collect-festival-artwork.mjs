// Snapshot of public assets embedded by these four official festival lineups.
// No image is downloaded or repackaged; the app uses the publisher's URL.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { announcedArtistKey, normalizeArtistName } from '../src/data/artistIdentity.mjs';

const require = createRequire(new URL('../importador/package.json', import.meta.url));
const { load } = require('./html-reader');
const resu = JSON.parse(readFileSync(new URL('../src/data/resurrection2027Lineup.json', import.meta.url), 'utf8'));
const gmm = 'https://www.graspop.be/en/line-up/list';
const hell = 'https://hellfest.fr/lineup';
const road = 'https://roadburn.com/line-up';
const photos = new Map();
const knownAliases = {
  EVANESCENCE: 'https://hellfest.fr/artiste/evanescence',
  'MÖTLEY CRÜE': 'https://hellfest.fr/artiste/motley-crue',
  'PARKWAY DRIVE': 'https://hellfest.fr/artiste/parkway-drive',
  'LORNA SHORE': 'https://hellfest.fr/artiste/lorna-shore',
  'HELLOWEEN – 40TH ANNIVERSARY SHOW': 'https://www.graspop.be/en/bands/helloween',
  'DROPKICK MURPHYS': 'https://www.graspop.be/en/bands/dropkick-murphys',
  'CALVA LOUISE': 'https://www.graspop.be/en/bands/calva-louise',
  'MOTIONLESS IN WHITE': 'https://www.graspop.be/en/bands/motionless-in-white',
  'CRADLE OF FILTH': 'https://hellfest.fr/artiste/cradle-of-filth',
  BEARTOOTH: 'https://www.graspop.be/en/bands/beartooth',
};
const getPage = async url => {
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error('No se pudo leer ' + url);
  return load(await res.text());
};
const trim = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
function add(name, url, image, source) {
  if (!name || !image || name.length > 150) return;
  const key = announcedArtistKey(name, url);
  if (key && !photos.has(key)) photos.set(key, { name, url, image, source });
}
const legitHell = (src = '') => /^https:\/\/hellfest-bucket\.fra1\.(?:cdn\.)?digitaloceanspaces\.com\/(?:[^/?]+\/)*[^/?]+\.(?:png|jpe?g|webp)$/i.test(src);
async function smallEnough(src, limit) {
  try {
    const r = await fetch(src, { method: 'HEAD', signal: AbortSignal.timeout(6500) });
    const bytes = Number(r.headers.get('content-length'));
    return r.ok && bytes > 0 && bytes <= limit;
  } catch { return false; }
}
async function inBatches(items, worker) {
  for (let k = 0; k < items.length; k += 6) await Promise.all(items.slice(k, k + 6).map(worker));
}

const [$gmm, $hell, $road] = await Promise.all([getPage(gmm), getPage(hell), getPage(road)]);
if ($gmm('meta[property="og:title"]').attr('content') !== '2027' || !$hell('.device-content .subtitle').toArray().some(el => /hellfest\s+2027/i.test(trim($hell(el).text())))) {
  throw new Error('Los carteles oficiales no confirman la edición de 2027.');
}
$gmm('a.artist__link img.artist__image').each((_, el) => {
  const img = $gmm(el);
  const name = trim(img.attr('alt'));
  const anchor = img.closest('a.artist__link');
  const path = anchor.attr('href');
  const src = img.attr('src');
  if (path && /^\/en\/bands\/[^/]+\/?$/.test(path) && src && /^https:\/\/www\.graspop\.be\/media\/cache\/default_artist\/.+\.webp$/.test(src) &&
      normalizeArtistName(name) === normalizeArtistName(anchor.find('.artist__name').text())) add(name, 'https://www.graspop.be' + path, src, gmm);
});

await inBatches($hell('a.lineup__stage-artist-img img[alt]').toArray(), async el => {
  const img = $hell(el);
  const name = trim(img.attr('alt'));
  const path = img.closest('a').attr('href');
  const raw = img.attr('src');
  if (!path || !/^\/artiste\/[^/]+$/.test(path) || !legitHell(raw)) return;
  const small = raw.replace('/medium_', '/small_');
  if (await smallEnough(small, 90_000)) add(name, 'https://hellfest.fr' + path, small, hell);
  else if (await smallEnough(raw, 130_000)) add(name, 'https://hellfest.fr' + path, raw, hell);
});

const roadFeed = await (await fetch('https://raw.githubusercontent.com/joseafd/agendafest/refs/heads/roadburn-monitor-state/roadburn-2027.json', { signal: AbortSignal.timeout(9000) })).json();
if (roadFeed.version !== 1 || roadFeed.edition !== 'roadburn-2027') throw new Error('Roadburn no confirma la edición de 2027.');
const byRoadUrl = new Map(roadFeed.artists.map(artist => [artist.url.replace(/\/$/, ''), artist.title]));
await inBatches($road('a[href^="https://roadburn.com/band/"]').toArray(), async el => {
  const anchor = $road(el);
  const url = anchor.attr('href').replace(/\/$/, '');
  const name = byRoadUrl.get(url);
  const raw = anchor.find('img[src]').first().attr('src');
  if (!name || !/^https:\/\/roadburn\.com\/wp-content\/uploads\/[\w/.-]+\.(?:jpe?g|png|webp)$/i.test(raw ?? '')) return;
  if (await smallEnough(raw, 155_000)) add(name, url, raw, road);
});

for (const name of resu.artists) {
  if (!Object.hasOwn(knownAliases, name)) continue;
  const url = knownAliases[name];
  const row = [...photos.values()].find(photo => photo.url === url);
  if (!row) continue;
  if (normalizeArtistName(row.name) !== normalizeArtistName(name) &&
      !(name === 'HELLOWEEN – 40TH ANNIVERSARY SHOW' && normalizeArtistName(row.name) === 'helloween')) continue;
  add(name, resu.source, row.image, url);
}

const result = [...photos.values()].sort((a, b) => a.url.localeCompare(b.url) || a.name.localeCompare(b.name));
if (result.filter(row => row.source === gmm).length < 85 || result.filter(row => row.source === hell).length < 50 ||
    result.filter(row => row.url === resu.source).length < 4) throw new Error('Fuentes incompletas: se mantiene el registro anterior.');
const target = new URL('../src/data/officialFestivalPhotos.json', import.meta.url);
writeFileSync(target, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
console.log({ gmm: result.filter(row => row.source === gmm).length, hell: result.filter(row => row.source === hell).length,
  road: result.filter(row => row.source === road).length, resu: result.filter(row => row.url === resu.source).map(row => row.name) });
