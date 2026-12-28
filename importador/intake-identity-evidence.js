// One unique, exact artist account is sufficient; shared or conflicting
// accounts are not evidence of identity.
const { canonicalSocial } = require('./artist-identity-review');
const { reviewedIdentity } = require('./catalog-rock-imperium-review');
const identity = import('../src/data/artistIdentity.mjs');
const fields = ['instagramUrl', 'facebookUrl', 'tiktokUrl', 'xUrl', 'bandcampUrl'];

async function createIntakeEvidence(edition, directory) {
  const { normalizeArtistName } = await identity;
  const index = new Map(), ids = new Map(), rosterOwners = new Map();
  const add = (map, key, row) => { if (key) { const set = map.get(key) ?? new Set(); set.add(row); map.set(key, set); } };
  for (const row of directory) {
    add(ids, row.verifiedSpotify, row);
    for (const field of fields) add(index, canonicalSocial(field, row.fields?.[field]), row);
  }
  for (const row of edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? []) {
    for (const field of fields) add(rosterOwners, canonicalSocial(field, row.profile?.[field]), normalizeArtistName(row.name));
  }
  return appearance => {
    const reviewed = reviewedIdentity(edition, appearance, directory);
    if (reviewed) return reviewed;
    const accounts = fields.map(field => [field, canonicalSocial(field, appearance.profile?.[field])]).filter(([, url]) => url);
    if (!accounts.length || accounts.some(([, url]) => rosterOwners.get(url)?.size !== 1)) return;
    const owned = accounts.map(([field, url]) => [field, url, [...(index.get(url) ?? [])]]);
    const matches = owned.filter(([, , owners]) => owners.length === 1);
    if (!matches.length || owned.some(([, , owners]) => owners.length > 1)) return;
    const owner = matches[0][2][0];
    if (!matches.every(([, , owners]) => owners[0] === owner) || (owner.verifiedSpotify && ids.get(owner.verifiedSpotify)?.size !== 1)) return;
    if (accounts.some(([field, url]) => {
      const current = owner.fields?.[field];
      return current === null || (owner.locked?.includes(field) && !current) || (current && canonicalSocial(field, current) !== url);
    })) return;
    return { artistId: owner.id, spotifyId: owner.verifiedSpotify, social: true, prior: matches[0][1], witness: matches[1]?.[1] || appearance.url || edition.posterLineup?.source, extra: appearance.url,
      reason: 'Coincide una cuenta artística única con una ficha del directorio.' };
  };
}

// A prior festival profile is evidence only for its existing owner. Never copy
// its fields into the directory or infer ownership from a display name.
function hasSocial(profile) {
  return fields.some(field => canonicalSocial(field, profile?.[field]));
}

async function matchPriorSocial(appearance, prior, record, directory, roster) {
  const { spotifyArtistId } = await identity;
  const incoming = appearance.profile;
  const ids = new Set([record.verifiedSpotify, ...[incoming, prior, record.fields]
    .map(profile => spotifyArtistId(profile?.spotifyUrl))].filter(Boolean));
  if (ids.size > 1 || (ids.size && (record.fields.spotifyUrl === null ||
      (record.locked.includes('spotifyUrl') && !record.fields.spotifyUrl)))) return;
  if (ids.size && directory.some(other => other !== record &&
      (ids.has(other.verifiedSpotify) || ids.has(spotifyArtistId(other.fields.spotifyUrl))))) return;
  let shared;
  for (const field of fields) {
    const current = canonicalSocial(field, incoming?.[field]);
    const previous = canonicalSocial(field, prior?.[field]);
    if (!current && !previous) continue;
    const stored = record.fields[field];
    if (stored === null || (record.locked.includes(field) && !stored)) return;
    const account = current || previous;
    if ((stored && canonicalSocial(field, stored) !== account) || (current && previous && current !== previous)) return;
    if (directory.some(other => other !== record && canonicalSocial(field, other.fields[field]) === account) ||
        roster.some(other => other !== appearance && canonicalSocial(field, other.profile?.[field]) === account)) return;
    if (current && previous) shared = account;
  }
  return shared;
}

module.exports = { createIntakeEvidence, hasSocial, matchPriorSocial };
