import { useEffect, useState } from 'react';
import { pushEnabled, pushFailed, togglePush } from '../services/webPush';
import type { Language } from '../utils/translations';

export function PushPreference({ language }: { language: Language }) {
  const [enabled,setEnabled] = useState(pushEnabled);
  const [busy,setBusy] = useState(false);
  const [failed,setFailed] = useState(pushFailed);
  useEffect(() => {
    const refresh = () => { setEnabled(pushEnabled()); setFailed(pushFailed()); };
    window.addEventListener('af:push-status',refresh);
    return () => window.removeEventListener('af:push-status',refresh);
  },[]);
  const copy = {
    es: ['Avisos automáticos', 'Al activar, AgendaFest guardará en su servidor la suscripción del navegador, el idioma y los identificadores de tus conciertos para avisarte 15 minutos antes. Se eliminan al desactivar o tras 90 días sin sincronizar.', 'Activar avisos', 'Desactivar avisos', 'No se ha podido sincronizar. Comprueba la conexión y los permisos.'],
    en: ['Automatic alerts', 'AgendaFest stores your browser subscription, language and show IDs to alert you 15 minutes before each show. Data is deleted when turned off or after 90 days without syncing.', 'Enable alerts', 'Disable alerts', 'Sync failed. Check your connection and permissions.'],
    fr: ['Alertes automatiques', 'AgendaFest conserve l’abonnement du navigateur, la langue et les identifiants des concerts pour vous prévenir 15 minutes avant. Suppression à la désactivation ou après 90 jours sans synchronisation.', 'Activer les alertes', 'Désactiver les alertes', 'Échec de synchronisation. Vérifiez la connexion et les autorisations.'],
  }[language];
  async function toggle() {
    setBusy(true);
    try { await togglePush(); }
    catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <section style={{padding:12,fontSize:'.85rem',lineHeight:1.45}}>
    <strong>{copy[0]}</strong><p>{copy[1]}</p>
    <button className="af-programme-option" type="button" disabled={busy} onClick={toggle}>{copy[enabled ? 3 : 2]}</button>
    {failed && <p role="alert">{copy[4]}</p>}
  </section>;
}
