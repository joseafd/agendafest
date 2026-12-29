const { incomingProfile } = require('./artist-metadata');
// Read only structured facts on the two known official artist page layouts.
// Do not copy biographies/photos or perform a name search on a third-party service.
const sites = {
  hellfest: { root: 'https://hellfest.fr', path: /^\/artiste\/[^/]+$/, title: '.artist__head h1.artist__title' },
  'graspop-metal-meeting': { root: 'https://www.graspop.be', path: /^\/en\/bands\/[^/]+$/, title: '.artist-head__content h1' },
};
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
const identity = value => clean(value).normalize('NFKC').toLowerCase();
const allowedText = value => /^[\p{L}\p{M}\p{N}\s.,&()/'’+–-]{1,100}$/u.test(value);
const socialFields = {
  'instagram.com': { field: 'instagramUrl', path: /^\/[\w.]+$/ },
  'facebook.com': { field: 'facebookUrl', path: /^\/[\w.-]+$/ },
  'tiktok.com': { field: 'tiktokUrl', path: /^\/@[\w.-]+$/ },
  'x.com': { field: 'xUrl', path: /^\/\w+$/ },
  'twitter.com': { field: 'xUrl', path: /^\/\w+$/ },
};

function httpsUrl(value) {
  if (typeof value !== 'string' || value.length > 300) return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port) return url;
  } catch { /* malformed link */ }
}

function artistPage(site, value) {
  const url = httpsUrl(value);
  return url && url.origin === site.root && !url.hash && !url.search && site.path.test(url.pathname);
}

function classifyLink(href, label, site) {
  const url = httpsUrl(href);
  if (!url || url.origin === site.root) return;
  const host = url.hostname.replace(/^(www\.|m\.)/, '');
  const path = url.pathname.replace(/\/$/, '');
  if (host === 'open.spotify.com' && /^\/artist\/[A-Za-z0-9]{22}$/.test(path)) {
    return ['spotifyUrl', 'https://open.spotify.com' + path];
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'youtu.be') {
    const video = host === 'youtu.be' ? path.slice(1) :
      (path === '/watch' ? url.searchParams.get('v') : /^\/embed\/([^/]+)$/.exec(path)?.[1]);
    if (video && /^[\w-]{11}$/.test(video)) return ['youtubeUrl', `https://www.youtube.com/watch?v=${video}`];
    // A channel is not a representative video and never displaces a video.
    return;
  }
  const social = Object.hasOwn(socialFields, host) ? socialFields[host] : undefined;
  if (social && social.path.test(path) && !url.search) return [social.field, `https://${host === 'twitter.com' ? 'x.com' : host}${path}`];
  if (/^[\w-]+\.bandcamp\.com$/.test(host) && !path) return ['bandcampUrl', `https://${host}/`];
  if (label === 'website' && !social && !url.search && !url.hash) return ['officialWebsite', url.href];
}

function readArtistProfile(edition, artist, $, { identityEvidence = false } = {}) {
  const site = sites[edition.festivalId];
  if (!site || !artistPage(site, artist.url)) return;
  const title = $(site.title);
  if (title.length !== 1 || identity(title.text()) !== identity(artist.name)) return;
  const canonical = $('link[rel="canonical"]').attr('href');
  if (canonical && canonical.replace(/\/$/, '') !== artist.url) return;

  const values = new Map();
  const add = (field, value) => {
    if (!values.has(field)) values.set(field, new Set());
    values.get(field).add(value);
  };
  const fact = (field, value) => { if (allowedText(value)) add(field, value); };
  const hellfest = edition.festivalId === 'hellfest';
  if (hellfest) {
    fact('genre', clean($('.artist__head .artist__cat').text()));
    fact('country', clean($('.artist__head .artist__country').text()));
  } else {
    $('.artist-head__info dt').each((_, node) => {
      const field = identity($(node).text());
      if (field === 'genre' || field === 'country') fact(field, clean($(node).next('dd').text()));
    });
  }
  const selector = hellfest ? '.artist__socials a[href], .artist__video iframe[src]' : '.artist-head__socials a[href]';
  $(selector).each((_, node) => {
    const link = $(node);
    const item = classifyLink(link.attr('href') || link.attr('src'), identity(link.attr('title')), site);
    if (item) add(...item);
  });
  const profile = Object.fromEntries([...values].filter(([, links]) => links.size === 1).map(([field, links]) => [field, [...links][0]]));
  if (identityEvidence) return { profile, conflicts: [...values].filter(([, links]) => links.size > 1).map(([field]) => field) };
  // Two different Spotify IDs on the same page mean we cannot safely attach media.
  if (values.get('spotifyUrl')?.size > 1) return;
  return Object.keys(profile).length ? profile : undefined;
}

