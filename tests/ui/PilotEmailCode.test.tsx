import { it,expect,vi,afterEach } from 'vitest';
import { render,screen,fireEvent,waitFor } from '@testing-library/react';

const modal=Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype,'showModal');
afterEach(()=>{
  if(modal)Object.defineProperty(HTMLDialogElement.prototype,'showModal',modal);
  else Reflect.deleteProperty(HTMLDialogElement.prototype,'showModal');
  vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();vi.resetModules();});

it.each([false,true])('correo numérico, alta explícita %s',async(create)=>{
  vi.stubEnv('VITE_PILOT_EMAIL_MODE','code');
  vi.stubEnv('VITE_PILOT_URL','https://test.supabase.co');
  vi.stubEnv('VITE_PILOT_KEY','sb_publishable_test');
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value(){this.open=true;}});
  const platform=await import('../../src/services/platform');
  const restart=vi.spyOn(platform,'restartPilot').mockImplementation(()=>{});
  const send=vi.fn(async (_url:string,_options:RequestInit)=>({ok:true,status:200,json:async()=>({})}))
    .mockResolvedValueOnce({ok:true,status:200,json:async()=>({})})
    .mockResolvedValueOnce({ok:false,status:403,json:async()=>({})})
    .mockResolvedValueOnce({ok:true,status:200,json:async()=>({access_token:'test',refresh_token:'test',user:{id:'test'}})});
  vi.stubGlobal('fetch',send);
  const {PilotAccount}=await import('../../src/components/PilotAccount');
  render(<PilotAccount onClose={()=>{}}/>);
  if(create)fireEvent.click(screen.getByText('Crear una cuenta nueva'));
  fireEvent.change(screen.getByLabelText('Correo electrónico'),{target:{value:'prueba@example.invalid'}});
  fireEvent.click(screen.getByText(create?'Crear cuenta y enviar código':'Enviar código de acceso'));
  const field=await screen.findByLabelText('Código del correo');
  expect(field.getAttribute('autocomplete')).toBe('one-time-code');
  expect(JSON.parse(String(send.mock.calls[0][1].body))).toEqual({email:'prueba@example.invalid',create_user:create});
  fireEvent.change(field,{target:{value:'001234'}});
  fireEvent.click(screen.getByText('Confirmar y entrar'));
  await screen.findByText(/Código incorrecto/);
  expect(restart).not.toHaveBeenCalled();
  fireEvent.change(field,{target:{value:'0123 4567'}});
  fireEvent.click(screen.getByText('Confirmar y entrar'));
  await waitFor(()=>expect(restart).toHaveBeenCalledTimes(1));
  expect(send.mock.calls[2][0]).toBe('https://test.supabase.co/auth/v1/verify');
  expect(JSON.parse(String(send.mock.calls[2][1].body))).toEqual({type:'email',email:'prueba@example.invalid',token:'01234567'});
});

it('exige código y cuenta coincidente antes de eliminar, conserva la sesión ante errores',async()=>{
  vi.stubEnv('VITE_PILOT_EMAIL_MODE','code');
  vi.stubEnv('VITE_PILOT_URL','https://test.supabase.co');
  vi.stubEnv('VITE_PILOT_KEY','sb_publishable_test');
  const pilot=await import('../../src/services/pilotAccount');
  const ok=(id:string)=>({ok:true,status:200,json:async()=>({user:{id,email:'a@example.invalid'},access_token:'access',refresh_token:'refresh'})});
  const send=vi.fn().mockResolvedValueOnce(ok('a')).mockResolvedValueOnce(ok('b')).mockResolvedValueOnce(ok('a'))
    .mockResolvedValueOnce({ok:false,status:403});
  vi.stubGlobal('fetch',send);
  await pilot.verifyEmailCode('a@example.invalid','123456');
  await expect(pilot.deleteAccount('123456','no')).rejects.toThrow();
  await expect(pilot.deleteAccount('123456','ELIMINAR')).rejects.toThrow();
  expect(send).toHaveBeenCalledTimes(2);
  await expect(pilot.deleteAccount('123456','ELIMINAR')).rejects.toThrow();
  expect(send.mock.calls[3][0]).toMatch(/af_eliminar_cuenta$/);
  expect(pilot.state().email).toBe('a@example.invalid');
  const {storage}=await import('../../src/services/storage');
  storage.setJson('af:meet:a',{test:true});
  storage.setJson('af:pilot:selection:a',{test:true});
  storage.setJson('af:pilot:selection:b',{other:true});
  vi.stubGlobal('location',{replace:vi.fn()});
  send.mockResolvedValueOnce(ok('a')).mockResolvedValueOnce({ok:true,status:200,json:async()=>true})
    .mockResolvedValueOnce({ok:true,status:204});
  await pilot.deleteAccount('123456','ELIMINAR');
  expect(pilot.state().email).toBeUndefined();
  expect(storage.getString('af:meet:a')).toBeNull();
  expect(storage.getString('af:pilot:selection:a')).toBeNull();
  expect(storage.getString('af:pilot:selection:b')).not.toBeNull();
});
