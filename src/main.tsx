import { platform } from './services/platform';
import { pilotEnabled, startAccount, state, subscribeAccount } from './services/pilotAccount';
import { lazy, Suspense } from 'react';
import { useEffect, useState } from 'react';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const PilotAccount=lazy(()=>import('./components/PilotAccount').then(m=>({default:m.PilotAccount})));

function Pilot({failed}:{failed:boolean}) {
  const [open,setOpen]=useState(failed);
  useEffect(()=>{
    const show=()=>setOpen(true);
    window.addEventListener('af-open-account',show);
    const stop=subscribeAccount(()=>{if(state().conflict) show();});
    return ()=>{stop();window.removeEventListener('af-open-account',show);};
  },[]);
  return <><App />{open && <Suspense fallback={<div role="status">Cargando cuenta…</div>}><PilotAccount onClose={()=>setOpen(false)} /></Suspense>}</>;
}

function mount(failed=false) {
const url=new URL(location.href);
if(url.searchParams.has('af_reload')){
  url.searchParams.delete('af_reload');
  history.replaceState(history.state,'',url.href);
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {pilotEnabled?<Pilot failed={failed || state().conflict}/>:<App />}
  </StrictMode>,
)

}
if (pilotEnabled) void startAccount().then(mount).catch(()=>mount(true));
else mount();

// Registrar una sola vez el Service Worker para soporte sin conexión en producción.
if ('serviceWorker' in navigator && import.meta.env.PROD && !platform.isNativeApp()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => console.log('Service Worker registrado con éxito:', reg.scope))
      .catch((err) => console.error('Error al registrar el Service Worker:', err));
  });

  // The initial claim already controls the current document. Do not lose a pending invitation.
  let refreshing = !navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) {
      refreshing = true;
      window.location.reload();
    }
  });
}
