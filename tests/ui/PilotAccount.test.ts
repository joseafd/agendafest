import { describe,it,expect,vi,afterEach } from 'vitest';
import { linkError, login, verifyEmailCode, accessError, reconcile, selectionKey, type Snapshot } from '../../src/services/pilotAccount';
import { storage, bindSelections } from '../../src/services/storage';

afterEach(()=>{bindSelections(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers();});
const empty:Snapshot={owner:'a',version:0,data:{}};
const edit={...empty,dirty:true,data:{af_followed_festivals:'["fest"]'}};
const remote={...edit,version:1,dirty:false};
describe('Piloto',()=>{
  it('un envío limitado no destruye una verificación anterior ni da de alta al entrar',async()=>{
    vi.stubGlobal('crypto',(await import('node:crypto')).webcrypto);
    storage.setString('af:pilot:pkce','anterior');
    const send=vi.fn(async (_url:string,_options:RequestInit)=>({ok:false,status:429}));
    vi.stubGlobal('fetch',send);
    await expect(login('test@example.invalid',false)).rejects.toThrow('429');
    expect(JSON.parse(String(send.mock.calls[0][1].body))).toMatchObject({email:'test@example.invalid',create_user:false,code_challenge_method:'s256',code_challenge:expect.any(String)});
    expect(storage.getString('af:pilot:pkce')).toBe('anterior');
    expect(accessError(Error('429'),false)).toContain('límite');
  });
  it('el código se verifica con el correo, sin enlace ni verificador de otro navegador',async()=>{
    const send=vi.fn(async (_url:string,_options:RequestInit)=>({ok:true,status:200,json:async()=>({
      access_token:'fake',refresh_token:'fake',user:{id:'test'}
    })}));
    vi.stubGlobal('fetch',send);
    await expect(verifyEmailCode('test@example.invalid','texto')).rejects.toThrow('format');
    expect(send).not.toHaveBeenCalled();
    await verifyEmailCode('test@example.invalid','0123 4567');
    expect(send.mock.calls[0][0]).toMatch(/\/auth\/v1\/verify$/);
    expect(JSON.parse(String(send.mock.calls[0][1].body))).toEqual({email:'test@example.invalid',type:'email',token:'01234567'});
    expect(storage.getString('af:pilot:session')).toContain('test');
    expect(storage.getString('af:pilot:session')).not.toContain('01234567');
  });
  it('distingue la caducidad de la falta de solicitud y la pérdida de conexión',()=>{
    expect(linkError('otp_expired')).toContain('caducado');
    expect(linkError('browser')).toContain('solicitud original');
    expect(linkError('network')).toContain('conexión');
  });
  it('solo sincroniza claves de selección',()=>{
    for (const key of ['af_followed_festivals','af_explicit_followed_editions','af_agenda_announced_v1','af_karmoy-2027_favorites','af_followed_bands_v1','af_preferred_festival']) expect(selectionKey(key)).toBe(true);
    for (const key of ['af:pilot:session','af_followed_editions','af_language','af:pilot:pkce','af_favorite_reminders_enabled']) expect(selectionKey(key)).toBe(false);
  });
  it('dos réplicas, reintento, edición concurrente y cuenta distinta',()=>{
    expect(reconcile(edit,edit,remote)).toBe('saved');
    expect(reconcile(empty,empty,remote)).toBe('refresh');
    expect(reconcile(edit,{...edit,data:{}},remote)).toBe('again');
    expect(reconcile(edit,edit,{...remote,data:{}})).toBe('conflict');
    expect(reconcile(empty,edit,remote)).toBe('conflict');
    expect(()=>reconcile(empty,empty,{...remote,owner:'b'})).toThrow();
  });
  it('dos dispositivos simulados recuperan favoritos sin mezclar al invitado',async()=>{
    vi.useFakeTimers();
    vi.stubEnv('VITE_PILOT_URL','https://test.supabase.co');
    vi.stubEnv('VITE_PILOT_KEY','sb_publishable_test');
    let server=empty;
    const fetcher=vi.fn(async (_url:string,options:RequestInit)=>{
      const {base,cambios}=JSON.parse(String(options.body));
      expect(options.cache).toBe('no-store');
      if(cambios && server.version===base) server={...server,version:base+1,data:cambios};
      return {ok:true,json:async()=>structuredClone(server)};
    });
    vi.stubGlobal('fetch',fetcher);
    for(const device of [1,2]){
      vi.resetModules();
      const {storage:deviceStore}=await import('../../src/services/storage');
      const pilot=await import('../../src/services/pilotAccount');
      deviceStore.setJson('af:pilot:session',{access_token:'test',refresh_token:'test',user:{id:'a'},expires_at:Date.now()/1000+3600});
      deviceStore.remove('af:pilot:selection:a');
      deviceStore.setJson('af_followed_festivals',['guest']);
      await pilot.startAccount();
      if(device===1){
        expect(deviceStore.getString('af_followed_festivals')).toBeNull();
        deviceStore.setJson('af_followed_festivals',['fest']);
        await vi.advanceTimersByTimeAsync(1);
        expect(server.data).toEqual(edit.data);
      } else {
        expect(deviceStore.getJson('af_followed_festivals',[])).toEqual(['fest']);
      }
      expect(storage.getJson('af_followed_festivals',[])).toEqual(['guest']);
    }
  });
});
