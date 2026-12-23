// Official programme snapshots for manual and automated regression tests only.
// The module is loaded only with the explicit development query flag.
import snapshot from './testPilots2027.json';
import type { FestivalEdition } from './festivalData';
import type { CatalogEntry } from '../services/festivalCatalog';

const alcatrazId = 'alcatraz-open-air-2027';
const rockImperium: CatalogEntry = {
  id: 'rock-imperium-2027', festivalId: 'rock-imperium', name: 'Rock Imperium Festival',
  startDate: '2027-07-01', endDate: '2027-07-04', locality: 'Cartagena', venue: 'Parque El Batel',
  country: 'ES', region: 'Murcia', timezone: snapshot.rockImperium.timeZone, genres: ['metal', 'rock'],
  source: 'https://www.rockimperiumfestival.es/es/', lineup: snapshot.rockImperium.source,
  evidence: { dates: snapshot.rockImperium.source, location: snapshot.rockImperium.source },
  posterLineup: {
    source: snapshot.rockImperium.poster, reviewedOn: snapshot.rockImperium.reviewedOn,
    artists: snapshot.rockImperium.artists.map(artist => ({
      name: artist.name,
      programme: { date: artist.date, updatedOn: snapshot.rockImperium.reviewedOn },
    })),
  },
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

export const testPilots2027 = { label: 'Datos de prueba · Rock Imperium y Alcatraz 2027 · 23/12/2026', catalog: [rockImperium, alcatraz], editions: {} as Record<string, FestivalEdition> };
