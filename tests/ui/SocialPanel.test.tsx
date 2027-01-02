import { afterEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SocialPanel } from '../../src/components/SocialPanel';
import {invalidateMeetings} from '../../src/services/meetings';
vi.mock('../../src/services/meetings',async original=>({...await original<typeof import('../../src/services/meetings')>(),invalidateMeetings:vi.fn()}));
import { accountRequest } from '../../src/services/pilotAccount';
import { comparePlan } from '../../src/services/sharedPlan';
import { agendaFestData } from '../../src/data/festivalData';
vi.mock('../../src/services/pilotAccount',()=>({accountRequest:vi.fn(),friendsRequest:vi.fn()}));
const edition=agendaFestData['karm-ygeddon-metal-festival-2027'];
const ed=edition.config.edicionId;
const a=edition.days[0].acts[0];
const request=vi.mocked(accountRequest);
const friend={id:'a',alias:'Ana',attendance:null,sharing:false,common:[],plan:{ids:[a.id],announced:[]}};
const initial={edition:ed,attendanceVisible:false,bandsVisible:false,attendance:null,friends:[friend],blocked:[]};
function show(){render(<SocialPanel language="es" editions={[edition]} refresh={vi.fn()}/>);}
afterEach(()=>vi.resetAllMocks());

it('distingue dos pases con el mismo nombre y descarta los datos suspendidos',()=>{
 const b={...a,id:'otro-pase'};
 const test={...edition,days:[{...edition.days[0],acts:[a,b]}]};
 const plan={ids:[a.id,b.id],announced:[]};
 const result=comparePlan(test,plan,[b.id],[]);
 expect(result.rows.map(r=>r.match)).toEqual([false,true]);
 expect(comparePlan(test,{...plan,announced:[{name:b.band,url:'https://example.org/',actId:b.id,inactive:true}]},[],[]).rows).toHaveLength(1);
});
it('no empareja homónimos de distinta procedencia',()=>{
 const source={name:'Twin',editionId:ed,festival:'Prueba',url:'https://example.org/a',savedAt:1};
 const result=comparePlan(edition,{ids:[],announced:[source,{...source,url:'https://example.org/b'}]},[],[source]);
 expect(result.rows.map(r=>r.match)).toEqual([true,false]);
});
it('consultar no comparte, y compartir requiere confirmar persona y edición',async()=>{
 request.mockResolvedValueOnce(initial).mockResolvedValueOnce({...initial,friends:[{...friend,sharing:true}]});
 show();
 const check=await screen.findByLabelText('Solo coincidencias');
 expect((check as HTMLInputElement).checked).toBe(true);
 fireEvent.click(check);
 expect(screen.getByText(a.band)).toBeTruthy();
 fireEvent.click(screen.getByText('Compartir mi agenda'));
 expect(request).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByText('Confirmar'));
 await screen.findByText('Dejar de compartir');
 expect(screen.getByText(/Tu agenda está compartida con Ana/)).toBeTruthy();
 expect(request).toHaveBeenLastCalledWith('af_social',{accion:'compartir',ed,persona:'a',valor:undefined});
});
it('invalida la agenda sin red y aplica la retirada antes de volver a mostrar datos',async()=>{
 request.mockResolvedValueOnce(initial).mockResolvedValueOnce({...initial,friends:[{...friend,plan:null}]});
 show();
 await screen.findByText('Ana');
 act(()=>{window.dispatchEvent(new Event('offline'));});
 expect(screen.queryByText('Ana')).toBeNull();
 act(()=>{window.dispatchEvent(new Event('online'));});
 await screen.findByText('Agenda no compartida');
 expect(screen.queryByLabelText('Solo coincidencias')).toBeNull();
});
it('no vuelve a pintar un resultado anterior tras cambiar de edición',async()=>{
 let finish!:(r:unknown)=>void;
 request.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;})).mockResolvedValueOnce({...initial,edition:'other',friends:[]});
 const other={...edition,config:{...edition.config,edicionId:'other',startDate:'2099-12-01',endDate:'2099-12-02'}};
 render(<SocialPanel editions={[edition,other]} language="es" refresh={vi.fn()}/>);
 const picker=screen.getByLabelText('Festival y edición') as HTMLSelectElement;
 const second=picker.value===ed?'other':ed;
 fireEvent.change(picker,{target:{value:second}});
 await waitFor(()=>expect(request).toHaveBeenCalledTimes(2));
 await act(async()=>finish(initial));
 expect(screen.queryByText('Ana')).toBeNull();
});

it('identifica la edición completa junto al selector incluso sin respuesta del servidor',()=>{
 request.mockReturnValue(new Promise(()=>{}));
 const other={...edition,config:{...edition.config,year:2028,edicionId:'other',startDate:'2028-04-29',endDate:'2028-05-01'}};
 render(<SocialPanel editions={[edition,other]} language="es" refresh={vi.fn()}/>);
 const picker=screen.getByLabelText('Festival y edición');
 const label=document.getElementById(picker.getAttribute('aria-describedby')!);
 for(const [value,year] of [[ed,'2027'],['other','2028']]){
   fireEvent.change(picker,{target:{value}});
   expect(label?.textContent).toContain(edition.config.visibleName);
   expect(label?.textContent).toContain(year);
 }
});
it('invalida las quedadas inmediatamente después de confirmar el bloqueo',async()=>{
 request.mockResolvedValueOnce(initial).mockResolvedValueOnce({...initial,friends:[],blocked:[friend]});
 show();
 fireEvent.click(await screen.findByText('Gestionar amistad'));
 fireEvent.click(screen.getByText('Bloquear'));
 expect(invalidateMeetings).not.toHaveBeenCalled();
 fireEvent.click(screen.getByText('Confirmar'));
 await screen.findByText('Amigos · 0');
 expect(invalidateMeetings).toHaveBeenCalledTimes(1);
});