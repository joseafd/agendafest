// Official programme snapshots for manual and automated regression tests only.
// The module is loaded only with the explicit development query flag.
import snapshot from './testPilots2027.json';
import type { FestivalEdition, StageConfig } from './festivalData';
import type { CatalogEntry } from '../services/festivalCatalog';

const kobeId = 'rock-n-roll-circus-kobe-2027';
const alcatrazId = 'alcatraz-open-air-2027';
const colors = ['#d3133c', '#2b8be3', '#9c1fb8', '#e67e22', '#168568', '#d2a92d', '#a860ae'];
const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
const stages: StageConfig[] = [...new Set(snapshot.kobe.slots.map(slot => slot.stage))].map((name, i) => ({
  id: 'venue-' + (i + 1), name, order: i + 1, color: colors[i],
}));

// The earliest doors vary by venue, so there is no invented common opening time.
// IDs belong to this isolated review snapshot, not to the artist identity directory.
const kobe: CatalogEntry = {
  id: kobeId, festivalId: 'rock-n-roll-circus-kobe', name: "ROCK'N'ROLL CIRCUS KOBE",
  startDate: '2027-01-09', endDate: '2027-01-10', locality: 'Kobe', venue: 'Sannomiya (7 venues)',
  country: 'JP', region: '', timezone: snapshot.kobe.timeZone, genres: ['rock'],
  source: 'https://rrckobe.com/', lineup: snapshot.kobe.source,
  evidence: { dates: snapshot.kobe.source, location: snapshot.kobe.source },
};
const alcatraz: CatalogEntry = {
  id: alcatrazId, festivalId: 'alcatraz-open-air', name: 'Alcatraz Open Air',
  startDate: '2027-08-05', endDate: '2027-08-08', locality: 'Kortrijk', venue: '',
  country: 'BE', region: '', timezone: snapshot.alcatraz.timeZone, genres: ['metal', 'rock'],
  source: 'https://www.alcatraz.be/en/', lineup: snapshot.alcatraz.source,
  evidence: { dates: snapshot.alcatraz.source, location: snapshot.alcatraz.source },
  lineupWatch: { artists: snapshot.alcatraz.artists.map(artist => ({
    name: artist.name, url: artist.url,
    programme: { date: artist.date, stage: artist.stage, updatedOn: snapshot.reviewedOn },
  })), updates: [] },
};
const dayStartHour = 12;
const edition: FestivalEdition = {
  config: {
    festivalId: kobe.festivalId, edicionId: kobe.id, festivalName: kobe.name,
    visibleName: kobe.name, year: 2027, startDate: kobe.startDate, endDate: kobe.endDate,
    location: 'Kobe, Japan', timezone: kobe.timezone, logo: '', cartel: '', mapa: '',
    dayStartHour, dayEndHour: 0, aftermovieUrl: '',
  },
  stages,
  days: [kobe.startDate, kobe.endDate].map((date, index) => ({
    id: date, dayNumber: index + 1, dayLabel: index === 0 ? 'Sábado 9' : 'Domingo 10',
    weekdayEs: index === 0 ? 'Sábado' : 'Domingo', doors: '',
    stages: stages.map(stage => stage.name),
    acts: snapshot.kobe.slots.filter(slot => slot.date === date).map((slot, i) => ({
      id: date + '-review-' + (i + 1), band: slot.name, stage: slot.stage,
      start: slot.start, end: slot.end,
      startMinutes: minutes(slot.start) - dayStartHour * 60,
      endMinutes: minutes(slot.end) - dayStartHour * 60,
      duration: minutes(slot.end) - minutes(slot.start),
    })),
  })),
  noticias: [],
};

export const testPilots2027 = { catalog: [kobe, alcatraz], editions: { [kobeId]: edition } };
