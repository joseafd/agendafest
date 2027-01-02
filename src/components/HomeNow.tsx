import {useEffect,useState} from 'react';
import {Clock} from 'lucide-react';
import type {FestivalEdition} from '../data/festivalData';
import type {Language} from '../utils/translations';
import {readScheduledAgenda} from '../services/agendaSelections';
import {venueTime} from '../services/favoriteReminders';
import {liveShows,timeline} from '../services/festivalWindows';
import {pilotEnabled} from '../services/pilotAccount';
import {meetingRows,MeetingNow,usePlans} from './MeetingAgenda';
import {MusicFriends,MusicMatch} from './MusicFriends';
import './HomeNow.css';

const words={
 es:['Ahora en el festival','En curso','Siguiente','Ver horarios','Abrir festival','No tienes actuaciones guardadas en esta edición.'],
 en:['Now at the festival','On now','Next','View timetable','Open festival','You have no saved shows for this edition.'],
 fr:['En ce moment au festival','En cours','À suivre','Voir les horaires','Ouvrir le festival','Vous n’avez enregistré aucun concert pour cette édition.']
};
export function duringFestival({config:c}:FestivalEdition,now:number){
 if(!c.timezone||!c.startDate||!c.endDate)return false;
 const cutoff=String(c.dayEndHour??0).padStart(2,'0')+':00';
 return now>=+venueTime(c.startDate,'00:00',c.timezone)&&now<+venueTime(c.endDate,cutoff,c.timezone,true);
}
type Props={editions:FestivalEdition[];language:Language;followed:string[];onOpen:(ed:string,programme:boolean)=>void};
export default function HomeNow({editions,language,followed,onOpen}:Props){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{
   const tick=()=>{if(!document.hidden)setNow(Date.now());};
   const timer=setInterval(tick,15000);
   document.addEventListener('visibilitychange',tick);
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
 },[]);
 const live=editions.filter(e=>duringFestival(e,now));
 const plans=usePlans(!!pilotEnabled&&live.length>0,true);
 const t=words[language];
 return <>{live.map(edition=>{
   const {edicionId:ed,visibleName,timezone}=edition.config;
   const ids=readScheduledAgenda(ed);
   const bookings=meetingRows(edition,plans,ids).filter(r=>r.end>now);
   if(!ids.length&&!bookings.length&&!followed.includes(ed))return null;
   const shows=timeline(edition);
   const {current,next}=liveShows(shows.filter(s=>ids.includes(s.act.id)),now);
   if(!current.length&&!next&&!bookings.length&&!shows.some(s=>s.end>now))return null;
   const line=(show:typeof shows[number],heading:string)=><div className="af-live-show" key={show.act.id}>
     <small>{heading} · {new Date(show.start).toLocaleDateString(language,{timeZone:timezone,day:'numeric',month:'short'})}</small>
     <strong>{show.act.band}</strong>
     <span>{show.act.start}–{show.act.end} · {show.act.stage}</span>
     <MusicMatch id={show.act.id} language={language}/>
   </div>;
   return <MusicFriends key={ed} edition={current.length||next?ed:null}>
     <section className="af-home-live" aria-label={t[0]+' · '+visibleName}>
       <h2><Clock size={20} aria-hidden="true"/>{t[0]}</h2>
       <strong>{visibleName}</strong>
       {!!shows.length&&!ids.length&&<p>{t[5]}</p>}
       {current.map(s=>line(s,t[1]))}
       {next&&line(next,t[2])}
       <MeetingNow rows={bookings} language={language} now={now}/>
       <button type="button" onClick={()=>onOpen(ed,!!shows.length)}>{shows.length?t[3]:t[4]}</button>
     </section>
   </MusicFriends>;
 })}</>;
}
