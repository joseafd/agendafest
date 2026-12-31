import { describe,it,expect,vi,afterEach } from 'vitest';
import { reconcile, selectionKey, type Snapshot } from '../../src/services/pilotAccount';
import { storage, bindSelections } from '../../src/services/storage';

afterEach(()=>{bindSelections(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers();});
const empty:Snapshot={owner:'a',version:0,data:{}};
const edit={...empty,dirty:true,data:{af_followed_festivals:'["fest"]'}};
const remote={...edit,version:1,dirty:false};
describe('Piloto',()=>{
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
