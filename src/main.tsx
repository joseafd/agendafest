import { pilotEnabled, startAccount, state, subscribeAccount } from './services/pilotAccount';
import { PilotAccount } from './components/PilotAccount';
import { useEffect, useState } from 'react';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

function Pilot({failed}:{failed:boolean}) {
  const [open,setOpen]=useState(failed);
  useEffect(()=>{
    const show=()=>setOpen(true);
    window.addEventListener('af-open-account',show);
    const stop=subscribeAccount(()=>{if(state().conflict) show();});
    return ()=>{stop();window.removeEventListener('af-open-account',show);};
  },[]);
  return <><App />{open && <PilotAccount onClose={()=>setOpen(false)} />}</>;
}

function mount(failed=false) {
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {pilotEnabled?<Pilot failed={failed || state().conflict}/>:<App />}
  </StrictMode>,
)

}
if (pilotEnabled) void startAccount().then(mount).catch(()=>mount(true));
else mount();

// Registrar una sola vez el Service Worker para soporte sin conexión en producción.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => console.log('Service Worker registrado con éxito:', reg.scope))
      .catch((err) => console.error('Error al registrar el Service Worker:', err));
  });

  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) {
      refreshing = true;
      window.location.reload();
    }
  });
}
