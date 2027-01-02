import snapshot from '../data/offlineEditions.json';
import {readFestivalCatalog,type CatalogEntry} from './festivalCatalog';

const backup=readFestivalCatalog(snapshot) ?? [];
// A live or cached record supersedes the bundled edition as a unit.
// Never resurrect a removed appearance by merging individual lineups.
export function withOfflineEditions(current:CatalogEntry[]) {
  const available=new Set(current.map(entry=>entry.id));
  return [...current,...backup.filter(entry=>!available.has(entry.id))];
}

export {includeAnnouncements} from './studioAnnouncements';
export {roadburnEdition} from './roadburnFeed';
export {resurrection2027} from '../data/resurrection2027';
