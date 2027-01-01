import {useState} from 'react';
import {CalendarClock} from 'lucide-react';
import type {FestivalEdition} from '../data/festivalData';
import type {Language} from '../utils/translations';
import {occupied,readMeetings,type Meeting} from '../services/meetings';
import {leadTimes,meetingCalendar} from '../services/concertCalendar';
import {downloadCalendar} from './CalendarReminders';
import './MeetingCalendar.css';

const words={
 es:['Quedada','Añadir a Calendario','Avisar antes','Sin aviso','Descargar cita (.ics)','Incluye hora y lugar. Importa el archivo en un calendario privado y comprueba la alerta. Si la cita cambia o se retira, elimina la copia anterior.','La cita ya no está disponible o falta tiempo para ese aviso.','Archivo preparado.','No se pudo crear el archivo.'],
 en:['Meetup','Add to Calendar','Remind me before','No alert','Download event (.ics)','Includes time and place. Import into a private calendar and check the alert. Remove the copy if the meetup changes or is withdrawn.','Meetup unavailable or too little time for that alert.','File ready.','Could not create file.'],
 fr:['Rendez-vous','Ajouter au calendrier','Rappel avant','Sans rappel','Télécharger (.ics)','Heure et lieu inclus. Importez dans un calendrier privé et vérifiez le rappel. Supprimez la copie en cas de modification ou d’annulation.','Rendez-vous indisponible ou délai trop court.','Fichier prêt.','Création impossible.']
};
export function MeetingCalendar({edition,q,language,pending}:{edition:FestivalEdition;q:Meeting;language:Language;pending?:string}){
 const t=words[language];
 const [lead,setLead]=useState(15);
 const [message,setMessage]=useState('');
 if(!occupied(q)||pending==='no_puedo'||!(Date.parse(q.time)>Date.now()))return null;
 function save(){
   try{
     const cache=readMeetings();
     const current=cache.items.find(x=>x.id===q.id&&x.time===q.time&&x.place===q.place&&x.minutes===q.minutes);
     const file=current&&cache.pending[q.id]!=='no_puedo'&&meetingCalendar(edition,current,lead,t[0]);
     if(!file){setMessage(t[6]);return;}
     downloadCalendar(file,'quedada-'+edition.config.edicionId);
     setMessage(t[7]);
   }catch{setMessage(t[8]);}
 }
 return <details className="af-meet-calendar">
   <summary><CalendarClock size={19} aria-hidden="true"/>{t[1]}</summary>
   <label>{t[2]} <select value={lead} onChange={e=>{setLead(+e.target.value);setMessage('');}}>
    {leadTimes.map(n=><option key={n} value={n}>{n?n+' min':t[3]}</option>)}
   </select></label>
   <p>{t[5]}</p>
   <button type="button" onClick={save}>{t[4]}</button>
   <div role="status">{message}</div>
 </details>;
}
