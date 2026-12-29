const { artistCountries, artistCountryLabel, genreLabels, displayArtistLabel } = require('../src/data/artistTaxonomy.mjs');

function review(name, reason) {
  throw Object.assign(new Error([name, reason].filter(Boolean).join(' · ')), { status: 400 });
}

function origin(value, name) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const countries = artistCountries(raw);
  if (!countries.length || countries.some(item => !item.code) ||
      raw.replaceAll('Espa\uFFFD\uFFFDa', '').includes('\uFFFD')) {
    review(name, 'Revisa el país de origen: ' + raw);
  }
  return [...new Set(countries.map(({ label, code }) => artistCountryLabel(label, code, 'es')))].join(' / ');
}

// Automatic sources are ranked. Manual input must never silently lose a third choice.
function styles(value, name, manual = false) {
  const raw = Array.isArray(value) ? value.filter(Boolean).join(', ') : String(value ?? '').trim();
  if (/^(?:n\s*\/\s*a|unknown|desconocido|pendiente|sin datos?)$/iu.test(raw))
    review(name, 'Revisa los géneros musicales: ' + raw);
  const labels = genreLabels(raw);
  if ((raw && !labels.length) || labels.some(label => !/\p{L}/u.test(label) || label.includes('\uFFFD')))
    review(name, 'Revisa los géneros musicales: ' + raw);
  if (manual && labels.length > 2) review(name, 'Indica como máximo dos géneros distintos.');
  return labels.slice(0, 2).map(label => displayArtistLabel(label, 'es'));
}

function artistMetadata(item) {
  const name = item.artistName || item.name;
  return {
    country: origin(item.country, name),
    genres: styles(String(item.genre ?? '').trim() || item.spotifyGenres || [], name),
  };
}

// A failed optional field must not discard the rest of the source or block a batch.
function incomingProfile(source, name, onIssue = () => {}) {
  const profile = { ...source };
  for (const field of ['country', 'genre']) {
    if (!profile[field]) continue;
    try {
      const value = field === 'country' ? origin(profile.country, name) : styles(profile.genre, name).join(', ');
      if (value) profile[field] = value;
      else delete profile[field];
    } catch (error) {
      if (error.status !== 400) throw error;
      delete profile[field];
      onIssue(error.message);
    }
  }
  return profile;
}

module.exports = { origin, styles, artistMetadata, incomingProfile };
