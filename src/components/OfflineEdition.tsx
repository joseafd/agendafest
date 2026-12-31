import { useEffect, useRef, useState } from 'react';
import { Download, Check } from 'lucide-react';
import { localImage } from '../utils/artistArtwork';
import type { EdicionConfig, FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { useFestivalArtworkCandidates } from '../data/festivalArtwork';
import { editionThumbnails } from '../data/catalogArtistPhotos';
import { durableSnapshot } from '../services/storage';
import './OfflineEdition.css';

const copy = {
  es: ['Descargar sin conexión','Descargando…','Disponible sin conexión','Faltan imágenes','No se pudo verificar la descarga. Comprueba el espacio y vuelve a intentarlo.','Actualizar','Incluye el programa disponible y tu agenda. Sin vídeos ni fotos externas.'],
  en: ['Download for offline use','Downloading…','Available offline','Some images missing','Download could not be verified. Check storage and retry.','Refresh','Includes the available programme and your agenda. No videos or external photos.'],
  fr: ['Télécharger hors ligne','Téléchargement…','Disponible hors ligne','Images manquantes','Téléchargement non vérifié. Vérifiez le stockage et réessayez.','Actualiser','Programme disponible et agenda inclus. Sans vidéos ni photos externes.'],
};
type Result = { status: 'idle'|'busy'|'ready'|'partial'|'error'; time?: number };

async function pack(edition: string, paths: string, action: 'save'|'status'): Promise<Result> {
  const controller = navigator.serviceWorker.controller;
  if (!controller) throw Error('Worker unavailable');
  const result = await new Promise<Result>((resolve,reject) => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => { channel.port1.close(); reject(Error('Timeout')); }, action === 'save' ? 120000 : 10000);
    channel.port1.onmessage = event => {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(event.data);
    };
    controller.postMessage({type:'af-edition',edition,images:JSON.parse(paths),action},[channel.port2]);
  });
  // The actual programme, timetable overrides and personal agenda already use durable storage.
  if (result.status === 'ready' || result.status === 'partial') {
    durableSnapshot(key => key.startsWith('af_') || key.startsWith('agendafest:'));
  }
  return result;
}

export function OfflineEdition({ config, language, logo, edition }: { edition?: FestivalEdition; config: EdicionConfig; language: Language; logo?: string }) {
  const id = config.edicionId;
  const posters = useFestivalArtworkCandidates(id,config.cartel);
  const paths = JSON.stringify([...posters.flatMap(p=>[p.image,p.small]),logo,
    config.mapa && config.mapa !== 'MAPA.jpg' && './images/' + config.mapa + '?v=2',
    ...editionThumbnails(id),...(edition?.days ?? []).flatMap(day=>day.acts.map(act=>localImage(act.band)))].filter(value=>value && (value.startsWith(window.location.origin + '/') || !/^(?:https?:|data:|\/\/)/i.test(value))));
  const [result,setResult] = useState<Result>({status:'idle'});
  const sequence = useRef(0);
  const [active,setActive] = useState(false);
  useEffect(()=>{
    if (!navigator.serviceWorker?.addEventListener) return;
    let live = true;
    const check = () => {
      if (!navigator.serviceWorker.controller) return;
      const checkId = ++sequence.current;
      setActive(true);
      pack(id,paths,'status').then(value=>{if(live && sequence.current === checkId) setResult(value);})
        .catch(()=>{if(live && sequence.current === checkId) setResult({status:'idle'});});
    };
    check();
    navigator.serviceWorker.addEventListener('controllerchange',check);
    return ()=>{live=false; navigator.serviceWorker.removeEventListener('controllerchange',check);};
  },[id,paths]);
  if (!active) return null;
  const [download,busy,ready,partial,error,refresh,description] = copy[language];
  const saved = result.status === 'ready' || result.status === 'partial';
  const save = async () => {
    const request = ++sequence.current;
    setResult({status:'busy'});
    try {
      const current = await pack(id,paths,'save');
      if (sequence.current === request) setResult(current);
    } catch { if (sequence.current === request) setResult({status:'error'}); }
  };
  return <div className="af-pack">
    <button type="button" disabled={result.status === 'busy'} onClick={save}>
      {saved ? <Check size={17} aria-hidden /> : <Download size={17} aria-hidden />}
      {saved ? refresh : result.status === 'busy' ? busy : download}
    </button>
    <small role="status">{result.status === 'error' ? error : saved
      ? [ready,result.time && new Date(result.time).toLocaleDateString(language),result.status==='partial' && partial,description].filter(Boolean).join(' · ')
      : description}</small>
  </div>;
}
