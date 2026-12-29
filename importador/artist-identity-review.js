const { readFile } = require('node:fs/promises');
const resurrectionSeed = require('../src/data/resurrection2027Lineup.json');
const identity = import('../src/data/artistIdentity.mjs');
const base = 'https://raw.githubusercontent.com/joseafd/agendafest/refs/heads/';
const feeds = [
  base + 'festival-catalog-state/festival-catalog.json',
  base + 'roadburn-monitor-state/roadburn-2027.json',
];
const socialFields = ['instagramUrl', 'facebookUrl', 'tiktokUrl', 'xUrl', 'bandcampUrl'];
const identityFields = [...socialFields, 'spotifyUrl'];
const reserved = /^(accounts|account|login|reels?|share|explore|stories|privacy|events|home|search|intent|music|pages|watch|help|i|p|official|redirect|discover|settings|groups)$/;
const placeholder = /^(tba|tbc|very special guest|special guest|secret act|to be announced|to be confirmed)s?[!. ]*$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const sorted = items => [...items].sort();
const add = (map, key, value) => {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(value);
};

function canonicalSocial(field, value) {
  if (typeof value !== 'string' || value.length > 500) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
    const host = url.hostname.replace(/^(www\.|m\.)/, '');
    const path = url.pathname.toLowerCase().replace(/^\/|\/$/g, '');
    if (field === 'bandcampUrl') {
      return /^[a-z0-9-]+\.bandcamp\.com$/.test(host) && (!path || path === 'music') ? 'https://' + host + '/' : '';
    }
    if (field === 'facebookUrl' && ['facebook.com', 'fb.com'].includes(host) && path === 'profile.php') {
      const ids = url.searchParams.getAll('id');
      return ids.length === 1 && /^\d+$/.test(ids[0]) ? 'https://facebook.com/profile.php?id=' + ids[0] : '';
    }
    if (reserved.test(path)) return '';
    if (field === 'instagramUrl' && host === 'instagram.com' && /^[a-z0-9_.]+$/.test(path)) {
      return 'https://instagram.com/' + path;
    }
    if (field === 'facebookUrl' && ['facebook.com', 'fb.com'].includes(host) && /^[a-z0-9_.-]+$/.test(path)) {
      return 'https://facebook.com/' + path;
    }
    if (field === 'tiktokUrl' && host === 'tiktok.com' && /^@[a-z0-9_.-]+$/.test(path)) {
      return 'https://tiktok.com/' + path;
    }
    if (field === 'xUrl' && ['x.com', 'twitter.com'].includes(host) && /^[a-z0-9_]+$/.test(path)) {
      return 'https://x.com/' + path;
    }
  } catch { /* not a profile URL */ }
  return '';
}

function sameOrigin(a, b) {
  try { return new URL(a).origin === new URL(b).origin; }
  catch { return false; }
}

async function collectAppearances(catalog, roadburn, today) {
  const { normalizeArtistName } = await identity;
  if (!datePattern.test(today) || catalog?.version !== 1 || !Array.isArray(catalog.editions) ||
      roadburn?.version !== 1 || roadburn.edition !== 'roadburn-2027' || !Array.isArray(roadburn.artists)) {
    throw new Error('Las copias de seguimiento no son válidas para revisar identidades.');
  }
  const editions = new Map();
  for (const edition of [...catalog.editions, ...(catalog.wacken2027 ? [catalog.wacken2027] : [])]) {
    if (!edition?.id || !datePattern.test(edition.endDate) || editions.has(edition.id)) {
      throw new Error('Hay una edición no válida o repetida en el catálogo.');
    }
    if (edition.endDate >= today && Array.isArray(edition.lineupWatch?.artists)) {
      editions.set(edition.id, edition.lineupWatch.artists.filter(a => sameOrigin(a?.url, edition.lineup)));
    }
  }
  if (today <= '2027-04-18') editions.set(roadburn.edition, roadburn.artists
    .filter(a => sameOrigin(a?.url, 'https://roadburn.com/') && /^\/band\/[^/]+\/?$/.test(new URL(a.url).pathname))
    .map(a => ({ name: a.title, url: a.url })));
  if (today <= '2027-07-03') {
    const roster = new Map(resurrectionSeed.artists.map(name =>
      [normalizeArtistName(name), { name, url: resurrectionSeed.source }]));
    const watch = catalog.resurrectionLineup;
    if (watch && (watch.editionId !== 'resurrection-fest-2027' || !Array.isArray(watch.changes))) {
      throw new Error('La copia de seguimiento de Resurrection Fest no es válida.');
    }
    for (const change of watch?.changes ?? []) {
      const key = normalizeArtistName(change.artist);
      if (!key || !sameOrigin(change.source, resurrectionSeed.source)) continue;
      if (change.kind === 'cancellation') roster.delete(key);
      if (change.kind === 'addition' && !roster.has(key)) roster.set(key, { name: change.artist, url: change.source });
    }
    editions.set('resurrection-fest-2027', [...roster.values()]);
  }
  return [...editions].flatMap(([edition, artists]) => artists.map(artist => ({ ...artist, edition })));
}

