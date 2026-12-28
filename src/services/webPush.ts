import { platform } from './platform';
import { storage } from './storage';
import { readScheduledAgenda } from './agendaSelections';
import { validVenueAct } from './agendaReconciliation';
import { getActStartTime } from './favoriteReminders';
import type { FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';

const key = import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY || '';
const endpoint = 'https://push.agendafest.app/v1/agenda';
const preference = 'af_push_owner_v1';
export const changed = 'af:push-change';
export const pushConfigured = /^[\w-]{87}$/.test(key) && typeof navigator !== 'undefined' &&
  'serviceWorker' in navigator && 'PushManager' in window;
export const pushEnabled = () => pushConfigured && !!storage.getString(preference);
let last = '', synced = 0;
let chain = Promise.resolve();
let failed = false;
export const pushFailed = () => failed;
const status = (error:boolean) => {
  failed = error;
  window.dispatchEvent(new Event('af:push-status'));
};

async function send(token:string, payload:unknown) {
  const result = await fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
    redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});
  if (result.status !== 204) throw Error('Push synchronization failed');
}

let stopping = false;
export async function togglePush() {
  if (!pushConfigured) throw Error('Push unavailable');
  const owner = storage.getString(preference);
  if (!owner && await platform.requestNotificationPermission() !== 'granted') throw Error('Permission required');
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration?.active) throw Error('Push unavailable');
  if (owner) {
    stopping = true;
    try {
      await chain;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await send(owner,{subscription,remove:true});
        await subscription.unsubscribe();
      }
      storage.remove(preference);
    } finally { stopping = false; }
  } else {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
    if (!storage.setString(preference,token) || storage.isSessionOnly(preference)) {
      storage.remove(preference);
      await (await registration.pushManager.getSubscription())?.unsubscribe();
      throw Error('Persistent storage required');
    }
  }
  last = '';
  status(false);
  window.dispatchEvent(new Event(changed));
}

export function syncPush(editions:FestivalEdition[], lang:Language) {
  const owner = storage.getString(preference);
  if (stopping || !owner || !pushConfigured) return Promise.resolve();
  const acts:string[] = [];
  for (const edition of editions) {
    const {edicionId,dayEndHour,timezone} = edition.config;
    const selected = new Set(readScheduledAgenda(edicionId));
    for (const day of edition.days) for (const act of day.acts) {
      if (selected.has(act.id) && validVenueAct(act,day.id,edition) &&
          getActStartTime(act,dayEndHour,timezone,day.id).getTime() > Date.now())
        acts.push(JSON.stringify([edicionId,act.id]));
    }
  }
  const signature = JSON.stringify([lang,acts.sort()]);
  chain = chain.then(async () => {
    if (stopping || storage.getString(preference) !== owner || (signature === last && Date.now()-synced < 86400000)) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) throw Error('Missing subscription');
    await send(owner,{subscription,acts,lang});
    last = signature;
    synced = Date.now();
    status(false);
  }).catch(() => { last = ''; status(true); });
  return chain;
}
