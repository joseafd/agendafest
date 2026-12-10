import { isWackenArtistUrl } from './wackenIdentity.mjs';

// Accept media only from the known official image paths for this artist source.
export function officialArtistImage(value, artistUrl) {
  if (typeof value !== 'string' || value.length > 300 || !value) return '';
  try {
    const source = new URL(artistUrl);
    const url = new URL(value, source);
    if (url.protocol !== 'https:' || url.origin !== source.origin || url.username ||
        url.password || url.search || url.hash || url.href.length > 300) return '';
    const path = url.pathname;
    if (isWackenArtistUrl(artistUrl) && /^\/fileadmin\/_processed_\/[\w/%.-]+\.(?:jpe?g|png|webp|avif)$/i.test(path)) return url.href;
    if (source.origin === 'https://copenhell.dk' && !source.username && !source.password &&
        !source.search && !source.hash && /^\/artist\/[\w-]+\/?$/.test(source.pathname) &&
        /^\/wp-content\/uploads\/\d{4}\/\d{2}\/[\w%.\-]+\.(?:jpe?g|png|webp|avif)$/i.test(path)) return url.href;
  } catch { /* Invalid or unrelated media. */ }
  return '';
}
