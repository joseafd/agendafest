import {MeetingCalendar} from './MeetingCalendar';
import {useEffect,useState} from 'react';
import {occupied,readMeetings,slot,updateMeetings} from '../services/meetings';
import {meetingKey} from '../services/pilotAccount';
import {timeline} from '../services/festivalWindows';
import type {FestivalEdition} from '../data/festivalData';
import type {Language} from '../utils/translations';
import './MeetingAgenda.css';

const words={
 es:['Quedada','Quedadas','Organiza','Confirmados','Llego tarde','Voy','Solape','En curso','Próxima quedada','Pendiente de envío','Última actualización','Horario del concierto modificado','Sin confirmaciones'],
 en:['Meetup','Meetups','Host','Confirmed','Running late','Going','Overlap','In progress','Next meetup','Waiting to send','Last updated','Show time changed','No confirmations'],
 fr:['Rendez-vous','Rendez-vous','Organisation','Présents','En retard','Je viens','Chevauchement','En cours','Prochain rendez-vous','En attente d’envoi','Mise à jour','Horaire du concert modifié','Aucune confirmation']
};
export type Plans=ReturnType<typeof readMeetings>;
export const emptyPlans:Plans={items:[],at:0,pending:{}};
export function usePlans(active:boolean,refresh=false){
 const [,render]=useState(0);
 useEffect(()=>{
   if(!active)return;
   const changed=()=>render(n=>n+1);
   const reload=()=>{if(!document.hidden&&navigator.onLine&&meetingKey())void updateMeetings().catch(changed);};
   window.addEventListener('af-meetings',changed);
   window.addEventListener('storage',changed);
   if(refresh){
     reload();
     window.addEventListener('focus',reload);
     window.addEventListener('online',reload);
   }
   const timer=refresh?setInterval(reload,30000):undefined;
   return ()=>{
     clearInterval(timer);
     window.removeEventListener('focus',reload);
     window.removeEventListener('online',reload);
     window.removeEventListener('storage',changed);
     window.removeEventListener('af-meetings',changed);
   };
 },[active,refresh]);
 return active?readMeetings():emptyPlans;
}
export function planCount(n:number,language:Language){
 return n?words[language][Number(n!==1)]+' · '+n:'';
}
export function meetingRows(edition:FestivalEdition,plans:Plans,ids:string[]){
 const c=edition.config;
 const mine=plans.items.filter(q=>q.edition===c.edicionId&&occupied(q)&&Number.isFinite(Date.parse(q.time))&&q.minutes>0);
 if(!mine.length)return [];
 const all=timeline(edition);
 const shows=all.filter(s=>ids.includes(s.act.id)).map(s=>({...s,name:s.act.band}));
 const bookings=mine.map(q=>({...slot(q),q,name:q.place})).sort((a,b)=>a.start-b.start);
 const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:c.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
 return bookings.map(b=>{
   const {year,month,day,hour}=Object.fromEntries(parts.formatToParts(b.start).map(p=>[p.type,p.value]));
   const date=year+'-'+month+'-'+day;
   const previous=new Date(Date.parse(date+'T00:00:00Z')-86400000).toISOString().slice(0,10);
   const festivalDay=+hour<c.dayEndHour&&previous>=c.startDate?previous:date;
   const clashes=[...shows,...bookings].filter(s=>s!==b&&s.end>b.start&&s.start<b.end)
     .map(s=>({otherMeeting:'q' in s ? s.q.id : undefined,name:s.name,minutes:Math.ceil((Math.min(s.end,b.end)-Math.max(s.start,b.start))/60000)}));
   const show=b.q.act?all.find(s=>s.act.id===b.q.act):undefined;
   const changed=b.q.anchor&&(!show||![show.start,show.end].includes(Date.parse(b.q.anchor)));
   return {...b,day:festivalDay,clashes,changed,band:show?.act.band,pending:plans.pending[b.q.id],at:plans.at,zone:c.timezone};
 });
}
export type Booking=ReturnType<typeof meetingRows>[number];
export function MeetingCard({row,language,title,edition}:{edition?:FestivalEdition;row:Booking;language:Language;title?:string}){
 const t=words[language],{q,start,end,zone}=row;
 const clock=(n:number)=>new Date(n).toLocaleTimeString(language,{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const confirmed=q.owner?q.responses?.filter(r=>r.answer==='voy'||r.answer==='tarde').map(r=>r.alias+(r.answer==='tarde'?' ('+t[4]+')':'')):[];
 return <article className="af-plan-booking">
   <strong>{title??t[0]} · {q.place}</strong>
   <div>{new Date(start).toLocaleDateString(language,{timeZone:zone,day:'numeric',month:'short'})} · {clock(start)}–{clock(end)} · {zone}</div>
   {row.band&&<div>{row.band}</div>}
   {q.note&&<div>{q.note}</div>}
   <div>{t[2]} · {q.host}</div>
   <div>{q.owner?(confirmed?.length?t[3]+' · '+confirmed.join(', '):t[12]):q.answer==='tarde'?t[4]:t[5]}</div>
   {row.pending&&<small>{t[9]} · {row.pending==='no_puedo'?{es:'No puedo',en:'Cannot attend',fr:'Impossible'}[language]:row.pending==='voy'?t[5]:t[4]}</small>}
   {row.changed&&<strong>{t[11]}</strong>}
   {row.clashes.map((x,i)=><strong key={i}>{t[6]} · {x.name} · {x.minutes} min</strong>)}
   {edition&&<MeetingCalendar q={q} language={language} edition={edition} pending={row.pending}/>}
   {row.at>0&&<small>{t[10]} · {new Date(row.at).toLocaleString(language)}</small>}
 </article>;
}
export function MeetingNow({rows,language,now}:{rows:Booking[];language:Language;now:number}){
 const t=words[language];
 const next=rows.find(r=>r.start>now);
 return <>{rows.filter(r=>r.start<=now&&now<r.end).map(row=>
   <MeetingCard key={row.q.id} row={row} language={language} title={t[0]+' · '+t[7]}/>)}
   {next&&<MeetingCard row={next} language={language} title={t[8]}/>}</>;
}
