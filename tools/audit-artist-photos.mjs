// Offline inventory. A URL is a candidate, not a successful HTTP or visual check.
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { spotifyArtistId } from '../src/data/artistIdentity.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const raw = JSON.parse(await readFile(new URL('../src/data/artistProfiles.json', import.meta.url), 'utf8'));
const local = new Set(await readdir(new URL('../public/images/', import.meta.url)));
const server = await createServer({ root, configFile: false, logLevel: 'silent', appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false, watch: null } });
try {
  const { indexArtistDirectory, isArtistFieldSuppressed } = await server.ssrLoadModule('/src/services/artistDirectory.ts');
  const { agendaFestData } = await server.ssrLoadModule('/src/data/festivalData.ts');
  const { scheduledPhotos } = await server.ssrLoadModule('/src/utils/artistArtwork.ts');
  const { getOfficialFestivalPhoto } = await server.ssrLoadModule('/src/data/officialFestivalPhotos.ts');
  const directory = indexArtistDirectory(raw.artists, raw.redirects);
  const localPhotos = new Map();
  for (const edition of Object.values(agendaFestData)) for (const day of edition.days) for (const act of day.acts) {
    const a = directory.findScheduled(act.band, act.bio?.spotifyUrl, edition.config.edicionId, act.id);
    if (!a) continue;
    const file = scheduledPhotos(act, a, undefined)[1]?.replace(/^\.\/images\//, '');
    if (file && local.has(file)) localPhotos.set(a.id, file);
  }
  const owners = new Map();
  const rows = directory.all.map(a => {
    const blocked = isArtistFieldSuppressed(a, 'imageUrl');
    const linked = blocked || a.locked.includes('imageUrl') ? [] :
      a.sources.map(s => getOfficialFestivalPhoto(s.name, s.url)?.image).filter(Boolean);
    const url = blocked ? undefined : a.fields.imageUrl;
    const localFile = localPhotos.get(a.id);
    const images = [...new Set([url, ...linked, localFile].filter(Boolean))];
    for (const image of images) {
      // Spotify uses different URL prefixes for multiple sizes of the same photo.
      const key = image.replace(/^https:\/\/[^/]+\/(?:image\/)?ab676161[\da-f]{8}/, 'spotify:');
      if (!owners.has(key)) owners.set(key, new Set());
      owners.get(key).add(a.id);
    }
    const warnings = [];
    if (url && /(?:scdn\.co|spotifycdn\.com|spotify\.com)\//i.test(url)) {
      if (!a.verifiedSpotify || spotifyArtistId(a.fields.spotifyUrl) !== a.verifiedSpotify) warnings.push('spotify-sin-contraste');
      if (url.includes('ab67616d')) warnings.push('posible-portada');
    }
    const status = blocked ? 'bloqueada' : url ? 'directorio' : linked.length ? 'festival' : localFile ? 'local' : 'sin-foto';
    return { id: a.id, name: a.name, status, images, warnings };
  });
  const shared = [...owners.values()].filter(ids => ids.size > 1).map(ids => [...ids]);
  for (const row of rows) if (shared.some(group => group.includes(row.id))) row.warnings.push('imagen-compartida');
  const counts = {};
  for (const row of rows) counts[row.status] = (counts[row.status] ?? 0) + 1;
  // Distinguish an unavailable API from losing all Spotify-hosted URLs.
  const withoutSpotify = { web:0, localOnly:0, spotifyOnly:0, missing:0, blocked:0 };
  for (const row of rows) {
    const external = row.images.filter(image=>/^https?:\/\//i.test(image));
    const web = external.some(image=>!/(^|\.)(scdn\.co|spotifycdn\.com|spotify\.com)$/i.test(new URL(image).hostname));
    const localCopy = row.images.length > external.length;
    row.withoutSpotify = row.status==='bloqueada' ? 'blocked' : web ? 'web' :
      localCopy ? 'localOnly' : external.length ? 'spotifyOnly' : 'missing';
    withoutSpotify[row.withoutSpotify]++;
  }
  console.log(JSON.stringify({ total: rows.length, counts, withoutSpotify, shared, rows }, null, 2));
} finally { await server.close(); }
