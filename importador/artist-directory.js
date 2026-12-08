const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');

const directoryFile = path.resolve(__dirname, '../src/data/artistProfiles.json');
const identity = import('../src/data/artistIdentity.mjs');
const hash = text => createHash('sha256').update(text).digest('hex');
const idPattern = /^af-[a-f0-9]{20,32}$/;
const isRecord = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const issue = (status, message) => Object.assign(new Error(message), { status });

function readDirectory(file) {
  const text = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(text);
  if (data.version !== 1 || !Array.isArray(data.artists)) throw Error('El directorio no es válido.');
  return { data, revision: hash(text) };
}

async function findArtists(query, file = directoryFile) {
  const { normalizeArtistName } = await identity;
  if (typeof query !== 'string' || query.length > 150) throw issue(400, 'La búsqueda no es válida.');
  const key = normalizeArtistName(query);
  const { data } = readDirectory(file);
  const matching = data.artists.filter(artist => [artist.name, artist.fields.displayName, ...artist.sources.map(source => source.name)]
    .some(name => name && normalizeArtistName(name).includes(key)));
  return { total: matching.length, artists: matching.slice(0, 60).map(artist => ({
    id: artist.id, name: artist.fields.displayName || artist.name, country: artist.fields.country, genre: artist.fields.genre, locked: artist.locked.length,
  })) };
}

async function getArtist(id, file = directoryFile) {
  const { artistFields } = await identity;
  const { data, revision } = readDirectory(file);
  const artist = id === 'new' ? null : data.artists.find(row => row.id === id);
  if (id !== 'new' && !artist) throw issue(404, 'No se encontró la ficha.');
  return { artist, revision, fields: artistFields };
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
  const { artistFields, canonicalArtistSource, announcedArtistKey, spotifyArtistId } = await identity;
  if (id !== 'new' && !idPattern.test(id)) throw issue(404, 'No se encontró la ficha.');
  if (!isRecord(input) || !isRecord(input.patch) || !Array.isArray(input.locked) ||
      input.locked.length > Object.keys(artistFields).length || input.locked.some(key => typeof key !== 'string' || !Object.hasOwn(artistFields, key))) {
    throw issue(400, 'Los campos de la ficha no son válidos.');
  }
  const { data, revision } = readDirectory(file);
  if (input.revision !== revision) throw issue(409, 'El directorio cambió desde que abriste la ficha. Vuelve a abrirla antes de guardar.');
  const prior = data.artists.find(row => row.id === id);
  if (id !== 'new' && !prior) throw issue(404, 'No se encontró la ficha.');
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
    const value = raw === null ? null : raw.trim() || null;
    if (value && field.endsWith('Url') && !httpsLink(value, field, spotifyArtistId)) throw issue(400, `${label}: introduce un enlace HTTPS válido de esta plataforma.`);
    artist.fields[field] = value;
  }
  artist.locked = [...new Set(input.locked)];
  if (artist.locked.includes('spotifyUrl') && spotifyArtistId(artist.fields.spotifyUrl)) {
    const verified = spotifyArtistId(artist.fields.spotifyUrl);
    if (data.artists.some(row => row.id !== artist.id && row.verifiedSpotify === verified)) {
      throw issue(409, 'Ese perfil de Spotify ya identifica a otra ficha. Revísala antes de intentar unirlas.');
    }
    artist.verifiedSpotify = verified;
  } else {
    delete artist.verifiedSpotify;
  }
  if (!prior) data.artists.push(artist);
  data.artists.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

  const text = JSON.stringify(data, null, 2) + '\n';
  const tmp = file + '.' + randomUUID() + '.tmp';
  let written = false;
  try {
    fs.writeFileSync(tmp, text, { flag: 'wx' });
    written = true;
    // Protect both concurrent Studio edits and an intervening external edit.
    if (readDirectory(file).revision !== revision) throw issue(409, 'El directorio cambió mientras guardabas. Abre otra vez la ficha.');
    fs.renameSync(tmp, file);
    written = false;
  } finally {
    if (written) fs.unlinkSync(tmp);
  }
  return { artist, revision: hash(text), fields: artistFields };
}

module.exports = { findArtists, getArtist, saveArtist };
