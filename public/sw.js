// The build fills both lists from the final dist directory.
const CACHE_NAME = 'agendafest-cache-__BUILD__';
const PHOTO_CACHE = 'agendafest-public-media-__MEDIA_VERSION__';
const CORE = /* CORE */ [];
const MEDIA = /* MEDIA */ [];
const ARTIST_THUMBNAIL_CACHE = 'agendafest-artist-thumbnails-v2';
const MAX_ARTIST_THUMBNAILS = 48;

// Static assets to precache immediately
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
];

// Both public entry points must reference the same chunks as this worker, even
// while an HTTP cache or the CDN still serves the previous unversioned page.
const ENTRY = /* ENTRY */ null;
function isEntry(url) {
  const root = self.registration.scope;
  return url === root || url === new URL('./index.html',root).href;
}

async function entryResponse() {
  const url = new URL(ENTRY.file,self.registration.scope);
  const options = {cache:'no-store',credentials:'omit',redirect:'error'};
  // Pages redirects .html to the extensionless URL. Request it directly on redirect.
  const response = await fetch(url.href,options).catch(()=>fetch(url.href.slice(0,-5),options));
  if (!canStore(response)) throw Error('Entry unavailable');
  const html = await response.clone().text();
  if (!ENTRY.assets.every(path => html.includes(path))) throw Error('Inconsistent release');
  return response;
}

async function coreAsset(url) {
  const relative = './' + url.slice(self.registration.scope.length);
  const integrity = ENTRY?.integrity?.[relative];
  const response = await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',integrity:integrity || ''});
  const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (!canStore(response) || mime === 'text/html' ||
      (relative.endsWith('.js') && !/^(application|text)\/(java|ecma)script$/.test(mime || '')) ||
      (relative.endsWith('.css') && mime !== 'text/css')) throw Error('Invalid public asset: ' + relative);
  return response;
}

async function fillCore(cache,paths) {
  const urls = paths.map(p=>new URL(p,self.registration.scope).href);
  const documents = urls.filter(isEntry);
  const assets = urls.filter(url=>!isEntry(url));
  // A Pages fallback can return HTTP 200 with HTML for a missing module.
  // Never activate a partially propagated release.
  await Promise.all(assets.map(async url => cache.put(url, await coreAsset(url))));
  if (documents.length) {
    const response = await entryResponse();
    for (const url of documents) await cache.put(url,response.clone());
  }
}

// 1. Install Event: Precaching core shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return fillCore(cache,[...PRECACHE_ASSETS, ...CORE]);
    }).then(() => {
      return self.skipWaiting();
    })
  );
});

// 2. Activate Event: Clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if ((cacheName.startsWith('agendafest-cache-') && cacheName !== CACHE_NAME) ||
              (cacheName.startsWith('agendafest-public-media-') && cacheName !== PHOTO_CACHE)) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

// Versioned artist thumbnails never change in place. Cache only the bounded
// set actually seen; unlike other images, do not revalidate a cache hit.
async function serveArtistThumbnail(request) {
  let cache;
  try {
    if (MEDIA.length) {
      const pinned = await (await caches.open(PHOTO_CACHE)).match(request);
      if (pinned) return pinned;
    }
    cache = await caches.open(ARTIST_THUMBNAIL_CACHE);
    const stored = await cache.match(request);
    if (stored) return stored;
  } catch {
    // Browsers can deny persistent storage; still try to load the image.
    cache = undefined;
  }

  const response = await fetch(request);
  if (cache && canStore(response)) {
    try {
      await cache.put(request, response.clone());
      const entries = await cache.keys();
      const excess = entries.length - MAX_ARTIST_THUMBNAILS;
      if (excess > 0) await Promise.all(entries.slice(0, excess).map(entry => cache.delete(entry)));
    } catch {
      // Cache quota must not prevent a successful image load.
    }
  }
  return response;
}

function canStore(response) {
  return response.ok && !response.redirected && response.status !== 206 &&
    !/no-store|private/i.test(response.headers?.get('cache-control') || '');
}

function publicResource(url) {
  const root = new URL(self.registration.scope);
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return;
  const path = './' + url.pathname.slice(root.pathname.length);
  if (!url.search && (PRECACHE_ASSETS.includes(path) || CORE.includes(path))) return 'core';
  if (url.search && !/^\?v=\d{1,10}$/.test(url.search)) return;
  if ((!MEDIA.length || MEDIA.includes(path)) && /^\.\/images\/artist-thumbnails\/[a-z0-9-]+-v\d+\.jpg$/.test(path)) return 'thumb';
  if (MEDIA.includes(path)) return 'media';
}

