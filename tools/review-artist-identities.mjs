import { readFile } from 'node:fs/promises';
import { artistSearchKey } from '../src/data/artistIdentity.mjs';

const directory = JSON.parse(await readFile(new URL('../src/data/artistProfiles.json', import.meta.url), 'utf8'));
const keys = new Map();
for (const artist of directory.artists) {
  const names = [artist.name, artist.fields.displayName, ...artist.sources.map(source => source.name)];
  for (const key of new Set(names.filter(Boolean).map(artistSearchKey).filter(Boolean))) {
    const records = keys.get(key) ?? [];
    records.push({ id: artist.id, name: artist.fields.displayName ?? artist.name, sources: artist.sources,
      appearancesWithSchedule: artist.scheduled.length, verifiedSpotify: artist.verifiedSpotify });
    keys.set(key, records);
  }
}
const candidates = [...keys].filter(([, records]) => records.length > 1)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([searchKey, records]) => ({ searchKey, records }));
process.stdout.write(JSON.stringify({
  rule: 'Coincidencias para revisar: no confirman identidad ni modifican fichas.',
  count: candidates.length,
  candidates,
}, null, 2) + '\n');
