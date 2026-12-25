const { setTimeout: delay } = require('node:timers/promises');
const { load } = require('./html-reader');
const { readArtistProfile } = require('./catalog-artist-profiles');
const { canonicalSocial } = require('./artist-identity-review');
const identity = import('../src/data/artistIdentity.mjs');
const socialFields = ['instagramUrl', 'facebookUrl', 'tiktokUrl', 'xUrl', 'bandcampUrl'];
const fields = [...socialFields, 'spotifyUrl'];
const sites = {
  'roadburn-2027': {
    origin: 'https://roadburn.com', path: /^\/band\/[\p{L}\p{M}\p{N}†‡-]+\/?$/u,
    heading: '.portfolio-body .post-content h1',
    links: '.portfolio-body .post-content .uncode_text_column:is(.instagram,.facebook,.spotify,.tiktok,.twitter,.bandcamp) a[href]',
  },
  'copenhell-2027': {
    origin: 'https://copenhell.dk', path: /^\/(?:en\/)?artist\/[a-z\d-]+\/?$/,
    heading: 'main > article > header h1', links: 'main > article a[href]',
  },
  'hellfest-2027': { origin: 'https://hellfest.fr', path: /^\/artiste\/[^/]+\/?$/, existingParser: 'hellfest' },
  'graspop-metal-meeting-2027': { origin: 'https://www.graspop.be', path: /^\/en\/bands\/[^/]+\/?$/, existingParser: 'graspop-metal-meeting' },
};
const ref = ({ edition, name, url }) => JSON.stringify([edition, name, url]);
const withoutSlash = url => url.replace(/\/$/, '');
const unavailableReason = error => /^HTTP \d{3}$/.test(error?.message ?? '') ? error.message : 'fuente-no-accesible-o-no-corroborada';

function checkedPage(appearance) {
  const site = sites[appearance.edition];
  if (!site) return;
  try {
    const url = new URL(appearance.url);
    if (url.origin === site.origin && site.path.test(decodeURIComponent(url.pathname)) && !url.search &&
        !url.hash && !url.username && !url.password) return site;
  } catch { /* not an eligible source */ }
}

function spotifyLink(value) {
  try {
    const url = new URL(value);
    if (url.origin !== 'https://open.spotify.com' || url.username || url.password) return '';
    const id = /^\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?artist\/([A-Za-z0-9]{22})\/?$/i.exec(url.pathname)?.[1];
    return id ? 'https://open.spotify.com/artist/' + id : '';
  } catch { return ''; }
}

const normalize = (field, value) => field === 'spotifyUrl' ? spotifyLink(value) : canonicalSocial(field, value);

async function readProfile(appearance, $) {
  const site = checkedPage(appearance);
  if (!site) return { state: 'unsupported' };
  if (site.existingParser) {
    const evidence = readArtistProfile({ festivalId: site.existingParser }, { ...appearance, url: withoutSlash(appearance.url) }, $, { identityEvidence: true });
    if (!evidence) return { state: 'unconfirmed' };
    const selector = site.existingParser === 'hellfest' ? '.artist__socials a[href]' : '.artist-head__socials a[href]';
    const scoped = new Set($(selector).toArray());
    const outside = new Set();
    $('a[href]').each((_, node) => {
      if (scoped.has(node)) return;
      for (const field of fields) {
        const value = normalize(field, $(node).attr('href'));
        if (value) outside.add(value);
      }
    });
    const conflicts = new Set(evidence.conflicts.filter(field => fields.includes(field)));
    const profile = Object.fromEntries(fields.map(field => [field, normalize(field, evidence.profile[field])])
      .filter(([field, value]) => {
        if (value && outside.has(value)) conflicts.add(field);
        return value && !outside.has(value);
      }));
    return { state: 'read', profile, conflicts: [...conflicts] };
  }
  const { normalizeArtistName } = await identity;
  const title = $(site.heading);
  const canonical = $('link[rel="canonical"]').attr('href');
  if (title.length !== 1 || normalizeArtistName(title.text()) !== normalizeArtistName(appearance.name) ||
      !checkedPage({ ...appearance, url: canonical }) ||
      withoutSlash(decodeURIComponent(new URL(canonical).pathname)) !==
        withoutSlash(decodeURIComponent(new URL(appearance.url).pathname))) return { state: 'unconfirmed' };

  const values = new Map(), outside = new Set();
  const links = $(site.links).toArray();
  const allowed = new Set(links);
  $('a[href]').each((_, node) => {
    if (allowed.has(node)) return;
    for (const field of fields) {
      const value = normalize(field, $(node).attr('href'));
      if (value) outside.add(value);
    }
  });
  for (const node of links) {
    const anchor = $(node);
    if (anchor.closest('nav, footer, aside').length) continue;
    for (const field of fields) {
      const value = normalize(field, anchor.attr('href'));
      if (!value || outside.has(value)) continue;
      if (!values.has(field)) values.set(field, new Set());
      values.get(field).add(value);
    }
  }
  const conflicts = [...values].filter(([, links]) => links.size > 1).map(([field]) => field);
  const profile = Object.fromEntries([...values].filter(([, links]) => links.size === 1)
    .map(([field, links]) => [field, [...links][0]]));
  return { state: 'read', profile, conflicts };
}

