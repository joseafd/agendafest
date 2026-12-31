// Spotify proposals remain separate from the published catalog; a name alone
// never establishes identity. An official website account can corroborate it.
const { getSpotifyArtistById, spotifyFailure } = require('./spotify');
const { spotifyCover, sharedAccounts, validLink } = require('./artist-quality');
const identity = require('../src/data/artistIdentity.mjs');

// Search equivalence only: never use this key to merge directory identities.
const spotifySearchKey = name => String(name ?? '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[\s'’‘‐‑–-]+/g, '');
const alternativeQuery = name => name.normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’‘]/g, '').replace(/\s+/g, ' ').trim();

function safePhoto(value) {
  if (spotifyCover(value)) return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
        /(^|\.)(scdn\.co|spotifycdn\.com)$/.test(url.hostname)) return url.href;
  } catch { /* malformed or non-Spotify image */ }
}

function existingPhoto(value) {
  if (typeof value !== 'string' || value.length > 2000 || spotifyCover(value)) return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port) return url.href;
  } catch { /* placeholders and invalid links are not photographs */ }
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

function photoCoverage(results) {
  const rows = results.map(row => {
    const existing = !!(row.fallbackPhoto || (row.status === 'protected' && row.preferredPhoto));
    const category = row.status === 'identity-conflict' ? 'conflict' : row.status === 'protected' ? 'protected' : existing ? 'existing' :
      row.photoReviewed && row.status === 'spotify' ? 'candidate' : row.status === 'spotify' ? 'accredited' : row.searchState === 'candidate-photo' ? 'candidate' :
      row.searchState === 'ambiguous' ? 'ambiguous' : ['deferred', 'unavailable'].includes(row.status) || ['deferred', 'unavailable'].includes(row.searchState) || (row.status === 'needs-identity' && !row.searchState) ? 'pending' : 'missing';
    return { ...row, existing, category };
  });
  const counts = Object.fromEntries(['existing', 'accredited', 'candidate', 'ambiguous', 'pending', 'missing', 'protected', 'conflict'].map(key => [key, rows.filter(row => row.category === key).length]));
  const current = rows.filter(row => row.existing && row.category !== 'conflict').length;
  return { rows, summary: { total: rows.length, current, accreditedNew: counts.accredited, candidateNew: counts.candidate,
    protectedMissing: rows.filter(row => row.category === 'protected' && !row.existing).length, counts } };
}

