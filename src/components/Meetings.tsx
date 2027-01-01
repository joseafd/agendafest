import {MeetingCalendar} from './MeetingCalendar';
import {useEffect,useState} from 'react';
import {timeline} from '../services/festivalWindows';
import {readScheduledAgenda} from '../services/agendaSelections';
import {venueTime} from '../services/favoriteReminders';
import {occupied,slot,readMeetings,updateMeetings,type Meeting,type Answer} from '../services/meetings';
import type {FestivalEdition} from '../data/festivalData';
import type {SocialData} from '../services/sharedPlan';
import type {Language} from '../utils/translations';
import './Meetings.css';

const labels={
 es:['Quedadas','Quedar','Hora manual','Antes','Después','Lugar','Nota','Proponer','Propuesta enviada','Sin actualizar. Comprueba la conexión.','Voy','Llego tarde','No puedo','Sin respuesta','Retirar quedada','Pendiente de envío','Última actualización','Solape con tu agenda','Cambió el horario. La cita conserva su hora.','Cancelar','Invitar','Duración','Fecha','Hora','Confirmar retirada'],
 en:['Meetups','Meet up','Manual time','Before','After','Place','Note','Propose','Proposal sent','Not updated. Check connection.','Going','Running late','Cannot attend','No reply','Withdraw meetup','Waiting to send','Last updated','Schedule conflict','Show time changed. Meetup time unchanged.','Cancel','Invite','Duration','Date','Time','Confirm withdrawal'],
 fr:['Rendez-vous','Se retrouver','Heure libre','Avant','Après','Lieu','Note','Proposer','Proposition envoyée','Non actualisé. Vérifiez la connexion.','Je viens','En retard','Impossible','Sans réponse','Retirer le rendez-vous','En attente d’envoi','Mise à jour','Conflit avec votre agenda','Horaire modifié. Heure du rendez-vous inchangée.','Annuler','Inviter','Durée','Date','Heure','Confirmer le retrait']
};
function format(time:number,zone:string,lang:Language){
 return new Date(time).toLocaleString(lang,{timeZone:zone,dateStyle:'medium',timeStyle:'short',hourCycle:'h23'})+' · '+zone;
}
function clashes(e:FestivalEdition,start:number,minutes:number,items:Meeting[],id?:string){
 const mine=new Set(readScheduledAgenda(e.config.edicionId));
 return [...timeline(e).filter(x=>mine.has(x.act.id)),...items.filter(q=>q.id!==id&&occupied(q)).map(slot)]
 .some(s=>s.start<start+minutes*60000&&start<s.end);
}
type Props={edition:FestivalEdition;language:Language;data:SocialData;act?:string;gap?:{start:number;minutes:number;ids:string[]}};
export function Propose({edition,language,data,act,gap}:Props){
 const t=labels[language], c=edition.config;
 const [open,setOpen]=useState(false);
 const [mode,modeSet]=useState(act?'after':'manual');
 const [date,setDate]=useState(c.startDate);
 const [time,setTime]=useState('18:00');
 const [minutes,setMinutes]=useState(gap?.minutes??30);
 const [guests,invite]=useState<string[]>(gap?.ids??[]);
 const [place,setPlace]=useState(''),[note,setNote]=useState('');
 const [status,setStatus]=useState('');
 const [busy,setBusy]=useState(false);
 const [id,reset]=useState('');
 if(!data.friends.length||c.edicionId!==data.edition)return null;
 if(!open)return <div className="af-meet"><button type="button" onClick={()=>{reset(crypto.randomUUID());setOpen(true);setStatus('');}}>{t[1]}</button> <span role="status">{status}</span></div>;
 const show=act?timeline(edition).find(s=>s.act.id===act):undefined;
 const anchor=show&&mode!=='manual'?(mode==='after'?show.end:show.start):null;
 const start=gap?.start??(anchor?anchor+(mode==='after'?10:-minutes-10)*60000:date&&time?+venueTime(date,time,c.timezone,false):NaN);
 const valid=Number.isFinite(start)&&start>Date.now()&&guests.length>0&&guests.every(id=>data.friends.some(f=>f.id===id))&&!!place.trim();
 async function send(){
   setBusy(true);
   try{
     await updateMeetings('crear',{id,edition:c.edicionId,guests,minutes,place:place.trim(),note:note.trim(),
       time:new Date(start).toISOString(),act:anchor?act:null,anchor:anchor?new Date(anchor).toISOString():null});
     setStatus(t[8]);setOpen(false);setNote('');setPlace('');
   }catch{setStatus(t[9]);}finally{setBusy(false);}
 }
 return <fieldset className="af-meet" disabled={busy}>
 <legend>{t[1]} · {c.visibleName}</legend>
 {show&&<select aria-label={t[23]} value={mode} onChange={e=>modeSet(e.target.value)}>
 <option value="manual">{t[2]}</option><option value="before">{t[3]} · {show.act.band}</option><option value="after">{t[4]} · {show.act.band}</option></select>}
 {!gap&&!anchor&&<><label>{t[22]} <input type="date" min={c.startDate} max={c.endDate} value={date} onChange={e=>setDate(e.target.value)}/></label>
 <label>{t[23]} <input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></>}
 {!gap&&<label>{t[21]} <select value={minutes} onChange={e=>setMinutes(+e.target.value)}>{[10,15,20,30,45,60].map(n=><option key={n}>{n}</option>)}</select> min</label>}
 {Number.isFinite(start)&&<p>{format(start,c.timezone,language)} · {minutes} min {clashes(edition,start,minutes,readMeetings().items)&&<strong>{t[17]}</strong>}</p>}
 <label>{t[5]} <input maxLength={120} value={place} onChange={e=>setPlace(e.target.value)}/></label>
 <label>{t[6]} <input maxLength={240} value={note} onChange={e=>setNote(e.target.value)}/></label>
 <strong>{t[20]}</strong>
 {data.friends.map(f=><label key={f.id}><input type="checkbox" checked={guests.includes(f.id)} onChange={e=>invite(e.target.checked?[...guests,f.id]:guests.filter(i=>i!==f.id))}/> {f.alias}</label>)}
 <button type="button" disabled={!valid} onClick={send}>{t[7]}</button>
 <button type="button" onClick={()=>{setOpen(false);setStatus('');}}>{t[19]}</button>
 <p role="status">{status}</p></fieldset>;
}

