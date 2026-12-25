// Read-only audit: field availability is not evidence of factual accuracy.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { spotifyArtistId } from '../src/data/artistIdentity.mjs';

const fields = ['description', 'country', 'genre', 'imageUrl', 'logoUrl', 'spotifyUrl',
  'officialWebsite', 'youtubeUrl', 'instagramUrl', 'facebookUrl', 'tiktokUrl', 'xUrl', 'bandcampUrl'];
const link = key => key.endsWith('Url') || key === 'officialWebsite';
function state(key, value) {
  if (value === '124') return 'placeholder';
  if (typeof value !== 'string' || !value.trim()) return 'missing';
  if (link(key)) {
    try {
      const url = new URL(value);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return 'invalid';
      if (key === 'spotifyUrl' && !spotifyArtistId(value)) return 'invalid';
    } catch { return 'invalid'; }
  }
  return 'present';
}

export function auditArtistQuality(directory) {
  const coverage = Object.fromEntries(fields.map(key => [key, {present: 0, missing: 0, placeholder: 0, invalid: 0, protectedMissing: 0}]));
  const descriptions = new Map(), spotify = new Map(), exceptions = [];
  for (const artist of directory.artists) {
    const flags = [];
    for (const key of fields) {
      const value = artist.fields[key], result = state(key, value);
      coverage[key][result]++;
      if (result !== 'present' && (value === null || artist.locked.includes(key))) coverage[key].protectedMissing++;
      if (['placeholder', 'invalid'].includes(result)) flags.push({field: key, issue: result});
      if (key === 'description' && result === 'present') {
        const normalized = value.trim().replace(/\s+/g, ' ').toLowerCase();
        const group = descriptions.get(normalized) ?? [];
        group.push(artist.id);
        descriptions.set(normalized, group);
        if (value.trim().endsWith('…') || value.trim().endsWith('...')) flags.push({field: key, issue: 'possible-truncation'});
      }
      if (key === 'spotifyUrl' && result === 'present') {
        const id = spotifyArtistId(value);
        const group = spotify.get(id) ?? [];
        group.push(artist.id);
        spotify.set(id, group);
      }
    }
    if (flags.length) exceptions.push({id: artist.id, name: artist.name, flags});
  }
  return {artists: directory.artists.length, coverage, exceptions,
    duplicateDescriptions: [...descriptions.values()].filter(ids => ids.length > 1),
    sharedSpotifyIds: [...spotify.values()].filter(ids => ids.length > 1)};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const file = process.argv[2] ?? new URL('../src/data/artistProfiles.json', import.meta.url);
  console.log(JSON.stringify(auditArtistQuality(JSON.parse(readFileSync(file, 'utf8'))), null, 2));
}
