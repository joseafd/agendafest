import reviewed from '../data/studioAnnouncements.json';
import type { CatalogEntry, LineupChange } from './festivalCatalog';

interface Announcement {
  id: string; festivalId: string; name: string; year: number; source: string;
  startDate: string; endDate: string; location: string; timezone: string; reviewedOn: string;
  changes?: LineupChange[];
  artists: {name: string; source: string; day?: string; stage?: string}[];
}

// These records are reviewed at build time. Keep them out of the remote feed
// and its cache so the full programme can supersede an announcement by ID.
export function includeAnnouncements(catalog: CatalogEntry[], scheduled: object | null, entries: Announcement[] = reviewed) {
  const ids = new Set([...Object.keys(scheduled ?? {}), ...catalog.map(item => item.id)]);
  const result = [...catalog];
  for (const item of entries) {
    if (ids.has(item.id) || item.id !== item.festivalId + '-' + item.year ||
        ![item.source, ...item.artists.map(a => a.source)].every(value => /^https:\/\//.test(value))) continue;
    ids.add(item.id);
    result.push({
      id:item.id, festivalId:item.festivalId, name:item.name, announcementYear:item.year,
      startDate:item.startDate, endDate:item.endDate, locality:item.location, region:'', venue:'', country:'',
      timezone:item.timezone, genres:[], source:item.source, lineup:item.source,
      evidence:{dates:item.source,location:''},
      lineupWatch:{changes:item.changes,updates:[],artists:item.artists.map(artist => ({
        name:artist.name, url:artist.source, sourceType:'announcement',
        ...(artist.day && {programme:{date:artist.day, stage:artist.stage, updatedOn:item.reviewedOn}})
      }))},
    });
  }
  return result;
}

