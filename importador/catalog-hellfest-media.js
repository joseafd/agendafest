const { normalizeArtistName } = require('../src/data/artistIdentity.mjs');
const { officialArtistImage } = require('../src/data/officialArtistMedia.mjs');

// Inspect only the declared image and logo of artists in the official lineup
// payload. The visible roster is still authoritative for edition and identity.
function withHellfestMedia($, year, artists) {
  const script = $('script#__NUXT_DATA__[type="application/json"][data-ssr="true"]');
  if (script.length !== 1) return artists;
  let table;
  try { table = JSON.parse(script.text()); } catch { return artists; }
  if (!Array.isArray(table) || table.length > 100_000) return artists;
  const at = index => Number.isSafeInteger(index) && index >= 0 && index < table.length ? table[index] : undefined;
  const refs = index => {
    const values = at(index);
    return Array.isArray(values) && values.length <= 600 ? values : [];
  };
  const unwrap = value => Array.isArray(value) && value.length === 2 && value[0] === 'ShallowReactive' ? at(value[1]) : value;
  const data = unwrap(at(unwrap(at(0))?.data));
  const lineup = at(data?.['page-lineup-fr--']);
  if (normalizeArtistName(at(lineup?.subtitle)) !== 'hellfest ' + year) return artists;
  const bySlug = new Map(artists.map(artist => [new URL(artist.url).pathname.split('/').pop(),
    { artist, profiles: new Map() }]));
  const ids = new Set(refs(lineup.artist_days).flatMap(ref => refs(at(ref)?.artists)));
  if (ids.size > 600) return artists;
  for (const id of ids) {
    const row = at(id);
    const entry = bySlug.get(at(row?.slug));
    if (!entry || normalizeArtistName(at(row.title)) !== normalizeArtistName(entry.artist.name)) continue;
    const url = entry.artist.url;
    const asset = field => officialArtistImage(at(at(field)?.url), url);
    const compact = field => {
      const formats = at(at(field)?.formats);
      return asset(formats?.small) || asset(formats?.thumbnail);
    };
    const hostedPhoto = officialArtistImage(at(at(row.fragolabs_raw)?.image), url);
    const imageUrl = asset(row.image) || hostedPhoto;
    // Fragolabs supplies a bounded rendition (normally 1000 px); use the
    // existing small CMS variant first, and fetch only visible tiles.
    const thumbnailUrl = compact(row.image) || hostedPhoto;
    const logoUrl = compact(row.logo) || asset(row.logo);
    const profile = { ...(imageUrl && { imageUrl }), ...(thumbnailUrl && { thumbnailUrl }), ...(logoUrl && { logoUrl }) };
    if (Object.keys(profile).length) entry.profiles.set(JSON.stringify(profile), profile);
  }
  const profiles = new Map([...bySlug.values()].filter(item => item.profiles.size === 1)
    .map(({ artist, profiles }) => [artist.url, profiles.values().next().value]));
  return artists.map(artist => profiles.has(artist.url) ? { ...artist, profile: profiles.get(artist.url) } : artist);
}

module.exports = { withHellfestMedia };