async function reviewSpotifyPhotos(edition, directory, { lookup = getSpotifyArtistById, search, getPage, photoSources, enabled = true, limit = 25, deadlineMs = 45000, cache = new Map(), suggestions = new Map() } = {}) {
  const { createIntakeEvidence } = require('./intake-identity-evidence');
  const proofFor = await createIntakeEvidence(edition, directory);
  const { announcedArtistKey, normalizeArtistName, spotifyArtistId } = await identity;
  const roster = edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? [];
  const shared = sharedAccounts(roster.map(row => ({ name: row.name,
    profile: { ...row.officialSiteAccounts?.social, ...row.profile } })));
  const sourceIndex = new Map(), verified = new Map(), explicit = new Map(), websiteIds = new Map(), allOwners = new Map();
  const add = (map, key, value) => { if (key) map.set(key, [...(map.get(key) ?? []), value]); };
  for (const artist of directory) {
    for (const source of artist.sources ?? []) add(sourceIndex, announcedArtistKey(source.name, source.url), artist);
    add(verified, artist.verifiedSpotify, artist);
    for (const id of new Set([artist.verifiedSpotify, spotifyArtistId(artist.fields?.spotifyUrl)])) add(allOwners, id, artist);
  }
  const aliases = artist => [artist.name, artist.fields?.displayName, ...(artist.sources ?? []).map(s => s.name)].filter(Boolean).map(normalizeArtistName);
  for (const artist of roster) {
    const id = spotifyArtistId(artist.profile?.spotifyUrl) || proofFor(artist)?.spotifyId;
    if (id) add(explicit, id, normalizeArtistName(artist.name));
    for (const id of artist.officialSiteAccounts?.ids ?? []) add(websiteIds, id, normalizeArtistName(artist.name));
  }
  const websites = new Map(), rosterByKey = new Map(), savedPhotos = new Map(), bandSites = new Map();
  const results = [], deadline = Date.now() + deadlineMs;
  let requests = 0, reused = 0, stopped = false, socialRequests = 0;
  let failure;
  for (const artist of roster) {
    const url = artist.url ?? edition.posterLineup?.source;
    const item = { name: artist.name, url, ...(artist.userSpotify && { suppliedAccount: true, instagramUrl: artist.profile?.instagramUrl }) };
    rosterByKey.set(announcedArtistKey(artist.name,url), artist);
    if (artist.officialSiteAccounts) websites.set(announcedArtistKey(artist.name, url), artist.officialSiteAccounts);
    const finish = (status, data = {}) => results.push({ ...item, status, ...data });
    const matches = [...new Set(sourceIndex.get(announcedArtistKey(artist.name, url)) ?? [])];
    const proof = proofFor(artist);
    const sourceId = spotifyArtistId(artist.profile?.spotifyUrl);
    const officialId = sourceId || proof?.spotifyId;
    const owners = [...new Set([...(verified.get(officialId) ?? []), ...directory.filter(row=>proof?.social && row.id===proof.artistId)])];
    if ((sourceId && proof?.spotifyId && sourceId !== proof.spotifyId) || matches.length > 1 || owners.length > 1) { finish('identity-conflict'); continue; }
    const exact = matches[0];
    const byId = owners[0];
    if ((byId && !proof?.social && !aliases(byId).includes(normalizeArtistName(artist.name)) && exact !== byId) ||
        (exact && byId && exact !== byId)) { finish('identity-conflict'); continue; }
    const record = exact ?? byId;
    const fields = record?.fields ?? {};
    const locks = record?.locked ?? [];
    if (fields.imageUrl === null || locks.includes('imageUrl')) { const photo = existingPhoto(fields.imageUrl); finish('protected', { ...(photo && { preferredPhoto: photo }) }); continue; }
    const verifiedId = record?.verifiedSpotify;
    if ((verifiedId && officialId && verifiedId !== officialId) ||
        (officialId && fields.spotifyUrl && spotifyArtistId(fields.spotifyUrl) && spotifyArtistId(fields.spotifyUrl) !== officialId) ||
        (officialId && new Set(explicit.get(officialId)).size > 1) ||
        (record && (fields.spotifyUrl === null || (locks.includes('spotifyUrl') && !verifiedId)))) {
      finish('identity-conflict'); continue;
    }
    // Unverified legacy links and name-only matches never create an association.
    const id = verifiedId || officialId;
    if (id && (allOwners.get(id) ?? []).some(owner => owner !== record &&
        !aliases(owner).includes(normalizeArtistName(artist.name)))) {
      finish('identity-conflict'); continue;
    }
    const directoryPhoto = existingPhoto(fields.imageUrl);
    if (fields.officialWebsite) bandSites.set(artist,fields.officialWebsite);
    if (directoryPhoto && (!safePhoto(directoryPhoto) || verifiedId || exact)) savedPhotos.set(artist,directoryPhoto);
    const sourcePhoto = [artist.profile?.imageUrl, artist.profile?.thumbnailUrl].map(existingPhoto).find(photo => photo && (!safePhoto(photo) || officialId));
    // A manually saved appearance is not a new nominal candidate. Keep its saved
    // artwork on repeat intake, without promoting its Spotify ID to accredited.
    // A shared account or conflicting official assignment still needs review.
    const storedId = spotifyArtistId(fields.spotifyUrl);
    const storedOwners = allOwners.get(storedId) ?? [];
    const storedAssignment = [...new Set(explicit.get(storedId) ?? [])].every(name => name === normalizeArtistName(artist.name));
    if (exact && storedId && (storedOwners.length !== 1 || storedOwners[0] !== exact || !storedAssignment)) { finish('identity-conflict'); continue; }
    const savedAccount = exact && storedId && storedOwners.length === 1 && storedOwners[0] === exact && storedAssignment;
    if (!id && savedAccount && directoryPhoto) {
      finish('saved', { fallbackPhoto: directoryPhoto, savedSpotifyUrl: fields.spotifyUrl }); continue;
    }
    const fallbackPhoto = directoryPhoto && (!safePhoto(directoryPhoto) || verifiedId || savedAccount) ? directoryPhoto : sourcePhoto;
    const backup = fallbackPhoto ? { fallbackPhoto } : {};
    if (!id) { finish('needs-identity', backup); continue; }
    if (!enabled) { finish('deferred', backup); continue; }
    if (!cache.has(id) && (stopped || requests >= limit || Date.now() >= deadline)) { finish('deferred', backup); continue; }
    if (cache.has(id)) reused++;
    else {
      requests++;
      try {
        const response = await lookup(id);
        cache.set(id, response?.id === id ? { photos: selectPhotos(response, id), name: response.name,
          genres: Array.isArray(response.genres) ? response.genres.filter(g => typeof g === 'string').slice(0, 3) : [] } : { conflict: true });
      } catch (error) {
        // Avoid repeated calls when authentication, network or rate limits fail.
        if (error.status !== 404) { stopped = true; failure = spotifyFailure(error); }
        else cache.set(id, { failed: true });
        finish('unavailable', backup); continue;
      }
    }
    const found = cache.get(id);
    if (found.failed) finish('unavailable', backup);
    else if (found.conflict || ((artist.userSpotify || found.name) &&
      ![artist.name, ...(artist.spotifyAliases ?? []), record?.name, record?.fields?.displayName,
        ...(record?.sources ?? []).map(s => s.name)].filter(Boolean)
        .some(name => spotifySearchKey(found.name) === spotifySearchKey(name)))) {
      finish('identity-conflict', safePhoto(fallbackPhoto) ? {} : backup);
    }
    else if (!found.photos) finish('no-photo', { ...backup, profileName:found.name, genres:found.genres, spotifyUrl:'https://open.spotify.com/artist/'+id });
    else finish('spotify', { ...backup, profileName:found.name, preferredPhoto: found.photos.imageUrl, ...found.photos, ...(found.genres?.length && { genres: found.genres }) });
  }
  // Only after verified lookups, search unresolved names within the same
  // request budget. These are review links, never selected photographs.
  if (enabled && search) {
    // Missing artwork first. A exhausted budget is not evidence that an artist
    // has no Spotify image. Count candidates separately from accredited photos.
    const unresolved = results.filter(result => result.status === 'needs-identity')
      .sort((a, b) => Number(!!a.fallbackPhoto) - Number(!!b.fallbackPhoto));
    for (const result of unresolved) {
      const key = normalizeArtistName(result.name);
      const sourceKey = announcedArtistKey(result.name,result.url), appearance = rosterByKey.get(sourceKey), website = websites.get(sourceKey);
      const aliasNames = [result.name, ...(appearance?.spotifyAliases ?? [])];
      if (suggestions.has(key)) reused++;
      else {
        if (stopped || requests >= limit || Date.now() >= deadline) { result.searchState = 'deferred'; continue; }
        requests++;
        try {
          let candidates = await search(result.name);
          const eligible = candidate => /^[A-Za-z0-9]{22}$/.test(candidate?.id) &&
            aliasNames.some(name => spotifySearchKey(candidate.name) === spotifySearchKey(name));
          const alternate = alternativeQuery(result.name);
          if (!candidates.some(eligible) && alternate !== result.name) {
            if (requests >= limit || Date.now() >= deadline) { result.searchState = 'deferred'; continue; }
            requests++;
            candidates = await search(alternate);
          }
          if (!candidates.some(eligible)) for(const alias of aliasNames.slice(1,3)) {
            if(requests>=limit || Date.now()>=deadline) break;
            requests++; candidates = [...candidates, ...await search(alias)]; if(candidates.some(eligible))break;
          }
          suggestions.set(key, [...new Map(candidates.filter(eligible).map(candidate => {
              const photos = selectPhotos(candidate, candidate.id);
              return [candidate.id, { name: candidate.name, spotifyUrl: `https://open.spotify.com/artist/${candidate.id}`,
                ...(normalizeArtistName(candidate.name) !== key && { nameVariant: true }),
                ...(Array.isArray(candidate.genres) && candidate.genres.length && { genres: candidate.genres.filter(g => typeof g === 'string').slice(0, 3) }),
                hasPhoto: !!photos, ...(photos && { thumbnailUrl: photos.thumbnailUrl, imageUrl: photos.imageUrl }) }];
            })).values()]);
        } catch (error) { result.searchState = 'unavailable'; stopped = true; failure = spotifyFailure(error); continue; }
      }
      const candidates = suggestions.get(key);
      let proven = candidates.filter(candidate => website?.ids.includes(spotifyArtistId(candidate.spotifyUrl)));
      const { matchingSocial, readSpotifySocials } = require('./intake-official-sites');
      const { canonicalSocial } = require('./artist-identity-review');
      const officialSocial = { ...website?.social, ...Object.fromEntries(Object.entries(appearance?.profile ?? {}).filter(([field])=>['instagramUrl','facebookUrl','tiktokUrl','xUrl','bandcampUrl'].includes(field))) };
      const socialMatches = new Map();
      const { account } = require('./import-report');
      for (const field of shared({ profile: officialSocial })) delete officialSocial[field];
      for (const [field, value] of Object.entries(officialSocial)) {
        const id = account(field, value);
        if (!id || !validLink(value, field, spotifyArtistId) ||
            directory.some(other => !aliases(other).includes(key) && account(field, other.fields?.[field]) === id))
          delete officialSocial[field];
      }
      const conflictingSource = Object.keys(website?.social ?? {}).some(field=>appearance?.profile?.[field] && canonicalSocial(field,appearance.profile[field])!==canonicalSocial(field,website.social[field]));
      if (conflictingSource) { result.status = 'identity-conflict'; continue; }
      if (Object.keys(officialSocial).length) result.socialProfiles = officialSocial;
      if (proven.length !== 1 && getPage && Object.keys(officialSocial).length) {
        let compared=0;
        for (const candidate of candidates) {
          if (socialRequests>=12 || Date.now()>=deadline) break;
          try { socialRequests++; const social = readSpotifySocials(await getPage(candidate.spotifyUrl),candidate.spotifyUrl); const shared=matchingSocial(officialSocial,social); if(Object.keys(social).length) compared++; if(shared && !roster.some(other=>other!==appearance && normalizeArtistName(other.name)!==key && matchingSocial(officialSocial,{...other.officialSiteAccounts?.social,...other.profile})===shared) && !directory.some(other=>!aliases(other).includes(key) && matchingSocial(officialSocial,other.fields)===shared)) socialMatches.set(candidate,shared); } catch { /* public artist page may not expose social links */ }
        }
        if (socialMatches.size===1 && compared===candidates.length) proven=[...socialMatches.keys()];
      }
      if (proven.length === 1) {
        const candidate = proven[0], id = spotifyArtistId(candidate.spotifyUrl);
        const owners = allOwners.get(id) ?? [];
        const nominal = directory.filter(record => aliases(record).includes(key));
        const possible = [...new Set([...owners, ...nominal])];
        // Even a website match must not bypass existing locks or competing identities.
        if (possible.some(record => record.fields?.imageUrl === null || record.locked?.includes('imageUrl'))) {
          result.status = 'protected'; continue;
        }
        if (owners.length > 1 || owners.some(record => !aliases(record).includes(key)) ||
            new Set([...(explicit.get(id) ?? []), ...(websiteIds.get(id) ?? [])]).size > 1 ||
            possible.some(record => record.fields?.spotifyUrl === null || (record.locked?.includes('spotifyUrl') && !record.verifiedSpotify) ||
              (record.verifiedSpotify && record.verifiedSpotify !== id) ||
              (spotifyArtistId(record.fields?.spotifyUrl) && spotifyArtistId(record.fields.spotifyUrl) !== id))) {
          result.status = 'identity-conflict'; continue;
        }
        result.status = candidate.hasPhoto ? 'spotify' : 'no-photo';
        result.profileName = candidate.name;
        result.spotifyUrl = candidate.spotifyUrl;
        if (candidate.genres?.length) result.genres = candidate.genres;
        result.websiteEvidence = website?.url || result.url;
        if(socialMatches.has(candidate)) result.socialEvidence=socialMatches.get(candidate);
        if (candidate.hasPhoto) Object.assign(result, { preferredPhoto: candidate.imageUrl, imageUrl: candidate.imageUrl, thumbnailUrl: candidate.thumbnailUrl });
        continue;
      }
      if (candidates.length) result.candidates = candidates.map(candidate => {
        const owners = verified.get(spotifyArtistId(candidate.spotifyUrl)) ?? [];
        const owner = owners.length === 1 && aliases(owners[0]).includes(key) ? owners[0] : undefined;
        return { ...candidate, ...(owner && { existingVerifiedArtistId: owner.id }) };
      });
      const photoCount = candidates.filter(candidate => candidate.hasPhoto).length;
      result.searchState = candidates.length > 1 ? 'ambiguous' : photoCount === 1 ? 'candidate-photo' : candidates.length ? 'no-photo' : 'no-match';
    }
  }
  if (photoSources) {
    const inputs = roster.map((artist,i) => ({
      ...artist, profile:{...artist.profile,officialWebsite:bandSites.get(artist) || artist.profile?.officialWebsite},
      skipPhoto:savedPhotos.has(artist) || ['protected','identity-conflict'].includes(results[i].status)
    }));
    const photos = await require('./promotional-photos').promotionalPhotos(inputs,photoSources);
    results.forEach((row,i)=>{
      if (['protected','identity-conflict'].includes(row.status)) return;
      row.photoReviewed=true;
      const saved=savedPhotos.get(roster[i]);
      delete row.preferredPhoto;
      delete row.fallbackPhoto;
      if(saved || photos[i]) {
        row.preferredPhoto=row.fallbackPhoto=saved || photos[i].url;
        row.photoOrigin=saved ? {kind:'saved'} : photos[i];
      }
    });
  }
  const counts = {};
  for (const result of results) counts[result.status] = (counts[result.status] ?? 0) + 1;
  const searchCounts = {};
  for (const result of results) if (result.searchState) searchCounts[result.searchState] = (searchCounts[result.searchState] ?? 0) + 1;
  const coverage = photoCoverage(results);
  return { total: roster.length, requests, reused, stopped, counts, searchCounts, results: coverage.rows, coverage: coverage.summary, ...(failure && { failure }), ...(!enabled && { notConfigured: true }) };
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
      return await reviewSpotifyPhotos(edition, directory, { ...options, limit: Math.min(600, roster.length + Math.min(20, roster.filter(a => alternativeQuery(a.name) !== a.name).length + roster.filter(a=>a.spotifyAliases?.length).length)), deadlineMs,
        cache: state.cache, suggestions: state.suggestions });
    } finally { state.busy = false; }
  };
}