// These are dedicated public artist sources already present in the catalog.
// Never follow a social link or fall back to another source after a redirect.
async function download(url, limit) {
  const response = await fetch(url, { signal: AbortSignal.timeout(7000), redirect: 'error' });
  if (!response.ok || !response.body) throw new Error('HTTP ' + response.status);
  const reader = response.body.getReader(), chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) throw new Error('La fuente supera el tamaño permitido.');
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString('utf8');
  } finally { await reader.cancel(); }
}

async function contrastSources(appearances, baseline,
  { catalog, today, getPage, getJson, pause = delay, previous = new Map(), onlyProposals = false }) {
  const readPage = getPage ?? (async url => load(await download(url, 2 * 1024 * 1024)));
  const readJson = getJson ?? (async url => JSON.parse(await download(url, 4 * 1024 * 1024)));
  const results = new Map(previous);
  const pending = new Set(baseline.pending.flatMap(row => row.identities.flatMap(entity => entity.appearances.map(ref))));
  const strong = new Set(baseline.proposals.flatMap(row => row.identities.flatMap(entity => entity.appearances.map(ref))));
  const queues = Object.keys(sites).map(edition => {
    const pool = appearances.filter(a => a.edition === edition && checkedPage(a) && !results.has(ref(a)) &&
      (!onlyProposals || strong.has(ref(a))));
    if (edition === 'roadburn-2027') return pool.sort((a, b) => Number(pending.has(ref(b))) - Number(pending.has(ref(a)))).slice(0, 50);
    if (edition === 'copenhell-2027') return pool.filter(a => pending.has(ref(a)) || strong.has(ref(a))).slice(0, 10);
    return pool.filter(a => strong.has(ref(a))).slice(0, 45);
  });
  const deadline = Date.now() + 110_000;
  const { normalizeArtistName } = await identity;
  await Promise.all([
    ...queues.map(async queue => {
      let failures = 0;
      for (const a of queue) {
        if (failures >= 3 || Date.now() > deadline) break;
        try {
          // Both WordPress artist routes append a trailing slash. Use the same
          // canonical path directly rather than allowing redirects.
          const url = ['roadburn-2027', 'copenhell-2027'].includes(a.edition) ? withoutSlash(a.url) + '/' : a.url;
          results.set(ref(a), await readProfile(a, await readPage(url)));
          failures = 0;
        } catch (error) {
          results.set(ref(a), { state: 'unavailable', reason: unavailableReason(error) });
          failures++;
        }
        await pause(250);
      }
    }),
    (async () => {
      const queue = appearances.filter(a => a.edition === 'wacken-open-air-2027' && strong.has(ref(a)) && !results.has(ref(a)));
      if (!queue.length) return;
      try {
        if (!Number.isSafeInteger(catalog.wacken2027?.dataEventId)) throw new Error('No matching catalog edition');
        const { observeWacken, urls: wackenUrls } = require('./catalog-wacken');
        const fresh = await observeWacken({ tickets: await readPage(wackenUrls.tickets), getPage: readPage, getJson: readJson,
          today, previousEventId: catalog.wacken2027.dataEventId, identityEvidence: true });
        const byUrl = new Map(fresh.artists.map(a => [a.url, a]));
        for (const a of queue) {
          const current = byUrl.get(a.url);
          results.set(ref(a), current && normalizeArtistName(current.name) === normalizeArtistName(a.name)
            ? { state: 'read', profile: current.profile ?? {}, conflicts: current.identityConflicts ?? [] } : { state: 'unconfirmed' });
        }
      } catch (error) {
        for (const a of queue) results.set(ref(a), { state: 'unavailable', reason: unavailableReason(error) });
      }
    })(),
  ]);
  return results;
}

