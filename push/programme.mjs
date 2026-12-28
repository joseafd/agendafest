// Run from the project root. Only public, confirmed acts belong in this file.
import { createServer } from 'vite';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
const [, , target, snapshot] = process.argv;
if (!target?.endsWith('.json')) throw Error('Expected output.json');
const vite = await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},appType:'custom'});
try {
  const {agendaFestData} = await vite.ssrLoadModule('/src/data/festivalData.ts');
  const {getActStartTime} = await vite.ssrLoadModule('/src/services/favoriteReminders.ts');
  const {validVenueAct} = await vite.ssrLoadModule('/src/services/agendaReconciliation.ts');
  let data = agendaFestData;
  if (snapshot) {
    const {applyTimetable,cacheTimetable} = await vite.ssrLoadModule('/src/services/officialTimetable.ts');
    const table = cacheTimetable(JSON.parse(readFileSync(snapshot,'utf8')).timetable);
    if (!table) throw Error('Invalid timetable');
    data = applyTimetable(data,table);
    if (data === agendaFestData) throw Error('Unmatched edition');
  }
  const rows = [];
  for (const edition of Object.values(data)) {
    const c = edition.config;
    for (const day of edition.days) for (const act of day.acts) {
      if (!validVenueAct(act,day.id,edition)) continue;
      rows.push({act:JSON.stringify([c.edicionId,act.id]),band:act.band,
        start:getActStartTime(act,c.dayEndHour,c.timezone,day.id).getTime(),
        detail:[act.start,act.stage,c.visibleName].join(' · ')});
    }
  }
  if (!rows.length || new Set(rows.map(r => r.act)).size !== rows.length) throw Error('Check act IDs');
  writeFileSync(target+'.tmp',JSON.stringify(rows),{flag:'wx'});
  renameSync(target+'.tmp',target);
  console.log(rows.length+' confirmed acts');
} finally { await vite.close(); }
