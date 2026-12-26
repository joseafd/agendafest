// Studio-only evidence from already recorded official artist websites.
// Never infer a website, follow its outgoing links, or accept a playlist/album.
const identity = import('../src/data/artistIdentity.mjs');

async function readArtistAccounts($, name) {
  const { normalizeArtistName } = await identity;
  const key = normalizeArtistName(name);
  const headings = [$('title').text(), $('meta[property="og:site_name"]').attr('content'), $('h1').first().text()];
  if (!key || !headings.some(value => String(value ?? '').split(/\s*[|–—]\s*|\s+-\s+|\s*::\s*/).some(part =>
    normalizeArtistName(part.replace(/\s+(?:official\s+(?:website|site)|official)$/i, '')) === key))) return [];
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
        const ids = await readArtistAccounts(await getPage(url), artist.name);
        if (ids.length) evidence.set(artist, { url, ids });
      } catch { failed++; }
    }
  }));
  return { artists: roster.map(artist => evidence.has(artist) ? { ...artist, officialSiteAccounts: evidence.get(artist) } : artist),
    summary: { eligible: unique.length, checked, failed, found: evidence.size, deferred: unique.length - checked } };
}

module.exports = { readArtistAccounts, reviewOfficialSites };