// Only a directly provided artist URL is accepted; lookup uses Spotify's fixed API.
async function resolveSpotifyPhoto(value,{lookup=getSpotifyArtistById,enabled=true}={}){
  const fail=(status,message)=>Object.assign(new Error(message),{status});
  let id;try{const u=new URL(value);if(u.origin==='https://open.spotify.com'&&!u.username&&!u.password&&!u.port)id=/^\/(?:intl-[a-z]{2}\/)?artist\/([A-Za-z0-9]{22})\/?$/.exec(u.pathname)?.[1];}catch{}
  if(!id)throw fail(400,'Introduce una URL de artista de Spotify válida (no un álbum o lista).');
  if(!enabled)throw fail(503,'Spotify no está configurado. Puedes aportar una foto directa.');
  let profile;try{profile=await lookup(id);}catch(error){throw fail(error.status===429?429:503,error.status===429?'Spotify ha limitado las consultas. Inténtalo más tarde.':'No se pudo consultar ese artista en Spotify.');}if(profile?.id!==id||typeof profile.name!=='string'||!profile.name.trim())throw fail(422,'Spotify no devolvió el perfil solicitado.');
  const photos=selectPhotos(profile,id);return {name:profile.name,...(profile.genres?.length && {genres:profile.genres}),spotifyUrl:'https://open.spotify.com/artist/'+id,...photos};
}
module.exports = { photoCoverage, reviewSpotifyPhotos, selectPhotos, createSpotifyIntakeReviewer, photoCoverage, spotifySearchKey, resolveSpotifyPhoto };
