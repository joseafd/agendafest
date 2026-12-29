import { isWackenArtistUrl } from './wackenIdentity.mjs';
import placeholder from './artistPlaceholder.json' with { type: 'json' };

const pendingName = new RegExp(placeholder.pattern, 'i');
export const isArtistPlaceholder = name => pendingName.test(normalizeArtistName(name));

export const normalizeArtistName = name => String(name ?? '').normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
// Search and review only: punctuation and diacritics cannot establish identity.
export const artistSearchKey = name => String(name ?? '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export function canonicalArtistSource(value) {
  if (typeof value !== 'string' || value.length > 500) return '';
  if (isWackenArtistUrl(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.search && !url.hash) {
      return url.href.replace(/\/$/, '');
    }
  } catch { /* not an eligible source */ }
  return '';
}

export function announcedArtistKey(name, source) {
  const url = canonicalArtistSource(source);
  return url && JSON.stringify([url, normalizeArtistName(name)]);
}

export function spotifyArtistId(value) {
  try {
    const url = new URL(value);
    if (url.origin === 'https://open.spotify.com' && !url.username && !url.password) {
      return /^\/artist\/([A-Za-z0-9]{22})\/?$/.exec(url.pathname)?.[1] ?? '';
    }
  } catch { /* not a Spotify artist link */ }
  return '';
}

export function scheduledArtistKey(name, spotifyUrl, editionId, actId) {
  const spotifyId = spotifyArtistId(spotifyUrl);
  if (spotifyId) return JSON.stringify(['legacy', spotifyId, normalizeArtistName(name)]);
  return editionId && actId ? JSON.stringify(['act', editionId, actId]) : '';
}

export const artistFields = {
  displayName: ['Nombre visible', 150], title: ['Subtítulo', 180], description: ['Biografía', 8000],
  country: ['Origen', 100], genre: ['Géneros (máximo 2, separados por coma)', 150], imageUrl: ['Foto (URL directa)', 500], logoUrl: ['Logo oficial (URL directa)', 500],
  officialWebsite: ['Web oficial', 500], spotifyUrl: ['Spotify (artista)', 500], youtubeUrl: ['YouTube (vídeo o canal)', 500],
  instagramUrl: ['Instagram', 500], facebookUrl: ['Facebook', 500], tiktokUrl: ['TikTok', 500],
  xUrl: ['X', 500], bandcampUrl: ['Bandcamp', 500],
};
