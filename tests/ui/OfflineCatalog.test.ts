import {it,expect} from 'vitest';
import {agendaFestData} from '../../src/data/festivalData';
import {roadburnEdition} from '../../src/services/roadburnFeed';
import {resurrection2027} from '../../src/data/resurrection2027';
import {getInitialFestivalCatalog} from '../../src/services/festivalCatalog';
import {withOfflineEditions} from '../../src/services/offlineCatalog';

it('ofrece las 16 ediciones sin red y respeta actualizaciones completas sin duplicarlas',()=>{
  const base=withOfflineEditions(getInitialFestivalCatalog());
  const ids=[...Object.keys(agendaFestData),roadburnEdition.config.edicionId,
    resurrection2027.config.edicionId,...base.map(e=>e.id)];
  expect(new Set(ids).size).toBe(16);
  expect(base.map(e=>e.id)).toEqual(expect.arrayContaining(['copenhell-2027','leyendas-del-rock-2027','z-live-2027','wacken-open-air-2027']));
  const wacken=base.find(e=>e.id==='wacken-open-air-2027')!;
  expect(wacken.lineupWatch?.artists.length).toBeGreaterThan(0);
  const newer={...wacken,name:'Actualizado',lineupWatch:undefined};
  const merged=withOfflineEditions([newer,...base.filter(e=>e.id!==newer.id)]);
  expect(merged.filter(e=>e.id===newer.id)).toEqual([newer]);
  expect(agendaFestData['karm-ygeddon-metal-festival-2027'].days.flatMap(day=>day.acts).filter(a=>a.start&&a.end)).toHaveLength(41);
});
