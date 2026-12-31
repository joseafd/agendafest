// The build fills both lists from the final dist directory.
const CACHE_NAME = 'agendafest-cache-2490afc23a3d0e9e3002';
const PHOTO_CACHE = 'agendafest-public-media-43193a477042179d6ad5';
const CORE = ["./assets/AnnouncedBandDetail-CeHaDJjt.js","./assets/AnnouncedBandDetail-kNzTdCuS.css","./assets/BandCollection-w6dd3jgN.js","./assets/CalendarReminders-BEchck3C.js","./assets/CatalogFestivalPreview-DsQ5sjo8.js","./assets/FestivalDashboard-B6VwDQgc.css","./assets/FestivalDashboard-BnPMBvag.js","./assets/FestivalPreviewLayout-CbsjntWI.css","./assets/FestivalPreviewLayout-Db6ys1O-.js","./assets/FilterDrawer-D0zChsgd.js","./assets/GlobalHome-By7joIlP.css","./assets/GlobalHome-DXoqERyR.js","./assets/MyBandsSection-CMEbdFpk.js","./assets/MyBandsSection-CWhuH9Oq.css","./assets/ResurrectionPreview-0lAQ2ZQQ.js","./assets/RoadburnPreview-NnofvjrP.js","./assets/artistProfiles-DttBnArq.js","./assets/artistProfiles-NbqmWEO4.js","./assets/chevron-down-DJG7vx3v.js","./assets/createLucideIcon-C-0Qp5JG.js","./assets/dist-Df6p42cR.js","./assets/esm-uui_Zup8.js","./assets/favoriteReminders-CtXG0nZt.js","./assets/festivalData-C4eQOJ-e.js","./assets/index-B6BUAAgI.css","./assets/index-BPozfoBf.js","./assets/preload-helper-DYl5dUZ5.js","./assets/scheduleConflicts-CyGg_ubd.js","./assets/web-DM0f1t9Y.js"];
const MEDIA = ["./assets/copenhell-logo-B62Kgx6P.webp","./assets/graspop-2027-thumb-B_GUsK1N.webp","./assets/graspop-logo-Bu7Gj_pY.webp","./assets/hellfest-logo-Cbrt2Nzg.webp","./assets/leyendas-2027-poster-DwV_mkO7.webp","./assets/leyendas-2027-thumb-kgNzPjFw.webp","./assets/leyendas-logo-j-NItknF.webp","./assets/resu-wordmark-BS98vfUJ.png","./assets/roadburn-logo-CEW5dZG6.webp","./assets/wacken-logo-BxSJ2nmb.webp","./assets/z-live-2027-thumb-BM6xj8RP.webp","./assets/z-live-wordmark-CXUraajv.webp","./images/A%20DAY%20TO%20REMEMBER.jpg","./images/AA%20WILLIAMS.jpg","./images/ALESTORM.jpg","./images/ANEUMA.jpg","./images/ANGELUS%20APATRIDA.jpg","./images/ANKHARA.jpg","./images/ANNISOKAY.jpg","./images/ANTHRAX.jpg","./images/ARCH%20ENEMY.jpg","./images/ARSON%20TIDES.jpg","./images/AUTHORITY%20ZERO.jpg","./images/BELVEDERE.jpg","./images/BLACK%20LABEL%20SOCIETY.jpg","./images/BLACK%20MARACAS.jpg","./images/BLAZE%20THE%20TRAIL.jpg","./images/BLEED%20FROM%20WITHIN.jpg","./images/BLIND%20GUARDIAN.jpg","./images/BLOOD%20COMMAND.jpg","./images/BLOOD%20INCANTATION.jpg","./images/BLUES%20PILLS.jpg","./images/BOLU2%20DEATH.jpg","./images/BORKNAGAR.jpg","./images/BURNING%20WITCHES.jpg","./images/CABAL.jpg","./images/CALIBAN.jpg","./images/CARDIAC.jpg","./images/CASKETS.jpg","./images/CAVALERA%20CONSPIRACY.jpg","./images/CELTIBEERIAN.jpg","./images/CHAINED%20SAINT.jpg","./images/CHEZ%20KANE.jpg","./images/CICLONAUTAS.jpg","./images/CONVERGE.jpg","./images/CREDITOS.jpg","./images/CREEPER.jpg","./images/CROWDED.jpg","./images/CWFEN.jpg","./images/DARK%20MOOR.jpg","./images/DARK%20TRANQUILLITY.jpg","./images/DARTAGNAN.jpg","./images/DEATH%20AND%20LEGACY.jpg","./images/DEATHBATS.jpg","./images/DEICIDE.jpg","./images/DISTANT.jpg","./images/DOGMA.jpg","./images/DONUTS%20HOLE.jpg","./images/DOWN%20TO%20SUFFER.jpg","./images/DYING%20WISH.jpg","./images/EIHWAR.jpg","./images/ELWOOD%20STRAY.jpg","./images/EMPLOYED%20TO%20SERVE.jpg","./images/END%20IT.jpg","./images/EVO.jpg","./images/FAETOOTH.jpg","./images/FALLEN%20AT%20DAWN.jpg","./images/FEUERSCHWANZ.jpg","./images/FONDO.jpg","./images/FRONTIERER.jpg","./images/FUET.jpg","./images/FUTURE%20PALACE.jpg","./images/GAEREA.jpg","./images/GET%20THE%20SHOT.jpg","./images/GOD%20COMPLEX.jpg","./images/GODSMACK.jpg","./images/GRIDIRON.jpg","./images/GUILT%20TRIP.jpg","./images/HADADANZA.jpg","./images/HALF%20ME.jpg","./images/HAMLET.jpg","./images/HAND%20OF%20JUNO.jpg","./images/HARDLINE.jpg","./images/HEAVEN%20SHALL%20BURN.jpg","./images/HELEVEN.jpg","./images/HELLOWEEN.jpg","./images/HER%20ANXIETY.jpg","./images/HIGH%20VIS.jpg","./images/HOUSE%20OF%20PROTECTION.jpg","./images/HULDER.jpg","./images/IMMINENCE.jpg","./images/IMMORTAL%20DISFIGUREMENT.jpg","./images/IN%20FLAMES.jpg","./images/INITIATE.jpg","./images/INJECTOR.jpg","./images/IRON%20MAIDEN.jpg","./images/ISCREAM%20NEVER%20GROUND.jpg","./images/KILLUS.jpg","./images/KRUDDO.jpg","./images/LAMPR3A.jpg","./images/LANDEVIR.jpg","./images/LAST%20TRAIN.jpg","./images/LATZEN.jpg","./images/LEPOKA.jpg","./images/LIMP%20BIZKIT.jpg","./images/LIONHEART.jpg","./images/MADMESS.jpg","./images/MAN%20WITH%20A%20MISSION.jpg","./images/MAPA.jpg","./images/MARILYN%20MANSON.jpg","./images/MASTODON.jpg","./images/MIND%20DRILLER.jpg","./images/MOURIR.jpg","./images/MUSHROOMHEAD.jpg","./images/NEVERTEL.jpg","./images/NORTHLANE.jpg","./images/NOT%20YET.jpg","./images/NUKORE.jpg","./images/OKKULTIST.jpg","./images/ORBIT%20CULTURE.jpg","./images/OSLO%20OVNIES.jpg","./images/PANTS%20OFF.jpg","./images/POD.jpg","./images/PORTADA.jpg","./images/PORTADA_RR.jpg","./images/PRESIDENT.jpg","./images/PROM%20KINKS.jpg","./images/PSYCHONAUT.jpg","./images/Pegatina.jpg","./images/RETURN%20TO%20DUST.jpg","./images/ROSALIE%20CUNNINGHAM.jpg","./images/SABATON.jpg","./images/SALDUIE.jpg","./images/SARATOGA.jpg","./images/SAUROM.jpg","./images/SAVATAGE.jpg","./images/SELF%20DECEPTION.jpg","./images/SEPULTURA.jpg","./images/SIGNS%20OF%20THE%20SWARM.jpg","./images/SILLY%20GOOSE.jpg","./images/SLAUGHTER%20TO%20PREVAIL.jpg","./images/STELLVRIS.jpg","./images/STRATOVARIUS.jpg","./images/TAILGUNNER.jpg","./images/TEN56.jpg","./images/TESTAMENT.jpg","./images/THE%20BABOON%20SHOW.jpg","./images/THE%20BROWNING.jpg","./images/THE%20CALLOUS%20DAOBOYS.jpg","./images/THE%20FALL%20OF%20ATLANTIS.jpg","./images/THE%20FAMILY%20MEN.jpg","./images/THE%20FUNERAL%20PORTRAIT.jpg","./images/THE%20GEMS.jpg","./images/THE%20PRETTY%20WILD.jpg","./images/THE%20RASMUS.jpg","./images/THE%20SCRATCH.jpg","./images/THE%20VINTAGE%20CARAVAN.jpg","./images/THROWN.jpg","./images/THUNDERMOTHER.jpg","./images/TODO%20MAL.jpg","./images/TODOMAL.jpg","./images/TRIVIUM.jpg","./images/TSS.jpg","./images/VULVARINE.jpg","./images/WARCRY.jpg","./images/WINGS%20OF%20STEEL.jpg","./images/WITCH%20CLUB%20SATAN.jpg","./images/cartelaupa2026.jpg","./images/cartelkarmygeddonmetalfestival2027.jpg","./images/cartelleyendas2026.jpg","./images/cartelresu2026.jpg","./images/cartelrockstadt2026.jpg","./images/cartelsunthunderfest2026.jpg","./images/cartelvendaval2026.jpg","./images/cartelzurbaran2026.jpg","./images/favicon.png","./images/graspop-archive.jpg","./images/hellfest-archive.jpg","./images/logoaupa2026.png","./images/logoleyendas2026.jpg","./images/logoresu2026.jpg","./images/logorockstadt2026.png","./images/logosunthunderfest2026.jpg","./images/logovendaval2026.jpg","./images/logozurbaran2026.jpg","./images/mapaaupa2026.jpg","./images/mapaleyendas.jpg","./images/mapaleyendas2026.jpg","./images/maparesu2026.jpg","./images/maparockstadt2026.jpg","./images/mapasunthunderfest2026.jpg","./images/mapavendaval2026.jpg","./images/mapazurbaran2026.jpg"];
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
const ENTRY = {"file":"./start-b046c432cec83e798353.html","assets":["./assets/createLucideIcon-C-0Qp5JG.js","./assets/dist-Df6p42cR.js","./assets/favoriteReminders-CtXG0nZt.js","./assets/index-B6BUAAgI.css","./assets/index-BPozfoBf.js","./assets/preload-helper-DYl5dUZ5.js"]};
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

async function fillCore(cache,paths) {
  const urls = paths.map(p=>new URL(p,self.registration.scope).href);
  const documents = urls.filter(isEntry);
  const assets = urls.filter(url=>!isEntry(url));
  if (assets.length) await cache.addAll(assets);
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
  const response = isEntry(request.url) ? await entryResponse() : await fetch(request);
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
  if (type === 'core') event.respondWith(serveCore(r).catch(()=>fetch(r)));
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
