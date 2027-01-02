import {expect,it,vi} from 'vitest';
import {render,screen,fireEvent} from '@testing-library/react';
import {gaps,liveShows,timeline} from '../../src/services/festivalWindows';
import {musicIndex} from '../../src/components/MusicFriends';
import {FestivalNow} from '../../src/components/FestivalNow';
import {agendaFestData} from '../../src/data/festivalData';
const ed='karm-ygeddon-metal-festival-2027';
const edition=agendaFestData[ed];
const act=edition.days[0].acts[0];
const friend={id:'a',alias:'Ana',attendance:null,sharing:false,common:['artist'],plan:{ids:[act.id],announced:[]}};
const data={edition:ed,attendanceVisible:false,bandsVisible:true,attendance:null,friends:[friend],blocked:[]};
it('descuenta solapes, márgenes y duración mínima tras medianoche',()=>{
 expect(gaps([{start:1435,end:1460},{start:1400,end:1440}],1380,1510,30,10)).toEqual([{start:1470,end:1510}]);
 expect(gaps([],20,10,5,0)).toEqual([]);
});
it('incluye inicio, excluye fin y conserva los pases simultáneos',()=>{
 const a={start:5,end:10},b={start:7,end:12},c={start:13,end:20};
 expect(liveShows([a,b,c],7)).toEqual({current:[a,b],next:c});
 expect(liveShows([a,b,c],10).current).toEqual([b]);
 expect(timeline(edition).length).toBe(edition.days.flatMap(d=>d.acts).length);
});
it('separa banda y actuación, retirando solo los pases al ocultar la agenda',()=>{
 expect(musicIndex(data).map.get('act:'+act.id)?.has('Ana')).toBe(true);
 const hidden=musicIndex({...data,friends:[{...friend,plan:null}]});
 expect(hidden.map.has('act:'+act.id)).toBe(false);
 expect(hidden.map.get('band:artist')?.has('Ana')).toBe(true);
});
it('no ofrece huecos con planes incompletos',()=>{
 render(<FestivalNow edition={edition} language="es" data={{...data,friends:[{...friend,plan:{ids:['missing'],announced:[]}}]}}/>);
 fireEvent.click(screen.getByText('Buscar hueco'));
 fireEvent.click(screen.getByLabelText('Ana'));
 expect(screen.getByText(/Faltan horarios/)).toBeTruthy();
});
it.each([
 ['2027-04-29T21:45:00Z','23:45'],
 ['2027-04-29T22:05:00Z','00:05']
])('busca hasta el último pase y conserva la jornada en %s',(instant,from)=>{
 vi.spyOn(Date,'now').mockReturnValue(Date.parse(instant));
 render(<FestivalNow edition={edition} language="es" data={data}/>);
 fireEvent.click(screen.getByText('Buscar hueco'));
 fireEvent.click(screen.getByLabelText('Ana'));
 expect((screen.getByLabelText('Jornada') as HTMLSelectElement).value).toBe('2027-04-29');
 expect((screen.getByLabelText('Desde') as HTMLInputElement).value).toBe(from);
 const until=screen.getByLabelText('Hasta') as HTMLInputElement;
 expect(until.value).toBe('00:55');
 expect(screen.getByText(/Franja sin conciertos/)).toBeTruthy();
 fireEvent.change(until,{target:{value:'23:30'}});
 expect(screen.getByText(/ya ha terminado/)).toBeTruthy();
 expect(until.value).toBe('23:30');
});
it('oculta el formulario sin amigos o sin permiso y diferencia los motivos',()=>{
 const view=render(<FestivalNow edition={edition} language="es" data={{...data,friends:[]}}/>);
 expect(screen.getByText(/crea una invitación/)).toBeTruthy();
 expect(screen.queryByLabelText('Desde')).toBeNull();
 view.rerender(<FestivalNow edition={edition} language="es" data={{...data,friends:[{...friend,plan:null}]}}/>);
 expect(screen.getByText(/debe compartir contigo/)).toBeTruthy();
 expect(screen.queryByLabelText('Jornada')).toBeNull();
});