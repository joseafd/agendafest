const { origin, styles, incomingProfile: normalizeProfile } = require('./artist-metadata');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { hash, readSnapshot: readDirectory, replaceDirectory } = require('./artist-directory-storage');
const { createQualityChecker } = require('./artist-quality');
const { createIntakeEvidence, hasSocial, matchPriorSocial } = require('./intake-identity-evidence');

const directoryFile = path.resolve(__dirname, '../src/data/artistProfiles.json');
const identity = import('../src/data/artistIdentity.mjs');
const idPattern = /^af-[a-f0-9]{20,32}$/;
const isRecord = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const issue = (status, message) => Object.assign(new Error(message), { status });

const aliases = artist => [artist.name, artist.fields?.displayName, ...artist.sources.map(source => source.name)].filter(Boolean);

// Name matches only produce a review queue. Never choose an identity by name.
async function reviewIntakeIdentities(edition, directory, { getPage } = {}) {
  const { artistSearchKey, normalizeArtistName, announcedArtistKey, spotifyArtistId, canonicalArtistSource, artistFields } = await identity;
  const roster = edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? [];
  const proofFor = await createIntakeEvidence(edition, directory);
  const names = new Map(), sources = new Map(), spotify = new Map(), storedSpotify = new Map(), explicit = new Map();
  const add = (map, key, artist) => { if (key) { const set = map.get(key) ?? new Set(); set.add(artist); map.set(key, set); } };
  for (const artist of directory) {
    for (const name of aliases(artist)) add(names, artistSearchKey(name), artist);
    for (const source of artist.sources) add(sources, announcedArtistKey(source.name, source.url), artist);
    add(spotify, artist.verifiedSpotify, artist);
    add(storedSpotify, spotifyArtistId(artist.fields?.spotifyUrl), artist);
  }
  for (const appearance of roster) add(explicit, spotifyArtistId(appearance.profile?.spotifyUrl) || proofFor(appearance)?.spotifyId, normalizeArtistName(appearance.name));
  // When the directory lacks a stored ID, corroborate one unique nominal
  // candidate via its exact previous festival artist page, never a web search.
  const priorEvidence = new Map();
  let priorRequests = 0;
  const deadline = Date.now() + 30000;
  if (getPage) for (const appearance of roster) {
    const sourceId = spotifyArtistId(appearance.profile?.spotifyUrl);
    if (!appearance.verifiedWebsiteAccount || !sourceId || spotify.has(sourceId) || storedSpotify.has(sourceId)) continue;
    const matches = [...(names.get(artistSearchKey(appearance.name)) ?? [])];
    if (matches.length !== 1) continue;
    const record = matches[0];
    if (!aliases(record).some(name => normalizeArtistName(name) === normalizeArtistName(appearance.name)) || record.verifiedSpotify ||
        record.fields?.spotifyUrl !== undefined || record.locked?.includes('spotifyUrl') || record.fields?.officialWebsite === null ||
        (record.fields?.officialWebsite && canonicalArtistSource(record.fields.officialWebsite) !== canonicalArtistSource(appearance.verifiedWebsiteAccount))) continue;
    // Multiple historical appearances may contain contradictory accounts;
    // leave those to the existing reconciliation rather than pick one.
    for (const source of record.sources ?? []) {
      if (priorRequests >= 12 || Date.now() >= deadline) break;
      const url = canonicalArtistSource(source.url);
      if (!url || normalizeArtistName(source.name) !== normalizeArtistName(appearance.name)) continue;
      const festivalId = /^https:\/\/hellfest\.fr\/artiste\/[^/]+$/.test(url) ? 'hellfest' :
        /^https:\/\/www\.graspop\.be\/en\/bands\/[^/]+$/.test(url) ? 'graspop-metal-meeting' : undefined;
      if (!festivalId) continue;
      priorRequests++;
      try {
        const { readArtistProfile } = require('./catalog-artist-profiles');
        const html=await getPage(url);
        const prior = readArtistProfile({ festivalId }, { name: source.name, url }, html, { identityEvidence: true });
        const { matchingSocial, readSocialAccounts, artistHeadingMatches } = require('./intake-official-sites');
        if (prior?.conflicts.some(field => ['spotifyUrl', 'officialWebsite'].includes(field))) continue;
        const socials={...(await artistHeadingMatches(html,source.name)?readSocialAccounts(html):{}), ...prior?.profile};
        const priorId = spotifyArtistId(prior?.profile.spotifyUrl), priorSite = canonicalArtistSource(prior?.profile.officialWebsite);
        const social = matchingSocial(appearance.profile, socials);
        if (social && (directory.some(other=>other!==record && matchingSocial(appearance.profile,other.fields)===social) || roster.some(other=>other!==appearance && normalizeArtistName(other.name)!==normalizeArtistName(appearance.name) && matchingSocial(appearance.profile,other.profile)===social))) continue;
        if ((priorId && priorId !== sourceId) || (priorSite && priorSite !== canonicalArtistSource(appearance.verifiedWebsiteAccount) && !social)) continue;
        if (priorId === sourceId || (priorSite && priorSite === canonicalArtistSource(appearance.verifiedWebsiteAccount)) || social) {
          priorEvidence.set(appearance, { record, url, social }); break;
        }
      } catch { /* leave in the review queue */ }
    }
  }
  // Use the remaining request budget for artists without a verified Spotify
  // account. Only accept the artist-specific links parsed from a known page.
  if (getPage) for (const appearance of roster) {
    if (priorRequests >= 12 || Date.now() >= deadline) break;
    if (!hasSocial(appearance.profile) || proofFor(appearance) || priorEvidence.has(appearance) ||
        sources.has(announcedArtistKey(appearance.name, appearance.url ?? edition.posterLineup?.source))) continue;
    const matches = [...(names.get(artistSearchKey(appearance.name)) ?? [])];
    if (matches.length !== 1) continue;
    const record = matches[0];
    const pages = record.sources.filter(source =>
      normalizeArtistName(source.name) === normalizeArtistName(appearance.name) &&
      /^https:\/\/(?:hellfest\.fr\/artiste|www\.graspop\.be\/en\/bands)\/[^/?#]+$/.test(source.url));
    if (pages.length !== 1) continue;
    const source = pages[0];
    const url = canonicalArtistSource(source.url);
    if (!url || url === canonicalArtistSource(appearance.url)) continue;
    const festivalId = url.startsWith('https://hellfest.fr/') ? 'hellfest' : 'graspop-metal-meeting';
    priorRequests++;
    try {
      const { readArtistProfile } = require('./catalog-artist-profiles');
      const prior = readArtistProfile({ festivalId }, { name: source.name, url }, await getPage(url), { identityEvidence: true });
      if (!prior || prior.conflicts.length) continue;
      const social = await matchPriorSocial(appearance, prior.profile, record, directory, roster);
      if (social) priorEvidence.set(appearance, { record, url, social, socialOnly: true });
    } catch { /* An unavailable prior page leaves the identity pending. */ }
  }
  const results = roster.map(appearance => {
    const url = appearance.url ?? edition.posterLineup?.source;
    const matches = [...(names.get(artistSearchKey(appearance.name)) ?? [])];
    const exact = [...(sources.get(announcedArtistKey(appearance.name, url)) ?? [])];
    const proof = proofFor(appearance);
    const sourceId = spotifyArtistId(appearance.profile?.spotifyUrl);
    const officialId = sourceId || proof?.spotifyId;
    const prior = priorEvidence.get(appearance);
    const owners = [...new Set([...(spotify.get(officialId) ?? []), ...(appearance.verifiedWebsiteAccount && sourceId ? storedSpotify.get(sourceId) ?? [] : []), ...(prior ? [prior.record] : []), ...directory.filter(row=>proof?.social && row.id===proof.artistId)])];
    const record = exact[0] ?? owners[0];
    const conflicts = (sourceId && proof?.spotifyId && sourceId !== proof.spotifyId) || exact.length > 1 || owners.length > 1 || (explicit.get(officialId)?.size ?? 0) > 1 || (exact[0] && owners[0] && exact[0] !== owners[0]) ||
      (record?.verifiedSpotify && officialId && record.verifiedSpotify !== officialId) ||
      (owners[0] && !exact.length && !proof?.social && !aliases(owners[0]).some(name => normalizeArtistName(name) === normalizeArtistName(appearance.name))) ||
      (officialId && record && ((record.fields?.spotifyUrl && spotifyArtistId(record.fields.spotifyUrl) && spotifyArtistId(record.fields.spotifyUrl) !== officialId) || record.fields?.spotifyUrl === null || (record.locked?.includes('spotifyUrl') && !record.verifiedSpotify)));
    const candidates = [...new Set([...matches, ...exact, ...owners])].map(a => ({ id: a.id, name: a.fields?.displayName ?? a.name, country: a.fields?.country, sources: a.sources }));
    const status = conflicts ? 'conflict' : matches.some(a => a !== record) ? 'review' : record ? (exact.length ? 'linked' : (prior?.socialOnly || (proof?.social && !officialId)) ? 'verified-social' : 'verified-spotify') : 'new';
    const websiteEvidence = !conflicts && appearance.verifiedWebsiteAccount && sourceId ? { website: appearance.verifiedWebsiteAccount, spotifyUrl: appearance.profile.spotifyUrl } : undefined;
    const incomingProfile = Object.fromEntries(Object.entries(normalizeProfile(appearance.profile, appearance.name)).filter(([field, value]) => Object.hasOwn(artistFields, field) && typeof value === 'string' && value.trim()));
    return { name: appearance.name, url, status, incomingProfile, ...(record && !conflicts && { artistId: record.id }), ...(websiteEvidence && { websiteEvidence }), ...(proof && ['verified-spotify','verified-social'].includes(status) && { evidence: { prior: proof.prior, witness: proof.witness, extra: proof.extra, reason: proof.reason } }), ...(prior?.socialOnly && status === 'verified-social' && { evidence: {
      prior: prior.url, witness: prior.social, extra: url, reason: 'Una cuenta artística exclusiva coincide con la ficha oficial de otro festival.',
    } }), ...(prior && status === 'verified-spotify' && { evidence: { prior: prior.url, witness: websiteEvidence.website, extra: prior.social || websiteEvidence.spotifyUrl, reason: prior.social ? 'Coincide una cuenta social exacta de la banda entre ambas fuentes.' : 'La ficha oficial anterior enlaza la misma web o cuenta de artista confirmada en esta consulta.' } }), candidates };
  });
  const counts = Object.fromEntries(['linked', 'verified-spotify', 'verified-social', 'review', 'conflict', 'new'].map(status => [status, results.filter(row => row.status === status).length]));
  return { total: results.length, counts, websiteAccredited: results.filter(row => row.websiteEvidence).length, results };
}

async function findArtists(query, file = directoryFile) {
  const { artistSearchKey } = await identity;
  if (typeof query !== 'string' || query.length > 150) throw issue(400, 'La búsqueda no es válida.');
  const key = artistSearchKey(query);
  const { data } = readDirectory(file);
  const matching = data.artists.filter(artist => [artist.name, artist.fields.displayName, ...artist.sources.map(source => source.name)]
    .some(name => name && artistSearchKey(name).includes(key)));
  return { total: matching.length, artists: matching.slice(0, 60).map(artist => ({
    id: artist.id, name: artist.fields.displayName || artist.name, country: artist.fields.country, genre: artist.fields.genre, locked: artist.locked.length,
  })) };
}

async function getArtist(id, file = directoryFile) {
  const { artistFields } = await identity;
  const { data, revision } = readDirectory(file);
  const artist = id === 'new' ? null : data.artists.find(row => row.id === id);
  if (id !== 'new' && !artist) throw issue(404, 'No se encontró la ficha.');
  const quality = artist ? (await createQualityChecker(data.artists))({ name: artist.name, artistId: artist.id, fields: artist.fields, locked: artist.locked }) : [];
  return { artist, revision, fields: artistFields, quality };
}

function plain(value, maxLength) {
  if (typeof value !== 'string' || value.length > maxLength) return false;
  return [...value].every(char => (char >= ' ' && char !== '\u007f') || ['\n', '\r', '\t'].includes(char));
}

function httpsLink(value, field, spotifyArtistId) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
    const host = url.hostname.replace(/^(www\.|m\.)/, '').toLowerCase();
    const expected = { instagramUrl: ['instagram.com'], facebookUrl: ['facebook.com', 'fb.com'], tiktokUrl: ['tiktok.com'],
      xUrl: ['x.com', 'twitter.com'], youtubeUrl: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'] };
    if (Object.hasOwn(expected, field)) return expected[field].includes(host);
    if (field === 'bandcampUrl') return /^[a-z0-9-]+\.bandcamp\.com$/.test(host);
    if (field === 'spotifyUrl') return !!spotifyArtistId(value);
    return true;
  } catch { return false; }
}

async function saveArtist(id, input, file = directoryFile) {
  const { artistFields, canonicalArtistSource, announcedArtistKey, spotifyArtistId, artistSearchKey } = await identity;
  if (id !== 'new' && !idPattern.test(id)) throw issue(404, 'No se encontró la ficha.');
  if (!isRecord(input) || !isRecord(input.patch) || !Array.isArray(input.locked) ||
      input.locked.length > Object.keys(artistFields).length || input.locked.some(key => typeof key !== 'string' || !Object.hasOwn(artistFields, key))) {
    throw issue(400, 'Los campos de la ficha no son válidos.');
  }
  const { data, revision } = readDirectory(file);
  if (input.revision !== revision) throw issue(409, 'El directorio cambió desde que abriste la ficha. Vuelve a abrirla antes de guardar.');
  const prior = data.artists.find(row => row.id === id);
  if (id !== 'new' && !prior) throw issue(404, 'No se encontró la ficha.');
  const priorLocks = [...(prior?.locked ?? [])];
  const artist = prior ?? { id: 'af-' + randomUUID().replace(/-/g, ''), name: '', scheduled: [], sources: [], fields: {}, locked: [] };

  if (input.source != null) {
    const url = canonicalArtistSource(input.source.url);
    const name = input.source.name;
    if (!url || !plain(name, 150) || !name.trim()) throw issue(400, 'Indica la URL HTTPS y el nombre exacto de la banda en el cartel.');
    const key = announcedArtistKey(name, url);
    if (data.artists.some(row => row.id !== artist.id && row.sources.some(source => announcedArtistKey(source.name, source.url) === key))) {
      throw issue(409, 'Esa aparición ya está vinculada a otra ficha. No se ha movido.');
    }
    if (!artist.sources.some(source => announcedArtistKey(source.name, source.url) === key)) artist.sources.push({ name: name.trim(), url });
  }
  if (!prior) {
    if (!artist.sources.length) throw issue(400, 'Vincula la ficha nueva a un cartel oficial para que se muestre en la app.');
    artist.name = artist.sources[0].name;
  }
  for (const [field, raw] of Object.entries(input.patch)) {
    if (!Object.hasOwn(artistFields, field)) throw issue(400, 'Hay un campo de ficha no reconocido.');
    const [label, limit] = artistFields[field];
    if (raw !== null && !plain(raw, limit)) throw issue(400, `${label}: el valor no es válido o es demasiado largo.`);
    let value = raw === null ? null : raw.trim() || null;
    if (value && field === 'country') value = origin(value, artist.name);
    if (value && field === 'genre') value = styles(value, artist.name, true).join(', ');
    if (value && value.length > limit) throw issue(400, label + ': el valor normalizado es demasiado largo.');
    if (value && (field.endsWith('Url') || field === 'officialWebsite') && !httpsLink(value, field, spotifyArtistId)) throw issue(400, `${label}: introduce un enlace HTTPS válido de esta plataforma.`);
    artist.fields[field] = value;
  }
  artist.locked = [...new Set(input.locked)];
  const checker = await createQualityChecker(data.artists);
  const quality = checker({ name: artist.name, artistId: artist.id, fields: artist.fields, locked: artist.locked });
  // Only prevent newly introduced or newly verified errors. An old incomplete
  // record can still be improved one field at a time.
  const blocking = quality.find(row => row.severity === 'error' &&
    (Object.hasOwn(input.patch, row.field) || (artist.locked.includes(row.field) && !priorLocks.includes(row.field))));
  if (blocking) throw issue(blocking.code === 'shared-spotify' ? 409 : 400, `${artistFields[blocking.field][0]}: ${blocking.message}`);
  if (artist.locked.includes('spotifyUrl') && spotifyArtistId(artist.fields.spotifyUrl)) {
    const verified = spotifyArtistId(artist.fields.spotifyUrl);
    if (data.artists.some(row => row.id !== artist.id && row.verifiedSpotify === verified)) {
      throw issue(409, 'Ese perfil de Spotify ya identifica a otra ficha. Revísala antes de intentar unirlas.');
    }
    artist.verifiedSpotify = verified;
  } else {
    delete artist.verifiedSpotify;
  }
  if (!prior) {
    const keys = new Set(aliases(artist).map(artistSearchKey).filter(Boolean));
    const candidates = data.artists.filter(row => aliases(row).some(name => keys.has(artistSearchKey(name))));
    const spotifyId = spotifyArtistId(artist.fields.spotifyUrl);
    if (spotifyId && data.artists.some(row => row.verifiedSpotify === spotifyId || spotifyArtistId(row.fields.spotifyUrl) === spotifyId)) {
      throw issue(409, 'El perfil Spotify coincide con otra ficha. Vincula la aparición a la identidad comprobada en lugar de crear otra.');
    }
    if (candidates.length) {
      const evidence = canonicalArtistSource(input.distinctIdentity?.url);
      const reason = input.distinctIdentity?.reason;
      if (!evidence || !plain(reason, 1000) || reason.trim().length < 20) {
        throw issue(409, `Posible identidad duplicada: ${candidates.map(row => row.fields.displayName || row.name).join(', ')}. Busca la ficha existente y vincula la aparición. Solo crea un homónimo si aportas una fuente y justificas que es otro artista.`);
      }
      // Persist the human exception in the same versioned write as the new ID.
      data.homonymReviews ??= [];
      data.homonymReviews.push({ artistId: artist.id, candidates: candidates.map(row => row.id), url: evidence, reason: reason.trim(), reviewedOn: new Date().toISOString().slice(0, 10) });
    }
  }
  if (!prior) data.artists.push(artist);
  data.artists.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

  const text = JSON.stringify(data, null, 2) + '\n';
  replaceDirectory(file, revision, text);
  return { artist, revision: hash(text), fields: artistFields, quality };
}

module.exports = { findArtists, getArtist, saveArtist, reviewIntakeIdentities };
