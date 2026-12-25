// Spotify is the first photo candidate at intake, not an artist identity
// resolver. Keep the report separate from the published catalog and Studio.
const { getSpotifyArtistById } = require('./spotify');
const identity = import('../src/data/artistIdentity.mjs');

function safePhoto(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
        /(^|\.)(scdn\.co|spotifycdn\.com)$/.test(url.hostname)) return url.href;
  } catch { /* malformed or non-Spotify image */ }
}

function selectPhotos(response, id) {
  if (response?.id !== id) return;
  const images = (Array.isArray(response.images) ? response.images : []).flatMap(image => {
    const url = safePhoto(image?.url);
    return url && Number.isFinite(image.width) && image.width > 0 && Number.isFinite(image.height) && image.height > 0
      ? [{ url, width: image.width, height: image.height }] : [];
  }).sort((a, b) => a.width - b.width);
  if (!images.length) return;
  return {
    spotifyUrl: `https://open.spotify.com/artist/${id}`,
    imageUrl: (images.find(image => image.width >= 640) ?? images.at(-1)).url,
    thumbnailUrl: (images.find(image => image.width >= 300) ?? images.at(-1)).url,
  };
}

async function reviewSpotifyPhotos(edition, directory, { lookup = getSpotifyArtistById, search, limit = 25, deadlineMs = 45000, cache = new Map(), suggestions = new Map() } = {}) {
  const { announcedArtistKey, normalizeArtistName, spotifyArtistId } = await identity;
  const roster = edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? [];
  const sourceIndex = new Map(), verified = new Map(), explicit = new Map();
  const add = (map, key, value) => { if (key) map.set(key, [...(map.get(key) ?? []), value]); };
  for (const artist of directory) {
    for (const source of artist.sources ?? []) add(sourceIndex, announcedArtistKey(source.name, source.url), artist);
    add(verified, artist.verifiedSpotify, artist);
  }
  const aliases = artist => [artist.name, artist.fields?.displayName, ...(artist.sources ?? []).map(s => s.name)].filter(Boolean).map(normalizeArtistName);
  for (const artist of roster) {
    const id = spotifyArtistId(artist.profile?.spotifyUrl);
    if (id) add(explicit, id, normalizeArtistName(artist.name));
  }
  const results = [], deadline = Date.now() + deadlineMs;
  let requests = 0, reused = 0, stopped = false;
  for (const artist of roster) {
    const url = artist.url ?? edition.posterLineup?.source;
    const item = { name: artist.name, url };
    const finish = (status, data = {}) => results.push({ ...item, status, ...data });
    const matches = [...new Set(sourceIndex.get(announcedArtistKey(artist.name, url)) ?? [])];
    const officialId = spotifyArtistId(artist.profile?.spotifyUrl);
    const owners = verified.get(officialId) ?? [];
    if (matches.length > 1 || owners.length > 1) { finish('identity-conflict'); continue; }
    const exact = matches[0];
    const byId = owners[0];
    if ((byId && !aliases(byId).includes(normalizeArtistName(artist.name)) && exact !== byId) ||
        (exact && byId && exact !== byId)) { finish('identity-conflict'); continue; }
    const record = exact ?? byId;
    const fields = record?.fields ?? {};
    const locks = record?.locked ?? [];
    if (fields.imageUrl === null || locks.includes('imageUrl')) { finish('protected', { ...(fields.imageUrl && { preferredPhoto: fields.imageUrl }) }); continue; }
    const verifiedId = record?.verifiedSpotify;
    if ((verifiedId && officialId && verifiedId !== officialId) ||
        (officialId && fields.spotifyUrl && spotifyArtistId(fields.spotifyUrl) && spotifyArtistId(fields.spotifyUrl) !== officialId) ||
        (officialId && new Set(explicit.get(officialId)).size > 1) ||
        (record && (fields.spotifyUrl === null || (locks.includes('spotifyUrl') && !verifiedId)))) {
      finish('identity-conflict'); continue;
    }
    // Unverified legacy links and name-only matches never create an association.
    const id = verifiedId || officialId;
    const fallbackPhoto = fields.imageUrl && (!safePhoto(fields.imageUrl) || verifiedId) ? fields.imageUrl : artist.profile?.imageUrl ?? artist.profile?.thumbnailUrl;
    const backup = fallbackPhoto ? { fallbackPhoto } : {};
    if (!id) { finish('needs-identity', backup); continue; }
    if (!cache.has(id) && (stopped || requests >= limit || Date.now() >= deadline)) { finish('deferred', backup); continue; }
    if (cache.has(id)) reused++;
    else {
      requests++;
      try {
        const response = await lookup(id);
        cache.set(id, response?.id === id ? { photos: selectPhotos(response, id) } : { conflict: true });
      } catch (error) {
        // Avoid repeated calls when authentication, network or rate limits fail.
        if (error.status !== 404) stopped = true;
        else cache.set(id, { failed: true });
        finish('unavailable', backup); continue;
      }
    }
    const found = cache.get(id);
    if (found.conflict) finish('identity-conflict', backup);
    else if (found.failed) finish('unavailable', backup);
    else if (!found.photos) finish('no-photo', backup);
    else finish('spotify', { ...backup, preferredPhoto: found.photos.imageUrl, ...found.photos });
  }
  // Only after verified lookups, search unresolved names within the same
  // request budget. These are review links, never selected photographs.
  if (search) {
    // Missing artwork first. A exhausted budget is not evidence that an artist
    // has no Spotify image. Count candidates separately from accredited photos.
    const unresolved = results.filter(result => result.status === 'needs-identity')
      .sort((a, b) => Number(!!a.fallbackPhoto) - Number(!!b.fallbackPhoto));
    for (const result of unresolved) {
      const key = normalizeArtistName(result.name);
      if (suggestions.has(key)) reused++;
      else {
        if (stopped || requests >= limit || Date.now() >= deadline) { result.searchState = 'deferred'; continue; }
        requests++;
        try {
          const candidates = await search(result.name);
          suggestions.set(key, [...new Map(candidates.filter(candidate => normalizeArtistName(candidate?.name) === key &&
            /^[A-Za-z0-9]{22}$/.test(candidate.id)).map(candidate => [candidate.id, {
              name: candidate.name, spotifyUrl: `https://open.spotify.com/artist/${candidate.id}`,
              hasPhoto: !!selectPhotos(candidate, candidate.id),
            }])).values()]);
        } catch { result.searchState = 'unavailable'; stopped = true; continue; }
      }
      const candidates = suggestions.get(key);
      if (candidates.length) result.candidates = candidates;
      const photoCount = candidates.filter(candidate => candidate.hasPhoto).length;
      result.searchState = candidates.length > 1 ? 'ambiguous' : photoCount === 1 ? 'candidate-photo' : candidates.length ? 'no-photo' : 'no-match';
    }
  }
  const counts = {};
  for (const result of results) counts[result.status] = (counts[result.status] ?? 0) + 1;
  const searchCounts = {};
  for (const result of results) if (result.searchState) searchCounts[result.searchState] = (searchCounts[result.searchState] ?? 0) + 1;
  return { total: roster.length, requests, reused, stopped, counts, searchCounts, results };
}

// Studio uses one bounded, in-memory review cache per edition. Unlike the
// small diagnostic batch this covers the whole announced roster by default.
// No name result establishes identity; a failed network request is not cached.
function createSpotifyIntakeReviewer({ now = Date.now, ttlMs = 15 * 60 * 1000, deadlineMs = 180000 } = {}) {
  const editions = new Map();
  return async (edition, directory, options = {}) => {
    const time = now();
    for (const [key, state] of editions) if (time - state.createdAt >= ttlMs) editions.delete(key);
    let state = editions.get(edition.id);
    if (!state) {
      if (editions.size >= 4) editions.delete(editions.keys().next().value);
      state = { createdAt: time, cache: new Map(), suggestions: new Map(), busy: false };
      editions.set(edition.id, state);
    }
    if (state.busy) return { unavailable: true, reason: 'busy' };
    state.busy = true;
    try {
      const roster = edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? [];
      return await reviewSpotifyPhotos(edition, directory, { ...options, limit: Math.min(600, roster.length), deadlineMs,
        cache: state.cache, suggestions: state.suggestions });
    } finally { state.busy = false; }
  };
}

module.exports = { reviewSpotifyPhotos, selectPhotos, createSpotifyIntakeReviewer };
