import { expect, test } from 'vitest';
import { agendaFestData } from '../../src/data/festivalData';
import { applyTimetable, cacheTimetable } from '../../src/services/officialTimetable';
import { getCatalogArtists } from '../../src/services/festivalCatalog';
import type { CatalogEntry } from '../../src/services/festivalCatalog';
import { cancellationChanges } from '../../src/components/AgendaReconciler';
import reviewed from '../../src/data/reviewedLineupChanges.json';

test('La hora cambia sin perder la identidad ni aceptar una descarga incompleta',()=>{
  const editionId='karm-ygeddon-metal-festival-2027';
  const edition=agendaFestData[editionId];
  const rows=edition.days.flatMap(d=>d.acts.map(({id,start,end,stage})=>({id,start,end,stage,day:d.id})));
  rows[0].start='12:15';
  const data={editionId,rows,source:'https://www.karmoygeddon.no/schedule',updatedAt:'2027-04-29T08:00:00Z'};
  const table=cacheTimetable(data);
  expect(table).toBeTruthy();
  const act=applyTimetable(agendaFestData,table)![editionId].days[0].acts[0];
  expect(act).toMatchObject({id:rows[0].id,startMinutes:15,duration:30});
  expect(cacheTimetable({...data,rows:rows.slice(1),updatedAt:'2027-04-29T09:00:00Z'})).toEqual(table);
  expect(edition.days[0].acts[0].start).toBe('12:10');
});

test('La baja de Copenhell solo afecta a la actuación documentada',()=>{
  const [event]=reviewed;
  const artists=[event,...Array.from({length:60},(_,i)=>({name:'Band '+i,url:'https://copenhell.dk/artist/'+i}))];
  const entry={id:event.editionId,source:'https://copenhell.dk/',lineupWatch:{artists}} as unknown as CatalogEntry;
  expect(getCatalogArtists(entry)).toHaveLength(60);
  const saved={editionId:event.editionId,name:event.name,url:event.url,festival:'Copenhell',savedAt:1};
  expect(cancellationChanges([saved,{...saved,editionId:'other'}],undefined,[entry]).size).toBe(1);
});
