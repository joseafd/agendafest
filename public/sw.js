const CACHE_NAME = 'agendafest-cache-v18';
const ARTIST_THUMBNAIL_CACHE = 'agendafest-artist-thumbnails-v2';
const MAX_ARTIST_THUMBNAILS = 48;

// Static assets to precache immediately
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
];

// 1. Install Event: Precaching core shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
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
          if (cacheName !== CACHE_NAME && cacheName !== ARTIST_THUMBNAIL_CACHE) {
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
    cache = await caches.open(ARTIST_THUMBNAIL_CACHE);
    const stored = await cache.match(request);
    if (stored) return stored;
  } catch {
    // Browsers can deny persistent storage; still try to load the image.
    cache = undefined;
  }

  const response = await fetch(request);
  if (cache && response.ok) {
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

// 3. Fetch Event: Intelligent Caching Strategies
self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  // We only cache GET requests from our origin
  if (event.request.method !== 'GET') return;

  // Let the browser handle video and HTTP Range requests natively. The hero has an image fallback.
  if (event.request.destination === 'video' || requestUrl.pathname.endsWith('.mp4')) return;

  const thumbnailRoot = new URL('./images/artist-thumbnails/', self.registration.scope);
  if (requestUrl.origin === thumbnailRoot.origin && requestUrl.pathname.startsWith(thumbnailRoot.pathname) &&
      /^[a-z0-9-]+-v\d+\.jpg$/.test(requestUrl.pathname.slice(thumbnailRoot.pathname.length))) {
    event.respondWith(serveArtistThumbnail(event.request));
    return;
  }

  // Strategy A: Image Caching -> Cache First (optimizes images and maps)
  if (
    requestUrl.pathname.includes('/images/') || 
    requestUrl.pathname.match(/\.(jpg|jpeg|png|gif|webp|svg|ico)$/)
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            // Serve from cache and update in background in case image changed
            fetch(event.request).then((networkResponse) => {
              if (networkResponse.status === 200) {
                cache.put(event.request, networkResponse);
              }
            }).catch(() => {/* Ignore network errors if offline */});
            
            return cachedResponse;
          }

          // Fetch from network and cache
          return fetch(event.request).then((networkResponse) => {
            if (networkResponse.status === 200) {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          }).catch(() => {
            // Return fallback for images if offline and not cached
            return new Response('Offline', { status: 503, statusText: 'Offline' });
          });
        });
      })
    );
    return;
  }

  // Strategy B: JS / CSS Assets -> Stale While Revalidate
  if (requestUrl.pathname.includes('/assets/') || requestUrl.pathname.match(/\.(js|css|woff2|woff|ttf)$/)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.match(event.request).then((cachedResponse) => {
          const fetchPromise = fetch(event.request).then((networkResponse) => {
            if (networkResponse.status === 200) {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          }).catch(() => {/* Ignore offline errors */});

          return cachedResponse || fetchPromise;
        });
      })
    );
    return;
  }

  // Strategy C: HTML Page and core routes -> Network First (so updates are visible immediately)
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // Offline: Serve cached page shell
        return caches.match(event.request).then((cachedResponse) => {
          return cachedResponse || caches.match('./index.html');
        });
      })
  );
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