function referenceIndex(artists, announcedArtistKey) {
  const sources = new Map(), spotify = new Map();
  for (const artist of artists) {
    for (const source of artist.sources) {
      const key = announcedArtistKey(source.name, source.url);
      if (key) add(sources, key, artist);
    }
    if (artist.verifiedSpotify) add(spotify, artist.verifiedSpotify, artist);
  }
  return { sources, spotify };
}

function conflictsFor(entities, normalizeLink) {
  const conflicts = new Set(entities.flatMap(entity => entity.appearances.flatMap(a => a.sourceConflicts ?? [])));
  if (entities.some(entity => entity.appearances.some(a => a.ambiguous))) conflicts.add('asociacion-ambigua');
  for (const field of identityFields) {
    const accounts = new Set(entities.flatMap(entity => [...(entity.links.get(field) ?? [])]));
    const protectedAbsence = entities.some(({ record }) => record?.locked.includes(field) && !record.fields[field]);
    if (accounts.size > 1 || (accounts.size && protectedAbsence)) conflicts.add(field);
  }
  const protectedValues = new Map();
  for (const { record } of entities) {
    for (const field of record?.locked ?? []) {
      const value = record.fields[field] ?? null;
      add(protectedValues, field, normalizeLink(field, value) || value);
    }
  }
  for (const [field, values] of protectedValues) if (values.size > 1) conflicts.add(field);
  return sorted(conflicts);
}

function evidenceFor(entities, owners, discarded) {
  const witnesses = new Map();
  for (const entity of entities) {
    for (const field of socialFields) {
      for (const url of entity.links.get(field) ?? []) {
        if (owners.get(url).size !== 1) {
          discarded.add(url);
          continue;
        }
        add(witnesses, url, entity);
      }
    }
  }
  // Group by exact witness set. Never chain A↔B and B↔C into A↔C.
  const subsets = new Map();
  for (const [url, witnessesForUrl] of witnesses) {
    if (witnessesForUrl.size < 2) continue;
    const members = [...witnessesForUrl];
    if (new Set(members.flatMap(member => member.appearances.map(a => a.edition))).size < 2) continue;
    const key = JSON.stringify(sorted(members.map(member => member.key)));
    if (!subsets.has(key)) subsets.set(key, { members, urls: [] });
    subsets.get(key).urls.push(url);
  }
  const alternatives = [...subsets.values()].sort((a, b) => b.members.length - a.members.length);
  const widest = alternatives[0];
  if (!widest) return { urls: [], members: [], overlap: false };
  return {
    urls: sorted(widest.urls), members: widest.members,
    overlap: alternatives.some(other => other.members.some(member => !widest.members.includes(member))),
  };
}

