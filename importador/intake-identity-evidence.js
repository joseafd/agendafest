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

module.exports = { createIntakeEvidence };
