import { storage, bindSelections } from './storage';
import { platform } from './platform';
import { emailAccess } from './emailAccess';

const root = 'https://piloto.agendafest.app/';
const api = import.meta.env.VITE_PILOT_URL as string | undefined;
const apikey = import.meta.env.VITE_PILOT_KEY as string | undefined;
export const codeEmails=import.meta.env.VITE_PILOT_EMAIL_MODE==='code';
const native = import.meta.env.VITE_NATIVE_PILOT==='1' && codeEmails && platform.isNativeApp()
  && ((platform.nativePlatform()==='android' && location.href.startsWith('https://localhost/')) ||
      (platform.nativePlatform()==='ios' && /^capacitor:\/\/localhost(?:[/?#]|$)/.test(location.href)));
const localRoot = native ? '/' : root;
export const pilotEnabled = !!api && /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(api)
  && !!apikey?.startsWith('sb_publishable_') && (native || location.origin + '/' === root);
const sessionKey = 'af:pilot:session';
const verifierKey = 'af:pilot:pkce';
type Session = { access_token:string; refresh_token:string; expires_at:number; user:{id:string;email:string} };
export type Snapshot = { owner:string; version:number; data:Record<string,string> };
type Local = Snapshot & { dirty?:boolean };
let session:Session|null = null;
let local:Local|undefined;
let conflict:Snapshot|undefined;
let busy=false;
let pending=false;
let status='Continuar sin cuenta';
const event='af-account-status';
export const state=()=>({email:session?.user.email,status,conflict:!!conflict,dirty:!!local?.dirty});
function report(message:string) {status=message;window.dispatchEvent(new Event(event));}
export function subscribeAccount(fn:()=>void) {
  window.addEventListener(event,fn);
  return ()=>window.removeEventListener(event,fn);
}
const scope=(id:string)=>'af:pilot:selection:'+id;
export const selectionKey=(k:string)=>/^af_(followed_festivals|explicit_followed_editions|preferred_festival|followed_bands_v1|agenda_announced_v1|[A-Za-z0-9._:-]+_favorites)$/.test(k);
export function equal(a:Snapshot['data'],b:Snapshot['data']) {
  return Object.keys(a).length===Object.keys(b).length && Object.keys(a).every(k=>a[k]===b[k]);
}
export function reconcile(sent:Local,current:Local,server:Snapshot) {
  if (server.owner!==sent.owner || server.owner!==current.owner || server.version<sent.version) throw Error('Cuenta incorrecta');
  if (sent.dirty && !equal(sent.data,server.data)) return 'conflict';
  if (!equal(sent.data,current.data)) return sent.dirty || sent.version===server.version ? 'again' : 'conflict';
  return equal(current.data,server.data) ? 'saved' : 'refresh';
}
async function request(path:string,body:unknown,token?:string) {
  const response=await fetch(api+path,{method:'POST',cache:'no-store',referrerPolicy:'no-referrer',
    headers:{apikey:apikey!, 'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw Error(String(response.status));
  return response.status===204?{}:response.json();
}
function encode(data:Uint8Array) {
  return btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
const currentSession=()=>native ? session : storage.getJson<Session|null>(sessionKey,null);
let closing=false;
async function saveSession(next:Session) {
  if (!next?.user?.id || !next.access_token || !next.refresh_token || closing) throw Error('Sesión no disponible');
  if (native) {
    const vault=await platform.sessionVault();
    if (closing) throw Error('Sesión no disponible');
    await vault.write({value:JSON.stringify(next)});
    if (closing) throw Error('Sesión cerrada');
  } else if (!storage.setJson(sessionKey,next)) throw Error('Sesión no disponible');
  session=next;
}
const auth=emailAccess({
  async signInWithOtp({email,options}) {
    const previous=storage.getString(verifierKey);
    const verifier=codeEmails?'':encode(crypto.getRandomValues(new Uint8Array(48)));
    const challenge=verifier?encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))):'';
    if (verifier && !storage.setString(verifierKey,verifier)) throw Error('Sesión no disponible');
    try {
      await request('/auth/v1/otp?redirect_to='+encodeURIComponent(options.emailRedirectTo),{
        email,create_user:options.shouldCreateUser,...(challenge?{code_challenge:challenge,code_challenge_method:'s256'}:{})
      });
    } catch (e) {
      if (verifier && storage.getString(verifierKey)===verifier) {
        if (previous) storage.setString(verifierKey,previous);
        else storage.remove(verifierKey);
      }
      if (!(e instanceof Error && ['400','422'].includes(e.message))) throw e;
    }
    return {error:null};
  },
  async exchangeCodeForSession(code) {
    const verifier=storage.getString(verifierKey);
    if (!verifier) throw Error('browser');
    const next=await request('/auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:verifier});
    await saveSession(next);
    if(storage.getString(verifierKey)===verifier) storage.remove(verifierKey);
    return {error:null};
  }
},root);
export const login=(email:string,create:boolean)=>auth.request(email,create);

export async function verifyEmailCode(email:string,input:string) {
  const token=input.replace(/\s/g,'');
  if (!/^\d{6,10}$/.test(token)) throw Error('format');
  const next=await request('/auth/v1/verify',{email:email.trim(),token,type:'email'});
  if (session && session.user.id!==next?.user?.id) throw Error('Cuenta distinta');
  await saveSession(next);
  storage.remove(verifierKey);
}

export function accessError(error:unknown,verifying:boolean) {
  const reason=error instanceof Error?error.message:'';
  if(reason==='429') return 'Se ha alcanzado el límite de intentos. Si ya recibiste un correo, usa el último. Si no, espera hasta una hora antes de pedir otro.';
  if(reason==='Sesión no disponible') return 'No se pudo guardar la sesión. Permite el almacenamiento en este navegador.';
  if(reason==='format') return 'Introduce solo los dígitos del código que recibiste.';
  if(verifying && ['400','401','403','422'].includes(reason)) return 'Código incorrecto, caducado o ya utilizado. Revisa el último correo.';
  return 'No se pudo conectar con AgendaFest. Comprueba tu conexión e inténtalo de nuevo.';
}

function attach(next:Local) {
  local=next;
  bindSelections({
    accepts:key=>selectionKey(key)||key==='af_followed_editions',
    read:key=>local?.data[key]??null,
    write(key,value) {
      if (!local || !selectionKey(key)) return false;
      if ((local.data[key]??null)===value) return true;
      const data={...local.data};
      if (value===null) delete data[key]; else data[key]=value;
      local={...local,data,dirty:true};
      const ok=storage.setJson(scope(local.owner),local);
      report(ok?'Cambios pendientes':'Sin espacio. Mantén abierta la app.');
      void sync();
      return ok;
    }
  });
}
async function refreshSession() {
  const latest=currentSession();
  if (!latest || latest.user.id!==session?.user.id) throw Error('401');
  if (latest.expires_at>Date.now()/1000+60) { session=latest; return; }
  const next=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:latest.refresh_token});
  if (currentSession()?.refresh_token===latest.refresh_token && next.user.id===latest.user.id) await saveSession(next);
  else throw Error('401');
}
export async function sync(initial=false) {
  if (deleting || !session || !local || conflict) return;
  if (native && !navigator.onLine) {report(local.dirty?'Cambios pendientes':'Sin conexión. Agenda local.');return;}
  if (busy) {pending=true;return;}
  busy=true;
  const sent=local;
  try {
    if (navigator.locks) await navigator.locks.request('af-refresh',refreshSession);
    else await refreshSession();
    const remote:Snapshot=await request('/rest/v1/rpc/af_cuenta',sent.dirty?
      {base:sent.version,cambios:sent.data}:{base:null,cambios:null},session.access_token);
    if (!session || !local) return;
    const action=reconcile(sent,local,remote);
    if (action==='conflict') {
      conflict=remote;
      report('Hay cambios en otro dispositivo. Elige qué copia conservar.');
      return;
    }
    local=action==='again'?{...local,version:remote.version}:{...remote,dirty:false};
    if (!storage.setJson(scope(local.owner),local)) throw Error('storage');
    if (action==='refresh' && !initial) { location.reload();return; }
    report(local.dirty?'Cambios pendientes':'Sincronizado');
  } catch(e) {
    const expired=e instanceof Error && ['400','401','403'].includes(e.message);
    report(expired?'Vuelve a entrar con tu correo':'Sin sincronizar. Reintenta con conexión.');
  } finally {
    busy=false;
    if (pending) {pending=false;void sync();}
  }
}
export function resolveConflict(keepLocal:boolean) {
  if (!conflict || !local) return;
  local=keepLocal?{...local,version:conflict.version,dirty:true}:{...conflict,dirty:false};
  if (!storage.setJson(scope(local.owner),local)) {report('No se pudo guardar');return;}
  conflict=undefined;
  if (keepLocal) void sync(); else location.reload();
}
let deleting=false;
export async function deleteAccount(input:string,confirmation:string) {
  const old=session;
  const token=input.replace(/\s/g,'');
  if(!old || !codeEmails || deleting || busy || conflict || local?.dirty || !navigator.onLine ||
     confirmation!=='ELIMINAR' || !/^\d{6,10}$/.test(token)) throw Error('Confirmación pendiente');
  deleting=true;
  try {
    const verified=await request('/auth/v1/verify',{email:old.user.email,token,type:'email'});
    if(verified?.user?.id!==old.user.id || !verified.access_token || currentSession()?.user.id!==old.user.id ||
      local?.dirty || busy || conflict) throw Error('Cuenta distinta');
    const deleted=await request('/rest/v1/rpc/af_eliminar_cuenta',{confirmacion:confirmation},verified.access_token);
    if(deleted!==true) throw Error('Sin confirmar');
    storage.remove('af:meet:'+old.user.id);
    storage.remove(scope(old.user.id));
    if(currentSession()?.user.id===old.user.id) {
      local=undefined;
      await logout();
      if(session) throw Error('local-cleanup');
    } else location.replace(localRoot);
  } finally { deleting=false; }
}

export async function logout() {
  const old=session;
  if (!old || local?.dirty) return;
  if (native) {
    closing=true;
    try { await (await platform.sessionVault()).clear(); }
    catch { closing=false;report('No se pudo cerrar la sesión. Inténtalo de nuevo.');return; }
  }
  storage.remove('af:meet:'+old.user.id);
  session=null;
  local=undefined;
  storage.remove(sessionKey);
  storage.remove(verifierKey);
  storage.remove(scope(old.user.id));
  void fetch(api+'/auth/v1/logout?scope=local',{method:'POST',keepalive:true,cache:'no-store',
    headers:{apikey:apikey!,Authorization:'Bearer '+old.access_token}}).catch(()=>{});
  location.replace(localRoot);
}
export function linkError(reason:string) {
  if(reason==='browser') return 'Enlace abierto sin la solicitud original. Pide el acceso desde tu navegador habitual y abre allí el nuevo enlace.';
  if(['otp_expired','flow_state_expired','flow_state_not_found'].includes(reason)) return 'Enlace caducado o ya utilizado. Entra con tu correo sin volver a registrarte.';
  if(reason==='network') return 'Enlace recibido, pero no se pudo conectar. Comprueba tu conexión antes de intentarlo de nuevo.';
  if(reason==='Sesión no disponible') return 'Enlace recibido. Permite el almacenamiento en este navegador para guardar la sesión.';
  return 'Enlace sin sesión. Abre solo el último enlace en el navegador donde lo pediste. Si ya confirmaste tu correo, no vuelvas a registrarte.';
}
export function takeFriendLink(url=new URL(location.href)){
  if(!pilotEnabled || !/^#amigo=[a-f0-9]{64}$/.test(url.hash))return false;
  invitation=url.hash.slice(7);
  history.replaceState(null,'',localRoot);
  return true;
}
export async function startAccount() {
  const url=new URL(location.href);
  takeFriendLink(url);
  let failed=false;
  let reason=url.searchParams.get('error_code') || new URLSearchParams(url.hash.slice(1)).get('error_code') || '';
  if (url.searchParams.has('code') || url.searchParams.has('error') || /access_token=|error_description=/.test(url.hash)) {
    history.replaceState(null,'',localRoot);
    try { failed=native || !await auth.finish(url,()=>{}); } catch(e) {
      failed=true;
      reason=e instanceof TypeError || (e instanceof Error && e.name==='TimeoutError')?'network':e instanceof Error?e.message:'';
    }
  }
  if (native && pilotEnabled) {
    try {
      const {value}=await (await platform.sessionVault()).read();
      session=value ? JSON.parse(value) : null;
      if (session && (!session.user?.id || !session.refresh_token || !session.access_token)) throw Error();
    } catch { session=null;report('No se pudo recuperar la sesión. Vuelve a entrar.'); }
  } else session=currentSession();
  window.addEventListener('storage',e=>{
    if ((!e.key || e.key===sessionKey) && currentSession()?.user.id!==session?.user.id) location.replace(localRoot);
    if (session && e.key===scope(session.user.id) && !local?.dirty && !busy && e.newValue) {
      const updated=storage.getJson<Local|null>(e.key,null);
      if (updated && !updated.dirty && updated.version>(local?.version??0)) void sync();
    }
  });
  if (session) {
    const owner=session.user.id;
    const saved=storage.getJson<Local|null>(scope(owner),null);
    attach(saved?.owner===owner?saved:{owner,version:0,data:{}});
    // Never block a returning native user on a network request with a cached plan.
    if (native && saved?.owner===owner) void sync();
    else await sync(true);
    window.addEventListener('online',()=>void sync());
    window.addEventListener('focus',()=>void sync());
    window.setInterval(()=>{if(!document.hidden && navigator.onLine) void sync();},60000);
  }
  if (failed && !session) report(linkError(reason));
  return failed;
}

let invitation='';
export const pendingFriend=()=>invitation;
export function clearFriend() { invitation=''; }
export const friendUrl=(token:string)=>root+'#amigo='+token;
export type FriendAction='lista'|'crear'|'ver'|'revocar'|'aceptar'|'rechazar'|'eliminar';
export type FriendsData={
  self:string; preview:string|null; created:string|null; token:string|null;
  friends:{id:string;alias:string}[];
  pending:{id:string;expires:string}[];
};
export async function friendsRequest(accion:FriendAction,dato?:string):Promise<FriendsData|null> {
  const result=await accountRequest('af_amigos',{accion,dato});
  return result.unavailable?null:result;
}

export async function accountRequest(endpoint:'af_amigos'|'af_social'|'af_quedadas',body:object) {
  if (!pilotEnabled || !session) throw Error('401');
  const owner=session.user.id;
  if (navigator.locks) await navigator.locks.request('af-refresh',refreshSession);
  else await refreshSession();
  const result=await request('/rest/v1/rpc/'+endpoint,body,session.access_token);
  if (session?.user.id!==owner || currentSession()?.user.id!==owner) throw Error('401');
  return result;
}

export function meetingKey(){
  const id=session?.user.id;
  return id && currentSession()?.user.id===id?'af:meet:'+id:null;
}