function describeEntity({ record, appearances }) {
  return {
    id: record?.id ?? null,
    name: record?.fields.displayName ?? record?.name ?? appearances[0].name,
    lockedFields: sorted(record?.locked ?? []),
    scheduledReferences: record?.scheduled.length ?? 0,
    appearances: appearances.map(({ edition, name, url, observedProfiles }) => ({ edition, name, url, observedProfiles })),
    studioProfiles: appearances[0].studioProfiles,
  };
}

function rank(entity, fields) {
  const { record, appearances } = entity;
  const usefulFields = Object.keys(fields).filter(field => {
    if (record?.locked.includes(field) || record?.fields[field] === null) return Boolean(record.fields[field]);
    return Boolean(record?.fields[field] || appearances.some(a => a.profile?.[field]));
  }).length;
  const savedFields = Object.keys(fields).filter(field => Boolean(record?.fields[field])).length;
  return [Number(Boolean(record)), Number(Boolean(record?.locked.length)), Number(Boolean(record?.verifiedSpotify)), savedFields, usefulFields];
}

async function reviewArtistIdentities(appearances, directory) {
  const { announcedArtistKey, artistFields, artistSearchKey, normalizeArtistName, spotifyArtistId } = await identity;
  const normalizeLink = (field, value) => field === 'spotifyUrl' ? spotifyArtistId(value) : canonicalSocial(field, value);
  const lookup = referenceIndex(directory, announcedArtistKey);
  const groups = new Map(), owners = new Map(), editions = new Map(), seen = new Set();
  let excluded = 0;
  for (const a of appearances) {
    const source = announcedArtistKey(a.name, a.url), key = artistSearchKey(a.name);
    if (!key || !source || placeholder.test(a.name.trim())) {
      excluded++;
      continue;
    }
    const ref = JSON.stringify([a.edition, source]);
    if (seen.has(ref)) continue;
    seen.add(ref);
    const records = lookup.sources.get(source) ?? new Set(
      [...(lookup.spotify.get(spotifyArtistId(a.savedSpotifyUrl ?? a.profile?.spotifyUrl)) ?? [])].filter(record =>
        [record.name, record.fields.displayName, ...record.sources.map(s => s.name)].some(alias =>
          alias && normalizeArtistName(alias) === normalizeArtistName(a.name))),
    );
    const record = records.size === 1 ? [...records][0] : undefined;
    if (!groups.has(key)) groups.set(key, new Map());
    const entities = groups.get(key);
    const entityKey = record?.id ?? ref;
    if (!entities.has(entityKey)) entities.set(entityKey, { key: entityKey, record, appearances: [], links: new Map() });
    const entity = entities.get(entityKey);
    const observedProfiles = {}, studioProfiles = {};
    entity.appearances.push({ ...a, ambiguous: records.size > 1, observedProfiles, studioProfiles });
    for (const field of identityFields) {
      // Only a published snapshot or an explicit Studio verification is evidence.
      // Historic unlocked links and shared videos are not corroboration.
      const observed = normalizeLink(field, a.profile?.[field]);
      const verified = field === 'spotifyUrl' ? record?.verifiedSpotify :
        (record?.locked.includes(field) ? normalizeLink(field, record.fields[field]) : '');
      const link = value => field === 'spotifyUrl' ? 'https://open.spotify.com/artist/' + value : value;
      if (observed) observedProfiles[field] = link(observed);
      if (verified) studioProfiles[field] = link(verified);
      for (const value of [observed, verified].filter(Boolean)) {
        add(entity.links, field, value);
        add(owners, value, key);
      }
    }
    editions.set(a.edition, (editions.get(a.edition) ?? 0) + 1);
  }
  const summary = { alreadyLinked: 0, strong: 0, single: 0, partial: 0, insufficient: 0, conflict: 0 };
  const proposals = [], pending = [];
  for (const key of sorted(groups.keys())) {
    const entities = [...groups.get(key).values()];
    if (new Set(entities.flatMap(entity => entity.appearances.map(a => a.edition))).size < 2) continue;
    if (entities.length === 1) {
      summary.alreadyLinked++;
      continue;
    }
    const conflicts = conflictsFor(entities, normalizeLink), discarded = new Set();
    const { urls, members, overlap } = evidenceFor(entities, owners, discarded);
    if (overlap) conflicts.push('coincidencias-no-transitivas');
    const status = conflicts.length ? 'conflict' : members.length === 0 ? 'insufficient' :
      members.length < entities.length ? 'partial' : urls.length >= 2 ? 'strong' : 'single';
    const row = {
      key, status, sharedProfiles: urls, discardedSharedProfiles: sorted(discarded), conflicts,
      identities: entities.map(entity => ({ ...describeEntity(entity), corroborated: members.includes(entity) })),
    };
    summary[status]++;
    if (status === 'strong') {
      const recommended = [...entities].sort((a, b) => {
        const left = rank(a, artistFields), right = rank(b, artistFields);
        return right[0] - left[0] || right[1] - left[1] || right[2] - left[2] || right[3] - left[3] || right[4] - left[4] ||
          a.key.localeCompare(b.key);
      })[0];
      proposals.push({ ...row, recommended: describeEntity(recommended) });
    } else {
      pending.push(row);
    }
  }
  return { version: 1, mode: 'proposal-only', appearances: seen.size, excluded,
    editions: Object.fromEntries([...editions].sort(([a], [b]) => a.localeCompare(b))), summary, proposals, pending };
}

