import {it,expect,vi,beforeEach} from 'vitest';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {accountRequest,meetingKey} from '../../src/services/pilotAccount';
import {invalidateMeetings,readMeetings,updateMeetings} from '../../src/services/meetings';
import {Propose,Meetings} from '../../src/components/Meetings';
import {agendaFestData} from '../../src/data/festivalData';
import {timeline} from '../../src/services/festivalWindows';
vi.mock('../../src/services/pilotAccount',()=>({accountRequest:vi.fn(),meetingKey:vi.fn()}));
const rpc=vi.mocked(accountRequest);
const ed='karm-ygeddon-metal-festival-2027';
const edition=agendaFestData[ed];
const show=timeline(edition)[0];
const q={id:'a',edition:ed,time:'2027-04-29T18:00:00Z',minutes:30,owner:false,host:'Ana',place:'Puerta',note:'Junto al mapa',answer:null};
beforeEach(()=>{
 localStorage.clear();
 vi.mocked(meetingKey).mockReturnValue('af:meet:test');
 rpc.mockReset().mockResolvedValue([q]);
});
async function offline(){
 await updateMeetings();
 const online=vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
 await updateMeetings('responder',{id:'a',answer:'voy'});
 await updateMeetings('responder',{id:'a',answer:'tarde'});
 expect(rpc).toHaveBeenCalledTimes(1);
 return online;
}
it('descarta la respuesta si desaparece la invitación',async()=>{
 (await offline()).mockReturnValue(true);
 rpc.mockResolvedValue([]);
 await updateMeetings();
 expect(rpc).toHaveBeenCalledTimes(2);
 expect(readMeetings().pending).toEqual({});
 expect(readMeetings().items).toEqual([]);
});
it('mantiene la última respuesta privada y revalida antes de enviarla',async()=>{
 const online=await offline();
 vi.mocked(meetingKey).mockReturnValue('af:meet:otro');
 expect(readMeetings().items).toEqual([]);
 vi.mocked(meetingKey).mockReturnValue('af:meet:test');
 online.mockReturnValue(true);
 rpc.mockResolvedValueOnce([q]).mockResolvedValueOnce([{...q,answer:'tarde'}]);
 await updateMeetings();
 expect(rpc.mock.calls.map(x=>x[1])).toEqual([{accion:'ver',datos:{}},{accion:'ver',datos:{}},{accion:'responder',datos:{id:'a',answer:'tarde'}}]);
 expect(readMeetings().pending).toEqual({});
});
it('conserva lugar y nota sin red y avisa de un cambio del concierto',async()=>{
 rpc.mockResolvedValue([{...q,act:show.act.id,anchor:'2027-04-29T00:00:00Z'}]);
 await offline();
 render(<Meetings language="es" editions={[edition]}/>);
 expect(screen.getByText('Puerta')).toBeTruthy();
 expect(screen.getByText('Junto al mapa')).toBeTruthy();
 expect(screen.getByText(/Cambió el horario/)).toBeTruthy();
 expect(screen.getByText(/Pendiente de envío/)).toBeTruthy();
});
it('propone después de una actuación sin exigir compartir agendas',async()=>{
 vi.spyOn(Date,'now').mockReturnValue(Date.parse('2027-01-01'));
 const friend={id:'u',alias:'Ana',attendance:null,sharing:false,common:[],plan:null};
 const data={edition:ed,attendanceVisible:false,bandsVisible:false,attendance:null,friends:[friend],blocked:[]};
 render(<Propose edition={edition} language="es" act={show.act.id} data={data}/>);
 fireEvent.click(screen.getByText('Quedar'));
 fireEvent.change(screen.getByLabelText('Lugar'),{target:{value:'Mapa'}});
 fireEvent.click(screen.getByLabelText('Ana'));
 fireEvent.click(screen.getByText('Proponer'));
 await waitFor(()=>expect(screen.getByText('Propuesta enviada')).toBeTruthy());
 expect(rpc).toHaveBeenCalledWith('af_quedadas',{accion:'crear',datos:expect.objectContaining({guests:['u'],place:'Mapa',act:show.act.id,time:new Date(show.end+600000).toISOString()})});
});

it('al bloquear oculta las citas y respuestas ajenas incluso si llega una lectura anterior sin red',async()=>{
 const own={...q,id:'own',owner:true,responses:[{alias:'Bea',answer:'voy'}]};
 rpc.mockResolvedValueOnce([q,own]);
 await updateMeetings();
 let resolve!:(items:unknown[])=>void;
 rpc.mockReturnValueOnce(new Promise(r=>{resolve=r;}));
 const old=updateMeetings();
 vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
 const changed=vi.fn();
 window.addEventListener('af-meetings',changed);
 try{
   invalidateMeetings();
   expect(changed).toHaveBeenCalledTimes(1);
   expect(readMeetings().items).toEqual([{...own,responses:[]}]);
   resolve([q,own]);
   await expect(old).rejects.toThrow('stale');
   expect(readMeetings().items).toEqual([{...own,responses:[]}]);
 }finally{window.removeEventListener('af-meetings',changed);}
});
it('recupera las citas autorizadas y descarta respuestas pendientes de citas retiradas',async()=>{
 const online=await offline();
 online.mockReturnValue(true);
 rpc.mockResolvedValue([{...q,id:'other'}]);
 invalidateMeetings();
 await waitFor(()=>expect(readMeetings().items[0]?.id).toBe('other'));
 expect(readMeetings().pending).toEqual({});
 expect(rpc.mock.calls.map(c=>c[1].accion)).toEqual(['ver','ver']);
});

it.each(['401','403'])('borra citas y respuestas sin reenviar si se deniega el acceso (%s)',async code=>{
 const online=await offline();
 online.mockReturnValue(true);
 rpc.mockRejectedValueOnce(new Error(code));
 await expect(updateMeetings()).rejects.toThrow(code);
 expect(readMeetings()).toEqual({items:[],pending:{},at:0});
 expect(rpc.mock.calls.map(c=>c[1].accion)).toEqual(['ver','ver']);
});

it('tras un corte transitorio conserva la respuesta pero comprueba si se retiró la cita',async()=>{
 const online=await offline();
 online.mockReturnValue(true);
 rpc.mockRejectedValueOnce(new Error('network'));
 await expect(updateMeetings()).rejects.toThrow('network');
 expect(readMeetings().pending).toEqual({a:'tarde'});
 rpc.mockResolvedValueOnce([]);
 await updateMeetings();
 expect(readMeetings().items).toEqual([]);
 expect(readMeetings().pending).toEqual({});
 expect(rpc.mock.calls.map(c=>c[1].accion)).toEqual(['ver','ver','ver']);
});
