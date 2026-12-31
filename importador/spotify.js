const https = require('https');

// Cache access token in memory
let cachedAccessToken = null;
let tokenExpiresAt = 0;

function isSpotifyConfigured() {
  return process.env.SPOTIFY_ENABLED !== 'false' &&
    Boolean(process.env.SPOTIFY_CLIENT_ID?.trim() && process.env.SPOTIFY_CLIENT_SECRET?.trim());
}

function spotifyFailure(error) {
  if (error?.status === 401) return 'auth_error';
  if (error?.status === 403) return 'forbidden';
  if (error?.status === 429) return 'rate_limited';
  if (['ENOTFOUND', 'EAI_AGAIN'].includes(error?.code ?? error?.cause?.code)) return 'dns_error';
  return 'api_error';
}

/**
 * Retrieves Spotify access token using Client Credentials Flow.
 * @returns {Promise<string>}
 */
function getSpotifyAccessToken() {
  return new Promise((resolve, reject) => {
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

    if (!isSpotifyConfigured()) {
      return reject(new Error('Faltan credenciales de Spotify en .env'));
    }

    // Check if token is still valid (with 60s buffer)
    if (cachedAccessToken && Date.now() < tokenExpiresAt - 60000) {
      return resolve(cachedAccessToken);
    }

    const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const postData = 'grant_type=client_credentials';

    const options = {
      hostname: 'accounts.spotify.com',
      port: 443,
      path: '/api/token',
      method: 'POST',
      headers: {
        'Authorization': `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 10000
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        if (res.statusCode !== 200) {
          return reject(Object.assign(new Error(`Fallo de autenticación Spotify (HTTP ${res.statusCode})`), { status: res.statusCode }));
        }

        try {
          const body = JSON.parse(data);
          if (!body.access_token || typeof body.access_token !== 'string') throw Error();
          cachedAccessToken = body.access_token;
          tokenExpiresAt = Date.now() + (body.expires_in * 1000);
          resolve(cachedAccessToken);
        } catch (e) {
          reject(new Error('Respuesta de token Spotify inválida.'));
        }
      });
    });

    req.on('error', (err) => reject(Object.assign(new Error('Error de conexión con Spotify.'), { code: err.code })));
    req.on('timeout', () => req.destroy(new Error('Tiempo de conexión Spotify agotado.')));
    req.write(postData);
    req.end();
  });
}

/**
 * The legacy simulated responses are confined to tests.
 * @param {string} artistName
 * @returns {Promise<object|null>} Artist metadata or null.
 */
function searchSpotifyArtistDetailed(artistName) {
  return new Promise((resolve, reject) => {
    const provider = process.env.AI_PROVIDER || 'mock';

    const cleanName = artistName.trim();

    if (process.env.NODE_ENV === 'test' && provider === 'mock') {
      // Deterministic Mock Database for typical bands
      const lower = cleanName.toLowerCase();
      
      if (lower === 'annisokay') {
        return resolve({
          spotifyId: '7lAi1Cv19DsukgGjbZQxFg',
          name: 'Annisokay',
          popularity: 58,
          genres: ['post-hardcore', 'metalcore', 'german metalcore'],
          url: 'https://open.spotify.com/artist/7lAi1Cv19DsukgGjbZQxFg'
        });
      }
      
      if (lower === 'gojira') {
        return resolve({
          spotifyId: '0PFtn5NtBbbUN6S5H1bwTu',
          name: 'Gojira',
          popularity: 69,
          genres: ['french metal', 'progressive metal', 'french death metal'],
          url: 'https://open.spotify.com/artist/0PFtn5NtBbbUN6S5H1bwTu'
        });
      }

      if (lower === 'rise against') {
        return resolve({
          spotifyId: '6ue0W5wPr4pmKVbgui45bp',
          name: 'Rise Against',
          popularity: 71,
          genres: ['punk', 'melodic hardcore', 'modern rock'],
          url: 'https://open.spotify.com/artist/6ue0W5wPr4pmKVbgui45bp'
        });
      }

      // Fallback deterministic mock ID based on simple hash
      let hash = 0;
      for (let i = 0; i < lower.length; i++) {
        hash = lower.charCodeAt(i) + ((hash << 5) - hash);
      }
      const hexHash = Math.abs(hash).toString(16).padEnd(22, 'x').substring(0, 22);

      return resolve({
        spotifyId: hexHash,
        name: cleanName,
        popularity: Math.floor(Math.random() * 40) + 15,
        genres: ['rock', 'alternative'],
        url: `https://open.spotify.com/artist/${hexHash}`
      });
    }

    if (!isSpotifyConfigured()) {
      const err = new Error('Spotify no está configurado.');
      err.code = 'SPOTIFY_NOT_CONFIGURED';
      return reject(err);
    }

    // Call real Spotify API
    getSpotifyAccessToken()
      .then((token) => {
        const path = `/v1/search?q=${encodeURIComponent(cleanName)}&type=artist&limit=5`;
        const options = {
          hostname: 'api.spotify.com',
          port: 443,
          path: path,
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'User-Agent': 'AgendaFest-Importador-Spotify/1.0.0'
          },
          timeout: 10000
        };

        const req = https.request(options, (res) => {
          let data = '';
          res.on('data', (chunk) => data += chunk);
          res.on('end', () => {
            if (res.statusCode !== 200) {
              const err = new Error(`Spotify respondió HTTP ${res.statusCode}.`);
              err.code = res.statusCode === 401 ? 'SPOTIFY_AUTH_ERROR' : 'SPOTIFY_API_ERROR';
              return reject(err);
            }

            try {
              const body = JSON.parse(data);
              const items = body.artists.items;
              if (!items || items.length === 0) {
                return resolve(null);
              }

              const { spotifySearchKey, selectPhotos } = require('./catalog-spotify-photos');
              const matches = items.filter(item => spotifySearchKey(item.name) === spotifySearchKey(cleanName));
              if (matches.length !== 1) return resolve(null);
              const bestMatch = matches[0];
              resolve({
                spotifyId: bestMatch.id,
                name: bestMatch.name,
                popularity: bestMatch.popularity,
                genres: bestMatch.genres,
                url: bestMatch.external_urls.spotify,
                imageUrl: selectPhotos(bestMatch, bestMatch.id)?.imageUrl || ''
              });
            } catch (e) {
              const err = new Error('Spotify devolvió una respuesta inválida.');
              err.code = 'SPOTIFY_API_ERROR';
              reject(err);
            }
          });
        });

        req.on('error', () => {
          const err = new Error('No se pudo conectar con Spotify.');
          err.code = 'SPOTIFY_API_ERROR';
          reject(err);
        });
        req.end();
      })
      .catch((cause) => {
        const err = new Error('Spotify rechazó las credenciales configuradas.');
        err.code = cause.code || 'SPOTIFY_AUTH_ERROR';
        reject(err);
      });
  });
}

