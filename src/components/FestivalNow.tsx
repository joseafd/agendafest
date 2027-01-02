import {emptyPlans,meetingRows,MeetingNow,type Plans} from './MeetingAgenda';
import {Propose} from './Meetings';
import {occupied,slot} from '../services/meetings';
import {useEffect,useMemo,useState} from 'react';
import {gaps,liveShows,planIds,timeline} from '../services/festivalWindows';
import {venueTime} from '../services/favoriteReminders';
import {readAnnouncedAgenda,readScheduledAgenda,agendaStorageIssue} from '../services/agendaSelections';
import type {FestivalEdition} from '../data/festivalData';
import type {SocialData} from '../services/sharedPlan';
import type {Language} from '../utils/translations';

const hints={
 es:{empty:'Para buscar hueco, crea una invitación y espera a que un amigo comparta su agenda de esta edición.',private:'Para buscar hueco, un amigo debe compartir contigo su agenda de esta edición.',past:'Esta franja ya ha terminado. Cambia la hora o la jornada.'},
 en:{empty:'To find a gap, invite a friend and wait for them to share their schedule for this edition.',private:'To find a gap, a friend needs to share their schedule for this edition.',past:'This time window has ended. Change the time or day.'},
 fr:{empty:'Pour trouver un créneau, invitez un ami et attendez qu’il partage son agenda pour cette édition.',private:'Pour trouver un créneau, un ami doit partager son agenda pour cette édition.',past:'Ce créneau est passé. Modifiez l’heure ou le jour.'}
};
const words={
 es:['Ahora en el festival','Siguiente','Buscar hueco','Jornada','Desde','Hasta','Duración mínima','Margen por concierto','Elige amigos con agenda compartida.','Faltan horarios o permisos. No se puede calcular un hueco común.','Sin huecos en esa franja','Sin conciertos guardados en curso','Franja sin conciertos guardados. Confirma la disponibilidad con tus amigos.','Sin horarios oficiales para calcular huecos.','Agenda privada'],
 en:['Now at the festival','Next','Find a gap','Day','From','Until','Minimum duration','Buffer per show','Select friends with shared schedules.','Missing times or permission. No reliable gap.','No gaps in this range','No saved shows in progress','No saved shows in this window. Check availability with your friends.','Official times needed to find gaps.','Private schedule'],
 fr:['En ce moment','Ensuite','Trouver un créneau','Jour','De','À','Durée minimale','Marge par concert','Choisissez des amis qui partagent leur agenda.','Horaires ou autorisations manquants. Calcul impossible.','Aucun créneau','Aucun concert enregistré en cours','Aucun concert enregistré dans cet intervalle. Vérifiez la disponibilité de vos amis.','Horaires officiels requis.','Agenda privé']
};
export function FestivalNow({edition,data,language,plans=emptyPlans}:{plans?:Plans;edition:FestivalEdition;data?:SocialData;language:Language}){
 const t=words[language],{edicionId:ed,timezone,dayEndHour}=edition.config;
 const shows=useMemo(()=>timeline(edition),[edition]);
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),15000);return ()=>clearInterval(timer);},[]);
 const [chosen,setChosen]=useState<string[]>([]);
 useEffect(()=>setChosen(old=>old.every(id=>data?.friends.some(f=>f.id===id))?old:[]),[data]);
 const [date,setDate]=useState('');
 const [manualFrom,setFrom]=useState<string>(),[manualTo,setTo]=useState<string>();
 const [duration,setDuration]=useState(30),[margin,setMargin]=useState(10);
 const mine=new Set(readScheduledAgenda(ed));
 const bookings=meetingRows(edition,plans,[...mine]);
 const activeBookings=bookings.some(r=>r.end>now);
 const meetingPanel=<MeetingNow rows={bookings} language={language} now={now}/>;
 if(!data)return activeBookings?<section><h3>{t[0]}</h3>{meetingPanel}</section>:null;
 if(!shows.length)return <>{activeBookings&&<section><h3>{t[0]}</h3>{meetingPanel}</section>}<p>{t[13]}</p></>;
 const live=now>=shows[0].start&&now<Math.max(...shows.map(s=>s.end));
 const days=[...new Set(shows.map(s=>s.day))];
 const day=days.includes(date)?date:shows.find(s=>s.end>now)?.day??days[0];
 const friends=data.friends.map(f=>({...f,ids:f.plan?planIds(ed,f.plan):new Set<string>()}));
 
 const selected=friends.filter(f=>chosen.includes(f.id));
 const {current,next}=liveShows(shows.filter(s=>mine.has(s.act.id)),now);
 const line=(s:typeof shows[number])=><p key={s.act.id}><strong>{s.act.band}</strong> · {s.act.start}–{s.act.end} · {s.act.stage}
   {friends.filter(f=>f.ids.has(s.act.id)).map(f=><span key={f.id}> · {f.alias}</span>)}</p>;
 const minute=60000;
 const range=shows.filter(s=>s.day===day);
 const lastEnd=Math.max(...range.map(s=>s.end));
 const clock=(time:number)=>new Date(time).toLocaleTimeString('en-GB',{timeZone:timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const firstAvailable=Math.max(range[0].start,Math.ceil(now/minute)*minute);
 const from=manualFrom??clock(firstAvailable<lastEnd?firstAvailable:range[0].start);
 const to=manualTo??clock(lastEnd);
 const late=(v:string)=>Number(v.slice(0,2))<dayEndHour;
 const start=manualFrom===undefined?Math.min(firstAvailable,lastEnd):from?+venueTime(day,from,timezone,late(from)):NaN;
 const end=manualTo===undefined?lastEnd:to?+venueTime(day,to,timezone,late(to)):NaN;
 const busy=new Set([...mine,...selected.flatMap(f=>[...f.ids])]);
 const pending=readAnnouncedAgenda().some(a=>a.editionId===ed&&!a.cancelled&&!a.link&&(!a.date||a.date===day));
 const incomplete=pending||agendaStorageIssue()==='invalid'||selected.length!==chosen.length||
   selected.some(f=>!f.plan||f.plan.announced.some(a=>!a.inactive&&!a.actId&&(!a.date||a.date===day)))||
   [...busy].some(id=>!shows.some(s=>s.act.id===id));
 const left=Math.max(start,firstAvailable);
 const right=Math.min(end,lastEnd);
 const meetings=chosen.length?plans.items.filter(occupied).map(slot):[];
 const free=from&&to&&from!==to?gaps([...shows.filter(s=>busy.has(s.act.id)),...meetings],left,right,duration*minute,margin*minute):[];
 const label=(time:number)=>new Date(time).toLocaleString(language,{timeZone:timezone,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 return <>
 {(activeBookings||live)&&<section>
   <h3>{t[0]} · {label(now)}</h3>{live&&(current.length?current.map(line):<p>{t[11]}</p>)}
   {live&&next&&<><h4>{t[1]} · {label(next.start)}</h4>{line(next)}</>}
   {meetingPanel}
 </section>}
 {!friends.some(f=>f.plan)?<p>{friends.length?hints[language].private:hints[language].empty}</p>:<details><summary>{t[2]}</summary>
 <label>{t[3]}<select value={day} onChange={e=>setDate(e.target.value)}>{days.map(d=><option key={d}>{d}</option>)}</select></label>
 {friends.map(f=><label key={f.id}><input type="checkbox" aria-label={f.alias} checked={chosen.includes(f.id)} disabled={!f.plan&&!chosen.includes(f.id)}
 onChange={e=>setChosen(e.target.checked?[...chosen,f.id]:chosen.filter(id=>id!==f.id))}/>{'◦ '+f.alias}{!f.plan&&' · '+t[14]}</label>)}
 <label>{t[4]}<input type="time" value={from} onChange={e=>setFrom(e.target.value)}/></label>
 <label>{t[5]}<input type="time" value={to} onChange={e=>setTo(e.target.value)}/></label>
 <label>{t[6]}<select value={duration} onChange={e=>setDuration(+e.target.value)}>{[10,15,20,30,45,60].map(m=><option key={m} value={m}>{m} min</option>)}</select></label>
 <label>{t[7]}<select value={margin} onChange={e=>setMargin(+e.target.value)}>{[0,5,10,15,20,30].map(m=><option key={m} value={m}>{m} min</option>)}</select></label>
 <div aria-live="polite">{right<=now?hints[language].past:!chosen.length?t[8]:incomplete?t[9]:free.length?<>{free.map(s=><div key={[s.start,duration,...chosen].join(':')}>{label(s.start)} – {label(s.end)}
 <Propose edition={edition} data={data} language={language} gap={{start:s.start,minutes:duration,ids:chosen}}/></div>)}{t[12]}</>:t[10]}</div>
 </details>}</>;
}
