import type {FestivalEdition} from '../data/festivalData';
import {getActStartTime,getActEndTime} from './favoriteReminders';
import {currentActId} from '../data/scheduledActAliases';
import type {SharedPlan} from './sharedPlan';

export type Slot={start:number;end:number};
export function gaps(busy:Slot[],from:number,to:number,duration:number,margin:number){
  const result:Slot[]=[];
  if(![from,to,duration,margin].every(Number.isFinite)||duration<=0||margin<0||to<=from)return result;
  let cursor=from;
  for(const slot of [...busy].sort((a,b)=>a.start-b.start)){
    if(!Number.isFinite(slot.start)||!Number.isFinite(slot.end)||slot.end<=slot.start)return [];
    const end=Math.min(to,slot.start-margin);
    if(end-cursor>=duration)result.push({start:cursor,end});
    cursor=Math.max(cursor,slot.end+margin);
    if(cursor>=to)break;
  }
  if(to-cursor>=duration)result.push({start:cursor,end:to});
  return result;
}
export function timeline(edition:FestivalEdition){
  const {dayEndHour,timezone}=edition.config;
  return edition.days.flatMap(d=>d.acts.map(act=>({act,day:d.id,
    start:+getActStartTime(act,dayEndHour,timezone,d.id),end:+getActEndTime(act,dayEndHour,timezone,d.id)
  }))).filter(x=>Number.isFinite(x.start)&&x.end>x.start).sort((a,b)=>a.start-b.start);
}
export function liveShows<T extends Slot>(slots:T[],now:number){
  return {current:slots.filter(s=>s.start<=now&&now<s.end),next:slots.find(s=>s.start>now)};
}
export function planIds(ed:string,p:SharedPlan){
  const resolve=(id:string)=>currentActId(ed,id);
  const ids=new Set(p.ids.filter(id=>typeof id==='string').map(resolve));
  for(const a of p.announced)if(a.actId&&!a.inactive)ids.add(resolve(a.actId));
  for(const a of p.announced)if(a.actId&&a.inactive)ids.delete(resolve(a.actId));
  return ids;
}
