import {it,expect,vi,beforeEach} from 'vitest';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {meetingRows,MeetingNow} from '../../src/components/MeetingAgenda';
import {PersonalAgenda} from '../../src/components/PersonalPillars';
import {FestivalNow} from '../../src/components/FestivalNow';
import {agendaFestData} from '../../src/data/festivalData';
import {timeline} from '../../src/services/festivalWindows';
import {accountRequest} from '../../src/services/pilotAccount';
import type {Meeting} from '../../src/services/meetings';
vi.mock('../../src/services/pilotAccount',()=>({pilotEnabled:true,meetingKey:()=> 'af:meet:ui',accountRequest:vi.fn(),state:()=>({})}));
const edition=agendaFestData['karm-ygeddon-metal-festival-2027'];
const ed=edition.config.edicionId;
const act=timeline(edition)[0];
const time=(n:number)=>new Date(n).toISOString();
const q:Meeting={id:'a',edition:ed,time:time(act.end-300000),minutes:30,owner:true,host:'Ana',place:'Puerta',note:'Junto al plano',answer:null,
 responses:[{alias:'Bea',answer:'voy'},{alias:'Carlos',answer:'tarde'},{alias:'Dani',answer:'no_puedo'}],act:null,anchor:null};
const plans={items:[q],at:1,pending:{}};
beforeEach(()=>{localStorage.clear();vi.mocked(accountRequest).mockReset().mockResolvedValue([q]);});

it('mide el solape real e ignora otros festivales, rechazos, pendientes y extremos contiguos',()=>{
 const rows=meetingRows(edition,{...plans,items:[q,{...q,id:'b',owner:false},{...q,id:'c',owner:false,answer:'no_puedo'},
 {...q,id:'d',edition:'otro'},{...q,id:'e',time:time(act.end+25*60000)}]},[act.act.id]);
 expect(rows.map(r=>r.q.id)).toEqual(['a','e']);
 expect(rows[0].clashes).toEqual([{name:act.act.band,minutes:5}]);
 expect(rows[1].clashes).toEqual([]);
});
it('mantiene la madrugada en la jornada del festival y respeta el final exacto',()=>{
 const rows=meetingRows(edition,{...plans,items:[{...q,time:'2027-04-29T22:15:00Z'}]},[]);
 expect(rows[0].day).toBe('2027-04-29');
 const view=render(<MeetingNow rows={rows} now={rows[0].start} language="es"/>);
 expect(screen.getByText(/En curso/)).toBeTruthy();
 expect(screen.getByText(/Bea.*Carlos/)).toBeTruthy();
 expect(screen.queryByText(/Dani/)).toBeNull();
 view.rerender(<MeetingNow rows={rows} now={rows[0].end} language="es"/>);
 expect(screen.queryByText(/Puerta/)).toBeNull();
});
it('muestra la próxima cita manual aunque no haya horarios y protege las respuestas de terceros',()=>{
 vi.spyOn(Date,'now').mockReturnValue(act.start-60000);
 const data={edition:ed,attendanceVisible:false,bandsVisible:false,attendance:null,friends:[],blocked:[]};
 render(<FestivalNow edition={{...edition,days:[]}} language="es" data={data} plans={{...plans,items:[{...q,owner:false,answer:'voy'}]}}/>);
 expect(screen.getByText(/Próxima quedada.*Puerta/)).toBeTruthy();
 expect(screen.queryByText(/Bea|Carlos/)).toBeNull();
});
it('abre una edición con solo una quedada y la retira al actualizar',async()=>{
 render(<PersonalAgenda editions={[edition]} language="es" today="2027-01-01" active onOpen={vi.fn()} onExplore={vi.fn()}/>);
 fireEvent.click(await screen.findByRole('button',{name:/Karm.*Quedada · 1/i}));
 expect(screen.getByText(/Junto al plano/)).toBeTruthy();
 vi.mocked(accountRequest).mockResolvedValue([]);
 fireEvent.focus(window);
 await waitFor(()=>expect(screen.queryByText(/Junto al plano/)).toBeNull());
});

it('sin permisos en línea conserva la cita propia y no calcula huecos con planes ajenos',()=>{
 vi.spyOn(Date,'now').mockReturnValue(act.start-60000);
 render(<FestivalNow edition={edition} language="es" plans={plans}/>);
 expect(screen.getByText(/Próxima quedada.*Puerta/)).toBeTruthy();
 expect(screen.queryByText('Buscar hueco')).toBeNull();
});
