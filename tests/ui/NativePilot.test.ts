import {afterEach,expect,it,vi} from 'vitest';

const vault={read:vi.fn(async():Promise<{value?:string}>=>({})),write:vi.fn(async()=>{}),clear:vi.fn(async()=>{})};
async function setup(os:string, href:string, enabled='1', mode='code') {
  vi.resetModules();
  vi.stubEnv('VITE_PILOT_URL','https://test.supabase.co');
  vi.stubEnv('VITE_PILOT_KEY','sb_publishable_test');
  vi.stubEnv('VITE_PILOT_EMAIL_MODE',mode);
  vi.stubEnv('VITE_NATIVE_PILOT',enabled);
  vi.stubGlobal('location',{href,origin:new URL(href).origin,replace:vi.fn(),reload:vi.fn()});
  const {platform}=await import('../../src/services/platform');
  vi.spyOn(platform,'sessionVault').mockResolvedValue(vault);
  vi.spyOn(platform,'isNativeApp').mockReturnValue(os!=='web');
  vi.spyOn(platform,'nativePlatform').mockReturnValue(os);
  return import('../../src/services/pilotAccount');
}

afterEach(()=>{
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([
  ['web','https://localhost/','1','code',false],
  ['android','https://localhost/','0','code',false],
  ['ios','capacitor://localhost/','1','link',false],
  ['ios','https://localhost/','1','code',false],
  ['android','https://localhost.example/','1','code',false],
  ['android','https://localhost:9000/','1','code',false],
  ['web','https://piloto.agendafest.app/','0','link',true],
  ['android','https://localhost/','1','code',true],
  ['ios','capacitor://localhost/','1','code',true],
  ['ios','capacitor://localhost','1','code',true],
  ['ios','capacitor://localhost?code=ignored','1','code',true],
  ['ios','capacitor://localhost.evil/','1','code',false],
  ['ios','capacitor://localhost@evil/','1','code',false],
  ['ios','capacitor://localhost:9000/','1','code',false],
] as const)('acceso %s %s opt-in %s modo %s',async(os,url,flag,mode,expected)=>{
  const pilot=await setup(os,url,flag,mode);
  expect(pilot.pilotEnabled).toBe(expected);
  expect(pilot.friendUrl('a'.repeat(64))).toBe('https://piloto.agendafest.app/#amigo='+'a'.repeat(64));
});

const devices=[['android','https://localhost/'],['ios','capacitor://localhost/']] as const;

it.each(devices)('%s abre la selección en frío sin red, conserva cambios y sincroniza al reconectar',async(os,url)=>{
  vi.useFakeTimers();
  const pilot=await setup(os,url);
  const {storage}=await import('../../src/services/storage');
  const owner='test-a',key='af_followed_festivals';
  const scope='af:pilot:selection:'+owner;
  vault.read.mockResolvedValueOnce({value:JSON.stringify({access_token:'test',refresh_token:'test',user:{id:owner},expires_at:Date.now()/1000+3600})});
  storage.setJson(scope,{owner,version:3,data:{[key]:'["festival"]'}});
  storage.setJson('af:meet:'+owner,{local:true});
  storage.setJson(key,['guest']);
  const net=vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
  const send=vi.fn(async (_url:string,options:RequestInit)=>({ok:true,status:200,
    json:async()=>({owner,version:4,data:JSON.parse(String(options.body)).cambios})}));
  vi.stubGlobal('fetch',send);
  const listen=vi.spyOn(window,'addEventListener');
  await pilot.startAccount();
  expect(storage.getJson(key,[])).toEqual(['festival']);
  storage.setJson(key,['festival','second']);
  await pilot.logout();
  expect(pilot.state().dirty).toBe(true);
  expect(storage.getJson('af:meet:'+owner,null)).toEqual({local:true});
  expect(send).not.toHaveBeenCalled();
  net.mockReturnValue(true);
  window.dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(1);
  expect(JSON.parse(String(send.mock.calls[0][1].body))).toEqual({base:3,cambios:{[key]:'["festival","second"]'}});
  expect(pilot.state().dirty).toBe(false);
  await pilot.logout();
  expect(vault.clear).toHaveBeenCalled();
  expect(location.replace).toHaveBeenCalledWith('/');
  expect(storage.getString(scope)).toBeNull();
  expect(storage.getString('af:meet:'+owner)).toBeNull();
  for(const [type,fn] of listen.mock.calls) window.removeEventListener(type,fn);
});

it('usa código en iOS y no intenta intercambiar enlaces de acceso web', async()=>{
  const pilot=await setup('ios','capacitor://localhost/?code=ignored');
  const replace=vi.spyOn(history,'replaceState').mockImplementation(()=>{});
  const send=vi.fn(async (_url:string,_options:RequestInit)=>({ok:true,status:200,json:async()=>({})}));
  vi.stubGlobal('fetch',send);
  const listen=vi.spyOn(window,'addEventListener');
  expect(await pilot.startAccount()).toBe(true);
  expect(replace).toHaveBeenCalledWith(null,'','/');
  expect(send).not.toHaveBeenCalled();
  await pilot.login('test@example.invalid',false);
  expect(JSON.parse(String(send.mock.calls[0][1].body))).toEqual({email:'test@example.invalid',create_user:false});
  for(const [type,fn] of listen.mock.calls) window.removeEventListener(type,fn);
});

it.each(devices)('%s no copia tokens a la web si falla el almacén nativo',async(os,url)=>{
  const pilot=await setup(os,url);
  const {storage}=await import('../../src/services/storage');
  storage.remove('af:pilot:session');
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,status:200,json:async()=>({
    user:{id:'test',email:'test@example.invalid'},access_token:'access',refresh_token:'refresh'
  })})));
  vault.write.mockRejectedValueOnce(Error('vault'));
  await expect(pilot.verifyEmailCode('test@example.invalid','123456')).rejects.toThrow('vault');
  expect(pilot.state().email).toBeUndefined();
  await pilot.verifyEmailCode('test@example.invalid','123456');
  expect(pilot.state().email).toBe('test@example.invalid');
  expect(storage.getString('af:pilot:session')).toBeNull();
});