function summarizeContrast(appearances, baseline, fresh) {
  const coverage = {};
  const enriched = appearances.map(a => {
    const count = coverage[a.edition] ??= { appearances: 0, checked: 0, read: 0, withNewLinks: 0, disagreements: 0,
      newSocialProfiles: 0, newSpotifyProfiles: 0 };
    count.appearances++;
    const live = fresh.get(ref(a));
    if (!live) return a;
    count.checked++;
    if (live.state !== 'read') return a;
    count.read++;
    const conflicts = new Set(live.conflicts);
    const profile = { ...a.profile };
    const added = [];
    for (const field of fields) {
      const prior = normalize(field, a.profile?.[field]), value = normalize(field, live.profile[field]);
      if (value && prior && prior !== value) conflicts.add(field);
      if (value && !prior) {
        profile[field] = value;
        added.push(field);
      }
    }
    if (added.length && !conflicts.size) {
      count.withNewLinks++;
      if (added.some(field => socialFields.includes(field))) count.newSocialProfiles++;
      if (added.includes('spotifyUrl')) count.newSpotifyProfiles++;
    }
    if (conflicts.size) count.disagreements++;
    // Keep the original data used to attach identities. A newer Spotify link is
    // evidence to review here, never a new directory association by itself.
    return { ...a, profile: conflicts.size ? a.profile : profile, savedSpotifyUrl: a.profile?.spotifyUrl ?? '',
      sourceConflicts: [...conflicts] };
  });
  const checks = baseline.proposals.map(proposal => {
    const conflicts = new Set();
    const accounts = new Map(fields.map(field => [field, new Set()]));
    const witnesses = proposal.identities.map(entity => entity.appearances.map(a => {
      const current = fresh.get(ref(a));
      for (const field of current?.conflicts ?? []) conflicts.add(field);
      const urls = [];
      for (const field of fields) {
        const prior = normalize(field, a.observedProfiles[field]);
        const value = normalize(field, current?.profile?.[field]);
        if (prior && value && prior !== value) conflicts.add(field);
        if (value) {
          accounts.get(field).add(value);
          urls.push(value);
        }
        const locked = normalize(field, entity.studioProfiles[field]);
        if (locked && value && locked !== value) conflicts.add(field);
      }
      return { edition: a.edition, name: a.name, url: a.url, state: current?.state ?? 'not-checked', urls,
        ...(current?.reason && { reason: current.reason }) };
    }));
    for (const [field, values] of accounts) if (values.size > 1) conflicts.add(field);
    const matched = proposal.sharedProfiles.filter(url => witnesses.flat().every(source => source.urls.includes(url)));
    const complete = witnesses.flat().every(source => source.state === 'read');
    return { key: proposal.key, status: conflicts.size ? 'conflict' : complete && matched.length >= 2 ? 'confirmed' : 'incomplete',
      matched, conflicts: [...conflicts].sort(), witnesses: witnesses.flat() };
  });
  return { enriched, coverage, checks };
}

module.exports = { readProfile, contrastSources, summarizeContrast };