async function readFeed(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: 'error' });
  if (!response.ok) throw new Error('No se pudo leer el seguimiento público: HTTP ' + response.status);
  return response.json();
}

const readLiveFeeds = () => Promise.all(feeds.map(readFeed));

async function buildContrastReview(appearances, artists, { catalog, today, ...options }) {
  const { contrastSources, summarizeContrast } = require('./artist-source-contrast');
  const baseline = await reviewArtistIdentities(appearances, artists);
  const first = await contrastSources(appearances, baseline, { catalog, today, ...options });
  const preview = await reviewArtistIdentities(summarizeContrast(appearances, baseline, first).enriched, artists);
  const original = new Set(baseline.proposals.map(row => row.key));
  const added = preview.proposals.filter(row => !original.has(row.key));
  const allProposals = { ...baseline, proposals: [...baseline.proposals, ...added] };
  const observations = added.length ? await contrastSources(appearances, { proposals: added, pending: [] },
    { catalog, today, ...options, previous: first, onlyProposals: true }) : first;
  const { enriched, coverage } = summarizeContrast(appearances, allProposals, observations);
  const report = await reviewArtistIdentities(enriched, artists);
  // Recheck the actual final candidates, not an earlier version of the proposal.
  const { checks } = summarizeContrast(appearances, report, observations);
  const earlier = new Map([...baseline.proposals, ...baseline.pending].map(row => [row.key, row.status]));
  const changes = [...report.proposals, ...report.pending].filter(row => earlier.get(row.key) !== row.status)
    .map(row => ({ key: row.key, before: earlier.get(row.key), after: row.status }));
  report.contrast = { coverage, baseline: baseline.summary, checks, changes };
  return { report, observations };
}

async function run(args) {
  const contrast = args.includes('--contrast');
  args = args.filter(arg => arg !== '--contrast');
  if (args.length !== 0 && args.length !== 2) {
    throw new Error('Uso: npm --prefix importador run review:artists [-- [--contrast] [catalogo.json roadburn.json]]');
  }
  const [catalog, roadburn] = await (args.length
    ? Promise.all(args.map(file => readFile(file, 'utf8').then(JSON.parse)))
    : readLiveFeeds());
  const { artists } = JSON.parse(await readFile(require.resolve('../src/data/artistProfiles.json'), 'utf8'));
  const today = new Date().toISOString().slice(0, 10);
  const appearances = await collectAppearances(catalog, roadburn, today);
  const report = contrast ? (await buildContrastReview(appearances, artists, { catalog, today })).report :
    await reviewArtistIdentities(appearances, artists);
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}

if (require.main === module) run(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { placeholder, collectAppearances, reviewArtistIdentities, canonicalSocial, readLiveFeeds, buildContrastReview };