it.each(devices)('%s descarta la lista de amigos recibida tras cerrar sesión',async(os,url)=>{
  const pilot=await setup(os,url);
  let deliver!:()=>void;
  let started!:()=>void;
  const requested=new Promise<void>(resolve=>{started=resolve;});
  const response={ok:true,status:200,json:async()=>({friends:[{id:'other',alias:'Test'}]})};
  const send=vi.fn(async (path:string,init:RequestInit)=>{
    if (path.endsWith('/af_amigos')) {
      expect(init.headers).toMatchObject({Authorization:'Bearer fake-access'});
      started();
      await new Promise<void>(resolve=>{deliver=resolve;});
      return response;
    }
    return {ok:true,status:200,json:async()=>({user:{id:'test'},access_token:'fake-access',
      refresh_token:'fake-refresh',expires_at:Date.now()/1000+3600})};
  });
  vi.stubGlobal('fetch',send);
  await pilot.verifyEmailCode('test@example.invalid','123456');
  const friends=pilot.friendsRequest('lista');
  await requested;
  await pilot.logout();
  deliver();
  await expect(friends).rejects.toThrow('401');
  await expect(pilot.accountRequest('af_social',{})).rejects.toThrow('401');
  expect(pilot.meetingKey()).toBeNull();
});

it('resuelve el adaptador de sesión con el proxy real de Capacitor sin invocar then',async()=>{
  const {platform}=await import('../../src/services/platform');
  const adapter=await platform.sessionVault();
  expect(adapter).not.toHaveProperty('then');
  expect(adapter.read).toBeTypeOf('function');
  expect(adapter.write).toBeTypeOf('function');
  expect(adapter.clear).toBeTypeOf('function');
},2000);