async function enrichArtistProfiles(edition, registry, observed, today, getPage, limit) {
  const result = { checked: 0, enriched: 0, pending: 0, conflicts: 0 };
  const site = sites[edition.festivalId];
  if (!site || limit < 1) return { registry, ...result };
  const active = new Map(observed.map(artist => [artist.url, identity(artist.name)]));
  const now = Date.parse(today);
  const queue = registry.artists.filter(artist => artistPage(site, artist.url) &&
    active.get(artist.url) === identity(artist.name) && (!artist.profileCheckedOn ||
    now - Date.parse(artist.profileCheckedOn) >= (artist.profile ? 45 : 7) * 86400000))
    .sort((a, b) => (a.profileCheckedOn || '').localeCompare(b.profileCheckedOn || '') || a.url.localeCompare(b.url));
  const replacements = new Map();
  const deadline = Date.now() + 120_000;
  let downloadFailures = 0;
  for (const artist of queue.slice(0, limit)) {
    if (Date.now() >= deadline || downloadFailures >= 3) break;
    result.checked++;
    const next = { ...artist, profileCheckedOn: today };
    replacements.set(artist.url, next);
    let profile;
    try {
      profile = readArtistProfile(edition, artist, await getPage(artist.url));
      downloadFailures = 0;
    } catch { downloadFailures++; }
    if (profile) profile = incomingProfile(profile, artist.name);
    if (!profile || !Object.keys(profile).length) { result.pending++; continue; }
    if (artist.profile?.spotifyUrl && profile.spotifyUrl && artist.profile.spotifyUrl !== profile.spotifyUrl) {
      result.conflicts++;
      continue;
    }
    // Existing published fields are immutable in the automatic pass; only fill gaps.
    if (Object.entries(profile).some(([field, value]) => artist.profile?.[field] && artist.profile[field] !== value)) result.conflicts++;
    const additions = Object.entries(profile).filter(([field]) => !artist.profile?.[field]);
    if (additions.length) {
      next.profile = { ...artist.profile, ...Object.fromEntries(additions) };
      result.enriched++;
    }
  }
  return { registry: replacements.size ? { ...registry, artists: registry.artists.map(artist => replacements.get(artist.url) ?? artist) } : registry,
    ...result };
}

function mergeObservedArtistProfiles(registry, observed) {
  const profiles = new Map(observed.filter(artist => artist.profile).map(artist => [artist.url, artist]));
  let enriched = 0;
  const artists = registry.artists.map(artist => {
    const next = profiles.get(artist.url);
    if (!next || identity(next.name) !== identity(artist.name) ||
        (artist.profile?.spotifyUrl && next.profile.spotifyUrl && artist.profile.spotifyUrl !== next.profile.spotifyUrl)) return artist;
    const additions = Object.entries(incomingProfile(next.profile, artist.name)).filter(([field]) => !artist.profile?.[field]);
    if (!additions.length) return artist;
    enriched++;
    return { ...artist, profile: { ...artist.profile, ...Object.fromEntries(additions) } };
  });
  return { registry: enriched ? { ...registry, artists } : registry, enriched };
}

module.exports = { readArtistProfile, enrichArtistProfiles, mergeObservedArtistProfiles, classifyLink, allowedText };
