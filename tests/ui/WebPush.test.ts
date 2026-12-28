import { expect, it, vi } from 'vitest';
import { storage } from '../../src/services/storage';
import { platform } from '../../src/services/platform';
import { agendaFestData } from '../../src/data/festivalData';
import { writeScheduledAgenda } from '../../src/services/agendaSelections';

it('requiere consentimiento, sincroniza solo IDs y revoca la suscripción',async()=>{
  vi.stubEnv('VITE_WEB_PUSH_PUBLIC_KEY','a'.repeat(87));
  vi.stubGlobal('PushManager',class {});
  const subscription = {endpoint:'https://web.push.apple.com/test',unsubscribe:vi.fn(async()=>true)};
  const pushManager={subscribe:vi.fn(async()=>subscription),getSubscription:vi.fn(async()=>subscription)};
  const original = Object.getOwnPropertyDescriptor(navigator,'serviceWorker');
  Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:async()=>({active:true,pushManager})}});
  const permission=vi.spyOn(platform,'requestNotificationPermission').mockResolvedValue('denied');
  const post=vi.fn(async (_url:string,_options:RequestInit)=>new Response(null,{status:204}));
  vi.stubGlobal('fetch',post);
  vi.setSystemTime(new Date('2027-04-20T12:00:00Z'));
  const edition=agendaFestData['karm-ygeddon-metal-festival-2027'];
  const id=edition.config.edicionId;
  const act=edition.days[0].acts[0];
  try {
    const {togglePush,syncPush,pushEnabled}=await import('../../src/services/webPush');
    await syncPush([edition],'es');
    expect(post).not.toHaveBeenCalled();
    await expect(togglePush()).rejects.toThrow('Permission');
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    permission.mockResolvedValue('granted');
    await togglePush();
    expect(pushEnabled()).toBe(true);
    writeScheduledAgenda(id,[act.id]);
    await syncPush([edition],'es');
    await syncPush([edition],'es');
    expect(post).toHaveBeenCalledTimes(1);
    const sent=JSON.parse(String(post.mock.calls[0][1].body));
    expect(sent.acts).toEqual([JSON.stringify([id,act.id])]);
    expect(Object.keys(sent).sort()).toEqual(['acts','lang','subscription']);
    await togglePush();
    expect(subscription.unsubscribe).toHaveBeenCalledOnce();
    expect(pushEnabled()).toBe(false);
    expect(JSON.parse(String(post.mock.calls[1][1].body)).remove).toBe(true);
  } finally {
    storage.remove('af_push_owner_v1');
    writeScheduledAgenda(id,[]);
    if (original) Object.defineProperty(navigator,'serviceWorker',original);
    else Reflect.deleteProperty(navigator,'serviceWorker');
    vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers();
  }
});
