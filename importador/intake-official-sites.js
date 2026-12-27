// Studio-only evidence from already recorded official artist websites.
// Never infer a website, follow its outgoing links, or accept a playlist/album.
const identity = import('../src/data/artistIdentity.mjs');
const { canonicalSocial } = require('./artist-identity-review');
const socialFields = ['instagramUrl','facebookUrl','tiktokUrl','xUrl','bandcampUrl'];

// Only direct artist accounts. Stop before member-specific social sections.
function readSocialAccounts($) {
  const found = new Map(); let members = false;
  $('h1,h2,h3,h4,h5,h6,a[href]').each((_, node) => {
    const item = $(node);
    if (/^h[1-6]$/.test(node.name) && /(?:band members|social media of.*members|integrantes|miembros de la banda)/i.test(item.text())) members = true;
    if (members || node.name !== 'a') return;
    for (const field of socialFields) { const account = canonicalSocial(field, item.attr('href')); if (account) { const set = found.get(field) ?? new Set(); set.add(account); found.set(field,set); } }
  });
  return Object.fromEntries([...found].filter(([, values]) => values.size === 1).map(([field, values]) => [field,[...values][0]]));
}
function matchingSocial(left, right) {
  const pairs = socialFields.flatMap(field => { const a=canonicalSocial(field,left?.[field]), b=canonicalSocial(field,right?.[field]); return a && b ? [[a,b]] : []; });
  return pairs.some(([a,b])=>a!==b) ? undefined : pairs.find(([a,b])=>a===b)?.[0];
}
function readSpotifySocials($, spotifyUrl) {
  const canonical = $('link[rel="canonical"]').attr('href') || $('meta[property="og:url"]').attr('content');
  try { const u=new URL(canonical), expected=new URL(spotifyUrl); if(u.origin!==expected.origin || u.pathname.replace(/^\/intl-[a-z]{2}\//,'/').replace(/\/$/,'')!==expected.pathname) return {}; } catch { return {}; }
  return readSocialAccounts($);
}

async function artistHeadingMatches($, name, aliases = []) {
  const { normalizeArtistName } = await identity;
  const keys = [name, ...aliases].map(normalizeArtistName).filter(Boolean);
  const headings = [$('title').text(), $('meta[property="og:site_name"]').attr('content'), $('h1').first().text()];
  return headings.some(value => String(value ?? '').split(/\s*[|–—]\s*|\s+-\s+|\s*::\s*/).some(part =>
    keys.includes(normalizeArtistName(part.replace(/\s+(?:official\s+(?:website|site)|official)$/i, '')))));
}
async function readArtistAccounts($, name, aliases = []) {
  if (!await artistHeadingMatches($, name, aliases)) return [];
  const ids = new Set();
  $('a[href], iframe[src]').each((_, node) => {
    try {
      const url = new URL($(node).attr('href') || $(node).attr('src'));
      if (url.origin !== 'https://open.spotify.com' || url.username || url.password) return;
      const id = /^\/(?:intl-[a-z]{2}\/|embed\/)?artist\/([A-Za-z0-9]{22})\/?$/.exec(url.pathname)?.[1];
      if (id) ids.add(id);
    } catch { /* not a direct artist account */ }
  });
  return ids.size <= 8 ? [...ids] : [];
}

async function reviewOfficialSites(roster, getPage, { limit = 12, concurrency = 4, deadlineMs = 30000 } = {}) {
  const { canonicalArtistSource } = await identity;
  const origins = new Map(), sites = new Map(), evidence = new Map();
  for (const artist of roster) {
    const url = canonicalArtistSource(artist.profile?.officialWebsite);
    if (!url) continue;
    const origin = new URL(url).origin;
    origins.set(origin, (origins.get(origin) ?? 0) + 1);
    if (!artist.profile?.spotifyUrl) sites.set(artist, url);
  }
  const unique = [...sites].filter(([, url]) => origins.get(new URL(url).origin) === 1);
  const pending = unique.slice(0, limit), deadline = Date.now() + deadlineMs;
  let checked = 0, failed = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, async () => {
    while (pending.length && Date.now() < deadline) {
      const [artist, url] = pending.shift();
      checked++;
      try {
        const html = await getPage(url);
        const ids = await readArtistAccounts(html, artist.name, artist.spotifyAliases);
        const social = await artistHeadingMatches(html, artist.name, artist.spotifyAliases) ? readSocialAccounts(html) : {};
        if (ids.length || Object.keys(social).length) evidence.set(artist, { url, ids, ...(Object.keys(social).length && { social }) });
      } catch { failed++; }
    }
  }));
  return { artists: roster.map(artist => evidence.has(artist) ? { ...artist, officialSiteAccounts: evidence.get(artist) } : artist),
    summary: { eligible: unique.length, checked, failed, found: evidence.size, deferred: unique.length - checked } };
}

module.exports = { readArtistAccounts, reviewOfficialSites, readSocialAccounts, matchingSocial, readSpotifySocials, artistHeadingMatches };