async function serveCore(request) {
  const cache = await caches.open(CACHE_NAME);
  const stored = await cache.match(request);
  if (stored) return stored;
  const response = isEntry(request.url) ? await entryResponse() : await coreAsset(request.url);
  if (canStore(response)) await cache.put(request,response.clone()).catch(()=>{});
  return response;
}

async function serveMedia(request) {
  const cache = await caches.open(PHOTO_CACHE);
  const stored = await cache.match(request);
  if (stored) return stored;
  try {
    const response = await fetch(request);
    if (canStore(response) && response.headers.get('content-type')?.startsWith('image/')) {
      await cache.put(request,response.clone()).catch(()=>{});
    }
    return response;
  } catch { return new Response('Offline',{status:503}); }
}

self.addEventListener('fetch', event => {
  const r = event.request;
  if (r.method !== 'GET' || r.destination === 'video' || r.headers?.has('range') ||
      r.headers?.has('authorization') || r.cache === 'no-store') return;
  const url = new URL(r.url);
  const type = publicResource(url);
  if (type === 'core') event.respondWith(serveCore(r).catch(()=>fetch(r,{cache:'no-store'})));
  else if (type === 'thumb') event.respondWith(serveArtistThumbnail(r));
  else if (type === 'media') event.respondWith(serveMedia(r).catch(()=>fetch(r)));
});

async function editionPack({ edition, images, action }) {
  if (!edition || typeof edition !== 'string' || edition.length > 200 ||
      !Array.isArray(images) || images.length > 600) throw Error('Invalid pack');
  const scope = self.registration.scope;
  const cache = await caches.open(PHOTO_CACHE);
  const coreCache = await caches.open(CACHE_NAME);
  const marker = new URL('./__packs/id-' + encodeURIComponent(edition),scope).href;
  const paths = [...new Set(images.map(path => new URL(path,scope))
    .filter(url => ['media','thumb'].includes(publicResource(url))).map(url => url.href))];
  const saved = await cache.match(marker);
  if (action === 'status' && !saved) return { status:'idle' };
  const existing = saved && await saved.json();
  if (action === 'status' && JSON.stringify(existing.paths) !== JSON.stringify(paths)) return { status:'idle' };
  const missing = [];
  for (const path of [...PRECACHE_ASSETS,...CORE]) {
    const key = new URL(path,scope).href;
    if (!await coreCache.match(key)) missing.push(key);
  }
  if (missing.length) {
    if (action === 'status') return { status:'idle' };
    await fillCore(coreCache,missing);
  }
  let skipped = 0;
  for (const path of paths) {
    if (await cache.match(path)) continue;
    if (action === 'status') { skipped++; continue; }
    try {
      const response = await fetch(path,{credentials:'omit',redirect:'error'});
      if (!canStore(response) || !response.headers.get('content-type')?.startsWith('image/')) throw Error('Image unavailable');
      await cache.put(path,response);
    } catch { skipped++; }
  }
  const time = action === 'status' ? existing.time : Date.now();
  if (action === 'save') await cache.put(marker,new Response(JSON.stringify({paths,time})));
  return {status: skipped ? 'partial' : 'ready',time,skipped};
}

self.addEventListener('message', event => {
  const data = event.data;
  const port = event.ports[0];
  if (!port || data?.type !== 'af-edition' || !['save','status'].includes(data.action)) return;
  event.waitUntil(editionPack(data).then(result=>port.postMessage(result),()=>port.postMessage({status:'error'})));
});

self.addEventListener('push', event => {
  let payload;
  try { payload = event.data?.json(); } catch { /* still show a visible notification */ }
  const {band,detail,tag,lang} = payload || {};
  const title = {en:'Starting soon',fr:'Début imminent',es:'Empieza pronto'}[lang] || 'AgendaFest';
  const valid = typeof band === 'string' && typeof detail === 'string' && /^[\w-]{32}$/.test(tag);
  event.waitUntil(self.registration.showNotification(valid ? title + ' · ' + band : 'AgendaFest', {
    body: valid ? detail : 'AgendaFest', tag: valid ? 'af-' + tag : 'af-agenda',
    icon: new URL('./icon.svg',self.registration.scope).href,
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:'window'});
    const app = windows.find(client => client.url.startsWith(self.registration.scope));
    if (app) return app.focus();
    return self.clients.openWindow(self.registration.scope);
  })());
});
