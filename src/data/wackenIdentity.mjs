export const wackenBandsUrl = 'https://www.wacken.com/en/line-ups/bands/';
export const wackenTicketsUrl = 'https://www.wacken.com/en/tickets-shop/tickets-2027/';
const artistPrefix = `${wackenBandsUrl}#/bandfilter/`;
const artistSuffix = '#artistdetail';

export function wackenArtistUrl(slug) {
  return typeof slug === 'string' && /^[a-z0-9][a-z0-9-]{0,150}$/.test(slug)
    ? `${artistPrefix}${slug}${artistSuffix}` : '';
}

export function isWackenArtistUrl(url) {
  return typeof url === 'string' && url.startsWith(artistPrefix) && url.endsWith(artistSuffix) &&
    wackenArtistUrl(url.slice(artistPrefix.length, -artistSuffix.length)) === url;
}