export function Meetings({editions,language}:{editions:FestivalEdition[];language:Language}){
 const t=labels[language];
 const [cache,set]=useState(readMeetings);
 const [error,fail]=useState(false);
 const [confirm,ask]=useState('');
 const answers:Answer[]=['voy','tarde','no_puedo'];
 const answer=(a:Answer|null)=>a?t[10+answers.indexOf(a)]:t[13];
 function sync(action:'ver'|'responder'|'retirar',id?:string,value?:Answer){
   updateMeetings(action,{id,answer:value}).then(()=>fail(!navigator.onLine),()=>fail(true));
 }
 useEffect(()=>{
   const reload=()=>set(readMeetings());
   const refresh=()=>{if(!document.hidden)sync('ver');};
   window.addEventListener('af-meetings',reload);
   window.addEventListener('storage',reload);
   window.addEventListener('online',refresh);
   window.addEventListener('offline',refresh);
   window.addEventListener('focus',refresh);
   refresh();
   const timer=setInterval(refresh,30000);
   return ()=>{clearInterval(timer);window.removeEventListener('af-meetings',reload);window.removeEventListener('storage',reload);
    window.removeEventListener('online',refresh);window.removeEventListener('offline',refresh);window.removeEventListener('focus',refresh);};
 },[]);
 if(!cache.items.length&&!error)return null;
 return <section className="af-meet"><h2>{t[0]}</h2>
 {error&&<p role="alert">{t[9]}</p>}
 {cache.at>0&&<small>{t[16]} · {new Date(cache.at).toLocaleString(language)}</small>}
 {cache.items.map(q=>{
   const e=editions.find(x=>x.config.edicionId===q.edition);
   const show=e&&q.act?timeline(e).find(s=>s.act.id===q.act):null;
   const pending=cache.pending[q.id];
   return <article key={q.id}>
   <strong>{e?.config.visibleName??q.edition} · {q.host}</strong>
   <p>{format(Date.parse(q.time),e?.config.timezone??'UTC',language)} · {q.minutes} min</p>
   <strong>{q.place}</strong><p>{q.note}</p>
   {show&&<p>{show.act.band}</p>}
   {q.anchor&&(!show||![show.start,show.end].includes(Date.parse(q.anchor)))&&<p>{t[18]}</p>}
   {e&&clashes(e,Date.parse(q.time),q.minutes,cache.items,q.id)&&<p>{t[17]}</p>}
   {e&&<MeetingCalendar edition={e} q={q} language={language} pending={pending}/>}
   {q.owner?<>{q.responses?.map((r,i)=><p key={i}>{r.alias} · {answer(r.answer)}</p>)}
   {confirm===q.id?<><button onClick={()=>{sync('retirar',q.id);ask('');}}>{t[24]}</button><button onClick={()=>ask('')}>{t[19]}</button></>:<button onClick={()=>ask(q.id)}>{t[14]}</button>}</>:
   <><p>{answer(q.answer)} {pending&&' · '+t[15]+' · '+answer(pending)}</p>
   {answers.map(a=><button key={a} aria-pressed={(pending??q.answer)===a} onClick={()=>sync('responder',q.id,a)}>{answer(a)}</button>)}</>}
   </article>;
 })}</section>;
}
