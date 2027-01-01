import type { FestivalEdition } from '../data/festivalData';
import { currentActId } from '../data/scheduledActAliases';
import { agendaSelectionKey, readAnnouncedAgenda, readScheduledAgenda } from './agendaSelections';
import { validVenueAct } from './agendaReconciliation';

type Announcement={name:string;url:string;date?:string;stage?:string;actId?:string;inactive?:boolean};
export type SharedPlan={ids:string[];announced:Announcement[]};
export type SocialFriend={id:string;alias:string;attendance:'voy'|'interesa'|null;sharing:boolean;common:string[];plan:SharedPlan|null};
export type SocialData={edition:string;attendanceVisible:boolean;bandsVisible:boolean;attendance:SocialFriend['attendance'];friends:SocialFriend[];blocked:{id:string;alias:string}[]};

export function comparePlan(edition:FestivalEdition,plan:SharedPlan,
  own=readScheduledAgenda(edition.config.edicionId),saved=readAnnouncedAgenda()) {
  const editionId=edition.config.edicionId;
  const resolve=(id:string)=>currentActId(editionId,id);
  const mine=new Set(own.map(resolve));
  const sources=new Set(saved.filter(i=>i.editionId===editionId&&!i.cancelled&&!i.link?.suspended).map(agendaSelectionKey).filter(Boolean));
  const ids=new Set(plan.ids.filter(id=>typeof id==='string').map(resolve));
  for (const a of plan.announced) if(a.actId && !a.inactive) ids.add(resolve(a.actId));
  for (const a of plan.announced) if(a.actId && a.inactive) ids.delete(resolve(a.actId));
  const rows=edition.days.flatMap(day=>day.acts.filter(act=>ids.has(act.id)&&validVenueAct(act,day.id,edition))
    .map(act=>({key:act.id,day:day.id,name:act.band,stage:edition.stages.find(s=>s.id===act.stage)?.name??act.stage,
      time:act.start+' – '+act.end,order:act.startMinutes,match:mine.has(act.id)})));
  const found=new Set(rows.map(r=>r.key));
  for (const a of plan.announced) {
    if(a.inactive||a.actId) continue;
    const key=agendaSelectionKey({...a,editionId});
    if(!key||found.has(key)) continue;
    found.add(key);
    rows.push({key,day:a.date&&/^20\d\d-\d\d-\d\d$/.test(a.date)?a.date:'',name:a.name,stage:a.stage??'',time:'',order:Infinity,match:sources.has(key)});
  }
  return {rows:rows.sort((a,b)=>(a.day||'z').localeCompare(b.day||'z')||a.order-b.order||a.name.localeCompare(b.name)),
    missing:[...ids].filter(id=>!found.has(id)).length};
}
