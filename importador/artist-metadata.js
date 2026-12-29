const { artistCountries, artistCountryLabel, genreLabels, displayArtistLabel } = require('../src/data/artistTaxonomy.mjs');
const { artistFields, spotifyArtistId } = require('../src/data/artistIdentity.mjs');
const { validLink } = require('./artist-quality');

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

function cleanText(value, field, name) {
  if (typeof value !== 'string' || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufffd]/u.test(value))
    review(name, 'Texto no válido en ' + field);
  const clean = value.normalize('NFC').replace(/\u200b/g, '').trim().replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+/gu, ' ');
  if (/^(?:124|n\/a|undefined|null|sin datos?|pendiente|desconocido|unknown)$/iu.test(clean))
    review(name, 'Valor provisional en ' + field);
  return clean;
}

// Spotify's compilation credit is not an artist identity.
const variousArtists = '0LyfQWJT6nXafLPZqxe9Of';

function linkValue(field, value, name) {
  if (/\s|\\/u.test(value)) review(name, 'Enlace no válido en ' + field);
  let url;
  try { url = new URL(value); } catch { review(name, 'Revisa el enlace de ' + field); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port)
    review(name, 'Se requiere una dirección HTTPS válida en ' + field);
  if (field === 'spotifyUrl' && url.hostname === 'open.spotify.com') {
    const match = /^\/(?:intl-[a-z]{2}\/)?artist\/([a-zA-Z0-9]{22})\/?$/u.exec(url.pathname);
    if (match?.[1] === variousArtists) review(name, 'Various Artists no identifica a una banda en Spotify.');
    if (match) return 'https://open.spotify.com/artist/' + match[1];
  }
  if (!validLink(value, field, spotifyArtistId)) review(name, 'Revisa la plataforma de ' + field);
  return value;
}

function normalizeField(field, raw, name, manual = false) {
  if (field === 'country') return origin(raw, name);
  if (field === 'genre') return styles(raw, name, manual).join(', ');
  const value = cleanText(raw, field, name);
  if (!value) return '';
  if (field.endsWith('Url') || field === 'officialWebsite') return linkValue(field, value, name);
  return value;
}

// A failed optional field must not discard the rest of the source or block a batch.
function incomingProfile(source, name, onIssue = () => {}) {
  const profile = { ...source };
  if (String(profile.spotifyId ?? '').trim() === variousArtists ||
      String(profile.spotifyUrl ?? '').split(/[/?#]/).includes(variousArtists)) {
    onIssue([name, 'Various Artists no identifica a una banda en Spotify.'].filter(Boolean).join(' · '));
    delete profile.spotifyId;
    delete profile.spotifyUrl;
    for (const field of ['imageUrl', 'thumbnailUrl']) {
      if (/^https:\/\/(?:[\w-]+\.)*(?:scdn\.co|spotifycdn\.com)\//i.test(profile[field])) delete profile[field];
    }
  }
  for (const field of [...Object.keys(artistFields), 'bio', 'thumbnailUrl']) {
    if (!profile[field]) continue;
    try {
      const value = normalizeField(field, profile[field], name);
      if (value.length > (artistFields[field]?.[1] ?? 8000)) review(name, 'Campo demasiado largo: ' + field);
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

function approvedRow(row) {
  const item = incomingProfile(row, row.artistName, message => review('', message));
  if (item.spotifyId) {
    item.spotifyId = String(item.spotifyId).trim();
    if (item.spotifyId === variousArtists || !/^[a-zA-Z0-9]{22}$/.test(item.spotifyId) ||
        (item.spotifyUrl && spotifyArtistId(item.spotifyUrl) !== item.spotifyId))
      review(row.artistName, 'Revisa el ID y el enlace de Spotify.');
  }
  if (item.sourceUrls != null) {
    if (!Array.isArray(item.sourceUrls)) review(row.artistName, 'Revisa las fuentes.');
    item.sourceUrls = [...new Set(item.sourceUrls.map(url => normalizeField('sourceUrl', url, row.artistName)).filter(Boolean))];
  }
  if (item.sourceUrl) item.sourceUrl = normalizeField('sourceUrl', item.sourceUrl, row.artistName);
  return item;
}

module.exports = { origin, styles, artistMetadata, incomingProfile, normalizeField, approvedRow, cleanText };