// Compatibilidad con consumidores que sólo necesitan datos o null.
async function searchSpotifyArtist(artistName) {
  try {
    return await searchSpotifyArtistDetailed(artistName);
  } catch (_) {
    return null;
  }
}

// Direct lookup for the catalog. Unlike the historic name search, this never
// uses the AI mock provider or invents an artist ID.
async function getSpotifyArtistById(id, { request = fetch, token = getSpotifyAccessToken } = {}) {
  if (!/^[A-Za-z0-9]{22}$/.test(id)) throw new Error('ID de Spotify no válido.');
  const accessToken = await token();
  const response = await request(`https://api.spotify.com/v1/artists/${id}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Object.assign(new Error(`Spotify HTTP ${response.status}`), { status: response.status });
  return response.json();
}

async function findSpotifyArtistCandidates(name, { request = fetch, token = getSpotifyAccessToken } = {}) {
  if (typeof name !== 'string' || !name.trim() || name.length > 150) return [];
  const accessToken = await token();
  const params = new URLSearchParams({ q: name, type: 'artist', limit: '5' });
  const response = await request(`https://api.spotify.com/v1/search?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Object.assign(new Error(`Spotify HTTP ${response.status}`), { status: response.status });
  const body = await response.json();
  return Array.isArray(body.artists?.items) ? body.artists.items : [];
}

async function artistAlbums(id, { request = fetch, token = getSpotifyAccessToken } = {}) {
  if (!/^[A-Za-z0-9]{22}$/.test(id)) return [];
  const response = await request('https://api.spotify.com/v1/artists/' + id + '/albums?include_groups=album&limit=10', {
    headers: { Authorization: 'Bearer ' + await token() }, redirect: 'error', signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw Object.assign(Error('Spotify'), {status:response.status});
  const body = await response.json();
  return (body.items || []).filter(album => album.artists?.some(a => a.id === id)).map(album => album.name);
}

module.exports = {
  spotifyFailure,
  artistAlbums,
  searchSpotifyArtist,
  searchSpotifyArtistDetailed,
  getSpotifyArtistById,
  findSpotifyArtistCandidates,
  isSpotifyConfigured
};
