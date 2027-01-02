import {it,expect,vi,beforeEach} from 'vitest';
import {render,screen,fireEvent} from '@testing-library/react';
import {agendaFestData} from '../../src/data/festivalData';
import {meetingCalendar,leadTimes} from '../../src/services/concertCalendar';
import type {Meeting} from '../../src/services/meetings';
import {MeetingCalendar} from '../../src/components/MeetingCalendar';
import HomeNow,{duringFestival} from '../../src/components/HomeNow';
import {timeline} from '../../src/services/festivalWindows';
import {venueTime} from '../../src/services/favoriteReminders';
import {readScheduledAgenda} from '../../src/services/agendaSelections';
vi.mock('../../src/services/pilotAccount',()=>({pilotEnabled:true,meetingKey:()=>null,state:()=>({})}));
vi.mock('../../src/services/agendaSelections',async original=>({...await original<typeof import('../../src/services/agendaSelections')>(),readScheduledAgenda:vi.fn()}));
const {save,cache}=vi.hoisted(()=>({save:vi.fn(),cache:vi.fn()}));
vi.mock('../../src/components/CalendarReminders',()=>({downloadCalendar:save}));
vi.mock('../../src/services/meetings',async original=>({...await original<typeof import('../../src/services/meetings')>(),readMeetings:cache}));
const ed='karm-ygeddon-metal-festival-2027';
const edition=agendaFestData[ed];
const time='2027-04-29T22:15:00Z';
const q:Meeting={id:'a',edition:ed,time,minutes:30,owner:true,host:'PrivateAlias',place:'Puerta, junto al plano; oeste',note:'Nota privada',answer:null,
 responses:[{alias:'Invitada',answer:'voy'}],act:null,anchor:null};
const now=new Date('2027-04-29T20:00:00Z');
const plan=(items:Meeting[])=>({items,at:1,pending:{}});
beforeEach(()=>{
 save.mockReset();cache.mockReturnValue(plan([q]));
 vi.mocked(readScheduledAgenda).mockReturnValue([]);
 vi.spyOn(Date,'now').mockReturnValue(+now);
});
it('exporta el instante exacto, alarma configurable e identificador estable sin participantes ni notas',()=>{
 for(const n of leadTimes){
   const file=meetingCalendar(edition,q,n,'Quedada',now)!;
   expect(file).toContain('DTSTART:20270429T221500Z');
   expect(file).toContain('DTEND:20270429T224500Z');
   expect(file).toContain('UID:meet/a@agendafest.app');
   expect(file).toContain('CLASS:PRIVATE');
   expect(file).toContain('LOCATION:Puerta\\, junto al plano\\; oeste');
   expect(file).not.toMatch(/PrivateAlias|Invitada|Nota privada|ATTENDEE/);
   if(n)expect(file).toContain('TRIGGER:-PT'+n+'M');
   else expect(file).not.toContain('VALARM');
 }
 const file=meetingCalendar(edition,{...q,place:'Á'.repeat(65)+'\r\nBEGIN:VEVENT'},15,'Quedada',now)!;
 expect(file.split('\r\n').filter(l=>l==='BEGIN:VEVENT')).toHaveLength(1);
 expect(file.split('\r\n').every(l=>new TextEncoder().encode(l).length<=75)).toBe(true);
});
it('rechaza pendientes, negativas, otra edición, avisos vencidos y tiempos desconocidos',()=>{
 for(const item of [{...q,owner:false},{...q,owner:false,answer:'no_puedo' as const},{...q,edition:'other'},{...q,time:'unknown'}])
   expect(meetingCalendar(edition,item,15,'Quedada',now)).toBeNull();
 expect(meetingCalendar(edition,q,15,'Quedada',new Date(Date.parse(time)-900000))).toBeNull();
 expect(meetingCalendar(edition,{...q,owner:false,answer:'tarde'},10,'Quedada',now)).toBeTruthy();
});
it('permite cambiar los 15 minutos y comprueba la retirada antes de descargar',()=>{
 render(<MeetingCalendar edition={edition} q={q} language="es"/>);
 fireEvent.click(screen.getByText('Añadir a Calendario'));
 const select=screen.getByRole('combobox') as HTMLSelectElement;
 expect(select.value).toBe('15');
 fireEvent.change(select,{target:{value:'30'}});
 fireEvent.click(screen.getByText('Descargar cita (.ics)'));
 expect(save).toHaveBeenCalledWith(expect.stringContaining('TRIGGER:-PT30M'),'quedada-'+ed);
 cache.mockReturnValue(plan([]));
 fireEvent.click(screen.getByText('Descargar cita (.ics)'));
 expect(save).toHaveBeenCalledTimes(1);
 expect(screen.getByText(/ya no está disponible/)).toBeTruthy();
});
it('activa la portada en hora del recinto y respeta el corte de madrugada',()=>{
 const c=edition.config;
 const start=+venueTime(c.startDate,'00:00',c.timezone);
 const end=+venueTime(c.endDate,String(c.dayEndHour).padStart(2,'0')+':00',c.timezone,true);
 expect(duringFestival(edition,start-1)).toBe(false);
 expect(duringFestival(edition,start)).toBe(true);
 expect(duringFestival(edition,end-1)).toBe(true);
 expect(duringFestival(edition,end)).toBe(false);
});
it('muestra el concierto actual, el siguiente y la próxima cita con acceso directo a la edición',()=>{
 const shows=timeline(edition);
 const first=shows[0],second=shows.find(s=>s.start>=first.end)!;
 vi.mocked(Date.now).mockReturnValue(first.start);
 vi.mocked(readScheduledAgenda).mockReturnValue([first.act.id,second.act.id]);
 cache.mockReturnValue(plan([{...q,time:new Date(first.start+60000).toISOString()}]));
 const open=vi.fn();
 render(<HomeNow editions={[edition]} language="es" followed={[]} onOpen={open}/>);
 expect(screen.getByText(first.act.band)).toBeTruthy();
 expect(screen.getByText(second.act.band)).toBeTruthy();
 expect(screen.getByText(/Próxima quedada/)).toBeTruthy();
 expect(screen.getByText(/Confirmados · Invitada/)).toBeTruthy();
 fireEvent.click(screen.getByText('Ver horarios'));
 expect(open).toHaveBeenCalledWith(ed,true);
});
it('no muestra festivales ajenos o futuros y respeta una cita manual sin horarios',()=>{
 const open=vi.fn(),props={editions:[{...edition,days:[]}],language:'es' as const,followed:[],onOpen:open};
 cache.mockReturnValue(plan([]));
 const view=render(<HomeNow {...props}/>);
 expect(screen.queryByText('Ahora en el festival')).toBeNull();
 cache.mockReturnValue(plan([q]));
 view.rerender(<HomeNow {...props}/>);
 fireEvent.click(screen.getByText('Abrir festival'));
 expect(open).toHaveBeenCalledWith(ed,false);
 view.unmount();
 vi.mocked(Date.now).mockReturnValue(Date.parse('2027-01-01'));
 render(<HomeNow {...props}/>);
 expect(screen.queryByText('Ahora en el festival')).toBeNull();
});

it('seguir sin guardar actuaciones explica el estado y conserva el acceso a horarios',()=>{
 cache.mockReturnValue(plan([]));
 const open=vi.fn();
 render(<HomeNow editions={[edition]} language="es" followed={[ed]} onOpen={open}/>);
 expect(screen.getByText(/No tienes actuaciones guardadas/)).toBeTruthy();
 fireEvent.click(screen.getByText('Ver horarios'));
 expect(open).toHaveBeenCalledWith(ed,true);
});