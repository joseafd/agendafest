import { isWackenArtistUrl } from './wackenIdentity.mjs';

// Accept media only from the known official image paths for this artist source.
export function officialArtistImage(value, artistUrl) {
  if (typeof value !== 'string' || value.length > 300 || !value) return '';
  try {
    const source = new URL(artistUrl);
    const url = new URL(value, source);
    if (url.protocol !== 'https:' || url.username ||
        url.password || url.search || url.hash || url.href.length > 300) return '';
    const path = url.pathname;
    if (source.origin === 'https://hellfest.fr' && !source.username && !source.password &&
        !source.search && !source.hash && /^\/artiste\/[\w-]+\/?$/.test(source.pathname)) {
      if (url.origin === 'https://assets.fragolabs.com' &&
          /^\/[\w-]+\/rs:fit:\d{1,4}:\d{1,4}:0\/plain\/upload\/[\da-f-]{36}\.(?:jpe?g|png|webp)@(?:jpg|png|webp)$/i.test(path)) return url.href;
      if (['https://hellfest-bucket.fra1.digitaloceanspaces.com', 'https://hellfest-bucket.fra1.cdn.digitaloceanspaces.com'].includes(url.origin) &&
          /^\/(?:frag-img\/)?[\w.%\-]+\.(?:jpe?g|png|webp|avif)$/i.test(path)) return url.href;
    }
    if (url.origin !== source.origin) return '';
    // Alcatraz serves each artist's official image under the identical profile slug.
    // Decode once, reject unrelated paths and never accept a guessed external image.
    if (source.origin === 'https://www.alcatraz.be' && !source.username && !source.password &&
        !source.search && !source.hash) {
      const slug = /^\/en\/bands\/([a-z0-9'&-]+)\/?$/.exec(decodeURIComponent(source.pathname))?.[1];
      const image = /^\/img\/bands\/([a-z0-9'&-]+)\.(?:jpe?g|png|webp)$/i.exec(decodeURIComponent(path))?.[1];
      if (slug && image === slug) return url.href;
    }
    if (isWackenArtistUrl(artistUrl) && /^\/fileadmin\/_processed_\/[\w/%.-]+\.(?:jpe?g|png|webp|avif)$/i.test(path)) return url.href;
    if (source.origin === 'https://copenhell.dk' && !source.username && !source.password &&
        !source.search && !source.hash && /^\/artist\/[\w-]+\/?$/.test(source.pathname) &&
        /^\/wp-content\/uploads\/\d{4}\/\d{2}\/[\w%.\-]+\.(?:jpe?g|png|webp|avif)$/i.test(path)) return url.href;
  } catch { /* Invalid or unrelated media. */ }
  return '';
}
