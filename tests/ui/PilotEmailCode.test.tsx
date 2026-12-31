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
